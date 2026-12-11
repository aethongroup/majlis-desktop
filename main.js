const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const HOME = 'https://majlisrooms.pages.dev/';
const SHOT = process.argv.includes('--shot');
const SELFTEST = process.argv.includes('--selftest');
const os = require('os');
let win;

function createWindow() {
  win = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 360,
    minHeight: 520,
    backgroundColor: '#0e7c66',
    autoHideMenuBar: true,
    title: 'مجلس',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  Menu.setApplicationMenu(null);
  win.loadURL(HOME);

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    if (isMainFrame) win.loadFile(path.join(__dirname, 'offline.html'));
  });

  win.webContents.on('will-navigate', (ev, url) => {
    if (!url.startsWith('https://majlisrooms.pages.dev') && !url.startsWith('file://')) {
      ev.preventDefault();
      shell.openExternal(url);
    }
  });

  if (SHOT) {
    win.webContents.on('did-finish-load', () => {
      setTimeout(async () => {
        const img = await win.webContents.capturePage();
        fs.writeFileSync('/tmp/desktop-shot.png', img.toPNG());
        console.log('shot written');
        app.quit();
      }, 3500);
    });
  }
}

app.whenReady().then(createWindow);
// CI proof: launch the packaged app, let it load the live site, report, exit.
if (SELFTEST) {
  app.disableHardwareAcceleration();
  const out = path.join(os.tmpdir(), 'majlis-selftest.txt');
  const finish = (code, msg) => {
    try { fs.writeFileSync(out, msg + '\n'); } catch (e) {}
    console.log(msg);
    app.exit(code);
  };
  const timer = setTimeout(() => finish(1, 'SELFTEST FAIL timeout'), 60000);
  app.whenReady().then(() => {
    const w = BrowserWindow.getAllWindows()[0];
    if (!w) return finish(1, 'SELFTEST FAIL no window');
    w.webContents.on('did-finish-load', async () => {
      clearTimeout(timer);
      try {
        const href = w.webContents.getURL();
        const marker = await w.webContents.executeJavaScript(
          '!!document.querySelector(".brand-name, #app, .topbar")'
        );
        const title = await w.webContents.executeJavaScript('document.title');
        const ok = href.indexOf('https://majlisrooms.pages.dev') === 0 && marker;
        finish(ok ? 0 : 1, (ok ? 'SELFTEST OK' : 'SELFTEST FAIL') + ' url=' + href + ' app=' + marker + ' title=' + title);
      } catch (e) {
        finish(1, 'SELFTEST FAIL ' + (e && e.message));
      }
    });
  });
}


app.on('window-all-closed', () => app.quit());
