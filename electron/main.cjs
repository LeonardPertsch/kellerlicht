// Electron-Hauptprozess: ein Fenster, Speichern der Szenen als JSON im userData-Ordner.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const arg = (name) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
};
const devUrl = arg('dev-url');
const screenshotPath = arg('screenshot');

// Fester Datenordner „Kellerlicht“, unabhängig davon, wie die App gestartet wird.
app.setName('Kellerlicht');
// --profile=name nutzt einen getrennten Datenordner (z. B. für Screenshots oder Tests).
const profile = arg('profile');
app.setPath('userData', path.join(app.getPath('appData'), profile ? `Kellerlicht-${profile}` : 'Kellerlicht'));

// Chromium drosselt verdeckte/minimierte Fenster sonst stark (Zeitgeber bis 1×/Minute).
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

const storeFile = () => path.join(app.getPath('userData'), 'kellerlicht.json');

/** Einmalig: Speicherstand aus dem alten Ordner „Keller Light Studio“ übernehmen. */
function migrateOldStore() {
  const target = storeFile();
  const old = path.join(app.getPath('appData'), 'Keller Light Studio', 'keller-light-studio.json');
  if (profile || fs.existsSync(target) || !fs.existsSync(old)) return;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(old, target);
}

// ---------- WLED (ESP32) ----------
const wled = require('./wled.cjs');
let sender = null;

ipcMain.handle('wled:discover', async () => {
  const found = await wled.discover(2500);
  const infos = await Promise.all(found.map((d) => wled.getInfo(d.host).catch(() => ({ host: d.host, name: d.name, error: true }))));
  return infos;
});
ipcMain.handle('wled:info', (_e, host) => wled.getInfo(host));
ipcMain.handle('wled:configure', async (_e, host, opts) => {
  // Während der ESP seinen LED-Ausgang neu aufbaut, keine Live-Bilder schicken.
  if (!sender) sender = wled.createSender();
  sender.pause(host, 30000);
  try {
    return await wled.configure(host, opts);
  } finally {
    sender.resume(host);
  }
});
ipcMain.on('wled:send', (_e, host, rgb) => {
  if (!sender) sender = wled.createSender();
  sender.send(host, rgb instanceof Uint8Array ? rgb : new Uint8Array(rgb));
});

ipcMain.on('kls:load', (event) => {
  try {
    event.returnValue = fs.readFileSync(storeFile(), 'utf8');
  } catch {
    event.returnValue = null;
  }
});

ipcMain.on('kls:save', (event, json) => {
  try {
    const file = storeFile();
    const tmp = `${file}.tmp`;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(tmp, String(json), 'utf8');
    fs.renameSync(tmp, file);
    event.returnValue = true;
  } catch (err) {
    console.error('Speichern fehlgeschlagen', err);
    event.returnValue = false;
  }
});

const devIcon = path.join(__dirname, '..', 'build', 'icon.png');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1100,
    minHeight: 680,
    backgroundColor: '#0a0a0c',
    // Fenster-Icon für Windows/Linux im Entwicklungsmodus (die gebaute App hat das Icon eingebaut).
    icon: fs.existsSync(devIcon) ? devIcon : undefined,
    title: 'Kellerlicht',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Lichter und Fernbedienung müssen weiterlaufen, auch wenn das Fenster hinter der DJ-Software
      // liegt oder minimiert ist – keine Drosselung von Zeitgebern und Animationen im Hintergrund.
      backgroundThrottling: false,
    },
  });

  // Kein Pinch-Zoom der ganzen Oberfläche bei Touch-Bedienung.
  win.webContents.on('did-finish-load', () => {
    win.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
  });
  win.once('ready-to-show', () => win.show());

  if (devUrl) win.loadURL(devUrl);
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  if (screenshotPath) {
    // Rauchtest: nach dem Start ein Bild der Oberfläche speichern und beenden.
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        const img = await win.webContents.capturePage();
        fs.writeFileSync(path.resolve(screenshotPath), img.toPNG());
        console.log(`Screenshot gespeichert: ${path.resolve(screenshotPath)}`);
        app.quit();
      }, 3500);
    });
  }
}

app.whenReady().then(() => {
  migrateOldStore();
  createWindow();
});
app.on('window-all-closed', () => app.quit());
