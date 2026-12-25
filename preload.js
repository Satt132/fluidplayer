const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('fpApp', {
  minimize: () => ipcRenderer.send('fp:min'),
  close: () => ipcRenderer.send('fp:close'),
  getSize: () => ipcRenderer.invoke('fp:getSize'),
  setSize: (v) => ipcRenderer.send('fp:setSize', v),
  toggleFull: () => ipcRenderer.send('fp:toggleFull'),
  getSafe: () => ipcRenderer.invoke('fp:getSafe'),
  setSafe: (on) => ipcRenderer.send('fp:setSafe', !!on),
  cutoutRelease: () => ipcRenderer.send('fp:cutoutRelease'),
  discordCfg: (c) => ipcRenderer.send('fp:discordCfg', c),
  discord: (p) => ipcRenderer.send('fp:discord', p),
  onDiscord: (cb) => ipcRenderer.on('fp:discord', (e, v) => cb(v)),
  cutoutStatus: () => ipcRenderer.invoke('fp:cutoutStatus'),
  cutout: (f32) => ipcRenderer.invoke('fp:cutout', f32),
  onSize: (cb) => ipcRenderer.on('fp:size', (e, v) => cb(v)),
});
