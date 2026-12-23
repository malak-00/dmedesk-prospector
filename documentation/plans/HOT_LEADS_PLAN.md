# Hot leads: good leads of people who left

**Status.** Live since 2026-12-23. No SQL file needed. Not yet checked in a browser.
**Author.** Caro (with Claude).

## Why

Rick Nelson's account was turned off on 2026-12-15 with 1,856 active leads. The app could already give all of them to one person or put them back in Prospect, but nobody would notice the good ones there: reps already hold hundreds of leads marked new.

## What reps get

A **Hot leads** page: businesses, best first, each with why it is hot. **Take it** moves the whole business to the rep, with its status, notes and history. The phone number shows once it is theirs.

## Rules

| Rule | Detail |
|---|---|
| Whose leads | Everyone whose account is turned off. The next person who leaves is included automatically |
| Never offered | Clients, contracts, meetings, callbacks to come, anyone interested or who said no, wrong numbers, a business another person also holds. Same rule as "someone leaves" in Admin (`leaverPlan`) |
| Hot | A location with a phone number, not revoked by Medicare, that Medicare paid $10,000 or more in the last year on record, or that bills for CGM, orthotics & prosthetics or lymphedema |
| Order | Medicare payments of the whole business, highest first |
| Limit | 10 taken businesses not contacted yet per rep (`HOT_CAP`). A phone tap, a logged call or a status change counts as contact |
| Too big | Over 150 locations: left for an admin (moved in one request) |

- **Two people at once:** the move is one conditional update ("only if it is still the leaver's"), so one person gets all of it and the other gets a message. `resolve_ownership_conflict` (sql/005) is not used here, because it would also move a lead somebody else had just claimed.
- **Record:** one `reassigned` event per lead, source `hot_leads`, and a line in the call log. If the events can't be written, the move is undone.
- **Claim date stays** the original one, as with every other change of owner.
- **Bidding is not a reason yet.** Medicare's product list for the round has not been read (see [`PRODUCT_FILTER_AND_BIDDING_PLAN.md`](PRODUCT_FILTER_AND_BIDDING_PLAN.md)).
- **Data use:** about 2 MB from the database each time the page is opened, before compression. It loads only when opened, and is kept for 5 minutes.

## First count (2026-12-23, read-only)

64 businesses with 848 leads, all Rick's; 51 never called. The first estimate of 77 did not leave out businesses where another location was disconnected or had said no, and counted likely bidding products.

## Code

`worker/src/lib/hotLeads.js`, `worker/src/repos/hotLeadsRepo.js`, `docs/hotleads.js`, `worker/test/hotLeads.test.js`. Routes: `GET /leads/hot`, `POST /leads/hot/take`.


