use crate::db;
use crate::errors::{AppError, AppResult};
use crate::models::{
    AppSettings, ApplyAssistantProposalInput, AssistantActionHistoryEntry, AssistantActionRequest,
    AssistantActionResponse, AssistantActionResult, CreateTextItem, DueReminder, HydratedInboxItem,
    ImportMetadata, InboxItem, ProviderTestRequest, ProviderTestResult, ReminderRecord,
    RunAssistantActionV2Input, SavedAssistantAction, TodoRecord, WatchedFolder,
    WatchedFolderScanResult,
};
use crate::processor;
use rusqlite::Connection;
use serde::Serialize;
use std::io::{Error, ErrorKind};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::State;
use tauri_plugin_notification::NotificationExt;

pub struct AppState {
    pub conn: Mutex<Connection>,
}

#[derive(Debug, Clone, Serialize)]
pub struct FolderIngestResult {
    pub items: Vec<InboxItem>,
    pub failed_count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct ProcessingBatchResult {
    pub processed_count: usize,
    pub failed_count: usize,
    pub items: Vec<HydratedInboxItem>,
}

#[derive(Debug, Clone, serde::Deserialize)]
pub struct UpdateItemInput {
    pub item_id: String,
    pub title: Option<String>,
    pub summary: Option<String>,
}

#[derive(Debug, Clone, serde::Deserialize)]
pub struct CreateReminderInput {
    pub item_id: String,
    pub text: String,
    pub remind_at: String,
}

#[derive(Debug, Clone, serde::Deserialize)]
pub struct SnoozeReminderInput {
    pub reminder_id: String,
    pub remind_at: String,
}

pub fn create_text_item_in_state(state: &AppState, input: CreateTextItem) -> AppResult<InboxItem> {
    let conn = state.conn.lock().map_err(|_| {
        crate::errors::AppError::InvalidRequest("Database connection is unavailable".to_string())
    })?;
    db::insert_text_item(&conn, input)
}

pub fn list_items_in_state(state: &AppState) -> AppResult<Vec<InboxItem>> {
    let conn = state.conn.lock().map_err(|_| {
        crate::errors::AppError::InvalidRequest("Database connection is unavailable".to_string())
    })?;
    db::list_items(&conn)
}

pub fn list_hydrated_items_in_state(state: &AppState) -> AppResult<Vec<HydratedInboxItem>> {
    let conn = state.conn.lock().map_err(|_| {
        crate::errors::AppError::InvalidRequest("Database connection is unavailable".to_string())
    })?;
    db::list_hydrated_items(&conn)
}

pub fn list_import_metadata_in_state(
    state: &AppState,
    item_id: String,
) -> AppResult<Vec<ImportMetadata>> {
    let conn = lock_conn(state)?;
    db::list_import_metadata(&conn, &item_id)
}

pub fn list_watched_folders_in_state(state: &AppState) -> AppResult<Vec<WatchedFolder>> {
    let conn = lock_conn(state)?;
    db::list_watched_folders(&conn)
}

pub fn list_saved_assistant_actions_in_state(
    state: &AppState,
) -> AppResult<Vec<SavedAssistantAction>> {
    let conn = lock_conn(state)?;
    db::list_saved_assistant_actions(&conn)
}

pub fn save_assistant_action_in_state(
    state: &AppState,
    action: SavedAssistantAction,
) -> AppResult<SavedAssistantAction> {
    let conn = lock_conn(state)?;
    db::save_assistant_action(&conn, &action)
}

pub fn delete_assistant_action_in_state(state: &AppState, action_id: String) -> AppResult<()> {
    let conn = lock_conn(state)?;
    db::delete_assistant_action(&conn, &action_id)
}

pub fn list_assistant_action_history_in_state(
    state: &AppState,
    limit: i64,
) -> AppResult<Vec<AssistantActionHistoryEntry>> {
    let conn = lock_conn(state)?;
    db::list_assistant_action_history(&conn, limit)
}

pub fn add_watched_folder_in_state(state: &AppState, path: String) -> AppResult<WatchedFolder> {
    let folder = crate::watchers::normalize_watch_path(&path).map_err(AppError::InvalidRequest)?;
    let conn = lock_conn(state)?;
    db::insert_watched_folder(&conn, &folder.display().to_string())
}

pub fn update_watched_folder_in_state(
    state: &AppState,
    folder_id: String,
    enabled: bool,
) -> AppResult<WatchedFolder> {
    let conn = lock_conn(state)?;
    db::update_watched_folder(&conn, &folder_id, enabled)
}

pub fn remove_watched_folder_in_state(state: &AppState, folder_id: String) -> AppResult<()> {
    let conn = lock_conn(state)?;
    db::remove_watched_folder(&conn, &folder_id)
}

pub fn scan_watched_folder_in_state(
    state: &AppState,
    folder_id: String,
) -> AppResult<WatchedFolderScanResult> {
    let folder = {
        let conn = lock_conn(state)?;
        db::get_watched_folder(&conn, &folder_id)?
    };

    if !folder.enabled {
        let message = "Watched folder is disabled.";
        if let Ok(conn) = lock_conn(state) {
            let _ = db::record_watched_folder_scan(&conn, &folder.id, 0, 1, 0, Some(message));
        }
        return Err(AppError::InvalidRequest(message.to_string()));
    }

    let files = match crate::watchers::scan_folder_once(Path::new(&folder.path)) {
        Ok(files) => files,
        Err(error) => {
            let message = folder_scan_io_error_message(&error);
            if let Ok(conn) = lock_conn(state) {
                let _ = db::record_watched_folder_scan(&conn, &folder.id, 0, 1, 0, Some(&message));
            }
            return Err(AppError::InvalidRequest(message));
        }
    };

    let mut items = Vec::new();
    let mut failed_count = 0_i64;
    let mut duplicate_count = 0_i64;

    for file in files {
        let candidate = match crate::watch_runtime::prepare_import_candidate(&file) {
            Ok(candidate) => candidate,
            Err(_) => {
                failed_count += 1;
                continue;
            }
        };

        let imported = {
            let conn = lock_conn(state)?;
            crate::watch_runtime::import_prepared_candidate(&conn, candidate)
        };

        match imported {
            Ok(result) => {
                if let Some(item) = result.item {
                    items.push(item);
                } else {
                    let _duplicate_of_item_id = result.duplicate_of_item_id;
                    duplicate_count += 1;
                }
            }
            Err(_) => failed_count += 1,
        }
    }

    let imported_count = i64::try_from(items.len()).unwrap_or(i64::MAX);
    let folder = {
        let conn = lock_conn(state)?;
        db::record_watched_folder_scan(
            &conn,
            &folder.id,
            imported_count,
            failed_count,
            duplicate_count,
            None,
        )?
    };

    Ok(WatchedFolderScanResult {
        folder,
        items,
        imported_count,
        failed_count,
        duplicate_count,
    })
}

pub fn scan_all_watched_folders_in_state(
    state: &AppState,
) -> AppResult<Vec<WatchedFolderScanResult>> {
    let folders = list_watched_folders_in_state(state)?;
    let mut results = Vec::new();
    for folder in folders.into_iter().filter(|folder| folder.enabled) {
        let folder_id = folder.id.clone();
        match scan_watched_folder_in_state(state, folder_id.clone()) {
            Ok(result) => results.push(result),
            Err(error) => {
                let message = error.user_message().to_string();
                let folder = match lock_conn(state)
                    .and_then(|conn| db::get_watched_folder(&conn, &folder_id))
                {
                    Ok(folder) => folder,
                    Err(_) => WatchedFolder {
                        last_error: Some(message.clone()),
                        imported_count: 0,
                        failed_count: 1,
                        duplicate_count: 0,
                        ..folder
                    },
                };
                results.push(WatchedFolderScanResult {
                    folder,
                    items: Vec::new(),
                    imported_count: 0,
                    failed_count: 1,
                    duplicate_count: 0,
                });
            }
        }
    }
    Ok(results)
}

pub fn search_items_in_state(state: &AppState, query: String) -> AppResult<Vec<HydratedInboxItem>> {
    let conn = state.conn.lock().map_err(|_| {
        crate::errors::AppError::InvalidRequest("Database connection is unavailable".to_string())
    })?;
    db::search_hydrated_items(&conn, &query)
}

pub fn create_file_item_in_state(state: &AppState, path: String) -> Result<InboxItem, String> {
    let path = validate_file_import_path(&path)?;
    let text = crate::files::text_for_file_capture(Path::new(path))
        .map_err(|error| file_import_io_error_message(&error))?;
    let details = crate::files::read_file_details(Path::new(path))
        .map_err(|error| file_import_io_error_message(&error))?;
    let hash = crate::files::content_hash_for_file(Path::new(path))
        .map_err(|error| file_import_io_error_message(&error))?;
    let conn = state.conn.lock().map_err(|_| {
        crate::errors::AppError::InvalidRequest("Database connection is unavailable".to_string())
            .user_message()
            .to_string()
    })?;
    let metadata = crate::files::import_metadata_from_details("", &details, Some(hash));
    db::insert_file_item_with_import_metadata(&conn, text, path.to_string(), metadata)
        .map_err(|error| error.user_message().to_string())
}

fn validate_file_import_path(path: &str) -> Result<&str, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        Err("File path is required.".to_string())
    } else {
        Ok(trimmed)
    }
}

