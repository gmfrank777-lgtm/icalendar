import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectDueAlarms,
  createSnoozedAlarm,
  getOccurrenceKey,
  shouldReminderFireAt,
} from './alarmScheduler';
import type { ReminderItem } from './widgetLogic';

test('shouldReminderFireAt evaluates once, daily, workday, yearly, and done states accurately', () => {
  const fridayMorning = new Date(2026, 11, 18, 9, 30, 0); // 2026-12-18 (Fri) 09:30
  const saturdayMorning = new Date(2026, 11, 19, 9, 30, 0); // 2026-12-19 (Sat) 09:30

  const onceMatch: ReminderItem = {
    id: '1',
    text: '单次测试',
    status: 'pending',
    repeatMode: 'once',
    time: '09:30',
    date: '2026-12-18',
  };
  assert.equal(shouldReminderFireAt(onceMatch, fridayMorning), true);
  assert.equal(shouldReminderFireAt(onceMatch, saturdayMorning), false);
  assert.equal(shouldReminderFireAt({ ...onceMatch, status: 'done' }, fridayMorning), false);

  const dailyItem: ReminderItem = {
    id: '2',
    text: '每日喝水',
    status: 'pending',
    repeatMode: 'daily',
    time: '09:30',
    date: '2026-12-01',
  };
  assert.equal(shouldReminderFireAt(dailyItem, fridayMorning), true);
  assert.equal(shouldReminderFireAt(dailyItem, saturdayMorning), true);

  const workdayItem: ReminderItem = {
    id: '3',
    text: '工作日站会',
    status: 'pending',
    repeatMode: 'workday',
    time: '09:30',
    date: '2026-12-01',
  };
  assert.equal(shouldReminderFireAt(workdayItem, fridayMorning), true);
  assert.equal(shouldReminderFireAt(workdayItem, saturdayMorning), false);

  const yearlyItem: ReminderItem = {
    id: '4',
    text: '周年纪念',
    status: 'pending',
    repeatMode: 'yearly',
    time: '09:30',
    date: '2024-12-18',
  };
  assert.equal(shouldReminderFireAt(yearlyItem, fridayMorning), true);
  assert.equal(shouldReminderFireAt(yearlyItem, saturdayMorning), false);
});

test('collectDueAlarms deduplicates fired keys within the same minute and triggers snoozes on time', () => {
  const now = new Date(2026, 11, 18, 12, 30, 5);
  const reminders: ReminderItem[] = [
    {
      id: 'r-1',
      text: '午休提醒',
      status: 'pending',
      repeatMode: 'daily',
      time: '12:30',
      date: '2026-12-18',
    },
  ];
  const fired = new Set<string>();

  const first = collectDueAlarms(reminders, [], fired, now);
  assert.equal(first.due.length, 1);
  assert.equal(first.due[0].text, '午休提醒');
  assert.equal(first.due[0].isSnooze, false);

  // Mark fired and check 10 seconds later in same minute — must not re-fire
  fired.add(getOccurrenceKey('r-1', now));
  const second = collectDueAlarms(reminders, [], fired, new Date(2026, 11, 18, 12, 30, 15));
  assert.equal(second.due.length, 0);

  // Snooze for 5 minutes
  const snoozed = createSnoozedAlarm(first.due[0], now.getTime(), 5);
  const beforeSnooze = collectDueAlarms(
    reminders,
    [snoozed],
    fired,
    new Date(now.getTime() + 4 * 60 * 1000)
  );
  assert.equal(beforeSnooze.due.length, 0);
  assert.equal(beforeSnooze.remainingSnoozed.length, 1);

  const atSnooze = collectDueAlarms(
    reminders,
    [snoozed],
    fired,
    new Date(now.getTime() + 5 * 60 * 1000)
  );
  assert.equal(atSnooze.due.length, 1);
  assert.equal(atSnooze.due[0].isSnooze, true);
  assert.equal(atSnooze.remainingSnoozed.length, 0);
});
