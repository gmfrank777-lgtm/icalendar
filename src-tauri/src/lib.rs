mod activity;

use activity::{ActivitySnapshot, ActivityTracker};
use std::fs;
use std::path::PathBuf;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Mutex,
};
use std::time::{Duration, Instant};
use tauri::{
    image::Image,
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, Monitor, PhysicalPosition, PhysicalSize, Position, Size, State,
    UserAttentionType, WebviewWindow, WindowEvent,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
#[cfg(not(target_os = "windows"))]
use tauri_plugin_notification::NotificationExt;

const APP_DISPLAY_NAME: &str = "icalendar";
const LEGACY_APP_IDS: &[&str] = &["com.iasst.desktop", "com.desktop.assistant"];
#[cfg(target_os = "windows")]
const LEGACY_AUTO_START_NAMES: &[&str] = &["iasst"];
const BASE_WIDTH_LOGICAL: f64 = 540.0;
const BASE_HEIGHT_LOGICAL: f64 = 396.0;
const FLYOUT_MARGIN_LOGICAL: f64 = 12.0;
const MIN_ADAPTIVE_ZOOM: f64 = 0.55;
const MAX_WORK_AREA_WIDTH_RATIO: f64 = 0.92;
const MAX_WORK_AREA_HEIGHT_RATIO: f64 = 0.88;

#[cfg(target_os = "windows")]
const EMBEDDED_APP_ICON: &[u8] = include_bytes!("../icons/icon.png");

struct AppBehaviorState {
    auto_hide_on_blur: AtomicBool,
    alarm_ringing: AtomicBool,
    allow_close_for_update: AtomicBool,
    last_blur_hide: Mutex<Option<Instant>>,
    suppress_blur_until: Mutex<Option<Instant>>,
    auto_hide_menu: Mutex<Option<CheckMenuItem<tauri::Wry>>>,
}

impl Default for AppBehaviorState {
    fn default() -> Self {
        Self {
            auto_hide_on_blur: AtomicBool::new(true),
            alarm_ringing: AtomicBool::new(false),
            allow_close_for_update: AtomicBool::new(false),
            last_blur_hide: Mutex::new(None),
            suppress_blur_until: Mutex::new(None),
            auto_hide_menu: Mutex::new(None),
        }
    }
}

fn should_prevent_close_to_tray(allow_close_for_update: bool) -> bool {
    !allow_close_for_update
}

fn suppress_blur_for(app: &AppHandle, duration: Duration) {
    let state = app.state::<AppBehaviorState>();
    let until = Instant::now() + duration;
    if let Ok(mut guard) = state.suppress_blur_until.lock() {
        *guard = Some(until);
    };
}

fn resolve_app_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法获取应用数据目录: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建应用数据目录: {e}"))?;
    Ok(dir)
}

fn migrate_legacy_state_file(dir: &std::path::Path, target: &std::path::Path) -> bool {
    if target.exists() {
        return false;
    }
    let Some(parent) = dir.parent() else {
        return false;
    };
    for legacy_id in LEGACY_APP_IDS {
        let legacy = parent.join(legacy_id).join("desktop-state.json");
        if legacy.exists() && fs::copy(&legacy, target).is_ok() {
            return true;
        }
    }
    false
}

fn resolve_state_file(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = resolve_app_data_dir(app)?;
    let target = dir.join("desktop-state.json");
    let _ = migrate_legacy_state_file(&dir, &target);
    Ok(target)
}

