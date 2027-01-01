'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell, desktopCapturer } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { safeFilename, releaseResult, pinGate } = require('./desktop.cjs');
const { coalescedPublisher, trimDownloadHistory }=require('./performance.cjs');
const RELEASES='https://github.com/Andre21372/awhatsapp/releases';
const ACTIONS='https://github.com/Andre21372/awhatsapp/actions/workflows/build.yml';
const RELEASE_API='https://api.github.com/repos/Andre21372/awhatsapp/releases/latest';
const panelFile=path.join(__dirname,'panel.html'), panelURL=pathToFileURL(panelFile).href;

function createRuntime(hooks){
  let panel, mode, section, downloads=[], updateBusy=false, sequence=0;
  let locked=false, downloadRevision=0, sharingRequests=0,connectionState='idle',lastConnectionSent;
  const gate=pinGate();
  const t=(n,e)=>hooks.language()==='nl'?n:e;
  const reply=(ok,message='')=>({ok,message});
  const state=()=>hooks.state();
  const isLocked=()=>locked;
  const panelVisible=()=>{try{return !!panel&&!panel.isDestroyed()&&!locked&&mode==='settings'&&
    panel.isVisible()&&!panel.isMinimized()&&panel.webContents.mainFrame.url===panelURL;}catch{return false;}};
  function notifyConnection(value=connectionState){
    connectionState=value;
    if(panelVisible()&&lastConnectionSent!==value)try{
      panel.webContents.send('awhatsapp:connection-changed',value);lastConnectionSent=value;
    }catch{}
  }
  const downloadsPublisher=coalescedPublisher({
    delay:1200, // At most the former polling frequency during active transfers.
    canSend:panelVisible,
    send:()=>panel.webContents.send('awhatsapp:downloads-changed',{revision:downloadRevision,downloads:downloadSnapshot()})
  });
  function downloadsChanged(){downloadRevision++;downloadsPublisher.mark();}
  function closePanel(){downloadsPublisher.cancel();if(panel&&!panel.isDestroyed())panel.destroy();panel=null;}
  function lock(){
    if(!state().pin || locked)return;
    if(!hooks.canLock()){dialog.showMessageBox({type:'info',message:t('Beëindig eerst het actieve gesprek.','End the active call before locking.')});return;}
    locked=true;closePanel();hooks.hideForLock();hooks.refresh();openPanel('lock');
  }
  function showUnlock(){if(locked)openPanel('lock');}
  function startLocked(){if(state().pin){locked=true;hooks.hideForLock();hooks.refresh();if(!state().startMinimized)openPanel('lock');}}
  function openPanel(requested='settings',requestedSection=''){
    if(locked)requested='lock';
    if(panel&&!panel.isDestroyed()){
      if(mode===requested){if(panel.isMinimized())panel.restore();panel.show();panel.focus();return;}
      closePanel();
    }
    mode=requested;section=requestedSection;lastConnectionSent=undefined;
    panel=new BrowserWindow({title:requested==='lock'?'AWhatsapp':t('AWhatsapp – Instellingen','AWhatsapp – Settings'),
      width:requested==='lock'?420:660,height:requested==='lock'?330:810,
      minWidth:340,minHeight:requested==='lock'?280:460,show:false,autoHideMenuBar:true,icon:hooks.icon,
      webPreferences:{preload:path.join(__dirname,'panel-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,
        webSecurity:true,backgroundThrottling:true,webviewTag:false,allowRunningInsecureContent:false}});
    const current=panel;
    current.setMenu(null);
    current.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    current.webContents.on('will-navigate',e=>e.preventDefault());
    current.webContents.on('will-redirect',e=>e.preventDefault());
    current.webContents.on('will-attach-webview',e=>e.preventDefault());
    current.once('ready-to-show',()=>{if(!current.isDestroyed())current.show();});
    // No periodic settings IPC: push only download changes to the visible local panel.
    for(const event of ['show','restore','focus'])current.on(event,()=>{if(panel===current){downloadsPublisher.flush();notifyConnection();}});
    for(const event of ['hide','minimize'])current.on(event,()=>{if(panel===current)downloadsPublisher.cancel();});
    current.on('closed',()=>{if(panel===current){downloadsPublisher.cancel();panel=null;}});
    current.loadFile(panelFile).catch(()=>{if(!current.isDestroyed())current.destroy();});
  }
  function authorized(event){
    return !!panel && !panel.isDestroyed() && event.sender===panel.webContents &&
      event.senderFrame===panel.webContents.mainFrame && event.senderFrame.url===panelURL;
  }
  function downloadSnapshot(){
    return downloads.map(({id,name,state,received,total,item})=>({id,name,state,received,total,active:!!item}));
  }
  function read(event){
    if(!authorized(event))throw Error('Unauthorized panel');
    if(locked||mode==='lock')return {mode:'lock',language:hooks.language()};
    const p=state();
    return {mode:'settings',section,language:hooks.language(),version:app.getVersion(),
      startMinimized:p.startMinimized,closeToTray:p.closeToTray,dnd:p.dnd,privacy:p.privacy,
      spellcheck:p.spellcheck,zoom:p.zoom,downloadDir:p.downloadDir,checkUpdates:p.checkUpdates,
      pinEnabled:!!p.pin,downloadRevision,downloads:downloadSnapshot(),...hooks.panelState(),connection:connectionState};
  }
  async function checkUpdate(interactive=false){
    if(updateBusy)return reply(false,t('Controle loopt al.','Already checking.'));
    updateBusy=true;
    try{
      // Fixed public GitHub endpoint. No token, local path, account or message data is sent.
      const res=await fetch(RELEASE_API,{signal:AbortSignal.timeout(10000),headers:{Accept:'application/vnd.github+json','User-Agent':'AWhatsapp'}});
      if(!res.ok){
        if(interactive){
          const choice=await dialog.showMessageBox({type:'info',title:'AWhatsapp',message:t('Geen toegankelijke release gevonden','No accessible release found'),
            detail:t('De repository kan privé zijn of nog geen release hebben. Bekijk de builds op GitHub.','The repository may be private or have no release yet. Check GitHub builds.'),
            buttons:[t('Sluiten','Close'),t('Bekijk builds','View builds')],cancelId:0});
          if(choice.response===1)await shell.openExternal(ACTIONS);
        }
        return reply(false,t('Geen openbare release beschikbaar.','No public release available.'));
      }
      const result=releaseResult(await res.json(),app.getVersion());
      if(result.status==='available' && (interactive || (!locked&&!state().dnd))){
        const choice=await dialog.showMessageBox({type:'info',title:'AWhatsapp',message:t('Nieuwe versie beschikbaar: ','New version available: ')+result.version,
          detail:t('Download het pakket voor jouw Linux-distributie. De update wordt niet automatisch geïnstalleerd.','Download the package for your Linux distribution. The update will not be installed automatically.'),
          buttons:[t('Later','Later'),t('Bekijk release','View release')],cancelId:0});
        if(choice.response===1)await shell.openExternal(RELEASES);
      }
      if(result.status==='current' && interactive)await dialog.showMessageBox({message:t('Je gebruikt de nieuwste release.','You are using the latest release.')});
      return reply(result.status!=='unavailable',result.status==='available'?t('Update beschikbaar.','Update available.'):result.status==='current'?t('Actueel.','Up to date.'):t('Geen release gevonden.','No release found.'));
    }catch{if(interactive)await dialog.showMessageBox({message:t('Updatecontrole kon niet worden uitgevoerd.','Could not check for updates.')});return reply(false,t('Updatecontrole mislukt.','Update check failed.'));}
    finally{updateBusy=false;}
  }
  async function action(event,name,value){
    if(!authorized(event))throw Error('Unauthorized panel');
    if(locked||mode==='lock'){
      if(name!=='unlock')throw Error('Locked');
      const result=gate.attempt(value,state().pin);
      if(result.ok){locked=false;closePanel();hooks.refresh();hooks.show();return reply(true);}
      return reply(false,result.wait?t('Wacht ','Wait ')+result.wait+' s':t('Onjuiste pincode.','Incorrect PIN.'));
    }
    switch(name){
      case 'set': return hooks.set(value,()=>authorized(event)&&!locked);
      case 'chooseDir': {
        const chosen=await dialog.showOpenDialog(panel,{properties:['openDirectory','createDirectory']});
        if(chosen.canceled || !authorized(event) || locked)return reply(false);
        return hooks.set({key:'downloadDir',value:chosen.filePaths[0]});
      }
      case 'clearDir': return hooks.set({key:'downloadDir',value:''});
      case 'pin': return hooks.setPin(value);
      case 'lock': lock();return reply(true);
      case 'testNotice': if(state().dnd)return reply(false,t('Niet storen is ingeschakeld.','Do not disturb is enabled.'));return reply(hooks.testNotice(panel,value==='quick-reply'?'quick-reply':undefined)!==false);
      case 'testBadge': hooks.testBadge();return reply(true);
      case 'deviceTest': return hooks.deviceTest();
      case 'reload': return hooks.reload();
      case 'resetSession': return hooks.resetSession(panel,()=>authorized(event)&&!locked);
      case 'help': hooks.help();return reply(true);
      case 'clearDownloads': downloads=downloads.filter(d=>!!d.item);downloadsChanged();return reply(true);
      case 'cancelDownload': {const d=downloads.find(d=>d.id===value&&d.item);d?.item.cancel();return reply(!!d);}
      case 'reveal': {const d=downloads.find(d=>d.id===value&&d.state==='completed');if(d&&d.file&&fs.existsSync(d.file)){shell.showItemInFolder(d.file);return reply(true);}return reply(false,t('Bestand niet gevonden.','File not found.'));}
      case 'checkUpdate': return checkUpdate(true);
      case 'openReleases': await shell.openExternal(ACTIONS);return reply(true);
      default: throw Error('Unsupported panel action');
    }
  }
  ipcMain.handle('awhatsapp:panel-read',read);
  ipcMain.handle('awhatsapp:panel-action',action);
  function trackDownload(event,item,wc){
    if(locked||!hooks.trusted(wc)){event.preventDefault();return;}
    // Save dialog remains explicit. A selected directory is the suggested destination only.
    const suggested=state().downloadDir;
    if(suggested && fs.existsSync(suggested))item.setSaveDialogOptions({defaultPath:path.join(suggested,safeFilename(item.getFilename()))});
    const d={id:++sequence,name:safeFilename(item.getFilename()),state:'progressing',received:0,total:item.getTotalBytes(),item};
    downloads.unshift(d);
    downloads=trimDownloadHistory(downloads);
    const onUpdated=(_ev,status)=>{
      const received=item.getReceivedBytes(),total=item.getTotalBytes();
      if(d.state===status&&d.received===received&&d.total===total)return;
      d.state=status;d.received=received;d.total=total;downloadsChanged();
    };
    item.on('updated',onUpdated);
    item.once('done',(_ev,status)=>{
      item.removeListener('updated',onUpdated);
      d.state=status;d.received=item.getReceivedBytes();d.total=item.getTotalBytes();
      d.file=item.getSavePath();if(d.file)d.name=path.basename(d.file);
      delete d.item;downloads=trimDownloadHistory(downloads);downloadsChanged();
    });
    downloadsChanged();
  }
  async function share(request,callback){
    let done=false;sharingRequests++;
    const finish=value=>{if(!done){done=true;sharingRequests--;try{callback(value);}catch{}}};
    const valid=()=>!locked&&request.userGesture&&request.videoRequested&&request.frame&&request.frame===request.frame.top&&hooks.trustedOrigin(request.securityOrigin)&&hooks.trustedOrigin(request.frame.url);
    try{
      if(!valid())return finish(null);
      const sources=await desktopCapturer.getSources({types:['screen','window'],thumbnailSize:{width:0,height:0},fetchWindowIcons:false});
      if(!valid()||!sources.length)return finish(null);
      // The Wayland portal may already have prompted. Still require confirmation in the app.
      const choose=sources.slice(0,12);
      const result=await dialog.showMessageBox({type:'question',title:'AWhatsapp',message:t('Selecteer een scherm of venster om te delen','Select a screen or window to share'),detail:t('Je scherm wordt zichtbaar voor de andere deelnemers. Controleer of er geen privé-informatie zichtbaar is.','Your screen will be visible to other participants. Check for private content.'),buttons:[t('Annuleren','Cancel'),...choose.map(s=>s.name.slice(0,100))],cancelId:0,defaultId:0,noLink:true});
      if(result.response<1||result.response>choose.length||!valid())return finish(null);
      finish({video:choose[result.response-1]}); // No system audio capture requested/granted on Linux.
    }catch{finish(null);}
  }
  return {isLocked,lock,showUnlock,startLocked,openPanel,closePanel,checkUpdate,trackDownload,share,notifyConnection,hasActiveDownloads:()=>downloads.some(d=>!!d.item),isChoosingCapture:()=>sharingRequests>0};
}
module.exports={createRuntime};
