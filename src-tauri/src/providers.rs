use crate::models::{Enrichment, ProviderConfig, ProviderMode};

pub fn default_provider_config() -> ProviderConfig {
    ProviderConfig {
        mode: ProviderMode::Basic,
        base_url: None,
        model: None,
        local_only: true,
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
}
