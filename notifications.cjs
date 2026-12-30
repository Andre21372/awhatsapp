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

function restoreWindow(win, maximized = false) {
  if (!win || win.isDestroyed()) return false;
  if (win.isMinimized()) win.restore();
  if (maximized && !win.isVisible() && !win.isMaximized()) win.maximize();
  win.show();
  try { win.moveTop(); } catch { /* compositor may not support stacking */ }
  win.focus();
  return true;
}

module.exports = { unreadFromTitle, unreadTransition, notificationActivationAllowed, restoreWindow };
