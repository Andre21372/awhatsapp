'use strict';
const {contextBridge,ipcRenderer}=require('electron');
// This preload is used ONLY by the separate, local, sandboxed application panel.
contextBridge.exposeInMainWorld('awhatsappPanel', {
  read:()=>ipcRenderer.invoke('awhatsapp:panel-read'),
  action:(name,value)=>ipcRenderer.invoke('awhatsapp:panel-action',name,value),
  onConnection:callback=>{
    const listener=(_event,value)=>callback(value);
    ipcRenderer.on('awhatsapp:connection-changed',listener);
    return ()=>ipcRenderer.removeListener('awhatsapp:connection-changed',listener);
  },
  onDownloads:callback=>{
    const listener=(_event,update)=>callback(update);
    ipcRenderer.on('awhatsapp:downloads-changed',listener);
    return ()=>ipcRenderer.removeListener('awhatsapp:downloads-changed',listener);
  }
});
