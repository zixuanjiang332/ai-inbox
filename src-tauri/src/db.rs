use crate::errors::{AppError, AppResult};
use crate::models::{CreateTextItem, InboxItem, SourceType};
use chrono::Utc;
use rusqlite::{params, Connection};
use std::path::Path;
use uuid::Uuid;

pub fn open_database(path: &Path) -> AppResult<Connection> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let conn = Connection::open(path)?;
    migrate(&conn)?;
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
    Ok(())
}

pub fn insert_text_item(conn: &Connection, input: CreateTextItem) -> AppResult<InboxItem> {
    let source_label = input.source_label.unwrap_or_else(|| "Manual".to_string());
    insert_inbox_item(conn, &input.text, input.source_type, source_label, None)
}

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

fn insert_inbox_item(
    conn: &Connection,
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
    };

    let tx = conn.unchecked_transaction()?;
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
    tx.commit()?;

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
        "UPDATE inbox_items SET title = ?1, summary = ?2, importance = ?3, status = 'processed', updated_at = ?4, error_message = NULL WHERE id = ?5",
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
                   original_text, file_path, created_at, updated_at, status, importance, error_message
            FROM inbox_items
            WHERE id = ?1
            "#,
        )?;
        stmt.query_row(params![item_id], row_to_item)
            .map_err(|error| match error {
                rusqlite::Error::QueryReturnedNoRows => AppError::InvalidRequest(
                    "Item disappeared during enrichment".to_string(),
                ),
                other => AppError::from(other),
            })?
    };

    tx.execute("DELETE FROM inbox_items_fts WHERE id = ?1", params![item_id])?;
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
    tx.execute(
        "DELETE FROM reminders WHERE item_id = ?1",
        params![item_id],
    )?;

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
               original_text, file_path, created_at, updated_at, status, importance, error_message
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
        "UPDATE inbox_items SET status = 'processing', updated_at = ?1, error_message = NULL WHERE id = ?2",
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
               original_text, file_path, created_at, updated_at, status, importance, error_message
        FROM inbox_items
        ORDER BY created_at DESC
        "#,
    )?;

    let rows = stmt.query_map([], row_to_item)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(AppError::from)
}

pub fn list_hydrated_items(
    conn: &Connection,
) -> AppResult<Vec<crate::models::HydratedInboxItem>> {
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
               i.original_text, i.file_path, i.created_at, i.updated_at, i.status, i.importance, i.error_message
        FROM inbox_items i
        WHERE i.title LIKE ?1 ESCAPE '\'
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
           )
        ORDER BY i.created_at DESC
        "#,
    )?;

    let rows = stmt.query_map(params![like_query.as_str()], row_to_item)?;
    rows.map(|row| hydrate_item(conn, row?))
        .collect::<Result<Vec<_>, _>>()
        .map_err(AppError::from)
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

fn hydrate_item(
    conn: &Connection,
    item: InboxItem,
) -> AppResult<crate::models::HydratedInboxItem> {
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
    use crate::models::{Enrichment, ReminderSuggestion, SourceType, TodoSuggestion};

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
    fn migrate_sets_schema_version() {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();

        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .unwrap();
        assert_eq!(version, 2);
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
        assert_eq!(persisted.file_path, Some("C:\\Temp\\receipt.pdf".to_string()));

        let listed = list_items(&conn).unwrap();
        assert_eq!(listed[0].file_path, Some("C:\\Temp\\receipt.pdf".to_string()));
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

        assert_eq!(search_hydrated_items(&conn, "财务").unwrap()[0].item.id, item.id);
        assert_eq!(
            search_hydrated_items(&conn, "上传报销附件").unwrap()[0].item.id,
            item.id
        );
        assert_eq!(
            search_hydrated_items(&conn, "检查报销状态").unwrap()[0].item.id,
            item.id
        );
    }
}
