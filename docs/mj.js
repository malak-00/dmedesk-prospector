/* Michael Jackson day: a harmless prank for 23 December only, by each person's own clock (after swamp week).
   The shift runs as a setlist: from 3:30 PM Cairo time a new song takes over every 35 minutes, oldest first, and
   Caro says which one is "now playing". Each song brings pop-ups with pictures from that song now and then, and
   once one gag of its own:
   - Don't Stop 'Til You Get Enough: a pop-up that dances harder with every click and leaves after ten.
   - Billie Jean: for a minute, the floor lights up wherever the mouse goes.
   - Wanna Be Startin' Somethin': a progress bar starts something and never says what.
   - Thriller: night falls on the app for a few seconds (purple sky, full moon, bats) and the buttons shuffle in step.
   - Bad: a "Certified Bad" award made out to the agent by name, with the certificate to download.
   - Man in the Mirror: the app flips like a mirror for three seconds.
   - Smooth Criminal: a scan for smooth criminals finds one (you); Quarantine puts a fedora by your name for the day.
   - Black or White: the app goes black and white for ten seconds and a pop-up's picture morphs from face to face.
   - Remember the Time: for a minute the app turns gold, sand trickles down the sides and the headings turn into
     hieroglyphs; Caro wears a pharaoh's headdress for ten minutes.
   Finale at 8:50 PM Cairo time: a concert in the app. Curtains open, a crowd bobs along the bottom and stage lights
   sweep, then four acts (Thriller, Billie Jean, Black or White, Remember the Time) and an encore (Heal the World:
   snow and a holiday thank-you), each to an original tune played by the browser (no song file, and none of his
   recordings or melodies). Then a ticket with the agent's name to download, and the team picture. After the
   finale it stops on that computer.
   Nothing appears while call mode is open, while the tab is hidden or before sign-in; pop-ups and gags also wait
   while someone is typing, and an effect still running when call mode opens stops at once. Escape closes and stops
   it all. Nothing is sent anywhere: this device keeps the on/off switch, which gags it has had, the fedora and
   "finale seen".
   The switch in Caro's panel ("MJ memes", rendered by buddy.js from window.dmeSwamp) is swamp week's switch, so
   whoever turned the swamp off stays off.
   To try something, add ?mj= to the address (works from 22 December): a song's id for its gag (dontstop,
   billiejean, startin, thriller, bad, mirror, smooth, bw, rtt), or pop, pop-<id>, trio, heal, ticket, music, finale.
   From 24 December it does nothing. When convenient, delete this file, its <script> line in index.html and docs/mj/.
   Loaded after app.js, buddy.js and swamp.js; uses getSession(), showToast() and window.dmeBuddy.say(). */
