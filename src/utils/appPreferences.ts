export type TrayIconMode = 'date' | 'temp' | 'default';
export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentColor = 'teal' | 'blue' | 'amber' | 'violet';

export interface GeneralSettings {
  autoStart: boolean;
  trayIconMode: TrayIconMode;
  themeMode: ThemeMode;
  accentColor: AccentColor;
  autoHideOnBlur: boolean;
  showZodiacAnimation: boolean;
  autoCheckUpdates: boolean;
  skippedUpdateVersion: string | null;
}

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  autoStart: true,
  trayIconMode: 'date',
  themeMode: 'light',
  accentColor: 'teal',
  autoHideOnBlur: true,
  showZodiacAnimation: true,
  autoCheckUpdates: true,
  skippedUpdateVersion: null,
};

export const ACCENT_SWATCHES: Array<{
  id: AccentColor;
  label: string;
  hex: string;
}> = [
  { id: 'teal', label: '青黛绿', hex: '#00675A' },
  { id: 'blue', label: '晴空蓝', hex: '#0060AB' },
  { id: 'amber', label: '暖琥珀', hex: '#B45309' },
  { id: 'violet', label: '暮色紫', hex: '#6D28D9' },
];

export function mergeGeneralSettings(
  partial?: Partial<GeneralSettings> | null
): GeneralSettings {
  if (!partial || typeof partial !== 'object') {
    return { ...DEFAULT_GENERAL_SETTINGS };
  }
  const validTray: TrayIconMode[] = ['date', 'temp', 'default'];
  const validTheme: ThemeMode[] = ['light', 'dark', 'system'];
  const validAccent: AccentColor[] = ['teal', 'blue', 'amber', 'violet'];

  return {
    autoStart:
      typeof partial.autoStart === 'boolean'
        ? partial.autoStart
        : DEFAULT_GENERAL_SETTINGS.autoStart,
    trayIconMode: validTray.includes(partial.trayIconMode as TrayIconMode)
      ? (partial.trayIconMode as TrayIconMode)
      : DEFAULT_GENERAL_SETTINGS.trayIconMode,
    themeMode: validTheme.includes(partial.themeMode as ThemeMode)
      ? (partial.themeMode as ThemeMode)
      : DEFAULT_GENERAL_SETTINGS.themeMode,
    accentColor: validAccent.includes(partial.accentColor as AccentColor)
      ? (partial.accentColor as AccentColor)
      : DEFAULT_GENERAL_SETTINGS.accentColor,
    autoHideOnBlur:
      typeof partial.autoHideOnBlur === 'boolean'
        ? partial.autoHideOnBlur
        : DEFAULT_GENERAL_SETTINGS.autoHideOnBlur,
    showZodiacAnimation:
      typeof partial.showZodiacAnimation === 'boolean'
        ? partial.showZodiacAnimation
        : DEFAULT_GENERAL_SETTINGS.showZodiacAnimation,
    autoCheckUpdates:
      typeof partial.autoCheckUpdates === 'boolean'
        ? partial.autoCheckUpdates
        : DEFAULT_GENERAL_SETTINGS.autoCheckUpdates,
    skippedUpdateVersion:
      typeof partial.skippedUpdateVersion === 'string' &&
      partial.skippedUpdateVersion.trim().length > 0
        ? partial.skippedUpdateVersion.trim().replace(/^v/i, '').slice(0, 64)
        : null,
  };
}

export function resolveEffectiveTheme(
  mode: ThemeMode,
  prefersDark: boolean
): 'light' | 'dark' {
  if (mode === 'system') return prefersDark ? 'dark' : 'light';
  return mode;
}

export function applyThemeToDocument(
  themeMode: ThemeMode,
  accentColor: AccentColor
): 'light' | 'dark' {
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const effective = resolveEffectiveTheme(themeMode, prefersDark);

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = effective;
    root.dataset.accent = accentColor;
    root.style.colorScheme = effective;
  }
  return effective;
}

function getAccentHex(accent: AccentColor): string {
  return ACCENT_SWATCHES.find((a) => a.id === accent)?.hex ?? '#00675A';
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTrayIconToCanvas(
  mode: Exclude<TrayIconMode, 'default'>,
  day: number,
  temp: number,
  accent: AccentColor
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);

  if (mode === 'date') {
    const x = 3;
    const y = 3;
    const w = 58;
    const h = 58;
    const r = 13;

    // White calendar body clipped inside rounded square
    ctx.save();
    drawRoundedRectPath(ctx, x, y, w, h, r);
    ctx.clip();

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, w, h);

    // Top accent header bar
    ctx.fillStyle = getAccentHex(accent);
    ctx.fillRect(x, y, w, 19);

    // Tiny binding pins
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(20, 12, 2.5, 0, Math.PI * 2);
    ctx.arc(44, 12, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Crisp bold day number
    const text = String(day);
    ctx.fillStyle = '#111827';
    ctx.font = '800 33px "Red Hat Display", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 32, 43);
    ctx.restore();

    // Subtle crisp outer border for contrast on light taskbars
    drawRoundedRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    return canvas;
  }

  // Temperature pill badge
  const roundedTemp = Math.round(temp);
  const bg =
    roundedTemp <= 5
      ? '#0284C7'
      : roundedTemp <= 24
      ? '#007A68'
      : roundedTemp <= 31
      ? '#D97706'
      : '#DC2626';

  const x = 3;
  const y = 3;
  const w = 58;
  const h = 58;
  const r = 15;

  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = bg;
  ctx.fill();

  drawRoundedRectPath(ctx, x + 1, y + 1, w - 2, h - 2, r - 1);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const label = `${roundedTemp}°`;
  const fontSize = label.length <= 2 ? 36 : label.length === 3 ? 29 : 22;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${fontSize}px "Red Hat Display", "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 33, 34);

  return canvas;
}

export function renderDynamicTrayIconRgba(
  mode: Exclude<TrayIconMode, 'default'>,
  day: number,
  temp: number,
  accent: AccentColor
): { width: number; height: number; rgba: number[] } | null {
  const canvas = drawTrayIconToCanvas(mode, day, temp, accent);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    width: canvas.width,
    height: canvas.height,
    rgba: Array.from(imgData.data),
  };
}

export function renderTrayIconPreviewUrl(
  mode: Exclude<TrayIconMode, 'default'>,
  day: number,
  temp: number,
  accent: AccentColor
): string | null {
  const canvas = drawTrayIconToCanvas(mode, day, temp, accent);
  if (!canvas) return null;
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
