'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const Module=require('node:module');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {makePin,preferences}=require('./desktop.cjs');
const handlers=new Map();
let current, choice=0, captured=[], shown=0, maintenance=[];
class FakeWindow extends EventEmitter{
  constructor(options){super();this.options=options;this.webContents=new EventEmitter();this.webContents.mainFrame={url:pathToFileURL(path.join(__dirname,'panel.html')).href};this.webContents.setWindowOpenHandler=()=>{};this.destroyed=false;this.visible=false;this.minimized=false;this.messages=[];this.webContents.send=(channel,value)=>this.messages.push({channel,value});current=this;}
  isDestroyed(){return this.destroyed;} destroy(){this.destroyed=true;this.emit('closed');} setMenu(){} isMinimized(){return this.minimized;} isVisible(){return this.visible;} show(){this.visible=true;this.emit('show');} hide(){this.visible=false;this.emit('hide');} minimize(){this.minimized=true;this.emit('minimize');} restore(){this.minimized=false;this.emit('restore');} focus(){} loadFile(){return Promise.resolve();}
}
const fake={app:{getVersion:()=> '0.2.0'},BrowserWindow:FakeWindow,ipcMain:{handle:(k,v)=>handlers.set(k,v)},dialog:{showMessageBox:async()=>({response:choice})},shell:{},desktopCapturer:{getSources:async()=>[{id:'screen:1',name:'Display'}]}};
const original=Module._load;
Module._load=function(id,...args){if(id==='electron')return fake;return original.call(this,id,...args);};
const {createRuntime}=require('./desktop-runtime.cjs');
Module._load=original;
const state=preferences({pin:makePin('1234')});
const runtime=createRuntime({icon:'icon.png',language:()=> 'nl',state:()=>state,canLock:()=>true,hideForLock:()=>{},refresh:()=>{},show:()=>shown++,panelState:()=>({}),set:()=>({ok:true}),setPin:()=>({ok:true}),reload:()=>{maintenance.push('reload');return {ok:true};},resetSession:(parent,allowed)=>{assert.equal(parent,current);assert.equal(allowed(),true);maintenance.push('reset');return {ok:true};},help:()=>maintenance.push('help'),trusted:wc=>wc==='trusted',trustedOrigin:url=>url==='https://web.whatsapp.com/'});
const event=()=>({sender:current.webContents,senderFrame:current.webContents.mainFrame});
const read=()=>handlers.get('awhatsapp:panel-read'),action=()=>handlers.get('awhatsapp:panel-action');
test('only local panel receives settings IPC and PIN hash is never returned',async()=>{
  runtime.openPanel();
  assert.equal(current.options.webPreferences.sandbox,true);
  assert.throws(()=>read()({sender:{},senderFrame:{url:'https://web.whatsapp.com/'}}));
  assert.throws(()=>read()({sender:current.webContents,senderFrame:{url:'https://web.whatsapp.com/'}}));
  const result=read()(event());assert.equal(result.mode,'settings');assert.equal(result.pinEnabled,true);assert.equal(result.pin,undefined);assert.equal(JSON.stringify(result).includes(state.pin.hash),false);
  await assert.rejects(action()(event(),'arbitrary',{}));
});
test('lock panel allows only unlock and requires correct PIN',async()=>{
  runtime.lock();assert.equal(runtime.isLocked(),true);assert.equal(read()(event()).mode,'lock');
  await assert.rejects(action()(event(),'set',{key:'dnd',value:true}));
  assert.equal((await action()(event(),'unlock','0000')).ok,false);assert.equal(runtime.isLocked(),true);
  assert.equal((await action()(event(),'unlock','1234')).ok,true);assert.equal(runtime.isLocked(),false);assert.equal(shown,1);
});
test('screen capture denied for untrusted, missing gesture and cancellation; consent grants only requested video',async()=>{
  const frame={url:'https://web.whatsapp.com/'};frame.top=frame;
  const req={frame,securityOrigin:'https://web.whatsapp.com/',userGesture:true,videoRequested:true,audioRequested:true};
  choice=1;await runtime.share({...req,securityOrigin:'https://evil.example/'},v=>captured.push(v));
  await runtime.share({...req,userGesture:false},v=>captured.push(v));
  choice=0;await runtime.share(req,v=>captured.push(v));
  choice=1;await runtime.share(req,v=>captured.push(v));
  assert.deepEqual(captured,[null,null,null,{video:{id:'screen:1',name:'Display'}}]);
});
test('download requests from other contexts are rejected; completed metadata is local only',()=>{
  let prevented=false;
  const item=new EventEmitter();Object.assign(item,{getFilename:()=> '../../file.pdf',getTotalBytes:()=>100,getReceivedBytes:()=>100,getSavePath:()=>'/tmp/file.pdf'});
  runtime.trackDownload({preventDefault:()=>{prevented=true;}},item,'untrusted');assert.equal(prevented,true);
  runtime.trackDownload({preventDefault:()=>{throw Error('trusted');}},item,'trusted');item.emit('done',{},'completed');runtime.openPanel();
  const data=read()(event());assert.equal(data.downloads[0].name,'file.pdf');assert.equal(data.downloads[0].state,'completed');assert.equal(data.downloads[0].file,undefined);
});

