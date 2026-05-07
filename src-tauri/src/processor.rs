use crate::models::{Enrichment, ReminderSuggestion, TodoSuggestion};

pub fn enrich_with_local_rules(text: &str) -> Enrichment {
    let normalized = text.trim();
    let title = make_title(normalized);
    let summary = make_summary(normalized);
    let tags = infer_tags(normalized);
    let importance = infer_importance(normalized);
    let task = extract_task(normalized);
    let has_reminder = contains_any(
        normalized,
        &["提醒", "明天", "今天", "今晚", "上午", "下午", "点"],
    );

    Enrichment {
        title,
        summary,
        tags,
        todos: task
            .as_ref()
            .map(|text| TodoSuggestion {
                text: text.clone(),
                due_at: None,
            })
            .into_iter()
            .collect(),
        reminders: if has_reminder {
            task.map(|text| ReminderSuggestion {
                text,
                remind_at: None,
            })
            .into_iter()
            .collect()
        } else {
            Vec::new()
        },
        importance,
    }
}

fn make_title(text: &str) -> String {
    compact_lines(text).chars().take(32).collect()
}

fn make_summary(text: &str) -> String {
    compact_lines(text).chars().take(96).collect()
}

fn compact_lines(text: &str) -> String {
    text.replace('\r', " ").replace('\n', " ")
}

fn infer_tags(text: &str) -> Vec<String> {
    let mut tags = Vec::new();
    if contains_any(text, &["客户", "周报", "项目", "会议", "验证码"]) {
        tags.push("工作".to_string());
    }
    if contains_any(
        text,
        &["提醒", "明天", "今天", "今晚", "上午", "下午", "点"],
    ) {
        tags.push("提醒".to_string());
    }
    if contains_any(text, &["发票", "报销", "付款", "账单"]) {
        tags.push("财务".to_string());
    }
    if tags.is_empty() {
        tags.push("资料".to_string());
    }
    tags
}

fn infer_importance(text: &str) -> String {
    if contains_any(text, &["重要", "紧急", "马上", "尽快", "deadline", "截止"]) {
        "high".to_string()
    } else {
        "normal".to_string()
    }
}

fn extract_task(text: &str) -> Option<String> {
    for marker in ["提醒我", "记得", "需要", "请", "帮我"] {
        if let Some(index) = text.find(marker) {
            let start = index + marker.len();
            let value = text[start..]
                .split(|ch: char| ch == '，' || ch == ',' || ch == '。')
                .next()
                .unwrap_or("")
                .trim_matches(|ch: char| {
                    ch == '，' || ch == ',' || ch == '。' || ch.is_whitespace()
                })
                .chars()
                .take(40)
                .collect::<String>();
            if !value.is_empty() {
                return Some(value);
            }
        }
    }
    None
}

fn contains_any(text: &str, needles: &[&str]) -> bool {
    needles.iter().any(|needle| text.contains(needle))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_title_summary_todo_and_reminder() {
        let enrichment =
            enrich_with_local_rules("明天上午10点提醒我给客户回复验证码问题，内容比较重要。");

        assert!(enrichment.title.contains("验证码"));
        assert!(enrichment.summary.contains("客户"));
        assert_eq!(enrichment.importance, "high");
        assert_eq!(
            enrichment.tags,
            vec!["工作".to_string(), "提醒".to_string()]
        );
        assert_eq!(enrichment.todos[0].text, "给客户回复验证码问题");
        assert_eq!(enrichment.reminders[0].text, "给客户回复验证码问题");
    }
}
