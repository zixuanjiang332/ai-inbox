use crate::db;
use crate::errors::AppResult;
use crate::models::{CreateTextItem, InboxItem};
use rusqlite::Connection;
use std::sync::Mutex;
use tauri::State;

pub struct AppState {
    pub conn: Mutex<Connection>,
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

#[tauri::command]
pub fn create_text_item(
    state: State<'_, AppState>,
    input: CreateTextItem,
) -> Result<InboxItem, String> {
    create_text_item_in_state(&state, input).map_err(|error| error.user_message().to_string())
}

#[tauri::command]
pub fn list_items(state: State<'_, AppState>) -> Result<Vec<InboxItem>, String> {
    list_items_in_state(&state).map_err(|error| error.user_message().to_string())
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
}
