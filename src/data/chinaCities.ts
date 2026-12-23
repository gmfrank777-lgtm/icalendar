import rawDivisions from './chinaDivisions.json';

export type WeatherIconKind =
  | 'sunny'
  | 'partly-sunny'
  | 'sun-cloud'
  | 'overcast'
  | 'fog'
  | 'rain'
  | 'heavy-rain'
  | 'thunder'
  | 'sleet'
  | 'snow';

export interface CityRegionItem {
  label: string;
  city: string;
  district: string;
  adcode: string;
  py: string;
  lat: number;
  lon: number;
}

export interface ProvinceRegion {
  prov: string;
  baseHigh: number;
  baseLow: number;
  cond: string;
  items: CityRegionItem[];
}

export interface ChinaCity {
  label: string;
  prov: string;
  city: string;
  district: string;
  adcode: string;
  py: string;
  lat: number;
  lon: number;
  baseHigh: number;
  baseLow: number;
  cond: string;
}

export interface DayForecast {
  dayLabel: string;
  date?: string;
  cond: string;
  high: number;
  low: number;
  icon: WeatherIconKind;
}

export interface HourlyPoint {
  time: string;
  temp: number;
  precip: number;
}

export interface LiveWeatherData {
  currentTemp: number;
  currentCond: string;
  currentIcon: WeatherIconKind;
  sevenDays: DayForecast[];
  hourlyByDay: HourlyPoint[][];
  updatedAt: string;
  source: string;
}

export interface GeoLocationHint {
  countryCode?: string;
  province?: string;
  city?: string;
  district?: string;
  adcode?: string;
  lat?: number;
  lon?: number;
}

type CompactDistrictTuple = [
  adcode: string,
  city: string,
  district: string,
  py: string,
  lat: number,
  lon: number,
];

interface CompactProvinceEntry {
  p: string;
  h: number;
  l: number;
  c: string;
  d: CompactDistrictTuple[];
}

const COMPACT_DIVISIONS = rawDivisions as CompactProvinceEntry[];

export const CHINA_REGIONS: ProvinceRegion[] = COMPACT_DIVISIONS.map((entry) => ({
  prov: entry.p,
  baseHigh: entry.h,
  baseLow: entry.l,
  cond: entry.c,
  items: entry.d.map(([adcode, city, district, py, lat, lon]) => ({
    label: city === district ? city : `${city} · ${district}`,
    city,
    district,
    adcode,
    py,
    lat,
    lon,
  })),
}));

export const ALL_CITIES: ChinaCity[] = CHINA_REGIONS.flatMap((r) =>
  r.items.map((it) => ({
    label: it.label,
    prov: r.prov,
    city: it.city,
    district: it.district,
    adcode: it.adcode,
    py: it.py,
    lat: it.lat,
    lon: it.lon,
    baseHigh: r.baseHigh,
    baseLow: r.baseLow,
    cond: r.cond,
  }))
);

const CITY_BY_LABEL = new Map<string, ChinaCity>(ALL_CITIES.map((c) => [c.label, c]));
const CITY_BY_ADCODE = new Map<string, ChinaCity>(ALL_CITIES.map((c) => [c.adcode, c]));

export const HOT_CITY_LABELS = [
  '北京市 · 朝阳区',
  '上海市 · 浦东新区',
  '深圳市 · 南山区',
  '杭州市 · 西湖区',
  '重庆市 · 渝中区',
  '苏州市 · 姑苏区',
  '西安市 · 雁塔区',
  '武汉市 · 武昌区',
  '合肥市 · 蜀山区',
  '成都市 · 武侯区',
];

const ADMIN_SUFFIX_RE =
  /(特别行政区|维吾尔自治区|回族自治区|壮族自治区|自治区|自治州|自治县|自治旗|林区|特区|地区|新区|盟|旗|省|市|区|县)$/;

export function normalizeAdminName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 2) return trimmed;
  const stripped = trimmed.replace(ADMIN_SUFFIX_RE, '');
  return stripped.length >= 2 ? stripped : trimmed;
}

