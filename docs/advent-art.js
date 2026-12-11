/* The advent calendar's drawings, all starring the person's own profile picture (or their initials badge):
   - looks: a hat, antlers, a scarf, a frame... drawn around a face of radius 40 centred on 0,0, so the same drawing
     fits the big preview and the small pictures across the app (dmeAdventArt.decor).
   - scenes: short looping animated scenes (a snowman with your face, a sled ride, a snow globe...), 320 x 220.
   Nothing here talks to the server; advent.js decides what to draw. Motion is CSS (advent.css) and stops for
   anyone who has asked their computer for reduced motion. */
(function () {
  "use strict";

  let uid = 0;
  const nextId = (p) => `${p}${++uid}`;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const initialsOf = (name) => {
    const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || "?")[0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  };
  const hueOf = (name) => { let h = 0; for (const ch of String(name || "")) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };

  // Who to draw: { name, image } from the avatars list (image may be null).
  // The people Caro painted (their pictures are in avatar/advent/people/<name>/), found by first name.
  const PEOPLE = "avatar/advent/people/";
  const CHARACTERS = new Set(["jasmine", "caroline", "jane", "nora", "selene", "ben", "norman", "jason", "grant"]);
  const ALIASES = { caro: "caroline", kaity: "jane" }; // Kaity James is painted as "jane"
  // People Caro has painted only some scenes for so far (no gingerbread, Christmas morning or pet yet): their own
  // pictures play behind these doors, and everything else draws them from their profile picture like everyone else.
  // Nobody right now: Norman and Jason started here and are fully painted since 3 December.
  // Shape: { name: new Set(["globe", "giftbox", ...]) }.
  const SCENE_PEOPLE = {};
  function nameMatch(who, has) {
    const found = window.dmeAvatars && window.dmeAvatars.find ? window.dmeAvatars.find(who) : null;
    // Any part of the display name or the username counts ("Caroline Richards", "richards.caroline", "Caro").
    const raw = [found && found.name, found && found.username, who && who.name, who && who.displayName, who && who.username].filter(Boolean).join(" ");
    for (const part of String(raw).toLowerCase().split(/[\s.@_-]+/)) {
      const key = ALIASES[part] || part;
      if (has(key)) return key;
    }
    return null;
  }
  const characterOf = (who) => nameMatch(who, (k) => CHARACTERS.has(k));
  // Whose painted picture plays behind a scene door, if anyone's: { ch, partial } (partial: a scene-only person).
  function sceneArtist(who, key) {
    const ch = characterOf(who);
    if (ch) return CHAR_SCENES[key] ? { ch, partial: false } : null;
    const sp = nameMatch(who, (k) => Boolean(SCENE_PEOPLE[k]));
    return sp && SCENE_PEOPLE[sp].has(key) ? { ch: sp, partial: true } : null;
  }
  // ART_V: bump when Caro's pictures change, so doors people already opened show the new ones straight away.
  const ART_V = 3;
  const charImg = (character, picture) => `${PEOPLE}${character}/${picture}.webp?v=${ART_V}`;

  function person(who) {
    const found = window.dmeAvatars && window.dmeAvatars.find ? window.dmeAvatars.find(who) : null;
    const name = (found && found.name) || (who && (who.name || who.displayName)) || "";
    // Someone wearing their gingerbread profile picture shows it here too.
    const decor = found && window.dmeAdventDecor ? window.dmeAdventDecor(found) : null;
    return { name, image: (decor && decor.image) || (found && found.image) || null, userId: found ? found.userId : (who && who.userId) || "" };
  }

  // A round face at cx, cy with radius r.
  function face(p, cx, cy, r) {
    const id = nextId("advf");
    if (p.image) {
      return `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
        <circle cx="${cx}" cy="${cy}" r="${r + 1.5}" fill="#ffffff"/>
        <image href="${esc(p.image)}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`;
    }
    return `<circle cx="${cx}" cy="${cy}" r="${r + 1.5}" fill="#ffffff"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="hsl(${hueOf(p.name)} 42% 42%)"/>
      <text x="${cx}" y="${cy}" dy="0.36em" text-anchor="middle" font-size="${r * 0.8}" font-weight="700" fill="#ffffff" font-family="inherit">${esc(initialsOf(p.name))}</text>`;
  }

  /* ---------- looks (face radius 40 at 0,0) ---------- */

  const PAL = {
    santa: [["#d62f3a", "#ffffff"], ["#2f8f5a", "#ffffff"], ["#2f5fae", "#ffffff"]],
    elf: [["#2f8f5a", "#d62f3a"], ["#d62f3a", "#2f8f5a"], ["#7a4bc2", "#f6c945"]],
    beanie: [["#d62f3a", "#ffffff"], ["#2f8f5a", "#f6c945"], ["#3d6fb6", "#ffffff"]],
    scarf: [["#d62f3a", "#ffffff"], ["#2f8f5a", "#f6c945"], ["#3d6fb6", "#ffffff"]],
    earmuffs: [["#f4a6c8", "#8a8a9a"], ["#ffffff", "#d62f3a"], ["#9fd0ff", "#3d6fb6"]],
    antlers: [["#8a5a2b", "#2f8f5a"], ["#6e4422", "#d62f3a"], ["#a8703a", "#f6c945"]],
    crown: [["#f6c945", "#d62f3a"], ["#d9d9e8", "#3d6fb6"], ["#e8a87c", "#2f8f5a"]],
    wreath: [["#2f7a4a", "#d62f3a"], ["#3a8f40", "#f6c945"], ["#2a6a44", "#ffffff"]],
    gingerbread: [["#b8743a", "#ffffff"], ["#a8642a", "#f4a6c8"], ["#c0803e", "#9fd0ff"]],
    window: [["#8a5a2b", "#ffffff"], ["#f2f2f2", "#9fd0ff"], ["#2f7a4a", "#ffffff"]],
    jumper: [["#d62f3a", "#ffffff", "zigzag"], ["#2f8f5a", "#d62f3a", "trees"], ["#24365e", "#ffffff", "snowflakes"]],
    partyhat: [["#7a4bc2", "#f6c945"], ["#e75a8f", "#9fd0ff"], ["#2aa7b0", "#f6c945"]],
  };
  const pal = (key, v) => { const list = PAL[key] || [["#d62f3a", "#ffffff"]]; return list[(Number(v) || 0) % list.length]; };

  const flake = (x, y, s, c) => `<path d="M${x} ${y - s}v${s * 2}M${x - s * 0.87} ${y - s / 2}l${s * 1.73} ${s}M${x - s * 0.87} ${y + s / 2}l${s * 1.73} ${-s}" stroke="${c}" stroke-width="${Math.max(1, s / 3)}" stroke-linecap="round" fill="none"/>`;

  function jumperArt(base, accent, pattern) {
    let motif = "";
    if (pattern === "zigzag") motif = `<path d="M-56 58 l8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8" stroke="${accent}" stroke-width="4" fill="none" stroke-linejoin="round"/>`;
    else if (pattern === "snowflakes") motif = [-40, -14, 14, 40].map((x, i) => flake(x, i % 2 ? 62 : 54, 6, accent)).join("");
    else if (pattern === "stripes") motif = `<rect x="-62" y="50" width="124" height="6" fill="${accent}"/><rect x="-64" y="64" width="128" height="6" fill="${accent}"/>`;
    else if (pattern === "hearts") motif = [-40, -14, 14, 40].map((x) => `<path d="M${x} ${64}c-6-4-9-7-9-11a4.5 4.5 0 0 1 9-2 4.5 4.5 0 0 1 9 2c0 4-3 7-9 11z" fill="${accent}"/>`).join("");
    else motif = [-40, -14, 14, 40].map((x) => `<path d="M${x} 46l9 14h-5l7 9h-22l7-9h-5z" fill="${accent}"/>`).join("");
    return `<path d="M-64 80Q-62 42-24 34L24 34Q62 42 64 80Z" fill="${base}"/>${motif}
      <path d="M-24 34Q0 46 24 34" stroke="${accent}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  }

  // Caro's painted looks (docs/avatar/advent/*.webp): where each sits around the face, in face units (radius 40),
  // its picture size in pixels, and whether it goes behind the face. tint: the look comes in three colours
  // (the second and third are the same picture with its colours turned round the colour wheel).
  const KIT = "avatar/advent/kit/";

  const PAINTED = {
    santa: { x: -49, y: -94, w: 125, size: [400, 320], tint: true },
    elf: { x: -58, y: -79, w: 130, size: [400, 253] },
    beanie: { x: -45, y: -116, w: 90, size: [132, 148], tint: true },
    earmuffs: { x: -62, y: -78, w: 124, size: [295, 257], tint: true },
    antlers: { x: -65, y: -94, w: 130, size: [365, 222], back: true },
    crown: { x: -50, y: -68, w: 100, size: [267, 146] },
    scarf: { x: -46, y: 16, w: 92, size: [272, 300], tint: true },
    jumper: { x: -75, y: 22, w: 150, size: [154, 87], tint: true },
    wreath: { x: -87, y: -80.5, w: 177, size: [400, 380] },
    gingerbread: { x: -80.4, y: -79, w: 159, size: [361, 338] },
    window: { x: -70, y: -56, w: 140, size: [137, 122] },
    partyhat: { x: -36, y: -96, w: 76, size: [257, 296] },
  };
  const TINTS = ["", "hue-rotate(115deg)", "hue-rotate(215deg)"];
  function painted(key, v) {
    const p = PAINTED[key];
    const h = +(p.w * p.size[1] / p.size[0]).toFixed(1);
    const tint = p.tint ? TINTS[(Number(v) || 0) % TINTS.length] : "";
    const img = `<image href="avatar/advent/${key}.webp" x="${p.x}" y="${p.y}" width="${p.w}" height="${h}"${tint ? ` style="filter:${tint}"` : ""}/>`;
    return p.back ? { back: img } : { front: img };
  }

  // The knitted jumper (docs/avatar/advent/knit, cut from Caro's sheets): eight plain jumpers of one shape; a trim
  // colour for the collar, cuffs and hem; a patterned band round the chest (with matching bands above the cuffs) and a
  // big picture, each in its own thread; up to three add-ons; and a name knitted on the back. Everything is drawn in
  // the jumper's own 360 x 320 pixels. The colourful parts are shaded with that jumper's stitches and folds
  // (knit-shade, hard-light) so they look knitted in, not printed on.
  const KNIT_DIR = "avatar/advent/knit/";
  const KNIT = {
    bases: [["red", "Red"], ["green", "Forest green"], ["navy", "Navy"], ["cream", "Cream"], ["pink", "Pink"], ["black", "Charcoal"], ["lilac", "Lilac"], ["sky", "Sky blue"]],
    trims: [["", "Same as the jumper"], ["cream", "Cream", "#efe4cc"], ["red", "Red", "#c8262f"], ["green", "Green", "#2c7a45"], ["navy", "Navy", "#243868"], ["gold", "Gold", "#e0ad3a"], ["black", "Charcoal", "#2c2b30"]],
    bands: [["zigzag", "Zigzag"], ["hearts", "Hearts"], ["snowflakes", "Snowflakes"], ["trees", "Trees"], ["dots", "Dots"], ["stripes", "Stripes"]],
    motifs: [["reindeer", "Reindeer"], ["tree", "Tree"], ["snowflake", "Snowflake"], ["star", "Star"], ["heart", "Heart"], ["bow", "Bow"], ["cat", "Cat"], ["gingerbread", "Gingerbread"], ["candycane", "Candy cane"], ["snowman", "Snowman"], ["pudding", "Pudding"], ["present", "Present"]],
    threads: [["cream", "Cream", "#f3e9d2"], ["red", "Red", "#cc2834"], ["gold", "Gold", "#ecb83e"], ["green", "Green", "#2c8048"], ["navy", "Navy", "#243868"]],
    addons: [["lights", "Fairy lights"], ["redbeads", "Red beads"], ["goldbeads", "Gold beads"], ["holly", "Holly"], ["bow", "Bow"], ["star", "Star"], ["bobble", "Bobble nose"]],
    maxAddons: 3,
    maxName: 10,
  };
  // The width of each of Caro's knitted letters (knit-letter-*.webp, 72 high).
  const LETTER_W = { A: 73, B: 58, C: 64, D: 66, E: 51, F: 54, G: 70, H: 64, I: 42, J: 59, K: 69, L: 60, M: 79, N: 68, O: 73, P: 67, Q: 73, R: 66, S: 58, T: 66, U: 70, V: 75, W: 87, X: 72, Y: 64, Z: 70 };
  const isKnit = (j) => Boolean(j && Number.isInteger(j.base) && j.base >= 0 && j.base < KNIT.bases.length);
  const pickOf = (list, v, fallback = "") => (list.some(([k]) => k === v) ? v : fallback);
  // What a saved jumper actually shows (anything unknown is left out).
  function knitParts(j) {
    const thread = pickOf(KNIT.threads, j.thread, "cream");
    const motif = pickOf(KNIT.motifs, j.motif);
    const addons = [...new Set(Array.isArray(j.addons) ? j.addons : [])].filter((k) => KNIT.addons.some(([a]) => a === k) && (k !== "bobble" || motif === "reindeer")).slice(0, KNIT.maxAddons);
    return {
      base: j.base, thread, motif, addons,
      motifThread: pickOf(KNIT.threads, j.motifThread, thread),
      band: pickOf(KNIT.bands, j.band),
      trim: KNIT.trims.find(([k]) => k && k === j.trim) || null,
      name: String(j.name || "").toUpperCase().replace(/[^A-Z ]/g, "").replace(/ +/g, " ").trim().slice(0, KNIT.maxName).trim(),
    };
  }
  const MOTIF_BOX = (band) => { const w = band ? 108 : 137; const cy = band ? 211 : 176; return [180 - w / 2, cy - w / 2, w, w]; };
  const knitImg = (file, x, y, w, h, extra = "") => `<image href="${KNIT_DIR}${file}.webp" x="${x}" y="${y}" width="${w}" height="${h}"${extra}/>`;
  const FULL = (file, cls = "", extra = "") => knitImg(file, 0, 0, 360, 320, `${cls ? ` class="${cls}"` : ""}${extra}`);
  const MIRROR = ' transform="matrix(-1 0 0 1 360 0)"';
  // A coloured part (the trim) laid over the jumper through a mask picture, shaded with the jumper's stitches.
  function tinted(maskFile, hex, base, mirror = false) {
    const id = nextId("ktm");
    return `<g style="isolation:isolate"><mask id="${id}" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="360" height="320">${FULL(maskFile, "", mirror ? MIRROR : "")}</mask>
      <rect class="xm-knit-trim" width="360" height="320" fill="${hex}" mask="url(#${id})"/>${FULL(`knit-shade-${base}`, "", `${mirror ? MIRROR : ""} mask="url(#${id})" style="mix-blend-mode:hard-light"`)}</g>`;
  }
  // The pattern pieces (already in their thread colours), shaded with the jumper's stitches.
  function knitted(pieces, base, mirror = false) {
    if (!pieces.length) return "";
    const id = nextId("knit");
    const wobble = nextId("kwob");
    return `<g class="xm-knit-pattern" style="isolation:isolate"><filter id="${wobble}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="1" seed="7"/><feDisplacementMap in="SourceGraphic" scale="1.6"/></filter>
      <mask id="${id}" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="360" height="320">${pieces.join("")}</mask>
      <g filter="url(#${wobble})">${pieces.join("")}</g>${FULL(`knit-shade-${base}`, "", `${mirror ? MIRROR : ""} mask="url(#${id})" style="mix-blend-mode:hard-light"`)}</g>`;
  }
  // Fairy lights across the shoulders: a wire and painted bulbs that twinkle (advent.css .xm-knit-bulb).
  function fairyLights() {
    const at = (t) => { const u = 1 - t; return [u * u * 58 + 2 * u * t * 180 + t * t * 302, u * u * 64 + 2 * u * t * 132 + t * t * 64]; };
    const colours = ["red", "green", "yellow", "blue", "amber"];
    const bulbs = Array.from({ length: 9 }, (_, i) => {
      const t = (i + 0.5) / 9; const [x, y] = at(t); const tilt = (t - 0.5) * -40;
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)})"><image class="xm-knit-bulb" style="animation-delay:-${((i * 0.37) % 1.6).toFixed(2)}s" href="${KIT}bulb-${colours[i % colours.length]}.webp" x="-8" y="-3" width="16" height="27"/></g>`;
    }).join("");
    return `<path d="M58 64Q180 132 302 64" fill="none" stroke="#243a2a" stroke-width="2.2" stroke-linecap="round"/>${bulbs}`;
  }
  // Extras round the neck (beads, the bow) go over the collar; the rest sit on the body.
  const NECK_ADDONS = new Set(["redbeads", "goldbeads", "bow"]);
  function addonsSvg(k, where = "all", worn = false) {
    const out = [];
    for (const a of k.addons.filter((x) => where === "all" || (where === "neck") === NECK_ADDONS.has(x))) {
      if (a === "redbeads" || a === "goldbeads") out.push(`<image href="${KIT}garland-gold.webp" x="88" y="38" width="184" height="52" preserveAspectRatio="none"${worn ? ' transform="matrix(0.62 0 0 1 68.4 2)"' : ""}${a === "redbeads" ? ' style="filter:hue-rotate(-50deg) saturate(1.8) brightness(0.9)"' : ""}/>`);
      if (a === "holly") out.push(`<image href="${KIT}cm-holly.webp" x="226" y="86" width="50" height="50"/>`);
      if (a === "star") out.push(`<image href="${KIT}cm-star.webp" x="86" y="88" width="44" height="44"/>`);
      if (a === "bow") out.push(`<image href="${KIT}cm-bow-red.webp" x="155" y="62" width="50" height="50"/>`);
      if (a === "lights") out.push(fairyLights());
      if (a === "bobble") {
        const [mx, my, mw] = MOTIF_BOX(k.band); const id = nextId("kbob");
        const r = mw * 0.085; const cx = mx + mw * 0.5; const cy = my + mw * 0.72;
        out.push(`<radialGradient id="${id}" cx="0.38" cy="0.35" r="0.7"><stop offset="0" stop-color="#ff8a8a"/><stop offset="0.45" stop-color="#e0262f"/><stop offset="1" stop-color="#8a0f16"/></radialGradient>
          <circle cx="${cx}" cy="${cy + r * 0.25}" r="${r}" fill="rgba(0,0,0,0.25)"/><circle class="xm-knit-bobble" cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`);
      }
    }
    return out.length ? `<g class="xm-knit-addons">${out.join("")}</g>` : "";
  }
  // A knitted jumper as two svg layers in the jumper's own pixels: "back" (under the face) and "front" (the jumper
  // with its neck opening cut out, so the head comes up out of the collar, then everything on it).
  // worn: the copy with the neckline pulled in round a painted neck (knit/*-w.webp)
  function knitLayersOf(j, worn = false) {
    const k = knitParts(j);
    const b = worn ? `${k.base}-w` : k.base;
    const pieces = [];
    if (k.band) pieces.push(FULL(`knit-band-${k.band}-${k.thread}`, "xm-knit-band"), FULL(`knit-cuff-${k.band}-${k.thread}`, "xm-knit-band"));
    if (k.motif) { const [x, y, w, h] = MOTIF_BOX(k.band); pieces.push(knitImg(`knit-motif-${k.motif}-${k.motifThread}`, x, y, w, h, ' class="xm-knit-motif"')); }
    const body = FULL(`knit-jumper-front-${b}`, "xm-knit-base") + (k.trim ? tinted(`knit-trim-front-${b}`, k.trim[2], b) : "") + knitted(pieces, b);
    return {
      back: FULL(`knit-jumper-${b}`, "xm-knit-base") + (k.trim ? tinted(`knit-trim-${b}`, k.trim[2], b) : ""),
      front: body + addonsSvg(k),
      // for a painted head with its own neck: the body goes under the head, and just the collar ring over the neck
      body: body + addonsSvg(k, "body"),
      collar: FULL(`knit-collar-${b}`) + (k.trim ? tinted(`knit-trim-collar-${b}`, k.trim[2], b) : "") + addonsSvg(k, "neck", worn),
    };
  }
  const place = (x, y, w, h, inner) => `<g transform="translate(${x} ${y}) scale(${+(w / 360).toFixed(5)} ${+(h / 320).toFixed(5)})">${inner}</g>`;
  function knitSvg(j, x, y, w, h) {
    const l = knitLayersOf(j);
    return { back: place(x, y, w, h, l.back), front: place(x, y, w, h, l.front) };
  }
  // The back of it: the jumper turned round, with the band and the name knitted across it.
  function knitBackSvg(j) {
    const k = knitParts(j);
    const pieces = [];
    if (k.band) pieces.push(FULL(`knit-band-${k.band}-${k.thread}`, "", MIRROR), FULL(`knit-cuff-${k.band}-${k.thread}`, "", MIRROR));
    if (k.name) {
      // Caro's knitted letters, side by side, shrunk to fit across the back
      let lh = 54; const gap = -3; const space = 20;
      const widthOf = (h) => [...k.name].reduce((t, c) => t + (c === " " ? space * h / 54 : LETTER_W[c] * h / 72 + gap), 0);
      const fit = 300 / widthOf(lh); if (fit < 1) lh *= fit;
      let x = 180 - widthOf(lh) / 2; const y = (k.band ? 214 : 178) - lh / 2;
      for (const c of k.name) {
        if (c === " ") { x += space * lh / 54; continue; }
        const w = LETTER_W[c] * lh / 72;
        pieces.push(knitImg(`knit-letter-${c}-${k.motifThread}`, +x.toFixed(1), +y.toFixed(1), +w.toFixed(1), +lh.toFixed(1)));
        x += w + gap;
      }
    }
    return FULL(`knit-jumper-${k.base}`, "", MIRROR) + (k.trim ? tinted(`knit-trim-${k.base}`, k.trim[2], k.base, true) : "") + knitted(pieces, k.base, true);
  }
  // Where the jumper sits round a face of radius 40 at 0,0: the chin goes down inside the collar.
  const KNIT_ON = [-60, 17, 120, 120 * 320 / 360];
  // A jumper on its own (option buttons, "Your December", the team's washing line), in a 360 x 320 box.
  const knitAlone = (j) => { const l = knitLayersOf(j); return l.back + l.front; };
  const knitBack = (j) => knitBackSvg(j);
  // Caro's painted heads with their necks (people/<name>/knit-head.webp, 420 high): [width, the middle of the neck].
  const KNIT_HEADS = { caroline: [451, 212], ben: [385, 191], grant: [369, 191], jane: [445, 225], jasmine: [458, 230], jason: [342, 179], nora: [345, 173], norman: [330, 179], selene: [389, 206] };
  const HEAD_SCALE = 0.6; // jumper pixels per head pixel
  // The colour at the bottom of each neck (Nora's scarf), to fill the collar opening round it.
  const NECK_COLOUR = { caroline: "#f9a977", ben: "#faa774", grant: "#f9a875", jane: "#faab76", jasmine: "#fbab76", jason: "#fbab79", nora: "#d36770", norman: "#f6a777", selene: "#f2a374" };
  // The base of the neck inside the collar: the person's own colour, in the collar's shadow.
  function neckFill(base, colour) {
    const id = nextId("kneck"); const g = nextId("kneckg");
    return `<mask id="${id}" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="360" height="320">${FULL(`knit-hole-${base}`)}</mask>
      <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a160c" stop-opacity="0.5"/><stop offset="0.55" stop-color="#3a160c" stop-opacity="0.18"/><stop offset="1" stop-color="#3a160c" stop-opacity="0.32"/></linearGradient>
      <g mask="url(#${id})"><rect width="360" height="100" fill="${colour}"/><rect width="360" height="100" fill="url(#${g})"/></g>`;
  }
  // Someone wearing it, as a whole svg (the designer's big picture). A painted person stands in it: their head and
  // neck sit on the jumper's body and the collar ring goes round the neck. Anyone else's photo comes up out of the collar.
  const knitWorn = (who, j, width = 240) => {
    const ch = characterOf(who);
    const l = knitLayersOf(j, Boolean(ch && KNIT_HEADS[ch]));
    const svg = (inner) => `<svg class="xm-knit-worn" viewBox="-66 -52 132 178" width="${width}" height="${Math.round(width * 178 / 132)}" aria-hidden="true">${inner}</svg>`;
    const at = (inner) => place(...KNIT_ON, inner);
    if (ch && KNIT_HEADS[ch]) {
      const [w, neck] = KNIT_HEADS[ch];
      const head = `<image href="${PEOPLE}${ch}/knit-head.webp?v=${ART_V}" x="${+(180 - neck * HEAD_SCALE).toFixed(1)}" y="${+(68 - 420 * HEAD_SCALE).toFixed(1)}" width="${+(w * HEAD_SCALE).toFixed(1)}" height="${420 * HEAD_SCALE}"/>`;
      const fill = neckFill(`${knitParts(j).base}-w`, NECK_COLOUR[ch] || "#f6a777");
      return svg(`<g class="xm-knit-on">${at(l.back + l.body)}</g><g class="xm-knit-head">${at(fill + head)}</g><g class="xm-knit-on"><g class="xm-knit-collar">${at(l.collar)}</g></g>`);
    }
    const p = person(who);
    let face_ = face(p, 0, 0, 40);
    if (p.image) {
      const id = nextId("khead"); const blur = nextId("kblur");
      face_ = `<filter id="${blur}"><feGaussianBlur stdDeviation="1.6"/></filter><mask id="${id}" maskUnits="userSpaceOnUse" x="-80" y="-80" width="160" height="160"><g filter="url(#${blur})" fill="#fff"><ellipse cx="0" cy="-4" rx="44" ry="50"/><rect x="-31" y="0" width="62" height="56"/></g></mask>
        <g mask="url(#${id})"><image href="${esc(p.image)}" x="-44" y="-46" width="88" height="96" preserveAspectRatio="xMidYMin slice"/></g>`;
    }
    return svg(`<g class="xm-knit-on">${at(l.back)}</g><g class="xm-knit-head">${face_}</g><g class="xm-knit-on">${at(l.front)}</g>`);
  };

  const LOOKS = {
    ...Object.fromEntries(Object.keys(PAINTED).map((k) => [k, (v) => painted(k, v)])),
    // The jumper designer: a jumper knitted from Caro's parts, or one of her 13 painted classics, under the face.
    "jumper-own": (v, design) => {
      const j = design && design.jumper;
      if (isKnit(j)) return knitSvg(j, ...KNIT_ON);
      const n = Math.min(13, Math.max(1, Number(j && j.sweater) || 2));
      return { back: `<image href="avatar/advent/kit/sweater-${n}.webp" x="-54" y="27" width="108" height="96" preserveAspectRatio="xMidYMin meet"/>` };
    },
  };
  const LOOK_KEYS = Object.keys(LOOKS);

  function lookParts(key, variant, design) {
    const fn = LOOKS[key];
    return fn ? fn(variant, design) : { front: "", back: "" };
  }

  // A face wearing a look, as a whole svg (for the door window and pickers).
  function wearing(who, key, variant, design, size = 180) {
    const p = person(who);
    const parts = lookParts(key, variant, design);
    return `<svg class="xm-wearing" viewBox="-100 -120 200 245" width="${size}" height="${Math.round(size * 245 / 200)}" aria-hidden="true">${parts.back || ""}${face(p, 0, 0, 40)}${parts.front || ""}</svg>`;
  }

  // Just the look, laid over a small round picture elsewhere in the app (the picture itself is the box -40..40,
  // and the svg is three times its size: advent.css).
  function decor(key, variant, design) {
    const parts = lookParts(key, variant, design);
    // The back layer (antlers, ears, a jumper) sits under the picture; the front layer over it.
    return {
      back: parts.back ? `<svg class="av-decor av-decor-back" viewBox="-120 -120 240 240" aria-hidden="true">${parts.back}</svg>` : "",
      front: parts.front ? `<svg class="av-decor" viewBox="-120 -120 240 240" aria-hidden="true">${parts.front}</svg>` : "",
    };
  }

  /* ---------- scenes (320 x 220) ---------- */


  const SCENES = {
    // Built from Caro's snowman kit; the person's face is the head.
    snowman(p, v) {
      const bg = ["#d8ecfb", "#fbe3ea", "#24305a"][(Number(v) || 0) % 3];
      const hat = ["hat-top-red", "hat-santa", "hat-beanie-blue"][(Number(v) || 0) % 3];
      const scarf = ["scarf-red", "scarf-green", "scarf-blue"][(Number(v) || 0) % 3];
      const flakes = Array.from({ length: 10 }, (_, i) => `<image class="xm-flake" style="animation-delay:-${(i * 0.6).toFixed(1)}s;animation-duration:${6 + (i % 3)}s" href="${KIT}snowflake.webp" x="${(i * 61) % 300}" y="${(i * 37) % 200}" width="${10 + (i % 3) * 4}" height="${10 + (i % 3) * 4}"/>`).join("");
      return `<rect width="320" height="220" fill="${bg}"/>${flakes}
        <image href="${KIT}sb-mound.webp" x="-30" y="160" width="380" height="100" preserveAspectRatio="none"/>
        <g transform="translate(160 216) scale(0.88) translate(-160 -216)">
        <image href="${KIT}arm.webp" x="62" y="86" width="64" height="50"/>
        <image href="${KIT}arm.webp" x="194" y="86" width="64" height="50" transform="scale(-1 1) translate(-452 0)"/>
        <image href="${KIT}ball-bottom.webp" x="98" y="118" width="124" height="100"/>
        <image href="${KIT}ball-mid.webp" x="114" y="72" width="92" height="74"/>
        <g class="xm-bob"><image href="${KIT}ball-head.webp" x="120" y="18" width="80" height="72"/>${face(p, 160, 56, 26)}<image href="${KIT}${hat}.webp" x="122" y="-6" width="76" height="44"/></g>
        <image href="${KIT}${scarf}.webp" x="126" y="74" width="68" height="56"/></g>`;
    },
  };

  // Caro's painted scenes (docs/avatar/advent/scene/). Each has its own size; the face goes in the glowing circle
  // she left for it (found by measuring the pictures). Snow and sparkles drift over the top.
  const SCN = "avatar/advent/scene/";
  const drift = (n, w, h, size = 14) => Array.from({ length: n }, (_, i) => `<image class="xm-flake" style="animation-delay:-${(i * 0.7).toFixed(1)}s;animation-duration:${7 + (i % 4)}s" href="${KIT}snowflake.webp" x="${(i * 97) % (w - 20)}" y="${(i * 53) % (h - 20)}" width="${size + (i % 3) * 5}" height="${size + (i % 3) * 5}" opacity=".85"/>`).join("");
  const twinkles = (spots, size = 26) => spots.map(([x, y], i) => `<image class="xm-twinkle" style="animation-delay:-${(i * 0.5).toFixed(1)}s" href="${KIT}st-sparkles.webp" x="${x}" y="${y}" width="${size}" height="${size * 1.28}"/>`).join("");
  const PAINTED_SCENES = {
    bauble: (p) => ({ w: 416, h: 416, body: `<image href="${SCN}bauble.webp" width="416" height="416"/>
      <g class="xm-breathe" style="transform-origin:208px 265px">${face(p, 208.5, 265, 82)}</g>${twinkles([[96, 160], [300, 330], [326, 190]])}${drift(8, 416, 416)}` }),
    giftbox: (p) => ({ w: 420, h: 420, body: `<image href="${SCN}giftbox.webp" width="420" height="420"/>
      <g class="xm-peek2" style="transform-origin:210px 320px">${face(p, 210, 247, 74)}</g>${twinkles([[110, 150], [300, 120], [330, 260], [80, 260]], 30)}` }),
    fireplace: (p) => ({ w: 416, h: 416, body: `<image href="${SCN}fireplace.webp" width="416" height="416"/>
      <ellipse class="xm-fireglow2" cx="194" cy="226" rx="96" ry="70" fill="url(#advFire)"/>
      <defs><radialGradient id="advFire"><stop offset="0" stop-color="#ffcf6a" stop-opacity=".55"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient></defs>
      <g class="xm-steam"><path d="M90 282q-6-9 0-18t0-18M104 280q-6-9 0-18t0-18" stroke="#ffffff" stroke-opacity=".75" stroke-width="3" fill="none" stroke-linecap="round"/></g>
      ${face(p, 312.5, 285, 37)}` }),
    sleigh: (p) => ({ w: 640, h: 360, body: `<defs><linearGradient id="advDusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9def0"/><stop offset="1" stop-color="#f4ecef"/></linearGradient></defs>
      <rect width="640" height="360" fill="url(#advDusk)"/>${drift(10, 640, 300, 16)}
      <image href="${KIT}sb-mound.webp" x="-60" y="250" width="760" height="150" preserveAspectRatio="none"/>
      <g class="xm-glide"><image href="${SCN}sleigh.webp" x="0" y="0" width="456" height="320"/>${face(p, 300, 93.5, 48.5)}</g>` }),
    globe: (p) => ({ w: 498, h: 540, body: `<g class="xm-globe" style="transform-origin:249px 420px"><image href="${SCN}globe.webp" width="498" height="520"/>
      ${face(p, 250.3, 202, 98)}
      <clipPath id="advGlobeClip"><circle cx="249" cy="215" r="200"/></clipPath>
      <g clip-path="url(#advGlobeClip)">${Array.from({ length: 22 }, (_, i) => `<circle class="xm-globe-flake" style="animation-delay:-${(i * 0.31).toFixed(2)}s" cx="${70 + ((i * 41) % 360)}" cy="${40 + ((i * 29) % 320)}" r="${2.5 + (i % 3)}" fill="#ffffff"/>`).join("")}</g></g>` }),
    sled: (p) => ({ w: 640, h: 640, body: `<image href="${SCN}hill.webp" width="640" height="640"/>
      <g class="xm-sledride"><g transform="translate(-75 -60)"><image href="${SCN}sled.webp" width="150" height="95"/>${face(p, 82, 18, 30)}
        <image href="${KIT}scarf-red.webp" x="58" y="38" width="48" height="40"/></g></g>${drift(8, 640, 640, 16)}` }),
    // Christmas morning, as a little story: the room is dark before dawn with only the tree lights glowing, then the sun
    // comes up in the window and warm light fills the room. A big present in front wobbles, bursts open in confetti
    // and you pop out of it (your painted gingerbread self if Caro drew you, otherwise your picture in a Santa hat),
    // with you as the star on the tree too. The ribbon with the greeting drops in last. A still copy (the download)
    // shows the end: you in front of the tree, the present opened.
    "finale-christmas": (p, v, name) => {
      const ch = characterOf(p);
      const first = esc(String(name || "").split(" ")[0]);
      const orns = [["orn-red", 168, 140], ["orn-gold", 236, 150], ["orn-blue", 140, 214], ["orn-candycane", 206, 196], ["orn-stripe", 262, 226], ["orn-star", 178, 262],
        ["orn-snowman", 120, 290], ["orn-green", 238, 290], ["orn-reindeer", 286, 314], ["orn-snowflake", 104, 340]];
      const hang = orns.map(([o, x, y], i) => `<g class="xm-tg-swing" style="transform-origin:${x}px ${y - 4}px;animation-delay:-${(i * 0.7).toFixed(1)}s"><line x1="${x}" y1="${y - 4}" x2="${x}" y2="${y + 3}" stroke="#a7843a" stroke-width="1.1"/><image href="${KIT}${o}.webp" x="${x - 13}" y="${y + 1}" width="26" height="32" preserveAspectRatio="xMidYMin meet"/></g>`).join("");
      const drapes = garlandOn({ x: 140, y: 182 }, { x: 262, y: 190 }, "gold").html + garlandOn({ x: 100, y: 276 }, { x: 300, y: 284 }, "red").html
        + lightsOn({ x: 152, y: 132 }, { x: 250, y: 138 }, true, 0).html + lightsOn({ x: 116, y: 236 }, { x: 286, y: 242 }, true, 2).html + lightsOn({ x: 86, y: 326 }, { x: 314, y: 330 }, true, 4).html;
      const gift = (src, x, y, w, hue = 0) => `<ellipse cx="${x}" cy="${y - 1}" rx="${w * 0.42}" ry="4" fill="#000" fill-opacity="0.22"/><image href="${src}" x="${x - w / 2}" y="${y - w}" width="${w}" height="${w}" preserveAspectRatio="xMidYMax meet"${hue ? ` filter="url(#cmHue${hue})"` : ""}/>`;
      const P = "avatar/advent/present.webp"; const G = `${KIT}st-gift.webp`;
      const pile = gift(G, 152, 412, 34) + gift(P, 252, 414, 38, 250) + gift(P, 62, 460, 58) + gift(G, 104, 452, 40, 250) + gift(P, 340, 462, 62, 140) + gift(G, 296, 446, 36);
      // The confetti that bursts out of the big present.
      const colours = ["#d62f3a", "#f6c945", "#2f8f5a", "#ffffff", "#7cc4ff", "#f4a6c8"];
      const confetti = Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2; const dist = 70 + (i % 4) * 26;
        return `<rect class="xm-cm-conf" x="197" y="392" width="${i % 3 ? 6 : 8}" height="${i % 3 ? 9 : 5}" rx="1.5" fill="${colours[i % colours.length]}" opacity="0" style="--dx:${Math.round(Math.cos(a) * dist)}px;--dy:${Math.round(Math.sin(a) * dist * 0.85 - 70)}px;--r:${(i * 67) % 360}deg;animation-delay:${(2.65 + (i % 5) * 0.03).toFixed(2)}s"/>`;
      }).join("");
      const me = ch
        ? `<image href="${charImg(ch, "gingerbread")}" x="125" y="300" width="150" height="168" preserveAspectRatio="xMidYMax meet"/>`
        : `<g transform="translate(130 320)">${wearing(p, "santa", v || 0, null, 140)}</g>`;
      // Caro painted the six of us in Christmas pyjamas with a pet each: you kneel, curious, by a present that
      // wobbles and hops, the lid flies off, your pet pops up out of the tissue paper and jumps into your arms.
      // The still copy (download) is the end: you hugging your pet, the box open, the lid on the floor.
      const pets = ch ? (() => {
        const M = "avatar/advent/morning/";
        const pal = ["#d62f3a", "#f6c945", "#2f8f5a", "#ffffff", "#7cc4ff", "#f4a6c8"];
        const pop = Array.from({ length: 24 }, (_, i) => {
          const a = (i / 24) * Math.PI * 2; const dist = 60 + (i % 4) * 22;
          return `<rect class="xm-cm-conf" x="120" y="378" width="${i % 3 ? 6 : 8}" height="${i % 3 ? 9 : 5}" rx="1.5" fill="${pal[i % pal.length]}" opacity="0" style="--dx:${Math.round(Math.cos(a) * dist)}px;--dy:${Math.round(Math.sin(a) * dist * 0.8 - 60)}px;--r:${(i * 67) % 360}deg;animation-delay:${(2.45 + (i % 5) * 0.03).toFixed(2)}s"/>`;
        }).join("");
        const hearts = [[290, 300, 16, 0], [320, 284, 12, 0.7], [264, 286, 11, 1.3]].map(([x, y, s, d]) => `<image class="xm-pm-heart" style="animation-delay:${(3.9 + d).toFixed(1)}s" href="${M}heart.webp" x="${x}" y="${y}" width="${s}" height="${s}"/>`).join("");
        return `<clipPath id="pmBox"><rect x="46" y="200" width="160" height="190"/></clipPath>
          <ellipse cx="257" cy="464" rx="58" ry="6" fill="#000" fill-opacity="0.22"/><ellipse cx="123" cy="465" rx="56" ry="6" fill="#000" fill-opacity="0.25"/>
          <g class="xm-pm-curious" opacity="0"><image href="${charImg(ch, "morning-curious")}" x="192" y="290" width="130" height="175" preserveAspectRatio="xMidYMax meet"/></g>
          <g class="xm-pm-box"><image href="${M}box.webp" x="68" y="371" width="110" height="94" preserveAspectRatio="xMidYMax meet"/></g>
          <g clip-path="url(#pmBox)"><g class="xm-pm-tissue"><image href="${M}tissue.webp" x="80" y="342" width="86" height="62"/></g>
            <g class="xm-pm-peek" opacity="0"><image href="${charImg(ch, "pet")}" x="87" y="314" width="72" height="86" preserveAspectRatio="xMidYMax meet"/></g></g>
          <g transform="translate(66 450)"><g class="xm-pm-lid"><g transform="rotate(-14) scale(0.8)"><image href="${M}lid.webp" x="-55" y="-40" width="110" height="81"/></g></g></g>
          ${pop}
          <g class="xm-pm-hug"><image href="${charImg(ch, "morning-hold")}" x="182" y="285" width="150" height="180" preserveAspectRatio="xMidYMax meet"/></g>
          <g class="xm-pm-held" opacity="0"><image href="${charImg(ch, "pet")}" x="227" y="346" width="60" height="66" preserveAspectRatio="xMidYMax meet"/></g>
          ${hearts}`;
      })() : "";
      const morningPile = gift(G, 152, 412, 34) + gift(P, 252, 414, 38, 250) + gift(P, 364, 462, 44) + gift(G, 330, 466, 26, 250);
      return { w: 400, h: 510, body: `${treeRoom('<filter id="cmHue140"><feColorMatrix type="hueRotate" values="140"/></filter><filter id="cmHue250"><feColorMatrix type="hueRotate" values="250"/></filter><linearGradient id="cmBeam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3cf" stop-opacity="0.85"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></linearGradient><linearGradient id="cmRibbon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d23a48"/><stop offset="1" stop-color="#9c1f2c"/></linearGradient><radialGradient id="cmSpot" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff1c2" stop-opacity="0.75"/><stop offset="1" stop-color="#fff1c2" stop-opacity="0"/></radialGradient>', { morning: true, dawn: true })}
        <polygon class="xm-cm-beam" points="40,80 120,70 380,470 170,470" fill="url(#cmBeam)" opacity="0.5" pointer-events="none"/>
        <polygon class="xm-cm-beam" style="animation-delay:-2.5s" points="60,110 118,100 270,470 140,470" fill="url(#cmBeam)" opacity="0.4" pointer-events="none"/>
        <rect class="xm-cm-dark" width="400" height="470" fill="#0b1433" opacity="0" pointer-events="none"/>
        ${drapes}${hang}${ch ? morningPile : pile}
        <ellipse cx="200" cy="410" rx="120" ry="80" fill="url(#cmSpot)" pointer-events="none"/>
        ${ch ? pets : `<ellipse cx="200" cy="464" rx="62" ry="7" fill="#000" fill-opacity="0.22"/>
        <g class="xm-cm-me">${me}</g>
        <g class="xm-cm-box" opacity="0"><image href="${P}" x="130" y="334" width="140" height="132" preserveAspectRatio="xMidYMax meet"/></g>
        ${confetti}`}
        <g class="xm-cm-star" style="transform-origin:200px 46px"><circle cx="200" cy="46" r="52" fill="url(#tgStarGlow)"/><image href="${KIT}star-top.webp" x="160" y="8" width="80" height="85"/><circle cx="200" cy="43" r="19" fill="#f6c945"/>${face(p, 200, 43, 17)}</g>
        ${twinkles([[18, 190], [360, 180]], 22)}
        <rect y="470" width="400" height="40" fill="#5b1820"/><rect y="470" width="400" height="3" fill="#f6c945" opacity="0.7"/>
        <g class="xm-cm-banner" style="transform-origin:200px 488px${ch ? ";animation-delay:4.3s" : ""}"><path d="M30 480 L62 472 L338 472 L370 480 L346 489 L370 498 L338 506 L62 506 L30 498 L54 489 Z" fill="url(#cmRibbon)"/>
          <path d="M62 475 L338 475 L338 503 L62 503 Z" fill="none" stroke="#f6c945" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.8"/>
          <text x="200" y="495" text-anchor="middle" font-size="17" font-weight="800" fill="#fff6e3" font-family="inherit">Merry Christmas, ${first}!</text></g>` };
    },
    "finale-newyear": (p, v, name) => ({ w: 420, h: 420, body: `<defs><radialGradient id="advNight" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#2c3566"/><stop offset="1" stop-color="#11152b"/></radialGradient></defs>
      <rect width="420" height="420" fill="url(#advNight)"/>
      ${[[60, 50, 70, 0], [300, 40, 80, 0.8], [40, 250, 60, 1.6], [320, 240, 70, 2.2]].map(([x, y, s, d]) => `<image class="xm-burst" style="animation-delay:-${d}s;transform-origin:${x + s / 2}px ${y + s / 2}px" href="${KIT}st-sparkles.webp" x="${x}" y="${y}" width="${s}" height="${s * 1.28}"/>`).join("")}
      ${twinkles([[150, 30], [250, 60], [120, 330], [280, 330]], 22)}
      ${face(p, 210, 210, 74)}<image href="avatar/advent/partyhat.webp" x="145" y="26" width="130" height="150"/>
      <text x="210" y="330" text-anchor="middle" font-size="24" font-weight="800" fill="#f6c945" font-family="inherit">Happy New Year, ${esc(String(name || "").split(" ")[0])}</text>` }),
  };

  /* ---------- each person's own painted scenes ---------- */

  // Which of Caro's per-person pictures plays behind which door, what tapping does, and the hint shown.
  const CHAR_SCENES = {
    giftbox: { pic: "present-open", tap: "Tap to open it again" },
    globe: { pic: "globe", tap: "Tap to shake the globe" },
    bauble: { pic: "bauble", tap: "Tap to make it twinkle" },
    sled: { pic: "sled", tap: "Tap for a whoosh" },
    snowman: { pic: "snowman", tap: "Tap for a snow puff" },
    sleigh: { pic: "sleigh", tap: "Tap to jingle the bells" },
    fireplace: { pic: "cocoa", tap: "Tap to poke the fire" },
  };
  // Snow at three depths: small, slow and soft at the back; big and quick at the front.
  const snowLayer = (n, cls = "") => `<div class="xm-cs-snow ${cls}" aria-hidden="true">${Array.from({ length: n }, (_, i) => {
    const depth = i % 3; const size = [3, 5, 8][depth]; const dur = [11, 8, 6][depth] + (i % 4);
    return `<i style="left:${(i * 37 + 7) % 100}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:-${((i * 1.7) % dur).toFixed(1)}s;--dx:${((i % 5) - 2) * 14}px;opacity:${[0.55, 0.75, 0.95][depth]};filter:blur(${[1, 0.5, 0][depth]}px)"></i>`;
  }).join("")}</div>`;
  const confetti = (n) => `<div class="xm-cs-confetti" aria-hidden="true">${Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2; const dist = 90 + (i % 4) * 30;
    return `<i style="--dx:${Math.round(Math.cos(a) * dist)}px;--dy:${Math.round(Math.sin(a) * dist * 0.8 - 60)}px;--r:${(i * 47) % 360}deg;background:${["#d62f3a", "#f6c945", "#2f8f5a", "#ffffff", "#f4a6c8"][i % 5]}"></i>`;
  }).join("")}</div>`;
  const twinkleDots = (spots) => spots.map(([x, y, sz], i) => `<i class="xm-cs-glint" style="left:${x}%;top:${y}%;width:${sz}px;height:${sz}px;animation-delay:-${(i * 0.45).toFixed(2)}s"></i>`).join("");

  function charScene(ch, key, partial) {
    const cfg = CHAR_SCENES[key];
    const img = (pic, cls = "xm-cs-art") => `<img class="${cls}" src="${charImg(ch, pic)}" alt="" draggable="false">`;
    let stage = "";
    let extra = "";
    if (key === "giftbox") {
      // Scene-only people have no painted closed box: Caro's wrapped present stands in for it.
      stage = `${partial ? `<img class="xm-cs-art xm-cs-closed" src="avatar/advent/present.webp" alt="" draggable="false">` : img("present-closed", "xm-cs-art xm-cs-closed")}${img("present-open", "xm-cs-art xm-cs-open")}`;
      extra = `${confetti(22)}<div class="xm-cs-hearts" aria-hidden="true"><i>&#9829;</i><i>&#9829;</i><i>&#9829;</i></div>${snowLayer(14)}`;
    } else if (key === "globe") {
      stage = `${img("globe")}<div class="xm-cs-glass" aria-hidden="true">${snowLayer(26, "is-inside")}<b class="xm-cs-glare"></b></div>`;
    } else if (key === "bauble") {
      // The bauble alone (cut out of Caro's painting) hangs on a ribbon from a garland and swings from the top,
      // in front of soft, out-of-focus fairy lights.
      stage = `<b class="xm-cs-ribbon" aria-hidden="true"></b><div class="xm-cs-ball"><img class="xm-cs-art" src="${charImg(ch, "bauble-cut")}" data-full="${charImg(ch, "bauble")}" alt="" draggable="false"><b class="xm-cs-sheen" aria-hidden="true"></b></div>`;
      const orbs = [[10, 30, 120, "#f6c945"], [86, 24, 100, "#d62f3a"], [18, 82, 110, "#2f8f5a"], [84, 78, 130, "#f6c945"], [50, 60, 160, "#f4a6c8"], [70, 8, 70, "#7cc4f0"], [30, 10, 60, "#d62f3a"]];
      extra = `<div class="xm-cs-orbs" aria-hidden="true">${orbs.map(([x, y, s, c], i) => `<i style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;background:${c};animation-delay:-${(i * 0.9).toFixed(1)}s"></i>`).join("")}</div><div class="xm-cs-bokeh" aria-hidden="true">${twinkleDots([[8, 22, 34], [90, 16, 28], [12, 74, 24], [88, 70, 32], [26, 46, 16], [76, 44, 18], [50, 92, 22], [6, 50, 14], [94, 40, 14]])}</div>
        <img class="xm-cs-garland" src="${KIT}garland-gold.webp" alt="" draggable="false"><img class="xm-cs-bow" src="${KIT}bow.webp" alt="" draggable="false">
        <b class="xm-cs-shadow" aria-hidden="true"></b>${snowLayer(16)}`;
    } else if (key === "sled") {
      stage = img("sled");
      extra = `<div class="xm-cs-speed" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<i style="top:${20 + i * 12}%;animation-delay:-${(i * 0.37).toFixed(2)}s"></i>`).join("")}</div><div class="xm-cs-spray" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i style="--dx:${-40 - i * 9}px;--dy:${-20 - (i % 4) * 12}px;animation-delay:-${(i * 0.13).toFixed(2)}s"></i>`).join("")}</div>${snowLayer(20)}`;
    } else if (key === "snowman") {
      stage = img("snowman");
      extra = `<div class="xm-cs-puff" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<i style="--dx:${Math.round(Math.cos(i) * 110)}px;--dy:${Math.round(Math.sin(i) * 70 - 40)}px"></i>`).join("")}</div>${snowLayer(22)}`;
    } else if (key === "sleigh") {
      stage = img("sleigh");
      extra = `<b class="xm-cs-moon" aria-hidden="true"></b><div class="xm-cs-stars" aria-hidden="true">${twinkleDots([[10, 6, 10], [30, 14, 8], [52, 5, 12], [64, 22, 7], [20, 30, 9], [44, 26, 8]])}</div><div class="xm-cs-trail" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<i style="top:${62 + (i % 3) * 5}%;animation-delay:-${(i * 0.3).toFixed(1)}s"></i>`).join("")}</div>${snowLayer(12)}`;
    } else if (key === "fireplace") {
      stage = img("cocoa");
      extra = `<b class="xm-cs-fire" aria-hidden="true"></b><div class="xm-cs-window" aria-hidden="true">${snowLayer(14, "is-inside")}</div><div class="xm-cs-steam" aria-hidden="true"><i></i><i></i><i></i></div><div class="xm-cs-sparks" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="left:${2 + (i % 6) * 3}%;--dx:${(i % 5) * 8 - 16}px;animation-delay:${(i * 0.07).toFixed(2)}s"></i>`).join("")}</div>`;
    }
    return `<div class="xm-cs xm-cs-${key} is-intro${partial ? " is-partial" : ""}" data-cs="${key}">
      <div class="xm-cs-stage">${stage}</div>${extra}<b class="xm-cs-flash" aria-hidden="true"></b>
      <button type="button" class="xm-cs-tap" data-cs-tap aria-label="${esc(cfg.tap)}"></button>
      <div class="xm-cs-hint">${esc(cfg.tap)}</div></div>`;
  }

  function scene(who, key, variant) {
    const art = sceneArtist(who, key);
    if (art) return charScene(art.ch, key, art.partial);
    const p = person(who);
    if (PAINTED_SCENES[key]) {
      const sc = PAINTED_SCENES[key](p, variant, p.name);
      return `<svg class="xm-scene" viewBox="0 0 ${sc.w} ${sc.h}" role="img" aria-label="An animated winter scene with your picture">${sc.body}</svg>`;
    }
    const fn = SCENES[key];
    if (!fn) return "";
    return `<svg class="xm-scene" viewBox="0 0 320 220" role="img" aria-label="An animated winter scene with your picture">${fn(p, variant, p.name)}</svg>`;
  }

  // A small festive picture of a person for team walls and games: their worn look if any, otherwise a frame.
  function teamFace(who, worn, variant, design, size = 72) {
    return wearing(who, worn || "wreath", variant || 0, design, size);
  }


  /* ---------- the cosy room with Caro's tree (the "Decorate the tree" game and the team tree) ---------- */
  // A 400 x 470 room: wallpaper, a window with snow falling outside, a wreath, a rug, and the bare tree at TREE.
  const TREE = { x: 60, y: 50, w: 280, h: 350 };
  const BULBS = { red: "#ff5a5a", yellow: "#ffe27a", blue: "#7cc4ff", green: "#7dff9a", amber: "#ffb347" };
  const BEADS = { gold: ["#d9a62e", "#fff1b8"], red: ["#c8303c", "#ffb0b6"], silver: ["#b9c3ce", "#ffffff"] };
  // { morning: true } gives a sunny morning sky in the window instead of the night; { dawn: true } starts it at night and
  // lets the sun come up (the night layer fades away; it is invisible in a still copy).
  function treeRoom(extraDefs = "", { morning = false, dawn = false } = {}) {
    const snow = Array.from({ length: 16 }, (_, i) => `<circle class="xm-tg-flake" cx="${(i * 23) % 92 + 3}" cy="0" r="${(1 + (i % 3) * 0.6).toFixed(1)}" fill="#fff" style="animation-delay:-${(i * 0.71).toFixed(2)}s;animation-duration:${5 + (i % 4)}s"/>`).join("");
    const glows = Object.entries(BULBS).map(([k, c]) => `<radialGradient id="tgG-${k}"><stop offset="0" stop-color="${c}" stop-opacity="0.95"/><stop offset="0.4" stop-color="${c}" stop-opacity="0.45"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("");
    return `<defs>
            <linearGradient id="tgWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7e9d4"/><stop offset="1" stop-color="#ebcfab"/></linearGradient>
            <pattern id="tgPaper" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="13" height="26" fill="#c0563f" fill-opacity="0.06"/><circle cx="19.5" cy="13" r="1.6" fill="#b88a3a" fill-opacity="0.25"/></pattern>
            <linearGradient id="tgFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8744a"/><stop offset="1" stop-color="#7a4d2c"/></linearGradient>
            <linearGradient id="tgSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${morning ? "#8fc8ee" : "#1b2850"}"/><stop offset="1" stop-color="${morning ? "#ffe2bd" : "#43608f"}"/></linearGradient>
            <radialGradient id="tgWarm"><stop offset="0" stop-color="#ffcf6b" stop-opacity="0.7"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>
            <radialGradient id="tgStarGlow"><stop offset="0" stop-color="#fff3b0" stop-opacity="0.95"/><stop offset="1" stop-color="#ffd54a" stop-opacity="0"/></radialGradient>
            <clipPath id="tgWin"><rect width="96" height="84"/></clipPath>
            ${glows}${extraDefs}
          </defs>
          <rect width="400" height="400" fill="url(#tgWall)"/><rect width="400" height="400" fill="url(#tgPaper)"/>
          <rect y="400" width="400" height="70" fill="url(#tgFloor)"/>
          <path d="M0 420H400M0 442H400M0 461H400M90 400V420M250 420V442M150 442V461M330 461V470" stroke="#000" stroke-opacity="0.13" stroke-width="1.2"/>
          <rect y="391" width="400" height="10" fill="#fff6e8"/><rect y="400" width="400" height="2" fill="#000" fill-opacity="0.12"/>
          <g transform="translate(24 66)"><rect width="96" height="84" fill="url(#tgSky)"/>${morning ? '<circle cx="74" cy="22" r="22" fill="#fff4c9" opacity="0.55"/><circle cx="74" cy="22" r="12" fill="#fff8de"/>' : ""}${dawn ? '<rect class="xm-cm-night" width="96" height="84" fill="#1b2850" opacity="0"/>' : ""}<g clip-path="url(#tgWin)">${snow}</g></g>
          <image href="avatar/advent/window.webp" x="17" y="58" width="110" height="98"/>
          <image href="avatar/advent/wreath.webp" x="296" y="60" width="86" height="82"/>
          <ellipse cx="200" cy="437" rx="168" ry="25" fill="#a82d37"/><ellipse cx="200" cy="437" rx="150" ry="19" fill="none" stroke="#f6c945" stroke-width="2" stroke-dasharray="6 5"/>
          <ellipse cx="200" cy="404" rx="90" ry="9" fill="#000" fill-opacity="0.18"/>
          <image href="${KIT}tree.webp" x="${TREE.x}" y="${TREE.y}" width="${TREE.w}" height="${TREE.h}"/>
`;
  }
  // A string hung between two points on the tree, sagging in the middle.
  function sag(a, b) {
    const f = (n) => n.toFixed(1); const len = Math.hypot(b.x - a.x, b.y - a.y);
    const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + Math.max(12, len * 0.24) };
    return { c, len, d: `M${f(a.x)} ${f(a.y)}Q${f(c.x)} ${f(c.y)} ${f(b.x)} ${f(b.y)}`, at: (t) => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y }) };
  }
  // Beaded garland in gold, red or silver.
  function garlandOn(a, b, colour = "gold") {
    const { c, d } = sag(a, b); const [deep, shine] = BEADS[colour] || BEADS.gold;
    return { c, html: `<path d="${d}" fill="none" stroke="${deep}" stroke-width="1" opacity="0.8"/>
      <path d="${d}" fill="none" stroke="${deep}" stroke-width="7" stroke-linecap="round" stroke-dasharray="0 8.6"/>
      <path d="${d}" fill="none" stroke="${shine}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="0 8.6" transform="translate(-1 -1.3)" opacity="0.85"/>` };
  }
  // A string of painted bulbs, each with a coloured glow (shown when `lit`).
  function lightsOn(a, b, lit, seed = 0) {
    const f = (n) => n.toFixed(1); const { c, d, len, at } = sag(a, b);
    const n = Math.max(3, Math.round(len / 17)); const names = Object.keys(BULBS);
    let bulbs = "";
    for (let i = 0; i < n; i += 1) {
      const p = at((i + 0.5) / n); const col = names[(seed + i) % names.length];
      bulbs += `<circle class="xm-tg-glow" cx="${f(p.x)}" cy="${f(p.y + 10)}" r="16" fill="url(#tgG-${col})" opacity="${lit ? 0.9 : 0}" style="animation-delay:-${((i * 0.37) % 1.6).toFixed(2)}s"/>
        <image href="${KIT}bulb-${col}.webp" x="${f(p.x - 5.5)}" y="${f(p.y - 1)}" width="11" height="18" transform="rotate(${i % 2 ? 14 : -14} ${f(p.x)} ${f(p.y)})"/>`;
    }
    return { c, html: `<path d="${d}" fill="none" stroke="#1d3626" stroke-width="1.4"/>${bulbs}` };
  }

  window.dmeAdventArt = { KNIT, isKnit, knitParts, knitAlone, knitBack, knitWorn, person, characterOf, paintedScene: (who, key) => Boolean(sceneArtist(who, key)), charImg, face, wearing, decor, scene, teamFace, flake, LOOK_KEYS, SCENE_KEYS: [...Object.keys(SCENES), ...Object.keys(PAINTED_SCENES)], jumperArt, KIT, TREE, BEADS, treeRoom, garlandOn, lightsOn };
})();
