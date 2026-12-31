'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {EventEmitter}=require('node:events');
test('download subscription exposes only snapshot data, never native IPC event, and removes its listener',()=>{
  let api;
  const ipc=new EventEmitter();
  ipc.invoke=()=>{};
  vm.runInNewContext(fs.readFileSync(require.resolve('./panel-preload.cjs'),'utf8'),{
    require:()=>({contextBridge:{exposeInMainWorld:(name,value)=>{assert.equal(name,'awhatsappPanel');api=value;}},ipcRenderer:ipc})
  });
  const calls=[];
  const unsubscribe=api.onDownloads((...args)=>calls.push(args));
  const snapshot={revision:1,downloads:[{name:'test.pdf'}]};
  ipc.emit('awhatsapp:downloads-changed',{sender:'private event'},snapshot);
  assert.deepEqual(calls,[[snapshot]]);
  unsubscribe();
  assert.equal(ipc.listenerCount('awhatsapp:downloads-changed'),0);
  ipc.emit('awhatsapp:downloads-changed',{},snapshot);
  assert.equal(calls.length,1);
});

test('connection subscription sends only the page status and cleans itself up',()=>{
  let api;const ipc=new EventEmitter();
  vm.runInNewContext(fs.readFileSync(require.resolve('./panel-preload.cjs'),'utf8'),{
    require:()=>({contextBridge:{exposeInMainWorld:(_,value)=>api=value},ipcRenderer:ipc})
  });
  const calls=[];const unsubscribe=api.onConnection((...args)=>calls.push(args));
  ipc.emit('awhatsapp:connection-changed',{untrusted:'raw event'},'offline');
  assert.deepEqual(calls,[['offline']]);unsubscribe();
  assert.equal(ipc.listenerCount('awhatsapp:connection-changed'),0);
});
