/* What an empty search says. "No leads matched" was shown for four different things, and reps ran the same search again:
   nothing matches, you have seen them all, the rest is held by teammates, or the business you looked up is claimed.
   why() decides which one it is and is tested on its own; html() draws it with the ways out as buttons.
   Numbers and suggestions come from the count that runs after every search (search/insights). Loaded before app.js. */
(function (root) {
  "use strict";

  const n = (v) => Number(v || 0).toLocaleString();

  // page: the empty results page { held, excludedAsSaidNo, excludedAsRevoked, unfinished }. lookup: one business was looked up.
  // insights: the count for the same filters; null while it is still running, false when it failed.
  // -> { title, body, again: offer to show seen leads once more, suggestions: [{ key, label, left, capped }] }
  function why({ page = {}, insights = null, lookup = false }) {
    if (page.unfinished) return { title: "Nothing new yet", body: "Everything read so far was already shown to you or claimed. Press Search more to keep looking.", again: false, suggestions: [] };
    if (lookup) {
      return (page.held || []).length
        ? { title: page.held.length === 1 ? "This one is already taken" : "These are already taken", body: "", again: false, suggestions: [] }
        : { title: "No business found", body: "Check the number or spelling. For a name, try just the first word.", again: false, suggestions: [] };
    }
    const ins = insights && !insights.lookup && !insights.empty ? insights : null;
    if (!ins) return { title: "No new leads here", body: insights === null ? "Checking why…" : "Try a wider area, fewer specialties, or remove a filter chip above.", again: false, suggestions: [] };
    const suggestions = ins.suggestions || [];
    if (ins.matched === 0) return { title: "Nothing matches these filters", body: suggestions.length ? "Take one off to see more:" : "Try a wider area or fewer filters.", again: false, suggestions };
    const seen = Number(ins.seenCount) || 0;
    const claimed = Math.max(0, (Number(ins.matched) || 0) - (Number(ins.unclaimed) || 0));
    const parts = [
      seen ? `${n(seen)} already shown to you` : "",
      claimed ? `${n(claimed)} claimed` : "",
      page.excludedAsSaidNo ? `${n(page.excludedAsSaidNo)} said no or aren't a fit` : "",
      page.excludedAsRevoked ? `${n(page.excludedAsRevoked)} revoked by Medicare` : "",
    ].filter(Boolean);
    return {
      title: seen ? "You've been through this whole search" : "No leads left in this search",
      body: `${n(ins.matched)}${ins.capped && ins.capped.matched ? "+" : ""} match${parts.length ? `: ${parts.join(", ")}` : ""}.`,
      again: seen > 0,
      suggestions,
    };
  }

  if (typeof document === "undefined") {
    if (typeof module !== "undefined" && module.exports) module.exports = { why };
    return;
  }

  const capital = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

  function heldHtml(held) {
    return (held || []).map((h) => {
      const who = h.disconnected ? "In Disconnected" : h.mine ? "You have this one" : h.by ? `${h.by} has this one` : "A teammate has another location of this business";
      const last = [h.disconnected ? h.by : capital(h.status), h.at ? rowDate(h.at) : ""].filter(Boolean).join(", ");
      return `<div class="held-row">
        <span class="lead-avatar row-avatar" aria-hidden="true">${escapeHtml(leadInitials(h.name))}</span>
        <span class="held-main"><strong>${escapeHtml(rowName(h.name))}</strong><small>${escapeHtml(rowPlace(h.city, h.state))}</small></span>
        <span class="held-who"><strong>${escapeHtml(who)}</strong>${last ? `<small>${escapeHtml(last)}</small>` : ""}</span>
        ${h.mine && !h.disconnected ? `<button type="button" class="btn btn-ghost btn-small" data-held-open="${escapeHtml(h.name)}">Open</button>` : ""}
      </div>`;
    }).join("");
  }

  // The table's only row when nothing was found.
  function html({ page, insights, lookup }) {
    const w = why({ page, insights, lookup });
    const buttons = w.suggestions.map((s) => `<button type="button" class="btn btn-ghost btn-small" data-relax="${escapeHtml(s.key)}">${escapeHtml(s.label)} <b>+${escapeHtml(formatCount(s.left, s.capped))}</b></button>`).join("")
      + (w.again ? '<button type="button" class="btn btn-ghost btn-small" data-show-again title="Starts this search from the top, with the leads you already saw">Show them again</button>' : "");
    return `<tr class="empty-row"><td colspan="6"><div class="empty-state empty-search">
      <div class="empty-title">${escapeHtml(w.title)}</div>
      ${w.body ? `<p class="empty-body">${escapeHtml(w.body)}</p>` : ""}
      ${buttons ? `<div class="empty-ways">${buttons}</div>` : ""}
      ${heldHtml(page.held)}
    </div></td></tr>`;
  }

  // Under the leads of a lookup that also found claimed ones.
  const alsoHeld = (held) => (held && held.length ? `<tr class="empty-row held-also"><td colspan="6"><div class="empty-search"><p class="empty-body">Also found, already taken:</p>${heldHtml(held)}</div></td></tr>` : "");

  root.dmeEmptySearch = { why, html, alsoHeld };
})(typeof window !== "undefined" ? window : globalThis);
