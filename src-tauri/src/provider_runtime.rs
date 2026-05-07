use crate::errors::{AppError, AppResult};
use crate::models::{AppSettings, ProviderConfig, ProviderMode, ProviderTestResult};

pub fn resolve_provider_execution(
    settings: &AppSettings,
    api_key: Option<&str>,
) -> AppResult<ProviderConfig> {
    if matches!(settings.provider_mode, ProviderMode::Basic) {
        return Ok(crate::providers::default_provider_config());
    }

    if settings.local_only {
        return Err(AppError::InvalidRequest(
            "Local-only mode is enabled.".to_string(),
        ));
    }

    if !settings.send_for_enrichment {
        return Err(AppError::InvalidRequest(
            "Provider enrichment sending is disabled.".to_string(),
        ));
    }

    let base_url = required_setting(
        settings.base_url.as_deref(),
        "Provider base URL is required.",
    )?;
    let model = required_setting(settings.model.as_deref(), "Provider model is required.")?;

    if matches!(settings.provider_mode, ProviderMode::OpenAiCompatible) {
        required_setting(api_key, "Provider API key is required.")?;
    }

    let mut config = crate::providers::provider_config_from_settings(settings);
    config.base_url = Some(base_url);
    config.model = Some(model);
    Ok(config)
}

pub fn resolve_assistant_action_provider(
    settings: &AppSettings,
    api_key: Option<&str>,
) -> AppResult<ProviderConfig> {
    if settings.local_only {
        return Err(AppError::InvalidRequest(
            "Local-only mode is enabled.".to_string(),
        ));
    }

    if matches!(settings.provider_mode, ProviderMode::Basic) {
        return Err(AppError::InvalidRequest(
            "A provider is required for this action.".to_string(),
        ));
    }

    resolve_provider_execution(settings, api_key)
}

pub fn resolve_background_processing_provider(settings: &AppSettings) -> ProviderConfig {
    if matches!(settings.provider_mode, ProviderMode::Basic)
        || settings.local_only
        || !settings.send_for_enrichment
    {
        return crate::providers::default_provider_config();
    }

    if matches!(settings.provider_mode, ProviderMode::OpenAiCompatible) {
        return crate::providers::default_provider_config();
    }

    let config = crate::providers::provider_config_from_settings(settings);
    if crate::providers::provider_config_has_endpoint(&config) {
        config
    } else {
        crate::providers::default_provider_config()
    }
}

pub fn test_provider_config(
    settings: &AppSettings,
    api_key: Option<&str>,
) -> AppResult<ProviderTestResult> {
    let config = resolve_provider_execution(settings, api_key)?;
    let (status, message) = match config.mode {
        ProviderMode::Basic => (
            "success".to_string(),
            "Using local basic provider.".to_string(),
        ),
        _ => (
            "validated".to_string(),
            format!(
                "Configuration validated locally for {}.",
                config.model.as_deref().unwrap_or("configured provider")
            ),
        ),
    };

    Ok(ProviderTestResult {
        status,
        mode: config.mode,
        model: config.model,
        message,
    })
}

fn required_setting(value: Option<&str>, message: &str) -> AppResult<String> {
    let trimmed = value.unwrap_or("").trim();
    if trimmed.is_empty() {
        Err(AppError::InvalidRequest(message.to_string()))
    } else {
        Ok(trimmed.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn local_only_blocks_provider_execution() {
        let settings = AppSettings {
            provider_mode: ProviderMode::OpenAiCompatible,
            base_url: Some("https://api.example.com/v1".to_string()),
            model: Some("gpt-4o-mini".to_string()),
            local_only: true,
            send_for_enrichment: true,
        };

        let error = resolve_provider_execution(&settings, Some("key")).unwrap_err();
        assert_eq!(error.user_message(), "Local-only mode is enabled.");
    }

    #[test]
    fn missing_model_is_actionable() {
        let settings = AppSettings {
            provider_mode: ProviderMode::OpenAiCompatible,
            base_url: Some("https://api.example.com/v1".to_string()),
            model: None,
            local_only: false,
            send_for_enrichment: true,
        };

        let error = resolve_provider_execution(&settings, Some("key")).unwrap_err();
        assert_eq!(error.user_message(), "Provider model is required.");
    }

    #[test]
    fn basic_provider_test_is_local_success() {
        let result = test_provider_config(&AppSettings::default(), None).unwrap();
        assert_eq!(result.status, "success");
        assert_eq!(result.mode, ProviderMode::Basic);
    }

    #[test]
    fn provider_test_reports_local_validation_not_connection() {
        let settings = AppSettings {
            provider_mode: ProviderMode::OpenAiCompatible,
            base_url: Some("https://api.example.com/v1".to_string()),
            model: Some("gpt-4o-mini".to_string()),
            local_only: false,
            send_for_enrichment: true,
        };

        let result = test_provider_config(&settings, Some("key")).unwrap();

        assert_eq!(result.status, "validated");
        assert_eq!(
            result.message,
            "Configuration validated locally for gpt-4o-mini."
        );
    }

    #[test]
    fn background_processing_keeps_openai_compatible_local_without_session_key() {
        let settings = AppSettings {
            provider_mode: ProviderMode::OpenAiCompatible,
            base_url: Some("https://api.example.com/v1".to_string()),
            model: Some("gpt-4o-mini".to_string()),
            local_only: false,
            send_for_enrichment: true,
        };

        let config = resolve_background_processing_provider(&settings);

        assert_eq!(config.mode, ProviderMode::Basic);
        assert!(config.local_only);
    }

    #[test]
    fn background_processing_allows_structurally_usable_ollama_without_session_key() {
        let settings = AppSettings {
            provider_mode: ProviderMode::Ollama,
            base_url: Some(" http://localhost:11434/v1 ".to_string()),
            model: Some(" llama3.1 ".to_string()),
            local_only: false,
            send_for_enrichment: true,
        };

        let config = resolve_background_processing_provider(&settings);

        assert_eq!(config.mode, ProviderMode::Ollama);
        assert_eq!(
            config.base_url.as_deref(),
            Some("http://localhost:11434/v1")
        );
        assert_eq!(config.model.as_deref(), Some("llama3.1"));
    }
}
