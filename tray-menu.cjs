'use strict';

// The tray is a launcher, not a second settings interface. Keep Info last.
function trayMenuTemplate(label, { locked, open, settings, quit, about }) {
  const openItem = { label: label('AWhatsapp openen', 'Open AWhatsapp'), click: open };
  const quitItem = { label: label('AWhatsapp afsluiten', 'Quit AWhatsapp'), click: quit };
  if (locked) return [openItem, quitItem];
  return [
    openItem,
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
module.exports = { trayMenuTemplate, windowShortcut };
