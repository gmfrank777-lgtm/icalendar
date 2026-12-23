import type { LiveWeatherData } from '../data/chinaCities';
import { formatDateString, type ReminderItem } from './widgetLogic';

export interface AssistantSettings {
  enabled: boolean;
  weatherMorningEnabled: boolean;
  weatherMorningHour: number;
  weatherSuddenAlertEnabled: boolean;
  waterReminderEnabled: boolean;
  waterIntervalMin: number;
  workRestEnabled: boolean;
  workStreakMin: number;
  workStart: string;
  workEnd: string;
  quietStart: string;
  quietEnd: string;
  respectFullscreenDnd: boolean;
}

export interface WeatherSnapshot {
  cityLabel: string;
  currentTemp: number;
  currentCond: string;
  currentIcon: string;
  todayHigh: number;
  todayLow: number;
  next2hWet: boolean;
  capturedAt: number;
}

export interface SmartNudge {
  id: string;
  kind: 'weather' | 'water' | 'work_rest';
  title: string;
  message: string;
  createdAt: number;
}

export const DEFAULT_ASSISTANT_SETTINGS: AssistantSettings = {
  enabled: true,
  weatherMorningEnabled: true,
  weatherMorningHour: 8,
  weatherSuddenAlertEnabled: true,
  waterReminderEnabled: true,
  waterIntervalMin: 60,
  workRestEnabled: true,
  workStreakMin: 50,
  workStart: '09:00',
  workEnd: '18:00',
  quietStart: '22:30',
  quietEnd: '07:00',
  respectFullscreenDnd: true,
};

const FALLBACK_WATER_TIPS: string[] = [
  '已经忙碌一阵啦，喝几口温水润润喉，顺便让眼睛离开屏幕放松 20 秒。',
  '补水时间到！起身接一杯温水，活动一下手腕和肩颈，效率会更高。',
  '别等口渴才喝水，现在先喝两口，顺带深呼吸三次舒缓一下状态吧。',
];

const FALLBACK_REST_TIPS: string[] = [
  '已连续专注工作一段时间，站起来伸个懒腰、眺望窗外 20 秒，让肩颈和眼睛喘口气。',
  '屏幕看久了容易疲劳，起来倒杯水走动两分钟，回来思路会更清晰。',
  '长时间保持同一坐姿很累腰背，转动一下脖子和肩膀，给自己 3 分钟微休息吧。',
];

