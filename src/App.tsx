import { useState } from 'react';
import { CalendarPanel } from './components/CalendarPanel';
import { NotepadPanel } from './components/NotepadPanel';
import { ReminderPanel } from './components/ReminderPanel';
import { WeatherPanel } from './components/WeatherPanel';
import { ALL_CITIES, buildSevenDays, type ChinaCity } from './data/chinaCities';

type ModuleTab = 'calendar' | 'weather' | 'reminder' | 'notepad';

const MODULE_TABS: Array<{ id: ModuleTab; label: string }> = [
  { id: 'calendar', label: '日历' },
  { id: 'weather', label: '天气' },
  { id: 'reminder', label: '提醒' },
  { id: 'notepad', label: '记事' },
];

const CITY_STORAGE_KEY = 'msn_widget_city_v1';

function loadSavedCityState(): { city: ChinaCity; isAuto: boolean } {
  try {
    const raw = localStorage.getItem(CITY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { label?: string; isAuto?: boolean };
      const matched = ALL_CITIES.find((c) => c.label === parsed.label);
      if (matched) {
        return { city: matched, isAuto: Boolean(parsed.isAuto) };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { city: ALL_CITIES[0], isAuto: true };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ModuleTab>('weather');
  const [cityState, setCityState] = useState<{ city: ChinaCity; isAuto: boolean }>(() =>
    loadSavedCityState()
  );

  const currentCity = cityState.city;
  const isAutoLocation = cityState.isAuto;
  const todayHigh = buildSevenDays(currentCity)[0]?.high ?? currentCity.baseHigh;

  const handleSelectCity = (city: ChinaCity, autoFlag: boolean) => {
    setCityState({ city, isAuto: autoFlag });
    try {
      localStorage.setItem(
        CITY_STORAGE_KEY,
        JSON.stringify({ label: city.label, isAuto: autoFlag })
      );
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-3 sm:p-gutter-xl bg-gradient-to-br from-weather-sky-tint via-light-surface to-holiday-mint-tint">
      {/* Compact Stacked MSN Widget (~540x396px) */}
      <main
        aria-label="MSN 小巧日历天气与记事提醒组件"
        className="w-[540px] max-w-full h-[396px] bg-gradient-to-br from-light-surface-container-lowest via-weather-sky-tint/40 to-holiday-mint-tint/60 rounded-lg border border-light-outline-variant/50 shadow-sm overflow-hidden flex flex-col"
      >
        {/* Minimalist Unified Top Switcher Bar */}
        <header className="shrink-0 px-3 sm:px-gutter-lg py-gutter-sm border-b border-light-outline-variant/40 bg-gradient-to-r from-weather-sky-tint/50 via-light-surface-container-lowest/90 to-holiday-mint-tint/50 flex items-center justify-between gap-2 sm:gap-gutter-sm">
          <div className="flex items-center gap-1.5 sm:gap-gutter-sm min-w-0">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
              <circle cx="8" cy="8" r="4" fill="#008272" />
              <circle cx="16" cy="8" r="4" fill="#0060AB" />
              <circle cx="8" cy="16" r="4" fill="#B45309" />
              <circle cx="16" cy="16" r="4" fill="#39A08F" />
            </svg>
            <span className="font-mono text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap truncate">
              12/17 周四 · {todayHigh}°C
            </span>
          </div>

          {/* Stacked Module Tabs */}
          <nav
            role="tablist"
            aria-label="功能切换"
            className="inline-flex items-center p-0.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/40 gap-0.5 shrink-0"
          >
            {MODULE_TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={isSelected}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2 sm:px-gutter-md py-gutter-xs rounded font-label text-label-md transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </header>

        {activeTab === 'weather' && (
          <WeatherPanel
            currentCity={currentCity}
            isAutoLocation={isAutoLocation}
            onSelectCity={handleSelectCity}
          />
        )}
        {activeTab === 'calendar' && <CalendarPanel />}
        {activeTab === 'reminder' && <ReminderPanel />}
        {activeTab === 'notepad' && <NotepadPanel />}
      </main>
    </div>
  );
}
