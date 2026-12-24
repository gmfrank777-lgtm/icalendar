import {
  formatForecastDayLabel,
  matchChinaCityFromGeo,
  wmoCodeToWeather,
  type ChinaCity,
  type DayForecast,
  type GeoLocationHint,
  type HourlyPoint,
  type LiveWeatherData,
  type WeatherIconKind,
} from '../data/chinaCities';
import { isTauriRuntime } from './desktopBridge';

export const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
export const WEATHER_AUTO_REFRESH_MS = 15 * 60 * 1000;

interface CacheEntry {
  data: LiveWeatherData;
  fetchedAt: number;
}

const weatherCache = new Map<string, CacheEntry>();

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatCurrentClockTime(date = new Date()): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function getCachedWeather(city: ChinaCity): LiveWeatherData | null {
  const entry = weatherCache.get(city.adcode);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > WEATHER_CACHE_TTL_MS) {
    weatherCache.delete(city.adcode);
    return null;
  }
  return entry.data;
}

export function isWeatherCacheFresh(
  city: ChinaCity,
  maxAgeMs = WEATHER_CACHE_TTL_MS
): boolean {
  const entry = weatherCache.get(city.adcode);
  if (!entry) return false;
  return Date.now() - entry.fetchedAt <= maxAgeMs;
}

