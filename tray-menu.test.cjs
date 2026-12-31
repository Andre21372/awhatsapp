'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {trayMenuTemplate} = require('./tray-menu.cjs');
const {translator} = require('./locale.cjs');
const calls = [];
const actions = Object.fromEntries(['open','hide','settings','quit','about'].map(x=>[x,()=>calls.push(x)]));

test('tray contains only four direct commands with Stop last; no settings submenu or toggles',()=>{
  const menu = trayMenuTemplate(translator('nl'),{...actions,locked:false});
  assert.deepEqual(menu.filter(x=>x.type!=='separator').map(x=>x.label),[
    'AWhatsapp weergeven','Instellingen','Over AWhatsapp','Stop'
  ]);
  assert.equal(menu.some(x=>x.submenu||x.type==='checkbox'),false);
  calls.length=0;
  menu.filter(x=>x.click).forEach(x=>x.click());
  assert.deepEqual(calls,['open','settings','about','quit']);
});
test('locked tray exposes only open/unlock and quit',()=>{
  const menu=trayMenuTemplate(translator('en'),{...actions,locked:true});
  assert.deepEqual(menu.map(x=>x.label),['Open AWhatsapp','Quit']);
});
test('tray strings continue following the supported system language',()=>{
  const menu=trayMenuTemplate(translator('de'),actions);
  assert.deepEqual(menu.filter(x=>x.label).map(x=>x.label),['AWhatsapp anzeigen','Einstellungen','Info zu AWhatsapp','Beenden']);
});
test('the menu helper is included in packaged application',()=>{
  assert.ok(require('./package.json').build.files.includes('tray-menu.cjs'));
});

test('all seven supported languages have exactly four translated commands, with Stop last',()=>{
  const expected={
    nl:['AWhatsapp weergeven','Instellingen','Over AWhatsapp','Stop'],
    en:['Show AWhatsapp','Settings','About AWhatsapp','Quit'],
    de:['AWhatsapp anzeigen','Einstellungen','Info zu AWhatsapp','Beenden'],
    fr:['Afficher AWhatsapp','Paramètres','À propos d’AWhatsapp','Quitter'],
    es:['Mostrar AWhatsapp','Configuración','Acerca de AWhatsapp','Salir'],
    it:['Mostra AWhatsapp','Impostazioni','Informazioni su AWhatsapp','Esci'],
    pt:['Mostrar AWhatsapp','Configurações','Sobre AWhatsapp','Sair']
  };
  for (const [lang,labels] of Object.entries(expected)) {
    const menu=trayMenuTemplate(translator(lang),actions);
    assert.deepEqual(menu.filter(x=>x.type!=='separator').map(x=>x.label),labels,lang);
    assert.equal(menu.findLast(x=>x.label).click,actions.quit);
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

test('visible window has one Hide action translated in every language; lock overrides it',()=>{
  const expected={nl:'AWhatsapp verbergen',en:'Hide AWhatsapp',de:'AWhatsapp ausblenden',fr:'Masquer AWhatsapp',es:'Ocultar AWhatsapp',it:'Nascondi AWhatsapp',pt:'Ocultar AWhatsapp'};
  for (const [lang,hideLabel] of Object.entries(expected)){
    const visible=trayMenuTemplate(translator(lang),{...actions,visible:true});
    assert.equal(visible[0].label,hideLabel);
    assert.equal(visible[0].click,actions.hide);
    assert.equal(visible.filter(item=>item.click).length,4);
    const hidden=trayMenuTemplate(translator(lang),{...actions,visible:false});
    assert.equal(hidden[0].click,actions.open);
    const locked=trayMenuTemplate(translator(lang),{...actions,visible:true,locked:true});
    assert.equal(locked[0].click,actions.open);
    assert.equal(locked.length,2);
  }
});
test('visibility follows show, hide, minimize and restore events without polling',()=>{
  const {windowShown,watchWindowVisibility}=require('./tray-menu.cjs');
  const {EventEmitter}=require('node:events');
  const win=new EventEmitter();
  let destroyed=false,visible=false,minimized=false;
  Object.assign(win,{isDestroyed:()=>destroyed,isVisible:()=>visible,isMinimized:()=>minimized});
  const updates=[];
  watchWindowVisibility(win,()=>updates.push(windowShown(win)));
  visible=true;win.emit('show');
  minimized=true;win.emit('minimize');
  minimized=false;win.emit('restore');
  visible=false;win.emit('hide');
  assert.deepEqual(updates,[true,false,true,false]);
  destroyed=true;win.emit('closed');win.emit('show');
  assert.deepEqual(updates,[true,false,true,false]);
  assert.equal(windowShown(win),false);
  assert.equal(windowShown(null),false);
});

test('all four approved native menu glyphs follow the action and omit empty icons',()=>{
  const icons={show:{name:'eye'},hide:{name:'eye-off'},settings:{name:'gear'},about:{name:'info'},quit:{name:'power'}};
  for (const visible of [false,true]){
    const menu=trayMenuTemplate(translator('nl'),{...actions,visible,iconFor:key=>icons[key]});
    assert.deepEqual(menu.filter(x=>x.click).map(x=>x.icon),[icons[visible?'hide':'show'],icons.settings,icons.about,icons.quit]);
    assert.deepEqual(menu.map(x=>x.type==='separator'?'separator':x.label),[
      visible?'AWhatsapp verbergen':'AWhatsapp weergeven','Instellingen','separator','Over AWhatsapp','separator','Stop']);
  }
  assert.ok(trayMenuTemplate(translator('nl'),{...actions}).every(x=>!Object.hasOwn(x,'icon')));
});
