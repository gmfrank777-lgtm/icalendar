import type { NoteItem, ReminderItem } from './widgetLogic';
import type { GeneralSettings } from './appPreferences';
import type { AssistantSettings } from './smartAssistant';

export interface CityPreference {
  label: string;
  isAuto: boolean;
}

export interface DesktopStatePayload {
  city?: CityPreference;
  reminders?: ReminderItem[];
  notes?: NoteItem[];
  general?: GeneralSettings;
  assistant?: AssistantSettings;
}

export interface ActivitySnapshot {
  workStreakSecs: number;
  waterElapsedSecs: number;
  idleSecs: number;
  isFullscreenDnd: boolean;
}

export interface DesktopRuntimeInfo {
  name: string;
  version: string;
  tauriVersion?: string;
  platform: string;
  arch: string;
  runtime: 'tauri' | 'web';
  distribution?: 'microsoft-store' | 'standalone';
  dataDir?: string | null;
}

export interface DesktopUpdateProgress {
  event: 'started' | 'progress' | 'finished';
  contentLength?: number;
  chunkLength?: number;
}

export interface DesktopUpdateHandle {
  version: string;
  currentVersion: string;
  notes: string;
  pubDate?: string;
  download: (
    onProgress: (event: DesktopUpdateProgress) => void,
    timeoutMs?: number
  ) => Promise<void>;
  install: () => Promise<void>;
  close: () => Promise<void>;
}

export const APP_REPO_URL = 'https://github.com/gmfrank777-lgtm/icalendar';

export function getBuildAppVersion(): string {
  return typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim()
    ? __APP_VERSION__.trim()
    : '1.0.0';
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

let cachedStatePromise: Promise<DesktopStatePayload | null> | null = null;

export function loadRemoteDesktopState(): Promise<DesktopStatePayload | null> {
  if (cachedStatePromise) return cachedStatePromise;

  cachedStatePromise = (async () => {
    if (isTauriRuntime()) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const raw = await invoke<string | null>('load_desktop_state');
        return raw ? (JSON.parse(raw) as DesktopStatePayload) : null;
      } catch {
        return null;
      }
    }

    try {
      const res = await fetch('/api/state');
      if (!res.ok) return null;
      return (await res.json()) as DesktopStatePayload;
    } catch {
      return null;
    }
  })();

  return cachedStatePromise;
}

async function mirrorStateToTauri(partial: DesktopStatePayload): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const existingRaw = await invoke<string | null>('load_desktop_state');
    const existing = existingRaw ? (JSON.parse(existingRaw) as DesktopStatePayload) : {};
    await invoke('save_desktop_state', {
      payload: JSON.stringify({ ...existing, ...partial }),
    });
  } catch {
    // non-fatal desktop mirror fallback
  }
}

export async function saveCityToDesktop(city: CityPreference): Promise<void> {
  if (isTauriRuntime()) {
    await mirrorStateToTauri({ city });
    return;
  }
  await fetch('/api/state/city', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(city),
  }).catch(() => {});
}

export async function saveRemindersToDesktop(reminders: ReminderItem[]): Promise<void> {
  if (isTauriRuntime()) {
    await mirrorStateToTauri({ reminders });
    return;
  }
  await fetch('/api/state/reminders', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reminders }),
  }).catch(() => {});
}

export async function saveNotesToDesktop(notes: NoteItem[]): Promise<void> {
  if (isTauriRuntime()) {
    await mirrorStateToTauri({ notes });
    return;
  }
  await fetch('/api/state/notes', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes }),
  }).catch(() => {});
}

export async function startDesktopWindowDrag(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().startDragging();
  } catch {
    // ignore outside Tauri window
  }
}

export async function minimizeDesktopWindow(): Promise<void> {
  // With skipTaskbar enabled, tuck cleanly into the system tray instead of minimizing off-screen
  await hideDesktopWindow();
}

export async function hideDesktopWindow(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('hide_main_window');
  } catch {
    // ignore outside Tauri window
  }
}

export async function updateDesktopTrayTooltip(tooltip: string): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('update_tray_tooltip', { tooltip });
  } catch {
    // ignore outside Tauri window
  }
}

export function requestBrowserNotificationPermission(): void {
  if (isTauriRuntime() || typeof window === 'undefined' || !('Notification' in window)) {
    return;
  }
  try {
    if (Notification.permission === 'default') {
      void Notification.requestPermission();
    }
  } catch {
    // ignore permission errors
  }
}

export async function triggerDesktopAlarmAlert(title: string, body: string): Promise<void> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('trigger_alarm_alert', { title, body });
      return;
    } catch {
      // fall through to web notification fallback
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      if (Notification.permission === 'granted') {
        new Notification(title, { body });
      }
    } catch {
      // ignore browser notification failures
    }
  }
}

export async function clearDesktopAlarmAlert(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('clear_alarm_alert');
  } catch {
    // ignore outside Tauri window
  }
}

export async function saveGeneralToDesktop(general: GeneralSettings): Promise<void> {
  if (isTauriRuntime()) {
    await mirrorStateToTauri({ general });
    return;
  }
  await fetch('/api/state/general', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(general),
  }).catch(() => {});
}

export async function saveAssistantToDesktop(assistant: AssistantSettings): Promise<void> {
  await mirrorStateToTauri({ assistant });
}

