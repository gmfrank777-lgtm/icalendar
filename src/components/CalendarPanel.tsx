import { useEffect, useMemo, useRef, useState } from 'react';
import { AlarmClock, ChevronLeft, ChevronRight, PencilLine, Plus } from 'lucide-react';
import {
  WEEKDAY_NAMES,
  getAlmanacInfo,
  getLunarInfo,
  getRelativeDayInfo,
  getSpecialDateInfo,
  getTodayDateParts,
  getYearProgressInfo,
  getZodiacInfoForYear,
} from '../data/lunarCalendar';
import {
  fetchStatutoryHolidays,
  getCachedHolidaysForYear,
  type StatutoryHolidayEntry,
} from '../utils/holidayService';
import {
  formatDateString,
  getDailyMemo,
  hasDailyMemo,
  stepCalendarMonth,
  type NoteItem,
  type ReminderItem,
} from '../utils/widgetLogic';
import { CustomSelect, type SelectOption } from './CustomSelect';
import { ZodiacScene } from './ZodiacScene';

const INITIAL_TODAY = getTodayDateParts();
const MIN_CALENDAR_YEAR = Math.min(2020, INITIAL_TODAY.year - 5);
const MAX_CALENDAR_YEAR = Math.max(2035, INITIAL_TODAY.year + 10);

const CALENDAR_YEAR_OPTIONS: SelectOption[] = Array.from(
  { length: MAX_CALENDAR_YEAR - MIN_CALENDAR_YEAR + 1 },
  (_, idx) => {
    const y = MIN_CALENDAR_YEAR + idx;
    return { value: String(y), label: `${y}年` };
  }
);

const CALENDAR_MONTH_OPTIONS: SelectOption[] = Array.from({ length: 12 }, (_, idx) => ({
  value: String(idx + 1),
  label: `${idx + 1}月`,
}));

interface CalendarPanelProps {
  notes: NoteItem[];
  reminders: ReminderItem[];
  showZodiacAnimation: boolean;
  jumpToDate: string | null;
  onConsumeJumpDate: () => void;
  onOpenDateMemo: (isoDate: string) => void;
  onCreateDateReminder: (isoDate: string) => void;
}

interface ContextMenuState {
  isoDate: string;
  x: number;
  y: number;
}

interface HoverPreviewState {
  isoDate: string;
  x: number;
  placement: 'top' | 'bottom';
  yOffset: number;
}

