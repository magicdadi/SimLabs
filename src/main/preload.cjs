const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('simlabs',Object.freeze({
  windowsToolbar: process.platform === 'win32',
  invoke:(action,payload)=>ipcRenderer.invoke('simlabs:invoke',action,payload),
  subscribe:(callback)=>{const listener=()=>callback();ipcRenderer.on('simlabs:changed',listener);return()=>ipcRenderer.removeListener('simlabs:changed',listener);}
}));
