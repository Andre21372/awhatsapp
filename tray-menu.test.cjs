'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {trayMenuTemplate} = require('./tray-menu.cjs');
const {translator} = require('./locale.cjs');
const calls = [];
const actions = Object.fromEntries(['open','settings','quit','about'].map(x=>[x,()=>calls.push(x)]));

test('tray contains only four direct commands with Info last; no settings submenu or toggles',()=>{
  const menu = trayMenuTemplate(translator('nl'),{...actions,locked:false});
  assert.deepEqual(menu.filter(x=>x.type!=='separator').map(x=>x.label),[
    'AWhatsapp openen','Instellingen','AWhatsapp afsluiten','Info over AWhatsapp'
  ]);
  assert.equal(menu.some(x=>x.submenu||x.type==='checkbox'),false);
  calls.length=0;
  menu.filter(x=>x.click).forEach(x=>x.click());
  assert.deepEqual(calls,['open','settings','quit','about']);
});
test('locked tray exposes only open/unlock and quit',()=>{
  const menu=trayMenuTemplate(translator('en'),{...actions,locked:true});
  assert.deepEqual(menu.map(x=>x.label),['Open AWhatsapp','Quit AWhatsapp']);
});
test('tray strings continue following the supported system language',()=>{
  const menu=trayMenuTemplate(translator('de'),actions);
  assert.deepEqual(menu.filter(x=>x.label).map(x=>x.label),['AWhatsapp öffnen','Einstellungen','AWhatsapp beenden','Info zu AWhatsapp']);
});
test('the menu helper is included in packaged application',()=>{
  assert.ok(require('./package.json').build.files.includes('tray-menu.cjs'));
});

test('all seven supported languages have exactly four translated commands, with Info last',()=>{
  const expected={
    nl:['AWhatsapp openen','Instellingen','AWhatsapp afsluiten','Info over AWhatsapp'],
    en:['Open AWhatsapp','Settings','Quit AWhatsapp','About AWhatsapp'],
    de:['AWhatsapp öffnen','Einstellungen','AWhatsapp beenden','Info zu AWhatsapp'],
    fr:['Ouvrir AWhatsapp','Paramètres','Quitter AWhatsapp','À propos d’AWhatsapp'],
    es:['Abrir AWhatsapp','Configuración','Salir de AWhatsapp','Acerca de AWhatsapp'],
    it:['Apri AWhatsapp','Impostazioni','Esci da AWhatsapp','Informazioni su AWhatsapp'],
    pt:['Abrir AWhatsapp','Configurações','Sair do AWhatsapp','Sobre AWhatsapp']
  };
  for (const [lang,labels] of Object.entries(expected)) {
    const menu=trayMenuTemplate(translator(lang),actions);
    assert.deepEqual(menu.filter(x=>x.type!=='separator').map(x=>x.label),labels,lang);
    assert.equal(menu.findLast(x=>x.label).click,actions.about);
    assert.equal(menu.some(x=>x.submenu||x.type==='checkbox'),false);
  }
});
test('menu-free window retains shortcuts without intercepting editing or Alt',()=>{
  const {windowShortcut}=require('./tray-menu.cjs');
  const ctrl=(key,extra={})=>({type:'keyDown',key,control:true,...extra});
  for (const [key,action] of [[',','settings'],['r','reload'],['q','quit'],['0','zoomReset'],['=','zoomIn'],['-','zoomOut'],['+','zoomIn']]){
    assert.equal(windowShortcut(ctrl(key)),action);
    assert.equal(windowShortcut(ctrl(key),true),null);
  }
  assert.equal(windowShortcut(ctrl('+',{shift:true})),'zoomIn');
  assert.equal(windowShortcut({type:'keyDown',key:'F11'}),'fullscreen');
  for(const key of ['a','x','c','v','z','y','constructor'])assert.equal(windowShortcut(ctrl(key)),null);
  assert.equal(windowShortcut(ctrl(',',{alt:true})),null);
  assert.equal(windowShortcut(ctrl(',',{meta:true})),null);
  assert.equal(windowShortcut(ctrl(',',{shift:true})),null);
  assert.equal(windowShortcut(ctrl(',',{type:'keyUp'})),null);
  assert.equal(windowShortcut({type:'keyDown',key:'Alt',alt:true}),null);
});
