#!/usr/bin/env node
/**
 * Syncs release version across package.json, package-lock.json,
 * src-tauri/tauri.conf.json, and src-tauri/Cargo.toml, then runs
 * verification checks (which also refreshes src-tauri/Cargo.lock).
 *
 * Usage:
 *   npm run release:prepare -- 1.0.1
 *   node scripts/release-prepare.mjs 1.0.1 [--skip-checks]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

export function normalizeVersion(raw) {
  if (typeof raw !== 'string') {
    throw new Error('请提供版本号，例如：npm run release:prepare -- 1.0.1');
  }
  const cleaned = raw.trim().replace(/^v/i, '');
  if (!SEMVER_RE.test(cleaned)) {
    throw new Error(`版本号格式无效 "${raw}"，应符合 SemVer 格式（例如 1.0.1 或 1.1.0-beta.1）`);
  }
  return cleaned;
}

function detectEol(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

function applyEol(text, eol) {
  return eol === '\r\n' ? text.replace(/\r?\n/g, '\r\n') : text.replace(/\r\n/g, '\n');
}

export function updateJsonTopVersion(text, nextVersion) {
  const eol = detectEol(text);
  const trailingNewline = /\r?\n$/.test(text);
  const data = JSON.parse(text);
  data.version = nextVersion;
  let out = JSON.stringify(data, null, 2);
  if (trailingNewline) out += '\n';
  return applyEol(out, eol);
}

export function updatePackageLockVersion(text, nextVersion) {
  const eol = detectEol(text);
  const trailingNewline = /\r?\n$/.test(text);
  const data = JSON.parse(text);
  data.version = nextVersion;
  if (data.packages && data.packages['']) {
    data.packages[''].version = nextVersion;
  }
  let out = JSON.stringify(data, null, 2);
  if (trailingNewline) out += '\n';
  return applyEol(out, eol);
}

export function updateCargoTomlVersion(text, nextVersion) {
  const re = /(^\[package\][\s\S]*?^version\s*=\s*")([^"]+)(")/m;
  if (!re.test(text)) {
    throw new Error('未能定位 src-tauri/Cargo.toml 中 [package] 下的 version 字段');
  }
  return text.replace(re, `$1${nextVersion}$3`);
}

function buildChildEnv(cwd) {
  const binDir = path.join(cwd, 'node_modules', '.bin');
  const env = {};
  let rawPath = '';
  for (const [k, v] of Object.entries(process.env)) {
    if (k.toLowerCase() === 'path') {
      if (v) rawPath = rawPath ? `${v}${path.delimiter}${rawPath}` : v;
    } else if (v !== undefined) {
      env[k] = v;
    }
  }
  const seen = new Set();
  const deduped = [binDir, ...rawPath.split(path.delimiter)]
    .map((entry) => entry.trim())
    .filter((entry) => {
      if (!entry) return false;
      const key = process.platform === 'win32' ? entry.toLowerCase() : entry;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  env.PATH = deduped.join(path.delimiter);
  return env;
}

function runCommand(cmd, cwd) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit', env: buildChildEnv(cwd) });
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('用法: npm run release:prepare -- <version> [--skip-checks]');
    console.log('示例: npm run release:prepare -- 1.0.1');
    return;
  }

  const skipChecks = args.includes('--skip-checks');
  const versionArg = args.find((a) => !a.startsWith('-'));
  const nextVersion = normalizeVersion(versionArg);

  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(scriptDir, '..');

  const updates = [
    { rel: 'package.json', transform: updateJsonTopVersion },
    { rel: 'package-lock.json', transform: updatePackageLockVersion, optional: true },
    { rel: 'src-tauri/tauri.conf.json', transform: updateJsonTopVersion },
    { rel: 'src-tauri/Cargo.toml', transform: updateCargoTomlVersion },
  ];

  for (const item of updates) {
    const abs = path.join(rootDir, item.rel);
    if (!fs.existsSync(abs)) {
      if (item.optional) continue;
      throw new Error(`缺少必需文件: ${item.rel}`);
    }
    const before = fs.readFileSync(abs, 'utf8');
    const after = item.transform(before, nextVersion);
    fs.writeFileSync(abs, after, 'utf8');
    console.log(`已更新 ${item.rel} -> ${nextVersion}`);
  }

  if (!skipChecks) {
    runCommand('npm run lint', rootDir);
    runCommand('npm test', rootDir);
    runCommand('npm run build', rootDir);
    runCommand('cargo test --manifest-path src-tauri/Cargo.toml', rootDir);
  } else {
    console.log('\n已跳过检查（--skip-checks），若 Cargo.toml 版本已变更请运行 cargo test 更新 Cargo.lock。');
  }

  const tag = `v${nextVersion}`;
  console.log('\n版本准备完成！接下来执行以下命令即可触发 Windows 自动打包与 GitHub Release 发布：');
  console.log(`  git add package.json package-lock.json src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/Cargo.lock`);
  console.log(`  git commit -m "chore(release): ${tag}"`);
  console.log(`  git tag ${tag}`);
  console.log(`  git push origin main --tags`);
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
