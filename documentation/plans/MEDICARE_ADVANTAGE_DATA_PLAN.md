# Medicare Advantage plan data

**Status.** Phase A live 2026-12-16 (`sql/065` run, Worker and frontend deployed). Phase B live 2026-12-17 (`sql/066` run, Worker and frontend deployed), loaded: Great Plains (245 suppliers), Johns Hopkins (121), Community Health Plan of Washington (409), Devoted Health (2,154), UPMC (368) and UnitedHealthcare (2,413, plan year 2026; look up again once its 2027 plans are published). Phase C not started.

## Goal

Reps want leads beyond regular Medicare billers, labeled, and Medicare Advantage (MA) suppliers above all.

## What the counts say

The app's providers come from the NPI registry, not from Medicare: about 63,000 active equipment suppliers (`332B...` as primary type). Regular Medicare billing is only known for the 10 to 15% CMS publishes figures for. The rest are already in the app, unlabeled.

600 equipment suppliers, 40 from each of 15 states, looked up in UnitedHealthcare's directory on 2026-12-16:

| | Of 600 | Rough scale on 63,000 |
|---|---|---|
| Listed by UnitedHealthcare | 34 (5.7%) | 3,600 |
| Confirmed in at least one of its MA networks | 25 (4.2%) | 2,600 (about 1,800 to 3,800) |
| Listed, with no regular Medicare billing on record | 8 (1.3%) | 800 |
| Listed and not claimed by anyone | 19 | 2,000 |
| No regular Medicare billing on record | 512 (85%) | 54,000 |

So an MA label mostly marks suppliers that also bill regular Medicare (26 of the 34). The large pool of other leads is the last row.

## Phase A: "No Medicare billing on record" (recommended first)

- **Rep sees:** a filter in Prospect, the opposite of "Active Medicare biller", and a grey label "No Medicare billing on record" on the card. The two filters switch each other off.
- **Wording:** never "doesn't take Medicare". CMS leaves out suppliers with few Medicare patients, so the supplier may bill a little, or MA, Medicaid or private insurance.
- **Database:** one more clause in `provider_filter_sql` (the sql/052 wrapper): `coalesce(e.total_claims, 0) = 0`. No new table, no new data, no extra storage.
- **Worker:** `noMedicareBilling` in `searchFilters.js` (read, `usesAdvancedSearch`, payload, relaxation), and in the bookmark fingerprint only when it is on, so existing bookmarks stay where they are.
- **Frontend:** checkbox, chip and label in `docs/index.html`, `docs/app.js`, `docs/whycall.js`.
- **Check first:** query time for a large state, since the filter matches most rows.

As built: `sql/065_no_medicare_billing_filter.sql`. The checkbox, and a grey "No Medicare billing" tag in Prospect rows, appear only once that file is run. Ticking it unticks "Active Medicare biller" and clears "Min Medicare claims", and the other way round. The lead card and call brief now say "No Medicare billing on record" for no figure and for zero claims. On a local database with 200,000 made-up providers a counted search took 0.3 seconds; on production 1.0 to 2.9 seconds (CA, TX, FL).

## Phase B: "Medicare Advantage" label and filter

- **Rep sees:** a label "Medicare Advantage: UnitedHealthcare" and a filter for it. More insurers are added to the label as their files are loaded.
- **Meaning:** listed in that insurer's MA network. It says nothing about how much they bill, and a missing label never means "not in network".
- **Database:** `ma_network_listings (npi, insurer, plan_year, networks_in_state, checked_at)`, one row per supplier and insurer; staging table and apply function like sql/063; a filter clause with `exists`. A few thousand rows, under 2 MB. RLS on, service role only.
- **Loader:** `scripts/nppes_ingest/ma_networks.py`, dry run first.
  - UnitedHealthcare cannot be listed by supplier type (only 23 records carry the type), so our NPIs are looked up. Several per request work when `identifier=` is repeated (tested with 2; a comma list returns nothing). At 25 per request that is about 2,500 requests, plus one or two per supplier found, spread over a few hours each quarter.
  - Great Plains, Curana, UPMC, Community Health Plan of Washington, Johns Hopkins and ElderServe publish files. Read on the PC, only matches are stored. UPMC's are about 670 MB and 1,050 MB.
  - Humana, Elevance/Anthem and Molina refuse automated requests. Not worked around.