test('maintenance actions are available only in the authorized settings window',async()=>{
  runtime.openPanel();
  const untrusted={sender:{},senderFrame:{url:'https://web.whatsapp.com/'}};
  for(const name of ['reload','resetSession','help'])await assert.rejects(action()(untrusted,name));
  assert.deepEqual(maintenance,[]);
  for(const name of ['reload','resetSession','help'])assert.equal((await action()(event(),name)).ok,true);
  assert.deepEqual(maintenance,['reload','reset','help']);
  runtime.lock();
  for(const name of ['reload','resetSession','help'])await assert.rejects(action()(event(),name));
  assert.equal((await action()(event(),'unlock','1234')).ok,true);
});

test('download updates are coalesced, paused while minimized, delivered on restore and cancelled on close',async()=>{
  runtime.openPanel();
  const panel=current;panel.show();panel.messages.length=0;
  let received=0;
  const item=new EventEmitter();
  Object.assign(item,{getFilename:()=> 'file.pdf',getTotalBytes:()=>1000,getReceivedBytes:()=>received,getSavePath:()=>'/private/file.pdf'});
  runtime.trackDownload({preventDefault:()=>assert.fail('trusted download rejected')},item,'trusted');
  for(let i=1;i<=30;i++){received=i;item.emit('updated',{},'progressing');}
  await new Promise(resolve=>setTimeout(resolve,1300));
  assert.equal(panel.messages.length,1);
  assert.equal(panel.messages[0].channel,'awhatsapp:downloads-changed');
  assert.equal(panel.messages[0].value.downloads[0].received,30);
  panel.minimize();received=100;item.emit('updated',{},'progressing');
  await new Promise(resolve=>setTimeout(resolve,1300));assert.equal(panel.messages.length,1);
  panel.restore();assert.equal(panel.messages.filter(m=>m.channel==='awhatsapp:downloads-changed').length,2);
  assert.equal(panel.messages[1].value.downloads[0].received,100);
  item.emit('done',{},'completed');assert.equal(item.listenerCount('updated'),0);
  runtime.closePanel();
  await new Promise(resolve=>setTimeout(resolve,1300));assert.equal(panel.messages.length,2);
  runtime.openPanel();const data=read()(event());
  assert.equal(data.downloads[0].state,'completed');assert.equal(data.downloads[0].file,undefined);
  assert.ok(data.downloadRevision>0);
  runtime.closePanel();
});
test('completed download history stays bounded even if over 100 downloads were active',()=>{
  const items=[];
  for(let i=0;i<110;i++){
    const item=new EventEmitter();
    Object.assign(item,{getFilename:()=> 'd'+i,getTotalBytes:()=>1,getReceivedBytes:()=>1,getSavePath:()=>'/tmp/d'+i});
    runtime.trackDownload({preventDefault:()=>assert.fail('trusted download rejected')},item,'trusted');items.push(item);
  }
  runtime.openPanel();
  assert.equal(read()(event()).downloads.filter(d=>d.active).length,110);
  for(const item of items)item.emit('done',{},'completed');
  assert.equal(read()(event()).downloads.length,100);
  for(const item of items)assert.equal(item.listenerCount('updated'),0);
  runtime.closePanel();
});

test('connection state events are local, suppressed while hidden/locked and replayed once on restore',async()=>{
  runtime.openPanel();const panel=current;panel.show();panel.messages.length=0;
  runtime.notifyConnection('offline');runtime.notifyConnection('offline');
  assert.equal(panel.messages.length,1);assert.equal(panel.messages[0].value,'offline');
  panel.minimize();runtime.notifyConnection('retrying');
  assert.equal(panel.messages.length,1);panel.restore();
  assert.equal(panel.messages.length,2);assert.equal(panel.messages[1].value,'retrying');
  assert.equal(read()(event()).connection,'retrying');
  runtime.lock();const lockWindow=current;lockWindow.show();
  runtime.notifyConnection('loaded');assert.equal(lockWindow.messages.length,0);
  assert.equal(read()(event()).connection,undefined);
  assert.equal(runtime.hasActiveDownloads(),false);
  assert.equal(runtime.isChoosingCapture(),false);
  assert.equal((await action()(event(),'unlock','1234')).ok,true);
  runtime.closePanel();
});
