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
  date?: string; // optional YYYY-MM-DD linked calendar date
}

export function filterCities(cities: ChinaCity[], query: string, limit = 8): ChinaCity[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const ranked: Array<{ city: ChinaCity; score: number }> = [];
  for (const c of cities) {
    const labelLower = c.label.toLowerCase();
    const cityLower = c.city.toLowerCase();
    const distLower = c.district.toLowerCase();
    const provLower = c.prov.toLowerCase();
    const pyLower = c.py.toLowerCase();
    const pyTokens = pyLower.split(' ');

    let score = -1;
    if (
      labelLower === q ||
      distLower === q ||
      cityLower === q ||
      distLower.replace(/[区县市旗]$/, '') === q ||
      cityLower.replace(/[市州盟]$/, '') === q
    ) {
      score = 0;
    } else if (
      distLower.startsWith(q) ||
      cityLower.startsWith(q) ||
      labelLower.startsWith(q) ||
      pyTokens.includes(q)
    ) {
      score = 1;
    } else if (pyTokens.some((tok) => tok.startsWith(q))) {
      score = 2;
    } else if (labelLower.includes(q) || pyLower.includes(q)) {
      score = 3;
    } else if (provLower.includes(q)) {
      score = 4;
    }

    if (score >= 0) {
      ranked.push({ city: c, score });
    }
  }

  ranked.sort((a, b) => a.score - b.score);
  return ranked.slice(0, limit).map((item) => item.city);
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

function getOnceReminderTimestampMs(
  item: Pick<ReminderItem, 'date' | 'time'>
): number | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(item.date.trim());
  const timeMatch = /^(\d{1,2}):(\d{1,2})$/.exec(item.time.trim());
  if (!dateMatch || !timeMatch) return null;
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

export function isReminderExpired(
  item: ReminderItem,
  now: Date = new Date(),
  activeOverrideIds?: ReadonlySet<string>
): boolean {
  if (item.repeatMode !== 'once') return false;
  if (activeOverrideIds?.has(item.id)) return false;

  const scheduledMs = getOnceReminderTimestampMs(item);
  if (scheduledMs === null) return false;

  const currentMinuteMs = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    now.getHours(),
    now.getMinutes(),
    0,
    0
  ).getTime();

  if (scheduledMs < currentMinuteMs) return true;
  if (scheduledMs === currentMinuteMs && item.status === 'done') return true;
  return false;
}

export function sortRemindersForDisplay(
  reminders: ReminderItem[],
  now: Date = new Date(),
  activeOverrideIds?: ReadonlySet<string>
): ReminderItem[] {
  const active: ReminderItem[] = [];
  const expired: Array<{ item: ReminderItem; ts: number; idx: number }> = [];

  reminders.forEach((item, idx) => {
    if (isReminderExpired(item, now, activeOverrideIds)) {
      expired.push({
        item,
        ts: getOnceReminderTimestampMs(item) ?? 0,
        idx,
      });
    } else {
      active.push(item);
    }
  });

  if (expired.length === 0) return reminders.slice();

  // Most recently expired first within the tail group; ties keep original order
  expired.sort((a, b) => (b.ts !== a.ts ? b.ts - a.ts : a.idx - b.idx));
  return [...active, ...expired.map((entry) => entry.item)];
}

export function reconcileExpiredReminders(
  reminders: ReminderItem[],
  now: Date = new Date(),
  activeOverrideIds?: ReadonlySet<string>
): { reminders: ReminderItem[]; changed: boolean } {
  let changed = false;
  const settled = reminders.map((item) => {
    if (
      item.status === 'pending' &&
      isReminderExpired(item, now, activeOverrideIds)
    ) {
      changed = true;
      return { ...item, status: 'done' as const };
    }
    return item;
  });

  const sorted = sortRemindersForDisplay(settled, now, activeOverrideIds);
  if (!changed) {
    for (let i = 0; i < sorted.length; i += 1) {
      if (sorted[i].id !== reminders[i]?.id) {
        changed = true;
        break;
      }
    }
  }

  return { reminders: changed ? sorted : reminders, changed };
}

