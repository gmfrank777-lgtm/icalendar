import test from 'node:test';
import assert from 'node:assert/strict';
import type { LiveWeatherData } from '../data/chinaCities';
import type { ReminderItem } from './widgetLogic';
import {
  DEFAULT_ASSISTANT_SETTINGS,
  buildWeatherFallbackAdvice,
  detectWeatherTrigger,
  extractWeatherSnapshot,
  getTodayPendingAlarms,
  isWithinQuietHours,
  isWithinWorkHours,
  mergeAssistantSettings,
} from './smartAssistant';

function makeMockWeather(overrides?: Partial<LiveWeatherData>): LiveWeatherData {
  return {
    currentTemp: 14,
    currentCond: '多云',
    currentIcon: 'sun-cloud',
    updatedAt: '08:00',
    source: 'Open-Meteo',
    sevenDays: [
      {
        dayLabel: '今天',
        date: '12/18',
        cond: '多云',
        icon: 'sun-cloud',
        high: 18,
        low: 7,
      },
    ],
    hourlyByDay: [
      [
        { time: '09:00', temp: 14, precip: 10 },
        { time: '10:00', temp: 16, precip: 15 },
      ],
    ],
    ...overrides,
  };
}

test('isWithinQuietHours handles overnight and daytime windows accurately', () => {
  assert.equal(isWithinQuietHours(new Date(2026, 11, 18, 23, 15), '22:30', '07:30'), true);
  assert.equal(isWithinQuietHours(new Date(2026, 11, 18, 6, 45), '22:30', '07:30'), true);
  assert.equal(isWithinQuietHours(new Date(2026, 11, 18, 10, 0), '22:30', '07:30'), false);
  assert.equal(isWithinQuietHours(new Date(2026, 11, 18, 13, 0), '12:30', '13:30'), true);
  assert.equal(isWithinQuietHours(new Date(2026, 11, 18, 13, 30), '12:30', '13:30'), false);
  assert.equal(isWithinQuietHours(new Date(2026, 11, 18, 10, 0), '08:00', '08:00'), false);
});

test('detectWeatherTrigger only fires during non-work hours (before/after work & weekends)', () => {
  const settings = mergeAssistantSettings(DEFAULT_ASSISTANT_SETTINGS);
  const dryWeather = makeMockWeather();
  const snapDry = extractWeatherSnapshot('武汉市 · 武昌区', dryWeather, 1_000_000);

  // Friday 08:30 (before 09:00 work start) -> triggers morning dressing reminder
  const morning = detectWeatherTrigger(
    null,
    snapDry,
    new Date(2026, 11, 18, 8, 30),
    settings,
    null,
    0
  );
  assert.equal(morning?.kind, 'morning');

  // Friday 10:30 (inside 09:00-18:00 work hours) -> suppressed!
  assert.equal(isWithinWorkHours(new Date(2026, 11, 18, 10, 30), '09:00', '18:00'), true);
  const duringWork = detectWeatherTrigger(
    null,
    snapDry,
    new Date(2026, 11, 18, 10, 30),
    settings,
    null,
    0
  );
  assert.equal(duringWork, null);

  // Saturday 10:30 (weekend = non-work hours) -> triggers morning dressing reminder!
  assert.equal(isWithinWorkHours(new Date(2026, 11, 19, 10, 30), '09:00', '18:00'), false);
  const weekendMorning = detectWeatherTrigger(
    null,
    snapDry,
    new Date(2026, 11, 19, 10, 30),
    settings,
    null,
    0
  );
  assert.equal(weekendMorning?.kind, 'morning');

  // Friday 18:15 (after work) with rain -> triggers evening off-work commute reminder
  const rainWeather = makeMockWeather({
    currentCond: '小雨',
    currentIcon: 'rain',
    hourlyByDay: [[{ time: '18:30', temp: 12, precip: 75 }]],
  });
  const snapRain = extractWeatherSnapshot('武汉市 · 武昌区', rainWeather, 5_000_000);
  const evening = detectWeatherTrigger(
    snapDry,
    snapRain,
    new Date(2026, 11, 18, 18, 15),
    settings,
    '2026-12-18',
    0,
    null
  );
  assert.equal(evening?.kind, 'evening');
  assert.ok(evening?.reason.includes('小雨'));

  // Friday 18:30 (after evening already sent) sudden rain transition triggers sudden alert
  const sudden = detectWeatherTrigger(
    snapDry,
    snapRain,
    new Date(2026, 11, 18, 18, 30),
    settings,
    '2026-12-18',
    0,
    '2026-12-18'
  );
  assert.equal(sudden?.kind, 'sudden');

  // Friday 14:00 (work hours) sudden rain is suppressed to avoid work interruption
  const workSudden = detectWeatherTrigger(
    snapDry,
    snapRain,
    new Date(2026, 11, 18, 14, 0),
    settings,
    '2026-12-18',
    0,
    null
  );
  assert.equal(workSudden, null);

  const advice = buildWeatherFallbackAdvice('武汉市 · 武昌区', rainWeather);
  assert.ok(advice.includes('武昌区'));
  assert.ok(advice.includes('带伞'));
  assert.ok(advice.includes('温差'));
});

test('mergeAssistantSettings safely ignores legacy LLM fields and preserves valid settings', () => {
  const merged = mergeAssistantSettings({
    waterIntervalMin: 45,
    workStart: '09:30',
    quietStart: '23:00',
    ...({ llmMode: 'local_qwen', customEndpoint: 'http://127.0.0.1:11434/v1' } as Record<
      string,
      unknown
    >),
  });
  assert.equal(merged.waterIntervalMin, 45);
  assert.equal(merged.workStart, '09:30');
  assert.equal(merged.quietStart, '23:00');
  assert.equal('llmMode' in merged, false);
});

test('getTodayPendingAlarms filters only pending reminders applicable today', () => {
  const friday = new Date(2026, 11, 18, 8, 0);
  const reminders: ReminderItem[] = [
    { id: '1', text: '站会', status: 'pending', repeatMode: 'workday', time: '09:30', date: '2026-12-01' },
    { id: '2', text: '已关闭', status: 'done', repeatMode: 'daily', time: '08:00', date: '2026-12-01' },
    { id: '3', text: '今日单次', status: 'pending', repeatMode: 'once', time: '14:00', date: '2026-12-18' },
    { id: '4', text: '明日单次', status: 'pending', repeatMode: 'once', time: '15:00', date: '2026-12-19' },
  ];

  const list = getTodayPendingAlarms(reminders, friday);
  assert.deepEqual(list, [
    { time: '09:30', text: '站会' },
    { time: '14:00', text: '今日单次' },
  ]);
});
