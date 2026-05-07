use crate::commands::{self, AppState};
use crate::db;
use crate::errors::{AppError, AppResult};
use crate::models::{
    AppSettings, AssistantActionKind, AssistantActionProposal, AssistantActionResult,
    AssistantActionScope, CreateTextItem, HydratedInboxItem, ReminderSuggestion,
    RunAssistantActionV2Input, SourceType, TodoSuggestion,
};
use crate::processor;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

pub fn run_local_action(
    action_kind: AssistantActionKind,
    scope: AssistantActionScope,
) -> AppResult<AssistantActionResult> {
    let text = scope_text(&scope);
    match action_kind {
        AssistantActionKind::CleanText => {
            let body = compact_text(&text);
            Ok(AssistantActionResult {
                title: "Clean text".to_string(),
                body: body.clone(),
                item_ids: Vec::new(),
                proposals: vec![proposal(
                    "create_card",
                    "Save as card",
                    &CreateCardPayload {
                        text: body,
                        source_label: Some("Assistant".to_string()),
                    },
                )?],
                provider_used: false,
            })
        }
        AssistantActionKind::SummarizeText => {
            let body = truncate_summary(&compact_text(&text));
            Ok(AssistantActionResult {
                title: "Summary".to_string(),
                body: body.clone(),
                item_ids: Vec::new(),
                proposals: vec![proposal(
                    "create_card",
                    "Save summary",
                    &CreateCardPayload {
                        text: body,
                        source_label: Some("Assistant summary".to_string()),
                    },
                )?],
                provider_used: false,
            })
        }
        AssistantActionKind::ExtractTodos => extract_todos_action(&text),
        AssistantActionKind::ExtractReminders => extract_reminders_action(&text),
        AssistantActionKind::ApplyTags => apply_tags_action(&text, &scope_item_ids(&scope)),
        AssistantActionKind::ArchiveItems => archive_items_action(scope_item_ids(&scope)),
        AssistantActionKind::RetryItems => Ok(AssistantActionResult {
            title: "Retry failed items".to_string(),
            body: "Retry all failed items.".to_string(),
            item_ids: Vec::new(),
            proposals: vec![proposal(
                "retry_items",
                "Retry failed items",
                &RetryItemsPayload {},
            )?],
            provider_used: false,
        }),
        AssistantActionKind::Search
        | AssistantActionKind::SummarizeToday
        | AssistantActionKind::SummarizeItems => Err(AppError::InvalidRequest(
            "This assistant action requires inbox context.".to_string(),
        )),
        AssistantActionKind::RewriteText
        | AssistantActionKind::TranslateZh
        | AssistantActionKind::TranslateEn => Err(AppError::InvalidRequest(
            "A provider is required for this action.".to_string(),
        )),
    }
}

#[cfg(test)]
pub fn run_provider_action_for_test(
    action_kind: AssistantActionKind,
    settings: &AppSettings,
) -> AppResult<AssistantActionResult> {
    run_provider_action(action_kind, settings, None)
}

pub fn run_action_in_state(
    state: &AppState,
    input: RunAssistantActionV2Input,
) -> AppResult<AssistantActionResult> {
    if provider_required(&input.action_kind) {
        let settings = commands::get_settings_in_state(state)?;
        return run_provider_action(input.action_kind, &settings, input.api_key.as_deref());
    }

    match input.action_kind {
        AssistantActionKind::Search => search_action(state, &input.scope),
        AssistantActionKind::SummarizeToday => summarize_today_action(state),
        AssistantActionKind::SummarizeItems => summarize_items_action(state, &input.scope),
        _ => run_local_action(input.action_kind, input.scope),
    }
}

