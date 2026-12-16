'use strict';
/* Majlis desktop window bar.
 *
 * The window is frameless on Windows and Linux, so the page has to carry the window's own
 * controls. This draws a 30px strip across the top with the three dots at the left in the
 * order the owner asked for (red close, yellow minimize, green maximize - colours only, no
 * symbols), the product name with the company under it on the other side, and a drag region
 * between them. On macOS the system draws the traffic lights, so only the strip and the name
 * are added there.
 *
 * It offsets the page beneath it rather than floating over it: the app's own top bar is
 * sticky at top:0, and a bar that covered it would put the page's back button and language
 * switch under a drag strip. Nothing of the app draws under this bar, and the bar draws
 * nothing under the app.
 */
const { ipcRenderer } = require('electron');

const mac = process.platform === 'darwin';

window.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('datum-winbar')) return;
  const st = document.createElement('style');
  st.textContent = `
/* Left-to-right whatever the page's language is: macOS and Windows both keep window controls
   where they are when the interface switches to Arabic, and in RTL a flex row laid the dots out
   from the right edge. */
#datum-winbar{position:fixed;top:0;left:0;right:0;height:30px;z-index:2147483600;display:flex;
  align-items:center;direction:ltr;-webkit-app-region:drag;user-select:none;
  background:var(--bg,#fff);color:var(--ink,#111)}
#datum-winbar .datum-dots{display:flex;direction:ltr;gap:8px;padding:0 6px 0 12px;-webkit-app-region:no-drag}
#datum-winbar .datum-dot{width:12px;height:12px;min-width:12px;border:0;border-radius:50%;padding:0;
  cursor:pointer;-webkit-app-region:no-drag;font-size:0;line-height:0;color:transparent}
#datum-winbar .datum-dot-close{background:#ff5f57}
#datum-winbar .datum-dot-min{background:#febc2e}
#datum-winbar .datum-dot-max{background:#28c840}
#datum-winbar .datum-dot:hover{filter:brightness(1.12)}
#datum-winbar .datum-dot:focus-visible{outline:2px solid #5fe3f7;outline-offset:2px}
#datum-winbar .datum-title{margin-left:auto;padding:0 14px;text-align:end;line-height:1.05;
  display:flex;flex-direction:column;align-items:flex-end;justify-content:center}
#datum-winbar .datum-title-name{font-size:13px;font-weight:600;letter-spacing:.2px}
#datum-winbar .datum-title-credit{font-size:9px;opacity:.55;letter-spacing:.4px;text-transform:none}
/* The page starts below the bar. The app's top bar is sticky at 0, so it is moved down by the
   same 30px; without that it slides under the strip as soon as the page scrolls. */
html{--datum-winbar-h:30px}
body{padding-top:var(--datum-winbar-h)}
.topbar{top:var(--datum-winbar-h)}`;
  document.head.appendChild(st);

  const bar = document.createElement('div');
  bar.id = 'datum-winbar';
  const title = document.createElement('div');
  title.className = 'datum-title';
  title.innerHTML = '<span class="datum-title-name">مجلس</span><span class="datum-title-credit">by DATUM</span>';
  if (!mac) {
    const dots = document.createElement('div');
    dots.className = 'datum-dots';
    dots.innerHTML = '<button class="datum-dot datum-dot-close" id="datum-close" title="Close" aria-label="Close"></button>'
      + '<button class="datum-dot datum-dot-min" id="datum-min" title="Minimize" aria-label="Minimize"></button>'
      + '<button class="datum-dot datum-dot-max" id="datum-max" title="Maximize" aria-label="Maximize"></button>';
    bar.appendChild(dots);
  }
  bar.appendChild(title);
  document.body.appendChild(bar);

  const bind = (id, cmd) => {
    const el = document.getElementById(id);
    if (el) el.onclick = () => ipcRenderer.send('win:cmd', cmd);
  };
  bind('datum-min', 'min');
  bind('datum-max', 'max');
  bind('datum-close', 'close');
  bar.ondblclick = (e) => { if (e.target === bar) ipcRenderer.send('win:cmd', 'max'); };
});
