# Majlis desktop

The live Majlis page in a window that owns its own title bar. Linux deb + AppImage build here;
the Windows NSIS installer builds on the windows-2022 job in `.github/workflows/build.yml`.

## Why this one loads the live page instead of bundling it

Every other DATUM desktop build fetches the live page and runs it from `file://`. Majlis cannot:
its page calls `/api/...` on its own origin and its identity is a cookie on that origin. Bundled,
it would be a different origin with no cookie, so every request would fail or arrive as a
stranger - the same defect class as the Android shell that created a room over its own HTTP
client and then navigated. The window therefore loads `HOME` (`main.js`), which is one identity
and one cookie store shared with the web app.

`HOME` is https://majlisrooms.pages.dev - the link a person is given. Since 16 Dec that host serves
the same build as the worker (stamp d703cbe75170) through functions/api/[[path]].js, so the web
link and the desktop app are one place for a person's rooms. It was pointed at the worker host
while pages.dev was eleven days stale; that is no longer the case.

## What is in the box

- `main.js` - window, opening screen, offline page, `--selftest`, `--shot`, `--delete-code`
- `preload.js` - the window bar: three dots at the left (red close, yellow minimize, green
  maximize, colours only), the product name with "by DATUM" under it on the other side, drag
  region, and the 30px offset that keeps the page's own sticky top bar out from under it
- `splash.html` - the opening screen, the product's own icon on the product's background
- `offline.html` - 98 languages, retry loads `HOME`
- `deb-after-install.sh` - sets chrome-sandbox to 4755 (AETHON-AFTER-INSTALL-V1)
- `tools/xwd2png.py` - turns an X11 dump into a PNG for the Linux job's picture

## Proofs run here (2026-12-16)

- `majlis_1.1.0_amd64.deb` 106,160,230 bytes (built against pages.dev); `Majlis-1.1.0.AppImage`
  108,126,007 bytes (built against the worker host, before the switch).
- The deb extracted with `dpkg-deb -x`, and the installed binary `/opt/Majlis/majlis --selftest`
  reported: bar 30px fixed at top 0, three dots `rgb(255,95,87) / rgb(254,188,46) / rgb(40,200,64)`,
  title `مجلس`, credit `by DATUM`, page top bar at y=30 (nothing under the bar), `/api/home` 200,
  window title `مجلس — by DATUM`, window 1280x820 on a 1400x1000 display, url
  https://majlisrooms.pages.dev/.
- The same selftest through the Pages proxy: `/api/home` 200, and five API samples each way
  (pages.dev 0.486-0.601 s, worker 0.474-0.574 s) - the proxy adds nothing measurable.
- `xprop` on the running installed app: `WM_NAME` and `_NET_WM_NAME` = `مجلس — by DATUM`,
  `WM_CLASS` = `majlis`, `Majlis`.
- Screenshots: `majlis-desktop-installed-window.png` (the installed app on screen),
  `majlis-desktop-room.png` (a room with a message, made and deleted by the app itself),
  `majlis-desktop-home.png`.

## Not run here

Windows and macOS. Neither runner exists in this box; the workflow above does both, and the
Windows job installs, launches the installed binary with `--selftest`, and uninstalls.
