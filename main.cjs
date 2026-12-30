'use strict';

const { app, BrowserWindow, Menu, dialog, session, shell, Notification, Tray, nativeImage, nativeTheme } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { autostartPath, status, setAutostart, behaviorFrom, shouldHideOnClose } = require('./startup.cjs');
const { languageFor, translator } = require('./locale.cjs');
const { iconName, watchTrayTheme } = require('./tray-theme.cjs');
const { unreadTransition } = require('./notifications.cjs');
const { HOME, isTrusted, isExternal, isPermissionAllowed, mediaCheckAllowed, canOpenChild, browserUserAgent } = require('./policy.cjs');

app.setName('AWhatsapp');
app.setDesktopName('awhatsapp.desktop');
let win;
let tray;
let stopTrayTheme;
let behavior = behaviorFrom();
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

function updateBadge(force = false) {
  if (!badgeTestTimer || force) {
    try { return app.setBadgeCount(unreadCount || 0); } catch { return false; }
  }
  return true;
}

function resetUnread() {
  unreadCount = null;
  warmUntil = Date.now() + 20000;
  unreadNotice?.close();
  unreadNotice = null;
  updateBadge();
}

function loadPreferences() {
  settingsPath = path.join(app.getPath('userData'), 'notification-preferences.json');
  try {
    const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    fallback = settings.fallback === true;
    behavior = behaviorFrom(settings);
    for (const type of ['audio', 'video']) if (Array.isArray(settings.media) && settings.media.includes(type)) mediaGrants.add(type);
  } catch { fallback = false; }
}

function savePreferences(value = fallback, grants = mediaGrants, nextBehavior = behavior) {
  // Save local app preferences; never store message content or unread counts.
  try {
    const temporary = settingsPath + '.tmp';
    fs.writeFileSync(temporary, JSON.stringify({ fallback: value, media: [...grants], ...nextBehavior }) + '\n', { mode: 0o600 });
    fs.renameSync(temporary, settingsPath);
    fallback = value;
    behavior = nextBehavior;
    if (!fallback) unreadNotice?.close();
    return true;
  } catch {
    dialog.showErrorBox('AWhatsapp', 'Instellingen konden niet worden opgeslagen. / Could not save preferences.');
    return false;
  }
}

function showNotification(body, onFailure) {
  if (!Notification.isSupported()) {
    onFailure?.('Native notifications are not supported on this desktop.');
    return null;
  }
  const notice = new Notification({ title: 'AWhatsapp', body, icon });
  activeNotifications.add(notice);
  const remove = () => activeNotifications.delete(notice);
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
    focused: win.isFocused(), warmingUp: Date.now() < warmUntil, fallback
  });
  unreadCount = next.count;
  if (next.changed) updateBadge();
  if (next.count === 0) { unreadNotice?.close(); unreadNotice = null; }
  if (next.notify) {
    unreadNotice?.close();
    const nl = app.getLocale().startsWith('nl');
    unreadNotice = showNotification(nl
      ? 'Nieuwe activiteit in ongelezen WhatsApp-gesprekken.'
      : 'New activity in unread WhatsApp chats.');
  }
}

function testBadge() {
  if (badgeTestTimer) clearTimeout(badgeTestTimer);
  let ok = false;
  try { ok = app.setBadgeCount(3); } catch {}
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
    stopTrayTheme?.();
    if (tray && !tray.isDestroyed()) tray.destroy();
  });
  app.on('before-quit', () => {
    quitting = true;
    if (badgeTestTimer) clearTimeout(badgeTestTimer);
    unreadCount = null;
    updateBadge(true);
    for (const notice of activeNotifications) notice.close();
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
    if (!canOpenChild(wc.getURL(), url)) {
      external(url);
      return { action: 'deny' };
    }
    return { action: 'allow', overrideBrowserWindowOptions: {
      title: 'AWhatsapp', icon, autoHideMenuBar: true,
      webPreferences: { session: wc.session, contextIsolation: true, sandbox: true,
        nodeIntegration: false, nodeIntegrationInSubFrames: false,
        webSecurity: true, allowRunningInsecureContent: false, webviewTag: false }
    } };
  });
  wc.on('did-create-window', (child, details) => {
    callWindows.add(child);
    child.on('closed', () => callWindows.delete(child));
    const contents = child.webContents;
    if (details.url === 'about:blank') trustedChildren.add(contents);
    installNavigationGuards(contents, details.url === 'about:blank');
  });
}

function showMain() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function trayImage(name) {
  const themed = nativeImage.createFromPath(path.join(__dirname, name));
  return (themed.isEmpty() ? nativeImage.createFromPath(icon) : themed).resize({ width: 32, height: 32 });
}

