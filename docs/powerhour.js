/* Power hour: 45 minutes of calling together. Anyone starts one, whoever wants to joins, and everyone sees one team total.
   Nobody is ranked. A card on Today, a small timer in the header while you're in one, and a cheer at the end.
   The server counts (worker/src/repos/powerHourRepo.js, sql/071); without that file nothing is shown.
   clock() and cheer() are pure (worker/test/powerhour.test.js). Loaded after buddy.js. */
(function (root) {
  "use strict";

  const clock = (seconds) => { const s = Math.max(0, Math.round(seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const many = (n, word) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;
  const cheer = (h) => (h.calls ? `${many(h.calls, "call")} and ${many(h.results, "result")} in one round${h.people.length > 1 ? `, by ${h.people.length} of you together` : ""}. Nice work!` : "That round is over. Ready for another one whenever you are.");
  // "Ana, Jo and 3 more"
  function names(people) {
    if (people.length <= 3) return people.length < 2 ? people.join("") : `${people.slice(0, -1).join(", ")} and ${people[people.length - 1]}`;
    return `${people.slice(0, 2).join(", ")} and ${people.length - 2} more`;
  }

  if (typeof module === "object" && module.exports) { module.exports = { clock, cheer, names }; return; }

  const IDLE_MS = 60000;
  const IN_MS = 20000;
  const SEEN_KEY = "dmePowerSeen"; // the invite and the cheer already shown, by id
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const first = (name) => String(name || "").trim().split(/\s+/)[0];

  let data = null;
  let endsAt = 0;
  let readAt = 0;
  let busy = false;
  let reading = false;
  let turn = 0; // a change made while a read is on its way makes that read stale

  const pill = document.createElement("button");
  pill.type = "button";
  pill.className = "power-pill";
  pill.hidden = true;
  const right = document.querySelector(".app-header .header-right");
  if (right) right.insertBefore(pill, right.firstChild);

  const left = () => (endsAt - Date.now()) / 1000;
  const active = () => (data && data.active && left() > 0 ? data.active : null);

  function seen(key) {
    let list = [];
    try { list = JSON.parse(localStorage.getItem(SEEN_KEY)) || []; } catch { /* start again */ }
    if (list.includes(key)) return true;
    try { localStorage.setItem(SEEN_KEY, JSON.stringify([...list, key].slice(-10))); } catch { /* shown again next time */ }
    return false;
  }

  function tell(item, plain) {
    const buddy = root.dmeBuddy && root.dmeBuddy.api;
    if (buddy && buddy.mode() !== "off") buddy.say({ kind: "event", ...item });
    else showToast(plain);
  }

  function bodyHtml() {
    const h = active();
    const button = (act, text, main) => `<button type="button" class="btn ${main ? "btn-primary" : "btn-ghost"} btn-small" data-power="${act}"${busy ? " disabled" : ""}>${text}</button>`;
    if (!h) {
      const last = data.finished;
      return `${last && last.calls ? `<p class="power-last">Last round: <b>${many(last.calls, "call")}</b>, <b>${many(last.results, "result")}</b></p>` : `<p>${data.minutes} minutes of calling together, with one team total.</p>`}${button("start", last ? "Start another" : "Start one", !last)}`;
    }
    const total = `<div class="power-total"><span><b>${h.calls.toLocaleString("en-US")}</b> team call${h.calls === 1 ? "" : "s"}</span><span><b>${h.results.toLocaleString("en-US")}</b> result${h.results === 1 ? "" : "s"}</span></div>`;
    const who = h.people.length ? `<p>${esc(names(h.people.map(first)))} ${h.people.length === 1 ? "is" : "are"} in.</p>` : "";
    return `${total}${who}<div class="power-actions">${h.joined ? button("leave", "Leave", false) : button("join", "Join in", true)}</div>`;
  }

  root.dmePower = {
    cardHtml: () => (data && data.installed ? `<section class="today-card side-card power-card${active() ? " is-on" : ""}" id="powerCard"><header class="today-card-head"><h3>Power hour</h3>${active() ? `<span class="power-left" data-power-left>${clock(left())}</span>` : ""}</header><div class="side-body">${bodyHtml()}</div></section>` : ""),
  };

  function paint() {
    const card = document.getElementById("powerCard");
    const html = root.dmePower.cardHtml();
    if (card) {
      const focused = card.contains(document.activeElement);
      card.outerHTML = html || "";
      if (focused) document.querySelector("#powerCard [data-power]")?.focus();
    } else if (html && state.view === "today") {
      document.querySelector("#todayPanel .today-side .goal-card")?.insertAdjacentHTML("afterend", html);
    }
    paintPill();
  }

  function paintPill() {
    const h = active();
    pill.hidden = !(h && h.joined);
    if (pill.hidden) return;
    pill.innerHTML = `${uiIcon("bolt")}<span class="power-pill-word">Power hour</span><b>${clock(left())}</b><span class="power-pill-calls">${many(h.calls, "call")}</span>`;
    pill.title = "You're in a power hour. Open it on Today.";
  }

  function take(next) {
    data = next;
    readAt = Date.now();
    endsAt = next.active ? Date.now() + next.active.secondsLeft * 1000 : 0;
    const h = next.active;
    if (h && !h.joined && !h.mine && !seen(`in:${h.id}`)) {
      const title = `${first(h.startedBy)} started a power hour`;
      tell({ key: `power:${h.id}`, pose: "thumbs", title, text: `${Math.max(1, Math.round(h.secondsLeft / 60))} minutes left, one team total. Want in?`, choices: [{ label: "Join in", value: "join", icon: "bolt" }], onChoice: () => change("join") }, `${title}. Join in from Today.`);
    }
    const done = next.finished;
    if (done && !seen(`out:${done.id}`)) tell({ key: `powerdone:${done.id}`, pose: "party", confetti: done.calls > 0, title: "Power hour done", text: cheer(done) }, `Power hour done: ${cheer(done)}`);
    paint();
  }

  async function read() {
    if (reading || busy || !getSession()) return;
    reading = true;
    readAt = Date.now();
    const mine = turn;
    try {
      const next = await apiGet("power-hour");
      if (mine === turn && getSession()) take(next);
    } catch { /* the next read tries again */ } finally { reading = false; }
  }

  async function change(action) {
    if (busy) return;
    busy = true;
    turn += 1;
    paint();
    try {
      const next = await apiPost("power-hour", { action });
      busy = false;
      take(next);
    } catch (err) {
      busy = false;
      paint();
      showToast(err.message, true);
      read();
    }
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest("[data-power]");
    if (btn) change(btn.dataset.power);
    else if (e.target.closest && e.target.closest('a[href^="tel:"]') && active()?.joined) setTimeout(read, 2500);
  });
  pill.addEventListener("click", () => switchView("today"));

  setInterval(() => {
    if (!getSession() || (data && !data.installed)) return;
    const on = Boolean(data && data.active);
    if (on && left() <= 0) { data.active = null; readAt = 0; paint(); } // time is up: ask for the final total
    else if (on) {
      const el = document.querySelector("[data-power-left]");
      if (el) el.textContent = clock(left());
      paintPill();
    }
    if (!document.hidden && Date.now() - readAt >= (active() ? IN_MS : IDLE_MS)) read();
  }, 1000);

  const hooks = root.dmeHooks;
  const wasIn = hooks.onSignedIn;
  hooks.onSignedIn = () => { wasIn?.(); data = null; read(); };
  const wasOut = hooks.onSignedOut;
  hooks.onSignedOut = () => { wasOut?.(); turn += 1; data = null; endsAt = 0; paint(); };
  if (getSession()) read();
})(typeof window !== "undefined" ? window : globalThis);
