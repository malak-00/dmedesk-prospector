/* Old leads (Admin tab): claimed leads nobody has touched for a while, so an admin can hand them back to Prospect, give them to another
   rep, or send them to Disconnected.
   Old means what it means on a rep's Today screen: quiet for N days, no meeting or callback coming up, not won, lost or refused.
   GET admin/stale-leads?days=14&all=1 sends every one of them, so every number here is counted from the leads you can see: each filter,
   group and age says how many leads you get by choosing it. A lead that showed interest or got further stays under its rep's name, with
   the rest of that business: it is listed, and cannot be ticked. The actions check each lead again on the server before touching it.
   Loaded after admin.js, which shows this panel when "Old leads" is chosen. */
(function () {
  "use strict";

  const panel = document.getElementById("stalePanel");
  if (!panel) return;

  const DAYS_KEY = "dmeStaleHandbackDays";
  const RANGES = [14, 30, 60, 90, 180];
  let days = 30;
  try { const d = Number(localStorage.getItem(DAYS_KEY)); if (RANGES.includes(d)) days = d; } catch { /* default */ }
  let data = null;
  let loading = false;
  let error = "";
  const filters = { pile: "", rep: "", status: "", state: "", specialty: "", q: "" };
  const OFF = "off"; // the Rep filter's "accounts turned off"
  const PAGE = 100;
  let shown = PAGE; // rows drawn; ticking and counting always cover every match
  let progress = "";
  // How far a lead got decides what to do with it. The server puts each lead in exactly one.
  const PILES = {
    warm: { name: "Worth saving", title: (n) => `${n} worth saving`, hint: "Interested, follow-up or meeting", why: "They showed interest, asked for a call or had a meeting. They stay under their rep's name, and come up in that rep's Today until they have a next step.", act: "" },
    never: { name: "Never called", title: (n) => `${n} never called`, hint: "Claimed, then nothing", why: "Someone claimed these and nobody called. Put them back so anyone can claim them.", act: "hand-back" },
    tried: { name: "No luck yet", title: (n) => `${n} called without luck`, hint: "Voicemail, no answer", why: "Someone tried and got nowhere. Put them back, or give them to another rep for a fresh try.", act: "hand-back" },
    dead: { name: "Not worth calling", title: (n) => `${n} not worth calling`, hint: "Wrong number, not a fit", why: "The number is wrong or they are not a fit. Send them to Disconnected so nobody calls again.", act: "disconnect" },
  };
  let sortKey = "quiet";
  let sortDir = "desc";
  let busy = false;
  let users = []; // active accounts a lead can be reassigned to
  let targetId = "";
  const picked = new Set();

  const SEARCH_ICON = '<svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m10.5 10.5 3.3 3.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const num = (n) => Number(n || 0).toLocaleString();
  const esc = (s) => escapeHtml(String(s ?? ""));
  const norm = (v) => String(v ?? "").trim().toLowerCase();
  const VALUE = { last: (i) => (i.last ? i.last.at : ""), name: (i) => norm(i.name), rep: (i) => norm(i.rep), status: (i) => norm(i.status), state: (i) => norm(i.state), specialty: (i) => norm(i.specialty), quiet: (i) => i.quietDays };
  // Each filter matches the column's exact value; the search box matches the company name or NPI.
  const TEST = {
    pile: (i) => i.pile === filters.pile,
    rep: (i) => (filters.rep === OFF ? isOff(i) : i.repId === filters.rep),
    status: (i) => norm(i.status) === filters.status,
    state: (i) => norm(i.state) === filters.state,
    specialty: (i) => norm(i.specialty) === filters.specialty,
    q: (i) => norm(i.name).includes(norm(filters.q)) || i.npi.includes(norm(filters.q)),
  };
  const isOff = (i) => Boolean(data.reps.find((r) => r.repId === i.repId)?.off);
  // Leads matching every choice made, or every one but `except`: that is what a list of choices counts.
  function matching(except = "") {
    const on = Object.keys(TEST).filter((k) => filters[k] && k !== except);
    return ((data && data.items) || []).filter((i) => (except === "days" || i.quietDays >= days) && on.every((k) => TEST[k](i)));
  }
  function visible() {
    const get = VALUE[sortKey] || VALUE.quiet;
    const sign = sortDir === "asc" ? 1 : -1;
    return matching().sort((a, b) => {
      const x = get(a), y = get(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sign || VALUE.name(a).localeCompare(VALUE.name(b));
    });
  }
  function valuesOf(field) {
    const counts = new Map();
    for (const i of matching(field)) {
      const v = String(i[field] ?? "").trim();
      if (v) counts.set(norm(v), { label: counts.get(norm(v))?.label || v, count: (counts.get(norm(v))?.count || 0) + 1 });
    }
    if (filters[field] && !counts.has(filters[field])) counts.set(filters[field], { label: filters[field], count: 0 }); // the choice made stays in the list
    return [...counts.entries()].sort((a, b) => a[1].label.localeCompare(b[1].label));
  }
  const filterSelect = (key, label, field) => `<label class="inline-field"><span>${label}</span><select data-stale-filter="${key}"><option value="">All</option>${valuesOf(field).map(([v, o]) => `<option value="${esc(v)}"${filters[key] === v ? " selected" : ""}>${esc(o.label)} (${num(o.count)})</option>`).join("")}</select></label>`;
  function repSelect() {
    const rows = matching("rep");
    const counts = new Map();
    rows.forEach((i) => counts.set(i.repId, (counts.get(i.repId) || 0) + 1));
    const reps = data.reps.filter((r) => counts.has(r.repId) || r.repId === filters.rep);
    const off = rows.filter(isOff).length;
    return `<label class="inline-field"><span>Rep</span><select data-stale-filter="rep"><option value="">All</option>${off || filters.rep === OFF ? `<option value="${OFF}"${filters.rep === OFF ? " selected" : ""}>Accounts turned off (${num(off)})</option>` : ""}${reps.map((r) => `<option value="${esc(r.repId)}"${r.repId === filters.rep ? " selected" : ""}>${esc(r.rep)}${r.off ? ", account off" : ""} (${num(counts.get(r.repId) || 0)})</option>`).join("")}</select></label>`;
  }
  // The four groups, and All: their numbers always add up to All.
  function pileButtons() {
    const rows = matching("pile");
    const count = (key) => rows.filter((i) => i.pile === key).length;
    const tile = (key, name, hint, n) => `<button type="button" class="old-pile${filters.pile === key ? " is-on" : ""}" data-stale-pile="${key}" aria-pressed="${filters.pile === key}"><b>${num(n)}</b><span>${name}</span><small>${hint}</small></button>`;
    return `<div class="old-piles" role="group" aria-label="Kind of lead">${tile("", "All", "Every old lead", rows.length)}${Object.entries(PILES).map(([key, p]) => tile(key, p.name, p.hint, count(key))).join("")}</div>`;
  }
  function lastCell(i) {
    if (!i.last) return i.pile === "never" ? "Never called" : "—";
    const due = i.callbackAt && Date.parse(i.callbackAt) < Date.now() ? `Callback was due ${rowDate(i.callbackAt)}` : "";
    return `${esc(i.last.text)}<div class="cell-sub">${esc([rowDate(i.last.at), i.last.calls > 1 ? `${i.last.calls} calls` : "", due].filter(Boolean).join(" · "))}</div>`;
  }
  const sortTh = (key, label, cls = "") => `<th${cls ? ` class="${cls}"` : ""} aria-sort="${sortKey === key ? (sortDir === "asc" ? "ascending" : "descending") : "none"}"><button type="button" class="sort-btn${sortKey === key ? " is-on" : ""}" data-stale-sort="${key}" title="Sort by ${label}">${label}${sortKey === key ? (sortDir === "asc" ? " ▲" : " ▼") : ""}</button></th>`;

  async function load() {
    if (loading) return;
    loading = true;
    error = "";
    render();
    try {
      const [list, people] = await Promise.all([apiGet("admin/stale-leads", { days: RANGES[0], all: 1 }), users.length ? null : apiGet("admin/users").catch(() => null)]);
      data = list;
      if (people && people.users) users = people.users.filter((u) => !u.disabled);
      const still = new Set(data.items.map((i) => i.npi));
      [...picked].forEach((n) => { if (!still.has(n)) picked.delete(n); });
    } catch (err) {
      error = err.message;
    }
    loading = false;
    render();
  }

  function render() {
    let body;
    if (error) {
      body = `<div class="team-state">${esc(error)} <button type="button" class="link-btn" data-stale="reload">Try again</button></div>`;
    } else if (!data) {
      body = `<div class="team-state"><span class="spinner"></span> Looking for quiet leads…</div>`;
    } else if (!data.total) {
      body = `<div class="team-state">Every claimed lead has been worked in the last ${num(RANGES[0])} days.</div>`;
    } else {
      const list = visible();
      const free = list.filter((i) => !i.stays);
      const chosen = free.filter((i) => picked.has(i.npi));
      const allOn = free.length > 0 && chosen.length === free.length;
      const stay = list.length - free.length;
      const filtered = Object.entries(filters).some(([k, v]) => v && k !== "pile");
      const pile = PILES[filters.pile];
      const n = list.length;
      const main = pile ? pile.act : "hand-back";
      const btn = (act, label, ready, title) => `<button type="button" class="btn ${main === act ? "btn-primary" : "btn-ghost"} btn-small" data-stale="${act}"${ready && !busy ? "" : " disabled"}${title ? ` title="${title}"` : ""}>${label}</button>`;
      const old = new Map();
      matching("rep").forEach((i) => old.set(i.repId, (old.get(i.repId) || 0) + 1));
      const off = matching("rep").filter(isOff).length;
      body = `
        ${pileButtons()}
        <div class="ins-card stale-card">
        <div class="card-head"><h3>${pile ? pile.title(num(n)) : `${num(n)} old lead${n === 1 ? "" : "s"}`} ${window.helpTip("Claimed leads with no call, note or status change for the time chosen above, and no callback or meeting coming up. Onboarded, not interested and do-not-call leads are left out. Every number on this page is how many leads you get by choosing it. Notes and history always stay with the lead.", "old leads")}</h3></div>
        ${pile ? `<p class="old-why">${pile.why}</p>` : ""}
        ${off && filters.rep !== OFF ? `<div class="old-off"><span><b>${num(off)}</b> of these belong to people whose account is turned off, so nobody will call them.</span><button type="button" class="btn btn-ghost btn-small" data-stale="off">Show them</button></div>` : ""}
        <div class="stale-bar">
          <label class="search-pill">${SEARCH_ICON}<input type="search" data-stale-filter="q" placeholder="Company or NPI" value="${esc(filters.q)}" aria-label="Search company or NPI"></label>
          ${repSelect()}${filterSelect("status", "Status", "status")}${filterSelect("state", "State", "state")}${filterSelect("specialty", "Specialty", "specialty")}
          ${filtered ? `<button type="button" class="btn btn-ghost btn-small" data-stale="clear-filters">Clear filters</button>` : ""}
        </div>
        ${free.length || busy ? `<div class="stale-bar stale-acts${chosen.length ? " is-on" : ""}">
          <span class="stale-picked" aria-live="polite">${busy ? esc(progress) : `<b>${num(chosen.length)}</b> ticked`}</span>
          ${allOn || busy ? "" : `<button type="button" class="btn btn-ghost btn-small" data-stale="tick-all">Tick all ${num(free.length)}</button>`}
          <label class="inline-field"><span>Give to</span><select data-stale="target"><option value="">Choose a rep…</option>${users.map((u) => `<option value="${esc(u.id)}"${u.id === targetId ? " selected" : ""}>${esc(u.displayName || u.username)}${old.get(u.id) ? ` (has ${num(old.get(u.id))} old)` : ""}</option>`).join("")}</select></label>
          ${btn("reassign", "Give", chosen.length && targetId, "Moves the business to that rep. Notes and history stay, and a note records who moved it.")}
          <span class="stale-end">${btn("disconnect", "Send to Disconnected", chosen.length, "For leads that can't be reached or aren't worth calling. They leave the rep's Claimed list.")}${btn("hand-back", "Put back in Prospect", chosen.length, "They leave the rep's Claimed list, and anyone can claim them again.")}</span>
          ${stay && !busy ? `<span class="stale-note">The other ${num(stay)} ${stay === 1 ? "stays" : "stay"} with their rep.</span>` : ""}
        </div>` : ""}
        <div class="ins-table-wrap"><table class="ins-table stale-table"><thead><tr>
          <th class="cell-check"><input type="checkbox" data-stale="all" aria-label="Tick all ${num(free.length)}"${allOn ? " checked" : ""}${free.length ? "" : " disabled"}></th>
          ${sortTh("name", "Company")}${sortTh("rep", "Rep")}${sortTh("status", "Status")}${sortTh("last", "Last contact")}${sortTh("state", "State")}${sortTh("specialty", "Specialty")}${sortTh("quiet", "Quiet", "num")}</tr></thead><tbody>${n ? list.slice(0, shown).map((i) => `
          <tr${picked.has(i.npi) ? ' class="is-picked"' : ""}><td class="cell-check"><input type="checkbox" data-stale-npi="${esc(i.npi)}" aria-label="Tick ${esc(i.name)}"${i.stays ? ' disabled title="Stays with its rep"' : picked.has(i.npi) ? " checked" : ""}></td>
            <td class="cell-name" title="NPI ${esc(i.npi)}">${esc(rowName(i.name))}</td>
            <td data-label="Rep">${esc(i.rep)}${isOff(i) || i.stays ? `<div class="cell-sub">${[isOff(i) ? "Account off" : "", i.stays && i.pile !== "warm" ? "Same business as a promising lead" : ""].filter(Boolean).join(" · ")}</div>` : ""}</td><td data-label="Status"><span class="cap">${esc(i.status)}</span></td><td data-label="Last contact" class="cell-last">${lastCell(i)}</td><td data-label="State">${esc(i.state)}</td><td data-label="Specialty">${esc(i.specialty)}</td>
            <td data-label="Quiet" class="num">${num(i.quietDays)} days</td></tr>`).join("") : `<tr class="empty-row"><td colspan="8">No leads match these choices.</td></tr>`}</tbody></table></div>
        ${n > shown ? `<div class="old-more"><span>Showing ${num(shown)} of ${num(n)}</span><button type="button" class="btn btn-ghost btn-small" data-stale="more">Show ${num(Math.min(PAGE, n - shown))} more</button></div>` : ""}</div>`;
    }
    panel.innerHTML = `
      <div class="ins-head">
        <h2 class="ins-title">Old leads</h2>
        <div class="ins-tools">
          <label class="inline-field"><span>Untouched for</span><select data-stale="days">${(() => { const rows = data ? matching("days") : []; return RANGES.map((n) => `<option value="${n}"${n === days ? " selected" : ""}>${n}+ days${data ? ` (${num(rows.filter((i) => i.quietDays >= n).length)})` : ""}</option>`).join(""); })()}</select></label>
          <button type="button" class="btn btn-ghost" data-stale="reload"${loading ? " disabled" : ""}>${loading ? "Refreshing…" : "Refresh"}</button>
        </div>
      </div>
      <div class="team-body">${body}</div>`;
  }

  // Sends the ticked leads in lots the server can take, and keeps going until all are done or something fails.
  // together: leads of one business stay in the same lot, because they move together.
  async function run(path, chosen, { extra = {}, doing, together = false }, count) {
    const lots = [];
    const groups = new Map();
    chosen.forEach((i) => { const key = together && i.biz ? `b${i.biz}` : i.npi; groups.set(key, [...(groups.get(key) || []), i.npi]); });
    for (const npis of groups.values()) {
      const lot = lots[lots.length - 1];
      if (lot && lot.length + npis.length <= 200) lot.push(...npis);
      else for (let k = 0; k < npis.length; k += 200) lots.push(npis.slice(k, k + 200));
    }
    const sum = {};
    let failed = "";
    let handled = 0;
    busy = true;
    const say = () => { progress = `${doing} ${num(handled)} of ${num(chosen.length)}…`; render(); };
    say();
    while (lots.length) {
      const lot = lots.shift();
      try {
        const out = await apiPost(path, { npis: lot, days, ...extra });
        const rest = out.remaining || [];
        if (rest.length >= lot.length) throw new Error("The server could not take these leads. Try fewer.");
        if (rest.length) lots.unshift(rest);
        handled += lot.length - rest.length;
        Object.entries(out).forEach(([k, v]) => { if (typeof v === "number") sum[k] = (sum[k] || 0) + v; });
        say();
      } catch (err) {
        failed = err.message;
        break;
      }
    }
    const text = count(sum);
    showToast(failed ? `Stopped after ${num(handled)} of ${num(chosen.length)}: ${failed}${handled ? ` ${text}` : ""}` : text, Boolean(failed));
    picked.clear();
    state.claimedLoaded = false; // the Claimed views are stale now
    busy = false;
    data = null;
    load();
  }
  const leads = (n) => `${num(n || 0)} lead${n === 1 ? "" : "s"}`;
  const worked = (n) => (n ? ` ${num(n)} had been worked since, so they stayed.` : "");

  function handBack(chosen) {
    const reps = new Set(chosen.map((i) => i.repId)).size;
    if (!confirm(`Put ${leads(chosen.length)} from ${reps} rep${reps === 1 ? "" : "s"} back in Prospect?\n\nThey leave the rep's Claimed list. Notes and history stay with the lead, and anyone can claim it again.`)) return;
    run("admin/stale-leads/hand-back", chosen, { doing: "Putting back" }, (s) => `Put back ${leads(s.returned)}.${worked(s.leftAlone)}`);
  }

  function disconnect(chosen) {
    if (!confirm(`Send ${leads(chosen.length)} to Disconnected?\n\nThey leave the rep's Claimed list and are marked disconnected, so nobody is asked to call them. Notes and history stay with the lead.`)) return;
    run("admin/stale-leads/disconnect", chosen, { doing: "Sending" }, (s) => `Sent ${leads(s.disconnected)} to Disconnected.${worked(s.leftAlone)}`);
  }

  function reassign(chosen) {
    const who = users.find((u) => u.id === targetId);
    if (!who) return;
    const name = who.displayName || who.username;
    const sizes = new Map(chosen.filter((i) => i.biz).map((i) => [i.biz, i.bizSize]));
    const others = [...sizes.values()].reduce((a, b) => a + b, 0) - chosen.filter((i) => i.biz).length;
    if (!confirm(`Give ${leads(chosen.length)} to ${name}?\n\n${others > 0 ? `Up to ${num(others)} more lead${others === 1 ? "" : "s"} of the same businesses ${others === 1 ? "moves" : "move"} too, so a business is never split between two reps.` : "Nothing else moves with them."} Notes and history stay, and a note records who moved it. It will not count as ${name}'s own calls.`)) return;
    run("admin/stale-leads/reassign", chosen, { extra: { toUserId: targetId }, doing: "Giving", together: true }, (s) => {
      const left = (s.leftAlone || 0) + (s.noGroup || 0) + (s.skipped || 0);
      return `Gave ${leads(s.reassigned)} to ${name}${s.alsoMoved ? `, ${num(s.alsoMoved)} of them from the same businesses` : ""}.${left ? ` ${num(left)} stayed where they were (worked since, already theirs, or not part of a business group).` : ""}`;
    });
  }

  panel.addEventListener("click", (e) => {
    const act = e.target.closest("[data-stale]")?.dataset.stale;
    const go = { "hand-back": handBack, reassign, disconnect }[act];
    if (act === "reload") load();
    else if (go) { const chosen = visible().filter((i) => picked.has(i.npi) && !i.stays); if (chosen.length && !busy) go(chosen); }
    else if (act === "clear-filters") { Object.keys(filters).forEach((k) => { if (k !== "pile") filters[k] = ""; }); shown = PAGE; render(); }
    else if (act === "off") { filters.rep = OFF; shown = PAGE; render(); }
    else if (act === "tick-all") { visible().filter((i) => !i.stays).forEach((i) => picked.add(i.npi)); render(); }
    else if (act === "more") { shown += PAGE; render(); }
    const pile = e.target.closest("[data-stale-pile]");
    if (pile) {
      filters.pile = pile.dataset.stalePile;
      filters.status = ""; // each group has its own statuses
      shown = PAGE;
      render();
      panel.querySelector(`[data-stale-pile="${filters.pile}"]`)?.focus();
    }
    const sort = e.target.closest("[data-stale-sort]")?.dataset.staleSort;
    if (sort) {
      sortDir = sort === sortKey ? (sortDir === "asc" ? "desc" : "asc") : (sort === "quiet" ? "desc" : "asc");
      sortKey = sort;
      render();
    }
  });

  panel.addEventListener("change", (e) => {
    const t = e.target;
    if (t.matches('[data-stale="days"]')) {
      days = Number(t.value) || 30;
      try { localStorage.setItem(DAYS_KEY, String(days)); } catch { /* not remembered */ }
      shown = PAGE;
      render();
    } else if (t.matches('[data-stale="target"]')) {
      targetId = t.value;
      render();
    } else if (t.matches("[data-stale-filter]")) {
      filters[t.dataset.staleFilter] = t.value;
      shown = PAGE;
      render();
    } else if (t.matches('[data-stale="all"]')) {
      visible().filter((i) => !i.stays).forEach((i) => (t.checked ? picked.add(i.npi) : picked.delete(i.npi)));
      render();
    } else if (t.matches("[data-stale-npi]")) {
      if (t.checked) picked.add(t.dataset.staleNpi); else picked.delete(t.dataset.staleNpi);
      render();
    }
  });

  // Shown (or reloaded) when the admin chooses "Old leads".
  window.dmeHooks.onStaleShown = () => { if (!busy) load(); };
  // A link that means one group, such as Insights' "never called" (14+ days, like its number).
  window.dmeStale = { pick: (pile) => { Object.keys(filters).forEach((k) => { filters[k] = ""; }); filters.pile = PILES[pile] ? pile : ""; days = RANGES[0]; shown = PAGE; } };
  const previousSignedOut = window.dmeHooks.onSignedOut;
  window.dmeHooks.onSignedOut = () => {
    previousSignedOut?.();
    data = null;
    picked.clear();
    panel.innerHTML = "";
  };
})();
