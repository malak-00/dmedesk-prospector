/* Insights: how we're doing, for admins and super admins. Three questions, one tab each:
   - Summary: are calls, meetings and claims up or down, and what to do next.
   - Team: each person's numbers and whether they need a hand, and when calls get answered.
   - Leads: how far claimed leads get, who signs, and why they say yes or no.
   Numbers come from GET admin/insights, GET admin/team-activity (the chosen weeks, and the same days before them, to
   compare) and GET admin/funnel. Technical things (connections, failed requests, searches, features) are drawn here too,
   but shown on Admin > Settings > App health, and the phone system's call log is imported under Import and export.
   Only a super admin can send the notes it suggests. A super admin's Home is superhome.js. */
(function () {
  "use strict";

  const panel = document.getElementById("insightsPanel");
  const insightsTab = document.getElementById("insightsTab");
  const DAY = 86_400_000;

  const TABS = [["summary", "Summary"], ["team", "Team"], ["leads", "Leads"]];
  const OLD_TABS = { overview: "summary", people: "team", pipeline: "leads" }; // names used before, remembered or linked
  const PERIODS = [["1", "This week"], ["last", "Last week"], ["4", "Last 4 weeks"], ["8", "Last 8 weeks"], ["12", "Last 12 weeks"], ["custom", "Custom dates…"]];
  const FUNNEL_RANGES = [[0, "All time"], [30, "Last 30 days"], [90, "Last 90 days"], [180, "Last 6 months"]];
  const KEYS = { tab: "dmeInsightsTab", period: "dmeInsightsPeriod", funnel: "dmeInsightsFunnelDays" };
  const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* not remembered */ } };
  const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };

  let tab = "summary";
  let period = new Date().getUTCDay() === 1 ? "last" : "1"; // on a Monday this week has barely begun
  let from = ""; // custom dates
  let to = "";
  let funnelDays = 0; // which claims the Leads tab counts: 0 = all time
  { const t = recall(KEYS.tab); const known = OLD_TABS[t] || t; if (TABS.some(([k]) => k === known)) tab = known; }
  { const p = recall(KEYS.period); if (p !== "custom" && PERIODS.some(([k]) => k === p)) period = p; }
  { const f = Number(recall(KEYS.funnel)); if (FUNNEL_RANGES.some(([n]) => n === f)) funnelDays = f; }

  let canView = false; // an admin or super admin
  let isSuper = false; // may send avatar notes
  let data = null; // admin/insights
  let activity = null; // admin/team-activity for the chosen time
  let before = null; // the same, for the same number of days before; null when it could not be read
  let activityError = "";
  let funnelAlt = null; // the funnel for another period; null means use the all-time numbers in `data`
  let loading = false;
  let error = "";
  let loadToken = 0;

  // What is chosen on the page. Not remembered.
  const view = { chart: "calls", by: "week", segment: "specialties", step: "won", map: false, allSegments: false, why: "objections", only: "" }; // only: "overdue" or "away" lists just those people on Team
  const openRows = new Set(); // people whose row is open, and other folds, so a refresh does not close them
  const drafts = new Map(); // notes being written, so numbers arriving meanwhile do not wipe them

  const num = (n) => Number(n || 0).toLocaleString();
  const esc = (s) => escapeHtml(String(s ?? ""));
  const pct = (x) => `${Math.round((x || 0) * 100)}%`;
  const sum = (list) => (list || []).reduce((a, b) => a + b, 0);
  const some = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
  const capital = (v) => String(v || "").charAt(0).toUpperCase() + String(v || "").slice(1);
  const shortDay = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const daysSince = (when) => { const t = Date.parse(when); return t ? Math.floor((Date.now() - t) / DAY) : null; };

  function ago(when) {
    const d = daysSince(when);
    if (d === null) return "never";
    return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
  }

  // Who may see the page and who may send notes, from GET auth/flags.
  function setAccess({ admin, superAdmin }) {
    canView = Boolean(admin || superAdmin);
    isSuper = Boolean(superAdmin);
    if (insightsTab) insightsTab.hidden = !canView;
  }

  /* ---------- the chosen time ---------- */

  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  const at = (day) => Date.parse(`${day}T00:00:00Z`);
  const skipped = () => (period === "last" ? 1 : 0); // leaves out the week that is still going
  const weeks = () => skipped() || Number(period) || 0; // 0 for custom dates
  // Weeks start on Monday (UTC), as the server counts them. The comparison is the same days that many weeks earlier,
  // so a week that has only just started is not held up against a whole one.
  function range() {
    if (!weeks()) return { from, to };
    const today = at(iso(Date.now()));
    const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY;
    return { from: iso(monday - (weeks() - 1 + skipped()) * 7 * DAY), to: iso(skipped() ? monday - DAY : today) };
  }
  function rangeBefore() {
    const r = range();
    const shift = weeks() ? weeks() * 7 * DAY : at(r.to) - at(r.from) + DAY;
    return { from: iso(at(r.from) - shift), to: iso(at(r.to) - shift) };
  }
  const chosen = (i, length) => !weeks() || (i >= length - weeks() - skipped() && i < length - skipped());
  const inPeriod = (list) => sum((list || []).filter((_, i) => chosen(i, list.length)));
  const comparedWith = () => (skipped() ? "the week before" : weeks() ? `the ${weeks()} weeks before` : `${shortDay(rangeBefore().from)} to ${shortDay(rangeBefore().to)}`);
  const insightDays = () => ({ 8: 60, 12: 90 }[period] || 28);

  /* ---------- pieces ---------- */

  const tip = (text, name) => window.helpTip(text, name);
  const card = (title, body, tools = "", cls = "") => `<section class="ins-card${cls ? ` ${cls}` : ""}">${title || tools ? `<div class="card-head">${title ? `<h3>${title}</h3>` : ""}${tools}</div>` : ""}${body}</section>`;
  const empty = (text) => `<p class="ins-empty">${text}</p>`;
  const wait = (text) => `<div class="team-state"><span class="spinner"></span> ${text}</div>`;
  const chips = (name, options, on) => `<div class="chip-row" role="group">${options.map(([key, label]) => `<button type="button" class="choice-chip${key === on ? " active" : ""}" data-ins-set="${name}" data-value="${key}" aria-pressed="${key === on}">${esc(label)}</button>`).join("")}</div>`;
  const picker = (name, label, options, on) => `<label class="inline-field"><span>${label}</span><select data-ins="${name}">${options.map(([key, text]) => `<option value="${key}"${String(key) === String(on) ? " selected" : ""}>${esc(text)}</option>`).join("")}</select></label>`;
  // A part that opens on request and stays open through a refresh.
  const fold = (key, label, body) => `<details class="ins-fold" data-fold="${key}"${openRows.has(key) ? " open" : ""}><summary>${label}</summary><div class="ins-fold-body">${body}</div></details>`;

  // One bar per row. rows: { label, value, note, dim }
  function bars(rows) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    return `<div class="ins-funnel">${rows.map((r) => `
      <div class="ins-funnel-row${r.dim ? " is-dim" : ""}"><span class="ins-funnel-label">${esc(r.label)}</span>
        <span class="ins-funnel-track"><span class="ins-funnel-fill" style="width:${r.value ? Math.max(2, Math.round((r.value / max) * 100)) : 0}%"></span></span>
        <span class="ins-funnel-num">${num(r.value)}${r.note ? ` <small>${esc(r.note)}</small>` : ""}</span></div>`).join("")}</div>`;
  }

  // One table for every list on this page. With room it is a plain compact table; in a narrow card each row
  // becomes a small stacked block (see .ins-table in style.css), so nothing runs off the card.
  // cols: [{ label, num?, wide? }] (wide: a line of its own when stacked); rows: arrays of ready-made (already escaped) cell html.
  function table(cols, rows) {
    return `<div class="ins-table-wrap"><table class="ins-table"><thead><tr>${cols.map((c) => `<th${c.num ? ' class="num"' : ""}>${esc(c.label)}</th>`).join("")}</tr></thead><tbody>${rows.map((cells) => `<tr>${cells.map((html, i) => `<td data-label="${esc(cols[i].label)}"${cols[i].num ? ' class="num"' : cols[i].wide ? ' class="wide"' : ""}>${html}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  /* ---------- Summary ---------- */

  const SERIES = { calls: "Calls", meetingsBooked: "Meetings booked", meetingsHeld: "Meetings held", claims: "Leads claimed" };
  const COUNTING = "Calls are results logged on a lead, and taps on a phone number; a tap and its result count once. Weeks start on Monday (UTC).";

  // The days of last week it is held against are over and today is not, so for this week only a rise is called one.
  function change(now, was) {
    if (was === null) return "&nbsp;";
    const diff = now - was;
    if (period === "1" && diff <= 0) return `last week ${num(was)}`;
    if (!diff) return "no change";
    return `<span class="${diff > 0 ? "ins-up" : "ins-down"}">${diff > 0 ? "▲" : "▼"} ${num(Math.abs(diff))}</span> from ${num(was)}`;
  }

  // One sentence on how it is going: calls first, then meetings booked.
  function headline(now, was) {
    if (!now.calls && !now.meetingsBooked) return period === "1" ? "No calls or meetings yet this week." : "No calls or meetings in this time.";
    const plain = `${some(now.calls, "call")} and ${some(now.meetingsBooked, "meeting")} booked`;
    if (!was || (!was.calls && !was.meetingsBooked)) return `${plain}${period === "1" ? " so far this week" : ""}.`;
    if (period === "1") return now.calls > was.calls && now.meetingsBooked >= was.meetingsBooked ? `Already ahead of last week: ${plain}.` : `${plain} so far this week.`;
    const way = (a, b) => (Math.abs(a - b) < Math.max(1, b * 0.05) ? 0 : a > b ? 1 : -1);
    const calls = way(now.calls, was.calls);
    const booked = way(now.meetingsBooked, was.meetingsBooked);
    const by = was.calls >= 10 && calls ? ` ${Math.abs(Math.round(((now.calls - was.calls) / was.calls) * 100))}%` : "";
    const first = calls > 0 ? `Calls are up${by}` : calls < 0 ? `Calls are down${by}` : "Calls are steady";
    const second = booked > 0 ? "more meetings were booked" : booked < 0 ? "fewer meetings were booked" : "meetings booked are about the same";
    const but = (calls > 0 && booked < 0) || (calls < 0 && booked > 0);
    return `${first}, ${but ? "but" : "and"} ${second}.`;
  }

  // The server's notes, without those already said by "Do next", Team or App health, and without words about its old layout.
  const SAID = /no activity in the last|were never contacted|waiting on an admin|^Not connected|^Not installed|failed in the last|new suggestion/;
  const otherNotes = (signals) => signals.filter((s) => s.level !== "good" && !SAID.test(s.text))
    .map((s) => ({ ...s, text: s.text.replace(/ See which filters below.*$/, "").replace("The median time", "The usual time") }));

  // Up to three things worth doing now, most pressing first, each with the button that takes you there.
  function doNext(d) {
    const q = d.friction.queues || {};
    const review = (q.matchReviews || 0) + (q.providerChanges || 0) + (q.conflicts || 0) + (d.friction.suggestions.open || 0);
    const away = Math.max(0, d.team.total - d.team.active7);
    const old = `claimed over ${d.pipeline.staleDays} days ago and never called`;
    const list = [
      [d.pipeline.overdueCallbacks, "callback is overdue", "callbacks are overdue", "See who", "", "overdue"],
      [d.pipeline.neverContacted, `lead was ${old}`, `leads were ${old}`, "Open old leads", "admin", "stale"],
      [review, "item is waiting for your decision", "items are waiting for your decision", "Review", "admin", "queues"],
      [away, "person did nothing in the app this week", "people did nothing in the app this week", "See who", "", "away"],
      [healthCount(), "app problem needs a look", "app problems need a look", "Open app health", "admin", "health"],
    ].filter(([n]) => n > 0).slice(0, 3);
    if (!list.length) return `<p class="ins-note ins-allgood">Nothing needs you right now.</p>`;
    return `<ul class="do-next">${list.map(([n, one, many, label, page, section]) => `<li><b>${num(n)}</b><span>${n === 1 ? one : many}</span><button type="button" class="link-btn" ${page ? `data-goto="${page}" data-section="${section}"${section === "stale" ? ' data-pick="never"' : ""}` : `data-ins-only="${section}"`}>${label}</button></li>`).join("")}</ul>`;
  }

  function columns(d) {
    const byDay = view.by === "day";
    const key = byDay && view.chart.startsWith("meetings") ? "calls" : view.chart; // meetings are counted by week only
    const list = byDay
      ? d.adoption.daily.map((x) => ({ label: shortDay(x.date), value: key === "claims" ? x.claims : x.dials + x.calls }))
      : activity.weeks.map((w, i) => ({ label: w.label, value: activity.totals[key][i] || 0, on: chosen(i, activity.weeks.length) }));
    const max = Math.max(1, ...list.map((x) => x.value));
    const every = Math.ceil(list.length / 8); // room for about eight dates
    const options = Object.entries(SERIES).filter(([k]) => !byDay || !k.startsWith("meetings"));
    return card(`${SERIES[key]} by ${byDay ? "day" : "week"} ${tip(COUNTING, "these numbers")}`, `
      <div class="cols${byDay ? " is-days" : ""}" role="img" aria-label="${esc(`${SERIES[key]}: ${list.map((x) => `${x.label} ${x.value}`).join(", ")}`)}">${list.map((x, i) => `
        <div class="col${x.on ? " is-on" : ""}" title="${esc(`${x.label}: ${num(x.value)}`)}"><span class="col-n">${byDay ? "" : num(x.value)}</span><i style="--h:${(x.value / max).toFixed(3)}"></i><span class="col-d">${i % every === 0 ? esc(x.label) : ""}</span></div>`).join("")}</div>`,
      `<div class="card-tools">${picker("chart", "Show", options, key)}${picker("chart-by", "By", [["week", "Week"], ["day", "Day"]], view.by)}</div>`);
  }

  const activityProblem = () => `<p class="ins-note ins-warn-note">Couldn't load calls and meetings: ${esc(activityError)} <button type="button" class="link-btn" data-ins="reload">Try again</button></p>`;

  function summaryTab(d) {
    let top;
    if (activityError) top = card("", activityProblem());
    else if (!activity) top = card("", wait("Adding up calls and meetings…"));
    else {
      const now = Object.fromEntries(Object.keys(SERIES).map((k) => [k, inPeriod(activity.totals[k])]));
      const was = before ? Object.fromEntries(Object.keys(SERIES).map((k) => [k, sum(before.totals[k])])) : null;
      top = card("", `<p class="ins-headline">${headline(now, was)}</p>
        <div class="big-nums">${Object.entries(SERIES).map(([k, label]) => `<div><span class="bn-label">${label}</span><b>${num(now[k])}</b><span class="bn-sub">${change(now[k], was ? was[k] : null)}</span></div>`).join("")}</div>
        ${was ? `<p class="ins-note">${period === "1" ? "Last week is counted up to the same day. Today isn't over yet." : `Compared with ${comparedWith()}.`}</p>` : ""}`, "", "ins-top");
    }
    const notes = otherNotes(d.signals);
    return `${top}
      ${card("Do next", `${doNext(d)}${notes.length ? fold("notes", some(notes.length, "other note"), `<ul class="ins-list">${notes.map((s) => `<li class="ins-${esc(s.level)}"><span class="ins-dot"></span><span>${esc(s.text)}</span></li>`).join("")}</ul>`) : ""}`)}
      ${activity ? columns(d) : ""}`;
  }

  /* ---------- Team ---------- */

  // What to know about a person first: away, then behind, else on track.
  function repStatus(r, p) {
    const quiet = p ? daysSince(p.lastActive) : null;
    if (p && (quiet === null || quiet >= 7)) return { text: quiet === null ? "Not started" : `Away ${quiet} days`, cls: "is-warn" };
    if (r.overdue) return { text: `${num(r.overdue)} overdue`, cls: "is-warn" };
    if (p && p.neverContacted >= 10) return { text: `${num(p.neverContacted)} never called`, cls: "is-warn" };
    return { text: "On track", cls: "" };
  }

  function repsCard(d) {
    if (activityError) return card("Reps", activityProblem());
    if (!activity) return card("Reps", wait("Loading…"));
    const known = new Map(d.adoption.people.map((p) => [p.id, p]));
    const extra = new Map((activity.userActivity || []).map((u) => [u.id, u]));
    const total = (r, k) => inPeriod(r[k]);
    // Accounts that never do anything (integrations, people who left) stay out of the list.
    const rows = activity.reps.filter((r) => known.has(r.id) || Object.keys(SERIES).some((k) => total(r, k)));
    if (!rows.length) return card("Reps", empty("No reps yet."));
    const cell = (label, value) => `<span class="rep-n"><small>${label}</small>${num(value)}</span>`;
    const fact = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    return card(`Reps ${tip(`Open leads and overdue callbacks are as of now; the other numbers are for the time chosen at the top. ${COUNTING}`, "these numbers")}`, `
      <div class="rep-list">
        <div class="rep-row rep-head" aria-hidden="true"><span>Person</span><span>Calls</span><span>Booked</span><span>Held</span><span>Open leads</span><span></span><span></span></div>
        ${rows.map((r) => {
          const p = known.get(r.id);
          const u = extra.get(r.id);
          const st = r.id === "other" ? null : repStatus(r, p);
          return `<details class="rep" data-fold="rep-${esc(r.id)}"${openRows.has(`rep-${r.id}`) ? " open" : ""}>
            <summary class="rep-row"><span class="rep-who">${window.dmeAvatars ? window.dmeAvatars.html(r.name, 30) : ""}<span>${esc(r.name)}</span>${r.isAdmin ? ' <span class="role-badge">Admin</span>' : ""}</span>
              ${cell("Calls", total(r, "calls"))}${cell("Booked", total(r, "meetingsBooked"))}${cell("Held", total(r, "meetingsHeld"))}${cell("Open leads", r.openLeads)}
              <span class="rep-state">${st ? `<span class="state-pill ${st.cls}">${st.text}</span>` : ""}</span>
              <span class="rep-view">${u ? `<button type="button" class="btn btn-ghost btn-small" data-admin-view-leads data-user-id="${esc(r.id)}" data-display-name="${esc(r.name)}">View leads</button>` : ""}</span></summary>
            <div class="rep-more"><dl>
              ${fact("Leads claimed", num(total(r, "claims")))}
              ${fact("No-shows", num(total(r, "noShows")))}
              ${fact("Meetings ahead", num(r.upcomingMeetings))}
              ${fact("Overdue callbacks", num(r.overdue))}
              ${p ? fact("Never called", num(p.neverContacted)) + fact("Last active", esc(capital(ago(p.lastActive)))) + fact("Actions, last 7 days", `${num(p.weekNow)} <small>was ${num(p.weekPrev)}</small>`) : ""}
              ${u ? fact("Searches", num(u.distinctSearches)) + fact("Disconnected", num(u.disconnectedCount)) + fact("Ideas sent", num(u.suggestionsCount)) : ""}
            </dl></div>
          </details>`;
        }).join("")}
      </div>`, `<span class="card-aside">${num(d.team.active7)} of ${num(d.team.total)} active this week</span>`);
  }

  // Where a note is written: the words can be changed first. The key names the draft.
  const noteBox = (key, name, text) => `<textarea rows="3" maxlength="500" data-draft="${esc(key)}" aria-label="Note to ${esc(name)}">${esc(drafts.get(key) ?? text)}</textarea>
        <div class="ins-nudge-actions"><button type="button" class="btn btn-primary btn-small" data-ins="nudge">Send</button><span class="ins-nudge-status" aria-live="polite"></span></div>`;

  // Only the people "Do next" counted, from the same numbers, worst first, each with what to do about it.
  const BEHIND = {
    overdue: {
      title: "Overdue callbacks", none: "No callbacks are overdue.",
      who: (d) => d.adoption.people.filter((p) => p.overdue > 0).sort((a, b) => b.overdue - a.overdue),
      about: (p) => `${some(p.overdue, "overdue callback")}, last active ${ago(p.lastActive)}`,
      note: (p, first) => `Hi ${first}, you have ${some(p.overdue, "callback")} past due. ${p.overdue === 1 ? "It's" : "They're"} waiting on your Today page whenever you're ready.`,
      // Leads can still belong to an account that is not on the team list.
      rest: (d, people) => { const n = d.pipeline.overdueCallbacks - sum(people.map((p) => p.overdue)); return n > 0 ? `${num(n)} more belong${n === 1 ? "s" : ""} to accounts that aren't on the team list.` : ""; },
    },
    away: {
      title: "Nothing done in the app this week", none: "Everyone was active this week.",
      who: (d) => d.adoption.people.filter((p) => (Date.parse(p.lastActive) || 0) < Date.parse(d.generatedAt) - 7 * DAY).sort((a, b) => (Date.parse(a.lastActive) || 0) - (Date.parse(b.lastActive) || 0)),
      about: (p) => `${p.lastActive ? `Last active ${ago(p.lastActive)}` : "Not started"}, ${some(p.openLeads, "open lead")}`,
      note: (p, first) => `Hi ${first}, we haven't seen you in the app this week. Anything getting in the way? Reply here and we'll help.`,
      rest: () => "",
    },
  };
  function behindCard(d) {
    const kind = BEHIND[view.only];
    const people = kind.who(d);
    const rest = kind.rest(d, people);
    return card(kind.title, `${people.length ? `<ul class="behind">${people.map((p) => {
      const key = `${view.only}-${p.id}`;
      const open = openRows.has(key);
      const last = (d.nudges || []).find((n) => n.userId === p.id && n.lastNoteAt);
      return `<li data-note-to="${esc(p.id)}">
        <span class="rep-who">${window.dmeAvatars ? window.dmeAvatars.html(p.name, 30) : ""}<span>${esc(p.name)}<small>${esc(kind.about(p))}${last ? `, last note ${esc(ago(last.lastNoteAt))}` : ""}</small></span></span>
        <span class="behind-do"><button type="button" class="link-btn" data-admin-view-leads data-user-id="${esc(p.id)}" data-display-name="${esc(p.name)}">View leads</button>${isSuper ? `<button type="button" class="link-btn" data-ins-note="${esc(key)}" aria-expanded="${open}">Write note</button>` : ""}</span>
        ${isSuper ? `<div class="behind-note"${open ? "" : " hidden"}>${noteBox(key, p.name, kind.note(p, p.name.split(" ")[0]))}</div>` : ""}</li>`;
    }).join("")}</ul>` : empty(kind.none)}${rest ? `<p class="ins-note">${rest}</p>` : ""}`, `<button type="button" class="link-btn" data-ins-only="">Show everyone</button>`);
  }

  function nudgeCard(list) {
    if (!isSuper || !list.length) return "";
    return card(`Send a note ${tip("The avatar shows them the note within a minute if they are signed in, or the next time they open the app. Change the words before you send it.", "notes")}`, `
      <ul class="ins-nudges">${list.map((n) => `
      <li data-note-to="${esc(n.userId)}"><details data-fold="note-${esc(n.userId)}-${esc(n.reason)}"${openRows.has(`note-${n.userId}-${n.reason}`) ? " open" : ""}>
        <summary><span class="rep-who">${window.dmeAvatars ? window.dmeAvatars.html(n.name, 30) : ""}<span>${esc(n.name)}<small>${esc(n.reason)}${n.lastNoteAt ? `, last note ${esc(ago(n.lastNoteAt))}` : ""}</small></span></span><span class="link-btn">Write note</span></summary>
        ${noteBox(`note-${n.userId}-${n.reason}`, n.name, n.text)}
      </details></li>`).join("")}</ul>`);
  }

  // When the team calls, in this browser's own time: weekday rows, three-hour columns.
  function heatmap(times) {
    if (!times || !times.length) return `<p class="ins-empty">No calls in this period.</p>`;
    const grid = Array.from({ length: 7 }, () => Array(8).fill(0));
    times.forEach((t) => { const d = new Date(t); grid[(d.getDay() + 6) % 7][Math.floor(d.getHours() / 3)] += 1; });
    const max = Math.max(1, ...grid.flat());
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const hours = ["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"];
    return `<div class="ins-heat"><span></span>${hours.map((h) => `<span class="ins-heat-h">${h}</span>`).join("")}
      ${grid.map((row, i) => `<span class="ins-heat-h">${days[i]}</span>${row.map((n, j) => `<span class="ins-heat-cell" style="--a:${(n / max).toFixed(2)}" title="${days[i]} ${hours[j]}: ${n} calls"></span>`).join("")}`).join("")}</div>`;
  }

  function callingCard(d) {
    const facts = [];
    const c = d.callSystem;
    const best = c && c.weekdays.filter((x) => x.calls >= 20).sort((a, b) => b.answered / b.calls - a.answered / a.calls)[0];
    if (best) facts.push(["Most answered", best.day, `${pct(best.answered / best.calls)} picked up`]);
    if (d.callAt && d.callAt.length) {
      const slots = Array(8).fill(0);
      d.callAt.forEach((t) => { slots[Math.floor(new Date(t).getHours() / 3)] += 1; });
      const top = slots.indexOf(Math.max(...slots));
      const hour = (h) => (h % 24 === 0 ? "12am" : h === 12 ? "12pm" : h > 12 ? `${h - 12}pm` : `${h}am`);
      facts.push(["Busiest time", `${hour(top * 3)} to ${hour(top * 3 + 3)}`, `${pct(slots[top] / d.callAt.length)} of calls`]);
    }
    const f = d.pipeline.firstCall;
    if (f.contacted) {
      const h = f.medianHours;
      facts.push(["First call after", h < 1 ? "Under an hour" : h < 48 ? some(Math.round(h), "hour") : some(Math.round(h / 24), "day"), `${pct(f.within1d / f.claimed)} within a day`]);
    }
    if (!facts.length) return card("When we call", empty("No calls in this time."));
    const count = [{ label: "Calls", num: 1 }, { label: "Answered", num: 1 }, { label: "Rate", num: 1 }];
    const phone = c ? fold("phone", "Phone system calls", `<p class="ins-note"><b>${num(c.calls)}</b> calls, <b>${pct(c.rate)}</b> answered, about ${num(c.talkMinutes)} minutes of conversation.</p>
      ${table([{ label: "Person" }, ...count], c.agents.map((a) => [esc(a.agent), num(a.calls), num(a.answered), pct(a.calls ? a.answered / a.calls : 0)]))}
      ${table([{ label: "Day" }, ...count], c.weekdays.map((x) => [esc(x.day), num(x.calls), num(x.answered), x.calls ? pct(x.answered / x.calls) : "—"]))}`) : "";
    return card(`When we call ${tip(`First call is the usual (median) time from claiming a lead to the first call. ${c ? "Answered means the phone system said so, or the call lasted 15 seconds or more." : "To see when calls get answered, import the phone system's call log in Admin, under Settings."}`, "calling times")}`,
      `<div class="big-nums is-words">${facts.map(([label, value, note]) => `<div><span class="bn-label">${label}</span><b>${esc(value)}</b><span class="bn-sub">${note}</span></div>`).join("")}</div>
      <div class="fold-row">${fold("heat", "See the whole week", heatmap(d.callAt))}${phone}</div>`, `<span class="card-aside">Last ${num(d.days)} days</span>`);
  }

  const teamTab = (d) => (view.only ? behindCard(d) : `${repsCard(d)}${nudgeCard(d.nudges || [])}${callingCard(d)}`);

  /* ---------- Leads ---------- */

  const STAGE_NAMES = { contacted: "Called", won: "Signed" }; // "won" is the Onboarded status
  const SEGMENTS = [["specialties", "Specialty"], ["states", "State"], ["reps", "Rep"]];
  const STEPS = [["won", "Signed"], ["held", "Meetings held"], ["booked", "Meetings booked"], ["contacted", "Called"]];
  const STEP_TITLES = { won: "Who signs most", held: "Who holds most meetings", booked: "Who books most meetings", contacted: "Who gets called most" };
  const SMALL_SAMPLE = 5; // a segment with fewer claimed leads is dimmed: too few to read much into

  // One tile per state in a rough map layout, shaded by the chosen measure.
  const TILES = {
    AK: [0, 0], ME: [0, 10], VT: [1, 9], NH: [1, 10],
    WA: [2, 0], ID: [2, 1], MT: [2, 2], ND: [2, 3], MN: [2, 4], IL: [2, 5], WI: [2, 6], MI: [2, 7], NY: [2, 8], RI: [2, 9], MA: [2, 10],
    OR: [3, 0], NV: [3, 1], WY: [3, 2], SD: [3, 3], IA: [3, 4], IN: [3, 5], OH: [3, 6], PA: [3, 7], NJ: [3, 8], CT: [3, 9],
    CA: [4, 0], UT: [4, 1], CO: [4, 2], NE: [4, 3], MO: [4, 4], KY: [4, 5], WV: [4, 6], VA: [4, 7], MD: [4, 8], DE: [4, 9],
    AZ: [5, 1], NM: [5, 2], KS: [5, 3], AR: [5, 4], TN: [5, 5], NC: [5, 6], SC: [5, 7], DC: [5, 8],
    OK: [6, 3], LA: [6, 4], MS: [6, 5], AL: [6, 6], GA: [6, 7],
    HI: [7, 0], TX: [7, 3], FL: [7, 7],
  };
  const TERRITORY_MEASURES = [
    { key: "claimed", label: "Claimed", value: (r) => r.claimed, show: (v) => num(v) },
    { key: "pickup", label: "Picked up", value: (r) => r.pickup, show: (v) => pct(v) },
    { key: "meeting", label: "Meetings booked", value: (r) => r.meeting, show: (v) => pct(v) },
    { key: "win", label: "Signed", value: (r) => r.win, show: (v) => pct(v) },
  ];
  let territoryMeasure = "claimed";

  function territoryMap(t) {
    if (!t || !t.states || !t.states.length) return empty("No claimed leads with a state yet.");
    const measure = TERRITORY_MEASURES.find((m) => m.key === territoryMeasure) || TERRITORY_MEASURES[0];
    const byState = new Map(t.states.map((r) => [r.state, r]));
    const max = Math.max(...t.states.map(measure.value).filter((v) => v != null), 0.0001);
    const cells = Object.entries(TILES).map(([st, [row, col]]) => {
      const r = byState.get(st);
      const v = r ? measure.value(r) : null;
      const about = r
        ? `${st}: ${num(r.claimed)} claimed, ${num(r.calls)} calls${r.pickup == null ? "" : ` (${pct(r.pickup)} picked up)`}, ${num(r.booked)} meetings booked, ${num(r.won)} signed`
        : `${st}: nothing claimed`;
      const a = v == null ? 0 : Math.max(0.12, v / max);
      return `<span class="ins-tile${r ? "" : " is-empty"}${r && v == null ? " is-na" : ""}${a > 0.55 ? " is-hot" : ""}" style="grid-row:${row + 1};grid-column:${col + 1};--a:${a.toFixed(2)}" title="${esc(about)}"><b>${st}</b><small>${v == null ? "" : measure.show(v)}</small></span>`;
    }).join("");
    const other = t.states.filter((r) => !TILES[r.state]);
    return `${chips("measure", TERRITORY_MEASURES.map((m) => [m.key, m.label]), measure.key)}
      <div class="ins-tiles" role="img" aria-label="Map of states shaded by ${esc(measure.label)}">${cells}</div>
      <p class="ins-note">Last ${num(t.days)} days.${other.length ? ` Also ${esc(other.map((r) => `${r.state} (${num(r.claimed)})`).join(", "))}.` : ""}</p>
      ${fold("states", "Numbers by state", table(
        [{ label: "State" }, { label: "Claimed", num: 1 }, { label: "Calls", num: 1 }, { label: "Picked up", num: 1 }, { label: "Booked", num: 1 }, { label: "Signed", num: 1 }],
        t.states.slice(0, 15).map((r) => [esc(r.state), num(r.claimed), num(r.calls), r.pickup == null ? "—" : pct(r.pickup), pct(r.meeting), pct(r.win)]),
      ))}`;
  }

  function funnelCard(d, F) {
    const p = d.pipeline;
    const lost = d.friction.disconnected;
    const steps = F.total
      ? bars(F.stages.map((s) => ({ label: STAGE_NAMES[s.key] || s.label, value: s.count, note: s.key === "claimed" ? "" : pct(s.ofClaimed) })))
      : empty("No leads were claimed in this time.");
    const now = [...p.statuses.map((s) => ({ label: capital(s.label), value: s.count })), ...(lost.count ? [{ label: "Sent to Disconnected", value: lost.count }] : [])];
    return card(`From claimed to signed ${tip("Each bar is how many of the claimed leads got that far. Signed means the lead was marked onboarded.", "these steps")}`,
      `${steps}${now.length ? fold("statuses", "Where leads are now", bars(now)) : ""}`);
  }

  function segmentCard(d, F) {
    const label = SEGMENTS.find(([k]) => k === view.segment)[1];
    const onMap = view.segment === "states" && view.map;
    const unknown = (r) => /^unknown/i.test(r.label);
    const rows = [...(F[view.segment] || [])].sort((a, b) => unknown(a) - unknown(b) || b[view.step] - a[view.step] || b.claimed - a.claimed);
    const shown = view.allSegments ? rows : rows.slice(0, 6);
    const list = rows.length
      ? bars(shown.map((r) => ({ label: unknown(r) ? `No ${label.toLowerCase()} recorded` : r.label, value: r[view.step], note: `${pct(r[view.step] / r.claimed)} of ${num(r.claimed)}`, dim: r.claimed < SMALL_SAMPLE })))
        + (rows.length > 6 ? `<button type="button" class="link-btn ins-all" data-ins-set="allSegments" data-value="${view.allSegments ? "" : "1"}">${view.allSegments ? "Show fewer" : `Show all ${num(rows.length)}`}</button>` : "")
      : empty("Not enough claimed leads yet.");
    return card(onMap ? "By state, on a map" : `${STEP_TITLES[view.step]} ${tip(`"5% of 210" means 5% of the 210 leads claimed. Faded rows have fewer than ${SMALL_SAMPLE} claimed leads, too few to read much into.`, "this list")}`,
      `<div class="seg-tools">${chips("segment", SEGMENTS, view.segment)}${onMap ? "" : picker("step", "Count", STEPS, view.step)}${view.segment === "states" ? `<button type="button" class="link-btn" data-ins-set="map" data-value="${view.map ? "" : "1"}">${view.map ? "Show the list" : "Show the map"}</button>` : ""}</div>
      ${onMap ? territoryMap(d.territory) : list}`);
  }

  const WIN_LABELS = { savings: "Saves them money", trust: "Trust or a referral", "bad experience": "Bad experience with the old biller", growth: "Growth or capacity", compliance: "Compliance help", timing: "Right timing", other: "Something else" };
  function whyCard(p) {
    const WHY = {
      objections: ["Why they say no", (p.objections || []).map((o) => ({ label: capital(o.reason), value: o.count })), "No reasons yet. Reps pick one under Call intel on a lead."],
      winReasons: ["Why they sign", (p.winReasons || []).map((o) => ({ label: WIN_LABELS[o.reason] || capital(o.reason), value: o.count })), "No reasons yet. The app asks when a lead is marked onboarded."],
      billers: ["Their biller now", (p.billers || []).map((b) => ({ label: b.name, value: b.count, note: (b.objections || []).map((o) => `${capital(o.reason)} ${o.count}`).join(", ") })), "No billers yet. Reps fill in Current biller under Call intel on a lead."],
    };
    const [, rows, none] = WHY[view.why];
    return card("", `${chips("why", Object.entries(WHY).map(([k, v]) => [k, v[0]]), view.why)}${rows.length ? bars(rows) : empty(none)}`, "", "ins-why");
  }

  function neverCalledCard(p) {
    const list = p.stuck || [];
    if (!list.length) return "";
    return card("Claimed but never called", table(
      [{ label: "Lead" }, { label: "Claimed by" }, { label: "Waiting", num: 1 }],
      list.slice(0, 5).map((l) => [esc(rowName(l.company)), esc(l.rep), some(l.days, "day")]),
    ), `<button type="button" class="link-btn" data-goto="admin" data-section="stale" data-pick="never">Open old leads</button>`);
  }

  function leadsTab(d) {
    const F = funnelAlt || d.pipeline.funnel;
    return `${funnelCard(d, F)}${segmentCard(d, F)}${whyCard(d.pipeline)}${neverCalledCard(d.pipeline)}`;
  }

  /* ---------- App health and the call log, shown in Admin > Settings ---------- */

  const checksOf = (sys) => [
    ...((sys && sys.integrations) || []).map((i) => ({ ok: i.configured, label: i.label, note: i.configured ? i.note : "Not connected" })),
    ...((sys && sys.installed) || []).map((i) => ({ ok: i.installed, label: i.label, note: i.installed ? "" : `Not installed (${i.note})` })),
  ];
  function healthCount() {
    if (!data) return 0;
    return checksOf(data.system).filter((c) => !c.ok).length + (data.usage && data.usage.errors.total ? 1 : 0);
  }

  function healthHtml() {
    if (!data) return error ? `<p class="ins-note ins-warn-note">${esc(error)} <button type="button" class="link-btn" data-ins="reload">Try again</button></p>` : wait("Checking…");
    const d = data;
    const u = d.usage;
    const fr = d.friction;
    const noEvents = d.eventsStatus === "failed"
      ? `<p class="ins-note ins-warn-note">Couldn't load this just now. It is missing, not zero.</p>`
      : empty("Not collecting yet. Run sql/046_app_events.sql in Supabase to start.");
    const line = (label, note, cls = "") => `<li class="${cls}"><span class="ins-dot"></span><span>${esc(label)}<small>${note}</small></span></li>`;

    const checks = checksOf(d.system);
    const bad = checks.filter((c) => !c.ok);
    const good = checks.filter((c) => c.ok);
    const connections = `${bad.length ? `<ul class="ins-list">${bad.map((c) => line(c.label, esc(c.note), "ins-bad")).join("")}</ul>` : `<p class="ins-note ins-allgood">Everything is connected.</p>`}
      ${good.length ? fold("working", `${num(good.length)} working`, `<ul class="ins-list">${good.map((c) => line(c.label, esc(c.note), "ins-ok")).join("")}${line("Search source", esc((d.system && d.system.searchSource) || "unknown"), "ins-ok")}${line("Sign-in lasts", `${num((d.system && d.system.sessionHours) || 6)} hours`, "ins-ok")}</ul>`) : ""}`;

    const errors = !u ? noEvents : !u.errors.total ? `<p class="ins-note ins-allgood">None in the last ${num(u.errors.days)} days.</p>` : table(
      [{ label: "What failed" }, { label: "Code" }, { label: "Times", num: 1 }, { label: "People", num: 1 }, { label: "Last seen" }, { label: "Message", wide: 1 }],
      u.errors.top.map((e) => [esc(e.name), esc(e.status), num(e.count), num(e.people), esc(ago(e.last)), esc(e.message)]));

    const sec = (ms) => (ms === null ? "unknown" : ms < 1000 ? "under a second" : `${(ms / 1000).toFixed(1)} seconds`);
    const searches = !u ? noEvents : !u.searches.total ? empty("No searches recorded yet.") : `<ul class="ins-list">
        ${line("Found nothing", `${num(u.searches.zero)} of ${num(u.searches.total)} (${u.searches.zeroShare}%)`, u.searches.zeroShare >= 25 ? "ins-warn" : "")}
        ${line("Usual wait", sec(u.searches.medianMs))}
        ${line("Took 5 seconds or more", num(u.searches.slow))}</ul>
      ${u.searches.zeroTop.length ? fold("zero", "Which searches found nothing", table(
        [{ label: "Specialty" }, { label: "Where" }, { label: "Filters", wide: 1 }, { label: "Times", num: 1 }],
        u.searches.zeroTop.map((r) => [esc(r.specialty), esc(r.states), esc(r.filters || "none"), num(r.count)]))) : ""}`;

    const used = u ? u.features.filter((f) => f.uses) : [];
    const unused = u ? u.features.filter((f) => !f.uses) : [];
    const features = !u ? noEvents : `${used.length ? bars(used.map((f) => ({ label: f.label, value: f.uses, note: some(f.people, "person", "people") }))) : empty("No feature use recorded yet.")}
      ${unused.length ? `<p class="ins-note"><b>Nobody used:</b> ${esc(unused.map((f) => f.label.toLowerCase()).join(", "))}.</p>` : ""}`;

    const leads = `<ul class="ins-list">
      ${line("Bad numbers to fix", `${num(fr.badNumbers.open)} (${num(fr.badNumbers.last7)} this week)`)}
      ${line("Sent to Disconnected", `${num(fr.disconnected.count)} (${fr.disconnected.share}% of claimed)`)}
      ${line("No call notes", num(fr.leadsWithoutNotes))}</ul>`;

    return `${problemBanner(d.problems)}
      <h4>Connections</h4>${connections}
      <h4>Failed requests</h4>${errors}
      <h4>Searches</h4>${searches}
      <h4>What gets used</h4>${features}
      <h4>Lead data</h4>${leads}
      <div class="ins-more"><span>Last ${num(d.days)} days</span><button type="button" class="link-btn" data-ins="reload">Check again</button></div>`;
  }

  // Parts of the page that could not be read this time. They are empty, not zero.
  function problemBanner(problems) {
    const list = (problems || []).filter((p) => p && p.source);
    if (!list.length) return "";
    const names = [...new Set(list.map((p) => p.source))];
    const why = [...new Set(list.map((p) => p.message).filter(Boolean))].slice(0, 2).join(" / ");
    return `<p class="ins-note ins-warn-note" role="alert"><strong>Some numbers are missing:</strong> ${esc(names.join(", "))}. Missing, not zero.${why ? ` (${esc(why)})` : ""} Press Refresh to try again.</p>`;
  }

  // Import the phone system's call log (a CSV export). Nothing is sent until you press Import.
  const importState = { rows: [], mapping: null, name: "", status: "", busy: false };
  const COLUMN_LABELS = { calledAt: "Date and time", phone: "Phone number", durationSec: "Duration", disposition: "Outcome", agent: "Agent" };

  function importCard() {
    const st = importState;
    const mapText = st.mapping ? Object.entries(COLUMN_LABELS).map(([k, label]) => `${label}: ${st.mapping[k] >= 0 ? "found" : "not found"}`).join(" \u00b7 ") : "";
    const ready = st.rows.length > 0 && st.mapping && st.mapping.calledAt >= 0 && st.mapping.phone >= 0;
    return `<div class="intel-grid">
        <label class="intel-field"><span>Call log file (.csv)</span><input type="file" accept=".csv,text/csv" data-ins="calllog-file"></label>
      </div>
      ${st.name ? `<p class="ins-note"><strong>${esc(st.name)}</strong>: ${num(st.rows.length)} rows. ${esc(mapText)}</p>` : ""}
      ${st.name && !ready ? `<p class="ins-note">It needs a date and a phone number column, with headers in the first row.</p>` : ""}
      <p class="ins-note"><button type="button" class="btn btn-primary btn-small" data-ins="calllog-import"${ready && !st.busy ? "" : " disabled"}>${st.busy ? "Importing\u2026" : "Import calls"}</button> <span aria-live="polite">${esc(st.status)}</span></p>`;
  }

  async function runImport() {
    const st = importState;
    if (st.busy || !st.rows.length) return;
    st.busy = true;
    st.status = "";
    paint();
    const total = { received: 0, imported: 0, alreadyThere: 0, skipped: {} };
    try {
      for (let i = 0; i < st.rows.length; i += 500) {
        const part = await apiPost("admin/call-log/import", { rows: st.rows.slice(i, i + 500) });
        total.received += part.received; total.imported += part.imported; total.alreadyThere += part.alreadyThere;
        Object.entries(part.skipped || {}).forEach(([why, n]) => { total.skipped[why] = (total.skipped[why] || 0) + n; });
        st.status = `Importing\u2026 ${num(Math.min(i + 500, st.rows.length))} of ${num(st.rows.length)}`;
        const live = document.querySelector('[data-ins="calllog-import"]')?.parentElement?.querySelector("[aria-live]");
        if (live) live.textContent = st.status;
      }
      const skippedCount = Object.values(total.skipped).reduce((a, b) => a + b, 0);
      st.status = `Done: ${num(total.imported)} new calls, ${num(total.alreadyThere)} already there${skippedCount ? `, ${num(skippedCount)} skipped (${Object.entries(total.skipped).map(([w, n]) => `${n} ${w}`).join(", ")})` : ""}.`;
      st.rows = [];
      st.name = "";
      st.mapping = null;
      refresh();
    } catch (err) {
      st.status = err.message;
    }
    st.busy = false;
    paint();
  }

  async function readCallLog(file) {
    const csv = window.dmeCallLogCsv;
    if (!file || !csv) return;
    const records = csv.parseCsv(await file.text());
    const mapping = records.length ? csv.detectColumns(records[0]) : null;
    importState.name = file.name;
    importState.mapping = mapping;
    importState.rows = mapping ? csv.toImportRows(records, mapping) : [];
    importState.status = "";
    paint();
  }

  // Settings asks for these by leaving an empty element; they are redrawn whenever the numbers change.
  function paint() {
    document.querySelectorAll("[data-ins-host]").forEach((host) => {
      const what = host.dataset.insHost;
      if (what === "health") host.innerHTML = healthHtml();
      else if (what === "calllog") host.innerHTML = importCard();
      else if (what === "health-count") { const n = healthCount(); host.textContent = !data ? "" : n ? `${num(n)} to fix` : "All good"; host.classList.toggle("is-warn", n > 0); }
    });
  }

  /* ---------- page ---------- */

  function render() {
    paint();
    if (!panel) return;
    if (!data) {
      panel.innerHTML = error
        ? `<div class="today-empty"><div class="today-empty-title">Couldn't load the numbers</div><p class="ins-empty">${esc(error)}</p>
             <button type="button" class="btn btn-primary" data-ins="reload">Try again</button></div>`
        : skeletonPanel("Adding up the numbers");
      return;
    }
    const d = data;
    const max = iso(Date.now());
    const typing = document.activeElement && panel.contains(document.activeElement) ? document.activeElement : null;
    const caret = typing && typing.dataset.draft ? [typing.dataset.draft, typing.selectionStart, typing.selectionEnd] : null;
    // Who is behind is as of now, so there is no time to choose.
    const time = tab === "team" && view.only ? "" : tab === "leads"
      ? picker("funnel-days", "Claimed", FUNNEL_RANGES, funnelDays)
      : `${picker("period", "Show", PERIODS, period)}${period === "custom" ? `<span class="inline-field"><input type="date" data-ins="from" value="${from}" max="${max}" aria-label="From"><span>to</span><input type="date" data-ins="to" value="${to}" max="${max}" aria-label="To"></span>` : ""}`;
    panel.innerHTML = `
      <div class="ins-wrap">
        <div class="ins-head"><h2 class="ins-title">How we're doing</h2>
          <div class="ins-tools">${time}<button type="button" class="btn btn-ghost" data-ins="reload"${loading ? " disabled" : ""}>${loading ? "Refreshing…" : "Refresh"}</button></div></div>
        <div class="admin-seg ins-tabs" role="tablist" aria-label="Insight sections">${TABS.map(([k, label]) => `<button type="button" class="admin-seg-btn${k === tab ? " is-active" : ""}" role="tab" data-ins-tab="${k}" aria-selected="${k === tab}">${label}</button>`).join("")}</div>
        ${problemBanner(d.problems)}
        ${{ summary: summaryTab, team: teamTab, leads: leadsTab }[tab](d)}
      </div>`;
    const box = caret && [...panel.querySelectorAll("[data-draft]")].find((t) => t.dataset.draft === caret[0]);
    if (box) { box.focus(); box.setSelectionRange(caret[1], caret[2]); }
  }

  /* ---------- loading ---------- */

  async function loadFunnel() {
    if (!funnelDays) { funnelAlt = null; return; }
    try {
      funnelAlt = await apiGet("admin/funnel", { days: funnelDays });
    } catch (err) {
      console.log("[insights] funnel: " + err.message);
      funnelAlt = null;
      funnelDays = 0;
      showToast("Couldn't load that time, so this shows all time", true);
    }
  }

  // The chosen weeks (at least eight, for the chart), then the days before them to compare with. One after the other:
  // each of them reads every lead's notes.
  async function loadActivity(token) {
    try {
      const next = await apiGet("admin/team-activity", weeks() ? { weeks: Math.max(8, weeks()) } : range());
      if (token !== loadToken) return;
      activity = next;
      activityError = "";
      render();
      const past = await apiGet("admin/team-activity", rangeBefore()).catch((err) => { console.log("[insights] comparison: " + err.message); return null; });
      if (token === loadToken) before = past;
    } catch (err) {
      if (token !== loadToken) return;
      activity = null;
      activityError = err.message;
    }
  }

  async function refresh() {
    if (!canView) return;
    const token = ++loadToken;
    loading = true;
    error = "";
    render();
    const numbers = (async () => {
      try {
        const next = await apiGet("admin/insights", { days: insightDays() });
        if (token === loadToken) data = next;
      } catch (err) {
        console.log("[insights] " + err.message);
        if (token === loadToken && !data) error = err.message;
      }
      if (token === loadToken) render();
    })();
    await Promise.all([numbers, loadFunnel(), loadActivity(token)]);
    if (token !== loadToken) return;
    loading = false;
    render();
  }

  // Another time was chosen: the old numbers must not show under the new name while it loads.
  function periodChanged() {
    activity = null;
    before = null;
    activityError = "";
    refresh();
  }

  // Only what App health needs, for someone who opens Settings without opening Insights first.
  async function loadHealth() {
    paint();
    if (!canView || data || loading) return;
    try { data = await apiGet("admin/insights", { days: insightDays() }); error = ""; } catch (err) { error = err.message; }
    paint();
  }

  function openTab(key) {
    if (key === "quality" || key === "system") { switchView("admin"); window.dmeAdmin?.open("health"); return; } // moved to Admin > Settings
    const known = OLD_TABS[key] || key;
    if (!TABS.some(([k]) => k === known)) return;
    tab = known;
    view.only = "";
    remember(KEYS.tab, tab);
    if (data) render();
  }
  window.dmeInsights = { openTab, paint, loadHealth };

  /* ---------- wiring ---------- */

  // On the document, because App health and the call log import sit in Admin.
  document.addEventListener("click", (e) => {
    if (!canView) return;
    const act = e.target.closest("[data-ins]");
    if (act && act.dataset.ins === "reload") {
      if (state.view === "insights") refresh();
      else { data = null; error = ""; loadHealth(); }
    } else if (act && act.dataset.ins === "nudge") sendNudge(act);
    else if (act && act.dataset.ins === "calllog-import") runImport();

    const set = e.target.closest("[data-ins-set]");
    if (set) {
      const { insSet: name, value } = set.dataset;
      if (name === "measure") territoryMeasure = value;
      else view[name] = typeof view[name] === "boolean" ? Boolean(value) : value;
      if (name === "segment") view.allSegments = false;
      render();
      panel.querySelector(`[data-ins-set="${name}"]${typeof view[name] === "boolean" ? "" : `[data-value="${value}"]`}`)?.focus();
    }
    const tabBtn = e.target.closest("[data-ins-tab]");
    if (tabBtn) {
      openTab(tabBtn.dataset.insTab);
      panel.querySelector(`[data-ins-tab="${tab}"]`)?.focus();
    }
    const only = e.target.closest("[data-ins-only]");
    if (only) {
      openTab("team");
      view.only = only.dataset.insOnly;
      render();
      window.scrollTo({ top: 0 });
      panel.querySelector(view.only ? '[data-ins-only=""]' : '[data-ins-tab="team"]')?.focus({ preventScroll: true });
    }
    const write = e.target.closest("[data-ins-note]");
    if (write) {
      const box = write.closest("li").querySelector(".behind-note");
      box.hidden = !box.hidden;
      write.setAttribute("aria-expanded", String(!box.hidden));
      if (box.hidden) openRows.delete(write.dataset.insNote); else { openRows.add(write.dataset.insNote); box.querySelector("textarea").focus(); }
    }
    const leads = e.target.closest("[data-admin-view-leads]");
    if (leads) {
      e.preventDefault(); // the button sits in a row that opens: only show the leads
      openAdminUserLeads(leads.dataset.userId, leads.dataset.displayName);
    }
  });

  document.addEventListener("toggle", (e) => {
    const key = e.target.dataset && e.target.dataset.fold;
    if (!key) return;
    if (e.target.open) openRows.add(key); else openRows.delete(key);
  }, true);

  document.addEventListener("input", (e) => {
    if (e.target.dataset && e.target.dataset.draft) drafts.set(e.target.dataset.draft, e.target.value);
  });

  async function sendNudge(btn) {
    const row = btn.closest("[data-note-to]");
    const userId = row.dataset.noteTo;
    const status = row.querySelector(".ins-nudge-status");
    const body = row.querySelector("textarea").value.trim();
    if (!body) { status.textContent = "Write the note first."; return; }
    btn.disabled = true;
    status.textContent = "Sending\u2026";
    try {
      await apiPost("admin/insights/nudge", { userId, body });
      status.textContent = "Sent. The avatar will show it within a minute.";
      (data?.nudges || []).filter((n) => n.userId === userId).forEach((n) => { n.lastNoteAt = new Date().toISOString(); });
    } catch (err) {
      status.textContent = err.message;
      btn.disabled = false;
    }
  }

  document.addEventListener("change", (e) => {
    const t = e.target;
    const what = t.dataset && t.dataset.ins;
    if (!canView || !what) return;
    if (what === "calllog-file") readCallLog(t.files && t.files[0]);
    else if (what === "chart") { view.chart = t.value; render(); }
    else if (what === "chart-by") { view.by = t.value; render(); }
    else if (what === "step") { view.step = t.value; render(); }
    else if (what === "period") {
      period = t.value;
      remember(KEYS.period, period);
      if (period === "custom" && !(from && to)) { from = iso(Date.now() - 29 * DAY); to = iso(Date.now()); }
      periodChanged();
    } else if (what === "from" || what === "to") {
      if (what === "from") from = t.value; else to = t.value;
      if (!from || !to) return; // wait until both dates are picked
      if (from > to) { showToast("The start date is after the end date", true); return; }
      periodChanged();
    } else if (what === "funnel-days") {
      funnelDays = Number(t.value) || 0;
      remember(KEYS.funnel, String(funnelDays));
      loadFunnel().then(render);
    }
  });

  const hooks = window.dmeHooks;
  const previousOnView = hooks.onView;
  hooks.onView = (name) => {
    if (name === "insights" && canView) refresh();
    previousOnView?.(name);
  };

  async function checkFlags() {
    if (!getSession() || getSession().mustChangePassword) return;
    try {
      const flags = await apiGet("auth/flags");
      setAccess({ admin: flags.isAdmin, superAdmin: flags.isSuperAdmin });
      if (state.view === "insights" && canView) refresh();
      else if (state.view === "admin" && canView && document.querySelector("[data-ins-host]")) loadHealth();
    } catch (err) {
      console.log("[insights] " + err.message);
    }
  }

  const previousSignedIn = hooks.onSignedIn;
  hooks.onSignedIn = () => { previousSignedIn?.(); checkFlags(); };
  const previousSignedOut = hooks.onSignedOut;
  hooks.onSignedOut = () => {
    previousSignedOut?.();
    loadToken += 1;
    loading = false;
    data = null;
    activity = null;
    before = null;
    funnelAlt = null;
    error = "";
    openRows.clear();
    drafts.clear();
    view.only = "";
    setAccess({ admin: false, superAdmin: false });
    if (panel) panel.innerHTML = "";
  };

  if (getSession()) checkFlags();
})();
