/* Swamp week: a harmless fake-virus prank that runs until the end of 22 December, by each person's own clock.
   - Pop-ups: every so often an old-style error window appears somewhere on the screen with a meme in it. Half the
     time a swarm of 4 to 7 appears at once. Some are a fake "Swamp Update" that creeps to 99% and fails. Some have a
     close button that runs away twice, some come back once when closed ("Nice try."). Every window closes with its X
     or a button, Escape closes them all, and they can be dragged by the title bar.
   - Looks: one picture in five is "deep-fried" (cranked colours); about one in twenty is a shiny golden
     "LEGENDARY OGRE".
   - Stickers: about 20 seconds after the page opens, then every few minutes, a meme sticker slaps onto the left or
     right edge of the screen, half off it. Clicking one peels it off. At most four at once.
   - Peekaboo, every 2 to 4 minutes: a face peeks up from the bottom and ducks when the mouse comes near.
   - Every few minutes, one of: an ogre walking along the bottom of the screen; a shower of onions and ogre heads;
     Caro turning green for a few minutes and saying so; or, rarely (at most once in 45 minutes), a huge Shrek face
     that drops its jaw while a little ogre pops out of its mouth and waves. A click or Escape sends him away.
   - Finale: on 22 December from 10:30 PM Cairo time (the third time: it ran from 10 and 10:15 PM), every
     character at once to an original swampy tune played by the browser (see "finale music"), then the credits,
     then the team-as-ogres picture to download, then it stops on that computer. The music never starts during a call, and
     the credits have a button to stop it.
   - Today only, the team picture on Home and Today shows the team as ogres.
   Nothing appears while call mode is open, while the tab is hidden or before sign-in, and pop-ups also wait while
   someone is typing. The walker, peekaboo and rain never take clicks. Nothing is sent or saved anywhere except the
   on/off switch and "finale seen", both kept on this device.
   Anyone can turn it all off with "Swamp memes" in Caro's panel (rendered by buddy.js from window.dmeSwamp).
   To see something straight away, add ?swamp= to the address with: 1, swarm, stubborn, runaway, update, shiny,
   fried, sticker, stickers, walker, peek, rain, caro, big, music or finale.
   From 23 December it does nothing: the Shrek set ends with the finale. When convenient, delete this file, its
   <script> line in index.html, the switch in buddy.js and docs/swamp/.
   Loaded after app.js and buddy.js; uses getSession(), showToast() and window.dmeBuddy.say(). */