(function () {
  "use strict";

  const DAY_FROM = new Date(2026, 11, 23).getTime(); // the start of 23 December, local time
  const DAY_ENDS = new Date(2026, 11, 24).getTime();
  const PREVIEW_FROM = new Date(2026, 11, 22).getTime(); // ?mj= previews work the evening before too
  const live = () => Date.now() >= DAY_FROM && Date.now() < DAY_ENDS;
  const ask = new URLSearchParams(window.location.search).get("mj");
  if (!live() && !(ask && Date.now() >= PREVIEW_FROM && Date.now() < DAY_ENDS)) return;

  // Pictures from each song, in docs/mj/. Until a song has some, its pop-ups show a little drawing instead.
  const PICS = {
    dontstop: [],
    billiejean: [],
    startin: [],
    thriller: [],
    bad: [],
    mirror: [],
    smooth: [],
    bw: [],
    rtt: [],
    heal: [],
  };
  const TEAM_PIC = "avatar/team.webp"; // the team picture at the end of the finale, with a link to download it

  // The setlist, oldest first. from: when the song takes over, in minutes after midnight, Cairo time.
  const SONGS = [
    {
      id: "dontstop", title: "Don't Stop 'Til You Get Enough", album: "Off the Wall", year: 1979, from: 15 * 60 + 30, art: "disco",
      tease: "Expect a little disco.",
      titles: ["dont_stop.exe", "off_the_wall.sys", "disco_mode.exe"],
      lines: ["This pop-up will keep dancing until it has had enough.", "Disco mode is on. It was always on.", "Your mouse has been asked to dance. It said yes."],
      buttons: [["Keep dancing", "OK"], ["Boogie", "Fine"]],
    },
    {
      id: "billiejean", title: "Billie Jean", album: "Thriller", year: 1982, from: 16 * 60 + 5, art: "glove",
      tease: "Watch your step today.",
      titles: ["billie_jean.exe", "sidewalk.dll", "one_glove.sys"],
      lines: ["One sequined glove detected on this PC. Just the one.", "Every tile you step on today may light up. Watch your step.", "Spotlight driver installed. Your cursor is famous now."],
      buttons: [["Light it up", "OK"], ["Sparkle", "Fine"]],
    },
    {
      id: "startin", title: "Wanna Be Startin' Somethin'", album: "Thriller", year: 1982, from: 16 * 60 + 40, art: "star",
      tease: "Something is about to start.",
      titles: ["startin_somethin.exe", "start.bat"],
      lines: ["Something is about to start. Nobody has said what.", "Please wait while we start something.", "Something has started somewhere. Stay calm."],
      buttons: [["Start it", "OK"], ["Start something else", "Fine"]],
    },
    {
      id: "thriller", title: "Thriller", album: "Thriller", year: 1982, from: 17 * 60 + 15, art: "moon",
      tease: "It might get dark in here.",
      titles: ["thriller.exe", "midnight.sys", "red_jacket.dll"],
      lines: ["A red jacket has been installed. It has a lot of zips.", "The zombies would like a word about your leads.", "Night mode has been switched on. Nobody asked."],
      buttons: [["Run", "Dance with them"], ["Hide", "OK"]],
    },
    {
      id: "bad", title: "Bad", album: "Bad", year: 1987, from: 17 * 60 + 50, art: "fedora",
      tease: "Someone here is about to be certified.",
      titles: ["bad.exe", "buckles.sys"],
      lines: ["Too many buckles. This PC can't handle the outfit.", "Bad level: maximum. Please stay this bad.", "Warning: this pop-up is Bad. In the good way."],
      buttons: [["Very bad", "OK"], ["Badder", "Fine"]],
    },
    {
      id: "mirror", title: "Man in the Mirror", album: "Bad", year: 1987, from: 18 * 60 + 25, art: "mirror",
      tease: "Someone in here is looking good. Check the screen.",
      titles: ["man_in_the_mirror.exe", "mirror.dll"],
      lines: ["Reflection error: the mirror looked back.", "Looking good. The mirror agrees.", "Mirror update installed: left is now right. Probably."],
      buttons: [["Wave at it", "OK"], ["Wink", "Fine"]],
    },
    {
      id: "smooth", title: "Smooth Criminal", album: "Bad", year: 1987, from: 19 * 60, art: "fedora",
      tease: "Security is scanning for smooth criminals.",
      titles: ["smooth_criminal.exe", "white_suit.sys"],
      lines: ["Smoothness at critical levels. Leaning at 45 degrees.", "A very smooth criminal was seen near your leads.", "Your shoes are too shiny. Please calm them down."],
      buttons: [["Lean", "OK"], ["Lean further", "Fine"]],
    },
    {
      id: "bw", title: "Black or White", album: "Dangerous", year: 1991, from: 19 * 60 + 35, art: "half",
      tease: "Colours may vary.",
      titles: ["black_or_white.exe", "morph.exe", "colour_driver.sys"],
      lines: ["Colour driver unplugged. Back in a moment.", "Morphing in progress. Faces may vary.", "This pop-up comes in two colours."],
      buttons: [["Black", "White"], ["Morph", "OK"]],
    },
    {
      id: "rtt", title: "Remember the Time", album: "Dangerous", year: 1991, from: 20 * 60 + 10, art: "pyramid",
      tease: "Welcome to Egypt. Oh wait, you're already here.",
      titles: ["remember_the_time.exe", "pharaoh.sys", "palace.dll"],
      lines: ["Welcome to the palace. Please wipe your sandals.", "The pharaoh would like a demo. Today.", "Sand detected in your keyboard. Very Cairo."],
      buttons: [["I remember", "OK"], ["Bow to the pharaoh", "Fine"]],
    },
  ];
  const ENCORE = {
    id: "heal", title: "Heal the World", album: "Dangerous", year: 1991, art: "globe",
    titles: ["heal_the_world.exe"], lines: [], buttons: [["Happy holidays!"]],
  };
  [...SONGS, ENCORE].forEach((s) => { s.pics = PICS[s.id]; });
  const SONG = Object.fromEntries([...SONGS, ENCORE].map((s) => [s.id, s]));
  const ALL_PICS = [...new Set([...SONGS, ENCORE].flatMap((s) => s.pics))];

  // Little drawings, used until a song has pictures (and for the fedora and the headdress).
  const ART = {
    disco: '<svg viewBox="0 0 100 110" aria-hidden="true"><path d="M50 0v16" stroke="#aaa" stroke-width="2"/>' +
      '<circle cx="50" cy="60" r="44" fill="#a9adba"/><circle cx="38" cy="46" r="30" fill="#d9dce6" opacity=".7"/>' +
      '<path d="M8 40h84M6 52h88M6 64h88M8 76h84M14 88h72M28 18v84M40 16v88M52 16v88M64 16v88M76 20v80" stroke="#5a5e6b" stroke-width="1.2" fill="none"/>' +
      '<path d="M82 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff"/></svg>',
    glove: '<svg viewBox="0 0 100 110" aria-hidden="true"><path d="M30 104V62c-2-24 2-34 8-34s6 10 6 22V22c0-8 3-11 7-11s7 3 7 11v26V16c0-8 3-11 7-11s7 3 7 11v34V26c0-7 3-10 7-10s7 3 7 10v40c0 22-8 34-18 38z" fill="#fff" stroke="#c9c9d1" stroke-width="2"/>' +
      '<path d="M28 96h46v14H28z" fill="#e8e8f0"/><g fill="#c9c9d1"><circle cx="50" cy="70" r="2"/><circle cx="60" cy="62" r="2"/><circle cx="42" cy="80" r="2"/><circle cx="64" cy="84" r="2"/><circle cx="56" cy="44" r="2"/></g>' +
      '<path d="M84 10l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#f5d76e"/></svg>',
    star: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6l12 32h34L68 58l10 34-28-20-28 20 10-34L4 38h34z" fill="#d4af37"/>' +
      '<text x="50" y="66" font-size="30" text-anchor="middle" font-family="Georgia,serif" fill="#0b0b0d">?</text></svg>',
    moon: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="54" cy="52" r="36" fill="#f4e7b2"/><circle cx="44" cy="42" r="7" fill="#e2d08f"/>' +
      '<circle cx="66" cy="64" r="5" fill="#e2d08f"/><circle cx="64" cy="36" r="3" fill="#e2d08f"/>' +
      '<path d="M8 22q7-7 12 0q2-5 4 0q5-7 12 0q-7 0-9 7q-2-4-5 0q-3-7-14-7z" fill="#3a2350"/></svg>',
    fedora: '<svg viewBox="0 0 100 70" aria-hidden="true"><path d="M6 52c16 12 72 12 88 0 4-3 0-8-5-6-20 8-58 8-78 0-5-2-9 3-5 6z" fill="#111"/>' +
      '<path d="M22 50c-3-16 3-32 12-38 6-3 10 2 16 0 6 2 10-3 16 0 9 6 15 22 12 38-18 5-38 5-56 0z" fill="#1d1d1d"/>' +
      '<path d="M22 40c18 5 38 5 56 0v10c-18 5-38 5-56 0z" fill="#f4f1ea"/></svg>',
    mirror: '<svg viewBox="0 0 100 110" aria-hidden="true"><ellipse cx="50" cy="50" rx="32" ry="42" fill="#bfe3f2" stroke="#d4af37" stroke-width="6"/>' +
      '<path d="M32 30q6-12 18-12" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M50 92v14M38 106h24" stroke="#d4af37" stroke-width="6"/></svg>',
    half: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="#fff"/><path d="M50 8a42 42 0 0 0 0 84z" fill="#000"/>' +
      '<circle cx="50" cy="50" r="42" fill="none" stroke="#d4af37" stroke-width="3"/></svg>',
    pyramid: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="76" cy="24" r="12" fill="#f5c542"/><path d="M6 90L40 36l34 54z" fill="#d9a441"/>' +
      '<path d="M40 36l34 54H56z" fill="#b5822b"/><path d="M50 90l22-32 22 32z" fill="#e3b45a"/><path d="M0 90h100v10H0z" fill="#c99a4a"/></svg>',
    globe: '<svg viewBox="0 0 100 110" aria-hidden="true"><circle cx="50" cy="50" r="38" fill="#3d8fd6"/>' +
      '<path d="M30 26q12 6 6 16-8 4-4 14 6 4 2 12-10-6-14-20 0-14 10-22zM58 18q10 2 16 12-6 6-14 2-6 6 0 14 10 0 10 12-8 10-16 8 4-10-4-16-8-6-2-18 2-8 10-4z" fill="#4caf50"/>' +
      '<path d="M50 108C30 94 22 84 30 76c6-6 16-2 20 4 4-6 14-10 20-4 8 8 0 18-20 32z" fill="#e5414f"/></svg>',
  };
  // A small black fedora with a white band, for the name of whoever gets "quarantined".
  const FEDORA_SMALL = '<svg viewBox="0 0 40 24" width="100%" height="100%" aria-hidden="true"><path d="M2 18c6 4 30 4 36 0 2-1 0-3-2-2-8 3-24 3-32 0-2-1-4 1-2 2z" fill="#111"/>' +
    '<path d="M9 17c-1-6 1-12 5-14 2-1 4 1 6 0 2 1 4-1 6 0 4 2 6 8 5 14-7 2-15 2-22 0z" fill="#1d1d1d"/><path d="M9 13c7 2 15 2 22 0v4c-7 2-15 2-22 0z" fill="#f4f1ea"/></svg>';
  // A pharaoh's striped headdress for Caro, with the cobra at the front.
  const NEMES = '<svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true"><defs><pattern id="mjNemes" width="10" height="10" patternUnits="userSpaceOnUse">' +
    '<rect width="10" height="10" fill="#1f4fa8"/><rect width="10" height="5" fill="#e8b923"/></pattern></defs>' +
    '<path d="M60 6C32 6 16 24 14 46L8 112h24V62c0-20 12-30 28-30s28 10 28 30v50h24l-6-66C104 24 88 6 60 6z" fill="url(#mjNemes)" stroke="#7a5a00" stroke-width="2"/>' +
    '<path d="M32 62c0-20 12-30 28-30s28 10 28 30" fill="none" stroke="#e8b923" stroke-width="6"/>' +
    '<path d="M60 12c-4 0-6 4-6 8 0 5 3 8 6 12 3-4 6-7 6-12 0-4-2-8-6-8z" fill="#e8b923" stroke="#7a5a00" stroke-width="1.5"/></svg>';
  const BAT = '<svg viewBox="0 0 44 20" width="100%" height="100%" aria-hidden="true"><path d="M0 6q8-6 14 2q4-6 8-2q4-4 8 2q6-8 14-2q-8 0-10 8q-4-4-6 0q-3-5-6-2q-3-3-6 2q-2-4-6 0q-2-8-10-8z" fill="#1a1022"/></svg>';
  // Remember the Time: each letter becomes a hieroglyph (the uniliteral signs, roughly by sound).
  const GLYPHS = {
    a: 0x1313F, b: 0x130C0, c: 0x133A1, d: 0x130A7, e: 0x131CB, f: 0x13191, g: 0x133BC, h: 0x13254, i: 0x131CB,
    j: 0x13193, k: 0x133A1, l: 0x130ED, m: 0x13153, n: 0x13216, o: 0x13171, p: 0x132AA, q: 0x1320E, r: 0x1308B,
    s: 0x132F4, t: 0x133CF, u: 0x13171, v: 0x13191, w: 0x13171, x: 0x133A1, y: 0x131CC, z: 0x13283,
  };

  const SEC = 1000;
  const MIN = 60 * SEC;
  const TICK = 30 * SEC; // how often it checks the setlist and the finale
  const FIRST_TICK = 3 * SEC;
  const FIRST = [90 * SEC, 4 * MIN]; // the first pop-up comes a minute or few after the page opens
  const GAP = [6 * MIN, 12 * MIN]; // then one every 6 to 12 minutes
  const RETRY = MIN; // busy (a call, typing, the tab hidden, switched off): try again a minute later
  const TYPING_MS = 15 * SEC; // a key pressed this recently counts as typing
  const TRIO_CHANCE = 0.25; // sometimes three at once
  const GAG_AFTER = [90 * SEC, 5 * MIN]; // a song's gag comes this long after it takes over (or the page opens)
  const MAX_OPEN = 8;
  const WIDTH = 300;
  const DANCE_CLICKS = 10;
  const FLOOR_MS = MIN;
  const TILE = 64;
  const NIGHT_MS = 12 * SEC;
  const MIRROR_MS = 3 * SEC;
  const BW_MS = 10 * SEC;
  const GOLD_MS = MIN;
  const PHARAOH_MS = 10 * MIN;
  const MORPH_EVERY = 2400;
  // Finale
  const FINALE_DAY = "2026-12-23";
  const FINALE_FROM = 20 * 60 + 50; // 8:50 PM Cairo time, while everyone is still on shift (3:30 to 11:30 PM)
  const INTRO_MS = 1800; // the curtains stay shut this long, then the first act starts
  const TEAM_AFTER = 6 * SEC; // the team picture joins the ticket this long after it appears

  const OFF_KEY = "dmeSwampOff"; // "off" when switched off in Caro's panel (swamp week's switch)
  const FINALE_KEY = "dmeMjFinale"; // "done" once this computer has had the concert
  const GAGS_KEY = "dmeMjGags"; // the songs whose gag this computer has had
  const FEDORA_KEY = "dmeMjFedora"; // FINALE_DAY once quarantined

  const root = document.documentElement;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const reducedMotion = () => !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const switchedOff = () => { try { return localStorage.getItem(OFF_KEY) === "off"; } catch { return false; } };
  const el = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  const OWN = ".mj-win, .mj-stage, .mj-crowd, .mj-leave, .mj-floor, .mj-sky, .mj-moon, .mj-bat, .mj-sand, .mj-snow, .buddy";

  const open = new Set();
  let lastKey = 0;
  let popTimer = 0;
  let gagTimer = 0;
  let tickTimer = 0;
  let current = null; // the song playing now
  let announced = null; // the song Caro last announced
  let concert = null; // the finale, while it is on
  let tune = null; // the concert music, while it plays
  let ticketRefresh = null; // redraws the ticket's music button when the music starts or stops
  let finished = (() => { try { return localStorage.getItem(FINALE_KEY) === "done"; } catch { return false; } })();

  function signedIn() {
    try {
      const s = typeof getSession === "function" ? getSession() : null;
      return !!s && !s.mustChangePassword;
    } catch {
      return false;
    }
  }
  function agentName() {
    try {
      const s = typeof getSession === "function" ? getSession() : null;
      return (s && (s.displayName || s.username)) || "You";
    } catch {
      return "You";
    }
  }

  // Not now: the tab is hidden, nobody is signed in, call mode is open, a password dialog is up, or it is switched off.
  function away() {
    if (switchedOff() || document.hidden || !signedIn()) return true;
    if (root.classList.contains("call-open")) return true;
    return !!document.querySelector(".account-overlay");
  }
  const busy = () => away() || Date.now() - lastKey < TYPING_MS;

  function injectStyles() {
    if (document.getElementById("mjStyles")) return;
    const style = document.createElement("style");
    style.id = "mjStyles";
    style.textContent = `
.mj-win{position:fixed;left:0;top:0;z-index:10000;width:min(${WIDTH}px,calc(100vw - 16px));box-sizing:border-box;overflow:hidden;
  background:#0b0b0d;color:#f4f1ea;font:13px/1.4 "Segoe UI",system-ui,sans-serif;text-align:left;border-radius:10px;
  border:1px solid #d4af37;box-shadow:0 0 0 1px #000,0 12px 30px rgba(0,0,0,.5),0 0 18px rgba(212,175,55,.25);
  user-select:none;animation:mjIn .28s cubic-bezier(.2,1.4,.4,1)}
.mj-bar{display:flex;align-items:center;gap:8px;padding:6px 6px 6px 10px;cursor:move;touch-action:none;color:#fff;font-weight:700;
  letter-spacing:.04em;text-shadow:0 1px 2px #000;background:linear-gradient(90deg,#161616,#3b2f0b 30%,#d4af37 50%,#3b2f0b 70%,#161616);
  background-size:300% 100%;animation:mjSequin 6s linear infinite}
.mj-bar span{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.mj-win button{font:600 12px/1 "Segoe UI",system-ui,sans-serif;color:#0b0b0d;background:#fff;border:0;border-radius:999px;cursor:pointer;
  padding:8px 14px;min-width:72px;box-shadow:0 1px 0 #d4af37}
.mj-win button:hover{background:#f6e7b0}
.mj-win .mj-x{min-width:0;width:22px;height:22px;padding:0;line-height:22px;font-size:16px;background:rgba(0,0,0,.4);color:#fff;box-shadow:none}
.mj-body{display:flex;flex-direction:column;gap:8px;padding:10px 12px 2px}
.mj-now{font-size:11px;color:#d4af37;letter-spacing:.03em}
.mj-pic{position:relative;display:block;overflow:hidden;border-radius:6px;background:#1c1c20}
.mj-pic img{display:block;width:100%;max-height:220px;object-fit:cover;object-position:50% 25%;-webkit-user-drag:none}
.mj-pic.is-art{display:flex;align-items:center;justify-content:center;height:150px;background:radial-gradient(circle at 50% 40%,#2c2c36,#0b0b0d)}
.mj-pic.is-art svg{height:120px;width:auto}
.mj-text{margin:0}
.mj-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:10px 8px 12px}
.mj-actions:empty{padding:4px}
.mj-progress{height:10px;border-radius:999px;background:#25252b;overflow:hidden}
.mj-progress i{display:block;height:100%;width:0;background:linear-gradient(90deg,#d4af37,#fff3c4,#d4af37);transition:width .35s}
.mj-pct{text-align:right;font-size:11px;color:#bbb}
.mj-win.is-leaning{transform-origin:50% 100%;transition:transform .55s ease-in,opacity .55s ease-in;transform:rotate(45deg) translateY(12px);opacity:0}
.mj-win.is-flipping{transition:transform .6s ease,opacity .6s;transform:scaleX(-1);opacity:0}
.mj-win.is-spinning{transition:transform .6s ease-in,opacity .6s;transform:rotate(360deg) scale(.3);opacity:0}
.mj-win.is-black{transition:filter .5s,opacity .5s .2s;filter:brightness(0);opacity:0}
.mj-win.is-white{transition:filter .5s,opacity .5s .2s;filter:brightness(0) invert(1);opacity:0}
.mj-win.is-dancer .mj-pic>*{transform-origin:50% 100%;animation:mjDance var(--speed,.8s) ease-in-out infinite alternate}
.mj-win.is-dancer.is-done{transition:transform 1.2s cubic-bezier(.5,-.4,.7,1),opacity 1.2s;transform:translateY(-110vh) rotate(-20deg);opacity:0}
.mj-cert{display:flex;flex-direction:column;align-items:center;gap:2px;padding:12px;border-radius:8px;text-align:center;
  background:radial-gradient(circle at 50% 0,#3a2a06,#0b0b0d 72%);border:1px solid #d4af37}
.mj-cert small{font-size:10px;letter-spacing:.14em;color:#d4af37;text-transform:uppercase}
.mj-cert b{font:800 24px/1.1 Georgia,serif;color:#f5d76e;letter-spacing:.06em}
.mj-cert strong{font:700 18px/1.25 Georgia,serif;color:#fff}
.mj-cert span{font-size:12px}
.mj-cert em{font-size:11px;color:#bbb}
.mj-scan{margin:0;padding:0;list-style:none;font:11px/1.5 Consolas,"Courier New",monospace;color:#9fe39f}
.mj-scan li.is-sus{color:#ffb4b4}
.mj-win.is-found .mj-bar{background:linear-gradient(90deg,#3a0000,#c00000,#3a0000);animation:none}
.mj-morph{height:200px}
.mj-win.is-big{width:min(420px,calc(100vw - 16px))}
.mj-win.is-big .mj-morph{height:300px}
.mj-frame{position:absolute;inset:0;width:100%;height:100%;display:flex;align-items:center;justify-content:center;object-fit:cover;object-position:50% 25%;
  opacity:0;filter:blur(8px);transform:scale(1.08);transition:opacity 1.6s ease,filter 1.6s ease,transform 1.6s ease}
.mj-frame svg{height:70%;width:auto}
.mj-frame.is-on{opacity:1;filter:none;transform:none}
.mj-fedora{display:inline-block;width:26px;height:16px;margin-right:4px;vertical-align:-2px}
.mj-nemes{position:absolute;left:-16%;top:-30%;width:132%;height:132%;pointer-events:none;z-index:2;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))}
.mj-floor,.mj-sand,.mj-snow{position:fixed;inset:0;z-index:9000;pointer-events:none;overflow:hidden}
.mj-floor i{position:absolute;width:${TILE - 4}px;height:${TILE - 4}px;margin:2px;border-radius:6px;background:var(--c);
  box-shadow:0 0 18px 4px var(--c);opacity:0;animation:mjTile 1.1s ease-out forwards}
.mj-sky{position:fixed;inset:0;z-index:8999;pointer-events:none;mix-blend-mode:multiply;
  background:linear-gradient(180deg,rgba(28,0,60,.66),rgba(70,12,90,.45));animation:mjFade var(--ms) ease both}
.mj-sky.is-winter{background:linear-gradient(180deg,rgba(10,24,64,.5),rgba(30,50,90,.3))}
.mj-moon{position:fixed;top:88px;right:28px;width:96px;height:96px;z-index:9001;pointer-events:none;border-radius:50%;
  background:radial-gradient(circle at 40% 38%,#fffbe8,#f1e2a8 60%,#d9c27a);box-shadow:0 0 40px 14px rgba(255,244,200,.55);animation:mjFade var(--ms) ease both}
.mj-bat{position:fixed;left:0;z-index:9001;width:44px;height:20px;pointer-events:none;animation:mjBat var(--d) linear var(--dl) both}
.mj-bat svg{animation:mjFlap .18s ease-in-out infinite alternate}
html.mj-night :is(button,.btn):not(.mj-win *):not(.buddy *):not(.mj-leave){animation:mjShuffle .5s ease-in-out infinite alternate}
html.mj-bw{animation:mjGray var(--mj-ms,10s) ease both}
html.mj-gold{animation:mjGold var(--mj-ms,60s) ease both}
.mj-mirror{animation:mjMirror var(--mj-mirror,3s) ease-in-out both}
.mj-sand i{position:absolute;top:-10px;width:var(--s);height:var(--s);border-radius:50%;background:#d8b26a;opacity:.9;
  animation:mjDrop var(--d) linear var(--dl) infinite}
.mj-snow i{position:absolute;top:-12px;width:var(--s);height:var(--s);border-radius:50%;background:#fff;opacity:.95;
  box-shadow:0 0 4px rgba(0,0,0,.25);animation:mjSnow var(--d) linear var(--dl) infinite}
.mj-stage{position:fixed;inset:0;z-index:10001;pointer-events:none;overflow:hidden}
.mj-curtain{position:absolute;top:0;bottom:0;width:50.5%;pointer-events:auto;box-shadow:inset 0 -60px 80px rgba(0,0,0,.45);
  background:repeating-linear-gradient(90deg,#5a0610 0 18px,#8e0f1d 18px 34px,#b3172a 34px 42px,#8e0f1d 42px 54px,#5a0610 54px 64px);
  transition:transform 1.4s cubic-bezier(.6,0,.2,1)}
.mj-curtain.is-left{left:0}
.mj-curtain.is-right{right:0}
.mj-stage.is-open .mj-curtain{pointer-events:none}
.mj-stage.is-open .mj-curtain.is-left{transform:translateX(calc(-100% + 5vw))}
.mj-stage.is-open .mj-curtain.is-right{transform:translateX(calc(100% - 5vw))}
.mj-stage.is-gone .mj-curtain.is-left{transform:translateX(-101%)}
.mj-stage.is-gone .mj-curtain.is-right{transform:translateX(101%)}
.mj-stage.is-gone .mj-lights,.mj-stage.is-gone .mj-banner{opacity:0}
.mj-marquee{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font:800 clamp(28px,6vw,64px)/1.1 Georgia,serif;color:#f5d76e;
  text-align:center;letter-spacing:.06em;text-shadow:0 0 18px rgba(245,215,110,.8),0 3px 0 #000;transition:opacity .6s}
.mj-marquee small{display:block;margin-top:10px;font:600 clamp(13px,1.6vw,18px)/1.2 "Segoe UI",sans-serif;letter-spacing:.12em;color:#fff}
.mj-stage.is-open .mj-marquee{opacity:0}
.mj-banner{position:absolute;left:50%;top:84px;transform:translateX(-50%);padding:8px 18px;border-radius:999px;white-space:nowrap;
  background:rgba(0,0,0,.8);color:#f5d76e;font:700 15px/1.2 "Segoe UI",sans-serif;letter-spacing:.05em;border:1px solid #d4af37;
  opacity:0;transition:opacity .4s}
.mj-banner.is-on{opacity:1}
.mj-lights{transition:opacity .6s}
.mj-lights i{position:absolute;top:-6%;left:var(--x);width:24vw;height:115%;transform-origin:50% 0;mix-blend-mode:screen;
  background:linear-gradient(180deg,var(--c),transparent 88%);clip-path:polygon(46% 0,54% 0,100% 100%,0 100%);
  animation:mjBeam var(--t) ease-in-out infinite alternate}
.mj-crowd{position:fixed;left:0;right:0;bottom:-6px;z-index:44;height:96px;pointer-events:none}
.mj-crowd svg{display:block;width:100%;height:100%;fill:#060608;opacity:.93}
.mj-crowd g{animation:mjBob .42s ease-in-out infinite alternate}
.mj-leave{position:fixed;top:84px;right:16px;z-index:10004;font:600 12px/1 "Segoe UI",sans-serif;color:#0b0b0d;background:#f5d76e;
  border:0;border-radius:999px;padding:9px 14px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4)}
.mj-win.is-ticket,.mj-win.is-encore{width:min(400px,calc(100vw - 16px))}
.mj-win.is-ticket{max-height:calc(100vh - 16px);overflow:auto}
.mj-ticket{display:flex;border-radius:8px;overflow:hidden;color:#f4f1ea;border:1px solid #d4af37;
  background:linear-gradient(135deg,#1b1406,#3a2a06 45%,#1b1406)}
.mj-ticket-main{flex:1;display:flex;flex-direction:column;gap:2px;padding:12px 14px}
.mj-ticket small{font-size:10px;letter-spacing:.12em;color:#d4af37;text-transform:uppercase}
.mj-ticket-main>b{font:800 20px/1.1 Georgia,serif;color:#f5d76e;letter-spacing:.04em}
.mj-ticket strong{margin-top:4px;font:700 17px/1.2 Georgia,serif}
.mj-ticket em{font-size:11px;color:#ccc}
.mj-ticket-row{display:flex;gap:14px;margin-top:6px;font-size:10px;color:#d4af37;text-transform:uppercase;letter-spacing:.08em}
.mj-ticket-row b{display:block;font:600 12px/1.3 "Segoe UI",sans-serif;color:#fff;letter-spacing:0;text-transform:none}
.mj-ticket-stub{width:44px;display:flex;align-items:center;justify-content:center;border-left:2px dashed #d4af37;writing-mode:vertical-rl;
  font:800 12px/1 Georgia,serif;letter-spacing:.2em;color:#f5d76e}
.mj-setlist{margin:0;font-size:11px;color:#bbb;text-align:center}
.mj-team{margin:0;display:flex;flex-direction:column;gap:6px;animation:mjIn .4s ease-out}
.mj-team img{display:block;width:100%;height:auto;border-radius:6px;-webkit-user-drag:none}
.mj-dl{align-self:center;color:#f5d76e;font-weight:700}
html.call-open :is(.mj-floor,.mj-sky,.mj-moon,.mj-bat,.mj-sand,.mj-snow,.mj-stage,.mj-crowd,.mj-leave){display:none}
@keyframes mjIn{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes mjSequin{from{background-position:0 0}to{background-position:300% 0}}
@keyframes mjDance{from{transform:rotate(calc(-5deg * var(--amp,1))) translateY(0)}to{transform:rotate(calc(5deg * var(--amp,1))) translateY(calc(-8px * var(--amp,1)))}}
@keyframes mjTile{0%{opacity:.9;transform:scale(.9)}100%{opacity:0;transform:scale(1)}}
@keyframes mjFade{0%{opacity:0}10%,88%{opacity:1}100%{opacity:0}}
@keyframes mjBat{from{transform:translate(-60px,var(--y))}to{transform:translate(calc(100vw + 60px),calc(var(--y) - 40px))}}
@keyframes mjFlap{to{transform:scaleY(.45)}}
@keyframes mjShuffle{from{translate:-3px 0;rotate:-5deg}to{translate:3px 0;rotate:5deg}}
@keyframes mjGray{0%,100%{filter:none}8%,92%{filter:grayscale(1) contrast(1.1)}}
@keyframes mjGold{0%,100%{filter:none}5%,95%{filter:sepia(.7) saturate(1.9) hue-rotate(-10deg) brightness(1.03)}}
@keyframes mjMirror{0%,100%{scale:1 1}18%,82%{scale:-1 1}}
@keyframes mjDrop{to{transform:translateY(calc(100vh + 20px))}}
@keyframes mjSnow{to{transform:translate(var(--dx),calc(100vh + 24px))}}
@keyframes mjBeam{from{rotate:-24deg}to{rotate:24deg}}
@keyframes mjBob{to{transform:translateY(-7px)}}
@media (prefers-reduced-motion:reduce){.mj-win,.mj-bar,.mj-win.is-dancer .mj-pic>*,.mj-lights i,.mj-crowd g,.mj-team{animation:none}
  html.mj-night :is(button,.btn){animation:none}.mj-frame,.mj-win.is-dancer.is-done{transition:opacity .4s}}`;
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
  const center = (win) => place(win, (window.innerWidth - win.offsetWidth) / 2, (window.innerHeight - win.offsetHeight) / 2);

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

  const onClose = new WeakMap(); // what to do when a window closes
  function closeWin(win) {
    win.remove();
    open.delete(win);
    const then = onClose.get(win);
    if (then) {
      onClose.delete(win);
      then();
    }
  }

  // An empty window: title bar with an X, a body and a row of buttons. Null when too many are open already.
  function makeWindow(extraClass = "") {
    if (open.size >= MAX_OPEN) return null;
    injectStyles();
    const win = el("div", ["mj-win", extraClass].filter(Boolean).join(" "));
    win.setAttribute("role", "alertdialog");
    win.setAttribute("aria-label", "Michael Jackson day pop-up");
    win.innerHTML = '<div class="mj-bar"><span></span><button type="button" class="mj-x" aria-label="Close">&times;</button></div>' +
      '<div class="mj-body"></div><div class="mj-actions"></div>';
    draggable(win, win.querySelector(".mj-bar"));
    return win;
  }
  const setTitle = (win, text) => { win.querySelector(".mj-bar span").textContent = text; };
  function setButtons(win, labels) {
    const row = win.querySelector(".mj-actions");
    row.innerHTML = labels.map(() => '<button type="button"></button>').join("");
    row.querySelectorAll("button").forEach((b, i) => { b.textContent = labels[i]; b.dataset.mjButton = labels[i]; });
  }
  function show(win, x, y) {
    document.body.append(win);
    open.add(win);
    place(win, x != null ? x : rand(0, window.innerWidth - win.offsetWidth), y != null ? y : rand(0, window.innerHeight - 380));
  }

  // A window for a song: its title, and a line saying which song it comes from.
  function songWin(song, cls, title) {
    const win = makeWindow(["is-" + song.id, cls].filter(Boolean).join(" "));
    if (!win) return null;
    setTitle(win, title || pick(song.titles));
    const now = el("div", "mj-now");
    now.textContent = `\u266B ${song.title} \u00B7 ${song.album}, ${song.year}`;
    win.querySelector(".mj-body").append(now);
    return win;
  }
  // A picture from the song, or its drawing when it has none (or the picture fails to load).
  function addPic(win, song, src = pick(song.pics)) {
    const box = el("span", "mj-pic");
    const art = () => { box.className = "mj-pic is-art"; box.innerHTML = ART[song.art]; };
    if (src) {
      const img = el("img");
      img.alt = "";
      img.draggable = false;
      img.addEventListener("load", () => place(win, win.offsetLeft, win.offsetTop));
      img.addEventListener("error", art);
      img.src = src;
      box.append(img);
    } else {
      art();
    }
    win.querySelector(".mj-body").append(box);
    return box;
  }
  function addText(win, text) {
    const p = el("p", "mj-text");
    p.textContent = text;
    win.querySelector(".mj-body").append(p);
    return p;
  }

  // What some buttons do before the window goes.
  const REACT = {
    Lean: "is-leaning", "Lean further": "is-leaning", "Wave at it": "is-flipping", Wink: "is-flipping",
    "Keep dancing": "is-spinning", Boogie: "is-spinning", Black: "is-black", White: "is-white",
  };
  function leave(win, cls) {
    if (!cls || reducedMotion()) { closeWin(win); return; }
    win.classList.add(cls);
    setTimeout(() => { if (win.isConnected) closeWin(win); }, 700);
  }

  // A pop-up with a picture from the song.
  function pop({ song = current || slotNow(), x, y, src, text } = {}) {
    const win = songWin(song);
    if (!win) return null;
    addPic(win, song, src || pick(song.pics));
    addText(win, text || pick(song.lines));
    setButtons(win, pick(song.buttons));
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) leave(win, REACT[b.dataset.mjButton]);
    });
    show(win, x, y);
    return win;
  }

  // Three at once, each a little below and to the right of the last, with different pictures where there are some.
  function trio(song = current || slotNow()) {
    const pics = song.pics.slice().sort(() => Math.random() - 0.5);
    const step = 34;
    const x = rand(0, window.innerWidth - WIDTH - 3 * step);
    const y = rand(0, window.innerHeight - 380 - 3 * step);
    for (let i = 0; i < 3; i++) setTimeout(() => pop({ song, x: x + i * step, y: y + i * step, src: pics[i % (pics.length || 1)] }), i * 240);
  }

  /* ---------- the songs' gags ---------- */

  // Don't Stop 'Til You Get Enough: dances harder with every click (its X counts too) and leaves after ten.
  function popDancer() {
    const song = SONG.dontstop;
    const win = songWin(song, "is-dancer", "dont_stop.exe");
    if (!win) return false;
    addPic(win, song);
    const text = addText(win, "");
    let clicks = 0;
    const draw = () => {
      text.textContent = clicks
        ? `${clicks} of ${DANCE_CLICKS}. More!`
        : `This one won't stop until it gets enough: ${DANCE_CLICKS} clicks. (Busy? Press Escape.)`;
      win.style.setProperty("--speed", (0.8 / (1 + clicks * 0.3)).toFixed(3) + "s");
      win.style.setProperty("--amp", String(1 + clicks * 0.15));
    };
    setButtons(win, ["Dance!"]);
    draw();
    win.addEventListener("click", (e) => {
      if (!e.target.closest("button") || clicks >= DANCE_CLICKS) return;
      clicks += 1;
      if (clicks < DANCE_CLICKS) { draw(); return; }
      text.textContent = "That's enough. Thank you!";
      setButtons(win, []);
      win.classList.add("is-done");
      setTimeout(() => { if (win.isConnected) closeWin(win); }, 1300);
    });
    show(win);
    return true;
  }

  // Wanna Be Startin' Somethin': fills up, starts something, never says what.
  const STAGES = ["Warming up...", "Stretching...", "Snapping fingers...", "Checking the shoes...", "Almost starting...", "Starting something..."];
  function popStartin() {
    const song = SONG.startin;
    const win = songWin(song, "is-startin", "startin_somethin.exe");
    if (!win) return false;
    addPic(win, song);
    const text = addText(win, STAGES[0]);
    const body = win.querySelector(".mj-body");
    body.insertAdjacentHTML("beforeend", '<div class="mj-progress"><i></i></div><div class="mj-pct">0%</div>');
    const bar = body.querySelector(".mj-progress i");
    const pct = body.querySelector(".mj-pct");
    let done = 0;
    const step = () => {
      if (!win.isConnected) return;
      done = Math.min(100, done + 4 + Math.floor(Math.random() * 9));
      bar.style.width = done + "%";
      pct.textContent = done + "%";
      if (done < 100) {
        text.textContent = STAGES[Math.min(STAGES.length - 1, Math.floor(done / (100 / STAGES.length)))];
        setTimeout(step, rand(350, 750));
      } else {
        text.textContent = "Something has started. Nobody knows what.";
        setButtons(win, ["Stop it", "Let it run"]);
      }
    };
    setButtons(win, []);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mjButton === "Stop it") {
        text.textContent = "It can't be stopped. It never really started.";
        setButtons(win, ["OK"]);
        return;
      }
      closeWin(win);
    });
    show(win);
    step();
    return true;
  }

  // Bad: an award made out to whoever is signed in, with the certificate to download.
  function popBad() {
    const song = SONG.bad;
    const name = agentName();
    const win = songWin(song, "is-cert", "bad.exe");
    if (!win) return false;
    addPic(win, song);
    const cert = el("div", "mj-cert");
    cert.innerHTML = "<small>Award</small><b>CERTIFIED BAD</b><span>This certifies that</span><strong></strong>" +
      "<span>is officially, undeniably Bad.</span><em>The good kind. 23 December 2026</em>";
    cert.querySelector("strong").textContent = name;
    win.querySelector(".mj-body").append(cert);
    setButtons(win, ["Download certificate", "OK"]);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mjButton === "Download certificate") saveCertificate(name);
      else closeWin(win);
    });
    show(win);
    return true;
  }

  // Smooth Criminal: a scan that finds one smooth criminal. Quarantine puts a fedora by their name for the day.
  const SCAN = ["Leads", "Notes", "Callbacks", "Hat collection", "Dance moves", "Shoes"];
  function popScan() {
    const song = SONG.smooth;
    const name = agentName();
    const win = songWin(song, "is-scan", "Smooth Criminal Scanner");
    if (!win) return false;
    addPic(win, song);
    const text = addText(win, "Scanning this computer for smooth criminals...");
    const body = win.querySelector(".mj-body");
    body.insertAdjacentHTML("beforeend", '<div class="mj-progress"><i></i></div><ul class="mj-scan"></ul>');
    const bar = body.querySelector(".mj-progress i");
    const list = body.querySelector(".mj-scan");
    let i = 0;
    const step = () => {
      if (!win.isConnected) return;
      if (i < SCAN.length) {
        const li = el("li", i === SCAN.length - 1 ? "is-sus" : "");
        li.textContent = i === SCAN.length - 1 ? `${SCAN[i]}: suspiciously shiny` : `${SCAN[i]}: clean`;
        list.append(li);
        i += 1;
        bar.style.width = Math.round((i / SCAN.length) * 100) + "%";
        setTimeout(step, rand(600, 1000));
        return;
      }
      win.classList.add("is-found");
      setTitle(win, "THREAT FOUND");
      text.textContent = `1 threat found: ${name}. Reason: far too smooth.`;
      setButtons(win, ["Quarantine", "Ignore"]);
    };
    setButtons(win, []);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mjButton === "Quarantine") {
        fedora(true, true);
        text.textContent = "Quarantined. There's a fedora by your name now, for today.";
        setButtons(win, ["OK"]);
        return;
      }
      closeWin(win);
    });
    show(win);
    step();
    return true;
  }

  // The fedora by the signed-in name in the header. remember: keep it after a reload, for the rest of the day.
  function fedora(on, remember = false) {
    const hat = document.querySelector(".mj-fedora");
    if (!on) {
      if (hat) hat.remove();
      try { localStorage.removeItem(FEDORA_KEY); } catch { /* nothing to forget */ }
      return true;
    }
    if (remember && live()) { try { localStorage.setItem(FEDORA_KEY, FINALE_DAY); } catch { /* just this page */ } }
    if (hat) return true;
    const name = document.getElementById("userName");
    if (!name) return false;
    injectStyles();
    const span = el("span", "mj-fedora");
    span.setAttribute("aria-hidden", "true");
    span.title = "Quarantined for being too smooth";
    span.innerHTML = FEDORA_SMALL;
    name.before(span);
    return true;
  }

  // Black or White: a picture that morphs from one face to the next. all: every song's pictures (the concert).
  function popMorph({ big = false, all = false } = {}) {
    const song = SONG.bw;
    const win = songWin(song, "is-morph" + (big ? " is-big" : ""), "morph.exe");
    if (!win) return null;
    let srcs = all || song.pics.length < 2 ? ALL_PICS.slice() : song.pics.slice();
    srcs = srcs.slice(0, 10);
    const box = el("span", "mj-pic mj-morph");
    const frames = srcs.length >= 2
      ? srcs.map((src) => { const img = el("img", "mj-frame"); img.alt = ""; img.draggable = false; img.src = src; return img; })
      : ["half", "glove", "fedora", "moon", "mirror", "pyramid"].map((k) => { const f = el("span", "mj-frame"); f.innerHTML = ART[k]; return f; });
    frames[0].classList.add("is-on");
    box.append(...frames);
    win.querySelector(".mj-body").append(box);
    addText(win, "Morphing in progress. Faces may vary.");
    setButtons(win, ["Black", "White"]);
    let at = 0;
    const timer = setInterval(() => {
      frames[at].classList.remove("is-on");
      at = (at + 1) % frames.length;
      frames[at].classList.add("is-on");
    }, MORPH_EVERY);
    onClose.set(win, () => clearInterval(timer));
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) leave(win, REACT[b.dataset.mjButton]);
    });
    show(win, 0, 0);
    if (big) center(win);
    else place(win, rand(0, window.innerWidth - win.offsetWidth), rand(0, window.innerHeight - 420));
    return win;
  }

  // The encore's thank-you.
  function popEncore() {
    const song = SONG.heal;
    const win = songWin(song, "is-encore", "heal_the_world.exe");
    if (!win) return null;
    addPic(win, song);
    addText(win, "Thank you for a brilliant year, and for being such good sports this week. Happy holidays from Caro and the team.");
    setButtons(win, ["Happy holidays!"]);
    win.addEventListener("click", (e) => { if (e.target.closest("button")) closeWin(win); });
    show(win, 0, 0);
    center(win);
    return win;
  }

  /* ---------- effects ---------- */

  // Effects that change the whole screen, by name, each with what stops it. They all stop at once when call mode
  // opens, the memes are switched off or Escape is pressed.
  const fx = new Map();
  let fxWatch = 0;
  function addFx(name, stop) {
    fx.set(name, stop);
    if (!fxWatch) fxWatch = setInterval(() => { if (root.classList.contains("call-open") || switchedOff()) stopFx(); }, 500);
  }
  function endFx(name) {
    const stop = fx.get(name);
    fx.delete(name);
    if (stop) stop();
    if (!fx.size && fxWatch) { clearInterval(fxWatch); fxWatch = 0; }
  }
  const stopFx = () => [...fx.keys()].forEach(endFx);
  // Runs fn now, and stop() after ms (or sooner, through endFx).
  function timedFx(name, ms, stop) {
    const timer = setTimeout(() => endFx(name), ms);
    addFx(name, () => { clearTimeout(timer); stop(); });
  }

  function tile(layer, x, y) {
    const t = el("i");
    t.style.left = x + "px";
    t.style.top = y + "px";
    t.style.setProperty("--c", pick(["#fff4c2", "#ffc2ec", "#bfeaff", "#d9ffc7", "#ffffff"]));
    layer.append(t);
    setTimeout(() => t.remove(), 1200);
    while (layer.childElementCount > 80) layer.firstChild.remove();
  }

  // Billie Jean: the floor lights up wherever the mouse goes.
  function lightFloor(ms = FLOOR_MS) {
    if (fx.has("floor")) return false;
    injectStyles();
    const layer = el("div", "mj-floor");
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
    let last = "";
    const move = (e) => {
      const cx = Math.floor(e.clientX / TILE);
      const cy = Math.floor(e.clientY / TILE);
      if (cx + ":" + cy === last) return;
      last = cx + ":" + cy;
      tile(layer, cx * TILE, cy * TILE);
    };
    document.addEventListener("pointermove", move, { passive: true });
    timedFx("floor", ms, () => { document.removeEventListener("pointermove", move); layer.remove(); });
    return true;
  }

  // The concert's dance floor: tiles light up across the bottom of the screen on every beat.
  function floorShow(ms, beatMs) {
    if (fx.has("floorshow")) return false;
    injectStyles();
    const layer = el("div", "mj-floor");
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
    const cols = Math.ceil(window.innerWidth / TILE) || 20;
    const rows = Math.ceil(window.innerHeight / TILE) || 12;
    const beat = setInterval(() => {
      for (let i = 0; i < 7; i++) tile(layer, Math.floor(rand(0, cols)) * TILE, Math.floor(rand(rows * 0.55, rows)) * TILE);
    }, beatMs);
    timedFx("floorshow", ms, () => { clearInterval(beat); layer.remove(); });
    return true;
  }

  // Thriller: night falls (a purple sky, a full moon and a few bats) and the buttons shuffle in step.
  function thrillerNight(ms = NIGHT_MS) {
    if (fx.has("night")) return false;
    injectStyles();
    const sky = el("div", "mj-sky");
    const moon = el("div", "mj-moon");
    const extra = [sky, moon];
    if (!reducedMotion()) {
      for (let i = 0; i < 3; i++) {
        const bat = el("div", "mj-bat");
        bat.innerHTML = BAT;
        bat.style.setProperty("--y", Math.round(rand(80, 260)) + "px");
        bat.style.setProperty("--d", rand(3.5, 6).toFixed(2) + "s");
        bat.style.setProperty("--dl", rand(0.5, Math.max(1, ms / 1000 - 6)).toFixed(2) + "s");
        extra.push(bat);
      }
    }
    extra.forEach((n) => { n.setAttribute("aria-hidden", "true"); n.style.setProperty("--ms", ms + "ms"); document.body.append(n); });
    root.classList.add("mj-night");
    timedFx("night", ms, () => { extra.forEach((n) => n.remove()); root.classList.remove("mj-night"); });
    return true;
  }

  // Man in the Mirror: the page flips left to right and back. (Fixed things such as Caro and pop-ups stay put.)
  function mirror(ms = MIRROR_MS) {
    if (fx.has("mirror") || reducedMotion()) return false;
    injectStyles();
    const targets = [...document.body.children].filter((n) => !/^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT)$/.test(n.tagName) &&
      !n.matches(OWN) && window.getComputedStyle(n).position !== "fixed");
    targets.forEach((n) => { n.style.setProperty("--mj-mirror", ms + "ms"); n.classList.add("mj-mirror"); });
    timedFx("mirror", ms + 100, () => targets.forEach((n) => n.classList.remove("mj-mirror")));
    return true;
  }

  // Black or White: the whole app goes black and white for a while.
  function blackAndWhite(ms = BW_MS) {
    if (fx.has("bw") || fx.has("gold")) return false;
    root.style.setProperty("--mj-ms", ms + "ms");
    injectStyles();
    root.classList.add("mj-bw");
    timedFx("bw", ms, () => root.classList.remove("mj-bw"));
    return true;
  }

  function toGlyphs(text) {
    return text.replace(/[a-z]/gi, (ch) => String.fromCodePoint(GLYPHS[ch.toLowerCase()]));
  }
  // The headings' letters become hieroglyphs. Returns what puts them back (unless the app has rewritten them since).
  function hieroglyphs() {
    const changed = [];
    [...document.querySelectorAll("h1, h2, h3")].slice(0, 60).forEach((h) => {
      if (h.closest(OWN)) return;
      const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!/[a-z]/i.test(n.nodeValue)) continue;
        const was = n.nodeValue;
        n.nodeValue = toGlyphs(was);
        changed.push([n, was, n.nodeValue]);
      }
    });
    return () => changed.forEach(([n, was, now]) => { if (n.nodeValue === now) n.nodeValue = was; });
  }

  // Remember the Time: the app turns gold, sand trickles down both sides and the headings turn into hieroglyphs.
  function goldenAge(ms = GOLD_MS) {
    if (fx.has("gold") || fx.has("bw")) return false;
    root.style.setProperty("--mj-ms", ms + "ms");
    injectStyles();
    root.classList.add("mj-gold");
    const sand = el("div", "mj-sand");
    sand.setAttribute("aria-hidden", "true");
    if (!reducedMotion()) {
      let html = "";
      for (let i = 0; i < 70; i++) {
        const side = i % 2 ? `right:${rand(0, 46).toFixed(0)}px` : `left:${rand(0, 46).toFixed(0)}px`;
        html += `<i style="${side};--s:${rand(2, 5).toFixed(1)}px;--d:${rand(2.4, 5).toFixed(2)}s;--dl:-${rand(0, 5).toFixed(2)}s"></i>`;
      }
      sand.innerHTML = html;
    }
    document.body.append(sand);
    const restore = hieroglyphs();
    timedFx("gold", ms, () => { root.classList.remove("mj-gold"); sand.remove(); restore(); });
    return true;
  }

  // Caro wears a pharaoh's headdress for a while.
  function pharaoh(ms = PHARAOH_MS) {
    const launch = document.getElementById("buddyLaunch");
    if (!launch || fx.has("pharaoh")) return false;
    injectStyles();
    const hat = el("span", "mj-nemes");
    hat.setAttribute("aria-hidden", "true");
    hat.innerHTML = NEMES;
    launch.append(hat);
    timedFx("pharaoh", ms, () => hat.remove());
    return true;
  }

  // The encore: soft snow under a winter sky.
  function snow(ms) {
    if (fx.has("snow")) return false;
    injectStyles();
    const sky = el("div", "mj-sky is-winter");
    sky.style.setProperty("--ms", ms + "ms");
    const layer = el("div", "mj-snow");
    [sky, layer].forEach((n) => n.setAttribute("aria-hidden", "true"));
    if (!reducedMotion()) {
      let html = "";
      for (let i = 0; i < 80; i++) {
        html += `<i style="left:${rand(0, 100).toFixed(1)}%;--s:${rand(3, 8).toFixed(1)}px;--d:${rand(5, 10).toFixed(2)}s;` +
          `--dl:-${rand(0, 10).toFixed(2)}s;--dx:${Math.round(rand(-60, 60))}px"></i>`;
      }
      layer.innerHTML = html;
    }
    document.body.append(sky, layer);
    timedFx("snow", ms, () => { sky.remove(); layer.remove(); });
    return true;
  }

  // Each song's own gag, once per computer.
  const GAGS = {
    dontstop: () => popDancer(),
    billiejean: () => { lightFloor(); pop({ song: SONG.billiejean, text: "The floor lights up wherever your mouse goes, for a minute. Try it." }); },
    startin: () => popStartin(),
    thriller: () => { thrillerNight(); pop({ song: SONG.thriller }); },
    bad: () => popBad(),
    mirror: () => { mirror(); setTimeout(() => pop({ song: SONG.mirror, text: "Sorry about that. It was the mirror." }), MIRROR_MS + 300); },
    smooth: () => popScan(),
    bw: () => { blackAndWhite(); popMorph(); },
    rtt: () => { goldenAge(); pharaoh(); pop({ song: SONG.rtt, text: "Welcome to the palace. Everything is gold for a minute." }); },
  };

  /* ---------- downloads ---------- */

  // Draws a picture and downloads it as a PNG. False when the browser can't draw.
  function savePicture(w, h, draw, filename) {
    const c = el("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext ? c.getContext("2d") : null;
    if (!g) {
      if (typeof showToast === "function") showToast("Sorry, this browser can't make the picture.", true);
      return false;
    }
    draw(g, w, h);
    const save = (url) => {
      const a = el("a");
      a.href = url;
      a.download = filename;
      document.body.append(a);
      a.click();
      a.remove();
    };
    if (c.toBlob && window.URL && URL.createObjectURL) {
      c.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        save(url);
        setTimeout(() => URL.revokeObjectURL(url), MIN);
      }, "image/png");
    } else {
      save(c.toDataURL("image/png"));
    }
    return true;
  }
  // A dark, gold-edged background with a scatter of sequins.
  function sequinBack(g, w, h) {
    g.fillStyle = "#0b0b0d";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(212,175,55,${(Math.random() * 0.5 + 0.1).toFixed(2)})`;
      g.beginPath();
      g.arc(Math.random() * w, Math.random() * h, Math.random() * 2.2 + 0.4, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "#d4af37";
    g.lineWidth = 6;
    g.strokeRect(28, 28, w - 56, h - 56);
    g.lineWidth = 2;
    g.strokeRect(44, 44, w - 88, h - 88);
    g.textAlign = "center";
  }
  function fitText(g, text, max, size, style) {
    let s = size;
    g.font = `${style} ${s}px Georgia, serif`;
    while (s > 24 && g.measureText(text).width > max) { s -= 4; g.font = `${style} ${s}px Georgia, serif`; }
  }
  function saveCertificate(name) {
    return savePicture(1200, 800, (g, w, h) => {
      sequinBack(g, w, h);
      g.fillStyle = "#d4af37";
      g.font = "600 26px Georgia, serif";
      g.fillText("THE LAST SHIFT TOUR  \u00B7  AWARD", w / 2, 130);
      g.fillStyle = "#f5d76e";
      g.font = "bold 96px Georgia, serif";
      g.fillText("CERTIFIED BAD", w / 2, 250);
      g.fillStyle = "#f4f1ea";
      g.font = "italic 30px Georgia, serif";
      g.fillText("This certifies that", w / 2, 330);
      fitText(g, name, w - 220, 64, "bold");
      g.fillText(name, w / 2, 420);
      g.font = "32px Georgia, serif";
      g.fillText("is officially, undeniably Bad.", w / 2, 490);
      g.fillStyle = "#bbbbbb";
      g.font = "italic 24px Georgia, serif";
      g.fillText("The good kind.", w / 2, 536);
      g.fillStyle = "#d4af37";
      g.font = "22px Georgia, serif";
      g.fillText("23 December 2026", w / 2 - 250, 680);
      g.fillText("Caro, Head of Bad Things", w / 2 + 250, 680);
      g.fillRect(w / 2 - 380, 645, 260, 2);
      g.fillRect(w / 2 + 120, 645, 260, 2);
    }, "certified-bad.png");
  }
  function saveTicket(name) {
    return savePicture(1200, 480, (g, w, h) => {
      sequinBack(g, w, h);
      g.setLineDash([10, 8]);
      g.beginPath();
      g.moveTo(w - 200, 44);
      g.lineTo(w - 200, h - 44);
      g.stroke();
      g.setLineDash([]);
      const mid = (w - 200) / 2;
      g.fillStyle = "#d4af37";
      g.font = "600 22px Georgia, serif";
      g.fillText("DME DESK PRESENTS", mid, 110);
      g.fillStyle = "#f5d76e";
      g.font = "bold 70px Georgia, serif";
      g.fillText("THE LAST SHIFT TOUR", mid, 190);
      g.fillStyle = "#f4f1ea";
      g.font = "italic 26px Georgia, serif";
      g.fillText("Admit one", mid, 240);
      fitText(g, name, w - 360, 52, "bold");
      g.fillText(name, mid, 300);
      g.font = "22px Georgia, serif";
      g.fillStyle = "#cccccc";
      g.fillText("23 December 2026  \u00B7  8:50 PM  \u00B7  One night only", mid, 345);
      g.fillStyle = "#d4af37";
      g.fillText("Section: Sales floor     Row: Desk     Seat: Yours", mid, 395);
      g.save();
      g.translate(w - 100, h / 2);
      g.rotate(-Math.PI / 2);
      g.fillStyle = "#f5d76e";
      g.font = "bold 34px Georgia, serif";
      g.fillText("ADMIT ONE", 0, 12);
      g.restore();
    }, "last-shift-tour-ticket.png");
  }

  /* ---------- concert music ---------- */

  // Five short original pieces (not his songs, and none of their tunes), one for each act, played by the browser's
  // own synthesiser: no sound file. About 100 seconds at a modest volume. It does not start while call mode is open
  // or within 10 minutes of clicking a phone number (as Caro does), and it stops when call mode opens, the tab is
  // hidden, Escape is pressed, the ticket closes or "Stop the music" is clicked.
  const MUSIC_VOLUME = 0.18;
  const PHONE_QUIET_MS = 10 * MIN;
  let phoneUntil = 0;
  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest('a[href^="tel:"]')) phoneUntil = Date.now() + PHONE_QUIET_MS;
  }, true);
  const onCall = () => root.classList.contains("call-open") || Date.now() < phoneUntil;
  const canPlay = () => !!(window.AudioContext || window.webkitAudioContext);

  function hz(name) {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
    return 440 * Math.pow(2, (semis + (Number(m[3]) + 1) * 12 - 69) / 12);
  }
  const up = (note, semis) => (typeof note === "number" ? note : hz(note)) * Math.pow(2, semis / 12);
  // Calls fn(time, step) for every step of a 16-step pattern that isn't ".". swing delays the off-beat steps.
  function hits(pattern, bt, st, fn, swing = 0) {
    for (let i = 0; i < pattern.length; i++) if (pattern[i] !== ".") fn(bt + i * st + (i % 2 ? swing * st : 0), i);
  }

  // The instruments.
  function makeSynth(ctx, master) {
    const noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate);
    const samples = noiseBuf.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    let drive = null; // a fuzz for the rock guitar
    if (ctx.createWaveShaper) {
      drive = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < curve.length; i++) { const x = i / 512 - 1; curve[i] = (9 * x) / (1 + 8 * Math.abs(x)); }
      drive.curve = curve;
      const tame = ctx.createBiquadFilter();
      tame.type = "lowpass";
      tame.frequency.setValueAtTime(2600, 0);
      drive.connect(tame);
      tame.connect(master);
    }
    const tone = (type, note, at, dur, level, o = {}) => {
      const f = typeof note === "number" ? note : hz(note);
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, at);
      if (o.glide) osc.frequency.exponentialRampToValueAtTime(typeof o.glide === "number" ? o.glide : hz(o.glide), at + dur);
      let last = osc;
      if (o.cutoff) {
        const filter = ctx.createBiquadFilter();
        filter.type = o.band ? "bandpass" : "lowpass";
        filter.frequency.setValueAtTime(o.cutoff, at);
        filter.Q.setValueAtTime(o.q || (o.band ? 1.6 : 0.7), at);
        last.connect(filter);
        last = filter;
      }
      last.connect(amp);
      amp.connect(o.dist && drive ? drive : master);
      amp.gain.setValueAtTime(0.0001, at);
      if (o.pluck) {
        amp.gain.exponentialRampToValueAtTime(level, at + 0.005);
        amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      } else {
        const a = Math.min(o.attack || 0.02, dur / 2);
        const r = Math.min(o.release || 0.06, dur / 2);
        amp.gain.linearRampToValueAtTime(level, at + a);
        amp.gain.setValueAtTime(level, at + Math.max(a, dur - r));
        amp.gain.linearRampToValueAtTime(0.0001, at + dur);
      }
      if (o.vibrato) {
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        lfo.frequency.setValueAtTime(o.vibrato[0], at);
        depth.gain.setValueAtTime(o.vibrato[1], at);
        lfo.connect(depth);
        depth.connect(osc.frequency);
        lfo.start(at);
        lfo.stop(at + dur + 0.05);
      }
      osc.start(at);
      osc.stop(at + dur + 0.05);
    };
    const noise = (at, dur, level, type, freq, q = 0.7) => {
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const amp = ctx.createGain();
      src.buffer = noiseBuf;
      filter.type = type;
      filter.frequency.setValueAtTime(freq, at);
      filter.Q.setValueAtTime(q, at);
      amp.gain.setValueAtTime(level, at);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      src.connect(filter);
      filter.connect(amp);
      amp.connect(master);
      src.start(at);
      src.stop(at + dur + 0.02);
    };
    return {
      tone,
      kick(at, level = 0.8) {
        const osc = ctx.createOscillator();
        const amp = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(150, at);
        osc.frequency.exponentialRampToValueAtTime(45, at + 0.12);
        amp.gain.setValueAtTime(level, at);
        amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
        osc.connect(amp);
        amp.connect(master);
        osc.start(at);
        osc.stop(at + 0.35);
      },
      snare(at, level = 0.3) { noise(at, 0.16, level, "bandpass", 1900); tone("triangle", 190, at, 0.09, level * 0.6, { pluck: true }); },
      hat(at, level = 0.08, long = false) { noise(at, long ? 0.22 : 0.04, level, "highpass", 7500); },
      clap(at, level = 0.25) { [0, 0.012, 0.024].forEach((d) => noise(at + d, 0.06, level, "bandpass", 1300, 1.2)); },
      snap(at, level = 0.2) { noise(at, 0.035, level, "bandpass", 2600, 3); },
      crash(at, level = 0.14) { noise(at, 1.4, level, "highpass", 5000); },
    };
  }

  // Act 1, a spooky minor groove: a howl, an organ, a walking bass and a wobbly theremin.
  function musThriller(s, t, beat) {
    const st = beat / 4;
    const BARS = ["Dm", "Dm", "Bb", "A", "Dm", "Dm", "Gm", "A"];
    const CHORD = { Dm: ["D3", "F3", "A3"], Bb: ["Bb2", "D3", "F3"], A: ["A2", "C#3", "E3"], Gm: ["G2", "Bb2", "D3"] };
    const ROOT = { Dm: "D2", Bb: "Bb1", A: "A1", Gm: "G1" };
    const RIFF = [[0, 0], [3, 0], [4, 12], [6, 3], [8, 0], [11, 7], [12, 10], [14, 12]];
    const LEAD = [null, [["A4", 2], ["G4", 1], ["F4", 1]], null, [["E4", 2], ["C#5", 2]], [["D5", 1], ["C5", 1], ["A4", 2]],
      [["F4", 2], ["A4", 2]], [["Bb4", 2], ["A4", 1], ["G4", 1]], [["A4", 3]]];
    s.tone("sine", 380, t + 0.05, 2.2, 0.12, { glide: 820, vibrato: [5, 14], attack: 0.4, release: 0.8 }); // a wolf howls
    BARS.forEach((c, b) => {
      const bt = t + b * 4 * beat;
      CHORD[c].forEach((n) => s.tone("square", n, bt, 4 * beat, 0.03, { cutoff: 800, attack: 0.1, release: 0.25 }));
      RIFF.forEach(([i, semi]) => s.tone("sawtooth", up(ROOT[c], semi), bt + i * st, st * 1.6, 0.3, { cutoff: 520, pluck: true }));
      hits("x...x...x...x...", bt, st, (at) => s.kick(at, 0.7));
      hits("....x.......x...", bt, st, (at) => s.snare(at, 0.26));
      hits("..x...x...x...x.", bt, st, (at) => s.hat(at, 0.07));
      let lt = bt;
      (LEAD[b] || []).forEach(([n, beats]) => {
        s.tone("sine", n, lt, beats * beat * 0.95, 0.15, { vibrato: [6, 8], attack: 0.08, release: 0.2 });
        lt += beats * beat;
      });
    });
  }

  // Act 2, a tight 80s dance groove: syncopated bass, short chord stabs, finger snaps and a little bell tune.
  function musGroove(s, t, beat) {
    const st = beat / 4;
    const BARS = ["Am7", "Am7", "Dm7", "Em7", "Am7", "Am7", "Dm7", "Em7"];
    const CHORD = { Am7: ["A3", "C4", "E4", "G4"], Dm7: ["D3", "F3", "A3", "C4"], Em7: ["E3", "G3", "B3", "D4"] };
    const ROOT = { Am7: "A1", Dm7: "D2", Em7: "E2" };
    const BASS = [[0, 0, 2], [2, 12, 1], [4, 7, 2], [7, 10, 1], [8, 0, 2], [10, 3, 1], [11, 5, 2], [14, 7, 1]];
    const BELL = [["E5", 1], ["D5", 1], ["C5", 1], ["A4", 1], ["G4", 1], ["A4", 1], ["C5", 2]]; // in eighths
    BARS.forEach((c, b) => {
      const bt = t + b * 4 * beat;
      BASS.forEach(([i, semi, len]) => s.tone("sawtooth", up(ROOT[c], semi), bt + i * st, st * len * 0.95, 0.32, { cutoff: 650, pluck: true }));
      [2, 10].forEach((i) => CHORD[c].forEach((n) => s.tone("square", n, bt + i * st, 0.14, 0.035, { cutoff: 2200, pluck: true })));
      hits("x.....x...x.....", bt, st, (at) => s.kick(at, 0.75));
      hits("....x.......x...", bt, st, (at) => { s.snare(at, 0.22); s.snap(at, 0.2); });
      hits("xxxxxxxxxxxxxxxx", bt, st, (at, i) => s.hat(at, i % 2 ? 0.035 : 0.07));
      if (b % 2 === 1) {
        let lt = bt;
        BELL.forEach(([n, eighths]) => {
          s.tone("triangle", n, lt, eighths * beat * 0.45, 0.12, { pluck: true });
          s.tone("sine", up(n, 12), lt, eighths * beat * 0.3, 0.04, { pluck: true });
          lt += (eighths * beat) / 2;
        });
      }
    });
  }

  // Act 3, a fuzzy rock riff in power chords.
  function musRock(s, t, beat) {
    const st = beat / 4;
    const RIFF_A = [[0, "E2"], [3, "E2"], [6, "G2"], [8, "A2"], [11, "A2"], [14, "B2"]];
    const RIFF_B = [[0, "A2"], [3, "A2"], [6, "C3"], [8, "D3"], [11, "D3"], [14, "E3"]];
    for (let b = 0; b < 8; b++) {
      const bt = t + b * 4 * beat;
      const riff = b === 7 ? [[0, "E2"]] : b < 4 ? RIFF_A : RIFF_B;
      riff.forEach(([i, note]) => {
        const len = b === 7 ? 4 * beat : st * 2.6;
        [0, 7, 12].forEach((semi) => {
          s.tone("sawtooth", up(note, semi + 12), bt + i * st, len, 0.05, { dist: true });
          s.tone("sawtooth", up(note, semi + 12.08), bt + i * st, len, 0.05, { dist: true });
        });
        s.tone("sawtooth", note, bt + i * st, len * 0.9, 0.3, { cutoff: 450, pluck: b !== 7 });
      });
      if (b === 0 || b === 4 || b === 7) s.crash(bt);
      if (b === 7) { s.kick(bt, 0.8); continue; }
      hits("x.....x.x.......", bt, st, (at) => s.kick(at, 0.8));
      hits(b === 6 ? "....x.......xxxx" : "....x.......x...", bt, st, (at) => s.snare(at, 0.3));
      hits("x.x.x.x.x.x.x.x.", bt, st, (at) => s.hat(at, 0.07));
    }
  }

  // Act 4, a swung groove with an Egyptian-sounding scale and a plucked, kanun-like lead.
  function musPalace(s, t, beat) {
    const st = beat / 4;
    const swing = 0.33;
    const BARS = ["E", "F", "E", "Dm", "E", "F", "E", "Dm"];
    const CHORD = { E: ["E3", "G#3", "B3"], F: ["F3", "A3", "C4"], Dm: ["D3", "F3", "A3"] };
    const ROOT = { E: "E2", F: "F2", Dm: "D2" };
    const BASS = [[0, 0], [6, 0], [10, 12], [12, 0], [14, -2]];
    const RUN = ["E5", "F5", "G#5", "A5", "B5", "A5", "G#5", "F5", "E5"];
    const LONG = { 0: [["B4", 2], ["G#4", 2]], 2: [["C5", 2], ["B4", 2]], 4: [["B4", 2], ["G#4", 2]], 6: [["D5", 1], ["C5", 1], ["B4", 2]] };
    const pluck = (n, at, len) => { s.tone("triangle", n, at, len, 0.14, { pluck: true }); s.tone("sine", up(n, 12), at, len * 0.6, 0.04, { pluck: true }); };
    BARS.forEach((c, b) => {
      const bt = t + b * 4 * beat;
      CHORD[c].forEach((n) => s.tone("sawtooth", n, bt, 4 * beat, 0.025, { cutoff: 1100, attack: 0.15, release: 0.3 }));
      BASS.forEach(([i, semi]) => s.tone("sawtooth", up(ROOT[c], semi), bt + i * st + (i % 2 ? swing * st : 0), st * 1.8, 0.3, { cutoff: 600, pluck: true }));
      hits("x......x..x.....", bt, st, (at) => s.kick(at, 0.75), swing);
      hits("....x.......x...", bt, st, (at, i) => { s.snare(at, 0.24); if (i === 12) s.clap(at, 0.2); }, swing);
      hits("xxxxxxxxxxxxxxxx", bt, st, (at, i) => s.hat(at, i % 2 ? 0.03 : 0.06), swing);
      if (b % 2 === 1) RUN.forEach((n, i) => pluck(n, bt + i * st + (i % 2 ? swing * st : 0), i === RUN.length - 1 ? st * 6 : st * 1.4));
      else {
        let lt = bt;
        LONG[b].forEach(([n, beats]) => { s.tone("sine", n, lt, beats * beat * 0.95, 0.12, { vibrato: [5.5, 6], attack: 0.05, release: 0.2 }); pluck(n, lt, beat); lt += beats * beat; });
      }
    });
  }

  // The encore, a gentle ballad: warm chords and bells, then a last, long chord.
  function musEncore(s, t, beat) {
    const BARS = ["C", "G/B", "Am", "F", "C", "G/B", "F", "G"];
    const CHORD = { C: ["C4", "E4", "G4"], "G/B": ["B3", "D4", "G4"], Am: ["A3", "C4", "E4"], F: ["F3", "A3", "C4"], G: ["G3", "B3", "D4"] };
    const ROOT = { C: "C2", "G/B": "B1", Am: "A1", F: "F1", G: "G1" };
    const MELODY = [[["E5", 1], ["G5", 1], ["A5", 1], ["G5", 1]], [["D5", 2], ["B4", 2]], [["C5", 1], ["E5", 1], ["A5", 2]], [["F5", 1], ["E5", 1], ["C5", 2]],
      [["E5", 1], ["G5", 1], ["C6", 2]], [["B5", 1], ["A5", 1], ["G5", 2]], [["A5", 1], ["G5", 1], ["F5", 1], ["E5", 1]], [["D5", 2], ["B4", 2]]];
    BARS.forEach((c, b) => {
      const bt = t + b * 4 * beat;
      CHORD[c].forEach((n) => {
        s.tone("triangle", n, bt, 4 * beat, 0.05, { attack: 0.5, release: 0.8 });
        s.tone("sine", up(n, -12), bt, 4 * beat, 0.03, { attack: 0.5, release: 0.8 });
      });
      s.tone("sine", ROOT[c], bt, 4 * beat, 0.2, { attack: 0.05, release: 0.6 });
      s.kick(bt, 0.3);
      let lt = bt;
      MELODY[b].forEach(([n, beats]) => {
        s.tone("sine", n, lt, beats * beat * 1.6, 0.13, { pluck: true });
        s.tone("sine", up(n, 12), lt, beats * beat * 0.5, 0.03, { pluck: true });
        lt += beats * beat;
      });
    });
    const end = t + BARS.length * 4 * beat;
    ["C3", "G3", "C4", "E4", "G4", "C5"].forEach((n) => s.tone("triangle", n, end, 3.2, 0.05, { attack: 0.03, release: 2.4 }));
    s.tone("sine", "C6", end, 2.5, 0.08, { pluck: true });
  }

  const ACTS = [
    { id: "thriller", banner: "Act 1 \u00B7 Thriller", bpm: 112, bars: 8, play: musThriller },
    { id: "billiejean", banner: "Act 2 \u00B7 Billie Jean", bpm: 116, bars: 8, play: musGroove },
    { id: "bw", banner: "Act 3 \u00B7 Black or White", bpm: 116, bars: 8, play: musRock },
    { id: "rtt", banner: "Act 4 \u00B7 Remember the Time", bpm: 96, bars: 8, play: musPalace },
    { id: "heal", banner: "Encore \u00B7 Heal the World", bpm: 76, bars: 8, play: musEncore },
  ];
  const actMs = (a) => (a.bars * 4 * 60000) / a.bpm;
  const ENDING_S = 3.4; // the encore's last chord

  // Starts the concert music, delay seconds from now; returns its handle, or null when there is no sound to play
  // (no audio support, a call). force: someone clicked "Play the music again", so a call does not hold it back.
  function playConcert(force = false, delay = 0.15) {
    if (tune) return tune;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx || (!force && onCall())) return null;
    let ctx;
    try { ctx = new Ctx(); } catch { return null; }
    const t0 = ctx.currentTime + delay;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, t0);
    master.gain.linearRampToValueAtTime(MUSIC_VOLUME, t0 + 0.3);
    master.connect(ctx.destination);
    const s = makeSynth(ctx, master);
    const starts = [];
    let t = t0;
    ACTS.forEach((a) => { starts.push(t); t += (a.bars * 4 * 60) / a.bpm; });
    const length = t + ENDING_S - ctx.currentTime;
    // Each act's notes are made a couple of seconds before it starts (by the music's own clock, which waits while
    // the browser holds the sound back), rather than all at once.
    let fed = 0;
    const feed = () => {
      while (fed < ACTS.length && starts[fed] < ctx.currentTime + 2) {
        ACTS[fed].play(s, starts[fed], 60 / ACTS[fed].bpm);
        fed += 1;
      }
    };

    let stopped = false;
    let endTimer = 0;
    const armEnd = () => { if (!endTimer && !stopped && ctx.state === "running") endTimer = setTimeout(() => handle.stop(), (length + 0.3) * 1000); };
    const watch = setInterval(() => {
      if (root.classList.contains("call-open") || document.hidden) handle.stop();
      else feed();
    }, 500);
    const handle = {
      stop() {
        if (stopped) return;
        stopped = true;
        clearInterval(watch);
        clearTimeout(endTimer);
        if (tune === handle) tune = null;
        if (ticketRefresh) ticketRefresh();
        try {
          const now = ctx.currentTime;
          master.gain.cancelScheduledValues(now);
          master.gain.setValueAtTime(master.gain.value, now);
          master.gain.linearRampToValueAtTime(0, now + 0.3);
        } catch { /* it closes anyway */ }
        setTimeout(() => { try { Promise.resolve(ctx.close()).catch(() => {}); } catch { /* already closed */ } }, 400);
      },
      blocked: () => ctx.state !== "running", // the browser plays sound only after a click on the page
      play() { try { Promise.resolve(ctx.resume()).then(() => { armEnd(); if (ticketRefresh) ticketRefresh(); }, () => {}); } catch { /* still held back */ } },
      length,
    };
    ctx.onstatechange = () => { armEnd(); if (ticketRefresh) ticketRefresh(); };
    feed();
    tune = handle;
    if (ctx.state !== "running") handle.play();
    armEnd();
    return handle;
  }

  /* ---------- the finale: a concert ---------- */

  function cairoNow() {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
        .formatToParts(new Date(Date.now()));
      const get = (t) => (parts.find((p) => p.type === t) || {}).value || "";
      return { day: `${get("year")}-${get("month")}-${get("day")}`, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
    } catch {
      return { day: "", minutes: 0 };
    }
  }
  const finaleDue = () => { const now = cairoNow(); return now.day === FINALE_DAY && now.minutes >= FINALE_FROM; };
  function slotNow() {
    const m = cairoNow().minutes;
    let song = SONGS[0];
    SONGS.forEach((s) => { if (m >= s.from) song = s; });
    return song;
  }

  // The crowd along the bottom of the screen: heads, shoulders and the odd raised arm.
  function crowdSvg() {
    let svg = '<svg viewBox="0 0 1200 100" preserveAspectRatio="xMidYMax slice" aria-hidden="true">';
    for (let i = 0; i < 34; i++) {
      const x = Math.round(i * 36 + rand(-6, 6));
      const h = Math.round(rand(0, 14));
      svg += `<g style="animation-delay:-${rand(0, 0.5).toFixed(2)}s"><circle cx="${x}" cy="${44 + h}" r="13"/>` +
        `<path d="M${x - 24} 100Q${x - 22} ${62 + h} ${x} ${60 + h}Q${x + 22} ${62 + h} ${x + 24} 100z"/>` +
        (Math.random() < 0.45 ? `<path d="M${x + 14} ${70 + h}L${x + 30} ${22 + h}" stroke="#060608" stroke-width="7" stroke-linecap="round"/>` : "") + "</g>";
    }
    return svg + "</svg>";
  }
  const LIGHTS = [["8%", "rgba(255,248,214,.4)", "2.6s"], ["30%", "rgba(255,170,230,.32)", "3.2s"], ["52%", "rgba(170,210,255,.32)", "2.2s"], ["74%", "rgba(255,248,214,.4)", "3.6s"]]
    .map(([x, c, t]) => `<i style="--x:${x};--c:${c};--t:${t}"></i>`).join("");

  // Curtains open, a crowd bobs along the bottom and stage lights sweep, then the acts, each to its own music, the
  // encore and the ticket. Escape, "Leave the concert", call mode or the switch end it early ("Leave" still gives the
  // ticket). For real (not a ?mj=finale preview) it is remembered on this computer and everything stops.
  function finale(preview = false) {
    if (!preview) {
      finished = true;
      try { localStorage.setItem(FINALE_KEY, "done"); } catch { /* shown again after a reload, at worst */ }
      [popTimer, gagTimer, tickTimer].forEach(clearTimeout);
    }
    injectStyles();
    endShow(true);
    [...open].forEach(closeWin);
    stopFx();
    if (tune) tune.stop(); // a preview's music, say: the concert has its own
    const stage = el("div", "mj-stage");
    stage.setAttribute("aria-hidden", "true");
    stage.innerHTML = `<div class="mj-lights">${LIGHTS}</div><div class="mj-curtain is-left"></div><div class="mj-curtain is-right"></div>` +
      '<div class="mj-marquee">THE LAST SHIFT TOUR<small>One night only, at DME Desk</small></div><div class="mj-banner"></div>';
    const crowd = el("div", "mj-crowd");
    crowd.setAttribute("aria-hidden", "true");
    crowd.innerHTML = crowdSvg();
    const exit = el("button", "mj-leave");
    exit.type = "button";
    exit.textContent = "Leave the concert";
    document.body.append(stage, crowd, exit);
    const c = { timers: [], stage, crowd, exit, banner: stage.querySelector(".mj-banner"), wins: [], watch: 0 };
    concert = c;
    exit.addEventListener("click", () => { endShow(true); popTicket(); });
    c.watch = setInterval(() => { if (root.classList.contains("call-open") || switchedOff()) endShow(true); }, 500);
    playConcert(false, INTRO_MS / 1000);
    const at = (ms, fn) => c.timers.push(setTimeout(() => { if (concert === c) fn(); }, ms));
    at(INTRO_MS, () => stage.classList.add("is-open"));
    let t = INTRO_MS;
    ACTS.forEach((act) => {
      const len = actMs(act);
      at(t, () => runAct(c, act, len, at));
      t += len;
    });
    at(t + 600, () => { endShow(false); popTicket(); });
  }

  function runAct(c, act, len, at) {
    c.wins.forEach((w) => { if (w.isConnected) closeWin(w); });
    c.wins = [];
    c.banner.textContent = act.banner;
    c.banner.classList.add("is-on");
    const keep = (w) => { if (w) c.wins.push(w); };
    const song = SONG[act.id];
    const edge = Math.round(window.innerWidth * 0.05) + 24; // clear of the curtains' edges
    const side = (i) => ({ x: i ? window.innerWidth - WIDTH - edge : edge, y: 130 + i * 30 });
    if (act.id === "thriller") thrillerNight(len);
    else if (act.id === "billiejean") { floorShow(len, 60000 / act.bpm); lightFloor(len); }
    else if (act.id === "bw") { blackAndWhite(Math.min(len, 6000)); keep(popMorph({ big: true, all: true })); }
    else if (act.id === "rtt") { goldenAge(len); pharaoh(len); }
    else if (act.id === "heal") { snow(len + ENDING_S * 1000); keep(popEncore()); caroBye(); }
    if (act.id !== "bw" && act.id !== "heal") {
      keep(pop({ song, ...side(0) }));
      at(len / 2, () => keep(pop({ song, ...side(1) })));
    }
  }

  function caroBye() {
    const buddy = window.dmeBuddy;
    if (!buddy || typeof buddy.say !== "function") return;
    try {
      buddy.say({ key: "mj-finale", kind: "event", pose: "party", title: "That's the show!", text: "Thanks for coming to the Last Shift Tour. Happy holidays, everyone!", confetti: true });
    } catch { /* the encore says it too */ }
  }

  // Ends the concert's stage and effects. stopMusic: also the music (not when the show simply ends, so the last
  // chord rings out under the ticket).
  function endShow(stopMusic) {
    const c = concert;
    if (!c) return;
    concert = null;
    c.timers.forEach(clearTimeout);
    clearInterval(c.watch);
    c.wins.forEach((w) => { if (w.isConnected) closeWin(w); });
    stopFx();
    c.exit.remove();
    c.crowd.remove();
    c.stage.classList.add("is-gone");
    setTimeout(() => c.stage.remove(), 1500);
    if (stopMusic && tune) tune.stop();
  }

  // The ticket, made out to whoever is signed in, with a button to download it; then the team picture joins it.
  function popTicket() {
    const name = agentName();
    const win = makeWindow("is-ticket");
    if (!win) return null;
    setTitle(win, "THE LAST SHIFT TOUR");
    const body = win.querySelector(".mj-body");
    body.innerHTML = '<div class="mj-ticket"><div class="mj-ticket-main"><small>DME Desk presents</small><b>THE LAST SHIFT TOUR</b>' +
      "<span>Admit one</span><strong></strong><em>23 December 2026 \u00B7 8:50 PM \u00B7 One night only</em>" +
      '<div class="mj-ticket-row"><span>Section<b>Sales floor</b></span><span>Row<b>Desk</b></span><span>Seat<b>Yours</b></span></div></div>' +
      '<div class="mj-ticket-stub">ADMIT ONE</div></div><p class="mj-setlist"></p>';
    body.querySelector(".mj-ticket strong").textContent = name;
    body.querySelector(".mj-setlist").textContent = "Setlist: " + ACTS.map((a) => SONG[a.id].title).join(" \u00B7 ");
    const buttons = () => {
      const music = canPlay() ? [tune && !tune.blocked() ? "Stop the music" : "Play the music again"] : [];
      setButtons(win, ["Download ticket"].concat(music, ["Goodnight"]));
    };
    ticketRefresh = buttons;
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const label = b.dataset.mjButton;
      if (label === "Download ticket") saveTicket(name);
      else if (label === "Stop the music") { if (tune) tune.stop(); buttons(); }
      else if (label === "Play the music again") { if (tune) tune.play(); else playConcert(true); buttons(); }
      else closeWin(win); // the X or "Goodnight"
    });
    onClose.set(win, () => {
      if (ticketRefresh === buttons) ticketRefresh = null;
      if (tune) tune.stop();
    });
    buttons();
    show(win, 0, 0);
    center(win);
    setTimeout(() => {
      if (!win.isConnected) return;
      const fig = el("figure", "mj-team");
      fig.innerHTML = '<img alt="The team" draggable="false"><a class="mj-dl" download="dme-desk-team.webp">Download the team picture</a>';
      fig.querySelector("img").src = TEAM_PIC;
      fig.querySelector(".mj-dl").href = TEAM_PIC;
      body.append(fig);
      center(win);
    }, TEAM_AFTER);
    return win;
  }

  /* ---------- timing ---------- */

  function nowPlaying(song) {
    const buddy = window.dmeBuddy;
    if (!buddy || typeof buddy.say !== "function") return;
    try {
      buddy.say({ key: `mj-now-${song.id}`, kind: "event", pose: "wink", title: "Now playing", text: `${song.title}, from ${song.album} (${song.year}). ${song.tease}` });
    } catch { /* the pop-ups say it too */ }
  }

  const gagsDone = () => { try { return JSON.parse(localStorage.getItem(GAGS_KEY) || "[]"); } catch { return []; } };
  function markGag(id) {
    try { localStorage.setItem(GAGS_KEY, JSON.stringify(gagsDone().concat(id))); } catch { /* it may come again after a reload */ }
  }

  function planGag(song) {
    clearTimeout(gagTimer);
    if (gagsDone().includes(song.id)) return;
    gagTimer = setTimeout(() => gagTick(song), rand(GAG_AFTER[0], GAG_AFTER[1]));
  }
  function gagTick(song) {
    if (!live() || finished || slotNow() !== song || finaleDue()) return;
    if (busy()) {
      gagTimer = setTimeout(() => gagTick(song), RETRY);
      return;
    }
    markGag(song.id);
    GAGS[song.id]();
  }

  // Every half minute: the finale when it's time, otherwise the song for now (announced, with its gag planned).
  function tick() {
    if (!live() || finished) return;
    if (finaleDue()) {
      if (!away()) {
        finale(false);
        return;
      }
    } else {
      current = slotNow();
      if (current !== announced && !away()) {
        announced = current;
        nowPlaying(current);
        planGag(current);
      }
    }
    tickTimer = setTimeout(tick, TICK);
  }

  function schedulePop(range) {
    clearTimeout(popTimer);
    popTimer = setTimeout(popTick, rand(range[0], range[1]));
  }
  function popTick() {
    if (!live() || finished) return;
    if (busy() || finaleDue()) {
      popTimer = setTimeout(popTick, RETRY);
      return;
    }
    const song = current || slotNow();
    if (Math.random() < TRIO_CHANCE) trio(song);
    else pop({ song });
    schedulePop(GAP);
  }

  function startAll() {
    if (finished || !live()) return;
    current = slotNow();
    announced = null;
    clearTimeout(tickTimer);
    tickTimer = setTimeout(tick, FIRST_TICK);
    schedulePop(FIRST);
  }

  function clearAll() {
    [popTimer, gagTimer, tickTimer].forEach(clearTimeout);
    [...open].forEach(closeWin);
    endShow(true);
    stopFx();
    if (tune) tune.stop();
    fedora(false);
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (open.size) [...open].forEach(closeWin);
      endShow(true);
      stopFx();
      if (tune) tune.stop();
    } else {
      lastKey = Date.now();
    }
  }, true);

  // The memes switch in Caro's panel (shared with swamp week).
  document.addEventListener("change", (e) => {
    if (!e.target.matches || !e.target.matches("[data-swamp-toggle]")) return;
    const on = e.target.checked;
    if (!live()) { if (!on) clearAll(); return; } // the evening before, swamp.js owns the switch
    try { if (on) localStorage.removeItem(OFF_KEY); else localStorage.setItem(OFF_KEY, "off"); } catch { /* not remembered */ }
    if (on) startAll();
    else clearAll();
    if (typeof showToast === "function") showToast(on ? "MJ memes are back on" : "MJ memes are off");
  });

  if (live()) {
    window.dmeSwamp = {
      active: () => live(),
      enabled: () => !switchedOff(),
      label: "MJ memes",
      title: "The Michael Jackson pop-ups and effects, until the end of 23 December",
    };
  }

  // For trying it out: ?mj=<what>, see the top of this file.
  if (ask) {
    const previews = {
      pop: () => pop({ song: pick(SONGS) }),
      trio: () => trio(pick(SONGS)),
      heal: () => popEncore(),
      ticket: () => popTicket(),
      music: () => playConcert(),
      finale: () => finale(true),
    };
    setTimeout(() => {
      if (GAGS[ask]) GAGS[ask]();
      else if (/^pop-/.test(ask) && SONG[ask.slice(4)]) pop({ song: SONG[ask.slice(4)] });
      else (previews[ask] || previews.pop)();
    }, 1500);
  }

  if (live()) {
    try { if (!switchedOff() && localStorage.getItem(FEDORA_KEY) === FINALE_DAY) fedora(true); } catch { /* no hat */ }
    startAll();
  }
})();
