/* Admin > People: add, edit and remove users. Admin > Settings: a list of what can be set up, each row opening in place
   (notes to the team, birthdays, call scripts, mood and kudos, search defaults, statuses, import and export, App health).
   Removing a user is reversible (they can no longer sign in; their history stays), because leads and the ownership
   history point at them. Their promising leads stay under their name; the admin chooses what happens to the others.
   App health and the phone call log are drawn by insights.js into the [data-ins-host] elements here.
   Loaded after app.js; admin.js shows and hides both panels. */
(function () {
  "use strict";

  const panel = document.getElementById("controlsPanel");
  const peoplePanel = document.getElementById("peoplePanel");
  if (!panel || !peoplePanel || !window.dmeSheet) return;

  let users = null;
  let features = { remove: true, claimForOthers: true };
  let taxonomies = null;
  let statusData = null;
  let statusError = "";
  const statusPick = {}; // stored spelling -> the status it should become ("" = leave it)
  let statusResult = null;
  let buddyData = null;
  let buddyError = "";
  let loading = false;
  let error = "";
  let dialog = null; // the open dialog's overlay element

  const me = () => getSession();
  // The sign-in session carries the username, not the id.
  const isMe = (u) => String(u.username).toLowerCase() === String(me()?.username || "").toLowerCase();
  const when = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "");

  async function load() {
    if (loading) return;
    loading = true;
    error = "";
    render();
    const [u, t, st, bd] = await Promise.allSettled([apiGet("admin/users"), apiGet("taxonomies/list"), apiGet("admin/statuses"), apiGet("admin/buddy")]);
    if (u.status === "fulfilled") { users = u.value.users; features = u.value.features; } else { error = u.reason.message; }
    if (t.status === "fulfilled") taxonomies = t.value.taxonomies || [];
    if (st.status === "fulfilled") { statusData = st.value; statusError = ""; } else { statusError = st.reason.message; }
    if (bd.status === "fulfilled") { buddyData = bd.value; buddyError = ""; } else { buddyError = bd.reason.message; }
    loading = false;
    render();
  }

  /* ---------- the page ---------- */

  function roleBadges(u) {
    return [
      u.isAdmin ? '<span class="role-badge is-strong">Admin</span>' : '<span class="role-badge">Rep</span>',
      u.canClaimForOthers ? '<span class="role-badge" title="Can claim leads on behalf of a teammate">Claims for others</span>' : "",
    ].join(" ");
  }

  function userRows() {
    return users.map((u) => `
      <tr class="${u.disabled ? "is-removed" : ""}">
        <td><div class="ctl-name">${window.dmeAvatars ? window.dmeAvatars.html(u, 30) : ""}${escapeHtml(u.displayName)}${isMe(u) ? ' <span class="muted-note">(you)</span>' : ""}</div>
          <div class="cell-sub">${escapeHtml(u.username)}</div></td>
        <td>${roleBadges(u)}</td>
        <td>${u.disabled ? `<span class="status-pill is-removed" title="Removed ${escapeHtml(when(u.disabledAt))}">Removed</span>` : '<span class="status-pill is-active">Active</span>'}${u.lockedUntil ? ' <span class="status-pill is-removed" title="Too many wrong passwords. Open Edit to unlock.">Locked</span>' : ""}${u.mustChangePassword ? ' <span class="role-badge" title="Still on the temporary password you gave them">Temp password</span>' : ""}</td>
        <td class="num">${u.claimedCount}</td>
        <td class="nowrap">${escapeHtml(when(u.createdAt))}</td>
        <td class="ctl-actions cell-act">${u.claimedCount ? `<button type="button" class="btn btn-ghost btn-small" data-admin-view-leads data-user-id="${escapeHtml(u.id)}" data-display-name="${escapeHtml(u.displayName)}">View leads</button> ` : ""}<button type="button" class="btn btn-ghost btn-small" data-ctl="edit" data-id="${escapeHtml(u.id)}">Edit</button></td>
      </tr>`).join("");
  }

  function render() {
    let usersBody;
    if (error) usersBody = `<div class="team-state">${escapeHtml(error)} <button type="button" class="link-btn" data-ctl="reload">Try again</button></div>`;
    else if (!users) usersBody = '<div class="team-state"><span class="spinner"></span> Loading people…</div>';
    else {
      usersBody = `
        <div class="ins-table-wrap"><table class="ins-table ctl-table">
          <thead><tr><th>Person</th><th>Role</th><th>Status</th><th class="num" title="Leads they hold right now">Leads</th><th>Added</th><th></th></tr></thead>
          <tbody>${userRows()}</tbody>
        </table></div>`;
    }
    const active = (users || []).filter((u) => !u.disabled).length;
    const removed = (users || []).length - active;
    peoplePanel.innerHTML = `
      <div class="ins-head">
        <h2 class="ins-title">People</h2>
        <div class="ins-tools">
          <button type="button" class="btn btn-ghost" data-ctl="reload" ${loading ? "disabled" : ""}>${loading && users ? "Refreshing…" : "Refresh"}</button>
          <button type="button" class="btn btn-primary" data-ctl="add">Add person</button>
        </div>
      </div>
      <section class="ins-card">${users ? `<h3>${active} ${active === 1 ? "person" : "people"}${removed ? ` <small>and ${removed} removed</small>` : ""}</h3>` : ""}${usersBody}</section>`;
    panel.innerHTML = `
      <div class="ins-head"><h2 class="ins-title">Settings</h2></div>
      <section class="ins-card set-list">${SETTINGS.map(([key, icon, title, , body]) => `
        <details class="set-row" data-set="${key}"${openSets.has(key) ? " open" : ""}>
          <summary><span class="set-icon">${ICONS[icon]}</span><span class="set-name">${title}</span><span class="set-state" data-set-state="${key}"${key === "health" ? ' data-ins-host="health-count"' : ""}></span></summary>
          <div class="set-body" data-set-body="${key}">${body()}</div>
        </details>`).join("")}</section>`;
    window.dmeLabelTable(peoplePanel);
    afterDraw();
  }

  /* ---------- the Settings list ---------- */

  const line = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    note: line('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'),
    cake: line('<path d="M4 20h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16c2 0 2-1.500 4-1.500s2 1.500 4 1.500 2-1.500 4-1.500 2 1.500 4 1.500M12 11V7M12 4v.5"/>'),
    script: line('<path d="M6 3h4l2 5-2.500 1.500a11 11 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z"/>'),
    mood: line('<circle cx="12" cy="12" r="9"/><path d="M8.500 14.500a4.500 4.500 0 0 0 7 0M9 10h.01M15 10h.01"/>'),
    search: line('<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>'),
    tag: line('<path d="M4 4h8l8.500 8.500-8 8L4 12z"/><path d="M8.500 8.500h.01"/>'),
    sheet: line('<path d="M12 4v11M8 11l4 4 4-4"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>'),
    health: line('<path d="M3 12h4l2.500-6 4.500 12 2.500-6H21"/>'),
  };
  const openSets = new Set();
  const notesReady = (fn) => (buddyError ? `<p class="ins-note ins-warn-note">${escapeHtml(buddyError)}</p>` : !buddyData ? '<span class="muted-note">Loading…</span>' : fn());

  // key, icon, title, the short state at the end of the row, what opens
  const SETTINGS = [
    ["notes", "note", "Notes to the team", () => { const n = buddyData && (buddyData.notes || []).filter((x) => x.state !== "expired").length; return n ? `${n} active` : ""; }, () => notesReady(notesHtml)],
    ["people", "cake", "Birthdays and start dates", () => "", () => notesReady(peopleHtml)],
    ["scripts", "script", "Call scripts", () => { const n = buddyData && (buddyData.scripts || []).length; return n ? `${n} script${n === 1 ? "" : "s"}` : ""; }, () => notesReady(scriptsHtml)],
    ["mood", "mood", "Team mood and kudos", () => "", () => notesReady(moodKudosHtml)],
    ["search", "search", "Starting specialty", () => { const t = taxonomies && taxonomies.find((x) => x.defaultForSearch); return taxonomies ? escapeHtml(t ? t.facilityType || t.description : "None") : ""; }, defaultsHtml],
    ["statuses", "tag", "Statuses", () => { const n = tidyCount(); return !statusData ? "" : n ? `${n} to tidy` : "All tidy"; }, statusesHtml],
    ["sheet", "sheet", "Import and export", () => "", () => `<div id="ctlSheetHost">${users ? sheetHtml() : ""}</div><h4>Phone call log ${window.helpTip("Upload the call log exported from the phone system, a CSV with one row per call. Calls already imported are skipped, and calls are matched to leads by phone number.", "the phone call log")}</h4><div data-ins-host="calllog"></div>`],
    ["health", "health", "App health", () => null, () => '<div data-ins-host="health"></div>'],
  ];
  const tidyCount = () => (statusData ? statusData.statuses.filter((r) => r.why !== "ok" && r.why !== "disconnected" && r.why !== "custom").length : 0);

  // The states at the end of each row, names for the table cells, and the parts insights.js draws.
  function afterDraw() {
    SETTINGS.forEach(([key, , , stateOf]) => {
      const text = stateOf();
      const at = panel.querySelector(`[data-set-state="${key}"]`);
      if (at && text !== null) { at.innerHTML = text; at.classList.toggle("is-warn", key === "statuses" && tidyCount() > 0); }
    });
    window.dmeLabelTable(panel);
    window.dmeInsights?.paint();
  }

  // Redraws one row's contents and leaves the rest of the page (and anything typed there) alone.
  function redraw(...keys) {
    keys.forEach((key) => {
      const body = panel.querySelector(`[data-set-body="${key}"]`);
      if (body) body.innerHTML = SETTINGS.find(([k]) => k === key)[4]();
    });
    afterDraw();
  }

  panel.addEventListener("toggle", (e) => {
    const key = e.target.dataset && e.target.dataset.set;
    if (key) { if (e.target.open) openSets.add(key); else openSets.delete(key); }
  }, true);

  // From a link elsewhere: open one row and bring it into view.
  window.dmeSettings = {
    open(key) {
      openSets.add(key);
      const row = panel.querySelector(`[data-set="${key}"]`);
      if (row) row.open = true;
      setTimeout(() => panel.querySelector(`[data-set="${key}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 60);
    },
  };

  /* ---------- dialogs ---------- */

  function closeDialog() {
    if (dialog) { dialog.remove(); dialog = null; }
  }

  function openDialog(html) {
    closeDialog();
    dialog = document.createElement("div");
    dialog.className = "suggestion-overlay";
    dialog.innerHTML = `<div class="suggestion-card ctl-card" role="dialog" aria-modal="true">${html}</div>`;
    document.body.append(dialog);
    dialog.addEventListener("click", (e) => { if (e.target === dialog) closeDialog(); });
    return dialog.querySelector(".ctl-card");
  }

  function generatePassword() {
    const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  }

  const passwordField = (id, label) => `
    <label class="field"><span>${label}</span>
      <div class="ctl-pw"><input type="text" id="${id}" autocomplete="new-password" spellcheck="false" placeholder="At least 8 characters">
      <button type="button" class="btn btn-ghost btn-small" data-ctl-gen="${id}">Generate</button></div></label>`;

  function openAdd() {
    const card = openDialog(`
      <h3>Add a user</h3>
      <p class="suggestion-hint">They sign in with the username and password below. Give them the password yourself; it is not emailed.</p>
      <label class="field"><span>Name</span><input type="text" id="ctlName" maxlength="60" autocomplete="off" placeholder="Ana Lopez"></label>
      <label class="field"><span>Username</span><input type="text" id="ctlUsername" maxlength="40" autocomplete="off" placeholder="ana.lopez"></label>
      ${passwordField("ctlPassword", "Temporary password")}
      <label class="checkbox"><input type="checkbox" id="ctlMustChange" checked><span>Make them choose their own password at first sign-in</span></label>
      <label class="checkbox"><input type="checkbox" id="ctlAdmin"><span>Admin (can open this Admin tab)</span></label>
      ${features.claimForOthers ? '<label class="checkbox"><input type="checkbox" id="ctlClaimOthers"><span>Can claim leads for a teammate</span></label>' : ""}
      <div class="login-error" id="ctlError" hidden></div>
      <div class="suggestion-actions"><button type="button" class="btn btn-ghost" data-ctl="close">Cancel</button>
        <button type="button" class="btn btn-primary" data-ctl="create">Add user</button></div>`);
    card.querySelector("#ctlName").focus();
    card.querySelector("#ctlPassword").value = generatePassword();
  }

  function showCreated(result, password) {
    const card = dialog.querySelector(".ctl-card");
    card.innerHTML = `
      <h3>${escapeHtml(result.displayName)} is in</h3>
      <p class="suggestion-hint">Share these now. The password is not shown again.</p>
      <div class="ctl-creds"><div><span>Username</span><strong class="mono">${escapeHtml(result.username)}</strong></div>
        <div><span>Password</span><strong class="mono">${escapeHtml(password)}</strong></div></div>
      <div class="suggestion-actions"><button type="button" class="btn btn-ghost" data-ctl="copycreds" data-text="${escapeHtml(`Username: ${result.username}  Password: ${password}`)}">Copy both</button>
        <button type="button" class="btn btn-primary" data-ctl="close">Done</button></div>`;
  }

  async function create() {
    const card = dialog.querySelector(".ctl-card");
    const err = card.querySelector("#ctlError");
    const password = card.querySelector("#ctlPassword").value;
    const btn = card.querySelector('[data-ctl="create"]');
    err.hidden = true;
    btn.disabled = true;
    try {
      const result = await apiPost("admin/users", {
        displayName: card.querySelector("#ctlName").value,
        username: card.querySelector("#ctlUsername").value,
        password,
        isAdmin: card.querySelector("#ctlAdmin").checked,
        canClaimForOthers: Boolean(card.querySelector("#ctlClaimOthers")?.checked),
        mustChangePassword: card.querySelector("#ctlMustChange").checked,
      });
      showCreated(result, password);
      load();
    } catch (e) {
      err.textContent = e.message;
      err.hidden = false;
      btn.disabled = false;
    }
  }

  function openEdit(id) {
    const u = users.find((x) => x.id === id);
    if (!u) return;
    const mine = isMe(u);
    const card = openDialog(`
      <h3>${escapeHtml(u.displayName)}</h3>
      <p class="suggestion-hint mono">${escapeHtml(u.username)}${u.disabled ? " · removed" : ""}</p>
      ${avatarRowHtml(u)}
      <label class="checkbox"><input type="checkbox" id="ctlAdmin" ${u.isAdmin ? "checked" : ""} ${mine ? "disabled" : ""}><span>Admin${mine ? " (you can't change your own)" : ""}</span></label>
      ${features.claimForOthers ? `<label class="checkbox"><input type="checkbox" id="ctlClaimOthers" ${u.canClaimForOthers ? "checked" : ""}><span>Can claim leads for a teammate</span></label>` : ""}
      ${u.lockedUntil ? `<div class="ctl-locked">Locked after too many wrong passwords until ${escapeHtml(new Date(u.lockedUntil).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }))}. <button type="button" class="link-btn" data-ctl="unlock">Unlock now</button></div>` : ""}
      ${passwordField("ctlPassword", "Reset password <em class=\"field-optional\">leave blank to keep</em>")}
      <label class="checkbox"><input type="checkbox" id="ctlMustChange" checked><span>Make them choose their own after this</span></label>
      <div class="login-error" id="ctlError" hidden></div>
      <div class="suggestion-actions ctl-edit-actions">
        ${mine ? "<span></span>" : (u.disabled
          ? '<button type="button" class="btn btn-ghost" data-ctl="restore">Restore access</button>'
          : '<button type="button" class="btn btn-ghost btn-danger" data-ctl="remove">Remove user</button>')}${!mine && u.disabled && u.claimedCount ? ` <button type="button" class="btn btn-ghost" data-ctl="leads">Sort out their ${u.claimedCount.toLocaleString()} leads</button>` : ""}
        <div><button type="button" class="btn btn-ghost" data-ctl="close">Cancel</button>
          <button type="button" class="btn btn-primary" data-ctl="save">Save</button></div>
      </div>`);
    card.dataset.id = id;
    card.querySelector("#ctlPassword").value = "";
  }

  // The profile picture row in a person's edit dialog.
  function avatarRowHtml(u) {
    const has = window.dmeAvatars && window.dmeAvatars.has(u);
    return `<div class="ctl-avatar-row">${window.dmeAvatars ? window.dmeAvatars.html(u, 56) : ""}
      <div><div class="ctl-sub">Profile picture</div>
        <div class="ctl-avatar-actions"><label class="btn btn-ghost btn-small">${has ? "Change picture" : "Upload picture"}<input type="file" accept="image/png,image/jpeg,image/webp" data-ctl-avatar-file hidden></label>${has ? ' <button type="button" class="link-btn" data-ctl="avatar-remove">Remove</button>' : ""}</div>
        <div class="muted-note">It's shrunk to a small square and shows next to their name.</div></div></div>`;
  }

  async function changeAvatar(file) {
    const card = dialog && dialog.querySelector(".ctl-card");
    const u = card && users.find((x) => x.id === card.dataset.id);
    if (!u) return;
    try {
      await window.dmeAvatars.upload(u.id, file);
      showToast(`Picture saved for ${u.displayName}`);
      card.querySelector(".ctl-avatar-row").outerHTML = avatarRowHtml(u);
      render();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function removeAvatar() {
    const card = dialog && dialog.querySelector(".ctl-card");
    const u = card && users.find((x) => x.id === card.dataset.id);
    if (!u) return;
    try {
      await window.dmeAvatars.remove(u.id);
      showToast(`Picture removed for ${u.displayName}`);
      card.querySelector(".ctl-avatar-row").outerHTML = avatarRowHtml(u);
      render();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function update(patch, doneMessage) {
    const card = dialog.querySelector(".ctl-card");
    const err = card.querySelector("#ctlError");
    err.hidden = true;
    card.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    try {
      await apiPost("admin/users/update", { id: card.dataset.id, ...patch });
      closeDialog();
      showToast(doneMessage);
      load();
    } catch (e) {
      err.textContent = e.message;
      err.hidden = false;
      card.querySelectorAll("button").forEach((b) => { b.disabled = false; });
    }
  }

  function save() {
    const card = dialog.querySelector(".ctl-card");
    const u = users.find((x) => x.id === card.dataset.id);
    const patch = {};
    const admin = card.querySelector("#ctlAdmin");
    if (admin && !admin.disabled && admin.checked !== u.isAdmin) patch.isAdmin = admin.checked;
    const claim = card.querySelector("#ctlClaimOthers");
    if (claim && claim.checked !== u.canClaimForOthers) patch.canClaimForOthers = claim.checked;
    const password = card.querySelector("#ctlPassword").value;
    if (password) { patch.password = password; patch.mustChangePassword = card.querySelector("#ctlMustChange").checked; }
    if (!Object.keys(patch).length) { closeDialog(); return; }
    update(patch, password ? "Saved. Give them the new password." : "Saved");
  }

  function remove() {
    const card = dialog.querySelector(".ctl-card");
    const u = users.find((x) => x.id === card.dataset.id);
    if (!features.remove) { showToast("Removing users needs sql/026_user_controls.sql run in Supabase first", true); return; }
    if (u.claimedCount) { openLeaver(u.id); return; }
    if (!confirm(`Remove ${u.displayName}? They won't be able to sign in, and any open session ends within about 30 seconds. You can restore them later.`)) return;
    update({ disabled: true }, `${u.displayName} was removed`);
  }

  /* ---------- someone leaves: what happens to their leads ---------- */
  // Interested, meetings, contracts, clients and anyone who said no stay under their name; the server decides which.
  // The rest can go back to Prospect or to another rep. Used while removing someone, and later for someone already removed.

  const many = (n, one, more = one + "s") => `${n.toLocaleString()} ${n === 1 ? one : more}`;

  async function openLeaver(id) {
    const u = users.find((x) => x.id === id);
    const removing = !u.disabled;
    const card = openDialog(`<h3>${removing ? `Remove ${escapeHtml(u.displayName)}?` : `${escapeHtml(u.displayName)}'s leads`}</h3>
      <div class="team-state"><span class="spinner"></span> Looking at their leads…</div>`);
    card.dataset.id = id;
    let plan;
    try {
      plan = await apiGet("admin/users/leads", { id });
    } catch (err) {
      card.querySelector(".team-state").textContent = `Couldn't look at their leads: ${err.message}`;
      return;
    }
    if (!dialog || !dialog.contains(card)) return; // closed meanwhile
    const free = plan.never + plan.tried;
    const others = users.filter((x) => !x.disabled && x.id !== id);
    const split = [plan.never && `${plan.never.toLocaleString()} never called`, plan.tried && `${plan.tried.toLocaleString()} called without luck`].filter(Boolean).join(", ");
    card.innerHTML = `
      <h3>${removing ? `Remove ${escapeHtml(u.displayName)}?` : `${escapeHtml(u.displayName)}'s leads`}</h3>
      ${removing ? '<p class="suggestion-hint">They can\'t sign in any more. You can restore them later.</p>' : ""}
      <div class="leave-box"><b>${many(plan.stay, "lead")}</b><span>${plan.stay === 1 ? "stays" : "stay"} under ${escapeHtml(u.displayName)}'s name: interested, follow-ups, meetings, contracts, clients, and anyone who said no.</span></div>
      ${free ? `<fieldset class="leave-box is-choice"><legend class="sr-only">What happens to the rest</legend><b>${many(free, "lead")}</b><span>can go to someone else (${split}). What should happen to ${free === 1 ? "it" : "them"}?</span>
        <label class="checkbox"><input type="radio" name="leave" value="return" checked><span>Put ${free === 1 ? "it" : "them"} back in Prospect, so anyone can claim ${free === 1 ? "it" : "them"}</span></label>
        ${plan.canGive && others.length ? `<label class="checkbox"><input type="radio" name="leave" value="give"><span>Give ${plan.canGive === free ? (free === 1 ? "it" : "them") : `${plan.canGive.toLocaleString()} of them`} to</span> <select id="leaveTo" aria-label="Who gets them"><option value="">Choose a rep…</option>${others.map((x) => `<option value="${escapeHtml(x.id)}">${escapeHtml(x.displayName)}</option>`).join("")}</select></label>` : ""}
        <label class="checkbox"><input type="radio" name="leave" value="keep"><span>Leave ${free === 1 ? "it" : "them"} where ${free === 1 ? "it is" : "they are"} for now</span></label></fieldset>` : ""}
      <div class="login-error" id="ctlError" hidden></div>
      <div class="suggestion-actions"><button type="button" class="btn btn-ghost" data-ctl="close">${removing || free ? "Cancel" : "Close"}</button>
        ${removing || free ? `<button type="button" class="btn btn-primary${removing ? " btn-danger" : ""}" data-ctl="leave">${removing ? `Remove ${escapeHtml(u.displayName)}` : "Save"}</button>` : ""}</div>`;
    card.querySelector("#leaveTo")?.addEventListener("change", () => { card.querySelector('[value="give"]').checked = true; });
    card.dataset.free = free;
    card.dataset.give = plan.canGive;
  }

  async function leave() {
    const card = dialog.querySelector(".ctl-card");
    const u = users.find((x) => x.id === card.dataset.id);
    const choice = card.querySelector('[name="leave"]:checked')?.value || "keep";
    const toUserId = card.querySelector("#leaveTo")?.value || "";
    const err = card.querySelector("#ctlError");
    const fail = (text) => { err.textContent = text; err.hidden = false; };
    err.hidden = true;
    if (choice === "give" && !toUserId) { fail("Choose who should get them."); return; }
    const btn = card.querySelector('[data-ctl="leave"]');
    const label = btn.textContent;
    const controls = card.querySelectorAll("button, input, select");
    controls.forEach((x) => { x.disabled = true; });
    let removed = false;
    let moved = 0;
    try {
      if (!u.disabled) { await apiPost("admin/users/update", { id: u.id, disabled: true }); removed = true; } // first, so nothing is worked while it moves
      const total = Number(choice === "give" ? card.dataset.give : card.dataset.free);
      while (choice !== "keep") {
        btn.textContent = `Moving ${moved.toLocaleString()} of ${total.toLocaleString()}…`;
        const out = await apiPost("admin/users/move-leads", { id: u.id, action: choice, toUserId });
        moved += out.moved;
        if (!out.left || !out.moved) break;
      }
      closeDialog();
      const to = users.find((x) => x.id === toUserId);
      showToast([removed ? `${u.displayName} was removed.` : "", moved ? (choice === "give" ? `${to.displayName} got ${many(moved, "lead")}.` : `${many(moved, "lead")} ${moved === 1 ? "is" : "are"} back in Prospect.`) : ""].filter(Boolean).join(" ") || "Nothing was moved.");
      state.claimedLoaded = false;
      load();
    } catch (e) {
      controls.forEach((x) => { x.disabled = false; });
      btn.textContent = removed ? "Try the rest again" : label;
      if (removed) u.disabled = true;
      fail(`${removed ? `${u.displayName} was removed, but the leads aren't finished. ` : ""}${moved ? `${many(moved, "lead")} moved. ` : ""}${e.message}`);
      if (removed) load();
    }
  }

  /* ---------- search defaults and status cleanup ---------- */

  /* ---------- avatar notes: message of the day, or a note for one person ---------- */

  const NOTE_STATE = { showing: "Showing", scheduled: "Scheduled", expired: "Expired" };
  const REACTION_WORDS = { like: "liked it", love: "loved it", cheer: "cheered" };
  const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function peopleHtml() {
    const list = (users || []).filter((u) => !u.disabled);
    if (!list.length) return "";
    const byId = new Map((buddyData.people || []).map((p) => [p.userId, p]));
    return `<p class="ctl-help">The avatar marks both, and tells their teammates. No birth year is kept.</p>
      <table class="ins-table ctl-table ctl-people-table"><thead><tr><th>Person</th><th>Birthday</th><th>Started</th><th></th></tr></thead><tbody>
      ${list.map((u) => {
        const p = byId.get(u.id) || {};
        const [mm, dd] = String(p.birthday || "").split("-");
        return `<tr data-person="${escapeHtml(u.id)}"><td>${escapeHtml(u.displayName)}</td>
          <td class="ctl-birthday"><select data-person-month aria-label="Birthday month"><option value="">Month</option>${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((m, i) => `<option value="${String(i + 1).padStart(2, "0")}" ${mm === String(i + 1).padStart(2, "0") ? "selected" : ""}>${m}</option>`).join("")}</select>
            <select data-person-day aria-label="Birthday day"><option value="">Day</option>${Array.from({ length: 31 }, (_, i) => `<option value="${String(i + 1).padStart(2, "0")}" ${dd === String(i + 1).padStart(2, "0") ? "selected" : ""}>${i + 1}</option>`).join("")}</select></td>
          <td><input type="date" data-person-start value="${escapeHtml(p.startedOn || "")}" aria-label="Start date"></td>
          <td class="cell-act"><button type="button" class="link-btn" data-ctl="buddy-person">Save</button></td></tr>`;
      }).join("")}</tbody></table>`;
  }

  function notesHtml() {
    const people = (users || []).filter((u) => !u.disabled);
    const notes = buddyData.notes || [];
    return `<h4>Write a note ${window.helpTip("The avatar shows it once, as a pop-up, the next time each person opens the app. It stays under the avatar's face until it runs out.", "notes")}</h4>
      ${buddyData.unavailable ? '<p class="ins-note ins-warn-note">Run sql/031_avatar_notes.sql in Supabase first: notes cannot be saved until you do.</p>' : ""}
      <textarea id="ctlBuddyBody" class="ctl-note-input" rows="3" maxlength="500" placeholder="e.g. Great week, everyone. Georgia is the focus on Monday." aria-label="Note"></textarea>
      <div class="ctl-run ctl-note-row">
        <label class="ctl-inline">For <select id="ctlBuddyTo"><option value="">Everyone</option>${people.map((u) => `<option value="${escapeHtml(u.id)}">${escapeHtml(u.displayName)}</option>`).join("")}</select></label>
        <label class="ctl-inline">Shows for <select id="ctlBuddyDays">${[[1, "1 day"], [3, "3 days"], [7, "1 week"], [14, "2 weeks"], [30, "1 month"]].map(([d, l]) => `<option value="${d}" ${d === 7 ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="ctl-inline">Repeat <select id="ctlBuddyRepeat" title="A repeating note shows each week on that day until it runs out"><option value="">Once</option>${WEEKDAY_NAMES.map((d, i) => `<option value="${i}">Every ${d}</option>`).join("")}</select></label>
        <label class="ctl-inline">Starting <input type="datetime-local" id="ctlBuddyFrom" aria-label="Start time (optional)"></label>
        <button type="button" class="btn btn-primary btn-small" data-ctl="buddy-send">Send</button>
      </div>
      <label class="checkbox ctl-wins"><input type="checkbox" id="ctlBuddyWins" ${buddyData.settings && buddyData.settings.teamWins ? "checked" : ""}><span>Tell everyone when someone onboards a lead</span></label>
      ${notes.length ? `<table class="ins-table ctl-table ctl-note-table"><thead><tr><th>Note</th><th>For</th><th>Status</th><th class="num" title="People who have been shown it">Seen</th><th></th></tr></thead><tbody>
        ${notes.map((n) => `<tr><td class="ctl-note-cell">${escapeHtml(n.body)}${n.reactions && n.reactions.length ? `<div class="ctl-react-list">${n.reactions.map((r) => `${escapeHtml(r.name)}${r.reaction ? ` (${escapeHtml(REACTION_WORDS[r.reaction] || r.reaction)})` : ""}${r.reply ? ` \u201c${escapeHtml(r.reply)}\u201d` : ""}`).join(" \u00b7 ")}</div>` : ""}</td><td>${escapeHtml(n.to)}${n.repeatWeekday !== null && n.repeatWeekday !== undefined ? `<div class="ctl-sub">every ${WEEKDAY_NAMES[n.repeatWeekday]}</div>` : ""}</td>
          <td><span class="status-pill ${n.state === "showing" ? "is-active" : "is-quiet"}">${NOTE_STATE[n.state] || n.state}</span><div class="ctl-sub">${n.state === "scheduled" ? `from ${escapeHtml(when(n.showFrom))}` : n.expiresAt ? `until ${escapeHtml(when(n.expiresAt))}` : ""}</div></td>
          <td class="num">${n.seenBy}</td>
          <td class="cell-act"><button type="button" class="link-btn" data-ctl="buddy-retire" data-id="${escapeHtml(n.id)}">Retire</button></td></tr>`).join("")}
      </tbody></table>` : ""}`;
  }

  /* ---------- the avatar's team features: scripts, mood, kudos ---------- */

  const teamMissing = () => (buddyData.teamUnavailable ? '<p class="ins-note ins-warn-note">Run sql/033_avatar_team.sql in Supabase to use scripts, kudos and the mood check-in.</p>' : "");

  function scriptsHtml() {
    const scripts = buddyData.scripts || [];
    return `${teamMissing()}
      <h4>Add a script ${window.helpTip("Scripts show beside call mode. Leave the specialty blank to show one for every lead, or type part of a specialty, such as orthotic.", "scripts")}</h4>
      <div class="ctl-run ctl-note-row">
        <label class="ctl-inline">Title <input type="text" id="ctlScriptTitle" maxlength="60" placeholder="Opener"></label>
        <label class="ctl-inline">Specialty <input type="text" id="ctlScriptSpecialty" maxlength="80" placeholder="all leads"></label>
      </div>
      <textarea id="ctlScriptBody" class="ctl-note-input" rows="3" maxlength="800" placeholder="Hi, this is [name] from [company]. I'm calling because..." aria-label="Script"></textarea>
      <div class="ctl-run"><button type="button" class="btn btn-primary btn-small" data-ctl="buddy-script">Add script</button></div>
      ${scripts.length ? `<table class="ins-table ctl-table ctl-note-table"><thead><tr><th>Script</th><th>For</th><th></th></tr></thead><tbody>
        ${scripts.map((sc) => `<tr><td class="ctl-note-cell"><strong>${escapeHtml(sc.title)}</strong><div>${escapeHtml(sc.body)}</div></td><td>${escapeHtml(sc.specialty || "All leads")}</td>
          <td class="cell-act"><button type="button" class="link-btn" data-ctl="buddy-script-retire" data-id="${escapeHtml(sc.id)}">Retire</button></td></tr>`).join("")}
      </tbody></table>` : ""}`;
  }

  function moodKudosHtml() {
    const kudos = buddyData.kudos || [];
    return `${teamMissing()}
      <h4>How the team is feeling ${window.helpTip("At the start of each shift the avatar asks everyone how their day is going. You see totals for the last 7 days, never who answered what.", "the mood check-in")}</h4>
      ${moodHtml(buddyData.mood || [])}

      <h4>Recent kudos</h4>
      ${kudos.length ? `<table class="ins-table ctl-table"><thead><tr><th>From</th><th>To</th><th>Message</th><th>When</th></tr></thead><tbody>
        ${kudos.map((k) => `<tr><td>${window.dmeAvatars ? window.dmeAvatars.html(k.from, 22) : ""}${escapeHtml(k.from)}</td><td>${window.dmeAvatars ? window.dmeAvatars.html(k.to, 22) : ""}${escapeHtml(k.to)}</td><td class="ctl-note-cell">${escapeHtml(k.body)}</td><td class="nowrap">${escapeHtml(when(k.at))}</td></tr>`).join("")}
      </tbody></table>` : '<div class="muted-note">No kudos yet.</div>'}`;
  }

  // At the start of each shift Caro asks everyone one question. This shows the answers as plain counts per day
  // (never names), so a run of "Rough" days is easy to spot.
  function moodHtml(mood) {
    const days = mood.slice(-7).reverse(); // newest first, the last seven days
    const total = (d) => d.great + d.okay + d.rough;
    const sum = (key) => days.reduce((n, d) => n + d[key], 0);
    const answered = days.reduce((n, d) => n + total(d), 0);
    if (!answered) return '<div class="muted-note">No answers yet.</div>';
    const label = (d) => new Date(`${d.day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    return `<div class="mood-summary">
        <span class="mood-pill m3">${uiIcon("smile")} <strong>${sum("great")}</strong> Great</span>
        <span class="mood-pill m2">${uiIcon("meh")} <strong>${sum("okay")}</strong> Okay</span>
        <span class="mood-pill m1">${uiIcon("frown")} <strong>${sum("rough")}</strong> Rough</span>
      </div>
      <table class="ins-table ctl-table mood-table"><thead><tr><th>Day</th><th class="num">Answers</th><th class="num">Great</th><th class="num">Okay</th><th class="num">Rough</th><th class="mood-bar-col"></th></tr></thead><tbody>
        ${days.map((d) => `<tr><td>${escapeHtml(label(d))}</td><td class="num">${total(d) || "\u2014"}</td><td class="num">${d.great || "0"}</td><td class="num">${d.okay || "0"}</td><td class="num">${d.rough || "0"}</td>
          <td class="mood-bar-col">${total(d) ? `<div class="mood-bar" aria-hidden="true"><i class="m3" style="width:${(d.great / total(d)) * 100}%"></i><i class="m2" style="width:${(d.okay / total(d)) * 100}%"></i><i class="m1" style="width:${(d.rough / total(d)) * 100}%"></i></div>` : ""}</td></tr>`).join("")}
      </tbody></table>`;
  }

  async function addScript() {
    const title = document.getElementById("ctlScriptTitle").value.trim();
    const body = document.getElementById("ctlScriptBody").value.trim();
    if (!title || !body) { showToast("Give the script a title and some text", true); return; }
    try {
      await apiPost("admin/buddy/script", { title, body, specialty: document.getElementById("ctlScriptSpecialty").value.trim() });
      buddyData = await apiGet("admin/buddy");
      refreshBuddy();
      showToast("Script added");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function retireScript(id) {
    if (!confirm("Retire this script? It stops showing in call mode (the record stays).")) return;
    try {
      await apiPost("admin/buddy/script/retire", { id });
      buddyData = await apiGet("admin/buddy");
      refreshBuddy();
      showToast("Script retired");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function saveTeamWins(on) {
    try {
      await apiPost("admin/buddy/settings", { teamWins: on });
      buddyData.settings = { teamWins: on };
      showToast(on ? "The team will hear about onboarded leads" : "Onboarded leads won't be announced");
    } catch (err) {
      showToast(err.message, true);
      refreshBuddy();
    }
  }

  async function savePerson(row) {
    const mm = row.querySelector("[data-person-month]").value;
    const dd = row.querySelector("[data-person-day]").value;
    if (Boolean(mm) !== Boolean(dd)) { showToast("Choose both a month and a day, or neither", true); return; }
    try {
      await apiPost("admin/buddy/person", { userId: row.dataset.person, birthday: mm && dd ? `${mm}-${dd}` : "", startedOn: row.querySelector("[data-person-start]").value });
      buddyData = await apiGet("admin/buddy"); // not redrawn: other rows may still have unsaved dates
      showToast("Saved");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function refreshBuddy() {
    redraw("notes", "scripts", "mood");
  }

  async function sendBuddy() {
    const body = document.getElementById("ctlBuddyBody")?.value.trim();
    if (!body) { showToast("Write the note first", true); return; }
    const from = document.getElementById("ctlBuddyFrom")?.value;
    try {
      await apiPost("admin/buddy", {
        body,
        toUserId: document.getElementById("ctlBuddyTo").value,
        expiresDays: document.getElementById("ctlBuddyRepeat").value === "" ? Number(document.getElementById("ctlBuddyDays").value) : "",
        repeatWeekday: document.getElementById("ctlBuddyRepeat").value,
        showFrom: from ? new Date(from).toISOString() : "",
      });
      buddyData = await apiGet("admin/buddy");
      refreshBuddy();
      window.dmeBuddy?.reload?.();
      showToast("Note sent");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function retireBuddy(id) {
    if (!confirm("Retire this note? It stops showing for everyone (the record stays).")) return;
    try {
      await apiPost("admin/buddy/retire", { id });
      buddyData = await apiGet("admin/buddy");
      refreshBuddy();
      window.dmeBuddy?.reload?.();
      showToast("Note retired");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function defaultsHtml() {
    if (!taxonomies) return '<span class="muted-note">Loading\u2026</span>';
    const current = taxonomies.find((t) => t.defaultForSearch);
    return `<p class="ctl-help">Already ticked when someone opens the search form. They can change it.</p>
      <div class="ctl-run"><select id="ctlDefaultTaxonomy" aria-label="Starting specialty">
        <option value="">None (all specialties)</option>
        ${taxonomies.map((t) => `<option value="${escapeHtml(t.rowNumber)}" ${current && current.rowNumber === t.rowNumber ? "selected" : ""}>${escapeHtml(t.facilityType || t.description)}</option>`).join("")}
      </select></div>`;
  }

  async function saveDefaultTaxonomy(rowNumber) {
    try {
      const data = await apiPost("admin/taxonomies/default", { rowNumber });
      taxonomies = data.taxonomies || taxonomies;
      afterDraw();
      showToast(rowNumber ? "Starting specialty saved" : "Starting specialty cleared");
    } catch (err) {
      showToast(err.message, true);
      load();
    }
  }

  const wanted = (row) => (row.status in statusPick ? statusPick[row.status] : (row.target && row.target !== row.status ? row.target : ""));
  const pendingChanges = () => (statusData ? statusData.statuses.filter((r) => r.why !== "disconnected" && wanted(r) && wanted(r) !== r.status) : []);

  function statusesHtml() {
    if (statusError) return `<div class="team-block"><div class="team-state">${escapeHtml(statusError)}</div></div>`;
    if (!statusData) return '<div class="team-block"><span class="muted-note">Loading\u2026</span></div>';
    const rows = statusData.statuses;
    const clean = rows.filter((r) => r.why === "ok");
    const todo = rows.filter((r) => r.why !== "ok");
    const rank = (r) => (r.target && r.target !== r.status ? 0 : r.junk ? 1 : 2);
    todo.sort((a, b) => rank(a) - rank(b) || b.count - a.count);
    const pending = pendingChanges();

    const options = (row) => {
      const list = [...statusData.canonical];
      const picked = wanted(row);
      if (picked && !list.includes(picked)) list.push(picked);
      return `<option value="">Leave as it is</option>${list.map((c) => `<option value="${escapeHtml(c)}" ${picked === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}`;
    };
    const note = (r) => ({ "same meaning": "Same as", "tidy spelling": "Tidier as", meaningless: "Says nothing", disconnected: "", custom: "Custom" }[r.why] || "");

    return `<div class="team-block">
      ${todo.length ? `<h4>Choose what each should become ${window.helpTip(`These mean the same as another status, or say nothing. Only the wording changes, not who owns the lead, and a file to undo it downloads. Already fine: ${clean.map((r) => `${r.status} (${r.count})`).join(", ") || "none yet"}.`, "tidying statuses")}</h4>` : '<p class="ctl-help">Nothing to tidy.</p>'}
      ${todo.length ? `<table class="ins-table ctl-table ctl-status-table"><thead><tr><th>Stored as</th><th class="num">Leads</th><th></th><th>Becomes</th></tr></thead><tbody>${todo.map((r) => `
        <tr class="${r.junk ? "is-junk" : ""}"><td>${escapeHtml(r.status)}</td><td class="num">${r.count}</td><td class="muted-note">${escapeHtml(note(r))}</td>
          <td class="wide">${r.why === "disconnected" ? '<span class="muted-note">Send these to Disconnected instead</span>' : `<select data-status-from="${escapeHtml(r.status)}">${options(r)}</select>`}</td></tr>`).join("")}</tbody></table>
        <div class="ctl-run"><button type="button" class="btn btn-primary" data-status="apply" ${pending.length ? "" : "disabled"}>Apply ${pending.length} change${pending.length === 1 ? "" : "s"}</button>
          <span class="muted-note">${pending.reduce((n, r) => n + r.count, 0)} lead${pending.reduce((n, r) => n + r.count, 0) === 1 ? "" : "s"} affected</span></div>` : ""}
      ${statusResult ? `<div class="ctl-summary">Changed ${statusResult.leadsChanged} lead${statusResult.leadsChanged === 1 ? "" : "s"}: ${statusResult.summary.filter((x) => x.leads).map((x) => `${escapeHtml(x.from)} \u2192 ${escapeHtml(x.to)} (${x.leads})`).join(", ")}.</div>` : ""}
    </div>`;
  }

  async function applyStatuses() {
    const list = pendingChanges();
    if (!list.length) return;
    const leads = list.reduce((n, r) => n + r.count, 0);
    if (!confirm(`Change the status of ${leads} lead${leads === 1 ? "" : "s"} across ${list.length} spelling${list.length === 1 ? "" : "s"}? Only the status text changes. A file listing every lead's old status will download so this can be undone.`)) return;
    try {
      const result = await apiPost("admin/statuses/merge", { merges: list.map((r) => ({ from: r.status, to: wanted(r) })) });
      if (result.changed.length) {
        download(`status-cleanup-undo-${today()}.csv`, sheetLib.toCsv(["NPI", "Old status", "New status"], result.changed.map((c) => [c.npi, c.from, c.to])));
      }
      statusResult = result;
      Object.keys(statusPick).forEach((k) => delete statusPick[k]);
      state.statuses = []; // the Claimed filter list is rebuilt on its next load
      showToast(`Changed ${result.leadsChanged} lead${result.leadsChanged === 1 ? "" : "s"}`);
      load();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  /* ---------- sheet import and CSV export ---------- */

  const sheetLib = window.dmeSheet;
  const imp = {
    fileName: "", rows: null, q: null,
    options: { excludeSubs: "solar", excludeWords: "george", skipSynced: true, useSheetStatus: true, fixedStatus: "Onboarded" },
    openerUser: {}, phase: "idle", progress: { done: 0, total: 0 }, results: new Map(),
    conflicts: [], conflictsError: "", // sheet-vs-app owner disagreements found by the last check/import
  };

  const activeUsers = () => (users || []).filter((u) => !u.disabled);

  // Pre-pick the rep whose first name (or username) is the opener's name.
  function guessUser(opener) {
    const o = String(opener || "").trim().toLowerCase();
    if (!o) return "";
    const hit = activeUsers().find((u) => u.displayName.toLowerCase().split(" ")[0] === o || u.username.toLowerCase().split(/[.@]/)[0] === o);
    return hit ? hit.username : "";
  }

  function requalify() {
    imp.q = imp.rows ? sheetLib.qualify(imp.rows, imp.options) : null;
    if (imp.q) imp.q.openers.forEach((o) => { if (!(o.name in imp.openerUser)) imp.openerUser[o.name] = guessUser(o.name); });
    imp.results = new Map();
    imp.conflicts = [];
    imp.conflictsError = "";
    imp.phase = imp.q && imp.q.candidates.length ? "ready" : "idle";
  }

  const stamp = () => new Date().toISOString().slice(0, 16).replace("T", " ");

  function sheetHtml() {
    const q = imp.q;
    const opt = imp.options;
    let body = `
      <div class="team-block">
        <h4>Import leads from a sheet ${window.helpTip("In BD MEETINGS choose File, Download, CSV, then pick that file here. Each row is claimed for the rep in its Opener column, with the sheet's status and notes. You can check what would happen before anything is saved.", "importing leads")}</h4>
        <label class="btn btn-ghost ctl-file"><input type="file" accept=".csv,text/csv" data-sheet-file><span>${imp.fileName ? escapeHtml(imp.fileName) : "Choose CSV file…"}</span></label>`;

    if (q && q.missingNpi) {
      body += '<div class="login-error">That file has no "NPI" column. Export the tab that has one.</div>';
    } else if (q) {
      const s = q.skipped;
      body += `
        <div class="ctl-summary"><strong>${q.candidates.length}</strong> ready to import
          <span class="muted-note"> · ${s.invalid} without a valid NPI · ${s.excluded} excluded · ${s.synced} already synced · ${s.duplicate} repeated</span></div>
        <div class="ctl-opts">
          <label class="field"><span>Skip rows whose SUB is</span><input type="text" data-sheet-opt="excludeSubs" value="${escapeHtml(opt.excludeSubs)}" placeholder="solar, ..."></label>
          <label class="field"><span>Skip rows that mention</span><input type="text" data-sheet-opt="excludeWords" value="${escapeHtml(opt.excludeWords)}" placeholder="george, ..."></label>
          <label class="checkbox"><input type="checkbox" data-sheet-opt="skipSynced" ${opt.skipSynced ? "checked" : ""}><span>Skip rows already marked SYNC</span></label>
          <label class="checkbox"><input type="checkbox" data-sheet-opt="useSheetStatus" ${opt.useSheetStatus ? "checked" : ""}><span>Use the sheet's Status column</span></label>
          <label class="field"><span>${opt.useSheetStatus ? "Status when the sheet's is blank" : "Status for every lead"}</span><input type="text" data-sheet-opt="fixedStatus" value="${escapeHtml(opt.fixedStatus)}" maxlength="60"></label>
        </div>
        ${q.openers.length ? `<div class="cm-label">Who gets each opener's leads</div>
        <table class="ins-table ctl-table ctl-openers"><tbody>${q.openers.map((o) => `
          <tr><td>${o.name ? escapeHtml(o.name) : '<span class="muted-note">(blank opener)</span>'}</td><td class="mono">${o.count}</td>
            <td><select data-sheet-opener="${escapeHtml(o.name)}"><option value="">Don't import these</option>${activeUsers().map((u) =>
              `<option value="${escapeHtml(u.username)}" ${imp.openerUser[o.name] === u.username ? "selected" : ""}>${escapeHtml(u.displayName)}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table>` : ""}
        <div class="ctl-run">
          <button type="button" class="btn btn-ghost" data-sheet="preview" ${imp.phase === "previewing" || imp.phase === "importing" || !q.candidates.length ? "disabled" : ""}>Check what would happen</button>
          <button type="button" class="btn btn-primary" data-sheet="import" ${imp.phase === "previewing" || imp.phase === "importing" || !q.candidates.length ? "disabled" : ""}>Import ${importable().length} lead${importable().length === 1 ? "" : "s"}</button>
          <span class="muted-note" id="ctlProgress">${progressText()}</span>
        </div>
        ${resultsHtml()}`;
    }
    body += "</div>";

    body += `
      <div class="team-block">
        <h4>Download claimed leads ${window.helpTip("Every active claimed lead with its status, contact, callback, meeting and call log, to open in Excel or Google Sheets.", "the download")}</h4>
        <div class="ctl-run">
          <label class="inline-field"><span>Whose</span><select id="ctlExportUser"><option value="">All reps</option>${activeUsers().map((u) => `<option value="${escapeHtml(u.id)}">${escapeHtml(u.displayName)}</option>`).join("")}</select></label>
          <button type="button" class="btn btn-ghost" data-sheet="export">Download CSV</button>
        </div>
      </div>`;
    return `<div class="ctl-grid ctl-grid-sheet">${body}</div>`;
  }

  function importable() {
    if (!imp.q) return [];
    return imp.q.candidates.filter((c) => imp.openerUser[c.opener]);
  }

  function progressText() {
    if (imp.phase === "previewing" || imp.phase === "importing") return `${imp.phase === "previewing" ? "Checking" : "Importing"} ${imp.progress.done} of ${imp.progress.total}…`;
    return "";
  }

  function resultsHtml() {
    if (!imp.results.size) return "";
    const rows = imp.q.candidates.filter((c) => imp.results.has(c.npi)).map((c) => ({ c, r: imp.results.get(c.npi) }));
    const tally = {};
    rows.forEach(({ r }) => { tally[r.result] = (tally[r.result] || 0) + 1; });
    const chips = Object.entries(tally).map(([k, n]) => `<span class="role-badge ${k === "imported" || k === "would-import" ? "is-admin" : ""}">${n} ${escapeHtml(sheetLib.RESULT_LABELS[k] || k).toLowerCase()}</span>`).join(" ");
    // Blocked rows have their own panel (sheet owner vs app owner); only list them here if that failed to load.
    const problems = rows.filter(({ r }) => !["imported", "would-import", "already-theirs"].includes(r.result) && (r.result !== "blocked" || imp.conflictsError));
    return `<div class="ctl-results">
      <div class="ctl-summary">${imp.phase === "done" ? "Finished." : "Preview (nothing was written)."} ${chips}</div>
      ${conflictsHtml()}
      ${problems.length ? `<table class="ins-table ctl-table"><thead><tr><th>Row</th><th>Company</th><th>Result</th></tr></thead><tbody>${problems.slice(0, 40).map(({ c, r }) => `
        <tr><td class="mono">${c.rowNumber}</td><td>${escapeHtml(c.company || c.npi)}</td><td>${escapeHtml(sheetLib.RESULT_LABELS[r.result] || r.result)}: ${escapeHtml(r.detail)}</td></tr>`).join("")}</tbody></table>
        ${problems.length > 40 ? `<div class="muted-note">+ ${problems.length - 40} more in the download.</div>` : ""}` : ""}
      <button type="button" class="btn btn-ghost btn-small" data-sheet="results">Download result CSV</button>
      <span class="muted-note">Paste its SYNC column back into the sheet.</span>
    </div>`;
  }

  // ---- sheet conflicts: the sheet says one rep, the app says another ----
  // Rows whose opener is blank or matches no user are looked up too: the admin picks the rep from a
  // dropdown on the row. If the app already has the lead the action is "Give to"; if it doesn't,
  // it is "Claim for".

  function userForOpener(opener) {
    const username = imp.openerUser[opener];
    const u = username && activeUsers().find((x) => x.username === username);
    return u ? { id: u.id, displayName: u.displayName } : null;
  }

  const userById = (id) => {
    const u = id && activeUsers().find((x) => x.id === id);
    return u ? { id: u.id, displayName: u.displayName, username: u.username } : null;
  };
  // The rep a row will go to: the one its opener maps to, else the one picked in the row's dropdown.
  const targetOf = (x) => x.sheetUser || userById(x.pickId);

  function currentStatusMode() {
    return imp.options.useSheetStatus
      ? { useSheet: true, fallback: imp.options.fixedStatus.trim() }
      : { useSheet: false, fixed: imp.options.fixedStatus.trim() };
  }

  // After a check or import: who owns each flagged NPI in the app, beside who the sheet says.
  async function loadConflicts() {
    imp.conflicts = [];
    imp.conflictsError = "";
    const rows = imp.q.candidates.filter((c) => imp.results.has(c.npi)).map((c) => ({ c, r: imp.results.get(c.npi) }));
    const unassigned = imp.q.candidates.filter((c) => !imp.openerUser[c.opener] && !imp.results.has(c.npi)).map((c) => ({ c, r: { result: "unassigned" } }));
    const all = [...rows, ...unassigned];
    const wanted = all.filter(({ r }) => r.result === "blocked" || r.result === "unassigned").map(({ c }) => c.npi);
    if (!wanted.length) return;
    try {
      const owners = [];
      for (let i = 0; i < wanted.length; i += 200) {
        const data = await apiPost("admin/sheet-conflicts/lookup", { npis: wanted.slice(i, i + 200) });
        owners.push(...(data.leads || []));
      }
      imp.conflicts = sheetLib.sheetConflicts(all, owners, userForOpener).map((x) => ({ ...x, pickId: "", outcome: "" }));
    } catch (err) {
      imp.conflictsError = err.message;
    }
  }

  function conflictsHtml() {
    if (imp.conflictsError) return `<div class="login-error">Couldn't load who owns the conflicting leads (${escapeHtml(imp.conflictsError)}). They are listed below as blocked.</div>`;
    if (!imp.conflicts.length) return "";
    const open = imp.conflicts.filter((x) => !x.outcome).length;
    const rows = imp.conflicts.map((x) => {
      const target = targetOf(x);
      const free = x.kind === "free";
      const sheetCell = x.sheetUser
        ? escapeHtml(x.sheetUser.displayName)
        : `<select data-conflict-pick="${escapeHtml(x.npi)}"><option value="">Choose a rep…</option>${activeUsers().map((u) =>
            `<option value="${escapeHtml(u.id)}" ${x.pickId === u.id ? "selected" : ""}>${escapeHtml(u.displayName)}</option>`).join("")}</select>`;
      const why = x.sheetOpener ? `Opener: ${escapeHtml(x.sheetOpener)}${x.sheetUser ? "" : " (no matching user)"}` : "No opener";
      const appCell = free
        ? '<span class="muted-note">Not in the app</span>'
        : `${escapeHtml(x.appOwnerName)}<div class="muted-note">${x.appStatus ? escapeHtml(x.appStatus) : "no status"}</div>`;
      let actions;
      if (x.outcome) actions = `<span class="muted-note">${escapeHtml(x.outcome)}</span>`;
      else if (!target) actions = '<span class="muted-note">Choose a rep</span>';
      else if (!free && !x.groupId) actions = '<span class="muted-note">Can\'t move: no business group</span>';
      else {
        actions = `<button type="button" class="btn btn-ghost btn-small" data-sheet="give" data-npi="${escapeHtml(x.npi)}">${free ? "Claim for" : "Give to"} ${escapeHtml(target.displayName)}</button>`;
      }
      if (!x.outcome) actions += ` <button type="button" class="btn btn-ghost btn-small" data-sheet="keep" data-npi="${escapeHtml(x.npi)}">${free ? "Skip" : `Keep ${escapeHtml(x.appOwnerName)}`}</button>`;
      return `<tr>
        <td class="mono">${x.rowNumber}</td>
        <td>${escapeHtml(x.company)}<div class="muted-note mono">${escapeHtml(x.npi)}</div></td>
        <td>${sheetCell}<div class="muted-note">${why}${x.sheetStatus ? ` · ${escapeHtml(x.sheetStatus)}` : ""}</div></td>
        <td>${appCell}</td>
        <td>${actions}</td></tr>`;
    }).join("");
    return `<div class="team-block ctl-conflicts">
      <h4>The sheet and the app disagree <span class="role-badge">${open} to decide</span> ${window.helpTip("They name different owners, or the sheet has no usable rep. Nothing was taken over. Give to moves the lead and the rest of that business, and records why. Claim for adds a lead the app doesn't have. Keep or Skip leaves it as it is.", "these leads")}</h4>
      <table class="ins-table ctl-table"><thead><tr><th>Row</th><th>Company</th><th>Sheet says</th><th>App says</th><th></th></tr></thead><tbody>${rows}</tbody></table>
    </div>`;
  }

  async function giveConflict(npi) {
    const x = imp.conflicts.find((k) => k.npi === npi);
    const target = x && targetOf(x);
    if (!x || !target || x.outcome) return;

    if (x.kind === "free") {
      if (!confirm(`Claim ${x.company} for ${target.displayName}?`)) return;
      try {
        const response = await apiPost("admin/claim-for-user", {
          username: userById(target.id).username,
          companies: [sheetLib.toPayload(x.cand, { stamp: stamp(), actor: getSession()?.displayName || "", statusMode: currentStatusMode() })],
        });
        const v = sheetLib.verdictFor([x.npi], response)[x.npi];
        x.outcome = v.result === "imported" || v.result === "already-theirs" ? `Claimed for ${target.displayName}` : `${sheetLib.RESULT_LABELS[v.result] || v.result}: ${v.detail}`;
        state.claimedLoaded = false;
        showToast(x.outcome, v.result !== "imported" && v.result !== "already-theirs");
      } catch (err) {
        showToast(err.message, true);
      }
      refreshSheet();
      return;
    }

    if (!confirm(`Move ${x.company} from ${x.appOwnerName} to ${target.displayName}? Everything in the same business group moves with it.`)) return;
    const reason = (prompt("Why? This is recorded in the ownership history.", `Sheet lists ${x.sheetOpener || target.displayName} as the owner`) || "").trim();
    if (!reason) { showToast("A reason is required", true); return; }
    try {
      const result = await apiPost("admin/conflicts/resolve", { groupId: x.groupId, toUserId: target.id, reason });
      const skipped = (result.skipped || []).length;
      x.outcome = skipped ? `Moved, ${skipped} skipped (already theirs)` : `Moved to ${target.displayName}`;
      state.claimedLoaded = false;
      showToast(x.outcome);
    } catch (err) {
      showToast(err.message, true);
    }
    refreshSheet();
  }

  function keepConflict(npi) {
    const x = imp.conflicts.find((k) => k.npi === npi);
    if (!x || x.outcome) return;
    x.outcome = x.kind === "free" ? "Skipped" : `Kept with ${x.appOwnerName}`;
    refreshSheet();
  }

  function download(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const today = () => new Date().toISOString().slice(0, 10);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const isTimeout = (err) => /timeout|timed out/i.test((err && err.message) || "");

  // One batch for one rep. If the database runs out of time on it (a timed-out claim is rolled
  // back whole, so trying again is safe), split it in half and try each half, down to one lead.
  async function claimChunk(username, chunk, dry, { actor, statusMode }) {
    try {
      const response = await apiPost("admin/claim-for-user", {
        username,
        dryRun: dry,
        companies: chunk.map((c) => sheetLib.toPayload(c, { stamp: stamp(), actor, statusMode })),
      });
      const verdicts = sheetLib.verdictFor(chunk.map((c) => c.npi), response);
      chunk.forEach((c) => imp.results.set(c.npi, { ...verdicts[c.npi], rep: username }));
    } catch (err) {
      if (isTimeout(err) && chunk.length > 1) {
        const mid = Math.ceil(chunk.length / 2);
        await claimChunk(username, chunk.slice(0, mid), dry, { actor, statusMode });
        await claimChunk(username, chunk.slice(mid), dry, { actor, statusMode });
        return;
      }
      const detail = isTimeout(err) ? "The database timed out checking this lead. Nothing was changed; run it again in a minute." : err.message;
      chunk.forEach((c) => imp.results.set(c.npi, { result: "error", detail, rep: username }));
    }
  }

  // A few leads at a time: claiming many at once makes the database work out every possible
  // business grouping in one statement, which can run out of time.
  async function run(dry) {
    const list = importable();
    if (!list.length) { showToast("Choose who gets each opener's leads first", true); return; }
    imp.phase = dry ? "previewing" : "importing";
    imp.results = new Map();
    imp.progress = { done: 0, total: list.length };
    refreshSheet();

    const statusMode = currentStatusMode();
    const actor = getSession()?.displayName || "";
    const byUser = new Map();
    list.forEach((c) => { const u = imp.openerUser[c.opener]; byUser.set(u, [...(byUser.get(u) || []), c]); });

    for (const [username, items] of byUser) {
      for (let i = 0; i < items.length; i += 5) {
        const chunk = items.slice(i, i + 5);
        await claimChunk(username, chunk, dry, { actor, statusMode });
        imp.progress.done += chunk.length;
        const label = document.getElementById("ctlProgress");
        if (label) label.textContent = progressText();
        await sleep(50);
      }
    }
    imp.phase = dry ? "previewed" : "done";
    await loadConflicts();
    refreshSheet();
    if (!dry) {
      const n = [...imp.results.values()].filter((r) => r.result === "imported").length;
      showToast(`Imported ${n} lead${n === 1 ? "" : "s"}`);
      state.claimedLoaded = false; // the Claimed view is stale now
    }
  }

  function refreshSheet() {
    const host = panel.querySelector("#ctlSheetHost");
    if (host) { host.innerHTML = sheetHtml(); window.dmeLabelTable(host); }
  }

  async function onSheetFile(file) {
    if (!file) return;
    imp.fileName = file.name;
    imp.rows = sheetLib.parseCsv(await file.text());
    imp.openerUser = {};
    requalify();
    refreshSheet();
  }

  async function exportLeads() {
    const userId = panel.querySelector("#ctlExportUser").value;
    try {
      const data = await apiGet("admin/export/leads", { userId });
      if (!data.leads.length) { showToast("No claimed leads to export", true); return; }
      download(`bd-leads-${today()}.csv`, sheetLib.leadsToCsv(data.leads));
      showToast(`Exported ${data.leads.length} lead${data.leads.length === 1 ? "" : "s"}`);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function downloadResults() {
    const rows = imp.q.candidates.filter((c) => imp.results.has(c.npi)).map((c) => ({ rowNumber: c.rowNumber, npi: c.npi, company: c.company, ...imp.results.get(c.npi) }));
    download(`import-results-${today()}.csv`, sheetLib.resultsToCsv(rows));
  }

  panel.addEventListener("click", (e) => {
    if (e.target.closest('[data-status="apply"]')) { applyStatuses(); return; }
    const btn = e.target.closest("[data-sheet]");
    if (!btn) return;
    const act = btn.dataset.sheet;
    if (act === "preview") run(true);
    else if (act === "import") {
      const n = importable().length;
      if (confirm(`Claim ${n} lead${n === 1 ? "" : "s"} for the reps you chose? Leads someone else already owns are skipped, never taken over. Tip: run "Check what would happen" first.`)) run(false);
    } else if (act === "export") exportLeads();
    else if (act === "results") downloadResults();
    else if (act === "give") giveConflict(btn.dataset.npi);
    else if (act === "keep") keepConflict(btn.dataset.npi);
  });
  panel.addEventListener("change", (e) => {
    if (e.target.id === "ctlDefaultTaxonomy") { saveDefaultTaxonomy(e.target.value); return; }
    if (e.target.id === "ctlBuddyWins") { saveTeamWins(e.target.checked); return; }
    const pick = e.target.closest("[data-status-from]");
    if (pick) { statusPick[pick.dataset.statusFrom] = pick.value; statusResult = null; panel.querySelector(".ctl-status-table")?.closest(".team-block")?.replaceWith(Object.assign(document.createElement("div"), { innerHTML: statusesHtml() }).firstElementChild); window.dmeLabelTable(panel); return; }
    if (e.target.matches("[data-sheet-file]")) { onSheetFile(e.target.files[0]); return; }
    const conflictPick = e.target.closest("[data-conflict-pick]");
    if (conflictPick) {
      const x = imp.conflicts.find((k) => k.npi === conflictPick.dataset.conflictPick);
      if (x) { x.pickId = conflictPick.value; refreshSheet(); }
      return;
    }
    const opener = e.target.closest("[data-sheet-opener]");
    if (opener) { imp.openerUser[opener.dataset.sheetOpener] = opener.value; imp.results = new Map(); imp.conflicts = []; imp.conflictsError = ""; refreshSheet(); return; }
    const opt = e.target.closest("[data-sheet-opt]");
    if (!opt) return;
    const key = opt.dataset.sheetOpt;
    imp.options[key] = opt.type === "checkbox" ? opt.checked : opt.value;
    requalify();
    refreshSheet();
  });

  // Your own claimed leads, from the Claimed view (no server call: they are already loaded).
  document.getElementById("claimedExportCsvBtn")?.addEventListener("click", async () => {
    try {
      const { leads } = await apiGet("leads/list");
      if (!leads.length) { showToast("You have no claimed leads to export", true); return; }
      download(`my-leads-${today()}.csv`, sheetLib.leadsToCsv(leads));
      showToast(`Exported ${leads.length} lead${leads.length === 1 ? "" : "s"}`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  /* ---------- wiring ---------- */

  [panel, peoplePanel].forEach((host) => host.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-ctl]");
    if (!btn) return;
    if (btn.dataset.ctl === "reload") load();
    else if (btn.dataset.ctl === "add") openAdd();
    else if (btn.dataset.ctl === "edit") openEdit(btn.dataset.id);
    else if (btn.dataset.ctl === "buddy-send") sendBuddy();
    else if (btn.dataset.ctl === "buddy-retire") retireBuddy(btn.dataset.id);
    else if (btn.dataset.ctl === "buddy-person") savePerson(btn.closest("tr"));
    else if (btn.dataset.ctl === "buddy-script") addScript();
    else if (btn.dataset.ctl === "buddy-script-retire") retireScript(btn.dataset.id);
  }));

  document.addEventListener("click", (e) => {
    if (!dialog || !dialog.contains(e.target)) return;
    const gen = e.target.closest("[data-ctl-gen]");
    if (gen) { dialog.querySelector(`#${gen.dataset.ctlGen}`).value = generatePassword(); return; }
    const btn = e.target.closest("[data-ctl]");
    if (!btn) return;
    const act = btn.dataset.ctl;
    if (act === "close") closeDialog();
    else if (act === "create") create();
    else if (act === "save") save();
    else if (act === "remove") remove();
    else if (act === "leads") openLeaver(dialog.querySelector(".ctl-card").dataset.id);
    else if (act === "leave") leave();
    else if (act === "restore") update({ disabled: false }, "Access restored");
    else if (act === "avatar-remove") removeAvatar();
    else if (act === "unlock") update({ unlock: true }, "Account unlocked");
    else if (act === "copycreds") {
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(btn.dataset.text).then(() => showToast("Copied"), () => showToast("Couldn't copy: select it by hand", true));
      else showToast("Couldn't copy: select it by hand", true);
    }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && dialog) closeDialog(); });
  document.addEventListener("change", (e) => {
    if (dialog && e.target.matches && e.target.matches("[data-ctl-avatar-file]") && e.target.files[0]) changeAvatar(e.target.files[0]);
  });

  window.dmeHooks.onControlsShown = () => { load(); if (!panel.hidden) window.dmeInsights?.loadHealth(); }; // App health is only on Settings
  const previousSignedOut = window.dmeHooks.onSignedOut;
  window.dmeHooks.onSignedOut = () => {
    previousSignedOut?.();
    closeDialog();
    users = null;
    taxonomies = null;
    statusData = null;
    buddyData = null;
    openSets.clear();
    panel.innerHTML = "";
    peoplePanel.innerHTML = "";
  };
})();
