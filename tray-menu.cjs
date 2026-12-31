'use strict';

// A minimized window needs restoring just like one hidden in the tray.
function windowShown(win) {
  return !!win && !win.isDestroyed() && win.isVisible() && !win.isMinimized();
}

// React to native window state changes rather than polling.
function watchWindowVisibility(win, refresh) {
  for (const event of ['show','hide','minimize','restore']) win.on(event, refresh);
  win.once('closed',()=>{
    for (const event of ['show','hide','minimize','restore']) win.removeListener(event, refresh);
  });
}

// The tray is a launcher, not a second settings interface. Keep Info last.
function trayMenuTemplate(label, { locked, visible, open, hide, settings, quit, about }) {
  const quitItem = { label: label('AWhatsapp afsluiten', 'Quit AWhatsapp'), click: quit };
  if (locked) return [{ label: label('AWhatsapp openen', 'Open AWhatsapp'), click: open }, quitItem];
  const toggleItem = visible
    ? { label: label('AWhatsapp verbergen', 'Hide AWhatsapp'), click: hide }
    : { label: label('AWhatsapp weergeven', 'Show AWhatsapp'), click: open };
  return [
    toggleItem,
    { label: label('Instellingen', 'Settings'), click: settings },
    { type: 'separator' },
    quitItem,
    { type: 'separator' },
    { label: label('Info over AWhatsapp', 'About AWhatsapp'), click: about }
  ];
}
// Only app-owned, window-local shortcuts. Leave editing and other keys to Chromium.
function windowShortcut(input, locked = false) {
  if (locked || input.type !== 'keyDown' || input.alt || input.meta) return null;
  const key = String(input.key || '').toLowerCase();
  if (!input.control && !input.shift && key === 'f11') return 'fullscreen';
  if (!input.control) return null;
  if (key === '+' || (!input.shift && key === '=')) return 'zoomIn';
  if (input.shift) return null;
  const shortcuts = { ',': 'settings', r: 'reload', '0': 'zoomReset', '-': 'zoomOut', q: 'quit' };
  return Object.hasOwn(shortcuts, key) ? shortcuts[key] : null;
}
module.exports = { trayMenuTemplate, windowShortcut, windowShown, watchWindowVisibility };
