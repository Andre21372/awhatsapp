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

const { notificationActivationAllowed, restoreWindow } = require('./notifications.cjs');
const { isTrusted } = require('./policy.cjs');
test('notification activation rejects unrelated windows, subframes and origins', () => {
  const frame = { url: 'https://web.whatsapp.com/' };
  const contents = { isDestroyed: () => false, mainFrame: frame, getURL: () => frame.url };
  assert.equal(notificationActivationAllowed({ sender: contents, senderFrame: frame }, contents, isTrusted), true);
  assert.equal(notificationActivationAllowed({ sender: {}, senderFrame: frame }, contents, isTrusted), false);
  assert.equal(notificationActivationAllowed({ sender: contents, senderFrame: { ...frame } }, contents, isTrusted), false);
  frame.url = 'https://example.com/';
  assert.equal(notificationActivationAllowed({ sender: contents, senderFrame: frame }, contents, isTrusted), false);
  assert.equal(notificationActivationAllowed({ sender: contents, senderFrame: null }, contents, isTrusted), false);
});
test('notification activation restores minimized and hidden windows without forcing always-on-top', () => {
  const calls = [];
  const window = { isDestroyed: () => false, isMinimized: () => true,
    isVisible: () => false, isMaximized: () => false };
  for (const name of ['restore', 'maximize', 'show', 'moveTop', 'focus']) window[name] = () => calls.push(name);
  window.setSkipTaskbar = value => { assert.equal(value,false);calls.push('taskbar'); };
  assert.equal(restoreWindow(window, true), true);
  assert.deepEqual(calls, ['restore', 'maximize', 'show', 'taskbar', 'moveTop', 'focus']);
  assert.equal(restoreWindow({ isDestroyed: () => true }), false);
});
test('sandbox preload preserves web notification instance and only routes real clicks', () => {
  const vm = require('node:vm');
  const fs = require('node:fs');
  let sends = 0;
  let listener;
  class Native {
    constructor(title) { this.title = title; }
    static requestPermission() { return 'granted'; }
  }
  const window = { Notification: Native };
  const sandbox = { window, process: { isMainFrame: true }, location: { origin: 'https://web.whatsapp.com' },
    crypto: { getRandomValues: a => (a.fill(7), a) },
    EventTarget: { prototype: { addEventListener(type, cb) { assert.equal(type, 'click'); listener = cb; } } },
    require: () => ({
      contextBridge: { exposeInMainWorld: (name, fn) => { window[name] = fn; },
        executeInMainWorld: ({func,args}) => func(...args) },
      ipcRenderer: { send: channel => { assert.equal(channel, 'awhatsapp:notification-activate'); sends++; } }
    })
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('./notification-preload.cjs'), 'utf8'), sandbox);
  const notice = new window.Notification('Private text');
  assert.equal(notice instanceof Native, true);
  assert.equal(notice.title, 'Private text');
  assert.equal(window.Notification.requestPermission(), 'granted');
  window.awhatsappNotificationActivation('forged');
  listener({ isTrusted: false });
  assert.equal(sends, 0);
  listener({ isTrusted: true });
  assert.equal(sends, 1);
});

test('hidden tray window regains a taskbar entry without changing size or maximization', () => {
  const calls = [];
  const win = {isDestroyed:()=>false,isMinimized:()=>false,isVisible:()=>false,isMaximized:()=>false,
    show:()=>calls.push('show'),setSkipTaskbar:value=>{assert.equal(value,false);calls.push('taskbar');},
    moveTop:()=>{throw Error('unsupported compositor');},focus:()=>calls.push('focus')};
  assert.equal(restoreWindow(win),true);
  assert.deepEqual(calls,['show','taskbar','focus']);
});

test('Wayland restore does not impose X11 stacking; taskbar and focus requests still occur',()=>{
  const calls=[];
  const win={isDestroyed:()=>false,isVisible:()=>true,isMinimized:()=>true,isMaximized:()=>false,
    restore:()=>calls.push('restore'),maximize:()=>calls.push('maximize'),show:()=>calls.push('show'),
    setSkipTaskbar:flag=>{assert.equal(flag,false);calls.push('taskbar');},
    moveTop:()=>assert.fail('native Wayland must not force stacking'),focus:()=>calls.push('focus')};
  assert.equal(restoreWindow(win,true,'wayland'),true);
  assert.deepEqual(calls,['restore','maximize','show','taskbar','focus']);
});
