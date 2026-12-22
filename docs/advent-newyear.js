/* Door 31: New Year's Eve at the window. You and your pet on the rug, a countdown, then fireworks over the town with the
   new year written in sparks. Tap the sky to set off more. The sky is a canvas; the room and the people are an svg over it.
   Sound is off until someone turns it on. */
(() => {
  "use strict";
  const A = window.dmeAdventArt;
  const S = 560; // the scene is a square, drawn in these units at any size
  const KIT = "avatar/advent/kit/";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const still = () => Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const COLOURS = ["#ffd76a", "#ff7f8e", "#8fd3ff", "#b9f29b", "#f7a8e0", "#c5b0ff", "#fff3d0"];

  /* ---------- the room (svg) ---------- */

  // Where the party hat sits on each painted head, in that picture's own pixels: middle of the brim, tilt and width.
  const HATS = {
    jasmine: [130, 52, -14, 118], caroline: [122, 40, -14, 122], jane: [142, 40, -12, 122], nora: [128, 38, -10, 122], selene: [88, 52, -18, 108],
    ben: [128, 54, -12, 116], norman: [170, 48, -12, 112], jason: [136, 48, -12, 116], grant: [190, 40, -8, 112],
  };
  const SIZES = { jasmine: 316, caroline: 333, jane: 353, nora: 305, selene: 287, ben: 293, norman: 382, jason: 321, grant: 398 }; // all 560 tall
  // Only the hat itself: the loose confetti painted around it stays out.
  const hat = (x, y, tilt, w) => { const k = w / 214; return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${k.toFixed(3)}) translate(-128 -254)"><g clip-path="url(#nyHat)"><image href="avatar/advent/partyhat.webp" width="257" height="296"/></g></g>`; };

  // One person with their hat on: their painting (feet at x, y), or their round profile picture if they have none.
  function figure(who, x, y, h) {
    const ch = A.characterOf(who);
    if (ch && HATS[ch]) { const k = h / 560; return `<g transform="translate(${(x - (SIZES[ch] * k) / 2).toFixed(1)} ${y - h}) scale(${k.toFixed(4)})"><image href="${A.charImg(ch, "morning-hold")}" width="${SIZES[ch]}" height="560"/>${hat(...HATS[ch])}</g>`; }
    const k = h / 292;
    return `<g transform="translate(${x} ${y}) scale(${k.toFixed(4)})"><circle cy="-88" r="86" fill="#e8b84a" stroke="#4a2a18" stroke-width="3"/>${A.face(A.person(who), 0, -88, 78)}${hat(0, -156, 0, 118)}</g>`;
  }
  // The rest of the team, who turn up at the end: painted people first, each once, in rows behind you.
  const SPOTS = [[76, 484, 178], [484, 484, 178], [158, 480, 178], [402, 480, 178], [136, 368, 170], [424, 368, 170], [190, 360, 158], [370, 360, 158], [44, 503, 92], [516, 503, 92], [106, 505, 84], [454, 505, 84]];
  const LEFT = new Set(["norman", "jason"]); // painted, but no longer on the team (Caro, 22 December)
  function matesSvg(who) {
    const all = ((window.dmeAvatars && window.dmeAvatars.list && window.dmeAvatars.list()) || []).filter((p) => !/\((integration|system|bot)\)/i.test(String(p.name || ""))); // people only
    const mine = A.characterOf(who); const myId = A.person(who).userId || (who && who.userId); const seen = new Set(mine ? [mine] : []);
    const rest = all.map((p) => ({ p, ch: A.characterOf(p) })).filter(({ p, ch }) => { if (p.userId === myId || LEFT.has(ch) || (ch && seen.has(ch))) return false; if (ch) seen.add(ch); return true; })
      .sort((a, b) => Boolean(b.ch) - Boolean(a.ch)).slice(0, SPOTS.length);
    return rest.map(({ p }, i) => ({ y: SPOTS[i][1], svg: `<g class="xm-ny-mate" style="--i:${i}">${figure(p, ...SPOTS[i])}</g>` })).sort((a, b) => a.y - b.y).map((m) => m.svg).join("");
  }

  function roomSvg(who, first) {
    const ch = A.characterOf(who);
    const painted = ch && HATS[ch];
    const h = 292; const k = h / 560; const w = painted ? SIZES[ch] * k : 0;
    const me = `<ellipse cx="280" cy="497" rx="${painted ? (w * 0.56).toFixed(0) : 80}" ry="9" fill="#2a1210" opacity=".35"/><g class="xm-ny-me">${figure(who, 280, 500, h)}</g>`;
    const curtain = (flip) => `<g ${flip ? 'transform="translate(560 0) scale(-1 1)"' : ""}>
      <path d="M0 0 H84 C88 90 82 190 62 262 C54 292 40 306 26 312 C40 350 44 400 40 446 H0 Z" fill="url(#nyCurtain)" stroke="#3a0f16" stroke-width="2.5"/>
      <path d="M20 0 C24 110 20 220 12 300 M42 0 C46 110 38 220 22 300 M64 0 C67 100 58 200 34 298 M14 322 C20 360 20 410 18 444 M28 324 C32 360 33 410 31 444" fill="none" stroke="#4d121b" stroke-width="3" opacity=".55" stroke-linecap="round"/>
      <path d="M0 300 C16 312 34 308 52 290 L58 302 C40 322 16 326 0 316 Z" fill="#e8b84a" stroke="#6b4413" stroke-width="2"/></g>`;
    const bulbs = ["red", "amber", "green", "blue", "yellow", "red", "green", "amber", "blue"].map((c, i) => { const x = 92 + i * 47; const y = 34 + Math.sin(((i % 3) / 3) * Math.PI) * 9; return `<image class="xm-ny-bulb" style="animation-delay:-${(i * 0.37).toFixed(2)}s" href="${KIT}bulb-${c}.webp" x="${x - 9}" y="${y}" width="18" height="26" preserveAspectRatio="xMidYMin meet"/>`; }).join("");
    const label = `Happy New Year, ${first}!`;
    return `<svg class="xm-ny-room" viewBox="0 0 ${S} ${S}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
        <clipPath id="nyHat"><path d="M84 0 H184 V70 L160 84 L198 206 L250 240 V296 H6 V240 L58 206 L96 84 L84 70 Z"/></clipPath>
        <linearGradient id="nyCurtain" x1="0" x2="1"><stop offset="0" stop-color="#7d1f2c"/><stop offset=".5" stop-color="#a5303d"/><stop offset="1" stop-color="#7a1c29"/></linearGradient>
        <linearGradient id="nyWood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8a5a37"/><stop offset="1" stop-color="#5e3820"/></linearGradient>
        <linearGradient id="nyFloor" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#6b412a"/><stop offset="1" stop-color="#3f2417"/></linearGradient>
        <radialGradient id="nyLamp" cx="50%" cy="85%" r="60%"><stop offset="0" stop-color="#ffc979" stop-opacity=".34"/><stop offset="1" stop-color="#ffc979" stop-opacity="0"/></radialGradient></defs>
      <path d="M0 440 H560 V560 H0 Z" fill="url(#nyFloor)"/><path d="M0 474 H560 M0 512 H560 M90 440 L70 474 M250 474 L246 512 M400 440 L416 474 M480 474 L500 512 M140 512 L124 560 M380 512 L392 560" stroke="#2f1a10" stroke-width="2" opacity=".6"/>
      <path d="M0 420 H560 V446 H0 Z" fill="url(#nyWood)" stroke="#35200f" stroke-width="2.5"/>
      <path d="M44 420 C70 408 100 414 130 411 C170 406 196 413 236 411 C290 406 330 414 372 410 C420 406 470 413 516 420 Z" fill="#eef4ff" stroke="#9db2d6" stroke-width="1.5"/>
      ${curtain(false)}${curtain(true)}
      <path d="M0 0 H560 V22 H0 Z" fill="url(#nyWood)" stroke="#35200f" stroke-width="2.5"/>
      <path d="M78 24 ${[0, 1, 2].map((i) => `Q ${148 + i * 141} 58 ${219 + i * 141} 26`).join(" ")}" fill="none" stroke="#1f3b2a" stroke-width="2.5"/>${bulbs}
      <ellipse cx="280" cy="500" rx="214" ry="40" fill="#8d2533" stroke="#3a0f16" stroke-width="2.5"/><ellipse cx="280" cy="500" rx="194" ry="33" fill="none" stroke="#f0d9a8" stroke-width="3" stroke-dasharray="9 6"/><ellipse cx="280" cy="500" rx="168" ry="26" fill="#b23a47"/>
      <rect width="560" height="560" fill="url(#nyLamp)"/>${matesSvg(who)}${me}
      <g class="xm-ny-banner"><path d="M84 514 L62 526 L84 544 H476 L498 526 L476 514 Z" fill="#8f1f2d" stroke="#3a0f16" stroke-width="2"/><rect x="100" y="507" width="360" height="40" rx="8" fill="#c23344" stroke="#3a0f16" stroke-width="2.5"/>
        <text x="280" y="534" text-anchor="middle" font-size="${label.length > 26 ? 18 : 22}" font-weight="800" fill="#fff3d6" font-family="Inter, system-ui, 'Segoe UI', sans-serif">${esc(label)}</text></g>
      <g class="xm-ny-bye"><text x="280" y="147" text-anchor="middle" font-size="25" font-weight="700" fill="#fff1c9" stroke="#1a1440" stroke-width="5" stroke-linejoin="round" paint-order="stroke" font-family="'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive">See you next year, love you <tspan fill="#ff7f8e">&#9829;</tspan></text></g></svg>`;
  }

  const html = (who) => {
    const first = String((who && who.name) || A.person(who).name || "you").split(" ")[0];
    return `<div class="xm-ny" data-ny><canvas class="xm-ny-sky" width="${S}" height="${S}"></canvas>${roomSvg(who, first)}<b class="xm-ny-count" aria-hidden="true"></b>
      <button type="button" class="xm-ny-tap" aria-label="Set off a firework"></button><div class="xm-ny-hint" aria-hidden="true">Tap the sky for fireworks</div></div>`;
  };

  /* ---------- the sky and the town (drawn once) ---------- */

  function paintSky(g) {
    let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // the same town every time
    const sky = g.createLinearGradient(0, 0, 0, 430);
    sky.addColorStop(0, "#0b1033"); sky.addColorStop(0.55, "#232a63"); sky.addColorStop(1, "#5a4a86");
    g.fillStyle = sky; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) { g.globalAlpha = 0.25 + r() * 0.65; g.fillStyle = "#fff"; g.beginPath(); g.arc(r() * S, r() * 290, 0.5 + r() * 1.1, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    const hill = (y, amp, colour, phase) => { g.fillStyle = colour; g.beginPath(); g.moveTo(0, S); for (let x = 0; x <= S; x += 8) g.lineTo(x, y + Math.sin(x / 95 + phase) * amp + Math.sin(x / 41 + phase) * amp * 0.3); g.lineTo(S, S); g.fill(); };
    hill(330, 18, "#343a74", 0.4); hill(352, 13, "#454d8c", 2.2);
    const houses = [];
    for (let x = 34; x < 526;) { const w = 32 + r() * 22; houses.push([x, w, 26 + r() * 30, r()]); x += w + 1 + r() * 9; }
    g.lineJoin = "round";
    for (const [x, w, h, t] of houses) {
      const base = 420; const y = base - h - 8;
      g.fillStyle = ["#5b4470", "#4c4a7d", "#6a4860", "#43507a"][Math.floor(t * 4)]; g.strokeStyle = "#1c1836"; g.lineWidth = 2;
      g.beginPath(); g.rect(x, y, w, base - y); g.fill(); g.stroke();
      if (t > 0.45) { g.fillStyle = "#5a3d55"; g.beginPath(); g.rect(x + w * 0.68, y - 24, 7, 20); g.fill(); g.stroke(); g.fillStyle = "#eaf1ff"; g.fillRect(x + w * 0.68 - 1.5, y - 27, 10, 5); }
      g.fillStyle = "#e6eeff"; g.beginPath(); g.moveTo(x - 5, y + 3); g.quadraticCurveTo(x + w * 0.3, y - 14, x + w / 2, y - 22 - t * 6); g.quadraticCurveTo(x + w * 0.7, y - 14, x + w + 5, y + 3); g.quadraticCurveTo(x + w / 2, y + 8, x - 5, y + 3); g.fill(); g.stroke();
      const cols = w > 42 ? 3 : 2;
      for (let c = 0; c < cols; c++) for (let q = 0; q * 17 + 22 < h; q++) {
        const wx = x + (w / (cols + 1)) * (c + 1) - 3.5; const wy = y + 13 + q * 17; const on = r() > 0.22;
        if (on) { g.shadowColor = "#ffc35c"; g.shadowBlur = 8; }
        g.fillStyle = on ? "#ffd98a" : "#2b2a55"; g.fillRect(wx, wy, 7, 9); g.shadowBlur = 0;
      }
    }
    for (const [x, h] of [[24, 60], [92, 40], [214, 34], [330, 42], [452, 36], [530, 62]]) {
      for (let i = 0; i < 3; i++) { const y = 420 - (h * i) / 3.4; const w = (h * 0.36) * (1 - i * 0.24); g.fillStyle = "#234a4a"; g.strokeStyle = "#142b33"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x, y - h * 0.5); g.lineTo(x + w, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#e6eeff"; g.beginPath(); g.moveTo(x - w * 0.42, y - h * 0.29); g.lineTo(x, y - h * 0.5); g.lineTo(x + w * 0.42, y - h * 0.29); g.quadraticCurveTo(x, y - h * 0.22, x - w * 0.42, y - h * 0.29); g.fill(); }
    }
  }

  /* ---------- the fireworks ---------- */

  // Outlines a burst can open into; anything else opens as a round one.
  const SHAPES = {
    heart: (t) => [16 * Math.sin(t) ** 3 / 16, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16],
    star: (t) => { const n = (t / (Math.PI * 2)) * 10; const i = Math.floor(n); const f = n - i; const p = (j) => { const a = (j / 10) * Math.PI * 2 - Math.PI / 2; const q = j % 2 ? 0.45 : 1.1; return [Math.cos(a) * q, Math.sin(a) * q]; }; const a = p(i); const b = p(i + 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; },
    ring: (t) => [Math.cos(t), Math.sin(t) * 0.92],
  };
  const PAW = [[0, 0.35, 0.5, 26], [-0.72, -0.18, 0.22, 11], [-0.27, -0.62, 0.23, 11], [0.27, -0.62, 0.23, 11], [0.72, -0.18, 0.22, 11]]; // the pads: x, y, size, sparks

  function mount(el, opts = {}) {
    if (!el) return null;
    const cv = el.querySelector("canvas"); const count = el.querySelector(".xm-ny-count"); const me = el.querySelector(".xm-ny-me"); const hint = el.querySelector(".xm-ny-hint");
    const year = String(opts.year || new Date().getFullYear() + 1);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = S * dpr;
    const g = cv.getContext("2d");
    const back = document.createElement("canvas"); back.width = back.height = S * dpr;
    const bg = back.getContext("2d"); bg.scale(dpr, dpr); paintSky(bg);
    let rockets = []; let sparks = []; let glows = []; let letters = null; let timers = []; let taps = 0; let last = 0; let nextOwn = 0; let show = false; let closing = false; let raf = 0;

    // The new year as points of light, read off a drawing of the digits.
    const digits = (() => {
      const c = document.createElement("canvas"); c.width = 380; c.height = 130; const x = c.getContext("2d", { willReadFrequently: true });
      x.font = "900 116px system-ui, 'Segoe UI', Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(year, 190, 70, 372);
      const d = x.getImageData(0, 0, 380, 130).data; const pts = [];
      for (let yy = 0; yy < 130; yy += 6) for (let xx = 0; xx < 380; xx += 6) if (d[(yy * 380 + xx) * 4 + 3] > 130) pts.push([90 + xx, 44 + yy]);
      return pts;
    })();

    const spark = (x, y, vx, vy, colour, life, extra) => { if (sparks.length < 1500) sparks.push({ x, y, vx, vy, colour, life, age: 0, ...extra }); };
    function burst(x, y, kind, colour) {
      const c = colour || pick(COLOURS); const c2 = pick(COLOURS);
      glows.push({ x, y, colour: c, age: 0 });
      boom();
      if (kind === "paw") { PAW.forEach(([px, py, r, n]) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const q = r * (i % 2 ? 1 : 0.6); spark(x, y, (px + Math.cos(a) * q) * 105, (py + Math.sin(a) * q * 0.85) * 105, c, rnd(1.5, 1.9), { shaped: true }); } }); return; }
      if (SHAPES[kind]) { for (let i = 0; i < 64; i++) { const [ax, ay] = SHAPES[kind]((i / 64) * Math.PI * 2 + 0.0001); spark(x, y, ax * 112, ay * 112, c, rnd(1.4, 1.8), { shaped: true }); } if (kind === "ring") for (let i = 0; i < 26; i++) { const a = rnd(0, 7); const v = rnd(8, 40); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, c2, rnd(0.9, 1.4)); } return; }
      const willow = kind === "willow";
      for (let i = 0; i < (willow ? 80 : 96); i++) { const a = rnd(0, Math.PI * 2); const v = (willow ? 130 : 175) * Math.sqrt(rnd(0.06, 1)); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, willow ? "#ffd27a" : i % 3 ? c : c2, willow ? rnd(1.9, 2.8) : rnd(1, 1.7), { willow, twinkle: i % 4 === 0 }); }
    }
    const KINDS = ["round", "heart", "willow", "paw", "round", "star", "ring"];
    let kindAt = 0;
    function launch(x, y, kind) {
      const from = Math.max(70, Math.min(490, x + rnd(-40, 40)));
      rockets.push({ x: from, y: 405, x0: from, tx: x, ty: y, age: 0, life: rnd(0.55, 0.75), kind: kind || KINDS[kindAt++ % KINDS.length], colour: pick(COLOURS) });
      whistle();
    }
    const later = (ms, fn) => timers.push(setTimeout(() => { if (el.isConnected) fn(); }, ms));
    const cheer = () => { if (!me) return; me.classList.remove("is-cheer"); void me.getBoundingClientRect(); me.classList.add("is-cheer"); };
    function barrage(n, gap) { for (let i = 0; i < n; i++) later(i * gap, () => launch(rnd(135, 425), rnd(80, 210))); }

    function midnight() {
      show = true; count.textContent = ""; el.classList.add("is-lit"); cheer();
      launch(140, 120, "willow"); launch(420, 120, "round"); later(250, () => launch(280, 90, "heart"));
      later(1000, () => { letters = { age: 0 }; glows.push({ x: 280, y: 110, colour: "#ffd76a", age: 0 }); boom(); });
      later(1900, () => { launch(110, 215, "paw"); launch(450, 215, "paw"); }); later(2500, () => barrage(14, 230));
      later(6600, goodbye);
      later(11500, () => hint.classList.add("is-on"));
      nextOwn = 11;
    }
    // The ending: the year moves up to make room, the team turns up, and the last line appears.
    function goodbye() {
      closing = true; el.classList.add("is-closing"); cheer();
      later(2600, () => { launch(150, 210, "heart"); launch(410, 210, "heart"); });
    }
    function play() {
      timers.forEach(clearTimeout); timers = []; rockets = []; sparks = []; glows = []; letters = null; show = false; closing = false; taps = 0; kindAt = 0;
      el.classList.remove("is-lit", "is-closing"); hint.classList.remove("is-on");
      [5, 4, 3, 2, 1].forEach((n, i) => later(700 + i * 900, () => { count.textContent = n; count.classList.remove("is-in"); void count.offsetWidth; count.classList.add("is-in"); tick(); }));
      later(5200, midnight);
    }

    function draw(dt, t) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.drawImage(back, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      for (const l of glows) { // each burst lights the sky, and the snow on the town below
        l.age += dt; const p = Math.max(0, 1 - l.age / 0.9); if (!p) continue;
        for (const [x, y, r, a] of [[l.x, l.y, 190, 0.34], [l.x, 415, 150, 0.2]]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, l.colour); q.addColorStop(1, "rgba(0,0,0,0)"); g.globalAlpha = p * a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
      }
      glows = glows.filter((l) => l.age < 0.9);
      for (const r of rockets) {
        r.age += dt; const p = Math.min(1, r.age / r.life); const e = 1 - (1 - p) ** 2; const ox = r.x; const oy = r.y;
        r.x = r.x0 + (r.tx - r.x0) * e; r.y = 405 + (r.ty - 405) * e;
        g.globalAlpha = 0.9; g.strokeStyle = "#ffe2a0"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(ox, oy + 9); g.lineTo(r.x, r.y); g.stroke();
        if (Math.random() < 0.6) spark(r.x, r.y + 6, rnd(-8, 8), rnd(10, 40), "#ffc56b", rnd(0.25, 0.5));
        if (p >= 1) { r.done = true; burst(r.tx, r.ty, r.kind, r.colour); }
      }
      rockets = rockets.filter((r) => !r.done);
      g.globalCompositeOperation = "source-over"; // added light would wash the colours out to white
      for (const s of sparks) {
        s.age += dt; const p = s.age / s.life; if (p >= 1) continue;
        const drag = Math.exp(-(s.shaped ? 2.1 : s.willow ? 1.5 : 1.9) * dt); s.vx *= drag; s.vy = s.vy * drag + (s.shaped ? 9 : s.willow ? 46 : 32) * dt;
        const k = s.willow ? 0.2 : 0.09; s.x += s.vx * dt; s.y += s.vy * dt;
        g.globalAlpha = (1 - p) ** 0.8 * (s.twinkle && p > 0.45 ? 0.35 + 0.65 * Math.abs(Math.sin(t * 22 + s.x)) : 1); g.strokeStyle = s.colour; g.lineWidth = s.shaped ? 4 : 2.8;
        g.beginPath(); g.moveTo(s.x - s.vx * k, s.y - s.vy * k); g.lineTo(s.x + 0.01, s.y); g.stroke();
      }
      sparks = sparks.filter((s) => s.age < s.life);
      if (letters) { // the year flies out from the middle, holds and glitters, then stays as a soft glow
        letters.age += dt; const a = letters.age; const e = 1 - (1 - Math.min(1, a / 0.8)) ** 3; const hold = 1;
        letters.k = (letters.k || 1) + ((closing ? 0.62 : 1) - (letters.k || 1)) * Math.min(1, dt * 3); const k = letters.k; const mid = 110 - (1 - k) * 52;
        digits.forEach(([x, y], i) => { const px = 280 + (x - 280) * e * k; const py = mid + (y - 110) * e * k; const tw = 0.8 + 0.2 * Math.sin(t * 5 + i * 1.7); g.globalAlpha = hold * 0.16; g.fillStyle = "#ffb43c"; g.beginPath(); g.arc(px, py, 6.5 * k, 0, 7); g.fill(); g.globalAlpha = hold * tw; g.fillStyle = (i + Math.floor(t * 4)) % 9 ? "#ffd15a" : "#fffbe8"; g.beginPath(); g.arc(px, py, (1.6 + tw * 1.1) * (0.3 + 0.7 * k), 0, 7); g.fill(); });
      }
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    }

    function frame(now) {
      if (!el.isConnected) { stop(); return; }
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (show) { nextOwn -= dt; if (nextOwn <= 0) { launch(rnd(135, 425), rnd(80, 225)); nextOwn = rnd(1.6, 3.4); } }
      draw(dt, now / 1000); raf = requestAnimationFrame(frame);
    }
    function stop() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = []; if (ac) { ac.close().catch(() => {}); ac = null; } }

    /* Sound: made here, no files. Quiet, and only after the button is pressed. */
    let ac = null; let on = false; let noise = null;
    const env = (node, v, len, at = 0) => { const q = ac.createGain(); const t = ac.currentTime + at; q.gain.setValueAtTime(0.0001, t); q.gain.exponentialRampToValueAtTime(v, t + 0.012); q.gain.exponentialRampToValueAtTime(0.0001, t + len); node.connect(q).connect(ac.destination); };
    function hiss(type, freq, v, len, at) { const n = ac.createBufferSource(); n.buffer = noise; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; n.connect(f); env(f, v, len, at); n.start(ac.currentTime + (at || 0), rnd(0, 0.5)); n.stop(ac.currentTime + (at || 0) + len + 0.05); }
    const tone = (f0, f1, v, len) => { const o = ac.createOscillator(); o.frequency.setValueAtTime(f0, ac.currentTime); o.frequency.exponentialRampToValueAtTime(f1, ac.currentTime + len); env(o, v, len); o.start(); o.stop(ac.currentTime + len + 0.05); };
    const boom = () => { if (!on || !ac) return; tone(95, 38, 0.22, 0.6); hiss("lowpass", 420, 0.3, 0.7); hiss("highpass", 3800, 0.035, 0.7, 0.18); };
    const whistle = () => { if (on && ac) tone(520, 1250, 0.018, 0.5); };
    const tick = () => { if (on && ac) tone(880, 860, 0.07, 0.16); };
    function sound(want) {
      on = want;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (on && !ac && Ctx) { ac = new Ctx(); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (!Ctx) on = false;
      return on;
    }

    // One finished moment: the year lit, a few bursts open. For the downloaded picture, and for people who prefer no motion.
    function pose() {
      rockets = []; sparks = []; glows = []; burst(120, 235, "heart", "#ff7f8e"); burst(440, 235, "paw", "#8fd3ff"); burst(280, 236, "round", "#c5b0ff");
      for (let i = 0; i < 16; i++) draw(0.04, 1); letters = { age: 2, k: 0.62 }; closing = true; draw(0.001, 1);
    }
    async function picture(roomImage) {
      const keep = [rockets, sparks, glows, letters, closing]; const was = on; on = false;
      pose();
      const out = document.createElement("canvas"); out.width = out.height = S * 2; const o = out.getContext("2d");
      o.drawImage(cv, 0, 0, S * 2, S * 2); o.drawImage(roomImage, 0, 0, S * 2, S * 2);
      [rockets, sparks, glows, letters, closing] = keep; on = was;
      return out;
    }

    const quiet = still();
    el.querySelector(".xm-ny-tap").addEventListener("click", (e) => {
      if (quiet || !show) return;
      const b = el.getBoundingClientRect(); const byKey = e.detail === 0; // Enter or Space has no place on the picture
      const x = byKey ? rnd(110, 450) : ((e.clientX - b.left) / b.width) * S; const y = byKey ? rnd(80, 200) : ((e.clientY - b.top) / b.height) * S;
      launch(Math.max(70, Math.min(490, x)), Math.max(50, Math.min(300, y))); hint.classList.remove("is-on"); taps += 1;
      if (taps % 10 === 0) { cheer(); letters = { age: 0, k: closing ? 0.62 : 1 }; barrage(12, 170); }
    });
    if (quiet) { el.classList.add("is-lit", "is-closing"); count.remove(); hint.remove(); el.querySelector(".xm-ny-tap").remove(); pose(); } else {
      const pics = [...el.querySelectorAll("svg image")].filter((i) => !i.closest(".xm-ny-mate")).map((i) => new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = i.getAttribute("href"); }));
      Promise.race([Promise.all(pics), new Promise((r) => setTimeout(r, 6000))]).then(() => { if (el.isConnected) play(); });
      raf = requestAnimationFrame(frame);
    }
    return { play, sound, picture, quiet };
  }

  window.dmeAdventNewYear = { html, mount };
})();
