// Gets everyone onto the latest page without anyone losing work.
//
// A browser tab keeps running the page it loaded, and some people never press
// "Click to reload". So the page says which version it is (APP_BUILD in
// docs/app.js), but only on the two requests where a reload loses nothing:
// starting a Prospect search (the searched leads and filters are kept in the
// tab and come back after a reload) and signing in (nothing is on screen yet).
// A page from the live site older than MIN_APP_BUILD is answered on those two
// with "press F5" instead. Every other request (saving a note or a call log,
// claiming, refreshing a list) is never refused, so nothing typed is lost.
//
// Only requests from the live site are checked, so the spreadsheet workflow,
// scripts and local testing are never refused. Raise MIN_APP_BUILD here and
// APP_BUILD in docs/app.js together, frontend first, to bring everyone onto a
// new release at their next search.
export const MIN_APP_BUILD = 13;
export const LIVE_SITE_ORIGIN = "https://malak-00.github.io";

export const SEARCH_MESSAGE = "The app has been updated. Save anything you're typing, then press F5 to reload. Your leads and filters will still be there.";
export const LOGIN_MESSAGE = "The app has been updated. Press F5 to reload the page, then sign in.";

// The page's version as it sent it: a whole number, or 0 when it sent none (a page from before this check).
export function pageBuild(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

// The message for a page that has to reload first, or "" when it may carry on.
export function outdatedPageMessage({ origin, build, kind }) {
  if (String(origin || "").replace(/\/+$/, "").toLowerCase() !== LIVE_SITE_ORIGIN) return "";
  if (pageBuild(build) >= MIN_APP_BUILD) return "";
  return kind === "login" ? LOGIN_MESSAGE : SEARCH_MESSAGE;
}
