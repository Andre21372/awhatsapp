'use strict';
// Trusted top-level WhatsApp Web only. Keep the browser's real Notification
// objects and all existing web click handlers. No message content is bridged.
const { contextBridge, ipcRenderer } = require('electron');
if (process.isMainFrame && location.origin === 'https://web.whatsapp.com') {
  try {
    const token = [...crypto.getRandomValues(new Uint32Array(4))].join(':');
    contextBridge.exposeInMainWorld('awhatsappNotificationActivation', key => {
      if (key === token) ipcRenderer.send('awhatsapp:notification-activate');
    });
    contextBridge.executeInMainWorld({
      args: [token],
      func: key => {
        const Native = window.Notification;
        if (typeof Native !== 'function') return;
        const activate = window.awhatsappNotificationActivation;
        const addListener = EventTarget.prototype.addEventListener;
        window.Notification = new Proxy(Native, {
          construct(target, args, newTarget) {
            const notification = Reflect.construct(target, args, newTarget);
            addListener.call(notification, 'click', event => {
              if (event.isTrusted) activate(key);
            });
            return notification;
          }
        });
      }
    });
  } catch {
    // A bridge failure must never prevent WhatsApp from loading.
  }
}
