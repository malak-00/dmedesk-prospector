/* Door 31: New Year's Eve at the window. The curtains stay closed for a countdown, then open on you with your pet beside you: you jump and
   fireworks go off over the town with the new year written in sparks; the rest of the team turns up for the ending. Tap the sky to set off more. The sky is a canvas; the room and the people are an svg over it.
   Sound is off until someone turns it on. */
(() => {
  "use strict";
  const A = window.dmeAdventArt;
  const S = 560; // the scene is a square, drawn in these units at any size
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const still = () => Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const COLOURS = ["#ffd76a", "#ff7f8e", "#8fd3ff", "#b9f29b", "#f7a8e0", "#c5b0ff", "#fff3d0"];

  /* ---------- the room and the people (svg) ---------- */

  // Caro's New Year paintings, a person with their pet beside them: standing with a sparkler, and jumping.
  // For each pose: width, height, and where the sparkler's tip is, in the picture's own pixels (all at one scale).
  const PARTY = {
    jasmine: { stand: [378, 512, 43, 136], jump: [360, 504, 38, 60] }, caroline: { stand: [396, 508, 41, 139], jump: [383, 514, 40, 68] },
    jane: { stand: [381, 510, 39, 118], jump: [390, 513, 38, 61] }, nora: { stand: [340, 509, 41, 147], jump: [361, 512, 43, 60] },
    selene: { stand: [428, 478, 43, 92], jump: [404, 473, 40, 39] }, ben: { stand: [421, 500, 40, 110], jump: [402, 487, 42, 53] },
    grant: { stand: [409, 479, 44, 93], jump: [415, 479, 39, 39] },
  };
  const paintedAs = (who) => { const ch = A.characterOf(who); return ch && PARTY[ch] ? ch : null; };
  const HAT = `<g transform="translate(0 -156) scale(0.551) translate(-128 -254)"><g clip-path="url(#nyHat)"><image href="avatar/advent/partyhat.webp" width="257" height="296"/></g></g>`;
  // Sparks flying off the sparkler: uneven, each with a bright end, so it crackles instead of looking like a wheel.
  const FIZZ = `<g class="xm-ny-fizz"><circle r="30" fill="url(#nySpark)" stroke="none"/>${[[10, 46], [52, 27], [95, 40], [128, 22], [170, 50], [214, 30], [251, 43], [292, 25], [328, 36]].map(([deg, q]) => { const t = (deg * Math.PI) / 180; const p = (k) => `${(Math.cos(t) * k).toFixed(1)} ${(Math.sin(t) * k).toFixed(1)}`; const [cx, cy] = p(q + 5).split(" "); return `<path d="M${p(q * 0.55)}L${p(q)}"/><circle cx="${cx}" cy="${cy}" r="2" fill="#fff6d2" stroke="none"/>`; }).join("")}</g>`;

  // One person, feet at x, y; h is the height of a 510-pixel painting. Without a painting: their round profile picture in a hat.
  function figure(who, x, y, h, i) {
    const ch = paintedAs(who);
    if (!ch) return `<g transform="translate(${x} ${y}) scale(${((h / 510) * (i ? 0.95 : 1.35)).toFixed(4)})"><g class="xm-ny-who" style="--i:${i}"><circle cy="-88" r="86" fill="#e8b84a" stroke="#4a2a18" stroke-width="3"/>${A.face(A.person(who), 0, -88, 78)}${HAT}</g></g>`;
    const pose = (name) => { const [w, ht, tx, ty] = PARTY[ch][name]; return `<g class="xm-ny-${name}" transform="translate(${-w / 2} ${-ht})"><image href="${A.charImg(ch, `newyear-${name}`)}" width="${w}" height="${ht}"/><g transform="translate(${tx} ${ty})">${FIZZ}</g></g>`; };
    return `<g transform="translate(${x} ${y}) scale(${(h / 510).toFixed(4)})"><g class="xm-ny-who" style="--i:${i}">${pose("stand")}${pose("jump")}</g></g>`;
  }
  // The ending: the whole team side by side in one line, you in the middle. Painted people first, each once; anyone
  // without a painting stands at an end of the line as a round picture, which takes less room.
  const LEFT = new Set(["norman", "jason"]); // painted before, but no longer on the team (Caro, 22 December)
  function lineUp(who) {
    const all = ((window.dmeAvatars && window.dmeAvatars.list && window.dmeAvatars.list()) || []).filter((p) => !/\((integration|system|bot)\)/i.test(String(p.name || ""))); // people only
    const mine = A.characterOf(who); const myId = A.person(who).userId || (who && who.userId); const seen = new Set(mine ? [mine] : []);
    const rest = all.map((p) => ({ p, ch: A.characterOf(p) })).filter(({ p, ch }) => { if (p.userId === myId || LEFT.has(ch) || (ch && seen.has(ch))) return false; if (ch) seen.add(ch); return true; }).map((m) => m.p);
    const left = []; const right = []; // filled from the middle outwards
    [...rest.filter(paintedAs), ...rest.filter((p) => !paintedAs(p))].forEach((p, i) => (i % 2 ? left : right).push(p));
    const row = [...left.reverse(), null, ...right]; // null is you
    const room = (p) => (p && !paintedAs(p) ? 0.66 : 1);
    const step = Math.min(80, 516 / row.reduce((n, p) => n + room(p), 0)); const h = step * 2.5;
    let x = 280 - (row.reduce((n, p) => n + room(p), 0) * step) / 2; let me = 280; let order = 0;
    const mates = row.map((p) => { const cx = x + (room(p) * step) / 2; x += room(p) * step; if (!p) { me = cx; return "ME"; } order += 1; const flat = !paintedAs(p); return `<g class="xm-ny-mate${flat ? " is-round" : ""}" style="--i:${order}">${figure(p, +(cx + (flat && cx > 280 ? 9 : 0)).toFixed(1), 500, h, order)}</g>`; });
    const rounds = mates.filter((m) => m.includes("is-round\"")); const drawn = mates.filter((m) => !m.includes("is-round\"")).reverse();
    return { mates: [...drawn, ...rounds], me, k: (h * 1.06) / 312 }; // painted people drawn right to left, so each pet sits in front of the next person; round pictures last, on top
  }

  function roomSvg(who, first) {
    const line = lineUp(who); // at the end the view pulls back: you get smaller and take your place in the line
    const me = `<g class="xm-ny-zoom" style="--x:${(line.me - 280).toFixed(1)}px;--k:${line.k.toFixed(3)}" data-place="translate(${line.me.toFixed(1)} 500) scale(${line.k.toFixed(3)}) translate(-280 -500)"><ellipse cx="280" cy="499" rx="104" ry="8" fill="#1d0709" opacity=".4"/>${figure(who, 280, 500, 312, 0)}</g>`;
    // The painted bulbs on the string, the lantern and the tree, glowing a little brighter in turn.
    const lights = [[58, 15, 9], [75, 30, 9], [104, 28, 9], [134, 27, 9], [168, 21, 10], [189, 33, 9], [212, 28, 9], [240, 19, 9], [262, 31, 9], [301, 20, 9], [323, 32, 9], [352, 20, 9], [380, 31, 9], [402, 18, 9], [429, 29, 9], [459, 33, 9], [499, 33, 9], [516, 17, 9], [541, 32, 9], [18, 320, 22], [544, 303, 9], [553, 323, 9], [527, 346, 9], [544, 385, 9], [530, 346, 8]];
    const glow = lights.map(([x, y, r], i) => `<circle class="xm-ny-bulb" style="animation-delay:-${((i * 0.83) % 2.6).toFixed(2)}s" cx="${x}" cy="${y}" r="${r * 1.7}" fill="url(#nySpark)"/>`).join("");
    const label = `Happy New Year, ${first}!`;
    return `<svg class="xm-ny-room" viewBox="0 0 ${S} ${S}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
        <clipPath id="nyHat"><path d="M84 0 H184 V70 L160 84 L198 206 L250 240 V296 H6 V240 L58 206 L96 84 L84 70 Z"/></clipPath>
        <radialGradient id="nySpark"><stop offset="0" stop-color="#fff3c4" stop-opacity=".85"/><stop offset=".45" stop-color="#ffc54d" stop-opacity=".4"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></radialGradient></defs>
      <image href="avatar/advent/scene/newyear-room.webp" width="${S}" height="${S}"/>${glow}
      ${line.mates.map((m) => (m === "ME" ? me : m)).join("")}
      <g class="xm-ny-banner"><path d="M84 516 L62 529 L84 548 H476 L498 529 L476 516 Z" fill="#101a45" stroke="#0a0f29" stroke-width="2"/><rect x="100" y="509" width="360" height="41" rx="9" fill="#1c2a68" stroke="#e8b84a" stroke-width="2.5"/>
        <text x="280" y="537" text-anchor="middle" font-size="${label.length > 26 ? 18 : 22}" font-weight="800" fill="#ffe3a0" font-family="Inter, system-ui, 'Segoe UI', sans-serif">${esc(label)}</text></g>
      <g class="xm-ny-bye"><text x="280" y="182" text-anchor="middle" font-size="30" font-weight="700" fill="#fff1c9" stroke="#0a1030" stroke-width="6" stroke-linejoin="round" paint-order="stroke" font-family="'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive">See you next year, love you <tspan fill="#ff7f8e">&#9829;</tspan></text></g></svg>`;
  }
  // Readies a copy of the room for the downloaded picture: the ending, everyone in the air.
  function stillRoom(svg) {
    svg.querySelectorAll(".xm-ny-stand").forEach((n) => n.remove());
    svg.querySelectorAll(".xm-ny-zoom").forEach((n) => n.setAttribute("transform", n.dataset.place));
    svg.querySelectorAll(".xm-ny-fizz").forEach((n) => { n.setAttribute("stroke", "#fff0b8"); n.setAttribute("stroke-width", "2.4"); n.setAttribute("stroke-linecap", "round"); });
  }

  const html = (who) => {
    const first = String((who && who.name) || A.person(who).name || "you").split(" ")[0];
    return `<div class="xm-ny" data-ny><canvas class="xm-ny-sky" width="${S}" height="${S}"></canvas>${roomSvg(who, first)}<b class="xm-ny-flash" aria-hidden="true"></b><b class="xm-ny-drape" aria-hidden="true"></b><b class="xm-ny-drape is-right" aria-hidden="true"></b><b class="xm-ny-count" aria-hidden="true"></b>
      <button type="button" class="xm-ny-tap" aria-label="Set off a firework"></button><div class="xm-ny-hint" aria-hidden="true">Tap the sky for fireworks</div></div>`;
  };

  /* ---------- the sky (drawn once; the town is in the painted room, whose sky is see-through) ---------- */

  function paintSky(g) {
    let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // the same stars every time
    const sky = g.createLinearGradient(0, 40, 0, 285);
    sky.addColorStop(0, "#010f28"); sky.addColorStop(0.7, "#011e4c"); sky.addColorStop(1, "#02295c"); // the painting's own blues
    g.fillStyle = sky; g.fillRect(0, 0, S, S); g.fillStyle = "#fff";
    for (let i = 0; i < 110; i++) { g.globalAlpha = 0.3 + r() * 0.6; g.beginPath(); g.arc(95 + r() * 385, 42 + r() * 215, 0.4 + r() * 0.8, 0, 7); g.fill(); }
    g.globalAlpha = 0.95;
    for (let i = 0; i < 14; i++) { const x = 105 + r() * 365; const y = 50 + r() * 180; const q = 2.5 + r() * 2.5; g.beginPath(); g.moveTo(x, y - q); g.quadraticCurveTo(x, y, x + q, y); g.quadraticCurveTo(x, y, x, y + q); g.quadraticCurveTo(x, y, x - q, y); g.quadraticCurveTo(x, y, x, y - q); g.fill(); }
    g.globalAlpha = 1;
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
    const cv = el.querySelector("canvas"); const count = el.querySelector(".xm-ny-count"); const flash = el.querySelector(".xm-ny-flash"); const hint = el.querySelector(".xm-ny-hint");
    const quiet = still();
    const year = String(opts.year || new Date().getFullYear() + 1);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = S * dpr;
    const g = cv.getContext("2d");
    const back = document.createElement("canvas"); back.width = back.height = S * dpr;
    const bg = back.getContext("2d"); bg.scale(dpr, dpr); paintSky(bg);
    let rockets = []; let sparks = []; let glows = []; let letters = null; let timers = []; let taps = 0; let last = 0; let nextOwn = 0; let nextCheer = 11; let show = false; let closing = false; let raf = 0;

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
      if (!quiet) { flash.style.setProperty("--c", c); flash.classList.remove("is-on"); void flash.offsetWidth; flash.classList.add("is-on"); } // and lights the room
      if (kind === "paw") { PAW.forEach(([px, py, r, n]) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const q = r * (i % 2 ? 1 : 0.6); spark(x, y, (px + Math.cos(a) * q) * 105, (py + Math.sin(a) * q * 0.85) * 105, c, rnd(1.5, 1.9), { shaped: true }); } }); return; }
      if (SHAPES[kind]) { for (let i = 0; i < 64; i++) { const [ax, ay] = SHAPES[kind]((i / 64) * Math.PI * 2 + 0.0001); spark(x, y, ax * 112, ay * 112, c, rnd(1.4, 1.8), { shaped: true }); } if (kind === "ring") for (let i = 0; i < 26; i++) { const a = rnd(0, 7); const v = rnd(8, 40); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, c2, rnd(0.9, 1.4)); } return; }
      const willow = kind === "willow";
      for (let i = 0; i < (willow ? 80 : 96); i++) { const a = rnd(0, Math.PI * 2); const v = (willow ? 130 : 175) * Math.sqrt(rnd(0.06, 1)); spark(x, y, Math.cos(a) * v, Math.sin(a) * v, willow ? "#ffd27a" : i % 3 ? c : c2, willow ? rnd(1.9, 2.8) : rnd(1, 1.7), { willow, twinkle: i % 4 === 0 }); }
    }
    const KINDS = ["round", "heart", "willow", "paw", "round", "star", "ring"];
    let kindAt = 0;
    function launch(x, y, kind) {
      const from = Math.max(110, Math.min(455, x + rnd(-40, 40)));
      rockets.push({ x: from, y: 330, x0: from, tx: x, ty: y, age: 0, life: rnd(0.55, 0.75), kind: kind || KINDS[kindAt++ % KINDS.length], colour: pick(COLOURS) });
      whistle();
    }
    const later = (ms, fn) => timers.push(setTimeout(() => { if (el.isConnected) fn(); }, ms));
    let cheering = 0;
    const cheer = () => { clearTimeout(cheering); el.classList.remove("is-cheer"); void el.offsetWidth; el.classList.add("is-cheer"); cheering = setTimeout(() => el.classList.remove("is-cheer"), 5200); };
    function barrage(n, gap) { for (let i = 0; i < n; i++) later(i * gap, () => launch(rnd(125, 440), rnd(75, 205))); }

    function midnight() {
      show = true; count.textContent = ""; el.classList.add("is-lit"); later(450, cheer);
      launch(135, 120, "willow"); launch(430, 120, "round"); later(250, () => launch(280, 90, "heart"));
      later(1000, () => { letters = { age: 0 }; glows.push({ x: 280, y: 90, colour: "#ffd76a", age: 0 }); boom(); });
      later(1900, () => { launch(170, 185, "paw"); launch(400, 185, "paw"); }); later(2500, () => barrage(14, 230));
      later(6600, goodbye);
      later(11500, () => hint.classList.add("is-on"));
      nextOwn = 11;
    }
    // The ending: the year moves up to make room, the team turns up, and the last line appears.
    function goodbye() {
      closing = true; nextCheer = 11; el.classList.add("is-closing");
      later(2600, () => { launch(280, 245, "heart"); launch(150, 225, "round"); launch(410, 225, "round"); cheer(); });
    }
    function play() {
      timers.forEach(clearTimeout); timers = []; rockets = []; sparks = []; glows = []; letters = null; show = false; closing = false; taps = 0; kindAt = 0;
      el.classList.remove("is-lit", "is-closing", "is-cheer"); hint.classList.remove("is-on");
      [5, 4, 3, 2, 1].forEach((n, i) => later(1000 + i * 900, () => { count.textContent = n; count.classList.remove("is-in"); void count.offsetWidth; count.classList.add("is-in"); tick(); }));
      later(5500, midnight);
    }

    function draw(dt, t) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.drawImage(back, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      const share = Math.min(1, 2.2 / (glows.length || 1)); // many at once share the light, or the night turns to day
      for (const l of glows) { // each burst lights the sky, and the snow on the town below
        l.age += dt; const p = Math.max(0, 1 - l.age / 0.9); if (!p) continue;
        for (const [x, y, r, a] of [[l.x, l.y, 190, 0.34], [l.x, 270, 150, 0.2]]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, l.colour); q.addColorStop(1, "rgba(0,0,0,0)"); g.globalAlpha = p * a * share; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
      }
      glows = glows.filter((l) => l.age < 0.9);
      for (const r of rockets) {
        r.age += dt; const p = Math.min(1, r.age / r.life); const e = 1 - (1 - p) ** 2; const ox = r.x; const oy = r.y;
        r.x = r.x0 + (r.tx - r.x0) * e; r.y = 330 + (r.ty - 330) * e;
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
        const k = 0.68; const mid = 90;
        digits.forEach(([x, y], i) => { const px = 280 + (x - 280) * e * k; const py = mid + (y - 110) * e * k; const tw = 0.8 + 0.2 * Math.sin(t * 5 + i * 1.7); g.globalAlpha = hold * 0.16; g.fillStyle = "#ffb43c"; g.beginPath(); g.arc(px, py, 6.5 * k, 0, 7); g.fill(); g.globalAlpha = hold * tw; g.fillStyle = (i + Math.floor(t * 4)) % 9 ? "#ffd15a" : "#fffbe8"; g.beginPath(); g.arc(px, py, (1.6 + tw * 1.1) * (0.3 + 0.7 * k), 0, 7); g.fill(); });
      }
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    }

    function frame(now) {
      if (!el.isConnected) { stop(); return; }
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (show) { nextOwn -= dt; if (closing) { nextCheer -= dt; if (nextCheer <= 0) { cheer(); nextCheer = 11; } } if (nextOwn <= 0) { launch(rnd(125, 440), rnd(75, 210)); nextOwn = rnd(1.6, 3.4); } }
      draw(dt, now / 1000); raf = requestAnimationFrame(frame);
    }
    function stop() { cancelAnimationFrame(raf); timers.forEach(clearTimeout); clearTimeout(cheering); timers = []; if (ac) { ac.close().catch(() => {}); ac = null; } }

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
      rockets = []; sparks = []; glows = []; burst(125, 105, "round", "#8fd3ff"); burst(442, 105, "round", "#f7a8e0"); burst(280, 250, "heart", "#ff7f8e"); burst(155, 235, "round", "#ffd76a"); burst(405, 235, "round", "#b9f29b");
      for (let i = 0; i < 16; i++) draw(0.04, 1); letters = { age: 2 }; closing = true; draw(0.001, 1);
    }
    async function picture(roomImage) {
      const keep = [rockets, sparks, glows, letters, closing]; const was = on; on = false;
      pose();
      const out = document.createElement("canvas"); out.width = out.height = S * 2; const o = out.getContext("2d");
      o.drawImage(cv, 0, 0, S * 2, S * 2); o.drawImage(roomImage, 0, 0, S * 2, S * 2);
      [rockets, sparks, glows, letters, closing] = keep; on = was;
      return out;
    }

    el.querySelector(".xm-ny-tap").addEventListener("click", (e) => {
      if (quiet || !show) return;
      const b = el.getBoundingClientRect(); const byKey = e.detail === 0; // Enter or Space has no place on the picture
      const x = byKey ? rnd(110, 450) : ((e.clientX - b.left) / b.width) * S; const y = byKey ? rnd(80, 200) : ((e.clientY - b.top) / b.height) * S;
      launch(Math.max(110, Math.min(455, x)), Math.max(55, Math.min(235, y))); hint.classList.remove("is-on"); taps += 1;
      if (taps % 10 === 0) { cheer(); letters = { age: 0 }; barrage(12, 170); }
    });
    if (quiet) { el.classList.add("is-lit", "is-closing"); count.remove(); hint.remove(); el.querySelector(".xm-ny-tap").remove(); pose(); } else {
      const pics = [...el.querySelectorAll("svg image")].filter((i) => !i.closest(".xm-ny-mate")).map((i) => new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = i.getAttribute("href"); }));
      Promise.race([Promise.all(pics), new Promise((r) => setTimeout(r, 6000))]).then(() => { if (el.isConnected) play(); });
      raf = requestAnimationFrame(frame);
    }
    return { play, sound, picture, quiet };
  }

  window.dmeAdventNewYear = { html, mount, stillRoom };
})();
