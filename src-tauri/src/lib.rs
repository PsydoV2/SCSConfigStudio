mod config;
mod game;
mod paths;
mod settings;
mod watch;

use std::path::PathBuf;

use tauri::{
    AppHandle, Manager, WebviewWindow, WebviewWindowBuilder, WindowEvent,
    menu::{MenuBuilder, MenuItemBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    webview::PageLoadEvent,
};
use tauri_plugin_opener::OpenerExt;

use crate::{config::SimpleResult, paths::GameId};

fn show_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[tauri::command(async)]
fn reveal_path(app: AppHandle, path: PathBuf) -> SimpleResult {
    app.opener()
        .reveal_item_in_dir(path)
        .map_err(|err| err.to_string())
        .into()
}

/// Sets the zoom level of the interface, saves it and returns the level in effect.
#[tauri::command(async)]
fn set_zoom(app: AppHandle, window: WebviewWindow, factor: f64) -> Result<f64, String> {
    let factor = settings::clamp_zoom(factor);
    window.set_zoom(factor).map_err(|err| err.to_string())?;
    settings::update(&app, |s| s.zoom = factor);
    Ok(factor)
}

fn create_tray(app: &AppHandle) -> tauri::Result<()> {
    let item = |id: &str, label: &str| MenuItemBuilder::with_id(id, label).build(app);
    let menu = MenuBuilder::new(app)
        .item(&item("open", "Open")?)
        .item(&item("ets2", "Launch Euro Truck Simulator 2")?)
        .item(&item("ats", "Launch American Truck Simulator")?)
        .separator()
        .item(&item("quit", "Quit")?)
        .build()?;
    TrayIconBuilder::new()
        .icon(tauri::include_image!("icons/32x32.png"))
        .tooltip("SCS Config Studio")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => show_window(app),
            "ets2" => _ = game::launch(app, GameId::Ets2),
            "ats" => _ = game::launch(app, GameId::Ats),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_window(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

pub fn run() {
    let app = tauri::Builder::default()
        // Has to be the first plugin, so a second start ends before anything else runs.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            show_window(app)
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(config::OwnWrites::default())
        .manage(config::WriteLock::default())
        .manage(game::GameState::default())
        .invoke_handler(tauri::generate_handler![
            config::read_config,
            config::write_config,
            config::list_backups,
            config::restore_backup,
            config::delete_backup,
            config::pick_config_path,
            config::clear_custom_path,
            paths::get_paths,
            game::get_game_status,
            game::launch_game,
            settings::get_settings,
            settings::set_settings,
            reveal_path,
            set_zoom,
        ])
        .setup(|app| {
            let handle = app.handle();
            app.manage(settings::load(handle));
            // Created here instead of by Tauri, because the page needs the settings right away.
            WebviewWindowBuilder::from_config(handle, &app.config().app.windows[0])?
                // No F5 or Ctrl+R: a page reload would drop unsaved changes.
                .browser_accelerator_keys(false)
                .build()?;
            settings::apply_theme(handle, settings::get(handle).theme);
            create_tray(handle)?;
            watch::start(handle.clone());
            Ok(())
        })
        // The window starts hidden, so it doesn't flash empty.
        .on_page_load(|webview, payload| {
            if payload.event() == PageLoadEvent::Finished {
                let _ = webview.set_zoom(settings::get(webview.app_handle()).zoom);
                let _ = webview.window().show();
            }
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event
                && settings::get(window.app_handle()).close_to_tray
            {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("failed to start Tauri");

    app.run(|_app, _event| {
        // Clicking the dock icon brings the window back.
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Reopen { .. } = _event {
            show_window(_app);
        }
    });
}
