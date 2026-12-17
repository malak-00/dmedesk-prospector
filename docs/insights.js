/* App insights: its own page for admins and super admins (the Insights tab).
   Usage and adoption, how far leads get, why leads say no, where people hit friction, and system health, all from
   GET admin/insights (see worker/src/lib/insights.js). Read-only analytics: managing people, queues and settings
   stays on the Admin page. Admins can read everything; only a super admin can send the avatar notes it suggests.
   A super admin's Home (the Today tab) is superhome.js. */
(function () {
  "use strict";

  const panel = document.getElementById("insightsPanel");
  const insightsTab = document.getElementById("insightsTab");
  const DAYS_KEY = "dmeInsightsDays";
  const FUNNEL_KEY = "dmeInsightsFunnelDays";
  const FUNNEL_RANGES = [[30, "Last 30 days"], [90, "Last 90 days"], [180, "Last 6 months"], [0, "All time"]];
  const RANGES = [14, 28, 60, 90];

  const TABS = [["overview", "Overview"], ["people", "People"], ["pipeline", "Pipeline"], ["quality", "Search & errors"], ["system", "System"]];
  const TAB_KEY = "dmeInsightsTab";
  let tab = "overview";
  try { const t = localStorage.getItem(TAB_KEY); if (TABS.some(([k]) => k === t)) tab = t; } catch { /* default */ }
  let canView = false; // an admin or super admin
  let isSuper = false; // may send avatar notes
  let data = null;
  let funnelDays = 0; // which claims the funnel and conversion tables count: 0 = all time
  let funnelAlt = null; // the answer for another period; null means use the all-time numbers in `data`
  let days = 28;
  let loading = false;
  let error = "";

  try {
    const saved = Number(localStorage.getItem(DAYS_KEY));
    if (RANGES.includes(saved)) days = saved;
    const savedFunnel = Number(localStorage.getItem(FUNNEL_KEY));
    if (FUNNEL_RANGES.some(([n]) => n === savedFunnel)) funnelDays = savedFunnel;
  } catch { /* defaults apply */ }

  const num = (n) => Number(n || 0).toLocaleString();
  const esc = (s) => escapeHtml(String(s ?? ""));
  const pct = (x) => `${Math.round((x || 0) * 100)}%`;

  function ago(iso) {
    const t = Date.parse(iso);
    if (!t) return "never";
    const d = Math.floor((Date.now() - t) / 86_400_000);
    if (d <= 0) return "today";
    if (d === 1) return "yesterday";
    return `${d} days ago`;
  }

  // Who may see the page and who may send notes, from GET auth/flags.
  function setAccess({ admin, superAdmin }) {
    canView = Boolean(admin || superAdmin);
    isSuper = Boolean(superAdmin);
    if (insightsTab) insightsTab.hidden = !canView;
  }

  /* ---------- pieces ---------- */

  const kpi = (label, value, sub) =>
    `<div class="kpi-card"><span class="kpi-label">${esc(label)}</span><span class="kpi-value">${esc(value)}</span><span class="kpi-sub">${esc(sub || " ")}</span></div>`;

  const capital = (v) => String(v || "").charAt(0).toUpperCase() + String(v || "").slice(1);
  const shortDay = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  // The bars stretch to the card; the dates and the key are ordinary text under them, so they stay readable on a phone.
  function chart(daily) {
    if (!daily.length) return "";
    const H = 100;
    const max = Math.max(1, ...daily.map((d) => d.claims + d.dials + d.calls));
    const bars = daily.map((d, i) => {
      let y = H;
      const parts = [["calls", "var(--c-calls)"], ["dials", "var(--c-taps)"], ["claims", "var(--c-claims)"]].map(([key, color]) => {
        const h = (d[key] / max) * H;
        y -= h;
        return h > 0 ? `<rect x="${i * 10 + 1}" y="${y.toFixed(1)}" width="8" height="${h.toFixed(1)}" fill="${color}"/>` : "";
      }).join("");
      return `<g><title>${esc(shortDay(d.date))}: ${num(d.calls)} logged calls, ${num(d.dials)} phone taps, ${num(d.claims)} claims</title><rect x="${i * 10}" y="0" width="10" height="${H}" fill="transparent"/>${parts}</g>`;
    }).join("");
    return `<svg class="ins-chart" viewBox="0 0 ${daily.length * 10} ${H}" preserveAspectRatio="none" role="img" aria-label="Daily activity: claims, phone taps and logged calls">${bars}</svg>
      <div class="ins-chart-days"><span>${esc(shortDay(daily[0].date))}</span><span>busiest day: ${num(max)}</span><span>${esc(shortDay(daily[daily.length - 1].date))}</span></div>
      <div class="ins-legend"><span><i style="background:var(--c-calls)"></i>Logged calls</span><span><i style="background:var(--c-taps)"></i>Phone taps</span><span><i style="background:var(--c-claims)"></i>Claims</span></div>`;
  }

  function trend(p) {
    if (!p.weekNow && !p.weekPrev) return '<span class="ins-dim">no activity</span>';
    const diff = p.weekNow - p.weekPrev;
    const cls = diff > 0 ? "ins-up" : diff < 0 ? "ins-down" : "";
    return `<span class="${cls}">${diff > 0 ? "\u25B2" : diff < 0 ? "\u25BC" : "\u2013"} ${num(p.weekNow)} <small>(was ${num(p.weekPrev)})</small></span>`;
  }

  // One table for every list on this page. With room it is a plain compact table; in a narrow card each row
  // becomes a small stacked block (see .ins-table in style.css), so nothing runs off the card.
  // cols: [{ label, num?, wide? }] (wide: a line of its own when stacked); rows: arrays of ready-made (already escaped) cell html.
  function table(cols, rows) {
    return `<div class="ins-table-wrap"><table class="ins-table"><thead><tr>${cols.map((c) => `<th${c.num ? ' class="num"' : ""}>${esc(c.label)}</th>`).join("")}</tr></thead><tbody>${rows.map((cells) => `<tr>${cells.map((html, i) => `<td data-label="${esc(cols[i].label)}"${cols[i].num ? ' class="num"' : cols[i].wide ? ' class="wide"' : ""}>${html}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  // Adoption only: who is using the app and who is stuck. Calls, meetings and claims per rep and week are Admin > Team activity.
  function people(list) {
    if (!list.length) return `<p class="ins-empty">No reps yet.</p>`;
    const recent = (p) => p.lastActive && Date.now() - Date.parse(p.lastActive) < 7 * 86_400_000;
    return table(
      [{ label: "Person" }, { label: "Last active" }, { label: "Vs last week" }, { label: "Searches", num: 1 }, { label: "Open leads", num: 1 }, { label: "Never called", num: 1 }],
      list.map((p) => [
        `${esc(p.name)}${p.isAdmin ? ' <span class="role-badge">Admin</span>' : ""}`,
        recent(p) ? esc(ago(p.lastActive)) : `<span class="ins-dim">${esc(ago(p.lastActive))}</span>`,
        trend(p),
        num(p.searches), num(p.openLeads), num(p.neverContacted),
      ]),
    ) + `<div class="ins-more"><span>Calls, meetings and claims for each rep, week by week</span><button type="button" class="link-btn" data-goto="admin" data-section="team">Open team activity</button></div>`;
  }

  // The billers reps recorded under Call intel, counted, with the objections that came with each (sql/050).
  function billersList(list) {
    if (!list || !list.length) return `<p class="ins-empty">No billers recorded yet. Reps fill in "Current biller" under Call intel on a lead (sql/050).</p>`;
    const max = Math.max(1, ...list.map((b) => b.count));
    const cap = (t) => String(t).charAt(0).toUpperCase() + String(t).slice(1);
    return `<div class="ins-funnel">${list.map((b) => `
      <div class="ins-funnel-row ins-biller-row"><span class="ins-funnel-label" title="${esc(b.name)}">${esc(b.name)}</span>
        <span class="ins-funnel-track"><span class="ins-funnel-fill" style="width:${Math.max(3, Math.round((b.count / max) * 100))}%"></span></span>
        <span class="ins-funnel-num">${num(b.count)}${b.objections && b.objections.length ? ` <small>${esc(b.objections.map((o) => `${cap(o.reason)} ${o.count}`).join(", "))}</small>` : ""}</span></div>`).join("")}</div>`;
  }

  // The phone system's calls in the period (sql/053), imported from its call log.
  function callSystemCard(c) {
    if (!c) return `<p class="ins-empty">No phone system calls in this period yet. Import the call log under System.</p>`;
    return `<p class="ins-note"><strong>${num(c.calls)}</strong> calls, <strong>${num(c.answered)}</strong> answered (${pct(c.rate)}), about ${num(c.talkMinutes)} minutes of conversation.</p>
      ${table([{ label: "Agent" }, { label: "Calls", num: 1 }, { label: "Answered", num: 1 }, { label: "Rate", num: 1 }],
        c.agents.map((a) => [esc(a.agent), num(a.calls), num(a.answered), pct(a.calls ? a.answered / a.calls : 0)]))}
      ${table([{ label: "Day" }, { label: "Calls", num: 1 }, { label: "Answered", num: 1 }, { label: "Rate", num: 1 }],
        c.weekdays.map((d) => [esc(d.day), num(d.calls), num(d.answered), d.calls ? pct(d.answered / d.calls) : "\u2014"]))}
      <p class="ins-note">Answered means the phone system said so, or the call lasted 15 seconds or more.</p>`;
  }

  // Import the phone system's call log (a CSV export). Nothing is sent until you press Import.
  const importState = { rows: [], mapping: null, name: "", status: "", busy: false };
  const COLUMN_LABELS = { calledAt: "Date and time", phone: "Phone number", durationSec: "Duration", disposition: "Outcome", agent: "Agent" };

  function importCard() {
    const st = importState;
    const mapText = st.mapping ? Object.entries(COLUMN_LABELS).map(([k, label]) => `${label}: ${st.mapping[k] >= 0 ? "found" : "not found"}`).join(" \u00b7 ") : "";
    const ready = st.rows.length > 0 && st.mapping && st.mapping.calledAt >= 0 && st.mapping.phone >= 0;
    return `<p class="ins-note">Upload the call log exported from the phone system (a CSV with one row per call). Calls already imported are skipped, so it is safe to upload an overlapping file. Matched to leads by phone number.</p>
      <div class="intel-grid">
        <label class="intel-field"><span>Call log file (.csv)</span><input type="file" accept=".csv,text/csv" data-ins="calllog-file"></label>
      </div>
      ${st.name ? `<p class="ins-note"><strong>${esc(st.name)}</strong>: ${num(st.rows.length)} rows. ${esc(mapText)}</p>` : ""}
      ${st.name && !ready ? `<p class="ins-note">Needs at least a date and a phone number column. Check the file's first row has headers.</p>` : ""}
      <p class="ins-note"><button type="button" class="btn btn-primary btn-small" data-ins="calllog-import"${ready && !st.busy ? "" : " disabled"}>${st.busy ? "Importing\u2026" : "Import calls"}</button> <span aria-live="polite">${esc(st.status)}</span></p>`;
  }

  async function runImport() {
    const st = importState;
    if (st.busy || !st.rows.length) return;
    st.busy = true;
    st.status = "";
    render();
    const total = { received: 0, imported: 0, alreadyThere: 0, skipped: {} };
    try {
      for (let i = 0; i < st.rows.length; i += 500) {
        const part = await apiPost("admin/call-log/import", { rows: st.rows.slice(i, i + 500) });
        total.received += part.received; total.imported += part.imported; total.alreadyThere += part.alreadyThere;
        Object.entries(part.skipped || {}).forEach(([why, n]) => { total.skipped[why] = (total.skipped[why] || 0) + n; });
        st.status = `Importing\u2026 ${num(Math.min(i + 500, st.rows.length))} of ${num(st.rows.length)}`;
        const live = panel.querySelector('[data-ins="calllog-import"]')?.parentElement?.querySelector("[aria-live]");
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
    render();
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
    render();
  }

  // Why leads signed (sql/056), asked when a lead is marked onboarded.
  const WIN_LABELS = { savings: "Saves them money", trust: "Trust or a referral", "bad experience": "Bad experience with the old biller", growth: "Growth or capacity", compliance: "Compliance help", timing: "Right timing", other: "Something else" };
  function winReasonsList(list) {
    if (!list || !list.length) return `<p class="ins-empty">No wins explained yet. When a lead is marked onboarded, a small bar asks what tipped it (sql/056).</p>`;
    const max = Math.max(1, ...list.map((o) => o.count));
    return `<div class="ins-funnel">${list.map((o) => `
      <div class="ins-funnel-row"><span class="ins-funnel-label" title="${esc(WIN_LABELS[o.reason] || o.reason)}">${esc(WIN_LABELS[o.reason] || o.reason)}</span>
        <span class="ins-funnel-track"><span class="ins-funnel-fill" style="width:${Math.max(3, Math.round((o.count / max) * 100))}%"></span></span>
        <span class="ins-funnel-num">${num(o.count)}</span></div>`).join("")}</div>`;
  }

  // The reasons leads gave for not signing, from Call intel (sql/050).
  function objectionsList(list) {
    if (!list || !list.length) return `<p class="ins-empty">No objections recorded yet. Reps pick one under Call intel on a lead (sql/050).</p>`;
    const max = Math.max(1, ...list.map((o) => o.count));
    const cap = (t) => String(t).charAt(0).toUpperCase() + String(t).slice(1);
    return `<div class="ins-funnel">${list.map((o) => `
      <div class="ins-funnel-row"><span class="ins-funnel-label" title="${esc(cap(o.reason))}">${esc(cap(o.reason))}</span>
        <span class="ins-funnel-track"><span class="ins-funnel-fill" style="width:${Math.max(3, Math.round((o.count / max) * 100))}%"></span></span>
        <span class="ins-funnel-num">${num(o.count)}</span></div>`).join("")}</div>`;
  }

  function funnel(f) {
    if (!f.total) return `<p class="ins-empty">No claimed leads to measure yet.</p>`;
    return `<div class="ins-funnel">${f.stages.map((s) => `
      <div class="ins-funnel-row"><span class="ins-funnel-label">${esc(s.label)}</span>
        <span class="ins-funnel-track"><span class="ins-funnel-fill" style="width:${Math.max(2, Math.round(s.ofClaimed * 100))}%"></span></span>
        <span class="ins-funnel-num">${num(s.count)} <small>${pct(s.ofClaimed)}</small></span></div>`).join("")}</div>`;
  }

  function firstCall(fc) {
    if (!fc.claimed) return `<p class="ins-empty">No leads were claimed in this period.</p>`;
    if (!fc.contacted) return `<p class="ins-empty">${num(fc.claimed)} leads claimed, none called yet.</p>`;
    const hours = fc.medianHours;
    const med = hours < 1 ? "under an hour" : hours < 48 ? `${Math.round(hours)} hours` : `${Math.round(hours / 24)} days`;
    return `<div class="ins-big">${esc(med)}</div><p class="ins-note">median time from claiming to the first call</p>
      <ul class="ins-list">
        <li><span class="ins-dot"></span><span>Called within a day<small>${num(fc.within1d)} of ${num(fc.claimed)} claimed (${Math.round((fc.within1d / fc.claimed) * 100)}%)</small></span></li>
        <li><span class="ins-dot"></span><span>Called within 3 days<small>${num(fc.within3d)} of ${num(fc.claimed)} (${Math.round((fc.within3d / fc.claimed) * 100)}%)</small></span></li>
        <li><span class="ins-dot"></span><span>Never called yet<small>${num(fc.claimed - fc.contacted)}</small></span></li></ul>`;
  }

  // Which specialties / states convert: one block per segment, with a short bar for each step a lead can reach.
  // A segment with fewer than SMALL_SAMPLE claimed leads is dimmed: too few to read much into.
  const SMALL_SAMPLE = 5;
  function segments(title, rows) {
    if (!rows.length) return `<p class="ins-empty">Not enough claimed leads yet.</p>`;
    const step = (label, count, of) => {
      const share = of ? count / of : 0;
      return `<div class="ins-seg-step" title="${esc(`${num(count)} of ${num(of)} claimed leads`)}">
        <span class="ins-seg-label">${esc(label)}<b>${pct(share)}</b></span>
        <i class="ins-seg-bar"><u style="width:${Math.round(share * 100)}%"></u></i></div>`;
    };
    return `<ul class="ins-seg" aria-label="${esc(title)}">${rows.map((r) => `
      <li class="${r.claimed < SMALL_SAMPLE ? "is-small" : ""}"${r.claimed < SMALL_SAMPLE ? ` title="Only ${num(r.claimed)} claimed: too few to read much into"` : ""}>
        <div class="ins-seg-head"><span class="ins-seg-name">${esc(r.label)}</span><span class="ins-seg-n">${num(r.claimed)} claimed</span></div>
        <div class="ins-seg-steps">${step("Called", r.contacted, r.claimed)}${step("Meeting booked", r.booked, r.claimed)}${step("Meeting held", r.held, r.claimed)}${step("Onboarded", r.won, r.claimed)}</div>
      </li>`).join("")}</ul>
      <p class="ins-note">Share of each ${esc(title.toLowerCase())}'s claimed leads that reached each step. Hover a bar for the counts. Faded rows have fewer than ${SMALL_SAMPLE} claimed leads.</p>`;
  }

  function stuckList(list) {
    if (!list.length) return `<p class="ins-empty">Nothing stuck. Every claimed lead has been called or updated.</p>`;
    return table(
      [{ label: "Lead" }, { label: "Claimed by" }, { label: "Waiting", num: 1 }],
      list.map((l) => [esc(rowName(l.company)), esc(l.rep), `${num(l.days)} days`]),
    );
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

  // Territory map: one tile per state in a rough map layout, shaded by the chosen measure.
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
    { key: "claimed", label: "Leads claimed", value: (r) => r.claimed, show: (v) => num(v) },
    { key: "pickup", label: "Pickup rate", value: (r) => r.pickup, show: (v) => pct(v) },
    { key: "meeting", label: "Meetings booked", value: (r) => r.meeting, show: (v) => pct(v) },
    { key: "win", label: "Onboarded", value: (r) => r.win, show: (v) => pct(v) },
  ];
  let territoryMeasure = "claimed";

  function territoryMap(t) {
    if (!t || !t.states || !t.states.length) return `<p class="ins-empty">No claimed leads with a state yet.</p>`;
    const measure = TERRITORY_MEASURES.find((m) => m.key === territoryMeasure) || TERRITORY_MEASURES[0];
    const byState = new Map(t.states.map((r) => [r.state, r]));
    const values = t.states.map(measure.value).filter((v) => v != null);
    const max = Math.max(...values, 0.0001);
    const tiles = Object.entries(TILES).map(([st, [row, col]]) => {
      const r = byState.get(st);
      const v = r ? measure.value(r) : null;
      const tip = r
        ? `${st}: ${num(r.claimed)} claimed, ${r.calls} logged calls (${r.pickup == null ? "pickup rate needs " + 5 + "+ calls" : pct(r.pickup) + " picked up"}), ${num(r.booked)} meetings booked, ${num(r.won)} onboarded`
        : `${st}: nothing claimed`;
      const a = v == null ? 0 : Math.max(0.12, v / max);
      return `<span class="ins-tile${r ? "" : " is-empty"}${r && v == null ? " is-na" : ""}${a > 0.55 ? " is-hot" : ""}" style="grid-row:${row + 1};grid-column:${col + 1};--a:${a.toFixed(2)}" title="${esc(tip)}"><b>${st}</b><small>${v == null ? "" : measure.show(v)}</small></span>`;
    }).join("");
    const known = new Set(Object.keys(TILES));
    const other = t.states.filter((r) => !known.has(r.state));
    return `<div class="ins-terr-toggle" role="group" aria-label="Measure">${TERRITORY_MEASURES.map((m) =>
      `<button type="button" class="choice-chip${m.key === territoryMeasure ? " active" : ""}" data-ins="territory" data-measure="${m.key}">${esc(m.label)}</button>`).join("")}</div>
      <div class="ins-tiles" role="img" aria-label="Map of states shaded by ${esc(measure.label)}">${tiles}</div>
      <p class="ins-note">Last ${num(t.days)} days. Darker means more. A state shows a pickup rate only after 5 logged calls there.${other.length ? ` Also: ${esc(other.map((r) => `${r.state} (${num(r.claimed)})`).join(", "))}.` : ""}</p>
      ${table(
        [{ label: "State" }, { label: "Claimed", num: 1 }, { label: "Calls", num: 1 }, { label: "Pickup", num: 1 }, { label: "Meetings booked", num: 1 }, { label: "Onboarded", num: 1 }],
        t.states.slice(0, 15).map((r) => [esc(r.state), num(r.claimed), num(r.calls), r.pickup == null ? "\u2014" : pct(r.pickup), pct(r.meeting), pct(r.win)]),
      )}`;
  }

  function nudgeList(list) {
    if (!list.length) return `<p class="ins-empty">Nobody needs a nudge right now.</p>`;
    return `<ul class="ins-nudges">${list.map((n, i) => `
      <li data-nudge="${i}"><div class="ins-nudge-head"><strong>${esc(n.name)}</strong><span class="role-badge">${esc(n.reason)}</span>
        ${n.lastNoteAt ? `<small class="ins-dim">Note sent ${esc(ago(n.lastNoteAt))}</small>` : ""}</div>
        <textarea rows="2" maxlength="500" aria-label="Note to ${esc(n.name)}">${esc(n.text)}</textarea>
        <div class="ins-nudge-actions"><button type="button" class="btn btn-primary btn-small" data-ins="nudge" data-i="${i}">Send as avatar note</button><span class="ins-nudge-status" aria-live="polite"></span></div></li>`).join("")}</ul>`;
  }

  const NOT_COLLECTING = `<p class="ins-empty">Not collecting yet. Run sql/046_app_events.sql in Supabase, then this fills in as people use the app.</p>`;
  const COULD_NOT_LOAD = `<p class="ins-note ins-warn-note"><strong>Couldn't load the event log just now.</strong> This is not "nothing happened": searches, feature use and errors are missing from this view. Press Refresh to try again.</p>`;
  // Set at the start of each render: whether the event log was read ("ok"), isn't installed, or failed to load.
  let eventsStatus = "ok";
  const noEvents = () => (eventsStatus === "failed" ? COULD_NOT_LOAD : NOT_COLLECTING);

  // Parts of the page that could not be read this time. They are empty, not zero.
  function problemBanner(problems) {
    const list = (problems || []).filter((p) => p && p.source);
    if (!list.length) return "";
    const names = [...new Set(list.map((p) => p.source))];
    const why = [...new Set(list.map((p) => p.message).filter(Boolean))].slice(0, 2).join(" / ");
    return `<p class="ins-note ins-warn-note" role="alert"><strong>Some numbers could not be loaded just now:</strong> ${esc(names.join(", "))}. They are missing from this view, not zero.${why ? ` Reason: ${esc(why)}.` : ""} Press Refresh to try again.</p>`;
  }

  function searchQuality(u) {
    if (!u) return noEvents();
    const s = u.searches;
    if (!s.total) return `<p class="ins-empty">No searches recorded in this period yet.</p>`;
    const sec = (ms) => (ms === null ? "n/a" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);
    return `<ul class="ins-list">
        <li class="${s.zeroShare >= 25 ? "ins-warn" : ""}"><span class="ins-dot"></span><span>Searches that found nothing<small>${num(s.zero)} of ${num(s.total)} (${s.zeroShare}%)</small></span></li>
        <li><span class="ins-dot"></span><span>Typical speed<small>median ${sec(s.medianMs)}, slowest 1 in 20 over ${sec(s.p95Ms)}; ${num(s.slow)} took 5 s or more</small></span></li></ul>
      ${s.zeroTop.length ? table(
        [{ label: "Empty searches by" }, { label: "Where" }, { label: "Filters on", wide: 1 }, { label: "Times", num: 1 }],
        s.zeroTop.map((r) => [esc(r.specialty), esc(r.states), esc(r.filters || "none"), num(r.count)]),
      ) : ""}`;
  }

  function featureUsage(u) {
    if (!u) return noEvents();
    const used = u.features.filter((f) => f.uses);
    const unused = u.features.filter((f) => !f.uses);
    const max = Math.max(1, ...used.map((f) => f.uses));
    return `${used.length ? `<div class="ins-funnel">${used.map((f) => `
      <div class="ins-funnel-row ins-feature-row"><span class="ins-funnel-label" title="${esc(f.label)}">${esc(f.label)}</span>
        <span class="ins-funnel-track"><span class="ins-funnel-fill" style="width:${Math.max(2, Math.round((f.uses / max) * 100))}%"></span></span>
        <span class="ins-funnel-num">${num(f.uses)} <small>${num(f.people)} ${f.people === 1 ? "person" : "people"}</small></span></div>`).join("")}</div>` : `<p class="ins-empty">No feature use recorded yet.</p>`}
      ${unused.length ? `<p class="ins-note"><strong>Not used in ${u.span} days:</strong> ${esc(unused.map((f) => f.label.toLowerCase()).join(", "))}.</p>` : ""}`;
  }

  function errorList(u) {
    if (!u) return noEvents();
    if (!u.errors.total) return `<p class="ins-note ins-allgood">No failed requests in the last ${u.errors.days} days.</p>`;
    return `<p class="ins-note">${num(u.errors.total)} failed in the last ${u.errors.days} days (older ones are not listed).</p>
      ${table(
        [{ label: "Request" }, { label: "Status" }, { label: "Times", num: 1 }, { label: "People", num: 1 }, { label: "Last seen" }, { label: "Message", wide: 1 }],
        u.errors.top.map((e) => [esc(e.name), esc(e.status), num(e.count), num(e.people), esc(ago(e.last)), esc(e.message)]),
      )}`;
  }

  function system(sys) {
    if (!sys) return `<p class="ins-empty">System details unavailable.</p>`;
    const checks = [
      ...(sys.integrations || []).map((i) => ({ ok: i.configured, label: i.label, note: i.configured ? i.note : "Not connected" })),
      ...(sys.installed || []).map((i) => ({ ok: i.installed, label: i.label, note: i.installed ? "" : `Not installed (${i.note})` })),
    ];
    const row = (c) => `<li class="${c.ok ? "ins-ok" : "ins-bad"}"><span class="ins-dot"></span><span>${esc(c.label)}<small>${esc(c.note)}</small></span></li>`;
    const bad = checks.filter((c) => !c.ok);
    const good = checks.filter((c) => c.ok);
    return `${bad.length ? `<ul class="ins-list">${bad.map(row).join("")}</ul>` : `<p class="ins-note ins-allgood">All ${checks.length} checks are fine.</p>`}
      <details class="ins-details"><summary>${good.length} working</summary><ul class="ins-list">${good.map(row).join("")}
        <li class="ins-ok"><span class="ins-dot"></span><span>Search source<small>${esc(sys.searchSource || "unknown")}</small></span></li></ul></details>
      <p class="ins-note">Sessions last ${num(sys.sessionHours || 6)} hours. Keys and secrets are never shown here; they are set in the Worker's settings.</p>`;
  }

  /* ---------- page ---------- */

  function render() {
    if (!panel) return;
    if (!data) {
      panel.innerHTML = error
        ? `<div class="today-empty"><div class="today-empty-title">Couldn't load the insights</div><p class="ins-empty">${esc(error)}</p>
             <button type="button" class="btn btn-primary" data-ins="reload">Try again</button></div>`
        : `${skeletonPanel('Gathering what is happening in the app')}`;
      return;
    }
    const d = data;
    eventsStatus = d.eventsStatus || "ok";
    const p = d.pipeline;
    const fr = d.friction;
    const taps = d.adoption.daily.reduce((n, x) => n + x.dials, 0);
    const calls = d.adoption.daily.reduce((n, x) => n + x.calls, 0);
    const claims = d.adoption.daily.reduce((n, x) => n + x.claims, 0);
    const held = p.funnel.stages.find((s) => s.key === "held");
    const booked = p.funnel.stages.find((s) => s.key === "booked");
    // Meetings in the chosen days (d.meetings); an older Worker without it falls back to the all-time funnel stage.
    const meetingKpi = (label, key, stage) => d.meetings
      ? kpi(label, num(d.meetings[key]), `last ${d.days} days · ${num(stage ? stage.count : 0)} all time`)
      : kpi(label, num(stage ? stage.count : 0), stage ? `${pct(stage.ofClaimed)} of claimed, all time` : "");
    const q = fr.queues;
    const queueText = [["matchReviews", "possible duplicates"], ["providerChanges", "provider changes"]]
      .filter(([k]) => typeof q[k] === "number").map(([k, l]) => `${num(q[k])} ${l}`).join(" · ");

    const sec = (title, body, extra = "") => `<section class="ins-card"><h3>${title}</h3>${body}${extra}</section>`;
    const pane = (key, html) => `<div class="ins-pane" data-ins-pane="${key}"${key === tab ? "" : " hidden"}>${html}</div>`;
    const F = funnelAlt || p.funnel; // the funnel for the chosen period
    const dataIssues = F.specialties.find((r) => r.label === "Unknown specialty");

    panel.innerHTML = `
      <div class="ins-wrap">
      <div class="ins-head">
        <div><h2 class="ins-title">App insights</h2>
          <p class="ins-sub">What's happening in the app. Team numbers leave out super admin and integration accounts. Updated ${esc(new Date(d.generatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }))}.</p></div>
        <div class="ins-tools">
          <label class="inline-field"><span>Last</span><select data-ins="days" aria-label="Time range">${RANGES.map((n) => `<option value="${n}"${n === days ? " selected" : ""}>${n} days</option>`).join("")}</select></label>
          <button type="button" class="btn btn-ghost" data-ins="reload"${loading ? " disabled" : ""}>${loading ? "Refreshing…" : "Refresh"}</button>
        </div>
      </div>

      ${problemBanner(d.problems)}

      <div class="admin-seg ins-tabs" role="tablist" aria-label="Insight sections">${TABS.map(([k, label]) => `<button type="button" class="admin-seg-btn${k === tab ? " is-active" : ""}" role="tab" data-ins-tab="${k}" aria-selected="${k === tab}">${label}${k === "quality" && d.usage && d.usage.errors.total ? ` <span class="ins-pill">${d.usage.errors.total}</span>` : ""}${k === "people" && (d.nudges || []).length ? ` <span class="ins-pill">${d.nudges.length}</span>` : ""}</button>`).join("")}</div>

      ${pane("overview", `
        <section class="ins-card ins-signals" aria-label="What to look at"><h3>Worth a look</h3>
          <ul class="ins-list">${d.signals.map((s) => `<li class="ins-${esc(s.level)}"><span class="ins-dot"></span><span>${esc(s.text)}</span></li>`).join("")}</ul></section>
        <div class="kpi-strip ins-kpis">
          ${kpi("Active this week", `${d.team.active7} of ${d.team.total}`, "people with any activity in 7 days")}
          ${kpi("Claims", num(claims), `last ${d.days} days`)}
          ${kpi("Calls", num(taps + calls), `${num(taps)} taps \u00b7 ${num(calls)} logged`)}
          ${kpi("Open leads", num(p.openLeads), `${num(p.overdueCallbacks)} overdue callbacks`)}
          ${meetingKpi("Meetings booked", "booked", booked)}
          ${meetingKpi("Meetings held", "held", held)}
        </div>
        ${sec("Activity per day", chart(d.adoption.daily))}
        ${sec("What the team is asking for", `<div class="ins-more"><span>${num(fr.suggestions.open)} open suggestion${fr.suggestions.open === 1 ? "" : "s"} (${num(fr.suggestions.last7)} this week), ${num(fr.suggestions.total - fr.suggestions.open)} done</span><button type="button" class="link-btn" data-goto="admin" data-section="queues">Read them in Admin</button></div>`)}`)}

      ${pane("people", `
        ${sec("People", people(d.adoption.people))}
        ${isSuper ? sec('Notes you could send <small>they appear through the avatar within a minute if the person is signed in</small>', nudgeList(d.nudges || [])) : ""}
        <div class="ins-grid">
          ${sec("Speed to first call", firstCall(p.firstCall))}
          ${sec("When the team calls", heatmap(d.callAt))}
        </div>
        ${sec("Phone system calls", callSystemCard(d.callSystem))}`)}

      ${pane("pipeline", `
        <div class="ins-grid">
          ${sec(`How far claimed leads get <label class="inline-field ins-period"><span>Claimed in</span><select data-ins="funnel-days" aria-label="Which claims to count">${FUNNEL_RANGES.map(([n, label]) => `<option value="${n}"${n === funnelDays ? " selected" : ""}>${label}</option>`).join("")}</select></label>`, funnel(F), `<p class="ins-note">${num(p.neverContacted)} claimed ${p.neverContacted === 1 ? "lead was" : "leads were"} never contacted ${p.staleDays}+ days after claiming.</p>`)}
          ${sec("Where leads sit", p.statuses.length ? `<ul class="ins-list">${p.statuses.map((s) => `<li><span class="ins-dot"></span><span>${esc(capital(s.label))}<small>${num(s.count)}</small></span></li>`).join("")}</ul>` : `<p class="ins-empty">No leads yet.</p>`)}
        </div>
        <div class="ins-grid">
          ${sec("Which specialties convert", segments("Specialty", F.specialties), dataIssues ? `<p class="ins-note">${num(dataIssues.claimed)} claimed leads have no specialty recorded, so they can't be broken down.</p>` : "")}
          ${sec("Which states convert", segments("State", F.states))}
        </div>
        ${sec("Which reps convert", segments("Rep", F.reps))}
        <div class="ins-grid">
          ${sec("Who we're up against", billersList(p.billers))}
          ${sec("Why leads say no", objectionsList(p.objections))}
        </div>
        ${sec("Why leads sign", winReasonsList(p.winReasons))}
        ${sec("Territory map", territoryMap(d.territory))}
        ${sec('Claimed but never called <small>oldest first</small>', stuckList(p.stuck || []))}`)}

      ${pane("quality", `
        <div class="ins-grid">
          ${sec("Search quality", searchQuality(d.usage))}
          ${sec("Which features get used", featureUsage(d.usage))}
        </div>
        ${sec("Errors", errorList(d.usage))}
        ${sec("Friction", `<ul class="ins-list">
            <li><span class="ins-dot"></span><span>Bad numbers flagged<small>${num(fr.badNumbers.open)} open (${num(fr.badNumbers.wrong)} wrong, ${num(fr.badNumbers.disconnected)} disconnected), ${num(fr.badNumbers.last7)} this week</small></span></li>
            <li><span class="ins-dot"></span><span>Leads sent to disconnected<small>${num(fr.disconnected.count)} (${fr.disconnected.share}% of claimed)</small></span></li>
            <li><span class="ins-dot"></span><span>Waiting on an admin<small>${esc(queueText || "unknown")}</small></span><button type="button" class="link-btn" data-goto="admin" data-section="queues">Open the queues</button></li>
            <li><span class="ins-dot"></span><span>Claimed with no call notes<small>${num(fr.leadsWithoutNotes)}</small></span></li></ul>`)}`)}

      ${pane("system", sec("System health", system(d.system)) + sec("Phone system call log", importCard()))}
      </div>`;
  }

  // The funnel for a period other than all time comes from the same endpoint the Admin funnel used to use.
  async function loadFunnel() {
    if (!funnelDays) { funnelAlt = null; return; }
    try {
      funnelAlt = await apiGet("admin/funnel", { days: funnelDays });
    } catch (err) {
      console.log("[insights] funnel: " + err.message);
      funnelAlt = null;
    }
  }

  async function refresh({ showSpinner = false } = {}) {
    if (!canView) return;
    loading = true;
    if (showSpinner || !data) { error = ""; render(); }
    try {
      [data] = await Promise.all([apiGet("admin/insights", { days }), loadFunnel()]);
      error = "";
    } catch (err) {
      console.log("[insights] " + err.message);
      if (!data) error = err.message;
    }
    loading = false;
    render();
  }

  function openTab(key) {
    if (!TABS.some(([k]) => k === key)) return;
    tab = key;
    try { localStorage.setItem(TAB_KEY, tab); } catch { /* not remembered */ }
    if (data) render();
  }
  window.dmeInsights = { openTab };

  panel?.addEventListener("click", (e) => {
    if (!canView) return;
    if (e.target.closest('[data-ins="reload"]')) refresh({ showSpinner: true });
    const tabBtn = e.target.closest("[data-ins-tab]");
    if (tabBtn) {
      tab = tabBtn.dataset.insTab;
      try { localStorage.setItem(TAB_KEY, tab); } catch { /* not remembered */ }
      panel.querySelectorAll("[data-ins-tab]").forEach((b) => { const on = b.dataset.insTab === tab; b.classList.toggle("is-active", on); b.setAttribute("aria-selected", String(on)); });
      panel.querySelectorAll("[data-ins-pane]").forEach((x) => { x.hidden = x.dataset.insPane !== tab; });
    }
    const send = e.target.closest('[data-ins="nudge"]');
    if (send) sendNudge(send);
    if (e.target.closest('[data-ins="calllog-import"]')) runImport();
    const measure = e.target.closest('[data-ins="territory"]');
    if (measure) { territoryMeasure = measure.dataset.measure; render(); }
  });

  async function sendNudge(btn) {
    const nudge = data?.nudges?.[Number(btn.dataset.i)];
    const row = btn.closest("[data-nudge]");
    const status = row.querySelector(".ins-nudge-status");
    const body = row.querySelector("textarea").value.trim();
    if (!nudge || !body) { status.textContent = "Write the note first."; return; }
    btn.disabled = true;
    status.textContent = "Sending\u2026";
    try {
      await apiPost("admin/insights/nudge", { userId: nudge.userId, body });
      status.textContent = "Sent. The avatar will show it within a minute.";
      nudge.lastNoteAt = new Date().toISOString();
    } catch (err) {
      status.textContent = err.message;
      btn.disabled = false;
    }
  }
  panel?.addEventListener("change", (e) => {
    if (!canView) return;
    if (e.target.matches('[data-ins="calllog-file"]')) { readCallLog(e.target.files && e.target.files[0]); return; }
    if (e.target.matches('[data-ins="days"]')) {
      days = Number(e.target.value) || 28;
      try { localStorage.setItem(DAYS_KEY, String(days)); } catch { /* not remembered */ }
      refresh({ showSpinner: true });
    } else if (e.target.matches('[data-ins="funnel-days"]')) {
      funnelDays = Number(e.target.value) || 0;
      try { localStorage.setItem(FUNNEL_KEY, String(funnelDays)); } catch { /* not remembered */ }
      loadFunnel().then(render);
    }
  });

  /* ---------- access and loading ---------- */

  const hooks = window.dmeHooks;
  const previousOnView = hooks.onView;
  hooks.onView = (view) => {
    if (view === "insights" && canView) refresh(!data ? { showSpinner: true } : {});
    previousOnView?.(view);
  };

  async function checkFlags() {
    if (!getSession() || getSession().mustChangePassword) return;
    try {
      const flags = await apiGet("auth/flags");
      setAccess({ admin: flags.isAdmin, superAdmin: flags.isSuperAdmin });
      if (state.view === "insights" && canView) refresh({ showSpinner: !data });
    } catch (err) {
      console.log("[insights] " + err.message);
    }
  }

  const previousSignedIn = hooks.onSignedIn;
  hooks.onSignedIn = () => { previousSignedIn?.(); checkFlags(); };
  const previousSignedOut = hooks.onSignedOut;
  hooks.onSignedOut = () => {
    previousSignedOut?.();
    data = null;
    funnelAlt = null;
    error = "";
    setAccess({ admin: false, superAdmin: false });
  };

  if (getSession()) checkFlags();
})();
