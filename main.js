const { app, BrowserWindow, globalShortcut, ipcMain, screen, Menu, Tray, nativeImage, dialog, session, desktopCapturer } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const HOST = '127.0.0.1', PORT = 8888;
const LOGIN_ARGS = ['--hidden'];
let win = null, tray = null, quitting = false;
let hiddenStart = process.argv.includes('--hidden');   // arrancó con Windows: solo la bandeja
let state = { mode: 'window' };
const stateFile = () => path.join(app.getPath('userData'), 'state.json');
const saveState = () => { try { fs.writeFileSync(stateFile(), JSON.stringify(state)); } catch {} };

// Servidor local mínimo: Spotify necesita que la app tenga una dirección http://127.0.0.1:8888/
function startServer() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const u = req.url.split('?')[0];
      if (u === '/' || u === '/index.html') {
        fs.readFile(path.join(__dirname, 'index.html'), (err, data) => {
          if (err) { res.writeHead(500); return res.end('Error'); }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(data);
        });
      } else { res.writeHead(404); res.end(); }
    });
    srv.once('error', reject);
    srv.listen(PORT, HOST, () => resolve(srv));
  });
}

const getAutostart = () => app.isPackaged && app.getLoginItemSettings({ args: LOGIN_ARGS }).openAtLogin;
function setAutostart(v) {
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!v, args: LOGIN_ARGS });
  refreshTray();
}

function showWin() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  if (state.mode === 'float') win.showInactive(); else { win.show(); win.focus(); }
}
function toggleFullscreen() {
  if (win && state.mode === 'window') { win.show(); win.setFullScreen(!win.isFullScreen()); }
}
function quitApp() { quitting = true; app.quit(); }

// monitor elegido para el modo flotante (si ya no está conectado, se usa el principal)
function targetDisplay() {
  return screen.getAllDisplays().find(d => d.id === state.display) || screen.getPrimaryDisplay();
}

function createWindow() {
  const float = state.mode === 'float';
  const opts = {
    title: 'Letra en vivo', show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  };
  if (float) {
    const wa = targetDisplay().workArea;
    Object.assign(opts, { x: wa.x, y: wa.y, width: wa.width, height: wa.height,
      transparent: true, frame: false, hasShadow: false, resizable: false,
      alwaysOnTop: true, backgroundColor: '#00000000' });
  } else {
    Object.assign(opts, { width: 1100, height: 700, backgroundColor: '#0e0c0b' });
  }
  const w = new BrowserWindow(opts);
  if (float) {
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setIgnoreMouseEvents(true, { forward: true });   // los clics pasan a lo que hay debajo
  }
  w.loadURL(`http://${HOST}:${PORT}/`);
  w.once('ready-to-show', () => {
    if (float) w.showInactive();                       // no le quita el foco al juego
    else if (!hiddenStart) w.show();
    hiddenStart = false;
  });
  w.on('close', e => { if (!quitting) { e.preventDefault(); w.hide(); } });   // cerrar = guardar en la bandeja
  w.on('enter-full-screen', () => w.webContents.send('fullscreen', true));
  w.on('leave-full-screen', () => w.webContents.send('fullscreen', false));
  w.on('closed', () => { if (win === w) win = null; });
  return w;
}

function setMode(m) {
  if (state.mode === m && win) return;
  state.mode = m; saveState();
  const old = win;
  win = createWindow();
  if (old) old.destroy();
  refreshTray();
}

function refreshTray() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Mostrar ventana', click: showWin },
    { label: state.mode === 'float' ? 'Pasar a modo ventana' : 'Pasar a modo flotante', click: () => setMode(state.mode === 'float' ? 'window' : 'float') },
    { label: 'Pantalla completa', enabled: state.mode === 'window', click: toggleFullscreen },
    { type: 'separator' },
    { label: app.isPackaged ? 'Iniciar con Windows' : 'Iniciar con Windows (solo en la versión instalada)',
      type: 'checkbox', enabled: app.isPackaged, checked: getAutostart(), click: item => setAutostart(item.checked) },
    { type: 'separator' },
    { label: 'Salir', click: quitApp }
  ]));
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'icon.png'));
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('Letra en vivo');
  tray.on('click', showWin);
  refreshTray();
}

ipcMain.on('get-info', e => { e.returnValue = { mode: state.mode, packaged: app.isPackaged, autostart: getAutostart() }; });
ipcMain.on('set-mode', (e, m) => setMode(m === 'float' ? 'float' : 'window'));
ipcMain.on('set-interactive', (e, v) => {
  if (win && state.mode === 'float') { win.setIgnoreMouseEvents(!v, { forward: true }); if (v) win.focus(); }
});
ipcMain.on('toggle-fullscreen', toggleFullscreen);
ipcMain.on('set-autostart', (e, v) => setAutostart(v));
ipcMain.on('quit', quitApp);
ipcMain.on('get-displays', e => {
  const primary = screen.getPrimaryDisplay().id;
  e.returnValue = {
    current: targetDisplay().id,
    list: screen.getAllDisplays().map((d, i) => ({ id: d.id, label: `Pantalla ${i + 1}${d.id === primary ? ' (principal)' : ''} · ${d.size.width}×${d.size.height}` }))
  };
});
ipcMain.on('set-display', (e, id) => {
  state.display = id; saveState();
  if (state.mode === 'float' && win) { const old = win; win = createWindow(); old.destroy(); }
});

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', showWin);
app.on('before-quit', () => { quitting = true; });

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  // permite que la página capture el audio del sistema (para el visualizador)
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    desktopCapturer.getSources({ types: ['screen'] })
      .then(sources => callback({ video: sources[0], audio: 'loopback' }))
      .catch(() => callback({}));
  });
  try { state = Object.assign(state, JSON.parse(fs.readFileSync(stateFile(), 'utf8'))); } catch {}
  try { await startServer(); }
  catch {
    dialog.showErrorBox('No se pudo iniciar', `El puerto ${PORT} está ocupado. Cierra el servidor de Python u otra copia de la app y vuelve a abrirla.`);
    quitting = true; return app.quit();
  }
  createTray();
  win = createWindow();
  globalShortcut.register('CommandOrControl+Alt+L', () => setMode(state.mode === 'float' ? 'window' : 'float'));
  globalShortcut.register('CommandOrControl+Alt+S', () => { if (win) win.webContents.send('toggle-settings'); });
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => {});   // la app sigue viva en la bandeja
