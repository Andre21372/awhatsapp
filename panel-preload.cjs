'use strict';
const {contextBridge,ipcRenderer}=require('electron');
// This preload is used ONLY by the separate, local, sandboxed application panel.
contextBridge.exposeInMainWorld('awhatsappPanel', {
  read:()=>ipcRenderer.invoke('awhatsapp:panel-read'),
  action:(name,value)=>ipcRenderer.invoke('awhatsapp:panel-action',name,value)
});