export async function setDesktopTrayIconRgba(
  width: number,
  height: number,
  rgba: number[]
): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('set_tray_icon_rgba', { width, height, rgba });
  } catch {
    // ignore outside Tauri
  }
}

export async function resetDesktopTrayIcon(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('reset_tray_icon');
  } catch {
    // ignore
  }
}

export async function getDesktopAutoStart(): Promise<boolean | null> {
  if (!isTauriRuntime()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<boolean>('get_auto_start');
  } catch {
    return null;
  }
}

export async function setDesktopAutoStart(enabled: boolean): Promise<boolean> {
  if (!isTauriRuntime()) return enabled;
  const { invoke } = await import('@tauri-apps/api/core');
  return await invoke<boolean>('set_auto_start', { enabled });
}

export async function getDesktopAutoHideOnBlur(): Promise<boolean | null> {
  if (!isTauriRuntime()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<boolean>('get_auto_hide_on_blur');
  } catch {
    return null;
  }
}

export async function setDesktopAutoHideOnBlur(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('set_auto_hide_on_blur', { enabled });
  } catch {
    // ignore
  }
}

export async function listenAutoHideChanged(
  handler: (enabled: boolean) => void
): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  try {
    const { listen } = await import('@tauri-apps/api/event');
    return await listen<boolean>('auto-hide-changed', (event) => {
      handler(Boolean(event.payload));
    });
  } catch {
    return () => {};
  }
}

export async function sendGentleDesktopNotification(title: string, body: string): Promise<void> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('send_gentle_notification', { title, body });
      return;
    } catch {
      // fallback below
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      if (Notification.permission === 'granted') {
        new Notification(title, { body });
      }
    } catch {
      // ignore
    }
  }
}

export async function getDesktopActivitySnapshot(): Promise<ActivitySnapshot | null> {
  if (!isTauriRuntime()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<ActivitySnapshot>('get_activity_snapshot');
  } catch {
    return null;
  }
}

export async function resetDesktopWorkStreak(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('reset_work_streak');
  } catch {
    // ignore
  }
}

export async function resetDesktopWaterTimer(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('reset_water_timer');
  } catch {
    // ignore
  }
}

export async function getDesktopRuntimeInfo(): Promise<DesktopRuntimeInfo> {
  const fallback: DesktopRuntimeInfo = {
    name: 'icalendar',
    version: getBuildAppVersion(),
    platform: typeof navigator !== 'undefined' ? navigator.platform || 'web' : 'web',
    arch: '',
    runtime: 'web',
    distribution: 'standalone',
    dataDir: null,
  };
  if (!isTauriRuntime()) return fallback;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const info = await invoke<Partial<DesktopRuntimeInfo>>('get_runtime_info');
    return {
      name: info.name || fallback.name,
      version: info.version || fallback.version,
      tauriVersion: info.tauriVersion,
      platform: info.platform || fallback.platform,
      arch: info.arch || '',
      runtime: 'tauri',
      distribution:
        info.distribution === 'microsoft-store' ? 'microsoft-store' : 'standalone',
      dataDir: info.dataDir ?? null,
    };
  } catch {
    return { ...fallback, runtime: 'tauri' };
  }
}

export async function openDesktopDataDir(): Promise<string | null> {
  if (!isTauriRuntime()) return '仅桌面客户端支持打开本地数据目录';
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('open_data_dir');
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

export async function openExternalUrl(url: string): Promise<string | null> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('open_external_url', { url });
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : String(err);
    }
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  return null;
}

export async function prepareForDesktopUpdate(active: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('prepare_for_app_update', { active });
  } catch {
    // ignore outside Tauri window
  }
}

export async function checkDesktopUpdate(
  timeoutMs?: number
): Promise<DesktopUpdateHandle | null> {
  if (!isTauriRuntime()) return null;
  const { check } = await import('@tauri-apps/plugin-updater');
  const update = await check(timeoutMs ? { timeout: timeoutMs } : undefined);
  if (!update) return null;

  return {
    version: update.version,
    currentVersion: update.currentVersion,
    notes: update.body ?? '',
    pubDate: update.date,
    download: async (onProgress, downloadTimeoutMs) => {
      await update.download(
        (ev) => {
          if (ev.event === 'Started') {
            onProgress({ event: 'started', contentLength: ev.data.contentLength });
          } else if (ev.event === 'Progress') {
            onProgress({ event: 'progress', chunkLength: ev.data.chunkLength });
          } else if (ev.event === 'Finished') {
            onProgress({ event: 'finished' });
          }
        },
        downloadTimeoutMs ? { timeout: downloadTimeoutMs } : undefined
      );
    },
    install: async () => {
      await update.install({ restartAfterInstall: true });
    },
    close: async () => {
      await update.close();
    },
  };
}

export async function relaunchDesktopApp(): Promise<void> {
  if (!isTauriRuntime()) return;
  const { relaunch } = await import('@tauri-apps/plugin-process');
  await relaunch();
}

export async function listenTrayAction(
  handler: (action: 'calendar' | 'settings') => void
): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  try {
    const { listen } = await import('@tauri-apps/api/event');
    const unlisten = await listen<string>('tray-action', (event) => {
      if (event.payload === 'calendar' || event.payload === 'settings') {
        handler(event.payload);
      }
    });
    return unlisten;
  } catch {
    return () => {};
  }
}
