import { HolidayUtil, Solar } from 'lunar-typescript';
import type { StatutoryHolidayEntry } from '../utils/holidayService';

export const WEEKDAY_NAMES = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

export interface RelativeDayInfo {
  diffDays: number;
  label: string;
}

export interface YearProgressInfo {
  dayOfYear: number;
  weekOfYear: number;
}

export function getTodayDateParts(now = new Date()): DateParts {
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

export function getRelativeDayInfo(target: DateParts, today: DateParts): RelativeDayInfo {
  const targetUtc = Date.UTC(target.year, target.month - 1, target.day);
  const todayUtc = Date.UTC(today.year, today.month - 1, today.day);
  const diffDays = Math.round((targetUtc - todayUtc) / 86_400_000);

  if (diffDays === 0) {
    return { diffDays: 0, label: '今天' };
  }
  if (diffDays > 0) {
    return { diffDays, label: `${diffDays}天后` };
  }
  return { diffDays, label: `${Math.abs(diffDays)}天前` };
}

export function getYearProgressInfo(date: DateParts): YearProgressInfo {
  const startOfYearUtc = Date.UTC(date.year, 0, 1);
  const currentUtc = Date.UTC(date.year, date.month - 1, date.day);
  const dayOfYear = Math.round((currentUtc - startOfYearUtc) / 86_400_000) + 1;

  // Monday-first week index within the calendar year
  const jan1DowMonFirst = (new Date(startOfYearUtc).getUTCDay() + 6) % 7;
  const weekOfYear = Math.floor((dayOfYear - 1 + jan1DowMonFirst) / 7) + 1;

  return { dayOfYear, weekOfYear };
}

export interface SpecialDateInfo {
  label: string;
  tag: string;
  holiday?: boolean;
  workday?: boolean;
  solarTerm?: boolean;
}

export interface LunarInfo {
  full: string;
  short: string;
}

export interface AlmanacInfo {
  ganZhiYear: string;
  ganZhiMonthDay: string;
  yi: string;
  ji: string;
  jishen: string;
  chongsha: string;
}

export type ZodiacKey =
  | 'rat'
  | 'ox'
  | 'tiger'
  | 'rabbit'
  | 'dragon'
  | 'snake'
  | 'horse'
  | 'goat'
  | 'monkey'
  | 'rooster'
  | 'dog'
  | 'pig';

export interface ZodiacInfo {
  key: ZodiacKey;
  cn: string;
  ganZhiYear: string;
  blessing: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIsoDateKey(dateObj: Date): string {
  return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
}

function formatLunarMonthCn(rawMonthCn: string): string {
  // lunar-typescript returns e.g. '正', '二', ..., '十', '冬', '腊', '闰六', '闰冬'
  const isLeap = rawMonthCn.startsWith('闰');
  const base = isLeap ? rawMonthCn.slice(1) : rawMonthCn;
  let normalized: string;
  if (base === '正') {
    normalized = '正月';
  } else if (base === '冬') {
    normalized = '冬月';
  } else if (base === '腊') {
    normalized = '腊月';
  } else {
    normalized = `${base}月`;
  }
  return isLeap ? `闰${normalized}` : normalized;
}

export function getLunarInfo(dateObj: Date): LunarInfo {
  const solar = Solar.fromYmd(
    dateObj.getFullYear(),
    dateObj.getMonth() + 1,
    dateObj.getDate()
  );
  const lunar = solar.getLunar();
  const monthCn = formatLunarMonthCn(lunar.getMonthInChinese());
  const dayCn = lunar.getDayInChinese();
  return {
    full: `${monthCn}${dayCn}`,
    short: dayCn === '初一' ? monthCn : dayCn,
  };
}

export function getAlmanacInfo(dateObj: Date): AlmanacInfo {
  const solar = Solar.fromYmd(
    dateObj.getFullYear(),
    dateObj.getMonth() + 1,
    dateObj.getDate()
  );
  const lunar = solar.getLunar();

  // Traditional almanac uses Lichun-bounded year & solar-term-bounded month pillars
  const gzYear = lunar.getYearInGanZhiByLiChun();
  const zodiac = lunar.getYearShengXiaoByLiChun();
  const gzMonth = lunar.getMonthInGanZhiExact();
  const gzDay = lunar.getDayInGanZhi();

  const yiList = lunar.getDayYi();
  const jiList = lunar.getDayJi();
  const jishenList = lunar.getDayJiShen();

  const chongShengXiao = lunar.getDayChongShengXiao();
  const sha = lunar.getDaySha();

  return {
    ganZhiYear: `${gzYear} [${zodiac}] 年`,
    ganZhiMonthDay: `${gzMonth}月 ${gzDay}日`,
    yi: yiList.length > 0 ? yiList.slice(0, 4).join(' ') : '诸事不宜',
    ji: jiList.length > 0 ? jiList.slice(0, 4).join(' ') : '无',
    jishen: jishenList.length > 0 ? jishenList.slice(0, 4).join(' ') : '无',
    chongsha: `冲${chongShengXiao} 煞${sha}`,
  };
}

const ZODIAC_META_BY_CN: Record<string, { key: ZodiacKey; blessing: string }> = {
  鼠: { key: 'rat', blessing: '灵鼠纳福' },
  牛: { key: 'ox', blessing: '牛气冲天' },
  虎: { key: 'tiger', blessing: '如虎添翼' },
  兔: { key: 'rabbit', blessing: '前兔似锦' },
  龙: { key: 'dragon', blessing: '龙腾万里' },
  蛇: { key: 'snake', blessing: '灵蛇献瑞' },
  马: { key: 'horse', blessing: '龙马精神' },
  羊: { key: 'goat', blessing: '三阳开泰' },
  猴: { key: 'monkey', blessing: '灵猴献宝' },
  鸡: { key: 'rooster', blessing: '闻鸡起舞' },
  狗: { key: 'dog', blessing: '旺福临门' },
  猪: { key: 'pig', blessing: '诸事顺遂' },
};

export function getZodiacInfo(dateObj: Date): ZodiacInfo {
  const solar = Solar.fromYmd(
    dateObj.getFullYear(),
    dateObj.getMonth() + 1,
    dateObj.getDate()
  );
  const lunar = solar.getLunar();
  const gzYear = lunar.getYearInGanZhiByLiChun();
  const cn = lunar.getYearShengXiaoByLiChun();
  const meta = ZODIAC_META_BY_CN[cn] ?? { key: 'horse' as ZodiacKey, blessing: '岁岁平安' };
  return {
    key: meta.key,
    cn,
    ganZhiYear: gzYear,
    blessing: meta.blessing,
  };
}

export function getZodiacInfoForYear(year: number): ZodiacInfo {
  // Mid-year (June 1) always falls unambiguously within that calendar year's zodiac
  return getZodiacInfo(new Date(year, 5, 1));
}

const MAJOR_SOLAR_FESTIVALS: Record<string, { short: string; full: string }> = {
  元旦节: { short: '元旦', full: '元旦' },
  情人节: { short: '情人节', full: '情人节' },
  妇女节: { short: '妇女节', full: '妇女节' },
  植树节: { short: '植树节', full: '植树节' },
  劳动节: { short: '劳动', full: '劳动节' },
  青年节: { short: '青年节', full: '青年节' },
  儿童节: { short: '儿童节', full: '儿童节' },
  建党节: { short: '建党节', full: '建党节' },
  建军节: { short: '建军节', full: '建军节' },
  教师节: { short: '教师节', full: '教师节' },
  国庆节: { short: '国庆', full: '国庆节' },
  圣诞节: { short: '圣诞节', full: '圣诞节' },
};

const MAJOR_LUNAR_FESTIVALS: Record<string, { short: string; full: string }> = {
  春节: { short: '春节', full: '春节' },
  元宵节: { short: '元宵', full: '元宵节' },
  龙头节: { short: '龙抬头', full: '龙抬头' },
  端午节: { short: '端午', full: '端午节' },
  七夕节: { short: '七夕', full: '七夕节' },
  中元节: { short: '中元', full: '中元节' },
  中秋节: { short: '中秋', full: '中秋节' },
  重阳节: { short: '重阳', full: '重阳节' },
  腊八节: { short: '腊八', full: '腊八节' },
  除夕: { short: '除夕', full: '除夕' },
};

function shortenHolidayTitle(name: string): string {
  return name.replace(/节$/, '').slice(0, 2);
}

/**
 * Computes real special date metadata (State Council statutory holidays & makeup workdays,
 * 24 solar terms, traditional lunar/solar festivals, and ShuJiu) for any Gregorian date.
 */
export function getSpecialDateInfo(
  dateObj: Date,
  externalHolidays?: Record<string, StatutoryHolidayEntry>
): SpecialDateInfo | null {
  const y = dateObj.getFullYear();
  const m = dateObj.getMonth() + 1;
  const d = dateObj.getDate();
  const isoKey = toIsoDateKey(dateObj);

  const solar = Solar.fromYmd(y, m, d);
  const lunar = solar.getLunar();
  const lunarShort = getLunarInfo(dateObj).short;

  const jieQi = lunar.getJieQi(); // exact 24 solar term name, or ''
  const lunarFestRaw = lunar.getFestivals()[0] ?? '';
  const solarFestRaw = solar.getFestivals()[0] ?? '';
  const lunarFest = MAJOR_LUNAR_FESTIVALS[lunarFestRaw];
  const solarFest = MAJOR_SOLAR_FESTIVALS[solarFestRaw];
  const isChristmasEve = m === 12 && d === 24;

  // Determine statutory holiday entry (prefer synced holiday-cn map, fallback to built-in HolidayUtil)
  let statutory: StatutoryHolidayEntry | null = null;
  if (externalHolidays && isoKey in externalHolidays) {
    statutory = externalHolidays[isoKey];
  } else {
    const builtin = HolidayUtil.getHoliday(y, m, d);
    if (builtin) {
      statutory = {
        date: isoKey,
        name: builtin.getName(),
        isOffDay: !builtin.isWork(),
      };
    }
  }

  // Primary festival / solar term name on this exact day
  const exactFestShort =
    lunarFest?.short ??
    (jieQi === '清明' ? '清明' : undefined) ??
    solarFest?.short ??
    (jieQi || undefined);
  const exactFestFull =
    lunarFest?.full ??
    (jieQi === '清明' ? '清明节' : undefined) ??
    solarFest?.full ??
    (jieQi || (isChristmasEve ? '平安夜' : undefined));

  if (statutory) {
    if (statutory.isOffDay) {
      // On the primary festival day (e.g. 元旦, 春节, 清明, 劳动, 端午, 中秋, 国庆), show "节日·休"
      const isHolidayDay =
        Boolean(exactFestShort) &&
        (statutory.name.includes(exactFestShort!) ||
          exactFestShort === '除夕' ||
          exactFestShort === '中秋' ||
          exactFestShort === '国庆');
      const shortPrefix = isHolidayDay
        ? exactFestShort!
        : exactFestShort && exactFestShort.length <= 2
          ? exactFestShort
          : lunarShort.slice(0, 2);
      const tag =
        exactFestFull && isHolidayDay
          ? exactFestFull
          : `${shortenHolidayTitle(statutory.name)}假期`;
      return {
        label: `${shortPrefix}·休`,
        tag,
        holiday: true,
        solarTerm: Boolean(jieQi),
      };
    }

    // Statutory adjusted makeup workday (调休补班)
    const shortPrefix = exactFestShort && exactFestShort.length <= 2
      ? exactFestShort
      : lunarShort.slice(0, 2);
    return {
      label: `${shortPrefix}·班`,
      tag: `${shortenHolidayTitle(statutory.name)}调休补班`,
      holiday: false,
      workday: true,
      solarTerm: Boolean(jieQi),
    };
  }

  if (jieQi) {
    return {
      label: jieQi,
      tag: jieQi,
      holiday: false,
      solarTerm: true,
    };
  }

  if (lunarFest) {
    return {
      label: lunarFest.short,
      tag: lunarFest.full,
      holiday: false,
    };
  }

  if (solarFest) {
    return {
      label: solarFest.short,
      tag: solarFest.full,
      holiday: false,
    };
  }

  if (isChristmasEve) {
    return {
      label: '平安夜',
      tag: '平安夜',
      holiday: false,
    };
  }

  // First day of ShuJiu periods (二九..九九; 一九 day 1 is already 冬至)
  const shuJiu = lunar.getShuJiu();
  if (shuJiu && shuJiu.getIndex() === 1 && shuJiu.getName() !== '一九') {
    const label = `冬${shuJiu.getName()}`;
    return {
      label,
      tag: label,
      holiday: false,
    };
  }

  return null;
}
