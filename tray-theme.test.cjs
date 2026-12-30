'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { iconName, watchTrayTheme } = require('./tray-theme.cjs');

test('choose the matching packaged PNG for both themes', () => {
  assert.equal(iconName(false), 'tray-light.png');
  assert.equal(iconName(true), 'tray-dark.png');
  for (const dark of [true, false]) {
    const name = iconName(dark);
    const png = fs.readFileSync(path.join(__dirname, name));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16), 64);
    assert.equal(png.readUInt32BE(20), 64);
    assert.ok(require('./package.json').build.files.includes(name));
  }
});
test('switch icons without restarting, skip unrelated updates, clean up listener', () => {
  const theme = new EventEmitter();
  theme.shouldUseDarkColors = false;
  const changes = [];
  const stop = watchTrayTheme(theme, name => changes.push(name));
  theme.emit('updated');
  theme.shouldUseDarkColors = true;
  theme.emit('updated');
  theme.emit('updated');
  theme.shouldUseDarkColors = false;
  theme.emit('updated');
  stop();
  theme.shouldUseDarkColors = true;
  theme.emit('updated');
  assert.deepEqual(changes, ['tray-dark.png', 'tray-light.png']);
  assert.equal(theme.listenerCount('updated'), 0);
});
