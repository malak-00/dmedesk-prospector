// The December advent calendar (sql/058): which doors a person has opened, the look they wear, what they made.
// Before that file is run the tables don't exist: the month still shows (nothing opened), and writes say which file to run.
import { GAMES_FOR_ALL_FROM, WEARABLE, beatsScore, calendarDay, variantFor, cleanDesign, cleanScore, gamesForAll, keptDoors, monthFor, openThrough, opensOn, teamPlace, unlockedLooks, wrappedPresents } from "../lib/advent.js";

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const missingTable = (error) => Boolean(error) && (error.code === "42P01" || error.code === "PGRST205" || /advent_(doors|people)/.test(error.message || ""));
const NEEDS_058 = "Run sql/058_advent_calendar.sql in Supabase first";

async function teamIds(supabase) {
  let res = await supabase.from("app_users").select("id, disabled_at");
  if (res.error) res = await supabase.from("app_users").select("id"); // before sql/026
  if (res.error) throw httpError(500, "Failed to load the team: " + res.error.message);
  return (res.data || []).filter((u) => !u.disabled_at).map((u) => u.id);
}

async function openedRows(supabase, userId, year) {
  const { data, error } = await supabase.from("advent_doors").select("day, item_key, variant, opened_at").eq("user_id", userId).eq("year", year);
  if (error) {
    if (missingTable(error)) return { rows: [], unavailable: true };
    throw httpError(500, "Failed to load your calendar: " + error.message);
  }
  return { rows: data || [], unavailable: false };
}

async function peopleRows(supabase, year) {
  const { data, error } = await supabase.from("advent_people").select("user_id, worn, design").eq("year", year);
  if (error) {
    if (missingTable(error)) return [];
    throw httpError(500, "Failed to load the team's looks: " + error.message);
  }
  return data || [];
}

function dayOrThrow(clientDay, now) {
  const at = calendarDay(clientDay, now);
  if (!at.day) throw httpError(400, "The advent calendar is only open in December");
  return at;
}

// This person's month, plus what everyone is wearing (so pictures across the app can show it).
export async function getMonth(supabase, session, { day } = {}, now = new Date()) {
  const at = calendarDay(day, now);
  if (!at.day) return { active: false };
  const [ids, opened, people] = await Promise.all([teamIds(supabase), openedRows(supabase, session.id, at.year), peopleRows(supabase, at.year)]);
  const place = teamPlace(session.id, ids);
  const mine = people.find((p) => p.user_id === session.id) || null;
  const design = (mine && mine.design) || {};
  return {
    active: true,
    year: at.year,
    today: at.day,
    through: openThrough(at.year, at.day),
    gamesOpen: gamesForAll(at.year, at.day),
    gamesFrom: GAMES_FOR_ALL_FROM[at.year] || 0,
    doors: monthFor(session.id, place, at.year, at.day, opened.rows),
    worn: (mine && mine.worn) || null,
    wornVariant: mine && mine.worn ? variantFor(session.id, at.year, mine.worn) : 0,
    design,
    unlocked: unlockedLooks(opened.rows, design),
    team: people.filter((p) => p.worn || (p.design && (p.design.jumper || p.design.cocoa || p.design.scores || p.design.vote))).map((p) => ({ userId: p.user_id, worn: p.worn || null, variant: p.worn ? variantFor(p.user_id, at.year, p.worn) : 0, design: p.design || {} })),
    unavailable: opened.unavailable,
  };
}

