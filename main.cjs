'use strict';

const { app, BrowserWindow, Menu, dialog, session, shell } = require('electron');
const path = require('node:path');
const { HOME, isTrusted, isExternal, isPermissionAllowed, browserUserAgent } = require('./policy.cjs');

app.setName('AWhatsapp');
app.setDesktopName('awhatsapp.desktop');
let win;
let quitting = false;
let resetting = false;
let loadingError = false;
const icon = path.join(__dirname, 'icon.png');
const lock = app.requestSingleInstanceLock();

if (!lock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
  app.on('before-quit', () => { quitting = true; });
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

function makeMenu() {
  const nl = app.getLocale().startsWith('nl');
  const label = (n, e) => nl ? n : e;
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'AWhatsapp', submenu: [
      { label: label('Opnieuw laden', 'Reload'), accelerator: 'Ctrl+R', click: () => win?.loadURL(HOME).catch(() => {}) },
      { label: label('Aanmeldsessie wissen…', 'Clear login session…'), click: resetSession },
      { type: 'separator' }, { role: 'quit', label: label('Afsluiten', 'Quit') }
    ] },
    { label: label('Bewerken', 'Edit'), submenu: [
      { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
      { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }
    ] },
    { label: label('Beeld', 'View'), submenu: [
      { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }
    ] },
    { label: label('Help', 'Help'), submenu: [
      { label: label('WhatsApp Helpcentrum', 'WhatsApp Help Center'), click: () => external('https://faq.whatsapp.com/') },
      { label: label('Over AWhatsapp', 'About AWhatsapp'), click: () => dialog.showMessageBox(win, {
        type: 'info', title: 'AWhatsapp',
        message: 'AWhatsapp ' + app.getVersion(),
        detail: label('Onofficiële Linux-app voor WhatsApp Web. Niet verbonden aan WhatsApp of Meta.',
          'Unofficial Linux app for WhatsApp Web. Not affiliated with WhatsApp or Meta.')
      }) }
    ] }
  ]));
}

async function start() {
  const ses = session.fromPartition('persist:awhatsapp');
  ses.setUserAgent(browserUserAgent(ses.getUserAgent()));
  const mediaGrants = new Set();
  ses.setPermissionCheckHandler((_wc, permission, origin, details) => {
    if (permission === 'media') {
      return !!_wc && isTrusted(_wc.getURL()) && isTrusted(origin) &&
        mediaGrants.has(details?.mediaType);
    }
    return isPermissionAllowed(permission, origin);
  });
  ses.setPermissionRequestHandler(async (wc, permission, callback, details) => {
    const origin = details.requestingUrl || wc.getURL();
    if (!isTrusted(wc.getURL()) || !isPermissionAllowed(permission, origin, details.mediaTypes || [])) {
      callback(false);
      return;
    }
    if (permission !== 'media') { callback(true); return; }
    try {
      const result = await dialog.showMessageBox(win, {
        type: 'question', buttons: ['Niet toestaan / Deny', 'Toestaan / Allow'],
        defaultId: 0, cancelId: 0, title: 'AWhatsapp',
        message: 'WhatsApp Web vraagt toegang tot je microfoon of camera.',
        detail: 'WhatsApp Web requests access to your microphone or camera.'
      });
      const allowed = result.response === 1 && !wc.isDestroyed() && isTrusted(wc.getURL());
      if (allowed) for (const type of details.mediaTypes || []) mediaGrants.add(type);
      callback(allowed);
    } catch { callback(false); }
  });

  win = new BrowserWindow({
    title: 'AWhatsapp', width: 1180, height: 800, minWidth: 420, minHeight: 450,
    icon, autoHideMenuBar: true, backgroundColor: '#111b21',
    webPreferences: {
      session: ses, contextIsolation: true, nodeIntegration: false,
      sandbox: true, webSecurity: true, allowRunningInsecureContent: false,
      spellcheck: true, webviewTag: false
    }
  });
  const wc = win.webContents;
  const guard = (event, url) => {
    const target = typeof url === 'string' ? url : url?.url;
    if (!isTrusted(target)) { event.preventDefault(); external(target); }
  };
  wc.on('will-navigate', guard);
  wc.on('will-redirect', (event, url, _inPlace, isMainFrame) => {
    if (isMainFrame !== false) guard(event, url);
  });
  wc.setWindowOpenHandler(({ url }) => {
    external(url);
    return { action: 'deny' };
  });
  wc.on('page-title-updated', event => { event.preventDefault(); win.setTitle('AWhatsapp'); });
  wc.on('did-fail-load', async (_event, code, _description, url, isMainFrame) => {
    if (!isMainFrame || code === -3 || !isTrusted(url) || quitting || resetting || loadingError) return;
    loadingError = true;
    try {
      const result = await dialog.showMessageBox(win, {
        type: 'warning', title: 'AWhatsapp', message: 'WhatsApp Web kon niet worden geladen.',
        detail: 'Check your connection and try again.',
        buttons: ['Opnieuw / Retry', 'Sluiten / Close'], cancelId: 1
      });
      loadingError = false;
      if (result.response === 0 && !quitting) win.loadURL(HOME).catch(() => {});
      else app.quit();
    } finally { loadingError = false; }
  });
  // The remote page has no preload or Node bridge. Native downloads use Electron's defaults.
  makeMenu();
  await win.loadURL(HOME).catch(() => {});
}

async function resetSession() {
  if (!win || win.isDestroyed() || resetting) return;
  const result = await dialog.showMessageBox(win, {
    type: 'warning', title: 'AWhatsapp',
    message: 'Aanmeldsessie wissen / Clear login session?',
    detail: 'Je moet WhatsApp daarna opnieuw koppelen. You will need to link WhatsApp again.',
    buttons: ['Annuleren / Cancel', 'Wissen / Clear'], defaultId: 0, cancelId: 0
  });
  if (result.response !== 1) return;
  resetting = true;
  try {
    // Destroy the active page before clearing storage, to stop it recreating cookies/local data.
    const ses = win.webContents.session;
    win.destroy();
    await ses.clearStorageData();
    await ses.clearCache();
    app.relaunch();
    app.exit(0);
  } catch {
    dialog.showErrorBox('AWhatsapp', 'De sessie kon niet worden gewist. Probeer opnieuw.');
    app.quit();
  } finally { resetting = false; }
}
