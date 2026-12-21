/* Swamp week: a harmless fake-virus prank that runs until the end of 23 December, by each person's own clock.
   Two kinds of meme:
   - Pop-ups: every so often an old-style error window appears somewhere on the screen with a meme in it. Half the
     time a swarm of 4 to 7 appears at once, the way old viruses did. Every window closes with its X or either button,
     Escape closes them all, and they can be dragged out of the way by the title bar.
   - Stickers: about 20 seconds after the page opens, then every few minutes, a meme sticker slaps onto the left or
     right edge of the screen, half off it. Clicking one peels it off. At most four are stuck on at once; a new one
     replaces the oldest.
   Nothing appears while call mode is open, while the tab is hidden or before sign-in, and pop-ups also wait while
   someone is typing. Nothing is sent or saved anywhere except the on/off switch, which is kept on this device.
   Anyone can turn it all off with "Swamp memes" in Caro's panel (rendered by buddy.js from window.dmeSwamp).
   To see it straight away, add ?swamp=1 (one window), ?swamp=swarm (several), ?swamp=stubborn (one that comes back
   once), ?swamp=sticker (one sticker) or ?swamp=stickers (a full set) to the address.
   From 24 December it does nothing. When convenient, delete this file, its <script> line in index.html, the switch
   in buddy.js and docs/swamp/.
   Loaded after app.js and uses its getSession() and showToast(). */