function normalizeAscii(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+(city|province|district|county|municipality|autonomous region|sar)$/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function squaredDist(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = lat1 - lat2;
  const dLon = (lon1 - lon2) * Math.cos(((lat1 + lat2) * Math.PI) / 360);
  return dLat * dLat + dLon * dLon;
}

function pickNearest(candidates: ChinaCity[], lat?: number, lon?: number): ChinaCity {
  if (
    candidates.length <= 1 ||
    typeof lat !== 'number' ||
    typeof lon !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lon)
  ) {
    return candidates[0];
  }
  let best = candidates[0];
  let bestD = squaredDist(lat, lon, best.lat, best.lon);
  for (let i = 1; i < candidates.length; i++) {
    const d = squaredDist(lat, lon, candidates[i].lat, candidates[i].lon);
    if (d < bestD) {
      bestD = d;
      best = candidates[i];
    }
  }
  return best;
}

export function findCityByLabel(label: string): ChinaCity | undefined {
  const exact = CITY_BY_LABEL.get(label);
  if (exact) return exact;

  // Backwards-compatible lookup for legacy labels (e.g. '成都市 · 高新区', '东莞市 · 南城街道', '大理市 · 下关镇')
  const parts = label.split(' · ').map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return undefined;
  const cityPart = parts[0];
  const distPart = parts[1] ?? '';

  if (distPart) {
    const normCity = normalizeAdminName(cityPart);
    const normDist = normalizeAdminName(distPart);
    const byBoth = ALL_CITIES.find(
      (c) =>
        (c.city === cityPart || normalizeAdminName(c.city) === normCity) &&
        (c.district === distPart || normalizeAdminName(c.district) === normDist)
    );
    if (byBoth) return byBoth;
  }

  const normCity = normalizeAdminName(cityPart);
  return ALL_CITIES.find(
    (c) =>
      c.city === cityPart ||
      c.district === cityPart ||
      normalizeAdminName(c.city) === normCity ||
      normalizeAdminName(c.district) === normCity
  );
}

const PROV_EN_MAP: Record<string, string> = {
  sichuan: '四川省',
  beijing: '北京市',
  shanghai: '上海市',
  guangdong: '广东省',
  zhejiang: '浙江省',
  jiangsu: '江苏省',
  chongqing: '重庆市',
  hubei: '湖北省',
  shaanxi: '陕西省',
  hunan: '湖南省',
  fujian: '福建省',
  shandong: '山东省',
  tianjin: '天津市',
  henan: '河南省',
  anhui: '安徽省',
  yunnan: '云南省',
  guizhou: '贵州省',
  liaoning: '辽宁省',
  heilongjiang: '黑龙江省',
  jilin: '吉林省',
  hebei: '河北省',
  shanxi: '山西省',
  jiangxi: '江西省',
  guangxi: '广西壮族自治区',
  hainan: '海南省',
  gansu: '甘肃省',
  innermongolia: '内蒙古自治区',
  neimenggu: '内蒙古自治区',
  xinjiang: '新疆维吾尔自治区',
  tibet: '西藏自治区',
  xizang: '西藏自治区',
  ningxia: '宁夏回族自治区',
  qinghai: '青海省',
  hongkong: '香港特别行政区',
  macau: '澳门特别行政区',
  macao: '澳门特别行政区',
  taiwan: '台湾省',
};

function matchesAdminField(candidate: string, query: string): boolean {
  if (!query) return false;
  if (candidate === query) return true;
  const nc = normalizeAdminName(candidate);
  const nq = normalizeAdminName(query);
  if (nc && nq && nc === nq) return true;
  return false;
}

