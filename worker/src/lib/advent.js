// The December advent calendar: 31 doors, a present behind each, starring the person's own profile picture.
// Everyone gets a different present on the same day: the presents are laid out in one mixed sequence and each
// person starts at their own place in it (their position in the team), so two people only ever share a day's
// present if the team grows past the size of the pool. Day 25 and day 31 are everyone's own big finales.
// Pure functions only; the tables are in sql/058_advent_calendar.sql and the reads/writes in repos/adventRepo.js.

export const FINALES = {
  25: { key: "finale-christmas", kind: "scene", title: "Your Christmas morning" },
  31: { key: "finale-newyear", kind: "scene", title: "Your New Year fireworks" },
};

// kind: look (worn on your picture), scene (a short animated scene starring you), game, make (make and share),
// applook (a look for the whole app). variants: how many colour/style versions it comes in.
export const POOL = [
  { key: "santa", kind: "look", title: "A Santa hat", variants: 3 },
  { key: "snowman", kind: "scene", title: "You, the snowman", variants: 3 },
  { key: "catch", kind: "game", title: "Catch the presents", variants: 1 },
  { key: "snowfall", kind: "applook", title: "Snowfall", variants: 1 },
  { key: "cocoa", kind: "make", title: "Build a hot cocoa", variants: 1 },
  { key: "antlers", kind: "look", title: "Reindeer antlers", variants: 3 },
  { key: "sled", kind: "scene", title: "Sledding downhill", variants: 3 },
  { key: "snowball", kind: "game", title: "Snowball fight with Caro", variants: 1 },
  { key: "scarf", kind: "look", title: "A knitted scarf", variants: 3 },
  { key: "lights", kind: "applook", title: "String lights", variants: 1 },
  { key: "card", kind: "make", title: "Send a Christmas card", variants: 1 },
  { key: "elf", kind: "look", title: "An elf hat", variants: 3 },
  { key: "globe", kind: "scene", title: "You in a snow globe", variants: 3 },
  { key: "tree", kind: "game", title: "Decorate the tree", variants: 1 },
  { key: "earmuffs", kind: "look", title: "Fluffy earmuffs", variants: 3 },
  { key: "knit", kind: "applook", title: "A knitted sidebar", variants: 1 },
  { key: "jumper-design", kind: "make", title: "Design your Christmas jumper", variants: 1 },
  { key: "bauble", kind: "scene", title: "You, the bauble", variants: 3 },
  { key: "beanie", kind: "look", title: "A snowy beanie", variants: 3 },
  { key: "findme", kind: "game", title: "Find yourself in the snow", variants: 1 },
  { key: "crown", kind: "look", title: "A gold star crown", variants: 3 },
  { key: "giftbox", kind: "scene", title: "Peekaboo present", variants: 3 },
  { key: "frost", kind: "applook", title: "A frosted header", variants: 1 },
  { key: "teamtree", kind: "make", title: "The team tree", variants: 1 },
  { key: "wreath", kind: "look", title: "A holly wreath", variants: 3 },
  { key: "teammatch", kind: "game", title: "Team memory match", variants: 1 },
  { key: "fireplace", kind: "scene", title: "Cocoa by the fire", variants: 3 },
  { key: "gingerbread", kind: "look", title: "A gingerbread frame", variants: 3 },
  { key: "fireglow", kind: "applook", title: "Fireplace glow", variants: 1 },
  { key: "photowall", kind: "make", title: "The team photo wall", variants: 1 },
  { key: "window", kind: "look", title: "A frosty window", variants: 3 },
  { key: "sleigh", kind: "scene", title: "A sleigh ride", variants: 3 },
  { key: "slide", kind: "game", title: "Your festive puzzle", variants: 1 },
  { key: "jumper", kind: "look", title: "A Christmas jumper", variants: 3 },
  { key: "partyhat", kind: "look", title: "A party hat", variants: 3 },
  { key: "stockings", kind: "make", title: "The team's stockings", variants: 1 },
  { key: "gingerbread-me", kind: "special", title: "Special edition: your gingerbread", variants: 1 },
];

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const STEP = [8, 7, 5, 11, 13].find((n) => gcd(n, POOL.length) === 1);

