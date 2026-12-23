import { useEffect, useMemo, useRef, useState } from 'react';
import { AlarmClock, Coffee, Droplets, Trash2, X } from 'lucide-react';
import {
  clampDateParts,
  countPendingReminders,
  formatDateString,
  formatReminderBadge,
  formatTimeString,
  getDaysInMonth,
  isReminderExpired,
  pad2,
  parseIsoDate,
  shouldShowReminderDateInput,
  sortRemindersForDisplay,
  type ReminderItem,
  type RepeatMode,
} from '../utils/widgetLogic';
import { CustomSelect, type SelectOption } from './CustomSelect';
import { getTodayDateParts } from '../data/lunarCalendar';
import {
  requestBrowserNotificationPermission,
  type ActivitySnapshot,
} from '../utils/desktopBridge';
import type { AssistantSettings } from '../utils/smartAssistant';
import { unlockAlarmAudio } from '../utils/alarmAudio';

export type { ReminderItem, RepeatMode };

interface ReminderPanelProps {
  reminders: ReminderItem[];
  onRemindersChange: React.Dispatch<React.SetStateAction<ReminderItem[]>>;
  draftOnceDate?: string | null;
  onConsumeDraftDate?: () => void;
  activeAlarmIds?: ReadonlySet<string>;
  activity: ActivitySnapshot | null;
  assistantSettings: AssistantSettings;
  onOpenReminderSettings: () => void;
}

const REPEAT_OPTIONS: SelectOption[] = [
  { value: 'once', label: '单次提醒' },
  { value: 'daily', label: '每天重复' },
  { value: 'workday', label: '工作日（周一至周五）' },
  { value: 'yearly', label: '每年重复（生日/纪念日）' },
];

const BASE_TODAY = getTodayDateParts();
const MIN_ALARM_YEAR = Math.min(2020, BASE_TODAY.year - 5);
const MAX_ALARM_YEAR = Math.max(2035, BASE_TODAY.year + 10);
const YEAR_OPTIONS: SelectOption[] = Array.from(
  { length: MAX_ALARM_YEAR - MIN_ALARM_YEAR + 1 },
  (_, idx) => {
    const y = MIN_ALARM_YEAR + idx;
    return { value: String(y), label: `${y}年` };
  }
);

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

function parseTimeParts(timeStr: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{1,2})$/.exec(timeStr.trim());
  if (!match) return { hour: 8, minute: 30 };
  const h = Math.max(0, Math.min(23, Number(match[1])));
  const m = Math.max(0, Math.min(59, Number(match[2])));
  return { hour: h, minute: m };
}

