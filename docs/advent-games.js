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

    // Decorate Caro's tree: pick an ornament and click the glowing spots; when they're all on, you're the star.
    tree(stage, ctx, end) {
      const slots = [[50, 30], [41, 41], [60, 43], [35, 54], [50, 56], [66, 55], [28, 68], [43, 70], [58, 71], [73, 68]];
      const palette = ["orn-red", "orn-gold", "orn-blue", "orn-green", "orn-stripe", "orn-star", "orn-candycane", "orn-gingerbread", "orn-snowman", "orn-reindeer", "orn-stocking", "orn-snowflake"];
      let chosen = palette[0]; let hung = 0;
      const meFace = `<svg viewBox="-42 -42 84 84" width="100%" height="100%" aria-hidden="true">${A.face(A.person(ctx.me), 0, 0, 40)}</svg>`;
      stage.innerHTML = `<div class="xm-g-treebox">${kimg("tree", "", "xm-g-treeimg")}${kimg("garland-gold", "", "xm-g-treegarland")}
          ${slots.map(([x, y], i) => `<button type="button" class="xm-g-spot" data-i="${i}" style="left:${x}%;top:${y}%" aria-label="Spot ${i + 1}"></button>`).join("")}
          <div class="xm-g-topstar" hidden>${kimg("star-top")}<span>${meFace}</span></div></div>
        <div class="xm-g-palette">${palette.map((o, i) => `<button type="button" class="xm-g-orn${i ? "" : " is-on"}" data-o="${o}" aria-label="${o.replace("orn-", "")}">${kimg(o)}</button>`).join("")}</div>
        <div class="xm-g-hint">Pick an ornament, then click a glowing spot. Click a hung one to swap it.</div>`;
      const h = hud(stage, { label: "ornaments", goal: slots.length });
      const box = stage.querySelector(".xm-g-treebox");
      stage.querySelector(".xm-g-palette").onclick = (e) => {
        const b = e.target.closest(".xm-g-orn"); if (!b) return;
        stage.querySelectorAll(".xm-g-orn").forEach((x) => x.classList.toggle("is-on", x === b)); chosen = b.dataset.o;
      };
      box.onclick = (e) => {
        const spot = e.target.closest(".xm-g-spot"); if (!spot || hung === slots.length) return;
        const fresh = !spot.dataset.done;
        spot.dataset.done = "1"; spot.classList.add("is-done"); spot.innerHTML = kimg(chosen);
        const r = box.getBoundingClientRect(); const s = spot.getBoundingClientRect();
        popText(box, s.left - r.left + s.width / 2, s.top - r.top, fresh ? "✨" : "↺");
        if (!fresh) return;
        hung += 1; h.score(hung);
        if (hung === slots.length) {
          stage.querySelector(".xm-g-topstar").hidden = false;
          box.classList.add("is-lit");
          end({ won: true, label: "A beautiful tree, with you as the star on top", stars: 3, delay: 1800 });
        }
      };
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
