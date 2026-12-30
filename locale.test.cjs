'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { languageFor, translator, keys, translations } = require('./locale.cjs');
test('system language takes precedence over app locale and handles Linux formats', () => {
  assert.equal(languageFor(['nl_NL.UTF-8'], 'en-US'), 'nl');
  assert.equal(languageFor(['en-GB'], 'nl'), 'en');
  assert.equal(languageFor(['ja-JP', 'fr-FR'], 'en'), 'fr');
  assert.equal(languageFor(['xx'], 'nl-NL'), 'nl');
  assert.equal(languageFor(['C'], 'C'), 'en');
});
test('translations cover every supported menu label', () => {
  for (const [lang, values] of Object.entries(translations)) {
    assert.equal(values.length, keys.length, lang);
    for (const key of keys) assert.ok(translator(lang)('unused', key));
  }
  assert.equal(translator('nl')('Instellingen','Settings'), 'Instellingen');
  assert.equal(translator('de')('Instellingen','Settings'), 'Einstellungen');
  assert.equal(translator('en')('Instellingen','Settings'), 'Settings');
});