export function mergeAssistantSettings(
  partial?: Partial<AssistantSettings> | null
): AssistantSettings {
  if (!partial || typeof partial !== 'object') {
    return { ...DEFAULT_ASSISTANT_SETTINGS };
  }

  return {
    enabled:
      typeof partial.enabled === 'boolean'
        ? partial.enabled
        : DEFAULT_ASSISTANT_SETTINGS.enabled,
    weatherMorningEnabled:
      typeof partial.weatherMorningEnabled === 'boolean'
        ? partial.weatherMorningEnabled
        : DEFAULT_ASSISTANT_SETTINGS.weatherMorningEnabled,
    weatherMorningHour: clampInt(
      partial.weatherMorningHour,
      5,
      11,
      DEFAULT_ASSISTANT_SETTINGS.weatherMorningHour
    ),
    weatherSuddenAlertEnabled:
      typeof partial.weatherSuddenAlertEnabled === 'boolean'
        ? partial.weatherSuddenAlertEnabled
        : DEFAULT_ASSISTANT_SETTINGS.weatherSuddenAlertEnabled,
    waterReminderEnabled:
      typeof partial.waterReminderEnabled === 'boolean'
        ? partial.waterReminderEnabled
        : DEFAULT_ASSISTANT_SETTINGS.waterReminderEnabled,
    waterIntervalMin: clampInt(
      partial.waterIntervalMin,
      20,
      180,
      DEFAULT_ASSISTANT_SETTINGS.waterIntervalMin
    ),
    workRestEnabled:
      typeof partial.workRestEnabled === 'boolean'
        ? partial.workRestEnabled
        : DEFAULT_ASSISTANT_SETTINGS.workRestEnabled,
    workStreakMin: clampInt(
      partial.workStreakMin,
      20,
      120,
      DEFAULT_ASSISTANT_SETTINGS.workStreakMin
    ),
    workStart: isValidHm(partial.workStart)
      ? partial.workStart!
      : DEFAULT_ASSISTANT_SETTINGS.workStart,
    workEnd: isValidHm(partial.workEnd)
      ? partial.workEnd!
      : DEFAULT_ASSISTANT_SETTINGS.workEnd,
    quietStart: isValidHm(partial.quietStart)
      ? partial.quietStart!
      : DEFAULT_ASSISTANT_SETTINGS.quietStart,
    quietEnd: isValidHm(partial.quietEnd)
      ? partial.quietEnd!
      : DEFAULT_ASSISTANT_SETTINGS.quietEnd,
    respectFullscreenDnd:
      typeof partial.respectFullscreenDnd === 'boolean'
        ? partial.respectFullscreenDnd
        : DEFAULT_ASSISTANT_SETTINGS.respectFullscreenDnd,
  };
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function isValidHm(value: unknown): boolean {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function hmToMinutes(hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

export function isWithinQuietHours(now: Date, quietStart: string, quietEnd: string): boolean {
  if (!isValidHm(quietStart) || !isValidHm(quietEnd)) return false;
  const start = hmToMinutes(quietStart);
  const end = hmToMinutes(quietEnd);
  if (start === end) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  if (start < end) {
    return cur >= start && cur < end;
  }
  return cur >= start || cur < end;
}

export function isWithinWorkHours(now: Date, workStart: string, workEnd: string): boolean {
  const day = now.getDay();
  // Weekends are non-work hours
  if (day === 0 || day === 6) return false;
  if (!isValidHm(workStart) || !isValidHm(workEnd)) return false;
  const start = hmToMinutes(workStart);
  const end = hmToMinutes(workEnd);
  if (start >= end) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  return cur >= start && cur < end;
}

const WET_ICONS = new Set(['rain', 'heavy-rain', 'thunder', 'snow', 'sleet']);

export function extractWeatherSnapshot(
  cityLabel: string,
  liveWeather: LiveWeatherData,
  nowMs = Date.now()
): WeatherSnapshot {
  const today = liveWeather.sevenDays[0];
  const hourly = liveWeather.hourlyByDay[0] ?? [];
  const next2h = hourly.slice(0, 2);
  const next2hWet =
    WET_ICONS.has(liveWeather.currentIcon) || next2h.some((pt) => pt.precip >= 45);

  return {
    cityLabel,
    currentTemp: liveWeather.currentTemp,
    currentCond: liveWeather.currentCond,
    currentIcon: liveWeather.currentIcon,
    todayHigh: today?.high ?? liveWeather.currentTemp,
    todayLow: today?.low ?? liveWeather.currentTemp,
    next2hWet,
    capturedAt: nowMs,
  };
}

export function detectWeatherTrigger(
  prev: WeatherSnapshot | null,
  current: WeatherSnapshot,
  now: Date,
  settings: AssistantSettings,
  lastMorningDate: string | null,
  lastSuddenAlertAt: number,
  lastEveningDate: string | null = null
): { kind: 'morning' | 'evening' | 'sudden'; reason: string } | null {
  if (!settings.enabled) return null;
  if (isWithinQuietHours(now, settings.quietStart, settings.quietEnd)) return null;
  // Weather dressing & commute advisories only trigger during non-work hours
  if (isWithinWorkHours(now, settings.workStart, settings.workEnd)) return null;

  const todayIso = formatDateString(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const curMin = now.getHours() * 60 + now.getMinutes();
  const isWeekend = now.getDay() === 0 || now.getDay() === 6;
  const workStartMin = isValidHm(settings.workStart) ? hmToMinutes(settings.workStart) : 9 * 60;
  const workEndMin = isValidHm(settings.workEnd) ? hmToMinutes(settings.workEnd) : 18 * 60;

  // Morning dressing & commute reminder: before work on weekdays, or morning on weekends
  if (
    settings.weatherMorningEnabled &&
    lastMorningDate !== todayIso &&
    (isWeekend ? now.getHours() < 12 : curMin < workStartMin)
  ) {
    return {
      kind: 'morning',
      reason: '晨间出行穿衣提醒',
    };
  }

  // Off-work / evening commute reminder when wet, cold, or wide temperature spread
  if (
    settings.weatherMorningEnabled &&
    lastEveningDate !== todayIso &&
    curMin >= workEndMin &&
    curMin < 21 * 60 + 30 &&
    (current.next2hWet || current.currentTemp <= 8 || current.todayHigh - current.todayLow >= 10)
  ) {
    return {
      kind: 'evening',
      reason: current.next2hWet
        ? `下班及晚间时段有${current.currentCond}，注意防雨防滑`
        : '下班及晚间外出注意早晚温差，适当添衣',
    };
  }

  if (
    settings.weatherSuddenAlertEnabled &&
    prev &&
    prev.cityLabel === current.cityLabel &&
    now.getTime() - lastSuddenAlertAt >= 2 * 60 * 60 * 1000
  ) {
    if (!prev.next2hWet && current.next2hWet) {
      return {
        kind: 'sudden',
        reason: `未来2小时天气转${current.currentCond}，出门记得防雨防滑`,
      };
    }
    const drop = prev.currentTemp - current.currentTemp;
    if (drop >= 6) {
      return {
        kind: 'sudden',
        reason: `气温较此前骤降 ${drop}°C，注意及时添衣保暖`,
      };
    }
  }

  return null;
}

export function buildWeatherFallbackAdvice(
  cityLabel: string,
  liveWeather: LiveWeatherData,
  triggerReason?: string
): string {
  const today = liveWeather.sevenDays[0];
  const high = today?.high ?? liveWeather.currentTemp;
  const low = today?.low ?? liveWeather.currentTemp;
  const spread = high - low;
  const hourly = liveWeather.hourlyByDay[0] ?? [];
  const maxPrecip = hourly.reduce((acc, h) => Math.max(acc, h.precip), 0);
  const shortCity = cityLabel.split('·').pop()?.trim() || cityLabel;

  let clothing = '体感舒适，穿轻薄长袖或薄外套即可';
  if (liveWeather.currentTemp <= 5 || low <= 2) {
    clothing = '气温偏低，建议穿羽绒服或厚大衣做好保暖';
  } else if (liveWeather.currentTemp <= 13) {
    clothing = '天气微凉，适合针织衫配风衣或夹克外套';
  } else if (liveWeather.currentTemp >= 28 || high >= 31) {
    clothing = '气温较高，建议穿透气短袖并注意防晒补水';
  } else if (liveWeather.currentTemp >= 21) {
    clothing = '白天温暖，单衣配一件轻便防晒或空调薄衫即可';
  }

  const extras: string[] = [];
  if (spread >= 9) {
    extras.push(`昼夜温差达 ${spread}°C，适合洋葱式叠穿`);
  }
  if (WET_ICONS.has(liveWeather.currentIcon) || maxPrecip >= 45) {
    extras.push(
      liveWeather.currentIcon === 'snow' || liveWeather.currentIcon === 'sleet'
        ? '有雨雪天气，出行注意防滑保暖'
        : '近期有降水概率，出门请随身带伞'
    );
  } else if (liveWeather.currentIcon === 'fog') {
    extras.push('能见度偏低，通勤路上注意减速安全');
  }

  const prefix = triggerReason && triggerReason !== '晨间出行穿衣提醒' ? `${triggerReason}。` : '';
  const tail = extras.length > 0 ? `；${extras.join('，')}。` : '。';
  return `${prefix}${shortCity}当前 ${liveWeather.currentTemp}°C（${liveWeather.currentCond}，${low}°~${high}°），${clothing}${tail}`;
}

export function buildWellnessFallbackTip(
  kind: 'water' | 'work_rest',
  workMinutes: number
): string {
  const pool = kind === 'water' ? FALLBACK_WATER_TIPS : FALLBACK_REST_TIPS;
  const idx = Math.floor(Date.now() / 60_000) % pool.length;
  if (kind === 'work_rest' && workMinutes >= 20) {
    return `你已连续专注工作约 ${workMinutes} 分钟，${pool[idx]}`;
  }
  return pool[idx];
}

export function getTodayPendingAlarms(
  reminders: ReminderItem[],
  now: Date
): Array<{ time: string; text: string }> {
  const todayIso = formatDateString(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const dayOfWeek = now.getDay();
  const isWorkday = dayOfWeek >= 1 && dayOfWeek <= 5;
  const md = todayIso.slice(5);

  return reminders
    .filter((r) => {
      if (r.status !== 'pending') return false;
      if (r.repeatMode === 'daily') return true;
      if (r.repeatMode === 'workday') return isWorkday;
      if (r.repeatMode === 'once') return r.date === todayIso;
      if (r.repeatMode === 'yearly') return r.date.slice(5) === md;
      return false;
    })
    .sort((a, b) => a.time.localeCompare(b.time))
    .slice(0, 6)
    .map((r) => ({ time: r.time, text: r.text }));
}
