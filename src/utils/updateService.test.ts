import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_RELEASES_URL,
  buildReleaseTagUrl,
  checkWebLatestRelease,
  compareSemVer,
  createInitialUpdateState,
  formatDownloadProgress,
  formatUpdateErrorMessage,
  isNewerVersion,
  parseGitHubReleasePayload,
  parseLatestJsonManifest,
  parseSemVer,
  reduceUpdateState,
  shouldShowUpdateBanner,
  summarizeReleaseNotes,
  type UpdateReleaseInfo,
} from './updateService';

test('parseSemVer and compareSemVer follow SemVer ordering rules', () => {
  assert.deepEqual(parseSemVer('v1.2.3'), {
    major: 1,
    minor: 2,
    patch: 3,
    prerelease: [],
  });
  assert.deepEqual(parseSemVer('1.2.3-beta.2+build.9'), {
    major: 1,
    minor: 2,
    patch: 3,
    prerelease: ['beta', '2'],
  });
  assert.equal(parseSemVer('invalid'), null);

  assert.equal(compareSemVer('1.0.2', '1.0.1'), 1);
  assert.equal(compareSemVer('v1.1.0', '1.0.9'), 1);
  assert.equal(compareSemVer('1.0.1', 'v1.0.1'), 0);
  assert.equal(compareSemVer('1.0.0', '1.0.1'), -1);
  assert.equal(compareSemVer('1.1.0', '1.1.0-beta.1'), 1);
  assert.equal(compareSemVer('1.1.0-beta.10', '1.1.0-beta.2'), 1);

  assert.equal(isNewerVersion('v1.0.2', '1.0.1'), true);
  assert.equal(isNewerVersion('1.0.1', '1.0.1'), false);
  assert.equal(isNewerVersion('1.0.0', '1.0.1'), false);
  assert.equal(isNewerVersion('bad', '1.0.1'), false);
});

test('parseLatestJsonManifest validates updater manifest payload', () => {
  const parsed = parseLatestJsonManifest({
    version: 'v1.0.2',
    notes: '## Highlights\n- Auto update support',
    pub_date: '2026-12-24T10:00:00Z',
    platforms: {
      'windows-x86_64': {
        url: 'https://github.com/gmfrank777-lgtm/icalendar/releases/download/v1.0.2/icalendar_1.0.2_x64-setup.exe',
        signature: 'dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHNpZ25hdHVyZQ==',
      },
      invalid: {
        url: 'http://insecure.example/app.exe',
        signature: 'abc',
      },
    },
  });

  assert.ok(parsed);
  assert.equal(parsed.version, '1.0.2');
  assert.equal(Object.keys(parsed.platforms).length, 1);
  assert.ok(parsed.platforms['windows-x86_64']);

  assert.equal(parseLatestJsonManifest({ version: '1.0.2', platforms: {} }), null);
  assert.equal(parseLatestJsonManifest({ version: 'not-semver', platforms: {} }), null);
  assert.equal(parseLatestJsonManifest(null), null);
});

test('parseGitHubReleasePayload extracts version, notes, and safe release URL', () => {
  const parsed = parseGitHubReleasePayload({
    tag_name: 'v1.2.0',
    body: '## What Changed\n* Added updater by @gmfrank777-lgtm in https://github.com/gmfrank777-lgtm/icalendar/pull/4\n**Full Changelog**: https://github.com/gmfrank777-lgtm/icalendar/compare/v1.0.1...v1.2.0',
    published_at: '2026-12-24T12:00:00Z',
    html_url: 'https://github.com/gmfrank777-lgtm/icalendar/releases/tag/v1.2.0',
    draft: false,
    prerelease: false,
  });

  assert.ok(parsed);
  assert.equal(parsed.version, '1.2.0');
  assert.equal(parsed.draft, false);
  assert.equal(parsed.prerelease, false);
  assert.equal(
    parsed.htmlUrl,
    'https://github.com/gmfrank777-lgtm/icalendar/releases/tag/v1.2.0'
  );

  const summary = summarizeReleaseNotes(parsed.notes, 4);
  assert.ok(summary.includes('What Changed'));
  assert.ok(summary.includes('• Added updater'));
  assert.ok(!summary.includes('Full Changelog'));

  // Untrusted external html_url falls back to project releases tag URL
  const sanitized = parseGitHubReleasePayload({
    tag_name: 'v1.2.1',
    html_url: 'https://evil.example/download',
  });
  assert.equal(
    sanitized?.htmlUrl,
    'https://github.com/gmfrank777-lgtm/icalendar/releases/tag/v1.2.1'
  );
  assert.equal(buildReleaseTagUrl('bad'), APP_RELEASES_URL);
});

