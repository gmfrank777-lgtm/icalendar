import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  AlarmClock,
  CloudSun,
  Coffee,
  Droplets,
  Settings,
  X,
} from 'lucide-react';
import { CalendarPanel } from './components/CalendarPanel';
import { NotepadPanel } from './components/NotepadPanel';
import { ReminderPanel } from './components/ReminderPanel';
import { SettingsDrawer, type SettingsSubTab } from './components/SettingsDrawer';
import { UpdateBanner } from './components/UpdateBanner';
import { WeatherPanel } from './components/WeatherPanel';
import {
  ALL_CITIES,
  buildSevenDays,
  findCityByLabel,
  type ChinaCity,
  type LiveWeatherData,
} from './data/chinaCities';
import {
  checkDesktopUpdate,
  clearDesktopAlarmAlert,
  getBuildAppVersion,
  getDesktopActivitySnapshot,
  getDesktopAutoStart,
  getDesktopRuntimeInfo,
  hideDesktopWindow,
  isTauriRuntime,
  listenAutoHideChanged,
  listenTrayAction,
  loadRemoteDesktopState,
  openExternalUrl,
  prepareForDesktopUpdate,
  relaunchDesktopApp,
  resetDesktopTrayIcon,
  resetDesktopWaterTimer,
  resetDesktopWorkStreak,
  saveAssistantToDesktop,
  saveCityToDesktop,
  saveGeneralToDesktop,
  saveNotesToDesktop,
  saveRemindersToDesktop,
  sendGentleDesktopNotification,
  setDesktopAutoHideOnBlur,
  setDesktopAutoStart,
  setDesktopTrayIconRgba,
  startDesktopWindowDrag,
  triggerDesktopAlarmAlert,
  updateDesktopTrayTooltip,
  type ActivitySnapshot,
  type DesktopUpdateHandle,
} from './utils/desktopBridge';
import {
  APP_RELEASES_URL,
  AUTO_UPDATE_POLL_INTERVAL_MS,
  AUTO_UPDATE_STARTUP_DELAY_MS,
  UPDATE_CHECK_TIMEOUT_MS,
  UPDATE_DOWNLOAD_TIMEOUT_MS,
  buildReleaseTagUrl,
  checkWebLatestRelease,
  createInitialUpdateState,
  formatUpdateErrorMessage,
  isNewerVersion,
  normalizeVersionTag,
  reduceUpdateState,
  shouldShowUpdateBanner,
  summarizeReleaseNotes,
  type UpdateReleaseInfo,
} from './utils/updateService';
import {
  applyThemeToDocument,
  mergeGeneralSettings,
  renderDynamicTrayIconRgba,
  type GeneralSettings,
} from './utils/appPreferences';
import {
  WEATHER_AUTO_REFRESH_MS,
  fetchRealWeather,
  getCachedWeather,
  isWeatherCacheFresh,
  locateCityByNetwork,
} from './utils/weatherService';
import {
  collectDueAlarms,
  createSnoozedAlarm,
  type ActiveAlarm,
  type SnoozedAlarm,
} from './utils/alarmScheduler';
import { startAlarmSound, stopAlarmSound, unlockAlarmAudio } from './utils/alarmAudio';
import {
  buildWeatherFallbackAdvice,
  buildWellnessFallbackTip,
  detectWeatherTrigger,
  extractWeatherSnapshot,
  isWithinQuietHours,
  mergeAssistantSettings,
  type AssistantSettings,
  type SmartNudge,
  type WeatherSnapshot,
} from './utils/smartAssistant';
import {
  formatDateString,
  formatTrayTooltip,
  normalizeDailyNotes,
  reconcileExpiredReminders,
  upsertDailyMemo,
  type NoteItem,
  type ReminderItem,
} from './utils/widgetLogic';

type ModuleTab = 'calendar' | 'weather' | 'reminder' | 'notepad';

const MODULE_TABS: Array<{ id: ModuleTab; label: string }> = [
  { id: 'calendar', label: '日历' },
  { id: 'weather', label: '天气' },
  { id: 'reminder', label: '提醒' },
  { id: 'notepad', label: '记事' },
];