const BY_KEY = new Map([...POOL, ...Object.values(FINALES)].map((p) => [p.key, p]));
export const itemFor = (key) => BY_KEY.get(key) || null;
// Looks you can wear once unlocked. The jumper designer makes a wearable jumper too.
export const WEARABLE = new Set(POOL.filter((p) => p.kind === "look" || p.kind === "special").map((p) => p.key));

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const dayNo = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 86400000);

// The person's own date (sent by the browser so the door opens at their own midnight), checked against the server's
// clock so nobody can open tomorrow's door early by changing their computer's date: it only counts if it is the
// date right now somewhere between UTC-10 (Hawaii) and UTC+3 (Egypt in summer time), which covers the team.
// Otherwise the date in Egypt is used. Returns { year, day } in December, { year, day: 0 } any other month.
export const TEAM_OFFSETS_HOURS = [-10, 3];
const dateAt = (now, hours) => { const t = new Date(now.getTime() + hours * 3600000); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; };
export function calendarDay(clientDay, now = new Date()) {
  const [lo, hi] = TEAM_OFFSETS_HOURS;
  const earliest = dayNo(...dateAt(now, lo));
  const latest = dayNo(...dateAt(now, hi));
  let [y, m, d] = dateAt(now, 2);
  const match = DAY_RE.exec(String(clientDay || ""));
  if (match) {
    const [cy, cm, cd] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const n = dayNo(cy, cm, cd);
    if (n >= earliest && n <= latest) [y, m, d] = [cy, cm, cd];
  }
  return { year: y, day: m === 12 ? d : 0 };
}

// Doors that open early because the team is on its Christmas break: { year: { day: last door open from that day } }.
// 2026: the last working days are 21 to 23 December, so the later doors are shared out over those three.
export const EARLY_DOORS = { 2026: { 21: 23, 22: 27, 23: 31 } };
export function openThrough(year, day) {
  return Object.entries(EARLY_DOORS[year] || {}).reduce((last, [from, to]) => (day >= Number(from) ? Math.max(last, to) : last), day);
}
// The date in December a door opens on.
export function opensOn(year, door) {
  for (let day = 1; day < door; day += 1) if (openThrough(year, day) >= door) return day;
  return door;
}
// From this day everyone can play every game, whether or not it was behind one of their doors.
export const GAMES_FOR_ALL_FROM = { 2026: 22 };
export const gamesForAll = (year, day) => Boolean(GAMES_FOR_ALL_FROM[year]) && day >= GAMES_FOR_ALL_FROM[year];

// A small steady hash, so a person's colours don't change between visits.
function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// Where in the team this person stands: the team sorted by id, so it doesn't change with names.
export function teamPlace(userId, teamIds) {
  const sorted = [...new Set(teamIds.map(String))].sort();
  const i = sorted.indexOf(String(userId));
  return i >= 0 ? i : sorted.length;
}

// The colour version of a present for a person; the same wherever it's worked out, so teammates see the right one.
export function variantFor(userId, year, key) {
  const item = itemFor(key === "jumper-own" ? "" : key);
  return item ? hash(`${userId}:${year}:${item.key}`) % (item.variants || 1) : 0;
}

// The present behind one door for one person: { key, kind, title, variant }.
export function presentFor(userId, place, year, day) {
  const finale = FINALES[day];
  const base = finale || (() => {
    // The 29 ordinary days, counted 0..28, walk the pool from this person's own starting place. Places are STEP
    // apart, a step that shares no factor with the pool's size, so everyone's starting place differs and
    // neighbours in the team aren't just a day behind each other.
    const slot = day - 1 - (day > 25 ? 1 : 0);
    return POOL[(slot + place * STEP) % POOL.length];
  })();
  const variants = base.variants || 1;
  return { key: base.key, kind: base.kind, title: base.title, variant: hash(`${userId}:${year}:${base.key}`) % variants };
}

