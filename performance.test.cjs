'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {cachedEffect,trayImageKey,coalescedPublisher,trimDownloadHistory,dismissTrackedNotice}=require('./performance.cjs');

test('1000 unchanged display refreshes cause only one native update and theme/count changes still update',()=>{
  let operations=0;
  const effect=cachedEffect();
  for(let i=0;i<1000;i++)effect.apply(trayImageKey('light',3),()=>{operations++;});
  assert.equal(operations,1);
  effect.apply(trayImageKey('dark',3),()=>{operations++;});
  effect.apply(trayImageKey('dark',10),()=>{operations++;});
  effect.apply(trayImageKey('dark',999),()=>{operations++;});
  assert.equal(operations,3);
  effect.apply(trayImageKey('dark',999),()=>{operations++;},true);
  assert.equal(operations,4);
  effect.reset();effect.apply(trayImageKey('dark',999),()=>{operations++;});
  assert.equal(operations,5);
});
test('failed native operations are retried instead of cached',()=>{
  const effect=cachedEffect();
  let attempts=0;
  effect.apply(1,()=>{attempts++;return false;});
  assert.throws(()=>effect.apply(1,()=>{attempts++;throw Error('failed');}));
  effect.apply(1,()=>{attempts++;return true;});
  assert.equal(effect.apply(1,()=>assert.fail('already successful')),true);
  assert.equal(attempts,3);
});
test('idle or hidden panel has no timers; a burst is coalesced and resume delivers latest state once',()=>{
  let visible=false,sequence=0,actual=0,scheduled=0;const timers=new Map();
  const publisher=coalescedPublisher({canSend:()=>visible,send:()=>actual++,setTimer:fn=>{scheduled++;const key=++sequence;timers.set(key,fn);return key;},clearTimer:key=>timers.delete(key)});
  for(let i=0;i<1000;i++)publisher.mark();
  assert.equal(scheduled,0);assert.equal(actual,0);
  visible=true;assert.equal(publisher.flush(),true);assert.equal(actual,1);
  for(let i=0;i<1000;i++)publisher.mark();
  assert.equal(timers.size,1);assert.equal(scheduled,1);
  const [id,fn]=timers.entries().next().value;timers.delete(id);fn();
  assert.equal(actual,2);assert.equal(timers.size,0);
  publisher.mark();visible=false;publisher.cancel();
  assert.equal(timers.size,0);assert.equal(publisher.flush(),false);
  visible=true;assert.equal(publisher.flush(),true);assert.equal(actual,3);
  assert.equal(publisher.flush(),false);
});
test('publisher retries only on new change/resume after send failure',()=>{
  let fail=true,delivered=0;const p=coalescedPublisher({canSend:()=>true,send:()=>{if(fail)throw Error('closed');delivered++;}});
  p.mark();assert.equal(p.flush(),false);fail=false;
  assert.equal(p.flush(),true);assert.equal(delivered,1);assert.equal(p.flush(),false);
});
test('active downloads are not evicted while completed entries are bounded',()=>{
  const completed=Array.from({length:200},(_,i)=>({id:i}));
  const active=Array.from({length:110},(_,i)=>({id:200+i,item:{}}));
  const result=trimDownloadHistory([...active,...completed]);
  assert.equal(result.length,210);assert.equal(result.filter(x=>x.item).length,110);
  assert.equal(result.at(-1),completed[99]);
});
test('closing a notification drops its retained reference even if native close fails',()=>{
  const notice={close:()=>{throw Error('unsupported');}},other={};
  const active=new Set([notice,other]);
  dismissTrackedNotice(active,notice);
  assert.deepEqual([...active],[other]);
  dismissTrackedNotice(active,null);
});
test('performance helper is included in packaged application',()=>{
  assert.ok(require('./package.json').build.files.includes('performance.cjs'));
});
