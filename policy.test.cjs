'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { HOME, isTrusted, isExternal, isPermissionAllowed, browserUserAgent } = require('./policy.cjs');

test('only exact HTTPS WhatsApp Web origin is trusted', () => {
  for (const url of [HOME, HOME + 'anything?x=1', 'https://web.whatsapp.com:443/']) assert.equal(isTrusted(url), true);
  for (const url of ['https://web.whatsapp.com.evil.example', 'https://web.whatsapp.com@evil.example', 'https://evil@web.whatsapp.com', 'http://web.whatsapp.com', 'https://web.whatsapp.com:444', 'file:///tmp/x', 'javascript:alert(1)', 'not a URL']) assert.equal(isTrusted(url), false, url);
});
test('external links are HTTP(S) only, with no embedded credentials', () => {
  for (const url of ['https://example.org', 'http://example.org']) assert.equal(isExternal(url), true);
  for (const url of [HOME, 'mailto:a@b.com', 'file:///etc/passwd', 'javascript:alert(1)', 'https://a:b@example.org', 'invalid']) assert.equal(isExternal(url), false, url);
});
test('only expected permissions are allowed on WhatsApp Web', () => {
  assert.equal(isPermissionAllowed('notifications', HOME), true);
  assert.equal(isPermissionAllowed('clipboard-sanitized-write', HOME), true);
  assert.equal(isPermissionAllowed('media', HOME, ['audio']), true);
  assert.equal(isPermissionAllowed('media', HOME, ['video', 'audio']), true);
  for (const permission of ['geolocation', 'display-capture', 'usb', 'serial', 'midi', 'clipboard-read']) assert.equal(isPermissionAllowed(permission, HOME), false);
  assert.equal(isPermissionAllowed('media', HOME, []), false);
  assert.equal(isPermissionAllowed('media', HOME, ['unknown']), false);
  assert.equal(isPermissionAllowed('notifications', 'https://example.com'), false);
});
test('user agent retains real Chrome version and removes wrapper tokens', () => {
  assert.equal(browserUserAgent('Mozilla/5.0 AWhatsapp/0.1.0 Chrome/156.0.0.0 Electron/45.5.0 Safari/537.36'), 'Mozilla/5.0 Chrome/156.0.0.0 Safari/537.36');
});

test('media is granted only for explicitly allowed device types and trusted origin', () => {
  const { mediaCheckAllowed } = require('./policy.cjs');
  assert.equal(mediaCheckAllowed(new Set(), HOME, 'audio'), false);
  assert.equal(mediaCheckAllowed(new Set(['audio']), HOME, 'audio'), true);
  assert.equal(mediaCheckAllowed(new Set(['audio']), HOME, 'video'), false);
  assert.equal(mediaCheckAllowed(new Set(['audio']), HOME, 'unknown'), false);
  assert.equal(mediaCheckAllowed(new Set(['audio', 'video']), HOME, 'unknown'), true);
  assert.equal(mediaCheckAllowed(new Set(['audio', 'video']), 'https://other.example', 'audio'), false);
});
test('only trusted opener can open same-origin or empty call window', () => {
  const { canOpenChild } = require('./policy.cjs');
  assert.equal(canOpenChild(HOME, 'about:blank'), true);
  assert.equal(canOpenChild(HOME, HOME + 'call'), true);
  assert.equal(canOpenChild(HOME, 'https://other.example'), false);
  assert.equal(canOpenChild('https://other.example', HOME), false);
  assert.equal(canOpenChild(HOME, 'file:///tmp/file'), false);
});
