'use strict';

const { app, BrowserWindow, Menu, dialog, session, shell, Notification, Tray, nativeImage, nativeTheme, screen, ipcMain, net, powerMonitor } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { autostartPath, status, setAutostart, shouldHideOnClose } = require('./startup.cjs');
const { languageFor, translator } = require('./locale.cjs');
const { preferences, visibleBounds, zoomValue, spellLanguages, makePin, verifyPin, validPin, pinGate, badgeBitmap } = require('./desktop.cjs');
const { createRuntime } = require('./desktop-runtime.cjs');
const { iconName, watchTrayTheme } = require('./tray-theme.cjs');
const { trayMenuTemplate, windowShortcut, windowShown, watchWindowVisibility } = require('./tray-menu.cjs');
const { createMenuIconProvider } = require('./tray-menu-icons.cjs');
const trayMenuIcon=createMenuIconProvider(nativeImage);
const { cachedEffect, trayImageKey, dismissTrackedNotice } = require('./performance.cjs');
const { createRecovery, transientFailure, recoverableNavigation, desktopSession, canRecoverPage } = require('./recovery.cjs');
const {createQuickReplies}=require('./quick-reply-runtime.cjs');
const { unreadTransition, notificationActivationAllowed, restoreWindow, hideWindowToTray } = require('./notifications.cjs');
const { HOME, isTrusted, isExternal, isPermissionAllowed, mediaCheckAllowed, canOpenChild, browserUserAgent } = require('./policy.cjs');

app.setName('AWhatsapp');
app.setDesktopName('awhatsapp.desktop');
let win;
let tray;
let stopTrayTheme;
let behavior = preferences();
let runtime;
let quickReplies;
let recovery;
let removePowerListeners;
let navigationSerial=0;
const desktop=desktopSession();
let webSession;
let geometryTimer;
let updateTimer;
let privacyKey;
let privacyQueue = Promise.resolve();
const pinChangeGate = pinGate();
let quitting = false;
let resetting = false;
let loadingError = false;
let unreadCount = null;
let warmUntil = 0;
let badgeTestTimer = null;
let fallback = false;
let unreadNotice = null;
let testNotice = null;
let settingsPath;
const mediaGrants = new Set();
const trustedChildren = new WeakSet();
const callWindows = new Set();
const activeNotifications = new Set();
const taskbarEffect=cachedEffect(), trayImageEffect=cachedEffect(), trayTooltipEffect=cachedEffect(), menuEffect=cachedEffect();
const trayBases=new Map();
const dismissNotice=notice=>dismissTrackedNotice(activeNotifications,notice);

function updateBadge(force = false, remapped = false) {
  if (!badgeTestTimer || force) {
    refreshTrayBadge(unreadCount || 0);
    const count=runtime?.isLocked()?0:unreadCount||0;
    try { return taskbarEffect.apply(count,()=>app.setBadgeCount(count),force||remapped); } catch { return false; }
  }
  return true;
}

function resetUnread() {
  unreadCount = null;
  warmUntil = Date.now() + 20000;
  dismissNotice(unreadNotice);
  unreadNotice = null;
  updateBadge();
}

function loadPreferences() {
  settingsPath = path.join(app.getPath('userData'), 'notification-preferences.json');
  try {
    const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    fallback = settings.fallback === true;
    behavior = preferences(settings);
    for (const type of ['audio', 'video']) if (Array.isArray(settings.media) && settings.media.includes(type)) mediaGrants.add(type);
  } catch { fallback = false; }
}

function savePreferences(value = fallback, grants = mediaGrants, nextBehavior = behavior, quiet = false) {
  // Save local app preferences; never store message content or unread counts.
  try {
    const temporary = settingsPath + '.tmp';
    fs.writeFileSync(temporary, JSON.stringify({ fallback: value, media: [...grants], ...nextBehavior }) + '\n', { mode: 0o600 });
    fs.renameSync(temporary, settingsPath);
    fallback = value;
    behavior = nextBehavior;
    if (!fallback) {dismissNotice(unreadNotice);unreadNotice=null;}
    return true;
  } catch {
    if (!quiet) dialog.showErrorBox('AWhatsapp', 'Instellingen konden niet worden opgeslagen. / Could not save preferences.');
    return false;
  }
}