#[derive(Debug, Clone, Copy, PartialEq)]
struct AdaptiveWindowLayout {
    phys_width: u32,
    phys_height: u32,
    zoom: f64,
    margin_phys: i32,
    bottom_right_x: i32,
    bottom_right_y: i32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum MonitorTarget {
    Primary,
    CursorOrPrimary,
    Current,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum RepositionMode {
    BottomRight,
    KeepOnly,
}

#[cfg(target_os = "windows")]
fn is_left_mouse_button_down() -> bool {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON};
    unsafe { (GetAsyncKeyState(VK_LBUTTON as i32) as u16 & 0x8000) != 0 }
}

#[cfg(not(target_os = "windows"))]
fn is_left_mouse_button_down() -> bool {
    false
}

/// Computes DPI-aware physical window dimensions, WebView zoom, and bottom-right coordinates
/// for the given monitor work area and Windows display scale factor.
fn compute_adaptive_window_layout(
    work_pos: PhysicalPosition<i32>,
    work_size: PhysicalSize<u32>,
    scale_factor: f64,
) -> AdaptiveWindowLayout {
    let scale = if scale_factor.is_finite() && scale_factor > 0.25 {
        scale_factor
    } else {
        1.0
    };

    let work_logical_w = (work_size.width as f64 / scale).max(1.0);
    let work_logical_h = (work_size.height as f64 / scale).max(1.0);

    let avail_logical_w = (work_logical_w - FLYOUT_MARGIN_LOGICAL * 2.0)
        .min(work_logical_w * MAX_WORK_AREA_WIDTH_RATIO)
        .max(240.0);
    let avail_logical_h = (work_logical_h - FLYOUT_MARGIN_LOGICAL * 2.0)
        .min(work_logical_h * MAX_WORK_AREA_HEIGHT_RATIO)
        .max(200.0);

    let fit_zoom = (avail_logical_w / BASE_WIDTH_LOGICAL)
        .min(avail_logical_h / BASE_HEIGHT_LOGICAL)
        .min(1.0)
        .clamp(MIN_ADAPTIVE_ZOOM, 1.0);

    let zoom = if (1.0 - fit_zoom).abs() < 0.005 {
        1.0
    } else {
        (fit_zoom * 1000.0).round() / 1000.0
    };

    let phys_width = (BASE_WIDTH_LOGICAL * zoom * scale).round().max(1.0) as u32;
    let phys_height = (BASE_HEIGHT_LOGICAL * zoom * scale).round().max(1.0) as u32;
    let margin_phys = (FLYOUT_MARGIN_LOGICAL * zoom * scale).round() as i32;

    let max_x = work_pos.x + work_size.width as i32 - phys_width as i32 - margin_phys;
    let max_y = work_pos.y + work_size.height as i32 - phys_height as i32 - margin_phys;
    let min_x = work_pos.x + margin_phys;
    let min_y = work_pos.y + margin_phys;

    let bottom_right_x = if max_x >= min_x {
        max_x
    } else {
        work_pos.x + ((work_size.width as i32 - phys_width as i32) / 2).max(0)
    };
    let bottom_right_y = if max_y >= min_y {
        max_y
    } else {
        work_pos.y + ((work_size.height as i32 - phys_height as i32) / 2).max(0)
    };

    AdaptiveWindowLayout {
        phys_width,
        phys_height,
        zoom,
        margin_phys,
        bottom_right_x,
        bottom_right_y,
    }
}

fn resolve_target_monitor(window: &WebviewWindow, target: MonitorTarget) -> Option<Monitor> {
    match target {
        MonitorTarget::CursorOrPrimary => {
            if let (Ok(cursor), Ok(monitors)) =
                (window.cursor_position(), window.available_monitors())
            {
                for mon in monitors {
                    let pos = mon.position();
                    let size = mon.size();
                    let left = pos.x as f64;
                    let top = pos.y as f64;
                    let right = left + size.width as f64;
                    let bottom = top + size.height as f64;
                    if cursor.x >= left
                        && cursor.x < right
                        && cursor.y >= top
                        && cursor.y < bottom
                    {
                        return Some(mon);
                    }
                }
            }
            window
                .primary_monitor()
                .ok()
                .flatten()
                .or_else(|| window.current_monitor().ok().flatten())
        }
        MonitorTarget::Primary => window
            .primary_monitor()
            .ok()
            .flatten()
            .or_else(|| window.current_monitor().ok().flatten()),
        MonitorTarget::Current => window
            .current_monitor()
            .ok()
            .flatten()
            .or_else(|| window.primary_monitor().ok().flatten()),
    }
}

/// Synchronizes physical window size, WebView2 zoom, and bottom-right taskbar anchor
/// with the target monitor's Windows DPI scale factor and usable work area.
fn sync_window_to_monitor(
    window: &WebviewWindow,
    target: MonitorTarget,
    override_scale: Option<f64>,
    reposition: RepositionMode,
) {
    let Some(monitor) = resolve_target_monitor(window, target) else {
        return;
    };

    let scale = override_scale
        .filter(|s| s.is_finite() && *s > 0.25)
        .unwrap_or_else(|| monitor.scale_factor());
    let work = monitor.work_area();
    let layout = compute_adaptive_window_layout(work.position, work.size, scale);

    // Move onto the target monitor first when repositioning so per-monitor DPI context updates
    if reposition == RepositionMode::BottomRight {
        let _ = window.set_position(Position::Physical(PhysicalPosition {
            x: layout.bottom_right_x,
            y: layout.bottom_right_y,
        }));
    }

    let needs_resize = match window.inner_size() {
        Ok(curr) => {
            curr.width.abs_diff(layout.phys_width) > 1
                || curr.height.abs_diff(layout.phys_height) > 1
        }
        Err(_) => true,
    };

    if needs_resize {
        let _ = window.set_size(Size::Physical(PhysicalSize {
            width: layout.phys_width,
            height: layout.phys_height,
        }));
    }

    let _ = window.set_zoom(layout.zoom);

    if reposition == RepositionMode::BottomRight {
        let win_size = window.outer_size().unwrap_or(PhysicalSize {
            width: layout.phys_width,
            height: layout.phys_height,
        });
        let max_x = work.position.x + work.size.width as i32 - win_size.width as i32 - layout.margin_phys;
        let max_y = work.position.y + work.size.height as i32 - win_size.height as i32 - layout.margin_phys;
        let min_x = work.position.x + layout.margin_phys;
        let min_y = work.position.y + layout.margin_phys;
        let x = if max_x >= min_x {
            max_x
        } else {
            work.position.x + ((work.size.width as i32 - win_size.width as i32) / 2).max(0)
        };
        let y = if max_y >= min_y {
            max_y
        } else {
            work.position.y + ((work.size.height as i32 - win_size.height as i32) / 2).max(0)
        };
        let _ = window.set_position(Position::Physical(PhysicalPosition { x, y }));
    }
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        suppress_blur_for(app, Duration::from_millis(350));
        sync_window_to_monitor(
            &window,
            MonitorTarget::CursorOrPrimary,
            None,
            RepositionMode::BottomRight,
        );
        let _ = window.unminimize();
        let _ = window.show();
        // Re-verify once after SW_SHOW in case Windows updated per-monitor DPI on show
        sync_window_to_monitor(
            &window,
            MonitorTarget::Current,
            None,
            RepositionMode::BottomRight,
        );
        let _ = window.set_focus();
    }
}

