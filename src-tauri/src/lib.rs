mod storage;

use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use storage::Data;
use tauri::{Manager, State};

/// Serialises read-modify-write cycles on the data file.
struct Store(Mutex<PathBuf>);

fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64)
}

fn update(store: &Store, f: impl FnOnce(&mut Data) -> Result<(), String>) -> Result<Data, String> {
    let path = store.0.lock().map_err(|e| e.to_string())?;
    let mut data = storage::load(&path)?;
    f(&mut data)?;
    storage::save(&path, &data)?;
    Ok(data)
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
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let path = app.path().desktop_dir()?.join("ticker.json");
            app.manage(Store(Mutex::new(path)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![get_data, start, pause, set_default_goal, set_goal_override])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
