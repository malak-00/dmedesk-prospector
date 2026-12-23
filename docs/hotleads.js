/* Hot leads: good leads of people who left the team, for any rep to take over. GET leads/hot lists the businesses, best
   first; POST leads/hot/take moves one whole business to the rep. Read only when the page is opened, never in the
   background. The phone number shows once the business is yours, so two people don't call the same one.
   Loaded after today.js, whose card styles it uses. */
(function (root) {
  "use strict";

  const PRODUCTS = { cgm: "CGM", ort: "orthotics & prosthetics", lymph: "lymphedema" };
  const money = (n) => (n >= 1e6 ? `$${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M` : n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${Math.round(n)}`);

  // Why it is hot, in a rep's words.
  function reasons(item) {
    const out = [];
    if (item.payment > 0) out.push(`About ${money(item.payment)} a year from Medicare`);
    const sold = (item.products || []).map((p) => PRODUCTS[p]).filter(Boolean);
    if (sold.length) out.push(`Bills for ${sold.join(", ")}`);
    out.push(item.tried ? "Called before, no luck" : "Never called");
    return out;
  }
  const place = (item) => ((item.states || []).length > 1 ? `${item.states.length} states: ${item.states.slice(0, 5).join(", ")}${item.states.length > 5 ? "…" : ""}` : [item.city, (item.states || [])[0]].filter(Boolean).join(", "));
  const count = (n) => `${n} ${n === 1 ? "location" : "locations"}`;

  if (typeof module !== "undefined" && module.exports) { module.exports = { reasons, place, money }; return; }

  const panel = document.getElementById("hotPanel");
  if (!panel) return;
  const FRESH_MS = 5 * 60_000;
  let data = null;
  let loadedAt = 0;
  let error = "";
  let loading = false;
  let taking = "";
  let turn = 0; // answers for somebody who has signed out are dropped
  const esc = (s) => escapeHtml(String(s ?? ""));

  function rowHtml(i, full) {
    return `<div class="today-row">
      <div class="today-who">
        <div class="today-name" title="${esc(i.name)}">${esc(rowName(i.name))}</div>
        <div class="today-sub">${esc([place(i), i.leads > 1 ? count(i.leads) : "", i.specialty, `from ${i.from}`].filter(Boolean).join(" · "))}</div>
        <div class="today-sub hot-why">${esc(reasons(i).join(" · "))}</div>
      </div>
      <div class="today-actions"><button type="button" class="btn btn-primary btn-small" data-hot="take" data-npi="${esc(i.npi)}"${taking || full ? " disabled" : ""}>${taking === i.npi ? "Taking…" : "Take it"}</button></div>
    </div>`;
  }
  const mineHtml = (w) => `<div class="today-row">
      <div class="today-who"><div class="today-name">${esc(rowName(w.name))}</div><div class="today-sub">${esc([[w.city, w.state].filter(Boolean).join(", "), w.leads > 1 ? count(w.leads) : ""].filter(Boolean).join(" · "))}</div></div>
      <div class="today-actions"><button type="button" class="btn btn-ghost btn-small" data-hot="open" data-name="${esc(w.name)}">Open to call</button></div>
    </div>`;

  function render() {
    if (!data) {
      panel.innerHTML = error
        ? `<div class="today-empty"><div class="today-empty-title">Hot leads didn't load</div><p>${esc(error)}</p><button type="button" class="btn btn-ghost" data-hot="reload">Try again</button></div>`
        : '<div class="today-loading"><span class="spinner"></span> Loading hot leads…</div>';
      return;
    }
    const { items, waiting, cap } = data;
    const full = waiting.length >= cap;
    const yours = waiting.length ? `<div class="today-card is-attention"><div class="today-card-head"><h3>Yours, not contacted yet <span class="today-count">${waiting.length} of ${cap}</span></h3><span class="today-hint">${full ? "Contact one of these to take another." : "They are in your Claimed leads too."}</span></div><div class="today-rows">${waiting.map(mineHtml).join("")}</div></div>` : "";
    const list = items.length
      ? `<div class="today-card"><div class="today-card-head"><h3>Hot leads <span class="today-count">${items.length}</span></h3><span class="today-hint">Good leads from people who left. Take one and the whole business moves to you, with its notes.</span></div><div class="today-rows">${items.map((i) => rowHtml(i, full)).join("")}</div></div>`
      : '<div class="today-empty"><div class="today-empty-title">No hot leads right now</div><p>When someone leaves the team, their best leads show up here.</p></div>';
    panel.innerHTML = yours + list;
  }

  async function load(force) {
    if (loading || (!force && data && Date.now() - loadedAt < FRESH_MS)) return;
    const mine = turn;
    loading = true;
    try {
      const fresh = await apiGet("leads/hot");
      if (mine !== turn) return;
      data = fresh;
      loadedAt = Date.now();
      error = "";
    } catch (err) {
      if (mine !== turn) return;
      if (data) showToast(err.message, true); else error = err.message;
    } finally {
      if (mine === turn) { loading = false; render(); }
    }
  }

  async function take(npi) {
    const mine = turn;
    taking = npi;
    render();
    try {
      const done = await apiPost("leads/hot/take", { npi });
      if (mine !== turn) return;
      state.claimedLoaded = false;
      showToast(`${rowName(done.name)} is yours${done.leads > 1 ? ` (${count(done.leads)})` : ""}. It's in your Claimed leads.`);
    } catch (err) {
      if (mine !== turn) return;
      showToast(err.message, true);
    }
    taking = "";
    await load(true);
  }

  panel.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-hot]");
    if (!btn || btn.disabled) return;
    if (btn.dataset.hot === "reload") { error = ""; render(); load(true); }
    else if (btn.dataset.hot === "take") take(btn.dataset.npi);
    else if (btn.dataset.hot === "open") {
      state.claimedSearchQuery = btn.dataset.name;
      els.claimedSearchInput.value = btn.dataset.name;
      state.statusFilter = "";
      state.claimedCallbacks = "";
      state.claimedPage = 1;
      switchView("claimed");
    }
  });

  const hooks = root.dmeHooks;
  const previousView = hooks.onView;
  hooks.onView = (view) => { previousView?.(view); if (view === "hot") { render(); load(false); } };
  const previousSignedOut = hooks.onSignedOut;
  hooks.onSignedOut = () => { previousSignedOut?.(); turn += 1; data = null; error = ""; loading = false; taking = ""; loadedAt = 0; panel.innerHTML = ""; };
  if (state.view === "hot") { render(); load(false); }
})(typeof window !== "undefined" ? window : globalThis);