function createTray() {
  try {
    tray = new Tray(trayImage(iconName(nativeTheme.shouldUseDarkColors)));
    stopTrayTheme = watchTrayTheme(nativeTheme, name => {
      if (!tray || tray.isDestroyed()) return;
      try { tray.setImage(trayImage(name)); }
      catch (error) { console.warn('AWhatsapp: tray theme update failed:', error.message); }
    });
    tray.setToolTip('AWhatsapp');
    tray.on('click', showMain);
  } catch (error) {
    console.warn('AWhatsapp: system tray unavailable:', error.message);
    stopTrayTheme?.();
    if (tray && !tray.isDestroyed()) tray.destroy();
    tray = null;
  }
}

function makeMenu() {
  const language = languageFor(app.getPreferredSystemLanguages(), app.getLocale());
  const label = translator(language);
  let startupStatus = 'foreign';
  try { startupStatus = status(autostartPath()); } catch {}
  const startupItems = [
    { type: 'checkbox', label: label('Starten met systeemstart', 'Start on system startup'),
      checked: startupStatus === 'enabled', enabled: app.isPackaged && startupStatus !== 'foreign',
      click: item => {
        try {
          setAutostart(autostartPath(), item.checked, process.env.APPIMAGE || process.execPath);
        } catch (error) {
          showMain();
          dialog.showErrorBox('AWhatsapp', label('Automatisch starten kon niet worden ingesteld: ', 'Could not configure startup: ') + error.message);
        } finally { makeMenu(); }
      }
    },
    ...[['startMinimized', 'Geminimaliseerd starten', 'Start minimized'],
        ['closeToTray', 'Sluiten naar systeemvak', 'Close to system tray']].map(([key, n, e]) => ({
      type: 'checkbox', label: label(n, e), checked: behavior[key],
      enabled: key !== 'closeToTray' || !!(tray && !tray.isDestroyed()),
      click: item => { savePreferences(fallback, mediaGrants, { ...behavior, [key]: item.checked }); makeMenu(); }
    }))
  ];
  const template = [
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
    { label: label('⚙ Instellingen', '⚙ Settings'), submenu: [
      ...startupItems, { type: 'separator' },
      { label: label('Toestemmingen', 'Permissions'), submenu: [
        ...[['audio', 'Microfoon toestaan', 'Allow microphone'], ['video', 'Camera toestaan', 'Allow camera']].map(([type, nlLabel, enLabel]) => ({
          type: 'checkbox', checked: mediaGrants.has(type), label: label(nlLabel, enLabel),
          click: async item => {
            if (item.checked) {
              showMain();
              const answer = await dialog.showMessageBox(win, {
                type: 'question', title: 'AWhatsapp',
                message: label(nlLabel, enLabel) + '?',
                detail: label('Alleen web.whatsapp.com krijgt deze toestemming. Je kunt dit later weer uitzetten.',
                  'Only web.whatsapp.com receives this permission. You can revoke it later.'),
                buttons: [label('Annuleren', 'Cancel'), label('Toestaan', 'Allow')], defaultId: 0, cancelId: 0
              });
              if (answer.response !== 1) { makeMenu(); return; }
            }
            setMediaGrant(type, item.checked);
            makeMenu();
          }
        })),
        { type: 'separator' },
        { label: label('WhatsApp opnieuw laden', 'Reload WhatsApp'), click: () => win?.loadURL(HOME).catch(() => {}) }
      ] },
      { label: label('Meldingen', 'Notifications'), submenu: [
        { label: label('Test desktopmelding', 'Test desktop notification'), click: () => {
          testNotice?.close();
          testNotice = showNotification(label('Dit is een testmelding van AWhatsapp.', 'This is an AWhatsapp test notification.'), error =>
            dialog.showMessageBox(win, { type: 'warning', message: label('Desktopmelding mislukt', 'Desktop notification failed'), detail: error }));
        } },
        { label: label('Test taakbalkteller (10 seconden)', 'Test taskbar badge (10 seconds)'), click: testBadge },
        { type: 'separator' },
        { type: 'checkbox', checked: fallback,
          label: label('Extra meldingen bij ongelezen gesprekken', 'Extra notifications for unread chats'),
          click: async item => {
            if (item.checked) {
              showMain();
              const result = await dialog.showMessageBox(win, {
                type: 'info',
                title: 'AWhatsapp',
                message: label('Extra meldingen inschakelen?', 'Enable extra notifications?'),
                detail: label('Gebruik dit als WhatsApp Web geen desktopmeldingen toont. Je krijgt alleen een algemene melding wanneer het aantal ongelezen gesprekken stijgt terwijl AWhatsapp niet actief is. Dit kan dubbele meldingen geven en volgt niet altijd gedempte gesprekken. Zet dit uit als je de normale meldingen gebruikt.',
                'Use this when WhatsApp Web notifications do not appear. A generic notification is displayed only when the unread chat counter increases while AWhatsapp is unfocused. It may duplicate Web notifications and may not respect muted chats. Turn off when normal notifications work.'),
                buttons: [label('Annuleren', 'Cancel'), label('Inschakelen', 'Enable')], defaultId: 0, cancelId: 0
              });
              if (result.response !== 1) { makeMenu(); return; }
            }
            savePreferences(item.checked);
            makeMenu();
          }
        }
      ] },
    ] },
    { label: label('Help', 'Help'), submenu: [
      { label: label('WhatsApp Helpcentrum', 'WhatsApp Help Center'), click: () => external('https://faq.whatsapp.com/') },
      { label: label('Info over AWhatsapp', 'About AWhatsapp'), click: () => dialog.showMessageBox({
        type: 'info', title: 'AWhatsapp',
        message: 'AWhatsapp',
        icon: nativeImage.createFromPath(icon),
        detail: label('Versie', 'Version') + ': ' + app.getVersion() + '\n' +
          label('Ontwikkelaar', 'Developer') + ': André Scheermeijer\n\n' +
          label('Onofficiële Linux-app voor WhatsApp Web. Niet verbonden aan WhatsApp of Meta.',
          'Unofficial Linux app for WhatsApp Web. Not affiliated with WhatsApp or Meta.')
      }) }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  if (win && !win.isDestroyed()) win.setMenuBarVisibility(false);
  if (tray && !tray.isDestroyed()) {
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: label('AWhatsapp openen', 'Open AWhatsapp'), click: showMain },
      { type: 'separator' },
      { ...template[3], label: label('Instellingen', 'Settings') },
      { label: label('Opnieuw laden', 'Reload'), click: () => { showMain(); win?.loadURL(HOME).catch(() => {}); } },
      { label: label('Aanmeldsessie wissen…', 'Clear login session…'), click: () => { showMain(); resetSession(); } },
      template[4].submenu[0],
      { type: 'separator' },
      { label: label('AWhatsapp afsluiten', 'Quit AWhatsapp'), click: () => app.quit() },
      template[4].submenu[1]
    ]));
  }
}