(function () {
  "use strict";

  const ENDS = new Date(2026, 11, 24).getTime(); // midnight at the end of 23 December, local time
  const over = () => Date.now() >= ENDS;
  if (over()) return;

  const PICS = [
    "swamp/shrek-squish.webp",
    "swamp/shrek-grin.jpg",
    "swamp/shrek-bliss.jpg",
    "swamp/wazowski.jpg",
    "swamp/shrekowski.jpg",
    "swamp/mustache.jpg",
  ];
  const TITLES = ["SHREK.EXE", "swamp_update.exe", "WAZOWSKI.DLL", "ogre32.sys", "Onion Defender", "System Swamp", "green_virus.bat"];
  const LINES = [
    "Critical error: too much green detected on this PC.",
    "Your files have been turned into onions. They have layers now.",
    "Scan complete: 1 ogre found. Quarantine failed. The ogre likes it here.",
    "swamp.exe is running in the background. Do not be alarmed. Be a little alarmed.",
    "This computer now belongs to the swamp.",
    "Wazowski.exe has stopped responding. He was never really responding.",
    "Your leads have been sorted by how green they are.",
    "Warning: swamp levels low. Please refill.",
    "An ogre has joined your call queue.",
    "Error 0x0GRE: something smells. It's fine.",
  ];
  const BUTTONS = [["OK", "Also OK"], ["Remove ogre", "Keep ogre"], ["Fine", "Whatever"], ["Close", "Close harder"]];
  const NOPE = ["Nice try.", "The ogre has multiplied.", "You can't close a swamp."];

  const MIN = 60 * 1000;
  // Pop-ups
  const FIRST = [2 * MIN, 6 * MIN]; // the first one comes a few minutes after the page opens
  const GAP = [10 * MIN, 25 * MIN]; // after that, one every 10 to 25 minutes
  const RETRY = MIN; // if the person is busy (a call, typing, the tab hidden, switched off), try again a minute later
  const TYPING_MS = 15 * 1000; // a key pressed this recently counts as typing
  const SWARM_CHANCE = 0.5; // half the time, 4 to 7 windows at once
  const STUBBORN_CHANCE = 0.15; // closing one of these brings it back once, somewhere else
  const MAX_OPEN = 12;
  const WIDTH = 300;
  // Stickers
  const STICKER_FIRST = [15 * 1000, 25 * 1000]; // about 20 seconds in, so a reload shows something straight away
  const STICKER_GAP = [5 * MIN, 12 * MIN];
  const MAX_STICKERS = 4;
  // Where a sticker can sit on each edge, as a share of the screen's height. The right edge stops higher up,
  // clear of Caro in the bottom-right corner.
  const SLOTS = { left: [0.2, 0.45, 0.7], right: [0.16, 0.38, 0.6] };
  const BOTTOM_GAP = { left: 110, right: 240 };

  const OFF_KEY = "dmeSwampOff"; // "off" when switched off in Caro's panel

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const reducedMotion = () => !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const switchedOff = () => { try { return localStorage.getItem(OFF_KEY) === "off"; } catch { return false; } };

  const open = new Set();
  let stickers = []; // { el, side, slot }, oldest first
  let lastKey = 0;
  let popTimer = 0;
  let stickerTimer = 0;

  function signedIn() {
    try {
      const s = typeof getSession === "function" ? getSession() : null;
      return !!s && !s.mustChangePassword;
    } catch {
      return false;
    }
  }

  // Not now: the tab is hidden, nobody is signed in, call mode is open, a password dialog is up, or it is switched off.
  function away() {
    if (switchedOff() || document.hidden || !signedIn()) return true;
    if (document.documentElement.classList.contains("call-open")) return true;
    return !!document.querySelector(".account-overlay");
  }
  const busy = () => away() || Date.now() - lastKey < TYPING_MS;

  function injectStyles() {
    if (document.getElementById("swampStyles")) return;
    const style = document.createElement("style");
    style.id = "swampStyles";
    style.textContent = `
.swamp-win{position:fixed;left:0;top:0;z-index:10000;width:min(${WIDTH}px,calc(100vw - 16px));box-sizing:border-box;padding:2px;
  background:#c0c0c0;color:#000;font:12px/1.35 Tahoma,"MS Sans Serif",Geneva,sans-serif;text-align:left;
  border:2px solid;border-color:#fff #404040 #404040 #fff;box-shadow:1px 1px 0 #000,6px 8px 22px rgba(0,0,0,.35);
  user-select:none;animation:swampIn .18s ease-out}
.swamp-win.is-shaky{animation:swampIn .18s ease-out,swampShake .45s .18s}
.swamp-bar{display:flex;align-items:center;gap:6px;padding:3px 3px 3px 6px;cursor:move;touch-action:none;
  background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-weight:700}
.swamp-bar span{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.swamp-win button{font:inherit;color:#000;background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;
  border-radius:0;cursor:pointer;padding:3px 12px;min-width:72px}
.swamp-win button:active{border-color:#404040 #fff #fff #404040}
.swamp-win .swamp-x{min-width:0;width:18px;height:16px;padding:0;line-height:10px;font-weight:700}
.swamp-body{display:flex;flex-direction:column;gap:8px;padding:10px 10px 2px}
.swamp-body img{display:block;width:100%;max-height:200px;object-fit:cover;background:#fff;
  border:2px solid;border-color:#404040 #fff #fff #404040;-webkit-user-drag:none}
.swamp-body p{display:flex;gap:8px;align-items:flex-start;margin:0}
.swamp-body p b{font-size:22px;line-height:1;color:#c00000}
.swamp-actions{display:flex;justify-content:center;gap:8px;padding:10px 8px}
.swamp-sticker{position:fixed;z-index:44;width:104px;height:104px;margin:0;padding:0;border:0;background:none;cursor:pointer;
  --tilt:0deg;transform:translateX(var(--peek)) rotate(var(--tilt));filter:drop-shadow(0 4px 7px rgba(0,0,0,.4));
  transition:transform .15s ease;animation:swampSlap .4s cubic-bezier(.2,1.5,.4,1)}
.swamp-sticker.is-left{left:0;--peek:-26%}
.swamp-sticker.is-right{right:0;--peek:26%}
.swamp-sticker img{display:block;width:100%;height:100%;box-sizing:border-box;object-fit:cover;object-position:50% 30%;
  background:#fff;border:6px solid #fff;border-radius:22px;-webkit-user-drag:none}
.swamp-sticker.is-round img{border-radius:50%}
.swamp-sticker:hover{--peek:0%}
.swamp-sticker.is-peeling{pointer-events:none;animation:swampPeel .3s ease-in forwards}
html.call-open .swamp-sticker{display:none}
@media (max-width:600px){.swamp-sticker{width:76px;height:76px}}
@keyframes swampIn{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes swampShake{0%,100%{translate:0}20%{translate:-6px}40%{translate:6px}60%{translate:-4px}80%{translate:4px}}
@keyframes swampSlap{from{transform:translateX(var(--peek)) rotate(var(--tilt)) scale(2.4);opacity:0}
  to{transform:translateX(var(--peek)) rotate(var(--tilt)) scale(1);opacity:1}}
@keyframes swampPeel{to{transform:translateX(var(--peek)) rotate(calc(var(--tilt) + 30deg)) scale(.3);opacity:0}}
@media (prefers-reduced-motion:reduce){.swamp-win,.swamp-win.is-shaky,.swamp-sticker,.swamp-sticker.is-peeling{animation:none}}`;
    document.head.append(style);
  }

  /* ---------- pop-up windows ---------- */

  // Keeps a window fully on screen.
  function place(win, x, y) {
    const maxX = Math.max(0, window.innerWidth - win.offsetWidth);
    const maxY = Math.max(0, window.innerHeight - win.offsetHeight);
    win.style.left = Math.round(Math.min(Math.max(0, x), maxX)) + "px";
    win.style.top = Math.round(Math.min(Math.max(0, y), maxY)) + "px";
  }

  function draggable(win, bar) {
    bar.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("button")) return;
      const dx = e.clientX - win.offsetLeft;
      const dy = e.clientY - win.offsetTop;
      bar.setPointerCapture(e.pointerId);
      const move = (ev) => place(win, ev.clientX - dx, ev.clientY - dy);
      const stop = () => {
        bar.removeEventListener("pointermove", move);
        bar.removeEventListener("pointerup", stop);
        bar.removeEventListener("pointercancel", stop);
      };
      bar.addEventListener("pointermove", move);
      bar.addEventListener("pointerup", stop);
      bar.addEventListener("pointercancel", stop);
    });
  }

  function closeWin(win) {
    win.remove();
    open.delete(win);
  }

  function pop({ x, y, stubborn = false, nope = "" } = {}) {
    if (open.size >= MAX_OPEN) return;
    injectStyles();
    const [yes, no] = pick(BUTTONS);
    const win = document.createElement("div");
    win.className = "swamp-win" + (reducedMotion() ? "" : " is-shaky");
    win.setAttribute("role", "alertdialog");
    win.setAttribute("aria-label", "Swamp week pop-up");
    win.innerHTML =
      '<div class="swamp-bar"><span></span><button type="button" class="swamp-x" aria-label="Close">&times;</button></div>' +
      '<div class="swamp-body"><img alt="" draggable="false"><p><b aria-hidden="true">&#9888;</b><span></span></p></div>' +
      '<div class="swamp-actions"><button type="button"></button><button type="button"></button></div>';
    win.querySelector(".swamp-bar span").textContent = nope ? "Error" : pick(TITLES);
    win.querySelector(".swamp-body span").textContent = nope || pick(LINES);
    const [first, second] = win.querySelectorAll(".swamp-actions button");
    first.textContent = yes;
    second.textContent = no;

    const img = win.querySelector("img");
    // The picture's height is only known once it has loaded: keep the window on screen then.
    img.addEventListener("load", () => place(win, win.offsetLeft, win.offsetTop));
    img.addEventListener("error", () => img.remove());
    img.src = pick(PICS);

    win.addEventListener("click", (e) => {
      if (!e.target.closest("button")) return;
      closeWin(win);
      if (stubborn && !over() && !switchedOff()) pop({ nope: pick(NOPE) }); // comes back once, somewhere else
    });
    draggable(win, win.querySelector(".swamp-bar"));

    document.body.append(win);
    open.add(win);
    place(win, x != null ? x : rand(0, window.innerWidth - win.offsetWidth), y != null ? y : rand(0, window.innerHeight - 360));
  }

  // Several windows, each a little below and to the right of the last.
  function swarm() {
    const n = 4 + Math.floor(Math.random() * 4);
    const step = 30;
    const x = rand(0, window.innerWidth - WIDTH - n * step);
    const y = rand(0, window.innerHeight - 360 - n * step);
    for (let i = 0; i < n; i++) {
      setTimeout(() => { if (!over()) pop({ x: x + i * step, y: y + i * step }); }, i * 220);
    }
  }

  /* ---------- stickers on the sides ---------- */

  function peel(sticker) {
    stickers = stickers.filter((s) => s !== sticker);
    const el = sticker.el;
    if (reducedMotion()) { el.remove(); return; }
    el.classList.add("is-peeling");
    setTimeout(() => el.remove(), 320);
  }

  function stick() {
    injectStyles();
    if (stickers.length >= MAX_STICKERS) peel(stickers[0]); // the oldest makes room
    const used = new Set(stickers.map((s) => s.side + s.slot));
    const free = [];
    Object.keys(SLOTS).forEach((side) => SLOTS[side].forEach((_, slot) => { if (!used.has(side + slot)) free.push({ side, slot }); }));
    if (!free.length) return;
    const { side, slot } = pick(free);
    const pct = (SLOTS[side][slot] + rand(-0.04, 0.04)) * 100;

    const el = document.createElement("button");
    el.type = "button";
    el.className = `swamp-sticker is-${side}` + (Math.random() < 0.4 ? " is-round" : "");
    el.style.setProperty("--tilt", `${rand(-20, 20).toFixed(1)}deg`);
    el.style.top = `clamp(72px, ${pct.toFixed(1)}vh, calc(100vh - ${BOTTOM_GAP[side]}px))`;
    el.title = "Click to peel it off";
    el.setAttribute("aria-label", "Meme sticker: click to peel it off");
    el.innerHTML = '<img alt="" draggable="false">';
    const sticker = { el, side, slot };
    const img = el.querySelector("img");
    img.addEventListener("error", () => peel(sticker));
    img.src = pick(PICS);
    el.addEventListener("click", () => peel(sticker));

    document.body.append(el);
    stickers.push(sticker);
  }

  /* ---------- timing ---------- */

  function schedulePop(range) {
    clearTimeout(popTimer);
    popTimer = setTimeout(popTick, rand(range[0], range[1]));
  }

  function popTick() {
    if (over()) return;
    if (busy()) {
      popTimer = setTimeout(popTick, RETRY);
      return;
    }
    if (Math.random() < SWARM_CHANCE) swarm();
    else pop({ stubborn: Math.random() < STUBBORN_CHANCE });
    schedulePop(GAP);
  }

  function scheduleSticker(range) {
    clearTimeout(stickerTimer);
    stickerTimer = setTimeout(stickerTick, rand(range[0], range[1]));
  }

  function stickerTick() {
    if (over()) return;
    if (away()) {
      stickerTimer = setTimeout(stickerTick, RETRY);
      return;
    }
    stick();
    scheduleSticker(STICKER_GAP);
  }

  function clearAll() {
    [...open].forEach(closeWin);
    stickers.forEach((s) => s.el.remove());
    stickers = [];
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (open.size) [...open].forEach(closeWin);
    } else {
      lastKey = Date.now();
    }
  }, true);

  // The "Swamp memes" switch in Caro's panel.
  document.addEventListener("change", (e) => {
    if (!e.target.matches || !e.target.matches("[data-swamp-toggle]")) return;
    const on = e.target.checked;
    try { if (on) localStorage.removeItem(OFF_KEY); else localStorage.setItem(OFF_KEY, "off"); } catch { /* not remembered */ }
    if (on) {
      schedulePop(FIRST);
      scheduleSticker(STICKER_FIRST);
    } else {
      clearAll();
    }
    if (typeof showToast === "function") showToast(on ? "Swamp memes are back on" : "Swamp memes are off");
  });

  window.dmeSwamp = {
    active: () => !over(),
    enabled: () => !switchedOff(),
  };

  // For trying it out: ?swamp=1, ?swamp=swarm, ?swamp=stubborn, ?swamp=sticker or ?swamp=stickers.
  const ask = new URLSearchParams(window.location.search).get("swamp");
  if (ask) {
    setTimeout(() => {
      if (ask === "swarm") swarm();
      else if (ask === "sticker") stick();
      else if (ask === "stickers") for (let i = 0; i < MAX_STICKERS; i++) stick();
      else pop({ stubborn: ask === "stubborn" });
    }, 1500);
  }

  schedulePop(FIRST);
  scheduleSticker(STICKER_FIRST);
})();