pub fn apply_proposal_in_state(
    state: &AppState,
    input: crate::models::ApplyAssistantProposalInput,
) -> AppResult<AssistantActionResult> {
    let kind = input.kind.trim();
    if matches!(kind, "archive_items" | "retry_items") && !input.confirmed {
        return Err(AppError::InvalidRequest(
            "This action requires confirmation.".to_string(),
        ));
    }

    match kind {
        "create_card" => {
            let payload: CreateCardPayload = parse_payload(&input.payload_json)?;
            let item = commands::create_text_item_in_state(
                state,
                CreateTextItem {
                    text: payload.text,
                    source_type: SourceType::ManualText,
                    source_label: payload
                        .source_label
                        .or_else(|| Some("Assistant".to_string())),
                },
            )?;
            Ok(AssistantActionResult {
                title: "Created card".to_string(),
                body: item.title.clone(),
                item_ids: vec![item.id],
                proposals: Vec::new(),
                provider_used: false,
            })
        }
        "create_todo" => {
            let payload: CreateTodoPayload = parse_payload(&input.payload_json)?;
            let item = commands::create_text_item_in_state(
                state,
                CreateTextItem {
                    text: payload.source_text.unwrap_or_else(|| payload.text.clone()),
                    source_type: SourceType::ManualText,
                    source_label: Some("Assistant todo".to_string()),
                },
            )?;
            apply_single_todo(state, &item.id, payload.text, payload.due_at)?;
            Ok(AssistantActionResult {
                title: "Created todo".to_string(),
                body: item.title.clone(),
                item_ids: vec![item.id],
                proposals: Vec::new(),
                provider_used: false,
            })
        }
        "create_reminder" => {
            let payload: CreateReminderPayload = parse_payload(&input.payload_json)?;
            let item_id = match payload.item_id {
                Some(item_id) => {
                    commands::create_reminder_in_state(
                        state,
                        commands::CreateReminderInput {
                            item_id: item_id.clone(),
                            text: payload.text,
                            remind_at: payload.remind_at.unwrap_or_else(now_string),
                        },
                    )?;
                    item_id
                }
                None => {
                    let item = commands::create_text_item_in_state(
                        state,
                        CreateTextItem {
                            text: payload.source_text.unwrap_or_else(|| payload.text.clone()),
                            source_type: SourceType::ManualText,
                            source_label: Some("Assistant reminder".to_string()),
                        },
                    )?;
                    apply_single_reminder(state, &item.id, payload.text, payload.remind_at)?;
                    item.id
                }
            };
            Ok(AssistantActionResult {
                title: "Created reminder".to_string(),
                body: "Reminder scheduled.".to_string(),
                item_ids: vec![item_id],
                proposals: Vec::new(),
                provider_used: false,
            })
        }
        "apply_tag" => Err(AppError::InvalidRequest(
            "Applying tags is not supported yet.".to_string(),
        )),
        "archive_items" => {
            let payload: ItemIdsPayload = parse_payload(&input.payload_json)?;
            for item_id in &payload.item_ids {
                commands::archive_item_in_state(state, item_id.clone())?;
            }
            Ok(AssistantActionResult {
                title: "Archived items".to_string(),
                body: format!("Archived {} item(s).", payload.item_ids.len()),
                item_ids: payload.item_ids,
                proposals: Vec::new(),
                provider_used: false,
            })
        }
        "retry_items" => {
            let result = commands::retry_failed_items_in_state(state)?;
            let item_ids = result
                .items
                .into_iter()
                .map(|item| item.item.id)
                .collect::<Vec<_>>();
            Ok(AssistantActionResult {
                title: "Retried failed items".to_string(),
                body: format!(
                    "Processed {} item(s), {} failed.",
                    result.processed_count, result.failed_count
                ),
                item_ids,
                proposals: Vec::new(),
                provider_used: false,
            })
        }
        _ => Err(AppError::InvalidRequest(format!(
            "Unsupported assistant proposal: {kind}"
        ))),
    }
}

fn run_provider_action(
    action_kind: AssistantActionKind,
    settings: &AppSettings,
    api_key: Option<&str>,
) -> AppResult<AssistantActionResult> {
    crate::provider_runtime::resolve_assistant_action_provider(settings, api_key)?;
    Err(AppError::InvalidRequest(format!(
        "Provider assistant action '{}' is not available yet.",
        action_kind.as_str()
    )))
}

fn extract_todos_action(text: &str) -> AppResult<AssistantActionResult> {
    let enrichment = processor::enrich_with_local_rules(text);
    let proposals = enrichment
        .todos
        .iter()
        .map(|todo| {
            proposal(
                "create_todo",
                "Create todo",
                &CreateTodoPayload {
                    text: todo.text.clone(),
                    due_at: todo.due_at.clone(),
                    source_text: Some(text.to_string()),
                },
            )
        })
        .collect::<AppResult<Vec<_>>>()?;
    Ok(AssistantActionResult {
        title: "Todos".to_string(),
        body: if enrichment.todos.is_empty() {
            "No todos found.".to_string()
        } else {
            enrichment
                .todos
                .iter()
                .map(|todo| todo.text.clone())
                .collect::<Vec<_>>()
                .join("\n")
        },
        item_ids: Vec::new(),
        proposals,
        provider_used: false,
    })
}

