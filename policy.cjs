'use strict';

const HOME = 'https://web.whatsapp.com/';
const ORIGIN = new URL(HOME).origin;

function isTrusted(url) {
  try {
    const parsed = new URL(url);
    return parsed.origin === ORIGIN && parsed.protocol === 'https:' &&
      !parsed.username && !parsed.password;
  } catch { return false; }
}

function isExternal(url) {
  try {
    const parsed = new URL(url);
    return ['https:', 'http:'].includes(parsed.protocol) &&
      !parsed.username && !parsed.password && !isTrusted(url);
  } catch { return false; }
}

function isPermissionAllowed(permission, origin, mediaTypes = []) {
  if (!isTrusted(origin)) return false;
  if (permission === 'notifications' || permission === 'clipboard-sanitized-write') return true;
  return permission === 'media' && mediaTypes.length > 0 &&
    mediaTypes.every(type => ['audio', 'video'].includes(type));
}

function browserUserAgent(agent) {
  return agent.replace(/\s(?:Electron|AWhatsapp|awhatsapp)\/[^\s]+/gi, '');
}

module.exports = { HOME, isTrusted, isExternal, isPermissionAllowed, browserUserAgent };
