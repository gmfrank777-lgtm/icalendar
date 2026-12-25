import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Coffee,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Info,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import {
  ACCENT_SWATCHES,
  renderTrayIconPreviewUrl,
  type AccentColor,
  type GeneralSettings,
  type ThemeMode,
  type TrayIconMode,
} from '../utils/appPreferences';
import type { AssistantSettings } from '../utils/smartAssistant';
import {
  APP_REPO_URL,
  getBuildAppVersion,
  getDesktopRuntimeInfo,
  isTauriRuntime,
  openDesktopDataDir,
  openExternalUrl,
  type ActivitySnapshot,
  type DesktopRuntimeInfo,
} from '../utils/desktopBridge';
import {
  APP_RELEASES_URL,
  formatDownloadProgress,
  type UpdateState,
} from '../utils/updateService';

export type SettingsSubTab = 'general' | 'theme' | 'reminders' | 'about';

function formatPlatformLabel(platform: string): string {
  const lower = platform.toLowerCase();
  if (lower.includes('win')) return 'Windows';
  if (lower.includes('mac') || lower.includes('darwin')) return 'macOS';
  if (lower.includes('linux')) return 'Linux';
  return platform || 'Desktop';
}

function formatArchLabel(arch: string): string {
  switch (arch.toLowerCase()) {
    case 'x86_64':
      return 'x64';
    case 'aarch64':
      return 'ARM64';
    case 'x86':
      return 'x86';
    default:
      return arch;
  }
}

interface SettingsDrawerProps {
  initialSubTab?: SettingsSubTab;
  generalSettings: GeneralSettings;
  onUpdateGeneralSettings: (patch: Partial<GeneralSettings>) => void;
  onToggleAutoStart: (enabled: boolean) => Promise<string | null>;
  onToggleAutoHide: (enabled: boolean) => void;
  previewDay: number;
  previewTemp: number;
  assistantSettings: AssistantSettings;
  onUpdateAssistantSettings: (patch: Partial<AssistantSettings>) => void;
  activity: ActivitySnapshot | null;
  onTriggerWeatherTest: () => void;
  updateState: UpdateState;
  onCheckForUpdates: () => void;
  onInstallAvailableUpdate: () => void;
  onOpenReleasesPage: (url?: string) => void;
  onClose: () => void;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      disabled={disabled}
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary disabled:opacity-45 ${
        checked ? 'bg-light-primary' : 'bg-light-outline-variant/80'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-3 w-3 rounded-full bg-light-surface-container-lowest shadow-sm transition-transform duration-150 ${
          checked ? 'translate-x-3.5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export function SettingsDrawer({
  initialSubTab = 'general',
  generalSettings,
  onUpdateGeneralSettings,
  onToggleAutoStart,
  onToggleAutoHide,
  previewDay,
  previewTemp,
  assistantSettings,
  onUpdateAssistantSettings,
  activity,
  onTriggerWeatherTest,
  updateState,
  onCheckForUpdates,
  onInstallAvailableUpdate,
  onOpenReleasesPage,
  onClose,
}: SettingsDrawerProps) {
  const [subTab, setSubTab] = useState<SettingsSubTab>(initialSubTab);
  const [autoStartBusy, setAutoStartBusy] = useState(false);
  const [autoStartError, setAutoStartError] = useState<string | null>(null);
  const [runtimeInfo, setRuntimeInfo] = useState<DesktopRuntimeInfo>(() => ({
    name: 'icalendar',
    version: getBuildAppVersion(),
    platform: typeof navigator !== 'undefined' ? navigator.platform || 'web' : 'web',
    arch: '',
    runtime: isTauriRuntime() ? 'tauri' : 'web',
    dataDir: null,
  }));
  const [aboutActionFeedback, setAboutActionFeedback] = useState<string | null>(null);
  const [copiedAboutInfo, setCopiedAboutInfo] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (subTab !== 'about') return;
    let active = true;
    void getDesktopRuntimeInfo().then((info) => {
      if (active) setRuntimeInfo(info);
    });
    return () => {
      active = false;
    };
  }, [subTab]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const datePreviewUrl = useMemo(
    () =>
      renderTrayIconPreviewUrl(
        'date',
        previewDay,
        previewTemp,
        generalSettings.accentColor
      ),
    [previewDay, previewTemp, generalSettings.accentColor]
  );

