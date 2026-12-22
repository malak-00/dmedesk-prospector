/* Call results on leads nobody has claimed, without opening call mode.
   - Tap a number in Prospect (or in Today's "Prospects to try again") and a small bar asks "How did it go?". One tap
     saves the answer as a team note, the same note call mode writes. A wrong or dead number is flagged instead (sql/038).
   - "Interested" and "Call back" ask for a day next (it comes up in Today as a follow-up) and offer to claim the lead.
   - The last call by anyone on the team shows under the number: "Voicemail, 2 days ago · Ana".
   Notes are never edited: changing an answer adds "Voicemail — instead of Not interested", and the newest one counts.
   Loaded after app.js, callmode.js, today.js and leadnotes.js. */
(function (root) {
  "use strict";

  // [note, kind]. The kinds match worker/src/lib/callResult.js, which reads the note back.
  const FIRST = [["Voicemail", "missed"], ["No answer", "missed"], ["Hung up", "missed"], ["Interested", "talked"], ["Not interested", "no"], ["No ORT/CGM", "unfit"]];
  const MORE = [["Gatekeeper", "talked"], ["Callback", "talked", "Call back"], ["Do not call", "never"], ["Wrong number", "wrong"], ["Not in service", "wrong"]];
  const BAD_REASON = { "Wrong number": "wrong", "Not in service": "disconnected" };
  const RECENT_DAYS = 7;
  const DAY = 86400000;

  // "just now", "3 hours ago", "yesterday", "12 days ago", then the date.
  function ago(at, now = Date.now()) {
    const ms = now - Date.parse(at);
    if (!Number.isFinite(ms)) return "";
    const mins = Math.round(ms / 60000);
    if (mins < 2) return "just now";
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.round(mins / 60);
    if (hours < 20) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
    const days = Math.max(1, Math.round(ms / DAY));
    if (days === 1) return "yesterday";
    return days < 60 ? `${days} days ago` : new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  // call: { at, result, kind, by, mine }. careful: think before ringing them again.
  function describe(call, now = Date.now()) {
    if (!call || !call.at) return null;
    const who = call.mine ? "you" : call.by || "a teammate";
    const when = ago(call.at, now);
    const recent = now - Date.parse(call.at) < RECENT_DAYS * DAY;
    const careful = ["no", "never", "unfit", "wrong"].includes(call.kind) || (recent && !call.mine);
    return { text: `${call.result || "Called"}, ${when}`, who: call.mine || !call.by ? who : who.split(/\s+/)[0], careful, title: `Last called ${when} by ${who}${call.result ? `. Result: ${call.result}` : ". No result was saved"}.` };
  }

  if (typeof document === "undefined") {
    if (typeof module !== "undefined" && module.exports) module.exports = { ago, describe, FIRST, MORE };
    return;
  }

  const hooks = root.dmeHooks;
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const inner = (call) => { const d = describe(call); return d ? `<span class="last-call${d.careful ? " is-careful" : ""}" title="${esc(d.title)}">${esc(d.text)} · ${esc(d.who)}</span>` : ""; };
  // A holder that is always there, so the line can appear after the first call without redrawing the row.
  hooks.lastCallLine = (company) => (company && company.npi ? `<span class="last-call-slot" data-last-call="${esc(company.npi)}">${inner(company.lastCall)}</span>` : "");

  const findCompany = (npi) => (state.companies || []).find((c) => String(c.npi) === npi) || root.dmeToday?.prospect?.(npi) || null;

  function mark(company, result, kind) {
    const npi = String(company.npi);
    const call = { at: new Date().toISOString(), result, kind, by: getSession()?.displayName || "", mine: true };
    company.lastCall = call;
    const row = findCompany(npi);
    if (row && row !== company) row.lastCall = call;
    document.querySelectorAll(`[data-last-call="${npi}"]`).forEach((el) => { el.innerHTML = inner(call); });
    if (typeof persistProspectResults === "function" && (state.companies || []).includes(row)) persistProspectResults();
  }

  /* ---------- the bar ---------- */

  let bar = null;
  let timer = 0;
  let busy = false;
  // Leads tapped and not answered yet, newest last. Reps often ring the next one before saying how the last one went.
  const waiting = [];
  const KEEP_MS = 30 * 60000;
  let now = null; // { company, number, step: "ask" | "saved" | "when", result, kind, more }

  function draw() {
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "reason-bar call-bar";
      bar.dataset.kind = "next";
      bar.setAttribute("role", "group");
      document.body.appendChild(bar);
      bar.addEventListener("click", onClick);
    }
    if (!now) { bar.hidden = true; return; }
    const name = rowName(now.company.name);
    const opt = ([value, kind, label]) => `<button type="button" class="reason-opt" data-call-result="${esc(value)}" data-kind="${kind}">${esc(label || value)}</button>`;
    const x = '<button type="button" class="reason-x" data-call-close aria-label="Close">&times;</button>';
    let title = "How did it go?";
    let body = FIRST.map(opt).join("") + (now.more ? MORE.map(opt).join("") : '<button type="button" class="reason-opt is-more" data-call-more aria-expanded="false">More</button>');
    if (now.step === "saved") {
      title = `Saved: ${now.result}`;
      body = '<button type="button" class="reason-opt" data-call-change>Change</button>';
    } else if (now.step === "set") {
      title = `Call back ${new Date(now.callAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}`;
      body = '<button type="button" class="reason-opt is-main" data-call-email title="A follow-up email, ready to check and send">Write an email</button>';
    } else if (now.step === "when") {
      title = "When should you call back?";
      const d = root.dmeRemind;
      body = d.CHOICES.filter((c) => c.token !== "h2").map((c) => `<button type="button" class="reason-opt" data-call-when="${c.token}" title="${esc(d.describe(c.token))}">${esc(c.label)}</button>`).join("")
        + '<button type="button" class="reason-opt is-main" data-call-claim title="Make this lead yours. It moves to your Claimed leads.">Claim this lead</button>'
        + '<button type="button" class="reason-opt" data-call-email title="A follow-up email, ready to check and send">Write an email</button>';
    }
    bar.setAttribute("aria-label", `${title} ${name}`);
    bar.innerHTML = `<span class="reason-title">${esc(title)} <small>${esc(name)}</small></span>${x}${body}`;
    bar.hidden = false;
  }

  function show(entry) { clearTimeout(timer); now = entry; draw(); }

  // This lead is done: go back to one still waiting for its answer, if that call was not long ago.
  function next() {
    clearTimeout(timer);
    while (waiting.length && Date.now() - waiting[waiting.length - 1].at > KEEP_MS) waiting.pop();
    show(waiting.length ? { ...waiting.pop(), step: "ask" } : null);
  }

  function ask(company, number = "") {
    if (!company) return;
    if (now && now.step === "ask" && now.at && now.company !== company) {
      waiting.push(now);
      if (waiting.length > 3) waiting.shift();
    }
    const again = waiting.findIndex((w) => w.company === company);
    if (again >= 0) waiting.splice(again, 1);
    show({ company, number: String(number).replace(/\D/g, "").slice(-10), at: Date.now(), step: "ask", was: "" });
  }

  // A number was tapped (dialtrack.js). Claimed leads have their own call log, so nothing is asked about them here.
  function tapped(npi, number) {
    const company = findCompany(String(npi));
    if (!company) return;
    mark(company, "", "");
    ask(company, number);
  }

  async function save(result, kind) {
    const entry = now;
    const { company, number, was } = entry;
    const npi = String(company.npi);
    const reason = BAD_REASON[result];
    if (reason) {
      const phone = number || String(company.decisionMakers?.[0]?.phone || company.phone || "").replace(/\D/g, "").slice(-10);
      await apiPost("leads/bad-number", { npi, number: phone, reason });
      mark(company, result, kind);
      root.dmeBad?.set(npi, phone, reason);
    } else {
      await hooks.annotationsPost(npi, was && was !== result ? `${result} \u2014 instead of ${was}` : result);
      company.commentCount = (company.commentCount || 0) + 1;
    }
    mark(company, result, kind);
    root.dmeToday?.prospectCalled?.(npi);
    if (now !== entry) return; // the next number was tapped meanwhile
    Object.assign(entry, { step: result === "Interested" || result === "Callback" ? "when" : "saved", result, kind, more: false });
    draw();
    if (entry.step === "saved") timer = setTimeout(next, 5000);
  }

  // The day goes on the lead's call intel (sql/051), so it comes up under "Follow-ups due" in Today, claimed or not.
  async function setDay(token) {
    const d = new Date(root.dmeRemind.iso(token));
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const entry = now;
    await apiPost("leads/intel", { npi: String(entry.company.npi), fields: { followUpAt: day } });
    showToast(`It comes up in Today on ${d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}`);
    if (now !== entry) return; // the next number was tapped meanwhile
    Object.assign(entry, { step: "set", callAt: d.toISOString() });
    draw();
    clearTimeout(timer);
    timer = setTimeout(next, 8000);
  }

  async function claim() {
    const { company, result } = now;
    show(null);
    await root.dmeCall.claimWith(company, result.toLowerCase());
    next();
  }

  async function onClick(e) {
    const hit = (name) => e.target.closest(`[data-call-${name}]`);
    if (hit("close")) { waiting.length = 0; show(null); return; }
    if (hit("more")) { now.more = true; draw(); return; }
    if (hit("email")) { const { company, callAt, step } = now; root.dmeMail?.open(company, { callAt }); if (step === "set") next(); return; }
    if (hit("change")) { clearTimeout(timer); Object.assign(now, { step: "ask", was: now.result, more: false }); draw(); return; }
    const result = hit("result");
    const when = hit("when");
    if (busy || (!result && !when && !hit("claim"))) return;
    busy = true;
    bar.classList.add("is-busy");
    try {
      if (result) await save(result.dataset.callResult, result.dataset.kind);
      else if (when) await setDay(when.dataset.callWhen);
      else await claim();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      busy = false;
      bar.classList.remove("is-busy");
    }
  }

  const previousSignedOut = hooks.onSignedOut;
  hooks.onSignedOut = () => { previousSignedOut?.(); waiting.length = 0; show(null); };

  root.dmeCallResult = { tapped, ask, mark, describe };
})(typeof window !== "undefined" ? window : globalThis);
