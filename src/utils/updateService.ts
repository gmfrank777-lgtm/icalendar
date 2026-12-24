export const APP_RELEASES_URL = 'https://github.com/gmfrank777-lgtm/icalendar/releases';
export const GITHUB_LATEST_RELEASE_API_URL =
  'https://api.github.com/repos/gmfrank777-lgtm/icalendar/releases/latest';

export const AUTO_UPDATE_STARTUP_DELAY_MS = 10_000;
export const AUTO_UPDATE_POLL_INTERVAL_MS = 12 * 60 * 60 * 1000;
export const UPDATE_CHECK_TIMEOUT_MS = 12_000;
export const UPDATE_DOWNLOAD_TIMEOUT_MS = 90_000;

export interface ParsedSemVer {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

export interface UpdateReleaseInfo {
  version: string;
  currentVersion: string;
  notes: string;
  pubDate?: string;
  releaseUrl: string;
  source: 'tauri-updater' | 'github-api';
}

export type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'installing'
  | 'web-only'
  | 'error';

export type UpdateTrigger = 'auto' | 'manual';

export interface UpdateState {
  phase: UpdatePhase;
  trigger: UpdateTrigger | null;
  release: UpdateReleaseInfo | null;
  downloadedBytes: number;
  totalBytes: number | null;
  percent: number | null;
  errorMessage: string | null;
  lastCheckedAt: number | null;
  bannerDismissedForVersion: string | null;
  bannerErrorVisible: boolean;
}

export type UpdateAction =
  | { type: 'CHECK_START'; trigger: UpdateTrigger }
  | { type: 'CHECK_UP_TO_DATE'; checkedAt: number; webPreview?: boolean }
  | { type: 'CHECK_AVAILABLE'; release: UpdateReleaseInfo; checkedAt: number; webPreview?: boolean }
  | { type: 'AUTO_CHECK_FAILED'; checkedAt: number }
  | { type: 'DOWNLOAD_START'; release: UpdateReleaseInfo; totalBytes?: number | null }
  | { type: 'DOWNLOAD_PROGRESS'; downloadedBytes: number; totalBytes?: number | null }
  | { type: 'INSTALL_START' }
  | { type: 'FAILED'; message: string; checkedAt?: number; showInBanner?: boolean }
  | { type: 'DISMISS_BANNER'; version?: string | null }
  | { type: 'CLEAR_ERROR' };

export interface LatestJsonManifestInfo {
  version: string;
  notes: string;
  pubDate?: string;
  platforms: Record<string, { url: string; signature: string }>;
}

export interface GitHubReleaseInfo {
  version: string;
  notes: string;
  pubDate?: string;
  htmlUrl: string;
  draft: boolean;
  prerelease: boolean;
}

export type WebUpdateCheckResult =
  | { status: 'available'; release: UpdateReleaseInfo }
  | { status: 'up-to-date'; latestVersion: string; releaseUrl: string };

const SEMVER_RE =
  /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/;

export function normalizeVersionTag(raw: string): string {
  return raw.trim().replace(/^v/i, '');
}

export function parseSemVer(raw: string): ParsedSemVer | null {
  if (typeof raw !== 'string') return null;
  const cleaned = normalizeVersionTag(raw);
  const match = cleaned.match(SEMVER_RE);
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (!Number.isSafeInteger(major) || !Number.isSafeInteger(minor) || !Number.isSafeInteger(patch)) {
    return null;
  }
  const prerelease = match[4] ? match[4].split('.') : [];
  return { major, minor, patch, prerelease };
}

function comparePrereleaseIdentifiers(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 0;
  if (a.length === 0) return 1;
  if (b.length === 0) return -1;

  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const idA = a[i];
    const idB = b[i];
    if (idA === undefined) return -1;
    if (idB === undefined) return 1;
    if (idA === idB) continue;

    const numA = /^\d+$/.test(idA);
    const numB = /^\d+$/.test(idB);
    if (numA && numB) {
      const diff = Number(idA) - Number(idB);
      if (diff !== 0) return diff > 0 ? 1 : -1;
    } else if (numA !== numB) {
      return numA ? -1 : 1;
    } else {
      return idA > idB ? 1 : -1;
    }
  }
  return 0;
}

