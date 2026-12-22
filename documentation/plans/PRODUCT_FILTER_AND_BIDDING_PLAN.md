# Product filter, bidding label and extra names and phones

**Status.** Phase 1 built 2026-12-22, not live: `sql/070` not run, nothing loaded, Worker and frontend not deployed. Phases 2 and 3 not started.
**Author.** Caro (with Claude).

## Goal

Reps can search for suppliers by what they bill Medicare for, and see which ones are affected by Medicare's next bidding round. Today a supplier's products only show after its card is opened.

## What the counts say

CMS's 2024 supplier-and-service file (440,670 rows), matched read-only to the app on 2026-12-22. "Open" leaves out claimed, disconnected and Medicare-revoked suppliers.

| Product | In the app | Open | Claimed | $10,000 or more a year |
|---|---|---|---|---|
| Orthotics and prosthetics (all L codes) | 4,898 | 4,325 | 475 | 3,404 |
| CGM | 3,000 | 2,705 | 251 | 906 |
| Lymphedema | 323 | 255 | 60 | 128 |
| *Bid:* CGM and insulin pumps | 3,002 | 2,706 | 252 | 907 |
| *Bid:* off-the-shelf upper-extremity braces | 1,904 | 1,615 | 226 | 733 |
| *Bid:* urological | 1,370 | 1,015 | 327 | 669 |
| *Bid:* ostomy | 1,095 | 835 | 244 | 465 |
| *Bid:* off-the-shelf back braces | 822 | 651 | 127 | 532 |
| *Bid:* off-the-shelf knee braces | 802 | 646 | 122 | 297 |

- 7,807 suppliers bill at least one of the team's three product lines.
- 6,212 bill at least one likely bid product: 5,359 open, 730 claimed. For **2,859** of them these products are half or more of their Medicare income.
- Brace codes were picked by "off-the-shelf" in CMS's own description. Ostomy and urological are code ranges, so those two are upper estimates.

## The bidding round (Round 2028)

| Fact | Source |
|---|---|
| Seven categories: CGMs and insulin pumps; urological; hydrophilic catheters; ostomy; off-the-shelf back, knee and upper-extremity braces. One nationwide area | CMS fact sheet, 2025-12-08 |
| Registration Dec 1, 2026 to Feb 1, 2027. Bids Jan 5 to Mar 10, 2027. Document review date Feb 8, 2027 | VGM and HME News, citing CMS |
| Contracts in effect Jan 1, 2028 | CMS timeline, read in search results only |
| Early estimate of contracts: about 10 CGM, 8 urological, 8 ostomy, 6 knee, 6 upper extremity, 4 back | CMS fact sheet. AOPA later reports 4 knee, 5 upper extremity, 3 back (search results only) |
| Lead items: A4239, A4296, A4385, A4352, L0651, L1852, L3916 | CMS product page, search results only |
| Suppliers without a contract are generally not paid for these items under Original Medicare. Exceptions include rentals already running, therapists' and physicians' own patients, and some cases where Medicare pays second | CMS pages, search results only |

CMS's bidding site returned "page not found" for every page tried on 2026-12-22, including in a browser, so its full code list has not been read. **The label is not built until someone has that list.**

## Phase 1: product filter

- **Rep sees:** a "Bills Medicare for" choice in Prospect: CGM, Orthotics & prosthetics, Lymphedema. Picking several finds suppliers with any of them. A small tag per product in the results and on claimed leads.
- **Meaning:** billed Original Medicare for it in 2024. CMS leaves out small numbers, so no tag never means "doesn't sell it".
- **Database, `sql/070`:** `supplier_products (npi, product, payment, share, data_year, refresh_run_id)`, one row per supplier and product, with a staging table and an apply function like `sql/066`: full replace, refused when the new list is under 80% of the current one. `provider_filter_sql` is redefined from `sql/066`'s version with one more clause, `exists (... product = any(...))`, and only known product names are accepted. RLS on, service role only. About 17,000 rows with phase 2 included, a few MB at most.
- **Loader, `scripts/nppes_ingest/supplier_products.py`:** finds the newest yearly file in CMS's catalog, pages it one request at a time (89 requests, about 8 minutes; CMS refuses faster reading), keeps only suppliers in `npi_records`. Dry run first. Once a year, when CMS publishes a new year.
- **One product list.** The codes stay as they are in `worker/src/lib/productMix.js` (`VERTICALS`). The loader keeps its own copy, and a test fails if the two differ, so the filter and the card never disagree.
- **Worker:** `searchFilters.js` (read, payload, advanced search, loosening), `searchProgressRepo.js` (bookmark only when used, so saved positions stay), `searchInsights.js` (filter hidden until the table has rows), a small read-only repo like `maListingsRepo.js`, `companyService.js`, `leadsRepo.js`.
- **Frontend:** `docs/index.html`, `docs/app.js`, `docs/whycall.js`, `docs/callbrief.js`.

