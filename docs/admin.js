/* The Admin page's frame, and small pieces Insights uses too. Loaded after app.js, before the pages themselves.
   - Sections: To review, Old leads, People, Settings (dmeAdmin.open("stale")). What each shows lives in app.js
     (the review queues), stale.js, and controls.js (people and settings).
   - The review queues: one queue at a time, and one item at a time with arrows, or the whole list for merging in bulk.
   - helpTip(text, name): the small "?" beside a title. The words it explains open under the title when it is pressed.
   - dmeLabelTable(root): names every table cell after its heading, for the stacked layout in a narrow card. */
(function () {
  "use strict";

  const SEG_KEY = "dmeProspectorAdminSeg";
  const PANELS = { queues: "adminQueuesPanel", stale: "stalePanel", people: "peoplePanel", settings: "controlsPanel" };
  const el = (id) => document.getElementById(id);

  /* ---------- the "?" beside a title ---------- */

  window.helpTip = (text, name) => `<button type="button" class="tip" aria-expanded="false" aria-label="About ${escapeHtml(name || "this")}" data-tip="${escapeHtml(text)}">?</button>`;

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".tip");
    if (!btn) return;
    e.preventDefault(); // inside a <summary>, only the help opens
    const title = btn.closest("h2, h3, h4") || btn;
    const head = title.closest(".results-toolbar") || title;
    const open = head.nextElementSibling && head.nextElementSibling.classList.contains("tip-text");
    if (open) head.nextElementSibling.remove();
    else head.insertAdjacentHTML("afterend", `<p class="tip-text">${escapeHtml(btn.dataset.tip)}</p>`);
    btn.setAttribute("aria-expanded", String(!open));
  });

  window.dmeLabelTable = (root) => {
    if (!root) return;
    root.querySelectorAll(".ins-table").forEach((t) => {
      const names = [...t.querySelectorAll("thead th")].map((th) => th.textContent.trim());
      t.querySelectorAll("tbody tr").forEach((row) => [...row.cells].forEach((cell, i) => { if (names[i] && cell.colSpan === 1) cell.dataset.label = names[i]; }));
    });
  };

  /* ---------- sections ---------- */

  let seg = "queues";
  try { const saved = localStorage.getItem(SEG_KEY); if (PANELS[saved]) seg = saved; else if (saved === "controls") seg = "settings"; } catch { /* the first section */ }

  function applySeg() {
    document.querySelectorAll("[data-admin-seg]").forEach((btn) => {
      const on = btn.dataset.adminSeg === seg;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", String(on));
    });
    Object.entries(PANELS).forEach(([key, id]) => { if (el(id)) el(id).hidden = key !== seg; });
    if (state.view !== "admin") return;
    if (seg === "stale") window.dmeHooks.onStaleShown?.();
    if (seg === "people" || seg === "settings") window.dmeHooks.onControlsShown?.();
  }

  // section: a section's key, or "health" for the App health row in Settings.
  function open(section) {
    if (section === "health") { window.dmeSettings?.open("health"); section = "settings"; }
    if (!PANELS[section]) return;
    seg = section;
    try { localStorage.setItem(SEG_KEY, seg); } catch { /* the choice just won't be remembered */ }
    applySeg();
  }
  window.dmeAdmin = { open };

  document.querySelectorAll("[data-admin-seg]").forEach((btn) => btn.addEventListener("click", () => open(btn.dataset.adminSeg)));
  const previousOnView = window.dmeHooks.onView;
  window.dmeHooks.onView = (view) => {
    previousOnView?.(view);
    if (view === "admin") applySeg();
  };
  applySeg();

  /* ---------- the review queues ---------- */

  const picks = [...document.querySelectorAll("[data-queue]")];
  let queue = "matchReviews";
  let chosen = false; // the admin picked a queue: from then on it never changes by itself

  const waiting = (key) => Number(el(`${key}Count`)?.textContent) || 0;

  function showQueue(key) {
    queue = key;
    picks.forEach((b) => {
      const on = b.dataset.queue === key;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", String(on));
      el(`queue-${b.dataset.queue}`).hidden = !on;
    });
  }

  function onCounts() {
    const total = picks.reduce((n, b) => n + waiting(b.dataset.queue), 0);
    const badge = el("reviewTotal");
    if (badge) { badge.textContent = total || ""; badge.hidden = !total; }
    if (chosen || waiting(queue)) return;
    const next = picks.find((b) => waiting(b.dataset.queue));
    if (next) showQueue(next.dataset.queue);
  }
  picks.forEach((b) => {
    b.addEventListener("click", () => { chosen = true; showQueue(b.dataset.queue); });
    new MutationObserver(onCounts).observe(el(`${b.dataset.queue}Count`), { childList: true, characterData: true, subtree: true });
  });
  if (picks.length) showQueue(queue);

  // One item at a time. app.js draws the whole list; this shows one card of it and moves along with the arrows.
  const keyOf = (card) => { const b = card.querySelector("[data-review-key], [data-group-id], [data-event-id]"); return b ? b.dataset.reviewKey || b.dataset.groupId || b.dataset.eventId : ""; };

  function pager(section) {
    const list = section.querySelector("[data-queue-list]");
    const host = section.querySelector(".queue-pager");
    const more = section.querySelector(".match-reviews-more");
    let at = 0;
    let key = "";
    let all = false;

    const paint = () => {
      const cards = [...list.children];
      const again = key ? cards.findIndex((c) => keyOf(c) === key) : -1; // the list was redrawn: stay on the same item
      at = Math.max(0, Math.min(again >= 0 ? again : at, cards.length - 1));
      key = cards[at] ? keyOf(cards[at]) : "";
      cards.forEach((c, i) => c.classList.toggle("is-now", i === at));
      section.classList.toggle("is-list", all);
      host.hidden = !cards.length && !all;
      const rest = more && !more.hidden;
      host.innerHTML = `${all ? "" : `<button type="button" class="pager-btn" data-pager="-1" aria-label="Previous"${at ? "" : " disabled"}></button>
        <span class="pager-at" aria-live="polite">${cards.length ? at + 1 : 0} of ${cards.length}${rest ? "+" : ""}</span>
        <button type="button" class="pager-btn is-next" data-pager="1" aria-label="Next"${at < cards.length - 1 || rest ? "" : " disabled"}></button>`}
        <button type="button" class="link-btn" data-pager="all" aria-pressed="${all}">${all ? "One at a time" : section.dataset.allLabel || "Show all"}</button>`;
    };

    host.addEventListener("click", (e) => {
      const act = e.target.closest("[data-pager]")?.dataset.pager;
      if (!act) return;
      if (act === "all") all = !all;
      else {
        const next = at + Number(act);
        if (next >= list.children.length) { at = next; key = ""; more.click(); return; } // the next lot; it is drawn when it arrives
        at = Math.max(0, next);
        key = keyOf(list.children[at]);
      }
      paint();
      host.querySelector(`[data-pager="${act}"]:not(:disabled)`)?.focus();
    });
    new MutationObserver(paint).observe(list, { childList: true });
    if (more) new MutationObserver(paint).observe(more, { attributes: true, attributeFilter: ["hidden"] });
    paint();
  }
  document.querySelectorAll(".queue-card:has(.queue-pager)").forEach(pager);
})();
