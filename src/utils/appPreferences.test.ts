import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GENERAL_SETTINGS,
  mergeGeneralSettings,
  resolveEffectiveTheme,
} from './appPreferences';

test('mergeGeneralSettings defaults to autoStart enabled, date tray icon, and light teal theme', () => {
  const defaults = mergeGeneralSettings(null);
  assert.deepEqual(defaults, DEFAULT_GENERAL_SETTINGS);
  assert.equal(defaults.autoStart, true);
  assert.equal(defaults.trayIconMode, 'date');
  assert.equal(defaults.themeMode, 'light');
  assert.equal(defaults.accentColor, 'teal');
  assert.equal(defaults.autoHideOnBlur, true);
  assert.equal(defaults.showZodiacAnimation, true);
  assert.equal(defaults.autoCheckUpdates, true);
  assert.equal(defaults.skippedUpdateVersion, null);
});

test('mergeGeneralSettings preserves valid overrides and sanitizes invalid values', () => {
  const merged = mergeGeneralSettings({
    autoStart: false,
    trayIconMode: 'temp',
    themeMode: 'dark',
    accentColor: 'blue',
    autoHideOnBlur: false,
    showZodiacAnimation: false,
    autoCheckUpdates: false,
    skippedUpdateVersion: 'v1.0.2',
  });
  assert.equal(merged.autoStart, false);
  assert.equal(merged.trayIconMode, 'temp');
  assert.equal(merged.themeMode, 'dark');
  assert.equal(merged.accentColor, 'blue');
  assert.equal(merged.autoHideOnBlur, false);
  assert.equal(merged.showZodiacAnimation, false);
  assert.equal(merged.autoCheckUpdates, false);
  assert.equal(merged.skippedUpdateVersion, '1.0.2');

  const sanitized = mergeGeneralSettings({
    trayIconMode: 'invalid' as never,
    themeMode: 'neon' as never,
    accentColor: 'pink' as never,
    showZodiacAnimation: 'yes' as never,
    autoCheckUpdates: 'true' as never,
    skippedUpdateVersion: '   ',
  });
  assert.equal(sanitized.trayIconMode, 'date');
  assert.equal(sanitized.themeMode, 'light');
  assert.equal(sanitized.accentColor, 'teal');
  assert.equal(sanitized.showZodiacAnimation, true);
  assert.equal(sanitized.autoCheckUpdates, true);
  assert.equal(sanitized.skippedUpdateVersion, null);
});

test('resolveEffectiveTheme resolves system preference and explicit light/dark modes', () => {
  assert.equal(resolveEffectiveTheme('light', true), 'light');
  assert.equal(resolveEffectiveTheme('dark', false), 'dark');
  assert.equal(resolveEffectiveTheme('system', true), 'dark');
  assert.equal(resolveEffectiveTheme('system', false), 'light');
});
