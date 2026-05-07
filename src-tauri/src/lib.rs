mod actions;
mod commands;
mod db;
mod errors;
mod files;
mod models;
mod processor;
mod provider_runtime;
mod providers;
mod reminders;
mod watch_runtime;
mod watchers;

use commands::AppState;
use std::sync::Mutex;
use tauri::image::Image;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Manager, WindowEvent};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

fn setup_tray_and_shortcut(app: &mut tauri::App) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "tray-show", "Show AI Inbox", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "tray-quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &quit])?;

    TrayIconBuilder::new()
        .icon(tray_icon_image())
        .tooltip("AI Inbox")
        .menu(&menu)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "tray-show" => show_main_window(app),
            "tray-quit" => app.exit(0),
            _ => {}
        })
        .build(app)?;

    let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space);
    if let Err(error) = app
        .global_shortcut()
        .on_shortcut(shortcut, |app, _, event| {
            if event.state() == ShortcutState::Pressed {
                show_main_window(app);
            }
        })
    {
        eprintln!("Failed to register global shortcut Ctrl+Shift+Space: {error}");
    }

    Ok(())
}

fn tray_icon_image() -> Image<'static> {
    const SIZE: u32 = 32;
    let mut rgba = vec![0; (SIZE * SIZE * 4) as usize];

    for y in 0..SIZE {
        for x in 0..SIZE {
            let corner_x = if x < 8 {
                8 - x
            } else if x > 23 {
                x - 23
            } else {
                0
            };
            let corner_y = if y < 8 {
                8 - y
            } else if y > 23 {
                y - 23
            } else {
                0
            };

            if corner_x * corner_x + corner_y * corner_y <= 25 {
                set_icon_pixel(&mut rgba, x, y, [20, 130, 120, 255]);
            }
        }
    }

    for y in 9..20 {
        for x in 8..24 {
            if x == 8 || x == 23 || y == 9 {
                set_icon_pixel(&mut rgba, x, y, [245, 250, 250, 255]);
            }
        }
    }

    for y in 18..23 {
        for x in 7..25 {
            if y == 22 || x == 7 || x == 24 || (y == 18 && !(13..19).contains(&x)) {
                set_icon_pixel(&mut rgba, x, y, [245, 250, 250, 255]);
            }
        }
    }

    for y in 12..16 {
        for x in 11..15 {
            if x == 11 || x == 14 || y == 12 {
                set_icon_pixel(&mut rgba, x, y, [180, 245, 120, 255]);
            }
        }
    }

    for y in 12..17 {
        set_icon_pixel(&mut rgba, 18, y, [180, 245, 120, 255]);
        set_icon_pixel(&mut rgba, 20, y, [180, 245, 120, 255]);
    }
    set_icon_pixel(&mut rgba, 19, 12, [180, 245, 120, 255]);

    Image::new_owned(rgba, SIZE, SIZE)
}

fn set_icon_pixel(rgba: &mut [u8], x: u32, y: u32, color: [u8; 4]) {
    const SIZE: u32 = 32;
    let index = ((y * SIZE + x) * 4) as usize;
    rgba[index..index + 4].copy_from_slice(&color);
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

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
            setup_tray_and_shortcut(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::create_text_item,
            commands::create_file_item,
            commands::list_items,
            commands::list_hydrated_items,
            commands::list_import_metadata,
            commands::list_watched_folders,
            commands::list_saved_assistant_actions,
            commands::save_assistant_action,
            commands::delete_assistant_action,
            commands::list_assistant_action_history,
            commands::add_watched_folder,
            commands::update_watched_folder,
            commands::remove_watched_folder,
            commands::scan_watched_folder,
            commands::scan_all_watched_folders,
            commands::search_items,
            commands::process_item,
            commands::process_hydrated_item,
            commands::process_all_pending,
            commands::retry_failed_items,
            commands::update_item,
            commands::archive_item,
            commands::delete_item,
            commands::update_todo,
            commands::create_reminder,
            commands::snooze_reminder,
            commands::list_due_reminders,
            commands::mark_reminder_sent,
            commands::get_settings,
            commands::save_settings,
            commands::test_provider,
            commands::run_assistant_action,
            commands::run_assistant_action_v2,
            commands::apply_assistant_proposal,
            commands::validate_watch_folder,
            commands::ingest_folder_once,
            commands::preview_notification
        ])
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    let _ = window.hide();
                    api.prevent_close();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("failed to run AI Inbox");
}
