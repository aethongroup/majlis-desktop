'use strict';
/* Majlis desktop - the live Majlis page in a window that owns its own title bar.
 *
 * Same rules as every DATUM product's desktop build, and the same shell shape as
 * tools/desktop/shell in aethon-desktop: a crash log and a start marker before anything else,
 * an opening screen that never delays the app, a window sized from the display's work area
 * instead of a typed number, a custom title bar with the three dots, and a proof mode.
 *
 * The one thing that is different from the bundled products: Majlis is a server-backed app.
 * Its page calls /api/... on its own origin and identifies the person by a cookie on that
 * origin. Bundling the page into the package would put it on file:// with a different origin
 * and no cookie, so every request would fail or arrive as a stranger. The window therefore
 * loads the live origin, which means the page and the desktop app are one identity and one
 * cookie store - the same rule that killed the shell that created a room over its own HTTP
 * client and then navigated.
 */

try {
  const _fs0 = require('fs'), _os0 = require('os'), _path0 = require('path');
  const _crashLog = process.env.DATUM_CRASH_LOG || _path0.join(_os0.tmpdir(), 'majlis-main-crash.log');
  try {
    _fs0.writeFileSync(_path0.join(__dirname, 'app-start.json'), JSON.stringify({
      t: Date.now(), uptime_ms: Math.round(process.uptime() * 1000), pid: process.pid,
      platform: process.platform, argv: process.argv.slice(1)
    }) + '\n');
  } catch (_) { /* a marker that cannot be written must not stop the app from starting */ }
  process.on('uncaughtException', (e) => {
    const line = JSON.stringify({
      at: new Date().toISOString(), pid: process.pid, platform: process.platform,
      message: String((e && e.message) || e), stack: String((e && e.stack) || '')
    }) + '\n';
    try { _fs0.appendFileSync(_crashLog, line); } catch (_) {}
    try { process.stderr.write('[majlis] main process threw: ' + line); } catch (_) {}
    process.exit(1);
  });
} catch (e) { /* nothing here may stop the app from starting */ }

const { app, BrowserWindow, Menu, ipcMain, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const HOME = 'https://majlisrooms.pages.dev/';
const HOME_ORIGIN = new URL(HOME).origin;
const PRODUCT = 'Majlis';
const TITLE = 'مجلس — by DATUM';
const BACKGROUND = '#0c6b4f';

const SHOT = process.argv.includes('--shot');
const SELFTEST = process.argv.includes('--selftest');
const SPLASH_MIN_MS = 400;
const SPLASH_CAP_MS = 2500;

let win = null;
let splash = null;
let splashShownAt = 0;

ipcMain.on('win:cmd', (ev, c) => {
  if (!win || win.isDestroyed()) return;
  if (c === 'min') win.minimize();
  else if (c === 'max') { win.isMaximized() ? win.unmaximize() : win.maximize(); }
  else if (c === 'close') win.close();
});
ipcMain.handle('app:info', () => ({
  product: PRODUCT, version: app.getVersion(), platform: process.platform, home: HOME
}));
ipcMain.handle('app:open', (ev, u) => {
  if (typeof u === 'string' && /^https:\/\//.test(u) && u.length <= 2048) shell.openExternal(u);
});

function showSplash() {
  const iconPath = path.join(__dirname, 'icon.png');
  const splashPath = path.join(__dirname, 'splash.html');
  try { fs.accessSync(iconPath); fs.accessSync(splashPath); } catch (e) {
    console.error('opening screen: a file it needs is not in the package (' + e.message + ')');
    return;
  }
  splash = new BrowserWindow({
    width: 360, height: 240, frame: false, resizable: false, show: false, center: true,
    skipTaskbar: true, backgroundColor: BACKGROUND, title: PRODUCT,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  splash.once('ready-to-show', () => { if (splash && !splash.isDestroyed()) { splash.show(); splashShownAt = Date.now(); } });
  splash.webContents.on('did-finish-load', () => {
    console.log('opening screen painted');
  });
  splash.webContents.on('did-fail-load', (e, code, desc, url) => {
    console.error('opening screen failed: ' + code + ' ' + desc + ' ' + url);
    dropSplash();
  });
  splash.loadFile(splashPath).catch((e) => { console.error('opening screen could not load: ' + e.message); dropSplash(); });
}

function dropSplash() {
  if (splash) { try { splash.destroy(); } catch (e) {} splash = null; }
}

function create() {
  const createdMs = Date.now();
  showSplash();
  const _work = (() => {
    try { return screen.getPrimaryDisplay().workAreaSize; }
    catch (e) { return { width: 1280, height: 820 }; }
  })();
  const _RATIO = 1280 / 820, _MARGIN = 24;
  const _winH = Math.max(Math.min(820, _work.height - _MARGIN), Math.min(320, _work.height));
  const _winW = Math.max(Math.min(Math.round(_winH * _RATIO), _work.width - _MARGIN), Math.min(420, _work.width));
  console.log('window size: work area ' + _work.width + 'x' + _work.height + ', window ' + _winW + 'x' + _winH);

  win = new BrowserWindow({
    width: _winW, height: _winH,
    minWidth: Math.min(420, _work.width), minHeight: Math.min(600, _work.height),
    show: false, backgroundColor: BACKGROUND, title: TITLE,
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 11 } }
      : { frame: false }),
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  // The page sets document.title to the app name; the window keeps the product title.
  win.on('page-title-updated', (e) => { e.preventDefault(); });
  win.loadURL(HOME);

  // The window shows the live Majlis and nothing else; links leave for the system browser.
  win.webContents.on('will-navigate', (e, u) => {
    if (!u.startsWith(HOME_ORIGIN) && !u.startsWith('file://')) {
      e.preventDefault();
      if (/^https:/.test(u)) shell.openExternal(u);
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    console.error('page failed to load: ' + code + ' ' + desc + ' ' + url + (isMainFrame ? ' (main frame)' : ''));
    // Only a failed top-level navigation goes to the offline page; a failed asset must not
    // replace a page that is already showing rooms.
    if (isMainFrame && !url.startsWith('file://')) win.loadFile(path.join(__dirname, 'offline.html'));
  });
  win.webContents.on('render-process-gone', (e, d) => console.error('page renderer gone: ' + JSON.stringify(d)));
  win.webContents.on('did-finish-load', () => console.log('page finished loading: ' + win.webContents.getURL()));

  const handover = () => {
    const held = splashShownAt ? Date.now() - splashShownAt : SPLASH_MIN_MS;
    const wait = Math.max(0, SPLASH_MIN_MS - held);
    setTimeout(() => {
      if (win.isDestroyed()) return;
      win.show();
      console.log('handover: window shown after ' + (Date.now() - createdMs) + 'ms, visible=' + win.isVisible());
      setTimeout(dropSplash, 200);
    }, wait);
  };
  win.once('ready-to-show', handover);
  const cap = setTimeout(() => { if (!win.isDestroyed() && !win.isVisible()) win.show(); setImmediate(dropSplash); }, SPLASH_CAP_MS);
  win.on('closed', () => { clearTimeout(cap); dropSplash(); });
}

function menu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: PRODUCT, submenu: [{ role: 'reload' }, { type: 'separator' }, { role: 'quit' }] },
    { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }
  ]));
}

