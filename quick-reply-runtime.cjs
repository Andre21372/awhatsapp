'use strict';
const {BrowserWindow,Notification,ipcMain,net}=require('electron');
const {execFile}=require('node:child_process');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {notificationActivationAllowed}=require('./notifications.cjs');
const {noticeData,replyText,noticeAllowed,validRecord,composerGuard,MAX_AGE}=require('./quick-reply.cjs');
const page=path.join(__dirname,'reply.html'), pageURL=pathToFileURL(page).href;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function createQuickReplies(hooks){
  const wc=hooks.contents;const records=new Map();
  let actions=false,popup=null,busy=false;
  const allowed=()=>{try{return !wc.isDestroyed()&&noticeAllowed({...hooks.state(),actions,online:net.isOnline()})&&hooks.trusted(wc.getURL());}catch{return false;}};
  const t=hooks.t;
  const relay=(id,type)=>{if(!wc.isDestroyed()&&hooks.trusted(wc.getURL()))try{wc.send('awhatsapp:quick-notice-event',id,type);}catch{}};
  const dispose=(record,notify=true)=>{
    if(!record)return;clearTimeout(record.timer);records.delete(record.id);
    try{record.notice.close();}catch{}if(notify)relay(record.id,'close');
  };
  function closePopup(){if(popup&&!popup.window.isDestroyed())popup.window.destroy();popup=null;}
  function clear(){closePopup();for(const r of [...records.values()])dispose(r);}
  function authorized(event){try{return !!popup&&!popup.window.isDestroyed()&&event.sender===popup.window.webContents&&event.senderFrame===popup.window.webContents.mainFrame&&event.senderFrame.url===pageURL;}catch{return false;}}
  async function checkCapabilities(){
    if(process.platform!=='linux'||!Notification.isSupported())return;
    // Native buttons require the freedesktop server to advertise actions.
    await new Promise(resolve=>execFile('gdbus',['call','--session','--dest','org.freedesktop.Notifications','--object-path','/org/freedesktop/Notifications','--method','org.freedesktop.Notifications.GetCapabilities'],{timeout:2500,maxBuffer:16384},(err,out)=>{actions=!err&&/['"]actions['"]/.test(out);resolve();}));
  }
  function showPopup(record){
    if(!allowed()||!validRecord(record))return;
    if(popup&&!popup.window.isDestroyed()){if(busy)return;closePopup();}
    const w=new BrowserWindow({title:t('AWhatsapp – Beantwoorden','AWhatsapp – Reply'),width:420,height:295,minWidth:340,minHeight:250,show:false,skipTaskbar:true,resizable:true,alwaysOnTop:true,icon:hooks.icon,
      webPreferences:{preload:path.join(__dirname,'reply-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,webviewTag:false,allowRunningInsecureContent:false}});
    popup={window:w,record};
    w.setMenu(null);w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    for(const name of ['will-navigate','will-redirect','will-attach-webview'])w.webContents.on(name,e=>e.preventDefault());
    w.once('ready-to-show',()=>{if(!w.isDestroyed())w.show();});
    w.on('closed',()=>{if(popup?.window===w)popup=null;});
    w.loadFile(page).catch(()=>{if(!w.isDestroyed())w.destroy();});
  }
  // Synchronous registration allows the web constructor to use the original
  // native browser notification whenever this optional route is unsupported.
  function eligible(event){event.returnValue=notificationActivationAllowed(event,wc,hooks.trusted)&&allowed();}
  function create(event,raw){
    event.returnValue=false;
    if(!notificationActivationAllowed(event,wc,hooks.trusted)||!allowed())return;
    const data=noticeData(raw);if(!data||records.has(data.id))return;
    const record={...data,created:Date.now(),used:false,activated:false};
    try{
      const notice=new Notification({title:data.title,body:data.body,icon:hooks.icon,silent:data.silent,actions:[{type:'button',text:t('Beantwoorden','Reply')}]});
      record.notice=notice;
      // Supersede stale identical chat notifications, but never a live reply editor.
      for(const old of [...records.values()])if(old.jid===record.jid&&popup?.record!==old)dispose(old);
      while(records.size>=25){const old=[...records.values()].find(r=>popup?.record!==r);if(!old)return;dispose(old);}
      records.set(record.id,record);
      record.timer=setTimeout(()=>{if(popup?.record===record)closePopup();dispose(record);},MAX_AGE);
      record.timer.unref?.();
      notice.on('show',()=>relay(record.id,'show'));
      notice.on('click',()=>{if(!validRecord(record)||!allowed())return;record.activated=true;relay(record.id,'click');hooks.showMain();dispose(record);});
      notice.on('action',(_event,index)=>{if(index===0&&validRecord(record)&&allowed())showPopup(record);});
      // Some desktops issue close before action; retain the bounded record for
      // five minutes, and clear it immediately on privacy/lock/navigation.
      notice.on('close',()=>{});
      notice.on('failed',()=>{relay(record.id,'error');dispose(record);});
      notice.show();event.returnValue=true;
    }catch{dispose(record,false);}
  }
  function close(event,id){
    if(!notificationActivationAllowed(event,wc,hooks.trusted))return;
    const record=records.get(id);if(record&&popup?.record!==record)dispose(record,false);
  }
  function read(event){
    if(!authorized(event)||!allowed()||!validRecord(popup.record))return null;
    const r=popup.record;
    return {title:r.title,body:r.body,language:hooks.language(),test:r.test===true};
  }
  const runGuard=(r,phase,text)=>wc.executeJavaScript('('+composerGuard.toString()+')('+JSON.stringify(r.jid)+','+JSON.stringify(phase)+','+JSON.stringify(text)+')');
  async function submit(event,raw){
    if(!authorized(event)||busy||!allowed()||!validRecord(popup.record))return {ok:false,reason:'unavailable'};
    const text=replyText(raw);if(!text)return {ok:false,reason:'text'};
    const current=popup,record=current.record;
    if(record.test){record.used=true;return {ok:true,test:true};}
    const still=()=>popup===current&&!current.window.isDestroyed()&&allowed()&&validRecord(record);
    busy=true;let inserted=false;
    try{
      // Invoke only WhatsApp's original notification handler, not a guessed
      // navigation URL or an internal messaging API. Do not send if the
      // resulting visible conversation cannot be verified.
      if(!record.activated){record.activated=true;relay(record.id,'click');}
      await pause(250);
      let ready;
      for(let i=0;i<10&&still();i++){
        ready=await runGuard(record,'check',text);
        if(ready.ok||ready.reason==='draft')break;
        await pause(150);
      }
      if(!still()||!ready?.ok)return {ok:false,reason:ready?.reason||'chat'};
      const put=await runGuard(record,'insert',text);inserted=true;
      if(!put.ok)return {ok:false,reason:'draft',uncertainDraft:true};
      await pause(120);
      if(!still())return {ok:false,reason:'draft',uncertainDraft:true};
      // A single attempt only, even when delivery or UI response is uncertain.
      record.used=true;
      const result=await runGuard(record,'send',text);
      if(!result.ok)return {ok:false,reason:result.reason,uncertainDraft:true};
      return {ok:true};
    }catch{return {ok:false,reason:'unavailable',uncertainDraft:inserted};}
    finally{busy=false;}
  }
  function open(event){if(!authorized(event)||!allowed()||busy)return false;const record=popup.record;if(record.test){closePopup();dispose(record,false);return true;}if(!record.activated){record.activated=true;relay(record.id,'click');}hooks.showMain();closePopup();dispose(record);return true;}
  function cancel(event){if(!authorized(event)||busy)return false;closePopup();return true;}
  ipcMain.on('awhatsapp:quick-notice-eligible',eligible);ipcMain.on('awhatsapp:quick-notice-create',create);ipcMain.on('awhatsapp:quick-notice-close',close);
  ipcMain.handle('awhatsapp:reply-read',read);ipcMain.handle('awhatsapp:reply-submit',submit);ipcMain.handle('awhatsapp:reply-open',open);ipcMain.handle('awhatsapp:reply-cancel',cancel);
  wc.once('destroyed',()=>{clear();ipcMain.removeListener('awhatsapp:quick-notice-eligible',eligible);ipcMain.removeListener('awhatsapp:quick-notice-create',create);ipcMain.removeListener('awhatsapp:quick-notice-close',close);
    for(const action of ['read','submit','open','cancel'])ipcMain.removeHandler('awhatsapp:reply-'+action);});
  function testNotice(){
    if(!allowed())return false;
    for(const old of [...records.values()])if(old.test&&popup?.record!==old)dispose(old,false);
    if(records.size>=25)return false;
    const record={id:require('node:crypto').randomUUID(),title:t('Testgesprek','Test conversation'),body:t('Dit is een test. Er wordt niets naar WhatsApp verzonden.','This is a test. Nothing will be sent to WhatsApp.'),created:Date.now(),test:true,used:false};
    try{
      const notice=new Notification({title:record.title,body:record.body,icon:hooks.icon,silent:true,actions:[{type:'button',text:t('Beantwoorden','Reply')}]});
      record.notice=notice;records.set(record.id,record);
      record.timer=setTimeout(()=>{if(popup?.record===record)closePopup();dispose(record,false);},MAX_AGE);record.timer.unref?.();
      notice.on('action',(_event,index)=>{if(index===0)showPopup(record);});
      notice.on('failed',()=>dispose(record,false));notice.show();return true;
    }catch{dispose(record,false);return false;}
  }
  checkCapabilities().catch(()=>{});
  return {testNotice,clear,refresh:()=>{if(!allowed())clear();},supported:()=>actions};
}
module.exports={createQuickReplies};
