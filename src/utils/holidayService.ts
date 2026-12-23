import { HolidayUtil } from 'lunar-typescript';

export interface StatutoryHolidayEntry {
  date: string; // YYYY-MM-DD
  name: string;
  isOffDay: boolean; // true => 休, false => 班 (调休补班)
}

interface HolidayCnDay {
  name?: string;
  date?: string;
  isOffDay?: boolean;
}

interface HolidayCnResponse {
  year?: number;
  days?: HolidayCnDay[];
}

const HOLIDAY_STORAGE_PREFIX = 'desktop_widget_holidays_v1_';
const fetchedYears = new Map<number, Record<string, StatutoryHolidayEntry>>();
const inflightYears = new Map<number, Promise<Record<string, StatutoryHolidayEntry>>>();

function readPersistedHolidays(year: number): Record<string, StatutoryHolidayEntry> | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(`${HOLIDAY_STORAGE_PREFIX}${year}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, StatutoryHolidayEntry>;
    return parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writePersistedHolidays(year: number, data: Record<string, StatutoryHolidayEntry>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(`${HOLIDAY_STORAGE_PREFIX}${year}`, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function parseHolidayCnPayload(
  raw: HolidayCnResponse
): Record<string, StatutoryHolidayEntry> | null {
  if (!raw || !Array.isArray(raw.days)) return null;
  const map: Record<string, StatutoryHolidayEntry> = {};
  for (const item of raw.days) {
    if (
      typeof item.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
      typeof item.name === 'string' &&
      item.name.trim()
    ) {
      map[item.date] = {
        date: item.date,
        name: item.name.trim(),
        isOffDay: Boolean(item.isOffDay),
      };
    }
  }
  return map;
}

export function getBuiltinHolidaysForYear(year: number): Record<string, StatutoryHolidayEntry> {
  const map: Record<string, StatutoryHolidayEntry> = {};
  try {
    const list = HolidayUtil.getHolidays(year);
    for (const h of list) {
      const dateStr = h.getDay();
      map[dateStr] = {
        date: dateStr,
        name: h.getName(),
        isOffDay: !h.isWork(),
      };
    }
  } catch {
    // ignore unsupported years
  }
  return map;
}

export function getCachedHolidaysForYear(year: number): Record<string, StatutoryHolidayEntry> {
  const mem = fetchedYears.get(year);
  if (mem) return mem;
  const persisted = readPersistedHolidays(year);
  if (persisted) return persisted;
  return getBuiltinHolidaysForYear(year);
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      globalThis.clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    globalThis.clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

/**
 * Fetches Chinese State Council statutory holiday & makeup workday schedule
 * for a given year from open-source `NateScarlet/holiday-cn` (MIT), falling back
 * to `lunar-typescript`'s built-in `HolidayUtil` data when offline or unavailable.
 */
export async function fetchStatutoryHolidays(
  year: number,
  signal?: AbortSignal
): Promise<Record<string, StatutoryHolidayEntry>> {
  const existing = fetchedYears.get(year);
  if (existing) return existing;

  const pending = inflightYears.get(year);
  if (pending) return pending;

  const task = (async () => {
    const builtin = getBuiltinHolidaysForYear(year);
    const urls = [
      `https://fastly.jsdelivr.net/gh/NateScarlet/holiday-cn@master/${year}.json`,
      `https://cdn.jsdelivr.net/gh/NateScarlet/holiday-cn@master/${year}.json`,
      `https://raw.githubusercontent.com/NateScarlet/holiday-cn/master/${year}.json`,
    ];

    for (const url of urls) {
      try {
        const raw = await fetchJsonWithTimeout<HolidayCnResponse>(url, 5000, signal);
        const parsed = parseHolidayCnPayload(raw);
        if (parsed && Object.keys(parsed).length > 0) {
          fetchedYears.set(year, parsed);
          writePersistedHolidays(year, parsed);
          return parsed;
        }
      } catch (err) {
        if (signal?.aborted) throw err;
      }
    }

    // Fallback to persisted offline cache, then built-in HolidayUtil data
    const persisted = readPersistedHolidays(year);
    if (persisted) {
      fetchedYears.set(year, persisted);
      return persisted;
    }
    if (Object.keys(builtin).length > 0) {
      fetchedYears.set(year, builtin);
    }
    return builtin;
  })();

  inflightYears.set(year, task);
  try {
    return await task;
  } finally {
    inflightYears.delete(year);
  }
}