export function CalendarPanel({
  notes,
  reminders,
  showZodiacAnimation,
  jumpToDate,
  onConsumeJumpDate,
  onOpenDateMemo,
  onCreateDateReminder,
}: CalendarPanelProps) {
  const [today, setToday] = useState(() => getTodayDateParts());
  const [viewYear, setViewYear] = useState(() => getTodayDateParts().year);
  const [viewMonth, setViewMonth] = useState(() => getTodayDateParts().month);
  const [selectedDate, setSelectedDate] = useState(() => getTodayDateParts());
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [hoverPreview, setHoverPreview] = useState<HoverPreviewState | null>(null);
  const [holidayMap, setHolidayMap] = useState<Record<string, StatutoryHolidayEntry>>(() =>
    getCachedHolidaysForYear(getTodayDateParts().year)
  );

  const sectionRef = useRef<HTMLElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const hoverTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setHoverPreview(null);
  }, [viewYear, viewMonth]);

  // Jump to a specific date when navigating back from Notepad
  useEffect(() => {
    if (!jumpToDate) return;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(jumpToDate);
    if (match) {
      const y = Math.max(MIN_CALENDAR_YEAR, Math.min(MAX_CALENDAR_YEAR, Number(match[1])));
      const m = Number(match[2]);
      const d = Number(match[3]);
      setSelectedDate({ year: y, month: m, day: d });
      setViewYear(y);
      setViewMonth(m);
    }
    onConsumeJumpDate();
  }, [jumpToDate, onConsumeJumpDate]);

  // Keep "today" accurate if the desktop widget remains open across midnight
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getTodayDateParts();
      setToday((prev) =>
        prev.year === next.year && prev.month === next.month && prev.day === next.day
          ? prev
          : next
      );
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Dismiss custom right-click context menu on outside click or Escape
  useEffect(() => {
    if (!contextMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [contextMenu]);

  // Load real State Council statutory holiday schedule for visible year(s)
  useEffect(() => {
    const yearsToLoad = new Set<number>([viewYear, selectedDate.year]);
    if (viewMonth === 1) yearsToLoad.add(viewYear - 1);
    if (viewMonth === 12) yearsToLoad.add(viewYear + 1);

    const years = Array.from(yearsToLoad);
    const immediate: Record<string, StatutoryHolidayEntry> = {};
    for (const y of years) {
      Object.assign(immediate, getCachedHolidaysForYear(y));
    }
    setHolidayMap((prev) => ({ ...prev, ...immediate }));

    const controller = new AbortController();
    Promise.all(
      years.map((y) => fetchStatutoryHolidays(y, controller.signal).catch(() => ({})))
    ).then((results) => {
      if (controller.signal.aborted) return;
      const merged: Record<string, StatutoryHolidayEntry> = {};
      for (const r of results) {
        Object.assign(merged, r);
      }
      if (Object.keys(merged).length > 0) {
        setHolidayMap((prev) => ({ ...prev, ...merged }));
      }
    });

    return () => controller.abort();
  }, [viewYear, viewMonth, selectedDate.year]);

  const memoDates = useMemo(() => {
    const set = new Set<string>();
    for (const n of notes) {
      if (n.date && n.body.trim().length > 0) {
        set.add(n.date);
      }
    }
    return set;
  }, [notes]);

  const onceRemindersByDate = useMemo(() => {
    const map = new Map<string, Array<{ time: string; text: string }>>();
    for (const r of reminders) {
      if (r.status === 'pending' && r.repeatMode === 'once' && r.date) {
        const list = map.get(r.date) ?? [];
        list.push({ time: r.time, text: r.text });
        map.set(r.date, list);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.time.localeCompare(b.time));
    }
    return map;
  }, [reminders]);

  const selectedDateObj = useMemo(
    () => new Date(selectedDate.year, selectedDate.month - 1, selectedDate.day),
    [selectedDate]
  );

  const relativeDay = useMemo(
    () => getRelativeDayInfo(selectedDate, today),
    [selectedDate, today]
  );

  const yearProgress = useMemo(
    () => getYearProgressInfo(selectedDate),
    [selectedDate]
  );

  const selectedLunar = useMemo(() => getLunarInfo(selectedDateObj), [selectedDateObj]);
  const selectedSpecial = useMemo(
    () => getSpecialDateInfo(selectedDateObj, holidayMap),
    [selectedDateObj, holidayMap]
  );
  const almanac = useMemo(() => getAlmanacInfo(selectedDateObj), [selectedDateObj]);
  const viewZodiac = useMemo(() => getZodiacInfoForYear(viewYear), [viewYear]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth - 1, 1);
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7; // Monday-first
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

    return {
      totalCells,
      cells: Array.from({ length: totalCells }, (_, i) => {
        const cellDate = new Date(viewYear, viewMonth - 1, 1 - startOffset + i);
        const cy = cellDate.getFullYear();
        const cm = cellDate.getMonth() + 1;
        const cd = cellDate.getDate();
        const isoDate = formatDateString(cy, cm, cd);
        const isCurrentMonth = cy === viewYear && cm === viewMonth;
        const isWeekend = cellDate.getDay() === 0 || cellDate.getDay() === 6;
        const isToday = cy === today.year && cm === today.month && cd === today.day;
        const isSelected =
          selectedDate.year === cy &&
          selectedDate.month === cm &&
          selectedDate.day === cd;

        const lunar = getLunarInfo(cellDate);
        const special = getSpecialDateInfo(cellDate, holidayMap);
        const subText = special ? special.label : lunar.short;
        const hasMemo = memoDates.has(isoDate);
        const hasOnceReminder = onceRemindersByDate.has(isoDate);

        return {
          key: isoDate,
          isoDate,
          cy,
          cm,
          cd,
          isCurrentMonth,
          isWeekend,
          isToday,
          isSelected,
          special,
          subText,
          hasMemo,
          hasOnceReminder,
        };
      }),
    };
  }, [viewYear, viewMonth, selectedDate, today, holidayMap, memoDates, onceRemindersByDate]);

  const contextMenuHasMemo = useMemo(
    () => (contextMenu ? hasDailyMemo(notes, contextMenu.isoDate) : false),
    [notes, contextMenu]
  );

  const hoverPreviewContent = useMemo(() => {
    if (!hoverPreview) return null;
    const memoBody = getDailyMemo(notes, hoverPreview.isoDate)?.body.trim() ?? '';
    const alarms = onceRemindersByDate.get(hoverPreview.isoDate) ?? [];
    if (!memoBody && alarms.length === 0) return null;
    return {
      isoDate: hoverPreview.isoDate,
      memoBody,
      alarms: alarms.slice(0, 3),
    };
  }, [hoverPreview, notes, onceRemindersByDate]);

  const handlePrevMonth = () => {
    const next = stepCalendarMonth(
      viewYear,
      viewMonth,
      -1,
      MIN_CALENDAR_YEAR,
      MAX_CALENDAR_YEAR
    );
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const handleNextMonth = () => {
    const next = stepCalendarMonth(
      viewYear,
      viewMonth,
      1,
      MIN_CALENDAR_YEAR,
      MAX_CALENDAR_YEAR
    );
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const handleBackToday = () => {
    const now = getTodayDateParts();
    setToday(now);
    setSelectedDate(now);
    setViewYear(now.year);
    setViewMonth(now.month);
  };

  const handleCellContextMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    cy: number,
    cm: number,
    cd: number
  ) => {
    e.preventDefault();
    e.stopPropagation();

    setSelectedDate({ year: cy, month: cm, day: cd });
    setViewYear(cy);
    setViewMonth(cm);
    setHoverPreview(null);
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }

    const containerRect = sectionRef.current?.getBoundingClientRect();
    const menuWidth = 148;
    const menuHeight = 96;
    const rawX = containerRect ? e.clientX - containerRect.left : 180;
    const rawY = containerRect ? e.clientY - containerRect.top : 100;
    const maxX = containerRect ? Math.max(8, containerRect.width - menuWidth - 8) : 340;
    const maxY = containerRect ? Math.max(8, containerRect.height - menuHeight - 8) : 210;

    setContextMenu({
      isoDate: formatDateString(cy, cm, cd),
      x: Math.max(8, Math.min(rawX, maxX)),
      y: Math.max(8, Math.min(rawY, maxY)),
    });
  };

  const handleCellDoubleClick = (cy: number, cm: number, cd: number) => {
    setHoverPreview(null);
    onOpenDateMemo(formatDateString(cy, cm, cd));
  };

  const handleCellMouseEnter = (
    e: React.MouseEvent<HTMLButtonElement>,
    isoDate: string,
    hasContent: boolean
  ) => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (!hasContent || contextMenu) {
      setHoverPreview(null);
      return;
    }
    const containerRect = sectionRef.current?.getBoundingClientRect();
    const cellRect = e.currentTarget.getBoundingClientRect();
    if (!containerRect) return;

    const popoverWidth = 204;
    const cellLeft = cellRect.left - containerRect.left;
    const cellTop = cellRect.top - containerRect.top;
    const cellBottom = cellRect.bottom - containerRect.top;
    const centerX = cellLeft + cellRect.width / 2;
    const x = Math.max(8, Math.min(centerX - popoverWidth / 2, containerRect.width - popoverWidth - 8));
    const placeTop = cellTop >= 112;
    const yOffset = placeTop ? containerRect.height - cellTop + 6 : cellBottom + 6;

    hoverTimerRef.current = window.setTimeout(() => {
      setHoverPreview({
        isoDate,
        x,
        placement: placeTop ? 'top' : 'bottom',
        yOffset,
      });
    }, 120);
  };

  const handleCellMouseLeave = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setHoverPreview(null);
  };

  return (
    <section
      ref={sectionRef}
      id="panel-calendar"
      role="tabpanel"
      aria-labelledby="tab-calendar"
      className="relative flex-1 min-h-0 overflow-hidden flex flex-col"
    >
      {/* Main 2-Column Workspace (Left: Date + Almanac | Right: Month Grid) */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto grid grid-cols-[184px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-gutter-md ${
          showZodiacAnimation ? 'px-gutter-lg pt-3 pb-1' : 'p-gutter-lg'
        }`}
      >
        {/* Left Column: Balanced Date Card (~44%) + Pure Almanac Card (~56%) */}
        <div className="flex flex-col gap-gutter-sm min-h-0">
          {/* Top Card: Selected Date Details + Lunar & GanZhi */}
          <div
            className={`shrink-0 rounded-md border border-light-outline-variant/50 bg-gradient-to-br from-weather-sky-tint/50 to-light-surface-container-lowest px-2.5 flex flex-col ${
              showZodiacAnimation ? 'py-2 gap-1.5' : 'py-2.5 gap-2'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {/* Rounded Square Date Tile (Weekday + Day) */}
              <div
                className={`w-[54px] shrink-0 rounded bg-light-surface-container/80 border border-light-outline-variant/35 flex flex-col items-center justify-center ${
                  showZodiacAnimation ? 'h-[54px]' : 'h-[58px]'
                }`}
              >
                <span className="font-title text-[12px] font-semibold text-light-primary leading-tight">
                  {WEEKDAY_NAMES[selectedDateObj.getDay()]}
                </span>
                <span className="font-display text-[27px] font-bold text-light-on-surface tabular-nums leading-none mt-0.5">
                  {selectedDate.day}
                </span>
              </div>

              {/* Right Metadata Stack: Year-Month / Day & Week of Year / Relative Offset */}
              <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
                <span className="font-headline text-[14px] font-bold text-light-on-surface leading-tight tabular-nums truncate">
                  {selectedDate.year}年{selectedDate.month}月
                </span>
                <span className="font-body text-[11.5px] text-light-on-surface-variant leading-[16px] tabular-nums whitespace-nowrap truncate">
                  第{yearProgress.dayOfYear}天, 第{yearProgress.weekOfYear}周
                </span>
                <span
                  className={`font-label text-[12px] leading-[16px] tabular-nums truncate ${
                    relativeDay.diffDays === 0
                      ? 'text-light-primary'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  {relativeDay.label}
                </span>
              </div>
            </div>

            <div
              className={`border-t border-light-outline-variant/30 flex flex-col gap-0.5 min-w-0 ${
                showZodiacAnimation ? 'pt-1.5' : 'pt-2'
              }`}
            >
              <span className="font-label text-[12px] leading-[16px] text-light-on-surface truncate">
                {selectedSpecial?.tag
                  ? `${selectedLunar.full} · ${selectedSpecial.tag}`
                  : selectedLunar.full}
              </span>
              <span className="font-body text-[11.5px] leading-[15px] text-light-on-surface-variant truncate">
                {`${almanac.ganZhiYear.replace(/\s+/g, '')} ${almanac.ganZhiMonthDay}`}
              </span>
            </div>
          </div>

          {/* Bottom Card: Daily Almanac (Yi/Ji + JiShen/ChongSha) */}
          <div
            className={`flex-1 min-h-0 rounded-md border border-light-outline-variant/50 bg-gradient-to-br from-light-surface-container-lowest to-holiday-mint-tint/60 px-2.5 flex flex-col justify-between overflow-y-auto ${
              showZodiacAnimation ? 'py-2 gap-1.5' : 'py-2.5 gap-2'
            }`}
          >
            <div
              className={`flex-1 flex flex-col justify-center min-w-0 ${
                showZodiacAnimation ? 'gap-1.5' : 'gap-2'
              }`}
            >
              <div className="flex items-start gap-1.5 min-w-0">
                <span className="shrink-0 mt-[1px] w-[18px] h-[18px] rounded bg-light-primary/15 text-light-primary font-label text-[11px] inline-flex items-center justify-center">
                  宜
                </span>
                <p
                  title={`宜：${almanac.yi}`}
                  className="font-body text-[12px] text-light-on-surface-variant leading-[17px] line-clamp-2"
                >
                  {almanac.yi}
                </p>
              </div>
              <div className="flex items-start gap-1.5 min-w-0">
                <span className="shrink-0 mt-[1px] w-[18px] h-[18px] rounded bg-light-tertiary-container/75 text-light-tertiary font-label text-[11px] inline-flex items-center justify-center">
                  忌
                </span>
                <p
                  title={`忌：${almanac.ji}`}
                  className="font-body text-[12px] text-light-on-surface-variant leading-[17px] line-clamp-2"
                >
                  {almanac.ji}
                </p>
              </div>
            </div>

            <div
              className={`shrink-0 flex flex-col gap-0.5 border-t border-light-outline-variant/30 min-w-0 ${
                showZodiacAnimation ? 'pt-1.5' : 'pt-2'
              }`}
            >
              <p
                title={`吉神：${almanac.jishen}`}
                className="font-body text-[11.5px] text-light-on-surface-variant leading-[16px] truncate"
              >
                <span className="font-semibold text-light-primary">吉神：</span>
                {almanac.jishen}
              </p>
              <p
                title={`冲煞：${almanac.chongsha}`}
                className="font-body text-[11.5px] text-light-on-surface-variant leading-[16px] truncate"
              >
                <span className="font-semibold text-light-tertiary">冲煞：</span>
                {almanac.chongsha}
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Calendar Grid */}
        <div className="flex flex-col gap-gutter-xs min-w-0 min-h-0">
          <div className="flex items-center justify-between gap-gutter-xs pb-0.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="上一月"
                onClick={handlePrevMonth}
                className="w-6 h-6 inline-flex items-center justify-center rounded border border-light-outline-variant/60 text-light-on-surface hover:bg-light-surface-container-low"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <CustomSelect
                value={String(viewYear)}
                options={CALENDAR_YEAR_OPTIONS}
                onChange={(val) => setViewYear(Number(val))}
                ariaLabel="选择年份"
                direction="down"
                maxHeightClass="max-h-44"
                className="w-[80px]"
                buttonClassName="px-2 py-0.5 bg-light-surface tabular-nums"
                optionClassName="tabular-nums"
              />
              <CustomSelect
                value={String(viewMonth)}
                options={CALENDAR_MONTH_OPTIONS}
                onChange={(val) => setViewMonth(Number(val))}
                ariaLabel="选择月份"
                direction="down"
                maxHeightClass="max-h-44"
                className="w-[62px]"
                buttonClassName="px-2 py-0.5 bg-light-surface tabular-nums"
                optionClassName="tabular-nums"
              />
              <button
                type="button"
                aria-label="下一月"
                onClick={handleNextMonth}
                className="w-6 h-6 inline-flex items-center justify-center rounded border border-light-outline-variant/60 text-light-on-surface hover:bg-light-surface-container-low"
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleBackToday}
              className="px-gutter-sm py-0.5 rounded border border-light-outline-variant/60 font-label text-label-md text-light-primary hover:bg-holiday-mint-tint whitespace-nowrap shrink-0"
            >
              返回今天
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-body-sm">
            <span className="text-light-on-surface">一</span>
            <span className="text-light-on-surface">二</span>
            <span className="text-light-on-surface">三</span>
            <span className="text-light-on-surface">四</span>
            <span className="text-light-on-surface">五</span>
            <span className="text-light-primary font-semibold">六</span>
            <span className="text-light-primary font-semibold">日</span>
          </div>

          <div className="grid grid-cols-7 gap-0.5 text-center">
            {calendarCells.cells.map((cell) => {
              const padClass = calendarCells.totalCells === 42 ? 'py-px' : 'py-1';
              let stateClass = 'text-light-on-surface hover:bg-light-surface-container-low';
              if (cell.isSelected) {
                stateClass = 'bg-light-primary-container text-light-on-primary-container';
              } else if (cell.isToday) {
                stateClass =
                  'bg-light-surface-container-high text-light-on-surface hover:bg-light-surface-container-highest';
              } else if (cell.special?.holiday) {
                stateClass = 'bg-holiday-mint-tint text-light-primary';
              } else if (cell.special?.workday) {
                stateClass = cell.isCurrentMonth
                  ? 'bg-workday-tint text-light-on-surface hover:bg-light-surface-container'
                  : 'bg-workday-tint/60 text-light-on-surface-variant hover:bg-light-surface-container-low';
              } else if (!cell.isCurrentMonth) {
                stateClass =
                  'text-light-on-surface-variant hover:bg-light-surface-container-low';
              } else if (cell.isWeekend) {
                stateClass = 'text-light-primary hover:bg-light-surface-container-low';
              }

              let subTextColor = '';
              if (!cell.isSelected && cell.isCurrentMonth) {
                if (cell.special?.workday) {
                  subTextColor = cell.special.solarTerm
                    ? 'text-light-primary'
                    : 'text-light-on-surface-variant';
                } else if (!cell.isWeekend) {
                  subTextColor =
                    cell.special && (cell.special.solarTerm || cell.special.holiday)
                      ? 'text-light-primary'
                      : 'text-light-on-surface-variant';
                }
              }

              return (
                <button
                  key={cell.key}
                  type="button"
                  aria-current={cell.isSelected ? 'date' : undefined}
                  onClick={() => {
                    setSelectedDate({ year: cell.cy, month: cell.cm, day: cell.cd });
                    setViewYear(cell.cy);
                    setViewMonth(cell.cm);
                    setContextMenu(null);
                  }}
                  onDoubleClick={() => handleCellDoubleClick(cell.cy, cell.cm, cell.cd)}
                  onContextMenu={(e) => handleCellContextMenu(e, cell.cy, cell.cm, cell.cd)}
                  onMouseEnter={(e) =>
                    handleCellMouseEnter(e, cell.isoDate, cell.hasMemo || cell.hasOnceReminder)
                  }
                  onMouseLeave={handleCellMouseLeave}
                  className={`cal-cell relative ${padClass} rounded flex flex-col items-center transition-colors ${stateClass}`}
                >
                  {cell.isToday && !cell.isSelected && (
                    <span className="absolute top-0.5 left-1 text-label-sm leading-none font-label text-light-on-surface-variant">
                      今
                    </span>
                  )}
                  {(cell.hasMemo || cell.hasOnceReminder) && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1 right-1 flex flex-col items-center gap-[2px] pointer-events-none"
                    >
                      {cell.hasMemo && (
                        <span
                          className={`w-[5px] h-[5px] rounded-full ${
                            cell.isSelected ? 'bg-white' : 'bg-[#10B981]'
                          }`}
                        />
                      )}
                      {cell.hasOnceReminder && (
                        <span
                          className={`w-[5px] h-[5px] rounded-full ${
                            cell.isSelected ? 'bg-[#FDE047]' : 'bg-[#F59E0B]'
                          }`}
                        />
                      )}
                    </span>
                  )}
                  <span className="font-headline text-label-lg tabular-nums leading-tight">
                    {cell.cd}
                  </span>
                  <span className={`text-body-sm leading-tight whitespace-nowrap ${subTextColor}`}>
                    {cell.special?.holiday && cell.subText.endsWith('休') ? (
                      <>
                        {cell.subText.slice(0, -1)}
                        <span
                          className={
                            cell.isSelected ? 'font-semibold' : 'text-holiday-badge font-semibold'
                          }
                        >
                          休
                        </span>
                      </>
                    ) : cell.special?.workday && cell.subText.endsWith('班') ? (
                      <>
                        {cell.subText.slice(0, -1)}
                        <span
                          className={
                            cell.isSelected ? 'font-semibold' : 'text-workday-badge font-semibold'
                          }
                        >
                          班
                        </span>
                      </>
                    ) : (
                      cell.subText
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Full-Width Borderless Theme-Linked Chinese Zodiac Animated Background */}
      {showZodiacAnimation && <ZodiacScene zodiac={viewZodiac} />}

      {/* Lightweight Hover Preview Popover for Dotted Dates */}
      {hoverPreview && hoverPreviewContent && !contextMenu && (
        <div
          role="tooltip"
          style={
            hoverPreview.placement === 'top'
              ? { left: hoverPreview.x, bottom: hoverPreview.yOffset }
              : { left: hoverPreview.x, top: hoverPreview.yOffset }
          }
          className="pointer-events-none absolute z-30 w-[204px] rounded-md border border-light-outline-variant/70 bg-light-surface-container-lowest/98 shadow-md p-2 flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between gap-1 pb-1 border-b border-light-outline-variant/30">
            <span className="font-mono text-[11px] font-semibold text-light-primary tabular-nums">
              {hoverPreviewContent.isoDate}
            </span>
            <span className="font-body text-[10px] text-light-on-surface-variant">
              双击编辑 · 右键操作
            </span>
          </div>

          {hoverPreviewContent.memoBody && (
            <div className="rounded border border-light-outline-variant/40 bg-memo-paper px-2 py-1 flex gap-1.5 overflow-hidden">
              <span aria-hidden="true" className="w-0.5 shrink-0 rounded-full bg-light-primary/60" />
              <p className="font-body text-[11px] leading-[16px] text-light-on-surface line-clamp-3 whitespace-pre-wrap break-words">
                {hoverPreviewContent.memoBody}
              </p>
            </div>
          )}

          {hoverPreviewContent.alarms.length > 0 && (
            <div className="flex flex-col gap-0.5">
              {hoverPreviewContent.alarms.map((al, idx) => (
                <div
                  key={`${al.time}-${idx}`}
                  className="flex items-center gap-1.5 text-[11px] text-light-secondary"
                >
                  <AlarmClock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span className="font-mono tabular-nums shrink-0">{al.time}</span>
                  <span className="text-light-on-surface truncate">{al.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Custom In-App Date Context Menu */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          role="menu"
          aria-label={`${contextMenu.isoDate} 快捷操作`}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="absolute z-40 w-[148px] rounded-md border border-light-outline-variant/70 bg-light-surface-container-lowest shadow-md p-1 flex flex-col gap-0.5"
        >
          <div className="px-2 py-0.5 font-mono text-[11px] text-light-on-surface-variant border-b border-light-outline-variant/30 tabular-nums">
            {contextMenu.isoDate}
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const targetDate = contextMenu.isoDate;
              setContextMenu(null);
              onOpenDateMemo(targetDate);
            }}
            className="w-full text-left px-2 py-1 rounded-sm text-body-sm text-light-on-surface hover:bg-holiday-mint-tint hover:text-light-primary flex items-center gap-1.5 transition-colors"
          >
            {contextMenuHasMemo ? (
              <PencilLine className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
            ) : (
              <Plus className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
            )}
            <span>{contextMenuHasMemo ? '编辑当日备忘' : '新建当日备忘'}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const targetDate = contextMenu.isoDate;
              setContextMenu(null);
              onCreateDateReminder(targetDate);
            }}
            className="w-full text-left px-2 py-1 rounded-sm text-body-sm text-light-on-surface hover:bg-weather-sky-tint hover:text-light-secondary flex items-center gap-1.5 transition-colors"
          >
            <AlarmClock className="w-3.5 h-3.5 text-light-secondary shrink-0" aria-hidden="true" />
            <span>添加当日闹钟</span>
          </button>
        </div>
      )}
    </section>
  );
}
