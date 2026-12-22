/* A ready-to-send follow-up email, for the moment a call went well: from the "How did it go?" bar, call mode and an opened
   claimed lead. The rep reads it, changes what they like and sends it from their own mailbox; the app sends nothing itself.
   Call notes are never put in the email, because they are written for the team. Meeting times are in the supplier's own time.
   draft() and links() are pure (worker/test/followmail.test.js). Loaded after callmode.js and leadintel.js. */
(function (root) {
  "use strict";

  // What the company takes on (the same list as the call brief). label: on the button. text: in the email.
  const TOPICS = [
    { key: "billing", label: "Billing and denials", text: "billing and denials follow-up" },
    { key: "auth", label: "Prior authorizations", text: "prior authorizations" },
    { key: "intake", label: "Intake and benefits", text: "intake and benefits verification" },
    { key: "calls", label: "Patient and resupply calls", text: "patient and resupply calls" },
  ];
  const HELP = "so your team can stay on patients and deliveries";

  const listed = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
  // "MARY ANN" -> "Mary". Empty for a single letter.
  function firstName(full) {
    const word = String(full || "").trim().split(/\s+/)[0] || "";
    return word.replace(/\W/g, "").length < 2 ? "" : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }

  // The part that changes with the topics picked. Only says "we talked about" for what the rep ticked.
  function topicLine(keys) {
    const picked = TOPICS.filter((t) => (keys || []).includes(t.key)).map((t) => t.text);
    return picked.length
      ? `We talked about ${listed(picked)}. We can take that work off your hands, ${HELP}.`
      : `We take billing, prior authorizations and patient calls off medical equipment suppliers' hands, ${HELP}.`;
  }

  // "Thursday, January 8 at 2:00 PM EST", on the supplier's clock when the state is known.
  function whenThere(iso, timeZone) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const zone = timeZone ? { timeZone } : {};
    const day = d.toLocaleDateString("en-US", { ...zone, weekday: "long", month: "long", day: "numeric" });
    const time = d.toLocaleTimeString("en-US", { ...zone, hour: "numeric", minute: "2-digit", timeZoneName: "short" });
    return `${day} at ${time}`;
  }

  // about: { business, contact, meetingAt, minutes, callAt, timeZone, topics, signature, now }
  function draft(about) {
    const name = firstName(about.contact);
    const now = about.now || Date.now();
    const meeting = Date.parse(about.meetingAt) > now ? whenThere(about.meetingAt, about.timeZone) : "";
    const callDay = !meeting && Date.parse(about.callAt) > now ? new Date(about.callAt).toLocaleDateString("en-US", { ...(about.timeZone ? { timeZone: about.timeZone } : {}), weekday: "long", month: "long", day: "numeric" }) : "";
    const next = meeting
      ? `Our meeting is on ${meeting}, for about ${Number(about.minutes) || 30} minutes.`
      : callDay ? `As agreed, I'll call you again on ${callDay}.` : "Would a 15-minute call this week or next suit you? Tell me a day and time, and I'll call you then.";
    return {
      subject: meeting ? `Our meeting on ${meeting}` : `Billing and back-office support for ${about.business || "your company"}`,
      body: [`Hi${name ? ` ${name}` : ""},`, "Thank you for your time on the phone.", topicLine(about.topics), next, "If anything changes, just reply to this email.", `Best regards,\n${String(about.signature || "").trim()}`].join("\n\n"),
    };
  }

  function links({ to, subject, body }) {
    const e = encodeURIComponent;
    const address = String(to || "").trim();
    return {
      mail: `mailto:${e(address).replace(/%40/g, "@")}?subject=${e(subject)}&body=${e(String(body).replace(/\r?\n/g, "\r\n"))}`,
      gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${e(address)}&su=${e(subject)}&body=${e(body)}`,
    };
  }

  const api = { TOPICS, draft, links, topicLine, whenThere, firstName };
  if (typeof module === "object" && module.exports) { module.exports = api; return; }

  /* ---------- the window ---------- */

  const SIGN_KEY = "dmeMailSignature"; // the rep's sign-off, kept on this computer
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  let overlay = null;
  let about = null;
  let back = null; // what had the focus before
  const el = (id) => document.getElementById(id);

  function signature() {
    try { const kept = localStorage.getItem(SIGN_KEY); if (kept) return kept; } catch { /* not kept */ }
    return getSession()?.displayName || "";
  }

  function build() {
    if (overlay) return;
    overlay = document.createElement("div");
    overlay.className = "suggestion-overlay";
    overlay.hidden = true;
    overlay.innerHTML = `<div class="suggestion-card mail-card" role="dialog" aria-modal="true" aria-labelledby="mailTitle"></div>`;
    document.body.appendChild(overlay);
    overlay.addEventListener("click", onClick);
    overlay.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } });
    overlay.addEventListener("input", (e) => { if (e.target.id === "mailSign") resign(e.target.value); });
  }

  // lead: a claimed lead or a Prospect company. extra: { callAt } when a day was just set.
  function open(lead, extra = {}) {
    if (!lead) return;
    build();
    const dm = (lead.decisionMakers || [])[0] || {};
    const place = lead.address || lead;
    const intel = root.dmeHooks.intelOf?.(String(lead.npi)) || {};
    about = {
      business: rowName(lead.name), contact: lead.contactName || dm.name || "", meetingAt: lead.meetingAt || "", minutes: lead.meetingDurationMin,
      callAt: extra.callAt || lead.reminderAt || "", timeZone: root.dmeTime?.STATE_TO_TZ[String(place.state || "").toUpperCase()] || "", topics: [], signature: signature(),
    };
    const first = draft(about);
    back = document.activeElement;
    overlay.firstElementChild.innerHTML = `
      <h3 id="mailTitle">Follow-up email</h3>
      <p class="suggestion-hint">To <strong>${esc(about.business)}</strong>. Read it, change what you like, then send it from your own email.</p>
      <label class="field"><span>To</span><input type="email" class="input" id="mailTo" value="${esc(lead.meetingEmail || lead.email || dm.email || intel.email || "")}" placeholder="name@company.com" autocomplete="off"></label>
      <div class="mail-topics"><span class="cm-label">What did you talk about?</span><div class="cm-chips">${TOPICS.map((t) => `<button type="button" class="choice-chip" data-mail-topic="${t.key}" aria-pressed="false">${t.label}</button>`).join("")}</div></div>
      <label class="field"><span>Subject</span><input type="text" class="input" id="mailSubject" maxlength="150" value="${esc(first.subject)}"></label>
      <label class="field"><span>Message</span><textarea class="input" id="mailBody" rows="12" maxlength="4000">${esc(first.body)}</textarea></label>
      <details class="mail-sign"><summary>Your sign-off</summary><textarea class="input" id="mailSign" rows="3" maxlength="300" aria-label="Your sign-off" placeholder="Your name, company and phone number">${esc(about.signature)}</textarea></details>
      <div class="suggestion-actions mail-actions">
        <button type="button" class="btn btn-ghost" data-mail="close">Close</button>
        <button type="button" class="btn btn-ghost" data-mail="copy">Copy</button>
        <button type="button" class="btn btn-ghost" data-mail="mail">Open in mail app</button>
        <button type="button" class="btn btn-primary" data-mail="gmail">Open in Gmail</button>
      </div>`;
    overlay.hidden = false;
    el(el("mailTo").value ? "mailBody" : "mailTo").focus();
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    about = null;
    if (back && back.isConnected) back.focus();
  }

  // Swaps one part of the message and leaves whatever the rep typed elsewhere alone.
  function swap(from, to) {
    const box = el("mailBody");
    const at = from ? box.value.lastIndexOf(from) : -1;
    if (at >= 0) box.value = box.value.slice(0, at) + to + box.value.slice(at + from.length);
    else box.value = `${box.value.trimEnd()}\n\n${to}`;
  }

  function resign(text) {
    const signed = (s) => `Best regards,\n${String(s).trim()}`;
    swap(signed(about.signature), signed(text));
    about.signature = text;
    try { localStorage.setItem(SIGN_KEY, text); } catch { /* not kept */ }
  }

  function onClick(e) {
    if (e.target === overlay) return; // a stray click beside the window doesn't throw the email away
    const topic = e.target.closest("[data-mail-topic]");
    if (topic) {
      const before = topicLine(about.topics);
      const on = !about.topics.includes(topic.dataset.mailTopic);
      about.topics = on ? [...about.topics, topic.dataset.mailTopic] : about.topics.filter((k) => k !== topic.dataset.mailTopic);
      topic.classList.toggle("active", on);
      topic.setAttribute("aria-pressed", String(on));
      swap(before, topicLine(about.topics));
      return;
    }
    const act = e.target.closest("[data-mail]")?.dataset.mail;
    if (!act) return;
    if (act === "close") { close(); return; }
    const mail = { to: el("mailTo").value, subject: el("mailSubject").value, body: el("mailBody").value };
    if (act === "copy") {
      navigator.clipboard.writeText(`${mail.subject}\n\n${mail.body}`).then(() => showToast("Email copied"), () => showToast("Couldn't copy. Select the text and copy it.", true));
      return;
    }
    if (mail.to && !el("mailTo").checkValidity()) { showToast("Check the email address.", true); el("mailTo").focus(); return; }
    const to = links(mail);
    if (act === "gmail") root.open(to.gmail, "_blank", "noopener");
    else root.location.href = to.mail;
  }

  // Any button with data-write-email opens it for a claimed lead by NPI.
  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest("[data-write-email]");
    if (btn) open((state.claimedLeads || []).find((l) => String(l.npi) === btn.dataset.writeEmail));
  });

  const previousSignedOut = root.dmeHooks.onSignedOut;
  root.dmeHooks.onSignedOut = () => { previousSignedOut?.(); close(); };
  root.dmeMail = { open, close };
})(typeof window !== "undefined" ? window : globalThis);