fn file_import_io_error_message(error: &Error) -> String {
    match error.kind() {
        ErrorKind::NotFound => "File path was not found.".to_string(),
        ErrorKind::PermissionDenied => {
            "AI Inbox does not have permission to read this file.".to_string()
        }
        ErrorKind::InvalidInput => "Selected path is not a file.".to_string(),
        _ => "Could not read file metadata.".to_string(),
    }
}

fn folder_scan_io_error_message(error: &Error) -> String {
    match error.kind() {
        ErrorKind::NotFound => "Watch folder path was not found.".to_string(),
        ErrorKind::PermissionDenied => {
            "AI Inbox does not have permission to read this folder.".to_string()
        }
        _ => "Could not scan watched folder.".to_string(),
    }
}

pub fn ingest_files_once_in_state(state: &AppState, files: Vec<PathBuf>) -> FolderIngestResult {
    let mut items = Vec::new();
    let mut failed_count = 0;

    for file in files {
        match create_file_item_in_state(state, file.display().to_string()) {
            Ok(item) => items.push(item),
            Err(_) => failed_count += 1,
        }
    }

    FolderIngestResult {
        items,
        failed_count,
    }
}

pub fn process_item_in_state(state: &AppState, item_id: String) -> AppResult<InboxItem> {
    let (item, settings) = mark_processing_get_item_and_settings(state, &item_id)?;
    let config = crate::provider_runtime::resolve_background_processing_provider(&settings);
    let enrichment = match enrich_extracted_text(&item.extracted_text, &config) {
        Ok(enrichment) => enrichment,
        Err(error) => {
            mark_item_failed_best_effort(state, &item_id, error.user_message());
            return Err(error);
        }
    };
    apply_enrichment_and_get_item(state, &item_id, &enrichment)
}