// The window bar itself is drawn by preload.js, in the page, because a frameless window has no
// controls of its own. It is a 30px strip the app owns and it offsets the page beneath it, so
// nothing draws under a title bar this app does not own.
function ready() {
  Menu.setApplicationMenu(null);
  create();
}

app.whenReady().then(() => {
  if (SELFTEST) return selftest();
  if (SHOT) return shoot();
  const delArg = (process.argv.find((a) => a.startsWith('--delete-code=')) || '').split('=')[1];
  if (delArg) return deleteRoom(delArg);
  ready();
});

// Housekeeping for the proof runs: a room made for a picture is deleted with the identity that
// made it, from this app's own page, before the run ends.
async function deleteRoom(code) {
  ready();
  win.once('ready-to-show', async () => {
    await settle(3500);
    const status = await win.webContents.executeJavaScript(
      "fetch('/api/rooms/' + " + JSON.stringify(code) + ",{method:'DELETE',credentials:'same-origin'}).then(function(r){return r.status}).catch(function(e){return 'err:'+e.message})"
    ).catch(() => 'err');
    console.log('DELETE /api/rooms/' + code + ' -> ' + status);
    app.exit(status === 200 ? 0 : 1);
  });
}

app.on('window-all-closed', () => app.quit());

/* --------------------------------- proofs -------------------------------- */