function showNotification(body, onFailure) {
  if (behavior.dnd || runtime?.isLocked()) return null;
  if (!Notification.isSupported()) {
    onFailure?.('Native notifications are not supported on this desktop.');
    return null;
  }
  // Wrapper-generated alerts must not add another sound on top of WhatsApp’s own settings.
  const notice = new Notification({ title: 'AWhatsapp', body, icon, silent: true });
  activeNotifications.add(notice);
  const remove = () => {
    activeNotifications.delete(notice);
    if(unreadNotice===notice)unreadNotice=null;
    if(testNotice===notice)testNotice=null;
  };
  notice.on('close', remove);
  notice.on('click', () => {
    remove();
    showMain();
  });
  notice.on('failed', (_event, error) => { remove(); onFailure?.(String(error || 'Notification failed')); });
  try { notice.show(); } catch (error) { remove(); onFailure?.(String(error.message)); return null; }
  return notice;
}

function onPageTitle(title) {
  if (!win || win.isDestroyed() || !isTrusted(win.webContents.getURL())) return;
  const next = unreadTransition(unreadCount, title, {
    focused: win.isFocused(), warmingUp: Date.now() < warmUntil, fallback: fallback && !behavior.dnd && !runtime?.isLocked()
  });
  unreadCount = next.count;
  if (next.changed) updateBadge();
  if (next.count === 0) { dismissNotice(unreadNotice); unreadNotice = null; }
  if (next.notify) {
    dismissNotice(unreadNotice);
    const nl = app.getLocale().startsWith('nl');
    unreadNotice = showNotification(nl
      ? 'Nieuwe activiteit in ongelezen WhatsApp-gesprekken.'
      : 'New activity in unread WhatsApp chats.');
  }
}

function testBadge() {
  if (badgeTestTimer) clearTimeout(badgeTestTimer);
  let ok = false;
  try { ok = taskbarEffect.apply(3,()=>app.setBadgeCount(3),true); } catch {}
  refreshTrayBadge(3);
  badgeTestTimer = setTimeout(() => {
    badgeTestTimer = null;
    updateBadge(true);
  }, 10000);
  if (!ok) dialog.showMessageBox(win, { type: 'info', message: 'Taakbalkteller niet ondersteund / Badge not supported' });
}

const icon = path.join(__dirname, 'icon.png');
const lock = app.requestSingleInstanceLock();

if (!lock) {
  app.quit();
} else {
  app.on('second-instance', showMain);
  app.on('will-quit', () => {
    clearTimeout(geometryTimer); clearTimeout(updateTimer); runtime?.closePanel();
    recovery?.stop();removePowerListeners?.();
    stopTrayTheme?.();
    if (tray && !tray.isDestroyed()) tray.destroy();
  });
  app.on('before-quit', () => {
    quitting = true;
    recovery?.stop();
    persistGeometry();
    runtime?.closePanel();
    if (badgeTestTimer) clearTimeout(badgeTestTimer);
    unreadCount = null;
    updateBadge(true);
    closeNotices();
  });
  app.on('window-all-closed', () => { if (!resetting) app.quit(); });
  app.whenReady().then(start).catch(error => {
    dialog.showErrorBox('AWhatsapp', String(error.message));
    app.quit();
  });
}

function external(url) {
  if (!isExternal(url)) return;
  shell.openExternal(url).catch(() => {
    dialog.showErrorBox('AWhatsapp', 'De link kon niet worden geopend.');
  });
}

function setMediaGrant(type, allowed) {
  const next = new Set(mediaGrants);
  if (allowed) next.add(type); else next.delete(type);
  if (!savePreferences(fallback, next)) return false;
  mediaGrants.clear();
  for (const grant of next) mediaGrants.add(grant);
  return true;
}

function trustedContents(wc) {
  if (!wc || wc.isDestroyed()) return false;
  const url = wc.getURL();
  return isTrusted(url) || (url === 'about:blank' && trustedChildren.has(wc));
}

