/* A small bar after a status is saved. It asks one thing, with one-tap answers:
   - onboarded: "What tipped it?"; not interested: "Why not?"
   - interested, follow up, callback, meeting or contract, with nothing scheduled: "When is the next step?" The answer is
     the lead's callback, so it shows up in Today on that day. dmeNextStep.ask(npi, name) asks it from anywhere. It never blocks the next call and goes away on its own. A win's reason is kept
   as "Why they signed" (sql/056) and a no's reason as the lead's main objection (sql/050), both through
   POST /leads/intel, so Insights can show what wins and what loses.
   Wins and noes are noticed where the status is saved (a wrapper on apiPost), so every screen is covered. */
(function (root) {
  "use strict";

  const WIN = [
    ["savings", "Saves them money"],
    ["trust", "Trust or a referral"],
    ["bad experience", "Bad experience with the old biller"],
    ["growth", "Growth or capacity"],
    ["compliance", "Compliance help"],
    ["timing", "Right timing"],
    ["other", "Something else"],
  ];
  const LOSS = [
    ["price", "Price"],
    ["in-house", "Do it in-house"],
    ["happy with current", "Happy with current"],
    ["bad timing", "Bad timing"],
    ["not the decision maker", "Not the decision maker"],
    ["no need", "No need"],
    ["other", "Something else"],
  ];
  const NEXT = ["interested", "follow up", "callback", "meeting booked", "meeting held", "contract sent", "invoice sent"];
  const SHOW_MS = 25000;
  const WAIT_MS = 1600; // a callback chosen together with the status is saved right after it: then there is nothing to ask

  // Which question a saved status asks, if any.
  function questionFor(status) {
    const s = String(status || "").trim().toLowerCase();
    if (s === "onboarded") return { kind: "win", title: "Signed! What tipped it?", field: "winReason", options: WIN };
    if (s === "not interested") return { kind: "loss", title: "Why not?", field: "objection", options: LOSS };
    if (NEXT.includes(s)) return { kind: "next", title: "When is the next step?" };
    return null;
  }

  if (typeof document === "undefined") {
    if (typeof module !== "undefined" && module.exports) module.exports = { questionFor, WIN, LOSS };
    return;
  }

  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  let bar = null;
  let timer = 0;

  let waiting = { npi: "", timer: 0 };

  function hide() {
    clearTimeout(timer);
    if (bar) { bar.hidden = true; bar.dataset.npi = ""; }
  }

  // A date is set now: whatever was about to be asked, or is being asked, about this lead is answered.
  function answered(npi) {
    if (waiting.npi === npi) clearTimeout(waiting.timer);
    if (bar && !bar.hidden && bar.dataset.npi === npi && bar.dataset.kind === "next") hide();
  }

  async function saveNext(npi, iso) {
    hide();
    try {
      const saved = await root.apiPost("leads/reminder", { npi, reminderAt: iso });
      root.dmeHooks?.reminderSaved?.(npi, saved.reminderAt);
      if (typeof root.showToast === "function") root.showToast(`Next step set for ${new Date(saved.reminderAt).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`);
    } catch (err) {
      if (typeof root.showToast === "function") root.showToast(err.message, true);
    }
  }

  function show(npi, q) {
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "reason-bar";
      bar.setAttribute("role", "group");
      document.body.appendChild(bar);
      bar.addEventListener("click", async (e) => {
        const close = e.target.closest("[data-reason-close]");
        if (close) { hide(); return; }
        const day = e.target.closest("[data-next-step]");
        if (day) { saveNext(bar.dataset.npi, root.dmeRemind.iso(day.dataset.nextStep)); return; }
        const btn = e.target.closest("[data-reason]");
        if (!btn) return;
        const { npi: forNpi, field } = bar.dataset;
        hide();
        try {
          await root.apiPost("leads/intel", { npi: forNpi, fields: { [field]: btn.dataset.reason } });
          if (root.dmeHooks && root.dmeHooks.intelOpened) root.dmeHooks.intelOpened(forNpi, true);
          if (typeof root.showToast === "function") root.showToast("Thanks, saved");
        } catch (err) {
          if (typeof root.showToast === "function") root.showToast(err.message, true);
        }
      });
    }
    bar.dataset.npi = npi;
    bar.dataset.kind = q.kind;
    bar.dataset.field = q.field || "";
    bar.setAttribute("aria-label", q.title);
    if (q.kind === "next") {
      const d = root.dmeRemind;
      const min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      bar.innerHTML = `<span class="reason-title">${esc(q.title)}${q.name ? ` <small>${esc(q.name)}</small>` : ""}</span>${d.CHOICES.filter((c) => c.token !== "h2").map((c) =>
        `<button type="button" class="reason-opt" data-next-step="${c.token}" title="${esc(d.describe(c.token))}">${esc(c.label)}</button>`).join("")}<label class="reason-date">Pick a day <input type="date" min="${min}" aria-label="Pick a day"></label><button type="button" class="reason-x" data-reason-close aria-label="Not now">&times;</button>`;
      bar.querySelector('input[type="date"]').addEventListener("change", (e) => {
        const [y, m, day] = e.target.value.split("-").map(Number);
        const at = y > 2000 ? new Date(y, m - 1, day, d.SHIFT_HOUR) : null;
        if (!at) return;
        if (at.getTime() <= Date.now()) at.setTime(Date.now() + 3600000); // today, and the shift has started: an hour from now
        saveNext(bar.dataset.npi, at.toISOString());
      });
    } else bar.innerHTML = `<span class="reason-title">${esc(q.title)}</span>${q.options.map(([value, label]) =>
      `<button type="button" class="reason-opt" data-reason="${esc(value)}">${esc(label)}</button>`).join("")}<button type="button" class="reason-x" data-reason-close aria-label="Skip">&times;</button>`;
    bar.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(hide, SHOW_MS);
  }
  root.dmeNextStep = { ask: (npi, name = "") => show(String(npi), { kind: "next", title: "When is the next step?", name }) };

  function watch() {
    const original = root.apiPost;
    if (typeof original !== "function" || original.__reasons) return;
    const wrapped = async function (path, body) {
      const result = await original.apply(this, arguments);
      try {
        if (path === "leads/status" && body && body.npi) {
          const npi = String(body.npi);
          const q = questionFor(result && result.status);
          answered(npi);
          if (q && q.kind !== "next") show(npi, q);
          else if (q && !result.nextAt) {
            clearTimeout(waiting.timer);
            // Not when the callback dialog has already opened to ask the same thing.
            waiting = { npi, timer: setTimeout(() => { const open = document.getElementById("reminderOverlay"); if (!open || open.hidden) show(npi, q); }, WAIT_MS) };
          }
        }
        if ((path === "leads/reminder" || path === "leads/meeting") && body && body.npi && (body.reminderAt || body.meetingAt)) answered(String(body.npi));
      } catch (err) { console.log("[closereason] " + err.message); }
      return result;
    };
    wrapped.__reasons = true;
    // Keep the flags of any wrapper already in place (buddy.js), so neither is wrapped twice.
    Object.keys(original).forEach((k) => { if (k.startsWith("__")) wrapped[k] = original[k]; });
    root.apiPost = wrapped;
  }

  // apiPost is defined by app.js and wrapped by buddy.js once the app is ready; wrap after both.
  if (document.readyState === "complete") setTimeout(watch, 1500);
  else root.addEventListener("load", () => setTimeout(watch, 1500));
})(typeof window !== "undefined" ? window : globalThis);
