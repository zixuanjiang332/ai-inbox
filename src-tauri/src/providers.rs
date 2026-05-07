use crate::models::{AppSettings, Enrichment, ProviderConfig, ProviderMode};
use crate::processor;
use std::time::Duration;

const PROVIDER_REQUEST_TIMEOUT: Duration = Duration::from_secs(30);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProviderRequestConfig {
    pub url: String,
    pub model: String,
    pub bearer_token: Option<String>,
}

pub fn default_provider_config() -> ProviderConfig {
    ProviderConfig {
        mode: ProviderMode::Basic,
        base_url: None,
        model: None,
        local_only: true,
    }
}

pub fn provider_config_from_settings(settings: &AppSettings) -> ProviderConfig {
    ProviderConfig {
        mode: settings.provider_mode.clone(),
        base_url: optional_trimmed_setting(settings.base_url.as_deref()),
        model: optional_trimmed_setting(settings.model.as_deref()),
        local_only: settings.local_only,
    }
}

pub fn provider_config_has_endpoint(config: &ProviderConfig) -> bool {
    config.base_url.is_some() && config.model.is_some()
}

pub fn prepare_provider_request(
    config: &ProviderConfig,
    api_key: Option<&str>,
) -> Result<ProviderRequestConfig, String> {
    let base_url = config
        .base_url
        .as_ref()
        .ok_or_else(|| "Provider base URL is required".to_string())?;
    let model = config
        .model
        .as_ref()
        .ok_or_else(|| "Provider model is required".to_string())?;
    let bearer_token = match config.mode {
        ProviderMode::OpenAiCompatible => Some(required_api_key(api_key)?),
        ProviderMode::Ollama => optional_api_key(api_key),
        ProviderMode::Basic => None,
    };

    Ok(ProviderRequestConfig {
        url: format!("{}/chat/completions", base_url.trim_end_matches('/')),
        model: model.trim().to_string(),
        bearer_token,
    })
}

pub fn enrich_with_provider_blocking(
    config: &ProviderConfig,
    text: &str,
    api_key: Option<&str>,
) -> Result<Enrichment, String> {
    if config.local_only || matches!(config.mode, ProviderMode::Basic) {
        return Ok(processor::enrich_with_local_rules(text));
    }

    let request_config = prepare_provider_request(config, api_key)?;
    let prompt = build_enrichment_prompt(text);

    let client = reqwest::blocking::Client::builder()
        .timeout(PROVIDER_REQUEST_TIMEOUT)
        .build()
        .map_err(|error| error.to_string())?;

    let mut request = client.post(&request_config.url);
    if let Some(token) = &request_config.bearer_token {
        request = request.bearer_auth(token);
    }

    let response: serde_json::Value = request
        .json(&serde_json::json!({
            "model": request_config.model,
            "messages": [
                {"role": "system", "content": "Return strict JSON only."},
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.2
        }))
        .send()
        .map_err(|error| error.to_string())?
        .error_for_status()
        .map_err(|error| error.to_string())?
        .json()
        .map_err(|error| error.to_string())?;

    let content = response["choices"][0]["message"]["content"]
        .as_str()
        .ok_or_else(|| "Provider response did not include message content".to_string())?;
    parse_provider_enrichment(content)
}

fn required_api_key(api_key: Option<&str>) -> Result<String, String> {
    optional_api_key(api_key)
        .ok_or_else(|| "API key is required when cloud mode is enabled".to_string())
}

fn optional_api_key(api_key: Option<&str>) -> Option<String> {
    let trimmed = api_key.unwrap_or("").trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

fn optional_trimmed_setting(value: Option<&str>) -> Option<String> {
    let trimmed = value.unwrap_or("").trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

pub fn parse_provider_enrichment(json: &str) -> Result<Enrichment, String> {
    serde_json::from_str::<Enrichment>(json).map_err(|error| error.to_string())
}

pub fn build_enrichment_prompt(text: &str) -> String {
    format!(
        concat!(
            "Return only strict JSON for this captured item. ",
            "The JSON object must include title, summary, tags, todos, reminders, and importance. ",
            "todos must be an array of objects with text and due_at. ",
            "reminders must be an array of objects with text and remind_at. ",
            "Use null for unknown dates and do not include markdown.\n\n",
            "{}"
        ),
        text
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_structured_enrichment_json() {
        let json = r#"{
          "title": "发票报销提醒",
          "summary": "需要明天上午提交发票报销材料。",
          "tags": ["财务", "提醒"],
          "todos": [{"text": "提交发票报销材料", "due_at": null}],
          "reminders": [{"text": "提交发票报销材料", "remind_at": null}],
          "importance": "normal"
        }"#;

        let enrichment = parse_provider_enrichment(json).unwrap();
        assert_eq!(enrichment.title, "发票报销提醒");
        assert_eq!(
            enrichment.tags,
            vec!["财务".to_string(), "提醒".to_string()]
        );
    }

    #[test]
    fn local_only_config_uses_rules_without_network() {
        let config = ProviderConfig {
            mode: ProviderMode::OpenAiCompatible,
            base_url: Some("https://api.example.com/v1".to_string()),
            model: Some("example-model".to_string()),
            local_only: true,
        };

        let enrichment =
            enrich_with_provider_blocking(&config, "今晚提醒我提交周报", None).unwrap();
        assert!(enrichment.summary.contains("周报"));
    }

    #[test]
    fn ollama_request_preparation_does_not_require_api_key() {
        let config = ProviderConfig {
            mode: ProviderMode::Ollama,
            base_url: Some("http://localhost:11434/v1".to_string()),
            model: Some("llama3.1".to_string()),
            local_only: false,
        };

        let request = prepare_provider_request(&config, None).unwrap();

        assert_eq!(
            request.url,
            "http://localhost:11434/v1/chat/completions".to_string()
        );
        assert_eq!(request.model, "llama3.1".to_string());
        assert_eq!(request.bearer_token, None);
    }
}
