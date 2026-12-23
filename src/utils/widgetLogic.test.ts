import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CITIES, buildHourlyForecast, buildSevenDays } from '../data/chinaCities';
import { getAlmanacInfo, getLunarInfo } from '../data/lunarCalendar';
import {
  buildDateNoteTitle,
  clampDateParts,
  countPendingReminders,
  filterCities,
  formatDateString,
  formatReminderBadge,
  formatTimeString,
  formatTrayTooltip,
  getDailyMemo,
  getDaysInMonth,
  getNoteBodySnippet,
  getNotesForDate,
  getNoteTabLabel,
  getRecordedMemoDates,
  hasDailyMemo,
  isReminderExpired,
  normalizeDailyNotes,
  parseIsoDate,
  reconcileExpiredReminders,
  shouldShowReminderDateInput,
  sortRemindersForDisplay,
  stepCalendarMonth,
  stepIsoDate,
  upsertDailyMemo,
  type NoteItem,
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

test('getLunarInfo formats 11th and 12th lunar months as 冬月 and 腊月', () => {
  const dec9 = new Date(2026, 11, 9);
  const info = getLunarInfo(dec9);
  assert.equal(info.short, '冬月');
  assert.equal(info.full, '冬月初一');

  const dec17 = new Date(2026, 11, 17);
  const dec17Info = getLunarInfo(dec17);
  assert.equal(dec17Info.full, '冬月初九');
  assert.equal(dec17Info.short, '初九');

  const jan20 = new Date(2027, 0, 20);
  const jan20Info = getLunarInfo(jan20);
  assert.ok(jan20Info.full.startsWith('腊月'), `Expected 腊月, got ${jan20Info.full}`);
});

test('getAlmanacInfo returns real lunar-typescript GanZhi and almanac for 2026-12-17', () => {
  const info = getAlmanacInfo(new Date(2026, 11, 17));
  assert.equal(info.ganZhiYear, '丙午 [马] 年');
  assert.equal(info.ganZhiMonthDay, '庚子月 乙丑日');
  assert.equal(info.yi, '嫁娶 纳采 订盟 造车器');
  assert.equal(info.ji, '斋醮 伐木 作梁 安葬');
  assert.equal(info.jishen, '天恩 四相 阴德 守日');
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

test('isReminderExpired, sortRemindersForDisplay, and reconcileExpiredReminders move expired reminders to tail', () => {
  const now = new Date(2026, 11, 23, 15, 30, 20); // 2026-12-23 15:30:20
  const reminders: ReminderItem[] = [
    { id: 'old-missed', text: '昨日未响单次', status: 'pending', repeatMode: 'once', time: '09:00', date: '2026-12-22' },
    { id: 'daily-ok', text: '每天打卡', status: 'pending', repeatMode: 'daily', time: '08:30', date: '2025-01-01' },
    { id: 'today-past', text: '今天上午单次', status: 'done', repeatMode: 'once', time: '10:00', date: '2026-12-23' },
    { id: 'today-now-pending', text: '当前分钟待响', status: 'pending', repeatMode: 'once', time: '15:30', date: '2026-12-23' },
    { id: 'today-now-done', text: '当前分钟已关闭', status: 'done', repeatMode: 'once', time: '15:30', date: '2026-12-23' },
    { id: 'future-once', text: '明日会议', status: 'pending', repeatMode: 'once', time: '09:30', date: '2026-12-24' },
    { id: 'snoozed-past', text: '稍后提醒中', status: 'pending', repeatMode: 'once', time: '15:25', date: '2026-12-23' },
  ];

  const activeOverrides = new Set(['snoozed-past']);

  assert.equal(isReminderExpired(reminders[0], now, activeOverrides), true);
  assert.equal(isReminderExpired(reminders[1], now, activeOverrides), false);
  assert.equal(isReminderExpired(reminders[2], now, activeOverrides), true);
  assert.equal(isReminderExpired(reminders[3], now, activeOverrides), false);
  assert.equal(isReminderExpired(reminders[4], now, activeOverrides), true);
  assert.equal(isReminderExpired(reminders[5], now, activeOverrides), false);
  assert.equal(isReminderExpired(reminders[6], now, activeOverrides), false);

  assert.equal(countPendingReminders(reminders, now, activeOverrides), 4);

  const sorted = sortRemindersForDisplay(reminders, now, activeOverrides);
  assert.deepEqual(
    sorted.map((r) => r.id),
    [
      'daily-ok',
      'today-now-pending',
      'future-once',
      'snoozed-past',
      'today-now-done',
      'today-past',
      'old-missed',
    ]
  );

  const firstPass = reconcileExpiredReminders(reminders, now, activeOverrides);
  assert.equal(firstPass.changed, true);
  assert.equal(
    firstPass.reminders.find((r) => r.id === 'old-missed')?.status,
    'done'
  );
  assert.equal(
    firstPass.reminders.find((r) => r.id === 'snoozed-past')?.status,
    'pending'
  );

  // Idempotent on second pass
  const secondPass = reconcileExpiredReminders(firstPass.reminders, now, activeOverrides);
  assert.equal(secondPass.changed, false);
});

test('getNoteTabLabel truncates long titles and falls back on blank', () => {
  assert.equal(getNoteTabLabel('12/17 工作周报草稿'), '12/17 工作');
  assert.equal(getNoteTabLabel('   '), '新笔记');
});

test('date-linked note helpers filter multiple notes per day, format snippets, and build titles', () => {
  const sampleNotes: NoteItem[] = [
    { id: 'n1', title: '普通随记', body: '无日期' },
    { id: 'n2', title: '12/18 事项', body: '上午十点需求评审', date: '2026-12-18' },
    { id: 'n3', title: '12/18 事项2', body: '下班去取快递', date: '2026-12-18' },
    { id: 'n4', title: '12/19 事项', body: '周末聚餐', date: '2026-12-19' },
  ];

  const dec18 = getNotesForDate(sampleNotes, '2026-12-18');
  assert.equal(dec18.length, 2);
  assert.deepEqual(
    dec18.map((n) => n.id),
    ['n2', 'n3']
  );
  assert.equal(getNotesForDate(sampleNotes, '2026-12-20').length, 0);

  assert.equal(getNoteBodySnippet('   \n\t  '), '');
  assert.equal(getNoteBodySnippet('第一行\n  第二行'), '第一行 第二行');
  assert.equal(getNoteBodySnippet('一二三四五六七八九十', 6), '一二三四五六…');

  assert.equal(buildDateNoteTitle('2026-12-18', 0), '12/18 事项');
  assert.equal(buildDateNoteTitle('2026-12-18', 1), '12/18 事项2');
  assert.equal(buildDateNoteTitle('2026-12-18', 2), '12/18 事项3');
});

test('daily memo helpers enforce one memo per day, migrate legacy notes, and step dates cleanly', () => {
  const legacy: NoteItem[] = [
    { id: 'n-default', title: '新笔记', body: '' },
    { id: 'n-undated', title: '项目周报', body: '完成日历联动' },
    { id: 'n-a', title: '12/18 事项', body: '上午评审', date: '2026-12-18' },
    { id: 'n-b', title: '12/18 事项2', body: '下午取快递', date: '2026-12-18' },
    { id: 'n-c', title: '2026-12-20', body: '周末采购', date: '2026-12-20' },
  ];

  const normalized = normalizeDailyNotes(legacy, '2026-12-18');
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].date, '2026-12-20');
  assert.equal(normalized[0].body, '周末采购');
  assert.equal(normalized[1].date, '2026-12-18');
  assert.ok(normalized[1].body.includes('【项目周报】\n完成日历联动'));
  assert.ok(normalized[1].body.includes('上午评审'));
  assert.ok(normalized[1].body.includes('下午取快递'));

  // Idempotent on already normalized memos
  assert.deepEqual(normalizeDailyNotes(normalized, '2026-12-18'), normalized);

  // Upsert & clear behavior
  let memos = upsertDailyMemo([], '2026-12-18', '写代码');
  memos = upsertDailyMemo(memos, '2026-12-19', '   ');
  assert.equal(hasDailyMemo(memos, '2026-12-18'), true);
  assert.equal(hasDailyMemo(memos, '2026-12-19'), false);
  assert.deepEqual(getRecordedMemoDates(memos), ['2026-12-18']);
  assert.equal(getDailyMemo(memos, '2026-12-18')?.body, '写代码');

  memos = upsertDailyMemo(memos, '2026-12-18', '');
  assert.equal(hasDailyMemo(memos, '2026-12-18'), false);
  assert.deepEqual(getRecordedMemoDates(memos), []);

  // Date stepping & parsing
  assert.equal(stepIsoDate('2026-12-31', 1), '2027-01-01');
  assert.equal(stepIsoDate('2026-03-01', -1), '2026-02-28');
  assert.equal(stepIsoDate('2024-03-01', -1), '2024-02-29');
  assert.equal(parseIsoDate('2026-12-18')?.day, 18);
  assert.equal(parseIsoDate('bad'), null);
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

test('formatTrayTooltip formats date, time, and live weather concisely for Windows tray', () => {
  const sampleDate = new Date(2026, 11, 18, 12, 58);
  const withWeather = formatTrayTooltip(sampleDate, '武汉市 · 蔡甸区', {
    currentTemp: 3,
    currentCond: '小雨',
    low: 1,
    high: 4,
  });
  assert.equal(
    withWeather,
    'icalendar\n2026年12月18日 周五 12:58\n武汉市 · 蔡甸区 3°C 小雨 (1°~4°)'
  );
  assert.ok(withWeather.length < 120);

  const loading = formatTrayTooltip(sampleDate, '北京市 · 朝阳区', null);
  assert.equal(loading, 'icalendar\n2026年12月18日 周五 12:58\n北京市 · 朝阳区 天气加载中');
});
