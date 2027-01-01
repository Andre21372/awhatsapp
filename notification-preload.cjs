'use strict';
// Trusted top-level WhatsApp Web only. Default path keeps the real browser
// notification and all existing click handlers. Quick reply is opt-in and only
// substitutes notifications whose exact conversation tag is recognized.
const { contextBridge, ipcRenderer } = require('electron');
if (process.isMainFrame && location.origin === 'https://web.whatsapp.com') {
  try {
    const token = [...crypto.getRandomValues(new Uint32Array(4))].join(':');
    contextBridge.exposeInMainWorld('awhatsappNotificationActivation', key => {
      if (key === token) ipcRenderer.send('awhatsapp:notification-activate');
    });
    let eventCallback;
    contextBridge.exposeInMainWorld('awhatsappQuickNotice',{
      eligible:key=>key===token&&ipcRenderer.sendSync('awhatsapp:quick-notice-eligible')===true,
      create:(key,data)=>key===token&&ipcRenderer.sendSync('awhatsapp:quick-notice-create',data)===true,
      close:(key,id)=>{if(key===token)ipcRenderer.send('awhatsapp:quick-notice-close',id);},
      subscribe:(key,callback)=>{if(key===token&&typeof callback==='function')eventCallback=callback;}
    });
    ipcRenderer.on('awhatsapp:quick-notice-event',(_event,id,type)=>{try{eventCallback?.(id,type);}catch{}});
    contextBridge.executeInMainWorld({
      args: [token],
      func: key => {
        const Native = window.Notification;
        if (typeof Native !== 'function') return;
        const activate = window.awhatsappNotificationActivation;
        const quick=window.awhatsappQuickNotice;
        const addListener = EventTarget.prototype.addEventListener;
        const records=new Map();
        const exact=/^(?:[0-9]{5,32}@(c\.us|lid|s\.whatsapp\.net)|[0-9]{5,32}(?:-[0-9]{5,32})?@g\.us)$/;
        quick.subscribe(key,(id,type)=>{
          const notice=records.get(id);if(!notice||!['show','click','close','error'].includes(type))return;
          notice.dispatchEvent(new Event(type));
          if(type==='close'||type==='error')records.delete(id);
        });
        // A bounded EventTarget facade is used solely for opted-in eligible
        // notifications. Real Notification objects remain the default path.
        function facade(id,title,options){
          const notice=new EventTarget();
          Object.setPrototypeOf(notice,Native.prototype);
          const props={title,body:options.body??'',tag:options.tag??'',data:options.data??null,
            dir:options.dir??'auto',lang:options.lang??'',icon:options.icon??'',badge:options.badge??'',
            image:options.image??'',silent:options.silent??null,requireInteraction:!!options.requireInteraction,
            renotify:!!options.renotify,timestamp:options.timestamp??Date.now(),vibrate:options.vibrate??[],actions:[],close(){
              quick.close(key,id);if(records.delete(id))notice.dispatchEvent(new Event('close'));
            }};
          for(const [name,value] of Object.entries(props))Object.defineProperty(notice,name,{value,enumerable:true,configurable:true});
          for(const type of ['show','click','close','error']){
            let handler=null;
            Object.defineProperty(notice,'on'+type,{get:()=>handler,set:value=>{if(handler)notice.removeEventListener(type,handler);handler=typeof value==='function'?value:null;if(handler)notice.addEventListener(type,handler);},configurable:true});
          }
          records.set(id,notice);
          if(records.size>50)records.delete(records.keys().next().value);
          return notice;
        }
        let proxy;
        proxy = new Proxy(Native, {
          construct(target, args, newTarget) {
            const [title,options]=args;
            if(Native.permission==='granted'&&newTarget===proxy&&typeof title==='string'&&options&&typeof options.tag==='string'&&exact.test(options.tag)){
              try{
                if(!quick.eligible(key))throw Error('disabled');
                const id=crypto.randomUUID();
                const data={id,tag:options.tag,title,body:typeof options.body==='string'?options.body:'',silent:options.silent===true};
                const notice=facade(id,title,options);
                if(quick.create(key,data))return notice;
                records.delete(id);
              }catch{/* Original notification is the fallback. */}
            }
            const notification = Reflect.construct(target, args, newTarget);
            addListener.call(notification, 'click', event => {
              if (event.isTrusted) activate(key);
            });
            return notification;
          }
        });
        window.Notification=proxy;
      }
    });
  } catch {
    // A bridge failure must never prevent WhatsApp from loading.
  }
}
