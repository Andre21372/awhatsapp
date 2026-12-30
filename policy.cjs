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

function mediaCheckAllowed(grants, origin, type) {
  if (!isTrusted(origin)) return false;
  if (type === 'audio' || type === 'video') return grants.has(type);
  if (type === 'unknown') return grants.has('audio') && grants.has('video');
  return false;
}

function canOpenChild(opener, target) {
  return isTrusted(opener) && (isTrusted(target) || target === 'about:blank');
}

function browserUserAgent(agent) {
  return agent.replace(/\s(?:Electron|AWhatsapp|awhatsapp)\/[^\s]+/gi, '');
}

module.exports = { HOME, isTrusted, isExternal, isPermissionAllowed, mediaCheckAllowed, canOpenChild, browserUserAgent };