pub fn process_hydrated_item_in_state(
    state: &AppState,
    item_id: String,
) -> AppResult<HydratedInboxItem> {
    process_item_in_state(state, item_id.clone())?;
    let conn = lock_conn(state)?;
    db::get_hydrated_item(&conn, &item_id)
}

pub fn process_all_pending_in_state(state: &AppState) -> AppResult<ProcessingBatchResult> {
    process_items_with_status_in_state(state, "pending")
}

pub fn retry_failed_items_in_state(state: &AppState) -> AppResult<ProcessingBatchResult> {
    process_items_with_status_in_state(state, "failed")
}

fn process_items_with_status_in_state(
    state: &AppState,
    status: &str,
) -> AppResult<ProcessingBatchResult> {
    let items = {
        let conn = lock_conn(state)?;
        db::list_items_by_status(&conn, status)?
    };
    let mut processed = Vec::new();
    let mut failed_count = 0;

    for item in items {
        match process_hydrated_item_in_state(state, item.id.clone()) {
            Ok(item) => processed.push(item),
            Err(_) => failed_count += 1,
        }
    }

    Ok(ProcessingBatchResult {
        processed_count: processed.len(),
        failed_count,
        items: processed,
    })
}

pub fn update_item_in_state(
    state: &AppState,
    input: UpdateItemInput,
) -> AppResult<HydratedInboxItem> {
    let conn = lock_conn(state)?;
    db::update_item_content(&conn, &input.item_id, input.title, input.summary)?;
    db::get_hydrated_item(&conn, &input.item_id)
}

pub fn archive_item_in_state(state: &AppState, item_id: String) -> AppResult<InboxItem> {
    let conn = lock_conn(state)?;
    db::archive_item(&conn, &item_id)
}

pub fn delete_item_in_state(state: &AppState, item_id: String) -> AppResult<InboxItem> {
    let conn = lock_conn(state)?;
    db::delete_item(&conn, &item_id)
}

pub fn update_todo_in_state(
    state: &AppState,
    todo_id: String,
    completed: bool,
) -> AppResult<TodoRecord> {
    let conn = lock_conn(state)?;
    db::update_todo_completion(&conn, &todo_id, completed)
}

pub fn create_reminder_in_state(
    state: &AppState,
    input: CreateReminderInput,
) -> AppResult<ReminderRecord> {
    let conn = lock_conn(state)?;
    db::create_reminder(&conn, &input.item_id, input.text, input.remind_at)
}

pub fn snooze_reminder_in_state(
    state: &AppState,
    input: SnoozeReminderInput,
) -> AppResult<ReminderRecord> {
    let conn = lock_conn(state)?;
    db::snooze_reminder(&conn, &input.reminder_id, input.remind_at)
}

pub fn list_due_reminders_in_state(state: &AppState, now: String) -> AppResult<Vec<DueReminder>> {
    let conn = lock_conn(state)?;
    db::list_due_reminders(&conn, &now)
}

pub fn mark_reminder_sent_in_state(
    state: &AppState,
    reminder_id: String,
) -> AppResult<ReminderRecord> {
    let conn = lock_conn(state)?;
    db::mark_reminder_sent(&conn, &reminder_id)
}

pub fn get_settings_in_state(state: &AppState) -> AppResult<AppSettings> {
    let conn = lock_conn(state)?;
    db::get_app_settings(&conn)
}

pub fn save_settings_in_state(state: &AppState, settings: AppSettings) -> AppResult<AppSettings> {
    let conn = lock_conn(state)?;
    db::save_app_settings(&conn, &settings)
}

pub fn test_provider_in_state(
    state: &AppState,
    input: ProviderTestRequest,
) -> AppResult<ProviderTestResult> {
    let settings = get_settings_in_state(state)?;
    crate::provider_runtime::test_provider_config(&settings, input.api_key.as_deref())
}

