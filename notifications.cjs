'use strict';

// WhatsApp Web exposes a numeric unread indicator in its document title.
// Do not inspect messages, chat names, the DOM, or WhatsApp's private APIs.
function unreadFromTitle(title) {
  if (typeof title !== 'string') return null;
  const value = title.trim();
  if (/^WhatsApp(?: Web)?$/i.test(value)) return 0;
  const match = /^(?:\((\d{1,6})\+?\)\s*WhatsApp(?: Web)?|WhatsApp(?: Web)?\s*\((\d{1,6})\+?\))$/i.exec(value);
  if (!match) return null;
  return Math.min(Number(match[1] || match[2]), 999);
}

function unreadTransition(previous, title, { focused = false, warmingUp = false, fallback = false } = {}) {
  const count = unreadFromTitle(title);
  if (count === null) return { count: previous, changed: false, notify: false };
  return {
    count,
    changed: count !== previous,
    notify: fallback && !focused && !warmingUp && previous !== null && count > previous
  };
}

// Only the registered top-level WhatsApp Web window may request activation.
function notificationActivationAllowed(event, contents, trusted) {
  try {
    return !!contents && !contents.isDestroyed() &&
      event.sender === contents && !!event.senderFrame &&
      event.senderFrame === contents.mainFrame &&
      trusted(event.senderFrame.url) && trusted(contents.getURL());
  } catch { return false; }
}

function restoreWindow(win, maximized = false, desktop = 'unknown') {
  if (!win || win.isDestroyed()) return false;
  const wasMinimized=win.isMinimized(), wasHidden=!win.isVisible();
  if (wasMinimized) win.restore();
  if (maximized && (wasHidden||wasMinimized) && !win.isMaximized()) win.maximize();
  // Reassert taskbar visibility after remapping a window hidden in the tray.
  win.show();
  try { win.setSkipTaskbar(false); } catch { /* compositor may not support this hint */ }
  if(desktop!=='wayland')try { win.moveTop(); } catch { /* compositor may not support stacking */ }
  try{win.focus();}catch{/* compositor controls activation */}
  return true;
}

module.exports = { unreadFromTitle, unreadTransition, notificationActivationAllowed, restoreWindow };