fn extract_reminders_action(text: &str) -> AppResult<AssistantActionResult> {
    let enrichment = processor::enrich_with_local_rules(text);
    let proposals = enrichment
        .reminders
        .iter()
        .map(|reminder| {
            proposal(
                "create_reminder",
                "Create reminder",
                &CreateReminderPayload {
                    text: reminder.text.clone(),
                    remind_at: reminder.remind_at.clone(),
                    item_id: None,
                    source_text: Some(text.to_string()),
                },
            )
        })
        .collect::<AppResult<Vec<_>>>()?;
    Ok(AssistantActionResult {
        title: "Reminders".to_string(),
        body: if enrichment.reminders.is_empty() {
            "No reminders found.".to_string()
        } else {
            enrichment
                .reminders
                .iter()
                .map(|reminder| reminder.text.clone())
                .collect::<Vec<_>>()
                .join("\n")
        },
        item_ids: Vec::new(),
        proposals,
        provider_used: false,
    })
}

fn apply_tags_action(text: &str, item_ids: &[String]) -> AppResult<AssistantActionResult> {
    let enrichment = processor::enrich_with_local_rules(text);
    let proposals = enrichment
        .tags
        .iter()
        .map(|tag| {
            proposal(
                "apply_tag",
                &format!("Apply tag {tag}"),
                &ApplyTagPayload {
                    tag: tag.clone(),
                    item_ids: item_ids.to_vec(),
                },
            )
        })
        .collect::<AppResult<Vec<_>>>()?;
    Ok(AssistantActionResult {
        title: "Tags".to_string(),
        body: enrichment.tags.join(", "),
        item_ids: item_ids.to_vec(),
        proposals,
        provider_used: false,
    })
}

fn archive_items_action(item_ids: Vec<String>) -> AppResult<AssistantActionResult> {
    if item_ids.is_empty() {
        return Err(AppError::InvalidRequest(
            "At least one item is required.".to_string(),
        ));
    }
    Ok(AssistantActionResult {
        title: "Archive items".to_string(),
        body: format!("Archive {} item(s).", item_ids.len()),
        item_ids: item_ids.clone(),
        proposals: vec![proposal(
            "archive_items",
            "Archive items",
            &ItemIdsPayload { item_ids },
        )?],
        provider_used: false,
    })
}

fn search_action(
    state: &AppState,
    scope: &AssistantActionScope,
) -> AppResult<AssistantActionResult> {
    let query = scope
        .query
        .clone()
        .or_else(|| scope.text.clone())
        .unwrap_or_default();
    let conn = state
        .conn
        .lock()
        .map_err(|_| AppError::InvalidRequest("Database connection is unavailable".to_string()))?;
    let items = db::search_hydrated_items(&conn, &query)?;
    Ok(AssistantActionResult {
        title: "Search results".to_string(),
        body: format!("Found {} matching items.", items.len()),
        item_ids: items.into_iter().map(|item| item.item.id).collect(),
        proposals: Vec::new(),
        provider_used: false,
    })
}

fn summarize_today_action(state: &AppState) -> AppResult<AssistantActionResult> {
    let conn = state
        .conn
        .lock()
        .map_err(|_| AppError::InvalidRequest("Database connection is unavailable".to_string()))?;
    let items = db::list_hydrated_items(&conn)?;
    Ok(summarize_items_result("Today", items))
}

fn summarize_items_action(
    state: &AppState,
    scope: &AssistantActionScope,
) -> AppResult<AssistantActionResult> {
    let ids = scope_item_ids(scope);
    let conn = state
        .conn
        .lock()
        .map_err(|_| AppError::InvalidRequest("Database connection is unavailable".to_string()))?;
    let items = ids
        .iter()
        .map(|item_id| db::get_hydrated_item(&conn, item_id))
        .collect::<AppResult<Vec<_>>>()?;
    Ok(summarize_items_result("Selected items", items))
}

fn summarize_items_result(title: &str, items: Vec<HydratedInboxItem>) -> AssistantActionResult {
    let todo_count = items
        .iter()
        .flat_map(|item| item.todos.iter())
        .filter(|todo| !todo.completed)
        .count();
    let reminder_count = items
        .iter()
        .flat_map(|item| item.reminders.iter())
        .filter(|reminder| reminder.status == "scheduled")
        .count();
    let item_lines = items
        .iter()
        .take(5)
        .map(|item| format!("{}: {}", item.item.title, item.item.summary))
        .collect::<Vec<_>>();
    let mut body = format!(
        "{} active item(s), {} open todo(s), {} scheduled reminder(s).",
        items.len(),
        todo_count,
        reminder_count
    );
    if !item_lines.is_empty() {
        body.push('\n');
        body.push_str(&item_lines.join("\n"));
    }
    AssistantActionResult {
        title: title.to_string(),
        body,
        item_ids: items.into_iter().map(|item| item.item.id).collect(),
        proposals: Vec::new(),
        provider_used: false,
    }
}

