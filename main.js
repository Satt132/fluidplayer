const { app, BrowserWindow, ipcMain, session, Menu, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { DiscordPresence } = require('./discord');
const cutout = require('./cutout');

// Jedno okno programu. Drugie uruchomienie tylko wybudza pierwsze.
if (!app.requestSingleInstanceLock()) { app.quit(); }

app.setAppUserModelId('pl.fluidplayer.app');
Menu.setApplicationMenu(null);
// Muzyka ma ruszać bez dodatkowego kliknięcia po starcie.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win = null;
const presence = new DiscordPresence((st) => { if (win && !win.isDestroyed()) win.webContents.send('fp:discord', st); });

// Rozmiar okna: '1' = 1/3 szerokości ekranu, '2' = 2/3, '3' = pełny ekran. Domyślnie 2/3.
const ASPECT = 2840 / 1612;
let cfg = { size: '2', prev: '2' };
const cfgFile = () => path.join(app.getPath('userData'), 'window.json');
function loadCfg() {
  try {
    const o = JSON.parse(fs.readFileSync(cfgFile(), 'utf8'));
    if (['1', '2', '3'].includes(o.size)) cfg.size = o.size;
    if (['1', '2'].includes(o.prev)) cfg.prev = o.prev;
  } catch (e) { /* pierwszy start: wartości domyślne */ }
}
function saveCfg() { try { fs.writeFileSync(cfgFile(), JSON.stringify(cfg)); } catch (e) {} }
function sizeFor(sz, wa) {
  const f = sz === '1' ? 1 / 3 : 2 / 3;
  let w = Math.max(710, Math.min(Math.round(wa.width * f), wa.width)), h = Math.round(w / ASPECT);
  if (h > wa.height) { h = wa.height; w = Math.round(h * ASPECT); }
  return [w, h];
}
function place(sz) {
  const wa = screen.getDisplayMatching(win.getBounds()).workArea, [w, h] = sizeFor(sz, wa);
  win.setContentSize(w, h);
  win.setBounds({ x: Math.round(wa.x + (wa.width - w) / 2), y: Math.round(wa.y + (wa.height - h) / 2), width: w, height: h });
}
function applySize(sz) {
  if (!win || !['1', '2', '3'].includes(sz)) return;
  cfg.size = sz; if (sz !== '3') cfg.prev = sz; saveCfg();
  if (sz === '3') { if (!win.isFullScreen()) win.setFullScreen(true); }
  else if (win.isFullScreen()) { win.once('leave-full-screen', () => place(sz)); win.setFullScreen(false); }
  else place(sz);
  win.webContents.send('fp:size', sz);
}

function createWindow() {
  loadCfg();
  const [iw, ih] = sizeFor(cfg.size === '3' ? cfg.prev : cfg.size, screen.getPrimaryDisplay().workArea);
  win = new BrowserWindow({
    width: iw, height: ih, minWidth: 710, minHeight: 403,
    useContentSize: true,
    frame: false,               // program ma własne przyciski okna
    backgroundColor: '#0e0f12',
    show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false, // muzyka i wizualizacja nie zwalniają w tle
    },
  });
  win.setAspectRatio(2840 / 1612); // projekt jest w stałych proporcjach
  win.once('ready-to-show', () => { win.show(); if (cfg.size === '3') win.setFullScreen(true); });
  win.loadFile(path.join(__dirname, 'FluidPlayer.html'), process.env.FP_TEST ? { hash: 'test' } : undefined); // FP_TEST: tylko testy automatyczne
  // Żadnych nowych okien ani nawigacji poza program.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => { win = null; });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  // Zezwalamy tylko na to, czego program potrzebuje (dostęp do wskazanego folderu z muzyką).
  const ok = new Set(['fileSystem', 'fullscreen', 'media']);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(ok.has(perm)));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => ok.has(perm));
  ipcMain.on('fp:min', () => { if (win) win.minimize(); });
  ipcMain.on('fp:close', () => { if (win) win.close(); });
  ipcMain.handle('fp:getSize', () => cfg.size);
  ipcMain.on('fp:setSize', (e, sz) => applySize(String(sz)));
  ipcMain.on('fp:discordCfg', (e, cfg) => presence.configure(cfg && typeof cfg === 'object' ? cfg : {}));
  ipcMain.on('fp:discord', (e, p) => presence.update(p && typeof p === 'object' ? { t: String(p.t || ''), a: String(p.a || ''), pos: +p.pos || 0, dur: +p.dur || 0, playing: !!p.playing } : null));
  // Ożywienie obrazu: wycinanie pierwszego planu. Tylko z naszego okna; błąd nigdy nie wywraca programu.
  const mine = (e) => win && !win.isDestroyed() && e.sender === win.webContents;
  ipcMain.handle('fp:cutoutStatus', (e) => (mine(e) ? cutout.status() : { ok: false, reason: 'Odmowa.' }));
  ipcMain.handle('fp:cutout', async (e, data) => {
    if (!mine(e)) return { ok: false, reason: 'Odmowa.' };
    try { return { ok: true, m: await cutout.run(data) }; } catch (err) { return { ok: false, reason: String((err && err.message) || err).slice(0, 200) }; }
  });
  ipcMain.on('fp:toggleFull', () => applySize(cfg.size === '3' ? cfg.prev : '3'));
  createWindow();
});

app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => cutout.stop());