(function () {
  "use strict";

  const ENDS = new Date(2026, 11, 23).getTime(); // midnight at the end of 22 December, local time
  const over = () => Date.now() >= ENDS;
  if (over()) return;
  // Someone trying out the Michael Jackson day (mj.js, ?mj=): keep the swamp, and its finale, out of the way.
  if (new URLSearchParams(window.location.search).has("mj")) return;

  const PHOTOS = [
    "swamp/shrek-squish.webp",
    "swamp/shrek-grin.jpg",
    "swamp/shrek-bliss.jpg",
    "swamp/wazowski.jpg",
    "swamp/shrekowski.jpg",
    "swamp/mustache.jpg",
    "swamp/will-ogre.jpg",
    "swamp/side-eye.jpg",
    "swamp/angry-ogre.jpg",
  ];
  const CUTOUTS = ["swamp/shrek-stand.png", "swamp/shrekowski-wave.png"]; // transparent background
  const POP_PICS = PHOTOS.concat(CUTOUTS);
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
  const SHINY_LINES = [
    "You found a legendary golden ogre. Only about 1 in 20 are this shiny.",
    "LEGENDARY OGRE spotted. Make a wish. It will be about onions.",
  ];
  const BUTTONS = [["OK", "Also OK"], ["Remove ogre", "Keep ogre"], ["Fine", "Whatever"], ["Close", "Close harder"]];
  const NOPE = ["Nice try.", "The ogre has multiplied.", "You can't close a swamp."];
  const CARO_LINES = [
    "I don't feel so good. I feel... green.",
    "Who put an onion in my coffee?",
    "Is it just me, or is everything a bit swampy today?",
    "I've been ogre-taken. Send help. Or onions.",
  ];
  const CREDITS = [
    ["b", "Swamp week is over"], ["", "Thanks for surviving."], ["", "The ogres have left the building."],
    ["b", "Starring"], ["", "Shrek"], ["", "Shrekowski"], ["", "Wazowski (against his will)"], ["", "The legendary golden ogre"],
    ["", "Big Shrek and the little ogre inside"], ["", "Caro (a bit green)"], ["", "Several onions"],
    ["b", "Music"], ["", "The Swamp Hoedown (made up for today)"],
    ["b", "Special thanks"], ["", "Everyone who pressed F5"], ["", "Everyone who clicked Keep ogre"],
    ["b", "Happy holidays from the swamp"],
  ];
  // A red onion, drawn here (no picture to load).
  const ONION = '<svg viewBox="0 0 40 48" width="100%" height="100%" aria-hidden="true">' +
    '<path d="M20 4c1.5 5 .5 7 3 9.5C31 17 36 23 36 31c0 9.5-7.2 15-16 15S4 40.5 4 31c0-8 5-14 13-17.5C19.5 11 18.5 9 20 4z" fill="#a8549a" stroke="#6b2a63" stroke-width="1.5"/>' +
    '<path d="M20 14c-6 4-9 10-9 17s3 12 9 14M20 14c6 4 9 10 9 17s-3 12-9 14M20 14v31" fill="none" stroke="#e7b7df" stroke-width="1.2" opacity=".8"/>' +
    '<path d="M17 45l-2 2.5M20 46v2M23 45l2 2.5" stroke="#d9c7a0" stroke-width="1.4" stroke-linecap="round"/>' +
    '<path d="M20 4c-1-2 0-3.5 2.5-3.5" stroke="#7fae3a" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';

  const SEC = 1000;
  const MIN = 60 * SEC;
  // Pop-ups
  const FIRST = [2 * MIN, 6 * MIN]; // the first one comes a few minutes after the page opens
  const GAP = [10 * MIN, 25 * MIN]; // after that, one every 10 to 25 minutes
  const RETRY = MIN; // if the person is busy (a call, typing, the tab hidden, switched off), try again a minute later
  const TYPING_MS = 15 * SEC; // a key pressed this recently counts as typing
  const SWARM_CHANCE = 0.5; // half the time, 4 to 7 windows at once
  const UPDATE_CHANCE = 0.15; // the fake Swamp Update
  const STUBBORN_CHANCE = 0.15; // closing one of these brings it back once, somewhere else
  const RUNAWAY_CHANCE = 0.2; // its buttons run away from the mouse twice
  const SHINY_CHANCE = 0.05;
  const FRIED_CHANCE = 0.2;
  const MAX_OPEN = 12;
  const WIDTH = 300;
  const STALL_MS = 5 * SEC; // the update sits at 99% this long before failing
  // Stickers
  const STICKER_FIRST = [15 * SEC, 25 * SEC]; // about 20 seconds in, so a reload shows something straight away
  const STICKER_GAP = [5 * MIN, 12 * MIN];
  const MAX_STICKERS = 4;
  // Where a sticker can sit on each edge, as a share of the screen's height. The right edge stops higher up,
  // clear of Caro in the bottom-right corner.
  const SLOTS = { left: [0.2, 0.45, 0.7], right: [0.16, 0.38, 0.6] };
  const BOTTOM_GAP = { left: 110, right: 240 };
  // Walker, peekaboo, onion rain, green Caro
  const AMBIENT_FIRST = [45 * SEC, 90 * SEC];
  const AMBIENT_GAP = [4 * MIN, 9 * MIN];
  const WALK_PX_PER_SEC = 120;
  const PEEK_MS = 8 * SEC; // how long a face stays up if nobody comes near
  const PEEK_NEAR_PX = 140; // the mouse this close makes it duck
  const RAIN_MS = 7 * SEC;
  const CARO_GREEN_MS = 3 * MIN;
  const PEEK_FIRST = [30 * SEC, 60 * SEC]; // peekaboo has its own clock, so it comes often
  const PEEK_GAP = [2 * MIN, 4 * MIN];
  // Big Shrek: a rare turn of the walker-and-friends roll, never while someone is typing.
  const BIG_CHANCE = 0.08;
  const BIG_COOLDOWN = 45 * MIN;
  const BIG_FACE = "swamp/shrek-grin.jpg";
  // The team as ogres: for today only it stands in for the team picture on Home and Today (avatar/team.webp), and
  // the finale ends with it, with a link to download it.
  const TEAM_PIC = "swamp/ogre-team.webp";
  // The outline of his jaw in that photo, in the part the stage shows (x 130 to 560, y 30 to 470 of 735 x 525):
  // along the gap between his teeth, then down his cheeks and round his chin. The jaw drops along this line.
  const JAW = "polygon(31.4% 53.64%,36.05% 57.73%,39.53% 59.09%,46.51% 59.32%,53.49% 59.09%,60.47% 58.41%,65.58% 57.05%," +
    "72.09% 56.82%,79.07% 58.64%,80.93% 64.77%,79.07% 71.59%,73.26% 77.73%,65.12% 82.27%,53.49% 84.55%,41.86% 84.09%," +
    "33.72% 80.68%,27.44% 75%,23.72% 69.32%,22.09% 62.5%,23.72% 57.27%,27.91% 54.55%)";
  // Finale
  const FINALE_DAY = "2026-12-22";
  // 10:30 PM Cairo time, while everyone is still on shift (shift.js: 3:30 to 11:30 PM). It first ran from 10 PM, then
  // again from 10:15; this is the third time, so it remembers itself under a new key and computers that had the
  // earlier ones get it once more.
  const FINALE_FROM = 22 * 60 + 30;
  const FINALE_CHECK = 30 * SEC;
  const BIG_AT = 6000; // big Shrek comes once every other character is out
  const CREDITS_AFTER = 12000; // everyone first, then the credits
  const ROLL_MS = 16000; // how long the credits take to roll (swampRoll); then the team picture

  const OFF_KEY = "dmeSwampOff"; // "off" when switched off in Caro's panel
  const FINALE_KEY = "dmeSwampFinale3"; // "done" once this computer has had the 10:30 one (dmeSwampFinale, dmeSwampFinale2: earlier)

  const root = document.documentElement;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const reducedMotion = () => !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const switchedOff = () => { try { return localStorage.getItem(OFF_KEY) === "off"; } catch { return false; } };

  const open = new Set();
  let stickers = []; // { el, side, slot }, oldest first
  let lastKey = 0;
  let popTimer = 0;
  let stickerTimer = 0;
  let ambientTimer = 0;
  let finaleTimer = 0;
  let caroTimer = 0;
  let caroSpoke = 0;
  let peekTimer = 0;
  let lastBig = 0;
  let bigClose = null; // sends the big Shrek away, while he is on screen
  let finished = (() => { try { return localStorage.getItem(FINALE_KEY) === "done"; } catch { return false; } })();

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
    if (root.classList.contains("call-open")) return true;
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
.swamp-win.is-hopping{transition:left .18s ease-out,top .18s ease-out}
.swamp-bar{display:flex;align-items:center;gap:6px;padding:3px 3px 3px 6px;cursor:move;touch-action:none;
  background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font-weight:700}
.swamp-bar span{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.swamp-win button{font:inherit;color:#000;background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;
  border-radius:0;cursor:pointer;padding:3px 12px;min-width:72px}
.swamp-win button:active{border-color:#404040 #fff #fff #404040}
.swamp-win .swamp-x{min-width:0;width:18px;height:16px;padding:0;line-height:10px;font-weight:700}
.swamp-body{display:flex;flex-direction:column;gap:8px;padding:10px 10px 2px}
.swamp-pic{position:relative;display:block;overflow:hidden;background:#fff;border:2px solid;border-color:#404040 #fff #fff #404040}
.swamp-pic img{display:block;width:100%;max-height:200px;object-fit:cover;-webkit-user-drag:none}
.swamp-pic img.is-cutout{object-fit:contain;height:200px}
.swamp-body p{display:flex;gap:8px;align-items:flex-start;margin:0}
.swamp-body p b{flex:none;font-size:22px;line-height:1;color:#c00000}
.swamp-body .swamp-icon{width:26px;height:30px}
.swamp-actions{display:flex;justify-content:center;gap:8px;padding:10px 8px}
.swamp-actions:empty{padding:4px}
.swamp-progress{height:18px;box-sizing:border-box;padding:2px;background:#fff;border:2px solid;border-color:#404040 #fff #fff #404040}
.swamp-progress i{display:block;height:100%;width:0;transition:width .35s;
  background:repeating-linear-gradient(90deg,#1a8a1a 0 10px,transparent 10px 12px)}
.swamp-win.is-failed .swamp-progress i{background:repeating-linear-gradient(90deg,#c00000 0 10px,transparent 10px 12px)}
.swamp-pct{text-align:right;font-size:11px}
.swamp-win.is-fried .swamp-pic img,.swamp-sticker.is-fried img,.swamp-drop.is-fried img{filter:saturate(4) contrast(1.9) brightness(1.08) hue-rotate(-10deg)}
.swamp-win.is-shiny .swamp-pic img,.swamp-sticker.is-shiny img{filter:sepia(1) saturate(4.5) hue-rotate(-12deg) brightness(1.12) contrast(1.05)}
.swamp-win.is-shiny .swamp-bar{background:linear-gradient(90deg,#7a5a00,#f5c518,#7a5a00);text-shadow:0 1px 0 #5a4300}
.swamp-win.is-shiny .swamp-pic::after,.swamp-sticker.is-shiny::after{content:"";position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.75) 45%,transparent 60%);background-size:250% 100%;
  animation:swampShine 1.6s linear infinite}
.swamp-win.is-credits{width:min(360px,calc(100vw - 16px))}
.swamp-team{margin:0;display:flex;flex-direction:column;gap:6px;animation:swampIn .4s ease-out}
.swamp-team img{display:block;width:100%;height:auto;background:#fff;border:2px solid;border-color:#404040 #fff #fff #404040;-webkit-user-drag:none}
.swamp-dl{align-self:center;color:#000080;font-weight:700}
.swamp-credits{position:relative;height:180px;overflow:hidden;background:#000;color:#f5c518;text-align:center;
  border:2px solid;border-color:#404040 #fff #fff #404040}
.swamp-roll{position:absolute;left:0;right:0;top:100%;font:13px/1.6 Tahoma,sans-serif;animation:swampRoll 16s linear forwards}
.swamp-roll b{display:block;margin-top:12px;color:#fff;font-size:15px}
.swamp-sticker{position:fixed;z-index:44;width:104px;height:104px;margin:0;padding:0;border:0;background:none;cursor:pointer;
  --tilt:0deg;transform:translateX(var(--peek)) rotate(var(--tilt));filter:drop-shadow(0 4px 7px rgba(0,0,0,.4));
  transition:transform .15s ease;animation:swampSlap .4s cubic-bezier(.2,1.5,.4,1)}
.swamp-sticker.is-left{left:0;--peek:-26%}
.swamp-sticker.is-right{right:0;--peek:26%}
.swamp-sticker img{display:block;width:100%;height:100%;box-sizing:border-box;object-fit:cover;object-position:50% 30%;
  background:#fff;border:6px solid #fff;border-radius:22px;-webkit-user-drag:none}
.swamp-sticker.is-shiny::after{border-radius:22px}
.swamp-sticker.is-round img,.swamp-sticker.is-round::after{border-radius:50%}
.swamp-sticker:hover{--peek:0%}
.swamp-sticker.is-peeling{pointer-events:none;animation:swampPeel .3s ease-in forwards}
.swamp-walker{position:fixed;left:0;bottom:-6px;z-index:43;height:130px;pointer-events:none;
  transform:translateX(var(--from));animation:swampWalk linear forwards}
.swamp-walker img{display:block;height:100%;width:auto;transform-origin:50% 100%;animation:swampBob .42s ease-in-out infinite alternate}
.swamp-walker.is-leftward img{scale:-1 1}
.swamp-peek{position:fixed;bottom:0;z-index:43;height:240px;pointer-events:none;transform:translateY(100%);
  transition:transform .7s cubic-bezier(.2,1.3,.4,1)}
.swamp-peek.is-up{transform:translateY(52%)}
.swamp-peek.is-ducking{transform:translateY(100%);transition:transform .25s ease-in}
.swamp-peek img{display:block;height:100%;width:auto}
.swamp-rain{position:fixed;inset:0;z-index:9000;pointer-events:none;overflow:hidden}
.swamp-drop{position:absolute;top:-60px;display:block;animation-name:swampFall;animation-timing-function:linear;animation-fill-mode:both}
.swamp-drop img{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover;border:2px solid #fff;box-sizing:border-box;
  box-shadow:0 2px 6px rgba(0,0,0,.35)}
html.swamp-infected .buddy-launch img,html.swamp-infected .buddy-pose,html.swamp-infected #buddyPanelImg{
  filter:hue-rotate(75deg) saturate(1.7) brightness(1.03);transition:filter .6s}
.swamp-big{position:fixed;inset:0;z-index:10002;cursor:pointer;background:rgba(0,0,0,0);transition:background .3s}
.swamp-big.is-in{background:rgba(0,0,0,.55)}
.swamp-big.is-leaving{background:rgba(0,0,0,0)}
.swamp-stage{position:absolute;left:50%;top:50%;height:min(78vh,760px);aspect-ratio:430/440;--drop:calc(min(78vh,760px) * .22);
  transform:translate(-50%,-50%) scale(.15);opacity:0;transition:transform .55s cubic-bezier(.2,1.4,.4,1),opacity .25s}
.swamp-big.is-in .swamp-stage{transform:translate(-50%,-50%) scale(1);opacity:1}
.swamp-big.is-leaving .swamp-stage{transform:translate(-50%,-50%) scale(.15);opacity:0;transition:transform .4s ease-in,opacity .4s}
.swamp-stage>div{position:absolute;inset:0}
.swamp-face,.swamp-jaw{overflow:hidden}
.swamp-face img,.swamp-jaw img{position:absolute;left:-30.23%;top:-6.82%;width:170.93%;max-width:none;height:auto;-webkit-user-drag:none}
.swamp-face{-webkit-mask-image:radial-gradient(ellipse 70% 65% at 50% 45%,#000 72%,transparent 100%);
  mask-image:radial-gradient(ellipse 70% 65% at 50% 45%,#000 72%,transparent 100%)}
.swamp-cavity{clip-path:${JAW};background:radial-gradient(ellipse at 50% 12%,#7a1d12,#2a0806 55%,#0d0202);opacity:0;transition:opacity .1s}
.swamp-stage>.swamp-tongue{inset:auto;left:36%;top:50%;width:26%;height:11%;border-radius:50%;
  background:radial-gradient(ellipse at 50% 30%,#e27a84,#a83848);opacity:0;transition:transform .35s cubic-bezier(.3,1.5,.5,1),opacity .1s}
.swamp-jaw{clip-path:${JAW};transition:transform .35s cubic-bezier(.3,1.5,.5,1)}
.swamp-big.is-open .swamp-cavity{opacity:1}
.swamp-big.is-open .swamp-jaw{transform:translateY(var(--drop))}
.swamp-big.is-open .swamp-tongue{transform:translateY(var(--drop));opacity:1;transition-delay:0s,.15s}
.swamp-stage>.swamp-inside{inset:auto;left:48.4%;bottom:17%;height:34%;transform:translateX(-50%) scale(0);transform-origin:50% 100%;
  transition:transform .4s cubic-bezier(.2,1.6,.4,1)}
.swamp-big.is-out .swamp-inside{transform:translateX(-50%) scale(1)}
.swamp-inside img{display:block;height:100%;width:auto;transform-origin:50% 100%;animation:swampWave .45s ease-in-out infinite alternate;-webkit-user-drag:none}
html.call-open .swamp-sticker,html.call-open .swamp-walker,html.call-open .swamp-peek,html.call-open .swamp-rain,html.call-open .swamp-big{display:none}
@media (max-width:600px){.swamp-sticker{width:76px;height:76px}.swamp-walker{height:96px}.swamp-peek{height:180px}}
@keyframes swampIn{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes swampShake{0%,100%{translate:0}20%{translate:-6px}40%{translate:6px}60%{translate:-4px}80%{translate:4px}}
@keyframes swampSlap{from{transform:translateX(var(--peek)) rotate(var(--tilt)) scale(2.4);opacity:0}
  to{transform:translateX(var(--peek)) rotate(var(--tilt)) scale(1);opacity:1}}
@keyframes swampPeel{to{transform:translateX(var(--peek)) rotate(calc(var(--tilt) + 30deg)) scale(.3);opacity:0}}
@keyframes swampShine{from{background-position:150% 0}to{background-position:-100% 0}}
@keyframes swampRoll{to{transform:translateY(calc(-100% - 180px))}}
@keyframes swampWalk{from{transform:translateX(var(--from))}to{transform:translateX(var(--to))}}
@keyframes swampBob{from{translate:0 0;rotate:-4deg}to{translate:0 -7px;rotate:4deg}}
@keyframes swampWave{from{rotate:-7deg}to{rotate:7deg}}
@keyframes swampFall{from{transform:translateY(0) rotate(0)}to{transform:translateY(calc(100vh + 120px)) rotate(var(--spin))}}
@media (prefers-reduced-motion:reduce){.swamp-win,.swamp-win.is-shaky,.swamp-sticker,.swamp-sticker.is-peeling,
  .swamp-win.is-shiny .swamp-pic::after,.swamp-sticker.is-shiny::after,.swamp-walker img{animation:none}
  .swamp-peek,.swamp-peek.is-ducking,.swamp-win.is-hopping{transition:none}
  .swamp-credits{height:auto;max-height:240px;overflow:auto}.swamp-roll{position:static;animation:none}}`;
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
      win.classList.remove("is-hopping");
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

  const onClose = new WeakMap(); // what to do when a window closes (closing the credits stops the music)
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
    const win = document.createElement("div");
    win.className = ["swamp-win", reducedMotion() ? "" : "is-shaky", extraClass].filter(Boolean).join(" ");
    win.setAttribute("role", "alertdialog");
    win.setAttribute("aria-label", "Swamp week pop-up");
    win.innerHTML =
      '<div class="swamp-bar"><span></span><button type="button" class="swamp-x" aria-label="Close">&times;</button></div>' +
      '<div class="swamp-body"></div><div class="swamp-actions"></div>';
    draggable(win, win.querySelector(".swamp-bar"));
    return win;
  }
  const setTitle = (win, text) => { win.querySelector(".swamp-bar span").textContent = text; };
  function setButtons(win, labels) {
    const row = win.querySelector(".swamp-actions");
    row.innerHTML = labels.map(() => '<button type="button"></button>').join("");
    row.querySelectorAll("button").forEach((b, i) => { b.textContent = labels[i]; b.dataset.swampButton = labels[i]; });
  }
  function show(win, x, y) {
    document.body.append(win);
    open.add(win);
    place(win, x != null ? x : rand(0, window.innerWidth - win.offsetWidth), y != null ? y : rand(0, window.innerHeight - 360));
  }

  function picHtml(src) {
    return `<span class="swamp-pic"><img alt="" draggable="false"${CUTOUTS.includes(src) ? ' class="is-cutout"' : ""}></span>`;
  }

  function pop({ x, y, src = pick(POP_PICS), stubborn = false, runaway = false, shiny = false, fried = !shiny && Math.random() < FRIED_CHANCE, nope = "" } = {}) {
    const win = makeWindow([shiny ? "is-shiny" : "", fried && !shiny ? "is-fried" : ""].filter(Boolean).join(" "));
    if (!win) return;
    win.querySelector(".swamp-body").innerHTML = `${picHtml(src)}<p><b aria-hidden="true">&#9888;</b><span class="swamp-text"></span></p>`;
    setTitle(win, nope ? "Error" : shiny ? "LEGENDARY OGRE" : pick(TITLES));
    win.querySelector(".swamp-text").textContent = nope || (shiny ? pick(SHINY_LINES) : pick(LINES));
    setButtons(win, pick(BUTTONS));

    const img = win.querySelector("img");
    // The picture's height is only known once it has loaded: keep the window on screen then.
    img.addEventListener("load", () => place(win, win.offsetLeft, win.offsetTop));
    img.addEventListener("error", () => img.parentElement.remove());
    img.src = src;

    win.addEventListener("click", (e) => {
      if (!e.target.closest("button")) return;
      closeWin(win);
      if (stubborn && !over() && !switchedOff()) pop({ nope: pick(NOPE) }); // comes back once, somewhere else
    });
    if (runaway) {
      // Its buttons run away from the mouse twice, then give up.
      let hops = 0;
      win.querySelectorAll("button").forEach((b) => b.addEventListener("pointerenter", () => {
        if (hops >= 2) return;
        hops += 1;
        setTitle(win, hops === 1 ? "Can't catch me" : "Okay, fine");
        const from = [win.offsetLeft, win.offsetTop];
        let to = from;
        for (let i = 0; i < 6; i++) {
          to = [rand(0, window.innerWidth - win.offsetWidth), rand(0, window.innerHeight - win.offsetHeight)];
          if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 220) break;
        }
        win.classList.add("is-hopping");
        place(win, to[0], to[1]);
      }));
    }
    show(win, x, y);
  }

  // Several windows, each a little below and to the right of the last.
  function swarm(n = 4 + Math.floor(Math.random() * 4)) {
    const step = 30;
    const x = rand(0, window.innerWidth - WIDTH - n * step);
    const y = rand(0, window.innerHeight - 360 - n * step);
    for (let i = 0; i < n; i++) {
      setTimeout(() => { if (!over()) pop({ x: x + i * step, y: y + i * step }); }, i * 220);
    }
  }

  // "Installing Swamp Update 3 of 7": creeps to 99%, sits there, then fails. Retry once, fails again.
  function popUpdate() {
    const win = makeWindow("is-update");
    if (!win) return;
    const body = win.querySelector(".swamp-body");
    body.innerHTML = `<p><b class="swamp-icon" aria-hidden="true">${ONION}</b><span class="swamp-text"></span></p>` +
      '<div class="swamp-progress"><i></i></div><div class="swamp-pct">0%</div>';
    setTitle(win, "Swamp Update");
    const text = body.querySelector(".swamp-text");
    const bar = body.querySelector(".swamp-progress i");
    const pct = body.querySelector(".swamp-pct");
    text.textContent = `Installing Swamp Update ${2 + Math.floor(Math.random() * 5)} of 7. Do not turn off your computer.`;
    let done = 0;
    let tries = 0;
    const step = () => {
      if (!win.isConnected) return;
      done = Math.min(99, done + 2 + Math.floor(Math.random() * 8));
      bar.style.width = done + "%";
      pct.textContent = done + "%";
      setTimeout(done < 99 ? step : fail, done < 99 ? rand(400, 900) : STALL_MS);
    };
    const fail = () => {
      if (!win.isConnected) return;
      win.classList.add("is-failed");
      text.textContent = tries ? "Still too many onions. The swamp wins." : "Update failed: too many onions. Nothing on your computer was changed.";
      setButtons(win, tries ? ["OK"] : ["Retry", "OK"]);
    };
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.swampButton === "Retry") {
        tries += 1;
        done = 0;
        win.classList.remove("is-failed");
        text.textContent = "Retrying. Removing onions one by one.";
        setButtons(win, []);
        step();
        return;
      }
      closeWin(win);
    });
    show(win);
    step();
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
    const fried = Math.random() < FRIED_CHANCE;
    const shiny = !fried && Math.random() < SHINY_CHANCE;

    const el = document.createElement("button");
    el.type = "button";
    el.className = [`swamp-sticker is-${side}`, Math.random() < 0.4 ? "is-round" : "", fried ? "is-fried" : "", shiny ? "is-shiny" : ""].filter(Boolean).join(" ");
    el.style.setProperty("--tilt", `${rand(-20, 20).toFixed(1)}deg`);
    el.style.top = `clamp(72px, ${pct.toFixed(1)}vh, calc(100vh - ${BOTTOM_GAP[side]}px))`;
    el.title = "Click to peel it off";
    el.setAttribute("aria-label", "Meme sticker: click to peel it off");
    el.innerHTML = '<img alt="" draggable="false">';
    const sticker = { el, side, slot };
    const img = el.querySelector("img");
    img.addEventListener("error", () => peel(sticker));
    img.src = pick(PHOTOS);
    el.addEventListener("click", () => peel(sticker));

    document.body.append(el);
    stickers.push(sticker);
  }

  /* ---------- walker, peekaboo, onion rain, green Caro ---------- */

  // An ogre walks along the bottom of the screen and off the other side. Never takes a click.
  function walk(src = pick(CUTOUTS), dir = Math.random() < 0.5 ? 1 : -1) {
    injectStyles();
    const el = document.createElement("div");
    el.className = "swamp-walker" + (dir < 0 ? " is-leftward" : "");
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<img alt="" draggable="false">';
    const from = dir > 0 ? -200 : window.innerWidth + 20;
    const to = dir > 0 ? window.innerWidth + 20 : -200;
    const ms = Math.round((Math.abs(to - from) / WALK_PX_PER_SEC) * 1000);
    el.style.setProperty("--from", from + "px");
    el.style.setProperty("--to", to + "px");
    el.style.animationDuration = ms + "ms";
    const img = el.querySelector("img");
    img.addEventListener("error", () => el.remove());
    img.src = src;
    document.body.append(el);
    setTimeout(() => el.remove(), ms + 200);
  }

  // A face rises from the bottom edge and stares. The mouse coming near makes it duck, and it pops up once more
  // somewhere else. Never takes a click; keeps clear of Caro's corner.
  function peek(src = pick(CUTOUTS), again = true) {
    injectStyles();
    const el = document.createElement("div");
    el.className = "swamp-peek";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<img alt="" draggable="false">';
    const w = window.innerWidth;
    el.style.left = Math.round(rand(w * 0.08, Math.max(w * 0.08, w - 380))) + "px";
    const img = el.querySelector("img");
    img.addEventListener("error", () => el.remove());
    img.src = src;
    let gone = false;
    const duck = (startled) => {
      if (gone) return;
      gone = true;
      document.removeEventListener("pointermove", near);
      el.classList.remove("is-up");
      el.classList.add("is-ducking");
      setTimeout(() => el.remove(), 400);
      if (startled && again && !over() && !switchedOff() && !finished) setTimeout(() => peek(src, false), rand(3 * SEC, 6 * SEC));
    };
    const near = (e) => {
      const r = el.getBoundingClientRect();
      const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
      const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
      if (Math.hypot(dx, dy) < PEEK_NEAR_PX) duck(true);
    };
    document.body.append(el);
    document.addEventListener("pointermove", near);
    setTimeout(() => { if (!gone) el.classList.add("is-up"); }, 30);
    setTimeout(() => duck(false), PEEK_MS);
  }

  // A short shower of onions and ogre heads. Never takes a click.
  function rain(n = 36) {
    if (reducedMotion()) return;
    injectStyles();
    const box = document.createElement("div");
    box.className = "swamp-rain";
    box.setAttribute("aria-hidden", "true");
    let html = "";
    for (let i = 0; i < n; i++) {
      const face = Math.random() < 0.3;
      const size = Math.round(face ? rand(30, 46) : rand(22, 40));
      const fried = face && Math.random() < FRIED_CHANCE;
      html += `<span class="swamp-drop${fried ? " is-fried" : ""}" style="left:${rand(0, 97).toFixed(1)}%;width:${size}px;height:${size}px;` +
        `animation-delay:${rand(0, 2.2).toFixed(2)}s;animation-duration:${rand(2.4, 4).toFixed(2)}s;--spin:${Math.round(rand(-540, 540))}deg">` +
        (face ? `<img alt="" src="${pick(PHOTOS)}">` : ONION) + "</span>";
    }
    box.innerHTML = html;
    document.body.append(box);
    setTimeout(() => box.remove(), RAIN_MS);
  }

  // A huge Shrek face zooms up in the middle of the screen, drops his jaw, and a little ogre pops out of his mouth and
  // waves. Then the jaw shuts and he shrinks away, about 5 seconds in all. The dimmed screen behind him takes clicks,
  // so nobody clicks something they can't see: any click, or Escape, sends him away at once. False if one is up.
  function bigShrek() {
    if (document.querySelector(".swamp-big")) return false;
    injectStyles();
    lastBig = Date.now();
    const el = document.createElement("div");
    el.className = "swamp-big";
    el.setAttribute("aria-hidden", "true");
    el.title = "Click to send him away";
    el.innerHTML = '<div class="swamp-stage"><div class="swamp-face"><img alt="" draggable="false"></div><div class="swamp-cavity"></div>' +
      '<div class="swamp-tongue"></div><div class="swamp-inside"><img alt="" draggable="false"></div>' +
      '<div class="swamp-jaw"><img alt="" draggable="false"></div></div>';
    const [face, small, jaw] = el.querySelectorAll("img");
    const steps = [];
    let gone = false;
    const close = () => {
      if (gone) return;
      gone = true;
      if (bigClose === close) bigClose = null;
      steps.forEach(clearTimeout);
      el.classList.remove("is-open", "is-out");
      el.classList.add("is-leaving");
      setTimeout(() => el.remove(), 420);
    };
    bigClose = close;
    face.addEventListener("error", close);
    face.src = BIG_FACE;
    jaw.src = BIG_FACE;
    small.src = pick(CUTOUTS);
    el.addEventListener("click", close);
    document.body.append(el);
    const at = (ms, fn) => steps.push(setTimeout(fn, ms));
    at(30, () => el.classList.add("is-in"));
    at(900, () => el.classList.add("is-open"));
    at(1250, () => el.classList.add("is-out"));
    at(4300, () => el.classList.remove("is-out"));
    at(4700, () => el.classList.remove("is-open"));
    at(5200, close);
    return true;
  }
  const bigAllowed = () => !reducedMotion() && !busy() && Date.now() - lastBig >= BIG_COOLDOWN;

  // Caro turns green for a few minutes and says something about it. False when she already is.
  // She speaks as a passing remark ("line" in buddy.js: short, skipped when she is busy or you're on a call), at most
  // twice per page and each remark once a day, so it never crowds out her real tips and notes.
  function infectCaro(quiet = false) {
    if (root.classList.contains("swamp-infected")) return false;
    injectStyles();
    root.classList.add("swamp-infected");
    clearTimeout(caroTimer);
    caroTimer = setTimeout(() => root.classList.remove("swamp-infected"), CARO_GREEN_MS);
    const buddy = window.dmeBuddy;
    if (!quiet && caroSpoke < 2 && buddy && typeof buddy.say === "function") {
      caroSpoke += 1;
      const i = Math.floor(Math.random() * CARO_LINES.length);
      try {
        buddy.say({ key: `swamp-caro-${i}`, kind: "line", pose: pick(["thinking", "sleepy", "wink"]), title: "Caro feels a bit green", text: CARO_LINES[i] });
      } catch { /* she can stay quiet */ }
    }
    return true;
  }

  /* ---------- finale music ---------- */

  // An original, made-up swampy hoedown (not a real song), played by the browser's own synthesiser: a kazoo-like
  // tune, an oom-pah tuba, banjo chords and a washboard. No sound file. About 30 seconds at a modest volume.
  // It does not start while call mode is open or within 10 minutes of clicking a phone number (as Caro does), and it
  // stops when call mode opens, the tab is hidden, Escape is pressed, the credits close or "Stop the music" is clicked.
  const MUSIC_VOLUME = 0.18;
  const TEMPO = 132;
  const PASSES = 2;
  const PHONE_QUIET_MS = 10 * MIN;
  const TUNE = [ // [note, beats], "-" a rest: 8 bars of 4 beats
    ["D4", 0.5], ["G4", 0.5], ["B4", 0.5], ["G4", 0.5], ["D5", 1], ["B4", 1],
    ["C5", 0.5], ["B4", 0.5], ["A4", 0.5], ["G4", 0.5], ["A4", 1.5], ["-", 0.5],
    ["E5", 0.5], ["E5", 0.5], ["D5", 0.5], ["C5", 0.5], ["E5", 1], ["G5", 1],
    ["D5", 0.5], ["B4", 0.5], ["G4", 0.5], ["B4", 0.5], ["D5", 1.5], ["-", 0.5],
    ["A4", 0.5], ["A4", 0.5], ["B4", 0.5], ["C5", 0.5], ["D5", 1], ["F#5", 1],
    ["E5", 0.5], ["D5", 0.5], ["C5", 0.5], ["E5", 0.5], ["G5", 1], ["E5", 1],
    ["D5", 1], ["B4", 0.5], ["G4", 0.5], ["A4", 1], ["F#4", 1],
    ["G4", 1], ["D4", 0.5], ["G4", 0.5], ["G4", 2],
  ];
  const BARS = ["G", "G", "C", "G", "D", "C", "GD", "G"]; // the chord of each bar; "GD" is G, then D halfway through
  const TRIAD = { G: ["G3", "B3", "D4"], C: ["C4", "E4", "G4"], D: ["F#3", "A3", "D4"] };
  const BASS = { G: ["G2", "D3"], C: ["C3", "G2"], D: ["D3", "A2"] };
  let phoneUntil = 0;
  let tune = null; // the tune, while it plays
  let creditsRefresh = null; // redraws the credits' music button when the tune starts or stops

  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest('a[href^="tel:"]')) phoneUntil = Date.now() + PHONE_QUIET_MS;
  }, true);
  const onCall = () => root.classList.contains("call-open") || Date.now() < phoneUntil;
  const canPlay = () => !!(window.AudioContext || window.webkitAudioContext);
  const refresh = () => { if (creditsRefresh) creditsRefresh(); };

  function hz(name) {
    const m = /^([A-G])(#?)(\d)$/.exec(name);
    const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
    return 440 * Math.pow(2, (semis + (Number(m[3]) + 1) * 12 - 69) / 12);
  }

  // Starts the tune; returns its handle, or null when there is no sound to play (no audio support, a call).
  // force: someone clicked "Play the music", so a call does not hold it back.
  function playTune(force = false) {
    if (tune) return tune;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx || (!force && onCall())) return null;
    let ctx;
    try { ctx = new Ctx(); } catch { return null; }
    const beat = 60 / TEMPO;
    const t0 = ctx.currentTime + 0.15;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.gain.linearRampToValueAtTime(MUSIC_VOLUME, t0 + 0.3);
    master.connect(ctx.destination);

    const tone = (type, name, at, dur, level, { cutoff = 0, band = false, wobble = false, pluck = false } = {}) => {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      const f = hz(name);
      osc.type = type;
      osc.frequency.setValueAtTime(f, at);
      let last = osc;
      if (cutoff) {
        const filter = ctx.createBiquadFilter();
        filter.type = band ? "bandpass" : "lowpass";
        filter.frequency.setValueAtTime(cutoff, at);
        filter.Q.setValueAtTime(band ? 1.6 : 0.7, at);
        osc.connect(filter);
        last = filter;
      }
      last.connect(amp);
      amp.connect(master);
      amp.gain.setValueAtTime(0.0001, at);
      if (pluck) {
        amp.gain.exponentialRampToValueAtTime(level, at + 0.005);
        amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      } else {
        amp.gain.linearRampToValueAtTime(level, at + 0.02);
        amp.gain.setValueAtTime(level, at + Math.max(0.03, dur - 0.06));
        amp.gain.linearRampToValueAtTime(0.0001, at + dur);
      }
      if (wobble) { // the kazoo's wobble
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        lfo.frequency.setValueAtTime(5.5, at);
        depth.gain.setValueAtTime(f * 0.006, at);
        lfo.connect(depth);
        depth.connect(osc.frequency);
        lfo.start(at);
        lfo.stop(at + dur + 0.05);
      }
      osc.start(at);
      osc.stop(at + dur + 0.05);
    };

    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const scrape = (at, level) => { // the washboard
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const amp = ctx.createGain();
      src.buffer = noise;
      filter.type = "highpass";
      filter.frequency.setValueAtTime(4500, at);
      amp.gain.setValueAtTime(level, at);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
      src.connect(filter);
      filter.connect(amp);
      amp.connect(master);
      src.start(at);
      src.stop(at + 0.05);
    };

    const passBeats = BARS.length * 4;
    for (let pass = 0; pass < PASSES; pass++) {
      const passAt = t0 + pass * passBeats * beat;
      let at = passAt;
      TUNE.forEach(([name, beats]) => {
        if (name !== "-") tone("sawtooth", name, at, beats * beat * 0.9, 0.32, { cutoff: 1500, band: true, wobble: true });
        at += beats * beat;
      });
      BARS.forEach((bar, i) => {
        for (let b = 0; b < 4; b++) {
          const chord = bar.length > 1 ? bar[b < 2 ? 0 : 1] : bar;
          const beatAt = passAt + (i * 4 + b) * beat;
          if (b % 2 === 0) tone("sawtooth", BASS[chord][b === 0 || chord !== bar[0] ? 0 : 1], beatAt, beat * 0.8, 0.45, { cutoff: 420 }); // oom
          else TRIAD[chord].forEach((n) => tone("square", n, beatAt, beat * 0.6, 0.06, { cutoff: 2600, pluck: true })); // pah
          scrape(beatAt + beat / 2, 0.12);
          if (b % 2 === 1) scrape(beatAt, 0.07);
        }
      });
    }
    const endAt = t0 + PASSES * passBeats * beat; // a last strum and a kazoo flourish
    ["G2", "G3", "B3", "D4", "G4"].forEach((n, i) => tone(i ? "square" : "sawtooth", n, endAt + i * 0.03, 1.6, i ? 0.07 : 0.45, { cutoff: i ? 2600 : 420, pluck: true }));
    tone("sawtooth", "G5", endAt, 1.2, 0.28, { cutoff: 1500, band: true, wobble: true });
    const length = endAt + 1.7 - ctx.currentTime;

    let stopped = false;
    let endTimer = 0;
    const armEnd = () => { if (!endTimer && !stopped && ctx.state === "running") endTimer = setTimeout(() => handle.stop(), (length + 0.3) * 1000); };
    const watch = setInterval(() => { if (root.classList.contains("call-open") || document.hidden) handle.stop(); }, 500);
    const handle = {
      stop() {
        if (stopped) return;
        stopped = true;
        clearInterval(watch);
        clearTimeout(endTimer);
        if (tune === handle) tune = null;
        refresh();
        try {
          const now = ctx.currentTime;
          master.gain.cancelScheduledValues(now);
          master.gain.setValueAtTime(master.gain.value, now);
          master.gain.linearRampToValueAtTime(0, now + 0.3);
        } catch { /* it closes anyway */ }
        setTimeout(() => { try { Promise.resolve(ctx.close()).catch(() => {}); } catch { /* already closed */ } }, 400);
      },
      blocked: () => ctx.state !== "running", // the browser plays sound only after a click on the page
      play() { try { Promise.resolve(ctx.resume()).then(() => { armEnd(); refresh(); }, () => {}); } catch { /* still held back */ } },
    };
    ctx.onstatechange = () => { armEnd(); refresh(); };
    tune = handle;
    if (ctx.state !== "running") handle.play();
    armEnd();
    return handle;
  }

  // The credits, with a button for the music (stop it, or play it if it was held back or has finished). Once they
  // have rolled, the team-as-ogres picture takes their place, with a link to download it.
  function popCredits() {
    const win = makeWindow("is-credits");
    if (!win) return null;
    setTitle(win, "SWAMP WEEK - THE END");
    const body = win.querySelector(".swamp-body");
    body.innerHTML = '<div class="swamp-credits"><div class="swamp-roll"></div></div>';
    const box = body.querySelector(".swamp-credits");
    const roll = box.querySelector(".swamp-roll");
    CREDITS.forEach(([tag, line]) => {
      const el = document.createElement(tag || "div");
      el.textContent = line;
      roll.append(el);
    });
    const buttons = () => {
      const label = tune && !tune.blocked() ? "Stop the music" : "Play the music";
      setButtons(win, canPlay() ? [label, "Bye, ogres"] : ["Bye, ogres"]);
    };
    creditsRefresh = buttons;
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.swampButton === "Stop the music") {
        if (tune) tune.stop();
        buttons();
      } else if (b.dataset.swampButton === "Play the music") {
        if (tune) tune.play();
        else playTune(true);
        setButtons(win, ["Stop the music", "Bye, ogres"]);
      } else {
        closeWin(win); // the X or "Bye, ogres"
      }
    });
    onClose.set(win, () => {
      if (creditsRefresh === buttons) creditsRefresh = null;
      if (tune) tune.stop();
    });
    buttons();
    show(win, 0, 0);
    place(win, (window.innerWidth - win.offsetWidth) / 2, (window.innerHeight - win.offsetHeight) / 2);
    setTimeout(() => {
      if (!win.isConnected || !box.isConnected) return;
      const fig = document.createElement("figure");
      fig.className = "swamp-team";
      fig.innerHTML = '<img alt="The team as ogres" draggable="false"><a class="swamp-dl" download="swamp-week-team.webp">Download the picture</a>';
      fig.querySelector("img").src = TEAM_PIC;
      fig.querySelector(".swamp-dl").href = TEAM_PIC;
      box.replaceWith(fig);
      place(win, (window.innerWidth - win.offsetWidth) / 2, (window.innerHeight - win.offsetHeight) / 2);
    }, ROLL_MS);
    return win;
  }

  /* ---------- finale ---------- */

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

  // Every character at once, to the swamp hoedown: a pop-up for every picture, stickers, the walkers, peekaboo,
  // onion rain, green Caro and big Shrek with the little ogre in his mouth. Then the credits roll, Caro says goodbye,
  // and the team picture comes last. For real (not a ?swamp=finale preview) it is remembered on this computer and
  // everything stops.
  function finale(preview = false) {
    if (!preview) {
      finished = true;
      try { localStorage.setItem(FINALE_KEY, "done"); } catch { /* shown again after a reload, at worst */ }
      [popTimer, stickerTimer, ambientTimer, peekTimer, finaleTimer].forEach(clearTimeout);
    }
    injectStyles();
    [...open].forEach(closeWin);
    if (bigClose) bigClose();
    playTune();
    const moving = !reducedMotion();
    const at = (ms, fn) => setTimeout(() => { if (!switchedOff()) fn(); }, ms);
    rain(60);
    infectCaro(true);
    [...new Set(POP_PICS)].forEach((src, i) => at(400 + i * 260, () => pop({ src, shiny: i === 4, fried: i % 3 === 1 })));
    for (let i = 0; i < MAX_STICKERS; i++) at(900 + i * 350, stick);
    if (moving) {
      at(300, () => { walk(CUTOUTS[0], 1); walk(CUTOUTS[1], -1); });
      at(3800, () => { walk(CUTOUTS[1], 1); walk(CUTOUTS[0], -1); });
    }
    at(1500, () => peek(CUTOUTS[0], false));
    at(2600, () => peek(CUTOUTS[1], false));
    at(5200, () => rain(40));
    if (moving) at(BIG_AT, bigShrek);
    setTimeout(() => {
      [...open].forEach(closeWin);
      stickers.slice().forEach(peel);
      popCredits();
      const buddy = window.dmeBuddy;
      if (buddy && typeof buddy.say === "function") {
        try {
          buddy.say({ key: "swamp-finale-3", kind: "event", pose: "party", title: "Swamp week is over", text: "The ogres have gone home. Happy holidays, and thanks for being good sports!", confetti: true });
        } catch { /* the credits say it too */ }
      }
    }, CREDITS_AFTER);
  }

  /* ---------- timing ---------- */

  function schedulePop(range) {
    clearTimeout(popTimer);
    popTimer = setTimeout(popTick, rand(range[0], range[1]));
  }

  function popTick() {
    if (over() || finished) return;
    if (busy()) {
      popTimer = setTimeout(popTick, RETRY);
      return;
    }
    const r = Math.random();
    if (r < SWARM_CHANCE) swarm();
    else if (r < SWARM_CHANCE + UPDATE_CHANCE) popUpdate();
    else {
      const stubborn = Math.random() < STUBBORN_CHANCE;
      pop({ stubborn, runaway: !stubborn && Math.random() < RUNAWAY_CHANCE, shiny: Math.random() < SHINY_CHANCE });
    }
    schedulePop(GAP);
  }

  function scheduleSticker(range) {
    clearTimeout(stickerTimer);
    stickerTimer = setTimeout(stickerTick, rand(range[0], range[1]));
  }

  function stickerTick() {
    if (over() || finished) return;
    if (away()) {
      stickerTimer = setTimeout(stickerTick, RETRY);
      return;
    }
    stick();
    scheduleSticker(STICKER_GAP);
  }

  function scheduleAmbient(range) {
    clearTimeout(ambientTimer);
    ambientTimer = setTimeout(ambientTick, rand(range[0], range[1]));
  }

  function ambientTick() {
    if (over() || finished) return;
    if (away()) {
      ambientTimer = setTimeout(ambientTick, RETRY);
      return;
    }
    const r = Math.random();
    const moving = !reducedMotion();
    if (r < BIG_CHANCE && bigAllowed()) bigShrek();
    else if (r < 0.45 && moving) walk(); // also when big Shrek was rolled but isn't allowed right now
    else if (r < 0.75 && moving) rain();
    else if (!infectCaro() && moving) walk();
    scheduleAmbient(AMBIENT_GAP);
  }

  function schedulePeek(range) {
    clearTimeout(peekTimer);
    peekTimer = setTimeout(peekTick, rand(range[0], range[1]));
  }

  function peekTick() {
    if (over() || finished) return;
    if (away()) {
      peekTimer = setTimeout(peekTick, RETRY);
      return;
    }
    if (!document.querySelector(".swamp-peek")) peek();
    schedulePeek(PEEK_GAP);
  }

  function finaleTick() {
    if (over() || finished) return;
    if (finaleDue() && !away()) {
      finale(false);
      return;
    }
    finaleTimer = setTimeout(finaleTick, FINALE_CHECK);
  }

  function startAll() {
    if (finished) return;
    schedulePop(FIRST);
    scheduleSticker(STICKER_FIRST);
    scheduleAmbient(AMBIENT_FIRST);
    schedulePeek(PEEK_FIRST);
    clearTimeout(finaleTimer);
    finaleTimer = setTimeout(finaleTick, FINALE_CHECK);
  }

  function clearAll() {
    [...open].forEach(closeWin);
    stickers.forEach((s) => s.el.remove());
    stickers = [];
    if (bigClose) bigClose();
    if (tune) tune.stop();
    document.querySelectorAll(".swamp-walker, .swamp-peek, .swamp-rain, .swamp-big").forEach((el) => el.remove());
    root.classList.remove("swamp-infected");
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (open.size) [...open].forEach(closeWin);
      if (bigClose) bigClose();
      if (tune) tune.stop();
    } else {
      lastKey = Date.now();
    }
  }, true);

  // The team picture on Home and Today, as ogres (CSS, so it also covers pictures those pages draw later). Only while
  // this file runs, so a reload from 23 December shows the usual picture again.
  function teamSwap(on) {
    let el = document.getElementById("swampTeam");
    if (!on) {
      if (el) el.remove();
      return;
    }
    if (el) return;
    el = document.createElement("style");
    el.id = "swampTeam";
    el.textContent = `img.home-head-team,img.today-hero-team{content:url("${TEAM_PIC}");border-radius:14px}`;
    document.head.append(el);
  }

  // The "Swamp memes" switch in Caro's panel.
  document.addEventListener("change", (e) => {
    if (!e.target.matches || !e.target.matches("[data-swamp-toggle]")) return;
    const on = e.target.checked;
    try { if (on) localStorage.removeItem(OFF_KEY); else localStorage.setItem(OFF_KEY, "off"); } catch { /* not remembered */ }
    teamSwap(on);
    if (on) startAll();
    else clearAll();
    if (typeof showToast === "function") showToast(on ? "Swamp memes are back on" : "Swamp memes are off");
  });

  window.dmeSwamp = {
    active: () => !over(),
    enabled: () => !switchedOff(),
  };

  // For trying it out: ?swamp=<what>, see the top of this file.
  const ask = new URLSearchParams(window.location.search).get("swamp");
  if (ask) {
    const previews = {
      swarm: () => swarm(),
      stubborn: () => pop({ stubborn: true }),
      runaway: () => pop({ runaway: true }),
      shiny: () => pop({ shiny: true }),
      fried: () => pop({ fried: true }),
      update: () => popUpdate(),
      sticker: () => stick(),
      stickers: () => { for (let i = 0; i < MAX_STICKERS; i++) stick(); },
      walker: () => walk(),
      peek: () => peek(),
      rain: () => rain(),
      caro: () => infectCaro(),
      big: () => bigShrek(),
      music: () => playTune(),
      finale: () => finale(true),
    };
    setTimeout(previews[ask] || (() => pop()), 1500);
  }

  teamSwap(!switchedOff());
  startAll();
})();