  const tempPreviewUrl = useMemo(
    () =>
      renderTrayIconPreviewUrl(
        'temp',
        previewDay,
        previewTemp,
        generalSettings.accentColor
      ),
    [previewDay, previewTemp, generalSettings.accentColor]
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleAutoStartSwitch = async (next: boolean) => {
    setAutoStartBusy(true);
    setAutoStartError(null);
    try {
      const err = await onToggleAutoStart(next);
      if (err) setAutoStartError(err);
    } finally {
      setAutoStartBusy(false);
    }
  };

  const runtimeSummary = useMemo(() => {
    if (runtimeInfo.runtime !== 'tauri') {
      return 'Web 浏览器预览';
    }
    const osText = formatPlatformLabel(runtimeInfo.platform);
    const archText = formatArchLabel(runtimeInfo.arch);
    const tauriVer = runtimeInfo.tauriVersion ? `Tauri ${runtimeInfo.tauriVersion}` : 'Tauri v2';
    return `${tauriVer} · ${osText}${archText ? ` ${archText}` : ''}`;
  }, [runtimeInfo]);

  const handleCopyAboutInfo = async () => {
    const summary = [
      `${runtimeInfo.name} v${runtimeInfo.version}`,
      `运行环境: ${runtimeSummary}`,
      `项目仓库: ${APP_REPO_URL}`,
    ].join('\n');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
      } else {
        const el = document.createElement('textarea');
        el.value = summary;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedAboutInfo(true);
      setAboutActionFeedback(null);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedAboutInfo(false), 2000);
    } catch {
      setAboutActionFeedback('复制失败，请手动选中复制');
    }
  };

  const handleOpenDataDir = async () => {
    setAboutActionFeedback(null);
    const err = await openDesktopDataDir();
    if (err) setAboutActionFeedback(err);
  };

  const handleOpenRepo = async () => {
    setAboutActionFeedback(null);
    const err = await openExternalUrl(APP_REPO_URL);
    if (err) setAboutActionFeedback(err);
  };

  return (
    <div
      role="dialog"
      aria-label="设置"
      className="absolute inset-0 z-30 bg-light-surface flex flex-col overflow-hidden"
    >
      {/* Top Bar: Title "设置" + Close */}
      <div className="shrink-0 px-3 py-2 border-b border-light-outline-variant/45 bg-gradient-to-r from-weather-sky-tint/55 via-light-surface-container-lowest to-holiday-mint-tint/55 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <Settings className="w-4 h-4 text-light-primary shrink-0" aria-hidden="true" />
          <h2 className="font-title text-title-md text-light-on-surface">设置</h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="关闭设置"
          className="w-6 h-6 inline-flex items-center justify-center rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Body: Left Vertical Sidebar Navigation + Right Content Area */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <nav
          role="tablist"
          aria-label="设置分类"
          aria-orientation="vertical"
          className="w-[92px] shrink-0 border-r border-light-outline-variant/45 bg-light-surface-container-low/55 p-2 flex flex-col gap-1"
        >
          {(
            [
              { id: 'general' as SettingsSubTab, label: '常规', Icon: SlidersHorizontal },
              { id: 'theme' as SettingsSubTab, label: '主题', Icon: Palette },
              { id: 'reminders' as SettingsSubTab, label: '提醒', Icon: Bell },
              { id: 'about' as SettingsSubTab, label: '关于', Icon: Info },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(id)}
                className={`w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded font-label text-label-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm border border-light-outline-variant/40'
                    : 'border border-transparent text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-lowest/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                {id === 'about' &&
                  (updateState.phase === 'available' ||
                    updateState.phase === 'downloading') && (
                    <span
                      aria-hidden="true"
                      className="ml-auto w-1.5 h-1.5 rounded-full bg-light-primary shrink-0"
                    />
                  )}
              </button>
            );
          })}
        </nav>

        <div className="flex-1 min-w-0 min-h-0 overflow-y-auto p-3 flex flex-col gap-2.5">
          {/* Sub-tab 1: 常规设置 (Auto-Start, Dynamic Tray Icon, Window Behavior) */}
          {subTab === 'general' && (
            <>
              {/* Dynamic Tray Icon Card */}
              <div className="rounded-md border border-light-outline-variant/50 bg-light-surface-container-lowest p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-title text-label-lg text-light-on-surface">
                    动态托盘图标
                  </span>
                  <span className="font-body text-[11px] text-light-on-surface-variant">
                    拖出托盘常驻右下角更直观
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: 'date' as TrayIconMode,
                        label: '今日日期',
                        desc: `显示 ${previewDay} 号`,
                        preview: datePreviewUrl,
                      },
                      {
                        id: 'temp' as TrayIconMode,
                        label: '实时气温',
                        desc: `显示 ${Math.round(previewTemp)}°`,
                        preview: tempPreviewUrl,
                      },
                      {
                        id: 'default' as TrayIconMode,
                        label: '默认图标',
                        desc: '四色圆点',
                        preview: null,
                      },
                    ] as const
                  ).map((opt) => {
                    const active = generalSettings.trayIconMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateGeneralSettings({ trayIconMode: opt.id })}
                        className={`rounded-md border p-2 flex flex-col items-center gap-1 transition-colors ${
                          active
                            ? 'border-light-primary bg-holiday-mint-tint/80 text-light-primary'
                            : 'border-light-outline-variant/50 bg-light-surface-container-low/40 text-light-on-surface-variant hover:bg-light-surface-container-low'
                        }`}
                      >
                        <div className="w-7 h-7 flex items-center justify-center">
                          {opt.preview ? (
                            <img
                              src={opt.preview}
                              alt={opt.label}
                              className="w-6 h-6 object-contain"
                            />
                          ) : (
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <circle cx="8" cy="8" r="4" fill="#008272" />
                              <circle cx="16" cy="8" r="4" fill="#0060AB" />
                              <circle cx="8" cy="16" r="4" fill="#B45309" />
                              <circle cx="16" cy="16" r="4" fill="#39A08F" />
                            </svg>
                          )}
                        </div>
                        <span className="font-label text-[12px] text-light-on-surface">
                          {opt.label}
                        </span>
                        <span className="font-body text-[10px] text-light-on-surface-variant tabular-nums">
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Startup & Window Behavior Card */}
              <div className="rounded-md border border-light-outline-variant/50 bg-light-surface-container-lowest p-2.5 flex flex-col gap-2">
                <span className="font-title text-label-lg text-light-on-surface">
                  启动与窗口行为
                </span>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col min-w-0">
                    <span className="font-body text-[12px] text-light-on-surface">
                      开机自动启动
                    </span>
                    <span className="font-body text-[11px] text-light-on-surface-variant">
                      开机后静默驻留系统托盘，不打扰桌面
                    </span>
                  </div>
                  <ToggleSwitch
                    checked={generalSettings.autoStart}
                    disabled={autoStartBusy}
                    onChange={(v) => void handleAutoStartSwitch(v)}
                    label="开机自动启动"
                  />
                </div>

                {autoStartError && (
                  <p className="text-[11px] text-light-error">{autoStartError}</p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-light-outline-variant/30">
                  <div className="flex flex-col min-w-0">
                    <span className="font-body text-[12px] text-light-on-surface">
                      失焦自动隐藏至托盘
                    </span>
                    <span className="font-body text-[11px] text-light-on-surface-variant">
                      点击窗口外区域自动收起，全局快捷键{' '}
                      <span className="font-mono text-light-primary">Alt+C</span> 随时唤起
                    </span>
                  </div>
                  <ToggleSwitch
                    checked={generalSettings.autoHideOnBlur}
                    onChange={onToggleAutoHide}
                    label="失焦自动隐藏至托盘"
                  />
                </div>
              </div>
            </>
          )}

          {/* Sub-tab 2: 主题设置 (Light / Dark / System + 4 Accent Palettes + Zodiac Animation) */}
          {subTab === 'theme' && (
            <>
              {/* Theme Mode Card */}
              <div className="rounded-md border border-light-outline-variant/50 bg-light-surface-container-lowest p-2 flex flex-col gap-1.5">
                <span className="font-title text-label-lg text-light-on-surface">外观模式</span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'light' as ThemeMode, label: '浅色', desc: '清透柔和', Icon: Sun },
                      { id: 'dark' as ThemeMode, label: '深色', desc: '护眼沉静', Icon: Moon },
                      { id: 'system' as ThemeMode, label: '跟随系统', desc: '自动切换', Icon: Monitor },
                    ] as const
                  ).map(({ id, label, desc, Icon }) => {
                    const active = generalSettings.themeMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onUpdateGeneralSettings({ themeMode: id })}
                        className={`rounded-md border py-2 px-1.5 flex flex-col items-center gap-0.5 transition-colors ${
                          active
                            ? 'border-light-primary bg-holiday-mint-tint/85 text-light-primary'
                            : 'border-light-outline-variant/50 bg-light-surface-container-low/40 text-light-on-surface-variant hover:bg-light-surface-container-low'
                        }`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                        <span className="font-label text-[12px] text-light-on-surface">{label}</span>
                        <span className="font-body text-[10px] text-light-on-surface-variant">
                          {desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Accent Color Card */}
              <div className="rounded-md border border-light-outline-variant/50 bg-light-surface-container-lowest p-2 flex flex-col gap-1.5">
                <span className="font-title text-label-lg text-light-on-surface">强调配色</span>
                <div className="grid grid-cols-4 gap-2">
                  {ACCENT_SWATCHES.map((swatch) => {
                    const active = generalSettings.accentColor === swatch.id;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() =>
                          onUpdateGeneralSettings({ accentColor: swatch.id as AccentColor })
                        }
                        className={`rounded-md border py-1.5 px-1.5 flex flex-col items-center gap-1 transition-colors ${
                          active
                            ? 'border-light-primary bg-holiday-mint-tint/80'
                            : 'border-light-outline-variant/50 bg-light-surface-container-low/40 hover:bg-light-surface-container-low'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-4 h-4 rounded-full shadow-sm border border-white/40"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span className="font-label text-[11px] text-light-on-surface">
                          {swatch.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="font-body text-[11px] text-light-on-surface-variant">
                  强调色会同步应用于日历选中态、开关控件、备忘纸条及动态托盘图标。
                </p>
              </div>

              {/* Calendar Zodiac Animated Background Toggle */}
              <div className="rounded-md border border-light-outline-variant/50 bg-light-surface-container-lowest px-2.5 py-2 flex items-center justify-between gap-2">
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-[13px] font-semibold text-light-on-surface">
                    日历生肖动画背景
                  </span>
                  <span className="font-body text-[11px] text-light-on-surface-variant">
                    在日历底部显示随主题配色联动的十二生肖生态动画
                  </span>
                </div>
                <ToggleSwitch
                  checked={generalSettings.showZodiacAnimation}
                  onChange={(v) => onUpdateGeneralSettings({ showZodiacAnimation: v })}
                  label="显示日历生肖动画背景"
                />
              </div>
            </>
          )}

          {/* Sub-tab 3: 提醒设置 (Lightweight Weather & Win32 Wellness Reminders) */}
          {subTab === 'reminders' && (
            <div className="rounded-md border border-light-outline-variant/50 bg-light-surface-container-lowest p-2.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5 text-light-primary shrink-0" aria-hidden="true" />
                  <span className="font-title text-label-lg text-light-on-surface">
                    贴心提醒与久坐感知
                  </span>
                </div>
                <ToggleSwitch
                  checked={assistantSettings.enabled}
                  onChange={(v) => onUpdateAssistantSettings({ enabled: v })}
                  label="总开关"
                />
              </div>

              {activity && (
                <div className="rounded bg-light-surface-container-low/80 px-2 py-1.5 flex items-center justify-between text-[11px] text-light-on-surface-variant">
                  <span>
                    本次连续专注{' '}
                    <strong className="font-mono text-light-primary tabular-nums">
                      {Math.floor(activity.workStreakSecs / 60)}
                    </strong>{' '}
                    分钟 · 距上次喝水{' '}
                    <strong className="font-mono text-light-secondary tabular-nums">
                      {Math.floor(activity.waterElapsedSecs / 60)}
                    </strong>{' '}
                    分钟
                  </span>
                  {activity.isFullscreenDnd && (
                    <span className="px-1 rounded bg-weather-sky-tint text-[10px] text-light-secondary">
                      全屏静默中
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2 text-[12px]">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-light-on-surface">天气穿衣 / 突变提醒</span>
                      <button
                        type="button"
                        onClick={onTriggerWeatherTest}
                        className="px-1.5 py-px rounded border border-light-outline-variant/50 text-[10px] text-light-primary hover:bg-holiday-mint-tint"
                      >
                        立即试看
                      </button>
                    </div>
                    <ToggleSwitch
                      checked={
                        assistantSettings.weatherMorningEnabled ||
                        assistantSettings.weatherSuddenAlertEnabled
                      }
                      onChange={(v) =>
                        onUpdateAssistantSettings({
                          weatherMorningEnabled: v,
                          weatherSuddenAlertEnabled: v,
                        })
                      }
                      label="天气穿衣与突变提醒"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-light-on-surface-variant">
                    <span>仅非工作时段提醒 · 避开工作日</span>
                    <select
                      aria-label="工作日开始时间"
                      value={assistantSettings.workStart}
                      onChange={(e) =>
                        onUpdateAssistantSettings({ workStart: e.target.value })
                      }
                      className="rounded border border-light-outline-variant/60 bg-light-surface px-1 py-px font-mono text-[10px] tabular-nums text-light-on-surface"
                    >
                      <option value="08:30">08:30</option>
                      <option value="09:00">09:00</option>
                      <option value="09:30">09:30</option>
                      <option value="10:00">10:00</option>
                    </select>
                    <span>-</span>
                    <select
                      aria-label="工作日结束时间"
                      value={assistantSettings.workEnd}
                      onChange={(e) =>
                        onUpdateAssistantSettings({ workEnd: e.target.value })
                      }
                      className="rounded border border-light-outline-variant/60 bg-light-surface px-1 py-px font-mono text-[10px] tabular-nums text-light-on-surface"
                    >
                      <option value="17:00">17:00</option>
                      <option value="17:30">17:30</option>
                      <option value="18:00">18:00</option>
                      <option value="18:30">18:30</option>
                      <option value="19:00">19:00</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-light-outline-variant/25">
                  <div className="flex items-center gap-1.5">
                    <span className="text-light-on-surface">定时喝水提醒</span>
                    <select
                      aria-label="喝水提醒间隔"
                      value={assistantSettings.waterIntervalMin}
                      onChange={(e) =>
                        onUpdateAssistantSettings({ waterIntervalMin: Number(e.target.value) })
                      }
                      className="rounded border border-light-outline-variant/60 bg-light-surface px-1 py-0.5 text-[11px] tabular-nums text-light-on-surface"
                    >
                      <option value={45}>每 45 分钟</option>
                      <option value={60}>每 60 分钟</option>
                      <option value={90}>每 90 分钟</option>
                    </select>
                  </div>
                  <ToggleSwitch
                    checked={assistantSettings.waterReminderEnabled}
                    onChange={(v) => onUpdateAssistantSettings({ waterReminderEnabled: v })}
                    label="定时喝水提醒"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-light-outline-variant/25">
                  <div className="flex items-center gap-1.5">
                    <span className="text-light-on-surface">长时工作休息</span>
                    <select
                      aria-label="连续工作提醒时长"
                      value={assistantSettings.workStreakMin}
                      onChange={(e) =>
                        onUpdateAssistantSettings({ workStreakMin: Number(e.target.value) })
                      }
                      className="rounded border border-light-outline-variant/60 bg-light-surface px-1 py-0.5 text-[11px] tabular-nums text-light-on-surface"
                    >
                      <option value={40}>满 40 分钟</option>
                      <option value={50}>满 50 分钟</option>
                      <option value={60}>满 60 分钟</option>
                    </select>
                  </div>
                  <ToggleSwitch
                    checked={assistantSettings.workRestEnabled}
                    onChange={(v) => onUpdateAssistantSettings({ workRestEnabled: v })}
                    label="长时工作休息提醒"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-light-outline-variant/25">
                  <div className="flex items-center gap-1.5">
                    <span className="text-light-on-surface">夜间免打扰</span>
                    <select
                      aria-label="夜间免打扰开始时间"
                      value={assistantSettings.quietStart}
                      onChange={(e) =>
                        onUpdateAssistantSettings({ quietStart: e.target.value })
                      }
                      className="rounded border border-light-outline-variant/60 bg-light-surface px-1 py-px font-mono text-[10px] tabular-nums text-light-on-surface"
                    >
                      <option value="21:30">21:30</option>
                      <option value="22:00">22:00</option>
                      <option value="22:30">22:30</option>
                      <option value="23:00">23:00</option>
                      <option value="23:30">23:30</option>
                    </select>
                    <span className="text-[11px] text-light-on-surface-variant">-</span>
                    <select
                      aria-label="夜间免打扰结束时间"
                      value={assistantSettings.quietEnd}
                      onChange={(e) =>
                        onUpdateAssistantSettings({ quietEnd: e.target.value })
                      }
                      className="rounded border border-light-outline-variant/60 bg-light-surface px-1 py-px font-mono text-[10px] tabular-nums text-light-on-surface"
                    >
                      <option value="06:30">06:30</option>
                      <option value="07:00">07:00</option>
                      <option value="07:30">07:30</option>
                      <option value="08:00">08:00</option>
                      <option value="08:30">08:30</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] text-light-on-surface-variant">全屏静默</span>
                    <ToggleSwitch
                      checked={assistantSettings.respectFullscreenDnd}
                      onChange={(v) => onUpdateAssistantSettings({ respectFullscreenDnd: v })}
                      label="全屏自动静默"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Sub-tab 4: 关于 (App Identity, Runtime Info, Local Storage & Attribution) */}
          {subTab === 'about' && (
            <>
              {/* Brand Identity Card */}
              <div className="rounded-md border border-light-outline-variant/50 bg-gradient-to-br from-weather-sky-tint/45 via-light-surface-container-lowest to-holiday-mint-tint/55 px-2.5 py-2 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-md bg-light-surface-container-lowest border border-light-outline-variant/45 shadow-sm flex items-center justify-center shrink-0">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle cx="8" cy="8" r="4" fill="#008272" />
                      <circle cx="16" cy="8" r="4" fill="#0060AB" />
                      <circle cx="8" cy="16" r="4" fill="#B45309" />
                      <circle cx="16" cy="16" r="4" fill="#39A08F" />
                    </svg>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-[17px] font-bold leading-tight text-light-on-surface tracking-tight">
                        {runtimeInfo.name}
                      </span>
                      <span className="px-1.5 py-px rounded bg-holiday-mint-tint border border-light-primary/25 font-mono text-[10px] font-medium text-light-primary tabular-nums">
                        v{runtimeInfo.version}
                      </span>
                    </div>
                    <span className="font-body text-[11px] text-light-on-surface-variant truncate">
                      轻量桌面个人日历 · 天气 · 提醒 · 记事
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyAboutInfo()}
                  className="px-2 py-1 rounded border border-light-outline-variant/55 bg-light-surface-container-lowest/90 hover:bg-holiday-mint-tint hover:border-light-primary/40 hover:text-light-primary font-label text-[11px] text-light-on-surface-variant inline-flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap"
                >
                  {copiedAboutInfo ? (
                    <>
                      <Check className="w-3 h-3 text-light-primary" aria-hidden="true" />
                      <span className="text-light-primary">已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      <span>复制信息</span>
                    </>
                  )}
                </button>
              </div>

              {/* Software Update Card */}
              {(() => {
                const progress = formatDownloadProgress(
                  updateState.downloadedBytes,
                  updateState.totalBytes
                );
                const isBusy =
                  updateState.phase === 'checking' ||
                  updateState.phase === 'downloading' ||
                  updateState.phase === 'installing';
                const isTauri = runtimeInfo.runtime === 'tauri';
                const isStoreManaged = runtimeInfo.distribution === 'microsoft-store';

                if (isStoreManaged) {
                  return (
                    <div className="rounded-md border border-light-outline-variant/50 bg-light-surface-container-lowest px-2.5 py-2 flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-title text-[12px] font-semibold text-light-on-surface whitespace-nowrap">
                          软件更新
                        </span>
                        <span className="px-1.5 py-px rounded border bg-holiday-mint-tint text-light-primary border-light-primary/25 font-mono text-[10px] font-medium truncate">
                          Microsoft Store
                        </span>
                      </div>
                      <span className="font-body text-[11px] leading-snug text-light-on-surface-variant">
                        当前由 Microsoft Store 分发，版本更新与数字签名由微软商店自动托管。
                      </span>
                    </div>
                  );
                }
                const statusBadge =
                  updateState.phase === 'up-to-date'
                    ? {
                        text: '已是最新',
                        cls: 'bg-holiday-mint-tint text-light-primary border-light-primary/25',
                      }
                    : updateState.phase === 'available' && updateState.release
                    ? {
                        text: `新版本 v${updateState.release.version}`,
                        cls: 'bg-holiday-mint-tint text-light-primary border-light-primary/35',
                      }
                    : updateState.phase === 'downloading'
                    ? {
                        text: '下载中',
                        cls: 'bg-weather-sky-tint text-light-secondary border-light-secondary/30',
                      }
                    : updateState.phase === 'installing'
                    ? {
                        text: '安装中',
                        cls: 'bg-holiday-mint-tint text-light-primary border-light-primary/35',
                      }
                    : updateState.phase === 'error'
                    ? {
                        text: '检查失败',
                        cls: 'bg-light-error-container/70 text-light-error border-light-error/30',
                      }
                    : updateState.phase === 'web-only'
                    ? {
                        text: 'Web 预览',
                        cls: 'bg-weather-sky-tint text-light-secondary border-light-secondary/30',
                      }
                    : null;

                const statusText = (() => {
                  switch (updateState.phase) {
                    case 'checking':
                      return '正在连接 GitHub 检查新版本…';
                    case 'up-to-date':
                      return `当前 v${runtimeInfo.version} 已是最新正式版本`;
                    case 'available':
                      return updateState.release
                        ? `发现新版本 v${updateState.release.version}，点击立即下载并安装`
                        : '发现新版本，可立即更新';
                    case 'downloading':
                      return `正在下载 v${updateState.release?.version ?? ''}（${progress.label}）`;
                    case 'installing':
                      return '下载完成，正在安装更新并自动重启…';
                    case 'web-only':
                      return updateState.release
                        ? `发现新版本 v${updateState.release.version}（仅桌面端支持自动安装）`
                        : `当前 v${runtimeInfo.version} 已是最新（自动安装仅支持桌面端）`;
                    case 'error':
                      return updateState.errorMessage || '检查或下载更新失败';
                    default:
                      return isTauri
                        ? '检查 GitHub Releases 最新正式版本并一键更新'
                        : 'Web 预览模式支持检查版本，手动前往 Releases 下载';
                  }
                })();

                return (
                  <div className="rounded-md border border-light-outline-variant/50 bg-light-surface-container-lowest px-2.5 py-2 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-title text-[12px] font-semibold text-light-on-surface whitespace-nowrap">
                            软件更新
                          </span>
                          {statusBadge && (
                            <span
                              className={`px-1.5 py-px rounded border font-mono text-[10px] font-medium tabular-nums truncate ${statusBadge.cls}`}
                            >
                              {statusBadge.text}
                            </span>
                          )}
                        </div>
                        <span
                          className={`font-body text-[11px] leading-snug break-words ${
                            updateState.phase === 'error'
                              ? 'text-light-error'
                              : 'text-light-on-surface-variant'
                          }`}
                        >
                          {statusText}
                        </span>
                      </div>

                      {updateState.phase === 'available' && isTauri ? (
                        <button
                          type="button"
                          onClick={onInstallAvailableUpdate}
                          className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[11px] inline-flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap"
                        >
                          <Download className="w-3 h-3" aria-hidden="true" />
                          <span>立即更新</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={onCheckForUpdates}
                          className="px-2 py-1 rounded border border-light-outline-variant/55 bg-light-surface-container-low/70 hover:bg-holiday-mint-tint hover:border-light-primary/40 hover:text-light-primary font-label text-[11px] text-light-on-surface inline-flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap disabled:opacity-55"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${isBusy ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                          />
                          <span>
                            {updateState.phase === 'checking'
                              ? '检查中…'
                              : updateState.phase === 'downloading'
                              ? progress.percent !== null
                                ? `下载 ${progress.percent}%`
                                : '下载中…'
                              : updateState.phase === 'installing'
                              ? '安装中…'
                              : updateState.phase === 'error'
                              ? '重试检查'
                              : '检查更新'}
                          </span>
                        </button>
                      )}
                    </div>

                    {(updateState.phase === 'downloading' ||
                      updateState.phase === 'installing') && (
                      <div className="flex flex-col gap-1">
                        <div className="h-1.5 w-full rounded-full bg-light-surface-container-high overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-light-primary transition-all duration-150 ${
                              updateState.phase === 'downloading' &&
                              progress.percent === null
                                ? 'w-1/2 animate-pulse'
                                : ''
                            }`}
                            style={
                              updateState.phase === 'installing'
                                ? { width: '100%' }
                                : progress.percent !== null
                                ? { width: `${progress.percent}%` }
                                : undefined
                            }
                          />
                        </div>
                        <span className="font-body text-[10px] text-light-on-surface-variant">
                          {updateState.phase === 'installing'
                            ? '正在应用更新包并重启 icalendar…'
                            : '下载完成并验证签名后将自动安装并重启'}
                        </span>
                      </div>
                    )}

                    {(updateState.phase === 'available' ||
                      updateState.phase === 'web-only') &&
                      updateState.release && (
                        <div className="rounded bg-light-surface-container-low/75 px-2 py-1.5 max-h-[68px] overflow-y-auto">
                          <p className="font-body text-[11px] leading-snug text-light-on-surface whitespace-pre-line break-words">
                            {updateState.release.notes}
                          </p>
                        </div>
                      )}

                    {(updateState.phase === 'error' ||
                      updateState.phase === 'web-only') && (
                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenReleasesPage(
                              updateState.release?.releaseUrl ?? APP_RELEASES_URL
                            )
                          }
                          className="px-2 py-0.5 rounded border border-light-outline-variant/55 bg-light-surface-container-low/60 hover:bg-holiday-mint-tint hover:border-light-primary/40 hover:text-light-primary font-label text-[11px] text-light-on-surface inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          <span>前往 Releases 下载</span>
                        </button>
                      </div>
                    )}

                    <div className="pt-1.5 border-t border-light-outline-variant/30 flex items-center justify-between gap-2">
                      <div className="flex flex-col min-w-0">
                        <span className="font-body text-[11px] text-light-on-surface">
                          自动检查更新
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-body text-[10px] text-light-on-surface-variant">
                            启动后及每 12 小时静默检查
                          </span>
                          {generalSettings.skippedUpdateVersion && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateGeneralSettings({ skippedUpdateVersion: null })
                              }
                              className="font-label text-[10px] text-light-primary hover:underline whitespace-nowrap"
                            >
                              恢复已忽略的 v{generalSettings.skippedUpdateVersion}
                            </button>
                          )}
                        </div>
                      </div>
                      <ToggleSwitch
                        checked={generalSettings.autoCheckUpdates}
                        onChange={(v) =>
                          onUpdateGeneralSettings({ autoCheckUpdates: v })
                        }
                        label="自动检查更新"
                      />
                    </div>
                  </div>
                );
              })()}

              {/* Runtime & Local Data Card */}
              <div className="rounded-md border border-light-outline-variant/50 bg-light-surface-container-lowest px-2.5 py-2 flex flex-col gap-1.5">
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-[10px] text-light-on-surface-variant">
                      运行环境
                    </span>
                    <span className="font-mono text-[11px] text-light-on-surface truncate tabular-nums">
                      {runtimeSummary}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-[10px] text-light-on-surface-variant">
                      全局快捷键
                    </span>
                    <div className="flex items-center gap-1 text-[11px] text-light-on-surface">
                      <kbd className="px-1.5 py-px rounded bg-light-surface-container-low border border-light-outline-variant/55 font-mono text-[10px] text-light-primary">
                        Alt+C
                      </kbd>
                      <span className="font-body text-[11px] text-light-on-surface-variant">
                        显示 / 隐藏窗口
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-[10px] text-light-on-surface-variant">
                      技术架构
                    </span>
                    <span className="font-body text-[11px] text-light-on-surface truncate">
                      Rust · React 19 · Tailwind CSS
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-[10px] text-light-on-surface-variant">
                      离线与隐私
                    </span>
                    <span className="font-body text-[11px] text-light-on-surface truncate">
                      内置本地字体 · 仅本机存储
                    </span>
                  </div>
                </div>

                <div className="pt-1.5 border-t border-light-outline-variant/30 flex items-center justify-between gap-2">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-[10px] text-light-on-surface-variant">
                      本地数据目录
                    </span>
                    <span
                      title={runtimeInfo.dataDir ?? '浏览器 localStorage 本地存储'}
                      className="font-mono text-[11px] text-light-on-surface-variant truncate"
                    >
                      {runtimeInfo.dataDir ?? '浏览器 localStorage 本地存储'}
                    </span>
                  </div>
                  {runtimeInfo.runtime === 'tauri' && (
                    <button
                      type="button"
                      onClick={() => void handleOpenDataDir()}
                      className="px-2 py-1 rounded border border-light-outline-variant/55 bg-light-surface-container-low/60 hover:bg-holiday-mint-tint hover:border-light-primary/40 hover:text-light-primary font-label text-[11px] text-light-on-surface inline-flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap"
                    >
                      <FolderOpen className="w-3 h-3" aria-hidden="true" />
                      <span>打开目录</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Repository & Data Attribution Card */}
              <div className="rounded-md border border-light-outline-variant/50 bg-light-surface-container-lowest px-2.5 py-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-title text-[12px] font-semibold text-light-on-surface">
                      项目主页
                    </span>
                    <span className="font-mono text-[11px] text-light-on-surface-variant truncate">
                      {APP_REPO_URL.replace(/^https?:\/\//, '')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleOpenRepo()}
                    className="px-2 py-1 rounded border border-light-outline-variant/55 bg-light-surface-container-low/60 hover:bg-holiday-mint-tint hover:border-light-primary/40 hover:text-light-primary font-label text-[11px] text-light-on-surface inline-flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    <span>访问仓库</span>
                  </button>
                </div>

                <p className="pt-1 border-t border-light-outline-variant/25 font-body text-[11px] leading-snug text-light-on-surface-variant">
                  天气数据源自 Open-Meteo / MET Norway，节假日数据同步自 holiday-cn，农历黄历离线计算。
                </p>

                {aboutActionFeedback && (
                  <p className="font-body text-[11px] text-light-error">{aboutActionFeedback}</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