// The opened doors that count, by day. A present first opened behind one door and then again behind a later one
// (it happened when the team changed mid-month) only counts the first time; the later door is wrapped again.
export function keptDoors(opened = []) {
  const kept = new Map();
  const had = new Set();
  for (const o of [...opened].sort((a, b) => String(a.opened_at).localeCompare(String(b.opened_at)) || Number(a.day) - Number(b.day))) {
    if (had.has(o.item_key)) continue;
    had.add(o.item_key);
    kept.set(Number(o.day), o);
  }
  return kept;
}

// What is behind every door this person hasn't opened, by day, never repeating one they have. A person's place moves
// when someone joins or leaves the team, so a door whose usual present they already had gets a spare from the pool.
// Opening doors in any order doesn't change what is behind the others.
export function wrappedPresents(userId, place, year, opened = []) {
  const kept = keptDoors(opened);
  const had = new Set([...kept.values()].map((o) => o.item_key));
  const out = new Map();
  const repeats = [];
  for (let day = 1; day <= 31; day += 1) {
    if (kept.has(day)) continue;
    const present = presentFor(userId, place, year, day);
    if (had.has(present.key)) repeats.push(day); else out.set(day, present);
  }
  const used = new Set([...had, ...[...out.values()].map((p) => p.key)]);
  // Spares start with the ones this person's month wouldn't have reached.
  const spares = POOL.map((_, i) => POOL[(29 + i + place * STEP) % POOL.length]).filter((p) => !used.has(p.key));
  for (const day of repeats) {
    const p = spares.shift();
    out.set(day, { key: p.key, kind: p.kind, title: p.title, variant: variantFor(userId, year, p.key) });
  }
  return out;
}

// The whole month for one person. Doors that aren't open yet (openThrough) stay wrapped and say nothing about what's inside.
// opened: rows from advent_doors ({ day, item_key, variant, opened_at }), which keep what was actually opened
// even if the team changes later.
export function monthFor(userId, place, year, today, opened = []) {
  const byDay = keptDoors(opened);
  const wrapped = wrappedPresents(userId, place, year, opened);
  const doors = [];
  const last = openThrough(year, today);
  for (let day = 1; day <= 31; day += 1) {
    if (day > last) { doors.push({ day, locked: true, opensOn: opensOn(year, day) }); continue; }
    const row = byDay.get(day);
    const item = row && itemFor(row.item_key);
    const present = item ? { key: item.key, kind: item.kind, title: item.title, variant: Number(row.variant) || 0 } : wrapped.get(day) || presentFor(userId, place, year, day);
    doors.push({ day, ...present, opened: Boolean(row), openedAt: row ? row.opened_at : null });
  }
  return doors;
}

// What a person may wear: looks behind doors they've opened, plus their own jumper once designed.
export function unlockedLooks(opened = [], design = null) {
  const keys = new Set(opened.map((o) => o.item_key).filter((k) => WEARABLE.has(k)));
  if (design && design.jumper) keys.add("jumper-own");
  return [...keys];
}

// The jumper designer knits one from Caro's parts (a jumper colour, an optional band and picture, a thread colour), or picks
// one of her painted classics; the cocoa builder one of her mugs and up to six toppings.
const SWEATERS = 13;
const MUGS = ["red", "green", "sky", "cream", "navy", "pink", "mint"];
const TOPPINGS = ["cream", "choc", "caramel", "pink", "green", "sprinkles", "candycane", "wafer", "wafer-green", "cinnamon", "gingerbread", "star",
  "snowflake", "peppermint", "chips", "holly", "heart", "marsh-star", "hearts", "stars"];
const MAX_TOPPINGS = 6;
const KNIT_BASES = 8;
const KNIT_BANDS = ["zigzag", "hearts", "snowflakes", "trees", "dots", "stripes"];
const KNIT_MOTIFS = ["reindeer", "tree", "snowflake", "star", "heart", "bow", "cat", "gingerbread", "candycane", "snowman", "pudding", "present"];
const KNIT_THREADS = ["cream", "red", "gold", "green", "navy"];
const KNIT_TRIMS = ["cream", "red", "green", "navy", "gold", "black"];
const KNIT_ADDONS = ["lights", "redbeads", "goldbeads", "holly", "bow", "star", "bobble"];
const MAX_ADDONS = 3;
const MAX_NAME = 10;

