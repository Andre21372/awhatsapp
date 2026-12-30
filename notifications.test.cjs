'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { unreadFromTitle, unreadTransition } = require('./notifications.cjs');

test('accepts WhatsApp title counts, including capped counts, and zero', () => {
  for (const [title, expected] of [['WhatsApp', 0], ['WhatsApp Web', 0], ['(1) WhatsApp', 1], ['(99+) WhatsApp', 99], ['WhatsApp (4)', 4], ['(1234) WhatsApp Web', 999]]) {
    assert.equal(unreadFromTitle(title), expected, title);
  }
});
test('unrelated or unknown titles are not interpreted as counts', () => {
  for (const title of [undefined, '', 'WhatsApp - chat (7)', '(2) Example', '(1) WhatsApp attacker', '(1234567) WhatsApp']) {
    assert.equal(unreadFromTitle(title), null);
  }
});
test('no alert on initial reading, reload warm-up, foreground or native mode', () => {
  assert.equal(unreadTransition(null, '(5) WhatsApp', { fallback: true }).notify, false);
  assert.equal(unreadTransition(0, '(5) WhatsApp', { fallback: true, warmingUp: true }).notify, false);
  assert.equal(unreadTransition(1, '(2) WhatsApp', { fallback: true, focused: true }).notify, false);
  assert.equal(unreadTransition(1, '(2) WhatsApp').notify, false);
});
test('fallback only alerts when the unread count increases while unfocused', () => {
  assert.deepEqual(unreadTransition(1, '(2) WhatsApp', { fallback: true }), { count: 2, changed: true, notify: true });
  assert.equal(unreadTransition(2, '(2) WhatsApp', { fallback: true }).notify, false);
  assert.equal(unreadTransition(2, '(1) WhatsApp', { fallback: true }).notify, false);
  assert.deepEqual(unreadTransition(2, 'WhatsApp', { fallback: true }), { count: 0, changed: true, notify: false });
});
test('unknown title cannot reset badge or trigger alert', () => {
  assert.deepEqual(unreadTransition(7, 'Loading...', { fallback: true }), { count: 7, changed: false, notify: false });
});