fn apply_single_todo(
    state: &AppState,
    item_id: &str,
    text: String,
    due_at: Option<String>,
) -> AppResult<()> {
    let conn = state
        .conn
        .lock()
        .map_err(|_| AppError::InvalidRequest("Database connection is unavailable".to_string()))?;
    let mut enrichment = processor::enrich_with_local_rules(&text);
    enrichment.todos = vec![TodoSuggestion { text, due_at }];
    db::apply_enrichment(&conn, item_id, &enrichment)
}

fn apply_single_reminder(
    state: &AppState,
    item_id: &str,
    text: String,
    remind_at: Option<String>,
) -> AppResult<()> {
    let conn = state
        .conn
        .lock()
        .map_err(|_| AppError::InvalidRequest("Database connection is unavailable".to_string()))?;
    let mut enrichment = processor::enrich_with_local_rules(&text);
    enrichment.reminders = vec![ReminderSuggestion {
        text,
        remind_at: Some(remind_at.unwrap_or_else(now_string)),
    }];
    db::apply_enrichment(&conn, item_id, &enrichment)
}

fn provider_required(action_kind: &AssistantActionKind) -> bool {
    matches!(
        action_kind,
        AssistantActionKind::RewriteText
            | AssistantActionKind::TranslateZh
            | AssistantActionKind::TranslateEn
    )
}

fn scope_text(scope: &AssistantActionScope) -> String {
    scope.text.as_deref().unwrap_or("").to_string()
}

fn scope_item_ids(scope: &AssistantActionScope) -> Vec<String> {
    let mut item_ids = Vec::new();
    if let Some(item_id) = &scope.item_id {
        item_ids.push(item_id.clone());
    }
    item_ids.extend(scope.item_ids.clone());
    item_ids.sort();
    item_ids.dedup();
    item_ids
}

fn compact_text(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn truncate_summary(text: &str) -> String {
    let compact = compact_text(text);
    if compact.chars().count() <= 140 {
        compact
    } else {
        format!("{}...", compact.chars().take(140).collect::<String>())
    }
}

fn proposal<T: Serialize>(
    kind: &str,
    label: &str,
    payload: &T,
) -> AppResult<AssistantActionProposal> {
    let payload_json = serde_json::to_string(payload).map_err(|_| {
        AppError::InvalidRequest("Assistant proposal payload was invalid.".to_string())
    })?;
    Ok(AssistantActionProposal {
        id: Uuid::new_v4().to_string(),
        kind: kind.to_string(),
        label: label.to_string(),
        payload_json,
    })
}

fn parse_payload<T: for<'de> Deserialize<'de>>(payload_json: &str) -> AppResult<T> {
    serde_json::from_str(payload_json).map_err(|_| {
        AppError::InvalidRequest("Assistant proposal payload was invalid.".to_string())
    })
}

fn now_string() -> String {
    Utc::now().to_rfc3339()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct CreateCardPayload {
    text: String,
    source_label: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct CreateTodoPayload {
    text: String,
    due_at: Option<String>,
    source_text: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct CreateReminderPayload {
    text: String,
    remind_at: Option<String>,
    item_id: Option<String>,
    source_text: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct ApplyTagPayload {
    tag: String,
    item_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct ItemIdsPayload {
    item_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct RetryItemsPayload {}

#[cfg(test)]
mod tests {
    use crate::models::{AppSettings, AssistantActionKind, AssistantActionScope};

    use super::{run_local_action, run_provider_action_for_test};

    #[test]
    fn clean_text_returns_save_card_proposal() {
        let result = run_local_action(
            AssistantActionKind::CleanText,
            AssistantActionScope::typed_input(" hello\r\n world "),
        )
        .unwrap();

        assert_eq!(result.title, "Clean text");
        assert!(result.body.contains("hello world"));
        assert!(result
            .proposals
            .iter()
            .any(|proposal| proposal.kind == "create_card"));
    }

    #[test]
    fn extract_todos_returns_create_todo_proposals() {
        let result = run_local_action(
            AssistantActionKind::ExtractTodos,
            AssistantActionScope::typed_input("明天提醒我提交发票"),
        )
        .unwrap();

        assert!(result
            .proposals
            .iter()
            .any(|proposal| proposal.kind == "create_todo"));
    }

    #[test]
    fn provider_required_action_requires_permission() {
        let settings = AppSettings::default();
        let error =
            run_provider_action_for_test(AssistantActionKind::RewriteText, &settings).unwrap_err();

        assert_eq!(error.user_message(), "Local-only mode is enabled.");
    }
}
