'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { autostartPath, desktopExec, status, setAutostart, behaviorFrom, shouldHideOnClose } = require('./startup.cjs');

test('XDG autostart uses absolute config path or home fallback', () => {
  assert.equal(autostartPath({ XDG_CONFIG_HOME: '/custom/config' }, '/home/user'), '/custom/config/autostart/awhatsapp.desktop');
  assert.equal(autostartPath({ XDG_CONFIG_HOME: 'relative' }, '/home/user'), '/home/user/.config/autostart/awhatsapp.desktop');
});
test('launch paths preserve spaces and percent signs and forbid control characters', () => {
  assert.equal(desktopExec('/opt/AWhatsapp/awhatsapp'), '"/opt/AWhatsapp/awhatsapp"');
  assert.equal(desktopExec('/home/user/My 100% App.AppImage'), '"/home/user/My 100%% App.AppImage"');
  assert.throws(() => desktopExec('relative'));
  assert.throws(() => desktopExec('/tmp/a\nb'));
});
test('enable, update and disable only managed startup entry', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'awhatsapp-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'autostart', 'awhatsapp.desktop');
  assert.equal(status(file), 'disabled');
  setAutostart(file, true, '/opt/AWhatsapp/awhatsapp');
  assert.equal(status(file), 'enabled');
  assert.match(fs.readFileSync(file, 'utf8'), /Exec="\/opt\/AWhatsapp\/awhatsapp"/);
  setAutostart(file, true, '/tmp/My App.AppImage');
  assert.match(fs.readFileSync(file, 'utf8'), /My App.AppImage/);
  setAutostart(file, false);
  assert.equal(status(file), 'disabled');
  fs.writeFileSync(file, 'foreign entry');
  assert.equal(status(file), 'foreign');
  assert.throws(() => setAutostart(file, true, '/opt/AWhatsapp/awhatsapp'));
  assert.throws(() => setAutostart(file, false));
  assert.equal(fs.readFileSync(file, 'utf8'), 'foreign entry');
});
test('behavior defaults off and ignores nonboolean legacy settings', () => {
  assert.deepEqual(behaviorFrom(), { startMinimized: false, closeToTray: false });
  assert.deepEqual(behaviorFrom({ startMinimized: true, closeToTray: 'true' }), { startMinimized: true, closeToTray: false });
});
test('hide only if enabled and tray exists, never on quit or reset', () => {
  const behavior = { closeToTray: true };
  assert.equal(shouldHideOnClose(behavior, true, false, false), true);
  assert.equal(shouldHideOnClose(behavior, false, false, false), false);
  assert.equal(shouldHideOnClose(behavior, true, true, false), false);
  assert.equal(shouldHideOnClose(behavior, true, false, true), false);
  assert.equal(shouldHideOnClose({ closeToTray: false }, true, false, false), false);
});
