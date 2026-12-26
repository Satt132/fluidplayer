const { app, BrowserWindow, ipcMain, session, Menu, screen, powerSaveBlocker } = require('electron');
const path = require('path');
const fs = require('fs');
const { DiscordPresence } = require('./discord');
const cutout = require('./cutout');
const { Host } = require('./host');
const qrcode = require('qrcode-generator');

// Jedno okno programu. Drugie uruchomienie tylko wybudza pierwsze.
if (!app.requestSingleInstanceLock()) { app.quit(); }

app.setAppUserModelId('pl.fluidplayer.app');
Menu.setApplicationMenu(null);
// Muzyka ma ruszać bez dodatkowego kliknięcia po starcie.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win = null;
const presence = new DiscordPresence((st) => { if (win && !win.isDestroyed()) win.webContents.send('fp:discord', st); });

// Rozmiar okna: '1' = 1/3 szerokości ekranu, '2' = 2/3, '3' = pełny ekran. Domyślnie 2/3.
// Host dla telefonu (host.js): konfiguracja i token leżą tylko w userData (host.json), nigdy w localStorage ani w eksporcie.
let host = null;
function hostState() {
  const s = host.state();
  const u = s.urls[0];
  s.link = u ? u.url + '/#t=' + s.token : '';
  s.qr = '';
  if (s.link) { try { const q = qrcode(0, 'M'); q.addData(s.link); q.make(); s.qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) { /* bez QR też działa */ } }
  return s;
}

const ASPECT = 2840 / 1612;
let cfg = { size: '2', prev: '2', safe: false, cw: 1100 };
const cfgFile = () => path.join(app.getPath('userData'), 'window.json');
function loadCfg() {
  try {
    const o = JSON.parse(fs.readFileSync(cfgFile(), 'utf8'));
    if (['1', '2', '3'].includes(o.size)) cfg.size = o.size;
    if (['1', '2'].includes(o.prev)) cfg.prev = o.prev;
    cfg.safe = o.safe === true; if (o.cw >= 560 && o.cw <= 4000) cfg.cw = Math.round(o.cw);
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
// Tryb kompaktowy: wąskie okno samego odtwarzacza (proporcje przestrzeni projektowej 2288x292), poprzednie położenie wraca po wyjściu.
const SAFE_ASPECT = 2288 / 292, SAFE_MINW = 560;
let safe = null; // { bounds, full } gdy tryb kompaktowy jest włączony
const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function enterSafe() {
  if (!win || safe) return;
  const go = () => {
    if (!win || safe) return;
    const b = win.getBounds(), wa = screen.getDisplayMatching(b).workArea, w = Math.round(clampN(cfg.cw, SAFE_MINW, wa.width)), h = Math.round(w / SAFE_ASPECT);
    safe = { bounds: b, full: cfg.size === '3' };
    win.setAspectRatio(0); win.setMinimumSize(SAFE_MINW, Math.round(SAFE_MINW / SAFE_ASPECT));
    win.setBounds({ x: clampN(b.x, wa.x, wa.x + wa.width - w), y: clampN(b.y, wa.y, wa.y + wa.height - h), width: w, height: h });
    win.setAspectRatio(SAFE_ASPECT);
    cfg.safe = true; saveCfg();
  };
  if (win.isFullScreen()) { win.once('leave-full-screen', go); win.setFullScreen(false); } else go();
}
function leaveSafe() {
  if (!win || !safe) return;
  const s = safe; safe = null; cfg.cw = win.getBounds().width; cfg.safe = false; saveCfg();
  const cur = win.getBounds(), wa = screen.getDisplayMatching(cur).workArea;
  win.setAspectRatio(0); win.setMinimumSize(710, 403);
  win.setBounds({ x: clampN(cur.x, wa.x, wa.x + wa.width - s.bounds.width), y: clampN(cur.y, wa.y, wa.y + wa.height - s.bounds.height), width: s.bounds.width, height: s.bounds.height });
  win.setAspectRatio(ASPECT);
  if (s.full) win.setFullScreen(true);
}
function applySize(sz) {
  if (safe) return;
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
  if (cfg.safe) win.webContents.once('did-finish-load', () => enterSafe());
  win.once('ready-to-show', () => { win.show(); if (cfg.size === '3') win.setFullScreen(true); });
  win.loadFile(path.join(__dirname, 'FluidPlayer.html'), process.env.FP_TEST ? { hash: 'test' } : undefined); // FP_TEST: tylko testy automatyczne
  // Żadnych nowych okien ani nawigacji poza program.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('close', () => { if (safe && win && !win.isDestroyed()) { cfg.cw = win.getBounds().width; saveCfg(); } });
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
  ipcMain.handle('fp:getSafe', () => !!safe || cfg.safe);
  ipcMain.on('fp:setSafe', (e, on) => { if (on) enterSafe(); else leaveSafe(); });
  ipcMain.on('fp:cutoutRelease', (e) => { if (win && !win.isDestroyed() && e.sender === win.webContents) cutout.release(); });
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
  // Host dla telefonu: okno programu jest źródłem danych (utwory to Bloby), host prosi je o dane przez IPC.
  host = new Host({
    userData: app.getPath('userData'), webRoot: path.join(__dirname, 'mobile'), version: app.getVersion(),
    getWin: () => win,
    power: { start: () => powerSaveBlocker.start('prevent-app-suspension'), stop: (id) => { try { powerSaveBlocker.stop(id); } catch (e) {} } },
  });
  ipcMain.handle('fp:host:state', (e) => (mine(e) ? hostState() : null));
  ipcMain.handle('fp:host:set', async (e, c) => { if (!mine(e)) return null; await host.set(c && typeof c === 'object' ? c : {}); return hostState(); });
  ipcMain.handle('fp:host:regen', (e) => { if (!mine(e)) return null; host.regen(); return hostState(); });
  ipcMain.on('fp:host:res', (e, rid, ok, data) => { if (mine(e)) host.reply(+rid, !!ok, data); });
  ipcMain.on('fp:toggleFull', () => applySize(cfg.size === '3' ? cfg.prev : '3'));
  createWindow();
  if (host.cfg.enabled && host.cfg.autostart) host.start();
});

app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { cutout.stop(); if (host) host.stop(); });
