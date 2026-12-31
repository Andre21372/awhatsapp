'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {menuIconData,createMenuIconProvider}=require('./tray-menu-icons.cjs');
const actions=['show','hide','settings','about','quit'];
test('each original glyph has two distinct transparent 64px PNG theme variants',()=>{
  for(const action of actions){
    const light=menuIconData(action,false),dark=menuIconData(action,true);
    for(const png of [light,dark]){
      assert.equal(png.subarray(1,4).toString(),'PNG');
      assert.equal(png.readUInt32BE(16),64);
      assert.equal(png.readUInt32BE(20),64);
      assert.equal(png[25],6); // RGBA PNG
    }
    assert.notDeepEqual(light,dark);
  }
  assert.equal(menuIconData('unknown',true),null);
  assert.ok(require('./package.json').build.files.includes('tray-menu-icons.cjs'));
});
test('native glyph provider caches successful images by both theme and action',()=>{
  let count=0;
  const provide=createMenuIconProvider({createFromBuffer:()=>({id:++count,isEmpty:()=>false})});
  assert.equal(provide('show',false),provide('show',false));
  assert.notEqual(provide('show',false),provide('show',true));
  assert.notEqual(provide('show',true),provide('hide',true));
  assert.equal(count,3);
  assert.equal(provide('unknown',false),undefined);
  assert.equal(createMenuIconProvider({createFromBuffer:()=>({isEmpty:()=>true})})('show',false),undefined);
  assert.equal(createMenuIconProvider({createFromBuffer:()=>{throw Error('unsupported');}})('show',false),undefined);
});
