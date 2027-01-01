'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('awhatsappReply',{
  read:()=>ipcRenderer.invoke('awhatsapp:reply-read'),
  submit:text=>ipcRenderer.invoke('awhatsapp:reply-submit',text),
  open:()=>ipcRenderer.invoke('awhatsapp:reply-open'),
  cancel:()=>ipcRenderer.invoke('awhatsapp:reply-cancel')
});
