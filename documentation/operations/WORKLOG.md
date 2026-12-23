# DME Desk Prospector Worklog

## 2026-12-23: Rick Nelson's leads that aren't hot are back in Prospect

**Objective.** Let any rep find and claim the leads Rick Nelson left that are not on the Hot leads page.

**Actions Completed.**
- 444 leads of 116 businesses returned with `release_claimed_leads` (sql/013), whole businesses only, chosen by the "someone leaves" rule (`leaverPlan`) minus the businesses on Hot leads. All were still "new", with no meeting or callback. Caro approved the exact list and command.
- Insurers by county (Medicare Advantage phase C) chosen and designed, not built: [`MEDICARE_ADVANTAGE_DATA_PLAN.md`](../plans/MEDICARE_ADVANTAGE_DATA_PLAN.md).

**Database / System Result.** 444 released, 0 not found, every row kept with no owner. Two `released` events per lead, as with the admin button (the second one, source `admin_leaver`, says why). Still under Rick: 848 hot leads (64 businesses) and 564 that stay by rule. No code or deploy.

**Safety Status.** Recoverable: the 444 rows as they were are in `scripts/out/rick-returned-leads-backup-2026-12-23.json` on Caro's computer (not in git). 9 of them have revoked Medicare billing.

**Correction.** The Hot leads count (64, first estimated at 77) is not lower because of businesses shared with another rep; Rick has none. It is lower because another location of the same business had a result such as disconnected or not interested, and because likely bidding products were not counted.

## 2026-12-23: Michael Jackson day round 5: the team dancing with him, Ben and Kaity alone for their parts, a nicer card for Kaity, their pop-ups after the concert, and ?mj=status

### Objective

Caro's fifth round, before the 8:50 PM concert:
- Use her new pictures of six of the team dancing in their MJ outfits, so they dance with him in the finale.
- In the dedications, only Ben (then only Kaity) on stage, in her new pictures of them.
- Make Kaity's card better.
- Ben's and Kaity's pop-ups only after the concert, not now.
- Jasmine gets no pop-ups.

### Actions Completed

- **Pictures** (`docs/mj/`, cut from Caro's white-background sheets with sharp, checked by eye; 4 poses each, about 15 to 25 KB a pose):
  - `dance-<id>-1..4.webp` for `curly` (Thriller jacket), `ben` (Bad jacket), `hijab` (Smooth Criminal suit), `cap` (gold military jacket), `blue` (Beat It jacket), `kaity` (red military jacket).
  - `stage-ben-1..4.webp` (crown and the 22 cake, blowing out the candles, cheering, dancing) and `stage-kaity-1..4.webp` (waving, hugging a "Thank you!" card, blowing a kiss, walking off with a suitcase).
- **The finale** (`docs/mj.js`):
  - Two of the team dance on either side of him in each of the first three acts: Thriller with `curly` and Ben, Billie Jean with `hijab` and `cap`, Black or White with `blue` and Kaity. Act 4 keeps the pharaoh Caro.
  - The dedications have only them on stage: Ben's four pictures, a second each (balloons and the Happy Birthday tune as before), then Kaity's, ending on her walking off with her suitcase (hearts falling as before). Him, Caro and the separate cake are no longer on stage for these.
- **Kaity's card:**
  - Pink and gold, with flowers in the corners and a script title, "Last day, best day".
  - Kaity herself on it, waving, hugging her card and blowing a kiss, with hearts floating up.
  - The signatures are in different colours and tilts, as if each person signed. "Sign the card" writes the agent's name in, with a heart.
  - "Wave goodbye": she picks up her suitcase and walks off the card, then the card waves and goes.
- **Ben's and Kaity's pop-ups after the concert:**
  - Before the concert, no more birthday cake or Kaity's card. The first pop-up is still the team picture; the 5% they had goes to the dress-code check and the dance-off (outfit 5%, dance-off 7%).
  - After the concert, 4 seconds after the agent closes the ticket (or 30 seconds after a page opens once the concert is over there):
    - Ben's cake, with Caro's shout-out 9 seconds later;
    - then Kaity's card, once Ben's is closed.
  - Each comes once per computer, under new keys (`dmeMjBenAfter`, `dmeMjKaityAfter`, `dmeMjShoutAfter`), because the old ones are already "seen" on computers that had them this afternoon. On a call, while typing or dialing, they wait and try again a minute later.
- **Jasmine:**
  - The prank can't be seen from the server: the Worker doesn't record which version a page runs or its settings. So there are two fixes.
  - The day is now judged by Cairo's calendar, not the computer's own date, so a computer set to another time zone still gets it.
  - `?mj=status` shows on any computer what's holding the pop-ups back: app version, the computer's time and Cairo time, whether it's the day, past 3:30 PM, switched off in Caro's menu (the switch is swamp week's, so switching off the Shrek memes yesterday also switches off today's), signed in, call mode, concert already seen. If they're switched off, a "Switch them on" button turns them back on.
- **Release:** `APP_BUILD` 14 in `docs/app.js`, `app.js?v=115` and `mj.js?v=8` in `docs/index.html`, and `MIN_APP_BUILD` 14 in `worker/src/lib/appBuild.js` (deployed after the frontend), so open pages reload into this version at their next search or sign-in.
- **Checks:**
  - `mj.js` in jsdom: 367 checks, all passing, run twice. Covered: the team dancers in each act (and none in Act 4), the solo dedications, Kaity's card (her pictures, the hearts, signing, walking off, closing), no birthday or card before the concert, after the ticket and after a reload (once each, the shout-out, waiting on a call, computers that had them this afternoon), and `?mj=status` (switched off and switched back on, another day, all clear).
  - The swamp check: all passing.
  - Worker tests (`node --test` in `worker/`): 598 passing.
- **Deploy:**
  - Frontend pushed as f0aba8d. The live site served `app.js?v=115` (APP_BUILD 14) and `mj.js?v=8` within about a minute, and the new pictures answered 200.
  - Then Worker version 10610aeb-e958-49f3-af43-1581eabbf298, with `MIN_APP_BUILD` 14, deployed from main (Hot leads included).
  - Checked with curl from the live site's Origin: health 200; a build-13 sign-in gets 409 "Press F5"; a build-14 sign-in with a made-up account gets 401 "Wrong username or password"; a search without sign-in gets 401.

### Database / System Result

- No database, schema or Supabase change. No Worker logic change beyond `MIN_APP_BUILD`.
- New `localStorage` keys on agents' computers (harmless, unused after today): `dmeMjBenAfter`, `dmeMjKaityAfter`, `dmeMjShoutAfter`.

### Safety Status

- Nothing is sent anywhere. `?mj=status` only reads this computer's own settings and shows them; its one button does what Caro's menu switch does.
- The pop-ups after the concert follow the same rules as the others (not on a call, while typing or within 5 minutes of dialing; Escape and Caro's switch stop them).
- Not checked in a browser: Caro to try the preview links.
- All of it stops working at the end of 23 December (Cairo), with the rest of `docs/mj.js`.

## 2026-12-23: Michael Jackson day round 4: the MJ team picture on Home, the team in the bow, Ben's 22 cake, Ben and Kaity on stage, and four new surprises

### Objective

Caro's fourth round, before the 8:50 PM concert:
- Show the MJ team picture in place of the usual team picture on the Home card until midnight.
- Use her pictures of six of the team bowing in the finale's bow.
- Use her picture of Ben's 22 cake instead of the drawn one.
- Michael now and then dropping in to dance for a few seconds, with no meme.
- A zombie window, a dance-off and sequin rain.

### Actions Completed

- **Pictures** (`docs/mj/`, cut with sharp and checked by eye):
  - `bow-<id>-1..4.webp` for six of the team (`hijab`, `curly`, `kaity`, `cap`, `ben`, `blue`): the same four poses as his and Caro's bow pictures, 340 px tall, about 15 KB each.
  - `cake.webp` (Ben's 22 cake, its flames and their glow taken out, the wicks kept) and `cake-flames.webp` (only the six flames). The page shows the cake with the flames picture on top six times, each copy clipped to one flame, so each candle can go out on its own.
- **The team picture on Home and Today** (`docs/mj.js`): all day on the 23rd, a style swaps the picture in the Home card and the Today card for `mj/team.jpg` (as swamp week did with the ogres). A timer takes the style away at midnight on a page left open. It shows even if the memes are switched off, because it's only the picture.
- **The finale:**
  - The bow: him and Caro in the middle, with three of the team on each side (in order: hijab, curly, Kaity, him, Caro, Ben, flat cap, blue bow). All eight bow together, sized to fit the screen's width.
  - The dedications: Ben is on stage, bowing, beside him, the cake and Caro. Kaity is on stage for hers.
  - The cake on stage is the 22 cake, lit.
- **Ben's cake pop-up:** the 22 cake. "Blow out the candles" puts the six candles out one by one as he moonwalks past, each with a puff of smoke. The text says he's 22.
- **New surprises:**
  - **Drop-in** (an extra, 12%): he appears at the bottom of the screen in one of his outfits, dances for 7 seconds and spins away. No window, no meme.
  - **Sequin rain** (an extra, 6%): silver and gold sequins fall and turn for 8 seconds, with chimes.
  - **Zombie window:** a song pop-up closed with one of its buttons sometimes comes back 0.9 s later as a zombie. It's green, sways, groans and says "You closed me. I came back." The chance is 40% for Thriller and 6% for the other songs; closing with the X never triggers it. "Rest in peace" sinks it; "Dance with it" makes it dance faster first.
  - **Dance-off** (7% of pop-ups): two of him in different outfits, side by side. The agent picks the winner: the winner gets "WINNER" and applause, the other moonwalks off. "Rematch" starts another.
  - The extras are now: peek 19%, lean 13%, disco 10%, fedora 7%, glove 7%, floor 5%, spotlight 6%, loafers 7%, aviators 6%, drop-in 12%, sequins 6%, nothing 2%.
- **Previews:** `?mj=cameo`, `sequins`, `zombie`, `danceoff`.
- **Release:** `APP_BUILD` 13 in `docs/app.js`, `app.js?v=114` (Hot leads had taken 113) and `mj.js?v=7` in `docs/index.html`, and `MIN_APP_BUILD` 13 in `worker/src/lib/appBuild.js` (deployed after the frontend), so open pages reload into this version at their next search or sign-in.
- **Checks:**
  - `mj.js` in jsdom: 352 checks, all passing, run twice. Covered:
    - the team-picture style and its midnight timer;
    - the bow's eight in order;
    - Ben and Kaity on stage;
    - the cake's six flames going out with smoke;
    - each new surprise and its timing;
    - the zombie odds, including the X;
    - the new extras odds and the dance-off's place in the pop-up odds.
  - The swamp check: 155, all passing.
  - Worker tests (`node --test` in `worker/`, with Hot leads from main): 598 passing.
- **Deploy:**
  - Frontend pushed as 7c104b1, on top of Hot leads (1ec3d9c). The live site served `app.js?v=114` (APP_BUILD 13) and `mj.js?v=7` within about a minute, and the new files in `docs/mj/` answered 200.
  - Then Worker version f7022f07-ab83-4766-adb1-ab775cdac0e3, with `MIN_APP_BUILD` 13. It was deployed from main, so it keeps Hot leads (the Worker before it was the Hot leads deploy, f62f1035).
  - Checked with curl from the live site's Origin: health 200; a build-12 sign-in gets 409 "Press F5"; a build-13 sign-in with a made-up account gets 401 "Wrong username or password"; a search without sign-in gets 401.

### Database / System Result

- No database, schema or Supabase change. No Worker logic change beyond `MIN_APP_BUILD`.
- No new `localStorage` keys.

### Safety Status

- Nothing is sent anywhere. The new pop-ups and extras follow the same rules as the others: none while call mode is open, in a hidden tab, while typing or within 5 minutes of a phone number being clicked, and none after the finale. Escape and Caro's switch stop everything. The zombie never comes back during the concert, after it, or when switched off.
- The team picture swap is CSS only and ends at midnight; the files in `docs/superhome.js` and `docs/today.js` are unchanged.
- Not checked in a browser: Caro to try the preview links.
- All of it stops working at the end of 23 December, with the rest of `docs/mj.js`.

## 2026-12-23: Hot leads: reps can take over good leads of people who left

**Objective.** Put Rick Nelson's good leads back to work, and those of anyone who leaves later.

**Actions Completed.**
- A Hot leads page lists the businesses, best first, with the reason. "Take it" moves one whole business to the rep, with notes and history. At most 10 not contacted yet per rep. Rules: [`HOT_LEADS_PLAN.md`](../plans/HOT_LEADS_PLAN.md).
- `worker/src/lib/hotLeads.js`, `worker/src/repos/hotLeadsRepo.js`, `docs/hotleads.js`; two routes; a few helpers in `adminRepo.js` are now exported.

**Checks.** Worker tests 598 of 598 (11 new, including two people taking the same business). The page was run in jsdom. The real list was built read-only: 64 businesses, 848 leads, 28 database requests, 3.8 s.

**Database / System Result.** No SQL. Worker deployed 2026-12-23: version `f62f1035-cb1e-4b3a-b60b-b33bd0d8ccca` (before it `3eea4cee-07bf-4ce1-b842-6b49df500ccf`), then the frontend pushed (`app.js` v113, `hotleads.js` v1). `APP_BUILD` unchanged. No lead moved by the release.

**Safety Status.** Safe. Ownership changes only when a rep presses Take it, only for turned-off accounts, and every move is recorded.

**Still to do.** A look in the signed-in app.

## 2026-12-23: Michael Jackson day round 3: Ben's birthday and Kaity's last day, Caro's hee hee recording, a disco tune, his things as pop-ups and extras, and the finale's dimming fixed

### Objective

Caro's third round, before the 8:50 PM concert:
- Today is Ben's birthday and Kaity's last day: pop-ups for both, a shout-out from Caro, and both in the concert finale.
- The finale looked dimmed all through, and the act's name and number sat in the middle of the stage.
- Play a song while the disco ball is down.
- Use her recording `hehee.mp3` for the "hee hee", a little quieter.
- Use her new pictures (mic, loafers with white socks, aviators, armband, belt, spotlight, record), and more variety in the pop-ups.

### Actions Completed

- **The finale's dimming** (`docs/mj.js`):
  - Cause: the effects' tinted skies (`.mj-sky`, a full-screen layer with `mix-blend-mode: multiply`: Thriller's night, the disco break's purple, the encore's winter blue) were raised above the stage for the concert, so each act's tint covered the whole stage, crowd included.
  - Now `.mj-sky` is hidden during the concert (the moon, bats, disco ball, spots and snow still show), and the arena's background is a little lighter.
- **The act label:** the pill under the LED wall (`.mj-banner`) is hidden; the act ("Act 1" to "Act 4", "Encore", "Special dedication", "Thank you, Cairo") is a small line on the LED wall above its title. Long titles get a smaller size on the wall.
- **Ben and Kaity:**
  - Pop-ups: Ben's birthday cake (five candles, him dancing beside it; "Blow out the candles" makes him moonwalk past it and the flames go out one by one, then confetti; "Happy birthday, Ben!" plays the Happy Birthday tune, which is public domain). Kaity's leaving card, signed by Caro, him and the GGO team; "Sign the card" adds the agent's name, "Wave goodbye" waves the window off.
  - On each computer the first pop-ups are now the team picture, then Ben's cake, then Kaity's card (each remembered once it has shown: `dmeMjBen`, `dmeMjKaity`). 9 seconds after Ben's cake, Caro's bubble says happy birthday to Ben and thank you to Kaity, once (`dmeMjShout`). After that, 5% of pop-ups are the cake or the card again.
  - The finale: two dedications between the encore and the bow. "HAPPY BIRTHDAY, BEN!" on the LED wall (12 s: a cake between him and Caro dancing, balloons going up, the Happy Birthday tune, party horns), then "THANK YOU, KAITY!" (8 s: the two of them dancing slowly, hearts falling, a soft original tune). The credits say "Birthday boy: Ben (happy birthday!)" and "Last day, best day: Kaity (we'll miss you)". The show is now 20 seconds longer (about 2 min 27 s with the credits).
- **Caro's hee hee recording:** `docs/mj/hehee.mp3`, her file as she sent it (154,284 bytes). It's fetched and decoded once, when the first sound plays, and played at 0.55 of its volume. Until it has loaded, or if it can't be, the synthesised hee hee plays instead.
- **The disco tune:** while the disco ball is down (12 s), an original disco groove plays (four on the floor, an octave bass, claps, string stabs, a riff), on a gain of its own that goes silent when the ball goes up. Not during the concert, which has its own music.
- **His things** (`docs/mj/`, cut out of their backgrounds with sharp and checked by eye; each under 20 KB): `mic.webp`, `loafers.webp`, `shades.webp`, `armband.webp`, `belt.webp`, `spotlight.webp` (kept on black, shown with `mix-blend-mode: screen`), `vinyl.webp` (cut round), and `glove.webp`.
  - Song pop-ups: 15% show his record spinning (the song's name on the label) instead of a meme, with a record scratch when closed. A button that doesn't moonwalk the window away sometimes drops the mic instead ("MIC DROP", a thud and feedback).
  - A dress-code check pop-up (5%): tick the glove, fedora, aviators, armband, belt, loafers and mic, and it says how Michael you are ("You are 4/7 Michael").
  - New extras: a spotlight that follows the mouse for 10 s with the rest of the screen dimmed ("<name>, you're in the spotlight."), his loafers moonwalking along the bottom of the screen, and his aviators dropping in ("DEAL WITH IT"). The extras are now: peek 24%, lean 16%, disco 12%, fedora 9%, glove 8%, floor 6%, spotlight 7%, loafers 9%, aviators 7%, nothing 2%.
- **Previews:** `?mj=birthday`, `kaity`, `shout`, `outfit`, `vinyl`, `micdrop`, `spot`, `shoes`, `shades`, and `ben` (the finale from the dedications). `?mj=pop-<song>` always shows the song's meme (never the record).
- **Release:** `APP_BUILD` 12 in `docs/app.js`, `app.js?v=112` and `mj.js?v=6` in `docs/index.html`, and `MIN_APP_BUILD` 12 in `worker/src/lib/appBuild.js` (deployed after the frontend), so open pages reload into this version at their next search or sign-in.
- **Checks:**
  - `mj.js` in jsdom: 323 checks, all passing, run twice. Covered: the finale's CSS (no sky, no pill), "Act 1" on the wall, the dedications (wall, cake, dancers, balloons, hearts, the tune's notes), the new timings (bow, credits, curtains, ticket, the music to 146 s), the credits, the first pop-ups and the shout-out, each new pop-up and extra, the record and the mic drop, the recording (fetched once, decoded, played at 0.55, the synth meanwhile), and the disco tune and its stop.
  - The swamp check: all passing.
  - Worker tests (`node --test` in `worker/`): 587 passing.
- **Deploy:**
  - Frontend pushed as 12627af. The live site served `app.js?v=112` and `mj.js?v=6` within about a minute, and every new file in `docs/mj/` answered 200.
  - Then Worker version 3eea4cee-07bf-4ce1-b842-6b49df500ccf, with `MIN_APP_BUILD` 12.
  - Checked with curl from the live site's Origin: health 200; a build-11 sign-in gets 409 "Press F5"; a build-12 sign-in with a made-up account gets 401 "Wrong username or password"; a search without sign-in gets 401.

### Database / System Result

- No database, schema or Supabase change. No Worker logic change beyond `MIN_APP_BUILD`.
- New `localStorage` keys on agents' computers (harmless, unused after today): `dmeMjBen`, `dmeMjKaity`, `dmeMjShout`.

### Safety Status

- Nothing is sent anywhere. The new pop-ups and extras follow the same rules as the others: none while call mode is open, in a hidden tab, while typing or within 5 minutes of a phone number being clicked, and none after the finale. Sounds still wait 10 minutes after a phone number is clicked. Escape and Caro's switch stop everything.
- The concert's music and the disco tune are original; the Happy Birthday tune is public domain; the only recording is Caro's own hee hee file.
- Not checked in a browser: Caro to try the preview links.
- All of it stops working at the end of 23 December, with the rest of `docs/mj.js`.

## 2026-12-23: Michael Jackson day: backrooms peekaboo, hee hee sounds, varied pop-ups, Billie Jean floor fix, pharaoh Caro dancing, GGO, and a new concert with a bow and credits

### Objective

Caro's second round of additions on the day, before the 8:50 PM concert:
- The backrooms MJ picture as a meme, with him cut out for peekaboo.
- Fix the Billie Jean floor, which didn't show.
- Use her glove picture as the cursor and her fedora picture.
- Write GGO instead of DME Desk.
- A "hee hee" sound whenever his memes appear.
- The pharaoh Caro dancing beside him.
- A better concert: a stage and arena instead of the app behind it, a better crowd, everything centred, a bow (him and Caro) and credits at the end.
- Song pop-ups with sound effects, different each time.
- Later in the afternoon:
  - a "You want to start something, don't you?" meme for Wanna Be Startin' Somethin';
  - him inside a mirror for Man in the Mirror;
  - the team picture shown from now on, not only at the end.

### Actions Completed

- **Pictures** (`docs/mj/`, cut and converted with sharp from Caro's files; every cut-out checked by eye):
  - `meme-backrooms.jpg` and `backrooms-guy.webp`, him cut out of the backrooms picture.
  - `glove-cursor.png`: 40×39 px, hotspot at the fingertip.
  - `fedora.webp`.
  - `caro-dance-1..6.webp`: the pharaoh Caro's six poses from her sheet.
  - `mj-bow-1..4.webp` and `caro-bow-1..4.webp`: their bow sheets.
  - `meme-startin.jpg`: the pointing picture with the meme caption.
  - `meme-mirror.jpg`: his face inside an oval gold mirror.
- **Billie Jean floor:**
  - Cause: the tiles were pale pastels and white, so they couldn't be seen on the app's white background. The gag also comes once per computer during its 35-minute slot, which had passed.
  - Now the tiles are bright pink, yellow, blue, green, orange or purple with a strong glow, over a faint grid, and a toast says what's happening.
  - "Light it up" on a Billie Jean pop-up starts the floor for 30 seconds, and the floor is also one of the extras.
- **Peekaboo and other extras:**
  - The backrooms guy peeks in from the left, right or bottom edge, or upside down from the top, says "Hee hee!" or "Peekaboo!", and goes (about 4 seconds).
  - "Noclip out" on the backrooms meme makes him peek in afterwards.
  - The fedora flies across the screen, spinning.
  - The extras every 70 to 140 seconds are now: peek 32%, lean 22%, disco 14%, fedora 12%, glove 10%, floor 6%, nothing 4%. During Smooth Criminal he still leans in about every minute.
- **Glove and fedora:** one glove mode uses her glove picture as the cursor (the drawing if it can't load). The Quarantine fedora by the agent's name is her picture.
- **Song pop-ups, different each time:**
  - Each song has its own colours.
  - Seven ways to arrive: pop, drop, slide, spin, glitch, stomp or swing.
  - About half get a sticker (the song's own, such as "LIGHTS UP", or a general one such as "NOT A VIRUS").
  - About half show him on the other side of the meme.
  - Remember the Time pop-ups show the meme, him, and the pharaoh Caro dancing beside him. The pharaoh gag's pop-up shows her dancing too.
  - Startin' Somethin' and Man in the Mirror now have their own memes. Smooth Criminal borrows Bad's or the mirror.
- **Sounds** (all made by the browser's synthesiser, no sound files or recordings):
  - Each song has its own short sound, played 65% of the time; otherwise a general one (pop, ta-da, boing, sparkles, whoosh).
  - A falsetto "hee hee" whenever one of his memes shows, and with peekaboo.
  - Smaller sounds: camera shutter, VHS hum, buzzer, whoosh for the fedora, a slide for the moonwalk.
  - Volume 0.16.
  - No sound while call mode is open, within 10 minutes of a phone number being clicked, in a hidden tab, when switched off, or during the concert (which has its own music).
  - Until the page has been clicked the browser holds sound back; those sounds are skipped.
- **Team picture:** on each computer the next pop-up is the team picture (`ggo_team.jpg`, with "Download the picture"), remembered in `localStorage` (`dmeMjTeam`). After that it's in the memes rotation.
- **GGO:** "DME Desk" is replaced by GGO everywhere in the MJ day:
  - the marquee ("One night only, live at GGO");
  - the ticket and the saved ticket ("GGO presents");
  - the thank-you ("Caro and the GGO team");
  - the team picture download (`ggo-mj-team.jpg`).
- **Concert:**
  - The arena covers the app, with an opaque night-sky background (the app no longer shows behind it), lit seating, and an LED wall centred above the stage.
  - The LED wall shows the act's name in its colours, plus an equaliser. In Black or White, his faces morph on the wall. In the encore it shows the thank-you.
  - Two side screens cycle the act's memes; the team picture is among them in the encore.
  - Also a lighting truss with lamps, a wooden stage with footlights, and the curtains.
  - The crowd is three rows (92 people) with buns and curls, waving arms, phone torches and glow sticks.
  - No pop-up windows in front of the stage any more.
  - Billie Jean's floor lights up on the stage itself, on the beat and under the mouse.
  - The pharaoh Caro dances beside him in Act 4. In the encore she and the backrooms guy join the cast of nine.
  - After the encore comes the bow (7 seconds): him and Caro bow side by side in a spotlight to applause, "Thank you, Cairo!", with petals falling.
  - Then the credits roll (22 seconds) over soft music, the agent's own name in the front row. The curtains close and the ticket and team picture come as before.
  - The music now runs about 126 seconds: the acts, about 220 synthesised claps and whistles, then the credits groove.
- **Previews** (`?mj=`): `backrooms`, `team`, `peek`, `hat`, `floor`, `heehee`, `bow`, `credits`.
- **Build:**
  - `APP_BUILD` 11 (`docs/app.js`), `app.js?v=111` and `mj.js?v=5` (`docs/index.html`).
  - `MIN_APP_BUILD` 11 (`worker/src/lib/appBuild.js`), so open pages reload into this before the concert.

### Database / System Result

- No database, schema or data changes.
- Front end: `docs/mj.js`, `docs/app.js`, `docs/index.html` and 20 new files in `docs/mj/`.
- Worker: `MIN_APP_BUILD` 11 only, deployed after the front end is live.
- Deployed:
  - The front end in commit 379905c; the live site served `app.js?v=111` and `mj.js?v=5` about 40 seconds later, and every new `docs/mj/` file answered 200.
  - The Worker as version 9df76555-d450-4143-acb3-ff93a8b0cbee.
- Checked on the live Worker with curl:
  - health: 200;
  - sign-in from a build-10 page: 409 "press F5";
  - sign-in from a build-11 page passes the check (401 for the made-up account `nobody@example.invalid`);
  - search without signing in: 401.
- (PowerShell's `Invoke-WebRequest` doesn't send the `Origin` header, so it can't test the build check; use curl.)

### Safety Status

- Local checks only, before deploying:
  - The MJ jsdom check (263 checks, run twice): every new feature, sounds through a fake audio context, the concert's new timeline, and the quiet rules for calls and phone clicks.
  - The swamp check: 155 checks.
  - The Worker tests: 587.
- Nothing was tested in a browser.
- The pop-ups, extras and sounds wait while someone is dialing, on a call or typing, and stop at once on Escape, call mode or Caro's switch.
- From 24 December `docs/mj.js` does nothing. The scheduled clean-up removes it, its script line and `docs/mj/`.

## 2026-12-23: Michael Jackson day: song memes with him dancing beside them, the lean, the disco ball, a better ticket

### Objective

Caro's additions on the afternoon of the day, with the pop-ups already running:
- Song pop-ups show a meme from the song's album with him dancing beside it.
- Her memes are for Bad, Billie Jean, Thriller (two) and Remember the Time, plus one extra meme pop-up.
- His Smooth Criminal cut-out appears at random, leaning.
- The disco ball for Don't Stop actually shows.
- The ticket is better, pop-ups come more often and there are more funny bits.

### Actions Completed

- **Pictures:** six memes added to `docs/mj/` as JPEG (15 to 34 KB each), converted from Caro's files: `meme-bad.jpg`, `meme-billiejean.jpg`, `meme-thriller.jpg`, `meme-thriller-eyes.jpg`, `meme-heeheegypt.jpg` and `meme-camera.jpg`.
- **Song pop-ups** (`docs/mj.js`):
  - The song's meme on the left, him dancing in that song's outfit beside it, in a wider window.
  - A song without its own meme borrows one from its album: Wanna Be Startin' Somethin' from Thriller, Man in the Mirror and Smooth Criminal from Bad, Black or White from Remember the Time.
  - Don't Stop (Off the Wall) has no meme; its pop-ups show him under a little spinning disco ball.
  - The trio's backing dancers and the concert's pop-ups stay just him.
  - If a meme fails to load, the pop-up falls back to him alone.
- **Disco ball:** the "now playing" note for Don't Stop promised disco, but there was only a fallback drawing.
  - Now a disco break drops a spinning disco ball from the top of the screen, dims the app and spins coloured spots around it for 12 seconds.
  - It comes with Don't Stop's gag, at random through the day, and during Act 2 of the concert.
- **Smooth Criminal lean:**
  - His cut-out (the leaning pose from the Smooth Criminal picture) rises from the bottom of the screen at a random spot, facing left or right.
  - He leans to about 45 degrees with a "45°" tag, straightens up and sinks away (about 5 seconds; it can't be clicked).
  - About every minute during Smooth Criminal (7:00 to 7:35 PM), and at random the rest of the day.
- **More funny bits:**
  - The front camera meme (`front_camera.exe`): "Retake" makes it worse, "Delete photo" spins it away.
  - Some song pop-ups (about a third) moonwalk off the left of the screen when closed with one of their buttons. The X always just closes.
  - One glove mode: for 45 seconds the mouse pointer is his white sequined glove with a trail of sparkles, and Caro says so.
- **Timing:**
  - Pop-ups every 2 to 3 minutes (was 3 to 4).
  - Memes of their own about 1 in 4.
  - An extra (lean, disco break, glove or nothing) every 70 to 140 seconds, the first 2 to 4 minutes after the page opens.
  - Extras wait like the pop-ups: not before 3:30 PM, not in call mode, not within 5 minutes of a phone number being clicked, not while typing, and not during the concert.
  - Escape, call mode and the switch stop them at once.
- **Ticket:**
  - Gate F5, section Moonwalk, row Front, and a seat number, ticket number and barcode worked out from the agent's name (the same every time).
  - A spinning holographic VIP seal, him leaning on the ticket, a shimmering title and a dress code line.
  - Perforation notches and a stub that tears off when clicked.
  - The downloaded PNG matches: him leaning is drawn in when his picture has loaded.
- **Release:** `APP_BUILD` 10 (`app.js?v=110`, `mj.js?v=4`), and `MIN_APP_BUILD` 10 in `worker/src/lib/appBuild.js`.
- **Checks:**
  - The jsdom MJ check now has 185 checks, all passed twice. They cover each song's meme and the borrowing, the disco ball, the lean, the glove, the moonwalk, the camera meme, the extras' timing and hold-offs, the ticket's seat, number, barcode, VIP, stub and download, and the concert's disco ball.
  - Swamp check 155/155; Worker tests 587/587.
  - Nothing was checked in a browser.

### Database / System Result

- No database change.
- The Worker is redeployed only for `MIN_APP_BUILD` 10: pages from build 9 or older get "press F5" at their next search or sign-in.

### Safety Status

- No secrets, production data or schema touched. Nothing new is sent anywhere.
- The memes are Caro's files, published at her request. The jokes quote no lyrics beyond "You know I am bad.", which Caro asked for earlier. The music is unchanged and original.

**Deployed 2026-12-23, about 5 PM.** Site commit 96fccb7 is live (rebased over the door 31 commits pushed meanwhile): index serves `app.js?v=110` and `mj.js?v=4`, `app.js` has `APP_BUILD = 10`, `mj.js` has the song memes, the lean, the disco ball and the 2 to 3 minute gap, and all six memes answer 200 `image/jpeg`. Worker version a12b719a-c180-4dbd-a465-0470379023f5 (`MIN_APP_BUILD` 10): health 200; a build-9 sign-in from the live site 409; a build-10 sign-in 400 (made-up account); a search without sign-in 401.

## 2026-12-23: Michael Jackson day: the MJ team picture at the end of the concert

### Objective

Caro asked to use her picture of the team in Michael Jackson outfits ("mj team.jpg") as the team picture at the end of the 8:50 PM concert, in place of the usual team picture.

### Actions Completed

- Added the picture as `docs/mj/team.jpg` (1152×864 JPEG, 294 KB), copied unchanged from Caro's file.
- `docs/mj.js`: `TEAM_PIC` is now `mj/team.jpg`. The ticket's team picture and its "Download the team picture" link use it, saved as `dme-desk-mj-team.jpg`. The swamp week finale still uses `avatar/team.webp`.
- The change went out at about 4 PM on the 23rd, with the pop-ups already running, so the build was raised to get open pages onto it before the concert:
  - `APP_BUILD` 9 in `docs/app.js`, `MIN_APP_BUILD` 9 in `worker/src/lib/appBuild.js`;
  - `docs/index.html`: `app.js?v=109`, `mj.js?v=3`.
- Checks:
  - the jsdom MJ check, now 140 checks, all passed three times in a row. It now checks the new picture, its link and download name. Two of its timing checks had pinned no random pick and failed now and then when a trio came up; they are pinned now.
  - the swamp check: 155/155 passed.
  - the Worker tests: 587/587 passed.

### Database / System Result

- No database change.
- The Worker is redeployed only for `MIN_APP_BUILD` 9. Pages from build 8 or older get "press F5" at their next search or sign-in; searched leads and filters come back after the reload, and nothing else is refused.

### Safety Status

- No secrets, no production data and no schema touched.
- The picture is Caro's own, published at her request.

**Deployed 2026-12-23, about 4:10 PM.** Site commit 268078e is live: index serves `app.js?v=109` and `mj.js?v=3`, `app.js` has `APP_BUILD = 9`, `mj.js` points at `mj/team.jpg`, and `mj/team.jpg` answers 200 `image/jpeg`. Worker version 4bfe7fb5-ead5-4484-962f-d9ced186f605 (`MIN_APP_BUILD` 9): health 200; a build-8 sign-in from the live site 409; a build-9 sign-in 400 (made-up account); a search without sign-in 401.

## 2026-12-23: Michael Jackson day: him dancing, hee hee memes, the pharaoh Caro, pop-ups every 3 to 4 minutes

### Objective

Caro's changes to the Michael Jackson day before it starts:
- Use her pose pictures so he dances in the pop-ups.
- Add two "hee hee" memes, one with a speech bubble.
- Make the Bad award say "You know I am bad."
- Make her pharaoh picture Caro's look for Remember the Time.
- Bring a pop-up every 3 to 4 minutes from 3:30 PM, never while dialing.
- Fix the swamp week finale that played in the middle of the `?mj=finale` preview.

### Actions Completed

- **Pictures:** added to `docs/mj/` (about 1.6 MB in all):
  - nine pose sheets, one per song: 1344×756 WebP with transparency, four poses each, left to right;
  - `hee-hee.jpg` and `no-hee-hee.jpg`;
  - `caro-pharaoh.webp`.
- **Dancing pop-ups:**
  - `docs/mj.js` shows one pose at a time on the song's beat.
  - Each pose is the whole sheet moved into place and clipped to that pose's outline, so neighbouring hands and feet stay out.
  - The outlines are in `POSES`, in sheet pixels.
  - "Three at once" pop-ups start a pose apart.
  - Don't Stop's dancer steps faster with each click.
  - Black or White morphs through him in each song's outfit.
  - At the concert he dances centre stage in each act's outfit. In the Heal the World encore, the whole cast dances in a row; that song has no sheet.
- **Memes:**
  - About 1 pop-up in 7 is a meme. `hee_hee.exe` has a "Hee hee!" speech bubble.
  - `no_hee_hee.exe` answers "No hee hee" with "Wrong answer. Try again." and a shake.
- **Bad:** the award and its PNG say "is officially Bad." and "You know I am bad.", as Caro asked.
- **Remember the Time and Caro:**
  - Caro's button, speech bubbles and panel show her pharaoh picture all through Remember the Time (8:10 to 8:50 PM). This is CSS on `html.mj-pharaoh`, so it holds whatever pose `buddy.js` shows.
  - The song's gag is now a `pharaoh.sys` pop-up with her picture ("Bow to the pharaoh"). The drawn headdress is gone.
  - In Act 4 of the concert she dances beside him on the act's beat.
- **Timing:**
  - Nothing happens before 3:30 PM Cairo time: no "now playing", no pop-ups, no gags.
  - From then, a pop-up every 3 to 4 minutes; the first comes 1 to 3 minutes after the page opens.
  - Pop-ups and gags wait while call mode is open, for 5 minutes after a phone number is clicked (dialing), while typing, while the tab is hidden and before sign-in.
- **Swamp week fix:** `docs/swamp.js` does nothing when the address has `?mj=`, so the swamp finale (due on the 22nd) no longer starts during an MJ preview.
- **Versions:** `app.js?v=108` (`APP_BUILD` 8), `swamp.js?v=11`, `mj.js?v=2`.

### Database / System Result

- No database or schema change.
- `MIN_APP_BUILD` raised to 8 in `worker/src/lib/appBuild.js` once the site was live, so pages left open overnight ask for F5 at their next search or sign-in.
- Headless checks (jsdom), all passing:
  - 139 for `mj.js`: dancers, memes, the pharaoh Caro, the 3:30 start, the 3 to 4 minute gap, dialing, and the whole concert;
  - swamp week's 155.
- Not checked in a browser.

### Safety Status

- Front end only, nothing sent anywhere.
- Removal: the scheduled task on 24 December deletes `docs/mj.js` and `docs/mj/` with the rest.

**Deployed 2026-12-23, about 00:20.**
- Site: pushed as d1051e4. The live site was confirmed serving `app.js?v=108` (`APP_BUILD` 8), `mj.js?v=2` and `swamp.js?v=11`, and every picture in `docs/mj/` answers 200.
- Worker: `MIN_APP_BUILD` 8 deployed as version `83b1f951-bb14-468b-84fe-7ae575a28b08` (587 Worker tests passing).
- Checked against the deployed Worker:
  - health: 200;
  - sign-in from the live site with build 7: 409 (press F5);
  - with build 8, or without an Origin: 400 (no credentials sent);
  - search without signing in: 401.

## 2026-12-22: Medicare Advantage: UnitedHealthcare suppliers loaded

**Objective.** Finish the UnitedHealthcare lookup and add its suppliers to the Medicare Advantage label and filter.

**Actions Completed.**
- The lookup finished at 11:22 PM: 62,972 equipment suppliers checked, 3,184 listed, 2,413 in a Medicare Advantage plan in their own state. Two directory records could not be read; no supplier was left out because of them.
- Caro approved the totals by state, then the staged run `7ff2b65b-ae61-49cb-85d5-2d765fb2c7ec` was applied.

**Database / System Result.** 2,413 rows written, none removed, staging empty. The other insurers are unchanged: Devoted Health 2,154, Community Health Plan of Washington 409, UPMC 368, Great Plains 245, Johns Hopkins 121. Labeled suppliers went from 3,107 to 5,041. Live filter searches in TX, PA, FL, NE, WA and CA returned only listed suppliers. The first Texas search took 8.0 s, close to the database's 8-second limit; repeats took 3.5 and 0.5 s. No code change or deploy.

**Safety Status.** Safe. Only the Medicare Advantage listings changed; no lead or claim was touched.

**Still to do.** These are 2026 networks (the other insurers' are 2027), and suppliers can leave on 1 January: run the lookup again once UnitedHealthcare publishes its 2027 plans. A manual browser check of the label.

## 2026-12-22: Michael Jackson day for 23 December (docs/mj.js)

### Objective

After swamp week, give 23 December a Michael Jackson theme built on his songs (no Beat It, ABC, Ben, Jam or Dangerous): each part of the shift is a different song with pop-ups of pictures from that song and one gag of its own, then a concert finale at 8:50 PM Cairo time.

### Actions Completed

- New `docs/mj.js` (loaded after `swamp.js` as `mj.js?v=1`), live only on 23 December by each person's own clock; `?mj=` previews work from 22 December.
- Setlist (Cairo time, a new song every 35 minutes from 3:30 PM, oldest first), announced by Caro ("Now playing", key `mj-now-<song>`):
  - Don't Stop 'Til You Get Enough (3:30): a pop-up that dances harder with each click and leaves after ten.
  - Billie Jean (4:05): for a minute the floor lights up under the mouse.
  - Wanna Be Startin' Somethin' (4:40): a progress bar that starts something and never says what.
  - Thriller (5:15): night falls for 12 seconds (purple sky, full moon, bats) and the buttons shuffle.
  - Bad (5:50): a "Certified Bad" award in the agent's name with a PNG certificate to download.
  - Man in the Mirror (6:25): the page flips like a mirror for 3 seconds.
  - Smooth Criminal (7:00): a scan finds one smooth criminal (the agent); Quarantine puts a fedora by their name for the day.
  - Black or White (7:35): 10 seconds of black and white and a pop-up whose picture morphs from face to face.
  - Remember the Time (8:10): a minute of gold, sand down the sides and hieroglyph headings; Caro wears a pharaoh's headdress for 10 minutes.
- Song pop-ups every 6 to 12 minutes (sometimes three at once), each saying which song and album it is from. Pictures go in `PICS` (folder `docs/mj/`); until a song has some, it shows a small drawing.
- Finale at 8:50 PM (`dmeMjFinale`), a concert: curtains, a bobbing crowd, sweeping lights, four acts (Thriller, Billie Jean, Black or White, Remember the Time) and a Heal the World encore with snow and a holiday thank-you, each to original music synthesised in the browser (about 100 seconds, volume 0.18). Then a concert ticket in the agent's name to download, and the team picture.
- The "Bad" award reads "officially, undeniably Bad. The good kind." rather than the requested lyric line; no lyrics or melodies of his are used anywhere.
- Nothing shows during call mode, a hidden tab, before sign-in or a password dialog; pop-ups and gags also wait while someone types. Effects stop at once when call mode opens; Escape stops everything. Music never starts within 10 minutes of clicking a phone number.
- Caro's switch is swamp week's (`dmeSwampOff`), so whoever switched the swamp off stays off; `docs/buddy.js` now takes the switch's label and title from `window.dmeSwamp` ("MJ memes" on the 23rd). `buddy.js?v=27`.

### Database / System Result

- No database, Worker or schema change. `APP_BUILD` and `MIN_APP_BUILD` unchanged (7): the file is inert until 23 December.
- Headless checks (jsdom): 109 for `mj.js` (every gag, the setlist, the switch, the fedora, the whole concert with a stand-in sound engine) and swamp week's 155, all passing. Not checked in a browser.

### Safety Status

- Front end only, nothing sent anywhere: this device keeps the switch, which gags it has had, the fedora and "finale seen". Names are shown as text, never as HTML.
- Still to do before 3:30 PM on 23 December: add the song pictures when they come, then raise `APP_BUILD` to 8, push, confirm live, raise `MIN_APP_BUILD` to 8 and deploy the Worker, so pages left open overnight reload and get it.
- Removal: the scheduled task on 24 December also deletes `docs/mj.js`, `docs/mj/`, its script line and the buddy.js label change.

**Deployed 2026-12-22, 23:20.** Pushed as fa86a88; the live site was confirmed serving `mj.js?v=1` (with the 8:50 PM finale) and `buddy.js?v=27` (with the switch label change). The scheduled removal task for 24 December now also removes `docs/mj.js`, `docs/mj/`, its script line and the switch line. No F5 bump yet: that comes with the song pictures, or on its own, before 3:30 PM on 23 December.

## 2026-12-22: Swamp week finale plays again at 10:30 PM

**Author.** Caro (with Claude).

**Objective.** Play the finale once more tonight, from 10:30 PM, with the synthesised tune.

**Actions Completed.**
- `docs/swamp.js` (v10): the finale runs from 10:30 PM Cairo time. It remembers itself under a new key, `dmeSwampFinale3`, so computers that had the 10 PM or 10:15 PM finale get it again. Caro's goodbye uses the key `swamp-finale-3`. Everything else is the same as v9: the synthesised hoedown, every character, the credits with Stop / Play the music, then the team picture.
- Reaching open tabs: `APP_BUILD` goes from 6 to 7 (`docs/app.js` v107), and `MIN_APP_BUILD` from 6 to 7 in the Worker, frontend first. Pages loaded before 10:30 play it at 10:30; pages loaded later play it within 30 seconds.
- `docs/index.html`: `swamp.js` v10, `app.js` v107.
- Built and pushed from a clean copy of `origin/main`. Another session's unpushed local commit stays out.

**Checks.** `node --check` passes. jsdom: 155 checks, all passing, including not yet at 10:25 PM, playing at 10:35 PM, and a computer that had both earlier finales getting it again. Worker tests: 587 of 587. Not checked in a browser.

**Database / System Result.** No SQL and no data change. The Worker change is one number.

**Deployed 2026-12-22, about 10:29 PM.** Pushed as `26fa776`. At 22:28 the live site was confirmed serving `swamp.js` v10 (10:30 PM, synthesised tune) and `app.js` v107 with `APP_BUILD` 7. Then the Worker was deployed from the same clean copy (587 of 587 tests): version `e7893984-cfef-40e7-af8e-af8c2b8b2558`. Checked with empty sign-ins only:
- `/health` answers.
- Sign-ins from build-6 and build-5 pages get the "press F5" answer. The first check, straight after the deploy, still got the old answer; about 20 seconds later the new one was in place.
- A build-7 page and a request with no Origin go on to the normal sign-in.
- Search without sign-in is refused.

Not checked in a browser.

**Safety Status.** It plays once per computer. A page that has not reloaded keeps whatever it had until the Worker asks for F5 at its next search or sign-in.

## 2026-12-22: Swamp week finale back to the synthesised tune

**Author.** Caro (with Claude).

**Objective.** Remove the YouTube player from the finale, which Caro found annoying, and go back to the synthesised music.

**Actions Completed.**
- `docs/swamp.js` (v9):
  - The YouTube player and its window are removed.
  - The finale again plays the original synthesised hoedown (Web Audio, no sound file, about 30 seconds, volume 0.18). It starts with the finale, with nothing on screen for it.
  - The credits window has "Stop the music" and "Bye, ogres". If the music was held back (a call, a phone click in the last 10 minutes, or the browser waiting for a click) or has stopped, the button reads "Play the music", and clicking it plays the tune, even during a call, because the person chose it. A browser with no sound support gets only "Bye, ogres".
  - The music stops when call mode opens, the tab is hidden, Escape is pressed, the credits close, or the memes are switched off in Caro's panel.
  - Once the credits have rolled, the team picture and its download link still take their place.
  - The credits now list "The Swamp Hoedown (made up for today)" under Music.
- `docs/index.html`: `swamp.js` v9 only. There is no `APP_BUILD` change and no extra F5: pages already on build 6 have had the encore, and older pages are already asked to press F5, which loads v9.
- Built and pushed from a clean copy of `origin/main`. Another session's unpushed local commit stays out.

**Checks.** `node --check` passes. jsdom: 155 checks, all passing. The music checks use a stand-in audio engine and cover:
- the tune starting with the finale, with no player window or video;
- its length, volume and washboard;
- Stop and Play in the credits, Bye, and Escape during the finale;
- a phone click (no music, then a click plays it), a browser holding the sound back, and no sound support;
- call mode or a hidden tab stopping the tune, and the Caro switch;
- the picture after the credits, and the encore timing.

The tune was not listened to here, and nothing was checked in a browser.

**Database / System Result.** No SQL, no data change, no Worker change.

**Safety Status.** Frontend only. The scheduled removal on 24 December still covers it.

## 2026-12-22: Swamp week finale encore from 10:15 PM

**Author.** Caro (with Claude).

**Objective.** Play the finale once more tonight, from 10:15 PM.

**Actions Completed.**
- `docs/swamp.js` (v8): the finale runs again from 10:15 PM Cairo time. It now remembers itself under a new key, `dmeSwampFinale2`, so computers that had the 10 PM finale get it once more. Caro's goodbye uses a new key, `swamp-finale-2`, so she says it again. Everything else is unchanged: every character, "All Star" in the YouTube player, the credits, then the team picture.
- Reaching open tabs: `APP_BUILD` goes from 5 to 6 (`docs/app.js` v106), and `MIN_APP_BUILD` goes from 5 to 6 in the Worker, frontend first. A page loaded after the deploy plays the encore within 30 seconds.
- `docs/index.html`: `swamp.js` v8, `app.js` v106.
- Caro asked for the MP3 a third time, saying it is her own sound. The file was again not used. It is named "Smash Mouth - All Star (Lyrics)", and its tags show only an ffmpeg conversion from a downloaded video (Lavf, isom/avc1), with no other artist or recording details. Anything in `docs/` can be downloaded from the public site.
- Built and pushed from a clean copy of `origin/main`. Another session's unpushed local commit (`f29d19e`, door 31) stays out.

**Checks.** `node --check` passes. jsdom: 153 checks, all passing. New and updated checks cover the encore at 10:10 PM (not yet), at 10:20 PM, and on a computer that had the 10 PM finale. Worker tests: 587 of 587. Not checked in a browser.

**Database / System Result.** No SQL and no data change. The Worker change is one number.

**Deployed 2026-12-22, about 10:18 PM.** Pushed as `38d1288`. At 22:17 the live site was confirmed serving `swamp.js` v8 (encore from 10:15 PM) and `app.js` v106 with `APP_BUILD` 6. Then the Worker was deployed from the same clean copy (587 of 587 tests): version `caa02b12-8fa9-4d54-91a1-776cb8ab7b57`. Checked with empty sign-ins only: `/health` answers; a sign-in from a build-5 page gets the "press F5" answer; a build-6 page and a request with no Origin go on to the normal sign-in; search without sign-in is refused. Not checked in a browser.

**Safety Status.** The encore is once per computer. A page that has not reloaded keeps whatever it had until the Worker asks for F5 at its next search or sign-in.

## 2026-12-22: Swamp week finale: the ogre team picture comes at the end of the credits

**Author.** Caro (with Claude).

**Objective.** Show the team-as-ogres picture at the end of the credits instead of beside the player all through the finale.

**Actions Completed.**
- `docs/swamp.js` (v7):
  - During the song, the finale window shows only the YouTube player (still 200 × 200) and "Now playing".
  - 16 seconds after the credits start, when they have finished rolling, the picture replaces them, with its "Download the picture" link. The music and buttons carry on unchanged.
  - The window is 400 px wide.
- `docs/index.html`: `swamp.js` v7 only. `APP_BUILD`/`MIN_APP_BUILD` stay at 5, so there is no extra F5. Pages already on v6 keep the picture beside the player until they reload.
- Caro asked again for the MP3 copy of "All Star". It was again not used: it would be a public download of a copyrighted recording. The finale keeps the YouTube player.

**Checks.** `node --check` passes. jsdom: 152 checks, all passing. New checks confirm there is no picture during the song or while the credits roll, then the picture and its download link replace the credits after 16 s, with the music going on. Not checked in a browser.

**Database / System Result.** No SQL, no data change, no Worker change.

**Safety Status.** Frontend only. The scheduled removal on 24 December still covers it.

## 2026-12-22: Swamp week finale tonight at 10 PM, with every character, the team as ogres and All Star

**Author.** Caro (with Claude).

**Objective.** Move the finale to tonight at 10 PM with every character, and play "All Star" by Smash Mouth from YouTube instead of the made-up tune. Show the team-as-ogres picture, to download, in the finale, and in place of the team picture for today only. A different set of characters follows tomorrow.

**Actions Completed.**

- `docs/swamp.js` (v6):
  - **Finale:** now 22 December from 10 PM Cairo time (it was 23 December, 8 PM). In about 12 seconds it brings out:
    - the music window first;
    - a pop-up for every one of the 11 pictures, one of them golden;
    - four stickers, two parades of both walkers, both cut-outs peeking up and two showers of onion rain;
    - green Caro, who stays quiet;
    - big Shrek dropping his jaw.

    Then everything else closes, the credits roll under the music, and Caro says goodbye. If the music window was closed early, the credits still come, offering "Play the music".
  - **Music:**
    - The official "Smash Mouth - All Star" video from SmashMouthVEVO, whose owner allows embedding, plays in a YouTube player (privacy-enhanced youtube-nocookie.com).
    - The player is kept at YouTube's smallest allowed size, 200 × 200. YouTube does not allow a hidden player, so it cannot be audio only.
    - No song file is stored. The user's MP3 copy was not used: the site is public and the song is copyrighted.
    - The made-up hoedown is removed.
    - The music never starts during a call or within 10 minutes of a phone click; "Play the music" is offered instead. It stops when call mode opens, the tab is hidden, "Stop the music" is clicked, or the window closes (X, "Bye, ogres", Escape, or the Caro switch).
  - **The team as ogres** (`docs/swamp/ogre-team.webp`, supplied by Caro): the main picture in the finale window, with a "Download the picture" link. For today only it replaces the team picture on Home and Today (`avatar/team.webp`) through injected CSS. Switching the memes off brings the usual picture back.
  - **Ends at midnight:** the Shrek set now ends at the end of 22 December (it was 23 December), ready for tomorrow's characters. From 23 December this file does nothing.
- **Reaching open tabs:** `APP_BUILD` goes from 4 to 5 (`docs/app.js` v105), and `MIN_APP_BUILD` goes from 4 to 5 in the Worker, frontend first.
- `docs/index.html`: `swamp.js` v6, `app.js` v105. Only these two lines were committed; another session's unfinished Advent changes in the same file were left out.

**Checks.**
- `node --check` passes.
- jsdom: 149 checks, all passing. They cover:
  - the finale at 9:50 PM (not yet), 10:05 PM and 11:40 PM;
  - every picture showing, the music window and its player address, the picture and download link, and the 200 × 200 player;
  - the Stop, Play and Bye buttons, and Escape;
  - no music during a call or after a phone click, and stopping when call mode opens or the tab is hidden;
  - the team-picture swap and its off switch;
  - nothing from 23 December.
- Worker tests: 587 of 587.
- The YouTube player and the picture were not checked in a browser (AGENTS.md).

**Database / System Result.** No SQL and no data change. The Worker change is one number.

**Deployed 2026-12-22, about 10:05 PM.** Pushed as `aca7b3f`. At 22:04 the live site was confirmed serving `swamp.js` v6 (the 10 PM finale and the music window), `app.js` v105 with `APP_BUILD` 5, and `swamp/ogre-team.webp`. Then the Worker was deployed from a clean copy of that commit (587 of 587 tests there): version `e6a35908-3e1e-4185-87e6-252327d80787`. Checked with empty sign-ins only: `/health` answers; a sign-in from a build-4 page gets the "press F5" answer; a build-5 page and a request with no Origin go on to the normal sign-in; search without sign-in is refused. Not checked in a browser.

**Safety Status.** Pages only get this after pressing F5, which the Worker asks for at the next search or sign-in. Pages that have not reloaded keep the old finale (23 December, 8 PM) until they do. The scheduled removal on 24 December still covers everything, including `docs/swamp/ogre-team.webp`.

## 2026-12-22: Follow-up email, spoken notes and power hour (DEPLOYED)

**Objective.** Three new things the user chose: make it quick to follow up a good call by email, make notes quicker than typing, and give the team something to do together.

**Actions Completed.**
- **Follow-up email** (`docs/followmail.js`): "Write an email" in the call bar, call mode and an opened claimed lead. It fills in the name, the business, the callback day or meeting, and the topics the rep ticks. The rep checks it and opens it in Gmail or a mail app, or copies it. The app sends nothing and saves nothing on the lead. Call notes are never put in the email. The sign-off is kept in the browser.
- It replaces "Email confirmation", which gave the meeting in the rep's own time. The new one uses the supplier's time zone, by state.
- **Spoken notes** (`docs/voicenote.js`): a "Speak" button on the call note boxes. Uses the browser's own speech recognition, so the sound may go to Google or Microsoft; the first use says so and asks. Browsers without it show no button.
- **Power hour** (`docs/powerhour.js`, `worker/src/lib/powerHour.js`, `worker/src/repos/powerHourRepo.js`, `GET` and `POST /power-hour`): 45 minutes, one at a time, anyone can start or join, one team total and no ranking. It ends early when everyone has left. Calls and results are counted from the existing records, only while a person was in it.
- Picked buttons in pop-up windows can be read in dark mode again.

**Database / System Result.** New file `sql/071_power_hours.sql`, NOT RUN: two small tables, nothing existing changed. Until it is run, power hour stays hidden and the rest works. Worker tests: 587 pass. Sizes 320 to 1920, light and dark, checked in a local preview with invented records. Spoken notes were checked with a pretend microphone only.

**Safety Status.** Deployed 2026-12-22 with the user's OK: Worker `bcb1cf9c-4bbc-473b-90c0-eeb1378c0490` (before it `e6831924-d75b-42b4-9515-6e74ff3c44eb`), then the app (commit `4d4bcbd`). `/health` 200, `/power-hour` 401 when signed out, and the changed files match on both sites. Not opened in the signed-in app. No live data changed.

## 2026-12-22: Swamp week finale gets music

**Author.** Caro (with Claude).

**Objective.** Play Shrek-style music during the finale on 23 December.

**Actions Completed.**

- `docs/swamp.js` (v5): the finale plays an original, made-up swampy hoedown. It has a kazoo-like tune, an oom-pah tuba, banjo chords and a washboard, synthesised by the browser (Web Audio), with no sound file. It is not a real Shrek song: those recordings are copyrighted, and the site is public.
  - About 30 seconds long, faded in to a modest volume (0.18). It starts with the last swarm and plays on under the credits.
  - It never starts while call mode is open, or within 10 minutes of clicking a phone number (the same rule Caro uses). It stops if call mode opens or the tab is hidden.
  - The credits window has a "Stop the music" button. Escape, closing the credits, or switching the memes off in Caro's panel also stops it.
  - Browsers play sound only after someone has clicked on the page. If one holds the tune back anyway, the credits offer "Play the music" instead.
  - `?swamp=music` plays the tune alone. `?swamp=finale` previews the whole finale with it.
- Reaching open tabs: `APP_BUILD` goes from 3 to 4 in `docs/app.js` (v103), and `MIN_APP_BUILD` goes from 3 to 4 in the Worker, frontend first.
- `docs/index.html`: `swamp.js` v5, `app.js` v103.

**Checks.**
- `node --check` passes.
- jsdom: 132 checks, all passing. 18 are new for the music, using a stand-in audio engine that records what is scheduled:
  - the tune's length and volume, and the washboard;
  - the Stop and Play buttons, Escape, closing the credits, and the Caro switch;
  - no music during a call or after a phone click, and stopping when call mode opens mid-tune.
- Worker tests: 577 of 577 (the folder held nothing else at the time).
- The tune itself was not listened to here, and nothing was checked in a browser (AGENTS.md).

**Database / System Result.** No SQL and no data change. The Worker change is one number.

**Deployed 2026-12-22.** Pushed as `2e00fc0`. The live site was confirmed serving `swamp.js` v5 with the music and `app.js` v103 with `APP_BUILD` 4. Then the Worker was deployed from a clean copy of that commit (577 of 577 tests there): version `e6831924-d75b-42b4-9515-6e74ff3c44eb` (before it `d3ba1af0-3e79-44ba-9019-6ab0d2384692`). Checked with empty sign-ins only: `/health` answers; a sign-in from a build-3 page gets the "press F5" answer; a build-4 page and a request with no Origin go on to the normal sign-in; search without sign-in is refused. Not checked in a browser.

**Safety Status.** The only sound in the prank. It plays once per computer, at the finale. It stays off during calls and stops with one click. The scheduled removal on 24 December still covers it, because it all lives in `swamp.js`.

## 2026-12-22: Swamp week: peekaboo more often, a rare big Shrek whose jaw drops, finale moved to 8 PM

**Author.** Caro (with Claude).

**Objective.** Make the peekaboo come more often. Add a rare moment where a huge Shrek opens his mouth and another ogre appears inside it. Play the finale at 8 PM.

**Actions Completed.**

- `docs/swamp.js` (v4):
  - Peekaboo has its own clock: first 30 to 60 s after the page opens, then every 2 to 4 minutes. Before, it came about every 20 minutes, sharing a turn with the walker, rain and green Caro. Never two faces at once.
  - Big Shrek:
    - A huge Shrek face (`shrek-grin.jpg`, already in `docs/swamp/`) zooms up on a dimmed screen.
    - His jaw drops along the gap between his teeth, showing a dark mouth and a tongue, and a little cut-out ogre pops out and waves.
    - After about 5 s the jaw shuts and he shrinks away.
    - He takes 8% of the walker-and-friends turns, at most once in 45 minutes, never while someone is typing and never in call mode.
    - The dimmed screen takes clicks, so nobody clicks something they can't see. Any click, or Escape, sends him away at once.
    - `?swamp=big` shows him.
  - No new photos were needed. The jaw is cut out of the existing photo along an outline traced from it.
  - Finale: from 8 PM Cairo time on 23 December instead of 11 PM.
- Reaching open tabs: `APP_BUILD` goes from 2 to 3 in `docs/app.js` (v102), and `MIN_APP_BUILD` goes from 2 to 3 in the Worker, frontend first.
- `docs/index.html`: `swamp.js` v4, `app.js` v102.

**Checks.**
- `node --check` passes.
- jsdom: 114 checks, all passing. They cover each step of big Shrek, the click and Escape, the rarity rules, the peekaboo clock, and the finale at 7:50 PM (not yet), 8:05 PM, 11:40 PM and on the 22nd (no).
- A still frame of the open mouth, drawn with the same outline and sizes, confirmed the jaw lines up with his face.
- Worker tests on a clean copy of `main` with this change: 577 of 577 (the folder held nothing else at the time).
- No browser check (AGENTS.md).

**Database / System Result.** No SQL and no data change. The Worker change is one number.

**Deployed 2026-12-22.** Pushed as `f996bab`. The live site was confirmed serving `swamp.js` v4 (big Shrek, 8 PM finale) and `app.js` v102 with `APP_BUILD` 3. Then the Worker was deployed from a clean copy of that commit (577 of 577 tests there): version `d3ba1af0-3e79-44ba-9019-6ab0d2384692` (before it `84d1f5ca-2264-4e05-9e9d-9b3f17628711`). Checked with empty sign-ins only: `/health` answers; a sign-in from a build-2 page gets the "press F5" answer; a build-3 page and a request with no Origin go on to the normal sign-in; search without sign-in is refused. Not checked in a browser.

**Safety Status.** Visual only. Big Shrek covers the screen for about 5 s at most, rarely, and goes at a click. The scheduled removal on 24 December still covers everything.

## 2026-12-22: Swamp week extras: walking ogres, peekaboo, onion rain, a fake update, a runaway button, shiny and deep-fried memes, green Caro, and a finale

**Author.** Caro (with Claude).

**Objective.** Add the prank pieces Caro picked and the five photos she sent, and get tabs that are already open to load them.

**Actions Completed.**

- `docs/swamp/`: five new pictures, eleven in all. Two are cut-outs with the white background removed (`shrek-stand.png`, `shrekowski-wave.png`) for walking and peeking. Three are photos (`will-ogre.jpg`, `side-eye.jpg`, `angry-ogre.jpg`).
- `docs/swamp.js` (v3), new pop-ups:
  - A fake "Swamp Update" creeps to 99%, sits there for 5 s, then says "Update failed: too many onions. Nothing on your computer was changed." Retry fails again. This is 15% of pop-up turns.
  - A runaway window: on 20% of single pop-ups, the window jumps away when the mouse reaches a button, twice, then stays put.
  - Looks: one picture in five is deep-fried (cranked colours), and about one in twenty is a shiny golden "LEGENDARY OGRE".
- `docs/swamp.js`, between pop-ups: 45 to 90 s after the page opens, then every 4 to 9 minutes, one of these happens:
  - an ogre walks along the bottom of the screen;
  - a face peeks up from the bottom, ducks when the mouse comes near, and comes up once more somewhere else;
  - onions and ogre heads rain down for 7 seconds;
  - Caro turns green for 3 minutes. She says so as a passing remark, at most twice per page and each line once a day, so her own tips and notes keep their place.
  None of these take clicks.
- `docs/swamp.js`, finale: on 23 December from 11 PM Cairo time, there is a last swarm of seven, two ogres walking and onion rain. Then comes a credits window and a goodbye from Caro. The finale is remembered on that computer (`localStorage` `dmeSwampFinale`), and the prank stops there.
- Unchanged rules:
  - Nothing appears during call mode, in a hidden tab, before sign-in or on the temporary-password screen.
  - Pop-ups also wait while someone types.
  - The switch in Caro's panel clears everything.
  - It all ends at midnight after the 23rd.
- Testing: add `?swamp=` with `runaway`, `update`, `shiny`, `fried`, `walker`, `peek`, `rain`, `caro` or `finale` to the address. The earlier ones still work. `?swamp=finale` is only a preview and ends nothing.
- Reaching open tabs: `APP_BUILD` goes from 1 to 2 in `docs/app.js` (v100), and `MIN_APP_BUILD` goes from 1 to 2 in `worker/src/lib/appBuild.js`, frontend first. Pages loaded since 21 December are asked to press F5 at their next search or sign-in. Their leads and filters come back.
- `docs/index.html`: `swamp.js` v3, `app.js` v100.

**Checks.**
- `node --check` passes on `docs/swamp.js`.
- jsdom: 87 checks, all passing, for every piece above plus the earlier ones. They caught two bugs before release: the message text replaced the picture in a pop-up, and Caro's green was missing when she was the first thing to happen.
- Worker tests on a clean copy of `main` with this change: 570 of 570.
- No browser check (AGENTS.md).

**Database / System Result.** No SQL and no data change. The Worker change is one number.

**Deployed 2026-12-22.** Pushed as `c243e14`. The live site was confirmed serving `swamp.js` v3, `app.js` v100 with `APP_BUILD` 2, and the five new pictures. Then the Worker was deployed from a clean copy of that commit: version `bbb8dd93-035c-4658-949f-d4c0cca38c3a` (before it `0675cde7-a9a2-4e83-a9fe-8cb676971f88`). Checked with empty sign-ins only: `/health` answers; a sign-in from a build-1 page gets the "press F5" answer; a build-2 page and a request with no Origin go on to the normal sign-in; search without sign-in is refused. Not checked in a browser.

**Safety Status.** Visual only, as before. Everything closes or peels off, Caro's panel switches it off, and it ends itself after the 23rd.

Another session had unfinished product-filter work open in this folder (`docs/app.js`, `docs/index.html`, `docs/style.css`, `docs/whycall.js`, five Worker files and this worklog). None of it is in this commit. The Worker is deployed from a clean copy of `main`, so none of that work is deployed either. In the working copy, that work's pending `app.js` number moved from v100 to v101, so it still loads fresh when it ships.

The scheduled removal on 24 December still covers everything, because all the new files are in `docs/swamp/` or `swamp.js`.

## 2026-12-22: Product filter live, Medicare bidding label planned

**Objective.** Find what else can be added to leads, plan the best of it, and build the first step: search by what a supplier bills Medicare for.

**Actions Completed.**
- **Plan:** [`PRODUCT_FILTER_AND_BIDDING_PLAN.md`](../plans/PRODUCT_FILTER_AND_BIDDING_PLAN.md). Phase 1 product filter, 2 a label for Medicare's Round 2028 bidding, 3 other business names and phones. CMS's full code list for the bidding round could not be opened; phase 2 waits for it.
- **Database file:** `sql/070_supplier_products.sql` (two tables, an apply function, one more optional filter).
- **Loader:** `scripts/nppes_ingest/supplier_products.py`, from CMS's yearly supplier-and-service file. Refuses a cut-off or overlapping read.
- **App:** a "Products" menu in Prospect (CGM, orthotics & prosthetics, lymphedema) and a tag on leads in Prospect and Claimed. Both stay hidden until the data is loaded.

**Database / System Result.** sql/070 run by the user. Loaded 8,221 rows (run `8de2d6ab-7cd1-4ef8-8345-b92e95891a87`, 2024 data), staging empty. Worker deployed from `ada025a`: version `84d1f5ca-2264-4e05-9e9d-9b3f17628711` (before it `bbb8dd93-035c-4658-949f-d4c0cca38c3a`), then the frontend pushed. Live searches in TX, FL, CA and PA returned only suppliers with the chosen product, in 0.7 to 2.0 s; the first one of all took 8.4 s. Tests: Worker 577 of 577, loaders 138 of 138, sql/070 on a local in-memory database, Worker bundle builds. A dry run on the real CMS file took about 3 minutes and gives 8,221 rows for 7,807 suppliers: CGM 3,000, orthotics & prosthetics 4,898, lymphedema 323, the same as the plan. Not checked in a browser.

**Safety Status.** Safe. No lead, claim or existing data was changed.

**Still to do.** Check in a browser (Prospect, Products menu, e.g. Florida with CGM).

## 2026-12-22: Dead numbers crossed out, next steps planned in one go, first calls by business, a quick estimate, and View leads back in sight

**Objective.** Build the four improvements the user chose, and bring back seeing each rep's claimed leads, which the user reported as gone.

**Why (read-only figures).** In the last 90 days 251 calls went to a number over an hour after it had been flagged, 250 of them by another rep, and 206 more to a number flagged on another listing. 171 of 173 warm claimed leads had no date. 2,022 claimed leads were never called, but they are 461 untouched businesses: 1,180 are other locations of a business already being worked. The count above a search timed out 76 times in 21 days.

**Actions Completed.**
- **Dead numbers** (`docs/badnumbers.js`, new): flagged numbers are crossed out in Prospect, Claimed and Today. Another working number takes their place where there is one. The opened card says who flagged it and when, and "It works" takes the flag back. "Not in service" also counts on other listings of the same number; "wrong number" does not. Call mode knows them too, but a number flagged on another listing never moves a lead to Disconnected by itself.
- **Plan all** in "Needs a next step" on Today: 5 or 10 a day, skipping weekends, Dec 25 and Jan 1, with Undo. `POST /leads/reminders` only fills leads that have no date; Undo removes only those dates. The list also includes warm spellings from the sheet, such as "No - Show / Callback". This is for the list only: ownership rules did not change.
- **Ready for a first call** shows one row per business, Medicare billers first, and leaves out businesses with another location already worked.
- **Quick estimate** ("Up to 5,140 leads") after 2.5 seconds while the exact count runs, from `territory_totals` (about 0.3 seconds). It includes claimed leads, so it is an upper limit. The exact count now stops after 10 seconds and is asked once more by the page.
- **View leads** was moved inside the opened row of Insights > Team by the Insights and Admin rebuild (`48466f6`), so it looked removed. It is back on every row there and in Admin > People, and the window has a Person menu to go from one rep to the next. The list sends only the columns it shows (the longest was 9.5 MB).
- Names on Today no longer get squeezed when the side menu is collapsed (around 1024 px) or on the smallest phones.
- Page versions: app 99, today 29, callmode 23, dialtrack 4, callresult 2, remind 2, claimguard 3, badnumbers 1, insights 21, controls 18, style.css 132.

**Database / System Result.** Deployed 2026-12-22 with the owner's OK: commit `ffd7eed`, Worker `0675cde7-a9a2-4e83-a9fe-8cb676971f88` (before it `7f99937c-3bb3-4b7a-bc0d-01b325429e66`). `/health` answers, the new addresses refuse anyone not signed in, and both sites serve the committed files. No SQL and no data changed. New in the Worker: `GET /search/insights/rough`, `POST /leads/reminders`, and `numbers` on `/leads/bad-numbers`. Tests: 570 of 570 pass. Sizes 320 to 1920 were checked in the local preview with invented records.

**Safety Status.** Who can claim or own a lead is unchanged. Live data was only read. Not checked in the signed-in app.

## 2026-12-22 — Faster searches, and empty searches that say why

**Objective.** In the last 21 days 165 of 727 searches came back empty, and in 95 of those the next search was the same one again. The page said "No leads matched" even when the rep had already seen every lead, or a teammate had the business they looked up. From December 15 to 22 the middle search of each day took 3.5 to 5.6 seconds.

**Actions Completed.**

- **Empty searches say why** (`docs/emptysearch.js`). Nothing matches, already seen (with the numbers), or none left. The ways out are buttons in the table: take off a filter (with how many leads that adds), or "Show them again", which starts that one search from the top. The same suggestions no longer show twice.
- **Looking up a claimed business says who has it**, its status and when, instead of "nothing found". Your own lead has an "Open" button. A business held through another location, or in Disconnected, says so. At most 10 are named. It is still not offered as a lead.
- **Faster searches** (`worker/src/services/companyService.js`). About 14 database steps ran one after another. The ones that don't need each other now run side by side.
- **Claimed leads slipping through.** In a read-only test of a very broad search (about 1,700 leads checked at once) the claimed check failed, most likely because the address was too long, and the search carried on as if none were claimed. It now asks in lots of 800. No search in the last 21 days was that broad, and claiming such a lead was still refused.
- A search reads at most 24 state and specialty pairs at a time (was 26), to stay under 50 database requests.
- The "Remove the ZIP filter" suggestion did nothing when clicked. Fixed.

**Checks.** The old and new code ran the same searches on production data with every write refused, and gave identical leads: 1 state 4.3 s to 1.9 s, 6 pairs 4.0 s to 2.2 s, 12 pairs 7.7 s to 3.4 s, and one with no gain (3.1 s to 3.2 s). These were single runs from this computer, not from Cloudflare. Worker tests 558 pass (6 new). Screens were checked in a local preview with invented records, 320 to 1920 px, light and dark. Not checked in the signed-in app.

**Database / System Result.** Deployed 2026-12-22 with the owner's OK: commit `c2b3932`, Worker `7f99937c-3bb3-4b7a-bc0d-01b325429e66` (before it `1a99e3a6-285e-4ec9-b16a-194a0659f50d`). `/health` answers, search refuses anyone not signed in, and both site addresses serve the new files. No SQL to run. No production data changed.

**Safety Status.** Which leads can be claimed, and by whom, is unchanged.

**Still to do.** A look in the signed-in app. Compare live search times after a few days of use.

## 2026-12-22 — Call results in one tap, the last call shown on every lead, and a list to try again

**Objective.** Over 60 days, 7,709 unclaimed businesses were called and 5,243 of them have no result saved. 795 times someone called a business another rep had called in the last 7 days. 1,167 unclaimed businesses that got a voicemail, no answer or hang-up were never tried again. The owner asked for three changes to fix this.

**Actions Completed.**

- **Results in one tap** (`docs/callresult.js`). Tapping a number in Prospect asks "How did it go?" in a small bar. The answer is saved as a team note, the same as call mode does. A wrong or dead number is flagged instead. "Interested" and "Call back" then ask for a day and offer to claim the lead. Changing an answer adds a new note ("Voicemail — instead of Not interested"); nothing is edited. Call mode has two more buttons for unclaimed leads: "Hung up" and "No ORT/CGM".
- **The last call on each lead.** Under the number: result, when, and who. It stands out when a teammate called in the last 7 days, or the lead said no.
- **Leads that said no leave Prospect.** "Not interested" comes back after 90 days. "Do not call" and "not a fit" (No ORT/CGM, not DME, closed) stay out. The newest result counts. They still show in a lookup, with a tag or objection filter, or with "Include those who said no" in the Team history menu. Rules: `worker/src/lib/callResult.js`. Old typed notes are read too.
- **"Prospects to try again" on Today** (`GET /leads/try-again`). The rep's own voicemails, no answers and hang-ups from 3 to 120 days ago, tried fewer than 4 times, when nobody has called or claimed the lead since. The older list is now called "Your leads to try again now".
- **Request limit.** Cloudflare allows 50 database requests per call. A search over 30 state and specialty pairs would have made 57 with the new reads. It now reads 26 pairs at a time, fewer rows each, and makes 45. No search in the last 21 days had more than 20 pairs.
- **Also fixed.** A note that was saved but couldn't be read back looked like a failed save. Choosing a long specialty made the search page scroll sideways on phones. Names were squeezed in "Follow-ups due".

**Checks.** Worker tests 552 pass (12 new). The new code was run on production data with every write refused: 334 leads would be left out of Prospect; the new list has leads for 4 of 9 active accounts (30, 26, 13 and 1). Screens were checked in a local preview with invented records, 320 to 1920 px, light and dark. Not checked in the signed-in app.

**Database / System Result.** Deployed 2026-12-22 with the owner's OK: commit `9f5859b`, Worker `1a99e3a6-285e-4ec9-b16a-194a0659f50d` (before it `2ddb13cf-ab26-4c60-afe9-d87d3ce5ca17`). `/health` answers, the new route refuses anyone not signed in, and both site addresses serve the new files. No SQL to run. No production data changed. The owner has run `sql/056_win_reason.sql` and the column is there.

**Safety Status.** Notes stay append-only and claim rules are unchanged. If the list of leads that said no can't be read, the search still works and leaves nobody out.

**Still to do.** A look in the signed-in app. The "left for you" count in Prospect does not subtract leads that said no, so it can be slightly high.

## 2026-12-22 — Next steps for promising leads, calling claimed leads first, leads of people who leave

**Objective.** Six improvements the owner asked for. One rule from the owner: when someone leaves, leads already at follow up, meeting or contract sent stay under the old rep's name.

**Actions Completed.**

- **Next step.** After a promising status with no date, the rep is asked when the next step is. Today has a "Needs a next step" list (promising, nothing scheduled ahead), closest to signing first. "Promising" is `PROMISING_STATUSES` in `worker/src/lib/statuses.js`: interested, follow up, callback, meeting booked, meeting held, contract sent, invoice sent.
- **Claimed leads first.** "Start calling" on Today takes callbacks, next steps and 10 never-called leads, oldest claim first. A rep with 50 or more never-called leads gets a note once a day before claiming more; they can still claim. A lead is now in only one list on Today.
- **People who leave.** Removing a person shows what stays under their name and asks what to do with the rest: back to Prospect, to another rep, or leave them. Accounts already turned off have "Sort out their leads" in Edit. Only never-called leads and leads called without luck can move. Promising leads, and other leads of the same business, stay.
- **Old leads follows the same rule**, for active reps too: those leads can't be ticked, given, handed back or disconnected there. The Worker enforces it, not only the page.
- **Search count.** Several states shared one 8-second database limit and timed out. Each state is now counted by itself (`countByState`), two at a time, with one retry. If a state still can't be counted, the total says "at least".
- **Changes.** Three groups (may have closed, new number or person, small updates), most important first, with one button to clear the small ones.
- **Why they sign.** The code was already there. It needs `sql/056_win_reason.sql`.

New admin-only routes: `GET /admin/users/leads`, `POST /admin/users/move-leads`, `POST /admin/provider-changes/resolve-many`.

**Checks.** Worker tests 540 pass (13 new in `worker/test/nextStep.test.js`). The new code was run on production data with every write refused: 4,393 old leads, 376 of them stay with their rep; the two 5-state searches that had timed out were counted in 7.6 s and 9.2 s. Screens were checked in a local preview with invented records, 320 to 1920 px, light and dark. Not checked in the signed-in app.

**Database / System Result.** Deployed 2026-12-22 with the owner's OK: commit `672c680`, Worker `2ddb13cf-ab26-4c60-afe9-d87d3ce5ca17` (before it `8d822aa7-6a5c-41e2-887d-479055be3ce6`). `/health` answers, the new admin routes refuse anyone not signed in, and both site addresses serve the new files. No production data changed. `sql/056_win_reason.sql` (adds the empty column `win_reason` to `lead_intel`) has to be run by hand in Supabase; until then the reason for a win isn't saved.

**Safety Status.** Nothing is moved until an admin chooses it. Moves use the existing hand-back and reassign paths, so claim history is kept. No lead is deleted.

**Still to do.** A look in the signed-in app. The first real move of a removed person's leads: start with the account that has only 2 to move.

## 2026-12-22 — Medicare Advantage: Devoted Health, UPMC, Johns Hopkins and Community Health Plan of Washington loaded; UnitedHealthcare lookup running

**Author.** Caro (with Claude).

**Objective.** More insurers behind the "Medicare Advantage" label and filter. Phase B of [`MEDICARE_ADVANTAGE_DATA_PLAN.md`](../plans/MEDICARE_ADVANTAGE_DATA_PLAN.md).

**Actions Completed.**

- `scripts/nppes_ingest/ma_networks.py`, new source `fhir`: reads insurers that post FHIR bundles (plans, organizations, affiliations, locations). A supplier counts when an active listing puts it in a network of an active MA plan, at an address in its own state. Needs `--terms-checked`.
- New source `fhir-api`: the same records from an insurer's public directory, equipment suppliers only (`332B...`), when it can list them by type. Checks that every listing it reports was received, and asks separately for supplier records left out of a page. When every plan names its state, as Devoted's do, only plans sold in the supplier's own state count.
- UnitedHealthcare lookup: the states of plan counties are saved, so a restart doesn't ask for them again. A network record their server can't send (HTTP 500 on every page holding it) is skipped and counted; the run still stops if the whole service is down or refuses.
- Downloaded with Caro's OK: 16 Johns Hopkins files (24 MB, contracts H1225, H1339, H3890) and 5 from Community Health Plan of Washington (68 MB, H5826). Practitioner files were not needed. Also 22 UPMC files (about 1.9 GB, contracts H5533, H3907, H4279; existing `file` source). Caro confirmed the terms of these insurers and of Devoted Health on 2026-12-22.

**Checks.** Ingest tests 130 OK (8 added). Dry run of all four before loading. Not checked in a browser.

**Database / System Result.** Loaded with Caro's OK, plan year 2027, staging emptied, Great Plains unchanged at 245:

| Insurer | Run | Listings | Equipment suppliers (`332B...`) | Main states |
|---|---|---|---|---|
| Johns Hopkins | `c2f1a68b-dfa4-4861-a617-058d9a64f821` | 121 | 55 | MD 56, PA 13, VA 9, CA 8 |
| Community Health Plan of Washington | `a1f17385-fd2e-4937-9d09-1304dd352cfd` | 409 | 122 | WA 330, OR 22, CA 14, ID 7 |
| Devoted Health (`https://fhir.devoted.com/fhir`) | `689769c5-dfde-4632-81f6-808d273fd6b3` | 2,154 | 1,270 (and 726 `335E...`) | TX 226, PA 154, MO 105, IL 101, FL 97 |
| UPMC | `e4590497-d05e-45b9-91ca-d44966c3df11` | 368 | 203 | PA 225, FL 20, NY 17, NJ 14 |

Now 3,297 listings for 3,107 different suppliers. UPMC sells its plans in Pennsylvania and part of Ohio (235 of the 368); Caro chose to label all 368. Devoted lists 3,033 equipment suppliers, 2,452 of them in the app; 38 it names have no record in its directory.

Production searches with the filter after all four: PA 344, WA 325, TX 234, FL 117, NE 115, CA 27 (0.4 to 1.4 s; the first TX search took 6.1 s, and an earlier FL search 45 s, not repeated). No Worker or frontend change, nothing to deploy.

**Safety Status.** Only `ma_network_listings` and its run records were written. Leads are never changed. Loading an insurer replaces only that insurer's listings.

**Still to do.** A manual browser check of the label. (UnitedHealthcare is done: see "UnitedHealthcare suppliers loaded", 2026-12-22.)

## 2026-12-22 — Old leads: numbers that add up, four groups with a next step, and safe big batches

**Author.** Caro (with Claude).

**Objective.** Make Admin › Old leads smarter and its numbers match, on the page and with Insights.

**What was wrong (measured read-only on live data, counts only).**

- The title counted every old lead (4,305 at 30+ days) but the server sent the first 400, so the status, state and specialty counts covered 400 and the rep counts covered all.
- A tap on a lead's phone number did not count as activity: 18 leads tapped in the last 30 days were listed as untouched.
- Insights read only the taps of the chosen period, so 327 leads called before it were "never called" (3,840 instead of 3,513). Its suggested notes to reps used the same count.
- "Give" and "Disconnected" made one database request per lead, up to 200, against the free plan's 50 per call. A big batch could stop partway with some leads already changed.

**Actions Completed.**

- `worker/src/lib/staleLeads.js`: every old lead is in exactly one group: worth saving (interest, callback, meeting, contract), never called, called without luck, not worth calling (wrong number, not eligible). Also sent: last contact, calls, business size, and whether the owner's account is off. "Never called" is one rule shared with `insights.js`.
- `worker/src/repos/adminRepo.js`: `GET /admin/stale-leads?all=1` sends every old lead; without it (pages opened earlier) still 400. Give and Disconnected write leads with an empty call log 100 at a time, spend at most 36 writing requests, and return the rest as `remaining`; the page asks again. A bulk write never replaces a note written a moment ago.
- Taps count as activity in Today's "Going cold" and the "Quiet" tag in Claimed too (`leadView.js`, `leadsRepo.js`).
- `sql/069_claimed_lead_last_taps.sql` (new): one read-only function. Old leads works without it; Insights needs it to match.
- `docs/stale.js`: group tiles that add up to All, each with its suggested action; every filter counts what you get by choosing it; accounts turned off are pointed out; Last contact column; "Tick all" and progress for any number; the question before acting says how many leads worth saving are included and how many others of the same businesses move. `docs/insights.js` and `docs/app.js`: "Open old leads" opens Never called at 14+ days, the number it was pressed on.

**Checks.** Worker tests 527 OK (7 new). New code run read-only on live data (writes refused): 18 requests, about 3 s; at 14+ days 246 + 605 + 3,513 + 23 = 4,387. sql/069 run twice on a throwaway local PostgreSQL with invented rows. Preview clicks, light and dark, widths 320 to 1920.

**Database / System Result.** Caro ran sql/069 on production on 2026-12-22. It adds one read-only function; no data changed. Checked read-only afterwards: it answers for 625 claimed leads, and Insights (7 and 28 days) and Old leads both give 3,517 never called.

**Deployed 2026-12-22.** Approved by Caro. Worker version `8d822aa7-6a5c-41e2-887d-479055be3ce6` first (before it: `13c1ad2a`), `/health` OK, the list still refuses a request without sign-in. Then pushed as `6da087b`; both site addresses confirmed serving stale v6, app v95, insights v20 and style v128. The page was not opened in the signed-in app, and no lead was moved.

**Safety Status.** Every action still asks first and checks each lead again on the server.

## 2026-12-22 — Ownership shows what each person has done, and Changes has one clear button

**Author.** Caro (with Claude).

**Objective.** In Admin › To review, the Ownership tab gave no status or history to decide with, and the Changes tab's "Mark done" and "Ignore" didn't say what they do.

**What the two buttons did.** The same thing. `resolve_provider_change` (sql/015) adds one row to `provider_change_decisions` (`approved` or `dismissed`), the alert leaves the queue and the rep's "Data changed" tag goes. Neither changes the lead, its owner or its group.

**Actions Completed.**

- `worker/src/lib/ownershipEvidence.js` (new, pure): per owner, the furthest status, own calls and last call (call log plus phone taps), next meeting, callback and claim date; per lead, status, last call and latest written note. It suggests an owner by who got furthest, then who called last, then who claimed first (the last two only when at least a day apart), and suggests nobody when they are level. It never assigns anyone.
- `worker/src/repos/adminRepo.js`: `getOwnershipConflicts` adds these fields. Notes and taps are read only for the leads in conflict. It still works without `meeting_at` (sql/020) or `call_taps` (sql/029).
- `docs/app.js` (v94), `docs/index.html`, `docs/style.css` (v127):
  - Ownership: owners side by side with a "Give to" button each, the suggestion with its reason, and the status of each lead. The dialog says how many leads move and from whom, and can fill in the suggested reason.
  - Changes: one "Clear alert" button (saved as `approved`; `dismissed` is still accepted by the Worker), the lead's status, and one line on what the change means for the rep.
  - The page also works with the current Worker: it leaves out the new facts until the Worker is deployed.
- Tests: `worker/test/ownershipEvidence.test.js` (new, 8).

**Checks.** Worker tests 520 OK. The new code was run read-only on the live data (2 conflicts, 5 leads; writes blocked, no names printed). That showed someone who had called being described as "hasn't started yet"; fixed, with a test. Clicks, light and dark, and widths 320 to 1920 checked in the local preview with invented records.

**Database / System Result.** None. No schema or data change.

**Deployed 2026-12-22.** Approved by Caro. Worker version `13c1ad2a-b76d-4ccc-8cd2-eedc0b618859` first (before it: `c26b741c`), `/health` OK, the ownership list still refuses a request without sign-in. Then pushed as `a3ff8c2`; both site addresses confirmed serving app v94 and style v127. The tabs were not opened in the signed-in app.

**Safety Status.** Ownership still changes only when an admin picks a person and gives a reason, through the existing audited function.

## 2026-12-21 — Old pages are told to press F5 when they start a search or sign in

**Author.** Caro (with Claude).

**Objective.** Agents don't click "Click to reload", so tabs opened before today never got the swamp prank or other fixes. Get them onto the current page without anyone losing searched leads or typed notes.

**Why this shape.** An open tab runs the code it loaded, and only its requests to the Worker can reach it. A reload already keeps the searched leads and filters (since 2026-10-12, `LAST_RESULTS_KEY` and `dmeProspectorLastSearch` in the tab's `sessionStorage`). Only unsaved typed text would be lost, so the Worker never refuses a save.

**Actions Completed.**

- `worker/src/lib/appBuild.js` (new): `MIN_APP_BUILD = 1`, the live site's origin, and `outdatedPageMessage`. A request from `https://malak-00.github.io` that carries no version, or one below the minimum, gets a message. Requests without that Origin are never refused: Apps Script, the spreadsheet workflow, scripts and local testing.
- `worker/src/index.js`: only two routes check, both before doing any work.
  - `POST /auth/login`: "The app has been updated. Press F5 to reload the page, then sign in."
  - `GET /search/companies` (also Search more): "The app has been updated. Save anything you're typing, then press F5 to reload. Your leads and filters will still be there."
  - Both answer 409 with `code: "APP_UPDATED"`. The search check runs after the session check. Every other route is unchanged, so old pages keep saving notes, call logs and claims.
- `worker/src/lib/events.js`: `appBuild` counts as plumbing, not as a search filter in App health.
- `docs/app.js` (v93): `APP_BUILD = 1`, sent as `appBuild` with each `search/companies` request and in the sign-in body. These are an extra query value and body field that the Worker already ignored, so the Worker's allowed-headers (CORS) setting is unchanged and the frontend could go live first.
- Tests: `worker/test/appBuild.test.js` (new, 8). `worker/test/searchfill.test.js`: the harness now provides `APP_BUILD`, and a new test checks every search request carries it.

**Checks.** Worker tests 512 OK. The real Worker app was also called in-process with no backend:
- an old page signing in from the live site gets the F5 message, with CORS headers so the page can read it;
- a new page and a request with no Origin go on to the normal sign-in;
- a search without a session still meets sign-in first;
- health and the CORS preflight are unchanged.

**Order of deploy.** Frontend first (`docs/`, pushed to `main`), confirmed live; then `wrangler deploy` for the Worker. Pages loaded in between already send the version, so nobody on a new page is ever refused.

**Database / System Result.** None. No schema or data change.

**Safety Status.** Old pages keep working for everything except starting a search and signing in. The two refused requests are refused before any search or password check runs. No claim, ownership or audit change. To bring everyone onto a later release, raise `APP_BUILD` in `docs/app.js`, push and confirm it is live, then raise `MIN_APP_BUILD` and deploy the Worker.

**Deployed 2026-12-21.** Approved by Caro.
- Frontend pushed as `2f86065`; about 45 s later the live site was confirmed serving `app.js` v93 with `APP_BUILD = 1` on searches and sign-in.
- Then `wrangler deploy` from `2f86065`: version `c26b741c-a3c2-4b6c-a0df-8cc1a2cfde20`.
- Checked on production with empty credentials only:
  - `/health` 200;
  - sign-in from the live site with no version: 409 `APP_UPDATED`, "Press F5 to reload the page, then sign in.";
  - the same with `appBuild: 1`, and with no Origin: the usual 400 "Username and password are required";
  - search without a session: 401 as before.

The search refusal itself was not tried on production, which would need a real sign-in; it is covered by the tests and uses the same check.

**Still to do.** Watch App health's failed requests for `APP_UPDATED` over the next day to see old pages coming over.

## 2026-12-21 — "Swamp week" meme pop-ups and stickers until the end of 23 December

**Author.** Caro (with Claude).

**Objective.** A Christmas prank: fake "virus" pop-ups with Shrek and Mike Wazowski memes appearing at random on agents' screens until the end of 23 December, plus meme stickers on the sides of the screen. Anyone can turn it off from Caro's panel. The question was also how it reaches agents who never reload.

**Actions Completed.**

- `docs/swamp.js` (new, v1), pop-ups: an old-style error window with a meme, a made-up error line and two buttons. It pops up somewhere at random, 2 to 6 minutes after the page opens and then every 10 to 25 minutes. A quarter of the time 3 to 5 windows cascade at once, and 15% of single windows come back once ("Nice try.") when closed. At most 8 are open at a time. Each window closes with its X or either button, Escape closes them all, and they can be dragged by the title bar.
- `docs/swamp.js`, stickers: a meme sticker (white border, tilted, half off the screen) slaps onto the left or right edge 1 to 3 minutes after the page opens, then every 5 to 12 minutes. It slides fully into view on hover and peels off when clicked. At most 4 are stuck on at once; a new one replaces the oldest. The right edge stops higher up, clear of Caro in the corner. Stickers sit under dialogs and hide while call mode is open.
- When nothing appears: while call mode is open, while the tab is hidden, before sign-in or on the temporary-password screen. Pop-ups also wait 15 s after a key press. Nothing is sent or saved except the on/off switch. Everything stops at midnight at the end of 23 December on each person's own clock, so no deploy is needed to end it.
- `docs/buddy.js` (v26): a "Swamp memes" checkbox under Sound and Decorations in Caro's panel, shown only until the 23rd. Unticking it clears every pop-up and sticker at once and keeps them off on that device (`localStorage` `dmeSwampOff`). Ticking it again starts them a few minutes later.
- Testing: adding `?swamp=1`, `?swamp=swarm`, `?swamp=stubborn`, `?swamp=sticker` or `?swamp=stickers` to the address shows them straight away.
- `docs/swamp/`: six pictures. The user sent seven, but two were byte-identical.
- `docs/index.html`: loads `swamp.js?v=1` last; `buddy.js` v25 to v26.

**Reaching people who don't reload.** A tab that is already open keeps the code it loaded, and nothing on the server can change that. Adding a new `?v=` script changes the live `index.html`, so `updatecheck.js` (already in every open tab) shows "An update has been added. Click to reload" within about 5 minutes. "Later" hides it for only 30 minutes. A reload keeps people signed in, because the session is in `sessionStorage`. A new tab or browser restart means signing in again, which loads the new page anyway. A Caro "Message of the day" reaches open tabs within a minute and can ask people to reload. It is plain text only, so it can't carry the pictures.

**Checks.** `node --check` OK on `docs/swamp.js` and `docs/buddy.js`. The script was run in jsdom with 35 checks, all passing:
- pop-ups: on request, swarm count, X and Escape, the stubborn window, the cap of 8;
- stickers: on an edge, peeling, four in four different places, the oldest making room;
- timing: first and later timings for both, waiting during call mode, typing (pop-ups only), signed out and temporary password;
- nothing from 24 December;
- the switch: clears everything, is remembered, starts again when ticked.

No browser check (AGENTS.md).

**Database / System Result.** None. Frontend only; no Worker, schema or data change.

**Safety Status.** Visual only. Every pop-up and sticker can be closed or peeled, Caro's panel turns it all off, and it turns itself off after the 23rd. After that, `docs/swamp.js`, its `<script>` line, the switch line in `docs/buddy.js` and `docs/swamp/` can be deleted.

**Deployed 2026-12-21.** Caro asked for it to be committed and pushed to `main`; pushed as `a84fb2e`. About a minute later the live site was confirmed serving `swamp.js` v1, `buddy.js` v26 (with the switch) and all six pictures. The two `scripts/` files changed in the same folder were not part of it.

**Changed later on 2026-12-21 (`swamp.js` v2).** Caro refreshed and saw nothing for the first minutes, and asked for more swarming. Changes:
- The first sticker now comes 15 to 25 seconds after the page opens (was 1 to 3 minutes).
- Pop-ups come as a swarm half the time (was a quarter), of 4 to 7 windows (was 3 to 5).
- Up to 12 windows can be open (was 8).
- Pop-up timing is unchanged: the first 2 to 6 minutes in, then every 10 to 25.

The jsdom checks were updated to the new numbers and one was added for the swarm share: 36 OK.

**Removal scheduled.** A one-off desktop scheduled task (`remove-swamp-prank`) runs on 2026-12-24 at 12:00 Cairo time, after midnight on the 23rd in every US time zone. It deletes `docs/swamp.js`, `docs/swamp/`, the script line and the switch in `docs/buddy.js`, runs the Worker tests, records it here, pushes to `main` and checks the live site. It keeps the press-F5 check.

**Still to do.** A manual look on the live site with `?swamp=swarm` and `?swamp=stickers`.

## 2026-12-21 — "Merge all eligible" count times out: cause found, index added, retry deployed (sql/068 run)

**Author.** Caro (with Claude).

**Objective.** Find out why `GET /admin/match-reviews/merge-all-preview` fails at the 8 s database limit, and propose the smallest fix.

**Cause.** Reading from disk, not the calculation. Measured read-only on production (counts and timings only):

- The count itself: 2.9 s, then 1.2 s when repeated. It failed at 9.0 s earlier the same day.
- `registry_merge_next_batch()`, which reads the same tables: 7.5 s, then 1.2 s, then 7.0 s a few minutes later.
- Counting the rows of `lead_group_members` failed at the 8 s limit, then took 0.6 s.
- 92,918 of the 100,739 pairs in `registry_match_candidates` fit the merge rules, so nearly all are checked each time, although 0 are waiting to be merged now.

On a throwaway PostgreSQL 18 with invented data at production size, one call read 53 MB into an emptied cache. 31 MB of that was `lead_group_members`, read whole for two short columns because no index holds both. The query plan was sound: 0.4 s with the data in memory, and 0.8 s with 30,478 pairs waiting.

**Actions Completed.**

- `sql/068_group_lookup_index.sql` (new): one index on `lead_group_members (npi)` that also holds `group_id`, 3.3 MB locally. `registry_merge_preview()` is not changed.
- `sql/README.md`: 068 added.

**Local result.** Read from an emptied cache by one call: 53 MB before, 22 MB after (82 and 52 MB with many pairs waiting). The merge batch gains the same. `total`, `blocked` and `mergeable` were identical for 11 sets of rules on mixed data (up to 38,278 pairs, 4,153 blocked, NPIs without a group, several owners, stray lead rows). File run twice without error. With the data already in memory there is no clear difference in speed.

**Limits.** The gain on production is not measured. Less than half the reading should bring a slow call under 8 s, but the disk speed there varies a lot. The separate `vacuum` line is needed: without it the local test still read the whole table. Moving 5,000 members to another group took roughly twice as long with the index (0.5 s to 1.0 s); single claims and merges move only a few.

**Checks.** Worker tests 500 OK before the retry.

**Database / System Result.** One index added on production by the user (sql/068). Otherwise read-only requests. The local database was deleted.

**Safety Status.** No data, claim or ownership change.

**Update, same day: sql/068 run by the user, with the vacuum line.** Timed read-only on production afterwards, 0 pairs waiting. The count answered 5 of 5 times: 7.5 s on the first call, 1.3 s when repeated at once, then 4.8, 4.5 and 5.2 s after gaps of about 2.5 minutes. The merge batch took 0.9 s with the data in memory. Before the index the batch, which reads the same tables, took 7.0 to 7.5 s after a gap. So it is better, but 7.5 s is close to the 8 s limit and a timeout can still happen. That the index is in use was not checked directly.

**Retry added, same day.** `getRegistryMergePreview` in `worker/src/repos/adminRepo.js` asks once more when the count times out, and only then; two timeouts still give the error. The page waits up to 120 s, so there is room for it. Worker tests 503 OK with the deployed duplicates fix (sql/067) merged in.

**Deployed 2026-12-21.** Approved by Caro. Worker version `d284f843-accc-4a76-a9bd-4f5e7a6e8d05` (before it: `0e639b38`), `/health` OK, the count still refuses a request without a sign-in. The retry has not been seen working on a real timeout.

## 2026-12-21 — Duplicates list times out: cause found, sql/067 run, first read still slow (Worker deployed)

**Author.** Caro (with Claude).

**Objective.** Make Admin > To review > Duplicates load quickly and stop timing out (28 timeouts since 2026-12-01).

**Cause.** Measured read-only on production, counts and timings only: `identity_review_candidates`, the part that compares leads, took 7.7 to 8.7 s, and later the same day 6 of 6 reads of the two views hit the 8 s limit. The held-claims part of the list takes under 1 s including the network. Measured on a throwaway PostgreSQL 18 with invented data at production size (275,000 providers, 7,540 active leads): of 3.9 s, 3.2 s went on calling `identity_candidate_keys()` once per lead, 0.4 s on the "already decided" check, 0.1 s on pairing. The cost grows with active leads (7,544 on production now). The Worker then read the whole list a second time only to learn it had ended.

**Actions Completed.**

- `sql/067_review_candidates_one_pass.sql` (new): replaces that one view. Same four key functions and the same rules, but one join to `npi_records` instead of a function call per lead, as sql/057 did for claims. Has a read-only check to run first.
- `worker/src/repos/adminRepo.js`: for this list only, a page of under 100 rows ends the reading. Longer lists are read as before. `{ count: "exact" }` was not used because the count needs another pass over the view.
- `sql/README.md`: 067 added.

**Local result.** Median of 9 alternating runs: the view 2.3 s before, 0.5 s after; with the "already decided" check 1.9 s before, 0.8 s after. Old and new rows identical (2,891 pairs, 182 in the list, 0 differences either way), and the keys of all 11,394 lead NPIs too, including NPIs missing from `npi_records`, blank names, accents and stray spaces.

**Who else reads these views.** `bulkMergeEligibleMatchReviews`, the duplicates count in Insights and `scripts/merge_duplicates.py` read `identity_review_queue`: same rows, sooner. Claims (`claim_leads`) do not read either view. `merge-all-preview` does not either: it runs `registry_merge_preview()` (sql/035), so its timeouts have another cause and this does not fix them. One read of it today also failed at the 8 s limit.

**Checks.** Worker tests 502 OK (2 new). Not measured on production after the change: the gain there may be smaller. On 2026-11-02 the same change to the claim step was 2.2 times faster on production, against 4 to 5 times here.

**Update 2026-12-21, after Caro ran sql/067.** The check on production: 7,377 rows both ways, 0 and 0 differences. The list timed read-only from outside, network included (1 row in it):

- Soon after the change: failed at 9.4 s, then 7.9, 7.4, 1.5 and 2.3 s.
- After 5 idle minutes: the lead pairs alone 5.3 s, then the full list 1.0, 0.8 and 0.8 s.
- After 15 idle minutes: the lead pairs alone 4.8 s, then the full list 1.2, 0.9 and 0.9 s. A 13-row table read just before took 13.9 s, so something besides this view was slow at that moment.

Repeated reads are now about 1 s, where 6 of 6 failed before. The first read after a quiet spell is still slow, most likely because the provider rows come from disk (inferred: the database's own plan was not read). A first read can still time out.

**Database / System Result.** sql/067 run by Caro on 2026-12-21: one view replaced, no data changed. Otherwise read-only queries. The local database was deleted.

**Safety Status.** No claim, ownership or data change.

**Deployed 2026-12-21.** Approved by Caro. Worker version `0e639b38-00f0-43b8-b566-c4fc2996d3af` (before it: `994f636c`), `/health` OK, the list still refuses a request without sign-in. Pushed to main. The list was not opened in the signed-in app.

**Still to do.** Count the timeouts of `GET /admin/match-reviews` in the event log after a few days; if they continue, store each lead's keys instead of working them out at every read.

## 2026-12-21 — "Do next" opens the people who are behind; count timeouts checked (live)

**Author.** Caro (with Claude).

**Objective.** "12 callbacks are overdue, See who" opened the whole team. It should show who. Also check whether the 2026-12-17 count fix worked.

**Actions Completed.**

- `docs/insights.js` (v19), `docs/style.css` (v126): "See who" lists only the people with overdue callbacks, or only those who did nothing in the app this week, worst first. Each has View leads and, for a super admin, Write note with the words ready to change. The names come from the same numbers as the count; callbacks on accounts outside the team list are mentioned under it.
- A note being written is no longer wiped when numbers finish loading.

**Count timeouts.** Read from the event log. Since the fix: 2 in 52 searches (2026-12-17 to 21). On 2026-12-17: 27 in 76. No further change needed.

**Found, not fixed.** The duplicates list in To review (`identity_review_queue`) takes 7 to 9 s against an 8 s limit, for 1 row: 28 timeouts since 2026-12-01. Opening it also asks a second time only to learn there is no next page. Not caused by the rebuild.

**Checks.** Worker tests 500 OK, page run in jsdom: no errors. Local preview (invented people) clicked through, light and dark, 320 to 1920 px. No note was really sent.

**Database / System Result.** None. Read-only queries of the event log and the review list.

**Safety Status.** No API, schema, claim or ownership change.

**Deployed 2026-12-21.** Approved by Caro; pushed as `9fba29b`. The live site was confirmed serving insights v19 and style v126. No Worker change. The advent commit waiting in the same folder was not part of it.

**Still to do.** A manual check with real data.

## 2026-12-21 — Insights and Admin rebuilt with far less on them (live)

**Author.** Caro (with Claude).

**Objective.** Caro: the two pages "have a lot of text and don't make sense". Insights now answers "how are we doing?"; Admin is where an admin acts. Built from the mockup Caro approved.

**Actions Completed.** Frontend only.

- Insights (`docs/insights.js`, rewritten): five tabs became three. Summary: one sentence on how it is going, four numbers against the period before, up to three things to do next (each with its button), one chart. Team: one row per person with a status (away, overdue, never called, on track), opening for the rest; it joins Admin's "Team activity" and "User activity" with Insights' "People". Leads: claimed to signed, one "Who signs most" list for specialty, state (with the map) or rep, one block for why they say no, why they sign and who bills for them now.
- Comparison: a finished period is held against the one before it. "This week" is still going, so it is only called ahead when it already is, and otherwise says "so far". On a Monday the page opens on last week.
- Admin (`docs/admin.js`, new): To review, Old leads, People, Settings. To review shows one queue and one item at a time, with arrows; the list for merging in bulk is one press away. "Give to" buttons name each owner of a conflict and still open the dialog that asks for a reason.
- Settings (`docs/controls.js`): a list of rows that open in place. App health (connections, failed requests, searches that found nothing, features used) and the phone call log import moved there from Insights.
- Explanations sit behind a small "?" beside a title.
- `docs/stale.js` ("Old leads"), `docs/superhome.js` (links), `docs/app.js` (shorter review wording), `docs/index.html`, `docs/style.css` (rules nothing uses any more removed). `docs/team.js` and `docs/adminfold.js` deleted; their work is in `insights.js` and `admin.js`.
- `admin/team-activity` is now asked twice when Insights opens (the chosen weeks, then the days before), one after the other.

**Checks.** Worker tests 497 OK. The page was run in jsdom with invented data: no errors. At Caro's request the local preview (invented people and leads) was looked at in light and dark, clicked through, and measured from 320 to 2560 px wide with every part open. Not checked against real data.

**Database / System Result.** None.

**Safety Status.** No API, database, claim or ownership change. The same confirmations stand before a merge, a hand-over or a change of status.

**Deployed 2026-12-21.** Approved by Caro; pushed as `48466f6`. The live site was confirmed serving the same files (style v125, app v92, admin v1, insights v18, controls v16). No Worker change.

**Still to do.** A manual check with real data. A "signed this week" number needs a server change (signings are not counted by week).

## 2026-12-17 — The count of leads left times out less (deployed)

**Author.** Caro (with Claude).

**Objective.** `GET /search/insights` ("left for you") timed out 27 times on 2026-12-17, against 2 the day before.

**Cause.** Measured read-only on production. The database has 8 seconds for a count, and is slow the first time it reads a search's rows: NY and NJ took 5.0 s first and 0.5 s the second time; the broadest searches (over 40 states) took 4 to 7 s for each half of the count. The business-wide "already shown" check (sql/064, 2026-12-16) roughly doubled that first read, but it is not the only cause: there were 18 timeouts on 2026-12-01. The page also started a new count at every filter change while the old one was still running: 21 of the 37 timeouts since 2026-12-10 overlapped another by the same person. Replays run for the two fixes below ended a few minutes before the 20:13 UTC timeouts and may have added to those.

**Actions Completed.**

- `docs/app.js` (v91): one count at a time. Filter changes made meanwhile are counted once, with the latest filters. Quick picks are counted after it, not beside it.
- `worker/src/services/searchInsights.js`: a count that times out is asked once more. Suggestions for an empty search stop at the first timeout, as quick picks already do.

**Checks.** Worker tests 497 OK (5 new in `worker/test/leadCount.test.js`, two of them on the real page code). Not checked in a browser. Whether timeouts drop can only be seen in the log after release.

**Database / System Result.** None. Read-only measurements.

**Safety Status.** No schema, claim or ownership change; repeat leads stay hidden as before.

**Deployed 2026-12-17.** Worker version `157a42ad-fe03-4353-af01-1bf74a1dc275`, `/health` OK; pushed as `a725cdf`; live site confirmed serving app v91.

**Still to do.** Manual browser check, then compare the timeouts per day. If the broadest searches still time out, split the count and the "already shown" check into two database calls (needs a SQL file). Separate: one claim (`POST /export/sheets`) hit the same 8-second limit at 20:13:44 UTC on 2026-12-17, the only one in three weeks.

## 2026-12-17 — Prospect keeps searching until it has the number of leads asked for (live)

**Author.** Caro (with Claude).

**Objective.** After the 50-lead fix below went live, the search log still showed broad searches coming back with 0, 14, 1, 3 and 4 leads.

**Cause.** One request reads at most 30 pages. When a rep changes a filter, the first pages are mostly leads already shown to them or claimed, so the request can end before it reaches a new one. With 0 the page said "No leads matched" and hid Search more, although leads were waiting further on.

**Actions Completed.** Frontend only.

- `docs/searchfill.js` (new): carries on from where the last request stopped until the limit is reached or the list ends. At most 6 requests, and no new one after a minute. Search more and Rescan do the same.
- `docs/app.js` (v90): uses it, shows "Found 14 of 50 so far, still looking…", and keeps what was found if a later request fails. If nothing new turned up but the list has not ended, it says "Nothing new yet" and keeps Search more.

**Checks.** Worker tests 492 OK (8 new in `worker/test/searchfill.test.js`, three of them on the real page code). The short searches from the log were replayed against production data with every write blocked: 0 became 50 (16 s and 24 s), and the one with "last updated" years went from 0 to 30, which is everything left (42 s). Full first answers are as quick as before. Not checked in a browser.

**Database / System Result.** None. Read-only checks.

**Safety Status.** No schema, claim or ownership change. Each extra request is logged as a search of its own, so "searches" and "empty searches" in App insights will count higher.

**Live 2026-12-17.** Pushed as `6b2c9a8`; live site confirmed serving app v90 and searchfill v1. No Worker deploy needed. That commit changed this file's line endings by accident; the next one restores them.

**Still to do.** Manual browser check. Separate and not looked into: `GET /search/insights`, the count of leads left, timed out 24 times on 2026-12-17.

## 2026-12-17 — Admin, Insights and call mode in the new look (deployed)

**Author.** Caro (with Claude).

**Objective.** Give the three remaining screens the look Today, Prospect and Claimed got, and make them fit every screen size. Nothing a person could see or do before is removed.

**Actions Completed.** Frontend only (`docs/style.css`, `index.html`, `app.js`, `team.js`, `stale.js`, `controls.js`, `adminfold.js`, `insights.js`, `callmode.js`, `callbrief.js`).

- All three: every bare link is a button or a pill, headings are sentence case, choices are pills with their name inside, and company names and cities show in title case (display only). Links that sat inside sentences are buttons at the end of their card.
- Admin: each section is a white card on the page instead of boxes inside one big panel. Each review queue is its own card with the number waiting beside its name. Conflicts and possible duplicates are plain rows with thin lines. Stale leads has one row of filters and one row of actions that shows how many are ticked. Scheduled and expired helper notes are no longer red.
- Insights: the numbers are one joined strip, text is larger, and the daily chart has its dates in ordinary text so they can be read on a phone. The charts use one teal and neutral tones.
- Call mode: round Call button, other numbers as pills that call and copy, notes and statuses in cards, the next leads in a card. "Save & next" had dark text on teal; it is now readable. The call brief's sections are cards.
- The call brief's scripts and follow-up emails now write the company and city as a person would, not in the registry's capitals.
- Tables turn into small cards where their card is narrower than 720px (a CSS container query on `.ins-table`, so it follows the room the table has). A row's button then sits beside its name.
- `worker/test/callShuffle.test.js`: its stand-in page has the three name and website helpers call mode now uses. No Worker code changed.

**Checks.** Worker tests 484 OK. The page was run in jsdom with invented data: no errors. At Caro's request the local preview, with invented people and leads, was looked at in light and dark, and folding, sorting, ticking and the admin dialogs were clicked through. The three screens, the admin dialogs and the call brief were measured from 320 to 2560 wide, with the side menu open and folded, and call mode also on a phone held sideways: nothing runs off the screen or out of its box. Not tried on a real phone or against live data.

**Database / System Result.** None.

**Safety Status.** Display only. No API, database, claim or ownership change.

**Deployed 2026-12-17.** Approved by Caro. Pushed as `80c0593` (frontend only, no Worker deploy); the live site serves style v124, app v89 and call mode v21, and all nine changed scripts and styles match the commit.

**Still to do.** Manual check with real data, and on a real phone.

## 2026-12-17 — Today, Prospect and Claimed leads redesigned (deployed)

**Author.** Caro (with Claude).

**Objective.** The two lists had become crowded with tags, filters, buttons and underlined links. Make them easy to read without removing any information or function a rep uses. The look follows Caro's Saleoo mockups: white cards, thin lines, one large number per list, initials and pills.

**Actions Completed.** Frontend (`docs/app.js`, `index.html`, `style.css`, `leadgroups.js`, `leadintel.js`, `leadnotes.js`, `refineclear.js`, `kwfold.js`, `today.js`, `buddy.js`, `buddy-fun.js`, `related.js`) and one read-only list filter in the Worker (`worker/src/lib/leadView.js`, `worker/src/repos/leadsRepo.js`).

- No bare links on these pages: every small action, phone number and website is a button or a pill. The teal stays for the main button and for what is switched on.
- Both pages share one layout: the lead count in large type with a few counts beside it, the buttons on the right, and one row of filters under them. The Claimed search box, status and "Good time to call" moved into that row, and the overdue banner became a red count.
- Rows: initials, name, then the contact and one tag with "+N" for the rest. Medicare claims show only while sorting or filtering by them. The number is a pill that calls, with copy inside; whether it is the main line is on hover. Claimed shows what the last note says, not its timestamp, and the note box appears when you point at the row. The Claimed and Updated dates start hidden ("View" brings them back). Registry names and cities show in title case (display only).
- Opened leads: Call, Copy, Call brief, Website and Map sit in the header. Below are two columns of sections that fold; each folded section says what is inside, and what a person opens or folds is remembered on their device.
- Search form: every field is visible. Lookup is one wide box at the top; exclude keywords have their own line with their actions as buttons.
- Filters: one dropdown per subject (Contact info, Medicare, Time in business, Team history), each with a count of those switched on.
- Export, Send to Disconnected and Return to Prospect are under "More". On Claimed, "Columns" is now "View" and also holds Group by business and Notify me.
- Fixed: the Claimed table stopped short of the card's right edge while columns were hidden.
- The counts filter the list; a second click shows everything again. Claimed ("overdue", "due today", "with a reminder") asks the server, one at a time, earliest callback first, through the new `callbacks=due|withReminder` on `GET leads/page`, which reuses the rule that produced the count. Prospect ("with a phone", "bill Medicare") narrows the page on screen, so those two counts are now per page, not over every page fetched. Opening one lead from Today, search or the helper switches a count off first.
- Leads under a heading that already names the company lead with their city; the street takes the Location cell.
- The helper rests small on the two lists, moves aside while the page scrolls, and the list ends above her.
- Where the table has less than about 1,040px (phones, tablets, small windows, or a laptop with the side menu open) each lead is a card (name, place, status, Call button, callback, last note) instead of columns that run together or scroll sideways. It is the same table, laid out by a CSS container query on `.table-wrap`, so it follows the room the list has, not the window. Phones and tablets each have their own card layout. On phones, and phones on their side, the toolbars scroll away with the page.
- Today follows the same look; its greeting shows what is due as counts that jump to each list. The super admin Home shares the styles.
- To add a tag, put it in `prospectTags` or `claimedTags` in `docs/app.js`, in order of importance.

**Checks.** Worker tests 478 OK (one new, for the callback counts). The page was run in jsdom with invented data (search fields, filters, rows, card sections, call log, note editing, clickable counts): no errors. At Caro's request the local preview, with invented leads, was looked at in a browser in light and dark at desktop widths and in light at phone width (390). Today, Prospect and Claimed, with a lead open and closed, were also measured in the preview at 20 widths from 320 to 2560, with the side menu open and folded and with the optional date columns on: nothing runs off the screen or into the next column. Not tried on a real phone or against live data.

**Database / System Result.** None.

**Safety Status.** No database, claim or ownership change. The new filter only narrows a rep's own list, and values outside the two allowed ones are ignored.

**Deployed 2026-12-17.** Approved by Caro. Worker version `0474c0e8-440a-4795-8ecc-e8089c8faa74` first, then pushed as `862746c`; `/health` OK and the live site confirmed serving style v123 and app v88. The first Worker deploy (`3e89b0ae`) was replaced 27 seconds later by the Shuffle fix's deploy, so the Worker was deployed again from a clean copy of `main` holding both. Worker tests 484 OK on that copy.

**Still to do.** Manual check with real leads, and on a real phone and tablet.

## 2026-12-17 — Prospect returned 30 leads or fewer for a limit of 50, and Shuffle looked dead (deployed)

**Author.** Caro (with Claude).

**Objective.** Agents reported that a search with the limit at 50 often brings back far fewer, and that Shuffle in call mode does not work.

**Cause, limit.** A plain search runs one query per state and specialty pair, at most 30 per search, and took an even share of the limit from each. With more than 30 open pairs the share was one lead, so a search could never show more than 30, and fewer once some pairs had nothing new. The rest of each page it had already read was thrown away. The event log shows it: one rep's many-state searches on 2026-12-17 returned 27, 29, 29, 30, 30, 29.

**Cause, Shuffle.** It reordered only the leads after the one on screen, and that list is at the bottom of the panel, so nothing visible changed. A second press switched it off, and because the setting is remembered, the first press in a later session could do the same.

**Actions Completed.**

- `worker/src/services/companyService.js`: keeps taking even shares from the pages already read until the limit is reached or the pages run out. No extra queries; bookmarks still move only past what was looked at.
- `docs/callmode.js` (v20): every press of Shuffle gives a new random order, puts a different lead on screen and says so. "In order" appears beside it to go back. A lead already dialled, or with a result, callback or note entered, stays on screen until it is saved or skipped. A lead sent to Disconnected automatically is now marked by the lead, not by its place in the list.
- Tests: `worker/test/callShuffle.test.js` (new, runs the real call mode file) and one in `searchFlow.test.js`.

**Checks.** Worker tests 483 OK on a clean copy of `main`. Saved searches of the last three days were replayed against production data with every write blocked: the ones that gave 30 and 21 now give 50, and seven searches in a row on the two broadest gave 50 each time. Not checked in a browser.

**Still short on purpose.** A search that has really run out still returns fewer. Most other short results in the log are narrow searches (one or two states with "last updated" years) where the rep has already been shown everything.

**Database / System Result.** None. Read-only checks.

**Safety Status.** No schema, claim or ownership change.

**Deployed 2026-12-17.** Pushed as `3e808ff`; Worker version `ffd272ea-d239-4a1f-a3f1-9a0ee4cd03a7`, `/health` OK; live site confirmed serving call mode v20. That commit also changed this file's line endings by accident; the next one restores them.

**Still to do.** Manual browser check. Released from a clean copy of `main`; the unreviewed redesign of Today, Prospect and Claimed is not part of it.

## 2026-12-16 — Medicare Advantage label, filter and loader (sql/066 run, deployed and Great Plains loaded 2026-12-17)

**Author.** Caro (with Claude).

**Objective.** Label suppliers listed in an insurer's Medicare Advantage network and let reps search for them. Phase B of [`MEDICARE_ADVANTAGE_DATA_PLAN.md`](../plans/MEDICARE_ADVANTAGE_DATA_PLAN.md).

**Actions Completed.**

- `sql/066_ma_network_listings.sql`: listings and staging tables, `apply_ma_network_listings(run)` (one insurer at a time), and the filter key `medicareAdvantage`.
- `scripts/nppes_ingest/ma_networks.py`: reads insurers' published provider files, or looks our equipment suppliers up in UnitedHealthcare's directory. Only listings in the supplier's own state are kept.
- Worker: `maListingsRepo.js`; searches, claimed leads and Today carry `medicareAdvantage`; filter, bookmark and capability.
- Frontend: insurer names on the card, call panel and call brief; tag in Prospect and Claimed; filter checkbox among the Prospect filters. Released on the existing layout, without the Prospect and Claimed redesign from another session (Caro's choice), which is still uncommitted.
- `AGENTS.md`: removed the reminder about "Add a teammate's keywords". Caro confirmed it works in the browser, along with the Medicare-revoked tag and switch and the "No Medicare billing on record" filter.

**Checks.** Loader tests 14 OK; Worker tests 477 OK (6 added). SQL run twice on a throwaway local PostgreSQL 18: other searches get identical text, insurers don't affect each other, and short, older, incomplete and repeated runs are refused. Dry run on the Great Plains file: 245 of our providers listed in their own state. Three read-only requests to UnitedHealthcare's directory for plan counties; no supplier was looked up.

**Database / System Result.** sql/066 has been run in Supabase. Commit `7853e96` pushed to main; Worker version `95dc5776-f7bc-455d-8ab7-d299ae201ce8`. Checked read-only: both tables exist and are empty, the filter runs on production (Nebraska, 1.9 s, 0 results), a normal Florida search still works (3.2 s), and the live site serves the new files.

Great Plains Medicare Advantage loaded 2026-12-17 with Caro's OK: run `f2ddc4d1-9c69-4e00-a69c-ad1d756a8f21`, 245 listings written, plan year 2027, staging emptied. Production searches with the filter: NE 76, SD 44, MN 44, IA 38, ND 18 (0.7 to 2.3 s); in Nebraska 48 of the 76 have no regular Medicare billing on record.

**Safety Status.** Two new tables, one new function, one replaced read-only function. Leads are never changed. Rollback is in the SQL file.

**Still to do.** A manual browser check. (Caro read UnitedHealthcare's API terms on 2026-12-17; its lookup is in the 2026-12-22 entry.)

## 2026-12-16 — Prospect filter "No Medicare billing on record" (sql/065 run, deployed)

**Author.** Caro (with Claude).

**Objective.** Reps want leads beyond regular Medicare billers. Most equipment suppliers in the app have no published Medicare billing (512 of 600 sampled) but nothing labels or finds them. Phase A of [`MEDICARE_ADVANTAGE_DATA_PLAN.md`](../plans/MEDICARE_ADVANTAGE_DATA_PLAN.md).

**Actions Completed.**

- `sql/065_no_medicare_billing_filter.sql`: the sql/052 wrapper plus one optional clause, `coalesce(e.total_claims, 0) = 0`.
- Worker: `noMedicareBilling` in `searchFilters.js`, its own bookmark in `searchProgressRepo.js` (other bookmarks unchanged), and a capability in `searchInsights.js`.
- Frontend: checkbox, filter chip and a grey row tag, all hidden until sql/065 is run; it and "Active Medicare biller" / "Min Medicare claims" switch each other off. Card and call brief wording changed to "No Medicare billing on record", with what it can mean.

**Checks.** Worker tests 471 OK (5 added). SQL run twice on a throwaway local PostgreSQL 18: other searches get identical text, the filter and "Active Medicare biller" split a state exactly in two, lookups ignore it, only the service role can run it. On production (read-only): first page with a count took 2.9 s for FL, 1.7 s for TX, 1.0 s for CA, with no Medicare billers in the results. Not checked in a browser.

**Database / System Result.** Pushed as `323181a`; Worker deployed, version `4c6dd807-6ac5-4ae2-8b0e-5d0996475c69`; live site confirmed serving app v85. sql/065 found installed on production on 2026-12-16.

**Safety Status.** Replaces one read-only function; no table or data touched. Rollback: run sql/052 again.

**Still to do.** Manual browser check.

## 2026-12-16 — Agents still seeing the same leads: "already shown" now follows the business (sql/064 run, Worker deployed)

**Objective.** Agents still reported repeats after the 2026-12-02 fix (sql/059). Find the real reason and fix it.

**Cause.** Prospect remembered NPIs, not businesses. A business with several locations has several NPIs, and each one came back in a later search as a new lead. Rebuilt every Prospect search since 2026-12-03 read-only (about 10,100 cards). Cards whose business an earlier search had already shown the same rep (same saved group, same official and official's phone, or same name and official): Nora 1,156 of 5,681 (20%), Jasmine 337 of 2,923 (12%), Selene 311 of 1,380 (23%), Kaity 33 of 135 (24%). The exact same NPI repeating was under 2% of cards, nearly all in five searches; "Start over" being left ticked would explain those, but the app does not log it.

**Actions Completed.**

- `sql/064_lead_shown_business.sql`: remembers each shown business per rep and adds `lead_shown_or_related`, which also skips other locations of a shown business. "Left for you" counts the same way.
- `worker/src/repos/leadShownRepo.js`: uses it, and falls back to sql/059 when sql/064 is not installed. The fallback now asks in parts of 1,000: the API cuts a set of rows off at 1,000, so a very broad search could have let shown leads through.
- Decided by the user: a big chain shows once per rep, not once per branch; "Start over" keeps staying ticked after a search.

**Checks.** Worker tests 466 OK (2 added). sql/064 run twice in a throwaway local Postgres 16: matching rules, another rep unaffected, dismissed group members ignored, counts, grants. With 330,000 providers and 123,000 shown rows: backfill 12 s, lookup of 200 leads about 15 ms, of 3,000 up to 1 s. Not checked in a browser.

**Database / System Result.** sql/064 run by the user; Worker version `0da103b9-03ce-4edb-ba3b-aa3493dbe406`, `/health` OK. Checked read-only on production: of 118 Nordstrom locations Nora had seen 41 and 114 are now skipped; of 21 Fuller Rehabilitation locations, seen 11, all 21 skipped. A chain that lists several different owners can still appear once per owner (Jasmine had seen 3 of 932 Hanger locations; 185 are skipped). Size not measured (estimate 18 MB).

**Safety Status.** One table added and two functions replaced; no lead, claim or group data changed. Not yet checked in a browser or confirmed by an agent.

## 2026-12-16 — Medicare Advantage network files tested (research, nothing built)

**Author.** Caro (with Claude).

**Objective.** Find out whether Medicare Advantage plans' public provider files list equipment suppliers and match ours.

**Actions Completed.** Downloaded one insurer's file to a temporary folder (Great Plains Medicare Advantage, `H7511_MAPROVIDERS.json`, 8.5 MB) and matched its NPIs read-only: 110 equipment or prosthetics suppliers listed, 105 of them in `npi_records`. Then looked for the large insurers: UnitedHealthcare's public directory answers and lists about 7% of sampled suppliers (13 of 180); Humana, Elevance and Molina refuse automated requests. A wider sample of 600 (15 states) found 34 listed, 25 of them in an MA network, and 512 with no regular Medicare billing on record. Plan, findings, limits and options: [`MEDICARE_ADVANTAGE_DATA_PLAN.md`](../plans/MEDICARE_ADVANTAGE_DATA_PLAN.md).

**Database / System Result.** None.

**Safety Status.** Read-only.

## 2026-12-15 — Supabase egress 5 GB over: background refreshes cut (deployed)

**Author.** Caro (with Claude).

**Objective.** The Supabase project is over its monthly egress allowance by 5 GB. Find the likely cause and reduce it.

**Actions Completed.**

- Measured response sizes read-only with small samples. The Supabase usage page was not available here, so the split by source is an estimate, not a reading.
- Likely main cause: Today read every column of all of a rep's leads every 30 seconds, including while the browser tab was in the background. A lead is about 234 bytes gzipped (1,261 plain). For 1,859 leads that is about 435 KB per refresh, about 52 MB per hour the tab stays open. Three reps hold 1,859, 1,599 and 956 active leads. Claimed and Admin also refreshed every 30 seconds in the background.
- `docs/app.js`, `docs/today.js`: nothing on those three screens refreshes while the tab is hidden; coming back refreshes at once if one was missed. Today and Admin every 5 minutes, Claimed every 90 seconds (all were 30 seconds). Refreshes after a rep's own change are unchanged.
- `worker/src/repos/leadsRepo.js`: Today selects only the columns `toLeadDTO` reads (154 bytes per lead gzipped, 34% less). `worker/test/leadColumns.test.js` fails if the two lists drift apart.
- Estimate for the same rep with the tab in view: about 52 MB to about 3.4 MB per hour.

**Checks.** Worker tests 461 OK; `node --check` on both scripts. Not checked in a browser.

**Database / System Result.** None. Read-only measurements.

**Safety Status.** No schema or data change. A teammate's change can take up to 5 minutes to show on an open Today or Admin screen, 90 seconds on Claimed.

**Deployed 2026-12-15.** Pushed to `main` as `5a88a81`; Worker version `8764230f-250d-49ae-9c9e-6b600fc7e168`. Tabs already open keep the 30-second refresh until they are reloaded. The effect has not been measured yet: compare daily egress on the Supabase usage page before and after this date.

## 2026-12-15 — Merged 23 same-name duplicate pairs after the December NPPES import (script, production)

### Objective

Check whether the providers added by the 2026-12-14 import were cleaned for duplicates, and merge the clear duplicates that were left.

### Actions Completed

- Checked read-only: the 2026-12-13 full release (run 0966620f) inserted 1,946 providers. The match list was rebuilt after it, and 493 pairs were merged under Caroline Richards on 2026-12-14.
- Still pending before today's merges: 2 lead pairs and 70 provider pairs (the four `AUTO_MERGE_KEYS` matches only).
- Merged the same-name pairs only, through `merge_identity_pair_if_safe`: 22 recorded under Ben Arthur (one-off script using the helpers in `scripts/merge_duplicates.py`).
- Ben also ran `scripts/merge_duplicates.py --apply` at the same time. It merged 1 pair (TRISTATE DME LLC, recorded under Caroline Richards), then stopped on a connection timeout during the provider merges.
- Not merged: SOUNDVIEW MEDICAL SUPPLY, LLC (different agents own the NPIs or others in their groups); 3 MEIJER pairs and 1 TIDALHEALTH ATLANTIC pair (the merge function reports them as already decided, though they still appear in the pending batch).
- Not attempted by the one-off script: 44 provider pairs with different business names but the same official and phone.

### Database / System Result

23 merges written by `resolve_identity_match` (decision rows and group membership). No schema change. Checked afterwards: 1 lead pair and 48 provider pairs still pending.

### Safety Status

Production write at Ben's request, after a dry run and a review of the pair list. Merges cannot be undone from the app. No DROP/DELETE/TRUNCATE.

### Update 2026-12-15 — different-name pairs merged; 24 pairs found split after an earlier merge

- At Ben's request, ran the 44 different-name pairs through the same function, recorded under Ben Arthur: 20 merged, 24 skipped as already decided, 0 failed. Total for the day: 43 merges (42 Ben Arthur, 1 Caroline Richards).
- Checked afterwards: 24 provider pairs and 1 lead pair (SOUNDVIEW, different owners) still pending.
- All 24 provider pairs have a `merged` decision between their current groups from 2026-10-07 to 2026-10-12, but the two sides are in different groups today. `merge_identity_pair_if_safe` skips them because they are already decided, so neither the script nor a re-run can join them again. Cause not investigated.

**Database / System Result.** 20 more merges (decision rows and group membership). No schema change.

**Safety Status.** Production write at Ben's explicit request. The 24 split pairs were only read, not changed.

### Update 2026-12-15 — why merged pairs split, and a correction on auto-claims (read-only investigation)

- **Correction:** today's merges also changed ownership. The auto-claim step in `resolve_identity_match` (sql/038) claimed 13 leads: 10 CURALTA MEDICAL for Rick Nelson, 2 JETLENSES and 1 TRISTATE DME for Nora Atkins. All were still held by them, status `new`, when checked.
- **Cause of the splits:** `remove_excluded_providers()` (sql/044, run 2026-10-15) deleted flagged providers together with their `lead_group_members` rows, but kept `identity_match_decisions`. On 2026-10-19 `hair` and `dds` were narrowed in `exclude_keywords.txt`, so later imports added some of those providers back, without their groups.
  The old `merged` decision still exists, so `identity_pair_decided` makes the merge function skip the pair for good.
- Evidence: of 119 providers that lost their group record, 112 match the old `hair` (60) or `dds` (52) keywords. The other 7 match no keyword under their current name; a name change since October would explain them, but that was not confirmed.
- Extent: 104 merged pairs (171 providers) are broken with both providers present, all decided 2026-10-07 to 2026-10-12. 24 of them show in the pending batch. No active lead is among the 171 providers.
  Another 25,821 merged decisions involve a provider that is no longer in `npi_records`; those would split the same way if an import brings the provider back.

**Database / System Result.** None from the investigation. The 13 claims above came from today's merges.

**Safety Status.** Read-only. No fix applied yet.

### Update 2026-12-15 — fix written (sql/062, not run) and hooked into the NPPES apply

- `sql/062_restore_merged_groups.sql`: `restore_merged_groups(p_dry_run default true)` re-joins pairs that have a `merged` decision, exist in `npi_records` and are not in one group.
  It skips and reports pairs whose groups have active leads of different agents, or a `dismissed` decision between them. It never claims, releases or reassigns a lead.
- `scripts/nppes_ingest/apply.py`: `run_apply` calls it after the lead sync, so a provider that comes back later rejoins its group. Without sql/062, or on an error, it logs and carries on.
- Tests: the SQL was run in a throwaway local Postgres 17 with the repo's own key and membership functions (dry run changes nothing, apply matches the dry run, chains, different owners, dismissed pairs, ownership unchanged, rerun). Python: 1 test added, 2 updated.

**Database / System Result.** None: sql/062 has not been run on production.

**Safety Status.** Creates one function; nothing changes until it is called with `false`. Run the dry run first and read `skipped` and `leads_regrouped`.

### Update 2026-12-15 — sql/062 run on production; all split pairs re-joined

- Installed `sql/062_restore_merged_groups.sql` through the Supabase CLI and ran the dry run. The group records and leads were identical before and after it.
- Applied with `restore_merged_groups(false)` after Ben approved the dry run: 104 pairs found, 70 joined directly and 34 along with them, 0 skipped. 106 memberships created; 5 existing memberships ended in a different group.
- Checked afterwards: all 104 pairs are in one group, 0 still split, 0 provider pairs left in the pending batch. All 11,438 leads unchanged (owner, group, status).
- Still open: the SOUNDVIEW lead pair (different owners), and whether JETLENSES and VERSE MEDICAL SUPPLIES are the same company.

**Database / System Result.** One function added; 106 `lead_group_members` rows added and 5 moved. No lead or ownership change.

**Safety Status.** Production write with Ben's explicit approval. The records as they were before are saved outside the repo in `D:\dmedesk-prospector-backups\2026-12-15-restore-merged-groups`.

## 2026-12-15 — Medicare-revoked flag built, loaded and deployed (phase 1)

**Author.** Caro (with Claude).

**Objective.** Flag suppliers whose Medicare billing privileges were revoked, keep them out of searches, and alert on claimed leads that become revoked. Plan: [`MEDICARE_REVOCATION_AND_ENROLLMENT_PLAN.md`](../plans/MEDICARE_REVOCATION_AND_ENROLLMENT_PLAN.md), which lists where the build differs.

**Actions Completed.**

- `sql/063_medicare_revocations.sql`: `medicare_revocations`, `medicare_revocation_staging`, `apply_medicare_revocations(run, alerts)`.
- `scripts/nppes_ingest/revocations.py` and `monthly_refresh.ps1 -Revocations`. `discover_latest_dataset` takes a title.
- Worker: `repos/revocationsRepo.js`; searches pass over revoked NPIs unless `showRevoked`; claimed leads and Today carry `medicareRevocation`. A lead with two open provider alerts now lists both (only one was shown before).
- Frontend: red "Medicare revoked" tag in Prospect and Claimed, first item on the card with the dates and reason in plain words, same line in call mode and the call brief, "Include Medicare-revoked" switch, "N revoked by Medicare, hidden" beside the result count, own wording in Provider changes.

**Checks.** Ingest tests 107 OK; Worker tests 460 OK. SQL run on a throwaway local PostgreSQL 18 with `sql/001` and `sql/019`: first load silent, additions, reinstatements, changed dates, alerts (claimed and not disconnected only), rerun, all four refusals, grants. Loader dry run against CMS: 8,620 rows, 7,377 providers, 128 without a valid NPI, 1,115 older revocations of the same NPI. Read-only check: 4 of our 1,535 revoked providers are still enrolled as DME suppliers. Not checked in a browser.

**Database / System Result.** Two tables and one function added, 7,377 rows loaded and the Worker deployed (see the updates below).

**Safety Status.** Adds two tables and one function; nothing existing is altered. The apply deletes only rows of its own list that CMS dropped, with history kept, and refuses a list under 90% of the current one. No lead is released, regrouped or changed.

**Update 2026-12-15, live data.** The migration was written as `sql/062` and renumbered to `063` because `sql/062_restore_merged_groups.sql` landed the same day; Caro ran it in the Supabase SQL editor. First load, run `fa94f8e0-f539-4115-92f0-2c501fc85206` (`--apply --no-alerts`): 7,377 inserted, 0 alerts, staging empty. 1,535 are in `npi_records`; 191 are claimed leads, of which 72 are not disconnected (7 owners). Code pushed to `main` (`2e0e98e`); tests after the rebase: 108 ingest, 460 Worker, all OK. During the load and the checks, single reads took 3 to 36 seconds at random, on several tables; connecting to the host was fast. Cause not found.

**Deployed 2026-12-15.** Worker version `8029333b-1734-44f5-af81-262dadef4add`, from `main` at `01b47bb`. This also carries Ben's "Add a teammate's keywords" Worker code if it was not live before.

**Still to do.** Check by hand in the browser, and give admins the list of the 72 active claimed leads (query at the end of `sql/063`).

## 2026-12-14 — December 2026 NPPES + deactivation + CMS Medicare loaded; retry-safe staging

**Author.** Caro (with Claude).

**Objective.** Load this month's NPPES release and deactivation report, refresh CMS Medicare, and plan two more CMS datasets.

**Actions Completed.** Downloaded `NPPES_Data_Dissemination_December_2026_V2.zip` (1,137,535,408 bytes) and `NPPES_Deactivated_NPI_Report_121426_V2.zip` from download.cms.gov/nppes. Dry run of `npidata_pfile_20050523-20261213.csv`: 9,953,620 source rows (+0.6% vs November), 271,182 in scope; rejected individual_provider 7,950,184, taxonomy_not_enabled 1,280,992, keyword_excluded 451,230, missing_name 32. Applied as run `0966620f-a453-4061-94c8-d56497686bd0` (`--release-date 2026-12-13 --expect-rows 9891116 --apply`). The deactivation report (`.xlsx`, 364,229 rows, converted to CSV) first failed staging with HTTP 409 duplicate key on `(refresh_run_id, npi)`: the file has no duplicates; a batch whose upload timed out client-side after the database committed it was retried. That run (`ba7481f6-…`) was rolled back (status failed, 0 rows). Fix: `SupabaseClient.insert(..., ignore_duplicates_on=...)` sends `on_conflict` + `resolution=ignore-duplicates`; `ingest.py` and `medicare.py` staging use it on `refresh_run_id,npi` (in-release duplicates are still rejected before staging). New `scripts/tests/test_supabase_rest.py`, staging assertions in both suites; 94 tests OK. Reran: deactivation run `1fd2104f-4f23-42fc-af37-9b6f7cd4b5b2`, then Medicare run `0d3621c4-0280-4bdf-9969-913eea90600c` (catalog discovery now finds the 2024 dataset directly). Wrote `documentation/plans/MEDICARE_REVOCATION_AND_ENROLLMENT_PLAN.md` (revoked-provider flag and enrollment badge; Medicaid Managed Care reviewed and dropped).

**Database / System Result.** NPPES: 1,935 new providers, 3,942 updated, 264,555 unchanged, 8,990 field-history rows; 192 claimed leads refreshed, 49 change alerts; identity keys 3,019 changed; registry matching 1,824 new pairs, 1,426 no longer match; exclusion keywords flagged 17 (504 held by reps). Deactivation: 97 providers newly deactivated (194 history rows), 374 already deactivated, 363,758 not in scope; 11 claimed leads refreshed, 7 alerts. Medicare: 13 suppliers inserted, 31,926 unchanged, 28,121 not in `npi_records`, 0 alerts.

**Safety Status.** Nothing deleted from the database; groups untouched; `--remove-excluded` not run. Downloaded zips and extracted files deleted after the load. The plan is a draft; nothing from it is built.


## 2026-12-02 — Database ~300 MB over the free limit: November NPPES staging never cleared (sql/060, written, not run)

### Objective

Supabase reports the database about 300 MB over the 500 MB free limit. Find the cause and fix it.

### Actions Completed

- The Supabase connector in this session is linked to a different project ("saleooperations"), so sizes could not be measured with SQL.
  Measured estimated row counts read-only through the app's API (`scripts/.env`, project pcvyrkisvvtiteoiuplg) instead.
- Big tables are about where they were on 2026-10-19 (npi_records 277,927; npi_identity_keys 266,318; provider_field_history 30,325; lead_group_members 64,157).
  The exception is `nppes_refresh_staging`: about 628,000 rows. All of them belong to the two November runs, both `applied`:
  6f5e816c "2026-11-02-full" (~271k) and 022e8c41 "2026-11-09-deactivation" (~357k).
  In September this table held 223 MB of data plus 33 MB of index for 387k rows, so it is the likely cause of the overage (not measured in MB this time).
  Only the loader reads the table, and an applied run never reads its staging rows again. The planned auto-purge from September was never built.
- `sql/060_clear_applied_staging.sql`: `clear_applied_nppes_staging()` truncates the table when every row belongs to an applied run (gives the space back at once).
  Otherwise it deletes only the applied runs' rows.
- `scripts/nppes_ingest/apply.py`: `run_apply` calls it after the apply and the lead sync. Without sql/060 it logs and carries on.
  Tests: 1 added, 2 updated; `python -m unittest discover -s scripts/tests -t scripts` 91 OK.
- sql/059 (lead_shown, ~15 MB) should be run only after 060 has freed the space.

### Database / System Result

None yet: read-only counts only. sql/060 has not been run.

### Safety Status

Removes only staging rows of `applied` runs. npi_records, history, leads, claims and audit tables are untouched. Not reversible, but the rows are re-creatable from the November source files still on disk.
If the database is still over 500 MB afterwards, the 2026-10-19 notes list VACUUM FULL on npi_records / npi_identity_keys / lead_group_members (~60 MB, exclusive lock) as the next step.

### Update 2026-12-02 — sql/060 run; Medicare staging added (sql/061, written, not run)

- The user ran sql/060 and `clear_applied_nppes_staging()`; NPPES staging is now empty (checked read-only).
- The user reported 824 MB. Their table-size listing (top 15 tables, ~556 MB in all) suggests that figure was from before the cleanup, but this was not confirmed.
  Largest remaining: npi_records 262 MB (119 data / 143 indexes), npi_identity_keys 75, lead_group_members 52, registry_match_candidates 41, identity_match_decisions 37, lead_groups 32.
- Suggested next (user to run, one statement at a time): `vacuum full analyze` on npi_records, npi_identity_keys and lead_group_members. Search can't read npi_records while it runs.
- `sql/061_clear_applied_medicare_staging.sql`: the same cleanup function also frees `medicare_refresh_staging` (~60k rows, 8.7 MB from the applied November run ffabc149).
  `apply_medicare_refresh` reads only the staging rows of the run it applies, so an applied run's rows are not needed.
  `scripts/nppes_ingest/medicare.py` calls it after `--apply` and `--apply-run`. Tests updated; 91 OK.

**Database / System Result.** sql/060 run by the user. sql/061 not yet run.

**Safety Status.** Removes only staging rows of `applied` runs; Medicare data in `npi_cms_enrichment` is untouched.

### Update 2026-12-02 — all run; database at 413 MB

- The user ran sql/061 and `clear_applied_nppes_staging()`, the three `vacuum full analyze` commands (npi_records, npi_identity_keys, lead_group_members), and sql/059.
  The user reports the database at 413 MB, under the 500 MB free limit.
- Checked read-only through the API: `nppes_refresh_staging` and `medicare_refresh_staging` are empty; `lead_shown` holds 111,132 rows (the backfill); `lead_shown_among` answers.
- The deployed Worker (631113a5) now uses `lead_shown` and `search_insights_for_user`: no repeats across any searches, and "left for you" is per rep. Not checked in a browser.

## 2026-12-02 — Prospect showed the same leads again after a filter change (Worker, not deployed)

### Objective

Reps reported seeing the same leads over and over.

### Actions Completed

- Cause: each search bookmark (`search_progress`, one per exact filter fingerprint) keeps its own "already shown" list.
  Changing years, exclude keywords, name text, sort, quality filters or source started an empty list, so the same unclaimed leads came back.
- Read-only audit of 1,948 bookmarks: 38-53% of each active rep's distinct shown leads had been shown under two or more bookmarks
  (Nora 26,001 of 56,998; Selene 9,629 of 21,964; Jasmine 3,001 of 5,697).
  Biggest driver: the years filter (~89k repeated leads across same-state/specialty bookmark pairs), then exclude keywords (~17.5k when alone).
  The 4,000-NPI cap was not hit anywhere.
- Fix: `searchProgressRepo.getSeenElsewhere()` reads the rep's other bookmarks with the same states and specialties (one `like` query on the fingerprint, re-checked in JS).
  `companyService.searchCompanies` skips those leads. They are not copied into the current bookmark. Reset still shows everything.
  Different states or specialties still keep separate lists; covering those would need a per-rep seen table (migration).
- Not changed: the search insights "left" count still uses only the current bookmark's seen list.
- Tests: 2 added in `worker/test/searchFlow.test.js`; 447/447 pass.

### Database / System Result

Read-only SELECTs only. No schema or data change.

### Safety Status

Read path only; ownership and claim rules unchanged. Needs a Worker deploy and a manual browser check: run a search, change only the year or a keyword, search again, and confirm the first results are new.

**Deployed 2026-12-02.** Worker `dmedesk-prospector-api` version 631113a5-2949-42cd-9a27-d461eb6aea6e, from main at afee8c3. `/health` answers. Until sql/059 is run, it uses the same-states-and-specialties fallback. Not checked in a browser.

### Update 2026-12-02 — one shown list per rep (sql/059, written, not run) and the "left for you" count

- `sql/059_lead_shown.sql`: table `lead_shown (user_id, npi, first_shown_at)`, backfilled from every `search_progress.seen_npis`.
  Functions `lead_shown_among`, `record_leads_shown` and `search_insights_for_user` ("left" also leaves out `lead_shown`). The old `search_insights` is left as it was.
- Worker: new `worker/src/repos/leadShownRepo.js`. Search skips any lead in `lead_shown` (any states, specialties or filters; one RPC per round) and records the leads it shows (one RPC per search).
  Without sql/059 it falls back to the same-states-and-specialties bookmark lookup above. Reset still shows everything (and records it).
  `searchInsights.getInsights` (and its loosening suggestions) calls `search_insights_for_user`, falling back to `search_insights` when it is missing.
- Tests: 3 more (449/449 pass).

**Database / System Result.** None yet: sql/059 has not been run. Expect about 110k rows (~15 MB) from the backfill.

**Safety Status.** Additive table and functions; nothing dropped or rewritten; no lead, claim or audit data. Rollback: drop the three functions and the table, and the Worker falls back by itself.

## 2026-12-02 — Merged all eligible duplicates in Leads and All providers (script, production)

### Objective

Merge every eligible duplicate pair in both Admin review views from the command line.

### Actions Completed

- New `scripts/merge_duplicates.py` (reuses `nppes_ingest` config/REST client, `scripts/.env`). Dry run by default; `--apply` merges; `--only leads|providers`.
  Leads: every pair in `identity_review_queue`. All providers: `registry_merge_next_batch` with the same `AUTO_MERGE_KEYS` as the Worker.
  Every merge goes through `merge_identity_pair_if_safe` (sql/035/036), so the "already decided" and "one owner at most" checks run in SQL in the same transaction.
- Dry run: Leads 37 pending (7 Tier 2, 30 Tier 3); All providers 233 matching, 233 mergeable, 0 blocked.
- User decision: merge all 37 lead pairs, including Tier 3 (same as "Select all eligible" in the Leads view).
- Applied, recorded under Caroline Richards: Leads 9 merged, 28 held back, 0 failed. All providers 147 merged, 74 held back, 0 failed.
  The script logs only the count of held-back pairs, not why. 12 provider pairs from the preview were not processed: probably earlier merges in the same run had already put them in one group, which drops them from the batch query (not checked).

### Database / System Result

156 merges written by `resolve_identity_match` (decision rows and group membership). No schema change; no ownership change.

### Safety Status

Production write, at the user's explicit request after a dry run. Merges cannot be undone from the app. Held-back pairs remain in the Admin review views for manual decisions. No DROP/DELETE/TRUNCATE.

## 2026-12-02 — Wheel: the app-colour prize is one day and the winner picks the colour

### Objective

A user won the app-colour prize, got a colour she did not like, and it lasted three days.

### Actions Completed

- `docs/wheel.js`: the colour prize lasts the day it is won (was three), and it no longer assigns a colour: it gives the right to choose one. `prune` also cuts any colour won
  earlier (three days) to the end of today, so ones already handed out stop tonight.
- `docs/perks.js`, `docs/buddy-fun.js`, `docs/style.css`: under the prize in Caro's wheel panel there is a row of colour dots (violet, rose, amber, green) and "Original", which puts the normal
  look back. Picking changes the colour at once and never extends how long the prize lasts.
- `worker/test/wheel.test.js` updated and extended. `docs/index.html`: versions bumped.

### Database / System Result

- No SQL, no Worker change. Prizes stay on the device they were won on. Tests pass.

### Safety Status

- Frontend only. Manual look required: Caro's panel, Spin the wheel, "Your prizes".

## 2026-12-01 — Christmas decorations: fairy lights, snow and a cozy sidebar

### Objective

Make the December/Christmas decorations look better. Four styles were previewed (baubles, fairy lights, snowy winter, cozy Christmas); the user chose a mix of
fairy lights, snowy winter and cozy Christmas.

### Actions Completed

- `docs/holidays.js`: new drawings (light bulb, detailed snowflake, snowman, candy cane, gingerbread man, holly, stocking, bell, a gift with a gold bow, a decorated tree).
  Header: coloured fairy lights on a green wire with two snowflakes and a gold star, and snow drifting down behind them. Sidebar: its own set for the first time
  (`SIDE_SETS`: candy cane, snowflake, gingerbread man, snowman, holly, tree, stocking, bell, gift); other holidays still show the header set in reverse.
- `docs/style.css`: the lights glow and twinkle in turn; snow falls (bluish in the light theme); both stop for reduced motion. Fixed a bug for every holiday: line drawings
  (snowflakes, fireworks) were painted over by the dark outline meant for filled ornaments, so they looked muddy; they now keep their colour with a soft glow.
- `worker/test/holidays.test.js`: the sidebar sets only use drawings that exist. `docs/index.html`: versions bumped. Checked on a test page.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required (`?holiday=christmas`).

## 2026-12-01 — December advent calendar starring each person's own picture

**Author.** Caro (with Claude).

**Objective.** A warm, non-work December treat: a wall of 31 wrapped presents, one to open each day, where every present stars that person's own profile picture and nobody gets the same present as a teammate on the same day.

**Actions Completed.**
- `worker/src/lib/advent.js`: a pool of 35 presents (12 looks worn on your picture, 7 animated scenes, 6 games, 5 make-and-share, 5 app looks) plus two personal finales (25 Dec Christmas morning, 31 Dec New Year fireworks). Each person walks the pool from their own starting place (team sorted by id, places 8 apart), so on any day everyone in a team of up to 35 gets something different; colour versions come from a steady hash. The browser's date is trusted only within a day of the server's, so later doors can't be opened by changing the clock. Missed days can be caught up.
- `worker/src/repos/adventRepo.js` + routes `GET /buddy/advent`, `POST /buddy/advent/open`, `/wear`, `/design`. An opened door stores what was behind it, so it stays the same if the team changes.
- `sql/058_advent_calendar.sql` (new, not run): `advent_doors`, `advent_people`. Listed in `sql/README.md`.
- Frontend: `docs/advent-art.js` (looks drawn around a face of radius 40, scenes as animated SVG with the person's picture or initials), `docs/advent-games.js` (catch the presents, snowball fight with Caro, decorate the tree, find yourself in the snow, team memory match, festive slide puzzle), `docs/advent.js` (wall of presents with ribbon-untie animation, door pages, jumper designer, cocoa builder, Christmas card sent as a kudos, team tree, team photo wall, app looks: snowfall, string lights, knitted sidebar, frosted header, fireplace glow), `docs/advent.css`.
- Hooks: a card on Today (`today.js`) and on the super admin Home (`superhome.js`, which now exposes `dmeSuperHome.rerender`); the avatar mentions today's door once a day; `avatars.js` draws a worn look around anyone's picture across the app (`dmeAvatars.list` / `repaint` added). `index.html` loads the new files and bumps today/superhome/avatars versions.
- Caro painted ten of the looks (Santa hat, elf hat, beanie, earmuffs, antlers, star crown, scarf, Christmas jumper, holly wreath, gingerbread frame). They are trimmed, cleaned of stray specks and saved as `docs/avatar/advent/*.webp` (17-62 KB each); `advent-art.js` places each around the face (checked on a sample face) and turns the colour wheel for the second and third colour versions of the hats, scarf, earmuffs and jumper. The frosty window, party hat and designed jumper are still drawn in code.
- Second round of art: edited cape, beanie and scarf (white background cut out, re-placed), plus a painted present (now every door on the wall and the Today card, recoloured per day), cocoa mug (the cocoa door: pick one of four mug colours for the team table) and stocking (a new present, "The team's stockings": everyone's stocking hung together with their face peeking out). The pool is now 36, so the shuffle step is picked to share no factor with the pool size (7 for 36). Scenes and games are still drawn in code until Caro's art arrives: what to paint is in [ADVENT_CALENDAR_ART_LIST.md](../plans/ADVENT_CALENDAR_ART_LIST.md).
- Third round: Caro's painted frosty window and party hat (panes cleared so the face shows through), and six sprite sheets (cocoa, snowman, jumpers, cards, tree, snowballs; three had a fake checkerboard background that was removed) cut into 121 named pictures in `docs/avatar/advent/kit/` (1.8 MB in all). The wall is now an advent garland: string lights along the top, gold bead garlands for rows, a different painted object hanging for each day with a numbered tag; an opened door shows what was inside. A "Your presents" shelf lists everything opened, grouped (looks, scenes, games, make and share, app looks), to wear, watch, replay or switch on again. Cocoa builder: 7 mugs and up to 6 of 20 toppings placed on the mug; jumper designer: pick one of 13 painted sweaters; card maker: card front, greeting and up to 4 stickers around the recipient's face; team tree on the painted tree with you as the star. Games: ornaments on the painted tree, Caro ducking behind a snow fort with the crosshair and snowballs, painted snowmen as the crowd, painted presents and ornaments falling, painted card backs. `cleanDesign` now accepts `{ jumper: { sweater: 1-13 } }` and `{ cocoa: { mug, toppings (max 6) } }`.
- Fourth round (Caro: cocoa and snowman didn't look right). Placement is now checked by rendering each layout to a picture with a small scratch renderer that lays pictures out the way the browser does. Cocoa: canes and wafers stand in the cup, cream mounds over the rim, drizzles and sprinkles sit on the cream (picking one adds cream), toppers sit on the cream or the cocoa. Snowman: a snowball head with the person's face set in it, hat on top, scarf at the neck, recut scarves and hats without neighbouring bits. Caro's scene art (bauble, peekaboo present, fireplace, sleigh, snow globe, hill and sled) is in `docs/avatar/advent/scene/`, with each glowing face circle measured from the picture; the sled rides down the hill's own track, the sleigh glides across, the fire glows, the globe shakes. The 25 and 31 December finales are built from the tree kit and the party hat. Old drawn scene code and its animations removed.
- Fifth round: checked in the built-in browser at Caro's request (a local preview page, `temp/advent-dev.html`, served on 127.0.0.1 only; nothing live touched). Caro painted each teammate (Jasmine, Caroline, Jane, Nora, Selene, Ben) in every scene: 60 pictures in `docs/avatar/advent/people/<name>/` (gingerbread, gingerbread head, cocoa by the fire, present closed and open, snow globe, bauble, sledding, snowman, sleigh). For those six, each scene door shows their own painting with an opening moment (the picture settles in from a blur with a burst of light; the present shakes and opens with confetti), motion (snow at three depths, swaying bauble, floating sleigh with a sparkle trail, firelight, steam, wind streaks) and a tap action (shake the globe, open the present again, jingle the sleigh, poke the fire, whoosh the sled, snow puff). Anyone else still gets the face-in-a-circle scenes. Special edition: each of the six can use their own gingerbread as their profile picture all December (`SPECIAL_LOOKS` in the worker; `avatars.js` swaps the photo while it is worn). Cocoa: the whole cup wobbles instead of each topping.
- Sixth round, checked in the built-in browser: the gingerbread is now a present of its own ("Special edition: your gingerbread", key `gingerbread-me`, kind `special`, in the pool of 36) with a gold Special edition badge; once opened it can be worn as the profile picture (the earlier always-on version clashed with the gingerbread frame look's key and is removed). Every scene and the special edition have a "Download picture" button (painted scenes save the person's painting as PNG; drawn scenes are rendered to a PNG with their pictures inlined). Cocoa toppers lowered onto the cream or cocoa (checked across six builds). The kit snowman's arm picture had parts of other twigs in it (the "hidden arms"); recut as one branch and the snowman scaled to fit. Games rewritten: shared 3-2-1 countdown, timer bar, pop-up points and 1-3 stars with a remembered best; snowball fight on Caro's painted hill with seven forts and trees, Caro popping up to her shoulders (or round the side of a tree), snowman decoys that cost a point, an arcing throw with a puff and splat; catch the presents on the hill with gold stars (3), ice that freezes you, combos and rising speed; find yourself with a growing crowd and a 3-second penalty for wrong taps; memory match with names, match glow and miss shake; the slide puzzle uses the person's painted cocoa portrait (or photo), shows movable pieces, has hold-to-peek, and no longer stacks click handlers on replay.
- Seventh round, checked in the browser: snowball fight started with Caro showing at every fort because the "comes from above" spots were marked `is-up` (the same class as "showing now"); the direction classes are now `from-*`, so the game starts empty and Caro also leans out from behind the trees. Catch the presents: the catcher is Caro's painted stocking with the player's face peeking out of the cuff, tilting as it moves. Cocoa: the topping builder is replaced by Caro's seven finished painted cocoas; picking one plays a making moment (the empty mug lands, steam, the finished cocoa pops on with sparkles) and sharing puts it on the team table. The six painted people are now recognised by any part of their display name or username, so their painted snowman (and other scenes) show even if the name isn't first-name-first.
- Eighth round: the snowball fight's speed-up is gentler (Caro stays up at least about a second, pops up no faster than every 0.7s). The cocoa door now builds the chosen cocoa on screen from Caro's topping pieces: the mug lands, then each of that painting's own toppings drops into its place (cream plops, drizzles and sprinkles land on it, sticks slide into the cup, toppers and holly last), and the finished painting settles over it, lined up with the mug by measuring the mug body in each picture. Checked in the browser.
- Ninth round (deploy day): the browser's date now only counts if it is really that date somewhere between UTC-10 and UTC+3 (`TEAM_OFFSETS_HOURS`), otherwise Egypt's date is used, so on 1 December only door 1 can be opened whatever a computer's clock says; door 2 opens at each person's own midnight (tests cover deploy afternoon, 22:30 UTC, and 30 November). Every present checked in the browser. Page rework: header with opened-of-31 progress and days to Christmas; a "today" banner above the wall (door ready with an Open it button, or today's present with a countdown to the next door and how many earlier ones are waiting); door pages in one festive card with a kind badge, an "All presents" pill and arrows to the previous/next opened present; looks shown larger in a soft spotlight; the photo wall shows the painted gingerbreads; app-look previews use the painted art; the team tree spreads people over the whole tree.
- Tenth round: the five app looks rebuilt from Caro's paintings and checked on the real app header and sidebar: snowfall uses her painted snowflakes (turning as they drift, with soft flakes between); string lights are her coloured bulbs swagged along the header, glowing in turn; the knitted sidebar uses her red-hearts knit (softened for readability) with a striped knit trim; the frosted header has a lip of her painted snow mounds and frosty flakes; the fireplace glow is a small hearth made from her fireplace scene (mirrored to leave out the face circle) with flickering firelight and embers. While our snowfall or string lights are on, the built-in Christmas header snow / ornament strip from holidays.js is hidden.
- Eleventh round: string lights now one thin wire in four gentle swags along the header with twelve of Caro's bulbs (each cut out and straightened from her lights painting) hanging from it, each glowing and swaying on its own, instead of the repeated lights picture. Knitted sidebar redone as a red heart-knit sweater (warm tint, cream tab labels, cream pill for the selected tab), with her fair-isle band as the hem and the striped knit trim. Checked on the real header and sidebar. The website is on Cloudflare Pages (builds docs/ from main automatically); the worker is a separate Cloudflare Worker that still has to be deployed.
- Twelfth round: frosted header redone (the row of snow-mound pictures looked lumpy): Caro's snowy mountains softly behind the header, washed with the header colour so the logo and buttons stay clear, and a smooth lip of snow with small icicles along the bottom edge. Note: the live app's backend is the worker at dmedesk-prospector-api.malakadam246.workers.dev (Malak's Cloudflare account); the calendar card stays hidden until that worker is deployed with this code.
- Thirteenth round: the frosted header's drawn snow lip and icicles removed (they looked bad); the header now shows the snowy mountain peak from Caro's hill painting, washed toward the ends so the logo and buttons stay clear, with a soft icy glow along the bottom edge. Checked by rendering it in both themes (the browser pane was too small to screenshot).
- Fourteenth round (Caro confirmed the deployed worker works): the snow lip and icicles are back on the frosted header, redrawn: shaded snow with irregular lumps and a soft blue underside, tapered see-through icicles of varying length with highlights, a few drips, repeating as a 600px tile so nothing stretches. The team's stockings now hang from the mantel of her painted fireplace with a gold garland, each person peeking out as their painted gingerbread head (or picture), name tags, firelight, and a treat that pops out when a stocking is tapped. Fixed a broken reduced-motion rule (an earlier clean-up had cut its end off, which hid today's present and the opened-door pictures for anyone with reduced motion turned on).
- Fifteenth round, checked on the live app (read-only, signed in as Caroline): the calendar shows, door 1 is open and doors 2-31 are locked with a countdown to midnight. The live team has 11 accounts including "BD Meetings (integration)": system accounts are now left out of the team presents, and the stockings no longer stop at 8 (with more than 7 people every other stocking hangs lower on a longer ribbon). Nobody on the live team is called Jane, so Caro's "jane" paintings aren't matched yet; Grant, Jason, Jimmy, Kaity and Rick have no paintings and get their photo or initials.
- Sixteenth round: teammates saw the wall as empty garlands. The presents are buttons with the class `adv-box`, a name ad blockers hide (their filter lists treat `adv-` as advertising), so every calendar class and keyframe is renamed from `adv-` to `xm-` (only the four advent files used the prefix). Kaity James is matched to Caro's "jane" paintings. A look someone wears now also shows on their enlarged profile picture (avatars.js asks `dmeAdventZoom` for the dressed version; the special edition shows the whole painted gingerbread).
- Seventeenth round: the festive puzzle was solvable but hard. Checked with a solver over all 181,440 arrangements: 5,000 old mixes were all solvable, needing 22 moves at best on median (up to 30). `gamelogic.js` now has `slideDistance`, `slideShuffleTo` (mixes needing 10-14 moves at best) and `slideHint`; the puzzle uses the gentler mix and adds "Show numbers" and "Hint" buttons (hints cap the rating at 2 stars). Test added in `worker/test/gamelogic.test.js`.
- Eighteenth round: game difficulty measured with a simulation of a casual and a struggling player (2,000 games each). Before: struggling players won catch 30%, snowball 6%, find yourself 8%. Tuned: catch needs 20 points (was 25) with slower, sparser presents and a wider stocking; snowball needs 10 hits in 35 s (was 12 in 30 s), Caro stays up at least 1.5 s, fewer snowmen; find yourself is 5 rounds in 60 s (was 6 in 45 s), smaller crowds, 2 s penalty. After: casual players win all three every time; struggling players win catch 97%, snowball 84%, find yourself 100%. Memory match stars loosened (3 stars up to 10 moves). Decorate the tree and the memory match can't be lost.
- Nineteenth round: "Share with the team" on the cocoa door said the cocoa was "on the team table", which Caro took to be the admin-only Team page. It was a row inside the cocoa door, so only people who got that present could see it. The shared mugs now show as "The team's cocoa table" on the calendar page for everyone (the server already sends teammates' shared cocoas to all users), and the message says where to find it.
- Twentieth round: Christmas cards. They were sent correctly as a thank-you (kudos), but the recipient only got a text bubble and the card itself never travelled; the recipient list also included the integration account. Now the thank-you text carries a short design code ("🎄 Christmas card[front|greeting|stickers]: message", longest 137 characters, under the 140 limit, checked against `cleanKudos`). Caro's avatar announces "X sent you a Christmas card" with an "Open the card" button; it opens as the real card (front with the recipient's face, flipping to the handwritten message and who it's from), and received cards are kept in "Cards for you" on the calendar page. The maker picks people by face (system accounts left out), shows the front and inside live, counts characters, animates the card away on sending, and explains the daily limit (5 cards and thank-yous a day). Round trip checked in the browser: the right recipient, the design code reads back exactly. Admin views of kudos show the card's text with its short code.
- Twenty-first round: "You, the bauble" and "Decorate the tree". Each person's bauble is now cut out of Caro's painting (circle fitted to the glass rim, cap and hanging loop kept, rims that ran off the painting's edge redrawn; `docs/avatar/advent/people/<name>/bauble-cut.webp`). It hangs on a red ribbon from a gold garland and swings from the top like a real ornament, in front of soft out-of-focus fairy lights, with a light sliding across the glass; it drops in on opening and a tap sends it swinging. Its download is still the whole painting. The tree game was rebuilt as a cosy room (window with falling snow, wreath, rug) with free decorating: baubles go anywhere on the branches (tap or drag; the painting's transparency decides what counts as a branch), lights and gold, red or silver garland are draped between two tapped branches, presents go under the tree, Undo and "Decorate it for me" help. "Light it up" dims the room, makes the bulbs glow and drops the player's face onto the star on top; the finished tree can be downloaded. Checked in the dev preview (placing, refusing off-tree taps, draping, lighting); advent and game-logic tests pass (26). Asset versions bumped in `docs/index.html`.
- Twenty-second round: the team tree. It now uses the same cosy room as the tree game (shared helpers `treeRoom`, `garlandOn`, `lightsOn` in `docs/advent-art.js`), on a December evening: gold and red garland, three strings of glowing lights, presents under the tree, and the viewer as the star on top. Each teammate hangs as a glass bauble: their own cut-out painted bauble if Caro drew them, otherwise their picture in a coloured glass ball with a cap and shine. Spots are filled so any team size looks balanced (up to 20, smaller past 14). Tapping a bauble (or Enter on it) swings it and shows the person's name; the tree can be downloaded. Checked in the dev preview; the tree game still works after the shared code moved.
- Twenty-third round: Christmas morning (door 25) and the team photo wall. Christmas morning is now the cosy room on a sunny morning (`treeRoom(..., { morning: true })` puts a sunny sky and sun in the window): sunbeams through the window, the tree fully decorated (garland, glowing lights, swinging ornaments) with the person as the star, a pile of presents, the person waving by the tree (their painted gingerbread self, otherwise their picture in a Santa hat), and a ribbon with "Merry Christmas, <name>!" that drops in last; the still download shows the finished picture. The photo wall is now Polaroids pegged on twine strung with fairy lights on the room's wallpaper in a wooden frame, three to a line; painted people show as their gingerbread selves, others in the look they wear (or a festive frame), with handwritten names; photos sway on their pegs and wiggle when tapped. The special edition gingerbread present was already in the pool (each person gets it on one of their days); in the local dev preview it now sits behind door 26. Checked in the dev preview, for a painted person and for someone with only a photo.
- Twenty-fourth round: Christmas morning as a little story. It opens before dawn (the room dark, only the tree lights and decorations glowing, night in the window), the sun comes up and warm light and sunbeams fill the room, then a big present in front wobbles, bursts open in confetti and the person pops out of it front and centre (painted gingerbread self, or their picture in a Santa hat), with the ribbon greeting dropping in last. Every layer's resting state is the finished picture, so the download and reduced-motion view show the opened morning. Checked frame by frame in the dev preview.
- Twenty-fifth round: "Your December" recap. A downloadable picture of the person's month: their portrait (painted gingerbread, or their picture in their look), tiles for doors opened, stars won in the games (best per game, kept in the browser), looks unlocked and Christmas cards (received ones kept in the browser, plus a new per-browser count of cards sent), a sticker sheet of everything they unwrapped, and their cocoa, jumper and current look. It shows under the fireworks on door 31 and any day from a "Your December so far" button on the calendar page. Download buttons now save the picture they belong to (`data-download-root`), so door 31's two pictures download separately. Nothing new is stored on the server.
- Twenty-sixth round: Christmas morning with a pet, for the six painted people (Jasmine, Caroline, Jane, Nora, Selene, Ben). From Caro's painted sheets (curious and hugging poses in Christmas pyjamas, a pet each, and a present in parts) cut out into `docs/avatar/advent/people/<who>/morning-curious|morning-hug|pet.webp` and `docs/avatar/advent/morning/box|lid|tissue|heart.webp`. On door 25 they kneel by the present, which wobbles and hops, the lid flies off in confetti, their pet pops out of the tissue paper and jumps into their arms, hearts float up and the banner drops in. The still copy (download) shows the ending. Everyone else keeps the earlier version. Frontend only; nothing stored.
- Twenty-seventh round: door 25 ends on Caro's painting of each person hugging their pet (`people/<who>/morning-hold.webp`); the old hug pictures are deleted. Opening door 25 also gives the six painted people their pet as a companion sitting next to Caro in the bottom corner of the app (tap it for a hop and a heart). On by default; switched off or on from door 25 or "Keep my <pet> next to Caro" under Your presents, kept per browser (`dmeAdventPet`). Hidden with Caro (call mode, games, the calendar window). Frontend only.
- Twenty-eighth round: Catch the presents. The stocking no longer has the player's picture in it. The falling things are now Caro's painted presents (her tagged present in four colours and her flat red-and-gold one in two), in a few sizes, swaying as they fall, with a sparkle and a little stocking bounce on each catch; the gold star (3 points) and ice stay. The random ornaments are gone.
- Twenty-ninth round. Pets: the pet next to Caro naps when she naps and does a happy spin when she cheers a win (`docs/buddy.js` now sends a `dme-buddy` event for her rest pose and each message). Once a day a gingerbread treat floats over it; tapping feeds it and keeps a streak (`dmeAdventPetFed`, per browser). From 25 December the painted people's pets sit under the team tree (tap shows "Ben's husky") and on the corner of their photo-wall Polaroid. Team stars: the top five on each game, with faces, on the game intro and the result screen. A finished round saves the best stars to `advent_people.design.scores` through the new `POST /buddy/advent/score` (game must be an opened door, 1 to 3 stars, only a higher score replaces the old one; the team list now includes people with scores). No new table or SQL. Worker deployed 2026-12-02 (`wrangler deploy`, version 47eda24b) at Caro's request, so scores now save. Snowball fight: reaching 10 hits starts a boss round. Big Caro rises with a giant snowball and sways; two hits within about 3 seconds add a star (up to 3), otherwise the screen goes white and you keep your stars. Opening a door: the present arrives wrapped in paper (four palettes) that tears down the middle and falls away as the confetti flies, and a soft jingle plays if Caro's Sound switch is on. "Your December" redrawn as a Christmas card: fairy lights, the person in Caro's painted wreath, the numbers as baubles on a gold garland, a mini advent calendar of what was unwrapped (doors to come show their number), what they made (cocoa, jumper, look, pet) as Polaroids, holly corners. "Send it as a card" sends a small version to a teammate as a Christmas card (kudos text `🎄 Christmas card[r<doors>.<stars>.<looks>.<cards>.<who>]: message`, message up to 90 characters). The teammate sees the sender's December on the front and the message inside. Tests: `worker/test/advent.test.js` 16 pass (new score test); full worker suite 450/450. Checked in the local dev preview with fake data. Not tested in production.
- Thirtieth round: Norman and Jason get their own painted scenes from Caro's new sheets, cut out into `docs/avatar/advent/people/norman|jason/`: snow globe, peekaboo present, sledding, snowman, bauble and cocoa by the fire, plus a sleigh for Jason. They are "scene-only" painted people (`SCENE_PEOPLE` in `docs/advent-art.js`): their pictures play behind those doors, and everything else (gingerbread, team tree, photo wall, stockings, Christmas morning, pet) still uses their profile picture until Caro paints those. Their present opens from Caro's shared painted present (no closed box painted for them). Jason's sleigh is a cut-out shown on a night sky. Norman's sleigh door keeps the drawn version (his sheet only has the sleigh small in the snowman picture). Frontend only; checked in the local dev preview.
- Thirty-first round: Norman and Jason are now fully painted people (added to `CHARACTERS`; `SCENE_PEOPLE` is empty). From Caro's new paintings: gingerbread selves (and their heads, cut from them), closed presents lined up with their open boxes, Christmas morning poses (curious, hugging the pet) and pets (Norman a beagle, Jason a frenchie, added to `PET_NAMES`), Norman's sleigh (cut off a baked-in checkerboard and set on a night sky fading into snow) and a new painted sleigh for Jason. So they now also get the special-edition gingerbread, the team tree and photo wall pictures, the stockings, the cards, the December recap, door 25 with their pet and the pet next to Caro. Frontend only; checked in the local dev preview.
- Thirty-second round: Norman's new sled painting replaces his first one (cut off the baked-in checkerboard, edges cleaned, on a winter sky); his sleigh edges cleaned too. On door 25 Norman and Jason now lean toward the present (their curious and hugging pictures mirrored, like the others). Every painted per-person picture now loads with a version (`ART_V` in `docs/advent-art.js`, replacing the odd `?v=2`), so doors people already opened show the new pictures without a stale copy. Opened doors store only which present they were, and pictures are chosen when the door is shown, so no data change was needed for the team's already-opened presents. Frontend only; checked in the local dev preview.
- Thirty-third round: Grant is a fully painted person (added to `CHARACTERS`, pet a dachshund in `PET_NAMES`), cut from his ChatGPT sheets: snow globe, peekaboo present, bauble, sled, snowman, cocoa, sleigh, Christmas morning poses (mirrored to face the present), his pet, and a closed present lined up with the open one. His "gingerbread" sheet came back as a portrait, so his gingerbread is a stand-in for now: his painted head on Norman's gingerbread body (head crop from it). Team presents (tree, photo wall, stockings, cards) and doors already opened pick him up automatically, since pictures are chosen when drawn. Checked in the local dev preview only.
- Thirty-fourth round (2026-12-07): the Christmas card maker rebuilt on Caro's new paintings (`docs/avatar/advent/kit/cm-*.webp`; the old `st-`/`card-` pieces stay for the other games). Four fronts of one shape with the face in the painted circle and the greeting lettered on the painted ribbon, 15 bigger matching stickers, a painted inside, and a fourth greeting (Warm Wishes, added at the end so cards already sent keep their wording). Cards are posted in a red envelope (the card slides in, it seals, turns to show the name, flies off) and arrive in one to tap open; with reduced motion both are skipped. The maker ignores clicks while a card is sending, so it can't go twice. No Worker or database change. Checked in the local dev preview (desktop and phone sizes, sending, opening, cards already received).
- Thirty-fifth round (2026-12-07): music in the advent calendar (`docs/advent-music.js`). Six public-domain carols played on a music box the browser makes itself (Web Audio), so there are no sound files or licences. A Music button in the calendar header, with next carol and volume while it plays. Off until someone turns it on, then remembered in their browser; it stops when the calendar closes or the tab is hidden. No Worker or database change. Checked in the local dev preview (sound level measured, not listened to).
- Thirty-sixth round (2026-12-08): cards not arriving (reported for Selene) and Jason's peekaboo present not animating. Cards: the app only looked for them when the page loaded, never with Caro's pop-ups off, and a pop-up that timed out counted as read. Now the minute check picks them up, and an unopened card waits on Today and at the top of the calendar until it is opened, whatever the pop-up setting. Worker (needs a deploy): `GET /buddy/advent` also returns every card sent to the person this December, so missed ones come back and cards follow people between computers; unseen thank-yous fetched go from 10 to 50. Peekaboo: it animates correctly here, so painted scenes now wait for their pictures before playing, and with reduced motion on the present opens as a plain fade. Which cause applied to either person was not confirmed. No database change. Worker suite 452/452; checked in the local dev preview (the reduced-motion fade and a slow connection were not simulated).
- Worker deployed 2026-12-08 for the thirty-sixth round (version `23e22036-1659-4053-ad42-851f59ec6473`): December's cards now come with the calendar.
- Thirty-seventh round (2026-12-11): the jumper door is now "Knit your own". Caro's new sheets (eight plain jumpers of one shape, twelve knitted pictures, six pattern bands) are cut into `docs/avatar/advent/knit/` (98 files, 1.2 MB; pictures and bands come in five threads: cream, red, gold, green, navy). You pick a jumper colour, a band, a picture and a thread, or Surprise me; "Knit it and wear it" knits it row by row onto your picture (needles, a ball of yarn, sparkles; a plain change with reduced motion) and wears it. Her 13 painted jumpers stay under Classics and saved ones keep working. The preview now shows your real face over the big jumper. Worker (needs a deploy): `cleanDesign` accepts `jumper: { base 0-7, band, motif, thread }` (unknown band, picture or thread are dropped, thread defaults to cream) as well as `{ sweater 1-13 }`. No database change. Worker suite 452/452 with new knit cases; checked in the local dev preview with fake data.
- Thirty-seventh round, second pass (2026-12-11, after Caro said it didn't look worn and the patterns looked printed on): each jumper now has a copy with its neck opening cut out (`knit-jumper-front-*`), drawn over the face so the head comes up out of the collar, in the designer and under people's pictures. The band and picture are shaded with that jumper's own stitches and folds (`knit-shade-*`, hard-light, masked to the pattern), so they look knitted in. Everything is drawn as svg now (`knitSvg` in `docs/advent-art.js`); the knitting animation is unchanged. Caro's painted classics are still drawn under the face. Checked in the local dev preview.
- Thirty-seventh round, third pass (2026-12-11, Caro: "do them all"): painted people's own heads (`gingerbread-head`) come up out of the collar with no photo ring; others get their photo softly cut. New options, saved in `design.jumper`: a trim colour for the collar, cuffs and hem (`knit-trim-*` masks, shaded with the jumper's stitches); the chest band now curves round the body and repeats above each cuff (`knit-cuff-*`); patterns snap to a stitch grid so their edges step like real knitting; separate band and picture threads; up to three extras (fairy lights that twinkle, red or gold beads, holly, a bow, a star, a red bobble nose on the reindeer) using Caro's existing kit art; and a name up to 10 letters knitted on the back, with a Turn around button. The designer is now in five steps. Saving knits the jumper on its own, row by row, then drops it on over your head with a wiggle. The calendar page has the team's jumper line: everyone's jumper pegged on a washing line, tap to turn it round, one vote each for the best jumper (not your own; most votes get a rosette, saved as `design.vote`), and Copy to load a teammate's jumper into your designer. Worker (needs a deploy): `cleanDesign` accepts and cleans `motifThread`, `trim`, `addons`, `name` and `vote`; `saveDesign` refuses a vote for yourself; the team list includes people who only voted. No database change. Worker suite 452/452 with new cases; checked in the local dev preview with fake data (a real phone layout was not checked: the dev page has no mobile viewport).
- Thirty-seventh round, fourth pass (2026-12-11, Caro: the head looked cut off, the jumper still didn't look worn, the typed name didn't work): Caro's nine new heads with necks are cut out to `docs/avatar/advent/people/<name>/knit-head.webp` (Caro, Ben, Grant, Jane/Kaity, Jasmine, Jason, Nora, Norman, Selene). In the designer a painted person now stands in the jumper: their head and neck sit on the jumper's body, their hair falls over the shoulders, and only the collar ring (`knit-collar-*`, with its trim colour and any beads or bow) goes over the neck. Anyone else's photo still comes up out of the collar. The name on the back is spelt with Caro's 26 knitted letters (`knit-letter-<A-Z>-<thread>`, five threads) instead of typed text, so names are A to Z and spaces only (Worker `cleanDesign` uppercases and drops anything else; needs the deploy). Worker suite 452/452; checked in the local dev preview with fake data.
- Thirty-seventh round, fifth pass (2026-12-11, Caro: fix the pegs on the washing line; the jumper still doesn't look worn, needs better clipping): a painted person now wears a fitted copy of the jumper (`knit/*-w.webp`, every layer warped the same way) whose neckline is pulled in round their neck like a real crew neck, fading back to the normal shape by the chest. The gap inside the collar is filled in the person's own neck colour (Nora's scarf colour for Nora) with a collar shadow, and the collar ring gets a soft shadow over the neck. Beads round the neck shrink with the neckline. The jumper line has proper wooden clothes pegs with a metal spring, clipped over the line at each shoulder, and the line runs through the pegs. The unused unwarped collar files were removed. Worker suite 452/452; checked in the local dev preview with fake data.
- Thirty-seventh round, sixth pass (2026-12-11, Caro: try these sweaters): the eight knitted jumpers are replaced with Caro's second sheet (same colours, a proper ribbed crew neck). Every layer is rebuilt from it: the front with the neck opening cut along the collar's inner edge, the stitch shading, the trim mask (collar, hem, cuffs) and the collar ring that goes in front of a painted neck. With the narrower neck the fitted (`-w`) copies and the neck-colour fill are no longer needed and were removed. The bands, pictures, names and extras are squashed onto the new, slightly shorter shape with one transform (`FIT` in `advent-art.js`), so the saved designs are unchanged. Checked worn by all nine painted people, the back view, the jumper line and the designer in the local dev preview with fake data.
- Thirty-seventh round deploy (2026-12-11, Caro said deploy and push): Worker deployed with `npx wrangler deploy` (version 1a8a4de6-4a95-4a8b-abb6-0a78dfc91836) after the suite passed 452/452, so knitted jumper saves, A-to-Z names and jumper votes are accepted; then the jumper commits were pushed to main for Cloudflare Pages. No database change. Still needs a manual check in the browser on the live site.
- Thirty-eighth round (2026-12-16, Caro: some people are getting their gifts twice): each person's presents start from their place in the active team list, so when an account earlier in the list is disabled mid-month, everyone after it moves back 8 presents and their next 8 doors repeat ones already opened (reproduced with the calendar code; the live `advent_doors` rows could not be read from this session, so who was affected is not confirmed). Fix in `worker/src/lib/advent.js` (`keptDoors`, `wrappedPresents`) and `adventRepo.openDoor`: a wrapped door never holds a present the person already opened; it gets a spare from the pool instead. A door that already repeated a present shows as wrapped again, and opening it replaces that one `advent_doors` row with the new present; the first copy, looks, designs and scores are kept. No schema change and no data edited by hand. Worker suite 464/464, with new tests for people leaving and joining mid-month. Worker deployed 2026-12-16 on Caro's yes (version c2be0374-2139-4aeb-927d-31e5925e7a62); still needs a manual check on the live calendar.
- Thirty-ninth round (2026-12-21, Caro: split game ties by time, more for the games, open doors early because the last working day is 23 December). Early doors (`EARLY_DOORS` in `worker/src/lib/advent.js`, 2026 only): doors up to 23 open on the 21st, up to 27 on the 22nd, up to 31 on the 23rd; the calendar still ends on 31 December. Game scores also keep the round's time (`design.scores[key].t`, ms); boards rank by stars, then fastest time, then who got there first. A best from before today has no time and ranks below a timed one with the same stars until it is replayed. Losing rounds have no time; Decorate the tree is not a race. New on the calendar: a games champions board (3/2/1 points for the top three in each of the five races), every game with its leader, the time to beat before a round and the gap after it, and a message when a teammate takes your first place (remembered per browser). From 22 December everyone can play every game without its door (`GAMES_FOR_ALL_FROM`). Opening the calendar fetches the month again, at most once a minute, so the boards are current. No schema change and no data edited. Worker suite 500/500; checked in the local dev preview with fake data as 22 December. Worker deployed 2026-12-21 on Caro's yes (version 994f636c-f350-42d3-84a9-c66c1a9e6913), then pushed to main; still needs a manual check on the live calendar.
- Fortieth round (2026-12-22, Caro: make the New Year present better before door 31 opens on the 23rd). Door 31 is now New Year's Eve at the window (`docs/advent-newyear.js`, new): the person and their pet (the Christmas morning paintings, each with a fitted party hat) on a rug, a snowy town outside, a 5 to 1 countdown, fireworks, and the new year written in sparks. Tapping the sky sets off rounds, hearts, stars, rings, willows and paw prints; every tenth tap is a grand finale. Buttons: count down again, sound (made in the browser, off until pressed) and download. People without a painting get their profile picture in the hat. With reduced motion it is a still picture. The countdown to midnight and Your December stay below it. Downloads now resolve pictures from the page's base address. Frontend only: no Worker, schema or data change. Checked in the local dev preview with fake data (all nine painted people, one without, taps, download, leaving the door); not checked at phone width. Second pass the same day (Caro: better still, and add "See you next year, love you"): after the fireworks the rest of the team turns up around you with their pets, the year moves up and that line appears; the download shows this ending. Teammates come from the avatars list without system accounts, painted people first, up to 12. Norman and Jason have left the team, so they are not in the ending. The first pass went live at 22:06 with another session's push. Third pass the same evening with Caro's new paintings: seven people standing and jumping, pet beside them and not held (`people/<name>/newyear-stand.webp`, `newyear-jump.webp`), and a painted room whose sky is see-through (`scene/newyear-room.webp`) so fireworks go off behind the window bars and rooftops. Everyone stands for the countdown and jumps at midnight; the ending is a team photo. Checked in the local dev preview with fake data from four people's point of view. Then a polish: uneven crackling sparklers, spacing so the pets show, and shaped fireworks kept clear of the curtains. Then, at Caro's request: closed curtains (`scene/newyear-curtain.webp`, made from the curtains in Caro's room painting) hide the scene until the countdown ends, and the ending is one line with everyone side by side instead of two rows. Also checked with fewer and more people, and with reduced motion. Caro approved the third pass; pushed to main on 23 December (frontend only, no Worker or data change).
- Tests: `worker/test/advent.test.js` (14). Full worker suite 441/441 pass; `wrangler deploy --dry-run` bundles. Drawing code rendered in Node for every look and scene with no `NaN`/`undefined`. No browser testing done.

**Database / System Result.** No database change made. `sql/058_advent_calendar.sql` must be run in Supabase before doors can be opened; until then the calendar shows and says which file is needed. Nothing touches leads, claims, ownership or audit data. Pictures are only drawn on in the browser; nothing new is generated, uploaded or sent elsewhere.

**Safety Status.** Not deployed. Needs: run sql/058, deploy the worker, publish `docs/`, then a manual browser check (Today card, opening a door, wearing a look, a game, an app look, the card to a teammate). App looks and the team's looks on pictures can each be switched off from the calendar; motion stops for reduced-motion users.

## 2026-11-17 — November 2026 NPPES + deactivation + CMS Medicare loaded; two loader fixes

**Author.** Caro (with Claude).

**Objective.** Add this month's new DMEs from NPPES and CMS to the app.

**Actions Completed.** Downloaded `NPPES_Data_Dissemination_November_2026_V2.zip` and `NPPES_Deactivated_NPI_Report_110926_V2.zip` from download.cms.gov/nppes. Extracted `npidata_pfile_20050523-20261102.csv` to `C:\Users\Caroline.Richards\nppes_extract_2026-11`. Dry run: 9,891,116 source rows (+0.4% vs October), 269,528 in scope; rejected individual_provider 7,900,879, taxonomy_not_enabled 1,271,880, keyword_excluded 448,798, missing_name 31. Applied with checksum (`--release-date 2026-11-02 --label 2026-11-02-full --expect-rows 9852180 --apply`), run `6f5e816c-9d5d-445b-b012-7cf62670b9c7`. The deactivation report now ships as `.xlsx` with an "NPPES Deactivation Date" header; converted it to CSV with a stdlib script (360,673 rows) and applied it as run `022e8c41-4ec9-4ea9-b308-072753ca0692`. Then `python -m nppes_ingest.medicare --apply`, run `ffabc149-3a0b-4f36-bb20-8a021b6b516b` (2024 data year, dataset `a2d56d3f…`, which CMS marks "latest"; still the newest year).

Fixes: `scripts/nppes_ingest/mapping.py` accepts "NPPES Deactivation Date" as an alias (without it every deactivation date would have been stored empty). `scripts/nppes_ingest/medicare.py` `discover_latest_dataset` matches catalog titles that now carry a " : <date>" suffix and prefers the distribution marked "latest" within a year (it was silently falling back to the hard-coded dataset). One test added for each; `python -m unittest discover -s scripts/tests -t scripts` 90 OK.

**Database / System Result.** NPPES: 3,027 new providers, 16,889 updated, 249,612 unchanged, 4,716 field-history rows; 84 claimed leads refreshed, 32 change alerts; identity keys 3,770 changed; registry matching 1,466 new pairs, 734 no longer match; exclusion keywords flagged 1 (521 held by reps, untouched). Deactivation: 376 providers marked deactivated (752 history rows), 360,297 NPIs not in scope skipped; 39 claimed leads refreshed, 28 change alerts. Medicare: 66 suppliers inserted (providers new to `npi_records`), 31,860 unchanged, 28,134 skipped (not in `npi_records`), 0 claim-drop alerts.

**Safety Status.** Nothing deleted; groups not touched; leads only had provider snapshot fields refreshed. `--remove-excluded` not run. The 11 GB extracted CSV, the deactivation folder `C:\Users\Caroline.Richards\nppes_deact_2026-11`, and both October and November zips are still on disk.

## 2026-11-02 — Borrow a teammate's exclude keywords

**Author.** Ben (with Claude).

> **Reminder for Caro:** this is merged to `main` but not confirmed live. Please check it in your browser (Prospect > Exclude keywords > "Add a teammate's keywords"), and deploy the worker if it isn't automatic. Delete this note once done.

**Objective.** Let a user add another user's saved exclude keywords to their own list.

**Actions Completed.** Added read-only `GET /auth/keyword-sources` (`worker/src/lib/auth.js` `listKeywordSources`, route in `worker/src/index.js`): teammates with saved keywords, excluding the caller, disabled users and `-bot` accounts. Added an "Add a teammate's keywords" link and picker under Exclude keywords (`docs/index.html`, `docs/app.js`); the chosen keywords are merged into the user's own chips (de-duped, existing kept) and saved once through the existing `auth/exclude-keywords` call. Added a unit test in `worker/test/auth.test.js`.

**Database / System Result.** None. No schema change; no one's keywords are written except the caller's own.

**Safety Status.** Any signed-in user can now see teammates' keyword lists (assumption: not sensitive). Worker tests pass; not browser-tested. The worker may need a manual deploy.

## 2026-10-27 — Batch 4: enrollment, product shifts, last touched, local pattern, why they signed

**Objective.** Put more useful facts in front of a rep before a call, and start learning what wins.

**Actions Completed.**
- **Medicare enrollment** (`worker/src/lib/enrollment.js`). `GET /companies/product-mix` now also asks CMS's public provider enrollment file (2026-10-01 release; the id is a constant in `services/productMix.js` and should be moved when a newer quarter is wanted) and returns `enrollment`: enrolled or not, since when (read from the enrollment id), and as what type. Shown as an "Enrolled" chip on the card and in the brief; "not in the enrollment file" also shows beside the Fit and Trend chips.
- **Product shifts.** The same lookup also reads the 2023 by-supplier-and-service file and `buildShifts` names the categories that moved the most (at least $5,000 and 20%): "Orthotic Devices up 95% ($50k → $100k); Oxygen: stopped". Shown under the mix and in the brief ("Since last year"). The cache namespace moved to `cmsprofile2` so older cached answers without these fields are not used.
- **Last touched by anyone.** `GET /leads/last-touch` (`repos/lastTouchRepo.js`, `lib/lastTouch.js`): newest of a dial tap, a team note, or a line in a claimed lead's call log (import lines are ignored). Card and brief show "Last touched Oct 3, 2026 by Ana", highlighted when within 14 days.
- **Local pattern.** `GET /companies/state-pattern` (`repos/statePatternRepo.js`, `statePattern` in `lib/intel.js`): from call intel, the objection heard most and the billers reps meet in the lead's state; needs at least 3 leads with call notes. Shown on the card and in the brief.
- **Why they signed.** `sql/056_win_reason.sql` adds `lead_intel.win_reason`. `docs/closereason.js` wraps `apiPost` so that when a lead is saved as onboarded a small bar asks what tipped it, and when saved as not interested it asks why (stored as the existing objection). It never blocks the next call and goes away after 25 seconds. "Why they signed" is also in Call intel, and Insights > Pipeline has a "Why leads sign" list (`pipeline.winReasons`).

**Database / System Result.** sql/056 is written and NOT run; without it everything else works and the win reason is not saved (the app says which file to run). No other schema change.

**Safety Status.** Read-only lookups to public CMS files and our own tables; the only write is the call-intel reason a rep picks. Worker tests pass (see the run); not browser-tested. Needs a Worker deploy and a frontend publish.

## 2026-10-27 — Claimed leads sort by claimed date

**Objective.** Let a rep order their Claimed list by when they claimed each lead.

**Actions Completed.**
- The "Claimed by" column (always the rep's own name, so sorting it did nothing) is now "Claimed": the claim date with the year, the name underneath. Clicking it sorts newest claim first, then oldest. Worker: new `claimed` sort (`claimed_at`, newest first, blanks last) in `worker/src/lib/leadView.js`; frontend `docs/app.js`, `docs/index.html`.

**Database / System Result.** None.

**Safety Status.** Read-only display and ordering change. Worker tests pass; not browser-tested. Needs a Worker deploy and a frontend publish.

## 2026-10-22 — Draft plan: lead outcomes from BD MEETINGS

**Objective.** Plan how to bring BD MEETINGS results (onboarded, contract sent, dead, disqualified) into Prospector as per-NPI conversion labels for analysis, scoring and prediction.

**Actions Completed.** Added `documentation/plans/LEAD_OUTCOMES_PLAN.md` (draft / RFC) and linked it from `documentation/plans/README.md`. Documentation only.

**Database / System Result.** None. The plan proposes an additive `lead_outcomes` table (`sql/054`, not written or applied).

**Safety Status.** No code, schema or production data touched. Awaiting review by Ben and Malak.

## 2026-10-22 — Quiet chip on Claimed leads, and reassigning stale leads

**Objective.** Warn a rep before their lead is handed back, and let an admin give a quiet lead to another rep instead of only returning it to Prospect.

**Actions Completed.**
- **Quiet chip.** `quietDaysOf` (`worker/src/lib/leadView.js`) gives whole days since the last activity, blank when a meeting or callback is ahead or the lead is finished. `toLeadDTO` now carries `quietDays`. The Claimed list shows "Quiet 21d" beside the company name once it passes the rep's own cold-after setting (the Today "Change" value, exposed as `window.dmeHooks.staleDays`).
- **Reassign.** Stale leads panel gets "Give to" and "Reassign N". `POST /admin/stale-leads/reassign` (admins; up to 200) re-checks staleness, then moves each business through the existing `resolve_ownership_conflict` function (sql/005): atomic, a `reassigned` event per lead with the admin as approver and the reason, and the whole business group moves together. Leads with no business group, already owned by the target, or worked since the list loaded stay put. The target must exist and not be disabled. A dated note line ("Reassigned by <admin> from <rep>...") is added to each moved lead so the new owner sees why and the quiet clock restarts; `noteKind` files that line as context, so it is not counted as a call.

- **Sort, filter and Send to Disconnected (Stale leads).** Every column header sorts (click again to reverse); filters for rep, status, state and specialty list the values that exist with counts, plus a company/NPI search and Clear filters; a Specialty column was added. "Send N to Disconnected" (`POST /admin/stale-leads/disconnect`, admins, up to 200) re-checks staleness, then sets `is_disconnected`, status "disconnected", `status_updated_by` the admin, and adds a dated "Disconnected by <admin>" note line (filed as context, not a call), the same state a rep gets from their own Move to Disconnected.

**Database / System Result.** None. No schema change.

**Safety Status.** Reassigning changes ownership, so it asks for confirmation and uses the sanctioned audited function. Worker tests pass (373/373); not browser-tested. Needs a Worker deploy and a frontend publish.

## 2026-10-21 — Digest test button and the Stale leads hand-back

**Objective.** Let the super admin see the weekly digest on demand, and let an admin return claimed leads nobody is working to Prospect.

**Actions Completed.**
- **Send me the digest.** `POST /admin/digest/test` (super admin; `sendDigestNow` in `worker/src/services/digest.js`) sends the signed-in super admin the same avatar note the Monday cron sends, without the once-a-week guard. A "Send me the digest" button on the super admin Home calls it.
- **Stale leads (Admin tab).** New "Stale leads" section (`docs/stale.js`, wired through `docs/team.js` and `docs/index.html`). `GET /admin/stale-leads?days=` lists claimed leads that are quiet for N days (14 to 365, default 30; "stale" is the same rule as a rep's Today screen: no meeting or callback coming up, not won, lost or refused), with rep, status, state and quiet days, a rep filter and select-all. `POST /admin/stale-leads/hand-back` returns the ticked ones to Prospect through the existing `release_claimed_leads` function (sql/013) once per owner, so the lead row, notes and history stay and anyone can claim it again; leads worked since the list loaded are left alone; up to 200 at a time. Because that function records the release as the owner's own choice, a second `released` ownership event (source `admin_stale_handback`, approved_by the admin, with the reason and number of quiet days) is written so the history shows an admin did it. Reassigning to another rep was deliberately not built: claiming for someone else goes through the claim rules and needs its own care.

**Database / System Result.** None. No schema change; uses the existing release function and `lead_ownership_events`.

**Safety Status.** The hand-back changes ownership (leads leave a rep's Claimed list), so it asks for confirmation, only affects leads that are still stale at the moment of the click, and keeps the full history. Worker tests pass (368/368); not browser-tested. Needs a Worker deploy and a frontend publish.

## 2026-10-21 — Batch 3: phone-system call-log import, weekly digest, and the registry date as a real date (sql/053 applied)

**Objective.** Make pickup numbers exact by importing the phone system's own call log, send the super admin a weekly summary, and show the registry's last-updated date as a month and year instead of "x years ago".

**Actions Completed.**
- **Registry date.** The "Registry" chip and the brief now read "Updated Sep 2024" (and "registry updated Sep 2024"); the age moves into the hover text.
- **Call-log import (needs sql/053).** `sql/053_call_records.sql` (`call_records`: time, agent, 10-digit phone, duration, outcome; the same agent, number and time is stored once). `docs/calllogcsv.js` reads a CSV export in the browser (quotes, CRLF, BOM, comma, semicolon or tab separators), finds the date, phone, duration, outcome and agent columns from the headers, and shows what it found before anything is sent. Insights > System has a "Phone system call log" card: choose the file, then Import sends it in chunks of 500 to `POST /admin/call-log/import` (admins). `worker/src/lib/callLog.js` cleans each row (UTC dates in ISO or M/D/YYYY forms, mm:ss durations, phone to 10 digits), skips bad rows with a reason, and decides "answered" (the outcome says so, or the call lasted 15 seconds or more; voicemail, no answer, busy and the like are misses). Matching to leads is by phone number at read time, not stored against an NPI. Pickup: a lead's "Answered X of Y calls" chip now uses the phone system's calls when it has any for the lead's numbers (main line, contacts, branches), replacing the estimate built from typed results, and its tooltip says so. Insights > People gets a "Phone system calls" card (calls, answered rate, minutes, by agent, by weekday).
- **Weekly digest.** `worker/src/services/digest.js` and `lib/digest.js`: a Worker cron trigger (`[triggers] crons = ["0 6 * * 1"]` in `worker/wrangler.toml`, Monday 06:00 UTC) sends each super admin one avatar note: calls and claims for the last 7 days against the 7 before, reps active, up to two things worth a look, and what is waiting in the queues. At most one per person per week. The Worker's default export is now `{ fetch, scheduled }`.

**Database / System Result.** sql/053 was applied on 2026-10-21 at the user's request to the dmedesk-prospector project as migration `call_records`; checked afterwards: the table exists and is empty, row level security is on, 4 indexes, no access for `anon` or `authenticated`. The digest needs no SQL (it uses the avatar notes table). Worker deployed as 0b4b2cd6 with the cron trigger `0 6 * * 1` registered.

**Safety Status.** Worker tests pass (360/360); not browser-tested. The import writes only to the new table. Needs sql/053, a Worker deploy (which also registers the cron trigger) and a frontend publish.

## 2026-10-21 — Leads grouped by business in Claimed and Prospect

### Objective
Show leads of one business together: under the company name when members share one name, under the authorized official when the names differ but one person is behind them, with the businesses beneath (Design A, with foldable sections for big groups, Design C). Applies to Claimed and Prospect; "who to call" and "why to call" stay in each lead's own expanded card, unchanged.

### Actions Completed
- Worker: `parseListParams` accepts `grouped=1`; `chunkIntoGroupPages` (leadView.js) cuts pages between whole business groups, a group sitting where its first member falls in the chosen sort; `listClaimedPage` has a grouped path (id/group query over the same filter and sort, then only the page's rows). The row-by-row path is unchanged. Members already shown in the group are left out of each lead's "other locations".
- Frontend: new `docs/leadgroups.js` (naming, header rows, open/close remembered per tab); `app.js` draws Claimed and Prospect through it; one "Group by business" switch for both lists, on by default; the row "N locations" badge and "Related" chip stay quiet when a header covers them.
- Look, after reviewing a preview with fake data (fake API, no live data): a group is one tinted block with a solid accent bar, the lead names indented under the header and a gap after the last lead, so a lead below it is plainly outside; leads inside a group are one compact line (the specialty pill, icon row, quick buttons and time pill are left to the opened card); in a one-name group the name is dimmed and the place stands out; groups of 4 or fewer start open; in a big group (12+ leads or 3+ company names) each company section folds, sections over 8 leads start folded, and one company covering the whole group gets no section.
- Claimed groups only when the Worker answers with whole groups (`grouped: true`), so the page deployed before the Worker shows ordinary lists.
- 361 worker tests pass (new: groupedClaimed.test.js, leadgroups.test.js). Looked at in the browser pane against fake data only.
- Note: commit a81abc3 (another session) had already swept an earlier version of app.js, index.html, style.css and this entry into main without leadgroups.js or the Worker half; this commit completes it.
- Mistake caught and repaired: a version-bump loop with a bad regex briefly rewrote `=1/=2/=3` across docs/index.html; it was rebuilt from HEAD plus the other session's pending additions plus mine and verified byte-for-byte.

### Database / System Result
None. No SQL needed.

### Safety Status
Read-only change to how leads are listed; no ownership or data changes. The Worker must be deployed for Claimed grouping to appear.
## 2026-10-21 — Batch 2 of the new ideas: follow-up dates, team search filters, weekly goals (sql/051 and sql/052, written, not run)

**Objective.** Let a rep schedule a return to any lead, filter Prospect by what the team knows, and show goal progress on the super admin Home.

**Actions Completed.**
- **Follow-up dates (needs sql/051).** `lead_intel.follow_up_at` and `follow_up_by`: set from the Call intel box (a date field and 3 days / 1 week / 2 weeks / 1 month / Clear chips) on any lead, claimed or not. `GET /leads/follow-ups?today=` (`worker/src/repos/followUpRepo.js`) returns the ones the signed-in rep set that are due, each with a card-shaped company so call mode can dial an unclaimed lead; `docs/today.js` shows a "Follow-ups due" card with Call, Open in call mode and Done (clears the date).
- **Team search filters (needs sql/052).** New optional criteria `newSupplier` (NPI under 2 years old), `establishedSupplier` (15+ years), `untouched` (nobody has claimed, called, noted or tagged it), `tag` and `objection`, read in `worker/src/lib/searchFilters.js`, added to the saved-progress fingerprint, offered as "loosen this" suggestions, and shown as controls in the Prospect "Only show" row, hidden until the Worker's capability check (`teamFilters`, a probe of `provider_filter_sql`) says sql/052 is installed. `sql/052_team_search_filters.sql` renames the live `provider_filter_sql` to `provider_filter_sql_base` and adds a thin wrapper with the old name that appends the new clauses; with none of the new keys it returns the base text unchanged, lookups by NPI, phone or name are left alone, and a one-line rollback is in the file. Baseline recorded before running it: Florida with active Medicare billers = 2,752 matches.
- **Weekly goals (needs sql/051).** `team_goals` table; `GET` and `POST /admin/goals` (admins); a "Weekly goals" card on the super admin Home with progress bars (calls and meetings held this week, from `admin/team-activity`) and a Set/Change goals form.

**Database / System Result.** sql/051 and sql/052 were applied on 2026-10-21 at the user's request to the dmedesk-prospector project as migrations `followups_and_goals` and `team_search_filters`. Checked afterwards: Florida with active Medicare billers still returns 2,752; with none of the new keys `provider_filter_sql` returns exactly the base function's text; an NPI lookup is unchanged; new filters work (Florida new suppliers 2,655; active Medicare and untouched 2,595; no tags or objections recorded yet so those return 0). Worker deployed as 111d9a62.

**Safety Status.** Worker tests pass (338/338); not browser-tested. Needs a Worker deploy and a frontend publish.

## 2026-10-21 — Batch 1 of the new ideas: Try again now, Who we're up against, same owner elsewhere, follow-up email

**Objective.** First batch of the ideas agreed after the Insights/Home work: use the call intel and call history to help reps decide who to call and what to say.

**Actions Completed.**
- **Try again now (Today).** `buildTodayView` (`worker/src/lib/leadView.js`) now returns `retry`: claimed leads whose last call result that says anything about being answered was voicemail, no answer or similar, 3 hours to 14 days ago, with the number of misses in a row, leaving out finished leads, leads with a meeting or a callback already due. `docs/today.js` shows only the ones whose local time is a good time to call right now, as a "Try again now" card with a "Call these N" button that opens call mode.
- **Who we're up against (Insights > Pipeline).** `billerCounts` (`worker/src/lib/intel.js`) groups the "Current biller" answers loosely (case, punctuation and company endings ignored; "in-house" is one bucket) with the objections that came with each; shown as a card next to "Why leads say no".
- **Same owner elsewhere.** `GET /companies/same-owner` (`worker/src/lib/sameOwner.js`, `worker/src/repos/sameOwnerRepo.js`): other active NPIs with the same authorized official name, kept only when in the same state or sharing the official's phone, and dropped as ambiguous when a common name has more than 12 same-state matches and nothing else backs it up. Shown in "Why call" and the call panel, and in the brief ("the owner also runs 2 other businesses", with a first question about them).
- **Follow-up email.** The brief panel and cards get "Copy email: after a call" and "Copy email: after a voicemail", built from the same signals and the call intel (their email, the biller they named), with `[day] at [time]`, `[your name]`, `[company name]` and `[number]` left to fill. No prices, results or freebies are promised.

**Database / System Result.** None. No schema change; reads `npi_records`, `leads`, `app_users` and `lead_intel` only.

**Safety Status.** Read-only features. Worker tests pass (324/324); not browser-tested. Needs a Worker deploy and a frontend publish.

## 2026-10-21 — New/Established badge, Medicare icon, call intel, auto-disconnect sweep, separate Insights page, super admin Home, Insights/Admin de-duplication

**Objective.** Several requests in one: show how new a supplier is, mark leads that bill Medicare, keep what reps learn on calls in structured fields, finish auto-disconnect, give Insights its own page for admins, give the super admin a different Home, and remove what the Insights and Admin pages both showed.

**Actions Completed.**
- **NPI age badge.** `npi_records.enumeration_date` already exists (270,148 of 276,893 rows filled), so no schema change. `worker/src/repos/enumerationRepo.js` reads it for the results on screen (search results via `companyService.attachEnumerationSafe`, the claimed list via `leadsRepo.attachEnumerationDates`). `docs/leadage.js`: registered under 2 years ago is "New", 15 or more years ago is "Established", in between no badge. Shown as a badge in the Prospect and Claimed rows, as a chip in "Why call" (a "New" chip also in the call panel snapshot), and in the brief ("a new supplier (NPI since Jun 2025)", with its own pain point).
- **Medicare icon.** A dollar icon in the row signals (green when the lead has Medicare claims; hover shows claims and payment), Prospect and Claimed.
- **Call intel (needs sql/050).** New `sql/050_lead_intel.sql` (table `lead_intel`, one row per NPI: current biller, gatekeeper, best direct line, email, size, and the main objection from a pick-list; service-role only). Worker: `lib/intel.js`, `repos/intelRepo.js`, `GET /leads/intel` and `POST /leads/intel`. Frontend `docs/leadintel.js`: a "Call intel" box on the Prospect card and in the call panel; each field saves when you leave it. The call brief now uses it (gatekeeper in the front-desk line, the biller they named in the objection reply, the objection they gave first, the email in the close, the direct line). Insights gets "Why leads say no" (from `lead_intel.objection`).
- **Auto-disconnect.** Besides flagging, a lead whose numbers were all already flagged "not in service" is now sent to Disconnected when it comes up in the call list (one try per lead; a failure shows the lead normally).
- **Team call counts: no change.** Phone taps on unclaimed leads are already counted as calls, and a result logged with a team note is not an extra call, so counting both would double count. Results logged as team notes only feed the "Answered X of Y" chip.
- **Insights is its own page.** New Insights tab (visible to admins and super admins) with `#viewInsights`; `GET /admin/insights` and `/auth/flags` now allow admins; only sending avatar notes stays super admin. The Today takeover is gone from `docs/insights.js`.
- **Super admin Home.** `docs/superhome.js` replaces the Today screen for a super admin only (the tab reads "Home"): today against yesterday, things worth a look, what is waiting in the admin queues, who has been active, and system health, each with a link to where the work is done. Everyone else keeps Today.
- **De-duplication.** System health appeared on both pages: it now lives only under Insights > System (Admin > Controls points to it and no longer fetches `/admin/system`). The pipeline funnel and conversion by rep, specialty and state appeared on both: it now lives only under Insights > Pipeline, with a "claimed in" period (30 days, 90 days, 6 months, all time) and a new "Which reps convert" table; Admin > Team activity points to it. The Insights People table keeps adoption columns only (last active, vs last week, searches, open leads, never called), because calls, meetings and claims per rep already live in Team activity. The suggestions list on Insights is now a count with a link, because the full list and actions are in Admin. New `data-goto` links jump between the pages.

**Database / System Result.** `sql/050_lead_intel.sql` is written but not applied: it needs the user's go-ahead. Everything else needs no schema change. Until 050 is applied, Call intel shows "not set up yet".

**Safety Status.** Worker tests pass (312/312); every `docs/*.js` file syntax-checks; none of it is browser-tested. Needs a Worker deploy (enumeration dates, intel routes, insights for admins) and a frontend publish. Admin > Team activity lost its date-range funnel (custom dates and "this week"); the Insights funnel offers fixed periods instead.

## 2026-10-21 — A claimed business's whole group goes to its owner (sql/038, written, not run)

### Objective
User question: do claimed leads appear with their group? Finding (code read, not run): Claimed leads showed only the user's own lead rows; other NPIs in the group appeared only as "Other locations" inside a lead, and only if they were lead rows. Merges never claimed siblings ("ownership never changes"). Other reps were already shielded: Prospect hides groups someone else owns (`owned_group_npis`) and claiming them is blocked. Decision (user): auto-claim the whole group for its owner.

### Actions Completed
- `sql/038_auto_claim_group.sql`: `auto_claim_group_siblings(group, actor, max=50, dry_run)`, `auto_claim_group_siblings_for(groups[], actor)`, and `auto_claim_existing_groups(...)` (one-off backfill, dry run by default). Rules: exactly one owner in the group; only NPIs with no active claim, not disconnected, in `npi_records`, not deactivated; groups with more than 50 such NPIs are skipped and reported (`too_many`); new lead rows built from `npi_records` with a `claimed` ownership event (source `auto_claim_group`); takes the same per-group lock as `claim_leads`.
- `resolve_identity_match` replaced (otherwise identical to sql/030): after joining two groups it auto-claims for the single owner; a failure there never undoes the merge; the result is recorded in the decision metadata.
- Worker: `exportCompaniesToLeads` calls `auto_claim_group_siblings_for` after a successful claim (best effort; claim never fails because of it) and returns `groupMatesClaimed` / `groupsTooLarge`; the claim toast mentions them. 299 worker tests pass (4 new in `worker/test/groupClaim.test.js`).

### Database / System Result
Installed by Claude on 2026-10-21 on the dmedesk-prospector Supabase project (pcvyrkisvvtiteoiuplg; verified first: the 8 DME tables, 7,369 leads, 66,572 group members) as migration auto_claim_group_038 in one transaction. The existing merged groups were NOT touched: a dry run (uto_claim_group_siblings(..., dry_run => true) over every single-owner group) found 2,413 single-owner groups, 509 that would gain leads, 2,568 leads that would be created (largest gain for one group: 50), and 5 groups skipped as too large (414 NPIs; the largest has 104). From now on every claim and every merge that leaves one owner auto-claims that group's other NPIs. BACKFILL RUN (2026-10-21, user-approved, via auto_claim_existing_groups(..., dry_run => false) in 13 batches): 2,568 leads created, exactly the dry-run figure; active claims 2,590 -> 5,158; 2,568 'claimed' events with source auto_claim_group, every one matching the lead's owner; 0 NPIs with two active claims; 0 groups with two owners; 0 open ownership conflicts. Per rep added: Rick Nelson +1,224, Kaity James +839, Nora Atkins +230, Ben Arthur +163, Selene Myles +62, Jasmine Green +36, Jimmy Pearson +14. 5 groups were skipped as too large, then claimed on the user's instruction with a raised limit (auto_claim_group_siblings(group, null, 200, false)): Athletic and Therapeutic Institute of Naperville +104 (Rick Nelson), Aurora Medical Group +101 (Kaity James), Health Care Solutions at Home +85 (Kaity James), ATG Designing Mobility +65 (Rick Nelson), Advanced Diagnostic Imaging +59 (Rick Nelson) = 414 more. Totals now: 2,982 auto_claim_group events, 5,572 active claims, 0 conflicts, 0 NPIs claimed twice, 0 groups with two owners, and a dry run over every single-owner group finds nothing left to claim. Run `select public.auto_claim_existing_groups(null, 50, 50, true);` (dry run) repeatedly with the returned `next` to see what the backfill would claim before running it for real.

### Safety Status
This changes ownership rules (siblings become claimed without the rep choosing them), which is why it is capped, skips conflicted groups, never re-claims disconnected NPIs, and leaves a `claimed` event for every row. Not yet handled: "Return to Prospect" on one NPI releases only that NPI, so its auto-claimed group-mates stay with the rep.

## 2026-10-19 — Call brief as a side panel next to the call panel; the call-mode avatar moves to the outer edge

**Objective.** Offer the call brief from inside the call panel, opening beside it, and keep the call-mode avatar from being covered by the panels.

**Actions Completed.** `docs/callmode.js`: a "Call brief" button in the lead card (prospect and claimed modes) opens a second panel immediately to the left of the call panel (`#callBriefPanel`). It shows the same brief as the cards (`dmeHooks.briefHtml`, with the Copy brief button), follows the lead on screen as you move to the next one (refetching only when the lead changes), and closes with its own Close button, when the call panel closes, or on the done screen. On screens narrower than 1100px there is no room side by side, so it opens over the call panel instead. `docs/style.css`: the panel widths are now variables (`--call-drawer-w`, `--brief-w`). The call-mode avatar ("call helper", `.buddy-call`) had still been positioned for the old 440px panel, so after the panel was widened to 520px it sat partly under it; it now sits at the outer edge of whatever is open (the call panel alone, or the call panel plus the brief), and is hidden only when the brief is open and the window is 1320px wide or less, where there is no room for it.

**Database / System Result.** None. Front-end only.

**Safety Status.** Not browser-tested. Needs only a frontend publish.

## 2026-10-19 — Call plan rewritten from cold-call research; conversion tables made readable

**Objective.** Make the brief's call plan follow what cold-call research agrees on, with no free-audit offer, and make the "Which specialties convert" and "Which states convert" tables easy to read.

**Actions Completed.** (1) `docs/callbrief.js`: the call plan now has eight parts. Opening line (who you are, why you are calling and how long it will take, with the lead's own detail; no "is this a bad time"), "If the front desk asks" (a plain business-matter line that asks for the owner by first name and never pitches the front desk), likely pain point, talking point, "Questions to ask" (one chosen for this lead, then three that suit any supplier), "If they push back" (not interested; we do it in-house or already have a biller; not a good time; plus an owner-operator one when relevant), each as agree, ask, then a small next step, never criticising the current setup, "Close" (two specific times) and "Voicemail" (under 25 seconds, with name, company and callback placeholders). No free audit or other freebie is offered anywhere, and a test checks that. The list sections render as nested lists on screen and in the copied plain text. (2) `docs/insights.js`: the two conversion tables are replaced by one block per specialty or state: its name and claimed count, then a short bar and percentage for Called, Meeting held and Onboarded, with the counts on hover; rows with fewer than 5 claimed leads are faded. Styles in `docs/style.css`.

**Database / System Result.** None. Front-end only.

**Safety Status.** Worker tests pass (295/295); not browser-tested (the segment markup was checked in Node). Needs only a frontend publish. The script wording is a draft for the team to review.

## 2026-10-19 — Call brief reframed for business development (signing suppliers with the outsourcing company)

**Objective.** The call brief's "Call plan" pitched DME Desk's voice receptionist. It is now a business-development call to get a DME supplier to sign with the outsourcing company.

**Actions Completed.** `docs/callbrief.js`: the five plan parts (opening line, likely pain point, talking point, discovery question, likely objection) now describe the company running a supplier's full back office: intake and benefits verification, prior authorizations, billing and denials follow-up, and patient and resupply calls. The pain point is still chosen by the strongest signal (growing, high Medicare volume, rental-heavy, several locations, owner-operator, shrinking, small team); the talking point names the lead's vertical paperwork when it sells orthotics and prosthetics, CGM or lymphedema; objections are acknowledge-then-offer-a-quote guidance with no invented figures or results. The opening line uses the placeholder `[company name]` (and `[your name]`) for each rep to fill in. The "What we know" facts are unchanged. Tests in `worker/test/callbrief.test.js` updated, including a check that no DME Desk or receptionist wording remains.

**Database / System Result.** None. Front-end only.

**Safety Status.** Worker tests pass (289/289); not browser-tested. Needs only a frontend publish. The company name is a placeholder until it is confirmed, and the service list should be checked by someone on the team.

## 2026-10-19 — Insights tables reworked so they no longer overflow

**Objective.** The tables on the App insights page ran off their cards.

**Actions Completed.** Cause: every table reused the Prospect results table styles (a 760px minimum width, a sticky header, wide padding) and forced no-wrap on every cell, so a table inside a narrow half-width card was wider than the card. `docs/insights.js` now builds all six tables (People, Which specialties and states convert, Claimed but never called, Territory, Empty searches, Errors) through one `table()` helper with labelled cells; `docs/style.css` gives them compact padding, wrapping text, right-aligned tabular numbers, and, when the card is narrower than 560px (a container query on `.ins-card`), turns each row into a small stacked block with the column names beside the values. A plain horizontal scroll inside the card remains as a last resort.

**Database / System Result.** None. Front-end only.

**Safety Status.** Not browser-tested; the generated table markup was checked in Node. Needs only a frontend publish.

## 2026-10-19 — Call brief built from the lead's own data (AI removed)

**Objective.** Replace the Gemini-written "Prep a call brief" with a brief built only from what the app already knows about the lead.

**Actions Completed.** New `docs/callbrief.js` (pure `buildCallBrief`, tested in `worker/test/callbrief.test.js`). The brief has two parts. "What we know": who to ask for and their numbers, local timing, Medicare money, trend, what they sell and whether it is in the team's verticals, rental share and urban/rural, company type, locations and same-address providers, registry age, earlier calls and pickup, team tags and comments, and a claimed lead's status and call log. "Call plan": opening line, likely pain point, talking point, discovery question and likely objection, each chosen by fixed rules from the strongest signal (growing, high volume, rental-heavy, several locations, individual, no website, shrinking), so the same lead always gives the same brief. It fetches the cached product mix, same-address and team-notes answers when the button is pressed, has a Copy brief button, and is used by both the Prospect and Claimed cards (`docs/app.js`). Removed: `worker/src/services/aiBrief.js`, the `POST /brief/generate` route, the Gemini config and "AI call briefs" system-health entry, the "brief" feature counter, and the Gemini lines in `worker/wrangler.toml` and `worker/README.md`. The legacy `backend/` and `appscript/` code and the root `README.md` (which describe them) were not touched.

**Database / System Result.** None. No schema change, no new endpoint, no outside service.

**Safety Status.** Worker tests pass (288/288); not browser-tested. Needs a Worker deploy (to remove the endpoint) and a frontend publish. The `GEMINI_API_KEY` and `GEMINI_MODEL` secrets in Cloudflare are now unused and can be deleted from the dashboard; I did not touch them.

## 2026-10-19 — Call panel redesign: Prospect card look, big Call button, team-note logging with a separate Claim

**Objective.** Make the call panel look like the Prospect card, keep the big Call button, and stop "log this call" from claiming a lead automatically.

**Actions Completed.** `docs/callmode.js` and `docs/style.css`: the panel now uses the Prospect card's pieces. A hero card (avatar, name, specialty and place, NPI with copy, local time, the contact with role badge, a much larger Call button, address and website rows), a "Why call" card (snapshot chips plus a "More about this lead" fold), and one work card. For prospects the work card is "Team notes": tap a result, add a note, and Save & next stores it as a team comment such as "Voicemail — left a message" (`POST /leads/annotations/comment`) without claiming; tags and earlier comments show in the same card. Claiming is its own footer button, "Claim lead", which claims the lead and moves any pending result or note onto the claimed lead (the old behavior, now optional and with Undo). The "Disconnected" result is unchanged (still confirms and sends the lead to the shared Disconnected list). Claimed leads keep "Log this call" (result, note, call back, meeting) with Team notes below. `docs/leadnotes.js`: `annotationsPost` hook and a no-form mode. Worker: comments that begin with a call result now count toward the pickup history chip (`summarize` in `lib/annotations.js`, merged in `companyService`).

**Database / System Result.** None. No schema change; results are stored in the existing `lead_comments` table (sql/049, already applied). Results logged this way do not appear in team call counts or Today, which read claimed leads' call logs and phone taps.

**Safety Status.** Additive except that a result tap on a prospect no longer claims it. Worker tests pass (281/281); not browser-tested. Needs a Worker deploy (pickup merge) and a frontend publish. Follow-up fixes after first look: the Call button icon is now sized (it had stretched), the contact line above it is not repeated under it, and on prospects "Save note & next" and "Claim lead" are two equal neutral buttons so neither looks like the main action (the teal is kept for Call).

## 2026-10-19 — Call panel: auto-disconnect on dead lines, NPI shown, calmer layout

**Objective.** Stop reps spending time on leads whose every number is dead, show the NPI in the call panel, and make the panel less cluttered.

**Actions Completed.** (1) `docs/callmode.js`: when a rep flags a number "Not in service" and the lead has two or more numbers on file that are now all flagged not in service (including flags teammates made earlier), the lead is sent to Disconnected automatically with no confirmation: prospects through `POST /export/disconnected`, claimed leads through `POST /leads/disconnect`, then the call list moves on and a toast says why. A "Wrong number" flag does not count toward this, and a lead with only one number is never auto-disconnected. (2) The NPI is shown under the lead's place and specialty with a copy button. (3) Layout: the Why call, product mix, same-address and earlier-contact detail now sit under a collapsed "More about this lead" fold; Team notes sit under a second fold whose label shows the tag and comment counts; the always-visible part is a single snapshot line (Medicare money, pickup, earlier contact, product fit, trend, and the lead's tags). Which folds are open is kept while moving between leads. Suggested tags are limited to four. Files: `docs/callmode.js`, `docs/whycall.js`, `docs/leadnotes.js`, `docs/style.css`.

**Database / System Result.** None. No schema change and no new endpoint; an automatic disconnect uses the same endpoints as the manual button, so it moves the lead out of Prospect or Claimed for the whole team and cannot be undone from the app.

**Safety Status.** Front-end only. Worker tests pass; not browser-tested. Needs only a frontend publish (no Worker deploy).

## 2026-10-19 — Team notes without claiming, CMS trend/rental/area, richer call panel, territory map

**Objective.** Let any rep leave comments and tags on a lead without claiming it, show more of what CMS knows about a supplier, give the call panel the same information as the card, and show where the team is winning by state.

**Actions Completed.** (1) Team notes: new `sql/049_lead_comments_tags.sql` (`lead_comments` append-only, `lead_tags` one row per NPI+tag, both service-role only), `worker/src/lib/annotations.js`, `worker/src/repos/annotationsRepo.js` and routes `GET /leads/annotations`, `POST /leads/annotations/comment`, `/tag`, `/tag/remove`. A tag can be removed by the person who added it or an admin; up to 12 tags per lead, 500 characters per comment. Search results now carry `tags` and `commentCount` (`attachAnnotationsSafe`, best-effort). Frontend `docs/leadnotes.js` shows a "Team notes" block on the opened Prospect card and in the call panel, and small tag chips in table rows. Without the SQL the card says comments are not set up and writes return a clear 503. (2) CMS: `/companies/product-mix` now also returns `trend` (Medicare payments for 2022-2024 from the by-supplier files; new, growing, shrinking, steady, single year, or stopped), plus rental share and urban/rural on the mix. New cache namespace `cmsprofile`. Top referring doctors was NOT built: CMS's referring-provider file has no link to the supplier, so it cannot say which doctors send a given supplier business. (3) Call panel (`docs/callmode.js`): now shows the same compact "Why call" block (Medicare, type, freshness, pickup, product fit, trend, same-address, earlier contact) and the Team notes block for both prospects and claimed leads, and warms the next lead's details while the current one is being called. (4) Territory map: `worker/src/lib/stateHeat.js` feeds `territory` in the insights payload; `docs/insights.js` adds a tile map and table under Pipeline, switchable between leads claimed, pickup rate, meetings booked and onboarded (a pickup rate needs 5+ logged calls in the state). Tests: `annotations.test.js`, `stateHeat.test.js`, additions to `productMix.test.js`.

**Database / System Result.** One new migration, `sql/049_lead_comments_tags.sql`, applied on 2026-10-19 at the user's request to the dmedesk-prospector project (`pcvyrkisvvtiteoiuplg`) as migration `lead_comments_tags`. Verified afterwards: both tables exist and are empty, row level security is on, each has 2 indexes, and `anon` and `authenticated` have no read access. No other schema change; CMS reads are public and cached in `enrichment_cache`.

**Safety Status.** Additive. Comments are append-only. Worker tests pass (280/280); not browser-tested. Worker deployed (version 2db51622) and frontend pushed; team notes are live now that sql/049 is applied.

## 2026-10-19 — Prospect card: product mix from CMS ("What they bill Medicare for")

**Objective.** Show reps what a supplier actually bills Medicare for, so they know in seconds whether it is in the team's verticals (orthotics and prosthetics, CGM, lymphedema) and can open with a product.

**Actions Completed.** New `GET /companies/product-mix?npi=` (`worker/src/services/productMix.js`, pure grouping in `worker/src/lib/productMix.js`). It reads CMS's public "DME, Devices & Supplies - by Supplier and Service" file (2024 data, dataset `1746a83e-bb65-4300-8e02-21edbab77c6b`, about 20 rows per supplier) for one NPI when a Prospect card is opened, estimates payment per product as services x average payment, groups it into categories, maps HCPCS codes to the three verticals (the code ranges in `lib/productMix.js` are a first mapping and should be confirmed by someone who sells the products), and caches the result in `enrichment_cache` (namespace `cmsmix`, existing 1 hour TTL; "no rows" is cached too, CMS failures are not). The card's "Why call" strip shows a fit line ("In your verticals: CGM ($12k)" or "Outside your verticals: mostly wheelchairs"), a share bar and the top categories and items. Tests: `worker/test/productMix.test.js`.

**Database / System Result.** No schema change and no SQL. Reads one public CMS API, writes only cache rows in the existing `enrichment_cache` table.

**Safety Status.** Additive and read-only; failures are silent on the card. Worker tests pass (267/267); not browser-tested. Needs a Worker deploy and a frontend publish. If CMS later publishes a newer year, update the dataset id and `MIX_YEAR`.

## 2026-10-19 — October 2026 NPPES dry run; monthly script fixed (load deferred)

**Objective.** Validate the October release and make `scripts/monthly_refresh.ps1` ready for the next one. The user chose NOT to load October now.

**Actions Completed.** Extracted `npidata_pfile_20050523-20261011.csv` (11 GB) from the downloaded zip into `C:\Users\Caroline.Richards\nppes_extract_2026-10` and ran `monthly-full --dry-run` with the 55-keyword list: 9,852,180 source rows (+1.3% vs August), 268,447 would be staged; rejected: individual_provider 7,870,019, taxonomy_not_enabled 1,266,368, keyword_excluded 447,315, missing_name 31. Script changes: accepts `-Zip` (extracts only the npidata CSV into a new empty folder), reads the release date from the file name, `-DeleteExtracted`; the SHA-256 checksum is skipped only on the dry run and kept on the real run (a global `--skip-checksum` had disabled the same-file-applied-twice guard). Tested with a fake zip and a stub for python; the real ingest was not run through the script.

**Database / System Result.** None. Nothing was staged or applied; the dry run wrote only `scripts/out/2026-10-full.*`.

**Safety Status.** Wheelchair suppliers and dentists deleted on 2026-10-15 still return only through a future monthly load with the corrected keyword list. The 11 GB extracted CSV is still on disk.

## 2026-10-19 — Keyword fixes: `hair` and `dds` collisions; wheelchair suppliers unflagged

**Objective.** Act on the 2026-10-19 audit report: stop `hair` matching `wheelchair` and `dds` matching `Dodds`.

**Actions Completed.** `exclude_keywords.txt` (and the term list in `sql/audit_exclusions.sql`): `hair` -> `hair salon`, `hair studio`, `hair replacement`; `dds` -> `dds pc`, `dds llc`, `dds pllc`, `dds inc`, `dds,`, `dds ps`, `dds pa`, `dds sc` (plus `d.d.s`), so dentists named `X DDS PC` stay excluded while `Dodds` names are not matched. List is now 55 terms. `oxygen`, `sleep`, `therapy` unchanged (user decision). Ran `apply_exclusion_keywords` on production with the new list: released 18, re-flagged 7 dentists.

**Database / System Result.** Flagged providers 1,778 -> 1,767. No wheelchair provider is flagged any more (13 are visible in search). Deleted providers are NOT restored by this: wheelchair and similar suppliers that matched `hair` were among the 120,935 deleted on 2026-10-15 and come back only through an NPPES load with the corrected list. The 130 leads without an `npi_records` row are not from that cleanup: none has any provider history, all were created before it (July 22 - Oct 8), and `remove_excluded_providers` keeps every NPI that has a lead.

**Safety Status.** Reversible flag change only; no deletes. Residual risk: a business named e.g. `... DODDS PC` would match `dds pc`; two hair businesses (`... HAIR LLC`) are no longer excluded.

## 2026-10-19 — Supabase free-plan size: unused-index migration drafted

**Objective.** Supabase reports the database at 0.689 GB against the 0.5 GB free limit. Find safe reductions.

**Actions Completed.** Read-only size and index-usage queries on dmedesk-prospector. Largest tables: `npi_records` 260 MB (141 MB of it indexes), `npi_identity_keys` 102 MB, `provider_field_history` 82 MB, `lead_group_members` 52 MB, `registry_match_candidates` 40 MB, `identity_match_decisions` 37 MB, `lead_groups` 31 MB. Drafted `sql/047_drop_unused_indexes.sql` (drops `idx_npi_identity_keys_name`, `idx_npi_identity_keys_official`, `idx_npi_records_state_taxonomy`, about 32 MB). `idx_npi_records_city` is kept because the same-address lookup uses it. This alone will not get under 0.5 GB; the rest needs pruning old `provider_field_history` rows, slimming `npi_records`, or the Pro plan.

**Database / System Result.** None. The migration is NOT applied.

**Safety Status.** Read-only queries only; no production mutation. Index stats may have been reset, so recheck `idx_scan` before running.

**Follow-up (same day).** Rechecked: index stats were last reset 2026-07-15 (before the project existed), so 0 scans is lifetime. `provider_field_history` is 432k rows, all from 2026-09-16 to 2026-10-15 (nothing is "old"). 405,843 rows from the 2026-09-17 refresh run are first-fill rows (`old_value` null) of `address_line1`, `enumeration_date`, `address_line2`, about 47 MB of data, which are candidates to delete. A plain DELETE does not shrink the database; it needs `VACUUM FULL` (or `REINDEX`) afterwards. Not run.

**Applied (same day, at the user's request).** `sql/047` run on dmedesk-prospector: the three indexes are gone; database size 643 MB -> 612 MB (measured). `sql/048` was attempted and BLOCKED: `provider_field_history` has an append-only trigger (`provider_field_history_append_only` -> `reject_audit_mutation()`), so the first delete batch was rejected and nothing was deleted. The trigger was not touched. 048 stays unapplied pending a decision on that audit rule.

**sql/048 APPLIED (same day, after the user explicitly asked to disable the audit trigger).** Each delete batch ran as one transaction: `disable trigger provider_field_history_append_only` -> delete -> `enable trigger`; verified `tgenabled = 'O'` after every batch and at the end. 405,843 first-fill rows deleted (action `old_value` null, run 45cff87f, fields address_line1/enumeration_date/address_line2); 25,094 rows remain, including every row with a real change. `VACUUM FULL` run; `provider_field_history` 82 MB -> 7.6 MB. Database 612 MB -> 537 MB (still about 37 MB over the 500 MB free limit). The audit trail lost these first-fill rows permanently; no backup was taken (they held no change history). Audit trigger left enabled.

**Read-only investigation of npi_records / npi_identity_keys (same day).** No dead weight to delete: of 276,893 `npi_records` rows only 383 are deactivated and 1,767 excluded (about 1 MB); no column is wasteful (largest are `taxonomy_codes` 12 MB, `name` 7 MB; `taxonomy_description`/`taxonomy_license` are empty). The real saving is bloat from refresh updates: `npi_records` heap is 119 MB but live row data is about 65 MB (+ about 7 MB row headers), so roughly 40 MB is reclaimable; `npi_identity_keys` about 13 MB, `lead_group_members` about 9 MB. `VACUUM FULL` on those three (also rebuilds their indexes) should land the database near 475-480 MB, under 500 MB. Not run: it takes an exclusive lock, and `npi_records` is read by live search.

**Follow-up 2 (same day).** Drafted `sql/048_prune_provider_history_first_fill.sql` (batched delete of those 405,843 rows, then a manual `VACUUM FULL`; NOT applied). Confirmed the three fields are not in `nppes_escalating_fields()`. Reviewed `npi_records` indexes: `name_trgm` (38 MB), the three partial `active_*` indexes (65 MB) and the pkey are all heavily scanned, so little is safe to drop there. Possible but untested: `idx_npi_records_active_state` (20 MB), since `active_state_taxonomy` leads with the same expression; check with EXPLAIN on a state-only search first.

## 2026-10-19 — App insights layout: tabs instead of one long page

**Objective.** The insights page was one very long scroll. Make it quicker to read.

**Actions Completed.** `docs/insights.js` now has five tabs (Overview, People, Pipeline, Search & errors, System), remembered per browser, with count pills for failed requests and suggested notes. Panes are hidden rather than re-rendered, so a half-written note survives switching tabs. Features nobody used are one line instead of empty bars, healthy system checks are folded away, empty error and friction cards are one line, and the page is capped at a readable width. `worker/src/lib/insights.js` leaves integration accounts (username ending `-bot` or display name containing "(integration)") out of the team numbers.

**Database / System Result.** None.

**Safety Status.** Display and read-only logic only. Not browser-tested.

## 2026-10-19 — Prospect card: copy buttons, pickup history, same-address lookup

**Objective.** Make the opened Prospect card faster to use and more useful for deciding who to call.

**Actions Completed.** (1) Copy buttons beside the company name, Address and NPI (`data-copy-text` handler in `docs/app.js`). (2) Pickup history: `summarizePriorContact` now also returns `calls: {answered, total}`, counted from the lead's call-log lines using the same answered/missed rules as the best-times insight (`classifyResult`); `companyService` sums it across a company's branches into `company.pickup`, and the "Why call" strip shows "Answered 2 of 6 calls" (green at half or more, amber, red when none). It only exists for leads worked before and returned to Prospect, because that is where call logs live for unclaimed leads. (3) Same-address lookup: new `GET /companies/same-address?npi=&exclude=` (`worker/src/repos/sameAddressRepo.js`, pure matching in `worker/src/lib/sameAddress.js`). It reads `npi_records` by state, city and a street prefix (suite dropped), keeps providers with the same street and ZIP5, leaves out the lead, its branch NPIs and inactive providers, and marks ones a teammate has claimed. The card asks for it once when opened (`dmeHooks.whyCallOpened`) and shows "Also at this address" inside the strip. Tests: `worker/test/sameAddress.test.js`, additions to `whycall.test.js` and `teamActivity.test.js`.

**Database / System Result.** No schema change and no SQL. Read-only queries on `npi_records`, `leads` and `app_users`; the address lookup uses the existing city index.

**Safety Status.** Additive and read-only. Worker tests pass (258/258); not browser-tested. Needs a Worker deploy (pickup, same-address and company-type chip) and a frontend publish.

## 2026-10-19 — "Why call" strip on the Prospect lead card

**Objective.** Give reps the few facts that say whether a lead is worth calling, right on the opened Prospect card, using data the lead already carries.

**Actions Completed.** New `docs/whycall.js` (pure `buildWhyCall`, wired via `window.dmeHooks.whyCallBlock`) and `.why-*` styles. The opened Prospect card now shows "Who to call" and "Company" first, then a "Why call" strip: Medicare money chip (tiers: $100k+ major, $10k+ significant), company vs individual (NPI-2 / NPI-1), registry freshness (green under 1 year, amber 1-3 years, red beyond), and the earlier-contact line (replaces the standalone "Contacted before" banner on the card; the row badge is unchanged). Worker now passes `isOrganization` through `createCompany` / `fromNppesProvider`. Tests in `worker/test/whycall.test.js`. Claimed cards are unchanged. Follow-up: the Medicare and "NPPES updated" rows were removed from the Company block (the strip now owns them; the Medicare chip also shows patients). The "More details" fold on the Prospect Company block was removed: Address, NPI, Main line, Website and Data sources are always visible. Per-lead pickup history ("answered 2 of 6") is deferred to a second pass.

**Database / System Result.** None. No schema change, no SQL, no new request.

**Safety Status.** Additive and read-only. Worker tests pass (250/250); `docs/app.js` syntax-checked; not browser-tested. Needs a Worker deploy (for the entity type) and a frontend publish.

## 2026-10-19 — Event log (sql/046) for searches, feature use and errors

**Objective.** Let the App insights page show searches that return nothing, search speed, which features are used, and which requests fail.

**Actions Completed.** Added `sql/046_app_events.sql` (`public.app_events`, service-role only) and ran it. New `worker/src/lib/events.js` decides what is recorded; a Worker middleware in `worker/src/index.js` writes one row after the response is sent (via `waitUntil`, errors swallowed, so it cannot slow or break a request). Recorded: searches (result count, duration, states, specialty, and the names of filters used), a list of feature calls, and failed requests (5xx, plus 4xx on searches and tracked features). Never stored: request bodies, typed text, phone numbers, NPIs, notes, tokens. Insights gain "Search quality", "Which features get used" and "Errors", with new signals for high empty-search share, recent failures and unused features. Tests in `worker/test/events.test.js`.

**Database / System Result.** One new table and two indexes created in the dmedesk-prospector Supabase project. No existing table changed. The table starts empty and fills as people use the app; super admin traffic is excluded from the dashboard numbers. Optional manual cleanup of rows older than 120 days is in the SQL file.

**Safety Status.** Additive only. Worker smoke-tested locally (health and an unauthenticated search behave as before); not browser-tested. Needs a Worker deploy and a frontend rebuild to take effect.

## 2026-10-19 — App insights additions, notes to reps, and avatar note delivery fix

**Objective.** Make the insights page more useful, let the super admin send a friendly note to a rep when something needs fixing, and make sure avatar notes arrive on time and display correctly.

**Actions Completed.** Insights now show per-person week-over-week trend, never-called and overdue counts, median time from claim to first call, conversion by specialty and state, a list of claimed-but-never-called leads, and a when-the-team-calls heatmap (bucketed in the viewer's local time). A "Notes you could send" section proposes editable, friendly drafts per rep and sends them as ordinary personal avatar notes via `POST /admin/insights/nudge` (super admin only, expires in 3 days, refuses the identical note twice in 3 days). Avatar delivery fixes in `docs/buddy.js`: notes were fetched only once at sign-in, so a note sent while someone was signed in did not appear until they reloaded; it now re-checks every 60 seconds and when the tab regains focus. A personal note nobody has said "Got it" to now pops again after a reload instead of waiting silently behind the dot, and a note already on screen is never queued twice. Tests added to `worker/test/insights.test.js`.

**Database / System Result.** No schema change and no SQL run. Nudges reuse `buddy_notes` (sql/031). Reads only, plus one inserted `buddy_notes` row per note actually sent.

**Safety Status.** Notes go only to the person chosen, only when the super admin clicks Send. Not browser-tested. People who set the avatar to Off still do not see notes (their own setting).

## 2026-10-19 — Super admin role and App insights dashboard (replaces Today for Caroline only)

**Objective.** Give the review/testing account a page that shows what is happening in the app (usage, funnel, friction, system health) instead of an empty Today screen, without changing Today for Ben or any other admin or rep.

**Actions Completed.** Added `sql/045_super_admin.sql` (one column, `app_users.is_super_admin`, default false; the grant for Caroline is a separate, commented statement). `worker/src/lib/userGate.js` now carries `isSuperAdmin` (a super admin also counts as admin; falls back cleanly before sql/045). New `worker/src/lib/insights.js` (pure builder, excludes super admins from team numbers), `adminRepo.getInsights`, and routes `GET /admin/insights` (super admin only) and `GET /auth/flags`. New frontend `docs/insights.js` plus `.ins-*` styles; it takes over the Today tab only when the Worker says the signed-in user is a super admin and renames the tab "Insights". Added `worker/test/insights.test.js`.

**Database / System Result.** None applied. sql/045 is written but NOT run; nothing deployed. Until it is run and Caroline is granted, everyone sees the normal Today screen. Insights read only existing tables (no new logging; searches are the `search_progress` proxy, as in the Admin summary).

**Safety Status.** Read-only queries; no production mutation. Worker tests pass locally (insights, teamActivity, auth, userAdmin). Not browser-tested; needs manual check after sql/045 and Worker + frontend deploy.

## 2026-10-15 — Monthly refresh helper: exclusion flagging in the CLI and a one-command script

**Objective.** Make the monthly refresh complete and easy, and bundle the post-refresh exclusion step.

**Actions Completed.** `scripts/nppes_ingest/exclusions.py` drives `apply_exclusion_keywords` (sql/042) and `remove_excluded_providers` (sql/044) in batches. CLI: `--apply-exclusions` (with `--dry-run`), `--remove-excluded` (preview) and `--yes-delete`, `--skip-exclusions`, `--exclusion-batch-size`; `--apply` / `--apply-run` now end by flagging renamed providers (a failure there is a warning, since the refresh already succeeded). New `scripts/monthly_refresh.ps1`: dry run, YES prompt, apply, optional deactivation file, deletion preview; never deletes. README has a short monthly section with the safety table. 6 new tests (88 pass).

**Database / System Result.** None; no SQL run and nothing changed in Supabase.

**Safety Status.** Deletion still needs an explicit `--remove-excluded --yes-delete`. The wrapper script was parse-checked only; it has not been run against a real release.

## 2026-10-15 — Exclude keywords box: scrolls, count badge, Clear all (plan phase 1a); monthly refresh safety review

**Objective.** Stop a 45+ keyword list from stretching the Prospect search form, and confirm the monthly refresh cannot replace leads or remove groups.

**Actions Completed.** `docs/style.css`: `.chip-input` capped at 92px with a thin scrollbar, slimmer chips. `docs/index.html` / `docs/app.js`: an `N keywords` badge and a `Clear all` link (asks to confirm, then clears and, like every chip edit, updates the saved default). Versions bumped (style v=87, app v=72). Reviewed `sql/007` (apply), `sql/015` (lead sync) and `sql/030` (registry matching): apply only updates differing columns of existing `npi_records` and inserts new NPIs, never deletes, and cannot touch `excluded_reason` (not a staging column); lead sync only rewrites the provider snapshot columns (company_name, phone, address, specialty, NPPES last-updated, NPPES-sourced contact) of non-disconnected leads and adds change alerts; it never inserts or deletes leads and never touches `lead_groups` / `lead_group_members`; registry matching only rebuilds derived `npi_identity_keys` and candidate rows, and groups change only through the reviewed-approval functions.

**Database / System Result.** None. Frontend and docs only. 232 worker tests pass.

**Safety Status.** Needs a manual browser check of the Exclude keywords box (many chips scroll inside the box; badge and Clear all appear and hide). A refresh still overwrites a claimed lead's company name/phone/address from NPPES by design.

## 2026-10-15 — Excluded providers removed from production

**Objective.** Permanently remove the keyword-flagged providers from `npi_records`.

**Actions Completed.** At the user's explicit go-ahead (no backup, no archive), Claude called `remove_excluded_providers(false, ..., 'delete excluded providers')` in 7 batches (5,000 then 20,000 each) on the dmedesk-prospector project, then ran `vacuum analyze` on npi_records, npi_identity_keys, npi_cms_enrichment and lead_group_members.

**Database / System Result.** Deleted 120,935 `npi_records`, 120,933 `npi_identity_keys`, 29,304 `lead_group_members` and 20,940 `npi_cms_enrichment` rows. `npi_records` went 394,755 -> 273,820. 1,778 flagged providers were kept (lead, call, ownership, claim request or shared identity group) and stay hidden. Checks after: no orphan `npi_cms_enrichment`; no lead lost. 130 leads have no `npi_records` row (not caused by this run: leads' NPIs were all on the keep list).

**Safety Status.** Irreversible, no backup. `provider_field_history` untouched. The monthly ingest now applies `exclude_keywords.txt` by default; re-run `apply_exclusion_keywords` after each refresh to catch renames.

## 2026-10-15 — sql/044 function created and dry run (no deletion)

**Objective.** Create the removal function and confirm what it would delete.

**Actions Completed.** At the user's request Claude created `remove_excluded_providers()` on the dmedesk-prospector project and called it as a dry run. The user chose to go without a backup.

**Database / System Result.** Dry run: 120,935 removable, 1,778 kept (lead, call, ownership, claim request or shared identity group); all deleted_* counts 0. No rows were deleted; only the function was added.

**Safety Status.** The delete itself still needs a separate go-ahead and the confirm phrase. Irreversible and unbacked-up once run.

## 2026-10-15 — sql/044 removal function and default keyword filter in the monthly ingest

**Objective.** Permanently remove flagged providers, and make sure the monthly refresh cannot bring them back.

**Actions Completed.** Added `sql/044_remove_excluded_providers.sql` (function only, not run). `scripts/nppes_ingest/cli.py`: the exclusion keyword file is now applied by default to every non-deactivation run (`--no-exclude-keywords` to opt out; an unreadable default file is an error, not a silent unfiltered run); README and a test updated. No archive step, per the user.

**Database / System Result.** Read-only checks only; nothing deleted and 044 NOT created in Supabase yet. Expected on a dry run: 120,935 removable, 1,778 flagged providers kept (lead, call, ownership, claim request or shared identity group); would delete about 20,940 `npi_cms_enrichment` and 120,933 `npi_identity_keys` rows. `provider_field_history` (append-only) is left untouched.

**Safety Status.** The delete needs `p_dry_run = false` and the confirm phrase and re-checks `excluded_reason is not null` inside the delete. Irreversible once run; the user must run it. Take a Supabase backup first.

## 2026-10-15 — sql/042 applied and sql/043 run on production

**Objective.** Hide keyword-excluded providers and make the Territory map agree.

**Actions Completed.** User ran sql/042 and the batched apply (122,713 providers flagged, equal to the dry-run estimate; 0 are held by a rep; 276 have an unclaimed lead). Claude then ran sql/043 on the dmedesk-prospector project at the user's request: replaced `refresh_territory_code()` and `search_territory()` and marked `territory_totals` stale (999 rows, recounted by the Worker on next map load).

**Database / System Result.** Verified after: both functions contain `excluded_reason`; every `territory_totals` row is stale (0 fresh). No provider, lead or other data changed by 043. No rows deleted.

**Safety Status.** Flagging is reversible (`select public.apply_exclusion_keywords('{}', false);`). Removal of flagged rows is NOT done and awaits a decision: `npi_cms_enrichment` has a no-action FK to `npi_records`, and 13 other tables carry an npi column.

## 2026-10-15 — sql/043: Territory map ignores excluded providers

**Objective.** Close the gap left by sql/042: the Territory map read a cache that still counted flagged providers.

**Actions Completed.** Added `sql/043_territory_excludes_flagged.sql`: `refresh_territory_code()` and `search_territory()` (025's versions plus `r.excluded_reason is null`) and a statement marking `territory_totals` stale. Checked that search, quick counts and insights already go through `provider_filter_sql()`, so they need nothing more.

**Database / System Result.** None; not run. Needs 042 first, and should be run again after the 042 apply finishes.

**Safety Status.** Replaces two functions and touches only the derived territory cache; no provider or lead data.

## 2026-10-15 — Exclusion flag (sql/042) and tightened keyword list

**Objective.** Hide the team's excluded providers from search without changing NPPES-owned fields, and remove the keywords that caused false matches.

**Actions Completed.** Keyword list (`exclude_keywords.txt`, `sql/audit_exclusions.sql`): dropped `eye` (matched Meyer etc.); `wig` -> `wigs`, `medical wig` (matched Piggly Wiggly); `lab` -> `laborator`, `labs`. `oxygen`, `sleep`, `therapy` stay by decision. Added `sql/042_exclusion_flag.sql`: nullable `npi_records.excluded_reason`; `provider_filter_sql()` (041's version plus one line) hides flagged rows unless includeInactive; `apply_exclusion_keywords(terms, dry_run default true, batch)` sets/clears the flag, never flags a provider a rep holds (`leads.claimed_by`), and touches no other column or table.

**Database / System Result.** Read-only SELECTs only. With the tightened 46-term list: 123,246 of 394,755 `npi_records` match; 533 are held by a rep and would be skipped, so 122,713 would be flagged. `sql/042` is NOT run; nothing in Supabase changed. Follow-up not in 042: the territory totals cache (sql/025) and the 021 insight counts do not yet exclude flagged rows, so those totals will still count them.

**Safety Status.** No destructive command. Run 042 by hand, then the dry run, then the batched apply (repeat until `remaining_to_exclude` is 0). Undo: `select public.apply_exclusion_keywords('{}', false);`.

## 2026-10-14 — Real exclusion list added to the ingest file and the audit

**Objective.** Use the team's 45-term exclusion list instead of placeholders.

**Actions Completed.** Added `scripts/nppes_ingest/exclude_keywords.txt` (replaces the example file) and put the same list in `sql/audit_exclusions.sql`. The list includes `oxygen`, `sleep`, `therapy`, `lab`, `eye`, `wig`, `dds`, which are short or DME-adjacent and will also match unrelated names (e.g. `lab` in `Global`); the audit counts each so they can be reviewed before the refresh filter or any cleanup is used.

**Database / System Result.** None; nothing run. The ingest filter still only applies when `--exclude-keywords-file` is passed.

**Safety Status.** Read-only SQL and a text file.

## 2026-10-14 — Exclusion keyword audit (phase 3, read-only)

**Objective.** Count what each exclusion keyword matches before any cleanup, so DME-sensitive terms can be reviewed.

**Actions Completed.** Added `sql/audit_exclusions.sql`: per-keyword counts in `npi_records` (active, rep-held, unclaimed), distinct providers matched overall, random samples for one term, and rep-held leads that would be affected. Placeholder term list; edit before running.

**Database / System Result.** None. The file contains only SELECTs and has NOT been run. Paste into the Supabase SQL editor by hand.

**Safety Status.** Read-only. No cleanup or deactivation is proposed or run; that waits on the audit results and the choice between a status change and a separate exclusion flag.

## 2026-10-14 — Exclusion keywords: 4000-char cap and ingest filter (phases 1b and 2)

**Objective.** Per `documentation/plans/exclusion_audit_and_filtering_plan.md`: let long exclude-keyword lists save, and stop the monthly NPPES refresh re-importing excluded providers.

**Actions Completed.** `worker/src/lib/auth.js`: `MAX_EXCLUDE_KEYWORDS_LENGTH` 500 -> 4000 (column is unbounded `text`). `scripts/nppes_ingest`: new `keyword_excluded` reject reason in `validate.py`, `--exclude-keywords` / `--exclude-keywords-file` in `cli.py`, keywords recorded in the manifest filters; not applied to deactivation files. Added `exclude_keywords.example.txt` (no default list is applied; `oxygen`, `sleep`, `therapy` deliberately left out as real DME names). Tests added in `scripts/tests/test_ingest.py` and `worker/test/auth.test.js`.

**Database / System Result.** None. No migration, no production run. Existing `npi_records` rows are NOT cleaned by this; that is plan phase 3 (audit first). Still open: chip box UI (1a), audit script, cleanup design (see review notes on soft-deactivation vs a separate exclusion flag). Worker needs deploy for the new cap.

**Safety Status.** No destructive command, secret change or production mutation.

## 2026-10-12 — Team activity and funnel: This week and Custom dates (Worker + frontend)

**Objective.** The time pickers only offered fixed spans; add This week and a custom date range.

**Actions Completed.** Team activity "Show": This week, Last 4/8/12 weeks, Custom dates. Pipeline funnel: Claimed this week, 30 days, 90 days, All time, Custom dates. `/admin/team-activity` and `/admin/funnel` accept `from`/`to` (YYYY-MM-DD, UTC, at most 26 weeks); `buildTeamActivity` and `buildFunnel` filter to the range. `docs/team.js` v=9. Test added.

**Database / System Result.** None; read-only queries.

**Safety Status.** Counting only. Weeks start Monday (UTC), as before. Needs Worker deploy and a manual browser check of both pickers.

## 2026-10-12 — "Merge selected" stuck at 498/498; the All providers list hangs (sql/037, written, not run)

### Objective
Selecting all eligible pairs in All providers and clicking Merge selected left the button on "Merging 498/498…" indefinitely.

### Actions Completed
- Cause (inferred from the code, not confirmed on the database): each batch re-read `identity_review_queue` and `registry_review_queue` to confirm the pair was pending, and when it finished the page re-read the whole list through `registry_review_queue`. Both call `identity_pair_decided()` per scanned row, which expands whole groups and is slow once many groups are merged (same cause as sql/036). The final step was silent on failure and never reset the button.
- `sql/037_registry_review_page.sql`: `registry_review_page()` pages through `registry_match_candidates` with cheap indexed tests and applies the group-level decided check only to the returned page; paging uses a cursor (`afterLeft`/`afterRight`).
- Worker: the registry list reads `registry_review_page`; new `bulkMergeRegistryPairs` sends each selected pair straight to `merge_identity_pair_if_safe` (max 40 per request, no queue-view reads); `/admin/match-reviews/bulk-merge` takes `scope: "registry"`.
- Admin tab (app.js v=66): the button always recovers; shows the same progress strip as Merge all; finished pairs are removed from the on-screen list instead of re-reading it; list paging uses the cursor.
- 229 worker tests pass (includes tests added by others). Frontend load-checked against a stub page; no browser testing.

### Database / System Result
None yet: sql/037 has not been run. Merges completed before the hang are in place.

### Safety Status
Same merge rules as sql/035-036 (refuses groups owned by different agents; honors "already decided"). Merges cannot be undone from the app. Read-only function added; no data changed.

## 2026-10-12 — Refresh keeps the tab and the Prospect results (frontend only)

**Objective.** Refreshing the page sent reps back to Today and dropped the leads they had just searched.

**Actions Completed.** `docs/app.js` (v=69) saves the open tab and the Prospect result pages (plus Search more bookkeeping) to sessionStorage, tagged with the signed-in username, and puts them back on reload; `docs/today.js` (v=13) lands on the saved tab instead of always Today. Sign-out clears both; a different user never sees them; a fresh sign-in still lands on Today. Results over ~3 MB are not kept; blocked or full storage just means the old behaviour.

**Database / System Result.** None. No Worker or SQL change.

**Safety Status.** Per-tab storage only, nothing sent anywhere. Needs a manual browser check: search, refresh, then try Claimed and Admin tabs, and sign out and in as another user.

## 2026-10-12 — Admin counts: stable paging (Worker only)

**Objective.** Final number check across the remaining cards.

**Actions Completed.** `fetchAllRows` in `adminRepo.js` paged with no sort order, so Team activity (claims, leads, taps), User activity, the funnel and status cleanup could skip or repeat rows between pages and miscount. It now orders by id for the id-bearing tables (not for views). Checked and consistent: Today call counts include phone taps on any lead (2,058 taps in 28 days vs 1,974 team calls after de-duplicating a tap and its result), Claimed-view counts, Open leads, Controls status lights.

**Database / System Result.** Read-only SELECTs only.

**Safety Status.** Counting only; no writes.

## 2026-10-12 — Possible duplicates timeout fix, Compare searches removed, Best times / Controls audit

**Objective.** Review queues → Possible duplicates failed with timeouts; Compare searches is no longer needed; audit Best times and Controls.

**Actions Completed.** Duplicates: `identity_review_queue` took ~50 s for 8 rows (EXPLAIN ANALYZE). `identity_pair_decided()` was pushed into the candidate joins (~16,000 calls) and each call scanned 56k decisions. `sql/040_fast_review_queue.sql` rewrites the function as two index lookups (checked equal to the old one on 120 pairs, 0 mismatches) and fences the view with OFFSET 0. Compare searches: removed the Search source block from `docs/index.html`, its code in `docs/app.js` (cache v=68), the `/admin/search-compare` route and `services/searchCompare.js`. Controls: per-user Claimed count paged without an order, so rows could be skipped or repeated; now ordered by id. Best times: logic reads correctly; the sample is small (~100 logged results, mostly voicemail) so few slots reach the 4-call minimum, and free-text results such as "shutting down" are not counted as answered by design.

**Database / System Result.** Read-only SELECT/EXPLAIN only so far. sql/040 is written but NOT applied.

**Safety Status.** 040 changes one function body and one view definition, no data; replaces objects in place, safe to re-run. Needs the user to approve running it, then a Worker deploy and a docs push.

## 2026-10-12 — Audit of other cards: Claimed-leads total and Today meetings held (Worker only, not deployed)

**Objective.** Check the remaining Admin/Today cards against the database.

**Actions Completed.** Admin overview "Claimed leads" counted released (unowned) leads: 3,937 shown vs 2,344 actually claimed and active; `getAggregateStats` now requires `claimed_by` not null. Today "Meetings held this week" ignored meetings recorded only by status; `buildTodayView` now adds them (same rule as Team activity). Checked and found correct: per-rep Open leads (sum 2,344), User activity claimed/disconnected counts, Calls (sum of reps). Noted, not code: no lead has `meeting_at` set, so Meetings ahead / Meetings today are 0 until meetings are booked through the app.

**Database / System Result.** Read-only SELECTs; no change.

**Safety Status.** Counting only. Needs Worker deploy.

## 2026-10-12 — Team activity / funnel numbers made consistent (Worker only, not deployed)

**Objective.** The Admin Team activity table and the "Claimed in the last 30 days" funnel disagreed (Rick Nelson 14 vs 859 claims; 0 meetings held vs 39; 1 booked vs 53).

**Actions Completed.** Diagnosed read-only against Supabase: Rick's 849 funnel "claims" are leads moved to the Disconnected bin (`is_disconnected`, no claim events), and the meetings are recorded only through the lead status, with no "Meeting held/booked" call-log line. `worker/src/lib/funnel.js` now skips disconnected leads. `worker/src/lib/teamActivity.js` also counts a meeting booked/held implied by the lead's status (once per lead, on `status_updated_at`, for the owner) when no call-log line already records it; the status patterns are now shared by both files. `adminRepo.getTeamActivity` and `getFunnel` select the extra columns. Tests added in `worker/test/teamActivity.test.js` and `pipeline.test.js`.

**Database / System Result.** None: read-only SELECTs only, no SQL migration, no data change.

**Safety Status.** Counting only; ownership/audit untouched. Needs a Worker deploy; manual browser check of Admin → Team activity afterwards.

## 2026-10-09 — State picker calling-window and select-all actions (frontend only)

**Objective.** Let a rep explicitly select all states that are currently sensible to call, or every state, directly from the search form's State picker.

**Actions Completed.** `docs/index.html` adds **Good time now** and **Select all** beside **Clear**. `docs/app.js` uses the existing `window.dmeTime.openStates()` calling-window calculation for the first action, and a shared selection helper for all three actions so the displayed summary and city choices stay synchronized. The browser cache version for `app.js` is now `v=67`. `documentation/plans/FEATURE_PLAN.md` now records the explicit-action behavior.

**Database / System Result.** No Worker, Supabase, SQL, authentication, or production-data change.

**Safety Status.** The controls change state only after an explicit click and do not submit or run a search. The calling-window action preserves the established weekday, 8 AM–5 PM, lunch-hour-excluded rule. Manual browser verification remains required after deployment.

## 2026-10-08 — Sheet import: statement timeouts on "Check what would happen" (frontend only)

**Objective.** The check/import failed with "Failed to check lead ownership: canceling statement due to statement timeout" when the database was slow on a batch of 5.

**Actions Completed.** `docs/controls.js` `claimChunk()`: on a timeout the batch is split in half and each half retried, down to one lead at a time; a single lead that still times out is reported as an error row ("nothing was changed, run again"). A timed-out `claim_leads` call is one rolled-back transaction, so a retry cannot double-claim. Duplicates need no change: a repeated NPI in the file is imported once (counted as "repeated"), and a lead the rep already holds comes back "Already theirs" and is skipped (the unique index on active (npi, claimed_by) would refuse it anyway).

**Database / System Result.** None. No SQL, no worker change.

**Safety Status.** If the timeouts persist on single leads, the cause is the identity-match scan inside `claim_leads`' dry run (it reads every other rep's active lead per call); that would need a reviewed SQL change, not done here.

## 2026-10-08 — Sheet conflicts panel in Admin → Controls (code only, not deployed)

**Objective.** When a sheet is uploaded, claim the leads the app doesn't have for the sheet's opener (already done by the existing import) and show the ones the app already gives to someone else, with the app owner and the sheet owner side by side, and let an admin decide.

**Actions Completed.**
- `worker/src/repos/adminRepo.js` + `POST /admin/sheet-conflicts/lookup` (admin only, read-only): current owner, status and business group for up to 200 NPIs.
- `claim_leads` blocked results now also carry `groupId` and `ownerIds` (`fromClaimResult`); additive.
- `docs/sheetlib.js`: `sheetConflicts()` pairs each blocked row with the sheet's rep and the app owner; `verdictFor` keeps the group id on blocked rows.
- `docs/controls.js`: after "Check what would happen" or "Import", a **Sheet conflicts** table (row, company, sheet says, app says) with **Give to <sheet rep>** and **Keep <app owner>**. Give calls the existing audited `POST /admin/conflicts/resolve` (reason required, recorded as a `reassigned` event, approver from the session); Keep only dismisses the row in the page. Rows whose opener is blank or matches no user are looked up too and get a rep dropdown on the row: if the app already owns the lead the action is Give to (same audited resolve), if the app has no owner it is **Claim for** (the normal `claim-for-user`), and Skip leaves it.
- Tests: `worker/test/sheetConflicts.test.js`, additions to `worker/test/sheetlib.test.js`; suite 184/184.

**Database / System Result.** No schema change, no SQL run, no production write. The panel is rebuilt on each upload (nothing is stored), so re-uploading the sheet shows what is still open.

**Safety Status.** Nothing is moved without an admin clicking Give and confirming, and a reason. Moving a lead moves its whole business group (existing resolve behaviour). Needs the Worker deployed first; until then the panel says it could not load owners and the rows stay in the normal blocked list.

## 2026-10-08 — BD MEETINGS bot sync diagnosis; two Onboarded leads claimed by hand

**Objective.** Find why the BD MEETINGS "Onboarded" sync landed some leads and not others, and fix what was left over.

**Actions Completed.**
- Diagnosed the deployed Apps Script `syncNpiToProspector()`: it reads Opener/Company/Phone from hardcoded columns 2/5/7, but the tabs have MEDB/PPO/SUB checkbox columns A–C (Opener is D, Company G, Phone I). On Onboarded every row's opener read as a checkbox, so every row was skipped. Wrote the header-driven replacement `documentation/operations/bd-meetings-sync-fixed.gs` (not deployed from this repo; Ben owns the clasp project).
- Read-only checks of production `leads`, `npi_records`, `lead_ownership_events`: no company-name-in-phone leads exist; two odd phones (Clayton two numbers, Bestchoice malformed).
- Dry-run `claim_leads` for Home Care Medical Supplies (1235990193, Ben) and Allied Medical Health (1841989019, Jimmy): both clear.
- Real claim of those two via `claim_leads(..., p_actor_id => bd-meetings-bot)`, status `onboarded`, sheet phone/email/notes and opener summary attached, registry address/specialty/official filled in.

**Database / System Result.** Two `leads` rows inserted (ids 370650c0-…, 58ba9af8-…) with two `claimed` events (`source = claim_for_user`). No other rows touched; no schema change.

- Reopened the three disconnected sheet leads and gave them to Ben (the sheet opener; Prime Ortho has no opener so it takes the default user): DME Direct Inc (was Rickk, disconnected), ADL Ortho (was Nora, status "disconnected"), Prime Ortho Fitting (was Nora, disconnected). Each got `is_disconnected = false`, `status = 'onboarded'`, `claimed_by = Ben`, and a `reassigned` event (source `admin_conflict_resolution`, approver Caroline Richards, previous status/owner in the event). `claimed_at`, notes and everything else were left alone.

- Code (not deployed, not run against production): new `POST /admin/sync-lead-status` (`syncLeadStatusesFromSheet` in `worker/src/repos/leadsRepo.js`). The sheet wins on status for leads the named teammate already holds; Last Call moves `status_updated_at` forward only; never changes ownership, never reopens a disconnected lead, no team win announcements. Permission check pulled into a shared `requireClaimForOthers` used by both endpoints. Tests in `worker/test/sheetStatusSync.test.js`; whole worker suite 179/179 passing. `bd-meetings-sync-fixed.gs` now sends status + Last Call, re-sends a row only when it changes, uses a script lock, and has a 2-hour trigger helper.

**Safety Status.** The claim went through the audited function; the three reassignments were one statement writing the event and the update together. No DROP/DELETE/TRUNCATE. Not changed (needs a decision): sheet-vs-app owner differences on Delta Medical, Caring Med, Direct DME (Colby), Mo Med, Platinumcare. The Ownership conflicts panel only lists a group with active leads owned by 2+ people, so these single-owner leads cannot appear there without creating a second active claim on the same NPI, and Resolve would skip that duplicate row (`resolve_ownership_conflict` skips a row when the target already holds the NPI).

## 2026-10-08 — Merge all eligible: timeouts after ~9,000 merges, and visible progress (sql/036, written, not run)

### Objective
After the first run merged about 9,000 pairs and was stopped, running it again kept timing out, and the button gave no sign it was working between updates.

### Actions Completed
- Cause (inferred, not confirmed on the database): batches were read from `registry_review_queue`, whose per-row `identity_pair_decided()` expands both pairs' whole groups; merged groups had grown, and every rerun rescanned from the top.
- `sql/036_registry_merge_batch.sql`: `registry_merge_next_batch()` selects the next pairs from `registry_match_candidates` in key order with cheap tests; `merge_identity_pair_if_safe()` now applies the group-level "already decided" check per pair (25 per batch instead of per scanned row).
- Worker reads batches through the new function (503 with a "run sql/036" message until it exists). 167 tests pass.
- Admin tab: a progress strip appears the moment "Merge all eligible…" is clicked (spinner, sliding bar while counting, filled bar, merged/held-back counts, a clock that ticks every second); style.css v=75, app.js v=64.

### Database / System Result
None yet: sql/036 has not been run. The 9,000 merges from the first run are in place.

### Safety Status
Same merge rules as 035 (Tier 2 plus official+phone; refuses groups owned by different agents). Merges cannot be undone from the app.

## 2026-10-08 — Merge all eligible registry matches (sql/035, written, not run)

### Objective
Let an admin merge the eligible registry-wide matches in bulk instead of ticking up to 500 at a time.
Decisions (user): merge Tier 2 matches plus official+phone; preview, confirm, then keep running to the end.

### Actions Completed
- `sql/035_registry_merge_all.sql`: `registry_merge_preview(keys)` (read-only counts) and
  `merge_identity_pair_if_safe(...)`, which merges one pair through `resolve_identity_match` only if at most
  one agent owns anything in either group, checked in the same transaction under a lock.
- Worker: `GET /admin/match-reviews/merge-all-preview` and `POST /admin/match-reviews/merge-all` (batches of
  25 by keyset cursor). Admin tab: "Merge all eligible…" (All providers view only; becomes Stop while running).
- Also earlier today: the All providers list loads 500 pairs, then "Load 100 more" (replaced an endless
  auto-load); sql/033_release_keeps_claimed_at.sql fixes Return to Prospect.
- 167 worker tests pass (4 new). No browser testing.

### Database / System Result
None yet: sql/035 has not been run. Name+phone and name+official matches alone are never auto-merged.

### Safety Status
Merges write the normal decision rows and group evidence but cannot be undone from the app. Ownership never
changes; pairs touching groups owned by different agents are held back for manual review.

## 2026-10-07 — Registry-wide identity matching over npi_records (migration drafted, not applied)

### Objective
Five NPIs run by the same official (Furqan Saadat) were not flagged for merging. Read-only check showed
three are only in `npi_records` (no lead, no group, so the lead-only review view never sees them), and
United Medical Supply (1598576696) has a different location phone, so the location-first phone key never
matched it to the rest. Decisions: match on either phone, show every registry pair, cover every organization.

### Actions Completed
- Drafted `sql/030_registry_identity_matching.sql`: `npi_identity_keys`, `registry_match_candidates`,
  `registry_match_builds`, `registry_match_big_buckets`, batched/sharded build functions, the
  `registry_review_queue` view, and a replacement `resolve_identity_match` that creates a missing group
  membership before merging (otherwise identical to 009).
- Added `scripts/nppes_ingest/registry_match.py` and CLI flags `--match-registry`, `--skip-registry-match`,
  `--match-max-bucket`; the rebuild now runs automatically after `--apply` / `--apply-run`, and is skipped
  with a message if sql/030 is not installed.
- Added unit tests (`scripts/tests/test_ingest.py`); 63 tests pass.
- Worker: `GET /admin/match-reviews?scope=registry&tier=&offset=&limit=` reads `registry_review_queue` one page
  at a time (default 25, max 100, ordered by NPI pair so Postgres can stop early, `hasMore` from one extra
  row). The default `scope=leads` is unchanged. Bulk merge now re-reads only the requested pairs from both
  queues instead of the whole queue. Cards also carry `officialPhone` and `isLead`.
- Admin tab: new "Compare: Leads / All providers" selector, server-paged "Show more", an "Official's phone"
  row, and "Not a lead yet" in the Claimed by row. 138 worker tests pass (4 new); app.js syntax-checked.
  No browser testing was done (per AGENTS.md); it needs a manual check after sql/030 is installed.
- Plan: `documentation/plans/REGISTRY_WIDE_IDENTITY_MATCHING_PLAN.md`.

### Database / System Result
Run by the user (not by Claude; the environment, branch or production, was not recorded here):
sql/030 installed, `python -m nppes_ingest --match-registry` completed. 387,258 organization NPIs keyed;
154,082 candidate pairs; 1,400 oversized key groups skipped (cap 25). All 10 pairs among the five Saadat
NPIs appear in `registry_review_queue` (official+phone, and state+official+phone for the three unclaimed
ones). Worker and frontend were pushed to main and the user confirmed the five show in the Admin tab.
Not yet checked: query speed of `registry_review_queue` as pages deepen, and what the 1,400 skipped groups contain.

### Safety Status
Additive tables and views; no leads, groups, ownership or decisions are changed. The one replaced function
(`resolve_identity_match`) behaves as before for NPIs that already have a group. The Worker admin queue
default scope still reads `identity_review_queue` exactly as before; the registry scope is opt-in in the UI
and reports "not installed" until sql/030 exists. Worker and frontend are not deployed.

## 2026-10-06 — Onboarded Sheet Leads Import: Qualification, Preservation, and Claim Execution

### Objective

Import and claim all qualifying leads from `BD MEETINGS 2026 - Onboarded (2).csv` into DME Desk Prospector (`public.leads`), assigning each lead to the respective opener while preserving existing rep claims, skipping solar and George-affiliated records, and maintaining complete business grouping and audit logs.

### Actions Completed

- **Filtering & Deduplication Analysis:** Evaluated all 58 rows from the Onboarded sheet.
  - Skipped 10 blank/divider rows lacking valid 10-digit NPIs.
  - Skipped 3 rows under campaign `SUB: Solar`.
  - Skipped 8 rows opened by George or mentioning George in meeting notes/closer comments.
  - Checked live database (`public.leads`): 24 candidate NPIs were already claimed in Prospector; preserved their existing ownership without modification.
- **Opener Resolution & Enriched Payload Assembly:**
  - Mapped Opener `Ben` -> Ben Arthur (`ben.arthur.wiz@gmail.com`).
  - Mapped Opener `Jimmy` -> Jimmy Pearson (`jimmy.pearson.wiz@gmail.com`).
  - Mapped Opener `Jane` -> Kaity James (`kaity.james.wiz@gmail.com`).
  - Assigned 5 unassigned/blank opener leads to admin Ben Arthur.
  - Enriched provider details (address, official legal name, taxonomy, authorized official) via `public.npi_records`.
  - Preserved Opener Summaries and Closer Notes in `lead.notes`.
- **Sequential Atomic Claiming:**
  - Executed claims 1-by-1 via `public.claim_leads(p_user_id, p_leads, p_actor_id, p_dry_run => false)` using Ben Arthur's admin identity as actor.
  - Avoided PostgREST statement timeouts while automatically linking identity groups (`group_id`).

### Database / System Result

- **13 new leads inserted and claimed** in `public.leads` with `status = 'Onboarded'`:
  - 11 claimed by Ben Arthur (`1134722390`, `1184202699`, `1255067385`, `1407691694`, `1497529606`, `1760247704`, `1114282688`, `1134620537`, `1396208633`, `1174356141`, `1598486631`).
  - 1 claimed by Jimmy Pearson (`1356024087`).
  - 1 claimed by Kaity James (`1679248447`).
- All 13 verified live in `public.leads`.

### Safety Status

- No data deleted or truncated. Existing reps' claims were left untouched.
- Group-aware constraints and audit trail (`claim_for_user`) respected.

## 2026-11-17 — Thanksgiving turkey dish drawn from the side

The dish was redrawn in side profile (`docs/holidays.js`, `docs/index.html`): the bird seen from the side with its tail nub on the left, the wing along its flank, a drumstick with a paper frill
pointing forward, three carved slices on the platter in front, and the same platter, orange slices, parsley, cranberries and steam. Checked at full size and at card size on a test page. No other change.

## 2026-11-17 — Better-looking Thanksgiving turkey dish

The dish was redrawn and enlarged (`docs/holidays.js`, `docs/style.css`, `docs/index.html`): a glazed, crackled roast bird with shine, drumsticks in front with white paper frills, a gold-rimmed
platter with a soft shadow, orange slices, parsley, cranberries and a sprig on top, and steam. About 190px wide on the cards (room adjusted). Checked at full size on a test page. No other change.

## 2026-11-17 — A cooked turkey on the greeting cards for Thanksgiving

### Objective

Add a cooked turkey dish to the home cards while it is Thanksgiving.

### Actions Completed

- `docs/holidays.js`: a drawn roast turkey on a platter (golden skin with shine, two drumsticks, parsley, cranberries, a little steam) and `dmeHolidays.dishHtml()`, which returns it
  only on Thanksgiving days (or `?holiday=thanksgiving`) and when decorations are not switched off.
- `docs/today.js` and `docs/superhome.js`: the greeting cards ask for it and show it to the left of the team picture. `docs/style.css`: from 1100px wide, with room
  made on the card; hidden below that; steam rises slowly and stops for reduced motion. `docs/index.html`: versions bumped. Checked on a test page.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required.

## 2026-11-16 — Thanksgiving decorations: a turkey and a harvest set

### Objective

Make the Thanksgiving decorations look better and add a turkey.

### Actions Completed

- `docs/holidays.js`: new drawings (turkey with a fan of red, orange and gold tail feathers, a maple leaf, a ribbed harvest pumpkin without the Halloween face, an ear of corn)
  and a new Thanksgiving set: maple leaf, acorn, turkey, harvest pumpkin, corn, a red maple leaf and wheat. The sidebar shows the same set in reverse, so the turkey
  appears in both. The Halloween pumpkin is unchanged.
- `docs/style.css`: Thanksgiving's string and cords are a warm brown, like twine. `docs/index.html`: versions bumped.
- Checked on a test page (`?holiday=thanksgiving`) in the header and in the sidebar; a pie-slice drawing was tried and dropped because it read as a hat.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required.

## 2026-11-03 — A real prize wheel with in-app rewards

### Objective

Turn "Spin the wheel" (a spinner icon and a line of text) into a real wheel with prizes that do something in the app.

### Actions Completed

- `docs/wheel.js` (new, tested in `worker/test/wheel.test.js`): eight equal slices with weights (rarer ones come up less): Profile frame, Title by your name,
  Caro look, Header sparkle, App colour, Caro's lead pick, Extra snooze, Golden kudos. Decides the spin, where the disc stops, what each prize gives and how long it lasts.
- `docs/buddy-fun.js`: the wheel is drawn as a coloured disc with a pointer that turns for about four seconds and lands on the prize (half a second with reduced motion).
  The spin is saved before it turns, so a reload cannot give a second one, and a spin cut short still pays out. Same unlock as before: hit the daily call goal.
  The panel lists the prizes you hold and when they run out.
- `docs/perks.js` (new, loaded after `buddy-fun.js`): applies the prizes, kept on this device per person and expiring by themselves:
  frame (gold, silver or aurora ring around the header picture), title (a small label by the name), Caro look (unlocks and wears a pose for the day, then puts the
  old pick back; `unlockPose` is now exported from `buddy.js`), header sparkle (twinkling stars, falling confetti or a glow), app colour (violet, rose, amber or green accent
  for 3 days, both themes).
- Caro's pick (`docs/today.js`): a card at the top of Today with the best-looking lead among callbacks, first calls and quiet leads (good time to call, contact, phone, Medicare).
- Extra snooze (`docs/app.js`): a "Use snooze (+1 day)" button next to a claimed lead's reminder pushes it a day and uses the prize up.
- Golden kudos (`docs/buddy-fun.js`): the next kudos sent is prefixed "Golden kudos:" and pops up with confetti for the teammate; no server change.
- `docs/style.css`, `docs/index.html`: wheel, perk and pick styles; script tags and versions.

### Database / System Result

- No SQL, no Worker change. Prizes are per device (not shared with teammates and not carried to another computer). Tests pass.

### Safety Status

- Frontend only. Manual look required: hit the goal, spin, check each kind of prize.

## 2026-10-28 — Smoother lists, skeleton loading, last touched, shift countdown

### Objective

Make the lists and loading feel smoother, and show two small facts that save mistakes.

### Actions Completed

- Smoother row actions (`docs/app.js`, `docs/style.css`): leads that leave Prospect (claimed) and checked Claimed leads sent to Disconnected or returned to
  Prospect fade out to the side for a quarter of a second before the list is redrawn. The table ignores clicks meanwhile, since its rows no longer match the
  data underneath, and reduced-motion users get no animation.
- Skeleton loading: a Prospect search now shows grey placeholder rows under its status line; Today, Insights and the super admin Home show a grey sketch of the
  page (`skeletonPanel`) instead of a spinner on an empty page. Claimed and the admin tables already had row skeletons.
- `docs/lasttouch.js` (new, tested): Claimed rows show "Last touched: Ana, 2h ago", read from the newest line of the call log, so nobody rings a lead a teammate just called.
- `docs/shift.js` (new, tested): the header shows "2h 10m left in shift" between 3:30 PM and 11:30 PM Cairo time and nothing outside it (hidden under 1100px).
- `docs/index.html`: script tags and versions. Tests: `worker/test/lasttouch.test.js` (last touched and shift).

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required.

## 2026-10-27 — Faster calling: callback quick-picks, Undo toast, Save & next lead

### Objective

Save clicks on every call: better callback times, a way to take back a slip, and a one-click move to the next lead.

### Actions Completed

- `docs/remind.js` (new, loaded before `app.js`, tested in `worker/test/remind.test.js`): the shared quick-picks In 2 hours, Tomorrow, 3 days, Next Monday, 1 week.
  Day picks now land at 4:00 PM on the rep's clock (the start of the 3:30 PM to 11:30 PM Cairo shift) instead of 9:00 AM, when nobody is calling.
  Each chip's tooltip shows the exact time. Used by the claimed lead's call log, call mode (which keeps 2 weeks) and Today's meeting follow-up.
- Undo toast (`showUndoToast` in `docs/app.js`, 10 seconds): after claiming from Prospect when nothing was blocked, held or came along with it (returns the leads
  with `leads/return-to-prospect`); after changing a claimed lead's status in the table (puts the old status back); after setting, changing or clearing a reminder
  (puts the old one back). Not offered where it cannot be done: Send to Disconnected, and Return to Prospect (a claim needs the original search result to redo).
- Save & next lead (`docs/app.js`): next to Save in a claimed lead's call log; saves, then opens the next visible lead in the list (skips rows folded in a business
  group). If the result asks for a callback time, it waits for that first. Call mode already had its own Save & next.
- `docs/callmode.js`, `docs/style.css`, `docs/index.html`: the shared picks, the toast button and call-log button styles, script tag and versions.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required: claim, undo, status undo, reminder undo, Save & next lead.

## 2026-10-26 — Fix: super admin Home greeting is a card

The team picture had dropped onto its own line under the buttons. `docs/style.css`: the Home greeting is now a card like Today's (same tinted background
and border), with the picture flush at its bottom right and the buttons under the text; checked on a test page. No other change.

## 2026-10-26 — Team picture on the super admin Home

### Objective

Show the team picture on the super admin Home as well as in Today's greeting.

### Actions Completed

- `docs/superhome.js`: the Home header includes `avatar/team.webp` at its right. `docs/style.css`: 120px tall from 900px wide, hidden below that, no clicks.
- `docs/index.html`: versions bumped.

### Database / System Result

- No SQL, no Worker change.

### Safety Status

- Frontend only. Manual look required.

## 2026-10-26 — Team picture in Today's greeting

### Objective

Show the group picture of the users in the "Good morning" card on Today.

### Actions Completed

- `docs/avatar/team.webp` (new): the picture, scaled to 720px wide (about 110 KB) with its transparent background kept.
- `docs/today.js`: the hero card includes the picture. `docs/style.css`: from 900px wide it sits flush at the bottom right of the card with a soft shadow,
  the card keeps room for it, and it takes no clicks; narrower windows do not show it.
- `docs/index.html`: versions bumped.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required. Other uncommitted work in the tree (`sql/038`, `sql/047`, `sql/048`, the plans folder) is not part of this change and was left alone.

## 2026-10-22 — UI: user menu, filter pills, clearer empty and error states

### Objective

Three interface updates: tidy the header's user chip, make the Prospect "Only show" filters easier to read and clear, and give empty and failed
states a proper look.

### Actions Completed

- `docs/usermenu.js` (new): the chip's picture and name open a menu with Change password and Sign out (arrow keys, Escape and outside click work).
  The two buttons keep their ids and are only moved, so `app.js`, `account.js` and `buddy.js` behave as before.
- `docs/refineclear.js` (new) and `docs/style.css`: the "Only show" checkboxes (and Group by business) are pills that fill with a tick when on; a
  "Clear" / "Clear (n)" button appears while any is on, counting the tag box and objection menu, and clearing fires the same change events.
- Empty and failed states: a failed Prospect search and a failed Claimed load now use the same icon card as the other empty states (new alert icon; the
  search one offers "Change the search"); Today's "all caught up" / "no claimed leads yet" card has an icon; empty Insights panels are a quiet dashed box.
  (`docs/app.js`, `docs/today.js`, `docs/style.css`.)
- `docs/index.html`: script tags and version bumps. Header menu and pills checked on a test page with the real stylesheet.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required.

## 2026-10-22 — Exclude keywords fold, and holiday outfits unlock while they are on

### Objective

Shorten the search form, and fix a user (Selene) who could not pick Caro's Halloween look.

### Actions Completed

- `docs/kwfold.js` (new, loaded after `adminfold.js`): with more than six Exclude keywords the chip box shows one row and a "Show all" / "Show fewer"
  button (remembered on the device). Focusing the box or pressing Enter opens it, so nothing typed is hidden. Chips still count and save as before.
  `docs/style.css` gets the folded style; `docs/index.html` the script tag and version bumps.
- Cause of the locked Halloween look: gallery looks unlock only on the device when Caro has actually shown them, and her picked pose now takes priority
  over holiday outfits, so a person who had picked a pose never saw Halloween and it stayed locked. `docs/buddy.js` `seenPoses` now unlocks the current
  holiday's outfit (and Friday's or Monday's on those days) for everyone while it is on, and keeps it unlocked after. The gallery note in
  `docs/buddy-fun.js` was reworded to match.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required.

## 2026-10-22 — Fix: page shifted sideways with "Group by business" on

### Objective

A user's screenshots showed the whole page scrolled about 175px to the right: the left of every table hidden, the filter panel and cards sliding over the
sidebar, and an empty strip down the right edge.

### Actions Completed

- Cause: `.group-head` and `.subgroup-head` (the business header rows) are `width: calc(100vw - 90px)`, written for the sideways-scrolling table on small
  windows. On a desktop `100vw` ignores the 216px sidebar, so the header was wider than its panel, stretched the table, and made the page scroll sideways
  (the app's `overflow-x: hidden` stops the user scrolling but not the browser jumping there).
- `docs/style.css`: from 961px wide the two headers are `width: auto` and fill their row; the small-window rule is unchanged.
- `docs/index.html`: `style.css` version bumped.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required (Prospect with "Group by business" on, sidebar expanded and collapsed, wide and narrow windows).

## 2026-10-21 — Holiday decorations: shaded and twinkling

### Objective

Make the decorations look better still.

### Actions Completed

- `docs/holidays.js`: every filled drawing gets a shared shine-and-shadow gradient laid over it (one hidden svg of definitions added once), so it reads as
  a rounded object rather than a flat shape.
- `docs/style.css`: ornaments are larger again (40px header, 38px sidebar, 30px collapsed rail), cords are a little shorter, and each header ornament
  has a small spark that twinkles on and off at its own time (not in the sidebar; off for reduced motion). Checked on a test page (Christmas).
- `docs/index.html`: versions bumped.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required.

## 2026-10-21 — Holiday decorations: bigger and better looking

### Objective

The decorations looked plain and small; make them larger and nicer.

### Actions Completed

- `docs/holidays.js`: each ornament is now wrapped in an `.hd-item` so it can hang from its own cord.
- `docs/style.css`: ornaments are about 34px (were 24px; 28px in the collapsed rail), outlined, with a soft glow in their own colour and a drop shadow.
  Header: cords of three different lengths hang from a heavier arc, so the ornaments sit at different heights. Sidebar: ornaments alternate either side
  of a dotted string on short cords (expanded); one column on the string (collapsed). Sizes checked on a test page with the real stylesheet.
- `docs/index.html`: versions bumped for `holidays.js` and `style.css`.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required (`?holiday=halloween`).

## 2026-10-21 — Holiday decorations also in the sidebar

### Objective

Show the holiday decorations in the sidebar as well as the header, in a different arrangement, and respect the sidebar being expanded or collapsed.

### Actions Completed

- `docs/holidays.js`: besides the header strip, mounts a `.holiday-side` block in the sidebar between the tabs and Quick actions, using the same
  holiday's ornaments in reverse order. It is removed together with the header strip (the Caro-panel switch and the holiday roll-over cover both).
- `docs/style.css`: expanded sidebar = ornaments zigzag down a dotted line and bob gently; collapsed icon rail = one smaller column, no line.
  It sits only in otherwise empty space (clips instead of pushing anything), takes no clicks, is hidden when the sidebar becomes the top tab bar
  (960px and under), and stops moving for reduced-motion users.
- `docs/index.html`: versions bumped for `holidays.js` and `style.css`.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required (`?holiday=halloween` previews one).

## 2026-10-19 — Caro: the pose a person picks now sticks on Mondays, Fridays and holidays

### Objective

Caro stayed in her Monday look whatever pose was picked in her gallery.

### Actions Completed

- `docs/buddy.js` `restPose`: the order is now birthday outfit, then the pose the person picked, then (only if none is picked) the holiday outfit,
  Friday's sunglasses or Monday's coffee. Clicking the picked pose again clears it, so the day's outfit returns.
- `docs/index.html`: `buddy.js` version bumped.

### Database / System Result

- No SQL, no Worker change. Tests pass.

### Safety Status

- Frontend only. Manual look required.

## 2026-10-09 — Best times to call: hours shown in Cairo time

### Objective

The card showed the lead's local time (mostly Eastern). The team works on Cairo time, so show that instead.

### Actions Completed

- `worker/src/lib/bestTimes.js`: calls are now grouped by weekday and hour in Cairo time (2 PM to the 11 PM hour, covering the 3:30 PM to
  11:30 PM shift). Only calls made while it was 8 AM to 5 PM where the lead is are counted, as before. The Cairo clock follows Egypt's
  daylight saving automatically.
- `docs/besttimes.js`: row labels, the best-slot pills ("Tue 10 PM Cairo") and the footnote say Cairo time.
- `worker/test/callInsights.test.js` updated to the Cairo hours. All tests pass.

### Database / System Result

- No SQL. Worker redeployed and frontend pushed.

### Safety Status

- Code only. Manual look required.

## 2026-10-09 — Best times to call: rolled back to the first version (calls logged in the app only)

### Objective

The earlier calling sheet and the three redesigns that followed did not give the user a card they wanted, so go back to the first
version: only the calls logged in the app, and the hour-by-hour look.

### Actions Completed

- **Restored** the first version of the card (`docs/besttimes.js`: the three best slots as pills, the weekday-by-hour table of the
  share of logged calls that reached a person, Team and Mine) and of its Worker code (`worker/src/lib/bestTimes.js`,
  `worker/src/repos/insightsRepo.js`), exactly as they were before the sheet was added (commit `491f8a1`'s parent). The Worker reads
  call logs only again. The test for the column names it reads (the earlier `company_phone` mistake) stays.
- **Removed** the earlier calling sheet's reader, its counts file and its builder script, their tests, the second and third looks'
  styles, and Today's reordering by time of day. All of it is still in the git history (commits `491f8a1`, `f82adce`, `aa92f14`,
  `8faf09d`) if it is wanted again; nothing was lost.
- The CSV itself was never in the repository.

### Database / System Result

- No SQL. Worker redeployed.

### Safety Status

- Code only. Manual look required.

## 2026-10-09 — Best times to call, third version: one clear finding, and a stricter meaning of "picked up"

### Objective

The card was still not useful: every window sat in the same range, so the grid and then the map of windows told nobody what to do.
Find out what the sheet really supports and make the card say that, plainly.

### Actions Completed

- **A stricter meaning of "picked up"** (`worker/src/lib/sheetCalls.js`): the first version counted comments like "Pharmacy",
  "Clinic", "Doctor Office" and "Not Qualified" as someone answering. Those say what kind of business it is and can be written
  from a list or a website without a call being picked up, and they made it look as if 53% of calls were answered. They are now
  left out; "picked up" means someone talked or hung up (not interested, hung up, gatekeeper, callback, "no CGM/ORT", and so on).
  3,615 calls count, and 28% of them were picked up.
- **What holds up** (checked with a regression that allows for each rep's logging style, the time of day, the weekday, the time zone,
  the contact's position and the business type): calls after noon (the lead's local time) are picked up about 1.3 times as often
  as calls before noon (z = 3.3; before noon about 26 in 100, after noon about 30, roughly 17% more pick-ups), and three of the
  four busiest reps show it on their own. Splitting finer (8 to 10 against 10 to 12, or 12 to 2 against 2 to 5) and the weekday
  show nothing beyond chance, and the earlier "Monday and Tuesday afternoons" and "Friday is slow" findings were noise.
- **The card** (`docs/besttimes.js`) now gives one recommendation ("Call after noon, the lead's time", with the numbers), two bars
  (before and after noon), which time zones are before or after noon right now and, for those still before noon, when they reach it
  on your own clock, and a note that the day of the week makes no real difference. The day-by-day and hour-by-hour numbers are
  folded away with a warning that single squares are mostly chance. If the data does not separate the halves it says "Time of day
  makes little difference so far" rather than inventing a pattern. "Mine" shows your own calls only once they show a clear
  difference themselves, otherwise the team's, and says so.
- **Today's call order** (`docs/today.js`): among the leads that are open right now, those that are after noon where they are come
  first. It changes only when the data clearly separates the halves.
- **Worker** (`worker/src/lib/bestTimes.js`): a before/after-noon test (two-proportion z-test at 95%) alongside the earlier
  windows. Tests: all pass.
- Other things the sheet shows that are about who is called, not when, and were not built into the card: pharmacies and
  prosthetic/orthotic offices pick up about 3 times as often as DME suppliers, presidents more than managers, and one rep's results
  are far more often logged as picked up than another's.

### Database / System Result

- No SQL. Worker redeployed. The counts file was rebuilt with the stricter meaning (`worker/src/data/bestTimesBaseline.js`).

### Safety Status

- Counts only; the sheet itself is not in the repository. Manual look required.

## 2026-10-09 — Best times to call: add the earlier calling sheet (Last Called + Comments)

### Objective

The Best times card had only 61 logged calls to go on. The team's earlier calling sheet records, for every lead, when it was
last called and what happened, so use it to give the card a lot more history and steadier percentages.

### Actions Completed

- **Reading the sheet** (`worker/src/lib/sheetCalls.js`, `worker/scripts/buildBestTimesBaseline.mjs`): 7,178 rows. "Last Called"
  (month/day/year, 24-hour, Cairo time with its daylight saving) is converted to the lead's own weekday and hour from its state.
  The last line of "Comments" says what happened ("VM 4/28", "Pharmacy 7/6", "No answer", "Hung Up"): voicemail, no answer, busy and
  full-mailbox wordings count as nobody answering; pharmacy, not qualified, not interested, no CGM/ORT, clinic, hung up, gatekeeper,
  callback and similar count as a person picking up; bad numbers, closed businesses, notes and blanks are left out. 5,552 calls
  counted (1,565 rows said nothing usable, 61 fell outside 8 AM to 5 PM local).
- **Only counts are kept**: weekday-by-hour totals for the team and for each rep (by the first name in the sheet's Owner column) are
  written to `worker/src/data/bestTimesBaseline.js`. No lead name, number, email or comment goes in the repository; a test checks
  that. Re-run the script with a newer export to refresh it.
- **Allowing for how each rep logs** (`standardize` in `worker/src/lib/bestTimes.js`): the sheet's reps log very differently (one
  rep's results are 62 to 66% "answered", two others' about 22 to 24%), so an hour that one style happens to call at would look
  better or worse than it is. Each hour is compared with what the reps who called then would be expected to get from their own
  overall rate, applied to the team's overall rate. Counts of calls are unchanged. "Mine" is not adjusted.
- **Ranking** now uses the lowest rate the data still supports (a 95% interval) and needs at least 10 calls in a slot, so a lucky
  few calls cannot top the list; the card also says the best hour and the best day.
- **Card** (`docs/besttimes.js`): shows the sheet's share of the calls and explains the allowance. "Mine" adds the sheet's calls for
  the rep with the same first name to the ones logged here.
- **Card redesigned the same day** because the answer rates are all close together (about 45 to 60%), so an hour-by-hour grid of
  percentages looked flat and told nobody what to do. It now says it in a sentence ("Best: Tuesday 2-5 PM and Monday 2-5 PM (60%,
  58%). Slower: Friday 12-2 PM, Thursday 2-5 PM, Wednesday 8-10 AM. Everything else is about average, 53%"), and shows a small
  map of the working week in four parts of the day where only the windows that clearly differ from the average (about 90% sure,
  at least 60 calls) are marked stronger or slower, plus a "right now" line for each US time zone (Eastern, Central, Mountain,
  Pacific: its local time and whether that window is strong, average or slow). The hour-by-hour numbers are still there under
  "Hour by hour". If the rep's own calls are too few to pick out windows, "Mine" shows the team's picture and says so.
- On the sheet only a few windows clearly differ: Monday and Tuesday 2 to 5 PM are stronger; Friday 12 to 2 PM, Thursday 2 to 5 PM
  and Wednesday and Monday 8 to 10 AM are slower. The rest is about the average (53%).

### Database / System Result

- No SQL. Worker redeployed. All 235 Worker tests pass (new: the sheet's wording, dates and Cairo daylight saving, counting by the
  lead's local hour, ranking, merging, the logging-style correction and that the committed file holds only counts).
- On the sheet: 53% of the last calls reached a person (not comparable with the 11% from calls logged in the app, which count
  every call, not just each lead's last). After the correction, 8 to 9 AM is lowest (49 to 51%), noon to 4 PM highest (55 to 57%),
  Monday and Tuesday best (55%), Friday lowest (50%).

### Safety Status

- The sheet itself stays in Downloads and is not committed. Percentages from the sheet describe each lead's last call, which
  over-states how often a call is answered (leads stop being called once someone picks up); the pattern across hours and days is the
  useful part. Manual look required.

## 2026-10-09 — Holidays limited to the ones with a picture of Caro; her outfits follow the same dates

### Objective

The user added pictures for some holidays and will not add the rest, so the app should decorate and dress Caro for those
and nothing else.

### Actions Completed

- **New pictures** (resized to 420 px WebP, the originals not committed): 4th of July, 6th of October (Armed Forces Day), Easter,
  Eid, Ramadan, St. Patrick's, a Monday look and a rainy-day look. The rainy-day picture came with a grey layer behind her; the
  grey joined to the edge was cleared so she sits on the page like the others.
- **Holidays now decorated** (`docs/holidays.js`): Halloween, Thanksgiving, Christmas (and Coptic Christmas Eve to Day, 5 to 7
  January), New Year, Valentine's, St. Patrick's, Easter, Ramadan, Eid, July 4th, and 6th of October for the whole week around it. The
  other Egyptian days, Mother's Day, Sham El-Nessim, the Islamic New Year and the Mawlid were taken out again, with their drawings.
- **Caro's outfits** (`docs/buddy.js`) now use the same dates as the decorations (one list), so the ornaments and her outfit
  start and end together (Halloween from 20 October, for example, not 24). Mondays get the coffee look (Friday keeps the
  sunglasses); the rainy look is used for her reply to a "rough" mood tap and as a click-me surprise.
- A test now checks that every decorated holiday has a picture file and is one of Caro's looks, that the decoration sets are
  exactly that list, and that no two holidays look alike.

### Database / System Result

- Frontend only; no SQL, no Worker change. All 223 Worker tests pass.

### Safety Status

- Display only. Manual look required (`?holiday=armedforces` and the other keys preview a holiday, ornaments and outfit).

## 2026-10-09 — Egyptian holidays: a week of decorations, and outfits for Caro when the pictures exist

### Objective

Add Egypt's own days (the 6th of October and the others) to the holiday decorations, shown for the whole week around
each, and let Caro dress up for them once the pictures are made.

### Actions Completed

- **Dates** (`docs/holidays.js`): 6th of October (Armed Forces Day), 25 January (Revolution and Police Day), Sinai Liberation
  Day (25 April), Labour Day (1 May), 30 June, 23 July, Sham El-Nessim (the Monday after Coptic Easter, worked out for any
  year), the Islamic New Year and the Mawlid (from the Islamic calendar). Each shows for three days either side, a full
  week. They rank above Easter, Christmas and the US holidays when two overlap (so 1 to 3 July shows 30 June, not July 4th).
  New drawings: the Egyptian flag, a pyramid and a sun, plus sets of ornaments for each day. The first version gave
  the 6th of October, 25 January, Sinai, 30 June and 23 July nearly the same ornaments (flag, star, firework), so each now
  has its own look: jets, a laurel wreath and badges for 6th of October; police badges for 25 January; mountains, waves,
  palms and a sun for Sinai; lotus flowers for 30 June; wheat for 23 July (also a US flag for July 4th, and different
  drawings for Thanksgiving, Valentine's, St. Patrick's, Easter, Mother's Day, Sham El-Nessim and the Islamic New Year). A test
  now fails if two holidays have the same set of drawings or if any uses fewer than three.
- **Caro's outfits** (`docs/buddy.js`): for any holiday worked out in `holidays.js` she wears `avatar/bd-<name>.webp` when that
  file exists, for the same week (names: armedforces, jan25, sinai, june30, july23, labour, shamelnessim, hijri, mawlid, plus
  easter, ramadan, eid, july4, mothers, stpatrick). Until a picture is added she keeps her usual look. The check is made only
  on the day, so a missing picture is one failed request that day, not one on every page load.

### Database / System Result

- Frontend only; no SQL, no Worker change. Worker tests: all pass (new: the week around each Egyptian day, Coptic Easter,
  the Islamic dates, and a check that every holiday key has decorations).

### Safety Status

- Display only. Manual look at the new ornaments required (`?holiday=armedforces` previews one).

## 2026-10-09 — Holiday decorations, and two fixes found by testing in the live app

### Objective

Add small decorations for the holidays that don't get in the way of using the app, and test the day's features in the
signed-in app (read-only apart from one clearly fake wrong-number flag that was undone straight away).

### Actions Completed

- **Decorations** (`docs/holidays.js`, styles in `docs/style.css`): around each holiday a short string of little
  ornaments hangs in the empty middle of the header, between the logo and the user chip. It can't cover anything: it is
  a flexible space that shrinks to nothing when the header needs the room, takes no clicks, is hidden under 1100 px wide,
  and sways only if the person hasn't asked their computer to reduce motion. People can switch it off in Caro's panel
  ("Decorations", shown only while there is a holiday). Holidays: Halloween (from 20 October), Thanksgiving (the ten days
  before the fourth Thursday and the day after), Christmas (1 to 26 December, plus 5 to 7 January for Coptic Christmas),
  New Year (27 December to 2 January), Valentine's (10 to 14 February), St. Patrick's (14 to 17 March), Easter (a week
  before through Easter Monday, worked out for any year), Ramadan and both Eids (from the Islamic calendar the browser
  provides), July 4th (1 to 4 July), and Mother's Day (the US weekend in May, and 21 March for Egypt). Where two overlap
  the earlier in the list wins. `?holiday=halloween` (or any other key) in the address previews one.
- **Fix: related-lead check** read a column that does not exist (`company_phone`; the column is `phone`), so it failed on
  the live data and, by design, let every claim through unchecked. Fixed and redeployed; a new test checks that the new
  repos only read columns the existing lead code already reads, and fails on the old mistake.
- **Fix: Caro's pop-ups wait while a game window is open** (it hides her, so a win pop-up could fire where nobody could
  see it).
- Checked in the signed-in app: the Best times card (61 logged calls), the related-lead check (same phone and same owner
  both found a real claimed lead, in 160 ms) and its dialog (Cancel), the wrong-number flow in call mode with a fake lead
  (flag, next number offered, all numbers flagged, undo; the flag row was cleared straight away), the profile picture
  enlarge, Caro's panel and every section in it, the game of the day (solved), the Admin tabs and Controls (sections
  fold; no weekly goal or digest; the mood table).

### Database / System Result

- No SQL. The Worker was redeployed for the related-lead fix. All 220 Worker tests pass.

### Safety Status

- Display only for the decorations. The one test write was a wrong-number row for the made-up lead 0000000009, set and then
  cleared (the row stays with `cleared_at` set, as the design says). Nothing else was written to live data.

## 2026-10-09 — Wrong-number flag, best times to call, related-lead warning, and real games (sql/038)

### Objective

Four requests: stop reps redialing numbers that are wrong, show when calls actually get answered, warn before
claiming a lead that looks like one a teammate already holds, and replace the math and word puzzles with things
to do.

### Actions Completed

- **Wrong number** (call mode): "Wrong number" and "Not in service" under the number being called, and "Wrong" on
  each other number. A flagged number is struck through, marked, moved to the end, and the next number on file is
  offered; every number flagged says so and suggests Skip or Disconnected. Undo is one tap. Flags are shared by the
  team. On a lead you hold, a call-log line ("Wrong number: (404) 808-5118") is added. Server:
  `GET /leads/bad-numbers`, `POST /leads/bad-number`, `POST /leads/bad-number/clear`.
- **Best times to call** (a card on Today): from every call log, the share of logged calls that reached a person
  (any result except voicemail and no answer), by weekday and hour in the lead's own time zone (state to zone), with
  the three best slots (slots with fewer than 4 calls are not ranked; rates are smoothed so one lucky call is not
  read as 100%) and a Team / Mine switch. The aggregate is kept for ten minutes. Server: `GET /insights/best-times`.
- **Related-lead warning**: before a Prospect claim, and before a claim made from call mode, the leads are compared
  with every claimed lead by phone number and by owner name in the same state (the same rule as the Related
  businesses chip). If one looks like a lead a teammate holds, a dialog names it and who has it, with Claim anyway,
  Skip these, or Cancel. A lead you hold yourself does not stop you. If the check fails the claim carries on; the
  server's ownership rules are unchanged. Server: `POST /leads/related-check`.
- **Games** (`docs/gamelogic.js`, `docs/buddy-games.js`, `docs/buddy-fun.js`): the daily math, word, riddle and
  trivia puzzles are gone. Seven short games replace them: memory match, a sliding picture of Caro, copy the pattern,
  catch the stars, perfect timing, tic-tac-toe against Caro (who can slip) and odd one out. One is the game of the
  day (the same for everyone); the others can be played any time. Winning today's keeps a streak, fills the bingo
  square and earns the Gamer badge after five. The rules are tested separately from the screen.

### Database / System Result

- New SQL file `sql/038_bad_numbers.sql` (`bad_numbers`, one row per lead and number; a flag is taken back by setting
  `cleared_at`, never by deleting). Rerun-safe. **Not run by Claude; to be run by the user.** Until it is, flagging
  says what it needs and call mode works as before. Best times and the related-lead warning need no SQL.
- Worker tests: all 212 pass (new: flag rules and the missing table, result classification, the time-zone
  grid, the cached aggregate, related-claim matching, and the game rules).
- The three new screens and the games were exercised in a browser on a standalone test page (no sign-in, no real
  data): memory, odd one out, catch, tic-tac-toe, the sliding picture, copy the pattern and timing all played to an
  end; the Best times card and the claim dialog drew and returned the right answers for Claim anyway, Skip, Cancel
  and Escape. They were not run against the live app.

### Safety Status

- Additive only. Nothing in the leads table changes except the call-log line on a lead you hold. The claim warning
  never blocks on its own failure. Manual testing in the live app is still required.

## 2026-10-08 — Profile pictures for each person (sql/037)

### Objective

Let each person have their own picture next to their name, uploaded by an admin from Controls.

### Actions Completed

- **Upload** (Admin > Controls > Users > Edit): choose a picture; the browser crops it to a square and shrinks it to up to 320 px
  (under about 45 KB) before sending it, so nothing large is stored. Clicking any picture opens it larger. Remove puts the person back to initials.
- **Where it shows**: the header chip (picture and name), Team activity (By rep and User activity), the Controls user
  list and kudos log, kudos pop-ups (the sender's picture next to Caro), birthday and anniversary messages (Caro keeps the
  birthday pose and the person's picture sits beside her, for the person themselves and for teammates), and the Team
  calendar card on Today. Anyone without a picture shows a round badge with their initials.
- **Server** (`worker/src/repos/avatarRepo.js`, `worker/src/lib/buddy.js`, `worker/src/index.js`): `GET /buddy/avatars`
  (everyone active, with a picture if they have one) and `POST /admin/users/avatar` (admin only; png, jpeg or webp data URL
  up to 60,000 characters; blank removes it).

### Database / System Result

- New SQL file `sql/037_user_avatars.sql` (`user_avatars`, one row per person; a picture is removed by setting it to null,
  never by deleting the row). Rerun-safe. **Not run by Claude; to be run by the user.** Until it is, everyone shows
  initials and uploading says what it needs.
- Worker tests: all pass (new: picture validation, listing, setting, replacing and removing, and the missing table).

### Safety Status

- Additive only. Only admins can set a picture. Manual browser testing required.

## 2026-10-08 — Avatar: removed the weekly call goal and the digest; a clearer team mood

### Objective

Act on feedback: the team call goal is not wanted, the "Last week at a glance" block repeated what Team
activity already shows, and the mood chart was hard to read.

### Actions Completed

- **Removed** the weekly team call goal (the setting, the progress bar in the avatar's panel, the cheer, and
  `setTeamGoal`) and the "Last week at a glance" digest (the block in Controls, `GET /admin/buddy/digest`,
  `adminDigest`). Team activity remains the one place for call numbers.
- **Mood** (Controls > Avatar notes > "How the team is feeling"): replaced the small bars with a plain
  explanation of the question Caro asks, a summary of the last 7 days (Great, Okay, Rough with icons), and a
  table of each day's counts with a proportional bar. Still totals only, never names.

### Database / System Result

- No SQL. An old `team_goal` row in `buddy_settings`, if one was ever saved, is simply unused. Worker tests: all
  pass; the Worker was redeployed.

### Safety Status

- Removal of unused features and a display change; nothing in the database was touched. Manual browser testing
  required.

## 2026-10-08 — Caro: handover notes, reminders, bingo, gallery, quiet hours and more

### Objective

Name the avatar (Caro) and make her more useful during real work and more fun, without making her noisy.

### Actions Completed

- **Useful**: a note to tomorrow's you (written in her panel, or when she asks near the end of the shift, shown
  once at the next sign-in); a heads-up about 15 minutes before a callback or meeting; a nudge when three or
  more leads are in a good time to call right now (one tap starts call mode on them); a Team calendar card on
  Today with birthdays and anniversaries for the next seven days; a quiet-for-a-while nudge (twice a day at
  most); and an "on a roll" remark.
- **Fun**: a weekly bingo card (the same nine squares for everyone each week, mixed from twelve; a line or a full
  card earns a cheer and a badge); seasonal puzzles around Halloween, Thanksgiving and Christmas; a gallery of
  her poses where each look unlocks the first time she shows it and the person can pick her resting pose;
  short remarks after logging a call (five a day at most, 20 minutes apart); a goodbye as you sign out.
- **Considerate**: she is quieter on a day someone answers "rough" to the mood check-in (no challenge); she
  stays quiet for ten minutes after a phone number is tapped, and during quiet hours each person can set; an
  optional soft chime on wins (off by default).
- **Admin** (Controls > Avatar notes): a "Last week at a glance" digest: calls dialed (against the week before),
  thank-yous, team wins and the mood totals.
- **Server** (`worker/src/lib/buddy.js`, `worker/src/repos/buddyTeamRepo.js`, `worker/src/repos/buddyRepo.js`):
  `GET/POST /buddy/handover`, `POST /buddy/handover/seen`, `GET /admin/buddy/digest`; `/buddy/notes` also returns
  the week ahead.

### Database / System Result

- New SQL file `sql/034_avatar_handover.sql` (`buddy_handover`, one row per person). Rerun-safe, nothing dropped.
  **Not run by Claude; to be run by the user.** Everything else works without it.
- Worker tests: all pass (new: handover note, the week ahead, last week's range and the digest totals).

### Safety Status

- Additive only. The handover note is private to its owner. Bingo, poses, quiet hours and sound live in the
  browser. Manual browser testing required.

## 2026-10-08 — Avatar seasonal outfits and two new poses

### Objective

Use the new artwork: seasonal outfits for the avatar, and the wink and encouragement poses.

### Actions Completed

- Seven new images from the user, resized to 420 px WebP (`docs/avatar/bd-*.webp`, 44 to 69 KB each; the large
  originals are not committed). Her corner face wears the outfit for the time of year: Halloween from 24 October,
  Thanksgiving Monday to Friday of the fourth Thursday of November, Christmas 1 to 26 December, New Year 27
  December to 2 January, Valentine's 10 to 14 February. The daily greeting wears it too.
- Birthdays and Fridays have their own outfits (birthday on the person's own day, Friday when there is no season); only a work anniversary keeps the small icon.
- The wink pose joins the click-me surprise; the encouragement pose is used for a day with no calls and for the
  reply to a "rough" mood tap.

### Database / System Result

- Frontend only; no SQL, no Worker change.

### Safety Status

- Display only. Manual browser testing required.

## 2026-10-08 — Icons instead of emoji, and collapsible Admin sections

### Objective

Emoji looked rough next to the rest of the interface, and the Admin tab had long sections that could not be
folded away.

### Actions Completed

- **Icons** (`docs/uiicons.js`): a small set of line icons drawn in the current text colour (`uiIcon("name")`),
  used for the avatar's badges, reactions, section titles, accessory, mood buttons and wheel, and for the
  calendar, bell and streak marks in Today, Claimed and call mode. No emoji are left; the check mark
  in the match-review table is a plain text glyph.
- **Reactions** are now stored as words (`like`, `love`, `cheer`) rather than emoji; the admin sees them as
  "liked it / loved it / cheered". The team-win announcement text no longer has an emoji.
- **Collapsible sections** (`docs/adminfold.js`): in Admin, every block in Team activity and every section and
  sub-section in Controls folds from its heading (the Review queues already folded from their toolbars). What is
  folded is remembered on the computer. It watches the panels because they are redrawn often.

### Database / System Result

- No SQL. Worker tests: all pass. The Worker needs a deploy for the reaction words.

### Safety Status

- Display only, plus the reaction values (nothing was stored under the old emoji values yet). Manual browser
  testing required.

## 2026-10-08 — Avatar team features: puzzle, kudos, team goal, mood, scripts, wheel, sidekick

### Objective

More fun and more useful for the team: a daily puzzle, thank-yous between teammates, a shared weekly call goal,
a one-tap mood check-in, call scripts beside call mode, a reward wheel, a lead of the day and a stretch reminder.

### Actions Completed

- **Frontend** (`docs/buddy-fun.js`, plugged into `docs/buddy.js`): a daily puzzle that rotates between a riddle,
  a word scramble, quick maths and trivia (about 55 built in, the same one for everyone each day, answers
  checked in the browser, a hint after two tries, a solve streak and a Riddler badge); a wheel spin unlocked
  by hitting the daily goal; a lead of the day taken from the rep's going-cold leads; kudos; the team goal
  bar and a cheer when it is reached; a mood question at the start of the shift; a stretch reminder after two
  hours of continuous activity (twice a day at most, never in the last 20 minutes of the shift); and scripts
  beside call mode (matched to the lead's specialty). (A small sidekick that grew with the call streak was
  built and then removed at the user's request.)
- **Server** (`worker/src/lib/buddy.js`, `worker/src/repos/buddyTeamRepo.js`, `worker/src/index.js`):
  `GET /buddy/team`, `GET /buddy/scripts`, `POST /buddy/kudos`, `POST /buddy/kudos/seen`, `POST /buddy/mood`;
  admin `POST /admin/buddy/script`, `/admin/buddy/script/retire`, and `teamGoal` on `/admin/buddy/settings`.
  `GET /buddy/notes` now also returns the thank-yous not yet seen.
- **Admin > Controls > Avatar notes**: the weekly team goal, a scripts manager, a 14-day mood chart and the
  recent kudos.
- The team's call count is the number of phone taps recorded this week (`call_taps`, sql/029): every Call
  button and tapped number writes one. At most 5 kudos per person per day.

### Database / System Result

- New SQL file `sql/033_avatar_team.sql`: `buddy_kudos`, `buddy_mood` (one row per person per day) and
  `buddy_scripts`. Rerun-safe, nothing dropped or rewritten. **Not run by Claude; to be run by the user.**
  The team goal is stored as a row in `buddy_settings` (sql/032).
- Worker tests: all pass (new: kudos rules, daily limit and the missing-table case, mood, scripts, the goal
  and week start, anonymous mood totals).

### Safety Status

- Additive only. Scripts are retired, never deleted. Admins see mood only as anonymous daily totals, never who
  chose what. Puzzle, wheel and sidekick state are kept in the browser only. Manual browser testing required.

## 2026-10-08 — Avatar extras: wins, reactions, repeating notes, birthdays, challenges and badges

### Objective

Make the avatar more fun and more useful: cheer real wins, mark occasions, let people answer notes, and keep
people company in call mode, without turning into noise.

### Actions Completed

- **Wins** (`docs/buddy.js`, `worker/src/repos/leadsRepo.js`): a booked meeting and an onboarded lead each
  get a cheer (noticed where they are saved, so call mode, Today and Claimed are all covered). Optionally,
  an admin can switch on a team announcement: when a rep onboards a lead, everyone else sees "<name> just
  onboarded <company>!" for a day (never an error: a failed announcement can't break the status change).
- **Notes**: repeating weekly notes (every Monday, etc.); reactions (three emoji) and a one-line reply on
  any note, shown to the admin under each note; birthdays (month and day only) and work anniversaries,
  entered in Admin > Controls, announced to the person and their teammates.
- **Fun**: a daily mini-challenge, badges (kept on the device, not the server), a joke or fun fact of the
  day, a click-me surprise, a Friday weekly recap, a nap after ten idle minutes, a seasonal accessory, and
  a phone-pose helper with call tips beside call mode (it never pops up during a call).
- **Server** (`worker/src/lib/buddy.js`, `worker/src/repos/buddyRepo.js`, `worker/src/index.js`):
  `POST /buddy/react`, `POST /admin/buddy/person`, `POST /admin/buddy/settings`; `GET /buddy/notes` takes the
  person's own date for occasions.

### Database / System Result

- New SQL file `sql/032_avatar_extras.sql`: two columns on `buddy_notes` (`kind`, `repeat_weekday`) and three
  small tables (`buddy_reactions`, `buddy_people`, `buddy_settings`). Rerun-safe; nothing dropped or rewritten.
  **Not run by Claude; to be run by the user.** Before it is run, everything else works and the new
  features say plainly that they need it.
- Worker tests: all pass (new: repeating notes, reactions, birthdays and anniversaries, team announcements
  and their failure case, the admin's dates and switch).

### Safety Status

- Additive only. Notes are retired, never deleted. A birthday stores month and day only. The team
  announcement is off until an admin switches it on.
- Not built (needs data the app doesn't have): a cheer for a first claim in a new state, and a
  "comeback" badge. Manual browser testing required.

## 2026-10-08 — Avatar: greetings, milestones and notes from the admin

### Objective

Add a friendly avatar of the team lead to the app: it says hello, cheers on milestones and shows notes
(message of the day, or a note for one person), without getting in the way.

### Actions Completed

- **Avatar images**: eight poses supplied by the user in `docs/avatar/` (neutral, wave, thumbs up, party,
  thinking, sleepy, note, phone). The originals are 0.3 to 1.7 MB each, so 420 px WebP copies
  (`bd-*.webp`, 35 to 55 KB each, transparent) are what the app uses. The originals are not committed.
- **Frontend** (`docs/buddy.js`, styles in `docs/style.css`, `today.js` calls `dmeBuddy.onToday`):
  a small face in the bottom-right corner. It greets once a day (and says welcome back after 3 or more days
  away), reacts to the first call of the day, 10 calls, the daily goal and 5/10/20/30-day streaks (only when
  crossed, never for what was already true on load), and wraps up the day after 5 pm. At most three pop-ups
  a day (notes excepted), none during call mode, and each person can choose All, Big moments only, or Off by
  clicking the face. Clicking the face also shows a tip and the recent notes.
- **Notes** (`sql/031_avatar_notes.sql`, `worker/src/lib/buddy.js`, `worker/src/repos/buddyRepo.js`):
  `GET /buddy/notes`, `POST /buddy/seen`, and admin `GET/POST /admin/buddy`, `POST /admin/buddy/retire`.
  Admin > Controls > Avatar notes writes a note for everyone or one person, for 1 day to 1 month, optionally
  starting later. Each person sees it pop up once; retiring a note keeps the row.
- Before sql/031 is run, reading notes returns an empty list and writing says to run the file first. The
  greetings, milestones and tips need no database.

### Database / System Result

- New SQL file `sql/031_avatar_notes.sql` (two small tables, row-level security on, no access for browsers).
  **Not run by Claude; to be run by the user.**
- Worker tests: all pass (new: note validation, who sees which note, missing tables, retiring, marking seen).

### Safety Status

- Additive only; no existing table or data touched. Notes are never deleted. Pop-up counts and the
  avatar mode are kept in the browser only.
- Manual browser testing required.

## 2026-10-08 — A tap on a phone number counts as a call (claimed or not)

### Objective

Reps don't always press the Call button; tapping the number itself opens the phone app the same way,
but nothing was recorded, so those calls were missing from the counts. This includes numbers in
Prospect, before a lead is claimed.

### Actions Completed

- **Every tap on a phone link is recorded** (`docs/dialtrack.js`, `POST /leads/dial`): numbers in
  Prospect rows and opened cards, Claimed rows and cards, Today and call mode. Each tap is kept by
  person and NPI in `call_taps` (`sql/029_call_taps.sql`), so a lead that is not claimed (no row to
  write a note on) is still counted, and the tap is still there when the lead is claimed later. Two
  taps on one lead within two minutes are one call. The phone app opens at once; a failure to record is
  only logged.
- **Counting rule** (`callEvents` / `allCallEvents` in `lib/teamActivity.js`): a tap is a call; a call-log
  result is a call; a result written within 30 minutes after the same person's tap on the same lead
  is that tap's outcome and is not counted again; a later result, a second tap more than two minutes
  later, or someone else's result each count. Used by Today (calls today and this week, streak) and
  Team activity (calls per rep per week). The funnel's "contacted" stage still reads statuses and
  call-log lines only.
- **Before sql/029 is run:** a tap on your own claimed lead is written to its call log ("Dialed ..."),
  as in the first version; a tap on any other lead cannot be kept.

### Database / System Result

- **SQL to run:** `sql/029_call_taps.sql` (one small table, about 100 bytes a tap).
- Worker tests: all pass (new: unclaimed taps count, a tap pairs with the result after claiming, other
  people's taps are not mine, once-per-two-minutes, the fallback before 029).

### Safety Status

- Adds rows to its own table only; no lead data is changed. Manual browser testing required.

## 2026-10-08 — Search more: failed pages and a Rescan for unseen leads

### Objective

A search showed "266 left" but Search more said "No more leads found".

### Actions Completed

- **A page the database fails to return is no longer read as the end of the list**
  (`companyService.js`). It used to mark the whole search finished; now the position stays where it
  was, the failure is reported in the response (`searchErrors`) and in a message, and the next click
  retries. Setup errors (a SQL file not installed) are reported as before.
- **Rescan:** when the list says it has ended but the count still shows unseen leads, the button
  becomes "Rescan for N unseen". It reads the list again from the top (`rescan=true`), skipping every
  lead already seen, so a position that can no longer be trusted cannot strand leads. One rescan per
  search: if nothing turns up, the message says the rest belong to businesses already claimed through
  another location or owned by a teammate, and the count then settles.
- The response also reports how many rows the search scanned (`scanned`).

### Database / System Result

- No SQL. Worker tests: 126 pass (new: a failed page is not the end; Rescan skips the seen and ignores a stale "done" position).
- The exact cause of the reported case could not be confirmed from the data available; the two changes
  above cover both likely causes (a failed page lookup, a stale position) and make the next occurrence visible.

### Safety Status

- No data changed. Manual browser testing required.

## 2026-10-08 — Status clean-up, call mode results, default specialty, plan docs

### Objective

Make statuses meaningful (one short list instead of many spellings and throwaway values),
finish the approved dialer features, and correct the plan documents.

### Actions Completed

- **Status normalization** (`worker/src/lib/statuses.js`): a canonical list (new, called, voicemail,
  no answer, gatekeeper, callback, interested, follow up, not interested, do not call, plus the
  pipeline stages meeting booked, meeting held, contract sent, invoice sent, onboarded). Typed
  variants map onto it ("VM", "Voice mail", "left vm" all become voicemail; "NI", "DNC", "CBK",
  "Signed", "Closed Won" and so on). Every status a rep writes is tidied the same way; a status
  that says nothing ("x", "asdf", "test") is refused, and a typed "disconnected" is refused (use
  Send to Disconnected). Dropdowns and result chips list each meaning once.
- **Admin > Controls > Statuses**: every spelling in use with its lead count and a suggested
  target; pick what each becomes, apply, and an undo file (npi, old status, new status) downloads.
  `GET /admin/statuses`, `POST /admin/statuses/merge`. It changes only the status text, not the
  owner or last-updated time, and never merges anything into "disconnected". Existing data is
  changed only when an admin applies it; nothing was changed by this release.
- **Feature 1, call mode on Prospect:** result chips (Voicemail, No answer, Gatekeeper, Interested,
  Not interested, Disconnected) claim the lead, record the result and note, and move on; a 10 second
  Undo returns the lead to Prospect; Disconnected is confirmed and uses the existing disconnect path.
- **Feature 3, shuffle** in the call drawer (remembered; only the leads still to call are reordered).
- **Feature 4, default specialty** (`sql/028_default_taxonomy.sql`, `POST /admin/taxonomies/default`,
  Admin > Controls > Search defaults): ticked in a brand-new session only.
- **Feature 5**, a dot on the states where it is a good time to call (same rule as the filter).
- **Plan documents:** 106 machine-specific `file:///c:/Users/ben.arthur/...` links in 6 files are
  now relative links (every target checked); `FEATURE_PLAN.md`, `checklist.md` and the plans
  `README.md` corrected and updated; `sql/README.md` marks 020 to 027 as run and adds 028.

### Database / System Result

- **SQL to run (optional):** `sql/028_default_taxonomy.sql` for the starting-specialty setting.
  (025, 026 and 027 were run.)
- Worker tests: all pass (new: status rules, cleanup list, merge safety and undo data, status writes,
  default specialty).
- Not deployed or pushed by this entry.

### Safety Status

- No production data changed by the release itself; the status merge is an explicit admin action
  with a confirmation and a downloadable undo file.
- Manual browser testing is still required.

## 2026-10-07 — Server-side paging and filtering, going-cold nudges, local time

### Objective

Stop the browser holding every claimed lead (it slows down as a rep's list grows), nudge reps
about leads that have gone quiet, and show each lead's local time and whether it is a good
time to call.

### Actions Completed

- **Server-side paging and filtering** (`GET /leads/page`): the Claimed table loads one page
  (50 by default) at a time; status, search, "overdue only", "good time to call" and every sort
  are applied in the database, with a stable tie-break so no row is skipped or repeated between
  pages. The cards and tab badge use whole-list counts from the same call, so they stay exact.
  The search covers company, NPI, city, state and contact, and a 10-digit NPI also finds the lead
  whose business holds it as another location. A page navigator sits under the table; the 30 second
  refresh keeps your page.
- **Today is built on the server** (`GET /leads/today`, `lib/leadView.js`): the lists (How did it go,
  meetings today, callbacks, going cold, first calls), the numbers (calls today and this week,
  meetings held, streak), the pipeline, coming up and recent activity come from all of the rep's
  leads and are sent as just what the screen shows (lists are capped). The rep's own day, week and
  time-zone offset are sent so "today" and the streak follow their clock.
- **Notifications** read a short list (`GET /leads/due`: callbacks that are due and meetings in the next
  3 days), fetched once a minute only when notifications are on, instead of the whole list.
- **The quick-actions palette** and **Export CSV** ask the server when used (a search of 10 results;
  the full `leads/list`) instead of reading a list held in the browser.
- **Going cold** (Today): a lead with no call, note or status change for 14 days (changeable, 3 to 90),
  nothing scheduled, and not onboarded, refused or lost. Oldest first, with Call and Log result,
  "Call the coldest N", and a count in the hero line.
- **Local time and good time to call** (`docs/localtime.js`): each state's main time zone; calling
  hours 8 AM to 5 PM on weekdays (lunch hour marked as a poor time). A small coloured time sits in the
  Prospect, Claimed, Today and call mode locations, refreshes every minute, and its tooltip says when
  the lead's day opens. Claimed has a "Good time to call" filter; Today's "Start calling" puts leads
  that are open now first. A few states are split between zones (for example the Florida panhandle, west
  Texas), so those can be an hour off.

### Database / System Result

- No SQL to run. Reads only existing tables; no new indexes. (If Claimed ever feels slow for a rep with
  tens of thousands of leads, an index on `leads (claimed_by, is_disconnected)` would be the next step.)
- Worker tests: 111 pass (new: list parameters, the page query's filters, sort and range, due leads,
  Today's lists, going-cold rules, streak and day boundaries across time zones, local time rules).
- Not deployed or pushed by this entry.

### Safety Status

- No production data touched, no secrets or `.env` changed. Every query is scoped to the signed-in rep's
  own leads; the search text is stripped of wildcard and filter characters before it reaches the database.
- Manual browser testing is required: this changes how the Claimed table, Today, notifications and the
  quick-actions palette get their data.

## 2026-10-06 — Related businesses, pipeline funnel, sheet import and export

### Objective

Three product features: stop branches of one business being worked as separate leads
(related businesses), show where claimed leads get to (pipeline funnel), and give admins an
in-app version of the BD MEETINGS import plus CSV exports.

### Actions Completed

- **Related businesses** (`docs/related.js`): leads in the list on screen that share a phone
  number, or an owner's name in the same state, are marked "Related x N". The opened card lists
  the others and why (same phone, same owner); in Prospect "Select all N together" ticks them for
  one claim, and "Keep related together" (results toolbar) puts their rows side by side. Same
  marker in Claimed. It only looks at what is already loaded, so no extra searches. A number
  shared by more than 6 rows is treated as a switchboard, a one-word name is too weak to join on,
  and the existing branch merge and claim rules are unchanged.
- **Pipeline funnel** (Admin > Team activity, `GET /admin/funnel?days=`): claimed, contacted,
  meeting booked, meeting held, onboarded, with the step-to-step rate, by rep, specialty and
  state, for leads claimed in the last 30 or 90 days or all time. A lead counts at every stage it
  has reached (so an onboarded lead also counts as having had a meeting), from its status, its
  booked meeting and its call log (`lib/funnel.js`). "Onboarded" = status says onboarded, closed
  won, or signed.
- **Sheet import** (Admin > Controls): choose a CSV exported from a BD MEETINGS tab; rows are
  qualified by the import protocol (10-digit NPI, SUB and "mentions" exclusions as editable
  settings, optional skip of rows already marked SYNC, repeats), openers are mapped to reps, a
  dry run shows what would happen (imported, already theirs, blocked and by whom, held for
  review), then the import claims 5 at a time on behalf of each rep through the existing
  `POST /admin/claim-for-user`. A result CSV (with a SYNC column) can be pasted back into the sheet.
- **Worker, claim-for-user:** now carries a `status`, `notes` and `meetingOpenerNotes` into the lead
  (Section 5 of the BD MEETINGS sync plan), fills name, address, owner and specialty from
  `npi_records` for rows that only have an NPI, and supports `dryRun`. A normal claim from the search
  results is unchanged (status "new", no notes). Imported context is written as one call-log line
  starting "Imported from BD MEETINGS", which the team view and funnel do not count as a call.
- **CSV export:** admin export of all or one rep's claimed leads (`GET /admin/export/leads`), and an
  Export CSV button in Claimed for your own. Cells that start like a formula are neutralised.

### Database / System Result

- No SQL to run. Everything reads existing tables; the import writes through the same `claim_leads`
  function as every other claim.
- Worker tests: 99 pass (new: funnel stages and rates, status/notes carry-through, registry fill-in,
  dry run, CSV parsing and qualifying, export safety, related-business clustering).
- **Effect on the BD MEETINGS Apps Script:** once this Worker is deployed, any `status` and `notes` it
  already sends are stored on the lead instead of being dropped. The script itself lives in the
  BD MEETINGS repo and is not changed here.
- Not deployed or pushed by this entry.

### Safety Status

- No production data touched, no secrets or `.env` changed. Importing never takes over a lead someone
  else owns, and every claim records the importing admin as the actor.
- Manual browser testing is still required (use "Check what would happen" before a real import).

## 2026-10-06 — Password change, sign-in lockout, tidy-ups

### Objective

Now that admins create accounts with temporary passwords, let people choose their own,
slow down password guessing, and clear out leftovers from the earlier redesigns.

### Actions Completed

- **Change your own password:** `POST /auth/change-password` (current password, then a new
  one of at least 8 characters that differs from it). A "Password" link next to Sign out
  opens the dialog (`docs/account.js`). A wrong current password is a 400, not a 401, because
  the app treats a 401 as "your session ended" and signs out.
- **Temporary passwords must be replaced:** accounts an admin adds, or whose password an admin
  resets, are flagged `must_change_password` (the admin can untick it). Sign-in returns the
  flag, the app opens a dialog that can't be dismissed, and the Worker refuses every other
  request with a 403 until the password is changed (only change-password and logout are
  allowed), so it is not just a front-end rule.
- **Sign-in lockout:** 5 wrong passwords in a row lock the account for 15 minutes, even
  against the right password; a good sign-in resets the count; the lock lifts by itself. Admins
  see a Locked badge and can Unlock from Admin > Controls. Unknown usernames can't be locked
  (there is nothing to store it on); the existing 400 ms delay still applies to every failure.
- **Tidy-ups:** removed the dead CSS for the old "Lead quality and order" section and the old
  Today header (31 rules); deleted the unused DMEdesk logo files; moved
  `docs/bd-main-migration-plan.md` to `documentation/plans/` (docs/ is the published site).
- Left alone on purpose: internal names (repo, Worker URL, `dmedesk` source setting); the 4,000
  seen-leads cap per search (raising it grows `search_progress` on a size-limited plan); the
  uncommitted wrangler 3 to 4 change in `worker/package*.json`.

### Database / System Result

- **SQL to run (optional):** `sql/027_account_security.sql` adds three columns. Before it is
  run everything keeps working; there is just no lockout and no forced change.
- Worker tests: 82 pass (new: lockout rules, counting and reset, the lock lifting, flagged
  temporary passwords, removed accounts, behaviour before 027, password change rules).
- Not deployed or pushed by this entry.

### Safety Status

- No production data touched, no `.env` or secrets changed; passwords are only ever stored hashed.
- Ownership rules and the audit trail are unchanged.
- Manual browser testing is still required.

## 2026-10-06 — Admin Controls: add, edit and remove users, system panel

### Objective

Let an admin add users, change roles, reset passwords and remove users from the app, and
see what the app is connected to, instead of editing the `app_users` table by hand.

### Actions Completed

- **Admin > Controls** (`docs/controls.js`, third switch next to Team activity and Review
  queues): a users table (role, status, claimed leads, date added) with Add user and Edit
  dialogs, and a read-only System panel (which services are configured, which SQL files are
  installed, where leads are searched from). Keys and secrets are never shown, only whether
  they are set.
- **Worker routes** (admin only): `GET/POST /admin/users`, `POST /admin/users/update`,
  `GET /admin/system` (`repos/userAdminRepo.js`, `services/systemInfo.js`).
- **Adding a user:** username (3 to 40 letters, numbers, dot, dash, underscore), name,
  temporary password (generated, shown once), optional admin and claim-for-others roles.
  Passwords are stored as bcrypt hashes. Names must be unique and may not contain a colon or
  a long dash, because the call log is written as "time — name: text" and the team view
  reads the name back out of it. Names can't be changed afterwards for the same reason.
- **Removing a user is reversible, not a delete:** claimed leads and the append-only
  ownership history point at `app_users(id)`. Removal sets `disabled_at` (sql/026); the
  person can't sign in, and an open session stops working within about 30 seconds. Their
  leads stay assigned to them. Guards: you can't remove or demote yourself, and the last
  active admin can't be removed or demoted.
- **Fresh permissions on every request** (`lib/userGate.js`): the admin flag and removal are
  read from the database (cached 30 seconds per Worker instance) instead of the sign-in token,
  so demoting an admin takes effect in seconds, not at token expiry. If that lookup fails,
  requests carry on as the token says rather than locking everyone out.

### Database / System Result

- **SQL to run (optional):** `sql/026_user_controls.sql` adds one nullable column. Without it,
  everything except Remove / Restore works, and Remove explains what to run.
- Worker tests: 75 pass (new: user validation, duplicates, self and last-admin guards,
  remove/restore, role and password changes, the pre-026 behaviour, the per-request gate).
- Not deployed or pushed by this entry.

### Safety Status

- No production data touched, no secrets or `.env` changed; passwords are never logged or stored in clear.
- Ownership rules and the audit trail are unchanged; no user row is ever deleted.
- Manual browser testing is still required.

## 2026-10-06 — "Search more" lost leads, Territory timeout, call mode and expanded-row redesign

### Objective

Find why a search said "451 left" and then "no more leads" on Search more, make the lead
counts shown in the app trustworthy, stop the Territory map timing out, improve call mode,
and make an opened lead replace its small row instead of repeating the company name.

### Actions Completed

- **Root cause of "451 left, then no more leads"** (`worker/src/services/companyService.js`):
  each fetch reads a page of 200 providers, but after showing the requested 20 the saved
  position still advanced by the whole page, so the other ~180 rows were never shown by any
  later "Search more". "Left" counts every unseen provider, so it stayed high while paging
  ran off the end. Reproduced with a test (450 providers, only 60 reachable); the position
  now advances by the rows actually looked at, and "done" is reported only when every query
  has run out of rows (it used to be inferred from how many leads were shown).
- **Saved positions from before the fix** are discarded once (`searchProgressRepo.js`,
  stamped `_v: 2` in `search_progress.variant_skips`). What a rep has already SEEN is kept, so
  nothing is shown twice; the search simply re-reads from the top, skipping seen rows, and
  reaches the rows the old paging dropped.
- **Counts shown in the app:** Prospect cards now total every page fetched (the sub-line says
  how many are on the current page); the Claimed "Reminders due" card counts everything due by
  the end of today (it used to mean "within 24 hours" while the label said "today");
  Today's calls, week and streak follow the rep's own clock (call-log stamps are UTC); the
  "left for you" figure explains that a business a teammate owns through another location is
  only spotted as you page, so it can read a little high.
- **Territory timeout:** `search_territory()` counted every enabled specialty in one statement,
  visiting the table for each provider to read its state. New `sql/025_territory_cache.sql`:
  a small `territory_totals` table recounted one specialty at a time (`refresh_territory_code`),
  and `search_territory()` reads it and subtracts claimed/disconnected leads live. The Worker
  refreshes missing or week-old specialties two at a time within 20 seconds and reports
  `pending` for the rest; the dialog says to reopen it. Without 025 the old count is used.
- **Call mode:** Back, an "Up next" list to jump around in, every phone number on file for a
  lead, Medicare claims / website / booked-meeting chips, Book a meeting (Claimed), keyboard
  shortcuts (left/right, Ctrl+Enter, Esc), live logged/skipped/left counts, a summary that
  breaks results down by status, and "Go through skipped".
- **Expanded lead:** the small row is hidden while its card is open; the card header (big
  name) collapses it again, carries a select checkbox, and returns focus to the row.

### Database / System Result

- **SQL to run:** `sql/025_territory_cache.sql` (creates one tiny table and replaces
  `search_territory()`; reviewed against an in-memory Postgres test, not run on Supabase).
- Worker tests: 66 pass (new: paging reaches every provider, bookmark migration, territory
  refresh and fallback). SQL test: 50 pass.
- Not deployed or pushed by this entry.

### Safety Status

- No production data touched, no `.env` or secrets changed.
- 025 writes only its own derived table; claim and ownership rules and the audit trail are unchanged.
- Manual browser testing is still required.

## 2026-10-05 — Today screen, call mode, "How did it go?", contacted-before warnings, Team activity

### Objective

Give reps a "what do I do now" landing screen and fewer clicks per call, finish the
meeting feature with an outcome step, warn when a Prospect lead was already worked, and
give admins a per-rep activity view. Also tidy the search panel: Sort and the
"only show" boxes move to the results table, the ZIP field goes, quick picks stay in view.

### Actions Completed

- **Today** (`docs/today.js`, new first tab and the screen after sign-in): "How did it
  go?" (meetings that have passed), meetings today with the rep's opener notes, callbacks
  due, and claimed leads waiting for a first call. Built from the claimed leads the app
  already loads; no new endpoint. The tab badge counts what needs attention.
- **How did it go?** (Today): Went well / No-show / Reschedule. Went well and No-show
  clear the meeting through `POST /leads/meeting` with a blank `meetingAt` and a new
  `outcome` of `held` or `no-show`, so the call log reads "Meeting held" / "Meeting
  no-show" instead of "Meeting cancelled". The dialog then sets a status, an optional note
  and the next callback with the existing status, notes and reminder endpoints. Reschedule
  opens the existing meeting dialog.
- **Call mode** (`docs/callmode.js`): a right-hand drawer that steps through checked leads
  one at a time. Claimed leads: Call, result chips, note, callback, Save & next (same three
  calls as the call log). Prospect leads: Call, Claim & next or Skip (same claim endpoint
  and rules). Started from the checked rows of either table, or from Today.
- **Contacted before** (Prospect): the Worker adds `priorContact` (status, date, rep, last
  note) to results that were claimed and worked earlier and then returned to Prospect
  (`attachPriorContactSafe`; best effort, results are unchanged if the lookup fails). The
  row shows a badge and the opened card a banner. Leads a teammate holds or that are
  disconnected stay hidden from search as before.
- **Team activity** (`docs/team.js`, Admin tab, new `GET /admin/team-activity`, admin
  only): calls, meetings held/booked, claims per rep and per week, open leads, overdue
  callbacks and meetings ahead. Claims come from `lead_ownership_events`; calls and
  meetings are read from the dated lines of each lead's call log
  (`worker/src/lib/teamActivity.js`). The Admin tab has a switch between Team activity and
  the existing Review queues.
- **Search panel:** Sort and "Phone number / Decision maker / Active Medicare biller" now
  sit above the results table (still part of the search form; changing one re-runs the
  search). The "ZIP starts with" field is removed (a 5-digit ZIP typed in the lookup box
  still filters). Quick picks are always visible instead of inside a collapsible section.
- Tests: `worker/test/teamActivity.test.js` (note parsing, weekly bucketing, "Other" bucket,
  prior-contact summary, meeting outcome) and an updated `meetings.test.js`. 58 Worker
  tests pass; `wrangler deploy --dry-run` builds.

### Database / System Result

- **No SQL to run** and no schema change. Everything reads existing tables (`leads`,
  `lead_ownership_events`, `app_users`). The new route only reads; the only write path
  touched is the existing meeting endpoint, which now accepts an optional `outcome`.
- Worker and frontend are not deployed by this entry; deployment is recorded separately.

### Safety Status

- No production data was touched, no secrets or `.env` changed.
- Append-only audit behaviour and claim/ownership rules are unchanged: call mode claims
  through the same endpoint and rules as the Claim button, and Team activity is read-only.
- Team activity counts what reps wrote in call logs, so a rewritten note changes that
  rep's own history; the view says so.
- Manual browser testing is still required (no automated browser testing in this repo).

## 2026-10-05 — Scoring removed; search switched to DME Desk's own table for everyone

### Objective

Remove lead scoring completely (it only measured how complete a provider's data was),
read search from DME Desk's own provider table for all reps, and make sure a deploy
can never silently undo that setting.

### Actions Completed

- **Scoring removed:** Worker (`lib/scoring.js` deleted, no scoring in search, the
  call-brief prompt, lead inserts or the DTO), frontend (score column, ring, tooltip,
  badges, "High fit" and "Average score" cards, "why this lead" tags, minimum-score
  filter, "best fit first" sort, "High fit" quick pick, and the dead CSS), and SQL
  (`sql/024_remove_scoring.sql`, **not yet run**: replaces `provider_filter_sql()` and
  `search_providers_v2()` without score, drops `provider_score_sql()`; functions only).
- **Kept deliberately:** `leads.score_value` / `score_percentage` columns and data
  (dropping a column is irreversible); the Google Sheet "Score" and "Score %" columns,
  written empty, so later columns keep their positions for external readers.
- **Deleted before ever being run:** the stored-score table work (`sql/023_*`, which
  measured 125 MB, then ~47 MB, on a 500 MB free plan). No longer needed.
- **Source switch:** `worker/wrangler.toml` now has `keep_vars = true` and
  `[vars] NPI_SOURCE = "dmedesk"`. Every DME Desk search uses `search_providers_v2()`;
  a specialty with no code matches nothing; "Search more" bookmarks are kept per source
  (a rep's first DME Desk search restarts at the top but skips what they had seen; their
  mirror bookmarks are untouched, so rollback loses nothing).
- New defaults: sort is "Default order" (NPI order, fast); other sorts are Medicare
  activity, recently updated and name. Prospect gained a Specialty column.
- Tests: Worker 51 pass; SQL 44 checks (021, 022, 024 in order) on a throwaway
  Postgres; frontend linted with ESLint (no undefined or unused names).

### Database / System Result

- **No SQL was executed by the agent.** `sql/024` is functions-only and is run by the
  project owner. No data was changed or deleted.
- Worker deploy changes which source every rep's search reads from.

### Safety Status

- Claim, ownership and audit logic untouched. Old saved bookmarks are never modified.
- Rollback: set `NPI_SOURCE` to `"mirror"` in `wrangler.toml` and deploy.

## (earlier the same day) Smarter Prospect search (counts, quality filters, sorting, lookups) — live for admins (trial)

### Update 4 (same day): lean stored scores, light-theme contrast, specialty

- Free-plan size concern: the first `provider_scores` design measured 125 MB on a
  real Postgres with 380,000 realistic rows. Redesigned to ~47 MB (two small
  `(key, score)` indexes plus an exact two-step page lookup) and added
  `sql/023_provider_scores_uninstall.sql`. 023 is still **not run**. SQL tests:
  175 checks (including exact equality with the live search over ~100 filter and
  page combinations, edge pages, and the uninstall path); earlier suites still pass.
- Light theme rebuilt for contrast: tinted page/sidebar/table headers, white
  cards with visible borders and shadows, and colored text darkened until every
  pair clears the 4.5:1 readability minimum (the green status text was 3.0:1 on
  its own tint and white on the bright teal button 3.8:1). Checked numerically.
- Specialty: its own sortable column in Prospect and a visible tag in Claimed.
- No data changed; no deploy of the Worker needed (unchanged this round).

### Update 3 (same day): stored fit scores

- Measured the sorted search on the live database: 4.3 s cold, 0.18 s warm, on a
  Nano instance; the plan was correct, so the cost is scoring ~8,400 wide rows
  per search on a machine that cannot keep them cached.
- Added `sql/023_provider_scores.sql` (**not run**; optional): a narrow
  `provider_scores` table, stale-marking triggers, `refresh_provider_scores()`
  and a stored-score path inside `search_providers_v2()`. It is used only when
  fresh and only for searches it can answer exactly; otherwise nothing changes.
- Worker reports whether the stored scores are fresh (`/search/capabilities`).
  Tests: SQL 151 + 39 checks on a throwaway Postgres; Worker 50 pass.
- No data was changed. Follow-up: call `refresh_provider_scores()` from the
  monthly ingest.

### Update 2 (same day): layout, Territory and speed

- Search panel decluttered and made non-sticky (it covered the results table);
  quality filters, sort and quick picks in one collapsible section; source switch
  moved to the header; Territory redesigned with "Best bets".
- Added `sql/022_search_speed.sql` (**not run**; optional) and Worker changes that
  work with or without it: one-call quick-pick counts with a fallback, "at least"
  flags on capped counts, and a 30-second cache for identical count questions.
- SQL test: 39 checks with 021 and 022 installed on a throwaway Postgres.
  Worker tests: 48 pass.
- No data was changed.

### Update (same day)

- `sql/021` was run by the project owner. Worker deployed as version
  `b14c364c-c4f3-4887-b682-badb40849291`; frontend pushed.
- Added an **admin-only trial**: `X-Search-Source: dmedesk` is honoured for admin
  sessions only (`worker/src/lib/sourceTrial.js`), so admins can search DME Desk's
  own provider table while everyone else stays on the mirror. `NPI_SOURCE` is
  still unset on the live Worker (verified by comparing the bindings of the
  versions before and after this deploy: no plain-text variables existed).
- Worker tests: 45 pass across 6 files. No data was changed.
- Findings from the source comparison and the open items before a full switch
  are in `documentation/plans/SEARCH_INSIGHTS_PLAN.md`.

### Original entry (written before deployment)

### Objective

Stop reps guessing which filter combinations still hold leads: show how many
are left for them, explain and fix empty searches, add quality filters and
sorting that apply before paging, and widen the lookup box.

### Actions Completed

- `sql/021_search_insights.sql` (new, **not run**): read-only `search_insights()`,
  `search_territory()`, `search_providers_v2()`, `search_features()` and helpers.
  `search_providers()` (018) is untouched. Tested on a throwaway in-memory
  Postgres: `sql/tests/021_search_insights.test.mjs`, 35 checks.
- Worker: `lib/searchFilters.js`, `services/searchInsights.js`, new routes
  `GET /search/capabilities`, `/search/insights`, `/search/quickpicks`,
  `/search/territory`; `providerSearch.js` routes searches that use the new
  options to v2; `companyService.js` runs a sorted/filtered search as one query
  and keeps the database's order; phone and text lookups are one query with no
  paging memory. Searches using none of the new options take the original path.
- Search-progress fingerprints gain the new options only when set. Verified
  byte-identical to the committed version for existing-style searches.
- Frontend: availability line, suggestions, quick picks, progress bar, territory
  explorer, saved-search "new since" badges, quality-filter controls, sort
  select, and the smart lookup box (NPI / phone / ZIP / name or owner).
- Worker tests: 40 pass across 5 files (new: searchFilters, searchFlow, meetings).

### Database / System Result

- **No SQL was run and nothing was deployed.** All new database functions are
  read-only and rerun-safe; they write no table.
- Until `021` is run and searches read from DME Desk's own table
  (`NPI_SOURCE=dmedesk`), the new controls stay hidden and search is unchanged.

### Safety Status

- Claim, ownership and audit logic untouched. New functions are `security
  definer` with execute granted to `service_role` only, like 018. Every value
  reaches SQL through `%L` quoting (an injection attempt is a test case).
- Exclude keywords are never offered as a one-click "loosen" suggestion.

## 2026-10-05 — Lead cards v2, status/call-log merge, meetings (first slice)

### Objective

Make the expanded lead card useful on a call, stop status and "log call" from
repeating each other, and let reps book a meeting with a reminder, a contact
email and private opener notes.

### Actions Completed

- Prospect card: "Who to call" + "Company" with one filled Call button, the
  score as a small header badge, plain-language "why this lead" tags.
- Claimed card: "Log this call" work mode. The result chips are the lead's
  statuses, so one Save sets the status, writes the call-log entry, and can
  set a callback reminder; the table's status dropdown stays in sync.
- Meetings: `sql/020_lead_meetings.sql` (new, **not run**), Worker route
  `POST /leads/meeting`, `worker/src/lib/meetings.js` with tests, a booking
  modal, card section, Reminder-column badge, and notification. See
  `documentation/plans/MEETINGS_PLAN.md`.
- Fixed a regression from the sidebar CSS that showed the Admin tab to
  non-admins (the Worker already refused their admin requests).

### Database / System Result

- **`020` run by the project owner** in the Supabase SQL Editor, in the
  project the Worker uses (reported 2026-10-05; the agent did not run it and
  has not independently verified the result). It is additive (five nullable
  columns, check constraints, one trigger). An attempt to run it through the
  agent's Supabase connector was stopped: the only project that connector can
  see (`saleooperations`, ref `gnhwfulkkogtwqygmekg`) is a different
  application, so nothing was executed there.
- **Worker deployed 2026-10-05** (`dmedesk-prospector-api`, version
  `cabe0ccd-2edb-4668-9dbc-16e59889d338`). Until `020` is run, `POST
  /leads/meeting` answers 503 "Meetings aren't installed yet". Unauthenticated
  calls return 401 like the other lead routes.
- Worker tests: 23 pass (7 new for meeting validation).

### Safety Status

- No append-only table, claim, or ownership rule touched. Meeting data is
  cleared by trigger when ownership changes. No secrets involved.
- Frontend for cards v2 / status merge / meetings pushed after `020` was run.
  Manual browser verification of the live site is still pending.

## 2026-10-02 — Frontend UI refresh (sidebar dashboard + expanding lead cards)

### Objective

Modernize the browser UI: sidebar navigation with a dashboard feel (option B)
and card-style lead details that expand directly below the lead row (option C).

### Actions Completed

- `docs/index.html`: tabs became an icon sidebar with a Claimed count badge;
  added KPI strips (Prospect and Claimed), a collapsible filter bar with
  removable filter chips, a floating selection bar, and a Ctrl/Cmd+K quick
  actions palette. Cache-bust versions bumped (style v38, app v40).
- `docs/app.js`: lead detail rows now render as cards (header with avatar,
  call/website/brief actions; score breakdown, details, contacts, branches;
  Claimed adds reminder, meeting, call log). Existing data hooks and element
  ids (`data-brief-index`, `data-reminder-index`, `data-book-meeting-index`,
  notes handlers) are unchanged.
- `docs/style.css`: new rules appended at the end of the file; existing rules
  were left in place and layered over.
- Follow-up passes the same day: Inter + Plus Jakarta Sans typography, a
  rebuilt dark theme, cropped logo, removal of the "still being developed"
  banner, collapsible sidebar (remembered per browser), empty states, colored
  status pills, row signal icons and hover quick actions (copy phone, open
  site), saved searches and a Claimed column chooser (both stored in browser
  localStorage only), overdue-callback strip, comfortable/compact density,
  KPI skeletons and count-up, and a "last refreshed" label.

### Database / System Result

- No API, SQL, migration, or production data change. Frontend files only.
- Not deployed. Manual browser verification is still pending.

### Safety Status

- Claim/ownership logic, append-only audit behavior, and secrets untouched.
- Selection-bar and palette actions call the existing handlers; they add no
  new write paths.

## 2026-09-29 — Ownership-safe bulk merge for possible duplicates

### Objective

Allow admins to bulk-merge only possible-duplicate pairs whose current
ownership is unambiguous, while preserving an audit reason for every merge.

### Actions Completed

- Added Admin → Possible duplicates selection checkboxes and “Select all
  eligible” behavior across the full filtered queue, not only the visible page.
- Excluded cross-agent pairs from bulk selection while leaving the existing
  manual review action available.
- Added an admin-only Worker bulk-merge route that revalidates ownership on
  the server and processes pairs sequentially through the existing atomic
  `resolve_identity_match()` RPC.
- Generated automatic audit reasons for both-unclaimed, unclaimed/agent, and
  same-agent pairs; no ownership is changed by the merge.
- Added Worker unit coverage for the ownership eligibility and reason rules.
- Reconciled `MASTER_PLAN.md` with `sql/README.md`: migrations 005, 006, 008,
  009, and 010 are recorded as executed on 2026-09-16. Provider-refresh apply,
  Medicare follow-up, preflight/import, and remaining ownership APIs remain
  open work.

### Database / System Result

- No SQL migration or production data was changed.
- Each bulk pair still uses the existing append-only identity decision table
  and atomic merge function.

### Safety Status

- Server-side admin authorization and ownership revalidation are enforced.
- Cross-agent pairs are not eligible for bulk processing.
- Deployment and browser verification remain manual handoff steps.

## 2026-09-22 — Documentation structure and freshness audit

### Objective

Make the documentation tree unambiguous and distinguish current guidance from
historical planning notes, especially between `plans/` and `planning/`.

### Actions Completed

- Added `documentation/README.md` as the documentation index and status guide.
- Clarified that `plans/` holds stable specifications while `planning/` holds
  active or historical working notes.
- Updated the master plan, active checklist, and provider-refresh plan status
  dates and current search-cutover wording.
- Marked older findings, progress, and dated planning notes as historical.
- Corrected several relative links that incorrectly repeated
  `documentation/` or pointed from the wrong directory.
- Updated the repository README so the live Worker/Supabase architecture is
  no longer described as a migration in progress.

### Database / System Result

- No database, Worker, frontend, or SQL behavior changed.
- No production configuration or data was changed.

### Safety Status

- Documentation-only changes.
- Historical documents were retained rather than deleted.
- Remaining machine-specific links are confined to older historical notes and
  are tracked for a later link-cleanup pass.

## 2026-09-22 — Internal provider-search cutover handoff

### Objective

Document the remaining work needed to switch production search from the
fakeNPI HTTP mirror to the internal DME Desk provider-search implementation.

### Actions completed

- Added `documentation/operations/INTERNAL_PROVIDER_SEARCH_CUTOVER_HANDOFF.md`
  with the database, taxonomy, comparison, configuration, and rollback steps.
- Updated the Phase 3 section of `documentation/plans/MASTER_PLAN.md` to
  reflect that the internal Worker path is built and only production cutover
  remains.
- Updated `sql/README.md` so `018_provider_search.sql` is marked as awaiting
  production verification rather than describing the repository implementation
  as missing.

### Database / System Result

- No Docker commands were run.
- No SQL was executed.
- No Cloudflare variables were changed.
- Production remains on the mirror source until the laptop handoff steps are
  completed.

### Safety Status

- No data was deleted or modified.
- No production search behavior was changed.
- Rollback remains available through `NPI_SOURCE=mirror`.

## 2026-09-22 — Fix legacy taxonomy code resolution

### Objective

Prevent enabled taxonomy options shown by the frontend from being sent to
NPPES as rejected `taxonomy_description` values when their database row has a
blank Description column.

### Actions completed

- Updated `worker/src/repos/taxonomiesRepo.js` so description-to-code lookup
  falls back to `facility_type`, matching the frontend's `description ||
  facility_type` behavior.
- Kept code-based searching as the preferred path, including for legacy rows.
- Added a separate fallback lookup for unresolved facility-type labels without
  changing taxonomy data or executing SQL.

### Database / System Result

- No database records or schema were changed.
- Legacy rows with a valid code can now resolve to exact code searches instead
  of falling through to NPPES `taxonomy_description` validation.

### Safety Status

- No data was deleted or overwritten.
- The change is limited to taxonomy lookup behavior; existing non-legacy
  description lookups remain unchanged.

## 2026-08-31 — Identity grouping foundation

### Objective

Prepare stable provider identity grouping and ownership history without
breaking the existing application flow.

### Actions completed

1. Reviewed `MASTER_PLAN.md`, architecture notes, migration notes, and current
   Worker repositories/routes.
2. Confirmed `worker/` is the active implementation.
3. Confirmed the Supabase project link was initially pointing at fakeNPI, then
   linked/used the DME Desk project containing `app_users`, `leads`, and
   `npi_records`.
4. Ran the read-only schema checkpoint.
5. Verified all required NPPES identity columns exist.
6. Manually applied `sql/001_identity_schema.sql`.
7. Verified the new tables, `leads.group_id`, indexes, RLS, and audit triggers.
8. Prepared the safe backfill SQL.
9. Manually ran `sql/002_identity_backfill_safe.sql`.
10. Ran read-only verification queries.
11. Identified two pre-existing group-level ownership conflicts for manual
    review.

### Database result

- 4,599 leads checked.
- 0 leads without a group.
- 4,495 unique NPIs and 4,495 group memberships.
- 4,168 strict groups.
- 315 singleton groups.
- 0 duplicate NPI memberships.
- 3,494 historical claim events.
- 0 claimed leads missing a historical claim event.
- 2 groups contain active claims owned by multiple users.

### Important scope clarification

The current grouping logic exists in SQL as a one-time deterministic backfill.
Reusable JavaScript grouping/preflight code has not been implemented yet.
Tier 2 RapidFuzz review generation has also not been implemented.

### Safety status

- No existing claims were reassigned.
- No leads were deleted.
- No existing provider fields, statuses, notes, reminders, or owners were
  overwritten.
- Existing Worker routes were not changed.
- Supabase schema and backfill SQL were manually executed; no application
  deployment or commit has been made by this worklog.

## 2026-09-02 — NPPES ingestion CLI and ownership-conflict resolution

### Objective

Build the NPPES ingestion tooling, record the two approved owner decisions,
and give every remaining ownership conflict a place in the admin UI.

### Actions completed

1. Built `scripts/nppes_ingest`, a dependency-free Python CLI: argparse
   entry point, canonical normalization, NPPES header mapping, CMS
   check-digit validation, duplicate/state/taxonomy filtering, row-count
   guard, source checksum, run manifest, rejects report, batched staging
   upload, and rollback on partial failure.
2. Wrote `sql/004_nppes_refresh_staging.sql`, the staging table the CLI
   targets, with its own read-only verification queries.
3. Wrote `sql/005_ownership_conflict_resolution.sql`:
   `resolve_ownership_conflict()` (transactional, row-locking, append-only
   audit) and the `ownership_conflicts` view.
4. Wrote `sql/006_resolve_known_conflicts.sql` carrying the two approved
   owner decisions, targeting groups by member NPI rather than by name.
5. Added `GET /admin/conflicts` and `POST /admin/conflicts/resolve` to the
   Worker, with the approver taken from the session.
6. Added the ownership-conflict queue and resolve modal to the Admin tab.
7. Updated `MASTER_PLAN.md`, `ARCHITECTURE.md`, and `sql/README.md`.

### Test results

- 24 unit tests pass (`python3 -m unittest discover -s scripts/tests -t scripts`).
- CLI verified end to end in `--dry-run` against a fixture: 7 source rows,
  3 accepted, 4 rejected with the expected reason codes, manifest and
  rejects report written.
- Admin UI driven in headless Chromium against mocked API responses: both
  conflicts render, no owner pre-selected, missing-owner and missing-reason
  both blocked client-side, correct resolve payload posted, modal closes.
  Empty, not-installed and API-failure states verified; light and dark.
- `node --check` clean on every changed JavaScript file.

### Database result

None. No SQL was executed against Supabase — `004`, `005` and `006` are all
awaiting manual execution by the project owner.

### Safety status

- The two conflict decisions are recorded but **not yet applied**; no claim
  has moved.
- The ingestion CLI cannot write `npi_records` or `leads` by construction.
- Listing conflicts required no new SQL, so the admin queue degrades to an
  explanatory message rather than an error if the identity schema or the
  resolution function is missing.

### Important scope note

The transactional apply step (staging → compare → `provider_field_history`
→ `npi_records`) is **not** built. Staging a release does nothing to live
provider data on its own, which is the intended safety property, but it also
means a staged release is not yet useful until that step exists.

## Next worklog entry

Run `sql/004`, `005` and `006` (editing the approver username in `006`
first), verify with the queries in each file, then build the transactional
apply step and rehearse it against a small real release.

## Older next-entry note (2026-08-31, superseded)

The next implementation should add reusable grouping/preflight code and tests,
then add atomic group-aware claiming only after the two ownership conflicts have
explicit owner decisions.


## 2026-09-09 — Local migration verification and remote history reconciliation

- Pulled the linked Supabase schema into `supabase/migrations/20260909151917_remote_schema.sql`.
- Started the local Docker Supabase stack and reset the local database with the pulled migration.
- Confirmed local migration history and direct local/remote schema comparison are clean; local and linked lint reported no schema errors.
- Created `supabase/backups/remote-20260909-1825.sql` before further work. This is a schema backup, not a full production data backup.
- Did not execute the pulled schema snapshot against production because it represents objects already present in the cloud database, rather than a new schema change migration.
- Reconciled the remote migration-history row `20260909151917` as applied without executing SQL against the production schema.
- Production schema was not changed in this step.

### Next implementation step

Build the reusable grouping/preflight layer and dry-run intake report. After that, create a narrowly scoped migration only for any genuinely new schema required by the intake/claim workflow, test it locally, take a full production backup, and apply it through the reviewed deployment path.

## 2026-09-17 — Database storage quota recovery, SQL immutability audit, and BD Meetings sync plan

### Objective
Diagnose and resolve the Supabase storage quota overage (742 MB / 500 MB), diagnose the return-to-prospect SQL immutability crash, audit "Send to Sheets" and Claimed tab merges against grouping rules, and plan the BD Meetings NPI sync.

### Actions completed
1. **Database Storage Quota Diagnosis & Truncation**:
   - Identified that 84% of database storage was consumed by `provider_field_history` (294 MB data + 31 MB index) and `nppes_refresh_staging` (223 MB data + 33 MB index).
   - User truncated temporary staging tables in the Supabase SQL Editor.
   - Database size dropped from 0.742 GB (148%) to 0.488 GB (98%), clearing the immediate quota overage and lifting read-only restriction risks.
   - Formulated a 5-step permanent prevention strategy in `documentation/planning/sept17.md` (auto-purge staging in `finish_nppes_apply`, eliminate bulky `record_created` JSON dumps, add CLI preflight storage guard at 350 MB, post-apply vacuuming, strict taxonomy pre-filtering).
2. **SQL Immutability Error Diagnosis (`returnClaimedLeadsToProspect`)**:
   - Identified root cause of `Failed to return leads to Prospect: append-only audit table: lead_ownership_events is immutable`:
     - `leadsRepo.js` line 427 executed a hard `DELETE FROM leads`.
     - `lead_ownership_events.lead_id` foreign key with `on delete set null` attempted an internal `UPDATE`, tripping `lead_ownership_events_append_only` trigger (`reject_audit_mutation()`).
   - Designed atomic `release_claimed_leads()` SQL RPC to soft-release leads (`claimed_by = NULL`, `status = 'new'`) and append a `'released'` audit event instead of hard-deleting rows.
   - Verified that soft-releasing aligns with `owned_group_npis` and existing group ownership checks (`WHERE not is_disconnected AND claimed_by IS NOT NULL`).
3. **Audit of Claimed Tab Merges & Send to Sheets**:
   - Audited `docs/app.js` and `worker/`: confirmed Claimed tab currently lacks multi-location grouping; designed join with `lead_groups` to display `locationsBadge` and branch accordions.
   - Audited `POST /export/google-sheet`: documented that "Send to Sheet" currently bypasses Supabase claim checks and drops merged branch locations in `flattenCompany()`.
4. **BD Meetings Auto-Claim Integration Plan**:
   - Specified implementation of `POST /admin/claim-for-user` route in `worker/src/index.js` using `sql/011`'s `claim_leads` RPC.
   - Outlined Script Properties and 30-minute sync trigger configuration for `BD MEETINGS 2026/src/code.js`.
5. **Agent Operating Guidelines**:
   - Documented markdown and worklog maintenance protocols in `agents.md`.

### Safety status
- Core sales pipeline (`leads`, `app_users`, `lead_groups`) was untouched during staging truncation.
- Production schema was not altered during this session.
- Staging table truncation removed only temporary ingest rows, not active provider registry records (`npi_records`).

## 2026-09-22 — Meeting safeguards, booking action, and Apps Script push

### Objective

Implement the requested BD meeting warnings, correct the spreadsheet NPI/sync columns, standardize calendar hyperlinks, add immediate booking from Prospector claimed leads, and push the Apps Script changes.

### Actions Completed

- Updated `BD MEETINGS 2026/src/code.js` with a confirmation warning for `Rescheduled → NI` and cancellation when not confirmed.
- Added scheduling validation for the checkbox, valid 10-digit NPI, and meeting time; corrected Prospector sync to NPI column S and sync column T.
- Changed spreadsheet calendar labels to `EEE h:mm a` and modern `/calendar/u/0/r/eventedit/...` links.
- Added the Claimed Leads **Book meeting** action in `dmedesk-prospector/docs/app.js`.
- Documented Google Calendar secrets/scopes in `worker/README.md` and `worker/wrangler.toml`.
- Ran Node syntax checks on the changed Apps Script, Worker, repository, calendar service, and frontend files.
- Ran absolute-path clasp status and push; clasp reported `Pushed 4 files` to the configured script ID.

### Database / System Result

No database schema or production data changed. No Supabase SQL was executed. Apps Script deployment uploaded four files: `src/appsscript.json`, `src/code.js`, `src/sasa.js`, and `src/sss.js`.

### Safety Status

No destructive commands were run. No spreadsheet rows or calendar events were created by this deployment; booking remains an explicit user action and requires the Worker Google Calendar secrets to be configured.

## 2026-09-22 — Immediate NPI warning on schedule checkbox

### Objective

Warn users immediately when they check the scheduling checkbox without a valid NPI.

### Actions Completed

- Updated `BD MEETINGS 2026/src/code.js` to validate column S when the column Q checkbox is checked.
- Added a warning and automatically reset the checkbox when the NPI is missing or not 10 digits.
- Ran a Node syntax check and `git diff --check`.
- Pushed the updated Apps Script with clasp; clasp reported `Pushed 4 files`.

### Database / System Result

No database, spreadsheet row data, or calendar events were changed by the deployment.

### Safety Status

The invalid checkbox action is rejected before scheduling. No destructive commands or production SQL were executed.

## 2026-09-22 — Qualification checkbox NPI validation

### Objective

Apply the immediate NPI warning to the MEDB, PPO, and SUB qualification checkboxes, not only the scheduling checkbox.

### Actions Completed

- Updated `BD MEETINGS 2026/src/code.js` to validate NPI column S when columns A-C are checked.
- Added a warning and automatically reset the selected qualification checkbox when the NPI is missing or invalid.
- Ran the Apps Script syntax check and pushed the updated Apps Script with clasp.

### Database / System Result

No database, spreadsheet row data, or calendar events changed during deployment.

### Safety Status

Qualification selection is rejected before downstream scheduling/sync actions when the NPI is invalid. No destructive commands or production SQL were executed.

## 2026-09-22 — Expired rescheduled meeting notice

### Objective

Keep a rescheduled lead's movement cell empty with only `Cancelled` available after its meeting time passes, and notify the opener by email.

### Actions Completed

- Updated the fresh BD Meetings comparison version to email the configured opener when an expired `Rescheduled` row is restricted.
- Added a Script Properties idempotency key so the time-driven scan does not repeatedly email the same expired meeting.
- Preserved the prior BD Meetings folder for comparison.
- Ran the Apps Script syntax check and pushed the updated Apps Script with clasp.

### Database / System Result

No database, spreadsheet row data, or calendar events changed during deployment. Email delivery depends on the existing `OPENER_EMAILS` Script Property mapping and installed movement trigger.

### Safety Status

The lead remains in `New Meetings`; only the movement cell is cleared/restricted. No destructive commands or production SQL were executed.

## 2026-09-22 — Restore prematurely cleared Rescheduled statuses

### Objective

Repair rows whose `Rescheduled` status was cleared by the earlier immediate restriction, while retaining the intended expired-meeting restriction.

### Actions Completed

- Added a recovery scan to the fresh BD Meetings version.
- Restored the normal Status dropdown and `Rescheduled` value only for blank `Cancelled`-only cells whose meeting time is future or blank.
- Left rows with a passed meeting time empty and `Cancelled`-only.
- Ran the Apps Script syntax check and pushed the repair with clasp.

### Database / System Result

No database or calendar data changed during deployment. The existing time-driven movement trigger performs the spreadsheet repair after deployment.

### Safety Status

The repair targets only cells carrying the one-option `Cancelled` validation introduced by the prior rule. No destructive commands or production SQL were executed.

## 2026-09-22 — Exclude Prospector connection column from NPI warning

### Objective

Keep column Q reserved for the Sheet ↔ Prospector connection and exclude it from the qualification-checkbox warning.

### Actions Completed

- Updated `BD MEETINGS 2026/src/code.js` so only MEDB/PPO/SUB columns A-C trigger the immediate NPI warning.
- Left column Q behavior unchanged apart from documenting its connection purpose.
- Ran the Apps Script syntax check and pushed the correction with clasp.

### Database / System Result

No database, spreadsheet row data, or calendar events changed.

### Safety Status

The Prospector connection column is no longer blocked by the new validation. No destructive commands or production SQL were executed.

## 2026-09-22 — Restrict rescheduled leads to Cancelled

### Objective

Keep rescheduled leads in `New Meetings` while making `Cancelled` their only permitted next movement.

### Actions Completed

- Added `Cancelled` to the BD Meetings active-sheet allowlist and built-in destination map.
- Applied a single-option data-validation rule to the movement cell when a `Rescheduled` lead is in `New Meetings`.
- Added the same restriction to queued and batch movement paths.
- Ran the Apps Script syntax check and pushed the updated Apps Script with clasp.

### Database / System Result

No database, spreadsheet row data, or calendar events changed during deployment. The user still needs to create the `Cancelled` tab before moving rows there.

### Safety Status

Rescheduled rows remain in `New Meetings`; only their next movement choice is restricted. No destructive commands or production SQL were executed.

## 2026-09-22 — BD meeting validation, booking, and agent-instruction plan

### Objective

Plan the cross-repository changes for protected BD meeting status transitions, required schedule/NPI validation, immediate Google Calendar booking from Prospector, and compact meeting hyperlink labels. Correct copied agent instructions in both repositories.

### Actions Completed

- Inspected `BD MEETINGS 2026/src/code.js` for movement queues, scheduling, calendar matching, rich-text links, and NPI sync.
- Inspected `dmedesk-prospector/worker/`, `docs/`, and existing Google integration/configuration to identify the live API/frontend boundary.
- Added `documentation/planning/bd-meeting-validation-and-booking-plan.md` with implementation phases, assumptions, verification cases, and out-of-scope items.
- Replaced the copied instructions in `BD MEETINGS 2026/agents.md` and `dmedesk-prospector/agents.md` with repository-specific guidance.

### Database / System Result

No application code, database schema, production data, calendar events, or deployed secrets were changed. This milestone produced one planning document and updated two instruction files.

### Safety Status

No destructive commands or production SQL were executed. No spreadsheet rows, Supabase records, claims, or calendar events were modified.

## 2026-10-09 — Saved-search persistence plan

### Objective

Plan a durable replacement for browser-only saved-search storage, which is
lost when browser storage or the deployed frontend context changes.

### Actions Completed

- Confirmed that `docs/app.js` stores named saved searches only in
  `localStorage` under `dmeProspectorSavedSearches`.
- Confirmed the live Worker already has authenticated, per-user Supabase
  persistence patterns suitable for this feature.
- Added `documentation/plans/SAVED_SEARCH_PERSISTENCE_PLAN.md`, covering the
  additive schema, authenticated API, one-time local migration, ownership,
  retention, verification, and rollout.

### Database / System Result

No application code, SQL migration, production database, deployed frontend,
or user search data was changed. The plan proposes a future manual SQL file
(`sql/038_saved_searches.sql`) only.

### Safety Status

No destructive commands, production mutations, or secrets were used. Existing
browser-local saved searches are untouched and cannot be recovered if they
were already cleared before the future migration.
## 2026-10-09 — Prospect call-note claim control

### Objective

Make the note in the Prospect calling drawer visibly saveable by providing a
clear action that claims the prospect and records the typed note.

### Actions Completed

- Replaced the ambiguous “Claim without a result” text link with a primary
  **Enter note & claim** button immediately below the note field.
- Kept the existing claim-then-note persistence flow and `Ctrl+Enter`
  shortcut; only the user-facing affordance and shortcut wording changed.

### Database / System Result

No schema or production-data change was made. The existing authenticated
Worker routes continue to create the claim and append the entered note.

### Safety Status

No destructive command, production mutation, or secret change was performed.
## 2026-10-09 — Supabase free-tier support-services plan

### Objective

Plan complementary free-tier services that preserve Supabase as the durable
source of truth while keeping large files, disposable caches, backups, and
non-production experimentation outside its core 500 MB budget.

### Actions Completed

- Added `documentation/plans/SUPABASE_FREE_TIER_SUPPORT_PLAN.md`.
- Defined Supabase as authoritative; R2 for objects/archives, KV and Redis
  for disposable cache/locks, B2 for independent backups, and Neon only for
  preview/staging or reproducible reporting summaries.
- Added the requested Neon setup/deploy instructions as a deferred, explicit
  runbook—not a production database migration.

### Database / System Result

No Neon project was linked or deployed. No Supabase database, Cloudflare
resource, external account, migration, secret, or production data changed.

### Safety Status

The plan forbids splitting claims, notes, saved searches, or ownership across
free accounts. External service setup remains subject to target review and
separate credentials.

## 2026-10-09 — Search timeouts: diagnosis and first fixes

### Objective

Find why search sometimes fails and reduce the failures.

### Actions Completed

- Read Supabase logs (project dmedesk-prospector, read-only). In ~24 hours,
  `search_quick_counts` failed 106/281 calls, `search_insights` 62/332,
  `search_providers_v2` 49/602 and `owned_group_npis` 22/118, all with
  "canceling statement due to statement timeout" (API limit 8s). Mean times are
  1.5-2.7s with maxima at the limit. The database is on small compute
  (224MB shared buffers, 60 connections) and was slow even on plans that read
  few rows.
- Added `sql/039_last_updated_range.sql`: the "last updated" year filter is now
  a date range so `idx_npi_records_lastupdated` can be used.
- `worker/src/services/searchInsights.js`: quick picks are not counted until a
  state or specialty is chosen; "loosen your search" counts run one at a time
  and stop after three useful ones (was up to eight at once); a count timeout is
  reported as a plain 503 instead of a generic 502.
- Added tests in `worker/test/searchFilters.test.js` (226 worker tests pass).

### Database / System Result

Nothing was changed in Supabase. Read-only queries only, including two
`EXPLAIN ANALYZE` runs of count queries. `sql/039` is NOT yet run and must be
reviewed and pasted by hand; the Worker change is NOT yet deployed.

### Safety Status

No destructive command, secret change or production mutation. Still open:
consider a larger Supabase compute size, and avoid opening
`identity_review_candidates` in the dashboard (its plan estimates ~71 billion rows).

## 2026-10-14 — Frontend: errors and waits no longer outlive the problem

### Objective

A rep hit an error claiming a lead and, without refreshing, stayed blocked for
two days. Remove the ways an error or a wait could outlast its cause.

### Actions Completed

- `docs/app.js`: every API call now has a time limit (GET 120s, POST 90s) and
  a non-JSON reply gives a plain message. Before, a request that never answered
  left "Claiming...", a disabled Claim button, or call mode's busy lock in place
  until a refresh. A timed-out write says it may still have gone through.
- The red header "Error" status settles back to Ready after 8 seconds; before,
  it stayed until the next successful action.
- Error toasts last 8 seconds, and an older toast's timer can no longer hide a
  newer one.
- `docs/index.html`: app.js cache version 70 -> 71 so open tabs get the
  "new version" prompt.

### Database / System Result

No database or Worker change. Exact cause of the two-day case is not proven
from the code (no user log was available); these are the ways the code could
leave a screen stuck.

### Safety Status

No destructive command, secret change or production mutation.

## 2026-10-14 — Main search path: read less per page

### Objective

Search still failed about 1 call in 9 in the Supabase logs (search_providers_v2
36/283, search_insights 40/234), peaking in busy hours, after sql/039 and the
Worker changes. Reduce the work each search page does.

### Actions Completed

- Measured (read-only EXPLAIN ANALYZE): one Florida DME page at offset 4000 took
  230ms idle but read ~27,000 buffers, because the only usable index was the
  state one and ~29,000 rows of other specialties were discarded on every page.
- Added `sql/040_search_page_index.sql`: index on (state, taxonomy_code, npi) for
  active organisations, plus ANALYZE (stale stats made the planner expect 1 row
  for ~6,000). Not run.
- `worker/src/services/companyService.js`: the first read of each variant is
  4x what it must show (min 60, max 200) instead of always 200; later rounds
  read 200 as before. This also cuts the per-round owned_group_npis check.
  Bookmarks count rows, so paging is unchanged (test added; 232 worker tests pass).

### Database / System Result

Nothing changed in Supabase. sql/040 must be reviewed and pasted by hand; the
plan improvement is expected but NOT yet measured on the live database.

### Safety Status

No destructive command, secret change or production mutation.

## 2026-10-14 — Log recheck after sql/040 and the smaller first page

### Objective

Check the Supabase logs after the Worker deploy and sql/040, and confirm the new index is used.

### Actions Completed

- Logs: no search traffic after the deploy yet (last search call 19:31 UTC, before
  it), so failure rates are unchanged from the previous check (about 11% of
  search-related calls since 12:00 UTC).
- sql/040 is present in the database. Read-only EXPLAIN ANALYZE: it is used, and a
  Florida DME page at offset 4000 dropped from ~27,000 to ~5,900 buffers, but still
  read all 6,401 matches and sorted them (filter written as = any('{FL}')).
  With plain equality the same page read 3,838 buffers in 7 ms, and a first page
  of 80 read 55 buffers in 0.26 ms.
- Added `sql/041_single_value_equality.sql` (provider_filter_sql emits equality
  for one state / one specialty). Not run.
- The same 5,900-buffer query took 3.5 s on one run and 0.23 s on another:
  the database's speed varies a lot, which supports the compute-size concern.

### Database / System Result

Nothing changed in Supabase by the agent (read-only queries). sql/041 must be
reviewed and pasted by hand.

### Safety Status

No destructive command, secret change or production mutation.

## 2026-10-15 — Quick picks: one count per call

### Objective

`search_quick_counts` still failed about 20% of the time (17 of 85 calls on
2026-10-15, 12:00-16:30 UTC) after sql/039-041: the three picks were counted in
one call that shares one 8-second database limit, so one slow count lost all three.

### Actions Completed

- `worker/src/services/searchInsights.js` getQuickPicks: each pick is its own
  `search_quick_counts` call, one after another; a failed pick is left uncounted,
  and after a timeout the remaining picks are skipped (less work for a busy
  database). A full set of answers is remembered for 60 seconds per location; a
  partial set is not. The fallback to `search_insights` before sql/022 is unchanged.
- Tests updated/added in `worker/test/searchFilters.test.js` (234 worker tests pass).
- Observed in the logs, not changed: error bursts at 15:00 and 15:45 UTC lined up
  with four `remove_excluded_providers(false, 20000, ...)` calls (10-34 s each, via
  the MCP connection) and dashboard table-count queries on the same database.

### Database / System Result

No Supabase change; no SQL needed. Worker change is NOT deployed yet.

### Safety Status

No destructive command, secret change or production mutation.

## 2026-10-19 — owned_group_npis plan fix; claim timeout check

### Objective

`owned_group_npis` was the worst remaining search-path call (11 of 99 failed
today, ~0.8 s average). Also check that today's two `claim_leads` timeouts
(13:53:50 and 18:17:54 UTC) left nothing half-done.

### Actions Completed

- Found the cause (read-only EXPLAIN ANALYZE on 200 real candidates): Postgres
  assumes the set-returning `identity_candidate_keys()` returns 1,000 rows per call
  (it returns one), so 200 candidates were planned as 100,000 rows and joined
  by hashing all of `lead_groups` (~92k) and `lead_group_members` (~66k) with
  temp-file spills, instead of 200 index lookups.
- Tested the fix on a session-local temporary copy of the function with
  `ROWS 1`: the plan switches to index lookups with no temp files, and buffer
  reads for that part fall from ~8,500 to ~2,150. Wall time on this throttled
  database is noisy (5.0 s vs 3.5 s on the test harness).
- Added `sql/049_identity_keys_one_row.sql` (`ALTER FUNCTION ... ROWS 1`). Not run.
  The same wrong estimate also inflates `claim_leads` and
  `identity_review_candidates` (planned at ~71 billion rows); expected to help,
  not measured.
- Claim check: `claim_leads` is one database function (lead row, group
  membership and 'claimed' ownership event are written together), so a timeout
  rolls it back whole; the Worker does nothing after it. Verified in the data:
  leads claimed on 2026-10-19 with no group: 0; active leads not in their group: 0;
  groups with two active owners: 0; claimed-today leads without a 'claimed' event
  that are not "disconnected": 0 (the 23 without one are all "Send to
  Disconnected" rows, a separate path that records no claim event). The failed
  claim's NPI is not in the logs, so it could not be named; three leads were
  claimed by one user at 18:19:09, about a minute after the 18:17:54 failure.

### Database / System Result

Nothing changed in Supabase by the agent: read-only queries and one
session-local temporary function. sql/049 must be reviewed and pasted by hand.

### Safety Status

No destructive command, secret change or production mutation.

## 2026-10-19 — sql/049 applied

### Objective

Apply `sql/049_identity_keys_one_row.sql` to production at the user's explicit request.

### Actions Completed

- Verified the target first: project dmedesk-prospector (pcvyrkisvvtiteoiuplg),
  `public.identity_candidate_keys(jsonb)`, owner postgres, `prorows` = 1000.
- Ran `alter function public.identity_candidate_keys(jsonb) rows 1` (the file's
  only statement) through the Supabase connection.
- Checked afterwards: `prorows` = 1; still set-returning, stable, not security definer.
- Re-ran the same read-only test on 200 real candidates: `owned_group_npis` went
  from 12.0 s with a temp-file spill (966 blocks) to 4.1 s with no temp files, and
  ~16,900 to ~10,900 buffer reads (~7,800 of those belong to the test's own
  candidate query, not the function).

### Database / System Result

One planner estimate changed on one function. No function body, table or data
changed. To undo: `alter function public.identity_candidate_keys(jsonb) rows 1000;`

### Safety Status

No destructive command, secret change or other production mutation.

## 2026-10-22 — Same-owner lookup timeouts (index sql/054 written, not run)

### Objective

The App insights error list (28 days) showed 360 failures; 268 were
`GET /companies/same-owner` 500 "statement timeout" (6 people).

### Actions Completed

- Read `worker/src/repos/sameOwnerRepo.js`: it filters `npi_records` by
  `authorizedofficial_lastname` and `authorizedofficial_firstname`; no SQL file
  creates an index on those columns, so each Prospect-card open scans the table.
  The live index list could not be re-checked (the Supabase connection started
  refusing the agent's queries with a permission error).
- Added `sql/054_owner_name_index.sql` (one index). Not run.
- Other entries in the same list, not changed: `/search/insights` 503 x45 (the
  intentional "took too long" message), `/export/sheets` 500 x14 and
  `/export/google-sheet` 500 x13 (claim_leads timeouts; sql/049 should help),
  `/admin/match-reviews` 500 x14, `/companies/same-address` 500 x2,
  `/companies/product-mix` 502 x3 (CMS did not answer), and one Google Sheets
  "a sheet with the name 'Claimed - Selene myles' already exists" 502.

### Database / System Result

No change in Supabase. sql/054 must be reviewed and run by hand.

### Safety Status

No destructive command, secret change or production mutation.

## 2026-10-22 — Google Sheet "tab already exists" error

### Objective

An export to Google Sheets failed with 'A sheet with the name "Claimed - Selene
myles" already exists' (POST /export/google-sheet, 502).

### Actions Completed

- `worker/src/services/googleSheets.js` `ensureUserTab`: the tab lookup compared
  names exactly, but Google treats names that differ only in capitals as the same
  tab. A tab renamed by hand ("Selene Myles") was therefore missed and creating
  "Selene myles" failed. It now matches ignoring capitals and spaces at the ends,
  writes to the tab's real title, and if creation fails with "already exists"
  (two exports at the same moment) it looks again and uses the tab that is there.
  Both exporters use the returned title. Any other Google error still fails.
- Added `worker/test/googleSheets.test.js` (5 tests, Google API stubbed). All 379
  worker tests pass.

### Database / System Result

No Supabase or Google change was made by the agent. Worker change NOT deployed yet.

### Safety Status

No destructive command, secret change or production mutation.

## 2026-10-26 — App insights no longer shows "no errors" when it couldn't look

### Objective

The App insights page showed no errors although users were getting them, and its
numbers looked wrong.

### Actions Completed

- Found three ways the page could be wrong without saying so (could not check the
  live database: the Supabase connection no longer lists this project):
  1. `adminRepo.tryRows` turned any failed read (an 8 s statement timeout on a busy
     database, with ~12 sources read at once) into an empty list, and the page printed
     "No failed requests in this period" or zeros from it.
  2. Event rows were written with `.insert(row).then(() => {}, () => {})`, but the
     Supabase client returns a failure as `{ error }` instead of rejecting, so a
     write that timed out was dropped silently, mostly when the database was busiest.
  3. The events were read newest-first with offset paging, so events arriving during
     the read shifted the pages (duplicates and misses).
- `worker/src/repos/adminRepo.js` getInsights: failed reads are collected in
  `problems`; the event log reports `eventsStatus` ("ok", "not_installed" or "failed",
  one retry before failing); events are read in id order. `worker/src/lib/events.js`
  `saveEvent`: checks the result, retries once, logs if it still fails
  (`wrangler tail` shows "[events] could not save ..."); used by `worker/src/index.js`.
- `docs/insights.js`: a banner names any section that could not be loaded ("missing,
  not zero"); the event sections say "Couldn't load the event log just now" instead
  of "No failed requests" / "Not collecting yet". Cache versions: insights.js 12, style.css 108.
- Tests: `worker/test/insightsHealth.test.js` (7). Fixed a time bomb in
  `worker/test/reassign.test.js` ("the claimed lead carries its quiet days" used a
  fixed date but the code reads the real clock, so it failed from 2026-10-24).
  386 worker tests pass.

### Database / System Result

No Supabase change. Worker and frontend changes are NOT deployed yet. Events lost
before this change cannot be recovered.

### Safety Status

No destructive command, secret change or production mutation.

## 2026-10-26 — Insights: the real cause was Cloudflare's 50-request cap

### Objective

After the previous fix, the Insights page said it "couldn't load the event log". Find out why.

### Actions Completed

- Watched the live Worker log (`wrangler tail`) while the page refreshed: both
  `events` and `leads` failed with "Too many subrequests by single Worker invocation".
  The Worker is on the Cloudflare free plan (a Worker call may make 50 requests; the repo already notes
  this in `adminRepo.js`). The page reads ~12 tables 1,000 rows at a time, plus one empty
  request per table to find the end; at 90 days that passes 50, and 28 days is close to it and grows.
  It was not a database timeout.
- `worker/src/repos/adminRepo.js`: the insights reads ask for the exact total, so a table
  needs exactly as many requests as it has pages (no empty extra one: about 12 saved).
  A failed read caused by the cap is worded plainly ("reached Cloudflare's limit on requests per
  call ... choose a shorter period, or upgrade the Cloudflare plan").
- `worker/src/index.js`: the "what is connected" checks for the insights page (4 requests) are
  reused for 5 minutes.
- `docs/insights.js` (v13): the warning banner also shows the reason.
- Tests: 2 more in `worker/test/insightsHealth.test.js`; 388 pass.

### Database / System Result

No Supabase change. This reduces the page's requests; it does not remove the ceiling. As events and
leads grow, the longer periods will hit 50 again. Lasting fixes: the Workers Paid plan
(a much higher cap) or summing events and leads in SQL so the Worker reads a few rows.

### Safety Status

No destructive command, secret change or production mutation.

## 2026-10-27 — Errors fade after 5 days; suggestions can be marked done

### Objective

Insights errors older than five days should stop appearing, and admins should be able to mark suggestions done.

### Actions Completed

- Confirmed with the user's paste that the Insights page now loads real figures (1,104 failed requests listed,
  the previous fix for Cloudflare's 50-request cap worked).
- `worker/src/lib/insights.js`: the Errors list, its tab count and the "worth a look" line count only failed
  requests from the last 5 days (`ERROR_DAYS`); older ones are not listed. The pill and text in
  `docs/insights.js` follow.
- Suggestions: `sql/055_suggestion_done.sql` adds nullable `done_at` / `done_by` (NOT run).
  `worker/src/repos/suggestionsRepo.js` returns done / doneAt / doneBy and has `setSuggestionDone`;
  `POST /admin/suggestions/done` (admin only). Before sql/055 the list still loads (all open) and the button
  says which file to run. Insights and Home count only OPEN suggestions.
- Admin page (`docs/app.js`, `index.html`, `style.css`): open suggestions first, done ones dimmed with who and
  when, a "Mark done" / "Reopen" button on each row.
- Tests: `worker/test/suggestionsDone.test.js` (8 new); 396 worker tests pass.

### Database / System Result

No Supabase change by the agent. sql/055 must be reviewed and run by hand. Worker and docs changes are not deployed yet.

### Safety Status

No destructive command, secret change or production mutation.

## 2026-10-27 — Why claiming times out (diagnosis; script written, not run)

### Objective

Find why claiming gives a statement timeout (POST /export/sheets, POST /export/google-sheet).

### Actions Completed

- Read the claim path end to end (no live database access: the Supabase connection no longer lists this project).
  Findings, in order of weight:
  1. claim_leads step 3 (the "others" CTE, sql/010/011/014) calls identity_candidate_keys() once for EVERY active
     lead held by another rep, on every claim and every "Send to Sheet" check, however few leads are claimed. The cost
     grows with the whole team's claimed leads (about 2,300 on Oct 19; sql/038 adds group-mates, so it grows faster).
  2. Evidence it is the read step and not locks or writes: on Oct 14-15 the database statistics showed a real claim
     averaging 5.1 s (384 calls) and the dry run, which writes and locks nothing, averaging 5.6 s (257 calls); the
     Send-to-Sheet check (a dry run) fails as often as the claim (31 vs 33 in the error list).
  3. owned_group_npis (run on every search round) had a planner problem, fixed by sql/049; claims share the same
     helper function and should have gained a little.
  4. Not the cause: ensure_identity_membership (a few index lookups per lead); the group-mates call after a claim
     (a separate request whose errors are swallowed).
- Wrote sql/audit_claim_cost.sql (read-only): measures the current "others" step, a set-based equivalent with the
  same inputs and key functions, and checks that both return identical rows. No change to claim_leads is made until
  that check shows 0 differences and a real saving.

### Database / System Result

Nothing changed in Supabase. The script has not been run.

### Safety Status

No destructive command, secret change or production mutation. Claim and ownership rules are untouched.

## 2026-11-02 — Claim timeouts measured from the Worker log; guarded fix drafted (not run)

### Objective

Follow up the claim-timeout diagnosis with real numbers, and prepare the fix.

### Actions Completed

- The Worker log watcher started on 2026-10-26 kept running until 2026-10-29. Reading it: POST /export/sheets
  was called 50 times and 24 failed with "Failed to claim leads: canceling statement due to statement timeout"
  (48%; per day 6 of 14, 13 of 24, 5 of 12); POST /export/google-sheet, which runs the same claim_leads dry run,
  failed 6 of 9. On 2026-10-19 the claim failure rate was about 3%. This fits the diagnosis: claim_leads keys every
  other rep's active lead on every call, and the number of those leads has grown since sql/038 (group-mates)
  went in on 2026-10-21.
- Wrote `sql/057_claim_others_set_based.sql`: patches the live claim_leads in place so that step becomes one
  set-based pass with the same inputs and key functions. It reads the live definition, swaps exactly one fragment
  and re-creates the function; if the fragment is not found exactly once it stops and changes nothing. Checked
  offline against sql/014: the fragment is found once and the patched block reads as intended.
- DO NOT RUN until `sql/audit_claim_cost.sql` query 4 shows 0 and 0 differences and query 3 is clearly faster
  than query 2. The Supabase connection still does not list this project, so none of it has been run.
- Seen in the same log, not changed: `lead_intel.win_reason does not exist` on each insights load (sql/056 is
  not run yet); `/companies/product-mix` "CMS did not answer"; the `same-owner` timeouts (sql/054).

### Database / System Result

Nothing changed in Supabase.

### Safety Status

No destructive command, secret change or production mutation. Claim and ownership rules are untouched until sql/057 is run by hand.

### Update 2026-11-02 — audit results from the user's run of sql/audit_claim_cost.sql

- Query 1: real claim averaged 5,096 ms over 666 calls (max 7,975 ms) and 5,580 ms over another 86; the Send-to-Sheet
  dry run averaged 5,471 ms over 331 calls and 4,575 ms over 15. The max values sit at the 8 s limit.
- Query 2 (today's "others" step alone): 10,144 ms for 5,761 other-rep leads (it calls identity_candidate_keys once
  per lead, loops=5761). That is longer than the 8 s statement limit by itself, and about 2.5x the ~2,300 leads of 2026-10-19.
  This confirms the cause.
- Query 4 (equivalence): current_rows 5761, set_based_rows 5761, only_in_current 0, only_in_set_based 0.
  The set-based step produces exactly the same keys and rows on today's data.
- Query 3 (15 ms) is NOT a valid timing: with a bare count(*) Postgres skipped the join and the key functions.
  The script was corrected (sum of key lengths forces them to be computed); it must be re-run before sql/057.

- Corrected query 3 (set-based, keys forced): 4,641 ms for the same 5,761 leads, against 10,144 ms for the current
  method (about 2.2x faster). Same rows (query 4: 0 and 0). The remaining cost is the four identity_*_key functions
  themselves (regex passes and array building per lead, about 0.8 ms each on this database), so sql/057 halves the
  step but it still grows with the number of claimed leads. Durable option if claims still time out after sql/057:
  keep the four keys on each lead (set when it is claimed, backfilled once, refreshed after an NPPES refresh) so a
  claim reads them instead of recomputing.

- sql/057 failed when first run: syntax error at "E'      from public.leads l\n'" (adjacent E'' string pieces on
  separate lines are not allowed after the first; Postgres only joins plain ones). Nothing was applied: the error is
  raised before the DO block runs. Fixed by joining the pieces with ||. Verified with Postgres' own parser
  (libpg-query): the old form reproduces the user's exact error; the new string expressions, the "others" step before
  and after the patch, and the other statements in the block all parse. The PL/pgSQL body as a whole could not be
  parsed with that build, so the first real run is still the final test (it is one transaction and changes nothing if
  anything fails).

## 2026-12-04 — Meetings booked on the super admin Home page

**Objective:** Show meetings booked on the admin Home page (the Today tab for super admins), as requested by Caro.

**Actions Completed:**
- `docs/superhome.js`: new "Meetings booked" card (since Monday, UTC): booked this week, held this week, meetings
  still ahead (all dates), and up to six reps with their booked and upcoming counts, linking to Admin › Team activity.
- Built from the `admin/team-activity?weeks=1` answer the Home page already fetched for the goals card, so there is no
  new request and no Worker change. If that request fails, the card is hidden, as the goals card already is.
- Checked: `node --check docs/superhome.js` passes. Not deployed; no browser check yet.

**Database / System Result:** None. Frontend only; reads existing data.

**Safety Status:** Read-only display. No schema, data, Worker or secret changes. Needs a deploy of `docs/` and a
manual check on the Home tab while signed in as a super admin.

## 2026-12-07 — Meetings booked shown in Insights and the Home KPI strip

**Objective:** Make meetings booked as visible as meetings held, at Caro's request.

**Actions Completed:**
- `docs/insights.js`: Overview KPI strip gains "Meetings booked" (the funnel's booked stage, with its share of
  claimed leads, counted the same way as the existing "Meetings held" KPI). The specialty, state and rep conversion
  breakdowns on the Pipeline tab gain a "Meeting booked" step between "Called" and "Meeting held".
- `docs/style.css`: those breakdowns now have four columns (two on screens narrower than 560px).
- `docs/superhome.js`: Home KPI strip gains "Meetings booked" this week, from the team-activity answer Home already
  loads (hidden if that request fails). Follows the Meetings booked card from 2026-12-04.
- Checked: `node --check` passes on both JS files. Not deployed; no browser check yet.

**Database / System Result:** None. Frontend only; the Worker already sent these numbers.

**Safety Status:** Read-only display. No schema, data, Worker or secret changes. Needs a deploy of `docs/` and a
manual check of Insights (Overview and Pipeline) and Home as a super admin.

## 2026-12-07 — Insights meetings follow the "Last N days" picker

**Objective:** The Meetings booked and Meetings held figures on the Insights overview counted all time; make them
follow the page's "Last N days" picker, at Caro's request.

**Actions Completed:**
- `worker/src/lib/insights.js`: `buildInsights` returns `meetings: { booked, held }` for the chosen days, counted the
  way Admin › Team activity counts them: a "Meeting booked/held" call-log line by a team member on its date, or else,
  for a lead whose status says so, once for its owner on the day the status was set. Super admin and integration
  accounts are left out, as in every other team number.
- `worker/src/repos/adminRepo.js`: the Insights leads query also reads `status_updated_at` (an existing column).
- `docs/insights.js`: both figures show the chosen days, with the all-time count underneath. Until the new Worker is
  deployed, the page falls back to the old all-time figures.
- `worker/test/insights.test.js`: new test for the window, the status fallback and leaving the super admin out.
- Checked: full Worker test suite passes (451 tests); `node --check docs/insights.js` passes.

**Database / System Result:** No schema change. One more existing column is read.

**Safety Status:** Read-only. Worker deployed 2026-12-07 at Caro's request (`wrangler deploy` from `02c0932`,
version b3cef9c7; `/health` answers 200). Still needs a manual check of Insights › Overview with different
"Last N days" choices.
