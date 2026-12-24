import { useState } from 'react';
import {
  AlertCircle,
  ArrowUpCircle,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  APP_RELEASES_URL,
  formatDownloadProgress,
  type UpdateState,
} from '../utils/updateService';

interface UpdateBannerProps {
  updateState: UpdateState;
  onInstallNow: () => void;
  onRemindLater: () => void;
  onSkipVersion: (version: string) => void;
  onOpenReleases: (url?: string) => void;
}

export function UpdateBanner({
  updateState,
  onInstallNow,
  onRemindLater,
  onSkipVersion,
  onOpenReleases,
}: UpdateBannerProps) {
  const [expanded, setExpanded] = useState(false);

  const release = updateState.release;
  const progress = formatDownloadProgress(
    updateState.downloadedBytes,
    updateState.totalBytes
  );

  // Downloading or installing state: compact non-blocking progress bar
  if (
    (updateState.phase === 'downloading' || updateState.phase === 'installing') &&
    release
  ) {
    const isInstalling = updateState.phase === 'installing';
    return (
      <div
        role="status"
        aria-live="polite"
        className="absolute bottom-2 left-2.5 right-2.5 z-[25] rounded-md border border-light-primary/35 bg-light-surface-container-lowest/95 backdrop-blur-sm shadow-md px-2.5 py-2 flex flex-col gap-1.5"
      >
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <RefreshCw
              className="w-3.5 h-3.5 text-light-primary animate-spin shrink-0"
              aria-hidden="true"
            />
            <span className="font-label text-[11px] text-light-on-surface truncate">
              {isInstalling
                ? `正在安装 v${release.version}，完成后自动重启…`
                : `正在下载 v${release.version}`}
            </span>
          </div>
          <span className="font-mono text-[10px] text-light-on-surface-variant tabular-nums shrink-0 whitespace-nowrap">
            {isInstalling ? '100%' : progress.label}
          </span>
        </div>

        <div className="h-1.5 w-full rounded-full bg-light-surface-container-high overflow-hidden">
          <div
            className={`h-full rounded-full bg-light-primary transition-all duration-150 ${
              !isInstalling && progress.percent === null ? 'w-1/2 animate-pulse' : ''
            }`}
            style={
              isInstalling
                ? { width: '100%' }
                : progress.percent !== null
                ? { width: `${progress.percent}%` }
                : undefined
            }
          />
        </div>
      </div>
    );
  }

  // Banner error fallback when an update triggered from the banner fails
  if (updateState.phase === 'error' && updateState.bannerErrorVisible) {
    return (
      <div
        role="alert"
        className="absolute bottom-2 left-2.5 right-2.5 z-[25] rounded-md border border-light-error/40 bg-light-surface-container-lowest/95 backdrop-blur-sm shadow-md px-2.5 py-2 flex flex-col gap-1.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-1.5 min-w-0">
            <AlertCircle
              className="w-3.5 h-3.5 text-light-error shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span className="font-body text-[11px] leading-snug text-light-on-surface break-words">
              {updateState.errorMessage || '更新失败，请重试或前往 Releases 手动下载'}
            </span>
          </div>
          <button
            type="button"
            onClick={onRemindLater}
            aria-label="关闭更新失败提示"
            className="w-5 h-5 inline-flex items-center justify-center rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low shrink-0"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => onOpenReleases(release?.releaseUrl ?? APP_RELEASES_URL)}
            className="px-2 py-0.5 rounded border border-light-outline-variant/60 font-label text-[11px] text-light-on-surface hover:bg-light-surface-container-low inline-flex items-center gap-1 whitespace-nowrap"
          >
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
            <span>前往 Releases 下载</span>
          </button>
          <button
            type="button"
            onClick={onInstallNow}
            className="px-2.5 py-0.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[11px] whitespace-nowrap"
          >
            重试更新
          </button>
        </div>
      </div>
    );
  }

  if (updateState.phase !== 'available' || !release) {
    return null;
  }

  // Collapsed lightweight strip
  if (!expanded) {
    return (
      <div
        role="status"
        aria-label={`发现新版本 v${release.version}`}
        className="absolute bottom-2 left-2.5 right-2.5 z-[25] rounded-md border border-light-primary/35 bg-light-surface-container-lowest/95 backdrop-blur-sm shadow-md px-2.5 py-1.5 flex items-center justify-between gap-2"
      >
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex-1 min-w-0 flex items-center gap-1.5 text-left group"
          title="点击展开更新说明"
        >
          <ArrowUpCircle
            className="w-3.5 h-3.5 text-light-primary shrink-0"
            aria-hidden="true"
          />
          <span className="font-label text-[11px] text-light-on-surface whitespace-nowrap">
            发现新版本
          </span>
          <span className="px-1.5 py-px rounded bg-holiday-mint-tint border border-light-primary/25 font-mono text-[10px] font-semibold text-light-primary tabular-nums shrink-0">
            v{release.version}
          </span>
          <span className="font-body text-[10px] text-light-on-surface-variant truncate group-hover:text-light-primary transition-colors">
            查看详情
          </span>
          <ChevronUp
            className="w-3 h-3 text-light-on-surface-variant group-hover:text-light-primary shrink-0"
            aria-hidden="true"
          />
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onInstallNow}
            className="px-2 py-0.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[11px] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>一键更新</span>
          </button>
          <button
            type="button"
            onClick={onRemindLater}
            aria-label="稍后提醒"
            title="稍后提醒"
            className="w-5 h-5 inline-flex items-center justify-center rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  // Expanded compact detail card
  return (
    <div
      role="region"
      aria-label={`新版本 v${release.version} 更新详情`}
      className="absolute bottom-2 left-2.5 right-2.5 z-[25] rounded-md border border-light-primary/40 bg-light-surface-container-lowest/98 backdrop-blur-sm shadow-md px-2.5 py-2 flex flex-col gap-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <ArrowUpCircle
            className="w-3.5 h-3.5 text-light-primary shrink-0"
            aria-hidden="true"
          />
          <span className="font-title text-[12px] font-semibold text-light-on-surface whitespace-nowrap">
            发现新版本 v{release.version}
          </span>
          <span className="font-mono text-[10px] text-light-on-surface-variant tabular-nums truncate">
            当前 v{release.currentVersion}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded(false)}
          aria-label="收起更新详情"
          title="收起"
          className="w-5 h-5 inline-flex items-center justify-center rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low shrink-0"
        >
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="rounded bg-light-surface-container-low/75 px-2 py-1.5 max-h-[82px] overflow-y-auto">
        <p className="font-body text-[11px] leading-relaxed text-light-on-surface whitespace-pre-line break-words">
          {release.notes}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-light-outline-variant/35">
        <button
          type="button"
          onClick={() => onSkipVersion(release.version)}
          className="font-label text-[11px] text-light-on-surface-variant hover:text-light-on-surface transition-colors whitespace-nowrap"
        >
          忽略此版本
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onRemindLater}
            className="px-2 py-0.5 rounded border border-light-outline-variant/60 font-label text-[11px] text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
          >
            稍后提醒
          </button>
          <button
            type="button"
            onClick={onInstallNow}
            className="px-2.5 py-0.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[11px] inline-flex items-center gap-1 whitespace-nowrap"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>一键更新</span>
          </button>
        </div>
      </div>
    </div>
  );
}
