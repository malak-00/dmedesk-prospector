/* Phone numbers the team found to be dead or wrong (sql/038), marked wherever a number can be tapped: Prospect,
   Claimed leads and Today. Call mode marks its own.
   - The number is crossed out and can't be tapped, with who flagged it and when. In a row, the lead's next working
     number takes its place.
   - "Not in service" follows the number to every other business listed with it. "Wrong number" stays with the one
     lead, because it may be the right number for someone else.
   - A flag can be taken back from the opened card: "It works".
   Nothing here changes a lead. The flags are asked for after a list is drawn. Loaded after dialtrack.js. */
(function (root) {
  "use strict";

  const digits = (v) => String(v == null ? "" : v).replace(/\D/g, "").slice(-10);
  const LABEL = { wrong: "Wrong number", disconnected: "Not in service" };

  // Flags, looked up by lead and number. of() answers for a lead: its own flag first, then "not in service" elsewhere.
  function book() {
    const own = new Map(); // "npi|number" -> flag
    const dead = new Map(); // number -> [flags], only "not in service"
    const drop = (npi, number) => {
      const n = digits(number);
      own.delete(`${npi}|${n}`);
      const rest = (dead.get(n) || []).filter((f) => String(f.npi) !== String(npi));
      if (rest.length) dead.set(n, rest); else dead.delete(n);
    };
    return {
      add(flag) {
        const n = digits(flag.number);
        if (n.length !== 10) return;
        drop(flag.npi, n);
        own.set(`${flag.npi}|${n}`, flag);
        if (flag.reason === "disconnected") dead.set(n, [...(dead.get(n) || []), flag]);
      },
      drop,
      of(npi, number) {
        const n = digits(number);
        const mine = own.get(`${npi}|${n}`);
        if (mine) return mine;
        const other = (dead.get(n) || [])[0];
        return other ? { ...other, elsewhere: true } : null;
      },
    };
  }

  // The first number on the lead that nobody has flagged. numbers: [{ label, number }]
  const working = (flags, npi, numbers) => numbers.find((x) => digits(x.number).length === 10 && !flags.of(npi, x.number)) || null;

  function describe(flag) {
    const at = Date.parse(flag.at);
    const day = Number.isFinite(at) ? new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
    const label = LABEL[flag.reason] || "Bad number";
    const who = [String(flag.by || "").split(/\s+/)[0], day].filter(Boolean).join(", ");
    return { label, who, title: `${label}. Flagged${flag.by ? ` by ${flag.by}` : ""}${day ? ` on ${day}` : ""}${flag.elsewhere ? ", on another business with this number" : ""}.` };
  }

  if (typeof document === "undefined") {
    if (typeof module !== "undefined" && module.exports) module.exports = { book, working, describe, digits };
    return;
  }

  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const PLACES = "#resultsBody, #claimedBody, #todayPanel";
  const FRESH_MS = 10 * 60000; // a teammate may flag a number while the list is open
  let flags = book();
  let asked = new Map(); // npi -> when it was last asked about
  const originals = new WeakMap(); // the marked element -> what was there before
  let timer = 0;

  // Every number on file for a lead, the one to try first in front.
  function numbersOf(npi) {
    const has = (l) => String(l.npi) === npi;
    const out = [];
    const c = (state.companies || []).find(has) || root.dmeToday?.prospect?.(npi) || root.dmeToday?.due?.(npi);
    if (c) {
      (c.decisionMakers || []).forEach((d) => out.push({ label: "Their direct line", number: d.phone }));
      out.push({ label: "Main line", number: c.phone });
    }
    const l = (state.claimedLeads || []).find(has) || root.dmeToday?.lead?.(npi);
    if (l) out.push({ label: "Their direct line", number: l.contactPhone }, { label: "Main line", number: l.companyPhone });
    return out.filter((x) => x.number);
  }

  // In a row: just enough to see why. The opened card also says who and when, and lets you take the flag back.
  function lineHtml(flag, { number = "", undo = false } = {}) {
    const d = describe(flag);
    return `<span class="bad-line" title="${esc(d.title)}">${number ? `<s>${esc(number)}</s>` : esc(d.label)}${undo && d.who ? ` · ${esc(d.who)}` : ""}</span>${undo
      ? `<button type="button" class="btn btn-ghost btn-small" data-number-works data-npi="${esc(flag.npi)}" data-number="${esc(digits(flag.number))}" title="Take the flag back for everyone">It works</button>` : ""}`;
  }

  function mark(link) {
    const npi = String(root.dmeDial?.npiFor(link) || "");
    const number = decodeURIComponent(link.getAttribute("href").slice(4));
    const flag = npi && flags.of(npi, number);
    if (!flag) return;
    const pill = link.closest(".phone-pill");
    const box = document.createElement("span");
    box.className = "bad-box";
    const next = working(flags, npi, numbersOf(npi));
    if (!pill) { // the Call button in an opened card, with its copy button
      const copy = link.nextElementSibling?.matches("[data-copy-phone]") ? link.nextElementSibling : null;
      originals.set(box, link.outerHTML + (copy ? copy.outerHTML : ""));
      const swap = (html) => html.replaceAll(esc(number), esc(next.number));
      box.innerHTML = next ? swap(link.outerHTML) + (copy ? swap(copy.outerHTML) : "") : '<span class="bad-line">No working number</span>';
      copy?.remove();
      link.replaceWith(box);
      return;
    }
    originals.set(box, pill.outerHTML);
    const inRow = pill.closest(".lead-row, .today-row");
    // The last call under the number already says it: once is enough.
    const said = inRow && inRow.querySelector(".last-call")?.textContent.startsWith(describe(flag).label);
    box.innerHTML = inRow && next
      ? `${phonePillHtml(next.number, `Call: ${next.label.toLowerCase()}`)}${lineHtml(flag, { number })}`
      : `<span class="phone-pill is-bad"><s>${esc(number)}</s></span>${said ? "" : lineHtml(flag, { undo: !inRow })}`;
    pill.replaceWith(box);
  }

  const links = () => [...document.querySelectorAll(PLACES)].flatMap((p) => [...p.querySelectorAll('a[href^="tel:"]')]);

  // Draw every number again from what is known now.
  function redraw() {
    document.querySelectorAll(".bad-box").forEach((box) => { if (originals.has(box)) box.outerHTML = originals.get(box); });
    links().forEach(mark);
  }

  async function askAbout() {
    if (!getSession()) return;
    const now = Date.now();
    const npis = [...new Set(links().map((a) => String(root.dmeDial?.npiFor(a) || "")))].filter((n) => /^\d{10}$/.test(n) && now - (asked.get(n) || 0) > FRESH_MS);
    if (!npis.length) return;
    npis.forEach((n) => asked.set(n, now));
    const mine = flags;
    await Promise.all(Array.from({ length: Math.ceil(npis.length / 100) }, (_, i) => npis.slice(i * 100, i * 100 + 100)).map(async (part) => {
      try {
        const res = await apiGet("leads/bad-numbers", { npis: part.join(","), numbers: [...new Set(part.flatMap((n) => numbersOf(n).map((x) => digits(x.number))))].join(",") });
        (res.flags || []).forEach((f) => mine.add(f));
      } catch (err) {
        part.forEach((n) => asked.delete(n)); // asked again with the next list
        console.log("[badnumbers] " + err.message);
      }
    }));
    if (mine === flags) redraw();
  }

  // Runs before the page is painted, so a number already known to be dead never shows as one to call.
  const watcher = new MutationObserver(() => {
    links().forEach(mark);
    clearTimeout(timer);
    timer = setTimeout(askAbout, 120);
  });
  document.querySelectorAll(PLACES).forEach((el) => watcher.observe(el, { childList: true, subtree: true }));

  document.addEventListener("click", async (e) => {
    const btn = e.target.closest && e.target.closest("[data-number-works]");
    if (!btn) return;
    e.stopPropagation();
    const { npi, number } = btn.dataset;
    btn.disabled = true;
    try {
      await apiPost("leads/bad-number/clear", { npi, number });
      flags.drop(npi, number);
      redraw();
      showToast("Flag taken back for the whole team");
    } catch (err) {
      btn.disabled = false;
      showToast(err.message, true);
    }
  }, true);

  const previousSignedOut = root.dmeHooks.onSignedOut;
  root.dmeHooks.onSignedOut = () => { previousSignedOut?.(); flags = book(); asked = new Map(); };

  root.dmeBad = {
    // Flagged or taken back just now, in call mode or from the "How did it go?" bar.
    set: (npi, number, reason) => { flags.add({ npi: String(npi), number, reason, by: getSession()?.displayName || "", at: new Date().toISOString() }); redraw(); },
    clear: (npi, number) => { flags.drop(String(npi), number); redraw(); },
  };
})(typeof window !== "undefined" ? window : globalThis);