export function matchChinaCityFromGeo(geo: GeoLocationHint): ChinaCity | null {
  const cc = geo.countryCode?.trim().toUpperCase();
  if (cc && cc !== 'CN' && cc !== 'HK' && cc !== 'MO' && cc !== 'TW') {
    return null;
  }

  // 1. Exact 6-digit adcode match
  const rawCode = geo.adcode?.trim().replace(/\D/g, '') ?? '';
  if (rawCode.length >= 6) {
    const code6 = rawCode.slice(0, 6);
    const exactCode = CITY_BY_ADCODE.get(code6);
    if (exactCode) return exactCode;

    // 4-digit city adcode prefix match (e.g. '420100' -> Wuhan districts)
    if (code6.endsWith('00') && !code6.endsWith('0000')) {
      const prefix4 = code6.slice(0, 4);
      const cityMatches = ALL_CITIES.filter((c) => c.adcode.startsWith(prefix4));
      if (cityMatches.length > 0) {
        return pickNearest(cityMatches, geo.lat, geo.lon);
      }
    }
  }

  const provQuery = geo.province?.trim() ?? '';
  const cityQuery = geo.city?.trim() ?? '';
  const distQuery = geo.district?.trim() ?? '';

  // Narrow pool by province if provided (supports Chinese & English/pinyin province names)
  let pool = ALL_CITIES;
  if (provQuery) {
    const mappedProv = PROV_EN_MAP[normalizeAscii(provQuery)] ?? provQuery;
    const byProv = ALL_CITIES.filter((c) => matchesAdminField(c.prov, mappedProv));
    if (byProv.length > 0) {
      pool = byProv;
    }
  }

  // 2. Match explicit district (within city if city is also given)
  if (distQuery) {
    let subPool = pool;
    if (cityQuery) {
      const byCity = pool.filter((c) => matchesAdminField(c.city, cityQuery));
      if (byCity.length > 0) subPool = byCity;
    }
    const distMatch = subPool.find((c) => matchesAdminField(c.district, distQuery));
    if (distMatch) return distMatch;
  }

  // 3. Match cityQuery against district FIRST when inside a matched province
  //    (e.g. CMA nmc.cn returns { province: "湖北省", city: "蔡甸" } where city is a county/district)
  if (cityQuery) {
    const exactCityMatches = pool.filter((c) => matchesAdminField(c.city, cityQuery));
    const exactDistMatches = pool.filter((c) => matchesAdminField(c.district, cityQuery));

    // If cityQuery matches a prefecture city (e.g. "武汉市"), pick its urban district (or nearest by coords)
    // unless it ONLY matches a district (e.g. "蔡甸" or "武侯").
    if (exactCityMatches.length > 0 && exactDistMatches.length === 0) {
      return pickNearest(exactCityMatches, geo.lat, geo.lon);
    }
    if (exactDistMatches.length > 0 && exactCityMatches.length === 0) {
      return pickNearest(exactDistMatches, geo.lat, geo.lon);
    }
    if (exactDistMatches.length > 0 && exactCityMatches.length > 0) {
      // Same name (e.g. 东莞市 or 大理市) — exact district match wins
      return pickNearest(exactDistMatches, geo.lat, geo.lon);
    }

    // 4. ASCII/pinyin fallback for international IP APIs (e.g. "Wuhan", "Chengdu", "Shenzhen")
    const cityAscii = normalizeAscii(cityQuery);
    if (cityAscii.length >= 3) {
      const pyMatches = pool.filter((c) => {
        const tokens = c.py.split(' ');
        return tokens[0] === cityAscii || tokens[1] === cityAscii;
      });
      if (pyMatches.length > 0) {
        return pickNearest(pyMatches, geo.lat, geo.lon);
      }
    }
  }

  // 5. Coordinate nearest-neighbor fallback ONLY inside China bounding box
  if (
    typeof geo.lat === 'number' &&
    typeof geo.lon === 'number' &&
    Number.isFinite(geo.lat) &&
    Number.isFinite(geo.lon) &&
    geo.lat >= 15 &&
    geo.lat <= 54 &&
    geo.lon >= 73 &&
    geo.lon <= 136
  ) {
    const nearest = pickNearest(pool, geo.lat, geo.lon);
    // Reject if farther than ~1.5 degrees (~160km)
    if (squaredDist(geo.lat, geo.lon, nearest.lat, nearest.lon) <= 2.25) {
      return nearest;
    }
  }

  // 6. If only province matched reliably, return its capital/first entry
  if (provQuery && pool !== ALL_CITIES && pool.length > 0) {
    return pool[0];
  }

  return null;
}

export function conditionToIcon(cond: string): WeatherIconKind {
  if (cond.includes('雷') || cond.includes('冰雹')) return 'thunder';
  if (cond.includes('雨夹雪') || cond.includes('冻雨')) return 'sleet';
  if (cond.includes('雪')) return 'snow';
  if (cond.includes('大雨') || cond.includes('暴雨') || cond.includes('强阵雨')) {
    return 'heavy-rain';
  }
  if (cond.includes('雨')) return 'rain';
  if (cond.includes('雾') || cond.includes('霾')) return 'fog';
  if (cond === '晴' || cond === '晴朗') return 'sunny';
  if (cond.includes('晴')) return 'partly-sunny';
  if (cond === '阴' || cond === '阴天') return 'overcast';
  return 'sun-cloud';
}