function installNavigationGuards(wc, allowBlank = false) {
  wc.on('context-menu', (_event,params)=>{
    if(runtime?.isLocked()||!trustedContents(wc))return;
    const items=[];
    if(params.isEditable&&behavior.spellcheck&&params.misspelledWord){
      for(const suggestion of (params.dictionarySuggestions||[]).slice(0,8))
        items.push({label:suggestion,click:()=>wc.replaceMisspelling(suggestion)});
      items.push({label:localized('Toevoegen aan woordenboek','Add to dictionary'),click:()=>wc.session.addWordToSpellCheckerDictionary(params.misspelledWord)});
      items.push({type:'separator'});
    }
    if(params.isEditable)items.push({role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'});
    else if(params.selectionText)items.push({role:'copy'});
    if(items.length)Menu.buildFromTemplate(items).popup({window:BrowserWindow.fromWebContents(wc)});
  });
  const guard = (event, legacyUrl) => {
    const target = event.url || (typeof legacyUrl === 'string' ? legacyUrl : legacyUrl?.url);
    if (!isTrusted(target) && !(allowBlank && target === 'about:blank')) {
      event.preventDefault();
      external(target);
    }
  };
  wc.on('will-navigate', guard);
  wc.on('will-redirect', (event, url, _inPlace, isMainFrame) => {
    if ((event.isMainFrame ?? isMainFrame) !== false) guard(event, url);
  });
  wc.setWindowOpenHandler(({ url }) => {
    if (runtime?.isLocked()) return { action:'deny' };
    if (!canOpenChild(wc.getURL(), url)) {
      external(url);
      return { action: 'deny' };
    }
    return { action: 'allow', overrideBrowserWindowOptions: {
      title: 'AWhatsapp', icon, autoHideMenuBar: true,
      webPreferences: { session: wc.session, contextIsolation: true, sandbox: true,
        nodeIntegration: false, nodeIntegrationInSubFrames: false,
        webSecurity: true, allowRunningInsecureContent: false, backgroundThrottling: true, webviewTag: false }
    } };
  });
  wc.on('did-create-window', (child, details) => {
    child.setMenu(null);
    callWindows.add(child);quickReplies?.refresh();
    child.on('closed', () => callWindows.delete(child));
    const contents = child.webContents;
    if (details.url === 'about:blank') trustedChildren.add(contents);
    installNavigationGuards(contents, details.url === 'about:blank');
  });
}

function showMain() {
  if (runtime?.isLocked()) { runtime.showUnlock(); return; }
  if (!win || win.isDestroyed()) return;
  if (restoreWindow(win, behavior.maximized, desktop)) updateBadge(false,true);
}

function trayImage(name, count = 0) {
  let base=trayBases.get(name);
  if(!base){
    const themed=nativeImage.createFromPath(path.join(__dirname,name));
    base=(themed.isEmpty()?nativeImage.createFromPath(icon):themed).resize({width:64,height:64});
    trayBases.set(name,base);
  }
  if (!(count>0)) return base.resize({width:32,height:32});
  return nativeImage.createFromBitmap(badgeBitmap(base.toBitmap(),count),{width:64,height:64}).resize({width:32,height:32});
}
function refreshTrayBadge(count = badgeTestTimer ? 3 : unreadCount || 0) {
  if (!tray || tray.isDestroyed()) return;
  const label=translator(languageFor(app.getPreferredSystemLanguages(),app.getLocale()));
  // Do not display unread counts when PIN-locked.
  if(runtime?.isLocked()) count=0;
  try {
    const name=iconName(nativeTheme.shouldUseDarkColors);
    const tooltip='AWhatsapp'+(count?' · '+count+' '+label('ongelezen gesprekken','unread chats'):'');
    trayImageEffect.apply(trayImageKey(name,count),()=>tray.setImage(trayImage(name,count)));
    trayTooltipEffect.apply(tooltip,()=>tray.setToolTip(tooltip));
  } catch(error){console.warn('AWhatsapp: tray icon update failed:',error.message);}
}
function applySpelling() {
  if(!webSession)return;
  webSession.setSpellCheckerEnabled(behavior.spellcheck);
  const supported=webSession.availableSpellCheckerLanguages||[];
  const languages=spellLanguages(app.getPreferredSystemLanguages(),supported);
  if(languages.length)webSession.setSpellCheckerLanguages(languages);
}
function setZoom(value) {
  if(!win||win.isDestroyed())return false;
  const zoom=zoomValue(value);
  if(!savePreferences(fallback,mediaGrants,{...behavior,zoom}))return false;
  win.webContents.setZoomFactor(zoom);
  return true;
}
function persistGeometry() {
  clearTimeout(geometryTimer);
  if(!win||win.isDestroyed()||resetting||win.isMinimized())return;
  const bounds=win.getNormalBounds(),maximized=win.isMaximized();
  if(behavior.maximized===maximized && behavior.bounds &&
    ['x','y','width','height'].every(key=>behavior.bounds[key]===bounds[key]))return;
  savePreferences(fallback,mediaGrants,{...behavior,bounds,maximized},true);
}
function scheduleGeometry() {
  clearTimeout(geometryTimer);
  geometryTimer=setTimeout(persistGeometry,400);
}
function applyPrivacy() {
  privacyQueue=privacyQueue.then(async()=>{
    if(!win||win.isDestroyed())return;
    const wc=win.webContents;
    const conceal=behavior.privacy&&!win.isFocused()&&!runtime?.isLocked()&&isTrusted(wc.getURL());
    if(conceal&&!privacyKey){
      try{privacyKey=await wc.insertCSS('html { opacity: 0 !important; background: #111b21 !important; }');}catch{}
    }else if(!conceal&&privacyKey){
      const key=privacyKey;privacyKey=null;
      try{await wc.removeInsertedCSS(key);}catch{}
    }
  }).catch(()=>{});
}
function closeNotices(){
  quickReplies?.clear();
  for(const notice of activeNotifications)dismissNotice(notice);
  activeNotifications.clear();unreadNotice=null;testNotice=null;
}
function refreshSettings(){
  quickReplies?.refresh();
  if(behavior.dnd||runtime?.isLocked())closeNotices();
  refreshTrayBadge();applyPrivacy();makeMenu();
}
function panelState(){
  let startup='foreign';try{startup=status(autostartPath());}catch{}
  return {autostart:startup==='enabled',autostartAvailable:app.isPackaged&&startup!=='foreign',
    trayAvailable:!!(tray&&!tray.isDestroyed()),audio:mediaGrants.has('audio'),video:mediaGrants.has('video'),
    fallback,quickReply:behavior.quickReply,quickReplySupported:quickReplies?.supported()===true,spellLanguages:webSession?.getSpellCheckerLanguages()||[],
    connection:recovery?.status()||'idle'};
}
function localized(n,e){return translator(languageFor(app.getPreferredSystemLanguages(),app.getLocale()))(n,e);}
async function panelSet(request,stillAuthorized=()=>true){
  if(!request||typeof request.key!=='string')return {ok:false};
  const {key,value}=request;
  if(runtime?.isLocked())return {ok:false};
  try{
    if(key==='autostart'){
      if(typeof value!=='boolean'||!panelState().autostartAvailable)return {ok:false};
      setAutostart(autostartPath(),value,process.env.APPIMAGE||process.execPath);
    }else if(key==='zoom'){
      if(typeof value!=='number'||!setZoom(value))return {ok:false};
    }else if(key==='downloadDir'){
      if(typeof value!=='string'||(value!==''&&(!path.isAbsolute(value)||!fs.statSync(value).isDirectory())))return {ok:false};
      if(!savePreferences(fallback,mediaGrants,{...behavior,downloadDir:value}))return {ok:false};
    }else if(key==='audio'||key==='video'){
      if(typeof value!=='boolean')return {ok:false};
      if(value){
        const result=await dialog.showMessageBox({type:'question',message:localized('WhatsApp toegang geven tot dit apparaat?','Give WhatsApp access to this device?'),
          detail:localized('Alleen web.whatsapp.com krijgt deze toestemming.','Only web.whatsapp.com receives this permission.'),buttons:[localized('Annuleren','Cancel'),localized('Toestaan','Allow')],defaultId:0,cancelId:0});
        if(result.response!==1||!stillAuthorized()||runtime?.isLocked())return {ok:false};
      }
      if(!setMediaGrant(key,value))return {ok:false};
    }else if(key==='fallback'){
      if(typeof value!=='boolean')return {ok:false};
      if(value&&!fallback){
        const result=await dialog.showMessageBox({type:'info',title:'AWhatsapp',
          message:localized('Extra meldingen inschakelen?','Enable extra notifications?'),
          detail:localized('Gebruik dit alleen als WhatsApp Web geen desktopmeldingen toont. Dit kan dubbele meldingen geven en volgt niet altijd gedempte gesprekken.','Use only if WhatsApp Web notifications do not appear. This may duplicate notifications and may not respect muted chats.'),
          buttons:[localized('Annuleren','Cancel'),localized('Inschakelen','Enable')],defaultId:0,cancelId:0});
        if(result.response!==1||!stillAuthorized()||runtime?.isLocked())return {ok:false};
      }
      if(!savePreferences(value))return {ok:false};
    }else if(['startMinimized','closeToTray','dnd','privacy','spellcheck','checkUpdates','quickReply'].includes(key)){
      if(typeof value!=='boolean'||(key==='closeToTray'&&value&&!panelState().trayAvailable))return {ok:false};
      if(!savePreferences(fallback,mediaGrants,{...behavior,[key]:value}))return {ok:false};
      if(key==='spellcheck')applySpelling();
    }else return {ok:false};
    refreshSettings();return {ok:true};
  }catch(error){return {ok:false,message:localized('Instelling kon niet worden gewijzigd.','Could not update setting.')};}
}
function panelSetPin(value){
  if(!value||runtime?.isLocked())return {ok:false};
  if(behavior.pin){
    const checked=pinChangeGate.attempt(value.old,behavior.pin);
    if(!checked.ok)return {ok:false,message:checked.wait?localized('Probeer later opnieuw.','Try again later.'):localized('Onjuiste pincode.','Incorrect PIN.')};
  }
  if(value.pin!==''&&(!validPin(value.pin)||value.pin!==value.confirm))return {ok:false,message:localized('Gebruik 4–12 cijfers.','Use 4–12 digits.')};
  const pin=value.pin===''?null:makePin(value.pin);
  const ok=savePreferences(fallback,mediaGrants,{...behavior,pin});
  makeMenu();return {ok,message:ok?localized('Pincode bijgewerkt.','PIN updated.'):''};
}
function testNoticeFromPanel(parent,kind){
  if(kind==='quick-reply')return quickReplies?.testNotice()===true;
  if(behavior.dnd||runtime?.isLocked())return false;
  dismissNotice(testNotice);
  testNotice=showNotification(localized('Dit is een testmelding van AWhatsapp.','This is an AWhatsapp test notification.'),error=>{
    const options={type:'warning',message:localized('Desktopmelding mislukt','Desktop notification failed'),detail:error};
    (parent&&!parent.isDestroyed()?dialog.showMessageBox(parent,options):dialog.showMessageBox(options)).catch(()=>{});
  });
  return !!testNotice;
}
async function deviceTest(){
  if(!win||win.isDestroyed()||!isTrusted(win.webContents.getURL())||runtime?.isLocked())return {ok:false,message:localized('Open WhatsApp eerst.','Open WhatsApp first.')};
  try{
    const found=await win.webContents.executeJavaScript(`navigator.mediaDevices.enumerateDevices().then(ds=>({audio:ds.filter(d=>d.kind==='audioinput').length,video:ds.filter(d=>d.kind==='videoinput').length}))`);
    return {ok:true,message:localized('Gedetecteerde apparaten: ','Detected devices: ')+localized('microfoon ','microphone ')+Number(found.audio)+', '+localized('camera ','camera ')+Number(found.video)+'. '+localized('Test echte gesprekken apart.','Test real calls separately.')};
  }catch{return {ok:false,message:localized('Apparaatcontrole mislukt.','Device check failed.')};}
}

function createTray() {
  try {
    trayImageEffect.reset();trayTooltipEffect.reset();menuEffect.reset();
    tray = new Tray(trayImage(iconName(nativeTheme.shouldUseDarkColors)));
    stopTrayTheme = watchTrayTheme(nativeTheme, () => {refreshTrayBadge();makeMenu();});
    tray.setToolTip('AWhatsapp');
    tray.on('click', showMain);
  } catch (error) {
    console.warn('AWhatsapp: system tray unavailable:', error.message);
    stopTrayTheme?.();
    if (tray && !tray.isDestroyed()) tray.destroy();
    tray = null;
  }
}

function showAbout() {
  const label = translator(languageFor(app.getPreferredSystemLanguages(), app.getLocale()));
  return dialog.showMessageBox({
    type: 'info', title: 'AWhatsapp', message: 'AWhatsapp',
    icon: nativeImage.createFromPath(icon),
    detail: label('Versie', 'Version') + ': ' + app.getVersion() + '\n' +
      label('Ontwikkelaar', 'Developer') + ': André Scheermeijer\n\n' +
      label('Onofficiële Linux-app voor WhatsApp Web. Niet verbonden aan WhatsApp of Meta.',
      'Unofficial Linux app for WhatsApp Web. Not affiliated with WhatsApp or Meta.')
  });
}

async function navigateHome(){
  const current=win;
  if(!current||current.isDestroyed()||quitting||resetting)return {ok:false};
  const serial=++navigationSerial;
  try{
    await current.loadURL(HOME);
    if(serial!==navigationSerial||current!==win||current.isDestroyed())return {ok:false,stale:true};
    if(!isTrusted(current.webContents.getURL()))return {ok:false};
    return {ok:true};
  }catch(error){return serial===navigationSerial?{ok:false,error}:{ok:false,stale:true};}
}

async function reloadMain() {
  if (!win || win.isDestroyed() || resetting || quitting || runtime?.isLocked()) return {ok:false};
  recovery?.loading();
  const result=await navigateHome();
  if(result.stale)return {ok:false};
  if(result.ok){recovery?.success();return {ok:true};}
  if(transientFailure(result.error)){
    recovery?.fail(result.error);
    return {ok:false,message:localized('Netwerkfout. AWhatsapp probeert automatisch opnieuw.','Network error. AWhatsapp will retry automatically.')};
  }
  if(result.error?.errno!==-3)recovery?.error();
  return {ok:false,message:localized('Opnieuw laden mislukt.','Reload failed.')};
}

function installRecovery(wc){
  recovery=createRecovery({
    online:()=>net.isOnline(),
    canReload:()=>canRecoverPage({quitting,resetting,locked:runtime.isLocked(),contents:wc,
      callCount:callWindows.size,downloads:runtime.hasActiveDownloads(),choosingCapture:runtime.isChoosingCapture()}),
    reload:navigateHome,
    onState:value=>runtime.notifyConnection(value)
  });
  const suspend=()=>{
    recovery.suspend();
    persistGeometry();
    if(badgeTestTimer){clearTimeout(badgeTestTimer);badgeTestTimer=null;updateBadge(true);}
  };
  const resume=()=>{
    if(quitting||resetting||!win||win.isDestroyed())return;
    // Leave an already loaded WhatsApp page alone: its own WebSocket client reconnects.
    // Avoid a duplicate fallback alert when the page catches up after sleep.
    warmUntil=Date.now()+20000;
    try{onPageTitle(wc.getTitle());}catch{}
    updateBadge(true);
    recovery.resume();
  };
  powerMonitor.on('suspend',suspend);powerMonitor.on('resume',resume);
  removePowerListeners=()=>{
    powerMonitor.removeListener('suspend',suspend);powerMonitor.removeListener('resume',resume);
    removePowerListeners=null;
  };
  recovery.loading();
}

function hideMainFromTray() {
  // A stale native menu must never hide an already hidden or locked window.
  if (quitting || resetting || runtime?.isLocked() || !tray || tray.isDestroyed() || !windowShown(win)) return;
  persistGeometry();
  hideWindowToTray(win);
}

function makeMenu() {
  const language=languageFor(app.getPreferredSystemLanguages(),app.getLocale());
  const label=translator(language);
  const locked=!!runtime?.isLocked();
  const visible=!locked&&windowShown(win);
  const trayAvailable=!!(tray&&!tray.isDestroyed());
  const dark=nativeTheme.shouldUseDarkColors;
  const key=language+':'+locked+':'+visible+':'+trayAvailable+':'+dark;
  menuEffect.apply(key,()=>{
    if (trayAvailable) {
      tray.setContextMenu(Menu.buildFromTemplate(trayMenuTemplate(label, {
        locked, visible, open:showMain, hide:hideMainFromTray, settings:()=>runtime?.openPanel(),
        quit:()=>app.quit(), about:showAbout, iconFor:action=>trayMenuIcon(action,dark)
      })));
    }
  });
}

async function start() {
  loadPreferences();
  nativeTheme.themeSource = 'system';
  resetUnread();
  const ses = session.fromPartition('persist:awhatsapp');
  webSession=ses;
  runtime=createRuntime({icon,language:()=>languageFor(app.getPreferredSystemLanguages(),app.getLocale()),state:()=>behavior,
    canLock:()=>callWindows.size===0,hideForLock:()=>{closeNotices();if(badgeTestTimer){clearTimeout(badgeTestTimer);badgeTestTimer=null;}win?.hide();try{taskbarEffect.apply(0,()=>app.setBadgeCount(0),true);}catch{}},
    refresh:()=>{refreshSettings();if(!runtime.isLocked())updateBadge(true);},show:showMain,
    panelState,set:panelSet,setPin:panelSetPin,testNotice:testNoticeFromPanel,testBadge,deviceTest,
    reload:reloadMain,resetSession,help:()=>external('https://faq.whatsapp.com/'),
    trusted:trustedContents,trustedOrigin:isTrusted});
  applySpelling();
  ses.on('will-download',runtime.trackDownload);
  ses.setDisplayMediaRequestHandler(runtime.share);

  ses.setUserAgent(browserUserAgent(ses.getUserAgent()));
  ses.setPermissionCheckHandler((wc, permission, origin, details) => {
    if(runtime.isLocked() || (permission==='notifications'&&behavior.dnd))return false;
    if(permission==='display-capture')return trustedContents(wc)&&isTrusted(origin);
    if (permission === 'media') {
      return trustedContents(wc) && mediaCheckAllowed(mediaGrants, origin, details?.mediaType);
    }
    return isPermissionAllowed(permission, origin);
  });
  ses.setPermissionRequestHandler(async (wc, permission, callback, details) => {
    const origin = details?.requestingUrl || wc?.getURL();
    const types = details?.mediaTypes || [];
    if(runtime.isLocked()||(permission==='notifications'&&behavior.dnd)){callback(false);return;}
    if(permission==='display-capture'){callback(trustedContents(wc)&&isTrusted(origin));return;}
    if (!isPermissionAllowed(permission, origin, types) ||
        (permission === 'media' && !trustedContents(wc))) {
      callback(false);
      return;
    }
    if (permission !== 'media') { callback(true); return; }
    if (types.every(type => mediaGrants.has(type))) { callback(true); return; }
    try {
      const result = await dialog.showMessageBox(win, {
        type: 'question', buttons: ['Niet toestaan / Deny', 'Toestaan / Allow'],
        defaultId: 0, cancelId: 0, title: 'AWhatsapp',
        message: 'WhatsApp Web vraagt toegang tot je microfoon of camera.',
        detail: 'WhatsApp Web requests access to your microphone or camera.'
      });
      const granted = result.response === 1 && trustedContents(wc) && !runtime.isLocked();
      if (!granted) { callback(false); return; }
      const next = new Set([...mediaGrants, ...types]);
      const saved = savePreferences(fallback, next);
      if (saved) {
        mediaGrants.clear();
        for (const type of next) mediaGrants.add(type);
        makeMenu();
      }
      callback(saved);
    } catch { callback(false); }
  });

  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    title: 'AWhatsapp', width: 1180, height: 800, minWidth: 420, minHeight: 450,
    ...visibleBounds(behavior.bounds,screen.getAllDisplays().map(d=>d.workArea)),
    icon, show: false, skipTaskbar: false, autoHideMenuBar: true, backgroundColor: '#111b21',
    webPreferences: {
      session: ses, preload: path.join(__dirname, 'notification-preload.cjs'), contextIsolation: true, nodeIntegration: false,
      sandbox: true, webSecurity: true, allowRunningInsecureContent: false,
      spellcheck: true, backgroundThrottling: true, webviewTag: false
    }
  });
  createTray();
  watchWindowVisibility(win,makeMenu);
  if(behavior.pin)runtime.startLocked();
  else if (behavior.startMinimized) {
    // showInactive is not supported on native Wayland. Never force an X11 backend.
    if(desktop==='wayland')win.show();else win.showInactive();
    win.minimize();
  } else {
    if(behavior.maximized)win.maximize();
    win.show();
  }
  win.on('move',scheduleGeometry);win.on('resize',scheduleGeometry);
  win.on('maximize',scheduleGeometry);win.on('unmaximize',scheduleGeometry);
  win.on('focus',applyPrivacy);win.on('blur',applyPrivacy);
  win.webContents.setZoomFactor(behavior.zoom);
  win.webContents.on('zoom-changed',(_event,direction)=>setZoom(behavior.zoom+(direction==='in'?0.1:-0.1)));
  win.on('close', event => {
    persistGeometry();
    if (shouldHideOnClose(behavior, !!(tray && !tray.isDestroyed()), quitting, resetting)) {
      event.preventDefault();
      hideWindowToTray(win);
    }
  });
  const wc = win.webContents;
  quickReplies=createQuickReplies({contents:wc,icon,t:localized,language:()=>languageFor(app.getPreferredSystemLanguages(),app.getLocale()),trusted:isTrusted,showMain,
    state:()=>({enabled:behavior.quickReply,dnd:behavior.dnd,privacy:behavior.privacy,locked:runtime.isLocked(),call:callWindows.size>0})});
  installRecovery(wc);
  // Retain window-local shortcuts without exposing a second menu bar.
  wc.on('before-input-event',(event,input)=>{
    const action=windowShortcut(input,!!runtime?.isLocked());
    if(!action)return;
    event.preventDefault();
    switch(action){
      case 'settings': runtime?.openPanel(); break;
      case 'reload': reloadMain(); break;
      case 'zoomReset': setZoom(1); break;
      case 'zoomIn': setZoom(behavior.zoom+0.1); break;
      case 'zoomOut': setZoom(behavior.zoom-0.1); break;
      case 'fullscreen': if(!win.isDestroyed())win.setFullScreen(!win.isFullScreen()); break;
      case 'quit': app.quit(); break;
    }
  });
  let lastActivation = -Infinity;
  const activateFromWebNotice = event => {
    if (!notificationActivationAllowed(event, wc, isTrusted)) return;
    const now = Date.now();
    if (now - lastActivation < 300) return;
    lastActivation = now;
    showMain();
  };
  ipcMain.on('awhatsapp:notification-activate', activateFromWebNotice);
  win.once('closed', () => ipcMain.removeListener('awhatsapp:notification-activate', activateFromWebNotice));
  installNavigationGuards(wc);
  win.on('page-title-updated', (event, title) => {
    event.preventDefault();
    onPageTitle(title); // preventDefault keeps the existing fixed title.
  });
  wc.on('did-start-navigation', (_event, _url, isInPlace, isMainFrame) => {
    // Electron 45 passes navigation details in the event; keep compatibility with older positional args.
    const details = _event;
    if ((details.isMainFrame ?? isMainFrame) && !(details.isSameDocument ?? isInPlace)) {quickReplies?.clear();privacyKey=null;resetUnread();}
  });
  wc.on('did-navigate', (_event,url,httpResponseCode)=>{
    if(isTrusted(url)&&httpResponseCode>=200&&httpResponseCode<400)recovery.success();
  });
  wc.on('did-finish-load', () => { wc.setZoomFactor(behavior.zoom);onPageTitle(wc.getTitle());applyPrivacy(); });
  wc.on('render-process-gone', () => { quickReplies?.clear();recovery.error();resetUnread(); });
  win.on('closed', () => {
    recovery?.stop();removePowerListeners?.();
    for (const child of callWindows) if (!child.isDestroyed()) child.destroy();
    resetUnread();
    if (badgeTestTimer) { clearTimeout(badgeTestTimer); badgeTestTimer = null; updateBadge(true); }
  });
  wc.on('did-fail-load', async (_event, code, _description, url, isMainFrame) => {
    if (!isMainFrame || code === -3 || !isTrusted(url) || quitting || resetting) return;
    if(recoverableNavigation(code,url,isMainFrame)&&recovery.fail(code))return; // retry only known transient main-frame network failures.
    recovery.error();
    if(loadingError || runtime?.isLocked())return;
    loadingError = true;
    try {
      const result = await dialog.showMessageBox(win, {
        type: 'warning', title: 'AWhatsapp', message: 'WhatsApp Web kon niet worden geladen.',
        detail: 'Check your connection and try again.',
        buttons: ['Opnieuw / Retry', 'Sluiten / Close'], cancelId: 1
      });
      loadingError = false;
      if (result.response === 0 && !quitting) reloadMain();
      else app.quit();
    } finally { loadingError = false; }
  });
  // The remote page's sandboxed bridge is restricted to notification activation and opt-in eligible notices; reply submission belongs only to the local reply window.
  makeMenu();
  win.setMenu(null);
  const initial=await navigateHome();
  if(!initial.stale){
    if(initial.ok)recovery.success();
    else if(transientFailure(initial.error))recovery.fail(initial.error);
    else if(initial.error?.errno!==-3)recovery.error();
  }
  if(behavior.checkUpdates)updateTimer=setTimeout(()=>{if(behavior.checkUpdates&&!runtime.isLocked())runtime.checkUpdate(false);},15000);
}

