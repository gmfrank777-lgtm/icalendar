import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAlmanacInfo,
  getLunarInfo,
  getRelativeDayInfo,
  getSpecialDateInfo,
  getTodayDateParts,
  getYearProgressInfo,
  getZodiacInfo,
  getZodiacInfoForYear,
} from './lunarCalendar';
import {
  getBuiltinHolidaysForYear,
  parseHolidayCnPayload,
} from '../utils/holidayService';

test('getAlmanacInfo respects Lichun year boundary and produces distinct real daily almanac', () => {
  // 2026-01-01 is before Lichun 2026, so year pillar is 乙巳 [蛇] 年
  const jan1 = getAlmanacInfo(new Date(2026, 0, 1));
  assert.equal(jan1.ganZhiYear, '乙巳 [蛇] 年');
  assert.equal(jan1.ganZhiMonthDay, '戊子月 乙亥日');
  assert.equal(jan1.chongsha, '冲蛇 煞西');

  // 2026-12-18 (丙寅日) vs 2026-12-22 (冬至 庚午日) must not cycle a 6-item fake preset
  const dec18 = getAlmanacInfo(new Date(2026, 11, 18));
  const dec22 = getAlmanacInfo(new Date(2026, 11, 22));
  assert.equal(dec18.ganZhiMonthDay, '庚子月 丙寅日');
  assert.equal(dec18.chongsha, '冲猴 煞北');
  assert.equal(dec22.ganZhiMonthDay, '庚子月 庚午日');
  assert.equal(dec22.chongsha, '冲鼠 煞北');
  assert.notEqual(dec18.yi, dec22.yi);
});

test('getSpecialDateInfo resolves real 24 solar terms, lunar festivals, and statutory holidays/workdays', () => {
  // 2026-01-01: 元旦 statutory off-day
  const jan1 = getSpecialDateInfo(new Date(2026, 0, 1));
  assert.equal(jan1?.label, '元旦·休');
  assert.equal(jan1?.holiday, true);

  // 2026-01-04: 元旦 makeup workday (调休补班)
  const jan4 = getSpecialDateInfo(new Date(2026, 0, 4));
  assert.ok(jan4?.label.endsWith('·班'), `Expected makeup workday label, got ${jan4?.label}`);
  assert.equal(jan4?.holiday, false);
  assert.equal(jan4?.workday, true);

  // 2026-02-17: 春节 (2026 Lunar New Year)
  const cny = getSpecialDateInfo(new Date(2026, 1, 17));
  assert.equal(cny?.label, '春节·休');
  assert.equal(cny?.holiday, true);
  assert.equal(getLunarInfo(new Date(2026, 1, 17)).full, '正月初一');

  // 2026-12-22: 冬至 (exact astronomical solar term)
  const solstice2026 = getSpecialDateInfo(new Date(2026, 11, 22));
  assert.equal(solstice2026?.label, '冬至');
  assert.equal(solstice2026?.solarTerm, true);

  // 2024-12-21: 冬至 falls on Dec 21 in 2024 (not hardcoded Dec 22!)
  const solstice2024 = getSpecialDateInfo(new Date(2024, 11, 21));
  assert.equal(solstice2024?.label, '冬至');
  assert.equal(solstice2024?.solarTerm, true);
  assert.equal(getSpecialDateInfo(new Date(2024, 11, 22)), null);

  // 2026-12-31: 冬二九 (computed dynamically from ShuJiu)
  const erjiu = getSpecialDateInfo(new Date(2026, 11, 31));
  assert.equal(erjiu?.label, '冬二九');
});

test('holidayService parses holiday-cn JSON and exposes built-in State Council schedules', () => {
  const builtin2026 = getBuiltinHolidaysForYear(2026);
  assert.ok(Object.keys(builtin2026).length >= 30);
  assert.equal(builtin2026['2026-01-01']?.isOffDay, true);
  assert.equal(builtin2026['2026-01-04']?.isOffDay, false);

  const parsed = parseHolidayCnPayload({
    year: 2028,
    days: [
      { name: '元旦', date: '2028-01-01', isOffDay: true },
      { name: '元旦', date: '2028-01-02', isOffDay: false },
    ],
  });
  assert.ok(parsed);
  assert.equal(parsed['2028-01-01']?.isOffDay, true);
  assert.equal(parsed['2028-01-02']?.isOffDay, false);

  // External holiday map overrides future year cleanly
  const futureOff = getSpecialDateInfo(new Date(2028, 0, 1), parsed);
  assert.equal(futureOff?.label, '元旦·休');
  assert.equal(futureOff?.holiday, true);

  const futureWork = getSpecialDateInfo(new Date(2028, 0, 2), parsed);
  assert.ok(futureWork?.label.endsWith('·班'));
  assert.equal(futureWork?.workday, true);
});