test('formatDownloadProgress and formatUpdateErrorMessage handle edge cases', () => {
  assert.deepEqual(formatDownloadProgress(5 * 1024 * 1024, 10 * 1024 * 1024), {
    percent: 50,
    label: '50% · 5.0 MB / 10.0 MB',
  });
  assert.deepEqual(formatDownloadProgress(2 * 1024 * 1024, null), {
    percent: null,
    label: '已下载 2.0 MB',
  });
  assert.deepEqual(formatDownloadProgress(0, null), {
    percent: null,
    label: '正在连接下载…',
  });

  assert.match(formatUpdateErrorMessage(new Error('Request timed out')), /超时/);
  assert.match(formatUpdateErrorMessage(new Error('HTTP 404 Not Found')), /更新清单/);
  assert.match(formatUpdateErrorMessage(new Error('minisign signature mismatch')), /签名校验/);
  assert.match(formatUpdateErrorMessage(new Error('TypeError: Failed to fetch')), /网络/);
});

test('reduceUpdateState and shouldShowUpdateBanner handle auto/manual flows, snooze, and skip', () => {
  const release: UpdateReleaseInfo = {
    version: '1.0.2',
    currentVersion: '1.0.1',
    notes: '• 新增自动更新',
    releaseUrl: 'https://github.com/gmfrank777-lgtm/icalendar/releases/tag/v1.0.2',
    source: 'tauri-updater',
  };

  let state = createInitialUpdateState();
  assert.equal(shouldShowUpdateBanner(state, null), false);

  // Auto check finds update
  state = reduceUpdateState(state, { type: 'CHECK_START', trigger: 'auto' });
  assert.equal(state.phase, 'checking');
  state = reduceUpdateState(state, {
    type: 'CHECK_AVAILABLE',
    release,
    checkedAt: 1000,
  });
  assert.equal(state.phase, 'available');
  assert.equal(shouldShowUpdateBanner(state, null), true);
  // Skipped version suppresses banner
  assert.equal(shouldShowUpdateBanner(state, '1.0.2'), false);
  assert.equal(shouldShowUpdateBanner(state, 'v1.0.2'), false);
  assert.equal(shouldShowUpdateBanner(state, '1.0.1'), true);

  // Snooze ("稍后提醒") hides banner for current session
  const snoozed = reduceUpdateState(state, { type: 'DISMISS_BANNER' });
  assert.equal(shouldShowUpdateBanner(snoozed, null), false);

  // Starting download re-enables progress banner
  state = reduceUpdateState(snoozed, {
    type: 'DOWNLOAD_START',
    release,
    totalBytes: 1000,
  });
  assert.equal(state.phase, 'downloading');
  assert.equal(state.percent, 0);
  assert.equal(shouldShowUpdateBanner(state, '1.0.2'), true);

  state = reduceUpdateState(state, {
    type: 'DOWNLOAD_PROGRESS',
    downloadedBytes: 600,
  });
  assert.equal(state.percent, 60);

  // Check start while downloading must not interrupt active download
  const unchanged = reduceUpdateState(state, { type: 'CHECK_START', trigger: 'auto' });
  assert.equal(unchanged.phase, 'downloading');

  state = reduceUpdateState(state, { type: 'INSTALL_START' });
  assert.equal(state.phase, 'installing');
  assert.equal(state.percent, 100);

  // Failure during banner download surfaces banner error with fallback
  const failed = reduceUpdateState(state, {
    type: 'FAILED',
    message: '下载超时',
    showInBanner: true,
  });
  assert.equal(failed.phase, 'error');
  assert.equal(shouldShowUpdateBanner(failed, null), true);

  // Silent auto-check failure stays non-intrusive
  let silent = createInitialUpdateState();
  silent = reduceUpdateState(silent, { type: 'CHECK_START', trigger: 'auto' });
  silent = reduceUpdateState(silent, { type: 'AUTO_CHECK_FAILED', checkedAt: 2000 });
  assert.equal(silent.phase, 'idle');
  assert.equal(silent.errorMessage, null);
  assert.equal(shouldShowUpdateBanner(silent, null), false);
});

test('checkWebLatestRelease parses newer and up-to-date GitHub releases gracefully', async () => {
  const mockNewerFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        tag_name: 'v1.1.0',
        body: '## 更新内容\n- 支持一键更新',
        published_at: '2026-12-24T10:00:00Z',
        html_url: 'https://github.com/gmfrank777-lgtm/icalendar/releases/tag/v1.1.0',
        draft: false,
        prerelease: false,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  const newer = await checkWebLatestRelease('1.0.1', { fetchImpl: mockNewerFetch });
  assert.equal(newer.status, 'available');
  if (newer.status === 'available') {
    assert.equal(newer.release.version, '1.1.0');
    assert.equal(newer.release.source, 'github-api');
  }

  const same = await checkWebLatestRelease('1.1.0', { fetchImpl: mockNewerFetch });
  assert.equal(same.status, 'up-to-date');
  if (same.status === 'up-to-date') {
    assert.equal(same.latestVersion, '1.1.0');
  }

  const mockErrorFetch: typeof fetch = async () => new Response('Not Found', { status: 404 });
  await assert.rejects(
    () => checkWebLatestRelease('1.0.1', { fetchImpl: mockErrorFetch }),
    /HTTP 404/
  );
});
