/* The December advent calendar: a wall of 31 wrapped presents, one to open each day (missed days can be caught
   up, later days stay wrapped). Every present stars the person's own profile picture, and each person gets a
   different present on the same day (the server decides: worker/src/lib/advent.js).
   - A card on Today shows today's door; the avatar mentions it once a day while it is still wrapped.
   - Looks are worn on your picture across the app, so the team sees each other in Santa hats.
   - App looks (snowfall, string lights...) are a personal setting kept in this browser.
   Needs sql/058 for opening doors. Loaded after advent-art.js and advent-games.js. Nothing here touches leads. */
(function () {
  "use strict";

  const A = window.dmeAdventArt;
  if (!A) return;
  const G = () => window.dmeAdventGames;
  const esc = (s) => escapeHtml(String(s == null ? "" : s));
  const APPLOOK_KEY = "dmeAdventAppLooks"; // the app looks switched on, e.g. ["snowfall","lights"]
  const DECOR_KEY = "dmeAdventDecor"; // "off" hides everyone's looks on pictures for this browser
  const APPLOOKS = { snowfall: "Painted snowflakes drifting gently down the page", lights: "Twinkling coloured lights swagged along the top of the app", knit: "A cosy red-hearts knit on the sidebar, with a striped trim", frost: "Snowy mountains behind the header, with fresh snow and icicles along its edge", fireglow: "A little crackling fireplace glowing in the corner" };

  let month = null; // the server's answer for this person
  let teamWorn = new Map(); // userId -> { worn, variant, design }
  let overlay = null;
  let stopGame = null;
  let busy = false;
  let currentDay = 0; // the door being shown in the window, 0 for the wall

  const pad = (n) => String(n).padStart(2, "0");
  const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const me = () => { const s = getSession(); return s ? { username: s.username, name: s.displayName } : null; };
  const myPerson = () => A.person(me());
  const readJson = (k, fallback) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? fallback : v; } catch { return fallback; } };
  const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
  const active = () => Boolean(month && month.active);
  const door = (day) => (month && month.doors ? month.doors.find((d) => d.day === day) : null);
  // The last door open today: doors 24 to 31 open early because of the Christmas break (worker/src/lib/advent.js).
  const through = () => Math.max(month.today, Number(month.through) || 0);
  const waitingDoors = () => month.doors.filter((x) => !x.locked && !x.opened);
  // "Door 5 opens" / "Doors 24 to 27 open": what tomorrow brings.
  function nextOpens() {
    const next = month.doors.find((d) => d.locked);
    if (!next) return "";
    const on = next.opensOn || next.day;
    const last = Math.max(...month.doors.filter((d) => d.locked && (d.opensOn || d.day) === on).map((d) => d.day));
    return last > next.day ? `Doors ${next.day} to ${last} open` : `Door ${next.day} opens`;
  }
  const todayDoor = () => (active() ? door(month.today) : null);
  const reduced = () => Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ---------- loading ---------- */

  function take(data) {
    month = data || null;
    if (month && month.cards) receiveCards(month.cards);
    teamWorn = new Map(((month && month.team) || []).map((t) => [t.userId, t]));
    applyAppLooks();
    applyPet();
    window.dmeAvatars?.repaint?.();
    window.dmeToday?.rerender?.();
    window.dmeSuperHome?.rerender?.();
  }

  async function load() {
    try {
      take(await apiGet("buddy/advent", { day: localDay() }));
      nudge();
    } catch (err) {
      console.log("[advent] " + err.message);
    }
  }

  /* ---------- looks on everyone's pictures (avatars.js asks for these) ---------- */

  window.dmeAdventDecor = (found) => {
    if (!active() || !found || !found.userId) return null;
    try { if (localStorage.getItem(DECOR_KEY) === "off") return null; } catch { /* ignore */ }
    const t = teamWorn.get(found.userId);
    if (!t || !t.worn) return null;
    if (t.worn === "gingerbread-me") {
      const ch = A.characterOf(found);
      return ch ? { image: A.charImg(ch, "gingerbread-head"), back: "", front: "" } : A.decor("gingerbread", 0, null);
    }
    return A.decor(t.worn, t.variant, t.design);
  };

  // The enlarged profile picture (avatars.js) shows the look too: the photo wearing it, drawn large, or the whole
  // painted gingerbread for the special edition.
  window.dmeAdventZoom = (found) => {
    if (!active() || !found || !found.userId) return null;
    try { if (localStorage.getItem(DECOR_KEY) === "off") return null; } catch { /* ignore */ }
    const t = teamWorn.get(found.userId);
    if (!t || !t.worn) return null;
    if (t.worn === "gingerbread-me") {
      const ch = A.characterOf(found);
      return ch ? `<img class="xm-zoom-ginger" src="${A.charImg(ch, "gingerbread")}" alt="">` : `<span class="xm-zoom-look">${A.wearing(found, "gingerbread", 0, null, 380)}</span>`;
    }
    return `<span class="xm-zoom-look">${A.wearing(found, t.worn, t.variant, t.design, 380)}</span>`;
  };

  /* ---------- app looks ---------- */

  const unlockedAppLooks = () => (active() ? month.doors.filter((d) => d.opened && d.kind === "applook").map((d) => d.key) : []);
  const appLooksOn = () => readJson(APPLOOK_KEY, []).filter((k) => unlockedAppLooks().includes(k));

  // The app looks, built from Caro's paintings. Each is one element added to the page (or a class on <html> for the
  // knitted sidebar), removed again when switched off. While our snowfall or string lights are on, the built-in
  // Christmas snow and fairy lights in the header (holidays.js) step aside (advent.css).
  const LOOK_BUILD = {
    snowfall: { id: "advSnowLayer", parent: () => document.body, cls: "xm-snowlayer", html: () => Array.from({ length: 34 }, (_, i) => {
      const flake = i % 3 !== 2; const size = flake ? 12 + (i % 4) * 5 : 4 + (i % 3) * 2;
      return `<i class="${flake ? "is-flake" : "is-dot"}" style="left:${(i * 2.93 + 1) % 100}%;width:${size}px;height:${size}px;animation-duration:${10 + (i % 7) * 1.5}s;animation-delay:-${(i * 0.83).toFixed(2)}s;--d:${(i % 5) * 14 - 28}px;--spin:${i % 2 ? 360 : -360}deg"></i>`;
    }).join("") },
    // One thin wire in four long swags across the header, with a bulb every so often hanging from it (Caro's bulbs,
    // cut out one by one), each twinkling and swaying on its own.
    lights: { id: "advLights", parent: () => document.querySelector(".app-header"), cls: "xm-lights", html: () => {
      const swags = 4; const perSwag = 3; const sag = 14;
      const wire = Array.from({ length: swags }, (_, i) => `${i ? "" : "M0 4"} Q${(i + 0.5) * 250} ${4 + sag * 2} ${(i + 1) * 250} 4`).join(" ");
      const colours = ["red", "green", "amber", "yellow", "blue"];
      const bulbs = [];
      for (let i = 0; i < swags; i += 1) for (let j = 0; j < perSwag; j += 1) {
        const t = (j + 1) / (perSwag + 1); const x = (i + t) / swags;
        const y = 4 + sag * 2 * 2 * t * (1 - t); // the quadratic swag's height at t
        const n = i * perSwag + j;
        bulbs.push(`<img src="${KIT}bulb-${colours[(n * 2) % colours.length]}.webp" alt="" draggable="false" style="left:${(x * 100).toFixed(2)}%;top:${(y / 40 * 100).toFixed(1)}%;animation-delay:-${(n * 0.61).toFixed(2)}s, -${(n * 0.37).toFixed(2)}s">`);
      }
      return `<svg viewBox="0 0 1000 40" preserveAspectRatio="none"><path d="${wire}" fill="none" stroke="#3b3326" stroke-width="2.200" vector-effect="non-scaling-stroke"/></svg>${bulbs.join("")}`;
    } },
    // Caro's snowy mountains behind the header, and a lip of shaded snow with icicles along its bottom edge.
    frost: { id: "advFrost", parent: () => document.querySelector(".app-header"), cls: "xm-frostcap", html: () => {
      const { tile, tips } = snowTile();
      const drips = [];
      for (let k = 0; k < 4; k += 1) tips.forEach(([x, y], i) => { if (i % 3 === 1) drips.push(`<i style="left:${x + k * 600}px;top:${y + 4}px;animation-delay:-${((i + k * 2) * 0.9).toFixed(1)}s"></i>`); });
      return `<span class="xm-frost-sky"></span><span class="xm-frost-lip" style="background-image:url(&quot;data:image/svg+xml,${encodeURIComponent(tile)}&quot;)"></span><span class="xm-frost-drips">${drips.join("")}</span>`;
    } },
    fireglow: { id: "advGlow", parent: () => document.body, cls: "xm-fireglow", html: () => `<span class="xm-fire-light"></span><img class="xm-fire-img" src="${KIT}hearth.webp" alt=""><span class="xm-fire-flicker"></span><span class="xm-embers">${Array.from({ length: 8 }, (_, i) => `<i style="left:${30 + (i * 11) % 40}%;animation-delay:-${(i * 0.45).toFixed(2)}s;--dx:${(i % 4) * 8 - 12}px"></i>`).join("")}</span>` },
  };

  // One 600 x 40 tile of snow lip with icicles (repeats along the header without stretching). Shapes vary but are the
  // same every time, so the header doesn't change between visits. Returns the svg and where the icicle tips are.
  function snowTile() {
    let seed = 7; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const W = 600; const pts = [];
    for (let x = 0; x <= W; x += 20 + Math.round(rnd() * 14)) pts.push([Math.min(x, W), 7 + Math.round(rnd() * 7)]);
    pts[pts.length - 1] = [W, pts[0][1]]; // the two ends meet, so tiles join without a seam
    let edge = `M0 0 L0 ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i += 1) { const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i]; edge += ` Q${((x0 + x1) / 2).toFixed(1)} ${Math.max(y0, y1) + 4} ${x1} ${y1}`; }
    edge += ` L${W} 0 Z`;
    const tips = []; let ice = "";
    for (let i = 1; i < pts.length - 1; i += 1) {
      if (rnd() < 0.35) continue;
      const [x, y] = pts[i]; const len = 6 + Math.round(rnd() * 18); const w = 3 + rnd() * 3;
      ice += `<path d="M${(x - w).toFixed(1)} ${y + 1} Q${(x - w * 0.4).toFixed(1)} ${y + len * 0.55} ${x} ${y + len} Q${(x + w * 0.35).toFixed(1)} ${y + len * 0.5} ${(x + w).toFixed(1)} ${y + 1} Z" fill="url(#i)"/><path d="M${(x - w * 0.45).toFixed(1)} ${y + 3} Q${(x - w * 0.2).toFixed(1)} ${y + len * 0.5} ${x - 0.3} ${y + len - 3}" stroke="#fff" stroke-opacity=".75" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
      tips.push([x, y + len]);
    }
    const sparkle = Array.from({ length: 7 }, () => `<circle cx="${(rnd() * W).toFixed(0)}" cy="${(3 + rnd() * 5).toFixed(1)}" r="${(0.6 + rnd() * 0.7).toFixed(1)}" fill="#fff"/>`).join("");
    const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="40" viewBox="0 0 ${W} 40"><defs>
      <linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#f1f7fd"/><stop offset="1" stop-color="#d6e6f5"/></linearGradient>
      <linearGradient id="i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".6" stop-color="#d9ecff" stop-opacity=".8"/><stop offset="1" stop-color="#a9d2f5" stop-opacity=".55"/></linearGradient></defs>
      ${ice}<path d="${edge}" fill="url(#s)"/><path d="${edge.replace(/^M0 0 L0 /, "M0 ").replace(/ L600 0 Z$/, "")}" fill="none" stroke="#9fc0de" stroke-opacity=".7" stroke-width="1.200"/>${sparkle}</svg>`;
    return { tile, tips };
  }

  function applyAppLooks() {
    const on = active() ? appLooksOn() : [];
    const root = document.documentElement;
    Object.keys(APPLOOKS).forEach((k) => root.classList.toggle(`xm-on-${k}`, on.includes(k)));
    for (const [key, b] of Object.entries(LOOK_BUILD)) {
      let el = document.getElementById(b.id);
      const parent = b.parent();
      if (on.includes(key) && parent && !el) {
        el = document.createElement("div");
        el.id = b.id; el.className = b.cls; el.setAttribute("aria-hidden", "true");
        el.innerHTML = b.html();
        parent.append(el);
      } else if (!on.includes(key) && el) el.remove();
    }
  }

  /* ---------- your pet, next to Caro ---------- */

  // Door 25 gives the painted people a pet (Caro's painting). After opening it, the pet sits next to Caro in the
  // bottom corner of the app. It naps when Caro naps, does a happy spin when she cheers a win (a booked meeting, the
  // daily goal...), and once a day there's a treat to give it: tap it to feed your pet and keep a streak going.
  // Tap it any other time for a hop and a heart. On by default; switch it off on door 25 or under "Your presents".
  // The choice and the treat streak are kept in this browser.
  const PET_KEY = "dmeAdventPet"; // true / false
  const PET_FED_KEY = "dmeAdventPetFed"; // { day, streak }
  const PET_NAMES = { jasmine: "kitten", caroline: "corgi", ben: "husky", jane: "bunny", nora: "puppy", selene: "kitten", norman: "beagle", jason: "frenchie", grant: "dachshund" };
  const petOf = (who) => { const ch = who && A.characterOf(who); return ch && PET_NAMES[ch] ? ch : null; };
  const petCharacter = () => {
    const ch = petOf(me());
    return ch && active() && month.doors.some((d) => d.key === "finale-christmas" && d.opened) ? ch : null;
  };
  const petOn = () => Boolean(petCharacter()) && readJson(PET_KEY, true) !== false;
  const petsOut = () => active() && through() >= 25; // the team's pets show on the tree and the photo wall once door 25 is open
  let petTries = 0;

  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const fedToday = () => readJson(PET_FED_KEY, {}).day === localDay();

  function petHeart(el, src = "avatar/advent/morning/heart.webp") {
    const heart = document.createElement("img");
    heart.className = "xm-pet-heart"; heart.src = src; heart.alt = "";
    heart.style.setProperty("--dx", `${Math.round(Math.random() * 24 - 12)}px`);
    el.append(heart); setTimeout(() => heart.remove(), 1300);
  }
  function petDo(el, cls) { el.classList.remove("is-hop", "is-spin", "is-eat"); void el.offsetWidth; el.classList.add(cls); }

  function feedPet(el) {
    const was = readJson(PET_FED_KEY, {});
    const streak = was.day === yesterday() ? (Number(was.streak) || 0) + 1 : 1;
    writeJson(PET_FED_KEY, { day: localDay(), streak });
    const treat = el.querySelector(".xm-pet-treat");
    if (treat) { treat.classList.add("is-eaten"); setTimeout(() => treat.remove(), 500); }
    petDo(el, "is-eat");
    setTimeout(() => { petHeart(el); petHeart(el); }, 350);
    const name = PET_NAMES[petCharacter()] || "pet";
    showToast(streak > 1 ? `Yum! Your ${name} has had a treat ${streak} days in a row` : `Yum! Your ${name} loved that. Come back tomorrow for another`);
  }

  function applyPet() {
    const host = document.querySelector(".buddy");
    let el = document.getElementById("advPet");
    if (!petOn()) { if (el) el.remove(); return; }
    if (!host) { if (petTries++ < 20) setTimeout(applyPet, 1500); return; }
    if (el && el.parentElement === host) { syncTreat(el); return; }
    if (el) el.remove();
    const ch = petCharacter();
    el = document.createElement("button");
    el.type = "button"; el.id = "advPet"; el.className = "xm-pet";
    el.setAttribute("aria-label", `Your ${PET_NAMES[ch]}`); el.title = `Your ${PET_NAMES[ch]}`;
    el.innerHTML = `<img class="xm-pet-img" src="${A.charImg(ch, "pet")}" alt="" draggable="false"><span class="xm-pet-zz" aria-hidden="true">z<b>z</b><i>z</i></span>`;
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      el.classList.remove("is-asleep");
      if (el.querySelector(".xm-pet-treat")) { feedPet(el); return; }
      petDo(el, "is-hop"); petHeart(el);
    });
    host.append(el);
    syncTreat(el);
  }
  // Once a day a treat floats above the pet until it's given.
  function syncTreat(el) {
    const has = el.querySelector(".xm-pet-treat");
    if (!fedToday() && !has) el.insertAdjacentHTML("beforeend", `<img class="xm-pet-treat" src="${KIT}st-gingerbread.webp" alt="" title="Give a treat">`);
    else if (fedToday() && has) has.remove();
    el.title = `Your ${PET_NAMES[petCharacter()] || "pet"}${fedToday() ? "" : ": tap to give a treat"}`;
  }
  document.addEventListener("dme-buddy", (e) => {
    const el = document.getElementById("advPet");
    const d = (e && e.detail) || {};
    if (!el) return;
    if (d.rest) el.classList.toggle("is-asleep", d.rest === "sleepy");
    if ((d.kind === "big" || d.kind === "event") && (d.confetti || d.pose === "party" || d.pose === "thumbs")) {
      el.classList.remove("is-asleep");
      petDo(el, "is-spin"); setTimeout(() => petHeart(el, `${KIT}st-sparkles.webp`), 250);
    }
  });
  setInterval(() => { const el = document.getElementById("advPet"); if (el) syncTreat(el); }, 10 * 60 * 1000); // a new treat after midnight

  function setPet(on) {
    writeJson(PET_KEY, Boolean(on));
    applyPet();
  }

  function setAppLook(key, on) {
    const list = new Set(readJson(APPLOOK_KEY, []));
    if (on) list.add(key); else list.delete(key);
    writeJson(APPLOOK_KEY, [...list]);
    applyAppLooks();
  }

  /* ---------- Today card and the avatar's nudge ---------- */

  function todayCardHtml() {
    if (!active()) return "";
    const d = todayDoor();
    const opened = month.doors.filter((x) => x.opened).length;
    const waiting = month.doors.filter((x) => !x.locked && !x.opened).length;
    const p = myPerson();
    const pic = d && d.opened && d.kind === "look"
      ? A.wearing(me(), d.key, d.variant, month.design, 64)
      : `<span class="xm-card-gift" aria-hidden="true">${presentImg(month.today, "xm-card-present")}</span>`;
    const line = !d ? "" : d.opened
      ? `Today's present: <strong>${esc(d.title)}</strong>.${nextOpens() ? ` ${nextOpens()} tomorrow.` : ""}`
      : `Door ${month.today} is ready, ${esc(String(p.name || "").split(" ")[0] || "you")}. There's a present with your name on it.`;
    return `<section class="today-card side-card xm-today-card"><header class="today-card-head"><h3>Advent calendar</h3></header>
      <div class="side-body"><div class="xm-card-row">${pic}<div class="xm-card-text"><div>${line}</div>
        <div class="xm-card-meta">${opened} of 31 opened${waiting > (d && !d.opened ? 1 : 0) ? ` · ${waiting} waiting for you` : ""}</div></div></div>
        ${newCardsHtml()}${overtakenHtml()}
        <button type="button" class="btn ${d && !d.opened ? "btn-primary" : "btn-ghost"} btn-small" data-advent="open">${d && !d.opened ? "Open today's present" : "Open the calendar"}</button></div></section>`;
  }

  function nudge() {
    const d = todayDoor();
    const early = month && month.today && through() > month.today ? through() : 0;
    const api = window.dmeBuddy && window.dmeBuddy.api;
    if (!d || d.opened || !api) return;
    const first = String(myPerson().name || "").split(" ")[0];
    api.say({
      key: `advent:${month.year}:${month.today}`, kind: "small", pose: "christmas",
      title: month.today === 1 ? "The advent calendar is here" : `Door ${month.today} is ready`,
      text: month.today === 1 ? `A present a day until the end of December, all starring you${first ? `, ${first}` : ""}. Want to open the first one?` : `Today's present has your name on it${first ? `, ${first}` : ""}.${early ? ` With the break coming, the doors up to ${early} are open early too.` : ""}`,
      choices: [{ label: "Open it", value: "open" }], onChoice: () => openWall(month.today),
    });
  }

  /* ---------- the wall of presents ---------- */

  // Which boxes are bigger, so the wall looks like a real pile of presents. 25 and 31 are the biggest.
  const KIND_LABEL = { special: "Special edition", look: "A new look", scene: "A scene starring you", game: "A game", make: "Make and share", applook: "A look for the app" };
  const KIND_GROUP = [["special", "Special edition"], ["look", "Looks to wear"], ["scene", "Scenes"], ["game", "Games"], ["make", "Make and share"], ["applook", "App looks"]];
  const ART = "avatar/advent/";

  // What hangs on the garland for each day, before it's opened (Caro's paintings). 25 and 31 are the big ones.
  const HANGING = [null,
    "present", "kit/orn-red", "stocking", "kit/orn-star", "kit/mittens", "kit/orn-gold", "kit/orn-snowman", "present",
    "kit/orn-stripe", "kit/orn-gingerbread", "kit/orn-green", "kit/orn-stocking", "kit/orn-reindeer", "present", "kit/orn-blue", "kit/orn-candycane",
    "stocking", "kit/orn-star", "kit/sweater-3", "kit/orn-red", "present", "kit/orn-gold", "kit/mittens", "stocking",
    "present", "kit/orn-snowman", "kit/orn-stripe", "present", "kit/orn-gingerbread", "kit/orn-green", "partyhat"];
  const PRESENT_HUES = [0, 40, 160, 320];
  const BIG = new Set([25, 31]);

  // A picture of what was behind a door, for opened doors and the "Your presents" shelf.
  const REWARD = {
    snowman: "kit/snowman-1", sled: "kit/sb-pile", globe: "kit/sb-ice", bauble: "kit/orn-red", giftbox: "present", fireplace: "cocoa", sleigh: "kit/orn-reindeer",
    "finale-christmas": "kit/star-top", "finale-newyear": "partyhat", catch: "kit/st-gift", snowball: "kit/sb-pyramid", tree: "kit/st-tree", findme: "kit/snowman-5",
    teammatch: "kit/st-gingerbread", slide: "kit/st-star", cocoa: "kit/full-1", card: "kit/cm-env-back", "jumper-design": "knit/knit-jumper-0", teamtree: "kit/tree",
    photowall: "wreath", stockings: "stocking", snowfall: "kit/snowflake", lights: "kit/lights", knit: "kit/knit-fairisle", frost: "window", fireglow: "kit/hearth",
  };
  // Your own gingerbread (Caro painted the six of us); anyone else gets their photo in the gingerbread frame.
  function gingerArt(size) {
    const ch = A.characterOf(me());
    return ch ? `<img src="${A.charImg(ch, "gingerbread")}" alt="" draggable="false" style="max-width:${size}px;max-height:${size}px">` : A.wearing(me(), "gingerbread", 0, month.design, size);
  }
  function rewardArt(d, size) {
    if (d.kind === "special") return gingerArt(size);
    if (d.kind === "look") return A.wearing(me(), d.key, d.variant, month.design, size);
    const src = REWARD[d.key] || "present";
    return `<img src="${ART}${src}.webp" alt="" draggable="false" style="max-width:${size}px;max-height:${size}px">`;
  }

  /* ---------- "Your December": a recap picture (door 31, and "so far" from the calendar page) ---------- */
  const LOOK_ART = new Set(["santa", "elf", "beanie", "earmuffs", "antlers", "crown", "scarf", "jumper", "wreath", "gingerbread", "window", "partyhat"]);
  const SENT_KEY = "dmeAdventSent"; // how many Christmas cards this browser has sent this month
  // A Christmas card of the month: fairy lights along the top, you in Caro's painted wreath, your numbers as baubles
  // on a gold garland, a little advent calendar of what you unwrapped (doors still to come show their number) and the
  // things you made. Everything is drawn in the SVG so "Download my December" saves exactly this.
  function recapStats() {
    const opened = month.doors.filter((d) => d.opened);
    const games = opened.filter((d) => d.kind === "game");
    const stars = games.reduce((n, d) => n + Math.min(3, Number(readJson(`dmeAdventBest:${d.key}`, 0)) || 0), 0);
    const sent = Number(readJson(SENT_KEY, 0)) || 0; const got = keptCards().length;
    return { opened, games, stars, sent, got, looks: (month.unlocked || []).length };
  }
  function recapSvg() {
    const p = me(); const first = esc(String(p.name || "").split(" ")[0] || "My");
    const ch = A.characterOf(p);
    const { opened, games, stars, sent, got, looks } = recapStats();
    const serif = "Georgia, 'Times New Roman', serif";
    const icon = (d) => {
      if (d.kind === "special") return ch ? A.charImg(ch, "gingerbread-head") : `${ART}gingerbread.webp`;
      if (d.kind === "look" && LOOK_ART.has(d.key)) return `${ART}${d.key}.webp`;
      return `${ART}${REWARD[d.key] || "present"}.webp`;
    };
    // you, inside the wreath
    const portrait = ch
      ? `<image href="${A.charImg(ch, "gingerbread")}" x="148" y="150" width="104" height="122" preserveAspectRatio="xMidYMid meet" clip-path="url(#rcRing)"/>`
      : `<g clip-path="url(#rcRing)"><g transform="translate(150 152)">${A.wearing(p, month.worn && month.worn !== "gingerbread-me" ? month.worn : "santa", month.wornVariant, month.design, 100)}</g></g>`;
    // the numbers, as baubles hanging from a garland
    const baubles = [["orn-red", opened.length, "doors opened"], ["orn-gold", `${stars}★`, `from ${games.length} game${games.length === 1 ? "" : "s"}`],
      ["orn-green", looks, "looks unlocked"], ["orn-blue", sent + got, sent ? `cards (${sent} sent)` : "Christmas cards"]];
    const bx = (i) => 62 + i * 92;
    const bauble = ([orn, big, label], i) => {
      const x = bx(i); const drop = i % 2 ? 26 : 14;
      return `<line x1="${x}" y1="${330 + (i % 2 ? 6 : 2)}" x2="${x}" y2="${330 + drop}" stroke="#b08a3a" stroke-width="1.2"/>
        <image href="${KIT}${orn}.webp" x="${x - 30}" y="${328 + drop}" width="60" height="66" preserveAspectRatio="xMidYMid meet"/>
        <text x="${x}" y="${428 + drop / 2}" text-anchor="middle" font-size="22" font-weight="800" fill="#a3242c" font-family="${serif}">${big}</text>
        <text x="${x}" y="${444 + drop / 2}" text-anchor="middle" font-size="10.5" fill="#6b4a2e" font-family="Inter, system-ui, sans-serif">${esc(label)}</text>`;
    };
    // a little advent calendar: what you unwrapped, and the doors still to come
    const gTop = 500; const cell = 42; const cols = 8; const gx = (400 - cols * cell) / 2;
    const grid = Array.from({ length: 31 }, (_, k) => {
      const day = k + 1; const d = month.doors.find((x) => x.day === day);
      const x = gx + (k % cols) * cell; const y = gTop + Math.floor(k / cols) * cell;
      if (d && d.opened) return `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="8" fill="${k % 2 ? "#2f6b4a" : "#a3242c"}"/><rect x="${x + 4}" y="${y + 4}" width="${cell - 8}" height="${cell - 8}" rx="6" fill="#fffaf0"/>
        <image href="${icon(d)}" x="${x + 6}" y="${y + 6}" width="${cell - 12}" height="${cell - 12}" preserveAspectRatio="xMidYMid meet"/>`;
      return `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="8" fill="#f3e7d2" stroke="#d9c3a0" stroke-dasharray="3 3"/>
        <text x="${x + cell / 2}" y="${y + cell / 2 + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#c4a983" font-family="${serif}">${day}</text>`;
    }).join("");
    const gEnd = gTop + 4 * cell;
    // what you made
    const extras = [];
    const cocoa = month.design && month.design.cocoa; const jumper = month.design && month.design.jumper;
    if (cocoa && cocoa.mug) extras.push(["Your cocoa", `<image href="${ART}kit/mug-${esc(cocoa.mug)}.webp" x="-26" y="-28" width="52" height="52" preserveAspectRatio="xMidYMid meet"/>`]);
    if (jumper && (jumper.sweater || A.isKnit(jumper))) extras.push(["Your jumper", A.isKnit(jumper) ? `<g transform="translate(-28 -26) scale(${56 / 360})">${A.knitAlone(jumper)}</g>` : `<image href="${ART}kit/sweater-${Number(jumper.sweater)}.webp" x="-28" y="-28" width="56" height="52" preserveAspectRatio="xMidYMid meet"/>`]);
    if (month.worn && month.worn !== "gingerbread-me") extras.push(["Your look", `<g transform="translate(-24 -30)">${A.wearing(p, month.worn, month.wornVariant, month.design, 48)}</g>`]);
    const pet = petCharacter();
    if (pet) extras.push([`Your ${PET_NAMES[pet]}`, `<image href="${A.charImg(pet, "pet")}" x="-26" y="-30" width="52" height="56" preserveAspectRatio="xMidYMax meet"/>`]);
    const eTop = gEnd + 34;
    const ex = extras.map(([label, art], i) => {
      const x = 200 + (i - (extras.length - 1) / 2) * 88; const r = ((i * 5) % 7) - 3;
      return `<g transform="translate(${x} ${eTop + 46}) rotate(${r})"><rect x="-36" y="-42" width="72" height="88" rx="3" fill="#fff" stroke="#e8dcc6"/><rect x="-30" y="-36" width="60" height="58" fill="#eaf1f6"/>
        ${art}<text y="38" text-anchor="middle" font-size="10" fill="#5a3a20" font-family="Inter, system-ui, sans-serif">${esc(label)}</text></g>`;
    }).join("");
    const h = (extras.length ? eTop + 112 : gEnd + 20) + 54;
    const flakes = Array.from({ length: 18 }, (_, i) => `<circle cx="${(i * 97 + 23) % 400}" cy="${90 + ((i * 131) % (h - 120))}" r="${i % 3 ? 1.6 : 2.4}" fill="#d9c3a0" opacity="0.35"/>`).join("");
    return `<svg class="xm-recap-svg" viewBox="0 0 400 ${h}" role="img" aria-label="${first}'s December">
      <defs><linearGradient id="rcPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f6ead4"/></linearGradient>
        <radialGradient id="rcGlow"><stop offset="0" stop-color="#ffd86b" stop-opacity="0.5"/><stop offset="1" stop-color="#ffd86b" stop-opacity="0"/></radialGradient>
        <clipPath id="rcRing"><circle cx="200" cy="212" r="58"/></clipPath></defs>
      <rect width="400" height="${h}" rx="18" fill="url(#rcPaper)"/>${flakes}
      <rect x="8" y="8" width="384" height="${h - 16}" rx="13" fill="none" stroke="#a3242c" stroke-width="3"/>
      <rect x="14" y="14" width="372" height="${h - 28}" rx="9" fill="none" stroke="#2f6b4a" stroke-width="1" stroke-dasharray="2 4"/>
      <image href="${KIT}lights.webp" x="20" y="-4" width="360" height="62" preserveAspectRatio="none"/>
      <image href="${KIT}st-holly.webp" x="10" y="${h - 62}" width="62" height="48"/><image href="${KIT}st-holly.webp" x="-390" y="${h - 62}" width="62" height="48" transform="scale(-1 1)"/>
      <text x="200" y="88" text-anchor="middle" font-size="30" font-weight="700" font-style="italic" fill="#a3242c" font-family="${serif}">${first}'s December</text>
      <text x="200" y="110" text-anchor="middle" font-size="11.5" letter-spacing="1.5" fill="#6b4a2e" font-family="Inter, system-ui, sans-serif">${month.year} · A PRESENT A DAY</text>
      <circle cx="200" cy="212" r="96" fill="url(#rcGlow)"/>
      <circle cx="200" cy="212" r="60" fill="#fdf3e1"/>${portrait}
      <image href="${ART}wreath.webp" x="100" y="117" width="200" height="190" preserveAspectRatio="xMidYMid meet"/>
      <image href="${KIT}garland-gold.webp" x="10" y="318" width="380" height="40" preserveAspectRatio="none"/>
      ${baubles.map(bauble).join("")}
      <text x="200" y="${gTop - 14}" text-anchor="middle" font-size="15" font-weight="700" font-style="italic" fill="#2f6b4a" font-family="${serif}">What you unwrapped</text>
      ${grid}
      ${extras.length ? `<text x="200" y="${eTop}" text-anchor="middle" font-size="15" font-weight="700" font-style="italic" fill="#2f6b4a" font-family="${serif}">What you made</text>${ex}` : ""}
      <text x="200" y="${h - 26}" text-anchor="middle" font-size="15" font-style="italic" fill="#a3242c" font-family="${serif}">${month.today >= 31 ? "Happy New Year! ✨" : opened.length >= 31 ? "Every door opened ✨" : `${31 - opened.length} more to unwrap before the year is out`}</text></svg>`;
  }
  const recapBlock = (title) => `<div class="xm-recap" data-download-root>${title ? `<div class="xm-extra-title">${title}</div>` : ""}${recapSvg()}
    <div class="xm-actions"><button type="button" class="btn btn-primary" data-download="my-december">Download my December</button><button type="button" class="btn btn-ghost" data-recap-send>Send it as a card</button></div>
    <div class="xm-recap-send" data-recap-form hidden></div></div>`;
  // Send your December to a teammate as a Christmas card: pick who, add a few words, and Caro hands it over.
  async function openRecapSend(root) {
    const form = root.querySelector("[data-recap-form]");
    if (!form) return;
    if (!form.hidden) { form.hidden = true; return; }
    form.hidden = false;
    form.innerHTML = `<p class="xm-muted">Finding the team...</p>`;
    let people = [];
    try { people = (((await apiGet("buddy/team")) || {}).people || []).filter((p) => !/\((integration|system|bot)\)/i.test(String(p.name || ""))); } catch { /* shown below */ }
    if (!form.isConnected) return;
    if (!people.length) { form.innerHTML = `<p class="xm-muted">There's nobody else on the team to send it to yet.</p>`; return; }
    const st = recapStats();
    const r = { doors: st.opened.length, stars: st.stars, looks: st.looks, cards: st.sent + st.got, ch: A.characterOf(me()) || "" };
    let to = people[0].id; let msg = "";
    const draw = () => {
      form.innerHTML = `<div class="xm-recap-send-in">
        <div class="xm-card-preview is-small">${recapFrontHtml(r, myPerson())}</div>
        <div class="xm-extra-title">Who is it for?</div>
        <div class="xm-card-people">${people.map((p) => `<button type="button" class="xm-card-person${to === p.id ? " is-on" : ""}" data-recap-to="${esc(p.id)}" title="${esc(p.name)}"><svg viewBox="-42 -42 84 84" width="40" height="40" aria-hidden="true">${A.face(A.person({ userId: p.id, name: p.name }), 0, 0, 40)}</svg><span>${esc(String(p.name || "").split(" ")[0])}</span></button>`).join("")}</div>
        <div class="xm-extra-title">A few words <span class="xm-count" data-recap-count>${msg.length} / ${RECAP_MAX}</span></div>
        <textarea class="input" rows="2" maxlength="${RECAP_MAX}" data-recap-msg placeholder="What a month! Merry Christmas."></textarea>
        <div class="xm-actions"><button type="button" class="btn btn-primary" data-recap-go>Send my December</button></div></div>`;
      form.querySelector("[data-recap-msg]").value = msg;
    };
    draw();
    form.oninput = (e) => { if (e.target.closest("[data-recap-msg]")) { msg = e.target.value.replace(/\s+/g, " ").trimStart(); form.querySelector("[data-recap-count]").textContent = `${msg.length} / ${RECAP_MAX}`; } };
    form.onclick = async (e) => {
      const pick = e.target.closest("[data-recap-to]");
      if (pick) { to = pick.dataset.recapTo; draw(); return; }
      const go = e.target.closest("[data-recap-go]");
      if (!go || go.disabled) return;
      const text = msg.trim();
      if (!text) { showToast("Write a few words for the card first", true); form.querySelector("[data-recap-msg]").focus(); return; }
      go.disabled = true;
      try {
        await apiPost("buddy/kudos", { toUserId: to, body: encodeRecap(r, text) });
        writeJson(SENT_KEY, (Number(readJson(SENT_KEY, 0)) || 0) + 1);
        showToast(`Your December is on its way to ${String((people.find((p) => p.id === to) || {}).name || "").split(" ")[0]}`);
        form.hidden = true; form.innerHTML = "";
      } catch (err) {
        go.disabled = false;
        showToast(/thank-yous today/.test(err.message || "") ? "That's five cards and thank-yous for today. You can send more tomorrow" : err.message || "Couldn't send it", true);
      }
    };
  }
  function showRecap() {
    if (!overlay) return;
    currentDay = 0;
    if (stopGame) { stopGame(); stopGame = null; }
    overlay.querySelector("[data-sub]").textContent = "Your December so far";
    overlay.querySelector("[data-body]").innerHTML = `<div class="xm-door"><div class="xm-door-nav"><button type="button" class="xm-pill" data-adv="wall">← All presents</button></div>
      <div class="xm-door-card"><span class="xm-kind">Your December</span><h3 class="xm-door-title">Your month so far</h3>${recapBlock("")}</div></div>`;
  }

  function hangingImg(day, cls = "xm-hang-img") {
    const src = HANGING[day] || "present";
    const hue = src === "present" ? PRESENT_HUES[day % PRESENT_HUES.length] : 0;
    const tilt = ((day * 37) % 9) - 4;
    return `<img class="${cls}" src="${ART}${src}.webp" alt="" draggable="false" style="${hue ? `filter:hue-rotate(${hue}deg);` : ""}--tilt:${tilt}deg">`;
  }
  const presentImg = (day, cls) => hangingImg(day, cls); // the Today card shows today's hanging present

  function boxHtml(d) {
    const big = BIG.has(d.day) ? " is-big" : "";
    const isToday = d.day === month.today;
    if (d.opened) {
      return `<button type="button" class="xm-box is-open${big}" data-day="${d.day}" aria-label="Door ${d.day}, opened: ${esc(d.title)}">
        <span class="xm-string"></span><span class="xm-reward">${rewardArt(d, BIG.has(d.day) ? 96 : 64)}</span><span class="xm-tag is-open">${d.day}</span>${d.kind === "special" ? '<span class="xm-se-ribbon">Special edition</span>' : ""}<span class="xm-box-title">${esc(d.kind === "special" ? "Your gingerbread" : d.title)}</span></button>`;
    }
    return `<button type="button" class="xm-box is-wrapped${big}${d.locked ? " is-locked" : ""}${isToday ? " is-today" : ""}" data-day="${d.day}" aria-label="Door ${d.day}${d.locked ? `, opens on ${d.opensOn || d.day} December` : ", ready to open"}">
      <span class="xm-string"></span>${hangingImg(d.day)}<span class="xm-tag">${d.day}</span><span class="xm-sparks" aria-hidden="true"></span></button>`;
  }



  // Everything this person has opened, grouped, so they can go back to any of it: wear a look, watch a scene,
  // replay a game, open what they made, switch an app look on or off.
  function shelfHtml() {
    const opened = month.doors.filter((d) => d.opened);
    if (!opened.length) return `<div class="xm-shelf"><div class="xm-shelf-title">Your presents</div><div class="xm-muted">Everything you unwrap is kept here, to wear, watch, play or use again whenever you like.</div></div>`;
    const on = appLooksOn();
    const decorOff = (() => { try { return localStorage.getItem(DECOR_KEY) === "off"; } catch { return false; } })();
    const groups = KIND_GROUP.map(([kind, label]) => {
      const items = opened.filter((d) => d.kind === kind);
      if (!items.length) return "";
      return `<div class="xm-shelf-group"><div class="xm-extra-title">${label}</div><div class="xm-shelf-row">${items.map((d) => {
        const state = kind === "look" ? (month.worn === d.key ? "Wearing" : "Wear") : kind === "applook" ? (on.includes(d.key) ? "On" : "Off") : kind === "game" ? "Play" : kind === "scene" ? "Watch" : "Open";
        const lit = (kind === "look" && month.worn === d.key) || (kind === "applook" && on.includes(d.key));
        return `<button type="button" class="xm-shelf-item${lit ? " is-on" : ""}" data-day="${d.day}" title="${esc(d.title)}"><span class="xm-shelf-art">${rewardArt(d, 58)}</span><span class="xm-shelf-name">${esc(d.title)}</span><span class="xm-shelf-state">${state}</span></button>`;
      }).join("")}${kind === "look" && month.worn ? `<button type="button" class="link-btn" data-wear="">Take my look off</button>` : ""}</div></div>`;
    }).join("");
    return `<div class="xm-shelf"><div class="xm-shelf-title">Your presents <span>${opened.length} unwrapped</span></div>${groups}
      <label class="xm-switch xm-shelf-switch"><input type="checkbox" data-decor ${decorOff ? "" : "checked"}> Show the team's looks on their pictures</label>
      ${petCharacter() ? `<label class="xm-switch xm-shelf-switch"><input type="checkbox" data-pet ${petOn() ? "checked" : ""}> Keep my ${PET_NAMES[petCharacter()]} next to Caro</label>` : ""}</div>`;
  }

  function wallHtml() {
    const rows = [];
    for (let i = 0; i < 31; i += 8) rows.push(month.doors.slice(i, i + 8));
    return `<div class="xm-wall"><div class="xm-lights-top" aria-hidden="true"></div>${rows.map((r, i) => `<div class="xm-row${i === rows.length - 1 ? " is-last" : ""}">${r.map(boxHtml).join("")}</div>`).join("")}</div>
      ${month.unavailable ? `<p class="xm-note">The calendar's table isn't set up yet, so doors can't be opened. An admin needs to run sql/058_advent_calendar.sql.</p>` : ""}
      <div class="xm-foot">${through() > month.today ? `The break is coming, so doors up to ${through()} are open early. Open them all by 31 December, when the calendar ends.` : "Missed a day? Its present waits for you; tomorrow's stays wrapped."}</div>
      ${month.doors.some((d) => d.opened) ? `<div class="xm-recap-cta"><button type="button" class="btn btn-ghost" data-adv="recap">✨ Your December so far</button></div>` : ""}
      <div data-games>${gamesHtml()}</div>
      ${jumperLineHtml()}
      ${cocoaTableHtml()}
      ${receivedCardsHtml()}
      ${shelfHtml()}`;
  }

  // The colour version of a look this person unwrapped (from the door it came from).
  const variantGuess = (key) => { const d = month.doors.find((x) => x.key === key); return d ? d.variant : 0; };

  function frame() {
    closeWall();
    overlay = document.createElement("div");
    overlay.className = "bg-overlay xm-overlay";
    overlay.innerHTML = `<div class="xm-window" role="dialog" aria-modal="true" aria-label="Your advent calendar">
      <div class="xm-head"><div class="xm-head-text"><div class="xm-title">Your advent calendar</div><div class="xm-sub" data-sub></div></div>
        <div class="xm-head-stats" data-stats></div>
        <div class="xm-music" data-music></div>
        <button type="button" class="btn btn-ghost btn-small" data-adv="close">Close</button></div>
      <div class="xm-body" data-body></div></div>`;
    document.body.append(overlay);
    document.documentElement.classList.add("game-open");
    overlay.addEventListener("click", onClick);
    overlay.addEventListener("change", onChange);
    if (window.dmeAdventMusic) window.dmeAdventMusic.mount(overlay.querySelector("[data-music]"));
  }

  function closeWall() {
    if (stopGame) { stopGame(); stopGame = null; }
    if (window.dmeAdventMusic) window.dmeAdventMusic.unmount();
    if (overlay) { overlay.remove(); overlay = null; }
    document.documentElement.classList.remove("game-open");
  }

  function showWall() {
    if (!overlay) return;
    currentDay = 0;
    if (stopGame) { stopGame(); stopGame = null; }
    overlay.querySelector("[data-sub]").textContent = `December ${month.today} · a present a day, each one starring you`;
    overlay.querySelector("[data-stats]").innerHTML = statsHtml();
    overlay.querySelector("[data-body]").innerHTML = todayBannerHtml() + newCardsHtml() + `<div data-overtaken>${overtakenHtml()}</div>` + wallHtml();
    nextDoorTimer();
  }

  // Progress and the days to Christmas, in the header.
  function statsHtml() {
    const opened = month.doors.filter((d) => d.opened).length;
    const toXmas = 25 - month.today;
    return `<div class="xm-stat"><b>${opened}</b><span>of 31 opened</span><i class="xm-stat-bar"><i style="width:${Math.round((opened / 31) * 100)}%"></i></i></div>
      <div class="xm-stat"><b>${toXmas > 0 ? toXmas : "🎄"}</b><span>${toXmas > 1 ? "days to Christmas" : toXmas === 1 ? "day to Christmas" : toXmas === 0 ? "Merry Christmas!" : "Happy holidays"}</span></div>`;
  }

  // Above the wall: today's present waiting, or how long until the next one.
  function todayBannerHtml() {
    const d = todayDoor();
    if (!d) return "";
    if (!d.opened) {
      return `<div class="xm-today is-ready"><span class="xm-today-art">${hangingImg(d.day, "xm-today-img")}</span>
        <div class="xm-today-text"><b>Door ${d.day} is ready for you</b><span>There's a present with your name on it.</span></div>
        <button type="button" class="btn btn-primary" data-open-today>Open it</button></div>`;
    }
    const left = waitingDoors(); const waiting = left.length; const next = left.find((x) => x.day > month.today) || left[0];
    return `<div class="xm-today"><span class="xm-today-art">${rewardArt(d, 54)}</span>
      <div class="xm-today-text"><b>Today: ${esc(d.title)}</b><span>${nextOpens() ? `${nextOpens()} in <span data-next-in>a few hours</span>.` : waiting ? "Every door is open now." : month.today < 31 ? "That was the last door. Merry Christmas!" : "That was the last door. Happy New Year!"}${waiting ? ` You have ${waiting} more present${waiting === 1 ? "" : "s"} to open.` : ""}</span></div>
      ${next ? `<button type="button" class="btn btn-primary" data-open-next="${next.day}">Open door ${next.day}</button>` : `<button type="button" class="btn btn-ghost" data-day-open="${d.day}">See it again</button>`}</div>`;
  }
  function nextDoorTimer() {
    const tick = () => {
      const el = overlay && overlay.querySelector("[data-next-in]");
      if (!el) return;
      const now = new Date(); const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const mins = Math.max(1, Math.round((midnight - now) / 60000));
      el.textContent = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} minutes`;
      setTimeout(tick, 30000);
    };
    tick();
  }

  // Teammates may have played since this page loaded: fetch the month again (at most once a minute) and redraw the boards.
  let boardsAt = 0;
  function refreshBoards() {
    if (Date.now() - boardsAt < 60000) return;
    boardsAt = Date.now();
    apiGet("buddy/advent", { day: localDay() }).then((data) => {
      if (busy || !data || !data.active) return; // a present is being opened: it brings its own fresh month
      take(data);
      redrawBoards();
    }).catch(() => {});
  }
  function redrawBoards() {
    if (!overlay) return;
    const games = overlay.querySelector("[data-games]"); if (games) games.innerHTML = gamesHtml();
    const over = overlay.querySelector("[data-overtaken]"); if (over) over.innerHTML = overtakenHtml();
  }

  async function openWall(day) {
    if (!active()) return;
    frame();
    showWall();
    refreshBoards();
    if (day) {
      const d = door(day);
      if (d && !d.locked && !d.opened) await unwrap(day);
    }
  }

  // A soft jingle as a present opens: three bell notes and a shake of sleigh bells. Only with Caro's Sound switch on
  // (the same setting as her win chime), and never with reduced motion asked for.
  let jingleCtx = null;
  function jingle() {
    if (readJson("dmeBuddySound", false) !== true) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      jingleCtx = jingleCtx || new Ctx();
      const ac = jingleCtx; const t = ac.currentTime + 0.02;
      const ping = (freq, at, len, vol, type = "sine") => {
        const osc = ac.createOscillator(); const gain = ac.createGain();
        osc.type = type; osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t + at);
        gain.gain.exponentialRampToValueAtTime(vol, t + at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
        osc.connect(gain).connect(ac.destination);
        osc.start(t + at); osc.stop(t + at + len + 0.05);
      };
      [[659, 0], [659, 0.16], [659, 0.32]].forEach(([f, at]) => { ping(f, at, 0.3, 0.09, "triangle"); ping(f * 2, at, 0.18, 0.025); });
      for (let i = 0; i < 9; i += 1) ping(2400 + Math.random() * 1600, 0.5 + i * 0.045 + Math.random() * 0.02, 0.12, 0.022);
    } catch { /* sound isn't available */ }
  }

  async function unwrap(day) {
    if (busy) return;
    const box = overlay && overlay.querySelector(`.xm-box[data-day="${day}"]`);
    busy = true;
    try {
      const pending = apiPost("buddy/advent/open", { day, today: localDay() });
      if (!reduced()) jingle();
      if (box && !reduced()) { box.classList.add("is-opening"); await new Promise((r) => setTimeout(r, 900)); }
      take(await pending);
      const d = door(day);
      if (d) showDoor(d, true);
    } catch (err) {
      if (box) box.classList.remove("is-opening");
      showToast(err.message || "Couldn't open that present", true);
    } finally {
      busy = false;
    }
  }

  /* ---------- behind a door ---------- */

  function showDoor(d, fresh) {
    if (!overlay || !d) return;
    currentDay = d.day || -1; // -1: a game played without its door
    if (stopGame) { stopGame(); stopGame = null; }
    overlay.querySelector("[data-sub]").textContent = `${d.day ? `Door ${d.day}` : "Team games"} · ${KIND_LABEL[d.kind] || "A present"}`;
    overlay.querySelector("[data-stats]").innerHTML = statsHtml();
    const opened = month.doors.filter((x) => x.opened).map((x) => x.day);
    const at = opened.indexOf(d.day);
    const prev = at > 0 ? opened[at - 1] : 0; const next = at >= 0 && at < opened.length - 1 ? opened[at + 1] : 0;
    const body = overlay.querySelector("[data-body]");
    body.innerHTML = `<div class="xm-door"><div class="xm-door-nav">
        <button type="button" class="xm-pill" data-adv="wall">← All presents</button>
        <span class="xm-door-step">${prev ? `<button type="button" class="xm-pill is-round" data-day-open="${prev}" aria-label="Door ${prev}">‹</button>` : ""}<span>${d.day ? `Door ${d.day}` : "Team games"}</span>${next ? `<button type="button" class="xm-pill is-round" data-day-open="${next}" aria-label="Door ${next}">›</button>` : ""}</span></div>
      <div class="xm-door-card is-${esc(d.kind)}"><span class="xm-kind">${esc(KIND_LABEL[d.kind] || "A present")}</span>
      <h3 class="xm-door-title">${esc(d.title)}</h3><div class="xm-door-stage" data-stage></div></div></div>`;
    const stage = body.querySelector("[data-stage]");
    const render = RENDER[d.kind] || RENDER.scene;
    render(stage, d);
    if (fresh && !reduced()) {
      // The present arrives still wrapped: the paper tears down the middle, the halves fall away and confetti flies.
      const card = body.querySelector(".xm-door-card");
      card.insertAdjacentHTML("beforeend", `<div class="xm-wrap is-p${d.day % 4}" aria-hidden="true"><i class="xm-wrap-l"></i><i class="xm-wrap-r"></i><img class="xm-wrap-bow" src="${KIT}bow.webp" alt=""></div>`);
      const wrap = card.querySelector(".xm-wrap");
      setTimeout(() => { wrap.classList.add("is-torn"); if (window.dmeBuddy && window.dmeBuddy.api) window.dmeBuddy.api.confetti(body); }, 380);
      setTimeout(() => wrap.remove(), 1500);
    }
  }

  const RENDER = {
    // The special edition present: your own gingerbread, to use as your profile picture all December.
    special(stage, d) {
      const on = month.worn === d.key;
      stage.innerHTML = `<div class="xm-se"><div class="xm-se-badge">Special edition</div><div class="xm-se-art">${gingerArt(260)}</div>
        <p class="xm-muted">Painted just for you. Use it as your profile picture and the team sees it next to your name all December.</p>
        <div class="xm-actions"><button type="button" class="btn ${on ? "btn-ghost" : "btn-primary"}" data-wear="${on ? "" : esc(d.key)}">${on ? "Back to my photo" : "Use as my profile picture"}</button><button type="button" class="btn btn-ghost" data-download="gingerbread">Download picture</button></div></div>`;
    },
    look(stage, d) {
      const wearingIt = month.worn === d.key;
      stage.innerHTML = `<div class="xm-look-big xm-spot">${A.wearing(me(), d.key, d.variant, month.design, 280)}</div>
        <p class="xm-muted">Wear it and it shows on your picture across the app all month, for you and the team.</p>
        <div class="xm-actions"><button type="button" class="btn ${wearingIt ? "btn-ghost" : "btn-primary"}" data-wear="${wearingIt ? "" : esc(d.key)}">${wearingIt ? "Take it off" : "Wear it"}</button></div>`;
    },
    scene(stage, d) {
      if (d.key === "finale-newyear" && window.dmeAdventNewYear) { newYearEve(stage, d); return; }
      stage.innerHTML = `<div class="xm-scene-wrap" data-scene>${A.scene(me(), d.key, d.variant)}</div>
        <div class="xm-actions">${d.key === "globe" && !A.paintedScene(me(), "globe") ? '<button type="button" class="btn btn-primary" data-adv="shake">Shake it</button>' : ""}<button type="button" class="btn btn-ghost" data-download="${esc(d.key)}">Download picture</button></div>
        ${d.key === "finale-christmas" && petCharacter() ? `<p class="xm-muted">Your ${PET_NAMES[petCharacter()]} now keeps Caro company in the bottom corner of the app. Tap it for a hop.</p>
          <div class="xm-actions"><button type="button" class="btn ${petOn() ? "btn-ghost" : "btn-primary"}" data-pet-btn>${petOn() ? `Send my ${PET_NAMES[petCharacter()]} home` : `Bring my ${PET_NAMES[petCharacter()]} to Caro`}</button></div>` : ""}
        `;
      playWhenLoaded(stage.querySelector(".xm-cs"));
    },
    game(stage, d) {
      const blurb = { catch: "Steer your stocking under the falling presents: 20 points in 30 seconds. Gold stars are worth 3, ice freezes you.", snowball: "Caro is hiding all over the snowy hill. Hit her 10 times in 35 seconds, and leave the snowmen alone.", tree: "Hang 10 ornaments on the tree and you go on top as the star.", findme: "Find your own face in a growing snowy crowd, 5 times in a minute.", teammatch: "Match the pairs of team pictures in as few moves as you can.", slide: "Put your festive picture back together. Hold Peek to see it whole." }[d.key] || "";
      const best = readJson(`dmeAdventBest:${d.key}`, 0);
      stage.innerHTML = `<div class="xm-look-big">${A.wearing(me(), month.worn || "", month.wornVariant, month.design, 120)}</div><p class="xm-muted">${esc(blurb)}</p>${toBeatHtml(d.key)}
        <div class="xm-actions"><button type="button" class="btn btn-primary" data-play="${esc(d.key)}">Play</button></div>${best ? `<div class="xm-muted">Your best: ${"★".repeat(best)}</div>` : ""}
        <div data-board>${teamBoardHtml(d.key)}</div>`;
    },
    applook(stage, d) {
      const on = appLooksOn().includes(d.key);
      stage.innerHTML = `<div class="xm-applook-preview xm-prev-${esc(d.key)}" aria-hidden="true"><div class="xm-prev-header"></div><div class="xm-prev-side"></div><div class="xm-prev-main">${rewardArt(d, 90)}</div></div>
        <p class="xm-muted">${esc(APPLOOKS[d.key] || "")}. Only you see it, and you can switch it off any time from the calendar.</p>
        <div class="xm-actions"><button type="button" class="btn ${on ? "btn-ghost" : "btn-primary"}" data-applook-btn="${esc(d.key)}">${on ? "Turn it off" : "Turn it on"}</button></div>`;
    },
    make(stage, d) { (MAKE[d.key] || MAKE.teamtree)(stage, d); },
  };

  // Door 31: New Year's Eve at the window, with fireworks to set off (advent-newyear.js), then your December.
  let newYear = null;
  function newYearEve(stage, d) {
    stage.innerHTML = `<div class="xm-scene-wrap" data-scene>${window.dmeAdventNewYear.html(me())}</div>
      <div class="xm-actions" data-ny-actions><button type="button" class="btn btn-primary" data-ny-again>Count down again</button><button type="button" class="btn btn-ghost" data-ny-sound aria-pressed="false">Turn sound on</button><button type="button" class="btn btn-ghost" data-download="${esc(d.key)}">Download picture</button></div>
      <div class="xm-countdown" data-countdown></div>${recapBlock("Your December")}`;
    const show = newYear = window.dmeAdventNewYear.mount(stage.querySelector("[data-ny]"), { year: Number(month.year) + 1 });
    const again = stage.querySelector("[data-ny-again]"); const sound = stage.querySelector("[data-ny-sound]");
    if (show.quiet) { again.remove(); sound.remove(); } else {
      again.addEventListener("click", () => show.play());
      sound.addEventListener("click", () => { const on = show.sound(sound.getAttribute("aria-pressed") !== "true"); sound.setAttribute("aria-pressed", String(on)); sound.textContent = on ? "Turn sound off" : "Turn sound on"; });
    }
    countdown(stage.querySelector("[data-countdown]"));
  }

  function countdown(el) {
    if (!el) return;
    const tick = () => {
      if (!el.isConnected) return;
      const now = new Date();
      const midnight = new Date(now.getFullYear() + 1, 0, 1);
      const ms = midnight - now;
      if (ms <= 0 || now.getMonth() !== 11) { el.textContent = "Happy New Year!"; return; }
      const h = Math.floor(ms / 3600000); const m = Math.floor((ms % 3600000) / 60000); const s = Math.floor((ms % 60000) / 1000);
      el.textContent = `${h}h ${pad(m)}m ${pad(s)}s until midnight`;
      setTimeout(tick, 1000);
    };
    tick();
  }

  /* ---------- make and share ---------- */

  const KIT = "avatar/advent/kit/";
  const kimg = (name, style = "", cls = "") => `<img${cls ? ` class="${cls}"` : ""} src="${KIT}${name}.webp" alt="" draggable="false" style="${style}">`;

  /* The cocoa door uses the mug colours to pick one of Caro's finished cocoas. */
  const MUGS = [["red", "Red"], ["green", "Green"], ["sky", "Sky blue"], ["cream", "Cream"], ["navy", "Navy"], ["pink", "Pink"], ["mint", "Mint"]];
  // Caro's finished cocoas (kit/full-1 to full-7), one per mug colour, in the same order.
  const cocoaNo = (mug) => Math.max(1, MUGS.findIndex(([k]) => k === mug) + 1);
  // Building it on screen (in a 220 x 262 box): the mug, then each of the painting's own toppings falls into its
  // place, then the finished painting settles over it. Places checked in the browser.
  const COCOA_RECIPES = { red: ["cream", "choc", "sprinkles", "candycane"], green: ["cream", "caramel", "cinnamon", "holly"], sky: ["cream", "chips", "wafer", "star"],
    cream: ["cream", "hearts", "candycane", "heart"], navy: ["cream", "chips", "wafer", "gingerbread"], pink: ["cream", "sprinkles", "candycane", "star"], mint: ["cream", "choc", "cinnamon", "holly"] };
  const TOP_ROLE = { cream: "cream", choc: "drizzle", caramel: "drizzle", sprinkles: "sprinkle", chips: "sprinkle", hearts: "sprinkle",
    candycane: "stick", wafer: "stick", cinnamon: "stick", star: "topper", gingerbread: "topper", heart: "topper", holly: "holly" };
  const TOP_SPOT = { stick: [124, 26, 0, 132, 14], cream: [34, 30, 152, 104, 0], drizzle: [48, 38, 124, 70, 0], sprinkle: [54, 34, 112, 60, 0], topper: [86, 14, 48, 0, 0], holly: [14, 100, 64, 0, 0] };
  const TOP_LAYER = { stick: 1, cream: 3, drizzle: 4, sprinkle: 5, topper: 6, holly: 7 }; // the mug is layer 2
  // Where the mug body sits in each picture (left and right edge at the bottom, and the picture's size), so the
  // finished painting lines up with the mug it was built on.
  const FULL_FIT = { red: [230, 270, 29, 155], green: [232, 262, 39, 159], sky: [217, 279, 33, 149], cream: [206, 273, 29, 144], navy: [210, 259, 27, 142], pink: [207, 275, 30, 141], mint: [207, 278, 27, 140] };
  const MUG_FIT = { red: [200, 163, 29, 125], green: [201, 163, 29, 124], sky: [199, 163, 26, 123], cream: [197, 168, 30, 124], navy: [195, 163, 26, 120], pink: [196, 164, 26, 120], mint: [198, 167, 28, 122] };
  function cocoaBuildHtml(mug) {
    const [mw, mh, ml, mr] = MUG_FIT[mug]; const mugW = 192; const mk = mugW / mw; const mugTop = 96; const mugBottom = mugTop + mh * mk;
    const [fw, fh, fl, fr] = FULL_FIT[mug]; const fk = ((mr - ml) * mk) / (fr - fl);
    const fullLeft = 14 + ml * mk - fl * fk; const fullTop = mugBottom - fh * fk;
    const style = ([l, t, w, h, r]) => `left:${l}px;top:${t}px;${w ? `width:${w}px;` : ""}${h ? `height:${h}px;` : ""}${r ? `--r:${r}deg;` : ""}`;
    const pieces = COCOA_RECIPES[mug].map((t, i) => { const role = TOP_ROLE[t]; return `<img class="xm-c2-piece is-${role}" src="${KIT}top-${t}.webp" alt="" draggable="false" style="${style(TOP_SPOT[role])}z-index:${TOP_LAYER[role]};animation-delay:${(1.1 + i * 0.5).toFixed(2)}s, var(--done)">`; }).join("");
    const done = 1.1 + COCOA_RECIPES[mug].length * 0.5 + 0.3;
    return `<div class="xm-c2-build" style="--done:${done}s">${kimg(`mug-${mug}`, `left:14px;top:${mugTop}px;width:${mugW}px;z-index:2`, "xm-c2-mugpiece")}${pieces}
      <img class="xm-c2-final" src="${KIT}full-${cocoaNo(mug)}.webp" alt="" draggable="false" style="left:${fullLeft.toFixed(1)}px;top:${fullTop.toFixed(1)}px;width:${(fw * fk).toFixed(1)}px;z-index:9"></div>`;
  }

  const COCOA_NAMES = { red: "Candy cane classic", green: "Caramel and cinnamon", sky: "Starry chocolate chip", cream: "Peppermint hearts",
    navy: "Gingerbread mocha", pink: "Sprinkle party", mint: "Holly and chocolate" };
  // Everyone on the team for the team presents, leaving out system accounts such as "BD Meetings (integration)".
  function teamPeople() {
    const list = (window.dmeAvatars && window.dmeAvatars.list && window.dmeAvatars.list()) || [];
    return list.filter((p) => !/\((integration|system|bot)\)/i.test(String(p.name || "")));
  }
  const wornFor = (userId) => teamWorn.get(userId) || null;

  // The team's jumper line: every jumper a teammate has knitted or picked, pegged on a washing line. Tap one to turn it
  // round (the name on the back), give your vote for the best jumper (one vote, not your own; the most votes wins the
  // rosette), or copy it into your own designer to make it yours.
  let knitCopy = null;
  function jumperOf(userId) {
    const mine = myPerson();
    const d = userId === mine.userId ? month.design : (wornFor(userId) || {}).design;
    const j = d && d.jumper;
    return j && (A.isKnit(j) || j.sweater) ? j : null;
  }
  function jumperVotes() {
    const mine = myPerson(); const votes = new Map();
    for (const p of teamPeople()) {
      const d = p.userId === mine.userId ? month.design : (wornFor(p.userId) || {}).design;
      const v = d && d.vote;
      if (v && v !== p.userId && jumperOf(v)) votes.set(v, (votes.get(v) || 0) + 1);
    }
    return votes;
  }
  function jumperLineHtml() {
    const mine = myPerson();
    const people = teamPeople().filter((p) => jumperOf(p.userId));
    if (!people.length) return "";
    const votes = jumperVotes(); const top = Math.max(0, ...votes.values());
    const myVote = month.design && month.design.vote;
    const designer = month.doors.find((d) => d.key === "jumper-design");
    return `<div class="xm-jumperline"><div class="xm-extra-title">The team's jumper line <span>vote for the best one</span></div>
      <div class="xm-jl-line" aria-hidden="true"></div><div class="xm-jl-row">${people.map((p, i) => {
        const j = jumperOf(p.userId); const knit = A.isKnit(j); const me = p.userId === mine.userId; const n = votes.get(p.userId) || 0;
        const front = knit ? `<svg viewBox="0 0 360 320" aria-hidden="true">${A.knitAlone(j)}</svg>` : kimg(`sweater-${j.sweater}`, "width:100%");
        const backSide = knit ? `<svg viewBox="0 0 360 320" aria-hidden="true">${A.knitBack(j)}</svg>` : front;
        return `<div class="xm-jl-item" style="--sway:${(((i * 7) % 5) - 2) * 0.8}deg;--d:-${(i * 0.45) % 3}s">
          <button type="button" class="xm-jl-jumper" data-jl-turn title="Turn it round" aria-label="${esc(p.name)}'s jumper, turn it round"><span class="xm-jl-peg"></span><span class="xm-jl-peg"></span>
            <span class="xm-jl-card"><span class="xm-jl-face">${front}</span><span class="xm-jl-face is-back">${backSide}</span></span>${n && n === top ? '<span class="xm-jl-rosette" title="Team favourite">🏅</span>' : ""}</button>
          <span class="xm-jl-who">${window.dmeAvatars.html(p, 22)}${esc(String(p.name || "").split(" ")[0])}${me ? " (you)" : ""}</span>
          <span class="xm-jl-acts">${me ? `<span class="xm-jl-count">${n ? `♥ ${n}` : ""}</span>` : `<button type="button" class="xm-jl-vote${myVote === p.userId ? " is-on" : ""}" data-jl-vote="${esc(p.userId)}" aria-pressed="${myVote === p.userId}" title="${myVote === p.userId ? "Your vote" : "Vote for this one"}">♥ ${n || ""}</button>`}
            ${knit && !me && designer && designer.opened ? `<button type="button" class="link-btn" data-jl-copy="${esc(p.userId)}">Copy</button>` : ""}</span></div>`;
      }).join("")}</div></div>`;
  }

  // The games, for the boards. Decorating the tree always gives three stars, so it has no race and no champion's points.
  const GAMES_LIST = [["catch", "Catch the presents"], ["snowball", "Snowball fight with Caro"], ["findme", "Find yourself in the snow"],
    ["teammatch", "Team memory match"], ["slide", "Your festive puzzle"], ["tree", "Decorate the tree"]];
  const RACES = GAMES_LIST.filter(([k]) => k !== "tree");
  const gameTitle = (key) => (GAMES_LIST.find(([k]) => k === key) || [])[1] || "the game";
  const firstName = (p) => String((p && p.name) || "").split(" ")[0];
  const NO_TIME = 1e9; // a best from before times were kept: behind anyone with a time
  const timeText = (ms) => (ms < 60000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.floor(ms / 60000)}m ${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}s`);

  // Everyone's best at one game (kept on the server once they finish a round): most stars first, then the fastest
  // time, then whoever got there first.
  function gameRows(key) {
    const mine = myPerson();
    return teamPeople().map((p) => {
      const sc = p.userId === mine.userId ? (month.design && month.design.scores && month.design.scores[key]) || (wornFor(p.userId)?.design?.scores?.[key])
        : wornFor(p.userId)?.design?.scores?.[key];
      return sc && Number(sc.s) > 0 ? { p, s: Math.min(3, Number(sc.s)), t: Number(sc.t) || NO_TIME, at: String(sc.at || ""), me: p.userId === mine.userId } : null;
    }).filter(Boolean).sort((a, b) => b.s - a.s || a.t - b.t || a.at.localeCompare(b.at));
  }
  const MEDALS = ["#f6c945", "#c9d1da", "#d99a5b"];
  const boardPlace = (i) => `<span class="xm-board-n" style="${i < 3 ? `background:${MEDALS[i]}` : ""}">${i + 1}</span>`;
  const boardName = (r) => `${window.dmeAvatars ? window.dmeAvatars.html(r.p, 26) : ""}<span class="xm-board-name">${esc(firstName(r.p))}${r.me ? " (you)" : ""}</span>`;

  // One game's board, on its intro and its result screen: the top five, and you if you're further down.
  function teamBoardHtml(key) {
    const all = gameRows(key).map((r, i) => ({ ...r, i }));
    if (!all.length) return `<div class="xm-board"><div class="xm-board-title">Team stars</div><p class="xm-muted">No one has played yet. Be the first on the board!</p></div>`;
    const race = key !== "tree";
    const rows = all.filter((r) => r.i < 5 || r.me);
    return `<div class="xm-board"><div class="xm-board-title">Team stars</div><ol>${rows.map((r) => `<li class="${r.me ? "is-me" : ""}">
      ${boardPlace(r.i)}${boardName(r)}${race ? `<span class="xm-board-time">${r.t < NO_TIME ? timeText(r.t) : "no time yet"}</span>` : ""}<span class="xm-board-stars">${"★".repeat(r.s)}<i>${"★".repeat(3 - r.s)}</i></span></li>`).join("")}</ol>
      ${race ? '<p class="xm-board-note">Same stars? The fastest time wins.</p>' : ""}</div>`;
  }

  // Before a round: who to beat and by how much.
  function toBeatHtml(key) {
    const first = key === "tree" ? null : gameRows(key)[0];
    if (!first) return "";
    const time = first.t < NO_TIME ? ` in <b>${timeText(first.t)}</b>` : "";
    return `<p class="xm-beat">${first.me ? `You're in first place with ${"★".repeat(first.s)}${time}.${time ? " Can you go faster?" : " Play again to put a time on it."}`
      : `To beat: ${esc(firstName(first.p))}, ${"★".repeat(first.s)}${time}`}</p>`;
  }
  // After a round: how it compares with the best of everyone else.
  function gapHtml(key, stars, ms) {
    const rival = key === "tree" ? null : gameRows(key).find((r) => !r.me);
    if (!rival || !stars) return "";
    const who = esc(firstName(rival.p)); const timed = ms && rival.t < NO_TIME;
    let line;
    if (stars > rival.s) line = `More stars than ${who}, the next best on the team.`;
    else if (stars < rival.s) line = `${who} leads with ${"★".repeat(rival.s)}${rival.t < NO_TIME ? ` in ${timeText(rival.t)}` : ""}.`;
    else if (!timed) line = ms ? `Level with ${who} on stars, and your time puts you ahead.` : "";
    else if (ms < rival.t) line = `${timeText(rival.t - ms)} faster than ${who}!`;
    else if (ms > rival.t) line = `${who} is ${timeText(ms - rival.t)} ahead.`;
    else line = `Exactly the same time as ${who}!`;
    return line ? `<p class="xm-beat">${line}</p>` : "";
  }

  // The champions: 3 points for first in a game, 2 for second, 1 for third. Level on points: more first places wins.
  function champions() {
    const byId = new Map();
    for (const [key] of RACES) {
      gameRows(key).slice(0, 3).forEach((r, i) => {
        const c = byId.get(r.p.userId) || { p: r.p, me: r.me, points: 0, golds: 0 };
        c.points += 3 - i; if (!i) c.golds += 1;
        byId.set(r.p.userId, c);
      });
    }
    return [...byId.values()].sort((a, b) => b.points - a.points || b.golds - a.golds || String(a.p.name).localeCompare(String(b.p.name)));
  }
  const gameDoor = (key) => month.doors.find((d) => d.key === key && d.opened) || (month.gamesOpen ? { day: 0, key, kind: "game", title: gameTitle(key) } : null);
  function openGame(key) { const d = gameDoor(key); if (d) showDoor(d, false); }

  // On the calendar page: the champions board and every game with its leader.
  function gamesHtml() {
    const champs = champions(); const top = champs[0];
    const isTop = (c) => c.points === top.points && c.golds === top.golds;
    const board = champs.length ? `<div class="xm-board is-champs"><div class="xm-board-title">Games champions</div><ol>${champs.map((c, i) => ({ ...c, i })).filter((c) => c.i < 5 || c.me).map((c) => `<li class="${c.me ? "is-me" : ""}">
        ${boardPlace(c.i)}${boardName(c)}${isTop(c) ? '<span class="xm-board-crown" title="Champion">👑</span>' : ""}<span class="xm-board-time">${c.golds ? `${c.golds} first place${c.golds === 1 ? "" : "s"}` : ""}</span><span class="xm-board-pts">${c.points} pt${c.points === 1 ? "" : "s"}</span></li>`).join("")}</ol>
        <p class="xm-board-note">3 points for first in a game, 2 for second, 1 for third.</p></div>`
      : `<div class="xm-board is-champs"><div class="xm-board-title">Games champions</div><p class="xm-muted">No scores yet. Play a game to get on the board.</p></div>`;
    const tiles = GAMES_LIST.map(([key, title]) => {
      const lead = key === "tree" ? null : gameRows(key)[0]; const can = gameDoor(key);
      const sub = lead ? `👑 ${esc(lead.me ? "You" : firstName(lead.p))}${lead.t < NO_TIME ? ` · ${timeText(lead.t)}` : ""}` : key === "tree" ? "Just for fun" : "No one yet";
      return `<button type="button" class="xm-gtile" data-game-open="${key}" ${can ? "" : "disabled"}><span class="xm-gtile-art">${rewardArt({ key, kind: "game" }, 44)}</span>
        <span class="xm-gtile-text"><b>${esc(title)}</b><span>${sub}</span></span><span class="xm-gtile-go">${can ? "Play" : "🔒"}</span></button>`;
    }).join("");
    const note = month.gamesOpen ? "open to everyone" : month.gamesFrom ? `open to everyone from ${month.gamesFrom} December` : "";
    return `<div class="xm-extra-title">Team games <span>${note}</span></div><div class="xm-games">${board}<div class="xm-gtiles">${tiles}</div></div>`;
  }

  // Told when a teammate takes your first place. This browser remembers which games you led; the message stays on Today
  // and the calendar until you play that game again or close it.
  function lostFirsts() {
    if (!active()) return [];
    const k = `dmeAdventLead:${month.year}:${(me() || {}).username || ""}`;
    const was = readJson(k, {}); const now = { ...was }; const lost = [];
    for (const [key] of RACES) {
      const first = gameRows(key)[0];
      if (!first) continue; // the team isn't loaded yet, or nobody has played
      if (first.me) now[key] = "lead";
      else if (was[key]) { now[key] = "lost"; lost.push({ key, by: first }); }
    }
    if (JSON.stringify(now) !== JSON.stringify(was)) writeJson(k, now);
    return lost;
  }
  function clearLost(key) {
    const k = `dmeAdventLead:${month.year}:${(me() || {}).username || ""}`;
    const was = readJson(k, {});
    if (was[key] === "lost") { delete was[key]; writeJson(k, was); }
  }
  function overtakenHtml() {
    return lostFirsts().map(({ key, by }) => `<div class="xm-newcards xm-overtaken"><img src="${ART}${REWARD[key]}.webp" alt=""><span><b>${esc(firstName(by.p))}</b> took your first place in ${esc(gameTitle(key))}${by.t < NO_TIME ? ` with ${"★".repeat(by.s)} in ${timeText(by.t)}` : ""}</span>
      ${gameDoor(key) ? `<button type="button" class="btn btn-primary btn-small" data-lost-play="${key}">Play again</button>` : ""}<button type="button" class="link-btn" data-lost-ok="${key}" aria-label="Close this message">Close</button></div>`).join("");
  }

  // The team's cocoa table: every mug a teammate has shared, with their picture. Shown on the calendar page for
  // everyone (and inside the cocoa door), whether or not they got the cocoa present themselves.
  function cocoaTableHtml(title = "The team's cocoa table") {
    const shared = teamPeople().filter((p) => { const w = wornFor(p.userId); return w && w.design && w.design.cocoa; });
    if (!shared.length) return "";
    return `<div class="xm-cocoa-table"><div class="xm-extra-title">${esc(title)}</div><div class="xm-mugs">${shared.map((p) => `<div class="xm-mug" title="${esc(COCOA_NAMES[wornFor(p.userId).design.cocoa.mug] || "")}">${kimg(`full-${cocoaNo(wornFor(p.userId).design.cocoa.mug)}`, "width:70px")}${window.dmeAvatars.html(p, 24)}<span>${esc(String(p.name || "").split(" ")[0])}</span></div>`).join("")}</div></div>`;
  }

  // Sent cards store these by position, so only ever add to the end.
  const CARDS = [["cm-card-holly", "Holly wreath"], ["cm-card-green", "Pine and lights"], ["cm-card-red", "Red bauble"], ["cm-card-blue", "Snowy evening"]];
  const GREETINGS = [["cm-merry", "Merry Christmas"], ["cm-merry-sparkly", "Merry Christmas, sparkly"], ["cm-happy", "Happy Holidays"], ["cm-warm", "Warm Wishes"]];
  const STICKERS = ["gingerbread", "snowman", "santahat", "candycane", "gift", "star", "sparkles", "tree", "snowflakes", "holly", "bow-red", "bow-green", "reindeer", "ornament", "stocking"];
  const STICKER_SPOTS = ["left:5%;top:8%", "right:5%;top:8%", "left:5%;top:42%", "right:5%;top:42%"] // clear of the face and the ribbon;

  /* Christmas cards travel as a thank-you (sql/033), so they reach people the same way. The text starts with a short
     code for the design: "🎄 Christmas card[front|greeting|stickers]: message", stickers as letters a, b, c... */
  const CARD_PREFIX = "🎄 Christmas card";
  const CARD_MAX = 108; // the thank-you limit is 140 characters, and the code takes up to 32
  const CARD_RE = /^🎄 Christmas card(?:\[(\d)\|(\d)\|([a-o]{0,4})\])?: ([\s\S]*)$/u;
  const encodeCard = (d, message) => `${CARD_PREFIX}[${d.card}|${d.greeting}|${d.stickers.map((i) => String.fromCharCode(97 + i)).join("")}]: ${message}`;
  // "Your December" sent as a card: "🎄 Christmas card[r<doors>.<stars>.<looks>.<cards>.<painted character>]: message".
  // The receiver sees a little version of the sender's month on the front and their message inside.
  const RECAP_RE = /^🎄 Christmas card\[r(\d{1,2})\.(\d{1,2})\.(\d{1,3})\.(\d{1,3})\.([a-z]{0,8})\]: ([\s\S]*)$/u;
  const RECAP_MAX = 90; // 140 less the code
  const encodeRecap = (r, message) => `${CARD_PREFIX}[r${Math.min(31, r.doors)}.${Math.min(99, r.stars)}.${Math.min(999, r.looks)}.${Math.min(999, r.cards)}.${r.ch || ""}]: ${message}`;
  function parseCard(body) {
    const r = RECAP_RE.exec(String(body || ""));
    if (r) return { card: 0, greeting: 0, stickers: [], message: r[6] || "", recap: { doors: Number(r[1]), stars: Number(r[2]), looks: Number(r[3]), cards: Number(r[4]), ch: PET_NAMES[r[5]] ? r[5] : "" } };
    const m = CARD_RE.exec(String(body || ""));
    if (!m) return null;
    const clamp = (v, list) => Math.min(list.length - 1, Math.max(0, Number(v) || 0));
    return { card: clamp(m[1], CARDS), greeting: clamp(m[2], GREETINGS), stickers: [...(m[3] || "")].map((ch) => ch.charCodeAt(0) - 97).filter((i) => i >= 0 && i < STICKERS.length), message: m[4] || "" };
  }
  // The front: the chosen card, the greeting, the stickers round the edge, and the face of the person it's for.
  function cardFrontHtml(d, forWho, from) {
    if (d.recap) return recapFrontHtml(d.recap, from);
    const ch = A.characterOf(forWho);
    const face = ch ? `<img class="xm-xcard-ginger" src="${A.charImg(ch, "gingerbread-head")}" alt="">` : `<svg viewBox="-41 -41 82 82" width="100%" height="100%" aria-hidden="true">${A.face(A.person(forWho), 0, 0, 40)}</svg>`;
    return `<div class="xm-xcard2 xm-card-front">${kimg(CARDS[d.card][0], "", "xm-xcard-bg")}<div class="xm-xcard-face">${face}</div>${kimg(GREETINGS[d.greeting][0], "", "xm-xcard-greet")}
      ${d.stickers.map((k, i) => kimg(`cm-${STICKERS[k]}`, STICKER_SPOTS[i], "xm-xcard-st")).join("")}</div>`;
  }
  // The front of a "Your December" card: the sender in Caro's wreath and their month's numbers as baubles.
  function recapFrontHtml(r, from) {
    const who = (from && typeof from === "object") ? from : ((window.dmeAvatars && window.dmeAvatars.find && window.dmeAvatars.find(from)) || { name: from || "" });
    const first = esc(String(who.name || "").split(" ")[0] || "Your teammate");
    const serif = "Georgia, 'Times New Roman', serif";
    const ch = r.ch || A.characterOf(who);
    const face = ch ? `<image href="${A.charImg(ch, "gingerbread-head")}" x="51" y="86" width="56" height="56" preserveAspectRatio="xMidYMid meet" clip-path="url(#rfRing)"/>` : `<g clip-path="url(#rfRing)">${A.face(A.person(who), 79, 112, 32)}</g>`;
    const stats = [["orn-red", r.doors, "doors"], ["orn-gold", `${r.stars}★`, "stars"], ["orn-green", r.looks, "looks"], ["orn-blue", r.cards, "cards"]];
    const tiles = stats.map(([orn, big, label], i) => {
      const x = 160 + (i % 2) * 68; const y = 100 + Math.floor(i / 2) * 50;
      return `<image href="${KIT}${orn}.webp" x="${x - 4}" y="${y}" width="26" height="30" preserveAspectRatio="xMidYMid meet"/>
        <text x="${x + 26}" y="${y + 18}" font-size="17" font-weight="800" fill="#a3242c" font-family="${serif}">${big}</text>
        <text x="${x + 26}" y="${y + 31}" font-size="9.5" fill="#6b4a2e" font-family="Inter, system-ui, sans-serif">${label}</text>`;
    }).join("");
    return `<div class="xm-xcard2 xm-card-front is-recap"><svg viewBox="0 0 300 230" width="300" height="230" role="img" aria-label="${first}'s December">
      <defs><linearGradient id="rfPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f6ead4"/></linearGradient><clipPath id="rfRing"><circle cx="79" cy="112" r="32"/></clipPath></defs>
      <rect x="1" y="1" width="298" height="228" rx="12" fill="url(#rfPaper)" stroke="#a3242c" stroke-width="2.5"/>
      <rect x="7" y="7" width="286" height="216" rx="8" fill="none" stroke="#2f6b4a" stroke-width="0.8" stroke-dasharray="2 3"/>
      <image href="${KIT}lights.webp" x="12" y="-2" width="276" height="44" preserveAspectRatio="none"/>
      <circle cx="79" cy="112" r="34" fill="#fdf3e1"/>${face}
      <image href="${ART}wreath.webp" x="24" y="50" width="110" height="104" preserveAspectRatio="xMidYMid meet"/>
      <text x="79" y="180" text-anchor="middle" font-size="12" font-style="italic" fill="#2f6b4a" font-family="${serif}">Merry Christmas</text>
      <text x="222" y="56" text-anchor="middle" font-size="16" font-weight="700" font-style="italic" fill="#a3242c" font-family="${serif}">${first}'s</text>
      <text x="222" y="80" text-anchor="middle" font-size="23" font-weight="700" font-style="italic" fill="#a3242c" font-family="${serif}">December</text>
      <text x="222" y="94" text-anchor="middle" font-size="8" letter-spacing="1.2" fill="#6b4a2e" font-family="Inter, system-ui, sans-serif">A PRESENT A DAY</text>
      ${tiles}
      <image href="${KIT}st-holly.webp" x="246" y="186" width="44" height="34"/></svg></div>`;
  }
  // The inside: the message in handwriting, and who it's from.
  function cardInsideHtml(message, from, placeholder) {
    const p = A.person(from);
    return `<div class="xm-card-inside"><div class="xm-card-msg${placeholder ? " is-placeholder" : ""}${message.length > 60 ? " is-long" : ""}">${esc(message)}</div>
      <div class="xm-card-from"><svg viewBox="-42 -42 84 84" width="30" height="30" aria-hidden="true">${A.face(p, 0, 0, 40)}</svg><span>From ${esc(String(p.name || "").split(" ")[0] || "a teammate")}</span></div></div>`;
  }
  // The red envelope a card travels in. data-step drives it (advent.css): front (the name), back (the seal), open,
  // out (the card has slid up out of it), fly (posted).
  function envelopeHtml(step, toName, front) {
    return `<div class="xm-env" data-step="${step}"><div class="xm-env-turn"><div class="xm-env-side is-name">${kimg("cm-env-front")}<b>${esc(String(toName || "").split(" ")[0])}</b></div><div class="xm-env-side is-seal">${kimg("cm-env-back")}</div></div>
      <div class="xm-env-open">${kimg("cm-env-open")}<div class="xm-env-card">${front}</div>${kimg("cm-env-pocket")}</div></div>`;
  }
  // Plays the envelope through a list of [step, how long it takes].
  async function playEnvelope(box, steps) {
    const env = box && box.querySelector(".xm-env");
    if (!env) return;
    void env.offsetWidth;
    for (const [step, ms] of steps) {
      if (!env.isConnected) return;
      env.dataset.step = step;
      await new Promise((r) => setTimeout(r, ms));
    }
  }

  // The cards someone has received, on the calendar page, to open again.
  function receivedCardsHtml() {
    const list = keptCards().filter((c) => parseCard(c.body));
    if (!list.length) return "";
    return `<div class="xm-cocoa-table"><div class="xm-extra-title">Cards for you</div><div class="xm-card-shelf">${list.map((c) => `<button type="button" class="xm-card-mini" data-open-card="${esc(c.id)}" title="From ${esc(c.from)}">${cardFrontHtml(parseCard(c.body), me(), c.from)}<span>${c.isNew ? "New! " : ""}From ${esc(String(c.from || "").split(" ")[0])}</span></button>`).join("")}</div></div>`;
  }

  // Cards received are kept in this browser so they can be read again from the calendar.
  const CARDS_KEY = "dmeAdventCards";
  const keptCards = () => readJson(CARDS_KEY, []);
  // Cards that have reached this person (from the pop-up check in buddy.js, or with the calendar). A new one waits on
  // Today and in the calendar until it's opened, whatever Caro's pop-ups are set to. Returns the ids still unopened.
  const toldSeen = new Set();
  function tellSeen(id) {
    if (toldSeen.has(String(id))) return;
    toldSeen.add(String(id));
    apiPost("buddy/kudos/seen", { id }).catch((err) => { toldSeen.delete(String(id)); console.log("[advent] " + err.message); });
  }
  function receiveCards(incoming) {
    const list = keptCards(); let changed = false;
    for (const k of incoming || []) {
      if (!parseCard(k.body)) continue;
      const id = String(k.id); const have = list.find((c) => c.id === id);
      if (!have) { list.push({ id, from: k.from, body: k.body, at: k.at || new Date().toISOString(), isNew: !k.seen }); changed = true; }
      else if (!have.isNew && !k.seen) tellSeen(id); // opened here, but the server didn't hear
      else if (have.isNew && k.seen) { have.isNew = false; changed = true; } // opened on another computer
    }
    if (changed) {
      list.sort((x, y) => String(y.at).localeCompare(String(x.at)));
      writeJson(CARDS_KEY, list.slice(0, 60));
      window.dmeToday?.rerender?.();
      window.dmeSuperHome?.rerender?.();
    }
    return newCards().map((c) => c.id);
  }
  const newCards = () => keptCards().filter((c) => c.isNew && parseCard(c.body));
  function newCardsHtml() {
    const list = newCards();
    if (!list.length) return "";
    const first = esc(String(list[list.length - 1].from || "A teammate").split(" ")[0]);
    return `<div class="xm-newcards" data-new-cards><img src="${KIT}cm-env-back.webp" alt=""><span>${list.length === 1 ? `You have a Christmas card from <b>${first}</b>` : `You have <b>${list.length}</b> Christmas cards to open`}</span><button type="button" class="btn btn-primary btn-small" data-open-new-card>Open</button></div>`;
  }
  function cardOpened(k) {
    const list = keptCards(); const have = list.find((c) => c.id === String(k.id));
    if (have && have.isNew) {
      have.isNew = false;
      writeJson(CARDS_KEY, list);
      document.querySelectorAll(".xm-overlay [data-new-cards]").forEach((el) => { el.outerHTML = newCardsHtml(); });
      window.dmeToday?.rerender?.();
      window.dmeSuperHome?.rerender?.();
      tellSeen(k.id);
    }
  }
  // Opening a card someone sent: it arrives in its envelope, a tap opens that, and a tap on the card shows their message.
  let cardOverlay = null;
  function showCard(k) {
    const d = parseCard(k.body);
    if (!d) return;
    cardOpened(k);
    if (cardOverlay) cardOverlay.remove();
    const fromWho = (window.dmeAvatars && window.dmeAvatars.find && window.dmeAvatars.find(k.from)) || { name: k.from };
    cardOverlay = document.createElement("div");
    cardOverlay.className = "bg-overlay xm-card-overlay";
    cardOverlay.innerHTML = `<div class="xm-card-show" role="dialog" aria-modal="true" aria-label="A Christmas card from ${esc(k.from)}">
      <div class="xm-card-title">A Christmas card from ${esc(String(k.from || "").split(" ")[0])}</div>
      <div data-card-box></div>
      <div class="xm-muted" data-card-tip></div>
      <div class="xm-actions"><button type="button" class="btn btn-ghost btn-small" data-card-close>Close</button></div></div>`;
    document.body.append(cardOverlay);
    const overlay = cardOverlay;
    const box = overlay.querySelector("[data-card-box]"); const tip = overlay.querySelector("[data-card-tip]");
    const front = cardFrontHtml(d, me(), fromWho);
    const showFront = () => {
      box.innerHTML = `<button type="button" class="xm-card-flip" data-card-flip aria-label="Open the card"><span class="xm-card-face is-front">${front}</span><span class="xm-card-face is-back">${cardInsideHtml(d.message, fromWho, false)}</span></button>`;
      tip.textContent = "Tap the card to open it.";
      if (window.dmeBuddy && window.dmeBuddy.api && !reduced()) window.dmeBuddy.api.confetti(overlay.querySelector(".xm-card-show"));
    };
    if (reduced()) showFront();
    else {
      box.innerHTML = `<button type="button" class="xm-env-btn" data-env-open aria-label="Open the envelope">${envelopeHtml("front", (me() || {}).name, front)}</button>`;
      tip.textContent = "Tap the envelope to open it.";
    }
    cardOverlay.addEventListener("click", (e) => {
      if (e.target === cardOverlay || e.target.closest("[data-card-close]")) { cardOverlay.remove(); cardOverlay = null; return; }
      const envBtn = e.target.closest("[data-env-open]");
      if (envBtn) {
        if (envBtn.dataset.busy) return;
        envBtn.dataset.busy = "1";
        tip.textContent = "Opening...";
        playEnvelope(box, [["back", 1000], ["open", 450], ["out", 1000]]).then(() => {
          if (!overlay.isConnected) return;
          showFront();
          if (e.detail === 0) box.querySelector("[data-card-flip]").focus({ preventScroll: true }); // opened by keyboard
        });
        return;
      }
      const flip = e.target.closest("[data-card-flip]");
      if (flip) { flip.classList.toggle("is-open"); cardOverlay.querySelector("[data-card-tip]").textContent = flip.classList.contains("is-open") ? "Tap again to see the front." : "Tap the card to open it."; }
    });
  }

  const MAKE = {
    // Pick one of Caro's seven finished cocoas and watch it being made: the empty mug lands, steam rises,
    // then the toppings pop on with a sparkle. Share it and it joins the team's cocoa table on the calendar page.
    cocoa(stage) {
      let pickMug = MUGS.some(([k]) => k === (month.design.cocoa && month.design.cocoa.mug)) ? month.design.cocoa.mug : "red";
      const draw = (make) => {
        stage.innerHTML = `<div class="xm-make"><div class="xm-cocoa2${make ? " is-making" : ""}">
            ${make ? cocoaBuildHtml(pickMug) : `<div class="xm-c2-build is-done">${kimg(`full-${cocoaNo(pickMug)}`, "", "xm-c2-still")}</div>`}
            <span class="xm-c2-steam"><i></i><i></i><i></i></span><span class="xm-c2-sparkle"><i></i><i></i><i></i><i></i><i></i><i></i></span></div>
          <div class="xm-make-controls xm-wide-controls"><div class="xm-extra-title">Pick your cocoa</div>
          <div class="xm-picks">${MUGS.map(([k, label]) => `<button type="button" class="xm-pick xm-c2-pick${pickMug === k ? " is-on" : ""}" data-mug="${k}" title="${esc(COCOA_NAMES[k])}" aria-label="${esc(COCOA_NAMES[k])}">${kimg(`full-${cocoaNo(k)}`, "width:54px")}</button>`).join("")}</div>
          <div class="xm-c2-name">${esc(COCOA_NAMES[pickMug])}</div>
          <div class="xm-actions"><button type="button" class="btn btn-ghost" data-make-cocoa>Make it again</button><button type="button" class="btn btn-primary" data-save-cocoa>Share with the team</button></div></div></div>
          ${cocoaTableHtml()}`;
      };
      draw(true);
      stage.onclick = async (e) => {
        const m = e.target.closest("[data-mug]");
        if (m) { pickMug = m.dataset.mug; draw(true); return; }
        if (e.target.closest("[data-make-cocoa]")) { draw(true); return; }
        if (e.target.closest("[data-save-cocoa]")) {
          try { take(await apiPost("buddy/advent/design", { cocoa: { mug: pickMug, toppings: [] }, today: localDay() })); showToast("Shared. Your cocoa is on the team's cocoa table on the calendar page"); draw(false); } catch (err) { showToast(err.message, true); }
        }
      };
    },

    // The jumper designer: knit your own from Caro's parts, step by step (colour and trim, a band, a picture, extras,
    // a name on the back), then watch it knitted and pulled on over your head. Her 13 painted jumpers are under Classics.
    "jumper-design"(stage) {
      const K = A.KNIT;
      const saved = month.design.jumper || null;
      const fresh = { base: 0, trim: "cream", band: "zigzag", thread: "cream", motif: "reindeer", motifThread: "cream", addons: ["bobble"], name: "" };
      const fromSaved = (j) => { const k = A.knitParts(j); return { base: k.base, trim: k.trim ? k.trim[0] : "", band: k.band, thread: k.thread, motif: k.motif, motifThread: k.motifThread, addons: k.addons, name: k.name }; };
      let knit = knitCopy ? fromSaved(knitCopy) : A.isKnit(saved) ? fromSaved(saved) : { ...fresh };
      let tab = !knitCopy && saved && saved.sweater && !A.isKnit(saved) ? "classic" : "knit";
      knitCopy = null;
      let classic = Number(saved && saved.sweater) || 2;
      let step = "colour"; let back = false; let busy = false;
      const current = () => (tab === "knit" ? { ...knit, addons: [...knit.addons] } : { sweater: classic });
      const STEPS = [["colour", "Colour"], ["band", "Band"], ["picture", "Picture"], ["extras", "Extras"], ["name", "Name"]];
      const view = (j) => (tab !== "knit" ? A.wearing(me(), "jumper-own", 0, { jumper: j }, 300).replace('class="xm-wearing"', 'class="xm-wearing xm-knit-classic"')
        : back ? `<svg class="xm-knit-backview" viewBox="0 0 360 320" width="250" aria-hidden="true">${A.knitBack(j)}</svg>` : A.knitWorn(me(), j, 240));
      const preview = () => `<div class="xm-knit-stage${back && tab === "knit" ? " is-back" : ""}" data-knit-stage>${view(current())}</div>
        ${tab === "knit" ? `<button type="button" class="xm-pill xm-knit-turn" data-knit-turn>${back ? "↻ Turn back round" : "↻ Turn around"}</button>` : ""}`;
      const mini = (j) => `<svg class="xm-knit" viewBox="0 0 360 320" aria-hidden="true">${A.knitAlone(j)}</svg>`;
      const pick = (attr, value, on, label, art, off = false) => `<button type="button" class="xm-pick xm-knit-pick${on ? " is-on" : ""}" data-${attr}="${esc(value)}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${on}"${off ? " disabled" : ""}>${art}</button>`;
      const none = (attr, on) => pick(attr, "", on, "None", `<span class="xm-knit-none">None</span>`);
      const swatches = (attr, list, on) => `<div class="xm-picks xm-knit-swatches">${list.map(([k, label, hex]) => `<button type="button" class="xm-knit-thread${on === k ? " is-on" : ""}${k ? "" : " is-same"}" data-${attr}="${k}" title="${label}" aria-label="${label}" aria-pressed="${on === k}" style="--c:${hex || "transparent"}">${k ? "" : "Same"}</button>`).join("")}</div>`;
      const plain = () => ({ base: knit.base, trim: knit.trim, band: "", motif: "", addons: [], name: "" });
      const stepHtml = () => {
        if (step === "colour") return `<div class="xm-extra-title">Jumper colour</div><div class="xm-picks">${K.bases.map(([, label], i) => pick("knit-base", i, knit.base === i, label, mini({ ...plain(), base: i }))).join("")}</div>
          <div class="xm-extra-title">Collar, cuffs and hem</div>${swatches("knit-trim", K.trims, knit.trim)}`;
        if (step === "band") return `<div class="xm-extra-title">Pattern band <span>round the chest and above the cuffs</span></div><div class="xm-picks">${none("knit-band", !knit.band)}${K.bands.map(([k, label]) => pick("knit-band", k, knit.band === k, label, mini({ ...plain(), band: k, thread: knit.thread }))).join("")}</div>
          <div class="xm-extra-title">Band thread</div>${swatches("knit-thread", K.threads, knit.thread)}`;
        if (step === "picture") return `<div class="xm-extra-title">Picture</div><div class="xm-picks">${none("knit-motif", !knit.motif)}${K.motifs.map(([k, label]) => pick("knit-motif", k, knit.motif === k, label, mini({ ...plain(), motif: k, motifThread: knit.motifThread }))).join("")}</div>
          <div class="xm-extra-title">Picture thread</div>${swatches("knit-motif-thread", K.threads, knit.motifThread)}`;
        if (step === "extras") return `<div class="xm-extra-title">Extras <span>${knit.addons.length} of ${K.maxAddons}</span></div><div class="xm-picks">${K.addons.map(([k, label]) => {
            const off = k === "bobble" && knit.motif !== "reindeer";
            return pick("knit-addon", k, knit.addons.includes(k), off ? `${label} (needs the reindeer)` : label, mini({ ...knit, addons: [k], band: k === "bobble" ? knit.band : "", motif: k === "bobble" ? "reindeer" : "" }), off);
          }).join("")}</div><div class="xm-muted">The bobble nose goes on the reindeer. The fairy lights twinkle.</div>`;
        return `<div class="xm-extra-title">A name on the back <span>up to ${K.maxName} letters, A to Z</span></div>
          <input class="xm-knit-name" data-knit-name maxlength="${K.maxName}" value="${esc(knit.name)}" placeholder="${esc(String(myPerson().name || "").split(" ")[0].slice(0, K.maxName))}" autocomplete="off" spellcheck="false">
          <div class="xm-muted">Knitted across the back in the picture thread. Turn around to see it.</div>`;
      };
      const draw = () => {
        const controls = tab === "knit" ? `<div class="xm-knit-steps" role="tablist">${STEPS.map(([k, label], i) => `<button type="button" role="tab" class="xm-knit-step${step === k ? " is-on" : ""}" aria-selected="${step === k}" data-knit-step="${k}"><b>${i + 1}</b>${label}</button>`).join("")}</div>${stepHtml()}`
          : `<div class="xm-extra-title">Caro's classics</div><div class="xm-picks">${Array.from({ length: 13 }, (_, i) => i + 1).map((n) => pick("sweater", n, classic === n, `Jumper ${n}`, kimg(`sweater-${n}`, "width:58px"))).join("")}</div>`;
        stage.innerHTML = `<div class="xm-make xm-knitter"><div class="xm-make-preview xm-knit-col">${preview()}</div>
          <div class="xm-make-controls xm-wide-controls">
            <div class="xm-knit-tabs" role="tablist"><button type="button" role="tab" class="xm-pill${tab === "knit" ? " is-on" : ""}" aria-selected="${tab === "knit"}" data-knit-tab="knit">Knit your own</button><button type="button" role="tab" class="xm-pill${tab === "classic" ? " is-on" : ""}" aria-selected="${tab === "classic"}" data-knit-tab="classic">Classics</button></div>
            ${controls}
            <div class="xm-actions">${tab === "knit" ? '<button type="button" class="btn btn-ghost" data-knit-random>Surprise me</button>' : ""}<button type="button" class="btn btn-primary" data-save-jumper>${tab === "knit" ? "Knit it and wear it" : "Wear it"}</button></div>
            <div class="xm-muted">The team sees it under your picture all month, and on the jumper line on the calendar page.</div></div></div>`;
      };
      const refresh = () => { const col = stage.querySelector(".xm-knit-col"); if (col) col.innerHTML = preview(); };
      draw();
      stage.oninput = (e) => {
        const n = e.target.closest("[data-knit-name]");
        if (!n) return;
        const clean = n.value.toUpperCase().replace(/[^A-Z ]/g, "").slice(0, K.maxName);
        if (clean !== n.value) n.value = clean;
        knit.name = clean.trim(); back = true; refresh();
      };
      stage.onclick = async (e) => {
        if (busy) return;
        const t = e.target.closest("[data-knit-tab],[data-knit-step],[data-knit-base],[data-knit-trim],[data-knit-band],[data-knit-thread],[data-knit-motif],[data-knit-motif-thread],[data-knit-addon],[data-sweater]");
        if (t) {
          const d = t.dataset;
          if (d.knitTab) { tab = d.knitTab; back = false; }
          else if (d.knitStep) { step = d.knitStep; back = step === "name"; }
          else if (d.knitBase !== undefined) knit.base = Number(d.knitBase);
          else if (d.knitTrim !== undefined) knit.trim = d.knitTrim;
          else if (d.knitBand !== undefined) knit.band = d.knitBand;
          else if (d.knitThread !== undefined) knit.thread = d.knitThread;
          else if (d.knitMotifThread !== undefined) knit.motifThread = d.knitMotifThread;
          else if (d.knitMotif !== undefined) { knit.motif = d.knitMotif; if (knit.motif !== "reindeer") knit.addons = knit.addons.filter((a) => a !== "bobble"); }
          else if (d.knitAddon !== undefined) {
            const a = d.knitAddon;
            if (knit.addons.includes(a)) knit.addons = knit.addons.filter((x) => x !== a);
            else if (knit.addons.length >= K.maxAddons) { showToast(`Up to ${K.maxAddons} extras. Take one off first`); return; }
            else knit.addons = [...knit.addons, a];
          } else if (d.sweater) classic = Number(d.sweater);
          if (!d.knitStep && !d.knitTab && step !== "name") back = false;
          draw();
          return;
        }
        if (e.target.closest("[data-knit-turn]")) { back = !back; refresh(); return; }
        if (e.target.closest("[data-knit-random]")) {
          const any = (list) => list[Math.floor(Math.random() * list.length)][0];
          const base = Math.floor(Math.random() * K.bases.length);
          // a thread that shows up on the jumper's colour
          const shows = (t) => !((base === 3 && t === "cream") || (base === 2 && t === "navy") || (base === 0 && t === "red") || (base === 1 && t === "green"));
          const thread = () => { let t = any(K.threads); while (!shows(t)) t = any(K.threads); return t; };
          const motif = Math.random() < 0.85 ? any(K.motifs) : "";
          const extras = K.addons.map(([k]) => k).filter((k) => k !== "bobble" || motif === "reindeer").sort(() => Math.random() - 0.5).slice(0, Math.floor(Math.random() * 3));
          knit = { base, trim: Math.random() < 0.6 ? any(K.trims.slice(1)) : "", band: Math.random() < 0.8 ? any(K.bands) : "", thread: thread(), motif, motifThread: thread(), addons: extras, name: knit.name };
          back = false; draw();
          return;
        }
        if (e.target.closest("[data-save-jumper]")) {
          busy = true;
          const j = current();
          try {
            const saving = apiPost("buddy/advent/design", { jumper: j, today: localDay() });
            const box = stage.querySelector("[data-knit-stage]");
            if (tab === "knit" && !reduced() && box) {
              // knitted on its own first, row by row...
              box.className = "xm-knit-stage is-knitting";
              box.innerHTML = `<svg class="xm-knit-solo" viewBox="0 0 360 320" width="240" aria-hidden="true">${A.knitAlone(j)}</svg>
                <span class="xm-knit-needles" aria-hidden="true"><i></i><i></i></span><span class="xm-knit-yarn" aria-hidden="true"></span>`;
              await new Promise((r) => setTimeout(r, 3200));
              // ...then pulled on over your head, with a happy wiggle and sparkles
              box.className = "xm-knit-stage is-landing";
              box.innerHTML = `${A.knitWorn(me(), j, 240)}<span class="xm-knit-sparkle" aria-hidden="true">${"<i></i>".repeat(8)}</span>`;
              await new Promise((r) => setTimeout(r, 1700));
            }
            take(await saving);
            take(await apiPost("buddy/advent/wear", { look: "jumper-own", today: localDay() }));
            showToast(tab === "knit" ? "Knitted! You're wearing it, and it's on the team's jumper line" : "You're wearing your jumper. The team can see it");
          } catch (err) { showToast(err.message, true); } finally { busy = false; back = false; refresh(); }
        }
      };
    },

    // The card maker: pick who it's for (by face), a card front, a greeting and up to four stickers, write a message,
    // and see the front and the inside as they'll get them. It's sent as a thank-you whose text carries the design.
    async card(stage) {
      let people = [];
      try { people = (((await apiGet("buddy/team")) || {}).people || []).filter((p) => !/\((integration|system|bot)\)/i.test(String(p.name || ""))); } catch { /* shown below */ }
      if (!stage.isConnected) return;
      if (!people.length) { stage.innerHTML = `<p class="xm-muted">There's nobody else on the team to send a card to yet.</p>`; return; }
      const draft = { to: people[0].id, card: 0, greeting: 0, stickers: [9, 5] };
      let msg = ""; let busy = false;
      const toPerson = () => people.find((p) => p.id === draft.to) || people[0];
      const preview = () => {
        const to = toPerson();
        stage.querySelector("[data-card-preview]").innerHTML = `${cardFrontHtml(draft, { userId: to.id, name: to.name })}${cardInsideHtml(msg || "Your message will go here.", myPerson(), !msg)}`;
        stage.querySelector("[data-card-count]").textContent = `${msg.length} / ${CARD_MAX}`;
      };
      const draw = () => {
        stage.innerHTML = `<div class="xm-cardmaker">
          <div class="xm-card-preview" data-card-preview></div>
          <div class="xm-make-controls xm-wide-controls">
            <div class="xm-extra-title">Who is it for?</div>
            <div class="xm-card-people">${people.map((p) => `<button type="button" class="xm-card-person${draft.to === p.id ? " is-on" : ""}" data-card-to="${esc(p.id)}" title="${esc(p.name)}"><svg viewBox="-42 -42 84 84" width="40" height="40" aria-hidden="true">${A.face(A.person({ userId: p.id, name: p.name }), 0, 0, 40)}</svg><span>${esc(String(p.name || "").split(" ")[0])}</span></button>`).join("")}</div>
            <div class="xm-extra-title">Card front</div><div class="xm-picks">${CARDS.map(([k, label], i) => `<button type="button" class="xm-pick${draft.card === i ? " is-on" : ""}" data-card="${i}" title="${label}">${kimg(k, "width:84px;height:56px")}</button>`).join("")}</div>
            <div class="xm-extra-title">Greeting</div><div class="xm-picks">${GREETINGS.map(([k, label], i) => `<button type="button" class="xm-pick xm-pick-paper${draft.greeting === i ? " is-on" : ""}" data-greet="${i}" title="${label}">${kimg(k, "width:124px;height:26px")}</button>`).join("")}</div>
            <div class="xm-extra-title">Stickers <span class="xm-count">${draft.stickers.length} of 4</span></div><div class="xm-picks">${STICKERS.map((k, i) => `<button type="button" class="xm-pick${draft.stickers.includes(i) ? " is-on" : ""}" data-sticker="${i}" aria-label="${k}">${kimg(`cm-${k}`, "width:40px;height:40px")}</button>`).join("")}</div>
            <div class="xm-extra-title">Your message <span class="xm-count" data-card-count></span></div>
            <textarea class="input" rows="3" maxlength="${CARD_MAX}" data-card-msg placeholder="Merry Christmas! Thanks for all the help this year."></textarea>
            <div class="xm-actions"><button type="button" class="btn btn-primary" data-card-send>Send the card</button></div>
            <div class="xm-muted">They'll get it the next time they open the app: Caro hands it over and they open it.</div></div></div>`;
        stage.querySelector("[data-card-msg]").value = msg;
        preview();
      };
      draw();
      stage.oninput = (e) => { if (!busy && e.target.closest("[data-card-msg]")) { msg = e.target.value.replace(/\s+/g, " ").trimStart(); preview(); } };
      stage.onclick = async (e) => {
        if (busy) return;
        const to = e.target.closest("[data-card-to]"); const c = e.target.closest("[data-card]"); const g = e.target.closest("[data-greet]"); const st = e.target.closest("[data-sticker]");
        if (to) { draft.to = to.dataset.cardTo; return draw(); }
        if (c) { draft.card = Number(c.dataset.card); return draw(); }
        if (g) { draft.greeting = Number(g.dataset.greet); return draw(); }
        if (st) {
          const k = Number(st.dataset.sticker);
          if (draft.stickers.includes(k)) draft.stickers = draft.stickers.filter((x) => x !== k);
          else if (draft.stickers.length >= 4) { showToast("Four stickers fit on a card. Take one off first"); return; }
          else draft.stickers.push(k);
          return draw();
        }
        const send = e.target.closest("[data-card-send]");
        if (!send || send.disabled) return;
        const text = msg.trim();
        if (!text) { showToast("Write a few words for the card first", true); stage.querySelector("[data-card-msg]").focus(); return; }
        send.disabled = true; busy = true;
        try {
          await apiPost("buddy/kudos", { toUserId: draft.to, body: encodeCard(draft, text) });
          const card = stage.querySelector(".xm-card-preview");
          if (card && !reduced()) {
            const p = toPerson();
            card.innerHTML = envelopeHtml("out", p.name, cardFrontHtml(draft, { userId: p.id, name: p.name }));
            card.scrollIntoView({ block: "nearest", behavior: "smooth" });
            await playEnvelope(card, [["out", 500], ["open", 1000], ["back", 500], ["front", 1300], ["fly", 900]]);
          }
          writeJson(SENT_KEY, (Number(readJson(SENT_KEY, 0)) || 0) + 1); // for the "Your December" recap
          showToast(`Card sent to ${String(toPerson().name || "").split(" ")[0]}`);
          msg = ""; draw();
        } catch (err) {
          send.disabled = false;
          showToast(/thank-yous today/.test(err.message || "") ? "That's five cards and thank-yous for today. You can send more tomorrow" : err.message || "Couldn't send the card", true);
        } finally { busy = false; }
      };
    },

    // The team tree: Caro's tree in the cosy room on a December evening, lights glowing and garland on, with everyone
    // on the team hanging on it as a glass bauble (their own painted bauble if Caro drew them, otherwise their picture
    // in a glass ball). You're the star on top. Tap a bauble: it swings and shows who it is.
    teamtree(stage) {
      const mine = myPerson();
      const people = teamPeople().filter((p) => p.userId !== mine.userId);
      // Hook points on the branches (in the 400 x 470 room), filled from the middle out so any team size looks even.
      const spots = [[200, 118], [166, 172], [234, 172], [138, 228], [262, 228], [200, 226], [112, 292], [288, 292], [200, 300],
        [150, 346], [250, 346], [86, 338], [314, 338], [200, 172], [170, 270], [230, 270], [150, 128], [250, 128], [200, 360], [124, 186]];
      const hung = people.slice(0, spots.length);
      const small = hung.length > 14; const k = small ? 0.8 : 1;
      const ring = ["#d62f3a", "#3d6fb6", "#f6c945", "#2f8f5a", "#f4a6c8", "#c9d1da"];
      const f = (n) => n.toFixed(1);
      const bauble = (p, i) => {
        const [x, y] = spots[i]; const ch = A.characterOf(p); const name = esc(String(p.name || "").split(" ")[0]);
        let ball;
        if (ch) {
          const w = 52 * k; const h = w * 1.18;
          ball = `<line x1="${x}" y1="${f(y - 10)}" x2="${x}" y2="${f(y - 2)}" stroke="#b08a3a" stroke-width="1.2"/><image href="${A.charImg(ch, "bauble-cut")}" x="${f(x - w / 2)}" y="${f(y - 4)}" width="${f(w)}" height="${f(h)}"/>`;
        } else {
          const r = 21 * k; const cy = y + 9 + r;
          ball = `<line x1="${x}" y1="${f(y - 10)}" x2="${x}" y2="${y + 2}" stroke="#b08a3a" stroke-width="1.2"/>
            <rect x="${x - 6}" y="${y + 1}" width="12" height="9" rx="2" fill="#d8b04a" stroke="#8a6a1f" stroke-width="0.8"/>
            <circle cx="${x}" cy="${f(cy)}" r="${f(r + 3)}" fill="${ring[i % ring.length]}"/>${A.face(A.person(p), x, cy, r)}
            <circle cx="${x}" cy="${f(cy)}" r="${f(r)}" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="1"/>
            <ellipse cx="${f(x - r * 0.38)}" cy="${f(cy - r * 0.48)}" rx="${f(r * 0.34)}" ry="${f(r * 0.17)}" fill="#fff" opacity="0.5" transform="rotate(-30 ${f(x - r * 0.38)} ${f(cy - r * 0.48)})"/>`;
        }
        return `<g class="xm-tt2-b" data-name="${name}" data-x="${x}" data-y="${y}" style="transform-origin:${x}px ${y - 10}px;animation-delay:-${((i * 0.83) % 3.4).toFixed(2)}s" tabindex="0" role="button" aria-label="${name}"><title>${name}</title>${ball}</g>`;
      };
      const drapes = [A.garlandOn({ x: 130, y: 196 }, { x: 272, y: 206 }, "gold"), A.garlandOn({ x: 104, y: 290 }, { x: 300, y: 298 }, "red")]
        .map((d) => d.html).join("") + [[{ x: 150, y: 150 }, { x: 252, y: 156 }], [{ x: 114, y: 244 }, { x: 288, y: 250 }], [{ x: 88, y: 334 }, { x: 314, y: 338 }]]
        .map(([a2, b2], i) => A.lightsOn(a2, b2, true, i * 2).html).join("");
      const gifts = [["avatar/advent/present.webp", 116, 452, 58, 0], ["avatar/advent/kit/st-gift.webp", 278, 450, 48, 140], ["avatar/advent/present.webp", 232, 424, 44, 250], ["avatar/advent/kit/st-gift.webp", 160, 420, 40, 0]]
        .sort((g1, g2) => g1[2] - g2[2])
        .map(([src, x, y, w, hue]) => `<ellipse cx="${x}" cy="${y - 1}" rx="${w * 0.42}" ry="4" fill="#000" fill-opacity="0.25"/><image href="${src}" x="${x - w / 2}" y="${y - w}" width="${w}" height="${w}" preserveAspectRatio="xMidYMax meet"${hue ? ` filter="url(#ttHue${hue})"` : ""}/>`).join("");
      // From Christmas Day the painted people's pets (door 25) curl up on the floor round the tree.
      const petSpots = [[50, 466], [350, 466], [80, 436], [322, 438], [196, 468], [362, 432]];
      const pets = petsOut() ? teamPeople().filter((p) => petOf(p)).slice(0, petSpots.length).map((p, i) => {
        const [x, y] = petSpots[i]; const ch = petOf(p);
        const name = esc(`${String(p.name || "").split(" ")[0]}'s ${PET_NAMES[ch]}`);
        return `<g class="xm-tt2-b xm-tt2-pet" data-name="${name}" data-x="${x}" data-y="${y}" data-ly="${y - 80}" style="transform-origin:${x}px ${y}px;animation-delay:-${(i * 0.7).toFixed(1)}s" tabindex="0" role="button" aria-label="${name}"><title>${name}</title>
          <ellipse cx="${x}" cy="${y - 1}" rx="20" ry="4" fill="#000" fill-opacity="0.25"/><image href="${A.charImg(ch, "pet")}" x="${x - 24}" y="${y - 54}" width="48" height="54" preserveAspectRatio="xMidYMax meet"/></g>`;
      }).join("") : "";
      stage.innerHTML = `<div class="xm-tt2">
        <svg class="xm-tg-room is-lit" viewBox="0 0 400 470" role="img" aria-label="The team's Christmas tree, with everyone on it as a bauble">
          ${A.treeRoom(`<filter id="ttHue140"><feColorMatrix type="hueRotate" values="140"/></filter><filter id="ttHue250"><feColorMatrix type="hueRotate" values="250"/></filter>`)}
          <rect width="400" height="470" fill="#0b1433" fill-opacity="0.42" pointer-events="none"/>
          <ellipse cx="200" cy="250" rx="190" ry="210" fill="url(#tgWarm)" opacity="0.55" pointer-events="none"/>
          ${drapes}${gifts}${pets}
          ${hung.map(bauble).join("")}
          <g style="transform-origin:200px 46px" class="xm-tg-star"><circle cx="200" cy="46" r="52" fill="url(#tgStarGlow)"/>
            <image href="${KIT}star-top.webp" x="160" y="8" width="80" height="85"/><circle cx="200" cy="43" r="19" fill="#f6c945"/>${A.face(mine, 200, 43, 17)}</g>
          <g data-tt-label pointer-events="none"></g>
        </svg>
        <p class="xm-muted">${hung.length ? "The whole team on one tree, with you as the star on top. Tap a bauble to see who it is." : "When the team's pictures load they hang here as baubles, with you as the star on top."}${people.length > spots.length ? ` (${spots.length} fit on the tree.)` : ""}</p>
        <div class="xm-actions"><button type="button" class="btn btn-ghost" data-download="teamtree">Download picture</button></div></div>`;
      const svg = stage.querySelector(".xm-tg-room");
      const label = svg.querySelector("[data-tt-label]");
      let hide = 0;
      const tap = (b) => {
        b.classList.remove("is-tap"); void b.getBoundingClientRect(); b.classList.add("is-tap");
        const x = Number(b.dataset.x); const y = b.dataset.ly ? Number(b.dataset.ly) : Number(b.dataset.y) + (b.querySelector("image[href*=bauble-cut]") ? 62 : 56) * k; const w = Math.max(44, b.dataset.name.length * 8 + 18);
        label.innerHTML = `<g class="xm-tt2-name"><rect x="${f(x - w / 2)}" y="${f(y)}" width="${w}" height="22" rx="11" fill="#fff" stroke="#d62f3a" stroke-width="1.5"/><text x="${x}" y="${f(y + 15)}" text-anchor="middle" font-size="12" font-weight="700" fill="#5a1d22" font-family="inherit">${b.dataset.name}</text></g>`;
        clearTimeout(hide); hide = setTimeout(() => { label.innerHTML = ""; }, 2200);
      };
      svg.addEventListener("click", (e) => { const b = e.target.closest(".xm-tt2-b"); if (b) tap(b); });
      svg.addEventListener("keydown", (e) => { const b = e.target.closest && e.target.closest(".xm-tt2-b"); if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tap(b); } });
    },

    // Everyone's stocking hung from the mantel of Caro's painted fireplace, each with that person peeking out of the
    // cuff (their painted gingerbread head if Caro drew them, otherwise their picture) and a name tag. Tap a stocking:
    // it jiggles and a treat pops out. Yours glows.
    stockings(stage) {
      const mine = myPerson();
      const people = teamPeople();
      const n = Math.max(people.length, 1);
      // Up to 7 hang side by side; with more, every other stocking hangs lower on a longer ribbon so they all fit.
      const crowded = n > 7;
      const span = Math.min(84, (crowded ? 9 : 14) * (n - 1)); const start = 50 - span / 2;
      const one = (p, i) => {
        const isMe = p.userId && p.userId === mine.userId;
        const hue = [0, 125, 215, 265, 330, 40, 170, 300][i % 8];
        const ch = A.characterOf(p);
        const id = `stk${i}`;
        const faceArt = ch
          ? `<clipPath id="${id}"><circle cx="108" cy="52" r="46"/></clipPath><circle cx="108" cy="52" r="48" fill="#f6e7c8"/><image href="${A.charImg(ch, "gingerbread-head")}" x="56" y="0" width="104" height="104" clip-path="url(#${id})" preserveAspectRatio="xMidYMid slice"/>`
          : A.face(A.person(p), 108, 52, 44);
        const left = n === 1 ? 50 : start + (span * i) / (n - 1);
        const low = crowded && i % 2 === 1;
        return `<button type="button" class="xm-stk${isMe ? " is-me" : ""}${low ? " is-low" : ""}${crowded ? " is-small" : ""}" data-stk style="left:${left.toFixed(1)}%;--d:-${(i * 0.7).toFixed(1)}s" aria-label="${esc(p.name)}'s stocking">
          <span class="xm-stk-hook"></span><svg viewBox="0 0 240 376" aria-hidden="true">${faceArt}<image href="avatar/advent/stocking.webp" x="0" y="14" width="238" height="360"${hue && !isMe ? ` style="filter:hue-rotate(${hue}deg)"` : ""}/></svg>
          <span class="xm-stk-tag">${esc(String(p.name || "").split(" ")[0])}</span></button>`;
      };
      stage.innerHTML = people.length
        ? `<div class="xm-hearth"><img class="xm-hearth-img" src="${KIT}hearth.webp" alt="" draggable="false"><span class="xm-hearth-fire"></span>
            ${kimg("garland-gold", "", "xm-hearth-garland")}${people.map(one).join("")}</div>
           <p class="xm-muted">Everyone's stocking, hung by the fire. Tap one to see what's inside. Yours is the glowing one.</p>`
        : `<p class="xm-muted">The team's stockings show up here once pictures are added in Admin, under People.</p>`;
      const TREATS = ["top-candycane", "orn-star", "st-gift", "top-gingerbread", "orn-red", "top-peppermint", "st-bow-red", "orn-gold"];
      stage.onclick = (e) => {
        const b = e.target.closest("[data-stk]"); if (!b) return;
        b.classList.remove("is-jiggle"); void b.offsetWidth; b.classList.add("is-jiggle");
        if (reduced()) return;
        const t = document.createElement("img");
        t.className = "xm-stk-treat"; t.src = `${KIT}${TREATS[Math.floor(Math.random() * TREATS.length)]}.webp`; t.alt = "";
        b.append(t); setTimeout(() => t.remove(), 1300);
      };
    },

    // The team photo wall: Polaroids pegged on lines of twine strung with fairy lights, on the cosy room's wallpaper.
    // Painted people show as their gingerbread selves; everyone else as their picture in the look they wear (or a
    // festive frame). The photos sway on their pegs; tap one for a little wiggle.
    photowall(stage) {
      const people = teamPeople();
      if (!people.length) { stage.innerHTML = '<p class="xm-muted">The team\'s pictures show up here once they are added in Admin, under People.</p>'; return; }
      const frames = ["wreath", "gingerbread", "window", "santa"];
      const bulbs = ["red", "yellow", "blue", "green", "amber"];
      const per = 3; const rows = [];
      for (let i = 0; i < people.length; i += per) rows.push(people.slice(i, i + per));
      const sag = (t) => 4 + 52 * t * (1 - t); // the twine's height (px) along the row, matching its curve
      const photo = (p, i, t) => {
        const w = wornFor(p.userId); const ch = A.characterOf(p);
        const art = ch ? `<img src="${A.charImg(ch, "gingerbread")}" alt="" draggable="false">`
          : A.wearing(p, w && w.worn ? w.worn : frames[i % frames.length], w ? w.variant : i % 3, w ? w.design : null, 92);
        const rot = ((i * 37) % 9) - 4;
        return `<figure class="xm-pw2-pic" style="--r:${rot}deg;margin-top:${(sag(t) - 6).toFixed(0)}px;animation-delay:-${((i * 0.9) % 4).toFixed(1)}s" tabindex="0">
          <i class="xm-pw2-peg" aria-hidden="true"></i><div class="xm-pw2-photo is-bg${i % 4}">${art}</div>${petsOut() && petOf(p) ? `<img class="xm-pw2-pet" src="${A.charImg(petOf(p), "pet")}" alt="" title="${esc(`${String(p.name || "").split(" ")[0]}'s ${PET_NAMES[petOf(p)]}`)}" draggable="false">` : ""}<figcaption>${esc(String(p.name || "").split(" ")[0])}</figcaption></figure>`;
      };
      let n = 0;
      stage.innerHTML = `<div class="xm-pw2">${rows.map((row) => {
        const lights = [0.04, ...row.slice(1).map((_, k) => (k + 1) / row.length), 0.96].map((t, k) => `<img class="xm-pw2-bulb" src="${KIT}bulb-${bulbs[(k + n) % bulbs.length]}.webp" alt="" style="left:${(t * 100).toFixed(1)}%;top:${(sag(t) - 2).toFixed(0)}px;animation-delay:-${(k * 0.45).toFixed(2)}s">`).join("");
        const pics = row.map((p, k) => photo(p, n++, (k + 0.5) / row.length)).join("");
        return `<div class="xm-pw2-row"><svg class="xm-pw2-twine" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4Q50 30 100 4" fill="none" stroke="#8a6a44" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>${lights}<div class="xm-pw2-pics">${pics}</div></div>`;
      }).join("")}</div>
        <p class="xm-muted">Everyone in their festive best. When someone wears a look from their calendar, it shows here too.</p>`;
      stage.querySelector(".xm-pw2").addEventListener("click", (e) => {
        const f = e.target.closest(".xm-pw2-pic"); if (!f) return;
        f.classList.remove("is-tap"); void f.offsetWidth; f.classList.add("is-tap");
      });
    },
  };

  /* ---------- clicks ---------- */

  async function wear(look) {
    try { take(await apiPost("buddy/advent/wear", { look, today: localDay() })); showToast(look ? "Looking festive. The team can see it" : "Look taken off"); } catch (err) { showToast(err.message, true); }
  }

  function playGame(key, stage) {
    const games = G();
    if (!games) return;
    clearLost(key);
    const ctx = { me: myPerson(), team: teamPeople(), worn: month.worn, variant: month.wornVariant, design: month.design };
    stopGame = games.play(key, stage, ctx, (result) => {
      stopGame = null;
      if (!stage.isConnected) return;
      const stars = Math.max(0, Math.min(3, Number(result.stars) || 0));
      const best = readJson(`dmeAdventBest:${key}`, 0);
      const ms = key === "tree" ? 0 : Math.round(Number(result.ms) || 0);
      const had = (month.design && month.design.scores && month.design.scores[key]) || {};
      const hadS = Number(had.s) || 0; const hadT = Number(had.t) || 0;
      const faster = Boolean(ms) && stars > 0 && stars === hadS && (!hadT || ms < hadT);
      if (stars > best) writeJson(`dmeAdventBest:${key}`, stars);
      stage.innerHTML = `<div class="bg-result xm-g-result ${result.won ? "is-won" : ""}"><div class="xm-g-stars">${[1, 2, 3].map((n) => `<span class="${n <= stars ? "is-on" : ""}" style="animation-delay:${n * 180}ms">★</span>`).join("")}</div>
        <div class="bg-result-title">${result.won ? (stars === 3 ? "Perfect!" : "Nice one!") : "So close!"}</div><div class="bg-result-label">${esc(result.label || "")}</div>
        ${ms ? `<div class="xm-g-time-done">${timeText(ms)}</div>` : ""}${gapHtml(key, stars, ms)}
        ${(stars > best && best) || (faster && hadT) ? '<div class="xm-g-best">New best!</div>' : best ? `<div class="xm-muted">Your best: ${"★".repeat(Math.max(best, stars))}${hadT && hadS >= stars ? ` in ${timeText(hadT)}` : ""}</div>` : ""}
        <div class="bg-result-actions"><button type="button" class="btn btn-primary" data-play="${esc(key)}">Play again</button><button type="button" class="btn btn-ghost" data-adv="wall">Back to the calendar</button></div>
        <div data-board>${teamBoardHtml(key)}</div></div>`;
      if (result.won && window.dmeBuddy && window.dmeBuddy.api) window.dmeBuddy.api.confetti(stage);
      // Put the stars on the team board. The server keeps only the best; quietly skip it if that isn't live yet.
      if (stars > hadS || faster) {
        apiPost("buddy/advent/score", { key, stars, ...(ms ? { ms } : {}), today: localDay() }).then((data) => {
          take(data);
          const board = stage.isConnected && stage.querySelector("[data-board]");
          if (board) board.innerHTML = teamBoardHtml(key);
        }).catch(() => {});
      }
    });
  }

  function onClick(e) {
    if (e.target === overlay || e.target.closest('[data-adv="close"]')) return closeWall();
    if (e.target.closest('[data-adv="wall"]')) return showWall();
    if (e.target.closest('[data-adv="recap"]')) return showRecap();
    { const rs = e.target.closest("[data-recap-send]"); if (rs) { openRecapSend(rs.closest(".xm-recap")); return; } }
    if (e.target.closest('[data-adv="shake"]')) {
      const s = overlay.querySelector("[data-scene]");
      if (s) { s.classList.remove("is-shaking"); void s.offsetWidth; s.classList.add("is-shaking"); }
      return;
    }
    const dl = e.target.closest("[data-download]");
    if (dl) { downloadScene(dl.dataset.download, dl.closest("[data-download-root]") || overlay.querySelector("[data-stage]")); return; }
    if (e.target.closest("[data-open-today]")) { unwrap(month.today); return; }
    const on = e.target.closest("[data-open-next]");
    if (on) { unwrap(Number(on.dataset.openNext)); return; }
    const go = e.target.closest("[data-game-open]");
    if (go) { openGame(go.dataset.gameOpen); return; }
    const jump = e.target.closest("[data-day-open]");
    if (jump) { showDoor(door(Number(jump.dataset.dayOpen)), false); return; }
    const oc = e.target.closest("[data-open-card]");
    if (oc) { const c = keptCards().find((x) => x.id === oc.dataset.openCard); if (c) showCard(c); return; }
    const jt = e.target.closest("[data-jl-turn]");
    if (jt) { jt.classList.toggle("is-turned"); return; }
    const jv = e.target.closest("[data-jl-vote]");
    if (jv) {
      const id = jv.dataset.jlVote; const undo = month.design && month.design.vote === id;
      apiPost("buddy/advent/design", { vote: undo ? "" : id, today: localDay() })
        .then((m) => { take(m); showToast(undo ? "Vote taken back" : "Voted! You can change it any time"); if (overlay && !currentDay) showWall(); })
        .catch((err) => showToast(err.message, true));
      return;
    }
    const jc = e.target.closest("[data-jl-copy]");
    if (jc) {
      const designer = month.doors.find((d) => d.key === "jumper-design");
      const j = jumperOf(jc.dataset.jlCopy);
      if (designer && j) { knitCopy = j; showDoor(designer, false); }
      return;
    }
    const tap = e.target.closest("[data-cs-tap]");
    if (tap) { tapScene(tap.closest(".xm-cs"), e); return; }
    const item = e.target.closest(".xm-shelf-item");
    if (item) { showDoor(door(Number(item.dataset.day)), false); return; }
    const box = e.target.closest(".xm-box");
    if (box) {
      const d = door(Number(box.dataset.day));
      if (!d) return;
      if (d.locked) { showToast(`Door ${d.day} opens on ${d.opensOn || d.day} December`); return; }
      if (d.opened) showDoor(d, false); else unwrap(d.day);
      return;
    }
    const w = e.target.closest("[data-wear]");
    if (w) { wear(w.dataset.wear).then(() => { if (!overlay) return; if (currentDay) showDoor(door(currentDay), false); else showWall(); }); return; }
    const play = e.target.closest("[data-play]");
    if (play) { playGame(play.dataset.play, overlay.querySelector("[data-stage]")); return; }
    const pb = e.target.closest("[data-pet-btn]");
    if (pb) {
      setPet(!petOn());
      const name = PET_NAMES[petCharacter()] || "pet";
      pb.textContent = petOn() ? `Send my ${name} home` : `Bring my ${name} to Caro`;
      pb.classList.toggle("btn-ghost", petOn()); pb.classList.toggle("btn-primary", !petOn());
      showToast(petOn() ? `Your ${name} is with Caro` : `Your ${name} went home`);
      return;
    }
    const al = e.target.closest("[data-applook-btn]");
    if (al) { const k = al.dataset.applookBtn; setAppLook(k, !appLooksOn().includes(k)); showDoor(door(currentDay), false); }
  }

  /* ---------- downloading a scene as a picture ---------- */

  const toDataUrl = (url) => fetch(url).then((r) => r.blob()).then((b) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }));
  const loadImage = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  function saveCanvas(canvas, name) {
    canvas.toBlob((blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${name}.png`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, "image/png");
  }
  async function downloadScene(key, root) {
    const first = String(myPerson().name || "me").split(" ")[0].toLowerCase();
    const name = `advent-${first}-${key}`;
    try {
      // A painted scene: the person's own picture (the open present for the peekaboo one).
      const art = root.querySelector(".xm-cs-open") || root.querySelector(".xm-cs-art") || root.querySelector(".xm-se-art img");
      if (art) {
        const im = await loadImage(art.dataset.full || art.src); // the bauble downloads as the whole painting, not the cut-out
        const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
        c.getContext("2d").drawImage(im, 0, 0);
        return saveCanvas(c, name);
      }
      // A drawn scene: copy the svg with every picture in it inlined, then draw it at twice its size.
      const svg = root.querySelector("svg"); if (!svg) return;
      const copy = svg.cloneNode(true);
      await Promise.all([...copy.querySelectorAll("image")].map(async (el) => { const href = el.getAttribute("href"); if (href && !href.startsWith("data:")) el.setAttribute("href", await toDataUrl(new URL(href, document.baseURI).href)); }));
      const eve = key === "finale-newyear" && root.querySelector("[data-ny]") ? newYear : null;
      if (eve) window.dmeAdventNewYear.stillRoom(copy);
      copy.querySelectorAll("[class]").forEach((el) => el.removeAttribute("class")); // a still picture, without the motion
      const vb = (svg.getAttribute("viewBox") || "0 0 320 220").split(/\s+/).map(Number);
      copy.setAttribute("width", vb[2] * 2); copy.setAttribute("height", vb[3] * 2); copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      const im = await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy)));
      if (eve) return saveCanvas(await eve.picture(im), name); // the sky is a canvas behind the room
      const c = document.createElement("canvas"); c.width = vb[2] * 2; c.height = vb[3] * 2;
      c.getContext("2d").drawImage(im, 0, 0);
      saveCanvas(c, name);
    } catch (err) {
      showToast("Couldn't make the picture. Try again", true);
    }
  }

  // Tapping a person's scene: replay its moment (open the present again, shake the globe...) and sparkle where tapped.
  // A painted scene's opening moment waits for its pictures, or on a slow connection it would be over before they appear.
  function playWhenLoaded(cs) {
    const pics = cs ? [...cs.querySelectorAll(".xm-cs-stage img")].filter((i) => !i.complete) : [];
    if (!pics.length) return;
    cs.classList.remove("is-intro"); cs.classList.add("is-loading");
    const loaded = pics.map((i) => new Promise((r) => { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); }));
    Promise.race([Promise.all(loaded), new Promise((r) => setTimeout(r, 10000))]).then(() => { cs.classList.remove("is-loading"); cs.classList.add("is-intro"); });
  }

  function tapScene(cs, e) {
    if (!cs) return;
    const restart = (cls) => { cs.classList.remove(cls); void cs.offsetWidth; cs.classList.add(cls); };
    if (cs.dataset.cs === "giftbox") restart("is-intro");
    restart("is-tap");
    if (reduced()) return;
    const r = cs.getBoundingClientRect();
    const burst = document.createElement("span");
    burst.className = "xm-cs-burst";
    burst.style.left = `${e.clientX - r.left}px`;
    burst.style.top = `${e.clientY - r.top}px`;
    burst.innerHTML = Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36}deg"></i>`).join("");
    cs.append(burst);
    setTimeout(() => burst.remove(), 900);
  }

  function onChange(e) {
    const al = e.target.closest("[data-applook]");
    if (al) { setAppLook(al.dataset.applook, al.checked); return; }
    if (e.target.closest("[data-pet]")) { setPet(e.target.checked); return; }
    if (e.target.closest("[data-decor]")) {
      try { localStorage.setItem(DECOR_KEY, e.target.checked ? "on" : "off"); } catch { /* ignore */ }
      window.dmeAvatars?.repaint?.();
      window.dmeToday?.rerender?.();
    }
  }

  // The Today card's button (Today redraws itself, so listen at the document).
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-open-new-card]")) { const list = newCards(); if (list.length) showCard(list[list.length - 1]); return; }
    const lp = e.target.closest("[data-lost-play]");
    if (lp) { const key = lp.dataset.lostPlay; clearLost(key); if (!overlay) openWall(0); openGame(key); window.dmeToday?.rerender?.(); return; }
    const lo = e.target.closest("[data-lost-ok]");
    if (lo) { clearLost(lo.dataset.lostOk); redrawBoards(); window.dmeToday?.rerender?.(); return; }
    if (e.target.closest('[data-advent="open"]')) { const d = todayDoor(); openWall(d && !d.opened ? d.day : 0); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && overlay) { e.stopPropagation(); closeWall(); } }, true);

  /* ---------- start ---------- */

  let started = false;
  let dayTimer = null;
  function start() {
    if (started || !getSession() || getSession()?.mustChangePassword) return;
    started = true;
    load();
    // A new door at midnight for anyone who leaves the app open, and a fresh look when they come back to the tab.
    let lastDay = localDay();
    dayTimer = setInterval(() => { if (localDay() !== lastDay) { lastDay = localDay(); load(); } }, 60000);
  }
  function stop() {
    started = false;
    clearInterval(dayTimer);
    closeWall();
    take(null);
  }

  const hooks = window.dmeHooks || (window.dmeHooks = {});
  const previousIn = hooks.onSignedIn;
  hooks.onSignedIn = () => { previousIn?.(); start(); };
  const previousOut = hooks.onSignedOut;
  hooks.onSignedOut = () => { previousOut?.(); stop(); };

  window.dmeAdvent = { todayCardHtml, open: openWall, reload: load, isActive: active, parseCard, showCard, receiveCards };
  if (typeof getSession === "function" && getSession()) start();
})();