test('getTodayDateParts reflects provided Date accurately', () => {
  assert.deepEqual(getTodayDateParts(new Date(2026, 11, 18)), {
    year: 2026,
    month: 12,
    day: 18,
  });
});

test('getRelativeDayInfo computes accurate day offsets across months, years, and leap days', () => {
  const today = { year: 2026, month: 12, day: 21 };
  assert.deepEqual(getRelativeDayInfo({ year: 2026, month: 12, day: 21 }, today), {
    diffDays: 0,
    label: '今天',
  });
  assert.deepEqual(getRelativeDayInfo({ year: 2026, month: 12, day: 22 }, today), {
    diffDays: 1,
    label: '1天后',
  });
  assert.deepEqual(getRelativeDayInfo({ year: 2027, month: 1, day: 1 }, today), {
    diffDays: 11,
    label: '11天后',
  });
  assert.deepEqual(getRelativeDayInfo({ year: 2026, month: 12, day: 15 }, today), {
    diffDays: -6,
    label: '6天前',
  });
  // Leap year check: 2024-02-28 -> 2024-03-01 is 2 days
  assert.deepEqual(
    getRelativeDayInfo({ year: 2024, month: 3, day: 1 }, { year: 2024, month: 2, day: 28 }),
    { diffDays: 2, label: '2天后' }
  );
});

test('getYearProgressInfo computes accurate day-of-year and Monday-first week-of-year', () => {
  // 2026-12-15 is Day 349, Week 51
  assert.deepEqual(getYearProgressInfo({ year: 2026, month: 12, day: 15 }), {
    dayOfYear: 349,
    weekOfYear: 51,
  });
  // 2026-01-01 (Thu) is Day 1, Week 1; 2026-01-05 (Mon) is Day 5, Week 2
  assert.deepEqual(getYearProgressInfo({ year: 2026, month: 1, day: 1 }), {
    dayOfYear: 1,
    weekOfYear: 1,
  });
  assert.deepEqual(getYearProgressInfo({ year: 2026, month: 1, day: 5 }), {
    dayOfYear: 5,
    weekOfYear: 2,
  });
  // 2024-12-31 (leap year) is Day 366, Week 53
  assert.deepEqual(getYearProgressInfo({ year: 2024, month: 12, day: 31 }), {
    dayOfYear: 366,
    weekOfYear: 53,
  });
});

test('getZodiacInfo resolves accurate Lichun-bounded zodiac keys across years', () => {
  // 2026-12-22 -> 丙午马年
  assert.deepEqual(getZodiacInfo(new Date(2026, 11, 22)), {
    key: 'horse',
    cn: '马',
    ganZhiYear: '丙午',
    blessing: '龙马精神',
  });
  // 2026-01-15 (before Lichun) -> 乙巳蛇年
  assert.equal(getZodiacInfo(new Date(2026, 0, 15)).key, 'snake');
  // 2027-03-01 -> 丁未羊年
  assert.equal(getZodiacInfo(new Date(2027, 2, 1)).key, 'goat');
  // 2024-06-01 -> 甲辰龙年
  assert.equal(getZodiacInfo(new Date(2024, 5, 1)).key, 'dragon');
});

test('getZodiacInfoForYear switches zodiac immediately when crossing calendar years', () => {
  const expected: Array<[number, string, string]> = [
    [2020, 'rat', '庚子'],
    [2021, 'ox', '辛丑'],
    [2022, 'tiger', '壬寅'],
    [2023, 'rabbit', '癸卯'],
    [2024, 'dragon', '甲辰'],
    [2025, 'snake', '乙巳'],
    [2026, 'horse', '丙午'],
    [2027, 'goat', '丁未'],
    [2028, 'monkey', '戊申'],
    [2029, 'rooster', '己酉'],
    [2030, 'dog', '庚戌'],
    [2031, 'pig', '辛亥'],
  ];
  for (const [year, key, gz] of expected) {
    const info = getZodiacInfoForYear(year);
    assert.equal(info.key, key);
    assert.equal(info.ganZhiYear, gz);
  }
});
