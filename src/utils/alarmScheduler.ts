import { formatDateString, formatTimeString, type ReminderItem } from './widgetLogic';

export interface ActiveAlarm {
  key: string;
  reminderId: string;
  text: string;
  time: string;
  repeatMode: ReminderItem['repeatMode'];
  isSnooze: boolean;
}

export interface SnoozedAlarm {
  key: string;
  reminderId: string;
  text: string;
  repeatMode: ReminderItem['repeatMode'];
  triggerAtMs: number;
}

export function getOccurrenceKey(reminderId: string, now: Date): string {
  const dateStr = formatDateString(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const timeStr = formatTimeString(now.getHours(), now.getMinutes());
  return `${reminderId}@${dateStr} ${timeStr}`;
}

export function shouldReminderFireAt(item: ReminderItem, now: Date): boolean {
  if (item.status !== 'pending') return false;

  const currentTime = formatTimeString(now.getHours(), now.getMinutes());
  if (item.time !== currentTime) return false;

  const currentDate = formatDateString(now.getFullYear(), now.getMonth() + 1, now.getDate());
  if (item.repeatMode === 'once') {
    return item.date === currentDate;
  }

  if (item.repeatMode === 'daily') {
    return true;
  }

  if (item.repeatMode === 'workday') {
    const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon..5=Fri, 6=Sat
    return dayOfWeek >= 1 && dayOfWeek <= 5;
  }

  if (item.repeatMode === 'yearly') {
    // Compare MM-DD portion of YYYY-MM-DD
    const itemMonthDay = item.date.length >= 10 ? item.date.slice(5, 10) : '';
    const currentMonthDay = currentDate.slice(5, 10);
    return itemMonthDay !== '' && itemMonthDay === currentMonthDay;
  }

  return false;
}

export function collectDueAlarms(
  reminders: ReminderItem[],
  snoozed: SnoozedAlarm[],
  firedKeys: ReadonlySet<string>,
  now: Date
): { due: ActiveAlarm[]; remainingSnoozed: SnoozedAlarm[] } {
  const due: ActiveAlarm[] = [];
  const nowMs = now.getTime();
  const timeStr = formatTimeString(now.getHours(), now.getMinutes());

  for (const item of reminders) {
    if (!shouldReminderFireAt(item, now)) continue;
    const key = getOccurrenceKey(item.id, now);
    if (firedKeys.has(key)) continue;
    due.push({
      key,
      reminderId: item.id,
      text: item.text,
      time: item.time,
      repeatMode: item.repeatMode,
      isSnooze: false,
    });
  }

  const remainingSnoozed: SnoozedAlarm[] = [];
  for (const sn of snoozed) {
    if (nowMs >= sn.triggerAtMs) {
      if (!firedKeys.has(sn.key)) {
        due.push({
          key: sn.key,
          reminderId: sn.reminderId,
          text: sn.text,
          time: timeStr,
          repeatMode: sn.repeatMode,
          isSnooze: true,
        });
      }
    } else {
      remainingSnoozed.push(sn);
    }
  }

  return { due, remainingSnoozed };
}

export function createSnoozedAlarm(alarm: ActiveAlarm, nowMs = Date.now(), delayMinutes = 5): SnoozedAlarm {
  const triggerAtMs = nowMs + delayMinutes * 60 * 1000;
  return {
    key: `snooze:${alarm.reminderId}@${triggerAtMs}`,
    reminderId: alarm.reminderId,
    text: alarm.text,
    repeatMode: alarm.repeatMode,
    triggerAtMs,
  };
}