export function countPendingReminders(
  reminders: ReminderItem[],
  now?: Date,
  activeOverrideIds?: ReadonlySet<string>
): number {
  const refNow = now ?? new Date();
  return reminders.filter(
    (r) => r.status === 'pending' && !isReminderExpired(r, refNow, activeOverrideIds)
  ).length;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const AUTO_NOTE_TITLE_RE = /^(新笔记(\s*\d+)?|\d{2}\/\d{2}\s*事项\d*|\d{4}-\d{2}-\d{2})$/;

export function getNoteTabLabel(title: string): string {
  const trimmed = title.trim();
  return trimmed ? trimmed.slice(0, 8) : '新笔记';
}

export function getNotesForDate(notes: NoteItem[], isoDate: string): NoteItem[] {
  return notes.filter((n) => n.date === isoDate);
}

export function getNoteBodySnippet(body: string, maxLen = 28): string {
  const oneLine = body.replace(/\s+/g, ' ').trim();
  if (!oneLine) return '';
  return oneLine.length > maxLen ? `${oneLine.slice(0, maxLen)}…` : oneLine;
}

export function buildDateNoteTitle(isoDate: string, existingCountForDate: number): string {
  const parts = isoDate.split('-');
  const shortDate = parts.length === 3 ? `${parts[1]}/${parts[2]}` : isoDate;
  return existingCountForDate > 0
    ? `${shortDate} 事项${existingCountForDate + 1}`
    : `${shortDate} 事项`;
}

export function normalizeDailyNotes(notes: NoteItem[], fallbackIsoDate: string): NoteItem[] {
  const byDate = new Map<string, string[]>();

  for (const item of notes) {
    const rawBody = typeof item.body === 'string' ? item.body : '';
    const trimmedBody = rawBody.trim();
    const trimmedTitle = typeof item.title === 'string' ? item.title.trim() : '';
    const hasCustomTitle =
      trimmedTitle.length > 0 && !AUTO_NOTE_TITLE_RE.test(trimmedTitle);

    let chunk = '';
    if (trimmedBody) {
      chunk =
        hasCustomTitle && !rawBody.startsWith(trimmedTitle)
          ? `【${trimmedTitle}】\n${rawBody}`
          : rawBody;
    } else if (hasCustomTitle) {
      chunk = trimmedTitle;
    }

    if (!chunk.trim()) continue;

    const targetDate =
      typeof item.date === 'string' && ISO_DATE_RE.test(item.date.trim())
        ? item.date.trim()
        : fallbackIsoDate;

    const bucket = byDate.get(targetDate);
    if (bucket) {
      bucket.push(chunk);
    } else {
      byDate.set(targetDate, [chunk]);
    }
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, chunks]) => ({
      id: `memo-${date}`,
      title: date,
      body: chunks.join('\n\n'),
      date,
    }));
}

export function getDailyMemo(notes: NoteItem[], isoDate: string): NoteItem | undefined {
  return notes.find((n) => n.date === isoDate);
}

export function hasDailyMemo(notes: NoteItem[], isoDate: string): boolean {
  const memo = getDailyMemo(notes, isoDate);
  return Boolean(memo && memo.body.trim().length > 0);
}

export function upsertDailyMemo(notes: NoteItem[], isoDate: string, body: string): NoteItem[] {
  const others = notes.filter((n) => n.date !== isoDate);
  if (body.length === 0) {
    return others;
  }
  const updated: NoteItem = {
    id: `memo-${isoDate}`,
    title: isoDate,
    body,
    date: isoDate,
  };
  return [updated, ...others].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

export function getRecordedMemoDates(notes: NoteItem[]): string[] {
  const unique = new Set<string>();
  for (const item of notes) {
    if (item.date && ISO_DATE_RE.test(item.date) && item.body.trim().length > 0) {
      unique.add(item.date);
    }
  }
  return Array.from(unique).sort((a, b) => b.localeCompare(a));
}

export function parseIsoDate(
  isoDate: string
): { year: number; month: number; day: number; dateObj: Date } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return { year, month, day, dateObj: new Date(year, month - 1, day) };
}

export function stepIsoDate(isoDate: string, deltaDays: number): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  const dt = new Date(parsed.year, parsed.month - 1, parsed.day + deltaDays);
  return formatDateString(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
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

export function formatTrayTooltip(
  now: Date,
  cityLabel: string,
  weather: {
    currentTemp: number;
    currentCond: string;
    high?: number;
    low?: number;
  } | null
): string {
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const y = now.getFullYear();
  const m = pad2(now.getMonth() + 1);
  const d = pad2(now.getDate());
  const wd = weekdays[now.getDay()] ?? '';
  const hh = pad2(now.getHours());
  const mm = pad2(now.getMinutes());

  const dateLine = `${y}年${m}月${d}日 ${wd} ${hh}:${mm}`;
  const weatherLine = weather
    ? typeof weather.high === 'number' && typeof weather.low === 'number'
      ? `${cityLabel} ${weather.currentTemp}°C ${weather.currentCond} (${weather.low}°~${weather.high}°)`
      : `${cityLabel} ${weather.currentTemp}°C ${weather.currentCond}`
    : `${cityLabel} 天气加载中`;

  return `icalendar\n${dateLine}\n${weatherLine}`;
}
