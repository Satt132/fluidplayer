const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('fpApp', {
  minimize: () => ipcRenderer.send('fp:min'),
  close: () => ipcRenderer.send('fp:close'),
});
