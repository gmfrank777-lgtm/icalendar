import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CITIES, buildHourlyForecast, buildSevenDays } from '../data/chinaCities';
import { getAlmanacInfo, getLunarInfo } from '../data/lunarCalendar';
import {
  clampDateParts,
  countPendingReminders,
  filterCities,
  formatDateString,
  formatReminderBadge,
  formatTimeString,
  getDaysInMonth,
  getNoteTabLabel,
  shouldShowReminderDateInput,
  stepCalendarMonth,
  type ReminderItem,
} from './widgetLogic';

test('filterCities matches Chinese city names, provinces, and pinyin', () => {
  const byChinese = filterCities(ALL_CITIES, '苏州');
  assert.ok(byChinese.some((c) => c.label === '苏州市 · 姑苏区'));

  const byPinyin = filterCities(ALL_CITIES, 'cd');
  assert.ok(byPinyin.some((c) => c.label === '成都市 · 武侯区'));

  const byEmpty = filterCities(ALL_CITIES, '   ');
  assert.equal(byEmpty.length, 0);
});

test('buildSevenDays and buildHourlyForecast produce expected default Chengdu forecast', () => {
  const chengdu = ALL_CITIES[0];
  const days = buildSevenDays(chengdu);
  assert.equal(days.length, 7);
  assert.equal(days[0].dayLabel, '今天');
  assert.equal(days[0].high, 8);
  assert.equal(days[0].low, 5);

  const hourly = buildHourlyForecast(days[0], 0);
  assert.equal(hourly.length, 8);
  assert.equal(hourly[0].time, '16:00');
  assert.equal(hourly[0].temp, 8);
  assert.equal(hourly[0].precip, 4);
});

test('getLunarInfo formats eleventh lunar month without corrupting 十一月 to 十正月', () => {
  const dec9 = new Date(2026, 11, 9);
  const info = getLunarInfo(dec9);
  assert.ok(!info.short.includes('十正'), `Unexpected lunar label: ${info.short}`);
  assert.ok(!info.full.includes('十正'), `Unexpected lunar full label: ${info.full}`);

  const dec17 = new Date(2026, 11, 17);
  const dec17Info = getLunarInfo(dec17);
  assert.equal(dec17Info.full, '十一月初九');
  assert.equal(dec17Info.short, '初九');
});

test('getAlmanacInfo returns exact reference GanZhi and almanac for 2026-12-17', () => {
  const info = getAlmanacInfo(new Date(2026, 11, 17));
  assert.equal(info.ganZhiYear, '丙午 [马] 年');
  assert.equal(info.ganZhiMonthDay, '庚子月 乙丑日');
  assert.equal(info.yi, '嫁娶 纳采 祭祀 祈福');
  assert.equal(info.ji, '斋醮 伐木 作梁 安葬');
  assert.equal(info.jishen, '天德合 母仓 阳德');
  assert.equal(info.chongsha, '冲羊 煞东');
});

test('stepCalendarMonth wraps years and clamps within 2024-2028', () => {
  assert.deepEqual(stepCalendarMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(stepCalendarMonth(2026, 1, -1), { year: 2025, month: 12 });
  assert.deepEqual(stepCalendarMonth(2024, 1, -1), { year: 2024, month: 1 });
  assert.deepEqual(stepCalendarMonth(2028, 12, 1), { year: 2028, month: 12 });
});

test('shouldShowReminderDateInput is true only for once mode', () => {
  assert.equal(shouldShowReminderDateInput('once'), true);
  assert.equal(shouldShowReminderDateInput('daily'), false);
  assert.equal(shouldShowReminderDateInput('workday'), false);
  assert.equal(shouldShowReminderDateInput('yearly'), false);
});

test('formatReminderBadge and countPendingReminders behave accurately', () => {
  assert.deepEqual(
    formatReminderBadge({ repeatMode: 'daily', date: '2026-12-17', time: '08:30' }),
    { label: '每天 08:30', isPeriodic: true }
  );
  assert.deepEqual(
    formatReminderBadge({ repeatMode: 'once', date: '2026-12-21', time: '09:00' }),
    { label: '12/21 09:00', isPeriodic: false }
  );
  assert.deepEqual(
    formatReminderBadge({ repeatMode: 'workday', date: '2026-12-17', time: '09:30' }),
    { label: '工作日 09:30', isPeriodic: true }
  );
  assert.deepEqual(
    formatReminderBadge({ repeatMode: 'yearly', date: '2026-05-20', time: '10:00' }),
    { label: '每年 10:00', isPeriodic: true }
  );

  const list: ReminderItem[] = [
    { id: '1', text: 'A', status: 'pending', repeatMode: 'daily', time: '08:00', date: '2026-12-17' },
    { id: '2', text: 'B', status: 'done', repeatMode: 'once', time: '09:00', date: '2026-12-17' },
  ];
  assert.equal(countPendingReminders(list), 1);
});

test('getNoteTabLabel truncates long titles and falls back on blank', () => {
  assert.equal(getNoteTabLabel('12/17 工作周报草稿'), '12/17 工作');
  assert.equal(getNoteTabLabel('   '), '新笔记');
});

test('getDaysInMonth and clampDateParts handle leap years and month lengths', () => {
  assert.equal(getDaysInMonth(2024, 2), 29);
  assert.equal(getDaysInMonth(2026, 2), 28);
  assert.equal(getDaysInMonth(2028, 2), 29);
  assert.equal(getDaysInMonth(2026, 4), 30);
  assert.equal(getDaysInMonth(2026, 12), 31);

  assert.deepEqual(clampDateParts(2026, 2, 31), { year: 2026, month: 2, day: 28 });
  assert.deepEqual(clampDateParts(2028, 2, 31), { year: 2028, month: 2, day: 29 });
  assert.deepEqual(clampDateParts(2026, 4, 31), { year: 2026, month: 4, day: 30 });

  assert.equal(formatDateString(2026, 2, 31), '2026-02-28');
  assert.equal(formatTimeString(8, 30), '08:30');
  assert.equal(formatTimeString(18, 0), '18:00');
});
