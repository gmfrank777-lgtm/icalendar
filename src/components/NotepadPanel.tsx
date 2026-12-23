import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { getTodayDateParts } from '../data/lunarCalendar';
import {
  formatDateString,
  getDailyMemo,
  getRecordedMemoDates,
  pad2,
  parseIsoDate,
  stepIsoDate,
  type NoteItem,
} from '../utils/widgetLogic';

export type { NoteItem };

interface NotepadPanelProps {
  notes: NoteItem[];
  activeDate: string;
  onSelectDate: (isoDate: string) => void;
  onUpdateMemo: (isoDate: string, body: string) => void;
  autoFocusBodyToken: number;
  onJumpToDate: (isoDate: string) => void;
  onManualPersist: () => void;
}

function formatChipDate(isoDate: string, currentYear: number): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  const mm = String(parsed.month).padStart(2, '0');
  const dd = String(parsed.day).padStart(2, '0');
  return parsed.year === currentYear
    ? `${mm}/${dd}`
    : `${String(parsed.year).slice(-2)}/${mm}/${dd}`;
}

export function NotepadPanel({
  notes,
  activeDate,
  onSelectDate,
  onUpdateMemo,
  autoFocusBodyToken,
  onJumpToDate,
  onManualPersist,
}: NotepadPanelProps) {
  const [savedNotice, setSavedNotice] = useState('已自动保存');
  const [confirmClearArmed, setConfirmClearArmed] = useState(false);
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);

  const todayParts = getTodayDateParts();
  const todayIso = formatDateString(todayParts.year, todayParts.month, todayParts.day);

  const parsedActive = useMemo(() => {
    const parsed = parseIsoDate(activeDate);
    if (parsed) return parsed;
    return {
      year: todayParts.year,
      month: todayParts.month,
      day: todayParts.day,
      dateObj: new Date(todayParts.year, todayParts.month - 1, todayParts.day),
    };
  }, [activeDate, todayParts.year, todayParts.month, todayParts.day]);

  const currentMemo = useMemo(() => getDailyMemo(notes, activeDate), [notes, activeDate]);
  const currentBody = currentMemo?.body ?? '';
  const recordedDates = useMemo(() => getRecordedMemoDates(notes), [notes]);
  const isToday = activeDate === todayIso;
  const displayDateLabel = `${parsedActive.year}年${pad2(parsedActive.month)}月${pad2(parsedActive.day)}日`;

  // Focus memo editor when navigated from Calendar right-click / double-click / preview card
  useEffect(() => {
    if (autoFocusBodyToken <= 0) return;
    const timer = window.setTimeout(() => {
      const el = bodyTextareaRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }, 20);
    return () => window.clearTimeout(timer);
  }, [autoFocusBodyToken, activeDate]);

  useEffect(() => {
    if (!confirmClearArmed) return;
    const timer = window.setTimeout(() => setConfirmClearArmed(false), 3000);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmClearArmed(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [confirmClearArmed]);

  useEffect(() => {
    setConfirmClearArmed(false);
    setSavedNotice('已自动保存');
  }, [activeDate]);

  const handleClearClick = () => {
    if (!currentBody) return;
    if (!confirmClearArmed) {
      setConfirmClearArmed(true);
      return;
    }
    onUpdateMemo(activeDate, '');
    setConfirmClearArmed(false);
    setSavedNotice('已清空当日备忘');
  };

  const handleManualSave = () => {
    onManualPersist();
    setSavedNotice('已手动保存');
  };

  return (
    <section
      id="panel-notepad"
      role="tabpanel"
      aria-labelledby="tab-notepad"
      className="relative flex-1 min-h-0 overflow-hidden p-gutter-lg flex flex-col gap-gutter-sm"
    >
      {/* Daily Memo Header: Fixed-Width Date Switcher (YYYY年MM月DD日) + Jump to Calendar */}
      <div className="shrink-0 flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label="上一天"
            title="上一天"
            onClick={() => onSelectDate(stepIsoDate(activeDate, -1))}
            className="w-6 h-6 inline-flex items-center justify-center rounded border border-light-outline-variant/60 text-light-on-surface hover:bg-light-surface-container-low shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <span
            title={displayDateLabel}
            className="w-[128px] shrink-0 text-center font-title text-title-md text-light-on-surface tabular-nums whitespace-nowrap select-none"
          >
            {displayDateLabel}
          </span>

          <button
            type="button"
            aria-label="下一天"
            title="下一天"
            onClick={() => onSelectDate(stepIsoDate(activeDate, 1))}
            className="w-6 h-6 inline-flex items-center justify-center rounded border border-light-outline-variant/60 text-light-on-surface hover:bg-light-surface-container-low shrink-0"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isToday && (
            <button
              type="button"
              onClick={() => onSelectDate(todayIso)}
              className="px-2 py-0.5 rounded border border-light-outline-variant/60 font-label text-body-sm text-light-primary hover:bg-holiday-mint-tint whitespace-nowrap"
            >
              回今天
            </button>
          )}
          <button
            type="button"
            onClick={() => onJumpToDate(activeDate)}
            title={`回到日历查看 ${activeDate}`}
            aria-label={`跳转到日历查看 ${activeDate}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-light-outline-variant/60 font-label text-body-sm text-light-on-surface-variant hover:text-light-primary hover:bg-holiday-mint-tint whitespace-nowrap transition-colors"
          >
            <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>日历</span>
          </button>
        </div>
      </div>

      {/* Recorded Memo Dates Quick Strip */}
      <div className="shrink-0 flex items-center gap-1.5 min-w-0">
        {recordedDates.length > 0 ? (
          <>
            <span className="font-label text-[11px] text-light-on-surface-variant whitespace-nowrap shrink-0">
              已记 <span className="font-mono tabular-nums text-light-primary">{recordedDates.length}</span> 天
            </span>
            <div
              className="flex items-center gap-1 overflow-x-auto py-0.5 min-w-0"
              role="tablist"
              aria-label="已记录的日期"
            >
              {recordedDates.map((iso) => {
                const isSelected = iso === activeDate;
                return (
                  <button
                    key={iso}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    title={iso}
                    onClick={() => onSelectDate(iso)}
                    className={`px-1.5 py-0.5 rounded font-mono text-[11px] tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary hover:bg-holiday-mint-tint'
                    }`}
                  >
                    {formatChipDate(iso, todayParts.year)}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <span className="font-body text-[11px] text-light-on-surface-variant/80 truncate py-0.5">
            每日备忘按天自动归档，支持在日历中双击或右键任意日期快速记录
          </span>
        )}
      </div>

      {/* Ruled Daily Memo Paper Sheet */}
      <div className="relative flex-1 min-h-0 rounded-md border border-light-outline-variant/60 bg-memo-paper overflow-hidden flex focus-within:border-light-primary focus-within:ring-1 focus-within:ring-light-primary/35 transition-colors">
        <div
          aria-hidden="true"
          className="w-1 shrink-0 bg-gradient-to-b from-light-primary/65 via-light-primary/35 to-weather-sky-tint"
        />
        <textarea
          ref={bodyTextareaRef}
          value={currentBody}
          onChange={(e) => {
            onUpdateMemo(activeDate, e.target.value);
            setSavedNotice('已自动保存');
          }}
          aria-label={`${parsedActive.year}年${parsedActive.month}月${parsedActive.day}日 每日备忘`}
          placeholder={`记录 ${parsedActive.month}月${parsedActive.day}日 的待办、想法或备忘...`}
          style={{
            backgroundAttachment: 'local',
            backgroundImage:
              'repeating-linear-gradient(to bottom, transparent 0px, transparent 23px, var(--memo-rule-color) 23px, var(--memo-rule-color) 24px)',
            backgroundPosition: '0 8px',
            backgroundSize: '100% 24px',
          }}
          className="flex-1 min-h-0 w-full bg-transparent px-3 py-2 font-body text-[13px] leading-[24px] text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:outline-none resize-none"
        />
      </div>

      {/* Footer Status & Actions */}
      <div className="shrink-0 flex items-center justify-between pt-0.5">
        <span className="font-body text-body-sm text-light-on-surface-variant">
          {savedNotice} ·{' '}
          <span className="tabular-nums">{currentBody.length} 字</span>
        </span>
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            disabled={currentBody.length === 0}
            onClick={handleClearClick}
            className={`px-gutter-sm py-gutter-xs rounded border font-label text-label-md whitespace-nowrap shrink-0 transition-colors ${
              currentBody.length === 0
                ? 'border-light-outline-variant/40 text-light-on-surface-variant/45 cursor-not-allowed'
                : confirmClearArmed
                ? 'border-light-error bg-light-error text-light-on-error hover:opacity-90'
                : 'border-light-outline-variant/60 text-light-tertiary hover:bg-light-surface-container-low'
            }`}
          >
            {confirmClearArmed ? '确认清空' : '清空备忘'}
          </button>
          <button
            type="button"
            onClick={handleManualSave}
            className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container whitespace-nowrap shrink-0"
          >
            保存备忘
          </button>
        </div>
      </div>
    </section>
  );
}