function settle(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function selftest() {
  const out = path.join(os.tmpdir(), 'majlis-selftest.json');
  const finish = (code, report) => {
    try { fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n'); } catch (e) {}
    console.log('SELFTEST ' + (code === 0 ? 'OK' : 'FAIL') + ' ' + JSON.stringify(report));
    app.exit(code);
  };
  const timer = setTimeout(() => finish(1, { error: 'timeout' }), 60000);
  try {
    ready();
    await new Promise((res) => {
      const t = setInterval(() => { if (win && win.isVisible()) { clearInterval(t); res(); } }, 100);
      setTimeout(() => { clearInterval(t); res(); }, 20000);
    });
    await settle(2500);
    const report = await win.webContents.executeJavaScript(`(function(){
      var bar = document.getElementById('datum-winbar');
      var dots = bar ? bar.querySelectorAll('.datum-dot') : [];
      var brand = document.querySelector('.topbar .brand-name, .brand-name, .topbar');
      var rect = bar ? bar.getBoundingClientRect() : null;
      var topbar = document.querySelector('.topbar');
      var tbRect = topbar ? topbar.getBoundingClientRect() : null;
      return {
        url: location.href,
        page_title: document.title,
        app_rendered: !!brand,
        bar: bar ? { h: Math.round(rect.height), top: Math.round(rect.top), fixed: getComputedStyle(bar).position } : null,
        dots: dots.length,
        dot_colors: Array.prototype.map.call(dots, function(d){ return getComputedStyle(d).backgroundColor; }),
        title_text: bar ? (bar.querySelector('.datum-title-name')||{}).textContent || null : null,
        credit_text: bar ? (bar.querySelector('.datum-title-credit')||{}).textContent || null : null,
        topbar_top: tbRect ? Math.round(tbRect.top) : null,
        overlap: (tbRect && rect) ? Math.round(tbRect.top - rect.bottom) : null,
        api_ok: null
      };
    })()`);
    report.window_title = win.getTitle();
    report.window_bounds = win.getBounds();
    report.is_maximized = win.isMaximized();
    try {
      report.api_ok = await win.webContents.executeJavaScript(
        "fetch('/api/home',{credentials:'same-origin'}).then(function(r){return r.status}).catch(function(e){return 'err:'+e.message})"
      );
    } catch (e) { report.api_ok = 'err'; }
    clearTimeout(timer);
    // macOS draws its own traffic lights, so the bar carries no dots there: the check is that the
    // window has three controls in the bar on Windows and Linux, and none drawn by the page on macOS.
    const dotsOk = process.platform === 'darwin' ? report.dots === 0 : report.dots === 3;
    const ok = report.app_rendered && report.bar && dotsOk && report.topbar_top >= report.bar.h
      && report.api_ok === 200 && report.url.indexOf(HOME_ORIGIN) === 0;
    finish(ok ? 0 : 1, report);
  } catch (e) {
    clearTimeout(timer);
    finish(1, { error: String((e && e.message) || e) });
  }
}

async function shoot() {
  const themeArg = (process.argv.find((a) => a.startsWith('--theme=')) || '').split('=')[1];
  const roomArg = (process.argv.find((a) => a.startsWith('--demo-room=')) || '').split('=')[1];
  let demoCode = null;
  const langArg = (process.argv.find((a) => a.startsWith('--lang=')) || '').split('=')[1];
  const outArg = process.argv.find((a) => a.startsWith('--shot-out='));
  const outFile = outArg ? outArg.split('=')[1] : path.join(os.tmpdir(), 'majlis-desktop.png');
  ready();
  win.once('ready-to-show', async () => {
    try {
      await settle(4000);
      if (langArg) {
        await win.webContents.executeJavaScript(`(function(){
          var cur = document.documentElement.getAttribute('lang');
          if (cur !== ${JSON.stringify(langArg)}) {
            var b = document.querySelector('[data-action="toggle-lang"]'); if (b) b.click();
          }
          return document.documentElement.getAttribute('lang');
        })()`);
        await settle(800);
      }
      if (roomArg) {
        // A real room, made by this app's own page and this app's own identity, so the picture is a
        // screen a person can reach rather than a fixture.
        const code = demoCode = await win.webContents.executeJavaScript(`(async function(){
          document.querySelector('[data-action="create-room"]').click();
          await new Promise(function(r){ setTimeout(r, 300); });
          document.getElementById('new-name').value = ${JSON.stringify(roomArg)};
          var req = document.querySelector('#join-mode button[data-mode="request"]'); if (req) req.click();
          document.querySelector('[data-action="submit-room"]').click();
          for (var i = 0; i < 60; i++) {
            await new Promise(function(r){ setTimeout(r, 250); });
            var m = location.pathname.match(/^\\/r\\/([A-Z0-9]+)$/);
            if (m && document.getElementById('msg-input')) return m[1];
          }
          return null;
        })()`);
        console.log('demo room: ' + code);
        if (code) {
          await win.webContents.executeJavaScript(`(async function(){
            var i = document.getElementById('msg-input');
            i.value = 'أهلًا بيكم في الغرفة — أول رسالة.';
            document.querySelector('form[data-form="message"]').requestSubmit();
            await new Promise(function(r){ setTimeout(r, 1200); });
            return true;
          })()`);
          await settle(1500);
          fs.writeFileSync('/tmp/majlis-demo-code.txt', code);
        }
      }
      if (themeArg) {
        await win.webContents.executeJavaScript(`(function(){
          var want = ${JSON.stringify(themeArg)};
          if (document.documentElement.getAttribute('data-theme') !== want) {
            var b = document.querySelector('[data-action="toggle-theme"]'); if (b) b.click();
          }
          return document.documentElement.getAttribute('data-theme');
        })()`);
        await settle(800);
      }
      const img = await win.webContents.capturePage();
      fs.writeFileSync(outFile, img.toPNG());
      console.log('shot written ' + outFile);
      if (roomArg) {
        const del = await win.webContents.executeJavaScript(
          "fetch('/api/rooms/' + " + JSON.stringify(demoCode) + ",{method:'DELETE',credentials:'same-origin'}).then(function(r){return r.status}).catch(function(e){return 'err:'+e.message})"
        ).catch(() => 'err');
        console.log('demo room deleted: ' + del);
      }
    } catch (e) {
      console.log('shot failed ' + (e && e.message));
    }
    app.exit(0);
  });
}