export function compareSemVer(a: string, b: string): number {
  const parsedA = parseSemVer(a);
  const parsedB = parseSemVer(b);
  if (!parsedA || !parsedB) return 0;

  if (parsedA.major !== parsedB.major) return parsedA.major > parsedB.major ? 1 : -1;
  if (parsedA.minor !== parsedB.minor) return parsedA.minor > parsedB.minor ? 1 : -1;
  if (parsedA.patch !== parsedB.patch) return parsedA.patch > parsedB.patch ? 1 : -1;

  return comparePrereleaseIdentifiers(parsedA.prerelease, parsedB.prerelease);
}

export function isNewerVersion(candidate: string, current: string): boolean {
  if (!parseSemVer(candidate) || !parseSemVer(current)) return false;
  return compareSemVer(candidate, current) > 0;
}

export function buildReleaseTagUrl(version: string): string {
  const normalized = normalizeVersionTag(version);
  if (!parseSemVer(normalized)) return APP_RELEASES_URL;
  return `${APP_RELEASES_URL}/tag/v${normalized}`;
}

export function summarizeReleaseNotes(rawNotes?: string | null, maxLines = 6): string {
  if (!rawNotes || typeof rawNotes !== 'string') {
    return '包含功能优化与问题修复，建议更新至最新版本。';
  }
  const lines = rawNotes
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) return false;
      if (/^\*\*Full Changelog\*\*:/i.test(line)) return false;
      if (/^<!--[\s\S]*-->$/.test(line)) return false;
      return true;
    })
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/, '')
        .replace(/^[-*]\s+/, '• ')
        .replace(/\s+by\s+@[A-Za-z0-9-]+\s+in\s+https?:\/\/\S+$/i, '')
        .trim()
    )
    .filter(Boolean);

  if (lines.length === 0) {
    return '包含功能优化与问题修复，建议更新至最新版本。';
  }

  const sliced = lines.slice(0, Math.max(1, maxLines));
  if (lines.length > sliced.length) {
    sliced[sliced.length - 1] = `${sliced[sliced.length - 1]} …`;
  }
  return sliced.join('\n');
}

export function parseLatestJsonManifest(raw: unknown): LatestJsonManifestInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.version !== 'string' || !parseSemVer(obj.version)) {
    return null;
  }
  const platformsRaw = obj.platforms;
  if (!platformsRaw || typeof platformsRaw !== 'object') {
    return null;
  }

  const platforms: Record<string, { url: string; signature: string }> = {};
  for (const [key, val] of Object.entries(platformsRaw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const entry = val as Record<string, unknown>;
    if (
      typeof entry.url === 'string' &&
      entry.url.startsWith('https://') &&
      typeof entry.signature === 'string' &&
      entry.signature.trim().length > 0
    ) {
      platforms[key] = {
        url: entry.url.trim(),
        signature: entry.signature.trim(),
      };
    }
  }

  if (Object.keys(platforms).length === 0) {
    return null;
  }

  return {
    version: normalizeVersionTag(obj.version),
    notes: typeof obj.notes === 'string' ? obj.notes : '',
    pubDate: typeof obj.pub_date === 'string' ? obj.pub_date : undefined,
    platforms,
  };
}

