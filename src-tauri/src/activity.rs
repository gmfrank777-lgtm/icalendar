use serde::Serialize;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

const POLL_INTERVAL_SECS: u64 = 10;
const ACTIVE_IDLE_THRESHOLD_SECS: u64 = 180; // < 3 min idle counts as active work
const REST_RESET_IDLE_SECS: u64 = 300; // >= 5 min away resets continuous work streak

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivitySnapshot {
    pub work_streak_secs: u64,
    pub water_elapsed_secs: u64,
    pub idle_secs: u64,
    pub is_fullscreen_dnd: bool,
}

#[derive(Debug, Default)]
struct ActivityCounters {
    work_streak_secs: u64,
    water_elapsed_secs: u64,
    idle_secs: u64,
    is_fullscreen_dnd: bool,
}

impl ActivityCounters {
    fn tick(&mut self, idle_secs: u64, is_fullscreen_dnd: bool, delta_secs: u64) {
        self.idle_secs = idle_secs;
        self.is_fullscreen_dnd = is_fullscreen_dnd;

        if idle_secs >= REST_RESET_IDLE_SECS {
            self.work_streak_secs = 0;
        } else if idle_secs < ACTIVE_IDLE_THRESHOLD_SECS {
            self.work_streak_secs = self.work_streak_secs.saturating_add(delta_secs);
            self.water_elapsed_secs = self.water_elapsed_secs.saturating_add(delta_secs);
        }
    }
}

pub struct ActivityTracker {
    counters: Arc<Mutex<ActivityCounters>>,
}

impl ActivityTracker {
    pub fn start() -> Self {
        let counters = Arc::new(Mutex::new(ActivityCounters::default()));
        let bg = Arc::clone(&counters);

        thread::Builder::new()
            .name("icalendar-activity-tracker".into())
            .spawn(move || loop {
                thread::sleep(Duration::from_secs(POLL_INTERVAL_SECS));
                let idle = query_system_idle_secs();
                let dnd = query_fullscreen_dnd();
                if let Ok(mut guard) = bg.lock() {
                    guard.tick(idle, dnd, POLL_INTERVAL_SECS);
                }
            })
            .ok();

        Self { counters }
    }

    pub fn snapshot(&self) -> ActivitySnapshot {
        let idle = query_system_idle_secs();
        let dnd = query_fullscreen_dnd();
        if let Ok(mut guard) = self.counters.lock() {
            guard.idle_secs = idle;
            guard.is_fullscreen_dnd = dnd;
            return ActivitySnapshot {
                work_streak_secs: guard.work_streak_secs,
                water_elapsed_secs: guard.water_elapsed_secs,
                idle_secs: guard.idle_secs,
                is_fullscreen_dnd: guard.is_fullscreen_dnd,
            };
        }
        ActivitySnapshot {
            work_streak_secs: 0,
            water_elapsed_secs: 0,
            idle_secs: idle,
            is_fullscreen_dnd: dnd,
        }
    }

    pub fn reset_work_streak(&self) {
        if let Ok(mut guard) = self.counters.lock() {
            guard.work_streak_secs = 0;
        }
    }

    pub fn reset_water_timer(&self) {
        if let Ok(mut guard) = self.counters.lock() {
            guard.water_elapsed_secs = 0;
        }
    }
}

#[cfg(target_os = "windows")]
fn query_system_idle_secs() -> u64 {
    use std::mem::size_of;
    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};

    let mut info = LASTINPUTINFO {
        cbSize: size_of::<LASTINPUTINFO>() as u32,
        dwTime: 0,
    };

    let ok = unsafe { GetLastInputInfo(&mut info) };
    if ok == 0 {
        return 0;
    }

    let now_ms = unsafe { GetTickCount() };
    let elapsed_ms = now_ms.wrapping_sub(info.dwTime) as u64;
    elapsed_ms / 1000
}

#[cfg(not(target_os = "windows"))]
fn query_system_idle_secs() -> u64 {
    0
}

#[cfg(target_os = "windows")]
fn query_fullscreen_dnd() -> bool {
    use windows_sys::Win32::UI::Shell::{
        SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE,
        QUNS_RUNNING_D3D_FULL_SCREEN,
    };

    let mut state: i32 = 0;
    let hr = unsafe { SHQueryUserNotificationState(&mut state) };
    if hr != 0 {
        return false;
    }

    state == QUNS_BUSY || state == QUNS_RUNNING_D3D_FULL_SCREEN || state == QUNS_PRESENTATION_MODE
}

#[cfg(not(target_os = "windows"))]
fn query_fullscreen_dnd() -> bool {
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn activity_counters_accumulate_when_active_and_reset_after_rest() {
        let mut c = ActivityCounters::default();
        c.tick(15, false, 10);
        c.tick(45, false, 10);
        assert_eq!(c.work_streak_secs, 20);
        assert_eq!(c.water_elapsed_secs, 20);

        // Brief pause (3-5 min): does not increment, does not reset yet
        c.tick(200, false, 10);
        assert_eq!(c.work_streak_secs, 20);
        assert_eq!(c.water_elapsed_secs, 20);

        // Left desk >= 5 min: resets continuous work streak while keeping water timer
        c.tick(320, false, 10);
        assert_eq!(c.work_streak_secs, 0);
        assert_eq!(c.water_elapsed_secs, 20);
    }
}
