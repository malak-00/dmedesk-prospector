/* The advent calendar's six Christmas games, built from Caro's paintings and starring the player's own picture:
   catch the presents, a snowball fight with Caro, decorate the tree, find yourself in the snow, a team memory
   match and a sliding puzzle of your festive picture.
   Shared pieces: a 3-2-1 countdown before the timed games, a timer bar, pop-up points, and 1 to 3 stars at the end.
   dmeAdventGames.play(key, stage, ctx, onEnd) starts one and returns a stop function;
   ctx = { me, team: [avatars], worn, variant, design }. onEnd({ won, label, stars }) when it ends. */
(function () {
  "use strict";

  const A = window.dmeAdventArt;
  const L = window.dmeGameLogic;
  if (!A) return;
  const rand = Math.random;
  const esc = (s) => (typeof escapeHtml === "function" ? escapeHtml(s) : String(s == null ? "" : s));

  const KIT = "avatar/advent/kit/";
  const kimg = (name, style = "", cls = "") => `<img${cls ? ` class="${cls}"` : ""} src="${KIT}${name}.webp" alt="" draggable="false" style="${style}">`;
  const faceSvg = (who, size, worn, variant, design) => A.wearing(who, worn || "", variant || 0, design, size);
  const plainFace = (who, size) => `<svg viewBox="-42 -42 84 84" width="${size}" height="${size}" aria-hidden="true">${A.face(A.person(who), 0, 0, 40)}</svg>`;
  const pick = (list) => list[Math.floor(rand() * list.length)];

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const others = (ctx) => (ctx.team || []).filter((t) => !ctx.me || t.userId !== ctx.me.userId);

  /* ---------- shared pieces ---------- */

  // The top bar: a score and, for timed games, a bar that empties as time runs out.
  function hud(stage, { label, goal, seconds }) {
    const bar = document.createElement("div");
    bar.className = "xm-g-hud";
    bar.innerHTML = `<span class="xm-g-score"><b data-n>0</b>${goal ? ` / ${goal}` : ""} <small>${esc(label)}</small></span>
      ${seconds ? `<span class="xm-g-time"><i data-bar></i></span><span class="xm-g-secs" data-t>${seconds}s</span>` : ""}`;
    stage.prepend(bar);
    const n = bar.querySelector("[data-n]");
    return {
      score(v) { n.textContent = v; n.classList.remove("is-bump"); void n.offsetWidth; n.classList.add("is-bump"); },
      time(leftMs) {
        if (!seconds) return;
        const f = Math.max(0, leftMs / (seconds * 1000));
        bar.querySelector("[data-bar]").style.transform = `scaleX(${f})`;
        bar.querySelector("[data-bar]").classList.toggle("is-low", f < 0.25);
        bar.querySelector("[data-t]").textContent = `${Math.max(0, Math.ceil(leftMs / 1000))}s`;
      },
    };
  }

  // "+1", "Hit!", "-3s"... floating up from a point in a field.
  function popText(field, x, y, text, cls = "") {
    const el = document.createElement("span");
    el.className = `xm-g-pop ${cls}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    field.append(el);
    setTimeout(() => el.remove(), 900);
  }

  // 3, 2, 1, Go! over the play area, then the game starts.
  function countdown(field, later, go) {
    const el = document.createElement("div");
    el.className = "xm-g-count";
    field.append(el);
    const steps = ["3", "2", "1", "Go!"];
    const step = (i) => {
      if (i >= steps.length) { el.remove(); go(); return; }
      el.textContent = steps[i];
      el.classList.remove("is-on"); void el.offsetWidth; el.classList.add("is-on");
      later.wait(() => step(i + 1), i === steps.length - 1 ? 450 : 650);
    };
    step(0);
  }

  const starsFor = (value, [one, two, three]) => (value >= three ? 3 : value >= two ? 2 : value >= one ? 1 : 0);

  /* ---------- the games ---------- */

  const GAMES = {
    // Catch the presents: steer your picture under the falling presents. Gold stars are worth 3; avoid the ice.
    catch(stage, ctx, end, later) {
      const goal = 20; const seconds = 30;
      stage.innerHTML = `<div class="xm-g-field xm-g-catchfield" tabindex="0" aria-label="Move with the mouse, your finger or the arrow keys">
          <div class="xm-g-catcher"><svg viewBox="0 0 240 376" aria-hidden="true">${A.face(A.person(ctx.me), 108, 52, 44)}<image href="avatar/advent/stocking.webp" x="0" y="14" width="238" height="360"/></svg></div></div>
        <div class="xm-g-hint">Presents are 1, gold stars are 3. Dodge the ice, it freezes you.</div>`;
      const h = hud(stage, { label: "points", goal, seconds });
      const field = stage.querySelector(".xm-g-field");
      const catcher = stage.querySelector(".xm-g-catcher");
      const W = () => field.clientWidth; const H = () => field.clientHeight;
      let target = W() / 2; let x = target; let score = 0; let combo = 0; let frozenUntil = 0;
      const items = [];
      field.addEventListener("pointermove", (e) => { const r = field.getBoundingClientRect(); target = e.clientX - r.left; });
      field.addEventListener("pointerdown", (e) => { const r = field.getBoundingClientRect(); target = e.clientX - r.left; });
      field.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") target -= 40; else if (e.key === "ArrowRight") target += 40; else return; e.preventDefault(); });
      field.focus();
      const KINDS = [["../present", 1, 0.62], ["orn-red", 1, 0.12], ["orn-gold", 1, 0.08], ["orn-gingerbread", 1, 0.06], ["orn-star", 3, 0.07], ["sb-ice", -1, 0.05]];
      const spawn = (elapsed) => {
        let r = rand(); let k = KINDS[0];
        for (const kind of KINDS) { if ((r -= kind[2]) <= 0) { k = kind; break; } }
        const el = document.createElement("div");
        el.className = `xm-g-gift${k[1] === 3 ? " is-gold" : ""}${k[1] < 0 ? " is-ice" : ""}`;
        el.innerHTML = kimg(k[0], "width:100%;height:100%;object-fit:contain");
        field.append(el);
        items.push({ el, value: k[1], gx: 20 + rand() * (W() - 40), gy: -40, v: 0.10 + rand() * 0.05 + elapsed / 320000, spin: (rand() - 0.5) * 0.25, a: 0 });
      };
      const start = () => {
        let last = performance.now(); const startedAt = last; let spawnIn = 0;
        const frame = (now) => {
          const dt = Math.min(40, now - last); last = now;
          const elapsed = now - startedAt; const left = seconds * 1000 - elapsed;
          h.time(left);
          if (now > frozenUntil) x += (Math.max(36, Math.min(W() - 36, target)) - x) * Math.min(1, dt / 70);
          catcher.style.transform = `translateX(${x - 38}px) rotate(${Math.max(-8, Math.min(8, (target - x) / 12))}deg)`;
          catcher.classList.toggle("is-frozen", now < frozenUntil);
          spawnIn -= dt;
          if (spawnIn <= 0) { spawn(elapsed); spawnIn = Math.max(320, 600 - elapsed / 70) + rand() * 240; }
          for (let i = items.length - 1; i >= 0; i -= 1) {
            const g = items[i]; g.gy += g.v * dt; g.a += g.spin * dt;
            g.el.style.transform = `translate(${g.gx - 18}px, ${g.gy}px) rotate(${g.a}deg)`;
            const catchY = H() - 122; // the stocking's fur cuff
            if (g.gy > catchY - 14 && g.gy < catchY + 24 && Math.abs(g.gx - (x - 4)) < 42) {
              if (g.value < 0) { frozenUntil = now + 900; combo = 0; score = Math.max(0, score - 1); popText(field, x, catchY, "Brrr! -1", "is-bad"); }
              else { combo += 1; const pts = g.value + (combo >= 5 ? 1 : 0); score += pts; popText(field, g.gx, catchY, combo >= 5 ? `+${pts} combo!` : `+${pts}`, g.value === 3 ? "is-gold" : ""); }
              h.score(score); g.el.remove(); items.splice(i, 1);
            } else if (g.gy > H()) { if (g.value > 0) combo = 0; g.el.remove(); items.splice(i, 1); }
          }
          if (score >= goal) return end({ won: true, label: `${score} points with ${Math.ceil(left / 1000)} seconds to spare`, stars: starsFor(left, [0, 6000, 12000]) });
          if (left <= 0) return end({ won: false, label: `${score} of ${goal} points`, stars: starsFor(score, [goal * 0.5, goal * 0.75, goal]) });
          later.frame(frame);
        };
        later.frame(frame);
      };
      countdown(field, later, start);
    },

    // Snowball fight: Caro pops up from behind the snow forts and the trees all over the hill. Throw before she ducks.
    // Snowmen pop up too: don't hit them.
    snowball(stage, ctx, end, later) {
      const goal = 10; const seconds = 35;
      // cover picture, left %, bottom %, width %, where Caro comes from (up: over the top, left/right: round the side)
      const SPOTS = [
        ["sb-mound", 2, 4, 34, "up"], ["sb-pile", 36, 2, 28, "up"], ["sb-mound", 64, 4, 34, "up"],
        ["sb-block", 10, 34, 16, "up"], ["tree", 32, 30, 13, "right"], ["sb-pyramid", 50, 36, 13, "up"], ["tree", 72, 32, 12, "left"],
      ];
      stage.innerHTML = `<div class="xm-g-field xm-g-fort" aria-label="Click to throw a snowball">
          <img class="xm-g-hill" src="avatar/advent/scene/hill.webp" alt="" draggable="false">
          ${SPOTS.map(([img, x, y, w, from], i) => `<div class="xm-g-hide from-${from}" data-i="${i}" style="left:${x}%;bottom:${y}%;width:${w}%;z-index:${10 - Math.round(y / 10)}">
            <div class="xm-g-peeker"><img class="xm-g-caro" src="avatar/bd-christmas.webp" alt="" draggable="false"><span class="xm-g-splat"></span></div>${kimg(img, "", "xm-g-cover")}</div>`).join("")}
          <div class="xm-g-aim">${kimg("sb-crosshair")}</div></div>
        <div class="xm-g-hint">Click Caro before she ducks. Leave the snowmen alone!</div>`;
      const h = hud(stage, { label: "hits", goal, seconds });
      const field = stage.querySelector(".xm-g-fort");
      const aim = stage.querySelector(".xm-g-aim");
      const hides = [...stage.querySelectorAll(".xm-g-hide")];
      const SNOWMEN = [1, 2, 3, 4, 5, 6, 7].map((n) => `${KIT}snowman-${n}.webp`);
      let hits = 0; let throws = 0; let combo = 0; let startedAt = 0; let running = false;
      field.addEventListener("pointermove", (e) => { const r = field.getBoundingClientRect(); aim.style.transform = `translate(${e.clientX - r.left - 30}px, ${e.clientY - r.top - 30}px)`; aim.style.opacity = "1"; });
      field.addEventListener("pointerleave", () => { aim.style.opacity = "0"; });

      // Someone pops up at a free spot for a while: Caro most of the time, a snowman now and then.
      const popUp = () => {
        if (!running) return;
        const free = hides.filter((x) => !x.classList.contains("is-up") && !x.classList.contains("is-hit"));
        if (free.length) {
          const spot = pick(free);
          const decoy = rand() < 0.18;
          const img = spot.querySelector(".xm-g-caro");
          img.src = decoy ? pick(SNOWMEN) : "avatar/bd-christmas.webp";
          spot.dataset.who = decoy ? "snowman" : "caro";
          spot.classList.add("is-up");
          const elapsed = Date.now() - startedAt;
          const stay = Math.max(1500, 2000 - elapsed / 70); // never less than a second and a half
          later.wait(() => spot.classList.remove("is-up"), stay);
        }
        const elapsed = Date.now() - startedAt;
        later.wait(popUp, Math.max(800, 1100 - elapsed / 90) + rand() * 250);
      };

      field.addEventListener("click", (e) => {
        if (!running) return;
        const r = field.getBoundingClientRect();
        const tx = e.clientX - r.left; const ty = e.clientY - r.top;
        throws += 1;
        const ball = document.createElement("div");
        ball.className = "xm-g-ball"; ball.innerHTML = kimg("sb-ball");
        field.append(ball);
        const sx = r.width / 2; const sy = r.height + 20; const peak = Math.min(sy, ty) - 70;
        const anim = ball.animate([
          { transform: `translate(${sx - 18}px, ${sy}px) scale(1.6)` },
          { transform: `translate(${(sx + tx) / 2 - 18}px, ${peak}px) scale(1.1)`, offset: 0.5 },
          { transform: `translate(${tx - 18}px, ${ty - 18}px) scale(0.7)` },
        ], { duration: 300, easing: "ease-out" });
        anim.onfinish = () => {
          ball.remove();
          if (!running) return;
          const hitEl = document.elementFromPoint(e.clientX, e.clientY);
          const spot = hitEl && hitEl.closest(".xm-g-caro") ? hitEl.closest(".xm-g-hide") : null;
          const puff = document.createElement("span");
          puff.className = "xm-g-puff"; puff.style.left = `${tx}px`; puff.style.top = `${ty}px`;
          field.append(puff); setTimeout(() => puff.remove(), 600);
          if (!spot || !spot.classList.contains("is-up")) { combo = 0; return; }
          spot.classList.remove("is-up"); spot.classList.add("is-hit");
          later.wait(() => spot.classList.remove("is-hit"), 650);
          if (spot.dataset.who === "snowman") { combo = 0; hits = Math.max(0, hits - 1); h.score(hits); popText(field, tx, ty, "Not the snowman! -1", "is-bad"); return; }
          combo += 1; hits += 1; h.score(hits);
          popText(field, tx, ty, combo >= 3 ? `Hit! x${combo}` : "Hit!", combo >= 3 ? "is-gold" : "");
          if (hits >= goal) { running = false; const left = seconds * 1000 - (Date.now() - startedAt); end({ won: true, label: `${hits} hits from ${throws} snowballs. Caro is covered in snow`, stars: starsFor(hits / throws, [0, 0.55, 0.8]) || 1, delay: 500 }); }
        };
      });
      const tick = () => {
        const left = seconds * 1000 - (Date.now() - startedAt);
        h.time(left);
        if (!running) return;
        if (left <= 0) { running = false; return end({ won: false, label: `${hits} of ${goal}. Caro got away this time`, stars: starsFor(hits, [goal * 0.5, goal * 0.75, goal]) }); }
        later.wait(tick, 100);
      };
      countdown(field, later, () => { running = true; startedAt = Date.now(); popUp(); tick(); });
    },

    // Decorate the tree: a cosy room with a bare tree. Hang baubles anywhere on the branches (tap a branch, or drag one
    // on), drape lights and garland from branch to branch and put presents underneath. Then light it up: the room
    // dims, the lights glow and you land on top as the star. The finished tree can be downloaded.
    tree(stage, ctx, end, later) {
      const T = { x: 60, y: 50, w: 280, h: 350 }; // where the tree painting sits in the 400 x 470 room
      const ORNS = ["orn-red", "orn-gold", "orn-blue", "orn-green", "orn-stripe", "orn-star", "orn-candycane", "orn-gingerbread", "orn-snowman", "orn-reindeer", "orn-stocking", "orn-snowflake"];
      const GIFTS = [["present", 0], ["present", 150], ["present", 250], ["st-gift", 0], ["st-gift", 130], ["st-gift", 220]];
      const giftSrc = (n) => (n === "present" ? "avatar/advent/present.webp" : `${KIT}${n}.webp`);
      const BULBS = { red: "#ff5a5a", yellow: "#ffe27a", blue: "#7cc4ff", green: "#7dff9a", amber: "#ffb347" };
      const BEADS = { gold: ["#d9a62e", "#fff1b8"], red: ["#c8303c", "#ffb0b6"], silver: ["#b9c3ce", "#ffffff"] };
      const HINTS = {
        orn: "Tap a branch to hang it, or drag it onto the tree. Tap a bauble on the tree to take it off.",
        lights: "Tap one branch, then another, to drape a string of lights between them.",
        garland: "Tap one branch, then another, to drape the garland between them.",
        gift: "Tap the floor under the tree to put a present there. Tap one to take it away.",
      };
      let tool = { t: "orn", n: ORNS[0] };
      let pending = null; let lit = false; let uid = 0; let busy = false;
      const placed = []; // { id, t } in the order they went on, for Undo

      const snow = Array.from({ length: 16 }, (_, i) => `<circle class="xm-tg-flake" cx="${(i * 23) % 92 + 3}" cy="0" r="${(1 + (i % 3) * 0.6).toFixed(1)}" fill="#fff" style="animation-delay:-${(i * 0.71).toFixed(2)}s;animation-duration:${5 + (i % 4)}s"/>`).join("");
      const glows = Object.entries(BULBS).map(([k, c]) => `<radialGradient id="tgG-${k}"><stop offset="0" stop-color="${c}" stop-opacity="0.95"/><stop offset="0.4" stop-color="${c}" stop-opacity="0.45"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("");
      const hues = [...new Set(GIFTS.map((g) => g[1]).filter(Boolean))].map((h) => `<filter id="tgHue${h}"><feColorMatrix type="hueRotate" values="${h}"/></filter>`).join("");
      stage.innerHTML = `<div class="xm-tg">
        <svg class="xm-tg-room" viewBox="0 0 400 470" role="img" aria-label="Your Christmas tree, in a cosy room">
          <defs>
            <linearGradient id="tgWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7e9d4"/><stop offset="1" stop-color="#ebcfab"/></linearGradient>
            <pattern id="tgPaper" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="13" height="26" fill="#c0563f" fill-opacity="0.06"/><circle cx="19.5" cy="13" r="1.6" fill="#b88a3a" fill-opacity="0.25"/></pattern>
            <linearGradient id="tgFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8744a"/><stop offset="1" stop-color="#7a4d2c"/></linearGradient>
            <linearGradient id="tgSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2850"/><stop offset="1" stop-color="#43608f"/></linearGradient>
            <radialGradient id="tgWarm"><stop offset="0" stop-color="#ffcf6b" stop-opacity="0.7"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>
            <radialGradient id="tgStarGlow"><stop offset="0" stop-color="#fff3b0" stop-opacity="0.95"/><stop offset="1" stop-color="#ffd54a" stop-opacity="0"/></radialGradient>
            <clipPath id="tgWin"><rect width="96" height="84"/></clipPath>
            ${glows}${hues}
          </defs>
          <rect width="400" height="400" fill="url(#tgWall)"/><rect width="400" height="400" fill="url(#tgPaper)"/>
          <rect y="400" width="400" height="70" fill="url(#tgFloor)"/>
          <path d="M0 420H400M0 442H400M0 461H400M90 400V420M250 420V442M150 442V461M330 461V470" stroke="#000" stroke-opacity="0.13" stroke-width="1.2"/>
          <rect y="391" width="400" height="10" fill="#fff6e8"/><rect y="400" width="400" height="2" fill="#000" fill-opacity="0.12"/>
          <g transform="translate(24 66)"><rect width="96" height="84" fill="url(#tgSky)"/><g clip-path="url(#tgWin)">${snow}</g></g>
          <image href="avatar/advent/window.webp" x="17" y="58" width="110" height="98"/>
          <image href="avatar/advent/wreath.webp" x="296" y="60" width="86" height="82"/>
          <ellipse cx="200" cy="437" rx="168" ry="25" fill="#a82d37"/><ellipse cx="200" cy="437" rx="150" ry="19" fill="none" stroke="#f6c945" stroke-width="2" stroke-dasharray="6 5"/>
          <ellipse cx="200" cy="404" rx="90" ry="9" fill="#000" fill-opacity="0.18"/>
          <image href="${KIT}tree.webp" x="${T.x}" y="${T.y}" width="${T.w}" height="${T.h}"/>
          <g data-layer="drape"></g><g data-layer="orn"></g><g data-layer="gift"></g>
          <rect class="xm-tg-dim" width="400" height="470" fill="#0b1433" fill-opacity="0" pointer-events="none"/>
          <ellipse class="xm-tg-warm" cx="200" cy="250" rx="190" ry="210" fill="url(#tgWarm)" opacity="0" pointer-events="none"/>
          <g data-layer="lights"></g><g data-layer="star"></g><g data-layer="pending" pointer-events="none"></g>
        </svg>
        <div class="xm-tg-tools" data-tools>
          <div class="xm-tg-tabs">${[["orn", "Baubles"], ["drape", "Lights &amp; garland"], ["gift", "Presents"]].map(([k, l], i) => `<button type="button" class="xm-tg-tab${i ? "" : " is-on"}" data-tab="${k}">${l}</button>`).join("")}</div>
          <div class="xm-tg-tray" data-tray></div>
        </div>
        <div class="xm-g-hint" data-hint>${HINTS.orn}</div>
        <div class="xm-tg-actions" data-actions></div>
      </div>`;
      const h = hud(stage, { label: "decorations" });
      const wrap = stage.querySelector(".xm-tg");
      const svg = stage.querySelector(".xm-tg-room");
      const layer = (k) => svg.querySelector(`[data-layer="${k}"]`);
      const hint = stage.querySelector("[data-hint]");
      const tray = stage.querySelector("[data-tray]");

      // Which points are on the branches: read from the painting's own transparency.
      let mask = null;
      const treeImg = new Image();
      treeImg.onload = () => {
        try {
          const c = document.createElement("canvas"); c.width = treeImg.naturalWidth; c.height = treeImg.naturalHeight;
          const g = c.getContext("2d"); g.drawImage(treeImg, 0, 0);
          mask = { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
        } catch (err) { mask = null; }
      };
      treeImg.src = `${KIT}tree.webp`;
      function onTree(x, y) {
        if (y < T.y + 14 || y > T.y + T.h * 0.89) return false; // not the very tip, not the trunk
        if (!mask) return Math.abs(x - 200) < ((y - T.y) / T.h) * (T.w / 2);
        const ix = Math.round(((x - T.x) / T.w) * mask.w); const iy = Math.round(((y - T.y) / T.h) * mask.h);
        if (ix < 0 || iy < 0 || ix >= mask.w || iy >= mask.h) return false;
        return mask.data[(iy * mask.w + ix) * 4 + 3] > 140;
      }
      const onFloor = (x, y) => y > 398 && y < 464 && x > 36 && x < 364;

      const count = () => { h.score(placed.length); actions(); };
      const say = (text) => { hint.textContent = text; };
      function nudge(e, text) {
        const r = wrap.getBoundingClientRect();
        popText(wrap, e.clientX - r.left, e.clientY - r.top - 10, text, "is-bad");
      }
      function toSvg(e) {
        const r = svg.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * 400, y: ((e.clientY - r.top) / r.height) * 470 };
      }

      /* ---------- putting things on ---------- */
      function hang(name, x, y) {
        const id = ++uid; const f = (n) => n.toFixed(1);
        layer("orn").insertAdjacentHTML("beforeend", `<g data-id="${id}" data-kind="orn"><g class="xm-tg-pop" style="transform-origin:${f(x)}px ${f(y)}px"><g class="xm-tg-swing" style="transform-origin:${f(x)}px ${f(y - 4)}px;animation-delay:-${(rand() * 3).toFixed(2)}s">
          <line x1="${f(x)}" y1="${f(y - 4)}" x2="${f(x)}" y2="${f(y + 3)}" stroke="#a7843a" stroke-width="1.1"/>
          <image href="${KIT}${name}.webp" x="${f(x - 14)}" y="${f(y + 1)}" width="28" height="35" preserveAspectRatio="xMidYMin meet"/></g></g></g>`);
        placed.push({ id, t: "orn" }); count();
      }
      function wrapGift(name, hue, x, y) {
        const id = ++uid; const f = (n) => n.toFixed(1);
        const big = name === "present" ? 54 : 46;
        const el = `<g data-id="${id}" data-kind="gift" data-y="${f(y)}"><g class="xm-tg-pop" style="transform-origin:${f(x)}px ${f(y)}px"><ellipse cx="${f(x)}" cy="${f(y - 1)}" rx="${big * 0.42}" ry="4" fill="#000" fill-opacity="0.22"/>
          <image href="${giftSrc(name)}" x="${f(x - big / 2)}" y="${f(y - big)}" width="${big}" height="${big}" preserveAspectRatio="xMidYMax meet"${hue ? ` filter="url(#tgHue${hue})"` : ""}/></g></g>`;
        // Presents further forward sit in front of the ones behind them.
        const after = [...layer("gift").children].find((g) => Number(g.dataset.y) > y);
        if (after) after.insertAdjacentHTML("beforebegin", el); else layer("gift").insertAdjacentHTML("beforeend", el);
        placed.push({ id, t: "gift" }); count();
      }
      function drape(kind, a, b, colour) {
        const id = ++uid; const f = (n) => n.toFixed(1);
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + Math.max(12, len * 0.24) };
        const d = `M${f(a.x)} ${f(a.y)}Q${f(c.x)} ${f(c.y)} ${f(b.x)} ${f(b.y)}`;
        if (kind === "garland") {
          const [deep, shine] = BEADS[colour];
          layer("drape").insertAdjacentHTML("beforeend", `<g data-id="${id}" class="xm-tg-pop" style="transform-origin:${f(c.x)}px ${f(c.y)}px">
            <path d="${d}" fill="none" stroke="${deep}" stroke-width="1" opacity="0.8"/>
            <path d="${d}" fill="none" stroke="${deep}" stroke-width="7" stroke-linecap="round" stroke-dasharray="0 8.6"/>
            <path d="${d}" fill="none" stroke="${shine}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="0 8.6" transform="translate(-1 -1.3)" opacity="0.85"/></g>`);
        } else {
          const at = (t) => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
          const n = Math.max(3, Math.round(len / 17)); const names = Object.keys(BULBS); const start = uid % names.length;
          let bulbs = "";
          for (let i = 0; i < n; i += 1) {
            const p = at((i + 0.5) / n); const col = names[(start + i) % names.length];
            bulbs += `<circle class="xm-tg-glow" cx="${f(p.x)}" cy="${f(p.y + 10)}" r="16" fill="url(#tgG-${col})" opacity="${lit ? 0.9 : 0}" style="animation-delay:-${((i * 0.37) % 1.6).toFixed(2)}s"/>
              <image href="${KIT}bulb-${col}.webp" x="${f(p.x - 5.5)}" y="${f(p.y - 1)}" width="11" height="18" transform="rotate(${i % 2 ? 14 : -14} ${f(p.x)} ${f(p.y)})"/>`;
          }
          layer("lights").insertAdjacentHTML("beforeend", `<g data-id="${id}" class="xm-tg-pop" style="transform-origin:${f(c.x)}px ${f(c.y)}px"><path d="${d}" fill="none" stroke="#1d3626" stroke-width="1.4"/>${bulbs}</g>`);
        }
        placed.push({ id, t: kind }); count();
      }
      const removeId = (id) => {
        const at = placed.findIndex((p) => p.id === id); if (at < 0) return;
        placed.splice(at, 1); svg.querySelectorAll(`[data-id="${id}"]`).forEach((el) => el.remove()); count();
      };
      const clearPending = () => { pending = null; layer("pending").innerHTML = ""; };

      // Put the chosen thing at a point in the room (a tap, the end of a drag, or "decorate it for me").
      function placeAt(p, e) {
        if (lit) return;
        if (tool.t === "orn") { if (onTree(p.x, p.y)) hang(tool.n, p.x, p.y); else if (e) nudge(e, "Hang it on a branch"); return; }
        if (tool.t === "gift") { if (onFloor(p.x, p.y)) wrapGift(tool.n, tool.h, p.x, p.y); else if (e) nudge(e, "Presents go under the tree"); return; }
        // lights and garland: two taps on the branches
        if (!onTree(p.x, p.y)) { if (e) nudge(e, "Start and end it on a branch"); return; }
        if (!pending) {
          pending = p;
          layer("pending").innerHTML = `<circle class="xm-tg-pending" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="6" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="2"/>`;
          say("Now tap another branch to drape it across.");
          return;
        }
        if (Math.hypot(p.x - pending.x, p.y - pending.y) < 24) { if (e) nudge(e, "A bit further along"); return; }
        const a = pending.x <= p.x ? pending : p; const b = a === pending ? p : pending;
        clearPending(); drape(tool.t, a, b, tool.c); say(HINTS[tool.t]);
      }

      svg.addEventListener("click", (e) => {
        if (lit || busy) return;
        const hit = e.target.closest && e.target.closest("[data-kind]");
        if (hit && hit.dataset.kind === tool.t && !pending) { removeId(Number(hit.dataset.id)); return; } // take it off again
        placeAt(toSvg(e), e);
      });

      /* ---------- the tray ---------- */
      function fillTray(tab) {
        stage.querySelectorAll(".xm-tg-tab").forEach((b) => b.classList.toggle("is-on", b.dataset.tab === tab));
        clearPending();
        if (tab === "orn") tray.innerHTML = ORNS.map((o) => `<button type="button" class="xm-tg-pick" data-t="orn" data-n="${o}" aria-label="${o.replace("orn-", "")} bauble">${kimg(o)}</button>`).join("");
        else if (tab === "gift") tray.innerHTML = GIFTS.map(([n, hue], i) => `<button type="button" class="xm-tg-pick" data-t="gift" data-n="${n}" data-h="${hue}" aria-label="Present ${i + 1}"><img src="${giftSrc(n)}" alt="" draggable="false" style="${hue ? `filter:hue-rotate(${hue}deg)` : ""}"></button>`).join("");
        else tray.innerHTML = `<button type="button" class="xm-tg-pick is-wide" data-t="lights">${kimg("bulb-red")}${kimg("bulb-yellow")}${kimg("bulb-blue")}<span>Fairy lights</span></button>
          ${Object.entries(BEADS).map(([k, [deep, shine]]) => `<button type="button" class="xm-tg-pick is-wide" data-t="garland" data-c="${k}"><i class="xm-tg-beads" style="--b:${deep};--s:${shine}"></i><span>${k[0].toUpperCase() + k.slice(1)} garland</span></button>`).join("")}`;
        choose(tray.querySelector(".xm-tg-pick"));
      }
      function choose(btn) {
        if (!btn) return;
        tray.querySelectorAll(".xm-tg-pick").forEach((b) => b.classList.toggle("is-on", b === btn));
        tool = { t: btn.dataset.t, n: btn.dataset.n, h: Number(btn.dataset.h) || 0, c: btn.dataset.c };
        clearPending(); say(HINTS[tool.t]);
      }
      stage.querySelector(".xm-tg-tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) fillTray(b.dataset.tab); });
      tray.addEventListener("click", (e) => choose(e.target.closest(".xm-tg-pick")));

      // Dragging a bauble or a present from the tray straight onto the tree.
      tray.addEventListener("pointerdown", (e) => {
        const btn = e.target.closest(".xm-tg-pick"); if (!btn || lit || (btn.dataset.t !== "orn" && btn.dataset.t !== "gift")) return;
        choose(btn);
        const from = { x: e.clientX, y: e.clientY }; let ghost = null;
        const move = (ev) => {
          if (!ghost && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 8) return;
          if (!ghost) { ghost = btn.querySelector("img").cloneNode(); ghost.className = "xm-tg-ghost"; document.body.append(ghost); }
          ghost.style.left = `${ev.clientX}px`; ghost.style.top = `${ev.clientY}px`;
        };
        const up = (ev) => {
          window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
          if (!ghost) return;
          ghost.remove();
          const r = svg.getBoundingClientRect();
          if (ev.type === "pointerup" && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) placeAt(toSvg(ev), ev);
        };
        window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
      });

      /* ---------- decorate it for me, undo, light it up ---------- */
      function treePoint() {
        for (let k = 0; k < 200; k += 1) { const p = { x: T.x + rand() * T.w, y: T.y + 40 + rand() * (T.h * 0.8) }; if (onTree(p.x, p.y)) return p; }
        return { x: 200, y: 250 };
      }
      function across(y) {
        let l = 200; let r = 200;
        while (l > T.x && onTree(l - 4, y)) l -= 4;
        while (r < T.x + T.w && onTree(r + 4, y)) r += 4;
        return [{ x: l + 10, y }, { x: r - 10, y: y + 14 }];
      }
      function autoDecorate() {
        if (busy || lit) return;
        busy = true; clearPending();
        const steps = [];
        [150, 245, 330].forEach((y, i) => { const [a, b] = across(y); steps.push(() => drape(i === 1 ? "garland" : "lights", a, b, ["gold", "red", "silver"][Math.floor(rand() * 3)])); });
        for (let i = 0; i < 12; i += 1) steps.push(() => { const p = treePoint(); hang(pick(ORNS), p.x, p.y); });
        [[118, 446], [282, 446], [160, 416], [240, 418]].forEach(([x, y]) => steps.push(() => { const g = pick(GIFTS); wrapGift(g[0], g[1], x + (rand() * 16 - 8), y); }));
        steps.forEach((fn, i) => later.wait(fn, i * 110));
        later.wait(() => { busy = false; }, steps.length * 110);
      }
      function undo() {
        if (busy) return;
        if (pending) { clearPending(); say(HINTS[tool.t]); return; }
        const last = placed[placed.length - 1]; if (last) removeId(last.id);
      }
      function lightUp(on) {
        lit = on; clearPending();
        svg.classList.toggle("is-lit", on);
        svg.querySelector(".xm-tg-dim").setAttribute("fill-opacity", on ? "0.5" : "0");
        svg.querySelector(".xm-tg-warm").setAttribute("opacity", on ? "0.55" : "0");
        svg.querySelectorAll(".xm-tg-glow").forEach((g) => g.setAttribute("opacity", on ? "0.9" : "0"));
        layer("star").innerHTML = on ? `<g class="xm-tg-star" style="transform-origin:200px 46px"><circle cx="200" cy="46" r="52" fill="url(#tgStarGlow)"/>
          <image href="${KIT}star-top.webp" x="160" y="8" width="80" height="85"/><circle cx="200" cy="43" r="19" fill="#f6c945"/>${A.face(A.person(ctx.me), 200, 43, 17)}</g>` : "";
        stage.querySelector("[data-tools]").hidden = on;
        say(on ? "Look at that glow. You're the star on top" : HINTS[tool.t]);
        actions();
      }
      function actions() {
        const box = stage.querySelector("[data-actions]");
        if (lit) {
          box.innerHTML = `<button type="button" class="btn btn-ghost" data-tg="unlight">Keep decorating</button><button type="button" class="btn btn-ghost" data-download="tree">Download my tree</button><button type="button" class="btn btn-primary" data-tg="done">Finish</button>`;
          return;
        }
        const ready = placed.length >= 5;
        box.innerHTML = `<button type="button" class="btn btn-ghost" data-tg="auto">Decorate it for me</button><button type="button" class="btn btn-ghost" data-tg="undo"${placed.length || pending ? "" : " disabled"}>Undo</button>
          <button type="button" class="btn btn-primary" data-tg="light"${ready ? "" : ` disabled title="Put at least 5 decorations on first"`}>Light it up ✨</button>`;
      }
      stage.querySelector("[data-actions]").addEventListener("click", (e) => {
        const b = e.target.closest("[data-tg]"); if (!b || b.disabled) return;
        const what = b.dataset.tg;
        if (what === "auto") autoDecorate();
        else if (what === "undo") undo();
        else if (what === "light") lightUp(true);
        else if (what === "unlight") lightUp(false);
        else if (what === "done") end({ won: true, label: `A tree with ${placed.length} decorations, lit up with you as the star on top`, stars: 3, delay: 200 });
      });
      fillTray("orn");
      count();
    },

    // Find yourself in the snow: your face hides among snowmen and teammates. 6 rounds in 45 seconds; wrong taps cost 3s.
    findme(stage, ctx, end, later) {
      const rounds = 5; const seconds = 60; const team = others(ctx);
      let found = 0; let penalty = 0; let startedAt = 0; let running = false;
      const snowmen = [1, 2, 3, 4, 5, 6, 7].map((n) => kimg(`snowman-${n}`, "width:46px;height:54px;object-fit:contain"));
      stage.innerHTML = `<div class="xm-g-field xm-g-crowdfield"><div class="xm-g-crowd"></div></div><div class="xm-g-hint">Find your own face in the snowy crowd. Wrong taps cost 2 seconds.</div>`;
      const h = hud(stage, { label: "found", goal: rounds, seconds });
      const field = stage.querySelector(".xm-g-crowdfield");
      const crowdEl = stage.querySelector(".xm-g-crowd");
      const round = () => {
        const size = 20 + found * 2; // the crowd grows each round
        const crowd = Array.from({ length: size - 1 }, (_, i) => (team.length && i % 3 === 0 ? plainFace(team[(i / 3 + found * 3) % team.length], 46) : snowmen[(i * 5 + found) % snowmen.length]));
        crowd.splice(Math.floor(rand() * size), 0, "ME");
        crowdEl.style.gridTemplateColumns = `repeat(${size > 28 ? 8 : 6}, 50px)`;
        crowdEl.innerHTML = crowd.map((c, i) => `<button type="button" class="xm-g-person${c === "ME" ? " is-me" : ""}" style="animation-delay:${(i % 8) * 25}ms" aria-label="Face ${i + 1}">${c === "ME" ? plainFace(ctx.me, 46) : c}</button>`).join("");
      };
      crowdEl.onclick = (e) => {
        const b = e.target.closest(".xm-g-person"); if (!b || !running) return;
        const r = field.getBoundingClientRect(); const s = b.getBoundingClientRect();
        if (!b.classList.contains("is-me")) { penalty += 2000; b.classList.add("is-wrong"); popText(field, s.left - r.left + 25, s.top - r.top, "-2s", "is-bad"); later.wait(() => b.classList.remove("is-wrong"), 400); return; }
        found += 1; h.score(found); popText(field, s.left - r.left + 25, s.top - r.top, "That's you!", "is-gold");
        if (found >= rounds) { running = false; const used = Date.now() - startedAt + penalty; return end({ won: true, label: `Found yourself ${rounds} times in ${Math.round(used / 1000)} seconds`, stars: starsFor(seconds * 1000 - used, [0, 12000, 24000]) || 1, delay: 400 }); }
        b.classList.add("is-found");
        later.wait(round, 350);
      };
      const tick = () => {
        const left = seconds * 1000 - (Date.now() - startedAt) - penalty;
        h.time(left);
        if (!running) return;
        if (left <= 0) { running = false; return end({ won: false, label: `Found ${found} of ${rounds}`, stars: starsFor(found, [2, 4, 6]) }); }
        later.wait(tick, 100);
      };
      countdown(field, later, () => { running = true; startedAt = Date.now(); round(); tick(); });
    },

    // Team memory match with everyone's pictures (and Caro's ornaments if the team is small). Stars for few moves.
    teammatch(stage, ctx, end, later) {
      const people = [ctx.me, ...others(ctx)].slice(0, 6);
      const cards = people.map((p) => `<span class="xm-g-cardface">${plainFace(p, 56)}<small>${esc(String((A.person(p).name || "")).split(" ")[0])}</small></span>`);
      const fill = ["orn-red", "orn-gold", "orn-snowman", "orn-gingerbread", "orn-reindeer", "orn-stocking"];
      while (cards.length < 6) cards.push(kimg(fill[cards.length], "width:50px;height:50px;object-fit:contain"));
      const deck = L ? L.memoryDeck(6, rand) : shuffle([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
      let open = []; let moves = 0; let matched = 0; let lock = false; const startedAt = Date.now();
      stage.innerHTML = `<div class="xm-g-memory">${deck.map((p, i) => `<button type="button" class="xm-g-card" data-i="${i}" style="animation-delay:${i * 40}ms" aria-label="Card ${i + 1}"><span class="xm-g-back">${kimg("st-holly", "width:58%")}</span><span class="xm-g-front">${cards[p]}</span></button>`).join("")}</div>
        <div class="xm-g-hint">Match the pairs. Fewer moves, more stars.</div>`;
      const h = hud(stage, { label: "pairs", goal: 6 });
      stage.querySelector(".xm-g-memory").onclick = (e) => {
        const card = e.target.closest(".xm-g-card");
        if (!card || lock || card.classList.contains("is-up")) return;
        card.classList.add("is-up"); open.push(card);
        if (open.length < 2) return;
        moves += 1;
        const [a, b] = open; open = [];
        if (deck[a.dataset.i] === deck[b.dataset.i]) {
          matched += 1; h.score(matched);
          later.wait(() => { a.classList.add("is-matched"); b.classList.add("is-matched"); }, 300);
          if (matched === 6) end({ won: true, label: `All pairs in ${moves} moves and ${Math.round((Date.now() - startedAt) / 1000)} seconds`, stars: starsFor(-moves, [-18, -14, -10]) || 1, delay: 800 });
        } else {
          lock = true;
          later.wait(() => { a.classList.add("is-miss"); b.classList.add("is-miss"); }, 350);
          later.wait(() => { a.classList.remove("is-up", "is-miss"); b.classList.remove("is-up", "is-miss"); lock = false; }, 900);
        }
      };
    },

    // A 3 x 3 sliding puzzle of your own festive picture. Mixed so it needs 10 to 14 moves at best; "Show numbers"
    // labels the pieces, "Hint" slides the best next piece, and holding "Peek" shows the finished picture.
    slide(stage, ctx, end) {
      if (!L) { stage.textContent = "This puzzle needs the games file. Reload the page and try again."; return; }
      const ch = A.characterOf(ctx.me);
      const photo = A.person(ctx.me).image;
      const src = ch ? A.charImg(ch, "cocoa") : photo;
      const art = src ? `<img src="${src}" alt="" draggable="false" style="width:240px;height:277.5px;object-fit:cover;display:block">` : faceSvg(ctx.me, 240, ctx.worn || "santa", ctx.variant, ctx.design);
      let state = L.slideShuffleTo ? L.slideShuffleTo(3, 10, 14, rand) : L.slideShuffle(3, 30, rand);
      let moves = 0; let hints = 0; let done = false; let numbers = false;
      stage.innerHTML = `<div class="xm-g-slidewrap"><div class="xm-g-slide"></div><div class="xm-g-whole" hidden>${art}</div></div>
        <div class="xm-actions"><button type="button" class="btn btn-ghost btn-small" data-peek>Hold to peek</button><button type="button" class="btn btn-ghost btn-small" data-numbers>Show numbers</button>${L.slideHint ? '<button type="button" class="btn btn-ghost btn-small" data-hint>Hint</button>' : ""}</div>
        <div class="xm-g-hint">Click a piece next to the gap to slide it.</div>`;
      const h = hud(stage, { label: "moves" });
      const board = stage.querySelector(".xm-g-slide");
      const draw = (glow = -1) => {
        board.classList.toggle("is-numbered", numbers);
        board.innerHTML = state.map((v, i) => (v === 0 ? '<span class="xm-g-blank"></span>'
          : `<button type="button" class="xm-g-piece${L.slideMove(state, 3, i) !== state ? " is-movable" : ""}${i === glow ? " is-hint" : ""}" data-i="${i}" aria-label="Piece ${v}"><span style="transform:translate(${-((v - 1) % 3) * 80}px, ${-Math.floor((v - 1) / 3) * 92.5}px)">${art}</span><b class="xm-g-num">${v}</b></button>`)).join("");
      };
      const move = (i) => {
        const next = L.slideMove(state, 3, i); if (next === state || done) return;
        state = next; moves += 1; h.score(moves); draw();
        if (L.isSlideSolved(state, 3)) {
          done = true; board.classList.add("is-solved");
          const stars = hints ? Math.min(2, moves <= 30 ? 2 : 1) : moves <= 20 ? 3 : moves <= 35 ? 2 : 1;
          end({ won: true, label: `Solved in ${moves} moves${hints ? ` with ${hints} hint${hints === 1 ? "" : "s"}` : ""}`, stars, delay: 700 });
        }
      };
      draw();
      board.onclick = (e) => { const piece = e.target.closest(".xm-g-piece"); if (piece) move(Number(piece.dataset.i)); };
      const numBtn = stage.querySelector("[data-numbers]");
      numBtn.onclick = () => { numbers = !numbers; numBtn.textContent = numbers ? "Hide numbers" : "Show numbers"; draw(); };
      const hintBtn = stage.querySelector("[data-hint]");
      if (hintBtn) hintBtn.onclick = () => { if (done) return; const i = L.slideHint(state, 3); if (i < 0) return; hints += 1; draw(i); setTimeout(() => move(i), 450); };
      const whole = stage.querySelector(".xm-g-whole");
      const peek = stage.querySelector("[data-peek]");
      peek.addEventListener("pointerdown", () => { whole.hidden = false; });
      ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => peek.addEventListener(ev, () => { whole.hidden = true; }));
    },
  };

  function play(key, stage, ctx, onEnd) {
    const game = GAMES[key];
    if (!game) return () => {};
    stage.onclick = null; stage.onchange = null;
    let alive = true; const timers = []; let raf = 0;
    const later = {
      wait: (fn, ms) => { timers.push(setTimeout(() => { if (alive) fn(); }, ms)); },
      frame: (fn) => { raf = requestAnimationFrame((t) => { if (alive) fn(t); }); },
    };
    const stop = () => { alive = false; timers.forEach(clearTimeout); cancelAnimationFrame(raf); };
    const end = (result) => {
      if (!alive) return;
      stop();
      setTimeout(() => onEnd && onEnd(result), result.delay || 0);
    };
    game(stage, ctx, end, later);
    return stop;
  }

  window.dmeAdventGames = { play, keys: Object.keys(GAMES), esc };
})();