fn toggle_main_window(app: &AppHandle, from_tray_click: bool) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    // Guard against the blur->tray-click race where clicking the tray icon
    // first triggers Focused(false) to hide the window ~50ms before the click arrives.
    if from_tray_click {
        let state = app.state::<AppBehaviorState>();
        let skip_reopen = if let Ok(mut guard) = state.last_blur_hide.lock() {
            if let Some(ts) = *guard {
                if ts.elapsed() < Duration::from_millis(280) {
                    *guard = None;
                    true
                } else {
                    false
                }
            } else {
                false
            }
        } else {
            false
        };
        if skip_reopen {
            return;
        }
    }

    let is_visible = window.is_visible().unwrap_or(false);
    let is_minimized = window.is_minimized().unwrap_or(false);

    if is_visible && !is_minimized {
        let _ = window.hide();
    } else {
        show_main_window(app);
    }
}

#[cfg(target_os = "windows")]
fn get_msix_aumid() -> Option<String> {
    #[link(name = "kernel32")]
    extern "system" {
        fn GetCurrentApplicationUserModelId(
            application_user_model_id_length: *mut u32,
            application_user_model_id: *mut u16,
        ) -> i32;
    }

    const ERROR_SUCCESS: i32 = 0;
    const ERROR_INSUFFICIENT_BUFFER: i32 = 122;

    let mut len: u32 = 0;
    let status = unsafe { GetCurrentApplicationUserModelId(&mut len, std::ptr::null_mut()) };
    if status != ERROR_INSUFFICIENT_BUFFER || len == 0 {
        return None;
    }

    let mut buf = vec![0u16; len as usize];
    let status = unsafe { GetCurrentApplicationUserModelId(&mut len, buf.as_mut_ptr()) };
    if status != ERROR_SUCCESS {
        return None;
    }

    let trimmed = buf
        .iter()
        .position(|&c| c == 0)
        .map(|pos| &buf[..pos])
        .unwrap_or(&buf[..]);
    let aumid = String::from_utf16_lossy(trimmed).trim().to_string();
    if aumid.is_empty() {
        None
    } else {
        Some(aumid)
    }
}

#[cfg(not(target_os = "windows"))]
fn get_msix_aumid() -> Option<String> {
    None
}

fn is_msix_packaged() -> bool {
    get_msix_aumid().is_some()
}