- **Keep only the supplier's own state.** Listings can carry up to about 1,000 MA networks nationwide.
- **No alerts and no automatic changes to leads.**

As built:

- `sql/066_ma_network_listings.sql`, `scripts/nppes_ingest/ma_networks.py`, `worker/src/repos/maListingsRepo.js`. The table holds `plans_in_state` (the insurer's MA plans in the supplier's own state that list it) instead of networks: one plan can have several networks.
- A green "Medicare Advantage" tag in Prospect and Claimed, the insurer names on the card, in the call panel and in the call brief, and a filter that appears once an insurer is loaded. It can be combined with "No Medicare billing on record".
- **Which state a UnitedHealthcare plan covers:** from its name ("TX-26"); a plan covering 2,000 or more counties counts everywhere; otherwise its counties are looked up, one request each (several ids in one request return nothing).
- **Batches are checked first.** Suppliers are looked up one by one until two are found. Only if a batch of 25 holding both returns both are batches used, so a batch that quietly drops matches can't pass as "not listed".
- The run can be stopped and carried on for 14 days. A trial (`--limit`) can never be loaded. A full run needs `--terms-checked`, which is stored on the run.
- **Batches turned out not to work** for UnitedHealthcare: one missed a known supplier, so all 62,972 were looked up one by one.
- **Insurers that post FHIR bundles** (source `fhir`): Johns Hopkins and Community Health Plan of Washington. The practitioner files are not needed.
- **Devoted Health** (source `fhir-api`): its public directory can list equipment suppliers by type, about 40 requests in 5 minutes.
- **Others, checked 2026-12-22:** Cigna is open but has no search by NPI or type. Kaiser is open, no equipment suppliers found by type. Blue KC refuses (403). HAP allows a few requests a minute without registration. Curana's file lists are empty for now. UPMC (H5533, H3907, H4279; about 1.9 GB) fits the `file` source and is loaded; it lists providers nationwide, and all matches were kept. ElderServe: no terms found, and its address is not linked from its own site.
- **Great Plains, dry run on the real file:** 1,100 facilities, 246 of ours, 245 in their own state. That is every kind of provider in the app, not only the 105 equipment suppliers.

**Terms.** Read by Caro: UnitedHealthcare 2026-12-17, Johns Hopkins, Community Health Plan of Washington, Devoted Health and UPMC 2026-12-22. Before that: UnitedHealthcare's API terms page refused automated reading, so it is not known whether looking up our whole list and storing the result is allowed. A person has to open <https://www.uhc.com/legal/interoperability-apis> in a browser and check use, bulk lookup and storage. Same check for each other insurer.

## Phase C: biggest MA insurers per county

CMS State/County/Contract enrollment, monthly, 2.5 MB zip, about 49,000 rows with a usable count. Adds a line to a card ("Top plans here: ..."); it adds no leads. Contract names need grouping under the parent insurer.

Chosen by Caro on 2026-12-23. Design:

- **Rep sees:** a line on the opened card, for example "Biggest Medicare Advantage insurers in this county", with up to three insurers and each one's share of the county's Medicare Advantage members. It describes the area, not the supplier: it never says the supplier is in or out of a network.
- **Files needed (public, none downloaded yet):** CMS county enrollment, December 2026 (2.5 MB zip); CMS Medicare Advantage plan directory (which contract belongs to which parent insurer); Census ZIP-area-to-county list (6.8 MB text), because the app has ZIP codes but no counties.
- **A ZIP in several counties** uses the county holding most of its land area; the line names the county, so a rep can tell.
- **Small counts:** CMS hides 10 or fewer members, so shares are approximate and hidden rows are not guessed.
- **Database:** one row per county and insurer (top insurers only) and one per ZIP, loaded by a new script. Needs a new SQL file, run by hand.

## Order

1. Phase A.
2. Someone reads the UnitedHealthcare terms. If they allow it, Phase B with UnitedHealthcare, then the file-based insurers in the states that matter.
3. Phase C.

Before any of it: check Supabase egress and database size. `sql/064` (a separate change, in progress) is estimated to add 18 MB. Take the next free `sql/` number when building.

## Open questions

- ~~Should Phase A also leave out suppliers with no phone, or stay a plain filter?~~ Plain filter; "Phone number" can be ticked with it.
- Is UnitedHealthcare alone enough to start Phase B? Great Plains can be loaded without waiting for UnitedHealthcare's terms, but it only covers a few northern plains states.