export function clearWeatherCache(): void {
  weatherCache.clear();
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      globalThis.clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    globalThis.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export interface OpenMeteoResponse {
  current?: {
    time?: string;
    temperature_2m?: number;
    weather_code?: number;
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    precipitation_probability?: Array<number | null>;
    weather_code?: number[];
  };
}

export function parseOpenMeteoForecast(
  raw: OpenMeteoResponse,
  now = new Date()
): LiveWeatherData | null {
  const dailyTimes = raw.daily?.time;
  const dailyCodes = raw.daily?.weather_code;
  const dailyMax = raw.daily?.temperature_2m_max;
  const dailyMin = raw.daily?.temperature_2m_min;
  const hourlyTimes = raw.hourly?.time;
  const hourlyTemps = raw.hourly?.temperature_2m;
  const hourlyPrecip = raw.hourly?.precipitation_probability;

  if (
    !Array.isArray(dailyTimes) ||
    !Array.isArray(dailyCodes) ||
    !Array.isArray(dailyMax) ||
    !Array.isArray(dailyMin) ||
    dailyTimes.length < 7 ||
    !Array.isArray(hourlyTimes) ||
    !Array.isArray(hourlyTemps) ||
    hourlyTimes.length < 24
  ) {
    return null;
  }

  const currentTempRaw = raw.current?.temperature_2m;
  const currentCodeRaw = raw.current?.weather_code;
  const currentTemp =
    typeof currentTempRaw === 'number' && Number.isFinite(currentTempRaw)
      ? Math.round(currentTempRaw)
      : Math.round(dailyMax[0]);
  const currentWeather = wmoCodeToWeather(
    typeof currentCodeRaw === 'number' ? currentCodeRaw : (dailyCodes[0] ?? 2)
  );

  const sevenDays: DayForecast[] = dailyTimes.slice(0, 7).map((dateStr, idx) => {
    const mapped = idx === 0 ? currentWeather : wmoCodeToWeather(dailyCodes[idx] ?? 2);
    let high = Math.round(dailyMax[idx] ?? currentTemp);
    let low = Math.round(dailyMin[idx] ?? high);
    if (idx === 0) {
      high = Math.max(high, currentTemp);
      low = Math.min(low, currentTemp);
    }
    if (high < low) {
      const tmp = high;
      high = low;
      low = tmp;
    }
    return {
      dayLabel: formatForecastDayLabel(dateStr, idx),
      date: dateStr,
      cond: mapped.cond,
      high,
      low,
      icon: mapped.icon,
    };
  });

  // Determine starting hourly index for today based on API current.time
  let todayStartIdx = 0;
  if (typeof raw.current?.time === 'string' && raw.current.time.length >= 13) {
    const targetPrefix = `${raw.current.time.slice(0, 13)}:00`;
    const exactIdx = hourlyTimes.indexOf(targetPrefix);
    if (exactIdx >= 0) {
      todayStartIdx = exactIdx;
    }
  } else {
    const localHour = now.getHours();
    todayStartIdx = Math.min(hourlyTimes.length - 1, Math.max(0, localHour));
  }

  const buildEightPoints = (startIdx: number, fallbackDay: DayForecast): HourlyPoint[] => {
    const maxStart = Math.max(0, hourlyTimes.length - 22);
    const base = Math.min(Math.max(0, startIdx), maxStart);
    const points: HourlyPoint[] = [];

    for (let step = 0; step < 8; step++) {
      const idx = Math.min(hourlyTimes.length - 1, base + step * 3);
      const tStr = hourlyTimes[idx] ?? '';
      const timeLabel = tStr.length >= 16 ? tStr.slice(11, 16) : `${pad2((step * 3) % 24)}:00`;
      const tempVal = hourlyTemps[idx];
      const precipVal = hourlyPrecip?.[idx];

      points.push({
        time: timeLabel,
        temp:
          typeof tempVal === 'number' && Number.isFinite(tempVal)
            ? Math.round(tempVal)
            : fallbackDay.high,
        precip:
          typeof precipVal === 'number' && Number.isFinite(precipVal)
            ? Math.max(0, Math.min(100, Math.round(precipVal)))
            : 0,
      });
    }
    return points;
  };

  const hourlyByDay: HourlyPoint[][] = sevenDays.map((day, dayIdx) => {
    if (dayIdx === 0) {
      return buildEightPoints(todayStartIdx, day);
    }
    const dayPrefix = day.date ? `${day.date}T00:00` : '';
    const idx = dayPrefix ? hourlyTimes.indexOf(dayPrefix) : -1;
    return buildEightPoints(idx >= 0 ? idx : dayIdx * 24, day);
  });

  return {
    currentTemp,
    currentCond: currentWeather.cond,
    currentIcon: currentWeather.icon,
    sevenDays,
    hourlyByDay,
    updatedAt: formatCurrentClockTime(now),
    source: 'open-meteo',
  };
}

interface MetNorwayTimeseriesItem {
  time: string;
  data: {
    instant?: {
      details?: {
        air_temperature?: number;
        cloud_area_fraction?: number;
      };
    };
    next_1_hours?: {
      summary?: { symbol_code?: string };
      details?: { precipitation_amount?: number };
    };
    next_6_hours?: {
      summary?: { symbol_code?: string };
      details?: { precipitation_amount?: number };
    };
    next_12_hours?: {
      summary?: { symbol_code?: string };
    };
  };
}

export interface MetNorwayResponse {
  properties?: {
    timeseries?: MetNorwayTimeseriesItem[];
  };
}

export function metSymbolToWeather(symbol?: string): { cond: string; icon: WeatherIconKind } {
  const s = (symbol ?? '').toLowerCase();
  if (!s) return { cond: '多云', icon: 'sun-cloud' };
  if (s.includes('thunder')) return { cond: '雷阵雨', icon: 'thunder' };
  if (s.includes('heavysnow')) return { cond: '大雪', icon: 'snow' };
  if (s.includes('lightsnow')) return { cond: '小雪', icon: 'snow' };
  if (s.includes('snow')) return { cond: '中雪', icon: 'snow' };
  if (s.includes('sleet')) return { cond: '雨夹雪', icon: 'sleet' };
  if (s.includes('heavyrain')) return { cond: '大雨', icon: 'heavy-rain' };
  if (s.includes('lightrain')) return { cond: '小雨', icon: 'rain' };
  if (s.includes('rainshowers')) return { cond: '阵雨', icon: 'rain' };
  if (s.includes('rain')) return { cond: '中雨', icon: 'rain' };
  if (s.includes('fog')) return { cond: '雾', icon: 'fog' };
  if (s.includes('cloudy') && !s.includes('partly')) return { cond: '阴', icon: 'overcast' };
  if (s.includes('partlycloudy')) return { cond: '多云', icon: 'sun-cloud' };
  if (s.includes('fair')) return { cond: '晴间多云', icon: 'partly-sunny' };
  if (s.includes('clearsky')) return { cond: '晴', icon: 'sunny' };
  return { cond: '多云', icon: 'sun-cloud' };
}

function toBeijingParts(isoUtc: string): { date: string; hour: number } {
  const ms = Date.parse(isoUtc);
  const bj = new Date(ms + 8 * 3600 * 1000);
  const y = bj.getUTCFullYear();
  const m = pad2(bj.getUTCMonth() + 1);
  const d = pad2(bj.getUTCDate());
  return { date: `${y}-${m}-${d}`, hour: bj.getUTCHours() };
}

function estimateMetPrecipProb(amount: number, symbol?: string): number {
  const s = (symbol ?? '').toLowerCase();
  if (amount >= 4) return 90;
  if (amount >= 1.5) return 75;
  if (amount >= 0.4) return 60;
  if (amount > 0) return 45;
  if (s.includes('rain') || s.includes('snow') || s.includes('sleet') || s.includes('thunder')) {
    return 35;
  }
  if (s.includes('cloudy') && !s.includes('partly')) return 15;
  if (s.includes('partly')) return 10;
  return 5;
}

export function parseMetNorwayForecast(
  raw: MetNorwayResponse,
  now = new Date()
): LiveWeatherData | null {
  const series = raw.properties?.timeseries;
  if (!Array.isArray(series) || series.length < 16) return null;

  const first = series[0];
  const currentTempRaw = first.data.instant?.details?.air_temperature;
  if (typeof currentTempRaw !== 'number') return null;
  const currentTemp = Math.round(currentTempRaw);
  const firstSym =
    first.data.next_1_hours?.summary?.symbol_code ??
    first.data.next_6_hours?.summary?.symbol_code ??
    first.data.next_12_hours?.summary?.symbol_code;
  const currentWeather = metSymbolToWeather(firstSym);

  // Group entries by Asia/Shanghai calendar date
  const byDate = new Map<
    string,
    Array<{
      hour: number;
      temp: number;
      symbol?: string;
      precipAmt: number;
    }>
  >();

  for (const item of series) {
    const temp = item.data.instant?.details?.air_temperature;
    if (typeof temp !== 'number') continue;
    const { date, hour } = toBeijingParts(item.time);
    const symbol =
      item.data.next_1_hours?.summary?.symbol_code ??
      item.data.next_6_hours?.summary?.symbol_code ??
      item.data.next_12_hours?.summary?.symbol_code;
    const precipAmt =
      item.data.next_1_hours?.details?.precipitation_amount ??
      (item.data.next_6_hours?.details?.precipitation_amount ?? 0) / 6;

    const list = byDate.get(date) ?? [];
    list.push({ hour, temp, symbol, precipAmt });
    byDate.set(date, list);
  }

  const dates = Array.from(byDate.keys()).sort().slice(0, 7);
  if (dates.length < 7) return null;

  const sevenDays: DayForecast[] = dates.map((dateStr, idx) => {
    const entries = byDate.get(dateStr) ?? [];
    const temps = entries.map((e) => e.temp);
    let high = Math.round(Math.max(...temps));
    let low = Math.round(Math.min(...temps));
    if (idx === 0) {
      high = Math.max(high, currentTemp);
      low = Math.min(low, currentTemp);
    }
    // Prefer midday symbol or strongest precipitation symbol for day summary
    const midday =
      entries.find((e) => e.hour >= 11 && e.hour <= 15) ??
      entries[Math.floor(entries.length / 2)] ??
      entries[0];
    const mapped = idx === 0 ? currentWeather : metSymbolToWeather(midday?.symbol);
    return {
      dayLabel: formatForecastDayLabel(dateStr, idx),
      date: dateStr,
      cond: mapped.cond,
      high,
      low,
      icon: mapped.icon,
    };
  });

  // Build 8 hourly points per day (interpolating from nearest available timeseries item)
  const timeline = series
    .filter((it) => typeof it.data.instant?.details?.air_temperature === 'number')
    .map((it) => ({
      ms: Date.parse(it.time),
      temp: it.data.instant!.details!.air_temperature!,
      symbol:
        it.data.next_1_hours?.summary?.symbol_code ??
        it.data.next_6_hours?.summary?.symbol_code,
      precipAmt:
        it.data.next_1_hours?.details?.precipitation_amount ??
        (it.data.next_6_hours?.details?.precipitation_amount ?? 0) / 6,
    }));

  const sampleAt = (targetMs: number): HourlyPoint => {
    let best = timeline[0];
    let bestDiff = Math.abs(timeline[0].ms - targetMs);
    for (let i = 1; i < timeline.length; i++) {
      const diff = Math.abs(timeline[i].ms - targetMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = timeline[i];
      }
    }
    const bj = new Date(targetMs + 8 * 3600 * 1000);
    return {
      time: `${pad2(bj.getUTCHours())}:00`,
      temp: Math.round(best.temp),
      precip: estimateMetPrecipProb(best.precipAmt, best.symbol),
    };
  };

  const hourlyByDay: HourlyPoint[][] = sevenDays.map((day, dayIdx) => {
    if (dayIdx === 0) {
      const startMs = Math.floor(timeline[0].ms / 3600_000) * 3600_000;
      return Array.from({ length: 8 }, (_, k) => sampleAt(startMs + k * 3 * 3600_000));
    }
    const [y, m, d] = (day.date ?? '').split('-').map(Number);
    // 00:00 Asia/Shanghai in UTC milliseconds
    const dayStartUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0) - 8 * 3600 * 1000;
    return Array.from({ length: 8 }, (_, k) => sampleAt(dayStartUtcMs + k * 3 * 3600_000));
  });

  return {
    currentTemp,
    currentCond: currentWeather.cond,
    currentIcon: currentWeather.icon,
    sevenDays,
    hourlyByDay,
    updatedAt: formatCurrentClockTime(now),
    source: 'met-no',
  };
}

