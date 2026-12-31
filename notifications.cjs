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

// A minimized window can remain in the taskbar even with skipTaskbar on
// GNOME/Zorin. Close-to-tray must truly hide the existing window on every
// desktop; it is distinct from ordinary minimization.
function hideWindowToTray(win) {
  if (!win || win.isDestroyed()) return false;
  win.hide();
  return true;
}

function restoreWindow(win, maximized = false, desktop = 'unknown') {
  if (!win || win.isDestroyed()) return false;
  const wasMinimized=win.isMinimized(), wasHidden=!win.isVisible();
  const showTaskbar=()=>{try { win.setSkipTaskbar(false); } catch { /* compositor may not support this hint */ }};
  // Let X11's taskbar see the hint before unminimizing or remapping. A normal
  // minimized window is already registered; no extra show/withdraw is needed.
  if (desktop === 'x11') showTaskbar();
  if (wasMinimized) win.restore();
  if (desktop === 'x11' && !win.isVisible()) win.show();
  if (maximized && (wasHidden||wasMinimized) && !win.isMaximized()) win.maximize();
  if (desktop !== 'x11') win.show();
  if (desktop !== 'x11' || (!wasMinimized && wasHidden)) showTaskbar();
  if(desktop!=='wayland')try { win.moveTop(); } catch { /* compositor may not support stacking */ }
  try{win.focus();}catch{/* compositor controls activation */}
  return true;
}

module.exports = { unreadFromTitle, unreadTransition, notificationActivationAllowed, restoreWindow, hideWindowToTray };