// The jumper designer and the cocoa builder save a small, fixed shape; anything else is dropped.
export function cleanDesign(input = {}) {
  const out = {};
  const j = input.jumper;
  if (j && typeof j === "object") {
    if (j.base !== undefined && j.base !== null) {
      const base = Number(j.base);
      if (!Number.isInteger(base) || base < 0 || base >= KNIT_BASES) throw Object.assign(new Error("Pick a jumper colour"), { status: 400 });
      const band = KNIT_BANDS.includes(j.band) ? j.band : "";
      const motif = KNIT_MOTIFS.includes(j.motif) ? j.motif : "";
      const thread = KNIT_THREADS.includes(j.thread) ? j.thread : "cream";
      const motifThread = KNIT_THREADS.includes(j.motifThread) ? j.motifThread : thread;
      const trim = KNIT_TRIMS.includes(j.trim) ? j.trim : "";
      // the bobble nose only goes on the reindeer
      const addons = [...new Set(Array.isArray(j.addons) ? j.addons : [])].filter((a) => KNIT_ADDONS.includes(a) && (a !== "bobble" || motif === "reindeer")).slice(0, MAX_ADDONS);
      // knitted from Caro's letters, so A to Z and spaces only
      const name = String(j.name == null ? "" : j.name).toUpperCase().replace(/[^A-Z ]/g, "").replace(/ +/g, " ").trim().slice(0, MAX_NAME).trim();
      out.jumper = { base, band, motif, thread, motifThread, trim, addons, name };
    } else {
      const sweater = Number(j.sweater);
      if (!Number.isInteger(sweater) || sweater < 1 || sweater > SWEATERS) throw Object.assign(new Error("Pick a jumper"), { status: 400 });
      out.jumper = { sweater };
    }
  }
  const c = input.cocoa;
  if (c && typeof c === "object") {
    if (!MUGS.includes(c.mug)) throw Object.assign(new Error("Pick a mug"), { status: 400 });
    const toppings = [...new Set((Array.isArray(c.toppings) ? c.toppings : []).filter((t) => TOPPINGS.includes(t)))].slice(0, MAX_TOPPINGS);
    out.cocoa = { mug: c.mug, toppings };
  }
  // A vote for a teammate's jumper (their user id), or "" to take it back.
  if (input.vote !== undefined) {
    const vote = String(input.vote == null ? "" : input.vote);
    if (vote && !/^[A-Za-z0-9-]{1,64}$/.test(vote)) throw Object.assign(new Error("Pick a jumper to vote for"), { status: 400 });
    out.vote = vote;
  }
  if (!out.jumper && !out.cocoa && out.vote === undefined) throw Object.assign(new Error("Nothing to save"), { status: 400 });
  return out;
}

// The games' best scores for the team leaderboard: stars out of 3 for a game behind a door the person opened.
export const GAME_KEYS = new Set(POOL.filter((p) => p.kind === "game").map((p) => p.key));
export function cleanScore(input = {}) {
  const key = String(input.key || "");
  const stars = Number(input.stars);
  if (!GAME_KEYS.has(key)) throw Object.assign(new Error("That isn't a game"), { status: 400 });
  if (!Number.isInteger(stars) || stars < 1 || stars > 3) throw Object.assign(new Error("Stars are 1 to 3"), { status: 400 });
  // How long the round took, for splitting ties. Left out when it isn't a sensible time (or the round was lost).
  const ms = Number(input.ms);
  return Number.isInteger(ms) && ms >= 1000 && ms <= 3600000 ? { key, stars, ms } : { key, stars };
}
// Is a round better than the best kept so far? More stars first, then the faster time.
export function beatsScore(prev, { stars, ms }) {
  if (!prev || Number(prev.s) < stars) return true;
  return Number(prev.s) === stars && Boolean(ms) && (!prev.t || ms < Number(prev.t));
}

export const LIMITS = { SWEATERS, MUGS, TOPPINGS, MAX_TOPPINGS };