export async function fetchRealWeather(
  city: ChinaCity,
  signal?: AbortSignal,
  forceRefresh = false
): Promise<LiveWeatherData> {
  if (!forceRefresh) {
    const cached = getCachedWeather(city);
    if (cached) return cached;
  }

  const lat = city.lat.toFixed(4);
  const lon = city.lon.toFixed(4);

  // Primary: Open-Meteo (free public weather API, CORS-enabled, exact 7-day + 168-hour precipitation probability)
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,weather_code` +
      `&hourly=temperature_2m,precipitation_probability,weather_code` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
      `&timezone=Asia%2FShanghai&forecast_days=7`;
    const raw = await fetchJsonWithTimeout<OpenMeteoResponse>(url, 9000, signal);
    const parsed = parseOpenMeteoForecast(raw);
    if (parsed) {
      weatherCache.set(city.adcode, { data: parsed, fetchedAt: Date.now() });
      return parsed;
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  // Secondary fallback: MET Norway (free public weather API, CORS-enabled)
  const metUrl = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`;
  const metRaw = await fetchJsonWithTimeout<MetNorwayResponse>(metUrl, 9000, signal);
  const metParsed = parseMetNorwayForecast(metRaw);
  if (!metParsed) {
    throw new Error('无法解析公开天气接口返回数据');
  }
  weatherCache.set(city.adcode, { data: metParsed, fetchedAt: Date.now() });
  return metParsed;
}

