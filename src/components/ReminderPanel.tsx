import { useEffect, useMemo, useRef, useState } from 'react';
import { AlarmClock, Trash2 } from 'lucide-react';
import {
  clampDateParts,
  countPendingReminders,
  formatDateString,
  formatReminderBadge,
  formatTimeString,
  getDaysInMonth,
  pad2,
  shouldShowReminderDateInput,
  type ReminderItem,
  type RepeatMode,
} from '../utils/widgetLogic';
import { CustomSelect, type SelectOption } from './CustomSelect';
import {
  loadRemoteDesktopState,
  saveRemindersToDesktop,
} from '../utils/desktopBridge';

export type { ReminderItem, RepeatMode };

const STORAGE_KEY = 'desktop_widget_reminders_v1';

const INITIAL_REMINDERS: ReminderItem[] = [
  {
    id: 'r-1',
    text: '起身喝温水，活动颈椎 5 分钟',
    status: 'pending',
    repeatMode: 'daily',
    time: '16:30',
    date: '2026-12-17',
  },
  {
    id: 'r-2',
    text: '晨间天气播报与日程确认',
    status: 'pending',
    repeatMode: 'daily',
    time: '08:30',
    date: '2026-12-17',
  },
  {
    id: 'r-3',
    text: '冬至前检查客厅暖气滤网与加湿器',
    status: 'pending',
    repeatMode: 'once',
    time: '09:00',
    date: '2026-12-21',
  },
  {
    id: 'r-4',
    text: '预订元旦 1 月 1 日回成都高铁票',
    status: 'done',
    repeatMode: 'once',
    time: '18:00',
    date: '2026-12-17',
  },
];

const REPEAT_OPTIONS: SelectOption[] = [
  { value: 'once', label: '单次提醒' },
  { value: 'daily', label: '每天重复' },
  { value: 'workday', label: '工作日（周一至周五）' },
  { value: 'yearly', label: '每年重复（生日/纪念日）' },
];

const YEAR_OPTIONS: SelectOption[] = [2024, 2025, 2026, 2027, 2028].map((y) => ({
  value: String(y),
  label: `${y}年`,
}));

const MONTH_OPTIONS: SelectOption[] = Array.from({ length: 12 }, (_, idx) => ({
  value: String(idx + 1),
  label: `${idx + 1}月`,
}));

const HOUR_OPTIONS: SelectOption[] = Array.from({ length: 24 }, (_, h) => ({
  value: String(h),
  label: pad2(h),
}));

const MINUTE_OPTIONS: SelectOption[] = Array.from({ length: 60 }, (_, m) => ({
  value: String(m),
  label: pad2(m),
}));

const QUICK_TIMES: Array<{ label: string; hour: number; minute: number }> = [
  { label: '08:30', hour: 8, minute: 30 },
  { label: '18:00', hour: 18, minute: 0 },
];

