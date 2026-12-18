use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

fn resolve_state_file(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法获取应用数据目录: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建应用数据目录: {e}"))?;
    Ok(dir.join("desktop-state.json"))
}

#[tauri::command]
fn load_desktop_state(app: AppHandle) -> Result<Option<String>, String> {
    let path = resolve_state_file(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(&path).map_err(|e| format!("读取本地数据失败: {e}"))?;
    Ok(Some(content))
}

#[tauri::command]
fn save_desktop_state(app: AppHandle, payload: String) -> Result<(), String> {
    // Validate JSON payload before persisting to disk
    let _: serde_json::Value =
        serde_json::from_str(&payload).map_err(|e| format!("数据格式无效: {e}"))?;
    let path = resolve_state_file(&app)?;
    fs::write(&path, payload).map_err(|e| format!("写入本地数据失败: {e}"))
}

#[tauri::command]
fn get_runtime_info() -> serde_json::Value {
    serde_json::json!({
        "platform": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "runtime": "tauri"
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            load_desktop_state,
            save_desktop_state,
            get_runtime_info
        ])
        .run(tauri::generate_context!())
        .expect("启动桌面助手失败");
}
