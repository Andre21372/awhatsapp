'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const Module=require('node:module');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {makePin,preferences}=require('./desktop.cjs');
const handlers=new Map();
let current, choice=0, captured=[], shown=0;
class FakeWindow extends EventEmitter{
  constructor(options){super();this.options=options;this.webContents=new EventEmitter();this.webContents.mainFrame={url:pathToFileURL(path.join(__dirname,'panel.html')).href};this.webContents.setWindowOpenHandler=()=>{};this.destroyed=false;current=this;}
  isDestroyed(){return this.destroyed;} destroy(){this.destroyed=true;this.emit('closed');} setMenu(){} isMinimized(){return false;} show(){} focus(){} loadFile(){return Promise.resolve();}
}
const fake={app:{getVersion:()=> '0.2.0'},BrowserWindow:FakeWindow,ipcMain:{handle:(k,v)=>handlers.set(k,v)},dialog:{showMessageBox:async()=>({response:choice})},shell:{},desktopCapturer:{getSources:async()=>[{id:'screen:1',name:'Display'}]}};
const original=Module._load;
Module._load=function(id,...args){if(id==='electron')return fake;return original.call(this,id,...args);};
const {createRuntime}=require('./desktop-runtime.cjs');
Module._load=original;
const state=preferences({pin:makePin('1234')});
const runtime=createRuntime({icon:'icon.png',language:()=> 'nl',state:()=>state,canLock:()=>true,hideForLock:()=>{},refresh:()=>{},show:()=>shown++,panelState:()=>({}),set:()=>({ok:true}),setPin:()=>({ok:true}),trusted:wc=>wc==='trusted',trustedOrigin:url=>url==='https://web.whatsapp.com/'});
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
