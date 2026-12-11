// Minimale Brücke zwischen Oberfläche und Hauptprozess.
const { contextBridge, ipcRenderer } = require('electron');

// Laden/Speichern des App-Zustands als JSON-Datei.
contextBridge.exposeInMainWorld('klsStorage', {
  load: () => ipcRenderer.sendSync('kls:load'),
  save: (json) => ipcRenderer.sendSync('kls:save', json),
});

// WLED-Geräte (ESP32): suchen, einrichten, live senden.
contextBridge.exposeInMainWorld('klsWled', {
  discover: () => ipcRenderer.invoke('wled:discover'),
  info: (host) => ipcRenderer.invoke('wled:info', host),
  configure: (host, opts) => ipcRenderer.invoke('wled:configure', host, opts),
  send: (host, rgb) => ipcRenderer.send('wled:send', host, rgb),
});