interface NmcPositionResponse {
  province?: string;
  city?: string;
}

interface Mir6IpResponse {
  code?: number;
  data?: {
    countryCode?: string;
    province?: string;
    city?: string;
    districts?: string;
  };
}

interface GeoJsResponse {
  country_code?: string;
  region?: string;
  city?: string;
  latitude?: string;
  longitude?: string;
}

interface FreeIpApiResponse {
  countryCode?: string;
  regionName?: string;
  cityName?: string;
  latitude?: number;
  longitude?: number;
}

export async function locateCityByNetwork(signal?: AbortSignal): Promise<ChinaCity | null> {
  // 1. China Meteorological Administration (NMC) official IP geolocation (CORS: *, China direct)
  try {
    const nmc = await fetchJsonWithTimeout<NmcPositionResponse>(
      'https://www.nmc.cn/rest/position',
      4500,
      signal
    );
    if (nmc && (nmc.province || nmc.city)) {
      const matched = matchChinaCityFromGeo({
        countryCode: 'CN',
        province: nmc.province,
        city: nmc.city,
      });
      if (matched) return matched;
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  // 2. Domestic Chinese IP geolocation with district granularity (CORS: *, China direct)
  try {
    const mir6 = await fetchJsonWithTimeout<Mir6IpResponse>(
      'https://api.mir6.com/api/ip_json',
      4500,
      signal
    );
    if (mir6?.code === 200 && mir6.data) {
      const matched = matchChinaCityFromGeo({
        countryCode: mir6.data.countryCode,
        province: mir6.data.province,
        city: mir6.data.city,
        district: mir6.data.districts,
      });
      if (matched) return matched;
    }
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  // 3. Node.js local server fallback (queries pconline / ip9 without browser CORS limits)
  if (!isTauriRuntime()) {
    try {
      const localGeo = await fetchJsonWithTimeout<GeoLocationHint>('/api/location', 4500, signal);
      const matched = matchChinaCityFromGeo(localGeo);
      if (matched) return matched;
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }

  // 4. International CORS fallbacks (GeoJS -> FreeIPAPI)
  try {
    const geojs = await fetchJsonWithTimeout<GeoJsResponse>(
      'https://get.geojs.io/v1/ip/geo.json',
      4500,
      signal
    );
    const matched = matchChinaCityFromGeo({
      countryCode: geojs.country_code,
      province: geojs.region,
      city: geojs.city,
      lat: geojs.latitude ? Number(geojs.latitude) : undefined,
      lon: geojs.longitude ? Number(geojs.longitude) : undefined,
    });
    if (matched) return matched;
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  try {
    const fip = await fetchJsonWithTimeout<FreeIpApiResponse>(
      'https://free.freeipapi.com/api/v1/json',
      4500,
      signal
    );
    const matched = matchChinaCityFromGeo({
      countryCode: fip.countryCode,
      province: fip.regionName,
      city: fip.cityName,
      lat: fip.latitude,
      lon: fip.longitude,
    });
    if (matched) return matched;
  } catch (err) {
    if (signal?.aborted) throw err;
  }

  return null;
}
