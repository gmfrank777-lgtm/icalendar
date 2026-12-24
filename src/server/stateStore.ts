import fs from 'node:fs';
import path from 'node:path';
import type { NoteItem, ReminderItem, RepeatMode } from '../utils/widgetLogic';
import { mergeGeneralSettings, type GeneralSettings } from '../utils/appPreferences';

export interface CityPreference {
  label: string;
  isAuto: boolean;
}

export interface DesktopState {
  city?: CityPreference;
  reminders?: ReminderItem[];
  notes?: NoteItem[];
  general?: GeneralSettings;
  updatedAt: string;
}

const VALID_REPEAT_MODES = new Set<RepeatMode>(['once', 'daily', 'workday', 'yearly']);

export function sanitizeCityPreference(input: unknown): CityPreference | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  if (typeof obj.label !== 'string' || !obj.label.trim() || obj.label.length > 64) {
    return null;
  }
  return {
    label: obj.label.trim(),
    isAuto: Boolean(obj.isAuto),
  };
}

export function sanitizeReminders(input: unknown): ReminderItem[] | null {
  if (!Array.isArray(input) || input.length > 200) return null;
  const cleaned: ReminderItem[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') return null;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.id !== 'string' ||
      !obj.id.trim() ||
      typeof obj.text !== 'string' ||
      !obj.text.trim() ||
      typeof obj.time !== 'string' ||
      typeof obj.date !== 'string'
    ) {
      return null;
    }
    const status = obj.status === 'done' ? 'done' : 'pending';
    const repeatMode: RepeatMode = VALID_REPEAT_MODES.has(obj.repeatMode as RepeatMode)
      ? (obj.repeatMode as RepeatMode)
      : 'daily';
    cleaned.push({
      id: obj.id.slice(0, 64),
      text: obj.text.trim().slice(0, 200),
      status,
      repeatMode,
      time: obj.time.slice(0, 10),
      date: obj.date.slice(0, 16),
    });
  }
  return cleaned;
}

export function sanitizeNotes(input: unknown): NoteItem[] | null {
  if (!Array.isArray(input) || input.length > 1000) return null;
  const cleaned: NoteItem[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') return null;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.id !== 'string' ||
      !obj.id.trim() ||
      typeof obj.title !== 'string' ||
      typeof obj.body !== 'string'
    ) {
      return null;
    }
    const note: NoteItem = {
      id: obj.id.slice(0, 64),
      title: obj.title.slice(0, 120),
      body: obj.body.slice(0, 10000),
    };
    if (typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date.trim())) {
      note.date = obj.date.trim();
    }
    cleaned.push(note);
  }
  return cleaned;
}

export function sanitizeGeneralSettings(input: unknown): GeneralSettings | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  return mergeGeneralSettings(input as Partial<GeneralSettings>);
}

export class DesktopStateStore {
  private readonly filePath: string;

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'state.json');
  }

  read(): DesktopState {
    try {
      if (!fs.existsSync(this.filePath)) {
        return { updatedAt: new Date().toISOString() };
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const state: DesktopState = {
        updatedAt:
          typeof parsed.updatedAt === 'string'
            ? parsed.updatedAt
            : new Date().toISOString(),
      };
      const city = sanitizeCityPreference(parsed.city);
      if (city) state.city = city;
      const reminders = sanitizeReminders(parsed.reminders);
      if (reminders) state.reminders = reminders;
      const notes = sanitizeNotes(parsed.notes);
      if (notes) state.notes = notes;
      const general = sanitizeGeneralSettings(parsed.general);
      if (general) state.general = general;
      return state;
    } catch {
      return { updatedAt: new Date().toISOString() };
    }
  }

  private write(next: DesktopState): DesktopState {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
    return next;
  }

  updateCity(input: unknown): CityPreference | null {
    const city = sanitizeCityPreference(input);
    if (!city) return null;
    const current = this.read();
    this.write({ ...current, city, updatedAt: new Date().toISOString() });
    return city;
  }

  updateReminders(input: unknown): ReminderItem[] | null {
    const reminders = sanitizeReminders(input);
    if (!reminders) return null;
    const current = this.read();
    this.write({ ...current, reminders, updatedAt: new Date().toISOString() });
    return reminders;
  }

  updateNotes(input: unknown): NoteItem[] | null {
    const notes = sanitizeNotes(input);
    if (!notes) return null;
    const current = this.read();
    this.write({ ...current, notes, updatedAt: new Date().toISOString() });
    return notes;
  }

  updateGeneral(input: unknown): GeneralSettings | null {
    const general = sanitizeGeneralSettings(input);
    if (!general) return null;
    const current = this.read();
    this.write({ ...current, general, updatedAt: new Date().toISOString() });
    return general;
  }
}
