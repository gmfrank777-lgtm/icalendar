import type { ChinaCity } from '../data/chinaCities';

export type RepeatMode = 'once' | 'daily' | 'workday' | 'yearly';

export interface ReminderItem {
  id: string;
  text: string;
  status: 'pending' | 'done';
  repeatMode: RepeatMode;
  time: string;
  date: string; // YYYY-MM-DD
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
}

export function filterCities(cities: ChinaCity[], query: string, limit = 8): ChinaCity[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return cities
    .filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.prov.toLowerCase().includes(q) ||
        c.py.toLowerCase().includes(q)
    )
    .slice(0, limit);
}

export function shouldShowReminderDateInput(repeatMode: RepeatMode): boolean {
  return repeatMode === 'once';
}

export function formatReminderBadge(item: Pick<ReminderItem, 'repeatMode' | 'date' | 'time'>): {
  label: string;
  isPeriodic: boolean;
} {
  const parts = item.date.split('-');
  const shortDate = parts.length === 3 ? `${parts[1]}/${parts[2]}` : item.date;

  if (item.repeatMode === 'once') {
    return { label: `${shortDate} ${item.time}`, isPeriodic: false };
  }
  if (item.repeatMode === 'workday') {
    return { label: `工作日 ${item.time}`, isPeriodic: true };
  }
  if (item.repeatMode === 'yearly') {
    return { label: `每年 ${item.time}`, isPeriodic: true };
  }
  return { label: `每天 ${item.time}`, isPeriodic: true };
}

export function countPendingReminders(reminders: ReminderItem[]): number {
  return reminders.filter((r) => r.status === 'pending').length;
}

export function getNoteTabLabel(title: string): string {
  const trimmed = title.trim();
  return trimmed ? trimmed.slice(0, 8) : '新笔记';
}

export function stepCalendarMonth(
  year: number,
  month: number,
  delta: -1 | 1,
  minYear = 2024,
  maxYear = 2028
): { year: number; month: number } {
  let m = month + delta;
  let y = year;
  if (m < 1) {
    m = 12;
    y -= 1;
  } else if (m > 12) {
    m = 1;
    y += 1;
  }
  if (y < minYear) return { year: minYear, month: 1 };
  if (y > maxYear) return { year: maxYear, month: 12 };
  return { year: y, month: m };
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function clampDateParts(
  year: number,
  month: number,
  day: number
): { year: number; month: number; day: number } {
  const safeMonth = Math.max(1, Math.min(12, month));
  const maxDay = getDaysInMonth(year, safeMonth);
  return {
    year,
    month: safeMonth,
    day: Math.max(1, Math.min(maxDay, day)),
  };
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateString(year: number, month: number, day: number): string {
  const clamped = clampDateParts(year, month, day);
  return `${clamped.year}-${pad2(clamped.month)}-${pad2(clamped.day)}`;
}

export function formatTimeString(hour: number, minute: number): string {
  const safeH = Math.max(0, Math.min(23, hour));
  const safeM = Math.max(0, Math.min(59, minute));
  return `${pad2(safeH)}:${pad2(safeM)}`;
}