pub fn run_assistant_action_in_state(
    state: &AppState,
    input: AssistantActionRequest,
) -> AppResult<AssistantActionResponse> {
    let action = input.action.trim();
    match action {
        "clean_text" => Ok(AssistantActionResponse {
            title: "Clean text".to_string(),
            body: compact_text(input.text.as_deref().unwrap_or("")),
            item_ids: Vec::new(),
        }),
        "summarize_text" => Ok(AssistantActionResponse {
            title: "Summary".to_string(),
            body: truncate_summary(&compact_text(input.text.as_deref().unwrap_or(""))),
            item_ids: Vec::new(),
        }),
        "summarize_item" => {
            let item_id = input.item_id.ok_or_else(|| {
                crate::errors::AppError::InvalidRequest("Item id is required".to_string())
            })?;
            let conn = lock_conn(state)?;
            let item = db::get_item(&conn, &item_id)?;
            Ok(AssistantActionResponse {
                title: item.title.clone(),
                body: if item.summary.trim().is_empty() {
                    truncate_summary(&compact_text(&item.extracted_text))
                } else {
                    item.summary
                },
                item_ids: vec![item.id],
            })
        }
        "search" => {
            let query = input.query.or(input.text).unwrap_or_default();
            let conn = lock_conn(state)?;
            let items = db::search_hydrated_items(&conn, &query)?;
            Ok(AssistantActionResponse {
                title: "Search results".to_string(),
                body: format!("Found {} matching items.", items.len()),
                item_ids: items.into_iter().map(|item| item.item.id).collect(),
            })
        }
        _ => Err(crate::errors::AppError::InvalidRequest(format!(
            "Unsupported assistant action: {action}"
        ))),
    }
}

pub fn run_assistant_action_v2_in_state(
    state: &AppState,
    input: RunAssistantActionV2Input,
) -> AppResult<AssistantActionResult> {
    crate::actions::run_action_in_state(state, input)
}

pub fn apply_assistant_proposal_in_state(
    state: &AppState,
    input: ApplyAssistantProposalInput,
) -> AppResult<AssistantActionResult> {
    crate::actions::apply_proposal_in_state(state, input)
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

fn mark_processing_get_item_and_settings(
    state: &AppState,
    item_id: &str,
) -> AppResult<(InboxItem, AppSettings)> {
    let result: AppResult<(InboxItem, AppSettings)> = (|| {
        let conn = lock_conn(state)?;
        db::mark_item_processing(&conn, item_id)?;
        let item = db::get_item(&conn, item_id)?;
        let settings = db::get_app_settings(&conn)?;
        Ok((item, settings))
    })();

    if let Err(error) = &result {
        mark_item_failed_best_effort(state, item_id, error.user_message());
    }

    result
}

fn enrich_extracted_text(
    text: &str,
    config: &crate::models::ProviderConfig,
) -> AppResult<crate::models::Enrichment> {
    if config.local_only || matches!(config.mode, crate::models::ProviderMode::Basic) {
        return Ok(processor::enrich_with_local_rules(text));
    }

    crate::providers::enrich_with_provider_blocking(config, text, None)
        .map_err(|_| AppError::InvalidRequest("Provider processing failed.".to_string()))
}

fn apply_enrichment_and_get_item(
    state: &AppState,
    item_id: &str,
    enrichment: &crate::models::Enrichment,
) -> AppResult<InboxItem> {
    let result = (|| {
        let conn = lock_conn(state)?;
        db::apply_enrichment(&conn, item_id, enrichment)?;
        db::get_item(&conn, item_id)
    })();

    if let Err(error) = &result {
        mark_item_failed_best_effort(state, item_id, error.user_message());
    }

    result
}

fn mark_item_failed_best_effort(state: &AppState, item_id: &str, message: &str) {
    if let Ok(conn) = lock_conn(state) {
        let _ = db::mark_item_failed(&conn, item_id, message);
    }
}

fn lock_conn(state: &AppState) -> AppResult<std::sync::MutexGuard<'_, Connection>> {
    state.conn.lock().map_err(|_| {
        crate::errors::AppError::InvalidRequest("Database connection is unavailable".to_string())
    })
}

