import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  SPECIAL_DATES,
  TODAY_DAY,
  TODAY_MONTH,
  TODAY_YEAR,
  WEEKDAY_NAMES,
  getAlmanacInfo,
  getLunarInfo,
} from '../data/lunarCalendar';
import { stepCalendarMonth } from '../utils/widgetLogic';
import { CustomSelect, type SelectOption } from './CustomSelect';

const CALENDAR_YEAR_OPTIONS: SelectOption[] = [2024, 2025, 2026, 2027, 2028].map((y) => ({
  value: String(y),
  label: `${y}年`,
}));

const CALENDAR_MONTH_OPTIONS: SelectOption[] = Array.from({ length: 12 }, (_, idx) => ({
  value: String(idx + 1),
  label: `${idx + 1}月`,
}));

export function CalendarPanel() {
  const [viewYear, setViewYear] = useState(TODAY_YEAR);
  const [viewMonth, setViewMonth] = useState(TODAY_MONTH);
  const [selectedDate, setSelectedDate] = useState({
    year: TODAY_YEAR,
    month: TODAY_MONTH,
    day: TODAY_DAY,
  });
  const [almanacPage, setAlmanacPage] = useState<1 | 2>(1);

  const selectedDateObj = useMemo(
    () => new Date(selectedDate.year, selectedDate.month - 1, selectedDate.day),
    [selectedDate]
  );

  const selectedLunar = useMemo(() => getLunarInfo(selectedDateObj), [selectedDateObj]);
  const selectedSpecial = SPECIAL_DATES[`${selectedDate.month}-${selectedDate.day}`];
  const almanac = useMemo(() => getAlmanacInfo(selectedDateObj), [selectedDateObj]);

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
        const isCurrentMonth = cy === viewYear && cm === viewMonth;
        const isWeekend = cellDate.getDay() === 0 || cellDate.getDay() === 6;
        const isToday = cy === TODAY_YEAR && cm === TODAY_MONTH && cd === TODAY_DAY;
        const isSelected =
          selectedDate.year === cy &&
          selectedDate.month === cm &&
          selectedDate.day === cd;

        const lunar = getLunarInfo(cellDate);
        const special = SPECIAL_DATES[`${cm}-${cd}`] || null;
        const subText = special ? special.label : lunar.short;

        return {
          key: `${cy}-${cm}-${cd}`,
          cy,
          cm,
          cd,
          isCurrentMonth,
          isWeekend,
          isToday,
          isSelected,
          special,
          subText,
        };
      }),
    };
  }, [viewYear, viewMonth, selectedDate]);

  const handlePrevMonth = () => {
    const next = stepCalendarMonth(viewYear, viewMonth, -1);
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const handleNextMonth = () => {
    const next = stepCalendarMonth(viewYear, viewMonth, 1);
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  const handleBackToday = () => {
    setSelectedDate({ year: TODAY_YEAR, month: TODAY_MONTH, day: TODAY_DAY });
    setViewYear(TODAY_YEAR);
    setViewMonth(TODAY_MONTH);
  };

  return (
    <section
      id="panel-calendar"
      role="tabpanel"
      aria-labelledby="tab-calendar"
      className="flex-1 min-h-0 overflow-y-auto p-gutter-lg grid grid-cols-12 gap-gutter-md"
    >
      {/* Left 4 Cols: Selected Day & Almanac */}
      <div className="col-span-4 flex flex-col gap-gutter-sm">
        <div className="rounded-md border border-light-outline-variant/50 bg-gradient-to-br from-weather-sky-tint/50 to-light-surface-container-lowest p-gutter-md flex flex-col">
          <span className="font-title text-label-lg text-light-primary">
            {WEEKDAY_NAMES[selectedDateObj.getDay()]}
          </span>
          <span className="font-display text-display-md text-light-on-surface tabular-nums leading-tight">
            {selectedDate.day}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {selectedSpecial?.tag
              ? `${selectedLunar.full} · ${selectedSpecial.tag}`
              : selectedLunar.full}
          </span>
        </div>

        <div className="rounded-md border border-light-outline-variant/50 bg-gradient-to-br from-light-surface-container-lowest to-holiday-mint-tint/60 p-gutter-md flex-1 flex flex-col justify-between gap-gutter-xs">
          <div className="font-label text-body-sm text-light-on-surface leading-snug">
            <div>{almanac.ganZhiYear}</div>
            <div>{almanac.ganZhiMonthDay}</div>
          </div>

          {almanacPage === 1 ? (
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-body text-body-sm text-light-on-surface-variant leading-snug">
                <span className="font-semibold text-light-primary">宜：</span>
                {almanac.yi}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant leading-snug">
                <span className="font-semibold text-light-tertiary">忌：</span>
                {almanac.ji}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-body text-body-sm text-light-on-surface-variant leading-snug">
                <span className="font-semibold text-light-primary">吉神：</span>
                {almanac.jishen}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant leading-snug">
                <span className="font-semibold text-light-tertiary">冲煞：</span>
                {almanac.chongsha}
              </p>
            </div>
          )}

          <div className="flex items-center justify-center gap-gutter-xs">
            <button
              type="button"
              aria-label="黄历宜忌"
              aria-pressed={almanacPage === 1}
              onClick={() => setAlmanacPage(1)}
              className={`h-2 rounded-full transition-all ${
                almanacPage === 1
                  ? 'w-4 bg-light-primary'
                  : 'w-2 bg-light-outline-variant hover:bg-light-on-surface-variant'
              }`}
            />
            <button
              type="button"
              aria-label="黄历吉神冲煞"
              aria-pressed={almanacPage === 2}
              onClick={() => setAlmanacPage(2)}
              className={`h-2 rounded-full transition-all ${
                almanacPage === 2
                  ? 'w-4 bg-light-primary'
                  : 'w-2 bg-light-outline-variant hover:bg-light-on-surface-variant'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Right 8 Cols: Calendar Grid */}
      <div className="col-span-8 flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between gap-gutter-xs pb-gutter-xs">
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
              className="w-[84px]"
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
              className="w-[64px]"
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
            } else if (!cell.isCurrentMonth) {
              stateClass =
                'text-light-on-surface-variant hover:bg-light-surface-container-low';
            } else if (cell.isWeekend) {
              stateClass = 'text-light-primary hover:bg-light-surface-container-low';
            }

            let subTextColor = '';
            if (!cell.isSelected && cell.isCurrentMonth && !cell.isWeekend) {
              subTextColor =
                cell.special && (cell.special.solarTerm || cell.special.holiday)
                  ? 'text-light-primary'
                  : 'text-light-on-surface-variant';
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
                }}
                className={`cal-cell relative ${padClass} rounded flex flex-col items-center transition-colors ${stateClass}`}
              >
                {cell.isToday && !cell.isSelected && (
                  <span className="absolute top-0.5 left-1 text-label-sm leading-none font-label text-light-on-surface-variant">
                    今
                  </span>
                )}
                <span className="font-headline text-label-lg tabular-nums leading-tight">
                  {cell.cd}
                </span>
                <span className={`text-body-sm leading-tight ${subTextColor}`}>
                  {cell.subText}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
