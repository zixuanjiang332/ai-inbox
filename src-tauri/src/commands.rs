use crate::db;
use crate::errors::AppResult;
use crate::models::{CreateTextItem, HydratedInboxItem, InboxItem};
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

pub fn create_text_item_in_state(
    state: &AppState,
    input: CreateTextItem,
) -> AppResult<InboxItem> {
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

pub fn search_items_in_state(
    state: &AppState,
    query: String,
) -> AppResult<Vec<HydratedInboxItem>> {
    let conn = state.conn.lock().map_err(|_| {
        crate::errors::AppError::InvalidRequest("Database connection is unavailable".to_string())
    })?;
    db::search_hydrated_items(&conn, &query)
}

pub fn create_file_item_in_state(state: &AppState, path: String) -> Result<InboxItem, String> {
    let path = validate_file_import_path(&path)?;
    let text = crate::files::text_for_file_capture(Path::new(path))
        .map_err(|error| file_import_io_error_message(&error))?;
    let conn = state.conn.lock().map_err(|_| {
        crate::errors::AppError::InvalidRequest("Database connection is unavailable".to_string())
            .user_message()
            .to_string()
    })?;
    db::insert_file_item(&conn, text, path.to_string())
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

pub fn ingest_files_once_in_state(
    state: &AppState,
    files: Vec<PathBuf>,
) -> FolderIngestResult {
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
    let item = mark_processing_and_get_item(state, &item_id)?;
    let enrichment = enrich_extracted_text(&item.extracted_text);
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

fn mark_processing_and_get_item(state: &AppState, item_id: &str) -> AppResult<InboxItem> {
    let result = (|| {
        let conn = lock_conn(state)?;
        db::mark_item_processing(&conn, item_id)?;
        db::get_item(&conn, item_id)
    })();

    if let Err(error) = &result {
        mark_item_failed_best_effort(state, item_id, error.user_message());
    }

    result
}

fn enrich_extracted_text(text: &str) -> crate::models::Enrichment {
    let config = crate::providers::default_provider_config();
    crate::providers::enrich_with_provider_blocking(&config, text, None)
        .unwrap_or_else(|_| processor::enrich_with_local_rules(text))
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
    use crate::models::SourceType;
    use rusqlite::Connection;
    use std::sync::Mutex;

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
    fn enrichment_helper_uses_default_local_provider_without_db() {
        let enrichment = enrich_extracted_text("今晚提醒我提交周报");

        assert!(enrichment.summary.contains("周报"));
        assert!(enrichment.tags.contains(&"工作".to_string()));
    }

    #[test]
    fn rejects_blank_file_import_path_before_reading_metadata() {
        assert_eq!(validate_file_import_path("   ").unwrap_err(), "File path is required.");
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
}
