// Minimale Brücke: Laden/Speichern des App-Zustands als JSON-Datei.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('klsStorage', {
  load: () => ipcRenderer.sendSync('kls:load'),
  save: (json) => ipcRenderer.sendSync('kls:save', json),
});
