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

// Four direct commands. The native desktop controls icon placement and style.
function trayMenuTemplate(label, { locked, visible, open, hide, settings, quit, about, iconFor=()=>undefined }) {
  const item=(text,action,click)=>{
    const icon=iconFor(action);
    return {label:text,click,...(icon?{icon}:{})};
  };
  const quitItem=item(label('Stop','Quit'),'quit',quit);
  if (locked) return [item(label('AWhatsapp openen','Open AWhatsapp'),'show',open),quitItem];
  const toggleItem=visible
    ? item(label('AWhatsapp verbergen','Hide AWhatsapp'),'hide',hide)
    : item(label('AWhatsapp weergeven','Show AWhatsapp'),'show',open);
  return [
    toggleItem,
    item(label('Instellingen','Settings'),'settings',settings),
    { type: 'separator' },
    item(label('Over AWhatsapp','About AWhatsapp'),'about',about),
    { type: 'separator' },
    quitItem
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