// Open one door (today's, an earlier one, or one opened early for the break; never a later one). Opening it again just returns what's inside.
export async function openDoor(supabase, session, input = {}, now = new Date()) {
  const at = dayOrThrow(input.today, now);
  const day = Number(input.day);
  if (!Number.isInteger(day) || day < 1 || day > 31) throw httpError(400, "Choose a door");
  if (day > openThrough(at.year, at.day)) throw httpError(400, `Door ${day} opens on ${opensOn(at.year, day)} December`);
  const opened = await openedRows(supabase, session.id, at.year);
  if (opened.unavailable) throw httpError(503, NEEDS_058);
  if (!keptDoors(opened.rows).has(day)) {
    const present = wrappedPresents(session.id, teamPlace(session.id, await teamIds(supabase)), at.year, opened.rows).get(day);
    // A row already here means this door repeated an earlier present: the new present takes its place.
    const repeated = opened.rows.some((r) => Number(r.day) === day);
    const row = { user_id: session.id, year: at.year, day, item_key: present.key, variant: present.variant, opened_at: now.toISOString() };
    const { error } = await supabase.from("advent_doors").upsert(row, { onConflict: "user_id,year,day", ignoreDuplicates: !repeated });
    if (error) throw httpError(missingTable(error) ? 503 : 500, missingTable(error) ? NEEDS_058 : "Failed to open the door: " + error.message);
  }
  return getMonth(supabase, session, { day: input.today }, now);
}

async function savePerson(supabase, session, year, patch) {
  const current = await supabase.from("advent_people").select("worn, design").eq("user_id", session.id).eq("year", year).maybeSingle();
  if (current.error) throw httpError(missingTable(current.error) ? 503 : 500, missingTable(current.error) ? NEEDS_058 : "Failed to save: " + current.error.message);
  const row = { user_id: session.id, year, worn: current.data ? current.data.worn : null, design: (current.data && current.data.design) || {}, ...patch(current.data || {}), updated_at: new Date().toISOString() };
  const { error } = await supabase.from("advent_people").upsert(row, { onConflict: "user_id,year" });
  if (error) throw httpError(missingTable(error) ? 503 : 500, missingTable(error) ? NEEDS_058 : "Failed to save: " + error.message);
  return row;
}

// Wear an unlocked look on your picture (or take it off with an empty look).
export async function wear(supabase, session, input = {}, now = new Date()) {
  const at = dayOrThrow(input.today, now);
  const look = String(input.look || "").trim();
  if (look) {
    if (!WEARABLE.has(look) && look !== "jumper-own") throw httpError(400, "That isn't a look");
    const [opened, people] = await Promise.all([openedRows(supabase, session.id, at.year), peopleRows(supabase, at.year)]);
    const mine = people.find((p) => p.user_id === session.id);
    if (!unlockedLooks(opened.rows, mine && mine.design).includes(look)) throw httpError(400, "Open that present first");
  }
  await savePerson(supabase, session, at.year, () => ({ worn: look || null }));
  return getMonth(supabase, session, { day: input.today }, now);
}

// Save your jumper design and/or your cocoa (kept alongside what's already saved).
export async function saveDesign(supabase, session, input = {}, now = new Date()) {
  const at = dayOrThrow(input.today, now);
  const clean = cleanDesign(input);
  if (clean.vote && String(clean.vote) === String(session.id)) throw httpError(400, "Vote for someone else's jumper");
  await savePerson(supabase, session, at.year, (cur) => ({ design: { ...(cur.design || {}), ...clean } }));
  return getMonth(supabase, session, { day: input.today }, now);
}

// Keep a game's best stars for the team leaderboard (in advent_people.design.scores, no extra table). Only for a game
// behind a door this person has opened (or any game once they're open to everyone), and only ever gets better: more
// stars, or the same stars in less time. "t" is the time in ms, "at" is when this best was reached.
export async function saveScore(supabase, session, input = {}, now = new Date()) {
  const at = dayOrThrow(input.today, now);
  const { key, stars, ms } = cleanScore(input);
  const opened = gamesForAll(at.year, at.day) ? null : await openedRows(supabase, session.id, at.year);
  if (opened && !opened.rows.some((r) => r.item_key === key)) throw httpError(400, "Open that present first");
  await savePerson(supabase, session, at.year, (cur) => {
    const design = cur.design || {};
    const scores = { ...(design.scores || {}) };
    if (beatsScore(scores[key], { stars, ms })) scores[key] = { s: stars, ...(ms ? { t: ms } : {}), at: now.toISOString() };
    return { design: { ...design, scores } };
  });
  return getMonth(supabase, session, { day: input.today }, now);
}
