const { app, BrowserWindow, ipcMain, session, Menu } = require('electron');
const path = require('path');

// Jedno okno programu. Drugie uruchomienie tylko wybudza pierwsze.
if (!app.requestSingleInstanceLock()) { app.quit(); }

app.setAppUserModelId('pl.fluidplayer.app');
Menu.setApplicationMenu(null);
// Muzyka ma ruszać bez dodatkowego kliknięcia po starcie.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1420, height: 806, minWidth: 710, minHeight: 403,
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
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'FluidPlayer.html'));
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
  createWindow();
});

app.on('window-all-closed', () => app.quit());
