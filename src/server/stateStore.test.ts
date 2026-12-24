import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DesktopStateStore,
  sanitizeCityPreference,
  sanitizeGeneralSettings,
  sanitizeNotes,
  sanitizeReminders,
} from './stateStore';

test('sanitizers accept valid desktop payloads and reject malformed inputs', () => {
  assert.deepEqual(sanitizeCityPreference({ label: '成都市 · 武侯区', isAuto: true }), {
    label: '成都市 · 武侯区',
    isAuto: true,
  });
  assert.equal(sanitizeCityPreference({ label: '   ', isAuto: false }), null);

  const validReminders = sanitizeReminders([
    {
      id: 'r-1',
      text: '晨间播报',
      status: 'pending',
      repeatMode: 'daily',
      time: '08:30',
      date: '2026-12-17',
    },
  ]);
  assert.equal(validReminders?.length, 1);
  assert.equal(sanitizeReminders([{ id: 'r-1', text: '' }]), null);

  const validNotes = sanitizeNotes([
    { id: 'n-1', title: '周报', body: '内容' },
    { id: 'n-2', title: '12/18 事项', body: '开会', date: '2026-12-18' },
    { id: 'n-3', title: '非法日期', body: '应丢弃日期字段', date: '2026/12/18' },
  ]);
  assert.equal(validNotes?.length, 3);
  assert.equal(validNotes?.[0]?.date, undefined);
  assert.equal(validNotes?.[1]?.date, '2026-12-18');
  assert.equal(validNotes?.[2]?.date, undefined);
  assert.equal(sanitizeNotes('not-an-array'), null);

  // Legacy general settings missing newer update fields remain compatible
  const legacyGeneral = sanitizeGeneralSettings({
    themeMode: 'dark',
    accentColor: 'blue',
  });
  assert.equal(legacyGeneral?.themeMode, 'dark');
  assert.equal(legacyGeneral?.accentColor, 'blue');
  assert.equal(legacyGeneral?.autoCheckUpdates, true);
  assert.equal(legacyGeneral?.skippedUpdateVersion, null);
  assert.equal(sanitizeGeneralSettings('invalid'), null);
});

test('DesktopStateStore persists and recovers state across reads', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'icalendar-test-'));
  try {
    const store = new DesktopStateStore(tmpDir);
    assert.equal(store.read().city, undefined);

    store.updateCity({ label: '苏州市 · 姑苏区', isAuto: false });
    store.updateReminders([
      {
        id: 'r-test',
        text: '测试闹钟',
        status: 'pending',
        repeatMode: 'once',
        time: '18:00',
        date: '2026-12-22',
      },
    ]);
    store.updateNotes([
      { id: 'n-test', title: '备忘', body: '正文' },
      { id: 'n-dated', title: '12/22 事项', body: '提交版本', date: '2026-12-22' },
    ]);
    store.updateGeneral({
      autoCheckUpdates: false,
      skippedUpdateVersion: 'v1.0.2',
    });

    const reloaded = store.read();
    assert.deepEqual(reloaded.city, { label: '苏州市 · 姑苏区', isAuto: false });
    assert.equal(reloaded.reminders?.[0]?.text, '测试闹钟');
    assert.equal(reloaded.notes?.[0]?.title, '备忘');
    assert.equal(reloaded.notes?.[0]?.date, undefined);
    assert.equal(reloaded.notes?.[1]?.date, '2026-12-22');
    assert.equal(reloaded.general?.autoCheckUpdates, false);
    assert.equal(reloaded.general?.skippedUpdateVersion, '1.0.2');

    // Corrupt file recovery
    fs.writeFileSync(path.join(tmpDir, 'state.json'), '{broken json', 'utf8');
    const recovered = store.read();
    assert.equal(recovered.city, undefined);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
