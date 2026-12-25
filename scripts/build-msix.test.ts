import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { escapeXml, renderAppxManifest, toMsixVersion } from './build-msix.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('toMsixVersion converts 3-part SemVer and preserves valid 4-part MSIX versions', () => {
  assert.equal(toMsixVersion('1.0.2'), '1.0.2.0');
  assert.equal(toMsixVersion('v2.3.4-beta.1'), '2.3.4.0');
  assert.equal(toMsixVersion('1.2.3.4'), '1.2.3.4');
  assert.throws(() => toMsixVersion('invalid'));
  assert.throws(() => toMsixVersion('70000.0.1'));
});

test('escapeXml escapes XML special characters safely', () => {
  assert.equal(escapeXml('A & B <"C"> \'D\''), 'A &amp; B &lt;&quot;C&quot;&gt; &apos;D&apos;');
});

test('renderAppxManifest fills all placeholders in AppxManifest.template.xml cleanly', () => {
  const template = fs.readFileSync(
    path.join(rootDir, 'src-tauri', 'msix', 'AppxManifest.template.xml'),
    'utf8'
  );
  const rendered = renderAppxManifest(template, {
    identityName: 'FrankKing.icalendar',
    publisher: 'CN=12345678-1234-1234-1234-1234567890AB',
    version4: '1.0.2.0',
    arch: 'x64',
    displayName: 'icalendar',
    publisherDisplayName: 'Frank King',
    description: 'Lightweight desktop calendar & notes',
  });

  assert.match(rendered, /Name="FrankKing\.icalendar"/);
  assert.match(rendered, /Publisher="CN=12345678-1234-1234-1234-1234567890AB"/);
  assert.match(rendered, /Version="1\.0\.2\.0"/);
  assert.match(rendered, /Description="Lightweight desktop calendar &amp; notes"/);
  assert.doesNotMatch(rendered, /\{\{[A-Z0-9_]+\}\}/);
});