export function parseGitHubReleasePayload(raw: unknown): GitHubReleaseInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const tagName = typeof obj.tag_name === 'string' ? obj.tag_name : '';
  const version = normalizeVersionTag(tagName);
  if (!parseSemVer(version)) return null;

  const htmlUrl =
    typeof obj.html_url === 'string' && obj.html_url.startsWith(APP_RELEASES_URL)
      ? obj.html_url
      : buildReleaseTagUrl(version);

  return {
    version,
    notes: typeof obj.body === 'string' ? obj.body : '',
    pubDate: typeof obj.published_at === 'string' ? obj.published_at : undefined,
    htmlUrl,
    draft: Boolean(obj.draft),
    prerelease: Boolean(obj.prerelease),
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDownloadProgress(
  downloadedBytes: number,
  totalBytes: number | null
): { percent: number | null; label: string } {
  const safeDownloaded = Math.max(0, Number.isFinite(downloadedBytes) ? downloadedBytes : 0);
  if (totalBytes !== null && Number.isFinite(totalBytes) && totalBytes > 0) {
    const percent = Math.max(0, Math.min(100, Math.round((safeDownloaded / totalBytes) * 100)));
    return {
      percent,
      label: `${percent}% · ${formatBytes(safeDownloaded)} / ${formatBytes(totalBytes)}`,
    };
  }
  return {
    percent: null,
    label: safeDownloaded > 0 ? `已下载 ${formatBytes(safeDownloaded)}` : '正在连接下载…',
  };
}

export function formatUpdateErrorMessage(error: unknown): string {
  const raw =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === 'string'
      ? error
      : String(error ?? '');
  const lower = raw.toLowerCase();

  if (
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('aborterror') ||
    lower.includes('aborted')
  ) {
    return '连接 GitHub 更新服务超时，请稍后重试或前往 Releases 手动下载';
  }
  if (lower.includes('404') || lower.includes('not found') || lower.includes('latest.json')) {
    return '暂未获取到最新更新清单，请前往 GitHub Releases 页面查看下载';
  }
  if (lower.includes('403') || lower.includes('rate limit')) {
    return 'GitHub 接口请求受限，请稍后重试或前往 Releases 手动下载';
  }
  if (
    lower.includes('signature') ||
    lower.includes('verify') ||
    lower.includes('minisign') ||
    lower.includes('pubkey')
  ) {
    return '更新包签名校验未通过，为保障安全已中止安装，请前往 Releases 下载';
  }
  if (
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('dns') ||
    lower.includes('connect') ||
    lower.includes('offline') ||
    lower.includes('reqwest') ||
    lower.includes('error sending request')
  ) {
    return '网络不可用或无法连接 GitHub，请检查网络后重试';
  }

  const trimmed = raw.replace(/^Error:\s*/i, '').trim();
  if (!trimmed) {
    return '检查或下载更新失败，请前往 GitHub Releases 手动下载';
  }
  return trimmed.length > 72 ? `${trimmed.slice(0, 72)}…` : trimmed;
}

export function createInitialUpdateState(): UpdateState {
  return {
    phase: 'idle',
    trigger: null,
    release: null,
    downloadedBytes: 0,
    totalBytes: null,
    percent: null,
    errorMessage: null,
    lastCheckedAt: null,
    bannerDismissedForVersion: null,
    bannerErrorVisible: false,
  };
}

export function reduceUpdateState(state: UpdateState, action: UpdateAction): UpdateState {
  switch (action.type) {
    case 'CHECK_START':
      if (state.phase === 'downloading' || state.phase === 'installing') {
        return state;
      }
      return {
        ...state,
        phase: 'checking',
        trigger: action.trigger,
        errorMessage: null,
        bannerErrorVisible: false,
      };

    case 'CHECK_UP_TO_DATE':
      return {
        ...state,
        phase: action.webPreview ? 'web-only' : 'up-to-date',
        release: null,
        downloadedBytes: 0,
        totalBytes: null,
        percent: null,
        errorMessage: null,
        lastCheckedAt: action.checkedAt,
        bannerErrorVisible: false,
      };

    case 'CHECK_AVAILABLE':
      return {
        ...state,
        phase: action.webPreview ? 'web-only' : 'available',
        release: action.release,
        downloadedBytes: 0,
        totalBytes: null,
        percent: null,
        errorMessage: null,
        lastCheckedAt: action.checkedAt,
        bannerErrorVisible: false,
        bannerDismissedForVersion:
          state.bannerDismissedForVersion === action.release.version
            ? state.bannerDismissedForVersion
            : null,
      };

    case 'AUTO_CHECK_FAILED':
      return {
        ...state,
        phase: state.release ? 'available' : 'idle',
        lastCheckedAt: action.checkedAt,
        errorMessage: null,
        bannerErrorVisible: false,
      };

    case 'DOWNLOAD_START':
      return {
        ...state,
        phase: 'downloading',
        release: action.release,
        downloadedBytes: 0,
        totalBytes: action.totalBytes ?? null,
        percent: action.totalBytes && action.totalBytes > 0 ? 0 : null,
        errorMessage: null,
        bannerDismissedForVersion: null,
        bannerErrorVisible: false,
      };

    case 'DOWNLOAD_PROGRESS': {
      const nextTotal =
        action.totalBytes !== undefined ? action.totalBytes : state.totalBytes;
      const { percent } = formatDownloadProgress(action.downloadedBytes, nextTotal);
      return {
        ...state,
        phase: 'downloading',
        downloadedBytes: Math.max(0, action.downloadedBytes),
        totalBytes: nextTotal,
        percent,
      };
    }

    case 'INSTALL_START':
      return {
        ...state,
        phase: 'installing',
        percent: 100,
        errorMessage: null,
        bannerErrorVisible: false,
      };

    case 'FAILED':
      return {
        ...state,
        phase: 'error',
        errorMessage: action.message,
        lastCheckedAt: action.checkedAt ?? state.lastCheckedAt,
        bannerErrorVisible: Boolean(action.showInBanner),
      };

    case 'DISMISS_BANNER':
      return {
        ...state,
        bannerDismissedForVersion:
          action.version ?? state.release?.version ?? state.bannerDismissedForVersion,
        bannerErrorVisible: false,
      };

    case 'CLEAR_ERROR':
      return {
        ...state,
        phase: state.release ? 'available' : 'idle',
        errorMessage: null,
        bannerErrorVisible: false,
      };

    default:
      return state;
  }
}

export function shouldShowUpdateBanner(
  state: UpdateState,
  skippedVersion: string | null
): boolean {
  if (state.phase === 'downloading' || state.phase === 'installing') {
    return state.release !== null;
  }
  if (state.phase === 'error') {
    return state.bannerErrorVisible;
  }
  if (state.phase !== 'available' || !state.release) {
    return false;
  }

  const normalizedRelease = normalizeVersionTag(state.release.version);
  if (skippedVersion && normalizeVersionTag(skippedVersion) === normalizedRelease) {
    return false;
  }
  if (
    state.bannerDismissedForVersion &&
    normalizeVersionTag(state.bannerDismissedForVersion) === normalizedRelease
  ) {
    return false;
  }
  return true;
}

export async function checkWebLatestRelease(
  currentVersion: string,
  options?: {
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
  }
): Promise<WebUpdateCheckResult> {
  const timeoutMs = options?.timeoutMs ?? UPDATE_CHECK_TIMEOUT_MS;
  const fetchFn = options?.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);

  const forwardAbort = () => controller.abort(options?.signal?.reason);
  options?.signal?.addEventListener('abort', forwardAbort, { once: true });

  try {
    const res = await fetchFn(GITHUB_LATEST_RELEASE_API_URL, {
      signal: controller.signal,
      headers: {
        Accept: 'application/vnd.github+json',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const payload = (await res.json()) as unknown;
    const parsed = parseGitHubReleasePayload(payload);
    if (!parsed || parsed.draft || parsed.prerelease) {
      return {
        status: 'up-to-date',
        latestVersion: normalizeVersionTag(currentVersion),
        releaseUrl: APP_RELEASES_URL,
      };
    }

    const normalizedCurrent = normalizeVersionTag(currentVersion);
    if (isNewerVersion(parsed.version, normalizedCurrent)) {
      return {
        status: 'available',
        release: {
          version: parsed.version,
          currentVersion: normalizedCurrent,
          notes: summarizeReleaseNotes(parsed.notes),
          pubDate: parsed.pubDate,
          releaseUrl: parsed.htmlUrl,
          source: 'github-api',
        },
      };
    }

    return {
      status: 'up-to-date',
      latestVersion: parsed.version,
      releaseUrl: parsed.htmlUrl,
    };
  } finally {
    clearTimeout(timer);
    options?.signal?.removeEventListener('abort', forwardAbort);
  }
}
