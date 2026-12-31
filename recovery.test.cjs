'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {transientFailure,recoverableNavigation,desktopSession,canRecoverPage,createRecovery}=require('./recovery.cjs');

function fixture(){
  let seq=0,online=true,allowed=true,runs=0,next={ok:true};
  const timers=new Map(),states=[];
  const controller=createRecovery({
    online:()=>online,canReload:()=>allowed,reload:()=>{runs++;return next;},onState:s=>states.push(s),
    setTimer:(fn,delay)=>{const id=++seq;timers.set(id,{fn,delay});return id;},
    clearTimer:id=>timers.delete(id)
  });
  const advance=async()=>{
    assert.equal(timers.size,1);const [id,timer]=timers.entries().next().value;
    timers.delete(id);timer.fn();await Promise.resolve();await Promise.resolve();
  };
  return {controller,timers,states,advance,delay:()=>[...timers.values()][0]?.delay,
    online:v=>online=v,allowed:v=>allowed=v,result:v=>next=v,runs:()=>runs};
}

test('only known network errors on the trusted main frame are eligible',()=>{
  for(const code of [-7,-21,-101,-105,-106,-118])assert.equal(transientFailure(code),true);
  for(const code of [-3,-2,-200,-201,-202,-203,-205,-130,403,500,undefined])assert.equal(transientFailure(code),false);
  assert.equal(transientFailure({errno:-202,code:'ERR_NETWORK_CHANGED'}),false);
  assert.equal(transientFailure({code:'ERR_NAME_NOT_RESOLVED'}),true);
  assert.equal(recoverableNavigation(-106,'https://web.whatsapp.com/',true),true);
  assert.equal(recoverableNavigation(-106,'https://web.whatsapp.com/',false),false);
  assert.equal(recoverableNavigation(-106,'https://web.whatsapp.com.evil.example/',true),false);
  assert.equal(recoverableNavigation(-202,'https://web.whatsapp.com/',true),false);
});

test('retry waits while offline and while a download, call, lock or load blocks it',async()=>{
  const f=fixture();f.online(false);
  assert.equal(f.controller.fail(-106),true);assert.equal(f.controller.status(),'offline');assert.equal(f.delay(),15000);
  await f.advance();assert.equal(f.runs(),0);assert.equal(f.timers.size,1);
  f.online(true);f.allowed(false);await f.advance();assert.equal(f.runs(),0);assert.equal(f.controller.status(),'deferred');
  f.allowed(true);await f.advance();assert.equal(f.runs(),1);assert.equal(f.controller.status(),'loaded');assert.equal(f.timers.size,0);
});

test('transient failure uses capped backoff and repeated failures do not stack timers',async()=>{
  const f=fixture();f.result({ok:false,error:{errno:-101}});
  f.controller.fail(-101);f.controller.fail(-105);assert.equal(f.timers.size,1);assert.equal(f.delay(),2000);
  for(const delay of [5000,10000,20000,30000,60000,60000]){await f.advance();assert.equal(f.delay(),delay);}
  f.result({ok:true});await f.advance();assert.equal(f.controller.status(),'loaded');assert.equal(f.timers.size,0);
});

test('suspend pauses retries; resume waits for network settling and healthy pages are never reloaded',async()=>{
  const f=fixture();f.controller.success();
  f.controller.suspend();f.controller.resume();assert.equal(f.runs(),0);assert.equal(f.timers.size,0);
  f.controller.fail(-21);f.controller.suspend();assert.equal(f.controller.status(),'paused');assert.equal(f.timers.size,0);
  f.controller.resume();assert.equal(f.delay(),2000);await f.advance();assert.equal(f.runs(),1);assert.equal(f.controller.status(),'loaded');
});

test('sleep during pending request schedules no retry until resume',async()=>{
  const f=fixture();let settle;
  f.result(new Promise(resolve=>settle=resolve));f.controller.fail(-21);await f.advance();
  f.controller.suspend();settle({ok:false,error:{errno:-106}});
  await Promise.resolve();await Promise.resolve();assert.equal(f.timers.size,0);assert.equal(f.controller.status(),'paused');
  f.controller.resume();assert.equal(f.timers.size,1);
});

test('certificate or aborted retry stops; manual success and shutdown cancel pending recovery',async()=>{
  const f=fixture();f.result({ok:false,error:{errno:-202}});f.controller.fail(-21);await f.advance();
  assert.equal(f.controller.status(),'error');assert.equal(f.timers.size,0);
  f.controller.fail(-105);f.controller.loading();assert.equal(f.timers.size,0);
  f.controller.success();assert.equal(f.controller.status(),'loaded');
  f.controller.fail(-106);f.controller.stop();f.controller.resume();assert.equal(f.timers.size,0);
  assert.equal(f.controller.fail(-106),false);
});

test('late result from cancelled retry cannot replace a newer manual navigation state',async()=>{
  const f=fixture();let settle;
  f.result(new Promise(resolve=>settle=resolve));f.controller.fail(-21);await f.advance();
  f.controller.loading();f.controller.success();
  settle({ok:false,error:{errno:-105}});await Promise.resolve();await Promise.resolve();
  assert.equal(f.controller.status(),'loaded');assert.equal(f.timers.size,0);
});

test('desktop session detection prefers explicit override and does not change rendering backend',()=>{
  assert.equal(desktopSession({XDG_SESSION_TYPE:'wayland',DISPLAY:':0'},[]),'wayland');
  assert.equal(desktopSession({XDG_SESSION_TYPE:'wayland'},['--ozone-platform=x11']),'x11');
  assert.equal(desktopSession({XDG_SESSION_TYPE:'x11',WAYLAND_DISPLAY:'wayland-0'},[]),'x11');
  assert.equal(desktopSession({WAYLAND_DISPLAY:'wayland-0'},[]),'wayland');
  assert.equal(desktopSession({DISPLAY:':0'},[]),'x11');
  assert.equal(desktopSession({},[]),'unknown');
});

test('recovery helper is packaged with Electron application',()=>{
  assert.ok(require('./package.json').build.files.includes('recovery.cjs'));
});

test('automatic reload guard refuses destroyed/crashed/audible pages, active downloads, calls, capture prompts and locks',()=>{
  const wc={isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,isCurrentlyAudible:()=>false};
  const base={contents:wc,quitting:false,resetting:false,locked:false,callCount:0,downloads:false,choosingCapture:false};
  assert.equal(canRecoverPage(base),true);
  for(const field of ['quitting','resetting','locked','downloads','choosingCapture'])assert.equal(canRecoverPage({...base,[field]:true}),false,field);
  assert.equal(canRecoverPage({...base,callCount:1}),false);
  for(const method of ['isDestroyed','isCrashed','isLoadingMainFrame','isCurrentlyAudible'])assert.equal(canRecoverPage({...base,contents:{...wc,[method]:()=>true}}),false,method);
  assert.equal(canRecoverPage({...base,contents:{}}),false);
});