export function ReminderPanel() {
  const [reminders, setReminders] = useState<ReminderItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_REMINDERS;
  });

  const [popoverOpen, setPopoverOpen] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [formError, setFormError] = useState('');
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('daily');
  const [alarmYear, setAlarmYear] = useState(2026);
  const [alarmMonth, setAlarmMonth] = useState(12);
  const [alarmDay, setAlarmDay] = useState(17);
  const [alarmHour, setAlarmHour] = useState(8);
  const [alarmMinute, setAlarmMinute] = useState(30);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const didHydrateRef = useRef(false);

  const dayOptions = useMemo<SelectOption[]>(() => {
    const count = getDaysInMonth(alarmYear, alarmMonth);
    return Array.from({ length: count }, (_, idx) => ({
      value: String(idx + 1),
      label: `${idx + 1}日`,
    }));
  }, [alarmYear, alarmMonth]);

  useEffect(() => {
    let active = true;
    loadRemoteDesktopState().then((remote) => {
      if (!active) return;
      if (remote?.reminders) {
        setReminders(remote.reminders);
      }
      didHydrateRef.current = true;
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
    } catch {
      // ignore storage errors
    }
    if (didHydrateRef.current) {
      void saveRemindersToDesktop(reminders);
    }
  }, [reminders]);

  useEffect(() => {
    if (!popoverOpen) return;
    setFormError('');
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 20);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [popoverOpen]);

  const pendingCount = countPendingReminders(reminders);

  const handleYearChange = (val: string) => {
    const next = clampDateParts(Number(val), alarmMonth, alarmDay);
    setAlarmYear(next.year);
    setAlarmMonth(next.month);
    setAlarmDay(next.day);
  };

  const handleMonthChange = (val: string) => {
    const next = clampDateParts(alarmYear, Number(val), alarmDay);
    setAlarmYear(next.year);
    setAlarmMonth(next.month);
    setAlarmDay(next.day);
  };

  const toggleStatus = (id: string) => {
    setReminders((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: item.status === 'pending' ? 'done' : 'pending' }
          : item
      )
    );
  };

  const deleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = textInput.trim();
    if (!val) {
      setFormError('请输入闹钟提醒内容');
      textareaRef.current?.focus();
      return;
    }
    const newItem: ReminderItem = {
      id: `r-${Date.now()}`,
      text: val,
      status: 'pending',
      repeatMode,
      time: formatTimeString(alarmHour, alarmMinute),
      date: formatDateString(alarmYear, alarmMonth, alarmDay),
    };
    setReminders((prev) => [newItem, ...prev]);
    setTextInput('');
    setFormError('');
    setPopoverOpen(false);
  };

  const showDatePicker = shouldShowReminderDateInput(repeatMode);

  return (
    <section
      id="panel-reminder"
      role="tabpanel"
      aria-labelledby="tab-reminder"
      className="relative flex-1 min-h-0 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-sm"
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-1.5">
          <AlarmClock className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
          <h2 className="font-title text-title-md text-light-on-surface">闹钟提醒</h2>
          <span aria-hidden="true" className="text-light-outline-variant">·</span>
          <span className="font-body text-body-sm text-light-secondary tabular-nums">
            {pendingCount} 项待提醒
          </span>
        </div>
        <button
          type="button"
          id="open-alarm-popover-btn"
          aria-haspopup="dialog"
          aria-expanded={popoverOpen}
          aria-controls="alarm-popover"
          onClick={() => setPopoverOpen((prev) => !prev)}
          className="px-gutter-sm py-1 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary whitespace-nowrap shrink-0"
        >
          + 添加闹钟
        </button>
      </div>

      {/* Centered Add Alarm Dialog */}
      {popoverOpen && (
        <div
          id="alarm-popover"
          role="dialog"
          aria-label="添加闹钟提醒"
          onClick={() => setPopoverOpen(false)}
          className="absolute inset-0 z-30 flex items-center justify-center bg-light-on-surface/20 p-gutter-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[348px] max-w-full rounded-md border border-light-outline-variant/60 bg-light-surface-container-lowest shadow-md p-gutter-md"
          >
            <form onSubmit={handleSubmit} className="flex flex-col gap-2">
              <textarea
                ref={textareaRef}
                rows={2}
                value={textInput}
                onChange={(e) => {
                  setTextInput(e.target.value);
                  if (formError) setFormError('');
                }}
                aria-label="闹钟提醒内容"
                aria-invalid={Boolean(formError)}
                placeholder="输入闹钟提醒内容..."
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-1.5 text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:bg-light-surface-container-lowest focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary resize-none"
              />
              {formError && (
                <p role="alert" className="font-body text-body-sm text-light-error">
                  {formError}
                </p>
              )}

              {/* Aligned Cycle / Date / Time Form */}
              <div className="flex flex-col gap-1.5">
                {/* 周期 */}
                <div className="flex items-center gap-2">
                  <span className="w-8 shrink-0 font-label text-body-sm text-light-on-surface-variant">
                    周期
                  </span>
                  <CustomSelect
                    value={repeatMode}
                    options={REPEAT_OPTIONS}
                    onChange={(v) => setRepeatMode(v as RepeatMode)}
                    ariaLabel="重复周期"
                    direction="down"
                    maxHeightClass="max-h-36"
                    className="flex-1 min-w-0"
                  />
                </div>

                {/* 日期 (仅单次提醒显示 年/月/日 三段下拉) */}
                {showDatePicker && (
                  <div className="flex items-center gap-2">
                    <span className="w-8 shrink-0 font-label text-body-sm text-light-on-surface-variant">
                      日期
                    </span>
                    <div className="flex-1 min-w-0 grid grid-cols-12 gap-1.5">
                      <CustomSelect
                        value={String(alarmYear)}
                        options={YEAR_OPTIONS}
                        onChange={handleYearChange}
                        ariaLabel="选择提醒年份"
                        direction="down"
                        maxHeightClass="max-h-28"
                        className="col-span-5"
                        buttonClassName="tabular-nums px-1.5"
                        optionClassName="tabular-nums"
                      />
                      <CustomSelect
                        value={String(alarmMonth)}
                        options={MONTH_OPTIONS}
                        onChange={handleMonthChange}
                        ariaLabel="选择提醒月份"
                        direction="down"
                        maxHeightClass="max-h-28"
                        className="col-span-3"
                        buttonClassName="tabular-nums px-1.5"
                        optionClassName="tabular-nums"
                      />
                      <CustomSelect
                        value={String(alarmDay)}
                        options={dayOptions}
                        onChange={(v) => setAlarmDay(Number(v))}
                        ariaLabel="选择提醒日期"
                        direction="down"
                        maxHeightClass="max-h-28"
                        align="right"
                        className="col-span-4"
                        buttonClassName="tabular-nums px-1.5"
                        optionClassName="tabular-nums"
                      />
                    </div>
                  </div>
                )}

                {/* 时间 (等宽 时 : 分 向上展开下拉 + 08:30 / 18:00 快捷点选) */}
                <div className="flex items-center gap-2">
                  <span className="w-8 shrink-0 font-label text-body-sm text-light-on-surface-variant">
                    时间
                  </span>
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <CustomSelect
                        value={String(alarmHour)}
                        options={HOUR_OPTIONS}
                        onChange={(v) => setAlarmHour(Number(v))}
                        ariaLabel="选择提醒小时"
                        direction="up"
                        maxHeightClass="max-h-36"
                        className="w-16"
                        buttonClassName="font-mono tabular-nums px-2"
                        optionClassName="font-mono tabular-nums text-center"
                      />
                      <span
                        aria-hidden="true"
                        className="font-mono text-body-md font-semibold text-light-on-surface-variant"
                      >
                        :
                      </span>
                      <CustomSelect
                        value={String(alarmMinute)}
                        options={MINUTE_OPTIONS}
                        onChange={(v) => setAlarmMinute(Number(v))}
                        ariaLabel="选择提醒分钟"
                        direction="up"
                        maxHeightClass="max-h-36"
                        className="w-16"
                        buttonClassName="font-mono tabular-nums px-2"
                        optionClassName="font-mono tabular-nums text-center"
                      />
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {QUICK_TIMES.map((preset) => {
                        const isActive =
                          alarmHour === preset.hour && alarmMinute === preset.minute;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setAlarmHour(preset.hour);
                              setAlarmMinute(preset.minute);
                            }}
                            className={`px-1.5 py-1 rounded font-mono text-body-sm tabular-nums whitespace-nowrap transition-colors border ${
                              isActive
                                ? 'bg-holiday-mint-tint border-light-primary/40 text-light-primary font-semibold'
                                : 'bg-light-surface-container-low border-light-outline-variant/50 text-light-on-surface-variant hover:text-light-primary hover:bg-holiday-mint-tint/60'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-gutter-xs pt-2 border-t border-light-outline-variant/40">
                <button
                  type="button"
                  onClick={() => setPopoverOpen(false)}
                  className="px-gutter-sm py-1 rounded border border-light-outline-variant/60 font-label text-body-sm text-light-on-surface-variant hover:bg-light-surface-container-low"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-gutter-md py-1 rounded bg-light-primary text-light-on-primary font-label text-body-sm hover:bg-light-primary-container"
                >
                  保存闹钟
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reminders.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-gutter-xs text-center py-6">
          <p className="font-body text-body-md text-light-on-surface-variant">
            暂无闹钟提醒
          </p>
          <button
            type="button"
            onClick={() => setPopoverOpen(true)}
            className="px-gutter-md py-1 rounded border border-light-outline-variant/60 font-label text-body-sm text-light-primary hover:bg-holiday-mint-tint"
          >
            添加第一条提醒
          </button>
        </div>
      ) : (
        <ul className="flex flex-col gap-gutter-xs">
          {reminders.map((item) => {
            const isDone = item.status === 'done';
            const badge = formatReminderBadge(item);
            const badgeClass = isDone
              ? 'bg-light-surface-container-low text-light-on-surface-variant'
              : badge.isPeriodic
              ? 'bg-holiday-mint-tint text-light-primary'
              : 'bg-weather-sky-tint text-light-secondary';

            return (
              <li
                key={item.id}
                data-status={item.status}
                className={`flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-xs rounded border ${
                  isDone
                    ? 'border-light-outline-variant/40 bg-light-surface-container-low/50'
                    : 'border-light-outline-variant/50 bg-light-surface-container-lowest'
                }`}
              >
                <label className="flex items-center gap-gutter-sm cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={isDone}
                    onChange={() => toggleStatus(item.id)}
                    className="w-4 h-4 rounded border-light-outline-variant accent-light-primary focus:ring-light-primary shrink-0"
                  />
                  <span
                    className={`font-body text-body-md truncate ${
                      isDone
                        ? 'text-light-on-surface-variant line-through'
                        : 'text-light-on-surface'
                    }`}
                  >
                    {item.text}
                  </span>
                </label>
                <div className="flex items-center gap-gutter-xs shrink-0">
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-body-sm tabular-nums whitespace-nowrap ${badgeClass}`}
                  >
                    {badge.label}
                  </span>
                  <button
                    type="button"
                    aria-label={`删除提醒：${item.text}`}
                    onClick={() => deleteReminder(item.id)}
                    className="p-1 rounded text-light-on-surface-variant hover:text-light-tertiary hover:bg-light-surface-container-low"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