## Test: one insurer's network file

For plan year 2027 CMS has MA plans post provider files (JSON, keyed by NPI) at public addresses for Medicare Plan Finder. CMS's guide does not say whether equipment suppliers belong in them, so one file was checked: Great Plains Medicare Advantage, contract H7511, `H7511_MAPROVIDERS.json`, 8.5 MB, linked from <https://greatplainsmedicareadvantage.com/json/>.

| | |
|---|---|
| Providers in the file | 10,803 records (9,364 different NPIs) |
| NPIs with an equipment or prosthetics type (`332B...`, `335E...`) | 110 |
| Of those, in `npi_records` | 105 |
| All facility NPIs in `npi_records`, any listed type | 247 of 1,100 |
| Of those 247, claimed leads | 5 |

Equipment suppliers are listed and match on NPI. The 110 are mostly in NE, SD, IA, MN and ND. One small insurer does not prove that others list theirs.

## Test: the large insurers

Checked 2026-12-16 with ordinary requests (no sign-in, no browser imitation). A refusal was not worked around.

| Insurer | Result |
|---|---|
| UnitedHealthcare | Open directory service, searchable by NPI: `https://flex.optum.com/fhirpublic/R4`. 1,113 of its 1,395 plans are MA, with contract and plan ids; the examples seen are for plan year 2026 |
| Humana (`fhir.humana.com/api`), Elevance/Anthem, Molina | Refused (403) |
| Aetna | No file address found on its provider directory page |
| UPMC (H5533, H3907) | Open; 8 files each, about 670 MB and 1,050 MB |
| Community Health Plan of Washington (H5826) | Open; 7 files, about 340 MB |
| Curana (H9917, H4172, H6345, H1372) | Open; 33 to 72 MB each |
| Johns Hopkins (H1225), ElderServe (H6776) | Open; 16 and 106 small files |
| BlueCross BlueShield of Tennessee, Jefferson | Certificate not accepted from this PC |
| Baylor Scott & White (H8142) | Address no longer exists |

Addresses came from two public GitHub projects, `jcai-prog/medicare4me` (`networks/seeds.json`) and `kkarthikeyank/MApalnE2E`. Only index files and file sizes were read.

**UnitedHealthcare match.** Samples from TX, CA, FL, NY and IL, 12 per state:

| Sample | Listed |
|---|---|
| Equipment suppliers in `npi_records`, first draw | 5 of 60 (MA networks not checked) |
| Equipment suppliers, second draw | 4 of 60, all 4 in MA networks |
| Active claimed leads | 4 of 60, all 4 in MA networks |

About 7% (13 of 180; small samples). Three of the four claimed matches carry about 500 MA networks and one about 700, so those are national listings; a plan list would have to be cut to the supplier's state to mean anything.

**Conclusion.** On a card, a "listed with" line would be empty for more than 9 leads in 10. As a filter it is useful, because only the matches are shown: see Phase B.

## Limits

- Only ever show "listed in network", never "not in network": pharmacy records are left out of these files, and some insurers run equipment through a middleman (UnitedHealthcare and Synapse Health in FL and MS).
- No public list of the insurers' file addresses was found; they have to be collected one insurer at a time. CMS allows 300 MB per file and 10,000 files per contract.
- `facilityType` can list several types per provider, and 142 of our 247 matches carry no equipment type. Match on NPI, not on type.

Not useful: Transparency in Coverage files (appear not to cover MA), MA encounter data (restricted), HSD tables (not public), plan benefit files (field names not confirmed).

## Sources

- [CMS directory Q&A, September 2026](https://www.cms.gov/files/document/mpf-provider-directory-implementation-office-hours-qa-09162026-final-pdf.pdf)
- [CMS technical guide, August 2026 (zip)](https://www.cms.gov/files/zip/mpf-ma-provider-directory-technical-guide-08142026-final-zip.zip)
- [County enrollment, December 2026 (zip)](https://www.cms.gov/files/zip/ma-enrollment-state-county-contract-december-2026-full-version.zip)
- [Plan benefits 2027 (zip)](https://www.cms.gov/files/zip/pbp-benefits-2027.zip)
- [UnitedHealthcare and Synapse Health](https://www.uhcprovider.com/en/resource-library/news/2026/fl-ms-synapse-dme-orders.html)
