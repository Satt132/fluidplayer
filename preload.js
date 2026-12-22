const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('fpApp', {
  minimize: () => ipcRenderer.send('fp:min'),
  close: () => ipcRenderer.send('fp:close'),
  getSize: () => ipcRenderer.invoke('fp:getSize'),
  setSize: (v) => ipcRenderer.send('fp:setSize', v),
  toggleFull: () => ipcRenderer.send('fp:toggleFull'),
  onSize: (cb) => ipcRenderer.on('fp:size', (e, v) => cb(v)),
});