#[cfg(target_os = "windows")]
fn ensure_windows_aumid(app: &AppHandle) -> String {
    if let Some(msix_aumid) = get_msix_aumid() {
        return msix_aumid;
    }

    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let app_id = app.config().identifier.clone();
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let subkey = format!("Software\\Classes\\AppUserModelId\\{app_id}");

    if let Ok((key, _)) = hkcu.create_subkey(&subkey) {
        let _ = key.set_value("DisplayName", &APP_DISPLAY_NAME);
        let _ = key.set_value("IconBackgroundColor", &"0");

        if let Ok(dir) = resolve_app_data_dir(app) {
            let icon_path = dir.join("icalendar-icon.png");
            let needs_write = match fs::metadata(&icon_path) {
                Ok(meta) => meta.len() != EMBEDDED_APP_ICON.len() as u64,
                Err(_) => true,
            };
            if needs_write {
                let _ = fs::write(&icon_path, EMBEDDED_APP_ICON);
            }
            if let Some(icon_str) = icon_path.to_str() {
                let clean_path = icon_str.trim_start_matches(r"\\?\");
                let _ = key.set_value("IconUri", &clean_path);
            }
        }
    }

    app_id
}

#[cfg(target_os = "windows")]
fn send_os_notification(app: &AppHandle, title: &str, body: &str) {
    let app_id = ensure_windows_aumid(app);
    let _ = tauri_winrt_notification::Toast::new(&app_id)
        .title(title)
        .text1(body)
        .show();
}

#[cfg(not(target_os = "windows"))]
fn send_os_notification(app: &AppHandle, title: &str, body: &str) {
    let _ = app
        .notification()
        .builder()
        .title(title)
        .body(body)
        .show();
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

fn is_allowed_external_url(url: &str) -> bool {
    let trimmed = url.trim();
    if !trimmed.starts_with("https://") || trimmed.len() <= "https://".len() {
        return false;
    }
    if trimmed.chars().any(|c| c.is_control() || c.is_whitespace()) {
        return false;
    }
    const ALLOWED_PREFIXES: &[&str] = &[
        "https://github.com/gmfrank777-lgtm/icalendar",
        "https://open-meteo.com/",
        "https://www.met.no/",
    ];
    ALLOWED_PREFIXES.iter().any(|prefix| trimmed.starts_with(prefix))
}

#[cfg(target_os = "windows")]
fn open_with_system_shell(target: &str) -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let verb: Vec<u16> = OsStr::new("open")
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let target_wide: Vec<u16> = OsStr::new(target)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();

    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            target_wide.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        )
    } as isize;

    if result > 32 {
        Ok(())
    } else {
        Err(format!("系统打开失败 (错误码: {result})"))
    }
}

#[cfg(target_os = "macos")]
fn open_with_system_shell(target: &str) -> Result<(), String> {
    std::process::Command::new("open")
        .arg(target)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("系统打开失败: {e}"))
}

#[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
fn open_with_system_shell(target: &str) -> Result<(), String> {
    std::process::Command::new("xdg-open")
        .arg(target)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("系统打开失败: {e}"))
}

