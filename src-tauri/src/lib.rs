mod storage;

use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use storage::Data;
use tauri::menu::{MenuBuilder, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};

/// Serialises read-modify-write cycles on the data file.
struct Store(Mutex<PathBuf>);

fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64)
}

fn update(store: &Store, f: impl FnOnce(&mut Data) -> Result<(), String>) -> Result<Data, String> {
    let path = store.0.lock().map_err(|e| e.to_string())?;
    let mut data = storage::load(&path)?;
    data.flush(now_ms());
    f(&mut data)?;
    storage::save(&path, &data)?;
    Ok(data)
}

/// Run `f`, then tell the window about the new data (used by tray actions).
fn update_and_emit(app: &AppHandle, f: impl FnOnce(&mut Data) -> Result<(), String>) {
    if let Ok(data) = update(&app.state::<Store>(), f) {
        let _ = app.emit("data-changed", data);
    }
}

/// Tray title and Start/Pause label for the current moment.
fn tray_state(store: &Store) -> (String, bool) {
    use chrono::{Duration, Local, NaiveTime, TimeZone};
    let Ok(path) = store.0.lock() else { return ("--:--:--".into(), false) };
    let Ok(data) = storage::load(&path) else { return ("--:--:--".into(), false) };
    let today = Local::now().date_naive();
    let ms = |d: chrono::NaiveDate| {
        Local.from_local_datetime(&d.and_time(NaiveTime::MIN)).earliest().map_or(0, |t| t.timestamp_millis())
    };
    let goal = data.goal_overrides.get(&today.format("%Y-%m-%d").to_string()).copied().unwrap_or(data.default_goal_minutes);
    let left = data.remaining_seconds(goal, ms(today), ms(today + Duration::days(1)), now_ms());
    let a = left.abs();
    let text = format!("{}{:02}:{:02}:{:02}", if left < 0 { "-" } else { "" }, a / 3600, a % 3600 / 60, a % 60);
    (text, data.sessions.iter().any(|s| s.end.is_none()))
}

#[tauri::command]
fn get_data(store: State<Store>) -> Result<Data, String> {
    update(&store, |_| Ok(()))
}

#[tauri::command]
fn start(store: State<Store>) -> Result<Data, String> {
    update(&store, |d| {
        d.start(now_ms());
        Ok(())
    })
}

#[tauri::command]
fn pause(store: State<Store>) -> Result<Data, String> {
    update(&store, |d| {
        d.pause(now_ms());
        Ok(())
    })
}

#[tauri::command]
fn set_default_goal(store: State<Store>, minutes: u32) -> Result<Data, String> {
    update(&store, |d| d.set_default_goal(minutes))
}

#[tauri::command]
fn set_goal_override(store: State<Store>, date: String, minutes: Option<u32>) -> Result<Data, String> {
    update(&store, |d| d.set_goal_override(&date, minutes))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
#[tauri::command]
fn add_project(store: State<Store>, name: String, color: String) -> Result<Data, String> {
    update(&store, |d| d.add_project(&name, &color))
}

#[tauri::command]
fn update_project(store: State<Store>, id: u32, name: String, color: String) -> Result<Data, String> {
    update(&store, |d| d.update_project(id, &name, &color))
}

#[tauri::command]
fn assign_range(store: State<Store>, project: u32, start: i64, end: i64) -> Result<Data, String> {
    update(&store, |d| d.assign(project, start, end, now_ms()))
}

#[tauri::command]
fn set_current_project(store: State<Store>, project: Option<u32>) -> Result<Data, String> {
    update(&store, |d| d.set_current_project(project, now_ms()))
}

#[tauri::command]
fn edit_session(store: State<Store>, index: usize, start: i64, end: i64) -> Result<Data, String> {
    update(&store, |d| d.edit_session(index, start, end, now_ms()))
}

#[tauri::command]
fn delete_session(store: State<Store>, index: usize) -> Result<Data, String> {
    update(&store, |d| d.delete_session(index, now_ms()))
}

#[tauri::command]
fn add_session(store: State<Store>, start: i64, end: i64) -> Result<Data, String> {
    update(&store, |d| d.add_session(start, end, now_ms()))
}

#[tauri::command]
fn remove_project(store: State<Store>, id: u32) -> Result<Data, String> {
    update(&store, |d| d.remove_project(id))
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let path = app.path().desktop_dir()?.join("ticker.json");
            app.manage(Store(Mutex::new(path)));

            let toggle = MenuItem::with_id(app, "toggle", "Start", true, None::<&str>)?;
            let menu = MenuBuilder::new(app)
                .item(&toggle)
                .text("show", "Show window")
                .separator()
                .text("quit", "Quit")
                .build()?;
            let tray = TrayIconBuilder::new()
                .title(tray_state(&app.state::<Store>()).0)
                .menu(&menu)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "toggle" => {
                        let running = tray_state(&app.state::<Store>()).1;
                        update_and_emit(app, |d| {
                            if running { d.pause(now_ms()) } else { d.start(now_ms()) }
                            Ok(())
                        });
                    }
                    "show" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.unminimize();
                            let _ = w.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .build(app)?;

            let handle = app.handle().clone();
            std::thread::spawn(move || {
                loop {
                    let (text, running) = tray_state(&handle.state::<Store>());
                    let _ = tray.set_title(Some(text));
                    let _ = toggle.set_text(if running { "Pause" } else { "Start" });
                    std::thread::sleep(std::time::Duration::from_secs(1));
                }
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            // Keep the app (and its tray item) alive when the window is closed.
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![get_data, start, pause, set_default_goal, set_goal_override, add_project, update_project, remove_project, assign_range, set_current_project, edit_session, delete_session, add_session])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
