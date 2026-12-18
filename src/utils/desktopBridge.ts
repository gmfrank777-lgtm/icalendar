import type { NoteItem, ReminderItem } from './widgetLogic';

export interface CityPreference {
  label: string;
  isAuto: boolean;
}

export interface DesktopStatePayload {
  city?: CityPreference;
  reminders?: ReminderItem[];
  notes?: NoteItem[];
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
        if (raw) {
          return JSON.parse(raw) as DesktopStatePayload;
        }
      } catch {
        // fallback to Node.js API if Tauri IPC unavailable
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
  await Promise.allSettled([
    mirrorStateToTauri({ city }),
    fetch('/api/state/city', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(city),
    }),
  ]);
}

export async function saveRemindersToDesktop(reminders: ReminderItem[]): Promise<void> {
  await Promise.allSettled([
    mirrorStateToTauri({ reminders }),
    fetch('/api/state/reminders', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reminders }),
    }),
  ]);
}

export async function saveNotesToDesktop(notes: NoteItem[]): Promise<void> {
  await Promise.allSettled([
    mirrorStateToTauri({ notes }),
    fetch('/api/state/notes', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes }),
    }),
  ]);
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