As built, where it differs:

- The filter is its own "Products" menu above the results. It appears once `sql/070` is run and the data is loaded. It and "No Medicare billing on record" switch each other off.
- One tag per lead ("CGM · O&P"), the best paid product first, in Prospect and Claimed. The amount and share are on hover. The opened card and call brief already showed products and are unchanged.
- The database accepts any well-formed product name, so phase 2 needs no new migration; the Worker only sends the three known ones.
- Asking CMS only for the five columns needed makes each page about a tenth of the size; the whole read takes about 3 minutes, not 8.
- The shared code list is `scripts/tests/product_codes.json` (1,263 codes, sorted by the card's own rule). A test on each side checks it.
- An older year than the one loaded is refused too.

**To go live, in this order:** run `sql/070`; load with `--apply`; deploy the Worker; push the frontend; check in a browser.

## Phase 2: bidding label and filter

- **Needs first:** CMS's official code list for the seven categories, saved in the loader with its date.
- **Rep sees:** an amber "Medicare bidding" tag, a "Sells products in Medicare's bidding round" filter, and a line on the card and in the call brief: the categories, how much of their Medicare income they are, and the next date.
- **Wording:** "These products go to contract suppliers from Jan 1, 2028." Never "will lose" or "must bid": they may win a contract, sell through one, or fall under an exception. It concerns Original Medicare, not Medicare Advantage.
- **Order:** highest share of Medicare income first is possible later; not in this phase.
- **Database:** the same table with the bid categories as extra `product` values. No new migration if phase 1 allows them from the start.
- **Dates in one place** in the code, so the text can change when bidding closes and when CMS names the winners.
- **No alerts, no automatic changes to leads.**

## Phase 3: other names and phone numbers

A random sample of 120 equipment suppliers from eight states in the NPI registry: 43 list another business name, 24 a different phone with their mailing address, 61 a fax. None of the 120 lists an ordinary email.

- **Rep sees:** "Also known as" on the card, and the second phone as another number to try. Name search finds the other name too.
- **Source:** the monthly NPPES zip already used for the refresh; its Other Name file, and the mailing phone in the main file.
- **Clean first:** drop "NA", repeats of the legal name, and former names unless labeled as such.
- **Care:** grouping and claim rules are not changed. A shared second phone can belong to a billing company, so it must not group suppliers. Fax is left out unless reps ask for it.
- Gets its own short design before building, because name search and the monthly refresh are both touched.

## Checks before each phase goes live

1. Loader dry run; counts compared with the table above.
2. Unit tests: product mapping, the two lists match, filter, bookmark unchanged when unused, wording.
3. SQL tried on a local database, then reviewed and run manually by the user.
4. Search time for TX, FL and CA with the filter on.
5. Caro checks the filter, tags and card in a browser.

## Decisions

- Phase 1 first, alone: it does not depend on CMS's list.
- **Open:** should reps call affected suppliers first, or be warned about them? The label only states facts until the team decides.
- **Open:** a claimed-leads list of the 730 affected, for their owners?

## Sources

- <https://www.cms.gov/newsroom/fact-sheets/durable-medical-equipment-prosthetics-orthotics-supplies-competitive-bidding-program-updates>
- <https://www.vgm.com/services/government-relations/cms-announces-registration-and-bid-window-dates-for-round-2028-of-the-dmepos-competitive-bidding-program/>
- <https://www.hmenews.com/article/cms-opens-registration-for-next-round-of-competitive-bidding>
- CMS bidding site (not opening on 2026-12-22): <https://dmeposcompetitivebid.cms.gov/node/763> (products), <https://dmeposcompetitivebid.cms.gov/node/765> (timeline), <https://dmeposcompetitivebid.cms.gov/node/717> (exceptions)