async function start() {
  loadPreferences();
  resetUnread();
  const ses = session.fromPartition('persist:awhatsapp');
  ses.setUserAgent(browserUserAgent(ses.getUserAgent()));
  ses.setPermissionCheckHandler((wc, permission, origin, details) => {
    if (permission === 'media') {
      return trustedContents(wc) && mediaCheckAllowed(mediaGrants, origin, details?.mediaType);
    }
    return isPermissionAllowed(permission, origin);
  });
  ses.setPermissionRequestHandler(async (wc, permission, callback, details) => {
    const origin = details?.requestingUrl || wc?.getURL();
    const types = details?.mediaTypes || [];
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
      const granted = result.response === 1 && trustedContents(wc);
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

  win = new BrowserWindow({
    title: 'AWhatsapp', width: 1180, height: 800, minWidth: 420, minHeight: 450,
    icon, show: false, autoHideMenuBar: true, backgroundColor: '#111b21',
    webPreferences: {
      session: ses, contextIsolation: true, nodeIntegration: false,
      sandbox: true, webSecurity: true, allowRunningInsecureContent: false,
      spellcheck: true, webviewTag: false
    }
  });
  if (behavior.startMinimized) {
    win.showInactive();
    win.minimize();
  } else win.show();
  createTray();
  win.on('close', event => {
    if (shouldHideOnClose(behavior, !!(tray && !tray.isDestroyed()), quitting, resetting)) {
      event.preventDefault();
      win.hide();
    }
  });
  const wc = win.webContents;
  installNavigationGuards(wc);
  win.on('page-title-updated', (event, title) => {
    event.preventDefault();
    onPageTitle(title);
    win.setTitle('AWhatsapp');
  });
  wc.on('did-start-navigation', (_event, _url, isInPlace, isMainFrame) => {
    // Electron 45 passes navigation details in the event; keep compatibility with older positional args.
    const details = _event;
    if ((details.isMainFrame ?? isMainFrame) && !(details.isSameDocument ?? isInPlace)) resetUnread();
  });
  wc.on('did-finish-load', () => onPageTitle(wc.getTitle()));
  wc.on('render-process-gone', resetUnread);
  win.on('closed', () => {
    for (const child of callWindows) if (!child.isDestroyed()) child.destroy();
    resetUnread();
    if (badgeTestTimer) { clearTimeout(badgeTestTimer); badgeTestTimer = null; updateBadge(true); }
  });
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
  win.setMenuBarVisibility(false);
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
    savePreferences(false, new Set());
    app.relaunch();
    app.exit(0);
  } catch {
    dialog.showErrorBox('AWhatsapp', 'De sessie kon niet worden gewist. Probeer opnieuw.');
    app.quit();
  } finally { resetting = false; }
}