const CITY_STORAGE_KEY = 'desktop_widget_city_v1';
const REMINDERS_STORAGE_KEY = 'desktop_widget_reminders_v1';
const NOTES_STORAGE_KEY = 'desktop_widget_notes_v1';
const GENERAL_STORAGE_KEY = 'desktop_widget_general_v1';
const ASSISTANT_STORAGE_KEY = 'desktop_widget_assistant_v1';
const WEEKDAY_SHORT = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function getTodayIsoDate(): string {
  const now = new Date();
  return formatDateString(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function formatHeaderDate(date = new Date()): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const wd = WEEKDAY_SHORT[date.getDay()] ?? '';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${m}/${d} ${wd} ${hh}:${mm}`;
}

function loadSavedCityState(): { city: ChinaCity; isAuto: boolean; hasSaved: boolean } {
  try {
    const raw = localStorage.getItem(CITY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { label?: string; isAuto?: boolean };
      if (parsed.label) {
        const matched = findCityByLabel(parsed.label);
        if (matched) {
          return { city: matched, isAuto: Boolean(parsed.isAuto), hasSaved: true };
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return { city: ALL_CITIES[0], isAuto: true, hasSaved: false };
}

function loadSavedReminders(): ReminderItem[] {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return reconcileExpiredReminders(parsed as ReminderItem[], new Date()).reminders;
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function loadSavedNotes(): NoteItem[] {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return normalizeDailyNotes(parsed as NoteItem[], getTodayIsoDate());
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function loadSavedGeneralSettings(): { settings: GeneralSettings; hasSaved: boolean } {
  try {
    const raw = localStorage.getItem(GENERAL_STORAGE_KEY);
    if (raw) {
      return {
        settings: mergeGeneralSettings(JSON.parse(raw) as Partial<GeneralSettings>),
        hasSaved: true,
      };
    }
  } catch {
    // ignore
  }
  return { settings: mergeGeneralSettings(null), hasSaved: false };
}

function loadSavedAssistantSettings(): AssistantSettings {
  try {
    const raw = localStorage.getItem(ASSISTANT_STORAGE_KEY);
    if (raw) {
      return mergeAssistantSettings(JSON.parse(raw) as Partial<AssistantSettings>);
    }
  } catch {
    // ignore
  }
  return mergeAssistantSettings(null);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ModuleTab>('calendar');
  const [cityState, setCityState] = useState<{ city: ChinaCity; isAuto: boolean }>(() => {
    const init = loadSavedCityState();
    return { city: init.city, isAuto: init.isAuto };
  });
  const [liveWeather, setLiveWeather] = useState<LiveWeatherData | null>(() =>
    getCachedWeather(cityState.city)
  );
  const [weatherLoading, setWeatherLoading] = useState<boolean>(!liveWeather);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [locating, setLocating] = useState<boolean>(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [weatherRefreshTick, setWeatherRefreshTick] = useState<number>(0);
  const [headerDateText, setHeaderDateText] = useState<string>(() => formatHeaderDate());
  const [todayDayNum, setTodayDayNum] = useState<number>(() => new Date().getDate());

  const [reminders, setReminders] = useState<ReminderItem[]>(() => loadSavedReminders());
  const [notes, setNotes] = useState<NoteItem[]>(() => loadSavedNotes());
  const [activeMemoDate, setActiveMemoDate] = useState<string>(() => getTodayIsoDate());
  const [noteFocusToken, setNoteFocusToken] = useState<number>(0);
  const [calendarJumpDate, setCalendarJumpDate] = useState<string | null>(null);
  const [draftReminderDate, setDraftReminderDate] = useState<string | null>(null);
  const [ringingAlarms, setRingingAlarms] = useState<ActiveAlarm[]>([]);
  const [snoozedIds, setSnoozedIds] = useState<string[]>([]);

  const [generalSettings, setGeneralSettings] = useState<GeneralSettings>(
    () => loadSavedGeneralSettings().settings
  );
  const [assistantSettings, setAssistantSettings] = useState<AssistantSettings>(() =>
    loadSavedAssistantSettings()
  );
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settingsInitialSubTab, setSettingsInitialSubTab] =
    useState<SettingsSubTab>('general');
  const [activity, setActivity] = useState<ActivitySnapshot | null>(null);
  const [activeNudge, setActiveNudge] = useState<SmartNudge | null>(null);
  const [isStoreManaged, setIsStoreManaged] = useState<boolean>(false);
  const [updateState, dispatchUpdate] = useReducer(
    reduceUpdateState,
    undefined,
    createInitialUpdateState
  );

  const pendingUpdateHandleRef = useRef<DesktopUpdateHandle | null>(null);
  const updateBusyRef = useRef<boolean>(false);

  const locateAbortRef = useRef<AbortController | null>(null);
  const userManuallySelectedRef = useRef<boolean>(false);
  const lastRefreshTickRef = useRef<number>(0);
  const lastWeatherCityRef = useRef<string>(cityState.city.adcode);
  const didHydrateRemindersRef = useRef<boolean>(false);
  const didHydrateNotesRef = useRef<boolean>(false);
  const didHydrateGeneralRef = useRef<boolean>(false);
  const didHydrateAssistantRef = useRef<boolean>(false);
  const lastTrayIconKeyRef = useRef<string>('');
  const remindersRef = useRef<ReminderItem[]>(reminders);
  const ringingAlarmsRef = useRef<ActiveAlarm[]>(ringingAlarms);
  const assistantSettingsRef = useRef<AssistantSettings>(assistantSettings);
  const liveWeatherRef = useRef<LiveWeatherData | null>(liveWeather);
  const currentCityRef = useRef<ChinaCity>(cityState.city);
  const snoozedAlarmsRef = useRef<SnoozedAlarm[]>([]);
  const firedAlarmKeysRef = useRef<Set<string>>(new Set());
  const prevWeatherSnapshotRef = useRef<WeatherSnapshot | null>(null);
  const lastMorningWeatherDateRef = useRef<string | null>(null);
  const lastEveningWeatherDateRef = useRef<string | null>(null);
  const lastSuddenWeatherAtRef = useRef<number>(0);
  const waterSnoozeUntilRef = useRef<number>(0);
  const workSnoozeUntilRef = useRef<number>(0);
  const inTauri = isTauriRuntime();

  useEffect(() => {
    if (!inTauri) return;
    let active = true;
    void getDesktopRuntimeInfo().then((info) => {
      if (active) {
        setIsStoreManaged(info.distribution === 'microsoft-store');
      }
    });
    return () => {
      active = false;
    };
  }, [inTauri]);

  remindersRef.current = reminders;
  ringingAlarmsRef.current = ringingAlarms;
  assistantSettingsRef.current = assistantSettings;
  liveWeatherRef.current = liveWeather;
  currentCityRef.current = cityState.city;

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      const next = formatHeaderDate(now);
      setHeaderDateText((prev) => (prev === next ? prev : next));
      const nextDay = now.getDate();
      setTodayDayNum((prev) => (prev === nextDay ? prev : nextDay));
    }, 5_000);
    return () => window.clearInterval(timer);
  }, []);

  // Apply light / dark / system theme & accent palette immediately
  useEffect(() => {
    applyThemeToDocument(generalSettings.themeMode, generalSettings.accentColor);
    if (generalSettings.themeMode !== 'system' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      applyThemeToDocument('system', generalSettings.accentColor);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [generalSettings.themeMode, generalSettings.accentColor]);

  // Persist general settings
  useEffect(() => {
    try {
      localStorage.setItem(GENERAL_STORAGE_KEY, JSON.stringify(generalSettings));
    } catch {
      // ignore
    }
    if (didHydrateGeneralRef.current) {
      void saveGeneralToDesktop(generalSettings);
    }
  }, [generalSettings]);

  // Unlock Web Audio on first user gesture so background alarms can ring reliably
  useEffect(() => {
    const handleUnlock = () => unlockAlarmAudio();
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // Harden desktop WebView behavior: disable browser context menu (except editable fields),
  // fullscreen/zoom keys, and webpage-only shortcuts (F5, Ctrl+R/P/S/F/G/U, Alt+Arrow)
  useEffect(() => {
    if (!inTauri) return;

    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, textarea, [contenteditable="true"]')) {
        return;
      }
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (
        e.key === 'F3' ||
        e.key === 'F5' ||
        e.key === 'F7' ||
        e.key === 'F11' ||
        (e.altKey && (e.key === 'Enter' || e.key === 'ArrowLeft' || e.key === 'ArrowRight'))
      ) {
        e.preventDefault();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        (key === '+' ||
          key === '-' ||
          key === '=' ||
          key === '0' ||
          key === 'r' ||
          key === 'p' ||
          key === 's' ||
          key === 'f' ||
          key === 'g' ||
          key === 'u' ||
          key === 'j' ||
          key === 'h')
      ) {
        e.preventDefault();
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };

    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('wheel', handleWheel);
    };
  }, [inTauri]);

  // Persist reminders to localStorage and desktop storage
  useEffect(() => {
    try {
      localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(reminders));
    } catch {
      // ignore storage errors
    }
    if (didHydrateRemindersRef.current) {
      void saveRemindersToDesktop(reminders);
    }
    // Remove snoozes belonging to deleted or completed reminders
    const pendingIds = new Set(
      reminders.filter((r) => r.status === 'pending').map((r) => r.id)
    );
    const filteredSnoozes = snoozedAlarmsRef.current.filter((sn) =>
      pendingIds.has(sn.reminderId)
    );
    if (filteredSnoozes.length !== snoozedAlarmsRef.current.length) {
      snoozedAlarmsRef.current = filteredSnoozes;
      setSnoozedIds(Array.from(new Set(filteredSnoozes.map((sn) => sn.reminderId))));
    }
  }, [reminders]);

  // Persist daily memos to localStorage and desktop storage
  useEffect(() => {
    const persistable = notes.filter((n) => n.date && n.body.trim().length > 0);
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // ignore storage errors
    }
    if (didHydrateNotesRef.current) {
      void saveNotesToDesktop(persistable);
    }
  }, [notes]);

  // Persist assistant settings
  useEffect(() => {
    try {
      localStorage.setItem(ASSISTANT_STORAGE_KEY, JSON.stringify(assistantSettings));
    } catch {
      // ignore
    }
    if (didHydrateAssistantRef.current) {
      void saveAssistantToDesktop(assistantSettings);
    }
  }, [assistantSettings]);

  // Background 1-second alarm scheduler active across all tabs
  useEffect(() => {
    const checkAlarms = () => {
      const now = new Date();
      const prevSnoozeCount = snoozedAlarmsRef.current.length;
      const { due, remainingSnoozed } = collectDueAlarms(
        remindersRef.current,
        snoozedAlarmsRef.current,
        firedAlarmKeysRef.current,
        now
      );
      snoozedAlarmsRef.current = remainingSnoozed;
      if (remainingSnoozed.length !== prevSnoozeCount) {
        setSnoozedIds(Array.from(new Set(remainingSnoozed.map((sn) => sn.reminderId))));
      }

      if (due.length > 0) {
        for (const alarm of due) {
          firedAlarmKeysRef.current.add(alarm.key);
        }
        // Keep fired key history bounded
        if (firedAlarmKeysRef.current.size > 200) {
          const recent = Array.from(firedAlarmKeysRef.current).slice(-100);
          firedAlarmKeysRef.current = new Set(recent);
        }

        setRingingAlarms((prev) => {
          const existingKeys = new Set(prev.map((a) => a.key));
          const merged = [...prev];
          for (const alarm of due) {
            if (!existingKeys.has(alarm.key)) merged.push(alarm);
          }
          ringingAlarmsRef.current = merged;
          return merged;
        });

        startAlarmSound();
        const title = `闹钟提醒 · ${due[0].time}`;
        const body = due.map((a) => a.text).join('；');
        void triggerDesktopAlarmAlert(title, body);
      }

      // Automatically settle expired one-time reminders and move them to the bottom
      const protectedIds = new Set<string>();
      for (const alarm of ringingAlarmsRef.current) protectedIds.add(alarm.reminderId);
      for (const alarm of due) protectedIds.add(alarm.reminderId);
      for (const sn of remainingSnoozed) protectedIds.add(sn.reminderId);

      const reconciled = reconcileExpiredReminders(remindersRef.current, now, protectedIds);
      if (reconciled.changed) {
        remindersRef.current = reconciled.reminders;
        setReminders(reconciled.reminders);
      }
    };

    checkAlarms();
    const timer = window.setInterval(checkAlarms, 1000);
    return () => {
      window.clearInterval(timer);
      stopAlarmSound();
    };
  }, []);

  // Flash browser tab title while alarms are ringing
  useEffect(() => {
    if (ringingAlarms.length === 0) {
      document.title = 'icalendar';
      return;
    }
    let showAlert = true;
    document.title = `⏰ ${ringingAlarms[0].text} - icalendar`;
    const timer = window.setInterval(() => {
      showAlert = !showAlert;
      document.title = showAlert ? `⏰ ${ringingAlarms[0].text} - icalendar` : 'icalendar';
    }, 1000);
    return () => {
      window.clearInterval(timer);
      document.title = 'icalendar';
    };
  }, [ringingAlarms]);

  const handleDismissRinging = () => {
    const onceIds = new Set(
      ringingAlarms.filter((a) => a.repeatMode === 'once').map((a) => a.reminderId)
    );
    stopAlarmSound();
    void clearDesktopAlarmAlert();
    ringingAlarmsRef.current = [];
    setRingingAlarms([]);

    if (onceIds.size > 0) {
      const snoozeSet = new Set(snoozedAlarmsRef.current.map((sn) => sn.reminderId));
      setReminders((prev) => {
        const marked = prev.map((item) =>
          onceIds.has(item.id) ? { ...item, status: 'done' as const } : item
        );
        return reconcileExpiredReminders(marked, new Date(), snoozeSet).reminders;
      });
    }
  };

  const handleSnoozeRinging = () => {
    const nowMs = Date.now();
    const nextSnoozes = ringingAlarms.map((alarm) => createSnoozedAlarm(alarm, nowMs, 5));
    snoozedAlarmsRef.current = [...snoozedAlarmsRef.current, ...nextSnoozes];
    setSnoozedIds(Array.from(new Set(snoozedAlarmsRef.current.map((sn) => sn.reminderId))));
    stopAlarmSound();
    void clearDesktopAlarmAlert();
    ringingAlarmsRef.current = [];
    setRingingAlarms([]);
  };

  const persistCityPreference = useCallback((city: ChinaCity, autoFlag: boolean) => {
    const pref = { label: city.label, isAuto: autoFlag };
    try {
      localStorage.setItem(CITY_STORAGE_KEY, JSON.stringify(pref));
    } catch {
      // ignore storage errors
    }
    void saveCityToDesktop(pref);
  }, []);

  const runNetworkLocation = useCallback(
    async (isManualTrigger: boolean) => {
      locateAbortRef.current?.abort();
      const controller = new AbortController();
      locateAbortRef.current = controller;

      setLocating(true);
      setLocateError(null);
      try {
        const located = await locateCityByNetwork(controller.signal);
        if (controller.signal.aborted) return;
        if (!isManualTrigger && userManuallySelectedRef.current) return;

        if (located) {
          setCityState({ city: located, isAuto: true });
          persistCityPreference(located, true);
          if (isManualTrigger) {
            setWeatherRefreshTick((t) => t + 1);
          }
        } else if (isManualTrigger) {
          setLocateError('网络定位失败，请手动选择位置');
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        if (isManualTrigger) {
          setLocateError('网络定位失败，请手动选择位置');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLocating(false);
        }
      }
    },
    [persistCityPreference]
  );

  // Sync persisted remote desktop state and run initial network geolocation when in auto mode
  useEffect(() => {
    let active = true;
    const localInit = loadSavedCityState();

    loadRemoteDesktopState().then((remote) => {
      if (!active) return;

      if (remote?.reminders) {
        setReminders(reconcileExpiredReminders(remote.reminders, new Date()).reminders);
      }
      didHydrateRemindersRef.current = true;

      if (Array.isArray(remote?.notes)) {
        setNotes(normalizeDailyNotes(remote.notes, getTodayIsoDate()));
      }
      didHydrateNotesRef.current = true;

      if (remote?.assistant) {
        setAssistantSettings(mergeAssistantSettings(remote.assistant));
      }
      didHydrateAssistantRef.current = true;

      const localGeneral = loadSavedGeneralSettings();
      const effectiveGeneral = remote?.general
        ? mergeGeneralSettings(remote.general)
        : localGeneral.settings;
      setGeneralSettings(effectiveGeneral);
      didHydrateGeneralRef.current = true;

      if (inTauri) {
        void setDesktopAutoHideOnBlur(effectiveGeneral.autoHideOnBlur);
        if (!localGeneral.hasSaved && !remote?.general) {
          // First install defaults to auto-start enabled
          void setDesktopAutoStart(effectiveGeneral.autoStart).catch(() => {});
        } else {
          void getDesktopAutoStart().then((actual) => {
            if (active && typeof actual === 'boolean') {
              setGeneralSettings((prev) =>
                prev.autoStart === actual ? prev : { ...prev, autoStart: actual }
              );
            }
          });
        }
      }

      let effectiveAuto = localInit.isAuto;
      if (remote?.city?.label) {
        const matched = findCityByLabel(remote.city.label);
        if (matched && !userManuallySelectedRef.current) {
          effectiveAuto = Boolean(remote.city.isAuto);
          setCityState({ city: matched, isAuto: effectiveAuto });
          try {
            localStorage.setItem(CITY_STORAGE_KEY, JSON.stringify(remote.city));
          } catch {
            // ignore
          }
        }
      }

      if (effectiveAuto && !userManuallySelectedRef.current) {
        void runNetworkLocation(false);
      }
    });

    return () => {
      active = false;
      locateAbortRef.current?.abort();
    };
  }, [runNetworkLocation]);

  // Fetch real weather whenever selected city changes or manual/scheduled refresh triggers
  useEffect(() => {
    const controller = new AbortController();
    const isSameCity = lastWeatherCityRef.current === cityState.city.adcode;
    lastWeatherCityRef.current = cityState.city.adcode;
    const forceRefresh = weatherRefreshTick !== lastRefreshTickRef.current;
    lastRefreshTickRef.current = weatherRefreshTick;
    const cached = forceRefresh ? null : getCachedWeather(cityState.city);

    if (!forceRefresh || !isSameCity) {
      setLiveWeather(cached);
    }
    setWeatherError(null);
    setWeatherLoading(!cached);

    if (cached) {
      return () => controller.abort();
    }

    fetchRealWeather(cityState.city, controller.signal, forceRefresh)
      .then((data) => {
        if (controller.signal.aborted) return;
        setLiveWeather(data);
        setWeatherError(null);
        setWeatherLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted || (err as Error)?.name === 'AbortError') return;
        setWeatherError('实时天气获取失败');
        setWeatherLoading(false);
      });

    return () => controller.abort();
  }, [cityState.city, weatherRefreshTick]);

  // Scheduled auto-refresh every 15 minutes (including while hidden in tray) + catch-up on wake/focus/online
  useEffect(() => {
    const timer = window.setInterval(() => {
      setWeatherRefreshTick((t) => t + 1);
    }, WEATHER_AUTO_REFRESH_MS);

    const refreshIfStale = () => {
      if (document.visibilityState === 'hidden') return;
      if (!isWeatherCacheFresh(cityState.city)) {
        setWeatherRefreshTick((t) => t + 1);
      }
    };

    const handleOnline = () => {
      if (!isWeatherCacheFresh(cityState.city)) {
        setWeatherRefreshTick((t) => t + 1);
      }
    };

    document.addEventListener('visibilitychange', refreshIfStale);
    window.addEventListener('focus', refreshIfStale);
    window.addEventListener('online', handleOnline);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfStale);
      window.removeEventListener('focus', refreshIfStale);
      window.removeEventListener('online', handleOnline);
    };
  }, [cityState.city]);

  const currentCity = cityState.city;
  const isAutoLocation = cityState.isAuto;
  const headerTemp =
    liveWeather?.currentTemp ?? buildSevenDays(currentCity)[0]?.high ?? currentCity.baseHigh;

  // Keep system tray hover tooltip synced with live date, time, and weather
  useEffect(() => {
    if (!inTauri) return;
    let lastSent = '';
    const syncTooltip = () => {
      const todayDay = liveWeather?.sevenDays[0];
      const next = formatTrayTooltip(
        new Date(),
        currentCity.label,
        liveWeather
          ? {
              currentTemp: liveWeather.currentTemp,
              currentCond: liveWeather.currentCond,
              high: todayDay?.high,
              low: todayDay?.low,
            }
          : null
      );
      if (next !== lastSent) {
        lastSent = next;
        void updateDesktopTrayTooltip(next);
      }
    };

    syncTooltip();
    const timer = window.setInterval(syncTooltip, 5000);
    return () => window.clearInterval(timer);
  }, [inTauri, currentCity.label, liveWeather]);

  // Keep dynamic system tray icon synced with date / temperature / accent color
  useEffect(() => {
    if (!inTauri) return;
    const mode = generalSettings.trayIconMode;
    const accent = generalSettings.accentColor;
    const key =
      mode === 'default'
        ? 'default'
        : mode === 'date'
        ? `date:${todayDayNum}:${accent}`
        : `temp:${Math.round(headerTemp)}`;

    if (lastTrayIconKeyRef.current === key) return;
    lastTrayIconKeyRef.current = key;

    if (mode === 'default') {
      void resetDesktopTrayIcon();
      return;
    }

    const rendered = renderDynamicTrayIconRgba(mode, todayDayNum, headerTemp, accent);
    if (rendered) {
      void setDesktopTrayIconRgba(rendered.width, rendered.height, rendered.rgba);
    }
  }, [
    inTauri,
    generalSettings.trayIconMode,
    generalSettings.accentColor,
    todayDayNum,
    headerTemp,
  ]);

  // Keep auto-hide toggle synced if user flips it from tray context menu
  useEffect(() => {
    if (!inTauri) return;
    let unlisten = () => {};
    let active = true;
    void listenAutoHideChanged((enabled) => {
      if (!active) return;
      setGeneralSettings((prev) =>
        prev.autoHideOnBlur === enabled ? prev : { ...prev, autoHideOnBlur: enabled }
      );
    }).then((fn) => {
      if (active) unlisten = fn;
      else fn();
    });
    return () => {
      active = false;
      unlisten();
    };
  }, [inTauri]);

  const handleUpdateGeneralSettings = (patch: Partial<GeneralSettings>) => {
    setGeneralSettings((prev) => mergeGeneralSettings({ ...prev, ...patch }));
  };

  const closePendingUpdateHandle = useCallback(() => {
    const prev = pendingUpdateHandleRef.current;
    pendingUpdateHandleRef.current = null;
    if (prev) {
      void prev.close().catch(() => {});
    }
  }, []);

  useEffect(() => {
    return () => {
      closePendingUpdateHandle();
    };
  }, [closePendingUpdateHandle]);

  const installDesktopUpdateHandle = useCallback(
    async (
      handle: DesktopUpdateHandle,
      release: UpdateReleaseInfo,
      fromBanner: boolean
    ) => {
      if (updateBusyRef.current || isStoreManaged) return;
      updateBusyRef.current = true;
      dispatchUpdate({ type: 'DOWNLOAD_START', release });

      let downloadedBytes = 0;
      let totalBytes: number | null = null;
      try {
        await handle.download((ev) => {
          if (ev.event === 'started') {
            totalBytes =
              typeof ev.contentLength === 'number' && ev.contentLength > 0
                ? ev.contentLength
                : null;
            downloadedBytes = 0;
            dispatchUpdate({
              type: 'DOWNLOAD_PROGRESS',
              downloadedBytes: 0,
              totalBytes,
            });
          } else if (ev.event === 'progress') {
            downloadedBytes += ev.chunkLength ?? 0;
            dispatchUpdate({
              type: 'DOWNLOAD_PROGRESS',
              downloadedBytes,
              totalBytes,
            });
          } else if (ev.event === 'finished') {
            dispatchUpdate({
              type: 'DOWNLOAD_PROGRESS',
              downloadedBytes: totalBytes ?? downloadedBytes,
              totalBytes,
            });
          }
        }, UPDATE_DOWNLOAD_TIMEOUT_MS);

        dispatchUpdate({ type: 'INSTALL_START' });
        await prepareForDesktopUpdate(true);
        await handle.install();
        await relaunchDesktopApp();
      } catch (err) {
        await prepareForDesktopUpdate(false);
        dispatchUpdate({
          type: 'FAILED',
          message: formatUpdateErrorMessage(err),
          checkedAt: Date.now(),
          showInBanner: fromBanner,
        });
      } finally {
        updateBusyRef.current = false;
      }
    },
    []
  );

  const runUpdateCheck = useCallback(
    async (
      trigger: 'auto' | 'manual',
      autoInstallOnManual: boolean,
      showErrorInBanner = false
    ) => {
      if (updateBusyRef.current || isStoreManaged) return;

      if (!inTauri) {
        if (trigger === 'auto') return;
        updateBusyRef.current = true;
        dispatchUpdate({ type: 'CHECK_START', trigger: 'manual' });
        try {
          const result = await checkWebLatestRelease(getBuildAppVersion(), {
            timeoutMs: UPDATE_CHECK_TIMEOUT_MS,
          });
          if (result.status === 'available') {
            dispatchUpdate({
              type: 'CHECK_AVAILABLE',
              release: result.release,
              checkedAt: Date.now(),
              webPreview: true,
            });
          } else {
            dispatchUpdate({
              type: 'CHECK_UP_TO_DATE',
              checkedAt: Date.now(),
              webPreview: true,
            });
          }
        } catch (err) {
          dispatchUpdate({
            type: 'FAILED',
            message: formatUpdateErrorMessage(err),
            checkedAt: Date.now(),
            showInBanner: false,
          });
        } finally {
          updateBusyRef.current = false;
        }
        return;
      }

      updateBusyRef.current = true;
      dispatchUpdate({ type: 'CHECK_START', trigger });

      let readyToInstall: {
        handle: DesktopUpdateHandle;
        release: UpdateReleaseInfo;
      } | null = null;

      try {
        const handle = await checkDesktopUpdate(UPDATE_CHECK_TIMEOUT_MS);
        closePendingUpdateHandle();

        if (!handle || !isNewerVersion(handle.version, handle.currentVersion)) {
          if (handle) {
            void handle.close().catch(() => {});
          }
          dispatchUpdate({ type: 'CHECK_UP_TO_DATE', checkedAt: Date.now() });
          return;
        }

        const version = normalizeVersionTag(handle.version);
        const release: UpdateReleaseInfo = {
          version,
          currentVersion: normalizeVersionTag(handle.currentVersion),
          notes: summarizeReleaseNotes(handle.notes),
          pubDate: handle.pubDate,
          releaseUrl: buildReleaseTagUrl(version),
          source: 'tauri-updater',
        };
        pendingUpdateHandleRef.current = handle;

        if (trigger === 'manual' && autoInstallOnManual) {
          readyToInstall = { handle, release };
        } else {
          dispatchUpdate({
            type: 'CHECK_AVAILABLE',
            release,
            checkedAt: Date.now(),
          });
        }
      } catch (err) {
        if (trigger === 'auto') {
          dispatchUpdate({ type: 'AUTO_CHECK_FAILED', checkedAt: Date.now() });
        } else {
          dispatchUpdate({
            type: 'FAILED',
            message: formatUpdateErrorMessage(err),
            checkedAt: Date.now(),
            showInBanner: showErrorInBanner,
          });
        }
      } finally {
        updateBusyRef.current = false;
      }

      if (readyToInstall) {
        await installDesktopUpdateHandle(
          readyToInstall.handle,
          readyToInstall.release,
          showErrorInBanner
        );
      }
    },
    [closePendingUpdateHandle, inTauri, installDesktopUpdateHandle, isStoreManaged]
  );

  // Automatic background update check on desktop: 10s after launch + every 12 hours
  // Disabled for Microsoft Store (MSIX) builds, where updates are managed by the Store.
  useEffect(() => {
    if (!inTauri || isStoreManaged || !generalSettings.autoCheckUpdates) return;
    const startupTimer = window.setTimeout(() => {
      void runUpdateCheck('auto', false);
    }, AUTO_UPDATE_STARTUP_DELAY_MS);
    const pollTimer = window.setInterval(() => {
      void runUpdateCheck('auto', false);
    }, AUTO_UPDATE_POLL_INTERVAL_MS);
    return () => {
      window.clearTimeout(startupTimer);
      window.clearInterval(pollTimer);
    };
  }, [generalSettings.autoCheckUpdates, inTauri, isStoreManaged, runUpdateCheck]);

  const handleManualCheckUpdates = useCallback(() => {
    void runUpdateCheck('manual', true);
  }, [runUpdateCheck]);

  const handleInstallAvailableUpdate = useCallback(
    (fromBanner: boolean) => {
      const handle = pendingUpdateHandleRef.current;
      if (inTauri && handle && updateState.release && updateState.phase !== 'error') {
        void installDesktopUpdateHandle(handle, updateState.release, fromBanner);
        return;
      }
      if (inTauri) {
        void runUpdateCheck('manual', true, fromBanner);
        return;
      }
      void openExternalUrl(updateState.release?.releaseUrl ?? APP_RELEASES_URL);
    },
    [
      inTauri,
      installDesktopUpdateHandle,
      runUpdateCheck,
      updateState.phase,
      updateState.release,
    ]
  );

  const handleOpenReleasesPage = useCallback((url?: string) => {
    void openExternalUrl(url ?? APP_RELEASES_URL);
  }, []);

  const handleSkipUpdateVersion = useCallback((version: string) => {
    const normalized = normalizeVersionTag(version);
    setGeneralSettings((prev) =>
      mergeGeneralSettings({ ...prev, skippedUpdateVersion: normalized })
    );
    dispatchUpdate({ type: 'DISMISS_BANNER', version: normalized });
  }, []);

  const handleRemindUpdateLater = useCallback(() => {
    dispatchUpdate({ type: 'DISMISS_BANNER' });
  }, []);

  const hasAvailableUpdateDot =
    inTauri &&
    !isStoreManaged &&
    updateState.phase === 'available' &&
    updateState.release !== null &&
    normalizeVersionTag(updateState.release.version) !==
      normalizeVersionTag(generalSettings.skippedUpdateVersion ?? '');

  const showMainUpdateBanner =
    inTauri &&
    !isStoreManaged &&
    !settingsOpen &&
    ringingAlarms.length === 0 &&
    !activeNudge &&
    shouldShowUpdateBanner(updateState, generalSettings.skippedUpdateVersion);

  const handleToggleAutoStart = async (enabled: boolean): Promise<string | null> => {
    try {
      const actual = await setDesktopAutoStart(enabled);
      setGeneralSettings((prev) => ({ ...prev, autoStart: actual }));
      return null;
    } catch (err) {
      return `设置开机自启失败：${String(err)}`;
    }
  };

  const handleToggleAutoHide = (enabled: boolean) => {
    setGeneralSettings((prev) => ({ ...prev, autoHideOnBlur: enabled }));
    void setDesktopAutoHideOnBlur(enabled);
  };

  const handleSelectCity = (city: ChinaCity, autoFlag: boolean) => {
    userManuallySelectedRef.current = !autoFlag;
    locateAbortRef.current?.abort();
    setLocating(false);
    setLocateError(null);
    setCityState({ city, isAuto: autoFlag });
    persistCityPreference(city, autoFlag);
  };

  const handleLocateNetwork = () => {
    userManuallySelectedRef.current = false;
    void runNetworkLocation(true);
  };

  const handleRefreshWeather = () => {
    setLocateError(null);
    setWeatherRefreshTick((t) => t + 1);
  };

  const handleOpenDateMemo = (isoDate: string) => {
    setActiveMemoDate(isoDate);
    setNoteFocusToken((t) => t + 1);
    setActiveTab('notepad');
  };

  const handleUpdateDateMemo = (isoDate: string, body: string) => {
    setNotes((prev) => upsertDailyMemo(prev, isoDate, body));
  };

  const handleManualPersistMemos = () => {
    const persistable = notes.filter((n) => n.date && n.body.trim().length > 0);
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // ignore storage errors
    }
    void saveNotesToDesktop(persistable);
  };

  const handleCreateDateReminder = (isoDate: string) => {
    setDraftReminderDate(isoDate);
    setActiveTab('reminder');
  };

  const handleJumpToCalendarDate = (isoDate: string) => {
    setCalendarJumpDate(isoDate);
    setActiveTab('calendar');
  };

  const handleOpenSettings = useCallback(
    (initialTab: SettingsSubTab = 'general') => {
      setSettingsInitialSubTab(initialTab);
      setSettingsOpen(true);
      if (inTauri) {
        void getDesktopActivitySnapshot().then((snap) => {
          if (snap) setActivity(snap);
        });
      }
    },
    [inTauri]
  );

  const handleUpdateAssistantSettings = (patch: Partial<AssistantSettings>) => {
    setAssistantSettings((prev) => mergeAssistantSettings({ ...prev, ...patch }));
  };

  const fireWeatherAdvisory = useCallback(
    (
      weather: LiveWeatherData,
      cityLabel: string,
      reason: string,
      kind: 'morning' | 'evening' | 'sudden' = 'morning',
      isManualTest = false
    ) => {
      const message = buildWeatherFallbackAdvice(cityLabel, weather, reason);
      const title =
        kind === 'morning'
          ? '今日穿衣与出行提醒'
          : kind === 'evening'
          ? '晚间出行与穿衣提醒'
          : '天气变化提醒';
      if (!isManualTest) {
        void sendGentleDesktopNotification(title, message);
      }
      setActiveNudge({
        id: `nudge-${Date.now()}`,
        kind: 'weather',
        title,
        message,
        createdAt: Date.now(),
      });
    },
    []
  );

  const handleTriggerWeatherTest = () => {
    const weather = liveWeatherRef.current;
    if (!weather) return;
    setSettingsOpen(false);
    fireWeatherAdvisory(
      weather,
      currentCityRef.current.label,
      '晨间出行穿衣提醒',
      'morning',
      true
    );
  };

  // Subscribe to Tauri tray shortcut events
  useEffect(() => {
    if (!inTauri) return;
    let unlistenTray = () => {};
    let active = true;

    void listenTrayAction((action) => {
      if (!active) return;
      if (action === 'calendar') {
        setSettingsOpen(false);
        setActiveTab('calendar');
      } else if (action === 'settings') {
        handleOpenSettings('general');
      }
    }).then((fn) => {
      if (active) unlistenTray = fn;
      else fn();
    });

    return () => {
      active = false;
      unlistenTray();
    };
  }, [handleOpenSettings, inTauri]);

  // Smart Weather Watch: non-work hours dressing/commute advisory + sudden weather alerts
  useEffect(() => {
    if (!liveWeather) return;
    const cfg = assistantSettingsRef.current;
    const now = new Date();
    const snap = extractWeatherSnapshot(currentCity.label, liveWeather, now.getTime());
    const trigger = detectWeatherTrigger(
      prevWeatherSnapshotRef.current,
      snap,
      now,
      cfg,
      lastMorningWeatherDateRef.current,
      lastSuddenWeatherAtRef.current,
      lastEveningWeatherDateRef.current
    );
    prevWeatherSnapshotRef.current = snap;

    if (!trigger) return;

    void (async () => {
      if (cfg.respectFullscreenDnd && inTauri) {
        const act = await getDesktopActivitySnapshot();
        if (act?.isFullscreenDnd) return;
      }
      if (trigger.kind === 'morning') {
        lastMorningWeatherDateRef.current = getTodayIsoDate();
      } else if (trigger.kind === 'evening') {
        lastEveningWeatherDateRef.current = getTodayIsoDate();
      } else {
        lastSuddenWeatherAtRef.current = Date.now();
      }
      fireWeatherAdvisory(
        liveWeather,
        currentCity.label,
        trigger.reason,
        trigger.kind,
        false
      );
    })();
  }, [currentCity.label, fireWeatherAdvisory, inTauri, liveWeather]);

  // Win32 Activity Polling: continuous work rest reminder + hydration reminder
  useEffect(() => {
    if (!inTauri) return;
    const checkWellness = async () => {
      const snap = await getDesktopActivitySnapshot();
      if (!snap) return;
      setActivity(snap);

      const cfg = assistantSettingsRef.current;
      if (!cfg.enabled) return;

      const now = new Date();
      const nowMs = now.getTime();
      if (isWithinQuietHours(now, cfg.quietStart, cfg.quietEnd)) return;
      if (cfg.respectFullscreenDnd && snap.isFullscreenDnd) return;

      if (
        cfg.workRestEnabled &&
        snap.workStreakSecs >= cfg.workStreakMin * 60 &&
        nowMs >= workSnoozeUntilRef.current
      ) {
        const workMins = Math.max(cfg.workStreakMin, Math.floor(snap.workStreakSecs / 60));
        await resetDesktopWorkStreak();
        const message = buildWellnessFallbackTip('work_rest', workMins);
        void sendGentleDesktopNotification('长时专注 · 休息一下', message);
        setActiveNudge({
          id: `nudge-${Date.now()}`,
          kind: 'work_rest',
          title: `已连续专注 ${workMins} 分钟 · 休息一下`,
          message,
          createdAt: Date.now(),
        });
        return;
      }

      if (
        cfg.waterReminderEnabled &&
        snap.waterElapsedSecs >= cfg.waterIntervalMin * 60 &&
        nowMs >= waterSnoozeUntilRef.current
      ) {
        await resetDesktopWaterTimer();
        const message = buildWellnessFallbackTip('water', 0);
        void sendGentleDesktopNotification('喝水补水提醒', message);
        setActiveNudge({
          id: `nudge-${Date.now()}`,
          kind: 'water',
          title: '喝水补水时间到',
          message,
          createdAt: Date.now(),
        });
      }
    };

    void checkWellness();
    const timer = window.setInterval(() => void checkWellness(), 30_000);
    return () => window.clearInterval(timer);
  }, [inTauri]);

  return (
    <div
      className={
        inTauri
          ? 'w-screen h-screen overflow-hidden bg-light-surface'
          : 'min-h-screen flex items-center justify-center p-3 sm:p-gutter-xl bg-gradient-to-br from-weather-sky-tint via-light-surface to-holiday-mint-tint'
      }
    >
      {/* Compact Stacked Desktop Widget (~540x396px) */}
      <main
        aria-label="icalendar 轻量桌面个人日历、天气、提醒与记事组件"
        className={
          inTauri
            ? 'relative w-full h-full bg-gradient-to-br from-light-surface-container-lowest via-weather-sky-tint/40 to-holiday-mint-tint/60 border border-light-outline-variant/40 overflow-hidden flex flex-col'
            : 'relative w-[540px] max-w-full h-[396px] bg-gradient-to-br from-light-surface-container-lowest via-weather-sky-tint/40 to-holiday-mint-tint/60 rounded-lg border border-light-outline-variant/50 shadow-sm overflow-hidden flex flex-col'
        }
      >
        {/* Minimalist Unified Top Switcher Bar */}
        <header
          data-tauri-drag-region={inTauri ? '' : undefined}
          onMouseDown={(e) => {
            if (!inTauri || e.button !== 0) return;
            const target = e.target as HTMLElement;
            if (!target.closest('button, nav, input, a')) {
              void startDesktopWindowDrag();
            }
          }}
          className="shrink-0 px-3 sm:px-gutter-lg py-gutter-sm border-b border-light-outline-variant/40 bg-gradient-to-r from-weather-sky-tint/50 via-light-surface-container-lowest/90 to-holiday-mint-tint/50 flex items-center justify-between gap-2 sm:gap-gutter-sm select-none"
        >
          <div
            data-tauri-drag-region={inTauri ? '' : undefined}
            className="flex items-center gap-1.5 sm:gap-gutter-sm min-w-0"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0 pointer-events-none">
              <circle cx="8" cy="8" r="4" fill="#008272" />
              <circle cx="16" cy="8" r="4" fill="#0060AB" />
              <circle cx="8" cy="16" r="4" fill="#B45309" />
              <circle cx="16" cy="16" r="4" fill="#39A08F" />
            </svg>
            <span className="font-mono text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap truncate pointer-events-none">
              {headerDateText} · {headerTemp}°C
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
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
                    aria-label={tab.label}
                    title={tab.label}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center justify-center px-2.5 sm:px-gutter-md py-gutter-xs rounded font-label text-label-md transition-colors duration-state-change whitespace-nowrap shrink-0 ${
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

            {/* Settings Entry + Borderless Desktop Window Control */}
            <div className="flex items-center gap-0.5 pl-1 border-l border-light-outline-variant/40 shrink-0">
              <button
                type="button"
                onClick={() =>
                  handleOpenSettings(hasAvailableUpdateDot ? 'about' : 'general')
                }
                aria-label={hasAvailableUpdateDot ? '设置（发现新版本）' : '设置'}
                title={hasAvailableUpdateDot ? '设置 · 发现新版本' : '设置'}
                className="relative w-6 h-6 inline-flex items-center justify-center rounded text-light-on-surface-variant hover:text-light-primary hover:bg-holiday-mint-tint transition-colors"
              >
                <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                {hasAvailableUpdateDot && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-light-primary"
                  />
                )}
              </button>
              {inTauri && (
                <button
                  type="button"
                  onClick={() => void hideDesktopWindow()}
                  aria-label="隐藏至托盘"
                  title="隐藏至托盘后台运行"
                  className="w-6 h-6 inline-flex items-center justify-center rounded text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/40 transition-colors"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </header>

        {activeTab === 'weather' && (
          <WeatherPanel
            currentCity={currentCity}
            isAutoLocation={isAutoLocation}
            liveWeather={liveWeather}
            weatherLoading={weatherLoading}
            weatherError={weatherError}
            locating={locating}
            locateError={locateError}
            onSelectCity={handleSelectCity}
            onLocateNetwork={handleLocateNetwork}
            onRefreshWeather={handleRefreshWeather}
          />
        )}
        {activeTab === 'calendar' && (
          <CalendarPanel
            notes={notes}
            reminders={reminders}
            showZodiacAnimation={generalSettings.showZodiacAnimation}
            jumpToDate={calendarJumpDate}
            onConsumeJumpDate={() => setCalendarJumpDate(null)}
            onOpenDateMemo={handleOpenDateMemo}
            onCreateDateReminder={handleCreateDateReminder}
          />
        )}
        {activeTab === 'reminder' && (
          <ReminderPanel
            reminders={reminders}
            onRemindersChange={setReminders}
            draftOnceDate={draftReminderDate}
            onConsumeDraftDate={() => setDraftReminderDate(null)}
            activeAlarmIds={
              new Set([
                ...ringingAlarms.map((a) => a.reminderId),
                ...snoozedIds,
              ])
            }
            activity={activity}
            assistantSettings={assistantSettings}
            onOpenReminderSettings={() => handleOpenSettings('reminders')}
          />
        )}
        {activeTab === 'notepad' && (
          <NotepadPanel
            notes={notes}
            activeDate={activeMemoDate}
            onSelectDate={setActiveMemoDate}
            onUpdateMemo={handleUpdateDateMemo}
            autoFocusBodyToken={noteFocusToken}
            onJumpToDate={handleJumpToCalendarDate}
            onManualPersist={handleManualPersistMemos}
          />
        )}

        {/* Non-blocking Lightweight Update Banner (lower priority than settings/nudges/alarms) */}
        {showMainUpdateBanner && (
          <UpdateBanner
            updateState={updateState}
            onInstallNow={() => handleInstallAvailableUpdate(true)}
            onRemindLater={handleRemindUpdateLater}
            onSkipVersion={handleSkipUpdateVersion}
            onOpenReleases={handleOpenReleasesPage}
          />
        )}

        {/* Settings Drawer (General / Theme / Reminders / About) */}
        {settingsOpen && (
          <SettingsDrawer
            initialSubTab={settingsInitialSubTab}
            generalSettings={generalSettings}
            onUpdateGeneralSettings={handleUpdateGeneralSettings}
            onToggleAutoStart={handleToggleAutoStart}
            onToggleAutoHide={handleToggleAutoHide}
            previewDay={todayDayNum}
            previewTemp={headerTemp}
            assistantSettings={assistantSettings}
            onUpdateAssistantSettings={handleUpdateAssistantSettings}
            activity={activity}
            onTriggerWeatherTest={handleTriggerWeatherTest}
            updateState={updateState}
            onCheckForUpdates={handleManualCheckUpdates}
            onInstallAvailableUpdate={() => handleInstallAvailableUpdate(false)}
            onOpenReleasesPage={handleOpenReleasesPage}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {/* Gentle Wellness / Weather Nudge Overlay */}
        {activeNudge && ringingAlarms.length === 0 && (
          <div
            role="dialog"
            aria-label={activeNudge.title}
            className="absolute inset-0 z-[35] flex items-center justify-center bg-light-on-surface/20 p-gutter-md"
          >
            <div className="w-[340px] max-w-full rounded-md border border-light-outline-variant/60 bg-light-surface-container-lowest shadow-md p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center gap-1.5 min-w-0">
                {activeNudge.kind === 'weather' ? (
                  <CloudSun className="w-4 h-4 text-light-secondary shrink-0" aria-hidden="true" />
                ) : activeNudge.kind === 'water' ? (
                  <Droplets className="w-4 h-4 text-light-secondary shrink-0" aria-hidden="true" />
                ) : (
                  <Coffee className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
                )}
                <span className="font-title text-title-md text-light-on-surface truncate">
                  {activeNudge.title}
                </span>
              </div>

              <p className="font-body text-body-md text-light-on-surface leading-relaxed">
                {activeNudge.message}
              </p>

              <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-light-outline-variant/40">
                {activeNudge.kind !== 'weather' && (
                  <button
                    type="button"
                    onClick={() => {
                      const tenMinLater = Date.now() + 10 * 60_000;
                      if (activeNudge.kind === 'water') {
                        waterSnoozeUntilRef.current = tenMinLater;
                      } else {
                        workSnoozeUntilRef.current = tenMinLater;
                      }
                      setActiveNudge(null);
                    }}
                    className="px-2.5 py-1 rounded border border-light-outline-variant/60 font-label text-body-sm text-light-on-surface-variant hover:bg-light-surface-container-low whitespace-nowrap"
                  >
                    稍后10分钟
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveNudge(null)}
                  className="px-3 py-1 rounded bg-light-primary text-light-on-primary font-label text-body-sm hover:bg-light-primary-container whitespace-nowrap"
                >
                  知道了
                </button>
              </div>
            </div>
          </div>
        )}

        {/* In-App Alarm Ringing Overlay (active across all tabs) */}
        {ringingAlarms.length > 0 && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="闹钟到点提醒"
            className="absolute inset-0 z-40 flex items-center justify-center bg-light-on-surface/25 p-gutter-md"
          >
            <div className="w-[320px] max-w-full rounded-md border border-light-outline-variant/60 bg-light-surface-container-lowest shadow-md p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <AlarmClock
                    className="w-4 h-4 text-light-primary animate-bounce shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-title text-title-md text-light-on-surface">
                    闹钟提醒
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-holiday-mint-tint font-mono text-body-sm text-light-primary tabular-nums">
                  {ringingAlarms[0].time}
                </span>
              </div>

              <div className="max-h-28 overflow-y-auto flex flex-col gap-1">
                {ringingAlarms.map((alarm) => (
                  <p
                    key={alarm.key}
                    className="font-body text-body-md text-light-on-surface leading-snug break-words"
                  >
                    {alarm.text}
                    {alarm.isSnooze && (
                      <span className="ml-1 text-body-sm text-light-on-surface-variant">
                        （稍后提醒）
                      </span>
                    )}
                  </p>
                ))}
              </div>

              <div className="flex items-center justify-end gap-gutter-xs pt-2 border-t border-light-outline-variant/40">
                <button
                  type="button"
                  onClick={handleSnoozeRinging}
                  className="px-gutter-sm py-1 rounded border border-light-outline-variant/60 font-label text-body-sm text-light-on-surface-variant hover:bg-light-surface-container-low whitespace-nowrap"
                >
                  稍后 5 分钟
                </button>
                <button
                  type="button"
                  onClick={handleDismissRinging}
                  className="px-gutter-md py-1 rounded bg-light-primary text-light-on-primary font-label text-body-sm hover:bg-light-primary-container whitespace-nowrap"
                >
                  知道了
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