export function ReminderPanel({
  reminders,
  onRemindersChange,
  draftOnceDate,
  onConsumeDraftDate,
  activeAlarmIds,
  activity,
  assistantSettings,
  onOpenReminderSettings,
}: ReminderPanelProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingEnabled, setEditingEnabled] = useState(true);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  const [formError, setFormError] = useState('');
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('daily');
  const [alarmYear, setAlarmYear] = useState(() => getTodayDateParts().year);
  const [alarmMonth, setAlarmMonth] = useState(() => getTodayDateParts().month);
  const [alarmDay, setAlarmDay] = useState(() => getTodayDateParts().day);
  const [alarmHour, setAlarmHour] = useState(8);
  const [alarmMinute, setAlarmMinute] = useState(30);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const dayOptions = useMemo<SelectOption[]>(() => {
    const count = getDaysInMonth(alarmYear, alarmMonth);
    return Array.from({ length: count }, (_, idx) => ({
      value: String(idx + 1),
      label: `${idx + 1}日`,
    }));
  }, [alarmYear, alarmMonth]);

  useEffect(() => {
    if (!draftOnceDate) return;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(draftOnceDate);
    if (match) {
      const clamped = clampDateParts(
        Math.max(MIN_ALARM_YEAR, Math.min(MAX_ALARM_YEAR, Number(match[1]))),
        Number(match[2]),
        Number(match[3])
      );
      setEditingId(null);
      setEditingEnabled(true);
      setTextInput('');
      setRepeatMode('once');
      setAlarmYear(clamped.year);
      setAlarmMonth(clamped.month);
      setAlarmDay(clamped.day);
      setAlarmHour(8);
      setAlarmMinute(30);
      setPopoverOpen(true);
    }
    onConsumeDraftDate?.();
  }, [draftOnceDate, onConsumeDraftDate]);

  useEffect(() => {
    if (!popoverOpen) return;
    setFormError('');
    const timer = window.setTimeout(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }, 20);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopoverOpen(false);
        setEditingId(null);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [popoverOpen]);

  const closeEditor = () => {
    setPopoverOpen(false);
    setEditingId(null);
    setFormError('');
  };

  const openPopoverForCreate = () => {
    const now = getTodayDateParts();
    setPendingDeleteId(null);
    setEditingId(null);
    setEditingEnabled(true);
    setTextInput('');
    setFormError('');
    setRepeatMode('daily');
    setAlarmYear(now.year);
    setAlarmMonth(now.month);
    setAlarmDay(now.day);
    setAlarmHour(8);
    setAlarmMinute(30);
    setPopoverOpen(true);
  };

  const openPopoverForDetailEdit = (item: ReminderItem, forceEnable = false) => {
    const today = getTodayDateParts();
    const parsedDate = parseIsoDate(item.date);
    const clamped = parsedDate
      ? clampDateParts(
          Math.max(MIN_ALARM_YEAR, Math.min(MAX_ALARM_YEAR, parsedDate.year)),
          parsedDate.month,
          parsedDate.day
        )
      : today;
    const { hour, minute } = parseTimeParts(item.time);

    setPendingDeleteId(null);
    setEditingId(item.id);
    setEditingEnabled(forceEnable ? true : item.status === 'pending');
    setTextInput(item.text);
    setFormError('');
    setRepeatMode(item.repeatMode);
    setAlarmYear(clamped.year);
    setAlarmMonth(clamped.month);
    setAlarmDay(clamped.day);
    setAlarmHour(hour);
    setAlarmMinute(minute);
    setPopoverOpen(true);
  };

  useEffect(() => {
    if (!pendingDeleteId) return;
    const timer = window.setTimeout(() => setPendingDeleteId(null), 3000);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPendingDeleteId(null);
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [pendingDeleteId]);

  const displayReminders = useMemo(
    () => sortRemindersForDisplay(reminders, now, activeAlarmIds),
    [reminders, now, activeAlarmIds]
  );

  const pendingCount = countPendingReminders(reminders, now, activeAlarmIds);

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

  const toggleStatus = (item: ReminderItem, isExpired: boolean) => {
    // Re-enabling an already-expired one-time reminder opens the editor so the user can update its date/time
    if (isExpired) {
      openPopoverForDetailEdit(item, true);
      return;
    }
    onRemindersChange((prev) =>
      sortRemindersForDisplay(
        prev.map((r) =>
          r.id === item.id
            ? { ...r, status: r.status === 'pending' ? 'done' : 'pending' }
            : r
        ),
        new Date(),
        activeAlarmIds
      )
    );
  };

  const handleDeleteClick = (id: string) => {
    if (pendingDeleteId === id) {
      onRemindersChange((prev) => prev.filter((item) => item.id !== id));
      setPendingDeleteId(null);
    } else {
      setPendingDeleteId(id);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = textInput.trim();
    if (!val) {
      setFormError('请输入闹钟提醒内容');
      textareaRef.current?.focus();
      return;
    }
    unlockAlarmAudio();
    requestBrowserNotificationPermission();
    const nextTime = formatTimeString(alarmHour, alarmMinute);
    const nextDate = formatDateString(alarmYear, alarmMonth, alarmDay);

    const submitNow = new Date();
    const candidateBase = {
      id: editingId ?? `r-${Date.now()}`,
      text: val,
      repeatMode,
      time: nextTime,
      date: nextDate,
    };
    const isAlreadyPast = isReminderExpired(
      { ...candidateBase, status: 'pending' },
      submitNow,
      activeAlarmIds
    );
    const resolvedStatus: ReminderItem['status'] = isAlreadyPast
      ? 'done'
      : editingId
      ? editingEnabled
        ? 'pending'
        : 'done'
      : 'pending';

    if (editingId) {
      onRemindersChange((prev) =>
        sortRemindersForDisplay(
          prev.map((item) =>
            item.id === editingId
              ? {
                  ...item,
                  text: val,
                  status: resolvedStatus,
                  repeatMode,
                  time: nextTime,
                  date: nextDate,
                }
              : item
          ),
          submitNow,
          activeAlarmIds
        )
      );
    } else {
      const newItem: ReminderItem = {
        ...candidateBase,
        status: resolvedStatus,
      };
      onRemindersChange((prev) =>
        sortRemindersForDisplay([newItem, ...prev], submitNow, activeAlarmIds)
      );
    }
    setNow(submitNow);

    setTextInput('');
    setFormError('');
    setEditingId(null);
    setPopoverOpen(false);
  };

  const showDatePicker = shouldShowReminderDateInput(repeatMode);
  const showYearlyMonthDayPicker = repeatMode === 'yearly';

  return (
    <section
      id="panel-reminder"
      role="tabpanel"
      aria-labelledby="tab-reminder"
      className="relative flex-1 min-h-0 overflow-hidden p-gutter-lg flex flex-col gap-gutter-sm"
    >
      <div className="shrink-0 flex items-center justify-between gap-gutter-sm">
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
          onClick={() => {
            if (popoverOpen && !editingId) {
              closeEditor();
            } else {
              openPopoverForCreate();
            }
          }}
          className="px-gutter-sm py-1 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary whitespace-nowrap shrink-0"
        >
          + 添加闹钟
        </button>
      </div>

      {/* Unified Add / Detail & Edit Alarm Dialog */}
      {popoverOpen && (
        <div
          id="alarm-popover"
          role="dialog"
          aria-label={editingId ? '闹钟详情与编辑' : '添加闹钟提醒'}
          onClick={closeEditor}
          className="absolute inset-0 z-30 flex items-center justify-center bg-light-on-surface/20 p-gutter-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[348px] max-w-full rounded-md border border-light-outline-variant/60 bg-light-surface-container-lowest shadow-md p-gutter-md"
          >
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-light-outline-variant/35">
              <div className="flex items-center gap-1.5 min-w-0">
                <AlarmClock className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
                <span className="font-title text-label-lg text-light-on-surface">
                  {editingId ? '闹钟详情' : '添加闹钟'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {editingId && (
                  <div className="flex items-center gap-1.5">
                    <span className="font-body text-[11px] text-light-on-surface-variant">
                      {editingEnabled ? '已启用' : '已关闭'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={editingEnabled}
                      aria-label={editingEnabled ? '关闭此闹钟' : '启用此闹钟'}
                      onClick={() => setEditingEnabled((prev) => !prev)}
                      className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                        editingEnabled ? 'bg-light-primary' : 'bg-light-outline-variant/80'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block h-3 w-3 rounded-full bg-light-surface-container-lowest shadow-sm transition-transform duration-150 ${
                          editingEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  aria-label="关闭弹窗"
                  onClick={closeEditor}
                  className="w-5 h-5 inline-flex items-center justify-center rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-2">
              <textarea
                ref={textareaRef}
                rows={3}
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

                {/* 日期 (单次提醒显示 年/月/日；每年重复显示 月/日) */}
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

                {showYearlyMonthDayPicker && (
                  <div className="flex items-center gap-2">
                    <span className="w-8 shrink-0 font-label text-body-sm text-light-on-surface-variant">
                      日期
                    </span>
                    <div className="flex-1 min-w-0 grid grid-cols-2 gap-1.5">
                      <CustomSelect
                        value={String(alarmMonth)}
                        options={MONTH_OPTIONS}
                        onChange={handleMonthChange}
                        ariaLabel="选择每年提醒月份"
                        direction="down"
                        maxHeightClass="max-h-28"
                        buttonClassName="tabular-nums px-2"
                        optionClassName="tabular-nums"
                      />
                      <CustomSelect
                        value={String(alarmDay)}
                        options={dayOptions}
                        onChange={(v) => setAlarmDay(Number(v))}
                        ariaLabel="选择每年提醒日期"
                        direction="down"
                        maxHeightClass="max-h-28"
                        align="right"
                        buttonClassName="tabular-nums px-2"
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
                  onClick={closeEditor}
                  className="px-gutter-sm py-1 rounded border border-light-outline-variant/60 font-label text-body-sm text-light-on-surface-variant hover:bg-light-surface-container-low"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-gutter-md py-1 rounded bg-light-primary text-light-on-primary font-label text-body-sm hover:bg-light-primary-container"
                >
                  {editingId ? '保存修改' : '保存闹钟'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        {reminders.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-gutter-xs text-center py-6">
            <p className="font-body text-body-md text-light-on-surface-variant">
              暂无闹钟提醒
            </p>
            <button
              type="button"
              onClick={openPopoverForCreate}
              className="px-gutter-md py-1 rounded border border-light-outline-variant/60 font-label text-body-sm text-light-primary hover:bg-holiday-mint-tint"
            >
              添加第一条提醒
            </button>
          </div>
        ) : (
          <ul className="flex flex-col gap-gutter-xs pr-0.5">
            {displayReminders.map((item) => {
              const isExpired = isReminderExpired(item, now, activeAlarmIds);
              const isEnabled = item.status === 'pending' && !isExpired;
              const badge = formatReminderBadge(item);
              const badgeClass = !isEnabled
                ? 'bg-light-surface-container-low text-light-on-surface-variant'
                : badge.isPeriodic
                ? 'bg-holiday-mint-tint text-light-primary'
                : 'bg-weather-sky-tint text-light-secondary';

              return (
                <li
                  key={item.id}
                  data-status={item.status}
                  data-expired={isExpired ? 'true' : 'false'}
                  className={`flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-xs rounded border transition-colors ${
                    isExpired
                      ? 'border-light-outline-variant/35 bg-light-surface-container-low/45 opacity-75 hover:opacity-95 hover:border-light-outline-variant/70'
                      : !isEnabled
                      ? 'border-light-outline-variant/40 bg-light-surface-container-low/50 hover:border-light-outline-variant/75'
                      : 'border-light-outline-variant/50 bg-light-surface-container-lowest hover:border-light-primary/45'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openPopoverForDetailEdit(item)}
                    title={isExpired ? '已过期，点击重新设置时间或编辑' : '点击查看详情或编辑'}
                    className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left rounded focus:outline-none focus-visible:ring-1 focus-visible:ring-light-primary"
                  >
                    <span
                      className={`flex-1 min-w-0 font-body text-body-md truncate ${
                        !isEnabled
                          ? 'text-light-on-surface-variant'
                          : 'text-light-on-surface'
                      }`}
                    >
                      {item.text}
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      {isExpired && (
                        <span className="px-1.5 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant font-label text-[10px] leading-none whitespace-nowrap">
                          已过期
                        </span>
                      )}
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-body-sm tabular-nums whitespace-nowrap ${badgeClass}`}
                      >
                        {badge.label}
                      </span>
                    </span>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isEnabled}
                      aria-label={
                        isExpired
                          ? `已过期，点击重新设置闹钟：${item.text}`
                          : `${isEnabled ? '关闭' : '启用'}闹钟：${item.text}`
                      }
                      title={
                        isExpired
                          ? '已过期，点击重新设置提醒时间'
                          : isEnabled
                          ? '已启用，点击关闭'
                          : '已关闭，点击启用'
                      }
                      onClick={() => toggleStatus(item, isExpired)}
                      className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                        isEnabled ? 'bg-light-primary' : 'bg-light-outline-variant/80'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block h-3 w-3 rounded-full bg-light-surface-container-lowest shadow-sm transition-transform duration-150 ${
                          isEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                    {pendingDeleteId === item.id ? (
                      <button
                        type="button"
                        aria-label={`再次点击确认删除：${item.text}`}
                        onClick={() => handleDeleteClick(item.id)}
                        className="px-1.5 py-0.5 rounded bg-light-error text-light-on-error font-label text-body-sm whitespace-nowrap hover:opacity-90 transition-colors"
                      >
                        确认删除
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label={`删除提醒：${item.text}`}
                        onClick={() => handleDeleteClick(item.id)}
                        className="p-1 rounded text-light-on-surface-variant hover:text-light-tertiary hover:bg-light-surface-container-low"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Bottom Compact Wellness Status Strip */}
      <button
        type="button"
        onClick={onOpenReminderSettings}
        title="点击调整专注、喝水与免打扰提醒设置"
        className="shrink-0 w-full rounded border border-light-outline-variant/40 bg-light-surface-container-low/70 hover:border-light-primary/45 hover:bg-light-surface-container-lowest/90 transition-colors px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] text-light-on-surface-variant text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1 truncate">
            <Coffee className="w-3 h-3 text-light-primary shrink-0" aria-hidden="true" />
            <span>
              专注{' '}
              <strong className="font-mono text-light-on-surface tabular-nums">
                {activity ? Math.floor(activity.workStreakSecs / 60) : 0}
              </strong>{' '}
              / {assistantSettings.workStreakMin} 分钟
            </span>
          </span>
          <span className="inline-flex items-center gap-1 truncate">
            <Droplets className="w-3 h-3 text-light-secondary shrink-0" aria-hidden="true" />
            <span>
              喝水{' '}
              <strong className="font-mono text-light-on-surface tabular-nums">
                {activity ? Math.floor(activity.waterElapsedSecs / 60) : 0}
              </strong>{' '}
              / {assistantSettings.waterIntervalMin} 分钟
            </span>
          </span>
        </div>
        <span className="shrink-0 font-label text-[10px] text-light-primary/90">
          {!assistantSettings.enabled
            ? '智能提醒已关闭'
            : activity?.isFullscreenDnd
            ? '全屏静默中'
            : `免打扰 ${assistantSettings.quietStart}-${assistantSettings.quietEnd}`}
        </span>
      </button>
    </section>
  );
}
