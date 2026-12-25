#!/usr/bin/env node
/**
 * Packages the compiled Windows binary (`src-tauri/target/release/icalendar.exe`)
 * into an unsigned Microsoft Store-ready MSIX archive using Windows SDK MakeAppx.exe.
 *
 * Microsoft Partner Center accepts unsigned MSIX packages and signs them automatically
 * with Microsoft's Store certificate during certification and publication.
 *
 * Usage:
 *   npm run msix:pack
 *   node scripts/build-msix.mjs [--binary <path>] [--out <path>] [--arch x64]
 *
 * Environment variables (from Microsoft Partner Center -> Product Identity):
 *   MSIX_IDENTITY_NAME            e.g. "FrankKing.icalendar"
 *   MSIX_PUBLISHER                e.g. "CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"
 *   MSIX_PUBLISHER_DISPLAY_NAME   e.g. "Frank King"
 *   MSIX_DISPLAY_NAME             defaults to "icalendar"
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SEMVER_CORE_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const MSIX_VERSION_RE = /^\d+\.\d+\.\d+\.\d+$/;

export function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function toMsixVersion(rawVersion) {
  if (typeof rawVersion !== 'string') {
    throw new Error('缺少版本号');
  }
  const trimmed = rawVersion.trim();
  if (MSIX_VERSION_RE.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(SEMVER_CORE_RE);
  if (!match) {
    throw new Error(`无法将版本号 "${rawVersion}" 转换为 MSIX 四段格式（例如 1.0.2.0）`);
  }
  const [, major, minor, patch] = match;
  for (const part of [major, minor, patch]) {
    if (Number(part) > 65535) {
      throw new Error(`MSIX 版本段 "${part}" 超出 Windows 允许的最大值 65535`);
    }
  }
  return `${Number(major)}.${Number(minor)}.${Number(patch)}.0`;
}

export function renderAppxManifest(template, params) {
  const required = [
    'identityName',
    'publisher',
    'version4',
    'arch',
    'displayName',
    'publisherDisplayName',
    'description',
  ];
  for (const key of required) {
    if (!params[key] || typeof params[key] !== 'string' || !params[key].trim()) {
      throw new Error(`AppxManifest 缺少必需参数: ${key}`);
    }
  }
  if (!MSIX_VERSION_RE.test(params.version4)) {
    throw new Error(`无效的 MSIX 版本号: ${params.version4}`);
  }

  const replacements = {
    '{{IDENTITY_NAME}}': escapeXml(params.identityName.trim()),
    '{{PUBLISHER}}': escapeXml(params.publisher.trim()),
    '{{VERSION_4}}': escapeXml(params.version4.trim()),
    '{{ARCH}}': escapeXml(params.arch.trim()),
    '{{DISPLAY_NAME}}': escapeXml(params.displayName.trim()),
    '{{PUBLISHER_DISPLAY_NAME}}': escapeXml(params.publisherDisplayName.trim()),
    '{{DESCRIPTION}}': escapeXml(params.description.trim()),
  };

  let rendered = template;
  for (const [token, value] of Object.entries(replacements)) {
    rendered = rendered.split(token).join(value);
  }
  if (/\{\{[A-Z0-9_]+\}\}/.test(rendered)) {
    throw new Error('AppxManifest 模板中存在未替换的占位符');
  }
  return rendered;
}

function compareSdkVersions(a, b) {
  const pa = a.split('.').map((n) => Number(n) || 0);
  const pb = b.split('.').map((n) => Number(n) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pb[i] ?? 0) - (pa[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function findMakeAppx(env = process.env) {
  if (env.MAKEAPPX_PATH && fs.existsSync(env.MAKEAPPX_PATH)) {
    return env.MAKEAPPX_PATH;
  }

  const kitsBases = [
    'C:\\Program Files (x86)\\Windows Kits\\10\\bin',
    'C:\\Program Files\\Windows Kits\\10\\bin',
  ];
  for (const base of kitsBases) {
    if (!fs.existsSync(base)) continue;
    const entries = fs
      .readdirSync(base, { withFileTypes: true })
      .filter((e) => e.isDirectory() && /^\d+\.\d+\.\d+\.\d+$/.test(e.name))
      .map((e) => e.name)
      .sort(compareSdkVersions);

    for (const ver of entries) {
      for (const archDir of ['x64', 'arm64', 'x86']) {
        const candidate = path.join(base, ver, archDir, 'makeappx.exe');
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      }
    }
  }

  // Fallback to PATH lookup
  try {
    const whereOut = execFileSync('where.exe', ['makeappx.exe'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const first = whereOut
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean);
    if (first && fs.existsSync(first)) return first;
  } catch {
    // not on PATH
  }

  return null;
}

function parseArgValue(args, flag) {
  const idx = args.indexOf(flag);
  if (idx >= 0 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return null;
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('用法: node scripts/build-msix.mjs [--binary <path>] [--out <path>] [--arch x64]');
    return;
  }

  if (process.platform !== 'win32') {
    throw new Error('MSIX 打包仅支持在 Windows 环境下运行（需要 Windows SDK MakeAppx.exe）');
  }

  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(scriptDir, '..');

  const tauriConfPath = path.join(rootDir, 'src-tauri', 'tauri.conf.json');
  const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
  const appVersion = tauriConf.version;
  const version4 = toMsixVersion(appVersion);
  const arch = parseArgValue(args, '--arch') || process.env.MSIX_ARCH || 'x64';

  const binaryPath = path.resolve(
    rootDir,
    parseArgValue(args, '--binary') || path.join('src-tauri', 'target', 'release', 'icalendar.exe')
  );
  if (!fs.existsSync(binaryPath)) {
    throw new Error(
      `未找到 Windows 主程序: ${binaryPath}\n请先执行 npm run tauri:build 或 npx tauri build --no-bundle`
    );
  }

  const makeAppx = findMakeAppx();
  if (!makeAppx) {
    throw new Error(
      '未找到 Windows SDK MakeAppx.exe。请安装 Windows 10/11 SDK 或通过 MAKEAPPX_PATH 指定路径。'
    );
  }

  const identityName = (process.env.MSIX_IDENTITY_NAME || 'FrankKing.icalendar').trim();
  const publisher = (process.env.MSIX_PUBLISHER || 'CN=Frank King').trim();
  const publisherDisplayName = (process.env.MSIX_PUBLISHER_DISPLAY_NAME || 'Frank King').trim();
  const displayName = (process.env.MSIX_DISPLAY_NAME || tauriConf.productName || 'icalendar').trim();
  const description =
    '轻量桌面个人日历 · 农历黄历 · 实时天气 · 闹钟与喝水轻提醒 · 每日记事';

  const usingPlaceholderIdentity =
    !process.env.MSIX_IDENTITY_NAME || !process.env.MSIX_PUBLISHER;
  if (usingPlaceholderIdentity) {
    console.warn(
      '[msix:pack] 提示：未设置 MSIX_IDENTITY_NAME 或 MSIX_PUBLISHER，当前使用本地默认占位值。上传 Microsoft Partner Center 前请替换为微软后台分配的真实 Product Identity。'
    );
  }

  const templatePath = path.join(rootDir, 'src-tauri', 'msix', 'AppxManifest.template.xml');
  const assetsSrcDir = path.join(rootDir, 'src-tauri', 'msix', 'Assets');
  const stageDir = path.join(rootDir, 'src-tauri', 'target', 'release', 'bundle', 'msix-stage');
  const outDir = path.join(rootDir, 'src-tauri', 'target', 'release', 'bundle', 'msix');
  const outMsix = path.resolve(
    rootDir,
    parseArgValue(args, '--out') || path.join(outDir, `icalendar_${appVersion}_${arch}.msix`)
  );

  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(stageDir, 'Assets'), { recursive: true });
  fs.mkdirSync(path.dirname(outMsix), { recursive: true });

  const template = fs.readFileSync(templatePath, 'utf8');
  const manifestXml = renderAppxManifest(template, {
    identityName,
    publisher,
    version4,
    arch,
    displayName,
    publisherDisplayName,
    description,
  });
  fs.writeFileSync(path.join(stageDir, 'AppxManifest.xml'), manifestXml, 'utf8');
  fs.copyFileSync(binaryPath, path.join(stageDir, 'icalendar.exe'));

  for (const entry of fs.readdirSync(assetsSrcDir, { withFileTypes: true })) {
    if (entry.isFile()) {
      fs.copyFileSync(
        path.join(assetsSrcDir, entry.name),
        path.join(stageDir, 'Assets', entry.name)
      );
    }
  }

  console.log(`[msix:pack] MakeAppx: ${makeAppx}`);
  console.log(`[msix:pack] Identity: ${identityName} | Publisher: ${publisher} | Version: ${version4}`);
  execFileSync(makeAppx, ['pack', '/o', '/d', stageDir, '/p', outMsix], {
    stdio: 'inherit',
  });

  const stat = fs.statSync(outMsix);
  console.log(`[msix:pack] 生成成功: ${outMsix} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
