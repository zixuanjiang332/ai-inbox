mod commands;
mod db;
mod errors;
mod files;
mod models;
mod processor;
mod providers;
mod reminders;
mod watchers;

use commands::AppState;
use std::sync::Mutex;
use tauri::Manager;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let db_path = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data directory")
                .join("ai-inbox.sqlite3");
            let conn = db::open_database(&db_path)?;
            app.manage(AppState {
                conn: Mutex::new(conn),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::create_text_item,
            commands::create_file_item,
            commands::list_items,
            commands::list_hydrated_items,
            commands::search_items,
            commands::process_item,
            commands::process_hydrated_item,
            commands::validate_watch_folder,
            commands::preview_notification
        ])
        .run(tauri::generate_context!())
        .expect("failed to run AI Inbox");
}