#[tauri::command]
fn get_runtime_info(app: AppHandle) -> serde_json::Value {
    let data_dir = resolve_app_data_dir(&app)
        .ok()
        .map(|p| p.to_string_lossy().trim_start_matches(r"\\?\").to_string());
    let distribution = if is_msix_packaged() {
        "microsoft-store"
    } else {
        "standalone"
    };
    serde_json::json!({
        "name": APP_DISPLAY_NAME,
        "version": app.package_info().version.to_string(),
        "tauriVersion": tauri::VERSION,
        "platform": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "runtime": "tauri",
        "distribution": distribution,
        "dataDir": data_dir
    })
}

#[tauri::command]
fn open_data_dir(app: AppHandle) -> Result<(), String> {
    let dir = resolve_app_data_dir(&app)?;
    let clean = dir
        .to_string_lossy()
        .trim_start_matches(r"\\?\")
        .to_string();
    open_with_system_shell(&clean)
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !is_allowed_external_url(trimmed) {
        return Err("不支持打开该外部链接".into());
    }
    open_with_system_shell(trimmed)
}

#[tauri::command]
fn trigger_alarm_alert(app: AppHandle, title: String, body: String) {
    let state = app.state::<AppBehaviorState>();
    state.alarm_ringing.store(true, Ordering::SeqCst);

    send_os_notification(&app, &title, &body);

    if let Some(window) = app.get_webview_window("main") {
        sync_window_to_monitor(
            &window,
            MonitorTarget::CursorOrPrimary,
            None,
            RepositionMode::BottomRight,
        );
        let _ = window.unminimize();
        let _ = window.show();
        sync_window_to_monitor(
            &window,
            MonitorTarget::Current,
            None,
            RepositionMode::BottomRight,
        );
        let _ = window.set_always_on_top(true);
        let _ = window.set_focus();
        let _ = window.request_user_attention(Some(UserAttentionType::Critical));
    }
}

#[tauri::command]
fn clear_alarm_alert(app: AppHandle) {
    let state = app.state::<AppBehaviorState>();
    state.alarm_ringing.store(false, Ordering::SeqCst);

    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_always_on_top(false);
        let _ = window.request_user_attention(None);
    }
}

#[tauri::command]
fn hide_main_window(app: AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
}

#[tauri::command]
fn update_tray_tooltip(app: AppHandle, tooltip: String) {
    if let Some(tray) = app.tray_by_id("main-tray") {
        let _ = tray.set_tooltip(Some(tooltip));
    }
}

#[tauri::command]
fn set_tray_icon_rgba(
    app: AppHandle,
    width: u32,
    height: u32,
    rgba: Vec<u8>,
) -> Result<(), String> {
    if width == 0 || height == 0 || width > 128 || height > 128 {
        return Err("无效的托盘图标尺寸".into());
    }
    let expected = (width as usize) * (height as usize) * 4;
    if rgba.len() != expected {
        return Err("托盘图标像素数据长度不匹配".into());
    }
    if let Some(tray) = app.tray_by_id("main-tray") {
        let img = Image::new_owned(rgba, width, height);
        tray.set_icon(Some(img))
            .map_err(|e| format!("更新托盘图标失败: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn reset_tray_icon(app: AppHandle) {
    if let (Some(tray), Some(icon)) = (app.tray_by_id("main-tray"), app.default_window_icon()) {
        let _ = tray.set_icon(Some(icon.clone()));
    }
}

#[cfg(target_os = "windows")]
fn read_windows_auto_start() -> bool {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let Ok(run_key) = hkcu.open_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Run") else {
        return false;
    };
    run_key
        .get_value::<String, _>(APP_DISPLAY_NAME)
        .map(|v| !v.trim().is_empty())
        .unwrap_or(false)
}

#[cfg(not(target_os = "windows"))]
fn read_windows_auto_start() -> bool {
    false
}

#[cfg(target_os = "windows")]
fn migrate_legacy_windows_auto_start() {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_WRITE};
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let Ok(run_key) = hkcu.open_subkey_with_flags(
        "Software\\Microsoft\\Windows\\CurrentVersion\\Run",
        KEY_READ | KEY_WRITE,
    ) else {
        return;
    };

    let has_legacy = LEGACY_AUTO_START_NAMES.iter().any(|legacy| {
        run_key
            .get_value::<String, _>(legacy)
            .map(|v| !v.trim().is_empty())
            .unwrap_or(false)
    });
    if !has_legacy {
        return;
    }

    let already_registered = run_key
        .get_value::<String, _>(APP_DISPLAY_NAME)
        .map(|v| !v.trim().is_empty())
        .unwrap_or(false);

    if !already_registered {
        if let Ok(exe) = std::env::current_exe() {
            let clean = exe
                .to_string_lossy()
                .trim_start_matches(r"\\?\")
                .to_string();
            let cmd = format!("\"{clean}\" --autostart");
            let _ = run_key.set_value(APP_DISPLAY_NAME, &cmd);
        }
    }

    for legacy in LEGACY_AUTO_START_NAMES {
        let _ = run_key.delete_value(legacy);
    }
}

#[cfg(target_os = "windows")]
fn write_windows_auto_start(enabled: bool) -> Result<bool, String> {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_SET_VALUE};
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let (run_key, _) = hkcu
        .create_subkey_with_flags(
            "Software\\Microsoft\\Windows\\CurrentVersion\\Run",
            KEY_SET_VALUE,
        )
        .map_err(|e| format!("无法访问开机自启注册表项: {e}"))?;

    for legacy in LEGACY_AUTO_START_NAMES {
        let _ = run_key.delete_value(legacy);
    }

    if enabled {
        let exe = std::env::current_exe().map_err(|e| format!("无法获取当前程序路径: {e}"))?;
        let clean = exe
            .to_string_lossy()
            .trim_start_matches(r"\\?\")
            .to_string();
        let cmd = format!("\"{clean}\" --autostart");
        run_key
            .set_value(APP_DISPLAY_NAME, &cmd)
            .map_err(|e| format!("写入开机自启项失败: {e}"))?;
        Ok(true)
    } else {
        let _ = run_key.delete_value(APP_DISPLAY_NAME);
        Ok(false)
    }
}

#[cfg(not(target_os = "windows"))]
fn write_windows_auto_start(enabled: bool) -> Result<bool, String> {
    Ok(enabled)
}

#[tauri::command]
fn get_auto_start() -> bool {
    read_windows_auto_start()
}

#[tauri::command]
fn set_auto_start(enabled: bool) -> Result<bool, String> {
    write_windows_auto_start(enabled)
}

#[tauri::command]
fn get_auto_hide_on_blur(state: State<'_, AppBehaviorState>) -> bool {
    state.auto_hide_on_blur.load(Ordering::SeqCst)
}

#[tauri::command]
fn set_auto_hide_on_blur(state: State<'_, AppBehaviorState>, enabled: bool) {
    state.auto_hide_on_blur.store(enabled, Ordering::SeqCst);
    if let Ok(guard) = state.auto_hide_menu.lock() {
        if let Some(menu) = guard.as_ref() {
            let _ = menu.set_checked(enabled);
        }
    }
}

#[tauri::command]
fn prepare_for_app_update(state: State<'_, AppBehaviorState>, active: bool) {
    state.allow_close_for_update.store(active, Ordering::SeqCst);
}

#[tauri::command]
fn send_gentle_notification(app: AppHandle, title: String, body: String) {
    send_os_notification(&app, &title, &body);
}

#[tauri::command]
fn get_activity_snapshot(tracker: State<'_, ActivityTracker>) -> ActivitySnapshot {
    tracker.snapshot()
}

#[tauri::command]
fn reset_work_streak(tracker: State<'_, ActivityTracker>) {
    tracker.reset_work_streak();
}

#[tauri::command]
fn reset_water_timer(tracker: State<'_, ActivityTracker>) {
    tracker.reset_water_timer();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppBehaviorState::default())
        .manage(ActivityTracker::start())
        // Single-instance plugin MUST be registered first
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main_window(app);
        }))
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        toggle_main_window(app, false);
                    }
                })
                .build(),
        )
        .setup(|app| {
            let _ = resolve_app_data_dir(app.handle())?;

            #[cfg(target_os = "windows")]
            {
                let _ = ensure_windows_aumid(app.handle());
                if !is_msix_packaged() {
                    migrate_legacy_windows_auto_start();
                }
            }

            // Register global shortcut Alt+C to toggle bottom-right flyout (non-fatal if occupied)
            let toggle_shortcut = Shortcut::new(Some(Modifiers::ALT), Code::KeyC);
            let _ = app.global_shortcut().register(toggle_shortcut);

            let launched_autostart = std::env::args().any(|arg| arg == "--autostart");

            // Lock main window strictly against resizing/maximizing/fullscreen and adapt to Windows DPI scaling
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_skip_taskbar(true);
                let _ = window.set_resizable(false);
                let _ = window.set_maximizable(false);
                let _ = window.set_fullscreen(false);
                sync_window_to_monitor(
                    &window,
                    MonitorTarget::Primary,
                    None,
                    RepositionMode::BottomRight,
                );
                if !launched_autostart {
                    // Protect cold startup against Explorer double-click / WebView2 focus bounce
                    suppress_blur_for(app.handle(), Duration::from_millis(2000));
                    let _ = window.show();
                    sync_window_to_monitor(
                        &window,
                        MonitorTarget::Current,
                        None,
                        RepositionMode::BottomRight,
                    );
                    let _ = window.set_focus();
                }
            }

            // System tray icon & context menu
            let toggle_item =
                MenuItem::with_id(app, "toggle", "显示 / 隐藏 (Alt+C)", true, None::<&str>)?;
            let calendar_item =
                MenuItem::with_id(app, "calendar", "打开日历", true, None::<&str>)?;
            let settings_item =
                MenuItem::with_id(app, "settings", "设置", true, None::<&str>)?;
            let sep_mid = PredefinedMenuItem::separator(app)?;
            let auto_hide_item =
                CheckMenuItem::with_id(app, "auto-hide", "失焦自动隐藏", true, true, None::<&str>)?;
            let separator = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(app, "quit", "退出 icalendar", true, None::<&str>)?;
            let tray_menu = Menu::with_items(
                app,
                &[
                    &toggle_item,
                    &calendar_item,
                    &settings_item,
                    &sep_mid,
                    &auto_hide_item,
                    &separator,
                    &quit_item,
                ],
            )?;

            if let Ok(mut guard) = app.state::<AppBehaviorState>().auto_hide_menu.lock() {
                *guard = Some(auto_hide_item.clone());
            }
            let auto_hide_menu_ref = auto_hide_item.clone();

            let mut tray_builder = TrayIconBuilder::with_id("main-tray")
                .tooltip(APP_DISPLAY_NAME)
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, event| match event.id().as_ref() {
                    "toggle" => toggle_main_window(app, false),
                    "calendar" => {
                        show_main_window(app);
                        let _ = app.emit("tray-action", "calendar");
                    }
                    "settings" => {
                        show_main_window(app);
                        let _ = app.emit("tray-action", "settings");
                    }
                    "auto-hide" => {
                        let state = app.state::<AppBehaviorState>();
                        let next = auto_hide_menu_ref
                            .is_checked()
                            .unwrap_or_else(|_| !state.auto_hide_on_blur.load(Ordering::SeqCst));
                        state.auto_hide_on_blur.store(next, Ordering::SeqCst);
                        let _ = app.emit("auto-hide-changed", next);
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_main_window(tray.app_handle(), true);
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            tray_builder.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| match event {
            // Clicking window close hides to system tray instead of terminating the app,
            // unless an in-app update installation has explicitly requested exit.
            WindowEvent::CloseRequested { api, .. } => {
                let state = window.app_handle().state::<AppBehaviorState>();
                if should_prevent_close_to_tray(
                    state.allow_close_for_update.load(Ordering::SeqCst),
                ) {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
            // Clicking outside hides smoothly back to tray (when enabled and no alarm is ringing)
            WindowEvent::Focused(false) => {
                let app = window.app_handle();
                let state = app.state::<AppBehaviorState>();
                let in_grace = state
                    .suppress_blur_until
                    .lock()
                    .ok()
                    .and_then(|guard| *guard)
                    .is_some_and(|until| Instant::now() < until);
                if in_grace {
                    return;
                }
                if state.auto_hide_on_blur.load(Ordering::SeqCst)
                    && !state.alarm_ringing.load(Ordering::SeqCst)
                    && window.is_visible().unwrap_or(false)
                    && !window.is_minimized().unwrap_or(false)
                {
                    if let Ok(mut guard) = state.last_blur_hide.lock() {
                        *guard = Some(Instant::now());
                    };
                    let _ = window.hide();
                }
            }
            // Adapt smoothly when Windows display scale changes or window crosses monitors with different DPI.
            // Dispatched via run_on_main_thread so it runs right after tao's WM_DPICHANGED SetWindowPos completes.
            WindowEvent::ScaleFactorChanged { scale_factor, .. } => {
                let new_scale = *scale_factor;
                let app_handle = window.app_handle().clone();
                let main_app = app_handle.clone();
                let dragging = is_left_mouse_button_down();
                let _ = app_handle.run_on_main_thread(move || {
                    if let Some(win) = main_app.get_webview_window("main") {
                        let mode = if dragging {
                            RepositionMode::KeepOnly
                        } else {
                            RepositionMode::BottomRight
                        };
                        sync_window_to_monitor(&win, MonitorTarget::Current, Some(new_scale), mode);
                    }
                });
            }
            // Defensively block any OS-level maximize or fullscreen attempt
            WindowEvent::Resized(_) => {
                if window.is_maximized().unwrap_or(false) {
                    let _ = window.unmaximize();
                }
                if window.is_fullscreen().unwrap_or(false) {
                    let _ = window.set_fullscreen(false);
                }
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            load_desktop_state,
            save_desktop_state,
            get_runtime_info,
            open_data_dir,
            open_external_url,
            trigger_alarm_alert,
            clear_alarm_alert,
            hide_main_window,
            update_tray_tooltip,
            set_tray_icon_rgba,
            reset_tray_icon,
            get_auto_start,
            set_auto_start,
            get_auto_hide_on_blur,
            set_auto_hide_on_blur,
            prepare_for_app_update,
            send_gentle_notification,
            get_activity_snapshot,
            reset_work_streak,
            reset_water_timer
        ])
        .run(tauri::generate_context!())
        .expect("启动 icalendar 失败");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn adaptive_layout_preserves_crisp_native_scale_on_standard_displays() {
        // 1920x1080 @ 100%, 125%, 150%, 175%, 200%
        for &(scale, expected_w, expected_h) in &[
            (1.0, 540, 396),
            (1.25, 675, 495),
            (1.5, 810, 594),
            (1.75, 945, 693),
            (2.0, 1080, 792),
        ] {
            let layout = compute_adaptive_window_layout(
                PhysicalPosition::new(0, 0),
                PhysicalSize::new(1920, 1008),
                scale,
            );
            assert_eq!(layout.zoom, 1.0, "scale={scale}");
            assert_eq!(layout.phys_width, expected_w, "scale={scale}");
            assert_eq!(layout.phys_height, expected_h, "scale={scale}");
            assert!(layout.bottom_right_x >= 0);
            assert!(layout.bottom_right_y >= 0);
            assert!(layout.bottom_right_x + layout.phys_width as i32 <= 1920);
            assert!(layout.bottom_right_y + layout.phys_height as i32 <= 1008);
        }
    }

    #[test]
    fn adaptive_layout_shrinks_proportionally_on_tight_high_dpi_work_area() {
        // 1366x768 @ 175% (work area ~1366x698 physical => ~780x399 logical)
        let layout = compute_adaptive_window_layout(
            PhysicalPosition::new(0, 0),
            PhysicalSize::new(1366, 698),
            1.75,
        );
        assert!(layout.zoom < 1.0 && layout.zoom >= MIN_ADAPTIVE_ZOOM);
        assert!(layout.phys_width < 1366);
        assert!(layout.phys_height < 698);
        assert!(layout.bottom_right_x >= layout.margin_phys);
        assert!(layout.bottom_right_y >= layout.margin_phys);
        assert!(layout.bottom_right_x + layout.phys_width as i32 <= 1366);
        assert!(layout.bottom_right_y + layout.phys_height as i32 <= 698);
    }

    #[test]
    fn adaptive_layout_handles_negative_multimonitor_origin() {
        // Secondary monitor placed to the left of primary (-1920, 0) at 125%
        let layout = compute_adaptive_window_layout(
            PhysicalPosition::new(-1920, 0),
            PhysicalSize::new(1920, 1020),
            1.25,
        );
        assert_eq!(layout.zoom, 1.0);
        assert_eq!(layout.phys_width, 675);
        assert_eq!(layout.phys_height, 495);
        assert_eq!(layout.bottom_right_x, -1920 + 1920 - 675 - 15);
        assert_eq!(layout.bottom_right_y, 1020 - 495 - 15);
    }

    #[test]
    fn external_url_allowlist_accepts_project_links_and_rejects_unsafe_inputs() {
        assert!(is_allowed_external_url(
            "https://github.com/gmfrank777-lgtm/icalendar"
        ));
        assert!(is_allowed_external_url(
            "https://github.com/gmfrank777-lgtm/icalendar/releases"
        ));
        assert!(!is_allowed_external_url(
            "http://github.com/gmfrank777-lgtm/icalendar"
        ));
        assert!(!is_allowed_external_url("file:///C:/Windows/System32/cmd.exe"));
        assert!(!is_allowed_external_url("https://example.com/malicious"));
        assert!(!is_allowed_external_url(
            "https://github.com/gmfrank777-lgtm/icalendar && calc"
        ));
    }

    #[test]
    fn legacy_state_migration_prefers_iasst_before_older_assistant_dir() {
        let base = std::env::temp_dir().join(format!(
            "icalendar-migrate-test-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&base);
        let current_dir = base.join("com.icalendar.desktop");
        let iasst_dir = base.join("com.iasst.desktop");
        let older_dir = base.join("com.desktop.assistant");
        fs::create_dir_all(&current_dir).unwrap();
        fs::create_dir_all(&iasst_dir).unwrap();
        fs::create_dir_all(&older_dir).unwrap();

        fs::write(older_dir.join("desktop-state.json"), r#"{"source":"older"}"#).unwrap();
        fs::write(iasst_dir.join("desktop-state.json"), r#"{"source":"iasst"}"#).unwrap();

        let target = current_dir.join("desktop-state.json");
        assert!(migrate_legacy_state_file(&current_dir, &target));
        assert_eq!(
            fs::read_to_string(&target).unwrap(),
            r#"{"source":"iasst"}"#
        );
        // Should not overwrite existing state once migrated
        assert!(!migrate_legacy_state_file(&current_dir, &target));

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn close_to_tray_yields_when_app_update_is_installing() {
        assert!(should_prevent_close_to_tray(false));
        assert!(!should_prevent_close_to_tray(true));
    }

    #[test]
    fn unpackaged_test_process_is_not_detected_as_msix() {
        assert!(!is_msix_packaged());
    }
}
