import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeVersion,
  updateCargoTomlVersion,
  updateJsonTopVersion,
  updatePackageLockVersion,
} from './release-prepare.mjs';

test('normalizeVersion strips optional v prefix and rejects invalid semver', () => {
  assert.equal(normalizeVersion('1.0.1'), '1.0.1');
  assert.equal(normalizeVersion('v1.2.3'), '1.2.3');
  assert.equal(normalizeVersion('V2.0.0-beta.1'), '2.0.0-beta.1');
  assert.throws(() => normalizeVersion(''));
  assert.throws(() => normalizeVersion('1.0'));
  assert.throws(() => normalizeVersion('v1.0.1+meta'));
});

test('updateJsonTopVersion and updatePackageLockVersion preserve CRLF and update version fields', () => {
  const pkg = '{\r\n  "name": "icalendar",\r\n  "version": "1.0.0"\r\n}\r\n';
  const updatedPkg = updateJsonTopVersion(pkg, '1.0.1');
  assert.equal(updatedPkg, '{\r\n  "name": "icalendar",\r\n  "version": "1.0.1"\r\n}\r\n');

  const lock = '{\n  "name": "icalendar",\n  "version": "1.0.0",\n  "packages": {\n    "": {\n      "name": "icalendar",\n      "version": "1.0.0"\n    }\n  }\n}\n';
  const updatedLock = updatePackageLockVersion(lock, '1.0.1');
  const parsed = JSON.parse(updatedLock);
  assert.equal(parsed.version, '1.0.1');
  assert.equal(parsed.packages[''].version, '1.0.1');
  assert.ok(!updatedLock.includes('\r\n'));
});

test('updateCargoTomlVersion updates only the [package] version without touching dependencies', () => {
  const cargo = [
    '[package]',
    'name = "icalendar"',
    'version = "1.0.0"',
    'edition = "2021"',
    '',
    '[dependencies]',
    'tauri = { version = "2", features = ["tray-icon"] }',
    'serde = { version = "1", features = ["derive"] }',
    '',
  ].join('\n');

  const updated = updateCargoTomlVersion(cargo, '1.0.1');
  assert.match(updated, /^\[package\]\nname = "icalendar"\nversion = "1\.0\.1"/m);
  assert.match(updated, /tauri = \{ version = "2"/);
  assert.match(updated, /serde = \{ version = "1"/);
});
