// Power hours (sql/071): start, join, leave, and the live team total. Calls and results are read from the records the app
// already keeps, never written here.
import { isTableMissing } from "../lib/annotations.js";
import { MINUTES, RECENT_MS, justFinished, running, shape, tally } from "../lib/powerHour.js";

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}
const iso = (ms) => new Date(ms).toISOString();
const must = (res, what) => { if (res.error) throw httpError(500, `Failed to ${what}: ${res.error.message}`); return res.data || []; };

async function load(supabase, now) {
  const hours = await supabase.from("power_hours").select("id, started_by, started_at, ends_at").gt("ends_at", iso(now - RECENT_MS)).order("started_at", { ascending: true }).limit(20);
  if (hours.error && isTableMissing(hours.error)) return null;
  const list = must(hours, "read the power hour");
  if (!list.length) return { hours: [], members: [] };
  const members = must(await supabase.from("power_hour_members").select("hour_id, user_id, joined_at, left_at, app_users(display_name, username)").in("hour_id", list.map((h) => h.id)), "read who joined");
  return { hours: list, members };
}

async function counted(supabase, hour, members) {
  const ids = members.filter((m) => m.hour_id === hour.id).map((m) => m.user_id);
  if (!ids.length) return { calls: 0, results: 0 };
  const [taps, comments, statuses] = await Promise.all([
    supabase.from("call_taps").select("user_id, tapped_at").in("user_id", ids).gte("tapped_at", hour.started_at).lte("tapped_at", hour.ends_at).limit(1000),
    supabase.from("lead_comments").select("user_id, npi, body, created_at").in("user_id", ids).gte("created_at", hour.started_at).lte("created_at", hour.ends_at).limit(1000),
    supabase.from("leads").select("npi, status, status_updated_by, status_updated_at").in("status_updated_by", ids).gte("status_updated_at", hour.started_at).lte("status_updated_at", hour.ends_at).limit(1000),
  ]);
  return tally(hour, members, { taps: must(taps, "count the calls"), comments: must(comments, "count the results"), statuses: must(statuses, "count the results") });
}

export async function getPowerHour(supabase, session, now = Date.now()) {
  const data = await load(supabase, now);
  if (!data) return { installed: false, active: null, finished: null };
  const active = running(data.hours, now);
  const finished = active ? null : justFinished(data.hours, data.members, session.id, now);
  const hour = active || finished;
  const shown = hour ? shape(hour, data.members, await counted(supabase, hour, data.members), session.id, now) : null;
  return { installed: true, minutes: MINUTES, active: active ? shown : null, finished: finished ? shown : null };
}

// action: start (joins the one already running, if any), join or leave.
export async function changePowerHour(supabase, session, action, now = Date.now()) {
  if (!["start", "join", "leave"].includes(action)) throw httpError(400, "action must be start, join or leave");
  let data = await load(supabase, now);
  if (!data) throw httpError(503, "Power hour isn't installed yet. Run sql/071_power_hours.sql in Supabase, then try again.");
  let hour = running(data.hours, now);
  if (action === "start" && !hour) {
    must(await supabase.from("power_hours").insert({ started_by: session.id, started_at: iso(now), ends_at: iso(now + MINUTES * 60_000) }), "start the power hour");
    data = await load(supabase, now);
    hour = running(data.hours, now);
  }
  if (!hour) {
    if (action === "leave") return getPowerHour(supabase, session, now);
    throw httpError(409, "That power hour has ended.");
  }
  if (action === "leave") {
    must(await supabase.from("power_hour_members").update({ left_at: iso(now) }).eq("hour_id", hour.id).eq("user_id", session.id).is("left_at", null), "leave the power hour");
    // The last one out ends it, so one started by mistake doesn't keep inviting people.
    const left = must(await supabase.from("power_hour_members").select("user_id").eq("hour_id", hour.id).is("left_at", null).limit(1), "read who is still in");
    if (!left.length) must(await supabase.from("power_hours").update({ ends_at: iso(now) }).eq("id", hour.id), "end the power hour");
  } else {
    // Coming back keeps the first joined time, so earlier calls still count.
    const again = must(await supabase.from("power_hour_members").update({ left_at: null }).eq("hour_id", hour.id).eq("user_id", session.id).select("user_id"), "join the power hour");
    if (!again.length) {
      const added = await supabase.from("power_hour_members").insert({ hour_id: hour.id, user_id: session.id, joined_at: iso(now) });
      if (added.error && added.error.code !== "23505") must(added, "join the power hour");
    }
  }
  return getPowerHour(supabase, session, now);
}