#[tauri::command]
pub fn create_text_item(
    state: State<'_, AppState>,
    input: CreateTextItem,
) -> Result<InboxItem, String> {
    create_text_item_in_state(&state, input).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn create_file_item(state: State<'_, AppState>, path: String) -> Result<InboxItem, String> {
    create_file_item_in_state(&state, path)
}

#[tauri::command]
pub fn list_items(state: State<'_, AppState>) -> Result<Vec<InboxItem>, String> {
    list_items_in_state(&state).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn list_hydrated_items(state: State<'_, AppState>) -> Result<Vec<HydratedInboxItem>, String> {
    list_hydrated_items_in_state(&state).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn list_import_metadata(
    state: State<'_, AppState>,
    item_id: String,
) -> Result<Vec<ImportMetadata>, String> {
    list_import_metadata_in_state(&state, item_id).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn list_watched_folders(state: State<'_, AppState>) -> Result<Vec<WatchedFolder>, String> {
    list_watched_folders_in_state(&state).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn list_saved_assistant_actions(
    state: State<'_, AppState>,
) -> Result<Vec<SavedAssistantAction>, String> {
    list_saved_assistant_actions_in_state(&state).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn save_assistant_action(
    state: State<'_, AppState>,
    action: SavedAssistantAction,
) -> Result<SavedAssistantAction, String> {
    save_assistant_action_in_state(&state, action).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn delete_assistant_action(
    state: State<'_, AppState>,
    action_id: String,
) -> Result<(), String> {
    delete_assistant_action_in_state(&state, action_id)
        .map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn list_assistant_action_history(
    state: State<'_, AppState>,
    limit: i64,
) -> Result<Vec<AssistantActionHistoryEntry>, String> {
    list_assistant_action_history_in_state(&state, limit)
        .map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn add_watched_folder(
    state: State<'_, AppState>,
    path: String,
) -> Result<WatchedFolder, String> {
    add_watched_folder_in_state(&state, path).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn update_watched_folder(
    state: State<'_, AppState>,
    folder_id: String,
    enabled: bool,
) -> Result<WatchedFolder, String> {
    update_watched_folder_in_state(&state, folder_id, enabled)
        .map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn remove_watched_folder(state: State<'_, AppState>, folder_id: String) -> Result<(), String> {
    remove_watched_folder_in_state(&state, folder_id)
        .map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn scan_watched_folder(
    state: State<'_, AppState>,
    folder_id: String,
) -> Result<WatchedFolderScanResult, String> {
    scan_watched_folder_in_state(&state, folder_id)
        .map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn scan_all_watched_folders(
    state: State<'_, AppState>,
) -> Result<Vec<WatchedFolderScanResult>, String> {
    scan_all_watched_folders_in_state(&state).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn search_items(
    state: State<'_, AppState>,
    query: String,
) -> Result<Vec<HydratedInboxItem>, String> {
    search_items_in_state(&state, query).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn process_item(state: State<'_, AppState>, item_id: String) -> Result<InboxItem, String> {
    process_item_in_state(&state, item_id).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn process_hydrated_item(
    state: State<'_, AppState>,
    item_id: String,
) -> Result<HydratedInboxItem, String> {
    process_hydrated_item_in_state(&state, item_id)
        .map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn process_all_pending(state: State<'_, AppState>) -> Result<ProcessingBatchResult, String> {
    process_all_pending_in_state(&state).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn retry_failed_items(state: State<'_, AppState>) -> Result<ProcessingBatchResult, String> {
    retry_failed_items_in_state(&state).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn update_item(
    state: State<'_, AppState>,
    input: UpdateItemInput,
) -> Result<HydratedInboxItem, String> {
    update_item_in_state(&state, input).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn archive_item(state: State<'_, AppState>, item_id: String) -> Result<InboxItem, String> {
    archive_item_in_state(&state, item_id).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn delete_item(state: State<'_, AppState>, item_id: String) -> Result<InboxItem, String> {
    delete_item_in_state(&state, item_id).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn update_todo(
    state: State<'_, AppState>,
    todo_id: String,
    completed: bool,
) -> Result<TodoRecord, String> {
    update_todo_in_state(&state, todo_id, completed)
        .map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn create_reminder(
    state: State<'_, AppState>,
    input: CreateReminderInput,
) -> Result<ReminderRecord, String> {
    create_reminder_in_state(&state, input).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn snooze_reminder(
    state: State<'_, AppState>,
    input: SnoozeReminderInput,
) -> Result<ReminderRecord, String> {
    snooze_reminder_in_state(&state, input).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn list_due_reminders(
    state: State<'_, AppState>,
    now: String,
) -> Result<Vec<DueReminder>, String> {
    list_due_reminders_in_state(&state, now).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn mark_reminder_sent(
    state: State<'_, AppState>,
    reminder_id: String,
) -> Result<ReminderRecord, String> {
    mark_reminder_sent_in_state(&state, reminder_id)
        .map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    get_settings_in_state(&state).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn save_settings(
    state: State<'_, AppState>,
    settings: AppSettings,
) -> Result<AppSettings, String> {
    save_settings_in_state(&state, settings).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn test_provider(
    state: State<'_, AppState>,
    input: ProviderTestRequest,
) -> Result<ProviderTestResult, String> {
    test_provider_in_state(&state, input).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn run_assistant_action(
    state: State<'_, AppState>,
    input: AssistantActionRequest,
) -> Result<AssistantActionResponse, String> {
    run_assistant_action_in_state(&state, input).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn run_assistant_action_v2(
    state: State<'_, AppState>,
    input: RunAssistantActionV2Input,
) -> Result<AssistantActionResult, String> {
    run_assistant_action_v2_in_state(&state, input)
        .map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn apply_assistant_proposal(
    state: State<'_, AppState>,
    input: ApplyAssistantProposalInput,
) -> Result<AssistantActionResult, String> {
    apply_assistant_proposal_in_state(&state, input)
        .map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn validate_watch_folder(path: String) -> Result<String, String> {
    crate::watchers::normalize_watch_path(&path).map(|path| path.display().to_string())
}

#[tauri::command]
pub fn ingest_folder_once(
    state: State<'_, AppState>,
    path: String,
) -> Result<FolderIngestResult, String> {
    let folder = crate::watchers::normalize_watch_path(&path)?;
    let files = crate::watchers::scan_folder_once(&folder)
        .map_err(|error| folder_scan_io_error_message(&error))?;
    Ok(ingest_files_once_in_state(&state, files))
}

#[tauri::command]
pub fn preview_notification(
    app: tauri::AppHandle,
    title: String,
    body: String,
) -> Result<(), String> {
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrate;
    use crate::models::{ProviderMode, ProviderTestRequest, SourceType};
    use rusqlite::Connection;
    use std::sync::Mutex;

    fn test_state() -> AppState {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        AppState {
            conn: Mutex::new(conn),
        }
    }

    fn sample_create_text_item(text: &str) -> CreateTextItem {
        CreateTextItem {
            text: text.to_string(),
            source_type: SourceType::ManualText,
            source_label: Some("Manual".to_string()),
        }
    }

    #[test]
    fn command_helpers_create_and_list_items() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        let state = AppState {
            conn: Mutex::new(conn),
        };

        let item = create_text_item_in_state(
            &state,
            crate::models::CreateTextItem {
                text: "Capture this for later".to_string(),
                source_type: SourceType::ManualText,
                source_label: Some("Manual".to_string()),
            },
        )
        .unwrap();

        assert_eq!(item.source_type, SourceType::ManualText);
        assert_eq!(item.original_text, "Capture this for later");

        let items = list_items_in_state(&state).unwrap();
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].id, item.id);
    }

    #[test]
    fn processing_marks_item_as_processed() {
        let conn = rusqlite::Connection::open_in_memory().unwrap();
        crate::db::migrate(&conn).unwrap();
        let state = AppState {
            conn: Mutex::new(conn),
        };

        let item = create_text_item_in_state(
            &state,
            CreateTextItem {
                text: "今晚提醒我提交周报，很重要".to_string(),
                source_type: SourceType::ManualText,
                source_label: None,
            },
        )
        .unwrap();

        process_item_in_state(&state, item.id.clone()).unwrap();
        let items = list_items_in_state(&state).unwrap();
        assert_eq!(items[0].status, "processed");
        assert!(items[0].summary.contains("周报"));
    }

    #[test]
    fn processing_uses_local_rules_when_local_only_is_enabled() {
        let state = test_state();
        let item = create_text_item_in_state(&state, sample_create_text_item("明天提醒我提交发票"))
            .unwrap();

        save_settings_in_state(&state, AppSettings::default()).unwrap();
        let processed = process_hydrated_item_in_state(&state, item.id).unwrap();

        assert_eq!(processed.item.status, "processed");
        assert!(processed
            .todos
            .iter()
            .any(|todo| todo.text.contains("提交发票")));
    }

    #[test]
    fn processing_does_not_send_without_explicit_consent() {
        let state = test_state();
        save_settings_in_state(
            &state,
            AppSettings {
                provider_mode: ProviderMode::OpenAiCompatible,
                base_url: Some("https://api.example.com/v1".to_string()),
                model: Some("gpt-4o-mini".to_string()),
                local_only: false,
                send_for_enrichment: false,
            },
        )
        .unwrap();

        let item = create_text_item_in_state(&state, sample_create_text_item("hello")).unwrap();
        let settings = get_settings_in_state(&state).unwrap();
        let policy = crate::provider_runtime::resolve_background_processing_provider(&settings);
        let processed = process_hydrated_item_in_state(&state, item.id).unwrap();

        assert_eq!(policy.mode, ProviderMode::Basic);
        assert_eq!(processed.item.status, "processed");
        assert!(processed.item.error_message.is_none());
    }

    #[test]
    fn enrichment_helper_uses_default_local_provider_without_db() {
        let config = crate::providers::default_provider_config();
        let enrichment = enrich_extracted_text("今晚提醒我提交周报", &config).unwrap();

        assert!(enrichment.summary.contains("周报"));
        assert!(enrichment.tags.contains(&"工作".to_string()));
    }

    #[test]
    fn test_provider_allows_ollama_without_session_key() {
        let state = test_state();
        save_settings_in_state(
            &state,
            AppSettings {
                provider_mode: ProviderMode::Ollama,
                base_url: Some("http://localhost:11434/v1".to_string()),
                model: Some("llama3.1".to_string()),
                local_only: false,
                send_for_enrichment: true,
            },
        )
        .unwrap();

        let result = test_provider_in_state(&state, ProviderTestRequest { api_key: None }).unwrap();

        assert_eq!(result.mode, ProviderMode::Ollama);
    }

    #[test]
    fn test_provider_uses_openai_compatible_session_key() {
        let state = test_state();
        save_settings_in_state(
            &state,
            AppSettings {
                provider_mode: ProviderMode::OpenAiCompatible,
                base_url: Some("https://api.example.com/v1".to_string()),
                model: Some("gpt-4o-mini".to_string()),
                local_only: false,
                send_for_enrichment: true,
            },
        )
        .unwrap();

        let result = test_provider_in_state(
            &state,
            ProviderTestRequest {
                api_key: Some("session-key".to_string()),
            },
        )
        .unwrap();

        assert_eq!(result.mode, ProviderMode::OpenAiCompatible);
        assert_eq!(result.status, "validated");
    }

    #[test]
    fn rejects_blank_file_import_path_before_reading_metadata() {
        assert_eq!(
            validate_file_import_path("   ").unwrap_err(),
            "File path is required."
        );
    }

    #[test]
    fn maps_file_import_io_errors_to_ui_safe_messages() {
        assert_eq!(
            file_import_io_error_message(&Error::new(ErrorKind::NotFound, "os path detail")),
            "File path was not found."
        );
        assert_eq!(
            file_import_io_error_message(&Error::new(
                ErrorKind::PermissionDenied,
                "os path detail",
            )),
            "AI Inbox does not have permission to read this file."
        );
        assert_eq!(
            file_import_io_error_message(&Error::new(ErrorKind::InvalidInput, "os path detail")),
            "Selected path is not a file."
        );
        assert_eq!(
            file_import_io_error_message(&Error::new(ErrorKind::Other, "os path detail")),
            "Could not read file metadata."
        );
    }

    #[test]
    fn maps_folder_scan_io_errors_to_ui_safe_messages() {
        assert_eq!(
            folder_scan_io_error_message(&Error::new(ErrorKind::NotFound, "os path detail")),
            "Watch folder path was not found."
        );
        assert_eq!(
            folder_scan_io_error_message(&Error::new(
                ErrorKind::PermissionDenied,
                "os path detail",
            )),
            "AI Inbox does not have permission to read this folder."
        );
        assert_eq!(
            folder_scan_io_error_message(&Error::new(ErrorKind::Other, "os path detail")),
            "Could not scan watched folder."
        );
    }

    #[test]
    fn folder_ingest_preserves_successes_and_counts_failures() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        let state = AppState {
            conn: Mutex::new(conn),
        };
        let file_path = std::env::temp_dir().join(format!(
            "ai-inbox-folder-ingest-{}-{}.txt",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::write(&file_path, "hello").unwrap();
        let missing_path = file_path.with_file_name("missing-folder-ingest-file.txt");

        let result = ingest_files_once_in_state(&state, vec![file_path.clone(), missing_path]);

        assert_eq!(result.items.len(), 1);
        assert_eq!(result.failed_count, 1);
        assert_eq!(list_items_in_state(&state).unwrap().len(), 1);

        std::fs::remove_file(file_path).unwrap();
    }

    #[test]
    fn watched_folder_command_helpers_round_trip() {
        let state = test_state();

        let folder = add_watched_folder_in_state(&state, "C:/Users/PC/Inbox".to_string()).unwrap();
        assert!(folder.enabled);

        let updated = update_watched_folder_in_state(&state, folder.id.clone(), false).unwrap();
        assert!(!updated.enabled);

        let folders = list_watched_folders_in_state(&state).unwrap();
        assert_eq!(folders.len(), 1);
        assert_eq!(folders[0].id, folder.id);

        remove_watched_folder_in_state(&state, folder.id.clone()).unwrap();
        assert!(list_watched_folders_in_state(&state).unwrap().is_empty());
    }

    #[test]
    fn watched_folder_scan_preserves_partial_success_and_dedupes() {
        let state = test_state();
        let dir = std::env::temp_dir().join(format!(
            "ai-inbox-watch-command-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let first = dir.join("first.txt");
        let duplicate = dir.join("duplicate.txt");
        std::fs::write(&first, "same text").unwrap();
        std::fs::write(&duplicate, "same text").unwrap();

        let folder = add_watched_folder_in_state(&state, dir.display().to_string()).unwrap();
        let result = scan_watched_folder_in_state(&state, folder.id.clone()).unwrap();

        assert_eq!(result.imported_count, 1);
        assert_eq!(result.duplicate_count, 1);
        assert_eq!(result.failed_count, 0);
        assert_eq!(result.items.len(), 1);
        assert_eq!(list_items_in_state(&state).unwrap().len(), 1);

        std::fs::remove_file(first).unwrap();
        std::fs::remove_file(duplicate).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn watched_folder_scan_all_reports_failed_folder_and_preserves_success() {
        let state = test_state();
        let base = std::env::temp_dir().join(format!(
            "ai-inbox-watch-all-command-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let valid_dir = base.join("valid");
        let missing_dir = base.join("missing");
        std::fs::create_dir_all(&valid_dir).unwrap();
        let file = valid_dir.join("message.txt");
        std::fs::write(&file, "scan all text").unwrap();

        let valid_folder =
            add_watched_folder_in_state(&state, valid_dir.display().to_string()).unwrap();
        let missing_folder =
            add_watched_folder_in_state(&state, missing_dir.display().to_string()).unwrap();

        let results = scan_all_watched_folders_in_state(&state).unwrap();

        assert_eq!(results.len(), 2);
        let success = results
            .iter()
            .find(|result| result.folder.id == valid_folder.id)
            .unwrap();
        assert_eq!(success.imported_count, 1);
        assert_eq!(success.failed_count, 0);
        assert_eq!(success.items.len(), 1);

        let failure = results
            .iter()
            .find(|result| result.folder.id == missing_folder.id)
            .unwrap();
        assert_eq!(failure.imported_count, 0);
        assert_eq!(failure.duplicate_count, 0);
        assert_eq!(failure.failed_count, 1);
        assert!(failure.items.is_empty());
        assert_eq!(
            failure.folder.last_error.as_deref(),
            Some("Watch folder path was not found.")
        );

        std::fs::remove_file(file).unwrap();
        std::fs::remove_dir(valid_dir).unwrap();
        std::fs::remove_dir(base).unwrap();
    }

    #[test]
    fn watched_folder_disabled_direct_scan_returns_error_and_records_last_error() {
        let state = test_state();
        let dir = std::env::temp_dir().join(format!(
            "ai-inbox-watch-disabled-command-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&dir).unwrap();

        let folder = add_watched_folder_in_state(&state, dir.display().to_string()).unwrap();
        update_watched_folder_in_state(&state, folder.id.clone(), false).unwrap();

        let error = scan_watched_folder_in_state(&state, folder.id.clone()).unwrap_err();
        let stored = {
            let conn = lock_conn(&state).unwrap();
            db::get_watched_folder(&conn, &folder.id).unwrap()
        };

        assert_eq!(error.user_message(), "Watched folder is disabled.");
        assert_eq!(
            stored.last_error.as_deref(),
            Some("Watched folder is disabled.")
        );

        std::fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn process_all_pending_processes_every_pending_item() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        let state = AppState {
            conn: Mutex::new(conn),
        };
        create_text_item_in_state(
            &state,
            CreateTextItem {
                text: "今晚提醒我提交周报".to_string(),
                source_type: SourceType::ManualText,
                source_label: None,
            },
        )
        .unwrap();
        create_text_item_in_state(
            &state,
            CreateTextItem {
                text: "明天提醒我处理发票".to_string(),
                source_type: SourceType::ManualText,
                source_label: None,
            },
        )
        .unwrap();

        let result = process_all_pending_in_state(&state).unwrap();

        assert_eq!(result.processed_count, 2);
        assert_eq!(result.failed_count, 0);
        assert!(list_items_in_state(&state)
            .unwrap()
            .iter()
            .all(|item| item.status == "processed"));
    }

    #[test]
    fn processing_counts_provider_enrichment_failure_as_failed_item() {
        let state = test_state();
        save_settings_in_state(
            &state,
            AppSettings {
                provider_mode: ProviderMode::Ollama,
                base_url: Some("http://[::1".to_string()),
                model: Some("llama3.1".to_string()),
                local_only: false,
                send_for_enrichment: true,
            },
        )
        .unwrap();
        let item = create_text_item_in_state(&state, sample_create_text_item("今晚提醒我提交周报"))
            .unwrap();

        let result = process_all_pending_in_state(&state).unwrap();
        let items = list_items_in_state(&state).unwrap();
        let failed_item = items
            .iter()
            .find(|candidate| candidate.id == item.id)
            .unwrap();

        assert_eq!(result.processed_count, 0);
        assert_eq!(result.failed_count, 1);
        assert_eq!(failed_item.status, "failed");
        assert_eq!(
            failed_item.error_message.as_deref(),
            Some("Provider processing failed.")
        );
    }

    #[test]
    fn local_assistant_actions_clean_and_summarize_text() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        let state = AppState {
            conn: Mutex::new(conn),
        };

        let cleaned = run_assistant_action_in_state(
            &state,
            crate::models::AssistantActionRequest {
                action: "clean_text".to_string(),
                text: Some(" hello\r\n   world ".to_string()),
                item_id: None,
                query: None,
                api_key: None,
            },
        )
        .unwrap();

        assert_eq!(cleaned.body, "hello world");

        let summary = run_assistant_action_in_state(
            &state,
            crate::models::AssistantActionRequest {
                action: "summarize_text".to_string(),
                text: Some("1234567890".repeat(20)),
                item_id: None,
                query: None,
                api_key: None,
            },
        )
        .unwrap();

        assert!(summary.body.len() <= 143);
    }

    #[test]
    fn assistant_action_v2_clean_text_returns_proposal() {
        let state = test_state();

        let result = run_assistant_action_v2_in_state(
            &state,
            crate::models::RunAssistantActionV2Input {
                action_kind: crate::models::AssistantActionKind::CleanText,
                scope: crate::models::AssistantActionScope::typed_input(" hello\r\n world "),
                api_key: None,
            },
        )
        .unwrap();

        assert_eq!(result.title, "Clean text");
        assert!(result
            .proposals
            .iter()
            .any(|proposal| proposal.kind == "create_card"));
    }

    #[test]
    fn assistant_action_proposal_rejects_unconfirmed_archive() {
        let state = test_state();
        let item =
            create_text_item_in_state(&state, sample_create_text_item("Archive me")).unwrap();
        let payload_json = serde_json::json!({ "item_ids": [item.id] }).to_string();

        let error = apply_assistant_proposal_in_state(
            &state,
            crate::models::ApplyAssistantProposalInput {
                kind: "archive_items".to_string(),
                payload_json,
                confirmed: false,
            },
        )
        .unwrap_err();

        assert_eq!(error.user_message(), "This action requires confirmation.");
    }
}