let resetConfirmation = false;
async function resetSession(parent, stillAuthorized = () => true) {
  if (!win || win.isDestroyed() || resetting || resetConfirmation || runtime?.isLocked()) return {ok:false};
  resetConfirmation = true;
  let result;
  try { result = await dialog.showMessageBox(parent, {
    type: 'warning', title: 'AWhatsapp',
    message: localized('Lokale aanmeldsessie wissen?','Clear local login session?'),
    detail: localized('Je moet WhatsApp daarna opnieuw koppelen.','You will need to link WhatsApp again.'),
    buttons: [localized('Annuleren','Cancel'), localized('Wissen','Clear')], defaultId: 0, cancelId: 0
  }); } finally { resetConfirmation = false; }
  if (result.response !== 1 || !stillAuthorized() || runtime?.isLocked() || !win || win.isDestroyed()) return {ok:false};
  resetting = true;
  recovery?.stop();
  try {
    // Destroy the active page before clearing storage, to stop it recreating cookies/local data.
    const ses = win.webContents.session;
    win.destroy();
    await ses.clearStorageData();
    await ses.clearCache();
    savePreferences(false, new Set());
    app.relaunch();
    app.exit(0);
    return {ok:true};
  } catch {
    dialog.showErrorBox('AWhatsapp', 'De sessie kon niet worden gewist. Probeer opnieuw.');
    app.quit();
    return {ok:false};
  } finally { resetting = false; }
}
