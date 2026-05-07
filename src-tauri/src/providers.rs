use crate::models::{AppSettings, Enrichment, ProviderConfig, ProviderMode};
use crate::processor;
use std::time::Duration;

const PROVIDER_REQUEST_TIMEOUT: Duration = Duration::from_secs(30);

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
        base_url: settings.base_url.clone(),
        model: settings.model.clone(),
        local_only: settings.local_only,
    }
}

pub fn enrich_with_provider_blocking(
    config: &ProviderConfig,
    text: &str,
    api_key: Option<&str>,
) -> Result<Enrichment, String> {
    if config.local_only || matches!(config.mode, ProviderMode::Basic) {
        return Ok(processor::enrich_with_local_rules(text));
    }

    let base_url = config
        .base_url
        .as_ref()
        .ok_or_else(|| "Provider base URL is required".to_string())?;
    let model = config
        .model
        .as_ref()
        .ok_or_else(|| "Provider model is required".to_string())?;
    let key =
        api_key.ok_or_else(|| "API key is required when cloud mode is enabled".to_string())?;
    let url = format!("{}/chat/completions", base_url.trim_end_matches('/'));
    let prompt = build_enrichment_prompt(text);

    let client = reqwest::blocking::Client::builder()
        .timeout(PROVIDER_REQUEST_TIMEOUT)
        .build()
        .map_err(|error| error.to_string())?;

    let response: serde_json::Value = client
        .post(url)
        .bearer_auth(key)
        .json(&serde_json::json!({
            "model": model,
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
}
