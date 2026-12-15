const { contextBridge, ipcRenderer } = require('electron');
const info = ipcRenderer.sendSync('get-info');
contextBridge.exposeInMainWorld('desktop', {
  mode: info.mode,
  packaged: info.packaged,
  autostart: info.autostart,
  setMode: m => ipcRenderer.send('set-mode', m),
  setInteractive: v => ipcRenderer.send('set-interactive', v),
  toggleFullscreen: () => ipcRenderer.send('toggle-fullscreen'),
  setAutostart: v => ipcRenderer.send('set-autostart', v),
  quit: () => ipcRenderer.send('quit'),
  displays: () => ipcRenderer.sendSync('get-displays'),
  setDisplay: id => ipcRenderer.send('set-display', id),
  onToggleSettings: cb => ipcRenderer.on('toggle-settings', () => cb()),
  onFullscreen: cb => ipcRenderer.on('fullscreen', (e, v) => cb(v))
});
