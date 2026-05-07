use crate::errors::{AppError, AppResult};
use crate::models::{
    AppSettings, AssistantActionHistoryEntry, CreateTextItem, DueReminder, ImportMetadata,
    InboxItem, ProviderMode, ReminderRecord, SavedAssistantAction, SourceType, TodoRecord,
    WatchedFolder,
};
use chrono::{DateTime, Utc};
use rusqlite::{params, types::Type, Connection};
use std::path::Path;
use uuid::Uuid;

pub fn open_database(path: &Path) -> AppResult<Connection> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let conn = Connection::open(path)?;
    migrate(&conn)?;
    seed_builtin_assistant_actions(&conn)?;
    Ok(conn)
}

pub fn migrate(conn: &Connection) -> AppResult<()> {
    conn.execute_batch(
        r#"
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS inbox_items (
            id TEXT PRIMARY KEY,
            source_type TEXT NOT NULL,
            source_label TEXT NOT NULL,
            title TEXT NOT NULL,
            summary TEXT NOT NULL,
            extracted_text TEXT NOT NULL,
            original_text TEXT NOT NULL,
            file_path TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            status TEXT NOT NULL,
            importance TEXT NOT NULL,
            error_message TEXT
        );

        CREATE TABLE IF NOT EXISTS tags (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            color TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS inbox_item_tags (
            item_id TEXT NOT NULL REFERENCES inbox_items(id) ON DELETE CASCADE,
            tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
            PRIMARY KEY (item_id, tag_id)
        );

        CREATE TABLE IF NOT EXISTS todos (
            id TEXT PRIMARY KEY,
            item_id TEXT NOT NULL REFERENCES inbox_items(id) ON DELETE CASCADE,
            text TEXT NOT NULL,
            completed INTEGER NOT NULL DEFAULT 0,
            due_at TEXT,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS reminders (
            id TEXT PRIMARY KEY,
            item_id TEXT NOT NULL REFERENCES inbox_items(id) ON DELETE CASCADE,
            text TEXT NOT NULL,
            remind_at TEXT,
            status TEXT NOT NULL
        );

        CREATE VIRTUAL TABLE IF NOT EXISTS inbox_items_fts
        USING fts5(id UNINDEXED, title, summary, extracted_text, original_text);

        PRAGMA user_version = 2;
        "#,
    )?;
    ensure_column(conn, "inbox_items", "archived_at", "TEXT")?;
    ensure_column(conn, "inbox_items", "deleted_at", "TEXT")?;
    ensure_column(conn, "inbox_items", "processed_at", "TEXT")?;
    ensure_column(
        conn,
        "inbox_items",
        "processing_attempts",
        "INTEGER NOT NULL DEFAULT 0",
    )?;
    ensure_column(conn, "inbox_items", "last_processed_at", "TEXT")?;
    conn.execute_batch(
        r#"
        CREATE TABLE IF NOT EXISTS app_settings (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            provider_mode TEXT NOT NULL,
            base_url TEXT,
            model TEXT,
            local_only INTEGER NOT NULL,
            send_for_enrichment INTEGER NOT NULL,
            updated_at TEXT NOT NULL
        );
        "#,
    )?;
    conn.execute_batch(
        r#"
        CREATE TABLE IF NOT EXISTS import_sources (
            id TEXT PRIMARY KEY,
            item_id TEXT NOT NULL REFERENCES inbox_items(id) ON DELETE CASCADE,
            source_kind TEXT NOT NULL,
            path TEXT,
            file_name TEXT,
            extension TEXT,
            size_bytes INTEGER,
            modified_at TEXT,
            content_hash TEXT,
            imported_at TEXT NOT NULL,
            duplicate_of_item_id TEXT REFERENCES inbox_items(id) ON DELETE SET NULL
        );

        CREATE INDEX IF NOT EXISTS idx_import_sources_item_id
            ON import_sources(item_id);
        CREATE INDEX IF NOT EXISTS idx_import_sources_content_hash
            ON import_sources(content_hash)
            WHERE content_hash IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_import_sources_path_fingerprint
            ON import_sources(path, size_bytes, modified_at)
            WHERE path IS NOT NULL;

        CREATE TABLE IF NOT EXISTS watched_folders (
            id TEXT PRIMARY KEY,
            path TEXT NOT NULL UNIQUE,
            enabled INTEGER NOT NULL DEFAULT 1,
            last_scan_at TEXT,
            last_error TEXT,
            imported_count INTEGER NOT NULL DEFAULT 0,
            failed_count INTEGER NOT NULL DEFAULT 0,
            duplicate_count INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS assistant_actions (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            action_kind TEXT NOT NULL,
            prompt_template TEXT NOT NULL,
            default_scope TEXT NOT NULL DEFAULT 'item',
            requires_provider INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS assistant_action_history (
            id TEXT PRIMARY KEY,
            action_kind TEXT NOT NULL,
            scope TEXT NOT NULL,
            input_preview TEXT NOT NULL DEFAULT '',
            result_preview TEXT NOT NULL DEFAULT '',
            item_ids_json TEXT NOT NULL DEFAULT '[]',
            status TEXT NOT NULL,
            error_message TEXT,
            created_at TEXT NOT NULL
        );

        PRAGMA user_version = 3;
        "#,
    )?;
    if table_has_column(conn, "assistant_actions", "action")? {
        rebuild_legacy_assistant_actions_table(conn)?;
    }
    ensure_column(conn, "watched_folders", "last_scan_at", "TEXT")?;
    ensure_column(conn, "watched_folders", "last_error", "TEXT")?;
    ensure_column(
        conn,
        "watched_folders",
        "imported_count",
        "INTEGER NOT NULL DEFAULT 0",
    )?;
    ensure_column(
        conn,
        "watched_folders",
        "failed_count",
        "INTEGER NOT NULL DEFAULT 0",
    )?;
    ensure_column(
        conn,
        "watched_folders",
        "duplicate_count",
        "INTEGER NOT NULL DEFAULT 0",
    )?;
    ensure_column(
        conn,
        "assistant_actions",
        "action_kind",
        "TEXT NOT NULL DEFAULT ''",
    )?;
    ensure_column(
        conn,
        "assistant_actions",
        "prompt_template",
        "TEXT NOT NULL DEFAULT ''",
    )?;
    ensure_column(
        conn,
        "assistant_actions",
        "default_scope",
        "TEXT NOT NULL DEFAULT 'item'",
    )?;
    ensure_column(
        conn,
        "assistant_actions",
        "requires_provider",
        "INTEGER NOT NULL DEFAULT 0",
    )?;
    ensure_column(
        conn,
        "assistant_actions",
        "updated_at",
        "TEXT NOT NULL DEFAULT ''",
    )?;
    ensure_column(
        conn,
        "assistant_action_history",
        "action_kind",
        "TEXT NOT NULL DEFAULT ''",
    )?;
    ensure_column(
        conn,
        "assistant_action_history",
        "status",
        "TEXT NOT NULL DEFAULT ''",
    )?;
    ensure_column(
        conn,
        "assistant_action_history",
        "scope",
        "TEXT NOT NULL DEFAULT 'item'",
    )?;
    ensure_column(
        conn,
        "assistant_action_history",
        "input_preview",
        "TEXT NOT NULL DEFAULT ''",
    )?;
    ensure_column(
        conn,
        "assistant_action_history",
        "result_preview",
        "TEXT NOT NULL DEFAULT ''",
    )?;
    ensure_column(
        conn,
        "assistant_action_history",
        "item_ids_json",
        "TEXT NOT NULL DEFAULT '[]'",
    )?;
    ensure_column(conn, "assistant_action_history", "error_message", "TEXT")?;
    Ok(())
}

fn table_has_column(conn: &Connection, table: &str, column: &str) -> AppResult<bool> {
    let mut stmt = conn.prepare(&format!("PRAGMA table_info({table})"))?;
    let columns = stmt.query_map([], |row| row.get::<_, String>(1))?;
    for existing in columns {
        if existing? == column {
            return Ok(true);
        }
    }
    Ok(false)
}

fn ensure_column(conn: &Connection, table: &str, column: &str, definition: &str) -> AppResult<()> {
    if table_has_column(conn, table, column)? {
        return Ok(());
    }
    conn.execute(
        &format!("ALTER TABLE {table} ADD COLUMN {column} {definition}"),
        [],
    )?;
    Ok(())
}

fn rebuild_legacy_assistant_actions_table(conn: &Connection) -> AppResult<()> {
    conn.execute_batch(
        r#"
        PRAGMA foreign_keys = OFF;

        ALTER TABLE assistant_actions RENAME TO assistant_actions_legacy;

        CREATE TABLE assistant_actions (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            action_kind TEXT NOT NULL,
            prompt_template TEXT NOT NULL,
            default_scope TEXT NOT NULL DEFAULT 'item',
            requires_provider INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        INSERT INTO assistant_actions (
            id, title, description, action_kind, prompt_template, default_scope,
            requires_provider, created_at, updated_at
        )
        SELECT
            id,
            title,
            COALESCE(description, ''),
            action,
            '',
            'item',
            0,
            created_at,
            created_at
        FROM assistant_actions_legacy;

        DROP TABLE assistant_actions_legacy;

        PRAGMA foreign_keys = ON;
        "#,
    )?;
    Ok(())
}

pub fn insert_text_item(conn: &Connection, input: CreateTextItem) -> AppResult<InboxItem> {
    let source_label = input.source_label.unwrap_or_else(|| "Manual".to_string());
    insert_inbox_item(conn, &input.text, input.source_type, source_label, None)
}

#[allow(dead_code)]
pub fn insert_file_item(
    conn: &Connection,
    capture_text: String,
    file_path: String,
) -> AppResult<InboxItem> {
    if file_path.trim().is_empty() {
        return Err(AppError::InvalidRequest(
            "File path cannot be empty".to_string(),
        ));
    }

    insert_inbox_item(
        conn,
        &capture_text,
        SourceType::File,
        "File".to_string(),
        Some(file_path),
    )
}

pub fn insert_file_item_with_import_metadata(
    conn: &Connection,
    capture_text: String,
    file_path: String,
    mut metadata: ImportMetadata,
) -> AppResult<InboxItem> {
    if file_path.trim().is_empty() {
        return Err(AppError::InvalidRequest(
            "File path cannot be empty".to_string(),
        ));
    }

    let tx = conn.unchecked_transaction()?;
    let item = insert_inbox_item_in_tx(
        &tx,
        &capture_text,
        SourceType::File,
        "File".to_string(),
        Some(file_path),
    )?;
    metadata.item_id = item.id.clone();
    insert_import_metadata_in_tx(&tx, &metadata)?;
    tx.commit()?;

    Ok(item)
}

#[allow(dead_code)]
pub fn insert_import_metadata(
    conn: &Connection,
    metadata: &ImportMetadata,
) -> AppResult<ImportMetadata> {
    conn.execute(
        r#"
        INSERT INTO import_sources (
            id, item_id, source_kind, path, file_name, extension, size_bytes, modified_at,
            content_hash, imported_at, duplicate_of_item_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
        "#,
        params![
            metadata.id.as_str(),
            metadata.item_id.as_str(),
            metadata.source_kind.as_str(),
            metadata.path.as_deref(),
            metadata.file_name.as_deref(),
            metadata.extension.as_deref(),
            metadata.size_bytes,
            metadata.modified_at.as_deref(),
            metadata.content_hash.as_deref(),
            metadata.imported_at.as_str(),
            metadata.duplicate_of_item_id.as_deref()
        ],
    )?;
    Ok(metadata.clone())
}

fn insert_import_metadata_in_tx(
    tx: &rusqlite::Transaction<'_>,
    metadata: &ImportMetadata,
) -> AppResult<ImportMetadata> {
    tx.execute(
        r#"
        INSERT INTO import_sources (
            id, item_id, source_kind, path, file_name, extension, size_bytes, modified_at,
            content_hash, imported_at, duplicate_of_item_id
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
        "#,
        params![
            metadata.id.as_str(),
            metadata.item_id.as_str(),
            metadata.source_kind.as_str(),
            metadata.path.as_deref(),
            metadata.file_name.as_deref(),
            metadata.extension.as_deref(),
            metadata.size_bytes,
            metadata.modified_at.as_deref(),
            metadata.content_hash.as_deref(),
            metadata.imported_at.as_str(),
            metadata.duplicate_of_item_id.as_deref()
        ],
    )?;
    Ok(metadata.clone())
}

pub fn list_import_metadata(conn: &Connection, item_id: &str) -> AppResult<Vec<ImportMetadata>> {
    let mut stmt = conn.prepare(
        r#"
        SELECT id, item_id, source_kind, path, file_name, extension, size_bytes, modified_at,
               content_hash, imported_at, duplicate_of_item_id
        FROM import_sources
        WHERE item_id = ?1
        ORDER BY imported_at DESC, id DESC
        "#,
    )?;
    let rows = stmt.query_map(params![item_id], row_to_import_metadata)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
}

#[allow(dead_code)]
pub fn find_import_by_hash(
    conn: &Connection,
    content_hash: &str,
) -> AppResult<Option<ImportMetadata>> {
    let mut stmt = conn.prepare(
        r#"
        SELECT id, item_id, source_kind, path, file_name, extension, size_bytes, modified_at,
               content_hash, imported_at, duplicate_of_item_id
        FROM import_sources
        WHERE content_hash = ?1
        ORDER BY imported_at DESC, id DESC
        LIMIT 1
        "#,
    )?;
    match stmt.query_row(params![content_hash], row_to_import_metadata) {
        Ok(metadata) => Ok(Some(metadata)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(AppError::from(error)),
    }
}

#[allow(dead_code)]
pub fn find_import_by_path_fingerprint(
    conn: &Connection,
    path: &str,
    size_bytes: Option<i64>,
    modified_at: Option<&str>,
) -> AppResult<Option<ImportMetadata>> {
    let mut stmt = conn.prepare(
        r#"
        SELECT id, item_id, source_kind, path, file_name, extension, size_bytes, modified_at,
               content_hash, imported_at, duplicate_of_item_id
        FROM import_sources
        WHERE path = ?1
          AND size_bytes IS ?2
          AND modified_at IS ?3
        ORDER BY imported_at DESC, id DESC
        LIMIT 1
        "#,
    )?;
    match stmt.query_row(
        params![path, size_bytes, modified_at],
        row_to_import_metadata,
    ) {
        Ok(metadata) => Ok(Some(metadata)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(error) => Err(AppError::from(error)),
    }
}

pub fn insert_watched_folder(conn: &Connection, path: &str) -> AppResult<WatchedFolder> {
    let path = crate::watchers::normalize_watch_path(path)
        .map_err(AppError::InvalidRequest)?
        .display()
        .to_string();

    let now = Utc::now().to_rfc3339();
    let id = Uuid::new_v4().to_string();
    conn.execute(
        r#"
        INSERT OR IGNORE INTO watched_folders (
            id, path, enabled, created_at, updated_at
        ) VALUES (?1, ?2, 1, ?3, ?3)
        "#,
        params![id.as_str(), path.as_str(), now.as_str()],
    )?;
    get_watched_folder_by_path(conn, &path)
}

pub fn list_watched_folders(conn: &Connection) -> AppResult<Vec<WatchedFolder>> {
    let mut stmt = conn.prepare(
        r#"
        SELECT id, path, enabled, last_scan_at, last_error, imported_count, failed_count,
               duplicate_count, created_at, updated_at
        FROM watched_folders
        ORDER BY created_at ASC, id ASC
        "#,
    )?;
    let rows = stmt.query_map([], row_to_watched_folder)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
}

pub fn list_saved_assistant_actions(conn: &Connection) -> AppResult<Vec<SavedAssistantAction>> {
    let mut stmt = conn.prepare(
        r#"
        SELECT id, title, description, action_kind, prompt_template, default_scope,
               requires_provider, created_at, updated_at
        FROM assistant_actions
        ORDER BY created_at DESC, title ASC, id ASC
        "#,
    )?;
    let rows = stmt.query_map([], row_to_saved_assistant_action)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
}

pub fn save_assistant_action(
    conn: &Connection,
    action: &SavedAssistantAction,
) -> AppResult<SavedAssistantAction> {
    let action = validate_saved_assistant_action(action)?;
    if is_builtin_assistant_action_id(&action.id) {
        return Err(AppError::InvalidRequest(
            "Built-in assistant actions cannot be overwritten.".to_string(),
        ));
    }
    upsert_assistant_action(conn, &action)?;
    get_saved_assistant_action(conn, &action.id)
}

fn upsert_assistant_action(conn: &Connection, action: &SavedAssistantAction) -> AppResult<()> {
    conn.execute(
        r#"
        INSERT INTO assistant_actions (
            id, title, description, action_kind, prompt_template, default_scope,
            requires_provider, created_at, updated_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
        ON CONFLICT(id) DO UPDATE SET
            title = excluded.title,
            description = excluded.description,
            action_kind = excluded.action_kind,
            prompt_template = excluded.prompt_template,
            default_scope = excluded.default_scope,
            requires_provider = excluded.requires_provider,
            updated_at = excluded.updated_at
        "#,
        params![
            action.id.as_str(),
            action.title.as_str(),
            action.description.as_str(),
            action.action_kind.as_str(),
            action.prompt_template.as_str(),
            action.default_scope.as_str(),
            if action.requires_provider { 1 } else { 0 },
            action.created_at.as_str(),
            action.updated_at.as_str()
        ],
    )?;
    Ok(())
}

pub fn delete_assistant_action(conn: &Connection, action_id: &str) -> AppResult<()> {
    if is_builtin_assistant_action_id(action_id.trim()) {
        return Err(AppError::InvalidRequest(
            "Built-in assistant actions cannot be deleted.".to_string(),
        ));
    }
    let deleted = conn.execute(
        "DELETE FROM assistant_actions WHERE id = ?1",
        params![action_id],
    )?;
    if deleted == 0 {
        return Err(AppError::InvalidRequest(
            "Assistant action was not found".to_string(),
        ));
    }
    Ok(())
}

pub fn list_assistant_action_history(
    conn: &Connection,
    limit: i64,
) -> AppResult<Vec<AssistantActionHistoryEntry>> {
    const MAX_HISTORY_LIMIT: i64 = 100;
    let limit = if limit <= 0 {
        20
    } else {
        limit.min(MAX_HISTORY_LIMIT)
    };
    let mut stmt = conn.prepare(
        r#"
        SELECT id, action_kind, scope, input_preview, result_preview, item_ids_json,
               status, error_message, created_at
        FROM assistant_action_history
        ORDER BY created_at DESC, id DESC
        LIMIT ?1
        "#,
    )?;
    let rows = stmt.query_map(params![limit], row_to_assistant_action_history_entry)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
}

#[allow(dead_code)]
pub fn record_assistant_action_history(
    conn: &Connection,
    entry: &AssistantActionHistoryEntry,
) -> AppResult<AssistantActionHistoryEntry> {
    let item_ids_json = serde_json::to_string(&entry.item_ids).map_err(|_| {
        AppError::InvalidRequest("Assistant history item ids were invalid".to_string())
    })?;
    conn.execute(
        r#"
        INSERT INTO assistant_action_history (
            id, action_kind, scope, input_preview, result_preview, item_ids_json,
            status, error_message, created_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
        "#,
        params![
            entry.id.as_str(),
            entry.action_kind.as_str(),
            entry.scope.as_str(),
            entry.input_preview.as_str(),
            entry.result_preview.as_str(),
            item_ids_json.as_str(),
            entry.status.as_str(),
            entry.error_message.as_deref(),
            entry.created_at.as_str()
        ],
    )?;
    Ok(entry.clone())
}

pub fn seed_builtin_assistant_actions(conn: &Connection) -> AppResult<()> {
    let now = Utc::now().to_rfc3339();
    for action in builtin_assistant_actions(&now) {
        let action = validate_saved_assistant_action(&action)?;
        upsert_assistant_action(conn, &action)?;
    }
    Ok(())
}

fn validate_saved_assistant_action(
    action: &SavedAssistantAction,
) -> AppResult<SavedAssistantAction> {
    let id = required_assistant_action_field(&action.id, "id")?;
    let title = required_assistant_action_field(&action.title, "title")?;
    let action_kind = required_assistant_action_field(&action.action_kind, "kind")?;
    let prompt_template =
        required_assistant_action_field(&action.prompt_template, "prompt template")?;
    let default_scope = required_assistant_action_field(&action.default_scope, "default scope")?;
    let created_at = required_assistant_action_field(&action.created_at, "created at")?;
    let updated_at = required_assistant_action_field(&action.updated_at, "updated at")?;

    Ok(SavedAssistantAction {
        id,
        title,
        description: action.description.trim().to_string(),
        action_kind,
        prompt_template,
        default_scope,
        requires_provider: action.requires_provider,
        created_at,
        updated_at,
    })
}

fn required_assistant_action_field(value: &str, label: &str) -> AppResult<String> {
    let value = value.trim();
    if value.is_empty() {
        return Err(AppError::InvalidRequest(format!(
            "Assistant action {label} is required."
        )));
    }
    Ok(value.to_string())
}

fn is_builtin_assistant_action_id(action_id: &str) -> bool {
    action_id.starts_with("builtin-")
}

fn get_saved_assistant_action(
    conn: &Connection,
    action_id: &str,
) -> AppResult<SavedAssistantAction> {
    let mut stmt = conn.prepare(
        r#"
        SELECT id, title, description, action_kind, prompt_template, default_scope,
               requires_provider, created_at, updated_at
        FROM assistant_actions
        WHERE id = ?1
        "#,
    )?;
    stmt.query_row(params![action_id], row_to_saved_assistant_action)
        .map_err(|error| match error {
            rusqlite::Error::QueryReturnedNoRows => {
                AppError::InvalidRequest("Assistant action was not found".to_string())
            }
            other => AppError::from(other),
        })
}

fn builtin_assistant_actions(now: &str) -> Vec<SavedAssistantAction> {
    vec![
        SavedAssistantAction {
            id: "builtin-meeting-notes".to_string(),
            title: "Meeting notes".to_string(),
            description: "Summarize meeting notes into key decisions and follow-ups.".to_string(),
            action_kind: "summarize_text".to_string(),
            prompt_template:
                "Summarize the meeting notes, decisions, open questions, and follow-ups:\n{{input}}"
                    .to_string(),
            default_scope: "typed_input".to_string(),
            requires_provider: false,
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        SavedAssistantAction {
            id: "builtin-reply-draft".to_string(),
            title: "Reply draft".to_string(),
            description: "Draft a concise reply from the selected context.".to_string(),
            action_kind: "draft_reply".to_string(),
            prompt_template: "Draft a clear reply for this context:\n{{input}}".to_string(),
            default_scope: "selected_items".to_string(),
            requires_provider: true,
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        SavedAssistantAction {
            id: "builtin-expense-summary".to_string(),
            title: "Expense summary".to_string(),
            description: "Extract expense details and totals from receipts or notes.".to_string(),
            action_kind: "summarize_expenses".to_string(),
            prompt_template:
                "Summarize expenses, merchants, dates, amounts, and missing details:\n{{input}}"
                    .to_string(),
            default_scope: "selected_items".to_string(),
            requires_provider: true,
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        SavedAssistantAction {
            id: "builtin-translate-to-chinese".to_string(),
            title: "Translate to Chinese".to_string(),
            description: "Translate the input to simplified Chinese.".to_string(),
            action_kind: "translate_zh".to_string(),
            prompt_template: "Translate this to simplified Chinese:\n{{input}}".to_string(),
            default_scope: "typed_input".to_string(),
            requires_provider: true,
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        SavedAssistantAction {
            id: "builtin-translate-to-english".to_string(),
            title: "Translate to English".to_string(),
            description: "Translate the input to English.".to_string(),
            action_kind: "translate_en".to_string(),
            prompt_template: "Translate this to English:\n{{input}}".to_string(),
            default_scope: "typed_input".to_string(),
            requires_provider: true,
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        SavedAssistantAction {
            id: "builtin-extract-action-items".to_string(),
            title: "Extract action items".to_string(),
            description: "Find action items, owners, and due dates.".to_string(),
            action_kind: "extract_action_items".to_string(),
            prompt_template: "Extract action items, owners, and due dates:\n{{input}}".to_string(),
            default_scope: "selected_items".to_string(),
            requires_provider: true,
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
    ]
}

pub fn get_watched_folder(conn: &Connection, folder_id: &str) -> AppResult<WatchedFolder> {
    let mut stmt = conn.prepare(
        r#"
        SELECT id, path, enabled, last_scan_at, last_error, imported_count, failed_count,
               duplicate_count, created_at, updated_at
        FROM watched_folders
        WHERE id = ?1
        "#,
    )?;
    match stmt.query_row(params![folder_id], row_to_watched_folder) {
        Ok(folder) => Ok(folder),
        Err(rusqlite::Error::QueryReturnedNoRows) => Err(AppError::InvalidRequest(
            "Watched folder was not found".to_string(),
        )),
        Err(error) => Err(AppError::from(error)),
    }
}

fn get_watched_folder_by_path(conn: &Connection, path: &str) -> AppResult<WatchedFolder> {
    let mut stmt = conn.prepare(
        r#"
        SELECT id, path, enabled, last_scan_at, last_error, imported_count, failed_count,
               duplicate_count, created_at, updated_at
        FROM watched_folders
        WHERE path = ?1
        "#,
    )?;
    stmt.query_row(params![path], row_to_watched_folder)
        .map_err(AppError::from)
}

pub fn update_watched_folder(
    conn: &Connection,
    folder_id: &str,
    enabled: bool,
) -> AppResult<WatchedFolder> {
    update_watched_folder_enabled(conn, folder_id, enabled)
}

pub fn update_watched_folder_enabled(
    conn: &Connection,
    folder_id: &str,
    enabled: bool,
) -> AppResult<WatchedFolder> {
    let updated = conn.execute(
        r#"
        UPDATE watched_folders
        SET enabled = ?1, updated_at = ?2
        WHERE id = ?3
        "#,
        params![enabled, Utc::now().to_rfc3339(), folder_id],
    )?;
    if updated == 0 {
        return Err(AppError::InvalidRequest(
            "Watched folder was not found".to_string(),
        ));
    }
    get_watched_folder(conn, folder_id)
}

pub fn remove_watched_folder(conn: &Connection, folder_id: &str) -> AppResult<()> {
    let deleted = conn.execute(
        "DELETE FROM watched_folders WHERE id = ?1",
        params![folder_id],
    )?;
    if deleted == 0 {
        return Err(AppError::InvalidRequest(
            "Watched folder was not found".to_string(),
        ));
    }
    Ok(())
}

pub fn record_watched_folder_scan(
    conn: &Connection,
    folder_id: &str,
    imported_count: i64,
    failed_count: i64,
    duplicate_count: i64,
    last_error: Option<&str>,
) -> AppResult<WatchedFolder> {
    let updated = conn.execute(
        r#"
        UPDATE watched_folders
        SET last_scan_at = ?1,
            last_error = ?2,
            imported_count = ?3,
            failed_count = ?4,
            duplicate_count = ?5,
            updated_at = ?1
        WHERE id = ?6
        "#,
        params![
            Utc::now().to_rfc3339(),
            last_error,
            imported_count,
            failed_count,
            duplicate_count,
            folder_id
        ],
    )?;
    if updated == 0 {
        return Err(AppError::InvalidRequest(
            "Watched folder was not found".to_string(),
        ));
    }
    get_watched_folder(conn, folder_id)
}

fn insert_inbox_item(
    conn: &Connection,
    text: &str,
    source_type: SourceType,
    source_label: String,
    file_path: Option<String>,
) -> AppResult<InboxItem> {
    let tx = conn.unchecked_transaction()?;
    let item = insert_inbox_item_in_tx(&tx, text, source_type, source_label, file_path)?;
    tx.commit()?;

    Ok(item)
}

fn insert_inbox_item_in_tx(
    tx: &rusqlite::Transaction<'_>,
    text: &str,
    source_type: SourceType,
    source_label: String,
    file_path: Option<String>,
) -> AppResult<InboxItem> {
    let text = text.trim();
    if text.is_empty() {
        return Err(AppError::InvalidRequest(
            "Captured text cannot be empty".to_string(),
        ));
    }

    let now = Utc::now().to_rfc3339();
    let id = Uuid::new_v4().to_string();
    let title = text.chars().take(48).collect::<String>();

    let item = InboxItem {
        id,
        source_type,
        source_label,
        title,
        summary: String::new(),
        extracted_text: text.to_string(),
        original_text: text.to_string(),
        file_path,
        created_at: now.clone(),
        updated_at: now,
        status: "pending".to_string(),
        importance: "normal".to_string(),
        error_message: None,
        archived_at: None,
        deleted_at: None,
        processed_at: None,
        processing_attempts: 0,
        last_processed_at: None,
    };

    tx.execute(
        r#"
        INSERT INTO inbox_items (
            id, source_type, source_label, title, summary, extracted_text,
            original_text, file_path, created_at, updated_at, status, importance, error_message
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
        "#,
        params![
            item.id.as_str(),
            item.source_type.as_str(),
            item.source_label.as_str(),
            item.title.as_str(),
            item.summary.as_str(),
            item.extracted_text.as_str(),
            item.original_text.as_str(),
            item.file_path.as_deref(),
            item.created_at.as_str(),
            item.updated_at.as_str(),
            item.status.as_str(),
            item.importance.as_str(),
            item.error_message.as_deref()
        ],
    )?;

    tx.execute(
        "INSERT INTO inbox_items_fts (id, title, summary, extracted_text, original_text) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![
            item.id.as_str(),
            item.title.as_str(),
            item.summary.as_str(),
            item.extracted_text.as_str(),
            item.original_text.as_str()
        ],
    )?;

    Ok(item)
}

pub fn apply_enrichment(
    conn: &Connection,
    item_id: &str,
    enrichment: &crate::models::Enrichment,
) -> AppResult<()> {
    let now = Utc::now().to_rfc3339();
    let tx = conn.unchecked_transaction()?;

    tx.execute(
        "UPDATE inbox_items SET title = ?1, summary = ?2, importance = ?3, status = 'processed', updated_at = ?4, error_message = NULL, processed_at = ?4, last_processed_at = ?4 WHERE id = ?5",
        params![
            enrichment.title.as_str(),
            enrichment.summary.as_str(),
            enrichment.importance.as_str(),
            now.as_str(),
            item_id
        ],
    )?;

    let item = {
        let mut stmt = tx.prepare(
            r#"
            SELECT id, source_type, source_label, title, summary, extracted_text,
                   original_text, file_path, created_at, updated_at, status, importance,
                   error_message, archived_at, deleted_at, processed_at, processing_attempts,
                   last_processed_at
            FROM inbox_items
            WHERE id = ?1
            "#,
        )?;
        stmt.query_row(params![item_id], row_to_item)
            .map_err(|error| match error {
                rusqlite::Error::QueryReturnedNoRows => {
                    AppError::InvalidRequest("Item disappeared during enrichment".to_string())
                }
                other => AppError::from(other),
            })?
    };

    tx.execute(
        "DELETE FROM inbox_items_fts WHERE id = ?1",
        params![item_id],
    )?;
    tx.execute(
        "INSERT INTO inbox_items_fts (id, title, summary, extracted_text, original_text) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![
            item.id.as_str(),
            item.title.as_str(),
            item.summary.as_str(),
            item.extracted_text.as_str(),
            item.original_text.as_str()
        ],
    )?;

    tx.execute(
        "DELETE FROM inbox_item_tags WHERE item_id = ?1",
        params![item_id],
    )?;
    tx.execute("DELETE FROM todos WHERE item_id = ?1", params![item_id])?;
    tx.execute("DELETE FROM reminders WHERE item_id = ?1", params![item_id])?;

    for tag in &enrichment.tags {
        let tag_id = format!("tag-{}", tag);
        tx.execute(
            "INSERT OR IGNORE INTO tags (id, name, color) VALUES (?1, ?2, ?3)",
            params![tag_id.as_str(), tag.as_str(), "#2563eb"],
        )?;
        tx.execute(
            "INSERT OR IGNORE INTO inbox_item_tags (item_id, tag_id) VALUES (?1, ?2)",
            params![item_id, tag_id.as_str()],
        )?;
    }

    for todo in &enrichment.todos {
        let todo_id = Uuid::new_v4().to_string();
        let created_at = Utc::now().to_rfc3339();
        tx.execute(
            "INSERT INTO todos (id, item_id, text, completed, due_at, created_at) VALUES (?1, ?2, ?3, 0, ?4, ?5)",
            params![
                todo_id.as_str(),
                item_id,
                todo.text.as_str(),
                todo.due_at.as_deref(),
                created_at.as_str()
            ],
        )?;
    }

    for reminder in &enrichment.reminders {
        let reminder_id = Uuid::new_v4().to_string();
        tx.execute(
            "INSERT INTO reminders (id, item_id, text, remind_at, status) VALUES (?1, ?2, ?3, ?4, 'scheduled')",
            params![
                reminder_id.as_str(),
                item_id,
                reminder.text.as_str(),
                reminder.remind_at.as_deref()
            ],
        )?;
    }

    tx.commit()?;
    Ok(())
}

pub fn get_item(conn: &Connection, item_id: &str) -> AppResult<InboxItem> {
    let mut stmt = conn.prepare(
        r#"
        SELECT id, source_type, source_label, title, summary, extracted_text,
               original_text, file_path, created_at, updated_at, status, importance,
               error_message, archived_at, deleted_at, processed_at, processing_attempts,
               last_processed_at
        FROM inbox_items
        WHERE id = ?1
        "#,
    )?;
    stmt.query_row(params![item_id], row_to_item)
        .map_err(|error| match error {
            rusqlite::Error::QueryReturnedNoRows => {
                AppError::InvalidRequest("Inbox item was not found".to_string())
            }
            other => AppError::from(other),
        })
}

pub fn get_hydrated_item(
    conn: &Connection,
    item_id: &str,
) -> AppResult<crate::models::HydratedInboxItem> {
    let item = get_item(conn, item_id)?;
    hydrate_item(conn, item)
}

pub fn mark_item_failed(conn: &Connection, item_id: &str, message: &str) -> AppResult<()> {
    let updated = conn.execute(
        "UPDATE inbox_items SET status = 'failed', error_message = ?1, updated_at = ?2 WHERE id = ?3",
        params![message, Utc::now().to_rfc3339(), item_id],
    )?;
    if updated == 0 {
        return Err(AppError::InvalidRequest(
            "Inbox item was not found".to_string(),
        ));
    }
    Ok(())
}

pub fn mark_item_processing(conn: &Connection, item_id: &str) -> AppResult<()> {
    let updated = conn.execute(
        "UPDATE inbox_items SET status = 'processing', updated_at = ?1, error_message = NULL, processing_attempts = processing_attempts + 1, last_processed_at = ?1 WHERE id = ?2",
        params![Utc::now().to_rfc3339(), item_id],
    )?;
    if updated == 0 {
        return Err(AppError::InvalidRequest(
            "Inbox item was not found".to_string(),
        ));
    }
    Ok(())
}

pub fn list_items(conn: &Connection) -> AppResult<Vec<InboxItem>> {
    let mut stmt = conn.prepare(
        r#"
        SELECT id, source_type, source_label, title, summary, extracted_text,
               original_text, file_path, created_at, updated_at, status, importance,
               error_message, archived_at, deleted_at, processed_at, processing_attempts,
               last_processed_at
        FROM inbox_items
        WHERE archived_at IS NULL AND deleted_at IS NULL
        ORDER BY created_at DESC
        "#,
    )?;

    let rows = stmt.query_map([], row_to_item)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
}

pub fn list_hydrated_items(conn: &Connection) -> AppResult<Vec<crate::models::HydratedInboxItem>> {
    let items = list_items(conn)?;
    items
        .into_iter()
        .map(|item| hydrate_item(conn, item))
        .collect::<AppResult<Vec<_>>>()
}

pub fn search_hydrated_items(
    conn: &Connection,
    query: &str,
) -> AppResult<Vec<crate::models::HydratedInboxItem>> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return list_hydrated_items(conn);
    }

    let like_query = format!("%{}%", escape_like_query(trimmed));
    let mut stmt = conn.prepare(
        r#"
        SELECT i.id, i.source_type, i.source_label, i.title, i.summary, i.extracted_text,
               i.original_text, i.file_path, i.created_at, i.updated_at, i.status, i.importance,
               i.error_message, i.archived_at, i.deleted_at, i.processed_at,
               i.processing_attempts, i.last_processed_at
        FROM inbox_items i
        WHERE i.archived_at IS NULL
           AND i.deleted_at IS NULL
           AND (i.title LIKE ?1 ESCAPE '\'
           OR i.summary LIKE ?1 ESCAPE '\'
           OR i.extracted_text LIKE ?1 ESCAPE '\'
           OR i.original_text LIKE ?1 ESCAPE '\'
           OR i.source_label LIKE ?1 ESCAPE '\'
           OR COALESCE(i.file_path, '') LIKE ?1 ESCAPE '\'
           OR EXISTS (
                SELECT 1
                FROM inbox_item_tags it
                JOIN tags t ON t.id = it.tag_id
                WHERE it.item_id = i.id AND t.name LIKE ?1 ESCAPE '\'
           )
           OR EXISTS (
                SELECT 1
                FROM todos td
                WHERE td.item_id = i.id AND td.text LIKE ?1 ESCAPE '\'
           )
           OR EXISTS (
                SELECT 1
                FROM reminders r
                WHERE r.item_id = i.id AND r.text LIKE ?1 ESCAPE '\'
           ))
        ORDER BY i.created_at DESC
        "#,
    )?;

    let rows = stmt.query_map(params![like_query.as_str()], row_to_item)?;
    rows.map(|row| hydrate_item(conn, row?))
        .collect::<Result<Vec<_>, _>>()
        .map_err(AppError::from)
}

pub fn list_items_by_status(conn: &Connection, status: &str) -> AppResult<Vec<InboxItem>> {
    let mut stmt = conn.prepare(
        r#"
        SELECT id, source_type, source_label, title, summary, extracted_text,
               original_text, file_path, created_at, updated_at, status, importance,
               error_message, archived_at, deleted_at, processed_at, processing_attempts,
               last_processed_at
        FROM inbox_items
        WHERE status = ?1 AND archived_at IS NULL AND deleted_at IS NULL
        ORDER BY created_at ASC
        "#,
    )?;
    let rows = stmt.query_map(params![status], row_to_item)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
}

pub fn update_item_content(
    conn: &Connection,
    item_id: &str,
    title: Option<String>,
    summary: Option<String>,
) -> AppResult<InboxItem> {
    let existing = get_item(conn, item_id)?;
    let title = title
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or(existing.title);
    let summary = summary
        .map(|value| value.trim().to_string())
        .unwrap_or(existing.summary);
    let now = Utc::now().to_rfc3339();
    let tx = conn.unchecked_transaction()?;
    tx.execute(
        "UPDATE inbox_items SET title = ?1, summary = ?2, updated_at = ?3 WHERE id = ?4",
        params![title.as_str(), summary.as_str(), now.as_str(), item_id],
    )?;
    tx.execute(
        "DELETE FROM inbox_items_fts WHERE id = ?1",
        params![item_id],
    )?;
    tx.execute(
        "INSERT INTO inbox_items_fts (id, title, summary, extracted_text, original_text) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![
            item_id,
            title.as_str(),
            summary.as_str(),
            existing.extracted_text.as_str(),
            existing.original_text.as_str()
        ],
    )?;
    tx.commit()?;
    get_item(conn, item_id)
}

pub fn archive_item(conn: &Connection, item_id: &str) -> AppResult<InboxItem> {
    set_item_lifecycle_timestamp(conn, item_id, "archived_at")
}

pub fn delete_item(conn: &Connection, item_id: &str) -> AppResult<InboxItem> {
    set_item_lifecycle_timestamp(conn, item_id, "deleted_at")
}

fn set_item_lifecycle_timestamp(
    conn: &Connection,
    item_id: &str,
    column: &str,
) -> AppResult<InboxItem> {
    let now = Utc::now().to_rfc3339();
    let updated = conn.execute(
        &format!("UPDATE inbox_items SET {column} = ?1, updated_at = ?1 WHERE id = ?2"),
        params![now.as_str(), item_id],
    )?;
    if updated == 0 {
        return Err(AppError::InvalidRequest(
            "Inbox item was not found".to_string(),
        ));
    }
    get_item(conn, item_id)
}

pub fn update_todo_completion(
    conn: &Connection,
    todo_id: &str,
    completed: bool,
) -> AppResult<TodoRecord> {
    let updated = conn.execute(
        "UPDATE todos SET completed = ?1 WHERE id = ?2",
        params![if completed { 1 } else { 0 }, todo_id],
    )?;
    if updated == 0 {
        return Err(AppError::InvalidRequest("Todo was not found".to_string()));
    }
    get_todo(conn, todo_id)
}

fn get_todo(conn: &Connection, todo_id: &str) -> AppResult<TodoRecord> {
    let mut stmt = conn.prepare(
        "SELECT id, item_id, text, completed, due_at, created_at FROM todos WHERE id = ?1",
    )?;
    stmt.query_row(params![todo_id], |row| {
        Ok(TodoRecord {
            id: row.get(0)?,
            item_id: row.get(1)?,
            text: row.get(2)?,
            completed: row.get::<_, i64>(3)? == 1,
            due_at: row.get(4)?,
            created_at: row.get(5)?,
        })
    })
    .map_err(|error| match error {
        rusqlite::Error::QueryReturnedNoRows => {
            AppError::InvalidRequest("Todo was not found".to_string())
        }
        other => AppError::from(other),
    })
}

pub fn create_reminder(
    conn: &Connection,
    item_id: &str,
    text: String,
    remind_at: String,
) -> AppResult<ReminderRecord> {
    let reminder_id = Uuid::new_v4().to_string();
    let text = text.trim();
    if text.is_empty() {
        return Err(AppError::InvalidRequest(
            "Reminder text cannot be empty".to_string(),
        ));
    }
    conn.execute(
        "INSERT INTO reminders (id, item_id, text, remind_at, status) VALUES (?1, ?2, ?3, ?4, 'scheduled')",
        params![reminder_id.as_str(), item_id, text, remind_at.as_str()],
    )?;
    get_reminder(conn, &reminder_id)
}

pub fn snooze_reminder(
    conn: &Connection,
    reminder_id: &str,
    remind_at: String,
) -> AppResult<ReminderRecord> {
    let updated = conn.execute(
        "UPDATE reminders SET remind_at = ?1, status = 'scheduled' WHERE id = ?2",
        params![remind_at.as_str(), reminder_id],
    )?;
    if updated == 0 {
        return Err(AppError::InvalidRequest(
            "Reminder was not found".to_string(),
        ));
    }
    get_reminder(conn, reminder_id)
}

pub fn mark_reminder_sent(conn: &Connection, reminder_id: &str) -> AppResult<ReminderRecord> {
    let updated = conn.execute(
        "UPDATE reminders SET status = 'sent' WHERE id = ?1",
        params![reminder_id],
    )?;
    if updated == 0 {
        return Err(AppError::InvalidRequest(
            "Reminder was not found".to_string(),
        ));
    }
    get_reminder(conn, reminder_id)
}

fn get_reminder(conn: &Connection, reminder_id: &str) -> AppResult<ReminderRecord> {
    let mut stmt =
        conn.prepare("SELECT id, item_id, text, remind_at, status FROM reminders WHERE id = ?1")?;
    stmt.query_row(params![reminder_id], |row| {
        Ok(ReminderRecord {
            id: row.get(0)?,
            item_id: row.get(1)?,
            text: row.get(2)?,
            remind_at: row.get(3)?,
            status: row.get(4)?,
        })
    })
    .map_err(|error| match error {
        rusqlite::Error::QueryReturnedNoRows => {
            AppError::InvalidRequest("Reminder was not found".to_string())
        }
        other => AppError::from(other),
    })
}

pub fn list_due_reminders(conn: &Connection, now: &str) -> AppResult<Vec<DueReminder>> {
    let parsed_now = DateTime::parse_from_rfc3339(now)
        .map_err(|_| AppError::InvalidRequest("Invalid reminder time.".to_string()))?;
    let mut stmt = conn.prepare(
        r#"
        SELECT r.id, r.item_id, r.text, r.remind_at, r.status,
               i.id, i.source_type, i.source_label, i.title, i.summary, i.extracted_text,
               i.original_text, i.file_path, i.created_at, i.updated_at, i.status, i.importance,
               i.error_message, i.archived_at, i.deleted_at, i.processed_at,
               i.processing_attempts, i.last_processed_at
        FROM reminders r
        JOIN inbox_items i ON i.id = r.item_id
        WHERE r.status = 'scheduled'
          AND r.remind_at IS NOT NULL
          AND i.archived_at IS NULL
          AND i.deleted_at IS NULL
        "#,
    )?;
    let rows = stmt.query_map([], |row| {
        let source_text: String = row.get(6)?;
        Ok(DueReminder {
            reminder: ReminderRecord {
                id: row.get(0)?,
                item_id: row.get(1)?,
                text: row.get(2)?,
                remind_at: row.get(3)?,
                status: row.get(4)?,
            },
            item: InboxItem {
                id: row.get(5)?,
                source_type: parse_source_type(&source_text),
                source_label: row.get(7)?,
                title: row.get(8)?,
                summary: row.get(9)?,
                extracted_text: row.get(10)?,
                original_text: row.get(11)?,
                file_path: row.get(12)?,
                created_at: row.get(13)?,
                updated_at: row.get(14)?,
                status: row.get(15)?,
                importance: row.get(16)?,
                error_message: row.get(17)?,
                archived_at: row.get(18)?,
                deleted_at: row.get(19)?,
                processed_at: row.get(20)?,
                processing_attempts: row.get(21)?,
                last_processed_at: row.get(22)?,
            },
        })
    })?;
    let reminders = rows
        .collect::<Result<Vec<_>, _>>()
        .map_err(AppError::from)?;
    let mut due_reminders = reminders
        .into_iter()
        .filter_map(|due| {
            let remind_at = due.reminder.remind_at.as_deref()?;
            let parsed_remind_at = DateTime::parse_from_rfc3339(remind_at).ok()?;
            (parsed_remind_at <= parsed_now).then_some((parsed_remind_at, due))
        })
        .collect::<Vec<_>>();

    due_reminders.sort_by(|(left_time, left), (right_time, right)| {
        left_time
            .cmp(right_time)
            .then_with(|| left.reminder.id.cmp(&right.reminder.id))
            .then_with(|| left.item.title.cmp(&right.item.title))
    });

    Ok(due_reminders
        .into_iter()
        .map(|(_, due_reminder)| due_reminder)
        .collect())
}

pub fn get_app_settings(conn: &Connection) -> AppResult<AppSettings> {
    let mut stmt = conn.prepare(
        "SELECT provider_mode, base_url, model, local_only, send_for_enrichment FROM app_settings WHERE id = 1",
    )?;
    match stmt.query_row([], |row| {
        let mode: String = row.get(0)?;
        Ok(AppSettings {
            provider_mode: parse_provider_mode(&mode),
            base_url: row.get(1)?,
            model: row.get(2)?,
            local_only: row.get::<_, i64>(3)? == 1,
            send_for_enrichment: row.get::<_, i64>(4)? == 1,
        })
    }) {
        Ok(settings) => Ok(settings),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(AppSettings::default()),
        Err(error) => Err(AppError::from(error)),
    }
}

pub fn save_app_settings(conn: &Connection, settings: &AppSettings) -> AppResult<AppSettings> {
    let now = Utc::now().to_rfc3339();
    conn.execute(
        r#"
        INSERT INTO app_settings (
            id, provider_mode, base_url, model, local_only, send_for_enrichment, updated_at
        ) VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6)
        ON CONFLICT(id) DO UPDATE SET
            provider_mode = excluded.provider_mode,
            base_url = excluded.base_url,
            model = excluded.model,
            local_only = excluded.local_only,
            send_for_enrichment = excluded.send_for_enrichment,
            updated_at = excluded.updated_at
        "#,
        params![
            provider_mode_as_str(&settings.provider_mode),
            settings.base_url.as_deref(),
            settings.model.as_deref(),
            if settings.local_only { 1 } else { 0 },
            if settings.send_for_enrichment { 1 } else { 0 },
            now.as_str()
        ],
    )?;
    get_app_settings(conn)
}

fn provider_mode_as_str(mode: &ProviderMode) -> &'static str {
    match mode {
        ProviderMode::Basic => "basic",
        ProviderMode::OpenAiCompatible => "open_ai_compatible",
        ProviderMode::Ollama => "ollama",
    }
}

fn parse_provider_mode(value: &str) -> ProviderMode {
    match value {
        "open_ai_compatible" => ProviderMode::OpenAiCompatible,
        "ollama" => ProviderMode::Ollama,
        _ => ProviderMode::Basic,
    }
}

fn escape_like_query(query: &str) -> String {
    let mut escaped = String::new();
    for character in query.chars() {
        if matches!(character, '\\' | '%' | '_') {
            escaped.push('\\');
        }
        escaped.push(character);
    }
    escaped
}

fn hydrate_item(conn: &Connection, item: InboxItem) -> AppResult<crate::models::HydratedInboxItem> {
    let tags = load_tags(conn, &item.id)?;
    let todos = load_todos(conn, &item.id)?;
    let reminders = load_reminders(conn, &item.id)?;
    Ok(crate::models::HydratedInboxItem {
        item,
        tags,
        todos,
        reminders,
    })
}

fn load_tags(conn: &Connection, item_id: &str) -> AppResult<Vec<crate::models::TagRecord>> {
    let mut stmt = conn.prepare(
        "SELECT t.id, t.name, t.color FROM tags t JOIN inbox_item_tags it ON it.tag_id = t.id WHERE it.item_id = ?1 ORDER BY t.name",
    )?;
    let rows = stmt.query_map(params![item_id], |row| {
        Ok(crate::models::TagRecord {
            id: row.get(0)?,
            name: row.get(1)?,
            color: row.get(2)?,
        })
    })?;
    rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
}

fn load_todos(conn: &Connection, item_id: &str) -> AppResult<Vec<crate::models::TodoRecord>> {
    let mut stmt = conn.prepare(
        "SELECT id, item_id, text, completed, due_at, created_at FROM todos WHERE item_id = ?1 ORDER BY created_at",
    )?;
    let rows = stmt.query_map(params![item_id], |row| {
        Ok(crate::models::TodoRecord {
            id: row.get(0)?,
            item_id: row.get(1)?,
            text: row.get(2)?,
            completed: row.get::<_, i64>(3)? == 1,
            due_at: row.get(4)?,
            created_at: row.get(5)?,
        })
    })?;
    rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
}

fn load_reminders(
    conn: &Connection,
    item_id: &str,
) -> AppResult<Vec<crate::models::ReminderRecord>> {
    let mut stmt = conn.prepare(
        "SELECT id, item_id, text, remind_at, status FROM reminders WHERE item_id = ?1 ORDER BY remind_at IS NULL, remind_at, id",
    )?;
    let rows = stmt.query_map(params![item_id], |row| {
        Ok(crate::models::ReminderRecord {
            id: row.get(0)?,
            item_id: row.get(1)?,
            text: row.get(2)?,
            remind_at: row.get(3)?,
            status: row.get(4)?,
        })
    })?;
    rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
}

fn row_to_item(row: &rusqlite::Row<'_>) -> rusqlite::Result<InboxItem> {
    let source_text: String = row.get(1)?;
    Ok(InboxItem {
        id: row.get(0)?,
        source_type: parse_source_type(&source_text),
        source_label: row.get(2)?,
        title: row.get(3)?,
        summary: row.get(4)?,
        extracted_text: row.get(5)?,
        original_text: row.get(6)?,
        file_path: row.get(7)?,
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
        status: row.get(10)?,
        importance: row.get(11)?,
        error_message: row.get(12)?,
        archived_at: row.get(13)?,
        deleted_at: row.get(14)?,
        processed_at: row.get(15)?,
        processing_attempts: row.get(16)?,
        last_processed_at: row.get(17)?,
    })
}

fn row_to_import_metadata(row: &rusqlite::Row<'_>) -> rusqlite::Result<ImportMetadata> {
    Ok(ImportMetadata {
        id: row.get(0)?,
        item_id: row.get(1)?,
        source_kind: row.get(2)?,
        path: row.get(3)?,
        file_name: row.get(4)?,
        extension: row.get(5)?,
        size_bytes: row.get(6)?,
        modified_at: row.get(7)?,
        content_hash: row.get(8)?,
        imported_at: row.get(9)?,
        duplicate_of_item_id: row.get(10)?,
    })
}

fn row_to_watched_folder(row: &rusqlite::Row<'_>) -> rusqlite::Result<WatchedFolder> {
    Ok(WatchedFolder {
        id: row.get(0)?,
        path: row.get(1)?,
        enabled: row.get(2)?,
        last_scan_at: row.get(3)?,
        last_error: row.get(4)?,
        imported_count: row.get(5)?,
        failed_count: row.get(6)?,
        duplicate_count: row.get(7)?,
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
    })
}

fn row_to_saved_assistant_action(
    row: &rusqlite::Row<'_>,
) -> rusqlite::Result<SavedAssistantAction> {
    Ok(SavedAssistantAction {
        id: row.get(0)?,
        title: row.get(1)?,
        description: row.get(2)?,
        action_kind: row.get(3)?,
        prompt_template: row.get(4)?,
        default_scope: row.get(5)?,
        requires_provider: row.get(6)?,
        created_at: row.get(7)?,
        updated_at: row.get(8)?,
    })
}

fn row_to_assistant_action_history_entry(
    row: &rusqlite::Row<'_>,
) -> rusqlite::Result<AssistantActionHistoryEntry> {
    let item_ids_json: String = row.get(5)?;
    let item_ids = serde_json::from_str(&item_ids_json).map_err(|error| {
        rusqlite::Error::FromSqlConversionFailure(5, Type::Text, Box::new(error))
    })?;
    Ok(AssistantActionHistoryEntry {
        id: row.get(0)?,
        action_kind: row.get(1)?,
        scope: row.get(2)?,
        input_preview: row.get(3)?,
        result_preview: row.get(4)?,
        item_ids,
        status: row.get(6)?,
        error_message: row.get(7)?,
        created_at: row.get(8)?,
    })
}

fn parse_source_type(value: &str) -> SourceType {
    match value {
        "clipboard" => SourceType::Clipboard,
        "file" => SourceType::File,
        "image" => SourceType::Image,
        "screenshot" => SourceType::Screenshot,
        "watched_folder" => SourceType::WatchedFolder,
        "notification_text" => SourceType::NotificationText,
        _ => SourceType::ManualText,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{
        AssistantActionHistoryEntry, Enrichment, ImportMetadata, ReminderSuggestion,
        SavedAssistantAction, SourceType, TodoSuggestion,
    };
    use std::collections::HashSet;

    fn setup_test_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        conn
    }

    fn sample_create_text_item(text: &str) -> CreateTextItem {
        CreateTextItem {
            text: text.to_string(),
            source_type: SourceType::ManualText,
            source_label: Some("Manual".to_string()),
        }
    }

    fn now_string() -> String {
        "2026-05-07T10:00:00Z".to_string()
    }

    fn sample_history_entry(status: &str) -> AssistantActionHistoryEntry {
        AssistantActionHistoryEntry {
            id: "history-1".to_string(),
            action_kind: "summarize_text".to_string(),
            scope: "selected_items".to_string(),
            input_preview: "Meeting transcript".to_string(),
            result_preview: "Follow up with finance".to_string(),
            item_ids: vec!["item-1".to_string(), "item-2".to_string()],
            status: status.to_string(),
            error_message: None,
            created_at: now_string(),
        }
    }

    fn sample_assistant_action(id: &str) -> SavedAssistantAction {
        SavedAssistantAction {
            id: id.to_string(),
            title: "Meeting notes".to_string(),
            description: "Summarize meeting notes".to_string(),
            action_kind: "summarize_text".to_string(),
            prompt_template: "Summarize {{input}}".to_string(),
            default_scope: "typed_input".to_string(),
            requires_provider: false,
            created_at: now_string(),
            updated_at: now_string(),
        }
    }

    fn sample_import_metadata(item_id: String, content_hash: Option<String>) -> ImportMetadata {
        ImportMetadata {
            id: "meta-1".to_string(),
            item_id,
            source_kind: "file".to_string(),
            path: Some("C:/tmp/report.txt".to_string()),
            file_name: Some("report.txt".to_string()),
            extension: Some("txt".to_string()),
            size_bytes: Some(12),
            modified_at: Some("2026-05-07T10:00:00Z".to_string()),
            content_hash,
            imported_at: "2026-05-07T10:01:00Z".to_string(),
            duplicate_of_item_id: None,
        }
    }

    fn table_exists(conn: &Connection, table_name: &str) -> bool {
        conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?1)",
            params![table_name],
            |row| row.get::<_, i64>(0),
        )
        .unwrap()
            == 1
    }

    fn table_columns(conn: &Connection, table_name: &str) -> HashSet<String> {
        let mut stmt = conn
            .prepare(&format!("PRAGMA table_info({table_name})"))
            .unwrap();
        let columns = stmt.query_map([], |row| row.get::<_, String>(1)).unwrap();
        columns.map(|column| column.unwrap()).collect()
    }

    fn assert_table_has_columns(conn: &Connection, table_name: &str, expected: &[&str]) {
        let columns = table_columns(conn, table_name);
        for column in expected {
            assert!(
                columns.contains(*column),
                "{table_name} should include column {column}; got {columns:?}"
            );
        }
    }

    fn assert_table_columns_exact(conn: &Connection, table_name: &str, expected: &[&str]) {
        let columns = table_columns(conn, table_name);
        let expected = expected
            .iter()
            .map(|column| column.to_string())
            .collect::<HashSet<_>>();
        assert_eq!(columns, expected, "{table_name} columns do not match");
    }

    #[test]
    fn insert_and_list_text_item() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();

        let item = insert_text_item(
            &conn,
            CreateTextItem {
                text: "明天上午提醒我整理发票".to_string(),
                source_type: SourceType::ManualText,
                source_label: Some("Manual".to_string()),
            },
        )
        .unwrap();

        assert_eq!(item.source_type, SourceType::ManualText);
        assert_eq!(item.status, "pending");
        assert!(item.title.contains("明天上午提醒我整理发票"));

        let items = list_items(&conn).unwrap();
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].id, item.id);
    }

    #[test]
    fn saved_assistant_actions_round_trip() {
        let conn = setup_test_db();
        let action = sample_assistant_action("action-1");

        save_assistant_action(&conn, &action).unwrap();
        assert_eq!(
            list_saved_assistant_actions(&conn).unwrap()[0].title,
            "Meeting notes"
        );
    }

    #[test]
    fn saved_assistant_actions_trim_valid_custom_values() {
        let conn = setup_test_db();
        let action = SavedAssistantAction {
            id: "  action-1  ".to_string(),
            title: "  Meeting notes  ".to_string(),
            description: "  Summarize meeting notes  ".to_string(),
            action_kind: "  summarize_text  ".to_string(),
            prompt_template: "  Summarize {{input}}  ".to_string(),
            default_scope: "  typed_input  ".to_string(),
            requires_provider: false,
            created_at: "  2026-05-07T10:00:00Z  ".to_string(),
            updated_at: "  2026-05-07T10:00:00Z  ".to_string(),
        };

        let saved = save_assistant_action(&conn, &action).unwrap();

        assert_eq!(saved.id, "action-1");
        assert_eq!(saved.title, "Meeting notes");
        assert_eq!(saved.description, "Summarize meeting notes");
        assert_eq!(saved.action_kind, "summarize_text");
        assert_eq!(saved.prompt_template, "Summarize {{input}}");
        assert_eq!(saved.default_scope, "typed_input");
        assert_eq!(saved.created_at, "2026-05-07T10:00:00Z");
        assert_eq!(saved.updated_at, "2026-05-07T10:00:00Z");
    }

    #[test]
    fn saved_assistant_actions_reject_blank_required_values() {
        let conn = setup_test_db();
        let mut action = sample_assistant_action("action-1");

        action.title = "   ".to_string();
        assert!(matches!(
            save_assistant_action(&conn, &action),
            Err(AppError::InvalidRequest(message)) if message == "Assistant action title is required."
        ));

        action = sample_assistant_action("action-2");
        action.action_kind = "   ".to_string();
        assert!(matches!(
            save_assistant_action(&conn, &action),
            Err(AppError::InvalidRequest(message)) if message == "Assistant action kind is required."
        ));

        action = sample_assistant_action("action-3");
        action.prompt_template = "   ".to_string();
        assert!(matches!(
            save_assistant_action(&conn, &action),
            Err(AppError::InvalidRequest(message)) if message == "Assistant action prompt template is required."
        ));
    }

    #[test]
    fn saved_assistant_actions_reject_builtin_ids_from_public_save() {
        let conn = setup_test_db();

        for id in ["builtin-reply-draft", "builtin-custom"] {
            let action = sample_assistant_action(id);
            assert!(matches!(
                save_assistant_action(&conn, &action),
                Err(AppError::InvalidRequest(message)) if message == "Built-in assistant actions cannot be overwritten."
            ));
        }
    }

    #[test]
    fn assistant_action_history_records_status_and_item_ids() {
        let conn = setup_test_db();
        record_assistant_action_history(&conn, &sample_history_entry("success")).unwrap();
        let history = list_assistant_action_history(&conn, 20).unwrap();
        assert_eq!(history[0].status, "success");
        assert_eq!(history[0].item_ids, vec!["item-1", "item-2"]);
    }

    #[test]
    fn assistant_action_history_limit_is_clamped_to_max() {
        let conn = setup_test_db();

        for index in 0..125 {
            let mut entry = sample_history_entry("success");
            entry.id = format!("history-{index:03}");
            entry.created_at = format!("2026-05-07T10:{index:02}:00Z");
            record_assistant_action_history(&conn, &entry).unwrap();
        }

        let history = list_assistant_action_history(&conn, 500).unwrap();

        assert_eq!(history.len(), 100);
    }

    #[test]
    fn assistant_action_history_rejects_malformed_item_ids_json() {
        let conn = setup_test_db();
        conn.execute(
            r#"
            INSERT INTO assistant_action_history (
                id, action_kind, scope, input_preview, result_preview, item_ids_json,
                status, error_message, created_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
            "#,
            params![
                "history-bad-json",
                "summarize_text",
                "selected_items",
                "input",
                "result",
                "{not json",
                "success",
                Option::<String>::None,
                now_string()
            ],
        )
        .unwrap();

        assert!(matches!(
            list_assistant_action_history(&conn, 20),
            Err(AppError::Database(
                rusqlite::Error::FromSqlConversionFailure(_, _, _)
            ))
        ));
    }

    #[test]
    fn builtin_assistant_actions_seed_idempotently_and_cannot_be_deleted() {
        let conn = setup_test_db();

        seed_builtin_assistant_actions(&conn).unwrap();
        seed_builtin_assistant_actions(&conn).unwrap();
        let actions = list_saved_assistant_actions(&conn).unwrap();

        assert_eq!(actions.len(), 6);
        assert!(actions.iter().any(|action| action.title == "Reply draft"));

        assert!(matches!(
            delete_assistant_action(&conn, "builtin-reply-draft"),
            Err(AppError::InvalidRequest(message)) if message == "Built-in assistant actions cannot be deleted."
        ));
        seed_builtin_assistant_actions(&conn).unwrap();
        let actions = list_saved_assistant_actions(&conn).unwrap();
        assert_eq!(actions.len(), 6);
        assert!(actions
            .iter()
            .any(|action| action.id == "builtin-reply-draft"));
    }

    #[test]
    fn migrate_sets_schema_version() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();

        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .unwrap();
        assert_eq!(version, 3);
    }

    #[test]
    fn v3_migration_preserves_existing_items_and_adds_import_sources() {
        let conn = setup_test_db();
        insert_text_item(&conn, sample_create_text_item("Capture this for later")).unwrap();

        migrate(&conn).unwrap();

        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .unwrap();
        assert_eq!(version, 3);
        assert!(table_exists(&conn, "import_sources"));
        assert!(table_exists(&conn, "watched_folders"));
        assert_eq!(list_items(&conn).unwrap().len(), 1);
    }

    #[test]
    fn import_metadata_round_trip_and_hash_dedupe() {
        let conn = setup_test_db();
        let item = insert_file_item(
            &conn,
            "Quarterly report".to_string(),
            "C:/tmp/report.txt".to_string(),
        )
        .unwrap();
        let metadata = sample_import_metadata(item.id.clone(), Some("hash-a".to_string()));

        insert_import_metadata(&conn, &metadata).unwrap();
        let found = find_import_by_hash(&conn, "hash-a").unwrap().unwrap();

        assert_eq!(found.item_id, item.id);
        assert_eq!(found.file_name.as_deref(), Some("report.txt"));
    }

    #[test]
    fn watched_folder_round_trip_and_unique_path() {
        let conn = setup_test_db();
        let folder = insert_watched_folder(&conn, "C:/Users/PC/Inbox").unwrap();
        assert!(folder.enabled);

        let duplicate = insert_watched_folder(&conn, "C:/Users/PC/Inbox").unwrap();
        assert_eq!(duplicate.id, folder.id);

        update_watched_folder_enabled(&conn, &folder.id, false).unwrap();
        let folders = list_watched_folders(&conn).unwrap();
        assert!(!folders[0].enabled);
    }

    #[cfg(windows)]
    #[test]
    fn watched_folder_path_variants_reuse_existing_record() {
        let conn = setup_test_db();
        let folder = insert_watched_folder(&conn, "C:/Users/PC/Inbox/").unwrap();

        let backslash = insert_watched_folder(&conn, "C:\\Users\\PC\\Inbox").unwrap();
        let lowercase = insert_watched_folder(&conn, "c:/users/pc/inbox").unwrap();
        let folders = list_watched_folders(&conn).unwrap();

        assert_eq!(backslash.id, folder.id);
        assert_eq!(lowercase.id, folder.id);
        assert_eq!(folders.len(), 1);
        assert_eq!(folders[0].path, "c:/users/pc/inbox");
    }

    #[test]
    fn v3_migration_creates_watched_folder_and_assistant_contract_columns() {
        let conn = setup_test_db();

        assert_table_has_columns(
            &conn,
            "watched_folders",
            &[
                "id",
                "path",
                "enabled",
                "last_scan_at",
                "last_error",
                "imported_count",
                "failed_count",
                "duplicate_count",
                "created_at",
                "updated_at",
            ],
        );
        assert_table_has_columns(
            &conn,
            "assistant_actions",
            &[
                "id",
                "title",
                "description",
                "action_kind",
                "prompt_template",
                "default_scope",
                "requires_provider",
                "created_at",
                "updated_at",
            ],
        );
        assert_table_columns_exact(
            &conn,
            "assistant_action_history",
            &[
                "id",
                "action_kind",
                "scope",
                "input_preview",
                "result_preview",
                "item_ids_json",
                "status",
                "error_message",
                "created_at",
            ],
        );
    }

    #[test]
    fn migrate_rebuilds_legacy_assistant_actions_action_column() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            r#"
            CREATE TABLE assistant_actions (
                id TEXT PRIMARY KEY,
                action TEXT NOT NULL UNIQUE,
                title TEXT NOT NULL,
                description TEXT,
                created_at TEXT NOT NULL
            );
            "#,
        )
        .unwrap();

        migrate(&conn).unwrap();

        conn.execute(
            r#"
            INSERT INTO assistant_actions (
                id, title, description, action_kind, prompt_template, default_scope,
                requires_provider, created_at, updated_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
            "#,
            params![
                "action-1",
                "Summarize",
                "",
                "summarize",
                "Summarize this",
                "item",
                1,
                "2026-05-07T10:00:00Z",
                "2026-05-07T10:00:00Z"
            ],
        )
        .unwrap();

        assert!(!table_columns(&conn, "assistant_actions").contains("action"));
    }

    #[test]
    fn file_item_and_import_metadata_insert_rolls_back_together() {
        let conn = setup_test_db();
        let existing = insert_file_item(
            &conn,
            "Existing report".to_string(),
            "C:/tmp/existing.txt".to_string(),
        )
        .unwrap();
        let duplicate_id_metadata =
            sample_import_metadata(existing.id.clone(), Some("hash-a".to_string()));
        insert_import_metadata(&conn, &duplicate_id_metadata).unwrap();

        let result = insert_file_item_with_import_metadata(
            &conn,
            "New report".to_string(),
            "C:/tmp/new-report.txt".to_string(),
            sample_import_metadata("will-be-replaced".to_string(), Some("hash-b".to_string())),
        );

        assert!(result.is_err());
        assert_eq!(list_items(&conn).unwrap().len(), 1);
        assert!(find_import_by_hash(&conn, "hash-b").unwrap().is_none());
    }

    #[test]
    fn insert_file_item_persists_file_path() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();

        let item = insert_file_item(
            &conn,
            "File name: receipt.pdf\nExtension: pdf\nSize bytes: 42\nPath: C:\\Temp\\receipt.pdf"
                .to_string(),
            "C:\\Temp\\receipt.pdf".to_string(),
        )
        .unwrap();

        let persisted = get_item(&conn, &item.id).unwrap();
        assert_eq!(persisted.source_type, SourceType::File);
        assert_eq!(persisted.source_label, "File");
        assert_eq!(
            persisted.file_path,
            Some("C:\\Temp\\receipt.pdf".to_string())
        );

        let listed = list_items(&conn).unwrap();
        assert_eq!(
            listed[0].file_path,
            Some("C:\\Temp\\receipt.pdf".to_string())
        );
    }

    #[test]
    fn apply_enrichment_replaces_previous_derived_rows() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();

        let item = insert_text_item(
            &conn,
            CreateTextItem {
                text: "明天提醒我提交周报".to_string(),
                source_type: SourceType::ManualText,
                source_label: Some("Manual".to_string()),
            },
        )
        .unwrap();

        apply_enrichment(
            &conn,
            &item.id,
            &Enrichment {
                title: "周报".to_string(),
                summary: "提交周报".to_string(),
                tags: vec!["工作".to_string()],
                todos: vec![TodoSuggestion {
                    text: "提交周报".to_string(),
                    due_at: None,
                }],
                reminders: vec![ReminderSuggestion {
                    text: "提交周报".to_string(),
                    remind_at: None,
                }],
                importance: "normal".to_string(),
            },
        )
        .unwrap();

        apply_enrichment(
            &conn,
            &item.id,
            &Enrichment {
                title: "发票".to_string(),
                summary: "提交发票".to_string(),
                tags: vec!["财务".to_string()],
                todos: vec![TodoSuggestion {
                    text: "提交发票".to_string(),
                    due_at: None,
                }],
                reminders: vec![ReminderSuggestion {
                    text: "提交发票".to_string(),
                    remind_at: None,
                }],
                importance: "high".to_string(),
            },
        )
        .unwrap();

        let tag_count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM inbox_item_tags WHERE item_id = ?1",
                params![item.id.as_str()],
                |row| row.get(0),
            )
            .unwrap();
        let old_tag_count: i64 = conn
            .query_row(
                r#"
                SELECT COUNT(*)
                FROM inbox_item_tags it
                JOIN tags t ON t.id = it.tag_id
                WHERE it.item_id = ?1 AND t.name = '工作'
                "#,
                params![item.id.as_str()],
                |row| row.get(0),
            )
            .unwrap();
        let todo_count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM todos WHERE item_id = ?1",
                params![item.id.as_str()],
                |row| row.get(0),
            )
            .unwrap();
        let old_todo_count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM todos WHERE item_id = ?1 AND text = '提交周报'",
                params![item.id.as_str()],
                |row| row.get(0),
            )
            .unwrap();
        let reminder_count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM reminders WHERE item_id = ?1",
                params![item.id.as_str()],
                |row| row.get(0),
            )
            .unwrap();
        let old_reminder_count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM reminders WHERE item_id = ?1 AND text = '提交周报'",
                params![item.id.as_str()],
                |row| row.get(0),
            )
            .unwrap();

        assert_eq!(tag_count, 1);
        assert_eq!(old_tag_count, 0);
        assert_eq!(todo_count, 1);
        assert_eq!(old_todo_count, 0);
        assert_eq!(reminder_count, 1);
        assert_eq!(old_reminder_count, 0);
    }

    #[test]
    fn list_items_includes_enriched_tags_todos_and_reminders() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();

        let item = insert_text_item(
            &conn,
            CreateTextItem {
                text: "明天提醒我提交发票".to_string(),
                source_type: SourceType::ManualText,
                source_label: None,
            },
        )
        .unwrap();

        let enrichment = crate::models::Enrichment {
            title: "发票提醒".to_string(),
            summary: "明天提交发票".to_string(),
            tags: vec!["财务".to_string(), "提醒".to_string()],
            todos: vec![crate::models::TodoSuggestion {
                text: "提交发票".to_string(),
                due_at: None,
            }],
            reminders: vec![crate::models::ReminderSuggestion {
                text: "提交发票".to_string(),
                remind_at: None,
            }],
            importance: "normal".to_string(),
        };

        apply_enrichment(&conn, &item.id, &enrichment).unwrap();
        let hydrated = list_hydrated_items(&conn).unwrap();

        assert_eq!(hydrated[0].tags.len(), 2);
        assert_eq!(hydrated[0].todos[0].text, "提交发票");
        assert_eq!(hydrated[0].reminders[0].text, "提交发票");
    }

    #[test]
    fn search_hydrated_items_accepts_punctuation_in_user_query() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();

        let item = insert_text_item(
            &conn,
            CreateTextItem {
                text: "Email foo-bar@example.com (finance): invoice #123 \"quoted\"".to_string(),
                source_type: SourceType::ManualText,
                source_label: Some("Manual".to_string()),
            },
        )
        .unwrap();

        let results = search_hydrated_items(&conn, "foo-bar@example.com (finance):").unwrap();

        assert_eq!(results.len(), 1);
        assert_eq!(results[0].item.id, item.id);
    }

    #[test]
    fn search_hydrated_items_matches_tags_todos_and_reminders() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();

        let item = insert_text_item(
            &conn,
            CreateTextItem {
                text: "明天提醒我提交发票".to_string(),
                source_type: SourceType::ManualText,
                source_label: None,
            },
        )
        .unwrap();

        apply_enrichment(
            &conn,
            &item.id,
            &crate::models::Enrichment {
                title: "发票提醒".to_string(),
                summary: "明天提交发票".to_string(),
                tags: vec!["财务".to_string()],
                todos: vec![crate::models::TodoSuggestion {
                    text: "上传报销附件".to_string(),
                    due_at: None,
                }],
                reminders: vec![crate::models::ReminderSuggestion {
                    text: "检查报销状态".to_string(),
                    remind_at: None,
                }],
                importance: "normal".to_string(),
            },
        )
        .unwrap();

        assert_eq!(
            search_hydrated_items(&conn, "财务").unwrap()[0].item.id,
            item.id
        );
        assert_eq!(
            search_hydrated_items(&conn, "上传报销附件").unwrap()[0]
                .item
                .id,
            item.id
        );
        assert_eq!(
            search_hydrated_items(&conn, "检查报销状态").unwrap()[0]
                .item
                .id,
            item.id
        );
    }

    #[test]
    fn item_lifecycle_columns_support_archive_and_soft_delete() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        let item = insert_text_item(
            &conn,
            CreateTextItem {
                text: "Archive this note".to_string(),
                source_type: SourceType::ManualText,
                source_label: None,
            },
        )
        .unwrap();

        archive_item(&conn, &item.id).unwrap();
        let archived = get_item(&conn, &item.id).unwrap();
        assert!(archived.archived_at.is_some());
        assert_eq!(list_items(&conn).unwrap().len(), 0);

        delete_item(&conn, &item.id).unwrap();
        let deleted = get_item(&conn, &item.id).unwrap();
        assert!(deleted.deleted_at.is_some());
    }

    #[test]
    fn updates_item_title_summary_and_fts() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        let item = insert_text_item(
            &conn,
            CreateTextItem {
                text: "Original receipt memo".to_string(),
                source_type: SourceType::ManualText,
                source_label: None,
            },
        )
        .unwrap();

        let updated = update_item_content(
            &conn,
            &item.id,
            Some("Edited receipt".to_string()),
            Some("Clean summary".to_string()),
        )
        .unwrap();

        assert_eq!(updated.title, "Edited receipt");
        assert_eq!(updated.summary, "Clean summary");
        assert_eq!(
            search_hydrated_items(&conn, "Clean summary").unwrap().len(),
            1
        );
    }

    #[test]
    fn todo_completion_can_be_updated() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        let item = insert_text_item(
            &conn,
            CreateTextItem {
                text: "明天提醒我提交发票".to_string(),
                source_type: SourceType::ManualText,
                source_label: None,
            },
        )
        .unwrap();
        apply_enrichment(
            &conn,
            &item.id,
            &Enrichment {
                title: "发票".to_string(),
                summary: "提交发票".to_string(),
                tags: vec![],
                todos: vec![TodoSuggestion {
                    text: "提交发票".to_string(),
                    due_at: None,
                }],
                reminders: vec![],
                importance: "normal".to_string(),
            },
        )
        .unwrap();
        let todo = get_hydrated_item(&conn, &item.id).unwrap().todos[0].clone();

        let updated = update_todo_completion(&conn, &todo.id, true).unwrap();

        assert!(updated.completed);
    }

    #[test]
    fn due_reminders_can_be_listed_and_marked_sent() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        let item = insert_text_item(
            &conn,
            CreateTextItem {
                text: "Reminder source".to_string(),
                source_type: SourceType::ManualText,
                source_label: None,
            },
        )
        .unwrap();
        let due = "2026-05-07T09:00:00Z".to_string();
        let reminder = create_reminder(&conn, &item.id, "Send report".to_string(), due).unwrap();

        let due_items = list_due_reminders(&conn, "2026-05-07T10:00:00Z").unwrap();
        assert_eq!(due_items.len(), 1);
        assert_eq!(due_items[0].reminder.id, reminder.id);

        mark_reminder_sent(&conn, &reminder.id).unwrap();
        assert!(list_due_reminders(&conn, "2026-05-07T10:00:00Z")
            .unwrap()
            .is_empty());
    }

    #[test]
    fn due_reminders_include_offset_times_before_now() {
        let conn = setup_test_db();
        let item = insert_text_item(&conn, sample_create_text_item("Reminder source")).unwrap();
        let reminder = create_reminder(
            &conn,
            &item.id,
            "Send report".to_string(),
            "2026-05-07T17:30:00+08:00".to_string(),
        )
        .unwrap();

        let due_items = list_due_reminders(&conn, "2026-05-07T09:31:00Z").unwrap();

        assert_eq!(due_items.len(), 1);
        assert_eq!(due_items[0].reminder.id, reminder.id);
    }

    #[test]
    fn due_reminders_exclude_offset_times_after_now() {
        let conn = setup_test_db();
        let item = insert_text_item(&conn, sample_create_text_item("Reminder source")).unwrap();
        create_reminder(
            &conn,
            &item.id,
            "Send report".to_string(),
            "2026-05-07T17:30:00+08:00".to_string(),
        )
        .unwrap();

        let due_items = list_due_reminders(&conn, "2026-05-07T09:29:00Z").unwrap();

        assert!(due_items.is_empty());
    }

    #[test]
    fn due_reminders_skip_invalid_stored_times_and_keep_valid_due_items() {
        let conn = setup_test_db();
        let item = insert_text_item(&conn, sample_create_text_item("Reminder source")).unwrap();
        let valid_reminder = create_reminder(
            &conn,
            &item.id,
            "Send report".to_string(),
            "2026-05-07T09:00:00Z".to_string(),
        )
        .unwrap();
        conn.execute(
            "INSERT INTO reminders (id, item_id, text, remind_at, status) VALUES (?1, ?2, ?3, ?4, 'scheduled')",
            params!["reminder-invalid", item.id.as_str(), "Broken reminder", "not-a-time"],
        )
        .unwrap();

        let due_items = list_due_reminders(&conn, "2026-05-07T10:00:00Z").unwrap();

        assert_eq!(due_items.len(), 1);
        assert_eq!(due_items[0].reminder.id, valid_reminder.id);
    }

    #[test]
    fn due_reminders_reject_invalid_now() {
        let conn = setup_test_db();
        let error = list_due_reminders(&conn, "not-a-time").unwrap_err();

        assert!(
            matches!(error, AppError::InvalidRequest(message) if message == "Invalid reminder time.")
        );
    }

    #[test]
    fn settings_round_trip_without_api_key_storage() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();

        save_app_settings(
            &conn,
            &crate::models::AppSettings {
                provider_mode: crate::models::ProviderMode::OpenAiCompatible,
                base_url: Some("https://api.example.com/v1".to_string()),
                model: Some("gpt-4o-mini".to_string()),
                local_only: false,
                send_for_enrichment: true,
            },
        )
        .unwrap();

        let settings = get_app_settings(&conn).unwrap();
        assert_eq!(
            settings.provider_mode,
            crate::models::ProviderMode::OpenAiCompatible
        );
        assert_eq!(
            settings.base_url.as_deref(),
            Some("https://api.example.com/v1")
        );
        assert_eq!(settings.model.as_deref(), Some("gpt-4o-mini"));
        assert!(!settings.local_only);
        assert!(settings.send_for_enrichment);
    }
}