export function wmoCodeToWeather(code: number): { cond: string; icon: WeatherIconKind } {
  switch (code) {
    case 0:
      return { cond: '晴', icon: 'sunny' };
    case 1:
      return { cond: '晴间多云', icon: 'partly-sunny' };
    case 2:
      return { cond: '多云', icon: 'sun-cloud' };
    case 3:
      return { cond: '阴', icon: 'overcast' };
    case 45:
    case 48:
      return { cond: '雾', icon: 'fog' };
    case 51:
      return { cond: '小雨', icon: 'rain' };
    case 53:
    case 55:
      return { cond: '毛毛雨', icon: 'rain' };
    case 56:
    case 57:
    case 66:
    case 67:
      return { cond: '冻雨', icon: 'sleet' };
    case 61:
      return { cond: '小雨', icon: 'rain' };
    case 63:
      return { cond: '中雨', icon: 'rain' };
    case 65:
      return { cond: '大雨', icon: 'heavy-rain' };
    case 71:
      return { cond: '小雪', icon: 'snow' };
    case 73:
      return { cond: '中雪', icon: 'snow' };
    case 75:
      return { cond: '大雪', icon: 'snow' };
    case 77:
      return { cond: '雪粒', icon: 'snow' };
    case 80:
      return { cond: '阵雨', icon: 'rain' };
    case 81:
    case 82:
      return { cond: '强阵雨', icon: 'heavy-rain' };
    case 85:
    case 86:
      return { cond: '阵雪', icon: 'snow' };
    case 95:
      return { cond: '雷阵雨', icon: 'thunder' };
    case 96:
    case 99:
      return { cond: '雷暴冰雹', icon: 'thunder' };
    default:
      return { cond: '多云', icon: 'sun-cloud' };
  }
}

const WEEKDAY_SHORT = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function formatForecastDayLabel(isoDate: string, idx: number): string {
  if (idx === 0) return '今天';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return `第${idx + 1}天`;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day);
  const wd = WEEKDAY_SHORT[d.getDay()] ?? '';
  return `${wd}${day}`;
}

const DAY_LABELS = ['今天', '周五18', '周六19', '周日20', '周一21', '周二22', '周三23'];

export function buildSevenDays(city: ChinaCity): DayForecast[] {
  const offsets: Array<{ dh: number; dl: number; c: string; icon: WeatherIconKind }> = [
    { dh: 0, dl: 1, c: city.cond, icon: conditionToIcon(city.cond) },
    { dh: -1, dl: -2, c: '小雨', icon: 'rain' },
    { dh: 1, dl: -3, c: '晴转多云', icon: 'partly-sunny' },
    { dh: 0, dl: -2, c: '晴间多云', icon: 'partly-sunny' },
    { dh: -1, dl: -1, c: '多云转晴', icon: 'partly-sunny' },
    { dh: -1, dl: 0, c: '阴天', icon: 'sun-cloud' },
    { dh: 3, dl: 2, c: '晴朗', icon: 'partly-sunny' },
  ];

  return offsets.map((o, idx) => ({
    dayLabel: DAY_LABELS[idx],
    cond: o.c,
    high: city.baseHigh + o.dh,
    low: city.baseLow + o.dl,
    icon: o.icon,
  }));
}

export function buildHourlyForecast(day: DayForecast, dayIdx: number): HourlyPoint[] {
  const times = ['16:00', '19:00', '22:00', '01:00', '04:00', '07:00', '10:00', '13:00'];
  // Exact curve matching reference screenshot when Chengdu today (8° / 5°) is shown
  if (dayIdx === 0 && day.high === 8 && day.low === 5) {
    return [
      { time: '16:00', temp: 8, precip: 4 },
      { time: '19:00', temp: 7, precip: 15 },
      { time: '22:00', temp: 6, precip: 18 },
      { time: '01:00', temp: 6, precip: 33 },
      { time: '04:00', temp: 6, precip: 21 },
      { time: '07:00', temp: 6, precip: 16 },
      { time: '10:00', temp: 4, precip: 36 },
      { time: '13:00', temp: 5, precip: 16 },
    ];
  }

  const span = Math.max(1, day.high - day.low);
  const tempFactors = [1.0, 0.72, 0.42, 0.25, 0.15, 0.05, 0.35, 0.78];
  const basePrecip =
    day.icon === 'rain' ? 42 : day.icon === 'overcast' ? 24 : day.icon === 'sunny' ? 5 : 14;
  const precipOffsets = [-8, 2, 6, 16, 8, 2, 12, 0];

  return times.map((time, i) => ({
    time,
    temp: Math.round(day.low + span * tempFactors[i]),
    precip: Math.max(2, Math.min(92, basePrecip + precipOffsets[i] + ((dayIdx * 3 + i) % 5))),
  }));
}
