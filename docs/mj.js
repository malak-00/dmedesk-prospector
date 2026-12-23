/* Michael Jackson day: a harmless prank for 23 December only, by each person's own clock (after swamp week).
   Nothing happens before 3:30 PM Cairo time. From then the shift runs as a setlist: a new song takes over every 35
   minutes, oldest first, and Caro says which one is "now playing". A pop-up comes every 2 to 3 minutes: the song's
   meme (Caro's pictures; a song without one borrows one from its album) with him dancing beside it in that song's
   outfit (the four poses from the song's picture, one per beat), and in Remember the Time the pharaoh Caro dancing
   too. No two pop-ups are quite alike: each song has its own colours, and each pop-up arrives its own way (drops,
   slides, spins, glitches...), sometimes with a sticker, with a short sound of the song's kind and a "hee hee"
   whenever one of his memes shows (made by the browser, except the "hee hee", which is Caro's recording in
   docs/mj/hehee.mp3). Now and then it's three backing dancers instead, or a meme of its own ("hee hee", the front
   camera, the backrooms, the team picture), his record spinning in place of a meme, or a dress-code check (tick his
   glove, fedora, aviators, armband, belt, loafers and mic). On each computer the first pop-ups are the team picture,
   Ben's birthday cake (he moonwalks past and blows the candles out) and Kaity's leaving card (it's her last day), and
   Caro says happy birthday and thank you in her bubble once; the cake and the card come back now and then. Some
   pop-ups moonwalk away when they're closed, or drop the mic; a closed one sometimes comes back as a zombie (often in
   Thriller); and now and then it's a dance-off between two of him. Until midnight the team picture on Home and Today
   is the MJ team picture. Every minute or two there may be an extra: him dropping in to dance for a few seconds,
   sequin rain, peekaboo (the backrooms guy peeks in from an edge
   of the screen), his Smooth Criminal cut-out rising from the bottom of the screen to lean 45 degrees (every minute
   or so during Smooth Criminal), a disco break (a disco ball drops, lights spin round the app and a disco tune
   plays), his white fedora flying across the screen, the Billie Jean floor, one glove mode (the mouse wears his
   sequined glove for 45 seconds), a spotlight that follows the mouse, his loafers moonwalking along the bottom of
   the screen, or his aviators dropping in. "Light it up" on a Billie Jean pop-up lights the floor for half a minute. And each song has one gag of
   its own, once:
   - Don't Stop 'Til You Get Enough: the disco ball comes down, and a pop-up that dances harder with every click
     leaves after ten. (Its pop-ups have a little disco ball too.)
   - Billie Jean: for a minute, the floor lights up wherever the mouse goes.
   - Wanna Be Startin' Somethin': a progress bar starts something and never says what.
   - Thriller: night falls on the app for a few seconds (purple sky, full moon, bats) and the buttons shuffle in step.
   - Bad: a "Certified Bad" award made out to the agent by name ("You know I am bad."), with the certificate to
     download.
   - Man in the Mirror: the app flips like a mirror for three seconds.
   - Smooth Criminal: a scan for smooth criminals finds one (you); Quarantine puts a fedora by your name for the day.
   - Black or White: the app goes black and white for ten seconds and a pop-up's picture morphs from face to face.
   - Remember the Time: for a minute the app turns gold, sand trickles down the sides and the headings turn into
     hieroglyphs, and the pharaoh (Caro, in her pharaoh picture) says hello. Caro is the pharaoh, on her button and in
     her speech bubbles, all through Remember the Time, and dances beside him in its act at the concert.
   Finale at 8:50 PM Cairo time: a concert that takes over the screen (a night-sky arena with a stage, an LED wall,
   two side screens showing the act's memes, lights on a truss and a crowd with phones and glow sticks in front).
   Curtains open on four acts (Thriller, Billie Jean, Black or White, Remember the Time), each with him dancing centre
   stage in that song's outfit, and an encore (Heal the World: the whole cast dances, snow and a holiday thank-you),
   each to an original tune played by the browser (no song file, and none of his recordings or melodies). Then two
   dedications: Happy birthday, Ben (a cake on stage, balloons, the Happy Birthday tune) and Thank you, Kaity (her
   last day; each of them on stage, in Caro's pictures). Then he and Caro take a bow with six of the team, to
   applause, the credits roll, the curtains close and a ticket with the agent's name (gate F5, a
   seat of their own, a barcode, a stub to tear off) comes to download, and the team picture. After the finale it
   stops on that computer.
   Nothing appears while call mode is open, while the tab is hidden or before sign-in; pop-ups and gags also wait
   while someone is typing and for 5 minutes after a phone number is clicked (dialing), and an effect still running
   when call mode opens stops at once. Escape closes and stops it all. Nothing is sent anywhere: this device keeps the
   on/off switch, which gags it has had, the fedora and "finale seen". Sounds don't play within 10 minutes of a phone
   number being clicked.
   The switch in Caro's panel ("MJ memes", rendered by buddy.js from window.dmeSwamp) is swamp week's switch, so
   whoever turned the swamp off stays off.
   To try something, add ?mj= to the address (works from 22 December): a song's id for its gag (dontstop,
   billiejean, startin, thriller, bad, mirror, smooth, bw, rtt), or pop, pop-<id>, trio, meme, hehe, nohehe, camera,
   backrooms, team, peek, lean, disco, hat, floor, glove, spot, shoes, shades, micdrop, vinyl, outfit, birthday,
   kaity, shout, cameo, sequins, zombie, danceoff, heehee, heal, ben (the finale from the dedications), bow,
   credits, ticket, music, finale. (swamp.js
   stays out of the way of these previews.)
   From 24 December it does nothing. When convenient, delete this file, its <script> line in index.html and docs/mj/.
   Loaded after app.js, buddy.js and swamp.js; uses getSession(), showToast() and window.dmeBuddy.say(). */
(function () {
  "use strict";

  const DAY_FROM = new Date(2026, 11, 23).getTime(); // the start of 23 December, local time
  const DAY_ENDS = new Date(2026, 11, 24).getTime();
  const PREVIEW_FROM = new Date(2026, 11, 22).getTime(); // ?mj= previews work the evening before too
  // The day by Cairo's calendar, whatever time zone the computer is set to (by the computer's own date if it can't tell).
  const cairoDate = () => {
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now())); } catch { return ""; }
  };
  const live = () => { const d = cairoDate(); return d ? d === "2026-12-23" : Date.now() >= DAY_FROM && Date.now() < DAY_ENDS; };
  const ask = new URLSearchParams(window.location.search).get("mj");
  if (!live() && ask !== "status" && !(ask && Date.now() >= PREVIEW_FROM && Date.now() < DAY_ENDS)) return;

  // The four poses on each song's picture (docs/mj/<song>.webp, 1344 x 756, see-through), left to right: each pose's
  // outline as x,y pairs in the picture's pixels, cut around a neighbour's hand or foot where they reach over.
  const SHEET = { w: 1344, h: 756 };
  const POSES = {
    dontstop: [
      [346,174,346,678,92,678,92,174],
      [686,154,686,672,348,672,348,154],
      [964,152,964,332,962,332,962,344,960,344,960,348,962,348,962,352,958,352,958,356,956,356,956,360,952,360,952,
       364,950,364,950,376,952,376,952,380,954,380,954,384,956,384,956,388,960,388,960,392,964,392,964,680,700,680,
       700,152],
      [1316,142,1316,668,950,668,950,666,960,666,960,662,964,662,964,650,960,650,960,646,956,646,956,642,950,642,950,
       142],
    ],
    billiejean: [
      [316,178,316,678,90,678,90,178],
      [668,160,668,672,380,672,380,160],
      [934,158,934,678,714,678,714,158],
      [1286,150,1286,670,1014,670,1014,150],
    ],
    startin: [
      [346,178,346,678,92,678,92,178],
      [652,162,652,674,356,674,356,162],
      [974,154,974,158,972,158,972,170,974,170,974,174,978,174,978,178,980,178,980,182,984,182,984,186,986,186,986,
       680,676,680,676,154],
      [1316,88,1316,668,944,668,944,664,964,664,964,652,962,652,962,648,958,648,958,644,952,644,952,640,946,640,946,
       632,944,632,944,512,946,512,946,488,944,488,944,336,946,336,946,332,958,332,958,328,962,328,962,316,974,316,
       974,312,982,312,982,304,984,304,984,292,986,292,986,288,984,288,984,284,982,284,982,280,978,280,978,276,944,
       276,944,88],
    ],
    thriller: [
      [346,176,346,678,58,678,58,176],
      [672,162,672,672,348,672,348,162],
      [972,166,972,682,710,682,710,166],
      [1316,144,1316,668,990,668,990,144],
    ],
    bad: [
      [348,176,348,678,56,678,56,176],
      [696,162,696,210,670,210,670,214,668,214,668,222,672,222,672,226,684,226,684,238,686,238,686,246,690,246,690,
       254,696,254,696,672,348,672,348,162],
      [964,154,964,338,962,338,962,342,960,342,960,350,956,350,956,358,954,358,954,362,952,362,952,366,950,366,950,
       370,948,370,948,374,950,374,950,378,952,378,952,382,958,382,958,386,962,386,962,390,964,390,964,680,668,680,
       668,394,672,394,672,390,678,390,678,386,684,386,684,382,696,382,696,370,694,370,694,366,692,366,692,362,690,
       362,690,358,684,358,684,354,680,354,680,350,668,350,668,154],
      [1316,146,1316,668,948,668,948,666,962,666,962,662,964,662,964,650,960,650,960,646,956,646,956,642,950,642,950,
       638,948,638,948,146],
    ],
    mirror: [
      [348,196,348,678,66,678,66,196],
      [678,162,678,166,684,166,684,174,682,174,682,182,684,182,684,186,686,186,686,190,690,190,690,194,692,194,692,
       206,694,206,694,210,696,210,696,672,348,672,348,162],
      [964,108,964,680,654,680,654,392,682,392,682,388,684,388,684,384,696,384,696,372,694,372,694,364,692,364,692,
       360,688,360,688,356,684,356,684,352,668,352,668,348,654,348,654,108],
      [1264,140,1264,682,970,682,970,140],
    ],
    smooth: [
      [346,168,346,678,82,678,82,168],
      [640,156,640,680,348,680,348,156],
      [964,146,964,334,962,334,962,338,960,338,960,342,958,342,958,350,960,350,960,354,956,354,956,358,954,358,954,
       362,952,362,952,366,948,366,948,374,950,374,950,378,952,378,952,382,954,382,954,386,958,386,958,390,956,390,
       956,398,954,398,954,406,964,406,964,680,666,680,666,146],
      [1316,138,1316,668,948,668,948,666,960,666,960,662,964,662,964,650,960,650,960,646,954,646,954,642,948,642,948,
       138],
    ],
    bw: [
      [366,158,366,318,364,318,364,322,360,322,360,334,356,334,356,338,354,338,354,342,350,342,350,346,348,346,348,
       362,350,362,350,366,354,366,354,370,360,370,360,374,366,374,366,678,72,678,72,158],
      [700,166,700,210,642,210,642,214,640,214,640,222,642,222,642,226,644,226,644,230,608,230,608,238,604,238,604,
       246,608,246,608,250,612,250,612,254,618,254,618,258,624,258,624,262,660,262,660,266,664,266,664,270,676,270,
       676,274,682,274,682,278,690,278,690,282,700,282,700,672,364,672,364,670,366,670,366,662,364,662,364,654,358,
       654,358,650,354,650,354,646,352,646,352,642,348,642,348,166],
      [1052,156,1052,300,1030,300,1030,304,1024,304,1024,308,1020,308,1020,312,1018,312,1018,316,1016,316,1016,320,
       1014,320,1014,324,1010,324,1010,328,1004,328,1004,332,1002,332,1002,336,1000,336,1000,340,998,340,998,344,996,
       344,996,364,1042,364,1042,368,1040,368,1040,376,1038,376,1038,380,1036,380,1036,392,1034,392,1034,396,1032,396,
       1032,400,1030,400,1030,404,1028,404,1028,408,1026,408,1026,416,1028,416,1028,420,1030,420,1030,424,1036,424,
       1036,428,1042,428,1042,432,1052,432,1052,680,604,680,604,396,678,396,678,392,690,392,690,388,694,388,694,380,
       692,380,692,376,700,376,700,368,696,368,696,364,692,364,692,360,688,360,688,356,680,356,680,352,682,352,682,
       340,640,340,640,336,632,336,632,332,628,332,628,328,616,328,616,324,610,324,610,320,604,320,604,156],
      [1260,142,1260,678,996,678,996,266,998,266,998,262,1000,262,1000,258,1028,258,1028,254,1040,254,1040,250,1044,
       250,1044,246,1046,246,1046,242,1050,242,1050,238,1052,238,1052,234,1050,234,1050,230,1044,230,1044,226,1012,
       226,1012,222,1014,222,1014,214,1012,214,1012,210,996,210,996,142],
    ],
    rtt: [
      [388,178,388,678,26,678,26,178],
      [688,162,688,290,686,290,686,310,684,310,684,338,682,338,682,346,674,346,674,350,666,350,666,354,654,354,654,
       358,646,358,646,362,642,362,642,370,648,370,648,374,680,374,680,382,688,382,688,678,412,678,412,162],
      [1018,154,1018,162,1016,162,1016,166,1012,166,1012,170,1008,170,1008,174,1004,174,1004,178,1000,178,1000,182,
       996,182,996,186,994,186,994,190,992,190,992,194,988,194,988,206,992,206,992,210,994,210,994,214,1000,214,1000,
       218,1004,218,1004,222,1008,222,1008,226,1012,226,1012,230,1018,230,1018,674,642,674,642,298,644,298,644,294,
       646,294,646,290,642,290,642,234,646,234,646,230,652,230,652,226,662,226,662,222,678,222,678,218,686,218,686,
       214,688,214,688,210,686,210,686,206,642,206,642,154],
      [1310,118,1310,670,988,670,988,374,1006,374,1006,370,1018,370,1018,362,1014,362,1014,358,1008,358,1008,354,996,
       354,996,350,988,350,988,118],
    ],
  };
  // Memes that pop up now and then on their own, whatever is playing. The first gets a speech bubble; "No hee hee" is
  // not an accepted answer; "Retake" on the front camera only makes it worse.
  const MEMES = [
    { id: "hehe", src: "mj/hee-hee.jpg", title: "hee_hee.exe", text: "Unexpected hee hee detected on this computer.", bubble: "Hee hee!", buttons: ["Hee hee", "OK"] },
    { id: "nohehe", src: "mj/no-hee-hee.jpg", title: "no_hee_hee.exe", text: "He's waiting for an answer.", buttons: ["Hee hee!", "No hee hee"] },
    { id: "camera", src: "mj/meme-camera.jpg", title: "front_camera.exe", text: "Front camera opened by accident.", buttons: ["Retake", "Delete photo"] },
    { id: "backrooms", src: "mj/meme-backrooms.jpg", title: "found_footage.mp4", text: "You noclipped into the backrooms. He was already here, dancing.", buttons: ["Noclip out", "Dance with him"] },
    { id: "team", src: "mj/team.jpg", title: "ggo_team.jpg", text: "The GGO team, dressed for tonight. The concert starts at 8:50 PM.", buttons: ["Download the picture", "Hee hee"] },
  ];
  // The songs' memes (Caro's pictures), shown in their pop-ups with him dancing beside them. A song without its own
  // borrows from the songs on the same album (Off the Wall has none: Don't Stop's pop-ups have a disco ball instead).
  const SONG_MEMES = {
    billiejean: ["mj/meme-billiejean.jpg"],
    startin: ["mj/meme-startin.jpg"], // "You want to start something, don't you?"
    mirror: ["mj/meme-mirror.jpg"], // him, inside a gold mirror
    thriller: ["mj/meme-thriller.jpg", "mj/meme-thriller-eyes.jpg"],
    bad: ["mj/meme-bad.jpg"],
    rtt: ["mj/meme-heeheegypt.jpg"],
  };
  const CARO_PHARAOH = "mj/caro-pharaoh.webp"; // Caro as the pharaoh, for Remember the Time
  const TEAM_PIC = "mj/team.jpg"; // the team in their Michael Jackson outfits, at the end of the finale, with a link to download it
  // Pictures cut from Caro's sheets, [width, height] each, feet on the same line: the pharaoh Caro's six dance poses,
  // and him and Caro (in her everyday clothes) bowing: arms open, hand on heart, a deeper bow, standing again.
  const frames = (name, sizes) => sizes.map(([w, h], i) => ({ src: `mj/${name}-${i + 1}.webp`, w, h }));
  const CARO_DANCE = frames("caro-dance", [[237, 359], [216, 355], [226, 360], [236, 353], [236, 314], [231, 355]]);
  const MJ_BOW = frames("mj-bow", [[217, 420], [207, 381], [201, 356], [147, 403]]);
  const CARO_BOW = frames("caro-bow", [[194, 420], [172, 378], [164, 346], [139, 401]]);
  // Six of the team bowing (Caro's pictures, the same four poses): they bow with him and Caro at the end, and Ben and
  // Kaity are on stage for their dedications.
  const TEAM_BOW = Object.fromEntries([
    ["hijab", [[175, 340], [168, 308], [163, 287], [120, 326]]],
    ["curly", [[174, 340], [166, 310], [160, 289], [117, 327]]],
    ["kaity", [[174, 340], [167, 307], [165, 286], [120, 327]]],
    ["cap", [[175, 340], [167, 307], [161, 287], [118, 326]]],
    ["ben", [[170, 340], [162, 303], [157, 283], [120, 324]]],
    ["blue", [[174, 340], [168, 309], [159, 290], [129, 326]]],
  ].map(([id, sizes]) => [id, frames("bow-" + id, sizes)]));
  const BOW_ROW = ["hijab", "curly", "kaity", "mj", "caro", "ben", "cap", "blue"]; // left to right
  // The six of them dancing in their Michael Jackson outfits (Caro's pictures, four poses each): two beside him in
  // each of the first three acts.
  const TEAM_DANCE = Object.fromEntries([
    ["blue", [[160, 340], [151, 308], [137, 290], [167, 325]]],
    ["hijab", [[155, 310], [119, 308], [232, 300], [132, 340]]],
    ["curly", [[147, 340], [151, 315], [186, 314], [133, 327]]],
    ["cap", [[133, 340], [137, 325], [151, 335], [214, 339]]],
    ["kaity", [[152, 310], [118, 340], [127, 309], [191, 309]]],
    ["ben", [[146, 339], [156, 340], [178, 337], [171, 338]]],
  ].map(([id, sizes]) => [id, frames("dance-" + id, sizes)]));
  const ACT_TEAM = { thriller: ["curly", "ben"], billiejean: ["hijab", "cap"], bw: ["blue", "kaity"] }; // his left, his right
  // Ben and Kaity on their own for their dedications (Caro's pictures): Ben with his crown and the cake, blowing out
  // the candles, cheering, dancing; Kaity waving, hugging her card, blowing a kiss, walking off with her suitcase.
  const STAGE = {
    ben: frames("stage-ben", [[149, 340], [143, 327], [192, 338], [151, 331]]),
    kaity: frames("stage-kaity", [[163, 340], [133, 307], [167, 303], [202, 319]]),
  };
  const STAGE_ORDER = { ben: [0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3], kaity: [0, 0, 1, 1, 2, 2, 3, 3] }; // a second each
  // Ben's 22 cake (Caro's picture): mj/cake.webp unlit, mj/cake-flames.webp just its six flames; each flame's box in %
  // of the picture (x0, y0, x1, y1), left to right.
  const CAKE_FLAMES = [[13.4, 17.83, 21.21, 26.17], [21.5, 12.64, 29.16, 22.63], [35.79, 0, 45.21, 12.39], [55.08, 0, 64.65, 12.39],
    [71.13, 12.39, 78.65, 22.5], [79.09, 17.7, 86.89, 26.17]];
  const BOW_ORDER = [0, 0, 1, 2, 2, 2, 1, 3, 3, 0, 0];
  const PEEK_GUY = { src: "mj/backrooms-guy.webp", w: 189, h: 329 }; // cut out of the backrooms meme
  const FEDORA_PIC = "mj/fedora.webp"; // his white fedora
  const GLOVE_PIC = "mj/glove-cursor.png"; // his sequined glove, 40 x 39, pointing (fingertip at 12, 0)
  // Caro's other pictures of his things (cut out of their backgrounds; the spotlight keeps its black and is shown
  // with mix-blend-mode: screen).
  const ITEM = {
    mic: "mj/mic.webp", loafers: "mj/loafers.webp", shades: "mj/shades.webp", armband: "mj/armband.webp", belt: "mj/belt.webp",
    spotlight: "mj/spotlight.webp", vinyl: "mj/vinyl.webp", glove: "mj/glove.webp",
  };
  const HEE_MP3 = "mj/hehee.mp3"; // the hee hee Caro gave us, played a little quieter than recorded
  const HEE_VOLUME = 0.55;

  // The setlist, oldest first. from: when the song takes over, in minutes after midnight, Cairo time.
  const SONGS = [
    {
      id: "dontstop", title: "Don't Stop 'Til You Get Enough", album: "Off the Wall", year: 1979, from: 15 * 60 + 30, art: "disco", bpm: 119,
      tease: "Expect a little disco.",
      titles: ["dont_stop.exe", "off_the_wall.sys", "disco_mode.exe"],
      lines: ["This pop-up will keep dancing until it has had enough.", "Disco mode is on. It was always on.", "Your mouse has been asked to dance. It said yes."],
      buttons: [["Keep dancing", "OK"], ["Boogie", "Fine"]],
    },
    {
      id: "billiejean", title: "Billie Jean", album: "Thriller", year: 1982, from: 16 * 60 + 5, art: "glove", bpm: 117,
      tease: "Watch your step today.",
      titles: ["billie_jean.exe", "sidewalk.dll", "one_glove.sys"],
      lines: ["One sequined glove detected on this PC. Just the one.", "Every tile you step on today may light up. Watch your step.", "Spotlight driver installed. Your cursor is famous now."],
      buttons: [["Light it up", "OK"], ["Sparkle", "Fine"]],
    },
    {
      id: "startin", title: "Wanna Be Startin' Somethin'", album: "Thriller", year: 1982, from: 16 * 60 + 40, art: "star", bpm: 122,
      tease: "Something is about to start.",
      titles: ["startin_somethin.exe", "start.bat"],
      lines: ["Something is about to start. Nobody has said what.", "Please wait while we start something.", "Something has started somewhere. Stay calm."],
      buttons: [["Start it", "OK"], ["Start something else", "Fine"]],
    },
    {
      id: "thriller", title: "Thriller", album: "Thriller", year: 1982, from: 17 * 60 + 15, art: "moon", bpm: 118,
      tease: "It might get dark in here.",
      titles: ["thriller.exe", "midnight.sys", "red_jacket.dll"],
      lines: ["A red jacket has been installed. It has a lot of zips.", "The zombies would like a word about your leads.", "Night mode has been switched on. Nobody asked."],
      buttons: [["Run", "Dance with them"], ["Hide", "OK"]],
    },
    {
      id: "bad", title: "Bad", album: "Bad", year: 1987, from: 17 * 60 + 50, art: "fedora", bpm: 114,
      tease: "Someone here is about to be certified.",
      titles: ["bad.exe", "buckles.sys"],
      lines: ["You know I am bad.", "Too many buckles. This PC can't handle the outfit.", "Bad level: maximum. Please stay this bad.", "Warning: this pop-up is Bad. You know I am bad."],
      buttons: [["Very bad", "OK"], ["Badder", "Fine"]],
    },
    {
      id: "mirror", title: "Man in the Mirror", album: "Bad", year: 1987, from: 18 * 60 + 25, art: "mirror", bpm: 100,
      tease: "Someone in here is looking good. Check the screen.",
      titles: ["man_in_the_mirror.exe", "mirror.dll"],
      lines: ["Reflection error: the mirror looked back.", "Looking good. The mirror agrees.", "Mirror update installed: left is now right. Probably."],
      buttons: [["Wave at it", "OK"], ["Wink", "Fine"]],
    },
    {
      id: "smooth", title: "Smooth Criminal", album: "Bad", year: 1987, from: 19 * 60, art: "fedora", bpm: 118,
      tease: "Security is scanning for smooth criminals.",
      titles: ["smooth_criminal.exe", "white_suit.sys"],
      lines: ["Smoothness at critical levels. Leaning at 45 degrees.", "A very smooth criminal was seen near your leads.", "Your shoes are too shiny. Please calm them down."],
      buttons: [["Lean", "OK"], ["Lean further", "Fine"]],
    },
    {
      id: "bw", title: "Black or White", album: "Dangerous", year: 1991, from: 19 * 60 + 35, art: "half", bpm: 115,
      tease: "Colours may vary.",
      titles: ["black_or_white.exe", "morph.exe", "colour_driver.sys"],
      lines: ["Colour driver unplugged. Back in a moment.", "Morphing in progress. Faces may vary.", "This pop-up comes in two colours."],
      buttons: [["Black", "White"], ["Morph", "OK"]],
    },
    {
      id: "rtt", title: "Remember the Time", album: "Dangerous", year: 1991, from: 20 * 60 + 10, art: "pyramid", bpm: 108,
      tease: "Welcome to Egypt. Oh wait, you're already here. And I'm the pharaoh for this one.",
      titles: ["remember_the_time.exe", "pharaoh.sys", "palace.dll"],
      lines: ["Welcome to the palace. Please wipe your sandals.", "The pharaoh would like a demo. Today.", "Sand detected in your keyboard. Very Cairo."],
      buttons: [["I remember", "OK"], ["Bow to the pharaoh", "Fine"]],
    },
  ];
  const ENCORE = {
    id: "heal", title: "Heal the World", album: "Dangerous", year: 1991, art: "globe", bpm: 76,
    titles: ["heal_the_world.exe"], lines: [], buttons: [["Happy holidays!"]],
  };
  const SONG = Object.fromEntries([...SONGS, ENCORE].map((s) => [s.id, s]));

  // Little drawings, used until a song has pictures (and for the fedora and the headdress).
  const ART = {
    disco: '<svg viewBox="0 0 100 110" aria-hidden="true"><path d="M50 0v16" stroke="#aaa" stroke-width="2"/>' +
      '<circle cx="50" cy="60" r="44" fill="#a9adba"/><circle cx="38" cy="46" r="30" fill="#d9dce6" opacity=".7"/>' +
      '<path d="M8 40h84M6 52h88M6 64h88M8 76h84M14 88h72M28 18v84M40 16v88M52 16v88M64 16v88M76 20v80" stroke="#5a5e6b" stroke-width="1.2" fill="none"/>' +
      '<path d="M82 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff"/></svg>',
    glove: '<svg viewBox="0 0 100 110" aria-hidden="true"><path d="M30 104V62c-2-24 2-34 8-34s6 10 6 22V22c0-8 3-11 7-11s7 3 7 11v26V16c0-8 3-11 7-11s7 3 7 11v34V26c0-7 3-10 7-10s7 3 7 10v40c0 22-8 34-18 38z" fill="#fff" stroke="#c9c9d1" stroke-width="2"/>' +
      '<path d="M28 96h46v14H28z" fill="#e8e8f0"/><g fill="#c9c9d1"><circle cx="50" cy="70" r="2"/><circle cx="60" cy="62" r="2"/><circle cx="42" cy="80" r="2"/><circle cx="64" cy="84" r="2"/><circle cx="56" cy="44" r="2"/></g>' +
      '<path d="M84 10l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#f5d76e"/></svg>',
    star: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6l12 32h34L68 58l10 34-28-20-28 20 10-34L4 38h34z" fill="#d4af37"/>' +
      '<text x="50" y="66" font-size="30" text-anchor="middle" font-family="Georgia,serif" fill="#0b0b0d">?</text></svg>',
    moon: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="54" cy="52" r="36" fill="#f4e7b2"/><circle cx="44" cy="42" r="7" fill="#e2d08f"/>' +
      '<circle cx="66" cy="64" r="5" fill="#e2d08f"/><circle cx="64" cy="36" r="3" fill="#e2d08f"/>' +
      '<path d="M8 22q7-7 12 0q2-5 4 0q5-7 12 0q-7 0-9 7q-2-4-5 0q-3-7-14-7z" fill="#3a2350"/></svg>',
    fedora: '<svg viewBox="0 0 100 70" aria-hidden="true"><path d="M6 52c16 12 72 12 88 0 4-3 0-8-5-6-20 8-58 8-78 0-5-2-9 3-5 6z" fill="#111"/>' +
      '<path d="M22 50c-3-16 3-32 12-38 6-3 10 2 16 0 6 2 10-3 16 0 9 6 15 22 12 38-18 5-38 5-56 0z" fill="#1d1d1d"/>' +
      '<path d="M22 40c18 5 38 5 56 0v10c-18 5-38 5-56 0z" fill="#f4f1ea"/></svg>',
    mirror: '<svg viewBox="0 0 100 110" aria-hidden="true"><ellipse cx="50" cy="50" rx="32" ry="42" fill="#bfe3f2" stroke="#d4af37" stroke-width="6"/>' +
      '<path d="M32 30q6-12 18-12" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M50 92v14M38 106h24" stroke="#d4af37" stroke-width="6"/></svg>',
    half: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="#fff"/><path d="M50 8a42 42 0 0 0 0 84z" fill="#000"/>' +
      '<circle cx="50" cy="50" r="42" fill="none" stroke="#d4af37" stroke-width="3"/></svg>',
    pyramid: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="76" cy="24" r="12" fill="#f5c542"/><path d="M6 90L40 36l34 54z" fill="#d9a441"/>' +
      '<path d="M40 36l34 54H56z" fill="#b5822b"/><path d="M50 90l22-32 22 32z" fill="#e3b45a"/><path d="M0 90h100v10H0z" fill="#c99a4a"/></svg>',
    globe: '<svg viewBox="0 0 100 110" aria-hidden="true"><circle cx="50" cy="50" r="38" fill="#3d8fd6"/>' +
      '<path d="M30 26q12 6 6 16-8 4-4 14 6 4 2 12-10-6-14-20 0-14 10-22zM58 18q10 2 16 12-6 6-14 2-6 6 0 14 10 0 10 12-8 10-16 8 4-10-4-16-8-6-2-18 2-8 10-4z" fill="#4caf50"/>' +
      '<path d="M50 108C30 94 22 84 30 76c6-6 16-2 20 4 4-6 14-10 20-4 8 8 0 18-20 32z" fill="#e5414f"/></svg>',
  };
  // A small black fedora with a white band, for the name of whoever gets "quarantined".
  const FEDORA_SMALL = '<svg viewBox="0 0 40 24" width="100%" height="100%" aria-hidden="true"><path d="M2 18c6 4 30 4 36 0 2-1 0-3-2-2-8 3-24 3-32 0-2-1-4 1-2 2z" fill="#111"/>' +
    '<path d="M9 17c-1-6 1-12 5-14 2-1 4 1 6 0 2 1 4-1 6 0 4 2 6 8 5 14-7 2-15 2-22 0z" fill="#1d1d1d"/><path d="M9 13c7 2 15 2 22 0v4c-7 2-15 2-22 0z" fill="#f4f1ea"/></svg>';
  const BAT = '<svg viewBox="0 0 44 20" width="100%" height="100%" aria-hidden="true"><path d="M0 6q8-6 14 2q4-6 8-2q4-4 8 2q6-8 14-2q-8 0-10 8q-4-4-6 0q-3-5-6-2q-3-3-6 2q-2-4-6 0q-2-8-10-8z" fill="#1a1022"/></svg>';
  // One glove mode: the mouse pointer as his white sequined glove, pointing (the tip of the finger is the hot spot).
  const GLOVE_SVG = "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'>" +
    "<path d='M8 17V4.6a2.4 2.4 0 0 1 4.8 0V13a2.2 2.2 0 0 1 4.4 0v1a2.2 2.2 0 0 1 4.4 0v1.2a2.1 2.1 0 0 1 4.2 0V22c0 3.6-2.6 6-6.2 6h-3.4c-2.2 0-3.8-.9-5-2.6L5.2 20.6a2 2 0 0 1 3-2.6z' fill='#fff' stroke='#4a4a55' stroke-width='1.3' stroke-linejoin='round'/>" +
    "<path d='M11 27.2h10.6V31H11z' fill='#e9e9f2' stroke='#4a4a55' stroke-width='1.1'/>" +
    "<g fill='#b9bfcc'><circle cx='10.4' cy='8' r='.8'/><circle cx='15' cy='19' r='.8'/><circle cx='19' cy='22.5' r='.8'/><circle cx='22.5' cy='18.5' r='.8'/><circle cx='12' cy='22' r='.8'/></g></svg>";
  // Caro's glove picture first; the drawing if that can't be used.
  const GLOVE_CURSOR = `url("${GLOVE_PIC}") 12 0, url("data:image/svg+xml,${encodeURIComponent(GLOVE_SVG)}") 10 2, auto`;
  const SPARKLE_COLOURS = ["#fff4c2", "#ffc2ec", "#bfeaff", "#d9ffc7", "#ffffff", "#f5d76e"];
  // Remember the Time: each letter becomes a hieroglyph (the uniliteral signs, roughly by sound).
  const GLYPHS = {
    a: 0x1313F, b: 0x130C0, c: 0x133A1, d: 0x130A7, e: 0x131CB, f: 0x13191, g: 0x133BC, h: 0x13254, i: 0x131CB,
    j: 0x13193, k: 0x133A1, l: 0x130ED, m: 0x13153, n: 0x13216, o: 0x13171, p: 0x132AA, q: 0x1320E, r: 0x1308B,
    s: 0x132F4, t: 0x133CF, u: 0x13171, v: 0x13191, w: 0x13171, x: 0x133A1, y: 0x131CC, z: 0x13283,
  };

  const SEC = 1000;
  const MIN = 60 * SEC;
  const TICK = 30 * SEC; // how often it checks the setlist and the finale
  const FIRST_TICK = 3 * SEC;
  const SHOW_FROM = 15 * 60 + 30; // nothing before 3:30 PM Cairo time, when the shift starts
  const FIRST = [MIN, 3 * MIN]; // the first pop-up comes a minute or few after the page opens (or after 3:30 PM)
  const GAP = [2 * MIN, 3 * MIN]; // then one every 2 to 3 minutes
  const RETRY = MIN; // busy (a call, dialing, typing, the tab hidden, switched off) or too early: try again a minute later
  const TYPING_MS = 15 * SEC; // a key pressed this recently counts as typing
  const DIAL_QUIET = 5 * MIN; // a phone number clicked this recently counts as dialing (or on the call)
  const MEME_CHANCE = 0.25; // sometimes a meme of its own instead
  const TRIO_CHANCE = 0.2; // sometimes three backing dancers at once
  const MOONWALK_CHANCE = 0.35; // a song pop-up closed with one of its buttons sometimes moonwalks away
  const MICDROP_CHANCE = 0.2; // or drops the mic
  const VINYL_CHANCE = 0.15; // a song pop-up sometimes spins his record instead of a meme
  const ZOMBIE_THRILLER = 0.4; // a Thriller pop-up closed with a button comes back as a zombie this often
  const ZOMBIE_CHANCE = 0.06; // any other song's
  const ZOMBIE_AFTER = 900;
  const DANCEOFF_CHANCE = 0.07; // a roll just under OUTFIT_FROM: a dance-off
  const OUTFIT_FROM = 0.95; // a roll from here: the dress-code check instead of a pop-up
  const SHOUT_AFTER = 9 * 1000; // Caro's shout-out comes this long after Ben's cake
  const MOONWALK_MS = 2600;
  // The extras, between the pop-ups: a lean, a disco break or one glove mode (or nothing, this time).
  const EXTRA_FIRST = [2 * MIN, 4 * MIN];
  const EXTRA_GAP = [70 * SEC, 140 * SEC];
  const LEAN_GAP = [40 * SEC, 80 * SEC]; // during Smooth Criminal he leans in about every minute
  // The odds of each, in this order; what's left over is nothing this time.
  const EXTRAS = [["peek", 0.19], ["lean", 0.13], ["disco", 0.1], ["hat", 0.07], ["glove", 0.07], ["floor", 0.05], ["spot", 0.06], ["shoes", 0.07],
    ["shades", 0.06], ["cameo", 0.12], ["sequins", 0.06]];
  const CAMEO_MS = 7 * SEC; // he drops in, dances, and goes
  const SEQUINS_MS = 8 * SEC;
  const SPOT_MS = 10 * SEC; // the spotlight follows the mouse
  const SHOES_MS = 5 * SEC; // his loafers moonwalk across the bottom of the screen
  const SHADES_MS = 5 * SEC; // deal with it
  const MICDROP_MS = 2200;
  const LEAN_MS = 5200;
  const DISCO_MS = 12 * SEC;
  const GLOVE_MS = 45 * SEC;
  const PEEK_MS = 3800;
  const HAT_MS = 2600;
  const FLOOR_SHORT = 30 * SEC; // "Light it up", or an extra
  const STICKER_CHANCE = 0.55; // a sticker on a song's pop-up
  const FLIP_CHANCE = 0.5; // him on the other side of the meme
  const ENTRANCES = ["in-pop", "in-drop", "in-slide", "in-spin", "in-glitch", "in-stomp", "in-swing"];
  const STICKERS = ["LIVE", "NEW HIT", "#1 IN CAIRO", "NOW DANCING", "LIMITED EDITION", "NOT A VIRUS", "ENCORE?"];
  const SONG_STICKERS = {
    dontstop: "DISCO", billiejean: "LIGHTS UP", startin: "SOMETHING", thriller: "ZOMBIE APPROVED", bad: "BAD",
    mirror: "LOOKING GOOD", smooth: "45\u00B0", bw: "B&W", rtt: "PHARAOH'S PICK",
  };
  const FLOOR_COLOURS = ["#ff3da5", "#ffd400", "#22c3ff", "#52e06a", "#ff7a1a", "#b06cff"];
  const GAG_AFTER = [90 * SEC, 5 * MIN]; // a song's gag comes this long after it takes over (or the page opens)
  const MAX_OPEN = 8;
  const WIDTH = 300;
  const DANCE_CLICKS = 10;
  const FLOOR_MS = MIN;
  const TILE = 64;
  const NIGHT_MS = 12 * SEC;
  const MIRROR_MS = 3 * SEC;
  const BW_MS = 10 * SEC;
  const GOLD_MS = MIN;
  const PHARAOH_MS = 10 * MIN; // Caro as the pharaoh, when it isn't Remember the Time on the day (a preview)
  const MORPH_EVERY = 2400;
  // Finale
  const FINALE_DAY = "2026-12-23";
  const FINALE_FROM = 20 * 60 + 50; // 8:50 PM Cairo time, while everyone is still on shift (3:30 to 11:30 PM)
  const INTRO_MS = 1800; // the curtains stay shut this long, then the first act starts
  const BEN_MS = 12 * SEC; // after the encore: Happy birthday, Ben
  const KAITY_MS = 8 * SEC; // then: Thank you, Kaity (her last day)
  const BOW_MS = 7 * SEC; // then he and Caro take a bow
  const CREDITS_MS = 22 * SEC; // then the credits roll
  const CLOSE_MS = 1600; // then the curtains close, and the ticket comes
  const TEAM_AFTER = 6 * SEC; // the team picture joins the ticket this long after it appears

  const OFF_KEY = "dmeSwampOff"; // "off" when switched off in Caro's panel (swamp week's switch)
  const FINALE_KEY = "dmeMjFinale"; // "done" once this computer has had the concert
  const GAGS_KEY = "dmeMjGags"; // the songs whose gag this computer has had
  // On each computer the first pop-up is the team picture, "seen" once shown. After the concert come Ben's birthday,
  // then Kaity's goodbye, each once, and Caro mentions them both once. (New keys: the ones before the concert was
  // their time are already "seen" on many computers.)
  const TEAM_KEY = "dmeMjTeam";
  const BEN_KEY = "dmeMjBenAfter";
  const KAITY_KEY = "dmeMjKaityAfter";
  const SHOUT_KEY = "dmeMjShoutAfter";
  const AFTER_TICKET = 4 * 1000; // Ben's pop-up this long after the ticket is closed
  const AFTER_LOAD = 30 * 1000; // or after the page opens, once the concert is over on this computer
  const AFTER_GAP = 1500; // and Kaity's this long after Ben's is closed
  const FEDORA_KEY = "dmeMjFedora"; // FINALE_DAY once quarantined

  const root = document.documentElement;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const reducedMotion = () => !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const switchedOff = () => { try { return localStorage.getItem(OFF_KEY) === "off"; } catch { return false; } };
  const el = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  const OWN = ".mj-win, .mj-stage, .mj-crowd, .mj-leave, .mj-floor, .mj-sky, .mj-moon, .mj-bat, .mj-sand, .mj-snow, " +
    ".mj-disco, .mj-spots, .mj-lean, .mj-sparkles, .mj-peek, .mj-hat, .mj-spot, .mj-shoes, .mj-shades, .mj-micdrop, .mj-cameo, .mj-sequins, .buddy";

  const open = new Set();
  let lastKey = 0;
  let popTimer = 0;
  let gagTimer = 0;
  let tickTimer = 0;
  let extraTimer = 0;
  let afterTimer = 0;
  let current = null; // the song playing now
  let announced = null; // the song Caro last announced
  let concert = null; // the finale, while it is on
  let tune = null; // the concert music, while it plays
  let ticketRefresh = null; // redraws the ticket's music button when the music starts or stops
  let finished = (() => { try { return localStorage.getItem(FINALE_KEY) === "done"; } catch { return false; } })();

  function signedIn() {
    try {
      const s = typeof getSession === "function" ? getSession() : null;
      return !!s && !s.mustChangePassword;
    } catch {
      return false;
    }
  }
  function agentName() {
    try {
      const s = typeof getSession === "function" ? getSession() : null;
      return (s && (s.displayName || s.username)) || "You";
    } catch {
      return "You";
    }
  }

  // Not now: the tab is hidden, nobody is signed in, call mode is open, a password dialog is up, or it is switched off.
  function away() {
    if (switchedOff() || document.hidden || !signedIn()) return true;
    if (root.classList.contains("call-open")) return true;
    return !!document.querySelector(".account-overlay");
  }
  // When a phone number was last clicked (dialing out, as Caro counts calls).
  let phoneAt = -Infinity;
  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest('a[href^="tel:"]')) phoneAt = Date.now();
  }, true);
  const dialing = () => Date.now() - phoneAt < DIAL_QUIET;
  // Not now for a pop-up or a gag: away, dialing or typing.
  const busy = () => away() || dialing() || Date.now() - lastKey < TYPING_MS;
  // The shift has started (3:30 PM Cairo time, or a later day).
  function started() {
    const now = cairoNow();
    return now.day > FINALE_DAY || (now.day === FINALE_DAY && now.minutes >= SHOW_FROM);
  }

  function injectStyles() {
    if (document.getElementById("mjStyles")) return;
    const style = document.createElement("style");
    style.id = "mjStyles";
    style.textContent = `
.mj-win{position:fixed;left:0;top:0;z-index:10000;width:min(${WIDTH}px,calc(100vw - 16px));box-sizing:border-box;overflow:hidden;
  background:#0b0b0d;color:#f4f1ea;font:13px/1.4 "Segoe UI",system-ui,sans-serif;text-align:left;border-radius:10px;
  border:1px solid #d4af37;box-shadow:0 0 0 1px #000,0 12px 30px rgba(0,0,0,.5),0 0 18px rgba(212,175,55,.25);
  user-select:none;animation:mjIn .28s cubic-bezier(.2,1.4,.4,1)}
.mj-win.in-drop{animation:mjInDrop .7s cubic-bezier(.3,1.4,.5,1)}
.mj-win.in-slide{animation:mjInSlide .55s cubic-bezier(.2,1.2,.4,1)}
.mj-win.in-spin{animation:mjInSpin .6s cubic-bezier(.2,1.2,.4,1)}
.mj-win.in-glitch{animation:mjInGlitch .5s steps(2,end)}
.mj-win.in-stomp{animation:mjInStomp .5s cubic-bezier(.5,0,.6,1.6)}
.mj-win.in-swing{transform-origin:50% 0;animation:mjInSwing .9s ease-out}
.mj-bar{display:flex;align-items:center;gap:8px;padding:6px 6px 6px 10px;cursor:move;touch-action:none;color:#fff;font-weight:700;
  letter-spacing:.04em;text-shadow:0 1px 2px #000;background:linear-gradient(90deg,#161616,#3b2f0b 30%,#d4af37 50%,#3b2f0b 70%,#161616);
  background-size:300% 100%;animation:mjSequin 6s linear infinite}
.mj-bar span{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.mj-win.is-dontstop{border-color:#ff3da5;box-shadow:0 0 0 1px #000,0 12px 30px rgba(0,0,0,.5),0 0 20px rgba(255,61,165,.45)}
.mj-win.is-dontstop .mj-bar{background-image:linear-gradient(90deg,#ff3da5,#ffd400,#22c3ff,#52e06a,#b06cff,#ff3da5)}
.mj-win.is-billiejean{border-color:#fff;box-shadow:0 0 0 1px #000,0 12px 30px rgba(0,0,0,.5),0 0 20px rgba(255,255,255,.35)}
.mj-win.is-billiejean .mj-bar{background-image:linear-gradient(90deg,#111,#3a3a3a 30%,#fff 45%,#ff5fb7 55%,#3a3a3a 70%,#111)}
.mj-win.is-startin{border-color:#ffd400}
.mj-win.is-startin .mj-bar{background-image:repeating-linear-gradient(45deg,#ffd400 0 12px,#111 12px 24px)}
.mj-win.is-thriller{border-color:#e0262c;box-shadow:0 0 0 1px #000,0 12px 30px rgba(0,0,0,.5),0 0 20px rgba(224,38,44,.5)}
.mj-win.is-thriller .mj-bar{background-image:linear-gradient(90deg,#140000,#6d0a0d 30%,#e0262c 50%,#6d0a0d 70%,#140000)}
.mj-win.is-bad{border-color:#c0c0c8}
.mj-win.is-bad .mj-bar{background-image:linear-gradient(90deg,#0a0a0a,#2b2b2b 30%,#c0c0c8 50%,#2b2b2b 70%,#0a0a0a)}
.mj-win:is(.is-mirror,.is-smooth) .mj-bar{color:#0b0b0d;text-shadow:none}
.mj-win.is-mirror{border-color:#dfe7f1}
.mj-win.is-mirror .mj-bar{background-image:linear-gradient(90deg,#8a96a8,#e8eef6 30%,#fff 50%,#e8eef6 70%,#8a96a8)}
.mj-win.is-smooth{border-color:#fff;box-shadow:0 0 0 1px #000,0 12px 30px rgba(0,0,0,.5),0 0 20px rgba(80,120,255,.35)}
.mj-win.is-smooth .mj-bar{background-image:linear-gradient(90deg,#f4f4f4,#dcdcdc 30%,#7f9cff 50%,#dcdcdc 70%,#f4f4f4)}
.mj-win.is-bw .mj-bar{background-image:linear-gradient(90deg,#000 50%,#fff 50%);background-size:100% 100%;animation:none}
.mj-win.is-bw .mj-bar span{mix-blend-mode:difference;text-shadow:none}
.mj-win.is-rtt{border-color:#1aa3a3;box-shadow:0 0 0 1px #000,0 12px 30px rgba(0,0,0,.5),0 0 20px rgba(212,175,55,.45)}
.mj-win.is-rtt .mj-bar{background-image:linear-gradient(90deg,#0b3c49,#1aa3a3 25%,#d4af37 50%,#1aa3a3 75%,#0b3c49)}
.mj-win button{font:600 12px/1 "Segoe UI",system-ui,sans-serif;color:#0b0b0d;background:#fff;border:0;border-radius:999px;cursor:pointer;
  padding:8px 14px;min-width:72px;box-shadow:0 1px 0 #d4af37}
.mj-win button:hover{background:#f6e7b0}
.mj-win .mj-x{min-width:0;width:22px;height:22px;padding:0;line-height:22px;font-size:16px;background:rgba(0,0,0,.4);color:#fff;box-shadow:none}
.mj-body{display:flex;flex-direction:column;gap:8px;padding:10px 12px 2px}
.mj-now{font-size:11px;color:#d4af37;letter-spacing:.03em}
.mj-pic{position:relative;display:block;overflow:hidden;border-radius:6px;background:#1c1c20}
.mj-pic>img{display:block;width:100%;max-height:220px;object-fit:cover;object-position:50% 25%;-webkit-user-drag:none}
.mj-pic.is-dance{height:220px;background:radial-gradient(ellipse 46% 9% at 50% 95%,rgba(212,175,55,.5),transparent 80%),
  radial-gradient(circle at 50% 32%,#34343f,#0b0b0d 78%)}
.mj-dancer{position:relative;display:block;height:100%;margin:0 auto;overflow:hidden;transform-origin:50% 100%;
  animation:mjHop var(--beat,520ms) ease-in-out infinite alternate}
.mj-dancer.is-still{animation:none}
.mj-win:is(.is-cert,.is-scan,.is-startin) .mj-pic.is-dance{height:170px}
.mj-dancer img{position:absolute;max-width:none;height:auto;visibility:hidden;pointer-events:none;-webkit-user-drag:none}
.mj-dancer img.is-on{visibility:visible}
.mj-pic.is-meme{background:#fff}
.mj-pic.is-meme>img{max-height:250px;object-fit:contain;object-position:50% 50%;transition:transform .5s cubic-bezier(.2,1.6,.4,1)}
.mj-pic.is-meme.is-worse>img{transform:scale(1.55) rotate(-9deg)}
.mj-win.is-combo{width:min(420px,calc(100vw - 16px))}
.mj-pic.is-combo{display:flex;align-items:stretch;height:230px;
  background:radial-gradient(ellipse 18% 8% at 84% 95%,rgba(212,175,55,.55),transparent 80%),radial-gradient(circle at 84% 34%,#34343f,#0b0b0d 70%)}
.mj-pic.is-combo>img.mj-meme{flex:1 1 0;min-width:0;width:auto;height:100%;max-height:none;object-fit:contain;object-position:50% 50%;
  background:#000;border-radius:6px 0 0 6px}
.mj-pic.is-combo .mj-dancer{flex:none;height:100%;margin:0 4px 0 2px}
.mj-pic.is-combo.is-flip{flex-direction:row-reverse}
.mj-pic.is-combo.is-flip>img.mj-meme{border-radius:0 6px 6px 0}
.mj-win.has-caro{width:min(500px,calc(100vw - 16px))}
.mj-pic.has-caro{background:radial-gradient(ellipse 30% 8% at 70% 95%,rgba(212,175,55,.55),transparent 80%),radial-gradient(circle at 70% 34%,#4a3a12,#0b0b0d 70%)}
.mj-flip{position:relative;display:block;flex:none;height:100%;pointer-events:none}
.mj-flip img{position:absolute;bottom:0;left:50%;width:auto;max-width:none;transform:translateX(-50%);visibility:hidden;-webkit-user-drag:none}
.mj-flip img.is-on{visibility:visible}
.mj-pic .mj-flip{margin:0 4px}
.mj-sticker{position:absolute;left:8px;bottom:8px;z-index:2;padding:4px 8px;border-radius:4px;background:var(--c,#e0262c);color:#fff;
  font:900 11px/1.1 "Segoe UI",sans-serif;letter-spacing:.06em;text-shadow:0 1px 0 rgba(0,0,0,.4);box-shadow:0 2px 0 #000;
  transform:rotate(var(--r,-6deg));animation:mjPopIn .4s .5s cubic-bezier(.2,1.6,.4,1) both}
.mj-ball{border-radius:50%;background:repeating-linear-gradient(90deg,rgba(40,40,55,.45) 0 1px,transparent 1px 9px),
  repeating-linear-gradient(0deg,rgba(40,40,55,.45) 0 1px,transparent 1px 9px),
  radial-gradient(circle at 34% 30%,#fff,#dfe2ea 22%,#9aa0b0 58%,#4b5060);
  box-shadow:0 0 24px 5px rgba(255,255,255,.4),inset -8px -10px 18px rgba(0,0,0,.35);animation:mjDiscoSpin 1.4s linear infinite}
.mj-ball::after{content:"";position:absolute;top:16%;left:60%;width:22%;height:22%;
  background:radial-gradient(circle,#fff 0 18%,rgba(255,255,255,.5) 30%,transparent 62%);animation:mjTwinkle .8s ease-in-out infinite alternate}
.mj-pic .mj-ball{position:absolute;top:16px;left:16px;width:48px;height:48px;z-index:1}
.mj-pic .mj-ball::before{content:"";position:absolute;left:50%;bottom:100%;width:1px;height:16px;background:#999}
.mj-bubble{position:absolute;top:10px;right:10px;padding:8px 13px;border-radius:18px;background:#fff;color:#111;border:3px solid #111;
  box-shadow:3px 3px 0 #111;font:900 20px/1 "Comic Sans MS","Segoe UI",sans-serif;transform-origin:15% 100%;
  animation:mjPopIn .45s .6s cubic-bezier(.2,1.6,.4,1) both,mjWiggle 1.4s 1.1s ease-in-out infinite}
.mj-bubble::before,.mj-bubble::after{content:"";position:absolute;left:16px;border-style:solid;border-color:transparent}
.mj-bubble::before{bottom:-17px;border-width:14px 12px 0 0;border-top-color:#111}
.mj-bubble::after{bottom:-10px;left:19px;border-width:9px 7px 0 0;border-top-color:#fff}
.mj-win.is-shake{animation:mjShake .45s ease}
.mj-troupe{position:absolute;left:0;right:0;bottom:60px;height:min(52vh,460px);display:flex;justify-content:center;align-items:flex-end;
  pointer-events:none}
.mj-troupe.is-cast{height:min(25vh,210px)}
.mj-troupe .mj-dancer{height:100%;margin:0;flex:none;filter:drop-shadow(0 0 14px rgba(255,240,200,.45))}
.mj-troupe.is-cast .mj-dancer{margin:0 -10px}
.mj-pic.is-art{display:flex;align-items:center;justify-content:center;height:150px;background:radial-gradient(circle at 50% 40%,#2c2c36,#0b0b0d)}
.mj-pic.is-art svg{height:120px;width:auto}
.mj-text{margin:0}
.mj-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:10px 8px 12px}
.mj-actions:empty{padding:4px}
.mj-progress{height:10px;border-radius:999px;background:#25252b;overflow:hidden}
.mj-progress i{display:block;height:100%;width:0;background:linear-gradient(90deg,#d4af37,#fff3c4,#d4af37);transition:width .35s}
.mj-pct{text-align:right;font-size:11px;color:#bbb}
.mj-win.is-leaning{transform-origin:50% 100%;transition:transform .55s ease-in,opacity .55s ease-in;transform:rotate(45deg) translateY(12px);opacity:0}
.mj-win.is-flipping{transition:transform .6s ease,opacity .6s;transform:scaleX(-1);opacity:0}
.mj-win.is-spinning{transition:transform .6s ease-in,opacity .6s;transform:rotate(360deg) scale(.3);opacity:0}
.mj-win.is-black{transition:filter .5s,opacity .5s .2s;filter:brightness(0);opacity:0}
.mj-win.is-white{transition:filter .5s,opacity .5s .2s;filter:brightness(0) invert(1);opacity:0}
.mj-win.is-dancer .mj-pic>*{transform-origin:50% 100%;animation:mjDance var(--speed,.8s) ease-in-out infinite alternate}
.mj-win.is-dancer.is-done{transition:transform 1.2s cubic-bezier(.5,-.4,.7,1),opacity 1.2s;transform:translateY(-110vh) rotate(-20deg);opacity:0}
.mj-cert{display:flex;flex-direction:column;align-items:center;gap:2px;padding:12px;border-radius:8px;text-align:center;
  background:radial-gradient(circle at 50% 0,#3a2a06,#0b0b0d 72%);border:1px solid #d4af37}
.mj-cert small{font-size:10px;letter-spacing:.14em;color:#d4af37;text-transform:uppercase}
.mj-cert b{font:800 24px/1.1 Georgia,serif;color:#f5d76e;letter-spacing:.06em}
.mj-cert strong{font:700 18px/1.25 Georgia,serif;color:#fff}
.mj-cert span{font-size:12px}
.mj-cert em{font-size:11px;color:#bbb}
.mj-cert i{margin:4px 0 2px;font:italic 700 16px/1.3 Georgia,serif;color:#f5d76e}
.mj-scan{margin:0;padding:0;list-style:none;font:11px/1.5 Consolas,"Courier New",monospace;color:#9fe39f}
.mj-scan li.is-sus{color:#ffb4b4}
.mj-win.is-found .mj-bar{background:linear-gradient(90deg,#3a0000,#c00000,#3a0000);animation:none}
.mj-morph{height:200px}
.mj-win.is-big{width:min(420px,calc(100vw - 16px))}
.mj-win.is-big .mj-morph{height:300px}
.mj-frame{position:absolute;inset:0;width:100%;height:100%;display:flex;align-items:center;justify-content:center;object-fit:cover;object-position:50% 25%;
  opacity:0;filter:blur(8px);transform:scale(1.08);transition:opacity 1.6s ease,filter 1.6s ease,transform 1.6s ease}
.mj-frame svg{height:70%;width:auto}
.mj-frame .mj-dancer{height:100%;margin:0}
.mj-frame.is-on{opacity:1;filter:none;transform:none}
.mj-fedora{display:inline-block;width:26px;height:22px;margin-right:4px;vertical-align:-5px}
.mj-fedora img{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))}
html.mj-pharaoh .buddy-launch{background:transparent;border-color:transparent;box-shadow:none;width:104px;height:104px}
html.mj-pharaoh :is(.buddy-launch img,.buddy-pose,#buddyPanelImg){content:url("${CARO_PHARAOH}");object-fit:contain;object-position:50% 100%;border-radius:0}
html.mj-pharaoh .buddy-launch img{filter:drop-shadow(0 4px 8px rgba(0,0,0,.35))}
.mj-pic.is-caro{height:230px;background:radial-gradient(circle at 50% 40%,#6b5418,#141008 75%)}
.mj-pic.is-caro>img{height:100%;max-height:none;object-fit:contain;object-position:50% 100%}
.mj-pic.is-caro .mj-flip{margin:0 auto}
.mj-troupe .mj-caro{flex:none;height:82%;width:auto;margin:0 0 -60px -1%;transform-origin:50% 100%;pointer-events:none;
  animation:mjHop var(--beat,520ms) ease-in-out infinite alternate;filter:drop-shadow(0 0 16px rgba(255,215,120,.5))}
.mj-win.is-bowing{transform-origin:50% 100%;transition:transform .6s ease-in,opacity .6s ease-in;transform:perspective(500px) rotateX(70deg);opacity:0}
.mj-win.is-moonwalk{pointer-events:none;animation:mjMoonwalk ${MOONWALK_MS}ms cubic-bezier(.35,0,.65,1) forwards,mjStep .32s ease-in-out infinite alternate}
.mj-disco{position:fixed;top:0;left:calc(50% - 60px);width:120px;z-index:9002;display:flex;flex-direction:column;align-items:center;
  pointer-events:none;animation:mjDiscoDrop var(--ms) ease both}
.mj-disco>i{display:block;width:2px;height:90px;background:linear-gradient(#777,#c9c9d1)}
.mj-disco .mj-ball{position:relative;display:block;width:120px;height:120px}
.mj-sky.is-disco{background:linear-gradient(180deg,rgba(40,10,70,.55),rgba(20,10,50,.42))}
.mj-spots{position:fixed;left:50%;top:150px;width:200vmax;height:200vmax;margin:-100vmax 0 0 -100vmax;z-index:9001;pointer-events:none;
  mix-blend-mode:screen;background-image:radial-gradient(circle,rgba(255,120,220,.95) 0 6px,transparent 8px),
  radial-gradient(circle,rgba(120,200,255,.95) 0 5px,transparent 7px),radial-gradient(circle,rgba(255,240,150,.95) 0 7px,transparent 9px),
  radial-gradient(circle,rgba(160,255,170,.9) 0 4px,transparent 6px);
  background-size:170px 130px,230px 190px,290px 210px,140px 250px;background-position:0 0,60px 40px,120px 90px,30px 160px;
  animation:mjSpin 9s linear infinite,mjFade var(--ms) ease both}
.mj-lean{position:fixed;bottom:0;z-index:9003;height:min(48vh,400px);pointer-events:none;transform-origin:var(--o,76%) 100%;
  animation:mjLean ${LEAN_MS}ms ease-in-out both}
.mj-lean.is-flip{--o:24%;--tilt:28deg}
.mj-lean .mj-dancer{height:100%;margin:0;filter:drop-shadow(0 8px 16px rgba(0,0,0,.45))}
.mj-lean.is-flip .mj-dancer{scale:-1 1}
.mj-lean-tag{position:absolute;top:4%;left:40%;padding:4px 9px;border-radius:999px;background:#0b0b0d;color:#f5d76e;border:1px solid #d4af37;
  font:700 13px/1 "Segoe UI",sans-serif;opacity:0;animation:mjTag ${LEAN_MS}ms ease both}
html.mj-glove,html.mj-glove *{cursor:${GLOVE_CURSOR} !important}
.mj-sparkles{position:fixed;inset:0;z-index:10005;pointer-events:none;overflow:hidden}
.mj-sparkles i{position:absolute;margin:-9px 0 0 -6px;font:normal 15px/1 "Segoe UI Symbol","Segoe UI",sans-serif;color:var(--c);
  text-shadow:0 0 6px var(--c),0 0 2px #000;animation:mjSparkle .9s ease-out forwards}
.mj-floor,.mj-sand,.mj-snow{position:fixed;inset:0;z-index:9000;pointer-events:none;overflow:hidden}
.mj-floor i{position:absolute;width:${TILE - 4}px;height:${TILE - 4}px;margin:2px;border-radius:6px;background:var(--c);
  box-shadow:0 0 22px 6px var(--c);opacity:0;animation:mjTile 1.4s ease-out forwards}
.mj-floor.is-grid{background-image:linear-gradient(rgba(80,80,110,.18) 1px,transparent 1px),linear-gradient(90deg,rgba(80,80,110,.18) 1px,transparent 1px);
  background-size:${TILE}px ${TILE}px;animation:mjFade var(--ms) ease both}
.mj-floor.is-stage{position:absolute}
.mj-peek{position:fixed;z-index:9004;height:min(42vh,320px);pointer-events:none;animation:${PEEK_MS}ms ease-in-out both}
.mj-peek img{display:block;height:100%;width:auto;filter:drop-shadow(0 6px 12px rgba(0,0,0,.4));-webkit-user-drag:none}
.mj-peek.is-left{left:0;transform-origin:50% 100%;animation-name:mjPeekL}
.mj-peek.is-right{right:0;transform-origin:50% 100%;animation-name:mjPeekR}
.mj-peek.is-bottom{bottom:0;animation-name:mjPeekB}
.mj-peek.is-top{top:0;animation-name:mjPeekT}
.mj-peek.is-top img{transform:rotate(180deg)}
.mj-peek-say{position:absolute;top:1%;left:66%;padding:5px 10px;border-radius:14px;background:#fff;color:#111;border:2px solid #111;
  box-shadow:2px 2px 0 #111;font:900 15px/1 "Comic Sans MS","Segoe UI",sans-serif;white-space:nowrap;opacity:0;animation:mjTag ${PEEK_MS}ms ease both}
.mj-peek.is-right .mj-peek-say{left:auto;right:66%}
.mj-peek.is-top .mj-peek-say{top:auto;bottom:8%}
.mj-hat{position:fixed;left:0;z-index:9004;width:110px;height:auto;pointer-events:none;filter:drop-shadow(0 8px 10px rgba(0,0,0,.35));
  animation:mjHat ${HAT_MS}ms cubic-bezier(.3,.1,.6,1) both}
.mj-hat.is-back{animation-name:mjHatBack}
.mj-sky{position:fixed;inset:0;z-index:8999;pointer-events:none;mix-blend-mode:multiply;
  background:linear-gradient(180deg,rgba(28,0,60,.66),rgba(70,12,90,.45));animation:mjFade var(--ms) ease both}
.mj-sky.is-winter{background:linear-gradient(180deg,rgba(10,24,64,.5),rgba(30,50,90,.3))}
.mj-moon{position:fixed;top:88px;right:28px;width:96px;height:96px;z-index:9001;pointer-events:none;border-radius:50%;
  background:radial-gradient(circle at 40% 38%,#fffbe8,#f1e2a8 60%,#d9c27a);box-shadow:0 0 40px 14px rgba(255,244,200,.55);animation:mjFade var(--ms) ease both}
.mj-bat{position:fixed;left:0;z-index:9001;width:44px;height:20px;pointer-events:none;animation:mjBat var(--d) linear var(--dl) both}
.mj-bat svg{animation:mjFlap .18s ease-in-out infinite alternate}
html.mj-night :is(button,.btn):not(.mj-win *):not(.buddy *):not(.mj-leave){animation:mjShuffle .5s ease-in-out infinite alternate}
html.mj-bw{animation:mjGray var(--mj-ms,10s) ease both}
html.mj-gold{animation:mjGold var(--mj-ms,60s) ease both}
.mj-mirror{animation:mjMirror var(--mj-mirror,3s) ease-in-out both}
.mj-sand i{position:absolute;top:-10px;width:var(--s);height:var(--s);border-radius:50%;background:#d8b26a;opacity:.9;
  animation:mjDrop var(--d) linear var(--dl) infinite}
.mj-snow i{position:absolute;top:-12px;width:var(--s);height:var(--s);border-radius:50%;background:#fff;opacity:.95;
  box-shadow:0 0 4px rgba(0,0,0,.25);animation:mjSnow var(--d) linear var(--dl) infinite}
.mj-stage{position:fixed;inset:0;z-index:10001;pointer-events:none;overflow:hidden;transition:opacity 1.2s ease;
  background-color:#120a26;background-image:radial-gradient(ellipse 75% 55% at 50% 100%,rgba(170,90,255,.6),transparent 72%),
  radial-gradient(circle,rgba(255,255,255,.85) 0 1px,transparent 1.6px),radial-gradient(circle,rgba(255,240,210,.6) 0 1px,transparent 1.6px),
  linear-gradient(180deg,#0d0820 0%,#241046 40%,#4a1f6e 70%,#1a0c2c 100%);
  background-size:100% 100%,140px 110px,190px 150px,100% 100%;background-position:0 0,0 0,60px 40px,0 0}
.mj-stage.is-gone{opacity:0}
.mj-arena{position:absolute;left:0;right:0;top:30vh;height:32vh;opacity:.75;
  background-image:radial-gradient(circle,rgba(255,235,190,.55) 0 1px,transparent 1.8px);background-size:18px 12px;
  -webkit-mask-image:linear-gradient(180deg,transparent,#000 35%,#000 70%,transparent);mask-image:linear-gradient(180deg,transparent,#000 35%,#000 70%,transparent)}
.mj-wall{position:absolute;left:50%;top:9vh;width:min(50vw,820px);height:38vh;transform:translateX(-50%);overflow:hidden;border-radius:6px;
  border:4px solid #1b1b22;box-shadow:0 0 70px rgba(150,90,255,.35),0 0 0 2px #000;display:flex;flex-direction:column;align-items:center;justify-content:center;
  gap:1vh;text-align:center;background:linear-gradient(120deg,var(--w1,#3a0ca3),var(--w2,#f72585),var(--w1,#3a0ca3));background-size:300% 300%;
  animation:mjWall 7s ease-in-out infinite alternate}
.mj-wall::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle,transparent 0 1.1px,rgba(0,0,0,.5) 1.7px);background-size:5px 5px}
.mj-wall>b{position:relative;z-index:1;font:900 clamp(26px,5.4vw,78px)/1 Georgia,serif;letter-spacing:.06em;color:rgba(255,255,255,.92);
  text-shadow:0 0 24px rgba(255,255,255,.7),0 0 4px #fff}
.mj-wall>span{position:relative;z-index:1;max-width:80%;font:600 clamp(12px,1.5vw,19px)/1.35 "Segoe UI",sans-serif;color:#fff;text-shadow:0 1px 3px #000}
.mj-wall>span:empty{display:none}
.mj-wall>small{position:relative;z-index:1;font:700 clamp(11px,1.3vw,16px)/1 "Segoe UI",sans-serif;letter-spacing:.3em;color:rgba(255,255,255,.85);
  text-shadow:0 1px 3px #000;text-transform:uppercase}
.mj-wall>small:empty{display:none}
.mj-wall-morph{position:absolute;inset:6% 0 18%;z-index:1}
.mj-wall-morph .mj-frame{background:none}
.mj-eq{position:absolute;left:8%;right:8%;bottom:4%;height:14%;z-index:1;display:flex;align-items:flex-end;gap:3px;opacity:.75}
.mj-eq i{flex:1;height:30%;background:linear-gradient(0deg,#fff,rgba(255,255,255,.3));border-radius:2px 2px 0 0;
  animation:mjEq var(--d,.5s) ease-in-out infinite alternate}
.mj-screen{position:absolute;top:14vh;width:min(17vw,260px);height:30vh;overflow:hidden;border-radius:6px;border:5px solid #1b1b22;background:#000;
  box-shadow:0 0 36px rgba(255,255,255,.14),0 0 0 2px #000}
.mj-screen.is-l{left:6.5vw}
.mj-screen.is-r{right:6.5vw}
.mj-screen img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 30%;-webkit-user-drag:none}
.mj-screen img:not([src]){visibility:hidden}
.mj-screen::after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.22) 0 2px,transparent 2px 4px)}
.mj-screen span{position:absolute;top:6px;left:8px;z-index:1;padding:2px 7px 2px 16px;border-radius:3px;background:rgba(0,0,0,.6);color:#fff;
  font:700 10px/1.4 "Segoe UI",sans-serif;letter-spacing:.1em}
.mj-screen span::before{content:"";position:absolute;left:6px;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:#ff2d2d;
  animation:mjBlink 1s steps(2,end) infinite}
.mj-truss{position:absolute;left:3vw;right:3vw;top:0;height:44px;border-bottom:3px solid #4a4a55;box-shadow:0 6px 20px rgba(0,0,0,.6);
  background:repeating-linear-gradient(60deg,#3a3a44 0 3px,transparent 3px 14px),repeating-linear-gradient(-60deg,#3a3a44 0 3px,transparent 3px 14px),linear-gradient(#24242c,#16161b)}
.mj-truss i{position:absolute;bottom:-12px;left:var(--x);width:20px;height:16px;margin-left:-10px;border-radius:0 0 9px 9px;background:#2b2b33;
  box-shadow:0 8px 18px 4px var(--c);animation:mjBlink var(--t) ease-in-out infinite alternate}
.mj-platform{position:absolute;left:0;right:0;bottom:13vh;height:30vh;clip-path:polygon(9% 0,91% 0,100% 100%,0 100%);
  background:repeating-linear-gradient(90deg,rgba(0,0,0,.28) 0 2px,transparent 2px 6%),linear-gradient(180deg,#3a2614,#1d1108 70%,#0d0703)}
.mj-platform::before{content:"";position:absolute;left:9%;right:9%;top:0;height:4px;z-index:1;background:linear-gradient(90deg,transparent,#f5d76e,transparent);
  box-shadow:0 0 18px #f5d76e}
.mj-platform::after{content:"";position:absolute;left:0;right:0;bottom:0;height:16px;z-index:1;
  background:radial-gradient(circle,#fff6c9 0 3px,rgba(255,220,120,.5) 5px,transparent 8px) 0 50%/40px 16px repeat-x}
.mj-stagefloor{position:absolute;inset:0;overflow:hidden}
.mj-stage .mj-troupe{bottom:20vh;height:min(46vh,430px);gap:1vw}
.mj-stage .mj-troupe.is-cast{height:min(24vh,210px);gap:0}
.mj-troupe .mj-flip{filter:drop-shadow(0 0 14px rgba(255,240,200,.45))}
.mj-troupe.is-bow{height:min(50vh,470px);gap:3vw}
.mj-troupe.is-bow::before{content:"";position:absolute;left:50%;bottom:-4vh;width:min(70vw,760px);height:14vh;transform:translateX(-50%);
  background:radial-gradient(ellipse at 50% 50%,rgba(255,240,200,.55),transparent 70%);z-index:-1}
.mj-troupe .mj-hopper{flex:none;height:72%;width:auto;align-self:flex-end;transform-origin:50% 100%;animation:mjHop var(--beat,520ms) ease-in-out infinite alternate}
.mj-petals{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.mj-petals i{position:absolute;top:-14px;width:var(--s);height:calc(var(--s) * .6);border-radius:50% 50% 50% 0;background:var(--c);opacity:.95;
  animation:mjSnow var(--d) linear var(--dl) infinite}
.mj-credits{position:absolute;inset:0;overflow:hidden;background:rgba(5,3,12,.8);animation:mjFade var(--ms) ease both}
.mj-roll{position:absolute;left:50%;top:100%;width:min(640px,90vw);margin-left:max(-320px,-45vw);text-align:center;color:#fff;
  animation:mjRoll var(--ms) linear forwards}
.mj-roll p{margin:0 0 3.2vh}
.mj-roll small{display:block;font:600 12px/1.3 "Segoe UI",sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#d4af37}
.mj-roll b{display:block;font:700 clamp(18px,2.4vw,28px)/1.25 Georgia,serif;color:#fff}
.mj-roll p:first-child b{font-size:clamp(30px,5vw,60px);color:#f5d76e;text-shadow:0 0 18px rgba(245,215,110,.6)}
.mj-roll p:last-child b{font:italic 600 clamp(16px,2vw,22px)/1.4 Georgia,serif;color:#f5d76e}
.mj-banner{display:none}
.mj-wall.is-long>b{font-size:clamp(22px,4.2vw,62px)}
.mj-cake{position:relative;display:block;aspect-ratio:360 / 419}
.mj-cake img{position:absolute;inset:0;width:100%;height:100%;-webkit-user-drag:none}
.mj-troupe .mj-cake{flex:none;height:58%;align-self:flex-end;filter:drop-shadow(0 0 18px rgba(255,200,150,.5))}
.mj-cake .mj-flame{animation:mjCandle .22s ease-in-out infinite alternate;transition:opacity .25s}
.mj-cake .mj-flame.is-out{opacity:0;animation:none}
.mj-smoke{position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:rgba(225,225,235,.8);filter:blur(2px);
  animation:mjSmoke 1.4s ease-out forwards}
.mj-troupe .mj-guest{filter:drop-shadow(0 0 14px rgba(255,240,200,.5))}
.mj-troupe.is-bow.is-team{height:min(40vh,380px,21vw);gap:.5vw}
.mj-troupe.is-bow.is-team::before{width:min(96vw,1500px)}
.mj-cameo{position:fixed;bottom:0;z-index:9004;pointer-events:none;transform-origin:50% 100%;animation:mjCameo var(--ms) ease both;
  filter:drop-shadow(0 0 16px rgba(255,240,200,.65))}
.mj-cameo .mj-dancer{height:100%}
.mj-sequins{position:fixed;inset:0;z-index:9002;pointer-events:none;overflow:hidden;animation:mjFade var(--ms) ease both}
.mj-sequins i{position:absolute;top:-16px;width:var(--s);height:var(--s);border-radius:50%;box-shadow:0 0 6px rgba(255,255,255,.8);
  background:radial-gradient(circle at 35% 30%,#fff,var(--c) 45%,#80808f 100%);animation:mjSequin var(--d) linear var(--dl) infinite}
.mj-win.is-zombie{transform-origin:50% 100%;animation:mjShamble 1.4s ease-in-out infinite;box-shadow:0 0 0 2px #5a8f3a,0 14px 34px rgba(40,90,20,.55)}
.mj-win.is-zombie .mj-pic,.mj-win.is-zombie .mj-bar{filter:hue-rotate(75deg) saturate(.75) brightness(.95)}
.mj-win.is-zombie.is-buried{animation:mjBury .7s ease-in forwards}
.mj-win.is-danceoff{width:min(420px,calc(100vw - 16px))}
.mj-pic.is-danceoff{display:flex;align-items:flex-end;justify-content:space-around;height:230px;
  background:radial-gradient(ellipse 22% 7% at 25% 95%,rgba(212,175,55,.55),transparent 80%),radial-gradient(ellipse 22% 7% at 75% 95%,rgba(212,175,55,.55),transparent 80%),
  radial-gradient(circle at 50% 30%,#3a2a55,#0b0b0d 75%)}
.mj-lane{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;transition:translate 1.2s ease-in,opacity 1.2s ease-in}
.mj-lane .mj-dancer{height:86%;margin:0}
.mj-lane b{margin:2px 0 4px;font:700 11px/1.2 "Segoe UI",sans-serif;color:#f5d76e;letter-spacing:.05em;text-transform:uppercase}
.mj-vs{align-self:center;font:900 italic 30px/1 Impact,"Arial Black",sans-serif;color:#e0262c;-webkit-text-stroke:1px #fff}
.mj-lane.is-out{opacity:0}
.mj-lane.is-out.is-left{translate:-130% 0}
.mj-lane.is-out.is-right{translate:130% 0}
.mj-lane.is-winner::before{content:"WINNER";position:absolute;top:6px;left:50%;z-index:2;transform:translateX(-50%) rotate(-6deg);padding:3px 8px;border-radius:4px;
  background:#d4af37;color:#111;font:900 12px/1 "Segoe UI",sans-serif;letter-spacing:.1em}
.mj-balloons{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.mj-balloons i{position:absolute;bottom:-90px;width:46px;height:58px;border-radius:50% 50% 46% 46%;
  background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.75),var(--c) 42%);animation:mjBalloon var(--d) ease-in var(--dl) both}
.mj-balloons i::after{content:"";position:absolute;left:50%;top:100%;width:1px;height:60px;background:rgba(255,255,255,.55)}
.mj-vinyl{position:relative;flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center;border-radius:6px 0 0 6px;
  background:radial-gradient(circle,#2e2a3a,#0b0b0d 72%)}
.mj-pic.is-flip .mj-vinyl{border-radius:0 6px 6px 0}
.mj-vinyl img{width:min(190px,92%);height:auto;animation:mjSpin 1.8s linear infinite;-webkit-user-drag:none}
.mj-vinyl span{position:absolute;left:50%;top:50%;width:62px;transform:translate(-50%,-50%);font:700 8px/1.2 "Segoe UI",sans-serif;color:#f5d76e;
  text-align:center;letter-spacing:.05em;text-transform:uppercase;text-shadow:0 1px 2px #000}
.mj-micdrop{position:fixed;z-index:9005;width:70px;pointer-events:none;animation:mjMicFall .7s cubic-bezier(.5,0,1,1) both}
.mj-micdrop img{display:block;width:100%;height:auto;filter:drop-shadow(0 6px 8px rgba(0,0,0,.4));-webkit-user-drag:none}
.mj-micdrop b{position:absolute;left:50%;bottom:108%;transform:translateX(-50%);white-space:nowrap;font:900 26px/1 Impact,"Arial Black",sans-serif;
  color:#fff;-webkit-text-stroke:1.5px #000;opacity:0;animation:mjMicTag ${MICDROP_MS}ms steps(1) both}
.mj-spot{position:fixed;inset:0;z-index:9003;pointer-events:none;--x:50vw;--y:55vh;animation:mjFade var(--ms) ease both;
  background:radial-gradient(circle 160px at var(--x) var(--y),rgba(255,236,170,.16),rgba(255,226,140,.06) 72%,rgba(6,3,14,.6) 100%)}
.mj-spot img{position:absolute;top:-30px;left:50%;width:200px;margin-left:-100px;mix-blend-mode:screen;-webkit-user-drag:none}
.mj-spot span{position:absolute;top:150px;left:50%;transform:translateX(-50%);white-space:nowrap;font:800 22px/1 Georgia,serif;color:#f5d76e;
  letter-spacing:.06em;text-shadow:0 0 14px rgba(245,215,110,.8),0 2px 0 #000}
.mj-shoes{position:fixed;left:0;bottom:6px;z-index:9004;width:120px;pointer-events:none;animation:mjShoes ${SHOES_MS}ms linear both}
.mj-shoes img{display:block;width:100%;height:auto;filter:drop-shadow(0 6px 6px rgba(0,0,0,.35));animation:mjStep .35s ease-in-out infinite alternate;
  -webkit-user-drag:none}
.mj-shades{position:fixed;left:50%;top:0;z-index:9004;width:300px;margin-left:-150px;pointer-events:none;text-align:center;
  animation:mjShades ${SHADES_MS}ms linear both}
.mj-shades img{display:block;width:100%;height:auto;filter:drop-shadow(0 8px 10px rgba(0,0,0,.4));-webkit-user-drag:none}
.mj-shades b{display:block;margin-top:10px;font:900 40px/1 Impact,"Arial Black",sans-serif;color:#fff;-webkit-text-stroke:2px #000;
  letter-spacing:.04em;opacity:0;animation:mjMicTag ${SHADES_MS}ms steps(1) both}
.mj-win.is-party,.mj-win.is-outfit{width:min(420px,calc(100vw - 16px))}
.mj-pic.is-cake{display:flex;align-items:flex-end;justify-content:center;height:230px;overflow:hidden;
  background:radial-gradient(circle at 50% 30%,#fff0f7,#ff9ccf 75%)}
.mj-pic.is-cake .mj-cake{height:84%;margin-right:90px}
.mj-pic.is-cake .mj-dancer{position:absolute;right:6px;bottom:0;height:100%;margin:0;transition:translate 1.8s linear}
.mj-pic.is-cake.is-blowing .mj-dancer{translate:calc(-1 * var(--across,260px)) 0}
.mj-confetti{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:3}
.mj-confetti i{position:absolute;top:-12px;width:7px;height:11px;background:var(--c);animation:mjConfetti var(--d) linear var(--dl) both}
.mj-win.is-kaity{width:min(370px,calc(100vw - 16px))}
.mj-status{margin:0;padding:0 0 0 18px;font-size:12px;line-height:1.5}
.mj-card{position:relative;margin:0;padding:14px 14px 12px;text-align:center;border-radius:10px;color:#3b2f0b;overflow:hidden;
  background:radial-gradient(circle at 0 0,rgba(255,170,205,.55) 0 46px,transparent 47px),radial-gradient(circle at 100% 100%,rgba(255,170,205,.55) 0 46px,transparent 47px),
  linear-gradient(160deg,#fffaf3,#fde8ef 55%,#fbe9c6);box-shadow:inset 0 0 0 3px #d4af37,inset 0 0 0 6px #fffaf3,inset 0 0 0 7px #d4af37}
.mj-card::before,.mj-card::after{content:"\\273F";position:absolute;font-size:22px;color:#e0527f;line-height:1}
.mj-card::before{top:8px;left:10px}
.mj-card::after{bottom:8px;right:10px;color:#d4af37}
.mj-card-top{position:relative;display:flex;align-items:flex-end;gap:6px;min-height:150px}
.mj-card-kaity{flex:none;height:150px;transition:translate 1.6s ease-in,opacity 1.6s ease-in}
.mj-card-kaity.is-leaving{translate:280px 0;opacity:0}
.mj-card-head{flex:1;text-align:left;padding-bottom:8px}
.mj-card b{display:block;font:700 30px/1.05 "Segoe Script","Brush Script MT","Comic Sans MS",cursive;color:#b0174f;text-shadow:0 1px 0 #fff}
.mj-card small{display:block;margin-top:4px;font:600 11px/1.2 "Segoe UI",sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#a07a12}
.mj-card p{margin:8px 0 10px;font:italic 14px/1.4 Georgia,serif}
.mj-card ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;justify-content:center;gap:4px 18px;
  font:19px/1.25 "Segoe Script","Brush Script MT","Comic Sans MS",cursive;color:#1d3f8a}
.mj-card li:nth-child(3n+1){rotate:-3deg}
.mj-card li:nth-child(3n+2){rotate:2deg;color:#8a1538}
.mj-card li:nth-child(3n){rotate:-1deg;color:#2f6b3a}
.mj-card li.is-new{color:#b0174f;animation:mjWrite 1.1s steps(16) both}
.mj-card li.is-new::after{content:" \\2665";color:#e0527f}
.mj-card-items{display:flex;justify-content:center;align-items:flex-end;gap:12px;margin-top:10px}
.mj-card-items img{height:30px;width:auto;-webkit-user-drag:none}
.mj-card-hearts{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.mj-card-hearts i{position:absolute;bottom:-20px;font-style:normal;font-size:var(--s);color:var(--c);opacity:0;animation:mjHeartUp var(--d) ease-in var(--dl) infinite}
.mj-win.is-waving{transform-origin:50% 100%;animation:mjWave .25s ease-in-out 4 alternate}
.mj-outfit{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px;background:#141018;border-radius:6px}
.mj-win .mj-outfit button{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0;height:auto;padding:8px 4px;
  border-radius:10px;background:#231c2b;color:#f5d76e;box-shadow:inset 0 0 0 1px #3a3044;font-size:11px;line-height:1.2}
.mj-win .mj-outfit button:hover{background:#2e2538}
.mj-outfit button img{height:52px;width:auto;max-width:100%;object-fit:contain;-webkit-user-drag:none}
.mj-win .mj-outfit button.is-on{background:#3b2f0b;box-shadow:inset 0 0 0 2px #d4af37}
.mj-outfit button.is-on::after{content:"\\2713";position:absolute;top:4px;right:8px;color:#52e06a;font-weight:900}
html.mj-concert :is(.mj-moon,.mj-bat,.mj-disco,.mj-spots,.mj-snow,.mj-sand){z-index:10002}
html.mj-concert .mj-sky{display:none}
html.mj-concert .mj-moon{right:auto;left:32px;top:64px}
.mj-curtain{position:absolute;top:0;bottom:0;width:50.5%;pointer-events:auto;box-shadow:inset 0 -60px 80px rgba(0,0,0,.45);
  background:repeating-linear-gradient(90deg,#5a0610 0 18px,#8e0f1d 18px 34px,#b3172a 34px 42px,#8e0f1d 42px 54px,#5a0610 54px 64px);
  transition:transform 1.4s cubic-bezier(.6,0,.2,1)}
.mj-curtain.is-left{left:0}
.mj-curtain.is-right{right:0}
.mj-stage.is-open .mj-curtain{pointer-events:none}
.mj-stage.is-open .mj-curtain.is-left{transform:translateX(calc(-100% + 5vw))}
.mj-stage.is-open .mj-curtain.is-right{transform:translateX(calc(100% - 5vw))}
.mj-stage.is-gone .mj-curtain.is-left{transform:translateX(-101%)}
.mj-stage.is-gone .mj-curtain.is-right{transform:translateX(101%)}
.mj-stage.is-gone .mj-lights,.mj-stage.is-gone .mj-troupe{opacity:0}
.mj-troupe{transition:opacity .6s}
.mj-marquee{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);font:800 clamp(28px,6vw,64px)/1.1 Georgia,serif;color:#f5d76e;
  text-align:center;letter-spacing:.06em;text-shadow:0 0 18px rgba(245,215,110,.8),0 3px 0 #000;transition:opacity .6s}
.mj-marquee small{display:block;margin-top:10px;font:600 clamp(13px,1.6vw,18px)/1.2 "Segoe UI",sans-serif;letter-spacing:.12em;color:#fff}
.mj-stage.is-open .mj-marquee{opacity:0}
.mj-lights{transition:opacity .6s}
.mj-lights i{position:absolute;top:-6%;left:var(--x);width:24vw;height:115%;transform-origin:50% 0;mix-blend-mode:screen;
  background:linear-gradient(180deg,var(--c),transparent 88%);clip-path:polygon(46% 0,54% 0,100% 100%,0 100%);
  animation:mjBeam var(--t) ease-in-out infinite alternate}
.mj-crowd{position:fixed;left:0;right:0;bottom:-4px;z-index:10003;height:26vh;pointer-events:none}
.mj-crowd svg{display:block;width:100%;height:100%}
.mj-crowd .mj-fan{animation:mjBob .42s ease-in-out infinite alternate}
.mj-crowd .mj-arm{animation:mjWave 1.1s ease-in-out infinite alternate}
.mj-leave{position:fixed;top:84px;right:16px;z-index:10004;font:600 12px/1 "Segoe UI",sans-serif;color:#0b0b0d;background:#f5d76e;
  border:0;border-radius:999px;padding:9px 14px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4)}
.mj-win.is-encore{width:min(400px,calc(100vw - 16px))}
.mj-win.is-ticket{width:min(450px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto}
.mj-ticket{position:relative;display:flex;border-radius:10px;overflow:hidden;color:#f4f1ea;border:1px solid #d4af37;
  background:radial-gradient(circle at 82% 30%,rgba(245,215,110,.22),transparent 55%),
  repeating-linear-gradient(135deg,rgba(255,255,255,.03) 0 6px,transparent 6px 12px),linear-gradient(135deg,#1b1406,#3a2a06 45%,#120d03);
  box-shadow:inset 0 0 0 4px #0b0b0d,inset 0 0 0 5px rgba(212,175,55,.5)}
.mj-ticket::before,.mj-ticket::after{content:"";position:absolute;right:48px;width:18px;height:18px;border-radius:50%;background:#0b0b0d;
  border:1px solid #d4af37;z-index:2}
.mj-ticket::before{top:-10px}
.mj-ticket::after{bottom:-10px}
.mj-ticket-main{position:relative;flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;padding:13px 92px 12px 15px}
.mj-ticket-top{display:flex;gap:10px}
.mj-ticket small{font-size:10px;letter-spacing:.12em;color:#d4af37;text-transform:uppercase}
.mj-ticket-main>b{margin-top:2px;font:800 23px/1.05 Georgia,serif;letter-spacing:.04em;color:#f5d76e;
  background:linear-gradient(90deg,#d4af37,#fff6cf 25%,#f5d76e 50%,#fff6cf 75%,#d4af37);background-size:300% 100%;
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:mjSequin 5s linear infinite}
.mj-ticket-admit{margin-top:6px;font:italic 12px/1 Georgia,serif;color:#ccc}
.mj-ticket strong{font:700 18px/1.2 Georgia,serif;color:#fff;overflow-wrap:anywhere}
.mj-ticket em{font-size:11px;color:#ccc;font-style:normal}
.mj-ticket-row{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:7px;font-size:9px;color:#d4af37;text-transform:uppercase;letter-spacing:.08em}
.mj-ticket-row b{display:block;font:700 13px/1.25 "Segoe UI",sans-serif;color:#fff;letter-spacing:0;text-transform:none}
.mj-ticket-foot{display:flex;align-items:flex-end;gap:10px;margin-top:9px}
.mj-barcode{display:block;flex:none;width:140px;height:26px;background-color:#fff;border:3px solid #fff;border-radius:2px}
.mj-ticket-no{font:600 10px/1.2 Consolas,"Courier New",monospace;color:#d4af37;letter-spacing:.06em}
.mj-ticket-guy{position:absolute;right:0;bottom:0;height:132px;pointer-events:none}
.mj-ticket-guy .mj-dancer{height:100%;margin:0;filter:drop-shadow(0 0 10px rgba(245,215,110,.45))}
.mj-ticket-vip{position:absolute;top:10px;right:12px;width:42px;height:42px;border-radius:50%;overflow:hidden;display:flex;align-items:center;
  justify-content:center;font:900 12px/1 Georgia,serif;color:#1b1406;letter-spacing:.06em;z-index:1;transform:rotate(-12deg);
  box-shadow:0 0 0 2px #f5d76e,0 2px 8px rgba(0,0,0,.5)}
.mj-ticket-vip::before{content:"";position:absolute;inset:-30%;z-index:-1;
  background:conic-gradient(#ff9de2,#9dd8ff,#b8ffc4,#fff59d,#ffb38a,#ff9de2);animation:mjSpin 3s linear infinite}
.mj-ticket-stub{position:relative;flex:none;width:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;
  border-left:2px dashed #d4af37;cursor:pointer;background:linear-gradient(180deg,#2a1f05,#3a2a06);
  transition:transform .9s cubic-bezier(.5,-.3,.7,1),opacity .9s}
.mj-ticket-stub:hover{filter:brightness(1.2)}
.mj-ticket-stub span{writing-mode:vertical-rl;font:800 12px/1 Georgia,serif;letter-spacing:.2em;color:#f5d76e}
.mj-ticket-stub b{font:700 11px/1 "Segoe UI",sans-serif;color:#fff}
.mj-ticket-stub i{position:absolute;top:12px;left:-9px;font-style:normal;font-size:13px;line-height:1;color:#f5d76e;background:#2a1f05}
.mj-ticket.is-torn .mj-ticket-stub{transform:translate(40px,170px) rotate(28deg);opacity:0;pointer-events:none}
.mj-ticket-note{margin:0;font-size:11px;color:#d4af37;text-align:center}
.mj-setlist{margin:0;font-size:11px;color:#bbb;text-align:center}
.mj-team{margin:0;display:flex;flex-direction:column;gap:6px;animation:mjIn .4s ease-out}
.mj-team img{display:block;width:100%;height:auto;border-radius:6px;-webkit-user-drag:none}
.mj-dl{align-self:center;color:#f5d76e;font-weight:700}
html.call-open :is(.mj-floor,.mj-sky,.mj-moon,.mj-bat,.mj-sand,.mj-snow,.mj-stage,.mj-crowd,.mj-leave,.mj-disco,.mj-spots,.mj-lean,.mj-sparkles,.mj-peek,.mj-hat,.mj-spot,.mj-shoes,.mj-shades,.mj-micdrop,.mj-cameo,.mj-sequins){display:none}
@keyframes mjIn{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes mjSequin{from{background-position:0 0}to{background-position:300% 0}}
@keyframes mjDance{from{transform:rotate(calc(-5deg * var(--amp,1))) translateY(0)}to{transform:rotate(calc(5deg * var(--amp,1))) translateY(calc(-8px * var(--amp,1)))}}
@keyframes mjTile{0%{opacity:.9;transform:scale(.9)}100%{opacity:0;transform:scale(1)}}
@keyframes mjFade{0%{opacity:0}10%,88%{opacity:1}100%{opacity:0}}
@keyframes mjBat{from{transform:translate(-60px,var(--y))}to{transform:translate(calc(100vw + 60px),calc(var(--y) - 40px))}}
@keyframes mjFlap{to{transform:scaleY(.45)}}
@keyframes mjShuffle{from{translate:-3px 0;rotate:-5deg}to{translate:3px 0;rotate:5deg}}
@keyframes mjGray{0%,100%{filter:none}8%,92%{filter:grayscale(1) contrast(1.1)}}
@keyframes mjGold{0%,100%{filter:none}5%,95%{filter:sepia(.7) saturate(1.9) hue-rotate(-10deg) brightness(1.03)}}
@keyframes mjMirror{0%,100%{scale:1 1}18%,82%{scale:-1 1}}
@keyframes mjDrop{to{transform:translateY(calc(100vh + 20px))}}
@keyframes mjSnow{to{transform:translate(var(--dx),calc(100vh + 24px))}}
@keyframes mjBeam{from{rotate:-24deg}to{rotate:24deg}}
@keyframes mjBob{to{transform:translateY(-7px)}}
@keyframes mjHop{from{transform:translateY(0)}to{transform:translateY(-2.5%)}}
@keyframes mjPopIn{from{transform:scale(0);opacity:0}to{transform:none;opacity:1}}
@keyframes mjWiggle{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg) scale(1.06)}}
@keyframes mjShake{0%,100%{translate:0}20%,60%{translate:-9px 0}40%,80%{translate:9px 0}}
@keyframes mjMoonwalk{0%{translate:0 0}12%{translate:8px 0}100%{translate:var(--mw,-110vw) 0}}
@keyframes mjStep{from{transform:none}to{transform:translateY(-5px) rotate(-1.5deg)}}
@keyframes mjDiscoSpin{to{background-position:9px 0,0 0,0 0}}
@keyframes mjTwinkle{from{opacity:.2;transform:scale(.6)}to{opacity:1;transform:scale(1.3)}}
@keyframes mjDiscoDrop{0%,100%{translate:0 -260px}12%,88%{translate:0 0}}
@keyframes mjSpin{to{rotate:360deg}}
@keyframes mjLean{0%{transform:translateY(105%)}15%{transform:none}35%,62%{transform:rotate(var(--tilt,-28deg))}78%{transform:none}100%{transform:translateY(105%)}}
@keyframes mjTag{0%,30%{opacity:0}38%,60%{opacity:1}68%,100%{opacity:0}}
@keyframes mjSparkle{from{opacity:1;transform:scale(1)}to{opacity:0;transform:translateY(-18px) scale(.4) rotate(90deg)}}
@keyframes mjInDrop{from{transform:translateY(-110vh)}to{transform:none}}
@keyframes mjInSlide{from{transform:translateX(var(--from,-110vw))}to{transform:none}}
@keyframes mjInSpin{from{transform:rotate(-540deg) scale(.1);opacity:0}to{transform:none;opacity:1}}
@keyframes mjInGlitch{0%{transform:translate(-14px,0) skewX(12deg);filter:hue-rotate(90deg) saturate(3);opacity:.4}25%{transform:translate(10px,-4px) skewX(-8deg);filter:invert(1)}
  50%{transform:translate(-6px,3px);filter:hue-rotate(-90deg) saturate(3)}75%{transform:translate(4px,0) skewX(4deg);filter:none}100%{transform:none;filter:none;opacity:1}}
@keyframes mjInStomp{0%{transform:scale(2.2);opacity:0}60%{transform:scale(.94);opacity:1}100%{transform:none}}
@keyframes mjInSwing{0%{transform:rotate(-70deg)}40%{transform:rotate(25deg)}65%{transform:rotate(-12deg)}85%{transform:rotate(5deg)}100%{transform:none}}
@keyframes mjPeekL{0%,100%{transform:translateX(-100%)}22%,72%{transform:translateX(-40%) rotate(12deg)}47%{transform:translateX(-36%) rotate(17deg)}}
@keyframes mjPeekR{0%,100%{transform:translateX(100%)}22%,72%{transform:translateX(40%) rotate(-12deg)}47%{transform:translateX(36%) rotate(-17deg)}}
@keyframes mjPeekB{0%,100%{transform:translateY(100%)}22%,72%{transform:translateY(55%)}47%{transform:translateY(50%) rotate(-4deg)}}
@keyframes mjPeekT{0%,100%{transform:translateY(-100%)}22%,72%{transform:translateY(-55%)}47%{transform:translateY(-50%) rotate(4deg)}}
@keyframes mjHat{0%{transform:translate(-140px,0) rotate(0)}50%{transform:translate(calc(50vw - 55px),-90px) rotate(540deg)}100%{transform:translate(calc(100vw + 140px),30px) rotate(1080deg)}}
@keyframes mjHatBack{0%{transform:translate(calc(100vw + 140px),0) rotate(0)}50%{transform:translate(calc(50vw - 55px),-90px) rotate(-540deg)}100%{transform:translate(-140px,30px) rotate(-1080deg)}}
@keyframes mjWall{from{background-position:0% 50%}to{background-position:100% 50%}}
@keyframes mjEq{from{height:12%}to{height:100%}}
@keyframes mjBlink{from{opacity:.35}to{opacity:1}}
@keyframes mjWave{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}
@keyframes mjRoll{from{transform:translateY(0)}to{transform:translateY(calc(-100% - 100vh))}}
@keyframes mjCandle{from{opacity:.8}to{opacity:1}}
@keyframes mjWrite{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes mjHeartUp{0%{transform:translateY(0) scale(.6);opacity:0}15%{opacity:.9}100%{transform:translateY(-330px) scale(1.15);opacity:0}}
.mj-troupe .mj-teamdance{filter:drop-shadow(0 0 12px rgba(255,240,200,.4))}
.mj-troupe.is-solo .mj-star{filter:drop-shadow(0 0 22px rgba(255,236,170,.7))}
.mj-stage .mj-troupe.is-solo{height:min(52vh,480px)}
@keyframes mjSmoke{from{transform:none;opacity:.9}to{transform:translateY(-34px) scale(2.2);opacity:0}}
@keyframes mjCameo{0%{transform:scale(0)}8%{transform:scale(1.08)}12%,88%{transform:scale(1)}100%{transform:scale(0) rotate(200deg)}}
@keyframes mjSequin{from{transform:translate(0,0) rotateY(0)}to{transform:translate(var(--dx),calc(100vh + 30px)) rotateY(1080deg)}}
@keyframes mjShamble{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(2.5deg) translateX(8px)}}
@keyframes mjBury{to{transform:translateY(140px) rotate(-10deg);opacity:0}}
@keyframes mjBalloon{to{transform:translate(var(--dx),calc(-100vh - 160px))}}
@keyframes mjConfetti{to{transform:translate(var(--dx),260px) rotate(540deg)}}
@keyframes mjMicFall{from{transform:translateY(0) rotate(0)}to{transform:translateY(var(--fall)) rotate(16deg)}}
@keyframes mjMicTag{0%,31%{opacity:0}32%,100%{opacity:1}}
@keyframes mjShoes{from{transform:translateX(calc(100vw + 20px))}to{transform:translateX(-150px)}}
@keyframes mjShades{0%{transform:translateY(-140px);opacity:1}30%,85%{transform:translateY(34vh);opacity:1}100%{transform:translateY(34vh);opacity:0}}
@media (prefers-reduced-motion:reduce){.mj-win,.mj-win.mj-win,.mj-bar,.mj-win.is-dancer .mj-pic>*,.mj-lights i,.mj-crowd .mj-fan,.mj-crowd .mj-arm,.mj-team,.mj-dancer,
  .mj-caro,.mj-bubble,.mj-ball,.mj-ball::after,.mj-ticket-vip::before,.mj-ticket-main>b,.mj-wall,.mj-eq i,.mj-truss i,.mj-hopper,.mj-petals i{animation:none}
  .mj-flame,.mj-vinyl img,.mj-shoes img,.mj-balloons i,.mj-confetti i,.mj-win.is-waving,.mj-win.is-zombie,.mj-card li.is-new{animation:none}
  .mj-card-hearts{display:none}
  .mj-lean,.mj-peek,.mj-hat,.mj-spot,.mj-shoes,.mj-shades,.mj-micdrop,.mj-cameo,.mj-sequins{display:none}.mj-roll{animation:none;top:6vh}
  html.mj-night :is(button,.btn){animation:none}.mj-frame,.mj-win.is-dancer.is-done{transition:opacity .4s}}`;
    document.head.append(style);
  }

  /* ---------- pop-up windows ---------- */

  // Keeps a window fully on screen.
  function place(win, x, y) {
    const maxX = Math.max(0, window.innerWidth - win.offsetWidth);
    const maxY = Math.max(0, window.innerHeight - win.offsetHeight);
    win.style.left = Math.round(Math.min(Math.max(0, x), maxX)) + "px";
    win.style.top = Math.round(Math.min(Math.max(0, y), maxY)) + "px";
  }
  const center = (win) => place(win, (window.innerWidth - win.offsetWidth) / 2, (window.innerHeight - win.offsetHeight) / 2);

  function draggable(win, bar) {
    bar.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("button")) return;
      const dx = e.clientX - win.offsetLeft;
      const dy = e.clientY - win.offsetTop;
      bar.setPointerCapture(e.pointerId);
      const move = (ev) => place(win, ev.clientX - dx, ev.clientY - dy);
      const stop = () => {
        bar.removeEventListener("pointermove", move);
        bar.removeEventListener("pointerup", stop);
        bar.removeEventListener("pointercancel", stop);
      };
      bar.addEventListener("pointermove", move);
      bar.addEventListener("pointerup", stop);
      bar.addEventListener("pointercancel", stop);
    });
  }

  const onClose = new WeakMap(); // what to do when a window closes
  function whenClosed(win, fn) {
    if (!onClose.has(win)) onClose.set(win, []);
    onClose.get(win).push(fn);
  }
  function closeWin(win) {
    win.remove();
    open.delete(win);
    const then = onClose.get(win);
    if (then) {
      onClose.delete(win);
      then.forEach((fn) => fn());
    }
  }

  // An empty window: title bar with an X, a body and a row of buttons. Null when too many are open already.
  function makeWindow(extraClass = "") {
    if (open.size >= MAX_OPEN) return null;
    injectStyles();
    const win = el("div", ["mj-win", extraClass].filter(Boolean).join(" "));
    win.setAttribute("role", "alertdialog");
    win.setAttribute("aria-label", "Michael Jackson day pop-up");
    win.innerHTML = '<div class="mj-bar"><span></span><button type="button" class="mj-x" aria-label="Close">&times;</button></div>' +
      '<div class="mj-body"></div><div class="mj-actions"></div>';
    draggable(win, win.querySelector(".mj-bar"));
    return win;
  }
  const setTitle = (win, text) => { win.querySelector(".mj-bar span").textContent = text; };
  function setButtons(win, labels) {
    const row = win.querySelector(".mj-actions");
    row.innerHTML = labels.map(() => '<button type="button"></button>').join("");
    row.querySelectorAll("button").forEach((b, i) => { b.textContent = labels[i]; b.dataset.mjButton = labels[i]; });
  }
  function show(win, x, y) {
    document.body.append(win);
    open.add(win);
    place(win, x != null ? x : rand(0, window.innerWidth - win.offsetWidth), y != null ? y : rand(0, window.innerHeight - 380));
  }
  // Each pop-up arrives its own way: pops, drops from the top, slides in from a side, spins, glitches, stomps or swings.
  function enter(win) {
    const how = pick(ENTRANCES);
    win.classList.add(how);
    if (how === "in-slide") win.style.setProperty("--from", Math.random() < 0.5 ? "-110vw" : "110vw");
  }

  // A window for a song: its title, and a line saying which song it comes from.
  function songWin(song, cls, title) {
    const win = makeWindow(["is-" + song.id, cls].filter(Boolean).join(" "));
    if (!win) return null;
    setTitle(win, title || pick(song.titles));
    const now = el("div", "mj-now");
    now.textContent = `\u266B ${song.title} \u00B7 ${song.album}, ${song.year}`;
    win.querySelector(".mj-body").append(now);
    return win;
  }
  // The box every pose of a song fits in (as wide as the widest, feet on the same line), worked out once per song.
  const boxes = {};
  function poseBox(id) {
    if (boxes[id]) return boxes[id];
    const frames = POSES[id].map((p) => {
      const xs = p.filter((_, i) => i % 2 === 0);
      const ys = p.filter((_, i) => i % 2 === 1);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    });
    const top = Math.min(...frames.map((f) => f.y0));
    const h = Math.max(...frames.map((f) => f.y1)) - top;
    const w = Math.max(...frames.map((f) => f.x1 - f.x0));
    boxes[id] = { frames, top, h, w };
    return boxes[id];
  }

  // Him dancing in a song's outfit: one pose of the four at a time, the next on every beat (each pose is the song's
  // picture, moved and clipped to that pose's outline). start: the pose to begin with; still: just that one pose.
  // Returns { el, stop, setSpeed }, or null when the song has no poses.
  function dancer(id, { bpm = 110, start = 0, still = false, onError = null } = {}) {
    if (!POSES[id]) return null;
    const box = poseBox(id);
    const wrap = el("span", "mj-dancer" + (still ? " is-still" : ""));
    wrap.setAttribute("aria-hidden", "true");
    wrap.setAttribute("style", `aspect-ratio:${box.w} / ${box.h}`);
    const pct = (n) => Math.round(n * 1000) / 1000 + "%";
    const imgs = POSES[id].map((poly, i) => {
      const f = box.frames[i];
      const img = el("img");
      img.alt = "";
      img.draggable = false;
      const pts = [];
      for (let k = 0; k < poly.length; k += 2) pts.push(`${pct((poly[k] / SHEET.w) * 100)} ${pct((poly[k + 1] / SHEET.h) * 100)}`);
      img.setAttribute("style", `width:${pct((SHEET.w / box.w) * 100)};left:${pct((-((f.x0 + f.x1) / 2 - box.w / 2) / box.w) * 100)};` +
        `top:${pct((-box.top / box.h) * 100)};clip-path:polygon(${pts.join(",")})`);
      img.src = `mj/${id}.webp`;
      wrap.append(img);
      return img;
    });
    let at = start % imgs.length;
    let speed = 1;
    let timer = 0;
    let shown = false;
    const showPose = () => imgs.forEach((img, i) => img.classList.toggle("is-on", i === at));
    const stop = () => { clearInterval(timer); timer = 0; };
    const run = () => {
      stop();
      const beat = 60000 / bpm / speed;
      wrap.style.setProperty("--beat", Math.round(beat) + "ms");
      wrap.dataset.speed = String(speed);
      if (still || reducedMotion()) return;
      timer = setInterval(() => {
        if (wrap.isConnected) shown = true;
        else if (shown) { stop(); return; } // taken off the screen some other way
        at = (at + 1) % imgs.length;
        showPose();
      }, beat);
    };
    if (onError) imgs[0].addEventListener("error", () => { stop(); onError(); }, { once: true });
    showPose();
    run();
    return { el: wrap, stop, setSpeed(x) { speed = x; run(); }, pose: () => at };
  }

  // A flipbook: pictures of one figure (feet on the same line), one at a time, the next every beat ms. order: the
  // pictures' order (indexes), looped unless loop is false (then it stays on the last). Returns { el, stop }.
  function flipbook(pics, { beat = 520, order = null, loop = true, cls = "" } = {}) {
    const wrap = el("span", ["mj-flip", cls].filter(Boolean).join(" "));
    wrap.setAttribute("aria-hidden", "true");
    const w = Math.max(...pics.map((p) => p.w));
    const h = Math.max(...pics.map((p) => p.h));
    wrap.style.setProperty("aspect-ratio", `${w} / ${h}`);
    const imgs = pics.map((p) => {
      const img = el("img");
      img.alt = "";
      img.draggable = false;
      img.style.height = Math.round((p.h / h) * 1000) / 10 + "%";
      img.src = p.src;
      wrap.append(img);
      return img;
    });
    const seq = order || pics.map((_, i) => i);
    let at = 0;
    let timer = 0;
    let shown = false;
    const showPic = () => imgs.forEach((img, i) => img.classList.toggle("is-on", i === seq[at]));
    const stop = () => { clearInterval(timer); timer = 0; };
    showPic();
    if (!reducedMotion() && seq.length > 1) {
      timer = setInterval(() => {
        if (wrap.isConnected) shown = true;
        else if (shown) { stop(); return; }
        if (!loop && at === seq.length - 1) { stop(); return; }
        at = (at + 1) % seq.length;
        showPic();
      }, beat);
    }
    return { el: wrap, stop };
  }
  // The pharaoh Caro dancing: her six poses, one per beat.
  const caroDancer = (bpm = 108) => flipbook(CARO_DANCE, { beat: Math.round(60000 / bpm), cls: "mj-caro-dance" });

  // The song's dancer, or its drawing when it has no poses (or the picture fails to load). meme: a picture for him to
  // dance beside; caro: the pharaoh Caro dances beside him too; flip: him (and her) on the meme's left. Don't Stop's
  // dancer gets a little disco ball over him.
  function addPic(win, song, { start = 0, meme = null, caro = false, flip = false } = {}) {
    const box = el("span", "mj-pic");
    const art = () => { box.className = "mj-pic is-art"; box.innerHTML = ART[song.art]; };
    const d = dancer(song.id, { bpm: song.bpm, start, onError: art });
    if (d) {
      box.classList.add("is-dance");
      if (meme) {
        const img = el("img", "mj-meme");
        img.alt = "";
        img.draggable = false;
        img.addEventListener("error", () => {
          img.remove();
          if (!caro) { box.classList.remove("is-combo"); win.classList.remove("is-combo"); }
        }, { once: true });
        img.src = meme;
        box.classList.add("is-combo");
        win.classList.add("is-combo");
        if (flip) box.classList.add("is-flip");
        box.append(img);
      }
      if (song.id === "dontstop") box.append(el("i", "mj-ball"));
      box.append(d.el);
      whenClosed(win, d.stop);
      if (caro) {
        const her = caroDancer(song.bpm);
        box.append(her.el);
        box.classList.add("is-combo", "has-caro");
        win.classList.add("is-combo", "has-caro");
        whenClosed(win, her.stop);
      }
    } else {
      art();
    }
    win.querySelector(".mj-body").append(box);
    return d;
  }
  // A sticker on the pop-up's picture: the song's own, or one of the general ones.
  function addSticker(win, song) {
    const box = win.querySelector(".mj-pic");
    if (!box) return;
    const s = el("span", "mj-sticker");
    s.textContent = SONG_STICKERS[song.id] && Math.random() < 0.5 ? SONG_STICKERS[song.id] : pick(STICKERS);
    s.style.setProperty("--r", Math.round(rand(-14, 14)) + "deg");
    s.style.setProperty("--c", pick(["#e0262c", "#c99a1e", "#ff3da5", "#138a8a", "#5b3cc4"]));
    box.append(s);
  }
  // The memes a song's pop-ups can show: its own, or else those of the songs on the same album.
  function memesFor(song) {
    if (SONG_MEMES[song.id]) return SONG_MEMES[song.id];
    return SONGS.filter((s) => s.album === song.album && SONG_MEMES[s.id]).flatMap((s) => SONG_MEMES[s.id]);
  }
  function addText(win, text) {
    const p = el("p", "mj-text");
    p.textContent = text;
    win.querySelector(".mj-body").append(p);
    return p;
  }

  // What some buttons do before the window goes.
  const REACT = {
    Lean: "is-leaning", "Lean further": "is-leaning", "Wave at it": "is-flipping", Wink: "is-flipping",
    "Keep dancing": "is-spinning", Boogie: "is-spinning", Black: "is-black", White: "is-white",
  };
  function leave(win, cls) {
    if (!cls || reducedMotion()) { closeWin(win); return; }
    win.classList.add(cls);
    setTimeout(() => { if (win.isConnected) closeWin(win); }, 700);
  }
  // Drops the mic: the window goes, and his mic falls from where it was to the bottom of the screen, with a thud.
  function micDrop(win) {
    const x = win.offsetLeft + win.offsetWidth / 2 - 35;
    const y = Math.max(0, win.offsetTop + win.offsetHeight - 120);
    closeWin(win);
    if (reducedMotion() || fx.has("micdrop")) return false;
    injectStyles();
    const mic = el("div", "mj-micdrop");
    mic.setAttribute("aria-hidden", "true");
    mic.innerHTML = '<img alt="" draggable="false"><b>MIC DROP</b>';
    mic.querySelector("img").src = ITEM.mic;
    mic.style.left = Math.round(x) + "px";
    mic.style.top = Math.round(y) + "px";
    mic.style.setProperty("--fall", Math.max(0, window.innerHeight - y - 100) + "px");
    document.body.append(mic);
    timedFx("micdrop", MICDROP_MS, () => mic.remove());
    sfx(THUD, 0.68);
    return true;
  }
  // His record spinning in place of a meme, with the song's name on the label; a scratch when the window closes.
  function addVinyl(win, song) {
    const box = win.querySelector(".mj-pic.is-dance");
    if (!box) return false;
    const v = el("span", "mj-vinyl");
    const img = el("img");
    img.alt = "";
    img.draggable = false;
    img.src = ITEM.vinyl;
    const label = el("span");
    label.textContent = song.title;
    v.append(img, label);
    box.prepend(v);
    box.classList.add("is-combo");
    win.classList.add("is-combo", "is-vinyl");
    whenClosed(win, () => sfx(STINGS.bw));
    return true;
  }

  // Moonwalks off the left of the screen, then closes.
  function moonwalk(win) {
    if (reducedMotion()) { closeWin(win); return; }
    sfx(SLIDE);
    setButtons(win, []);
    const text = win.querySelector(".mj-text");
    if (text) text.textContent = "Leaving the only way he knows.";
    win.style.setProperty("--mw", -Math.round(win.offsetLeft + win.offsetWidth + 60) + "px");
    win.classList.add("is-moonwalk");
    setTimeout(() => { if (win.isConnected) closeWin(win); }, MOONWALK_MS);
  }

  // A pop-up with him dancing to the song, beside one of its memes (and in Remember the Time, the pharaoh Caro
  // dancing too), arriving its own way, sometimes with a sticker, and with a sound. start: the pose he starts on.
  // plain: just him (the backing dancers). quiet: no sound (the backing dancers make one between them).
  function pop({ song = current || slotNow(), x, y, text, start = 0, plain = false, quiet = false, vinyl = null } = {}) {
    const win = songWin(song);
    if (!win) return null;
    const spin = !plain && song.id !== "rtt" && (vinyl == null ? Math.random() < VINYL_CHANCE : vinyl);
    const memes = plain || spin ? [] : memesFor(song);
    const meme = memes.length ? pick(memes) : null;
    const flip = Math.random() < FLIP_CHANCE;
    addPic(win, song, { start, meme, caro: !plain && song.id === "rtt", flip });
    if (spin) addVinyl(win, song);
    if (!plain && Math.random() < STICKER_CHANCE) addSticker(win, song);
    addText(win, text || pick(song.lines));
    setButtons(win, pick(song.buttons));
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const label = b.dataset.mjButton;
      // Closed with a button, it sometimes comes back from the dead (often in Thriller).
      if (label && !plain && Math.random() < (song.id === "thriller" ? ZOMBIE_THRILLER : ZOMBIE_CHANCE)) {
        setTimeout(() => { if (!concert && !finished && !switchedOff()) popZombie(song); }, ZOMBIE_AFTER);
      }
      if (label === "Light it up") { // Billie Jean: the floor lights up for half a minute
        closeWin(win);
        lightFloor(FLOOR_SHORT);
      } else if (REACT[label]) leave(win, REACT[label]);
      else if (label && Math.random() < MOONWALK_CHANCE) moonwalk(win); // the X always just closes
      else if (label && Math.random() < MICDROP_CHANCE) micDrop(win);
      else closeWin(win);
    });
    enter(win);
    show(win, x, y);
    if (!quiet) popSound(song, meme);
    return win;
  }

  // Three at once, each a little below and to the right of the last, each a pose apart, like backing dancers.
  function trio(song = current || slotNow()) {
    const step = 34;
    const x = rand(0, window.innerWidth - WIDTH - 3 * step);
    const y = rand(0, window.innerHeight - 380 - 3 * step);
    for (let i = 0; i < 3; i++) setTimeout(() => pop({ song, x: x + i * step, y: y + i * step, start: i, plain: true, quiet: i > 0 }), i * 240);
  }

  // A meme of its own. "No hee hee" is not an accepted answer, and "Retake" on the front camera only makes it worse.
  function popMeme(meme = pick(MEMES), x, y) {
    const win = makeWindow("is-meme");
    if (!win) return null;
    setTitle(win, meme.title);
    const box = el("span", "mj-pic is-meme");
    const img = el("img");
    img.alt = "";
    img.draggable = false;
    img.addEventListener("load", () => place(win, win.offsetLeft, win.offsetTop));
    img.src = meme.src;
    box.append(img);
    if (meme.bubble) {
      const bubble = el("span", "mj-bubble");
      bubble.textContent = meme.bubble;
      box.append(bubble);
    }
    win.querySelector(".mj-body").append(box);
    const text = addText(win, meme.text);
    setButtons(win, meme.buttons);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const shake = () => {
        win.classList.remove("is-shake");
        void win.offsetWidth; // so the shake plays again
        win.classList.add("is-shake");
      };
      const label = b.dataset.mjButton;
      if (label === "No hee hee") {
        text.textContent = "Wrong answer. Try again.";
        setButtons(win, ["Hee hee!"]);
        shake();
        sfx(BUZZER);
        return;
      }
      if (label === "Retake") {
        box.classList.add("is-worse");
        text.textContent = "Retaken. Somehow worse.";
        setButtons(win, ["Delete photo"]);
        shake();
        sfx(SHUTTER);
        return;
      }
      if (label === "Download the picture") {
        const a = el("a");
        a.href = meme.src;
        a.download = "ggo-mj-team.jpg";
        document.body.append(a);
        a.click();
        a.remove();
      }
      if (label && /^hee hee/i.test(label)) heeNow();
      leave(win, label && label !== "OK" ? "is-spinning" : null);
      if (label === "Noclip out") setTimeout(() => peek(), 1200); // he follows you out
    });
    enter(win);
    show(win, x, y);
    if (meme.id === "camera") sfx(SHUTTER);
    else if (meme.id === "backrooms") sfx(VHS);
    heeNow(meme.id === "camera" || meme.id === "backrooms" ? 0.4 : 0.15);
    return win;
  }

  /* ---------- the songs' gags ---------- */

  // Don't Stop 'Til You Get Enough: dances harder with every click (its X counts too) and leaves after ten.
  function popDancer() {
    const song = SONG.dontstop;
    const win = songWin(song, "is-dancer", "dont_stop.exe");
    if (!win) return false;
    const moves = addPic(win, song);
    const text = addText(win, "");
    let clicks = 0;
    const draw = () => {
      text.textContent = clicks
        ? `${clicks} of ${DANCE_CLICKS}. More!`
        : `This one won't stop until it gets enough: ${DANCE_CLICKS} clicks. (Busy? Press Escape.)`;
      win.style.setProperty("--speed", (0.8 / (1 + clicks * 0.3)).toFixed(3) + "s");
      win.style.setProperty("--amp", String(1 + clicks * 0.15));
      if (moves) moves.setSpeed(1 + clicks * 0.35); // and he steps faster too
    };
    setButtons(win, ["Dance!"]);
    draw();
    win.addEventListener("click", (e) => {
      if (!e.target.closest("button") || clicks >= DANCE_CLICKS) return;
      clicks += 1;
      if (clicks < DANCE_CLICKS) { draw(); return; }
      text.textContent = "That's enough. Thank you!";
      setButtons(win, []);
      win.classList.add("is-done");
      setTimeout(() => { if (win.isConnected) closeWin(win); }, 1300);
    });
    show(win);
    return true;
  }

  // Wanna Be Startin' Somethin': fills up, starts something, never says what.
  const STAGES = ["Warming up...", "Stretching...", "Snapping fingers...", "Checking the shoes...", "Almost starting...", "Starting something..."];
  function popStartin() {
    const song = SONG.startin;
    const win = songWin(song, "is-startin", "startin_somethin.exe");
    if (!win) return false;
    addPic(win, song);
    const text = addText(win, STAGES[0]);
    const body = win.querySelector(".mj-body");
    body.insertAdjacentHTML("beforeend", '<div class="mj-progress"><i></i></div><div class="mj-pct">0%</div>');
    const bar = body.querySelector(".mj-progress i");
    const pct = body.querySelector(".mj-pct");
    let done = 0;
    const step = () => {
      if (!win.isConnected) return;
      done = Math.min(100, done + 4 + Math.floor(Math.random() * 9));
      bar.style.width = done + "%";
      pct.textContent = done + "%";
      if (done < 100) {
        text.textContent = STAGES[Math.min(STAGES.length - 1, Math.floor(done / (100 / STAGES.length)))];
        setTimeout(step, rand(350, 750));
      } else {
        text.textContent = "Something has started. Nobody knows what.";
        setButtons(win, ["Stop it", "Let it run"]);
      }
    };
    setButtons(win, []);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mjButton === "Stop it") {
        text.textContent = "It can't be stopped. It never really started.";
        setButtons(win, ["OK"]);
        return;
      }
      closeWin(win);
    });
    show(win);
    step();
    return true;
  }

  // Bad: an award made out to whoever is signed in, with the certificate to download.
  function popBad() {
    const song = SONG.bad;
    const name = agentName();
    const win = songWin(song, "is-cert", "bad.exe");
    if (!win) return false;
    addPic(win, song);
    const cert = el("div", "mj-cert");
    cert.innerHTML = "<small>Award</small><b>CERTIFIED BAD</b><span>This certifies that</span><strong></strong>" +
      "<span>is officially Bad.</span><i>\u201CYou know I am bad.\u201D</i><em>23 December 2026</em>";
    cert.querySelector("strong").textContent = name;
    win.querySelector(".mj-body").append(cert);
    setButtons(win, ["Download certificate", "OK"]);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mjButton === "Download certificate") saveCertificate(name);
      else closeWin(win);
    });
    show(win);
    return true;
  }

  // Smooth Criminal: a scan that finds one smooth criminal. Quarantine puts a fedora by their name for the day.
  const SCAN = ["Leads", "Notes", "Callbacks", "Hat collection", "Dance moves", "Shoes"];
  function popScan() {
    const song = SONG.smooth;
    const name = agentName();
    const win = songWin(song, "is-scan", "Smooth Criminal Scanner");
    if (!win) return false;
    addPic(win, song);
    const text = addText(win, "Scanning this computer for smooth criminals...");
    const body = win.querySelector(".mj-body");
    body.insertAdjacentHTML("beforeend", '<div class="mj-progress"><i></i></div><ul class="mj-scan"></ul>');
    const bar = body.querySelector(".mj-progress i");
    const list = body.querySelector(".mj-scan");
    let i = 0;
    const step = () => {
      if (!win.isConnected) return;
      if (i < SCAN.length) {
        const li = el("li", i === SCAN.length - 1 ? "is-sus" : "");
        li.textContent = i === SCAN.length - 1 ? `${SCAN[i]}: suspiciously shiny` : `${SCAN[i]}: clean`;
        list.append(li);
        i += 1;
        bar.style.width = Math.round((i / SCAN.length) * 100) + "%";
        setTimeout(step, rand(600, 1000));
        return;
      }
      win.classList.add("is-found");
      setTitle(win, "THREAT FOUND");
      text.textContent = `1 threat found: ${name}. Reason: far too smooth.`;
      setButtons(win, ["Quarantine", "Ignore"]);
    };
    setButtons(win, []);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mjButton === "Quarantine") {
        fedora(true, true);
        text.textContent = "Quarantined. There's a fedora by your name now, for today.";
        setButtons(win, ["OK"]);
        return;
      }
      closeWin(win);
    });
    show(win);
    step();
    return true;
  }

  // The fedora by the signed-in name in the header. remember: keep it after a reload, for the rest of the day.
  function fedora(on, remember = false) {
    const hat = document.querySelector(".mj-fedora");
    if (!on) {
      if (hat) hat.remove();
      try { localStorage.removeItem(FEDORA_KEY); } catch { /* nothing to forget */ }
      return true;
    }
    if (remember && live()) { try { localStorage.setItem(FEDORA_KEY, FINALE_DAY); } catch { /* just this page */ } }
    if (hat) return true;
    const name = document.getElementById("userName");
    if (!name) return false;
    injectStyles();
    const span = el("span", "mj-fedora");
    span.setAttribute("aria-hidden", "true");
    span.title = "Quarantined for being too smooth";
    const pic = el("img");
    pic.alt = "";
    pic.draggable = false;
    pic.addEventListener("error", () => { span.innerHTML = FEDORA_SMALL; }, { once: true }); // the drawing, if the picture won't load
    pic.src = FEDORA_PIC;
    span.append(pic);
    name.before(span);
    return true;
  }

  // Black or White: him in one song's outfit after another, each fading into the next. big: larger, at x, y (the
  // concert), otherwise somewhere random.
  function popMorph({ big = false, x, y } = {}) {
    const song = SONG.bw;
    const win = songWin(song, "is-morph" + (big ? " is-big" : ""), "morph.exe");
    if (!win) return null;
    const box = el("span", "mj-pic mj-morph");
    const ids = SONGS.map((s) => s.id).filter((id) => POSES[id]);
    const frames = ids.length >= 2
      ? ids.map((id, i) => { const f = el("span", "mj-frame"); f.append(dancer(id, { start: i, still: true }).el); return f; })
      : ["half", "glove", "fedora", "moon", "mirror", "pyramid"].map((k) => { const f = el("span", "mj-frame"); f.innerHTML = ART[k]; return f; });
    frames[0].classList.add("is-on");
    box.append(...frames);
    win.querySelector(".mj-body").append(box);
    addText(win, "Morphing in progress. Faces may vary.");
    setButtons(win, ["Black", "White"]);
    let at = 0;
    const timer = setInterval(() => {
      frames[at].classList.remove("is-on");
      at = (at + 1) % frames.length;
      frames[at].classList.add("is-on");
    }, MORPH_EVERY);
    whenClosed(win, () => clearInterval(timer));
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) leave(win, REACT[b.dataset.mjButton]);
    });
    show(win, 0, 0);
    if (x != null) place(win, x, y);
    else place(win, rand(0, window.innerWidth - win.offsetWidth), rand(0, window.innerHeight - 420));
    return win;
  }

  // The encore's thank-you, near the top (the cast dances along the bottom).
  function popEncore() {
    const song = SONG.heal;
    const win = songWin(song, "is-encore", "heal_the_world.exe");
    if (!win) return null;
    addPic(win, song);
    addText(win, "Thank you for a brilliant year, and for being such good sports this week. Happy holidays from Caro and the GGO team.");
    setButtons(win, ["Happy holidays!"]);
    win.addEventListener("click", (e) => { if (e.target.closest("button")) closeWin(win); });
    show(win, 0, 0);
    place(win, (window.innerWidth - win.offsetWidth) / 2, 96);
    return win;
  }

  /* ---------- effects ---------- */

  // Effects that change the whole screen, by name, each with what stops it. They all stop at once when call mode
  // opens, the memes are switched off or Escape is pressed.
  const fx = new Map();
  let fxWatch = 0;
  function addFx(name, stop) {
    fx.set(name, stop);
    if (!fxWatch) fxWatch = setInterval(() => { if (root.classList.contains("call-open") || switchedOff()) stopFx(); }, 500);
  }
  function endFx(name) {
    const stop = fx.get(name);
    fx.delete(name);
    if (stop) stop();
    if (!fx.size && fxWatch) { clearInterval(fxWatch); fxWatch = 0; }
  }
  const stopFx = () => [...fx.keys()].forEach(endFx);
  // Runs fn now, and stop() after ms (or sooner, through endFx).
  function timedFx(name, ms, stop) {
    const timer = setTimeout(() => endFx(name), ms);
    addFx(name, () => { clearTimeout(timer); stop(); });
  }

  function tile(layer, x, y) {
    const t = el("i");
    t.style.left = x + "px";
    t.style.top = y + "px";
    t.style.setProperty("--c", pick(FLOOR_COLOURS));
    layer.append(t);
    setTimeout(() => t.remove(), 1500);
    while (layer.childElementCount > 80) layer.firstChild.remove();
  }

  // Billie Jean: the floor lights up wherever the mouse goes, in bright colours over a faint grid of paving stones.
  // host: the concert's stage floor instead of the whole screen.
  function lightFloor(ms = FLOOR_MS, host = null) {
    if (fx.has("floor")) return false;
    injectStyles();
    const layer = el("div", "mj-floor " + (host ? "is-stage" : "is-grid"));
    layer.setAttribute("aria-hidden", "true");
    layer.style.setProperty("--ms", ms + "ms");
    (host || document.body).append(layer);
    let last = "";
    const move = (e) => {
      const r = host ? host.getBoundingClientRect() : { left: 0, top: 0 };
      const cx = Math.floor((e.clientX - r.left) / TILE);
      const cy = Math.floor((e.clientY - r.top) / TILE);
      if (cx + ":" + cy === last) return;
      last = cx + ":" + cy;
      tile(layer, cx * TILE, cy * TILE);
    };
    document.addEventListener("pointermove", move, { passive: true });
    timedFx("floor", ms, () => { document.removeEventListener("pointermove", move); layer.remove(); });
    if (!host) {
      sfx(STINGS.billiejean);
      if (typeof showToast === "function") showToast("Billie Jean floor: it lights up wherever your mouse goes.");
    }
    return true;
  }

  // The concert's dance floor: tiles light up across the stage on every beat.
  function floorShow(ms, beatMs, host) {
    if (fx.has("floorshow")) return false;
    injectStyles();
    const layer = el("div", "mj-floor is-stage");
    layer.setAttribute("aria-hidden", "true");
    host.append(layer);
    const cols = Math.ceil(host.offsetWidth / TILE) || 20;
    const rows = Math.ceil(host.offsetHeight / TILE) || 5;
    const beat = setInterval(() => {
      for (let i = 0; i < 7; i++) tile(layer, Math.floor(rand(0, cols)) * TILE, Math.floor(rand(0, rows)) * TILE);
    }, beatMs);
    timedFx("floorshow", ms, () => { clearInterval(beat); layer.remove(); });
    return true;
  }

  // Thriller: night falls (a purple sky, a full moon and a few bats) and the buttons shuffle in step.
  function thrillerNight(ms = NIGHT_MS) {
    if (fx.has("night")) return false;
    injectStyles();
    const sky = el("div", "mj-sky");
    const moon = el("div", "mj-moon");
    const extra = [sky, moon];
    if (!reducedMotion()) {
      for (let i = 0; i < 3; i++) {
        const bat = el("div", "mj-bat");
        bat.innerHTML = BAT;
        bat.style.setProperty("--y", Math.round(rand(80, 260)) + "px");
        bat.style.setProperty("--d", rand(3.5, 6).toFixed(2) + "s");
        bat.style.setProperty("--dl", rand(0.5, Math.max(1, ms / 1000 - 6)).toFixed(2) + "s");
        extra.push(bat);
      }
    }
    extra.forEach((n) => { n.setAttribute("aria-hidden", "true"); n.style.setProperty("--ms", ms + "ms"); document.body.append(n); });
    root.classList.add("mj-night");
    timedFx("night", ms, () => { extra.forEach((n) => n.remove()); root.classList.remove("mj-night"); });
    return true;
  }

  // Man in the Mirror: the page flips left to right and back. (Fixed things such as Caro and pop-ups stay put.)
  function mirror(ms = MIRROR_MS) {
    if (fx.has("mirror") || reducedMotion()) return false;
    injectStyles();
    const targets = [...document.body.children].filter((n) => !/^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT)$/.test(n.tagName) &&
      !n.matches(OWN) && window.getComputedStyle(n).position !== "fixed");
    targets.forEach((n) => { n.style.setProperty("--mj-mirror", ms + "ms"); n.classList.add("mj-mirror"); });
    timedFx("mirror", ms + 100, () => targets.forEach((n) => n.classList.remove("mj-mirror")));
    return true;
  }

  // Black or White: the whole app goes black and white for a while.
  function blackAndWhite(ms = BW_MS) {
    if (fx.has("bw") || fx.has("gold")) return false;
    root.style.setProperty("--mj-ms", ms + "ms");
    injectStyles();
    root.classList.add("mj-bw");
    timedFx("bw", ms, () => root.classList.remove("mj-bw"));
    return true;
  }

  function toGlyphs(text) {
    return text.replace(/[a-z]/gi, (ch) => String.fromCodePoint(GLYPHS[ch.toLowerCase()]));
  }
  // The headings' letters become hieroglyphs. Returns what puts them back (unless the app has rewritten them since).
  function hieroglyphs() {
    const changed = [];
    [...document.querySelectorAll("h1, h2, h3")].slice(0, 60).forEach((h) => {
      if (h.closest(OWN)) return;
      const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!/[a-z]/i.test(n.nodeValue)) continue;
        const was = n.nodeValue;
        n.nodeValue = toGlyphs(was);
        changed.push([n, was, n.nodeValue]);
      }
    });
    return () => changed.forEach(([n, was, now]) => { if (n.nodeValue === now) n.nodeValue = was; });
  }

  // Remember the Time: the app turns gold, sand trickles down both sides and the headings turn into hieroglyphs.
  function goldenAge(ms = GOLD_MS) {
    if (fx.has("gold") || fx.has("bw")) return false;
    root.style.setProperty("--mj-ms", ms + "ms");
    injectStyles();
    root.classList.add("mj-gold");
    const sand = el("div", "mj-sand");
    sand.setAttribute("aria-hidden", "true");
    if (!reducedMotion()) {
      let html = "";
      for (let i = 0; i < 70; i++) {
        const side = i % 2 ? `right:${rand(0, 46).toFixed(0)}px` : `left:${rand(0, 46).toFixed(0)}px`;
        html += `<i style="${side};--s:${rand(2, 5).toFixed(1)}px;--d:${rand(2.4, 5).toFixed(2)}s;--dl:-${rand(0, 5).toFixed(2)}s"></i>`;
      }
      sand.innerHTML = html;
    }
    document.body.append(sand);
    const restore = hieroglyphs();
    timedFx("gold", ms, () => { root.classList.remove("mj-gold"); sand.remove(); restore(); });
    return true;
  }

  // Caro as the pharaoh: her pharaoh picture in place of her usual one, on her button, in her speech bubbles and in
  // her panel (CSS on html.mj-pharaoh, so it holds whatever pose buddy.js shows). All through Remember the Time on
  // the day (tick), and for a while through pharaoh(): its act at the concert, or a preview.
  function dressCaro() {
    const slot = live() && !finished && !concert && !finaleDue() && current === SONG.rtt;
    const on = !switchedOff() && (fx.has("pharaoh") || slot);
    if (on) injectStyles();
    root.classList.toggle("mj-pharaoh", on);
  }
  function pharaoh(ms = PHARAOH_MS) {
    if (fx.has("pharaoh")) return false;
    timedFx("pharaoh", ms, dressCaro);
    dressCaro();
    return true;
  }

  // Remember the Time's pop-up from the pharaoh herself.
  function popPharaoh() {
    const song = SONG.rtt;
    const win = songWin(song, "is-pharaoh", "pharaoh.sys");
    if (!win) return null;
    const box = el("span", "mj-pic is-caro");
    const her = caroDancer(song.bpm); // the pharaoh, dancing
    box.append(her.el);
    whenClosed(win, her.stop);
    win.querySelector(".mj-body").append(box);
    addText(win, "Welcome to the palace. Caro is the pharaoh for this song, and everything is gold for a minute.");
    setButtons(win, ["Bow to the pharaoh", "OK"]);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) leave(win, b.dataset.mjButton === "Bow to the pharaoh" ? "is-bowing" : null);
    });
    show(win);
    return win;
  }

  /* ---------- Ben's birthday and Kaity's last day ---------- */

  // Ben's 22 cake, its six candles lit (on the stage and in his pop-up): the unlit cake, and over it the flames
  // picture once per flame, each copy clipped to its own flame so it can go out on its own.
  function cakeHtml() {
    return '<img class="mj-cake-base" alt="" draggable="false" src="mj/cake.webp">' + CAKE_FLAMES.map(([x0, y0, x1, y1]) =>
      `<img class="mj-flame" alt="" draggable="false" src="mj/cake-flames.webp" data-x="${((x0 + x1) / 2).toFixed(1)}" data-y="${y0}" ` +
      `style="clip-path:inset(${y0}% ${(100 - x1).toFixed(2)}% ${(100 - y1).toFixed(2)}% ${x0}%)">`).join("");
  }
  // A candle goes out, with a puff of smoke.
  function snuff(flame) {
    flame.classList.add("is-out");
    if (reducedMotion()) return;
    const puff = el("i", "mj-smoke");
    puff.style.left = flame.dataset.x + "%";
    puff.style.top = flame.dataset.y + "%";
    flame.parentNode.append(puff);
    setTimeout(() => puff.remove(), 1500);
  }
  // Confetti falling inside a box for a few seconds.
  function confettiIn(host, n = 44) {
    if (reducedMotion()) return;
    const layer = el("span", "mj-confetti");
    let html = "";
    for (let i = 0; i < n; i++) {
      html += `<i style="left:${rand(0, 98).toFixed(1)}%;--d:${rand(1.4, 2.6).toFixed(2)}s;--dl:${rand(0, 0.8).toFixed(2)}s;` +
        `--dx:${Math.round(rand(-50, 50))}px;--c:${pick(["#ff4fa3", "#ffb703", "#4cc9f0", "#7bd389", "#b388ff", "#fff"])}"></i>`;
    }
    layer.innerHTML = html;
    host.append(layer);
    setTimeout(() => layer.remove(), 3600);
  }

  // Ben's birthday: a cake with five candles, and him dancing beside it. "Blow out the candles": he moonwalks past the
  // cake and the flames go out as he goes by, then confetti. "Happy birthday, Ben!": the tune and confetti.
  function popBirthday() {
    const win = makeWindow("is-party is-birthday");
    if (!win) return null;
    setTitle(win, "happy_birthday_ben.exe");
    const box = el("span", "mj-pic is-cake");
    box.innerHTML = '<span class="mj-cake">' + cakeHtml() + "</span>";
    const d = dancer("dontstop", { bpm: 119 });
    if (d) { box.append(d.el); whenClosed(win, d.stop); }
    win.querySelector(".mj-body").append(box);
    const text = addText(win, "It's Ben's birthday today, and he's 22! Blow out the candles before Michael moonwalks past them.");
    setButtons(win, ["Blow out the candles", "Happy birthday, Ben!"]);
    const sing = () => {
      confettiIn(box);
      sfx((s, t) => hbdTune(s, t, 0.4, 2));
    };
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const label = b.dataset.mjButton;
      if (label === "Blow out the candles") {
        setButtons(win, []);
        box.style.setProperty("--across", Math.max(140, box.offsetWidth - 90) + "px");
        box.classList.add("is-blowing");
        sfx(SLIDE);
        sfx(BLOW, 0.3);
        [...box.querySelectorAll(".mj-flame")].reverse().forEach((f, i) => setTimeout(() => snuff(f), 350 + i * 260));
        setTimeout(() => {
          if (!win.isConnected) return;
          text.textContent = "All six, in one moonwalk. Happy 22nd birthday, Ben! Make a wish.";
          setButtons(win, ["Happy birthday, Ben!"]);
          confettiIn(box);
          sfx(PARTY);
          heeNow(0.9);
        }, 2000);
        return;
      }
      if (label === "Happy birthday, Ben!") {
        setButtons(win, []);
        text.textContent = "Happy birthday, Ben! From Caro, Michael and the whole GGO team.";
        sing();
        setTimeout(() => { if (win.isConnected) leave(win, "is-spinning"); }, 4200);
        return;
      }
      closeWin(win);
    });
    enter(win);
    show(win);
    sfx(PARTY);
    return win;
  }

  // Kaity's last day: a leaving card signed by Caro, him and the team. "Sign the card" adds your name; "Wave goodbye"
  // waves the window off.
  function popKaity() {
    const win = makeWindow("is-party is-kaity");
    if (!win) return null;
    setTitle(win, "farewell_kaity.exe");
    const card = el("div", "mj-card");
    card.innerHTML = '<div class="mj-card-hearts"></div><div class="mj-card-top"><div class="mj-card-head"><b>Thank you, Kaity!</b>' +
      "<small>Last day, best day</small></div></div><p></p><ul></ul><div class=\"mj-card-items\"></div>";
    card.querySelector("p").textContent = "Today is Kaity's last day at GGO. Thank you for everything, and good luck with what comes next. We'll miss you!";
    // Kaity herself (Caro's picture): waving, hugging her card and blowing a kiss, over and over.
    let her = flipbook(STAGE.kaity.slice(0, 3), { beat: 900, order: [0, 0, 1, 1, 2, 2], cls: "mj-card-kaity" });
    card.querySelector(".mj-card-top").prepend(her.el);
    whenClosed(win, () => her.stop());
    let hearts = "";
    for (let i = 0; i < 12; i++) {
      hearts += `<i style="left:${rand(4, 94).toFixed(1)}%;--s:${Math.round(rand(11, 20))}px;--d:${rand(4, 7).toFixed(2)}s;--dl:${rand(0, 6).toFixed(2)}s;` +
        `--c:${pick(["#e0527f", "#ff8ab4", "#d4af37", "#b0174f"])}">\u2665</i>`;
    }
    card.querySelector(".mj-card-hearts").innerHTML = hearts;
    const list = card.querySelector("ul");
    const sign = (name, isNew) => {
      const li = el("li", isNew ? "is-new" : "");
      li.textContent = name;
      list.append(li);
    };
    ["Caro", "Michael (hee hee)", "The GGO team"].forEach((n) => sign(n, false));
    [ITEM.glove, FEDORA_PIC, ITEM.mic].forEach((src) => {
      const img = el("img");
      img.alt = "";
      img.draggable = false;
      img.src = src;
      card.querySelector(".mj-card-items").append(img);
    });
    win.querySelector(".mj-body").append(card);
    setButtons(win, ["Sign the card", "Wave goodbye"]);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const label = b.dataset.mjButton;
      if (label === "Sign the card") {
        const who = agentName();
        sign(who === "You" ? "You" : who, true);
        setButtons(win, ["Wave goodbye"]);
        sfx(BLIPS[3]);
        return;
      }
      if (label === "Wave goodbye") { // she walks off with her suitcase, waving, and the card waves goodbye
        setButtons(win, []);
        sfx(CHIME);
        heeNow(0.7);
        if (reducedMotion()) { closeWin(win); return; }
        her.stop();
        const walk = flipbook([STAGE.kaity[3]], { cls: "mj-card-kaity" });
        her.el.replaceWith(walk.el);
        her = walk;
        setTimeout(() => walk.el.classList.add("is-leaving"), 40);
        setTimeout(() => { if (win.isConnected) win.classList.add("is-waving"); }, 1400);
        setTimeout(() => { if (win.isConnected) closeWin(win); }, 2500);
        return;
      }
      closeWin(win);
    });
    enter(win);
    show(win);
    sfx(CHIME);
    return win;
  }

  // Caro's speech bubble, once: happy birthday to Ben, and thank you to Kaity.
  function shoutOut() {
    const buddy = window.dmeBuddy;
    if (!buddy || typeof buddy.say !== "function") return false;
    try {
      buddy.say({
        key: "mj-ben-kaity", kind: "event", pose: "party", title: "Two big things today",
        text: "Happy birthday, Ben! And it's Kaity's last day: thank you for everything, Kaity, we'll miss you. See you both at the concert at 8:50.",
        confetti: true,
      });
      return true;
    } catch {
      return false;
    }
  }

  // The dress-code check: tick which of his things you're wearing, and find out how Michael you are.
  const OUTFIT = [["glove", "The glove"], ["fedora", "The fedora"], ["shades", "Aviators"], ["armband", "Armband"],
    ["belt", "The belt"], ["loafers", "Loafers, white socks"], ["mic", "A mic"]];
  function verdict(n) {
    if (n === 0) return "0/7. That's not a Michael outfit, that's a Monday.";
    if (n === OUTFIT.length) return `${n}/7. You are fully Michael. Hee hee!`;
    if (n < 4) return `You are ${n}/7 Michael. Needs more sequins.`;
    return `You are ${n}/7 Michael. Nearly concert-ready.`;
  }
  function popOutfit() {
    const win = makeWindow("is-outfit");
    if (!win) return null;
    setTitle(win, "dress_code.exe");
    const ask = "Dress code check for tonight's concert. Tick what you're wearing (be honest).";
    const text = addText(win, ask);
    const grid = el("div", "mj-outfit");
    OUTFIT.forEach(([id, name]) => {
      const b = el("button");
      b.type = "button";
      b.dataset.mjItem = id;
      const img = el("img");
      img.alt = "";
      img.draggable = false;
      img.src = id === "fedora" ? FEDORA_PIC : ITEM[id];
      const span = el("span");
      span.textContent = name;
      b.append(img, span);
      grid.append(b);
    });
    win.querySelector(".mj-body").append(grid);
    setButtons(win, ["Check my outfit"]);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mjItem) {
        b.classList.toggle("is-on");
        sfx(BLIPS[0]);
        return;
      }
      const label = b.dataset.mjButton;
      if (label === "Check my outfit") {
        const n = grid.querySelectorAll(".is-on").length;
        text.textContent = verdict(n);
        if (n === OUTFIT.length) {
          setButtons(win, ["Hee hee!"]);
          confettiIn(win.querySelector(".mj-body"));
          sfx(BLIPS[1]);
          heeNow(0.4);
        } else {
          setButtons(win, ["Try again", "OK"]);
          sfx(n ? BLIPS[2] : BUZZER);
        }
        return;
      }
      if (label === "Try again") {
        grid.querySelectorAll(".is-on").forEach((x) => x.classList.remove("is-on"));
        text.textContent = ask;
        setButtons(win, ["Check my outfit"]);
        return;
      }
      if (label === "Hee hee!") heeNow();
      leave(win, label === "Hee hee!" ? "is-spinning" : null);
    });
    enter(win);
    show(win);
    sfx(BLIPS[1]);
    return win;
  }

  // He drops in somewhere along the bottom of the screen, dances a few seconds in one of his outfits, and goes.
  function cameo(song = pick(SONGS.filter((s) => POSES[s.id]))) {
    if (fx.has("cameo")) return false;
    const d = dancer(song.id, { bpm: song.bpm });
    if (!d) return false;
    injectStyles();
    const box = el("div", "mj-cameo is-" + song.id);
    box.setAttribute("aria-hidden", "true");
    box.style.setProperty("--ms", CAMEO_MS + "ms");
    const pb = poseBox(song.id);
    const h = Math.round(Math.min(window.innerHeight * 0.42, 320)) || 320;
    const w = Math.round((h * pb.w) / pb.h);
    box.style.height = h + "px";
    box.style.width = w + "px";
    box.style.left = Math.round(rand(16, Math.max(16, window.innerWidth - w - 16))) + "px";
    box.append(d.el);
    document.body.append(box);
    timedFx("cameo", CAMEO_MS, () => { d.stop(); box.remove(); });
    sfx(STINGS[song.id] || pick(BLIPS));
    heeNow(CAMEO_MS / 1000 - 1.4);
    return true;
  }

  // Sequins rain down the screen, silver and a few gold, glinting as they turn.
  function sequins(ms = SEQUINS_MS) {
    if (fx.has("sequins")) return false;
    injectStyles();
    const layer = el("div", "mj-sequins");
    layer.setAttribute("aria-hidden", "true");
    layer.style.setProperty("--ms", ms + "ms");
    let html = "";
    for (let i = 0; i < 90; i++) {
      html += `<i style="left:${rand(0, 100).toFixed(1)}%;--s:${rand(7, 14).toFixed(1)}px;--d:${rand(2.6, 5).toFixed(2)}s;--dl:-${rand(0, 5).toFixed(2)}s;` +
        `--dx:${Math.round(rand(-50, 50))}px;--c:${pick(["#e8e8f0", "#c0c0cc", "#ffffff", "#d9d9e6", "#f5d76e"])}"></i>`;
    }
    layer.innerHTML = html;
    document.body.append(layer);
    timedFx("sequins", ms, () => layer.remove());
    [0, 1.3, 2.8, 4.5].forEach((d) => sfx(BLIPS[3], d));
    return true;
  }

  // A pop-up that came back from the dead: green, swaying, and in no hurry to go. "Rest in peace" buries it;
  // "Dance with it" makes it dance faster first.
  const ZOMBIE_LINES = ["You closed me. I came back.", "Nothing stays closed tonight.", "I was gone for a second there. Hee hee.",
    "Undead, and still dancing.", "You can't close what's already dead."];
  function popZombie(song = SONG.thriller) {
    const win = songWin(song, "is-zombie", pick(song.titles).replace(/\.\w+$/, "") + "_undead.exe");
    if (!win) return null;
    const d = addPic(win, song, { start: 2 });
    addText(win, pick(ZOMBIE_LINES));
    setButtons(win, ["Rest in peace", "Dance with it"]);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mjButton === "Dance with it" && d) {
        d.setSpeed(2.5);
        setButtons(win, []);
        sfx(STINGS.thriller);
        setTimeout(() => { if (win.isConnected) leave(win, "is-buried"); }, 2200);
        return;
      }
      leave(win, b.dataset.mjButton === "Rest in peace" ? "is-buried" : null);
    });
    show(win);
    sfx(GROAN);
    return win;
  }

  // A dance-off between two of him in different outfits: pick the winner, and the other moonwalks off the floor.
  const SHORT = { dontstop: "Disco", billiejean: "Billie Jean", startin: "Startin'", thriller: "Thriller", bad: "Bad", mirror: "Mirror",
    smooth: "Smooth Criminal", bw: "Black or White", rtt: "Remember the Time" };
  function popDanceOff(x, y) {
    const list = SONGS.filter((s) => POSES[s.id]);
    const a = pick(list);
    const b = pick(list.filter((s) => s !== a));
    const win = makeWindow("is-danceoff");
    if (!win) return null;
    setTitle(win, "dance_off.exe");
    const box = el("span", "mj-pic is-danceoff");
    const lanes = [a, b].map((s, i) => {
      const lane = el("span", "mj-lane " + (i ? "is-right" : "is-left"));
      const d = dancer(s.id, { bpm: 124, start: i * 2 });
      lane.append(d.el);
      const tag = el("b");
      tag.textContent = SHORT[s.id];
      lane.append(tag);
      whenClosed(win, d.stop);
      return { s, d, lane };
    });
    const vs = el("i", "mj-vs");
    vs.textContent = "VS";
    box.append(lanes[0].lane, vs, lanes[1].lane);
    win.querySelector(".mj-body").append(box);
    const text = addText(win, "Dance-off! Two of him, one floor. Who wins?");
    setButtons(win, [SHORT[a.id], SHORT[b.id]]);
    win.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const label = btn.dataset.mjButton;
      const won = lanes.find((l) => SHORT[l.s.id] === label);
      if (won) {
        const lost = lanes.find((l) => l !== won);
        won.lane.classList.add("is-winner");
        won.d.setSpeed(1.6);
        lost.lane.classList.add("is-out");
        text.textContent = `${SHORT[won.s.id]} wins! ${SHORT[lost.s.id]} moonwalks off the floor.`;
        setButtons(win, ["Rematch", "OK"]);
        sfx(applause);
        heeNow(1.2);
        return;
      }
      if (label === "Rematch") {
        const at = [win.offsetLeft, win.offsetTop];
        closeWin(win);
        popDanceOff(...at);
        return;
      }
      closeWin(win);
    });
    enter(win);
    show(win, x, y);
    sfx(STINGS.dontstop);
    return win;
  }

  // ?mj=status: on an agent's computer, why the pop-ups are or aren't coming (and a button to switch them back on).
  function popStatus() {
    injectStyles();
    const win = el("div", "mj-win is-status");
    win.setAttribute("role", "dialog");
    win.innerHTML = '<div class="mj-bar"><span>mj_status.exe</span><button type="button" class="mj-x" aria-label="Close">&times;</button></div>' +
      '<div class="mj-body"><ul class="mj-status"></ul></div><div class="mj-actions"></div>';
    const now = cairoNow();
    const yes = (v) => (v ? "yes" : "no");
    const rows = [
      ["App version", typeof APP_BUILD !== "undefined" ? String(APP_BUILD) : "unknown"],
      ["This computer's time", new Date(Date.now()).toString()],
      ["Cairo time", `${now.day} ${String(Math.floor(now.minutes / 60)).padStart(2, "0")}:${String(now.minutes % 60).padStart(2, "0")}`],
      ["Michael Jackson day here", yes(live())],
      ["Past 3:30 PM Cairo", yes(started())],
      ["Switched off in Caro's menu", yes(switchedOff())],
      ["Signed in", yes(signedIn())],
      ["Call mode open", yes(root.classList.contains("call-open"))],
      ["Concert already seen here", yes(finished)],
    ];
    const list = win.querySelector(".mj-status");
    rows.forEach(([k, v]) => {
      const li = el("li");
      li.textContent = `${k}: ${v}`;
      list.append(li);
    });
    const blocked = !live() ? "It isn't the 23rd in Cairo, so nothing runs." : switchedOff() ? "They're switched off on this computer." :
      !signedIn() ? "Sign in first." : finished ? "The concert has been; only Ben's and Kaity's pop-ups are left." : !started() ? "They start at 3:30 PM Cairo time." :
        "They're on: one comes every 2 to 3 minutes, but not during a call, while typing or within 5 minutes of dialing.";
    const p = el("p", "mj-text");
    p.textContent = blocked;
    win.querySelector(".mj-body").append(p);
    const labels = switchedOff() ? ["Switch them on", "OK"] : ["OK"];
    setButtons(win, labels);
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mjButton === "Switch them on") {
        try { localStorage.removeItem(OFF_KEY); } catch { /* nothing to do */ }
        if (typeof showToast === "function") showToast("MJ memes are back on");
        startAll();
      }
      win.remove();
    });
    document.body.append(win);
    place(win, 12, 12);
    return win;
  }

  // Until midnight, the team picture on Home and Today is the MJ team picture (as swamp week did with the ogres).
  function teamCard() {
    if (document.getElementById("mjTeamCard")) return;
    const style = document.createElement("style");
    style.id = "mjTeamCard";
    style.textContent = `img.home-head-team,img.today-hero-team{content:url("${TEAM_PIC}");border-radius:14px}`;
    document.head.append(style);
    setTimeout(() => style.remove(), (24 * 60 - cairoNow().minutes) * 60 * 1000); // back to the usual picture at midnight (Cairo)
  }

  // The encore: soft snow under a winter sky.
  function snow(ms) {
    if (fx.has("snow")) return false;
    injectStyles();
    const sky = el("div", "mj-sky is-winter");
    sky.style.setProperty("--ms", ms + "ms");
    const layer = el("div", "mj-snow");
    [sky, layer].forEach((n) => n.setAttribute("aria-hidden", "true"));
    if (!reducedMotion()) {
      let html = "";
      for (let i = 0; i < 80; i++) {
        html += `<i style="left:${rand(0, 100).toFixed(1)}%;--s:${rand(3, 8).toFixed(1)}px;--d:${rand(5, 10).toFixed(2)}s;` +
          `--dl:-${rand(0, 10).toFixed(2)}s;--dx:${Math.round(rand(-60, 60))}px"></i>`;
      }
      layer.innerHTML = html;
    }
    document.body.append(sky, layer);
    timedFx("snow", ms, () => { sky.remove(); layer.remove(); });
    return true;
  }

  // A disco break: a disco ball drops from the top of the screen, the lights dim and coloured spots spin round the
  // app, then it all goes back up.
  function discoBall(ms = DISCO_MS) {
    if (fx.has("disco")) return false;
    injectStyles();
    const sky = el("div", "mj-sky is-disco");
    const ball = el("div", "mj-disco");
    ball.innerHTML = '<i></i><span class="mj-ball"></span>';
    const spots = el("div", "mj-spots");
    const parts = reducedMotion() ? [sky, ball] : [sky, ball, spots];
    parts.forEach((n) => { n.setAttribute("aria-hidden", "true"); n.style.setProperty("--ms", ms + "ms"); document.body.append(n); });
    // and a disco tune while it's down (on a gain of its own, so it stops with the ball)
    let gain = null;
    let ctx = null;
    sfx((s, t, c, bus) => {
      ctx = c;
      gain = c.createGain();
      gain.connect(bus);
      const d = makeSynth(c, gain);
      STINGS.dontstop(d, t);
      musDisco(d, t + 1.45, 0.5, Math.max(1, Math.floor((ms / 1000 - 1.95) / 2))); // bars of 2 s, ending as it goes up
    });
    timedFx("disco", ms, () => {
      parts.forEach((n) => n.remove());
      if (gain) { try { gain.gain.setValueAtTime(0, ctx.currentTime); gain.disconnect(); } catch { /* it ends by itself */ } }
    });
    return true;
  }

  // A spotlight follows the mouse for a few seconds; the rest of the screen goes dim.
  function spotlight(ms = SPOT_MS) {
    if (fx.has("spot")) return false;
    injectStyles();
    const layer = el("div", "mj-spot");
    layer.setAttribute("aria-hidden", "true");
    layer.style.setProperty("--ms", ms + "ms");
    layer.innerHTML = '<img alt="" draggable="false"><span></span>';
    layer.querySelector("img").src = ITEM.spotlight;
    const who = agentName();
    layer.querySelector("span").textContent = who === "You" ? "You're in the spotlight." : `${who.split(/[\s@._]/)[0]}, you're in the spotlight.`;
    const move = (e) => {
      layer.style.setProperty("--x", e.clientX + "px");
      layer.style.setProperty("--y", e.clientY + "px");
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.body.append(layer);
    timedFx("spot", ms, () => { document.removeEventListener("pointermove", move); layer.remove(); });
    sfx(CLUNK);
    return true;
  }

  // His loafers (white socks and all) moonwalk along the bottom of the screen.
  function shoes() {
    if (fx.has("shoes")) return false;
    injectStyles();
    const pair = el("div", "mj-shoes");
    pair.setAttribute("aria-hidden", "true");
    const img = el("img");
    img.alt = "";
    img.draggable = false;
    img.src = ITEM.loafers;
    pair.append(img);
    document.body.append(pair);
    timedFx("shoes", SHOES_MS, () => pair.remove());
    sfx(SLIDE);
    sfx(SLIDE, 1.5);
    heeNow(3);
    return true;
  }

  // His aviators drop in from the top of the screen, and say so.
  function shades() {
    if (fx.has("shades")) return false;
    injectStyles();
    const g = el("div", "mj-shades");
    g.setAttribute("aria-hidden", "true");
    g.innerHTML = '<img alt="" draggable="false"><b></b>';
    g.querySelector("img").src = ITEM.shades;
    g.querySelector("b").textContent = pick(["DEAL WITH IT", "TOO COOL", "TOO BAD TO BE GOOD"]);
    document.body.append(g);
    timedFx("shades", SHADES_MS, () => g.remove());
    sfx(WHOOSH);
    sfx(DROP, (SHADES_MS * 0.3) / 1000);
    return true;
  }

  // Smooth Criminal: his cut-out rises from the bottom of the screen somewhere, leans 45 degrees, straightens up
  // and sinks away again. Facing left or right, at random.
  function lean() {
    if (fx.has("lean") || !POSES.smooth) return false;
    injectStyles();
    const box = poseBox("smooth");
    const guy = el("div", "mj-lean" + (Math.random() < 0.5 ? " is-flip" : ""));
    guy.setAttribute("aria-hidden", "true");
    guy.style.setProperty("aspect-ratio", `${box.w} / ${box.h}`);
    const d = dancer("smooth", { start: 1, still: true }); // the pose that's already leaning
    guy.append(d.el);
    const tag = el("span", "mj-lean-tag");
    tag.textContent = "45\u00B0";
    guy.append(tag);
    document.body.append(guy);
    const w = guy.offsetWidth || 220;
    guy.style.left = Math.round(rand(16, Math.max(16, window.innerWidth - w - 16))) + "px";
    timedFx("lean", LEAN_MS, () => guy.remove());
    sfx(STINGS.smooth, 0.6);
    return true;
  }

  // Peekaboo: the backrooms guy leans in from the left or right edge of the screen, rises from the bottom or hangs
  // down from the top, says something, and goes again. Can't be clicked.
  const PEEK_SAYS = ["Hee hee!", "Peekaboo!", "Hee hee", "Still here.", "Hee!", "Found you."];
  function peek(side = pick(["left", "right", "bottom", "top"])) {
    if (fx.has("peek")) return false;
    injectStyles();
    const guy = el("div", "mj-peek is-" + side);
    guy.setAttribute("aria-hidden", "true");
    guy.style.setProperty("aspect-ratio", `${PEEK_GUY.w} / ${PEEK_GUY.h}`);
    const img = el("img");
    img.alt = "";
    img.draggable = false;
    img.src = PEEK_GUY.src;
    const say = el("span", "mj-peek-say");
    say.textContent = pick(PEEK_SAYS);
    guy.append(img, say);
    if (side === "left" || side === "right") guy.style.top = Math.round(rand(0.1, 0.5) * window.innerHeight) + "px";
    else guy.style.left = Math.round(rand(0.08, 0.78) * window.innerWidth) + "px";
    document.body.append(guy);
    timedFx("peek", PEEK_MS, () => guy.remove());
    heeNow((PEEK_MS * 0.36) / 1000);
    return true;
  }

  // His white fedora flies across the screen, spinning, one way or the other.
  function hatToss() {
    if (fx.has("hat")) return false;
    injectStyles();
    const hat = el("img", "mj-hat" + (Math.random() < 0.5 ? " is-back" : ""));
    hat.alt = "";
    hat.draggable = false;
    hat.setAttribute("aria-hidden", "true");
    hat.src = FEDORA_PIC;
    hat.style.top = Math.round(rand(0.15, 0.5) * window.innerHeight) + "px";
    document.body.append(hat);
    timedFx("hat", HAT_MS, () => hat.remove());
    sfx(WHOOSH);
    sfx(WHOOSH, HAT_MS / 2000);
    return true;
  }

  // One glove mode: the mouse pointer is his sequined glove for a while, leaving a trail of sparkles.
  function glove(ms = GLOVE_MS) {
    if (fx.has("glove")) return false;
    injectStyles();
    root.classList.add("mj-glove");
    const layer = el("div", "mj-sparkles");
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
    let lastX = -100;
    let lastY = -100;
    const move = (e) => {
      if (Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY) < 26) return;
      lastX = e.clientX;
      lastY = e.clientY;
      const s = el("i");
      s.textContent = "\u2726";
      s.style.left = e.clientX + "px";
      s.style.top = e.clientY + "px";
      s.style.setProperty("--c", pick(SPARKLE_COLOURS));
      layer.append(s);
      setTimeout(() => s.remove(), 900);
      while (layer.childElementCount > 40) layer.firstChild.remove();
    };
    document.addEventListener("pointermove", move, { passive: true });
    const buddy = window.dmeBuddy;
    if (buddy && typeof buddy.say === "function") {
      try {
        buddy.say({ key: "mj-glove", kind: "event", pose: "wink", title: "One glove mode", text: "Your mouse is wearing his sequined glove for a bit. Sparkle responsibly." });
      } catch { /* the glove says it all */ }
    }
    timedFx("glove", ms, () => { document.removeEventListener("pointermove", move); layer.remove(); root.classList.remove("mj-glove"); });
    sfx(BLIPS[3]);
    return true;
  }

  // Each song's own gag, once per computer.
  const GAGS = {
    dontstop: () => { discoBall(); popDancer(); },
    billiejean: () => { lightFloor(); pop({ song: SONG.billiejean, text: "The floor lights up wherever your mouse goes, for a minute. Try it." }); },
    startin: () => popStartin(),
    thriller: () => { thrillerNight(); pop({ song: SONG.thriller }); },
    bad: () => popBad(),
    mirror: () => { mirror(); setTimeout(() => pop({ song: SONG.mirror, text: "Sorry about that. It was the mirror." }), MIRROR_MS + 300); },
    smooth: () => popScan(),
    bw: () => { blackAndWhite(); popMorph(); },
    rtt: () => { goldenAge(); pharaoh(); popPharaoh(); },
  };

  /* ---------- downloads ---------- */

  // Draws a picture and downloads it as a PNG. False when the browser can't draw.
  function savePicture(w, h, draw, filename) {
    const c = el("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext ? c.getContext("2d") : null;
    if (!g) {
      if (typeof showToast === "function") showToast("Sorry, this browser can't make the picture.", true);
      return false;
    }
    draw(g, w, h);
    const save = (url) => {
      const a = el("a");
      a.href = url;
      a.download = filename;
      document.body.append(a);
      a.click();
      a.remove();
    };
    if (c.toBlob && window.URL && URL.createObjectURL) {
      c.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        save(url);
        setTimeout(() => URL.revokeObjectURL(url), MIN);
      }, "image/png");
    } else {
      save(c.toDataURL("image/png"));
    }
    return true;
  }
  // A dark, gold-edged background with a scatter of sequins.
  function sequinBack(g, w, h) {
    g.fillStyle = "#0b0b0d";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(212,175,55,${(Math.random() * 0.5 + 0.1).toFixed(2)})`;
      g.beginPath();
      g.arc(Math.random() * w, Math.random() * h, Math.random() * 2.2 + 0.4, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "#d4af37";
    g.lineWidth = 6;
    g.strokeRect(28, 28, w - 56, h - 56);
    g.lineWidth = 2;
    g.strokeRect(44, 44, w - 88, h - 88);
    g.textAlign = "center";
  }
  function fitText(g, text, max, size, style) {
    let s = size;
    g.font = `${style} ${s}px Georgia, serif`;
    while (s > 24 && g.measureText(text).width > max) { s -= 4; g.font = `${style} ${s}px Georgia, serif`; }
  }
  function saveCertificate(name) {
    return savePicture(1200, 800, (g, w, h) => {
      sequinBack(g, w, h);
      g.fillStyle = "#d4af37";
      g.font = "600 26px Georgia, serif";
      g.fillText("THE LAST SHIFT TOUR  \u00B7  AWARD", w / 2, 130);
      g.fillStyle = "#f5d76e";
      g.font = "bold 96px Georgia, serif";
      g.fillText("CERTIFIED BAD", w / 2, 250);
      g.fillStyle = "#f4f1ea";
      g.font = "italic 30px Georgia, serif";
      g.fillText("This certifies that", w / 2, 330);
      fitText(g, name, w - 220, 64, "bold");
      g.fillText(name, w / 2, 420);
      g.font = "32px Georgia, serif";
      g.fillText("is officially Bad.", w / 2, 490);
      g.fillStyle = "#f5d76e";
      g.font = "italic bold 34px Georgia, serif";
      g.fillText("\u201CYou know I am bad.\u201D", w / 2, 548);
      g.fillStyle = "#d4af37";
      g.font = "22px Georgia, serif";
      g.fillText("23 December 2026", w / 2 - 250, 680);
      g.fillText("Caro, Head of Bad Things", w / 2 + 250, 680);
      g.fillRect(w / 2 - 380, 645, 260, 2);
      g.fillRect(w / 2 + 120, 645, 260, 2);
    }, "certified-bad.png");
  }
  // A ticket's seat, number and barcode: the same every time for the same name.
  function ticketFor(name) {
    let h = 2166136261;
    for (const ch of String(name)) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
    const seat = 1 + (h % 99);
    const number = "No. 2312-" + String(h % 10000).padStart(4, "0");
    const bars = []; // black, white, black, ... widths in px
    let s = h || 1;
    for (let i = 0; i < 64; i++) {
      s = (Math.imul(s, 1103515245) + 12345) >>> 0;
      bars.push(1 + ((s >>> 16) % (i % 2 ? 2 : 3)));
    }
    return { seat, number, bars };
  }
  function barcodeCss(bars) {
    const stops = [];
    let x = 0;
    bars.forEach((b, i) => { stops.push(`${i % 2 ? "#fff" : "#000"} ${x}px ${x + b}px`); x += b; });
    return `linear-gradient(90deg,${stops.join(",")},#fff ${x}px)`;
  }
  // One pose from a song's picture (an <img> of it that has loaded), clipped to its outline, height px tall at x, y.
  function drawPose(g, sheet, id, i, x, y, height) {
    const poly = POSES[id][i];
    const f = poseBox(id).frames[i];
    const s = height / (f.y1 - f.y0);
    const dx = x - f.x0 * s;
    const dy = y - f.y0 * s;
    g.save();
    g.beginPath();
    for (let k = 0; k < poly.length; k += 2) {
      if (k) g.lineTo(poly[k] * s + dx, poly[k + 1] * s + dy);
      else g.moveTo(poly[k] * s + dx, poly[k + 1] * s + dy);
    }
    g.closePath();
    g.clip();
    g.drawImage(sheet, dx, dy, SHEET.w * s, SHEET.h * s);
    g.restore();
  }
  // sheet: the Smooth Criminal picture from the ticket on screen, to draw him leaning on it (left out if it hasn't loaded).
  function saveTicket(name, sheet) {
    const t = ticketFor(name);
    return savePicture(1200, 480, (g, w, h) => {
      sequinBack(g, w, h);
      g.setLineDash([10, 8]);
      g.beginPath();
      g.moveTo(w - 200, 44);
      g.lineTo(w - 200, h - 44);
      g.stroke();
      g.setLineDash([]);
      const left = 84;
      g.textAlign = "left";
      g.fillStyle = "#d4af37";
      g.font = "600 20px Georgia, serif";
      g.fillText("GGO PRESENTS  \u00B7  LIVE IN CAIRO", left, 100);
      g.fillStyle = "#f5d76e";
      g.font = "bold 58px Georgia, serif";
      g.fillText("THE LAST SHIFT TOUR", left, 165);
      g.fillStyle = "#cccccc";
      g.font = "italic 24px Georgia, serif";
      g.fillText("Admit one", left, 208);
      g.fillStyle = "#ffffff";
      fitText(g, name, 680, 50, "bold");
      g.fillText(name, left, 262);
      g.fillStyle = "#cccccc";
      g.font = "22px Georgia, serif";
      g.fillText("Wed 23 December 2026  \u00B7  Doors 8:50 PM  \u00B7  One night only", left, 302);
      g.fillStyle = "#d4af37";
      g.font = "600 22px Georgia, serif";
      g.fillText(`Gate: F5     Section: Moonwalk     Row: Front     Seat: ${t.seat}`, left, 344);
      g.fillStyle = "#ffffff";
      g.fillRect(left - 6, 366, t.bars.reduce((a, b) => a + b * 2, 0) + 12, 56);
      let x = left;
      g.fillStyle = "#000000";
      t.bars.forEach((b, i) => { if (!(i % 2)) g.fillRect(x, 372, b * 2, 44); x += b * 2; });
      g.fillStyle = "#d4af37";
      g.font = "18px Consolas, monospace";
      g.fillText(t.number, x + 24, 414);
      if (sheet && sheet.naturalWidth > 0) drawPose(g, sheet, "smooth", 1, 800, 92, 330);
      g.textAlign = "center";
      g.fillStyle = "#f5d76e";
      g.beginPath();
      g.arc(740, 392, 34, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#1b1406";
      g.font = "900 22px Georgia, serif";
      g.fillText("VIP", 740, 400);
      g.save();
      g.translate(w - 100, h / 2);
      g.rotate(-Math.PI / 2);
      g.fillStyle = "#f5d76e";
      g.font = "bold 34px Georgia, serif";
      g.fillText("ADMIT ONE", 0, -4);
      g.fillStyle = "#ffffff";
      g.font = "bold 24px Georgia, serif";
      g.fillText(`SEAT ${t.seat}`, 0, 34);
      g.restore();
    }, "last-shift-tour-ticket.png");
  }

  /* ---------- concert music ---------- */

  // Five short original pieces (not his songs, and none of their tunes), one for each act, played by the browser's
  // own synthesiser: no sound file. About 100 seconds at a modest volume. It does not start while call mode is open
  // or within 10 minutes of clicking a phone number (phoneAt), and it stops when call mode opens, the tab is
  // hidden, Escape is pressed, the ticket closes or "Stop the music" is clicked.
  const MUSIC_VOLUME = 0.18;
  const PHONE_QUIET_MS = 10 * MIN;
  const onCall = () => root.classList.contains("call-open") || Date.now() - phoneAt < PHONE_QUIET_MS;
  const canPlay = () => !!(window.AudioContext || window.webkitAudioContext);

  function hz(name) {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
    return 440 * Math.pow(2, (semis + (Number(m[3]) + 1) * 12 - 69) / 12);
  }
  const up = (note, semis) => (typeof note === "number" ? note : hz(note)) * Math.pow(2, semis / 12);
  // Calls fn(time, step) for every step of a 16-step pattern that isn't ".". swing delays the off-beat steps.
  function hits(pattern, bt, st, fn, swing = 0) {
    for (let i = 0; i < pattern.length; i++) if (pattern[i] !== ".") fn(bt + i * st + (i % 2 ? swing * st : 0), i);
  }

  // The instruments.
  function makeSynth(ctx, master) {
    const noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate);
    const samples = noiseBuf.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    let drive = null; // a fuzz for the rock guitar
    if (ctx.createWaveShaper) {
      drive = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < curve.length; i++) { const x = i / 512 - 1; curve[i] = (9 * x) / (1 + 8 * Math.abs(x)); }
      drive.curve = curve;
      const tame = ctx.createBiquadFilter();
      tame.type = "lowpass";
      tame.frequency.setValueAtTime(2600, 0);
      drive.connect(tame);
      tame.connect(master);
    }
    const tone = (type, note, at, dur, level, o = {}) => {
      const f = typeof note === "number" ? note : hz(note);
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, at);
      if (o.glide) osc.frequency.exponentialRampToValueAtTime(typeof o.glide === "number" ? o.glide : hz(o.glide), at + dur);
      let last = osc;
      if (o.cutoff) {
        const filter = ctx.createBiquadFilter();
        filter.type = o.band ? "bandpass" : "lowpass";
        filter.frequency.setValueAtTime(o.cutoff, at);
        filter.Q.setValueAtTime(o.q || (o.band ? 1.6 : 0.7), at);
        last.connect(filter);
        last = filter;
      }
      last.connect(amp);
      amp.connect(o.dist && drive ? drive : master);
      amp.gain.setValueAtTime(0.0001, at);
      if (o.pluck) {
        amp.gain.exponentialRampToValueAtTime(level, at + 0.005);
        amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      } else {
        const a = Math.min(o.attack || 0.02, dur / 2);
        const r = Math.min(o.release || 0.06, dur / 2);
        amp.gain.linearRampToValueAtTime(level, at + a);
        amp.gain.setValueAtTime(level, at + Math.max(a, dur - r));
        amp.gain.linearRampToValueAtTime(0.0001, at + dur);
      }
      if (o.vibrato) {
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        lfo.frequency.setValueAtTime(o.vibrato[0], at);
        depth.gain.setValueAtTime(o.vibrato[1], at);
        lfo.connect(depth);
        depth.connect(osc.frequency);
        lfo.start(at);
        lfo.stop(at + dur + 0.05);
      }
      osc.start(at);
      osc.stop(at + dur + 0.05);
    };
    const noise = (at, dur, level, type, freq, q = 0.7) => {
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const amp = ctx.createGain();
      src.buffer = noiseBuf;
      filter.type = type;
      filter.frequency.setValueAtTime(freq, at);
      filter.Q.setValueAtTime(q, at);
      amp.gain.setValueAtTime(level, at);
      amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      src.connect(filter);
      filter.connect(amp);
      amp.connect(master);
      src.start(at);
      src.stop(at + dur + 0.02);
    };
    return {
      tone,
      noise,
      kick(at, level = 0.8) {
        const osc = ctx.createOscillator();
        const amp = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(150, at);
        osc.frequency.exponentialRampToValueAtTime(45, at + 0.12);
        amp.gain.setValueAtTime(level, at);
        amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
        osc.connect(amp);
        amp.connect(master);
        osc.start(at);
        osc.stop(at + 0.35);
      },
      snare(at, level = 0.3) { noise(at, 0.16, level, "bandpass", 1900); tone("triangle", 190, at, 0.09, level * 0.6, { pluck: true }); },
      hat(at, level = 0.08, long = false) { noise(at, long ? 0.22 : 0.04, level, "highpass", 7500); },
      clap(at, level = 0.25) { [0, 0.012, 0.024].forEach((d) => noise(at + d, 0.06, level, "bandpass", 1300, 1.2)); },
      snap(at, level = 0.2) { noise(at, 0.035, level, "bandpass", 2600, 3); },
      crash(at, level = 0.14) { noise(at, 1.4, level, "highpass", 5000); },
    };
  }

  /* ---------- sound effects ---------- */

  // Short sounds for the pop-ups and the extras, made by the same synthesiser (no sound files): a song's own sound, a
  // "hee hee" whenever one of his memes shows, and so on. Quiet, and none while call mode is open, within 10 minutes
  // of a phone number being clicked, in a hidden tab, when switched off or during the concert (it has its own music).
  // Until the page has been clicked the browser holds sound back, and these are simply skipped.
  const SFX_VOLUME = 0.16;
  let sfxCtx = null;
  let sfxSynth = null;
  let sfxBus = null;
  // play(synth, at, ctx, bus): at is when to start, by the sound's clock.
  function sfx(play, delay = 0) {
    if (switchedOff() || onCall() || document.hidden || concert) return false;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    try {
      if (!sfxCtx) {
        sfxCtx = new Ctx();
        const bus = sfxCtx.createGain();
        bus.gain.setValueAtTime(SFX_VOLUME, 0);
        bus.connect(sfxCtx.destination);
        sfxBus = bus;
        sfxSynth = makeSynth(sfxCtx, bus);
        loadHee(sfxCtx);
      }
      if (sfxCtx.state !== "running") {
        Promise.resolve(sfxCtx.resume()).catch(() => {});
        return false;
      }
      play(sfxSynth, sfxCtx.currentTime + 0.03 + delay, sfxCtx, sfxBus);
      return true;
    } catch {
      return false;
    }
  }

  const wakeSfx = () => { if (sfxCtx && sfxCtx.state !== "running") Promise.resolve(sfxCtx.resume()).catch(() => {}); };
  document.addEventListener("pointerdown", wakeSfx, true);
  document.addEventListener("keydown", wakeSfx, true);

  // A falsetto "hee hee": a breathy h, then a squeal through an "ee"-like filter, gliding up. n syllables, the last
  // the longest; pitch around 1.
  function heeHee(s, t, { n = 2, pitch = 1 } = {}) {
    let at = t;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1;
      const f0 = (1050 + i * 90) * pitch;
      const f1 = f0 * (last ? 1.38 : 1.22);
      const dur = last ? 0.24 : 0.14;
      s.noise(at, 0.05, 0.22, "bandpass", 3400, 1.4);
      s.tone("sawtooth", f0, at + 0.03, dur, 0.55, { glide: f1, cutoff: 2700, band: true, q: 2.5, vibrato: [9, f0 * 0.025], attack: 0.015, release: 0.06 });
      s.tone("sine", f0, at + 0.03, dur, 0.22, { glide: f1, vibrato: [9, f0 * 0.025], attack: 0.015, release: 0.06 });
      at += dur + 0.1;
    }
  }
  // Caro's own recording of the "hee hee", fetched once; until it has loaded (or if it can't be), the synthesiser's.
  let heeClip = null;
  let heeAsked = false;
  function loadHee(ctx) {
    if (heeAsked || typeof fetch !== "function" || !ctx.decodeAudioData) return;
    heeAsked = true;
    fetch(HEE_MP3)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => new Promise((ok, no) => {
        const p = ctx.decodeAudioData(data, ok, no); // older browsers only call back
        if (p && typeof p.then === "function") p.then(ok, no);
      }))
      .then((clip) => { heeClip = clip; })
      .catch(() => { /* the synthesiser's hee hee, then */ });
  }
  function playHee(ctx, at) {
    const src = ctx.createBufferSource();
    src.buffer = heeClip;
    const g = ctx.createGain();
    g.gain.setValueAtTime(HEE_VOLUME, 0);
    src.connect(g);
    g.connect(ctx.destination); // not through the quiet effects bus: it's a voice, already at its own level
    src.start(at);
  }
  const heeNow = (delay = 0) => sfx((s, t, ctx) => {
    if (heeClip) playHee(ctx, t);
    else heeHee(s, t, { n: pick([2, 2, 2, 3, 1]), pitch: rand(0.92, 1.12) });
  }, delay);

  // Each song's own sound (some have a few to choose from).
  const STINGS = {
    dontstop: (s, t) => { // a disco string swoop and a few beats
      s.tone("sawtooth", 330, t, 0.45, 0.25, { glide: 1320, cutoff: 3200, attack: 0.02, release: 0.1 });
      s.tone("sawtooth", 333, t, 0.45, 0.2, { glide: 1330, cutoff: 3200 });
      for (let i = 0; i < 4; i++) { s.kick(t + 0.45 + i * 0.25, 0.5); s.hat(t + 0.57 + i * 0.25, 0.08); }
    },
    billiejean: (s, t) => { // two finger snaps, and a tile lighting up
      s.snap(t, 0.35);
      s.snap(t + 0.3, 0.35);
      ["E6", "B6", "E7"].forEach((n, i) => s.tone("sine", n, t + 0.55 + i * 0.07, 0.25, 0.18, { pluck: true }));
    },
    startin: (s, t) => { // a countdown
      [0, 0.25, 0.5].forEach((d) => s.tone("square", 880, t + d, 0.09, 0.12, { cutoff: 3000 }));
      s.tone("square", 1760, t + 0.75, 0.3, 0.14, { cutoff: 4000 });
    },
    thriller: (s, t) => pick([
      () => s.tone("sine", 380, t, 1.6, 0.3, { glide: 820, vibrato: [5, 14], attack: 0.3, release: 0.6 }), // a howl
      () => { // a creaky door, then an organ chord
        s.tone("sawtooth", 110, t, 0.7, 0.3, { glide: 190, cutoff: 900, band: true, q: 9 });
        ["D3", "F3", "Ab3"].forEach((n) => s.tone("square", n, t + 0.5, 1.2, 0.07, { cutoff: 900, attack: 0.05, release: 0.5 }));
      },
      () => { s.noise(t, 1.6, 0.5, "lowpass", 380); s.tone("sine", 55, t, 1.2, 0.35, { pluck: true }); }, // thunder
    ])(),
    bad: (s, t) => { // a zip, and a buckle
      for (let i = 0; i < 9; i++) s.noise(t + i * 0.035, 0.03, 0.25, "bandpass", 1400 + i * 450, 2);
      [2400, 3600].forEach((f, i) => s.tone("sine", f, t + 0.42 + i * 0.05, 0.3, 0.12, { pluck: true }));
    },
    mirror: (s, t) => ["C6", "E6", "G6", "C7", "E7"].forEach((n, i) => s.tone("triangle", n, t + i * 0.06, 0.5, 0.14, { pluck: true })), // a shimmer
    smooth: (s, t) => { // a lean, and glasses clinking
      s.tone("sine", 520, t, 0.5, 0.22, { glide: 300, vibrato: [6, 10] });
      [1800, 2700].forEach((f, i) => s.tone("triangle", f, t + 0.5 + i * 0.09, 0.35, 0.15, { pluck: true }));
    },
    bw: (s, t) => { // a record scratch
      s.tone("sawtooth", 160, t, 0.09, 0.3, { glide: 900, cutoff: 1800, band: true, q: 3 });
      s.tone("sawtooth", 900, t + 0.1, 0.12, 0.3, { glide: 180, cutoff: 1800, band: true, q: 3 });
      s.noise(t, 0.22, 0.2, "bandpass", 2200, 1.5);
    },
    rtt: (s, t) => { // a gong, and a run on the kanun
      [98, 151, 247, 318].forEach((f, i) => s.tone("sine", f, t, 2.2 - i * 0.4, 0.22 / (i + 1), { pluck: true }));
      ["E5", "F5", "G#5", "A5"].forEach((n, i) => s.tone("triangle", n, t + 0.35 + i * 0.09, 0.3, 0.12, { pluck: true }));
    },
    heal: (s, t) => ["C5", "E5", "G5"].forEach((n) => s.tone("sine", n, t, 1, 0.1, { attack: 0.05, release: 0.6 })),
  };
  // Sounds for any pop-up: a pop, a ta-da, a boing, sparkles, a whoosh.
  const BLIPS = [
    (s, t) => s.tone("sine", 420, t, 0.09, 0.3, { glide: 1300 }),
    (s, t) => {
      ["C5", "E5", "G5"].forEach((n) => s.tone("square", n, t, 0.1, 0.06, { cutoff: 2400 }));
      ["C6", "E5", "G5"].forEach((n) => s.tone("square", n, t + 0.14, 0.4, 0.06, { cutoff: 2400, release: 0.2 }));
    },
    (s, t) => s.tone("sine", 180, t, 0.4, 0.3, { glide: 620, vibrato: [14, 40] }),
    (s, t) => { for (let i = 0; i < 6; i++) s.tone("sine", 1800 + Math.random() * 2200, t + i * 0.05, 0.2, 0.08, { pluck: true }); },
    (s, t) => { s.noise(t, 0.12, 0.25, "highpass", 3000); s.tone("sine", 900, t + 0.02, 0.18, 0.15, { glide: 200 }); },
  ];
  const WHOOSH = BLIPS[4];
  const SHUTTER = (s, t) => { s.noise(t, 0.04, 0.4, "highpass", 2500); s.noise(t + 0.09, 0.05, 0.35, "highpass", 2000); };
  const VHS = (s, t) => { s.tone("sawtooth", 60, t, 0.35, 0.18, { cutoff: 800 }); s.noise(t, 0.35, 0.2, "bandpass", 900, 0.8); };
  const BUZZER = (s, t) => s.tone("square", 140, t, 0.35, 0.16, { cutoff: 900 });
  const SLIDE = (s, t) => s.tone("sine", 700, t, 0.6, 0.18, { glide: 180, vibrato: [12, 20] }); // moonwalking away
  const THUD = (s, t) => { // a mic hitting the floor, and a squeal of feedback
    s.kick(t, 0.9);
    s.noise(t, 0.25, 0.35, "lowpass", 320);
    s.tone("sine", 2350, t + 0.08, 0.7, 0.05, { glide: 2900, vibrato: [7, 25], attack: 0.1, release: 0.3 });
  };
  const CLUNK = (s, t) => { // a big light switching on, and its hum
    s.noise(t, 0.07, 0.5, "lowpass", 700);
    s.kick(t, 0.5);
    s.tone("sawtooth", 60, t + 0.05, 1.2, 0.05, { cutoff: 320, attack: 0.1, release: 0.5 });
  };
  const DROP = (s, t) => { s.kick(t, 0.9); s.tone("sine", 150, t, 0.5, 0.35, { glide: 45 }); }; // the aviators land
  const BLOW = (s, t) => s.noise(t, 0.9, 0.3, "bandpass", 900, 0.6); // blowing the candles out
  const CHIME = (s, t) => ["G5", "B5", "D6", "G6"].forEach((n, i) => s.tone("sine", n, t + i * 0.12, 0.9, 0.1, { pluck: true }));
  const GROAN = (s, t) => { // a zombie's groan
    s.tone("sawtooth", 130, t, 1.1, 0.25, { glide: 82, cutoff: 700, vibrato: [5, 6], attack: 0.15, release: 0.4 });
    s.noise(t, 1, 0.12, "lowpass", 500);
  };
  const PARTY = (s, t) => { // two party horns, and a crash
    [0, 0.3].forEach((d) => s.tone("sawtooth", 520, t + d, 0.35, 0.12, { glide: 760, cutoff: 2200, attack: 0.02, release: 0.1 }));
    s.crash(t + 0.6, 0.2);
  };

  // The disco break's tune: four on the floor, an octave bass, claps, offbeat hats and string stabs (an original
  // groove, like the concert's). bars of 4 beats.
  function musDisco(s, t, beat, bars) {
    const st = beat / 4;
    const BARS = ["Am", "D", "G", "Em"];
    const CHORD = { Am: ["A3", "C4", "E4"], D: ["F#3", "A3", "D4"], G: ["G3", "B3", "D4"], Em: ["E3", "G3", "B3"] };
    const ROOT = { Am: "A1", D: "D2", G: "G1", Em: "E2" };
    const RIFF = [["E5", 0], ["G5", 2], ["A5", 3], ["C6", 6], ["A5", 8], ["G5", 11], ["E5", 12]];
    for (let b = 0; b < bars; b++) {
      const c = BARS[b % 4];
      const bt = t + b * 4 * beat;
      hits("x...x...x...x...", bt, st, (at) => s.kick(at, 0.55));
      hits("..x...x...x...x.", bt, st, (at) => s.hat(at, 0.1, true));
      hits("....x.......x...", bt, st, (at) => s.clap(at, 0.28));
      for (let i = 0; i < 8; i++) s.tone("sawtooth", up(ROOT[c], i % 2 ? 12 : 0), bt + i * 2 * st, st * 1.6, 0.2, { cutoff: 900, pluck: true });
      [1.5, 3.5].forEach((q) => CHORD[c].forEach((n) => s.tone("sawtooth", up(n, 12), bt + q * beat, beat * 0.35, 0.045, { cutoff: 3200, attack: 0.01, release: 0.1 })));
      if (b % 2 === 1) RIFF.forEach(([n, at]) => s.tone("square", n, bt + at * st, st * 1.8, 0.05, { cutoff: 2600, release: 0.08 }));
    }
    s.crash(t + bars * 4 * beat, 0.16);
  }

  // Happy Birthday (a public-domain tune), in 3/4 with a pickup, over oom-pah-pah chords; lines: how many of its four
  // lines to play. Returns the length in seconds.
  const HBD = [
    [["G4", 0.75], ["G4", 0.25], ["A4", 1], ["G4", 1], ["C5", 1], ["B4", 2]],
    [["G4", 0.75], ["G4", 0.25], ["A4", 1], ["G4", 1], ["D5", 1], ["C5", 2]],
    [["G4", 0.75], ["G4", 0.25], ["G5", 1], ["E5", 1], ["C5", 1], ["B4", 1], ["A4", 1]],
    [["F5", 0.75], ["F5", 0.25], ["E5", 1], ["C5", 1], ["D5", 1], ["C5", 3]],
  ];
  const HBD_BARS = ["C", "G", "G", "C", "C", "F", "G", "C"];
  const HBD_CHORD = { C: ["C4", "E4", "G4"], G: ["B3", "D4", "F4"], F: ["A3", "C4", "F4"] };
  const HBD_ROOT = { C: "C3", G: "G2", F: "F2" };
  function hbdTune(s, t, beat, lines = 4) {
    let at = t;
    HBD.slice(0, lines).forEach((line) => line.forEach(([n, len]) => {
      s.tone("triangle", n, at, len * beat * 0.92, 0.17, { attack: 0.02, release: 0.15 });
      s.tone("sine", up(n, 12), at, len * beat * 0.9, 0.04, { attack: 0.02, release: 0.15 });
      at += len * beat;
    }));
    const bars = lines === 4 ? 8 : Math.floor((at - t - beat) / (3 * beat));
    for (let b = 0; b < bars; b++) {
      const c = HBD_BARS[b];
      const bt = t + beat + b * 3 * beat; // after the pickup
      s.tone("sine", HBD_ROOT[c], bt, beat * 0.9, 0.26, { pluck: true });
      [1, 2].forEach((q) => HBD_CHORD[c].forEach((n) => s.tone("triangle", n, bt + q * beat, beat * 0.5, 0.035, { pluck: true })));
    }
    return at - t;
  }
  // The concert's birthday part: the tune for Ben, then party horns.
  function musBen(s, t) {
    s.crash(t, 0.16);
    const len = hbdTune(s, t + 0.3, 0.42);
    PARTY(s, t + 0.3 + len + 0.1);
  }
  // The concert's goodbye to Kaity: a soft, original music-box tune over warm chords.
  function musKaity(s, t) {
    const beat = 0.5;
    const BARS = ["F", "C", "Dm", "Bb"];
    const CHORD = { F: ["F3", "A3", "C4"], C: ["E3", "G3", "C4"], Dm: ["D3", "F3", "A3"], Bb: ["D3", "F3", "Bb3"] };
    const TUNE = [[["A5", 1], ["C6", 1], ["A5", 1], ["G5", 1]], [["E5", 1], ["G5", 1], ["C6", 2]],
      [["D6", 1], ["C6", 1], ["A5", 1], ["F5", 1]], [["G5", 2], ["F5", 2]]];
    BARS.forEach((c, b) => {
      const bt = t + b * 4 * beat;
      CHORD[c].forEach((n) => s.tone("triangle", n, bt, 4 * beat, 0.05, { attack: 0.3, release: 0.6 }));
      let at = bt;
      TUNE[b].forEach(([n, len]) => { s.tone("sine", n, at, len * beat * 1.3, 0.09, { pluck: true }); at += len * beat; });
    });
    s.tone("sine", "F6", t + 16 * beat, 2, 0.06, { pluck: true });
  }

  // A song's pop-up: mostly the song's own sound, sometimes a blip; then a hee hee when a meme of his shows.
  function popSound(song, meme) {
    sfx((s, t) => (STINGS[song.id] && Math.random() < 0.65 ? STINGS[song.id] : pick(BLIPS))(s, t));
    if (meme) heeNow(0.85);
  }

  // Act 1, a spooky minor groove: a howl, an organ, a walking bass and a wobbly theremin.
  function musThriller(s, t, beat) {
    const st = beat / 4;
    const BARS = ["Dm", "Dm", "Bb", "A", "Dm", "Dm", "Gm", "A"];
    const CHORD = { Dm: ["D3", "F3", "A3"], Bb: ["Bb2", "D3", "F3"], A: ["A2", "C#3", "E3"], Gm: ["G2", "Bb2", "D3"] };
    const ROOT = { Dm: "D2", Bb: "Bb1", A: "A1", Gm: "G1" };
    const RIFF = [[0, 0], [3, 0], [4, 12], [6, 3], [8, 0], [11, 7], [12, 10], [14, 12]];
    const LEAD = [null, [["A4", 2], ["G4", 1], ["F4", 1]], null, [["E4", 2], ["C#5", 2]], [["D5", 1], ["C5", 1], ["A4", 2]],
      [["F4", 2], ["A4", 2]], [["Bb4", 2], ["A4", 1], ["G4", 1]], [["A4", 3]]];
    s.tone("sine", 380, t + 0.05, 2.2, 0.12, { glide: 820, vibrato: [5, 14], attack: 0.4, release: 0.8 }); // a wolf howls
    BARS.forEach((c, b) => {
      const bt = t + b * 4 * beat;
      CHORD[c].forEach((n) => s.tone("square", n, bt, 4 * beat, 0.03, { cutoff: 800, attack: 0.1, release: 0.25 }));
      RIFF.forEach(([i, semi]) => s.tone("sawtooth", up(ROOT[c], semi), bt + i * st, st * 1.6, 0.3, { cutoff: 520, pluck: true }));
      hits("x...x...x...x...", bt, st, (at) => s.kick(at, 0.7));
      hits("....x.......x...", bt, st, (at) => s.snare(at, 0.26));
      hits("..x...x...x...x.", bt, st, (at) => s.hat(at, 0.07));
      let lt = bt;
      (LEAD[b] || []).forEach(([n, beats]) => {
        s.tone("sine", n, lt, beats * beat * 0.95, 0.15, { vibrato: [6, 8], attack: 0.08, release: 0.2 });
        lt += beats * beat;
      });
    });
  }

  // Act 2, a tight 80s dance groove: syncopated bass, short chord stabs, finger snaps and a little bell tune.
  function musGroove(s, t, beat) {
    const st = beat / 4;
    const BARS = ["Am7", "Am7", "Dm7", "Em7", "Am7", "Am7", "Dm7", "Em7"];
    const CHORD = { Am7: ["A3", "C4", "E4", "G4"], Dm7: ["D3", "F3", "A3", "C4"], Em7: ["E3", "G3", "B3", "D4"] };
    const ROOT = { Am7: "A1", Dm7: "D2", Em7: "E2" };
    const BASS = [[0, 0, 2], [2, 12, 1], [4, 7, 2], [7, 10, 1], [8, 0, 2], [10, 3, 1], [11, 5, 2], [14, 7, 1]];
    const BELL = [["E5", 1], ["D5", 1], ["C5", 1], ["A4", 1], ["G4", 1], ["A4", 1], ["C5", 2]]; // in eighths
    BARS.forEach((c, b) => {
      const bt = t + b * 4 * beat;
      BASS.forEach(([i, semi, len]) => s.tone("sawtooth", up(ROOT[c], semi), bt + i * st, st * len * 0.95, 0.32, { cutoff: 650, pluck: true }));
      [2, 10].forEach((i) => CHORD[c].forEach((n) => s.tone("square", n, bt + i * st, 0.14, 0.035, { cutoff: 2200, pluck: true })));
      hits("x.....x...x.....", bt, st, (at) => s.kick(at, 0.75));
      hits("....x.......x...", bt, st, (at) => { s.snare(at, 0.22); s.snap(at, 0.2); });
      hits("xxxxxxxxxxxxxxxx", bt, st, (at, i) => s.hat(at, i % 2 ? 0.035 : 0.07));
      if (b % 2 === 1) {
        let lt = bt;
        BELL.forEach(([n, eighths]) => {
          s.tone("triangle", n, lt, eighths * beat * 0.45, 0.12, { pluck: true });
          s.tone("sine", up(n, 12), lt, eighths * beat * 0.3, 0.04, { pluck: true });
          lt += (eighths * beat) / 2;
        });
      }
    });
  }

  // Act 3, a fuzzy rock riff in power chords.
  function musRock(s, t, beat) {
    const st = beat / 4;
    const RIFF_A = [[0, "E2"], [3, "E2"], [6, "G2"], [8, "A2"], [11, "A2"], [14, "B2"]];
    const RIFF_B = [[0, "A2"], [3, "A2"], [6, "C3"], [8, "D3"], [11, "D3"], [14, "E3"]];
    for (let b = 0; b < 8; b++) {
      const bt = t + b * 4 * beat;
      const riff = b === 7 ? [[0, "E2"]] : b < 4 ? RIFF_A : RIFF_B;
      riff.forEach(([i, note]) => {
        const len = b === 7 ? 4 * beat : st * 2.6;
        [0, 7, 12].forEach((semi) => {
          s.tone("sawtooth", up(note, semi + 12), bt + i * st, len, 0.05, { dist: true });
          s.tone("sawtooth", up(note, semi + 12.08), bt + i * st, len, 0.05, { dist: true });
        });
        s.tone("sawtooth", note, bt + i * st, len * 0.9, 0.3, { cutoff: 450, pluck: b !== 7 });
      });
      if (b === 0 || b === 4 || b === 7) s.crash(bt);
      if (b === 7) { s.kick(bt, 0.8); continue; }
      hits("x.....x.x.......", bt, st, (at) => s.kick(at, 0.8));
      hits(b === 6 ? "....x.......xxxx" : "....x.......x...", bt, st, (at) => s.snare(at, 0.3));
      hits("x.x.x.x.x.x.x.x.", bt, st, (at) => s.hat(at, 0.07));
    }
  }

  // Act 4, a swung groove with an Egyptian-sounding scale and a plucked, kanun-like lead.
  function musPalace(s, t, beat) {
    const st = beat / 4;
    const swing = 0.33;
    const BARS = ["E", "F", "E", "Dm", "E", "F", "E", "Dm"];
    const CHORD = { E: ["E3", "G#3", "B3"], F: ["F3", "A3", "C4"], Dm: ["D3", "F3", "A3"] };
    const ROOT = { E: "E2", F: "F2", Dm: "D2" };
    const BASS = [[0, 0], [6, 0], [10, 12], [12, 0], [14, -2]];
    const RUN = ["E5", "F5", "G#5", "A5", "B5", "A5", "G#5", "F5", "E5"];
    const LONG = { 0: [["B4", 2], ["G#4", 2]], 2: [["C5", 2], ["B4", 2]], 4: [["B4", 2], ["G#4", 2]], 6: [["D5", 1], ["C5", 1], ["B4", 2]] };
    const pluck = (n, at, len) => { s.tone("triangle", n, at, len, 0.14, { pluck: true }); s.tone("sine", up(n, 12), at, len * 0.6, 0.04, { pluck: true }); };
    BARS.forEach((c, b) => {
      const bt = t + b * 4 * beat;
      CHORD[c].forEach((n) => s.tone("sawtooth", n, bt, 4 * beat, 0.025, { cutoff: 1100, attack: 0.15, release: 0.3 }));
      BASS.forEach(([i, semi]) => s.tone("sawtooth", up(ROOT[c], semi), bt + i * st + (i % 2 ? swing * st : 0), st * 1.8, 0.3, { cutoff: 600, pluck: true }));
      hits("x......x..x.....", bt, st, (at) => s.kick(at, 0.75), swing);
      hits("....x.......x...", bt, st, (at, i) => { s.snare(at, 0.24); if (i === 12) s.clap(at, 0.2); }, swing);
      hits("xxxxxxxxxxxxxxxx", bt, st, (at, i) => s.hat(at, i % 2 ? 0.03 : 0.06), swing);
      if (b % 2 === 1) RUN.forEach((n, i) => pluck(n, bt + i * st + (i % 2 ? swing * st : 0), i === RUN.length - 1 ? st * 6 : st * 1.4));
      else {
        let lt = bt;
        LONG[b].forEach(([n, beats]) => { s.tone("sine", n, lt, beats * beat * 0.95, 0.12, { vibrato: [5.5, 6], attack: 0.05, release: 0.2 }); pluck(n, lt, beat); lt += beats * beat; });
      }
    });
  }

  // The encore, a gentle ballad: warm chords and bells, then a last, long chord.
  function musEncore(s, t, beat) {
    const BARS = ["C", "G/B", "Am", "F", "C", "G/B", "F", "G"];
    const CHORD = { C: ["C4", "E4", "G4"], "G/B": ["B3", "D4", "G4"], Am: ["A3", "C4", "E4"], F: ["F3", "A3", "C4"], G: ["G3", "B3", "D4"] };
    const ROOT = { C: "C2", "G/B": "B1", Am: "A1", F: "F1", G: "G1" };
    const MELODY = [[["E5", 1], ["G5", 1], ["A5", 1], ["G5", 1]], [["D5", 2], ["B4", 2]], [["C5", 1], ["E5", 1], ["A5", 2]], [["F5", 1], ["E5", 1], ["C5", 2]],
      [["E5", 1], ["G5", 1], ["C6", 2]], [["B5", 1], ["A5", 1], ["G5", 2]], [["A5", 1], ["G5", 1], ["F5", 1], ["E5", 1]], [["D5", 2], ["B4", 2]]];
    BARS.forEach((c, b) => {
      const bt = t + b * 4 * beat;
      CHORD[c].forEach((n) => {
        s.tone("triangle", n, bt, 4 * beat, 0.05, { attack: 0.5, release: 0.8 });
        s.tone("sine", up(n, -12), bt, 4 * beat, 0.03, { attack: 0.5, release: 0.8 });
      });
      s.tone("sine", ROOT[c], bt, 4 * beat, 0.2, { attack: 0.05, release: 0.6 });
      s.kick(bt, 0.3);
      let lt = bt;
      MELODY[b].forEach(([n, beats]) => {
        s.tone("sine", n, lt, beats * beat * 1.6, 0.13, { pluck: true });
        s.tone("sine", up(n, 12), lt, beats * beat * 0.5, 0.03, { pluck: true });
        lt += beats * beat;
      });
    });
    const end = t + BARS.length * 4 * beat;
    ["C3", "G3", "C4", "E4", "G4", "C5"].forEach((n) => s.tone("triangle", n, end, 3.2, 0.05, { attack: 0.03, release: 2.4 }));
    s.tone("sine", "C6", end, 2.5, 0.08, { pluck: true });
  }

  // The bow: applause and cheers, many quick claps scattered over a few seconds, swelling then fading, and whistles.
  function applause(s, t) {
    for (let i = 0; i < 220; i++) {
      const at = t + Math.pow(Math.random(), 0.8) * 5.5;
      const fade = Math.max(0.05, 1 - (at - t) / 6.2);
      s.noise(at, 0.035, 0.2 * fade * (0.5 + Math.random() * 0.5), "bandpass", 900 + Math.random() * 1800, 1.4);
    }
    [0.4, 1.6, 2.8].forEach((d) => s.tone("sine", 1900, t + d, 0.5, 0.06, { glide: 2600, vibrato: [7, 30] }));
  }

  // The credits: a soft, slow groove under the names (warm chords, a bass, brushed beats and a music-box tune).
  function musCredits(s, t, beat) {
    const st = beat / 4;
    const BARS = ["F", "G", "Em", "Am", "F", "G", "C", "C"];
    const CHORD = { F: ["F3", "A3", "C4", "E4"], G: ["G3", "B3", "D4", "F4"], Em: ["E3", "G3", "B3", "D4"], Am: ["A3", "C4", "E4", "G4"], C: ["C4", "E4", "G4", "B4"] };
    const ROOT = { F: "F1", G: "G1", Em: "E2", Am: "A1", C: "C2" };
    const BOX = [["C6", "A5", "G5", "E5"], ["D6", "B5", "G5", "F5"], ["B5", "G5", "E5", "D5"], ["C6", "A5", "E5", "C5"]];
    BARS.forEach((c, b) => {
      const bt = t + b * 4 * beat;
      CHORD[c].forEach((n) => s.tone("triangle", n, bt, 4 * beat, 0.04, { attack: 0.4, release: 0.8 }));
      [0, 2].forEach((q) => s.tone("sine", up(ROOT[c], q ? 7 : 0), bt + q * beat, 2 * beat * 0.9, 0.22, { attack: 0.03, release: 0.3 }));
      hits("x.......x.......", bt, st, (at) => s.kick(at, 0.35));
      hits("....x.......x...", bt, st, (at) => s.snap(at, 0.12));
      hits("..x...x...x...x.", bt, st, (at) => s.hat(at, 0.03));
      if (b < 6) BOX[b % 4].forEach((n, i) => s.tone("sine", n, bt + i * beat, beat * 1.4, 0.07, { pluck: true }));
    });
  }

  // banner: its label on the LED wall (above the title), and the act it is.
  const ACTS = [
    { id: "thriller", banner: "Act 1 \u00B7 Thriller", bpm: 112, bars: 8, play: musThriller },
    { id: "billiejean", banner: "Act 2 \u00B7 Billie Jean", bpm: 116, bars: 8, play: musGroove },
    { id: "bw", banner: "Act 3 \u00B7 Black or White", bpm: 116, bars: 8, play: musRock },
    { id: "rtt", banner: "Act 4 \u00B7 Remember the Time", bpm: 96, bars: 8, play: musPalace },
    { id: "heal", banner: "Encore \u00B7 Heal the World", bpm: 76, bars: 8, play: musEncore },
  ];
  const actMs = (a) => (a.bars * 4 * 60000) / a.bpm;
  const CREDITS_BPM = 88; // 8 bars: about 22 seconds, as long as the credits
  // The whole show's music: the acts back to back, the applause for the bow (the encore's last chord rings into it),
  // then the credits. Each part's start in seconds from the first act.
  function concertParts() {
    const parts = [];
    let t = 0;
    ACTS.forEach((a) => { parts.push({ name: a.id, at: t, play: (s, at) => a.play(s, at, 60 / a.bpm) }); t += (a.bars * 4 * 60) / a.bpm; });
    parts.push({ name: "ben", at: t, play: musBen });
    t += BEN_MS / 1000;
    parts.push({ name: "kaity", at: t, play: musKaity });
    t += KAITY_MS / 1000;
    parts.push({ name: "bow", at: t, play: applause });
    t += BOW_MS / 1000;
    parts.push({ name: "credits", at: t, play: (s, at) => musCredits(s, at, 60 / CREDITS_BPM) });
    return { parts, end: t + CREDITS_MS / 1000 + 1 };
  }

  // Starts the concert music, delay seconds from now; returns its handle, or null when there is no sound to play
  // (no audio support, a call). force: someone clicked "Play the music again", so a call does not hold it back.
  // from: the part to start at (a preview of the bow or the credits).
  function playConcert(force = false, delay = 0.15, from = null) {
    if (tune) return tune;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx || (!force && onCall())) return null;
    let ctx;
    try { ctx = new Ctx(); } catch { return null; }
    const t0 = ctx.currentTime + delay;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, t0);
    master.gain.linearRampToValueAtTime(MUSIC_VOLUME, t0 + 0.3);
    master.connect(ctx.destination);
    const s = makeSynth(ctx, master);
    const plan = concertParts();
    const first = from ? plan.parts.find((p) => p.name === from) : plan.parts[0];
    const skip = first ? first.at : 0;
    const parts = plan.parts.filter((p) => p.at >= skip).map((p) => ({ at: t0 + p.at - skip, play: p.play }));
    const length = t0 + plan.end - skip - ctx.currentTime;
    // Each part's notes are made a couple of seconds before it starts (by the music's own clock, which waits while
    // the browser holds the sound back), rather than all at once.
    let fed = 0;
    const feed = () => {
      while (fed < parts.length && parts[fed].at < ctx.currentTime + 2) {
        parts[fed].play(s, parts[fed].at);
        fed += 1;
      }
    };

    let stopped = false;
    let endTimer = 0;
    const armEnd = () => { if (!endTimer && !stopped && ctx.state === "running") endTimer = setTimeout(() => handle.stop(), (length + 0.3) * 1000); };
    const watch = setInterval(() => {
      if (root.classList.contains("call-open") || document.hidden) handle.stop();
      else feed();
    }, 500);
    const handle = {
      stop() {
        if (stopped) return;
        stopped = true;
        clearInterval(watch);
        clearTimeout(endTimer);
        if (tune === handle) tune = null;
        if (ticketRefresh) ticketRefresh();
        try {
          const now = ctx.currentTime;
          master.gain.cancelScheduledValues(now);
          master.gain.setValueAtTime(master.gain.value, now);
          master.gain.linearRampToValueAtTime(0, now + 0.3);
        } catch { /* it closes anyway */ }
        setTimeout(() => { try { Promise.resolve(ctx.close()).catch(() => {}); } catch { /* already closed */ } }, 400);
      },
      blocked: () => ctx.state !== "running", // the browser plays sound only after a click on the page
      play() { try { Promise.resolve(ctx.resume()).then(() => { armEnd(); if (ticketRefresh) ticketRefresh(); }, () => {}); } catch { /* still held back */ } },
      length,
    };
    ctx.onstatechange = () => { armEnd(); if (ticketRefresh) ticketRefresh(); };
    feed();
    tune = handle;
    if (ctx.state !== "running") handle.play();
    armEnd();
    return handle;
  }

  /* ---------- the finale: a concert ---------- */

  function cairoNow() {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
        .formatToParts(new Date(Date.now()));
      const get = (t) => (parts.find((p) => p.type === t) || {}).value || "";
      return { day: `${get("year")}-${get("month")}-${get("day")}`, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
    } catch {
      return { day: "", minutes: 0 };
    }
  }
  const finaleDue = () => { const now = cairoNow(); return now.day === FINALE_DAY && now.minutes >= FINALE_FROM; };
  function slotNow() {
    const m = cairoNow().minutes;
    let song = SONGS[0];
    SONGS.forEach((s) => { if (m >= s.from) song = s; });
    return song;
  }

  // The crowd in front of the stage, in three rows (the back row small and lit purple by the stage, the front row big
  // and dark): heads with buns or curls, shoulders, and raised arms waving phones with their lights on or glow sticks.
  const n2 = (v) => Math.round(v * 10) / 10;
  function crowdSvg() {
    const ROWS = [
      { n: 40, y: 92, r: 9, fill: "#2b2047", rim: "rgba(200,160,255,.35)" },
      { n: 30, y: 128, r: 12, fill: "#171030", rim: "rgba(200,160,255,.25)" },
      { n: 22, y: 176, r: 17, fill: "#07050f", rim: "rgba(255,200,255,.18)" },
    ];
    let svg = '<svg viewBox="0 0 1200 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      '<defs><filter id="mjGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4"/></filter></defs>';
    ROWS.forEach((row) => {
      const gap = 1200 / row.n;
      for (let i = 0; i < row.n; i++) {
        const x = n2(i * gap + gap / 2 + rand(-gap / 4, gap / 4));
        const y = n2(row.y + rand(-4, 6));
        const r = n2(row.r * rand(0.9, 1.12));
        let g = `<g class="mj-fan" style="animation-delay:-${rand(0, 0.5).toFixed(2)}s" fill="${row.fill}" stroke="${row.rim}" stroke-width="1">`;
        const hair = Math.random();
        if (hair < 0.2) g += `<circle cx="${x}" cy="${n2(y - r)}" r="${n2(r * 0.45)}"/>`;
        else if (hair < 0.4) g += `<circle cx="${n2(x - r * 0.7)}" cy="${n2(y - r * 0.3)}" r="${n2(r * 0.55)}"/><circle cx="${n2(x + r * 0.7)}" cy="${n2(y - r * 0.3)}" r="${n2(r * 0.55)}"/>`;
        g += `<ellipse cx="${x}" cy="${y}" rx="${n2(r * 0.92)}" ry="${r}"/>` +
          `<path d="M${n2(x - r * 2.1)} 240Q${n2(x - r * 2)} ${n2(y + r * 1.3)} ${x} ${n2(y + r * 1.15)}Q${n2(x + r * 2)} ${n2(y + r * 1.3)} ${n2(x + r * 2.1)} 240z"/>`;
        const arm = Math.random();
        if (arm < 0.38) {
          const side = Math.random() < 0.5 ? -1 : 1;
          const sx = n2(x + side * r * 1.2);
          const sy = n2(y + r * 1.6);
          const hx = n2(x + side * r * 2);
          const hy = n2(y - r * 2.2);
          g += `<g class="mj-arm" style="transform-origin:${sx}px ${sy}px;animation-delay:-${rand(0, 1.1).toFixed(2)}s">` +
            `<path d="M${sx} ${sy}L${hx} ${hy}" stroke="${row.fill}" stroke-width="${n2(r * 0.55)}" stroke-linecap="round"/>`;
          if (arm < 0.2) { // a phone, its torch on
            g += `<circle cx="${hx}" cy="${n2(hy - r * 0.4)}" r="${n2(r * 1.3)}" fill="rgba(255,250,220,.4)" stroke="none" filter="url(#mjGlow)"/>` +
              `<rect x="${n2(hx - r * 0.3)}" y="${n2(hy - r * 0.9)}" width="${n2(r * 0.6)}" height="${r}" rx="2" fill="#fffbe6" stroke="none"/>`;
          } else { // a glow stick
            const c = pick(["#ff3da5", "#22c3ff", "#ffd400", "#52e06a"]);
            const tip = `M${hx} ${hy}L${n2(hx + side * r * 0.4)} ${n2(hy - r * 1.6)}`;
            g += `<path d="${tip}" stroke="${c}" stroke-width="${n2(r * 0.9)}" stroke-linecap="round" opacity=".55" filter="url(#mjGlow)"/>` +
              `<path d="${tip}" stroke="${c}" stroke-width="${n2(r * 0.3)}" stroke-linecap="round"/>`;
          }
          g += "</g>";
        }
        svg += g + "</g>";
      }
    });
    return svg + "</svg>";
  }
  const LIGHTS = [["8%", "rgba(255,248,214,.4)", "2.6s"], ["30%", "rgba(255,170,230,.32)", "3.2s"], ["52%", "rgba(170,210,255,.32)", "2.2s"], ["74%", "rgba(255,248,214,.4)", "3.6s"]]
    .map(([x, c, t]) => `<i style="--x:${x};--c:${c};--t:${t}"></i>`).join("");
  const LAMPS = [6, 17, 28, 39, 50, 61, 72, 83, 94].map((x, i) =>
    `<i style="--x:${x}%;--c:${["#fff3c4", "#ff8ad8", "#8ad0ff"][i % 3]};--t:${(0.6 + (i % 4) * 0.25).toFixed(2)}s"></i>`).join("");
  const EQ = Array.from({ length: 28 }, (_, i) => `<i style="--d:${(0.32 + ((i * 37) % 11) / 20).toFixed(2)}s"></i>`).join("");
  // Each act's look: the LED wall's colours and words, and what the two side screens show (they change every few seconds).
  const memeSrc = (id) => (MEMES.find((m) => m.id === id) || {}).src;
  const WALLS = {
    thriller: ["#2b0000", "#b3121b", "THRILLER"],
    billiejean: ["#111111", "#ff3da5", "BILLIE JEAN"],
    bw: ["#000000", "#9a9a9a", ""],
    rtt: ["#0b3c49", "#d4af37", "REMEMBER THE TIME"],
    heal: ["#0d3b66", "#2a9d8f", "HAPPY HOLIDAYS"],
    ben: ["#ff4fa3", "#ffb703", "HAPPY BIRTHDAY, BEN!"],
    kaity: ["#2a6f97", "#e9c46a", "THANK YOU, KAITY!"],
    bow: ["#3a0ca3", "#d4af37", "THANK YOU, GGO!"],
    intro: ["#3a0ca3", "#f72585", "LIVE AT GGO"],
  };
  const SCREENS = {
    thriller: () => SONG_MEMES.thriller,
    billiejean: () => SONG_MEMES.billiejean.concat(memeSrc("camera")),
    bw: () => [memeSrc("hehe"), memeSrc("nohehe")],
    rtt: () => SONG_MEMES.rtt.concat(CARO_PHARAOH),
    heal: () => [TEAM_PIC, memeSrc("backrooms"), memeSrc("hehe")],
    ben: () => [TEAM_PIC, memeSrc("hehe")],
    kaity: () => [TEAM_PIC, CARO_PHARAOH],
    bow: () => [TEAM_PIC, CARO_PHARAOH],
    intro: () => [memeSrc("hehe"), memeSrc("backrooms")],
  };
  const SCREEN_EVERY = 3200;
  const THANKS = "Thank you for a brilliant year, and for being such good sports this week. Happy holidays from Caro and the GGO team.";
  const NOTES = { // the smaller words under the wall's title
    heal: THANKS,
    ben: "From Caro, Michael and the whole GGO team. Moonwalk into a brilliant year!",
    kaity: "It's Kaity's last day at GGO. Thank you for everything, and good luck with what comes next. We'll miss you!",
  };

  // The concert takes over the screen: a night-sky arena with an LED wall, two side screens, a lighting truss and a
  // stage, curtains, and the crowd in front. Then the acts, each to its own music, the encore, the bow, the credits
  // and the ticket. Escape, "Leave the concert", call mode or the switch end it early ("Leave" still gives the
  // ticket). For real (not a ?mj=finale preview) it is remembered on this computer and everything stops.
  // from: "bow" or "credits" to start there (the ?mj=bow and ?mj=credits previews).
  function finale(preview = false, from = null) {
    if (!preview) {
      finished = true;
      try { localStorage.setItem(FINALE_KEY, "done"); } catch { /* shown again after a reload, at worst */ }
      [popTimer, gagTimer, tickTimer, extraTimer].forEach(clearTimeout);
    }
    injectStyles();
    endShow(true);
    [...open].forEach(closeWin);
    stopFx();
    if (tune) tune.stop(); // a preview's music, say: the concert has its own
    const stage = el("div", "mj-stage");
    stage.setAttribute("aria-hidden", "true");
    stage.innerHTML = '<div class="mj-arena"></div>' +
      `<div class="mj-wall"><div class="mj-wall-morph"></div><small></small><b></b><span></span><div class="mj-eq">${EQ}</div></div>` +
      '<div class="mj-screen is-l"><img alt="" draggable="false"><span>LIVE</span></div>' +
      '<div class="mj-screen is-r"><img alt="" draggable="false"><span>LIVE</span></div>' +
      `<div class="mj-lights">${LIGHTS}</div><div class="mj-truss">${LAMPS}</div>` +
      '<div class="mj-platform"><div class="mj-stagefloor"></div></div><div class="mj-troupe"></div>' +
      '<div class="mj-curtain is-left"></div><div class="mj-curtain is-right"></div>' +
      '<div class="mj-marquee">THE LAST SHIFT TOUR<small>One night only, live at GGO</small></div><div class="mj-banner"></div>';
    const crowd = el("div", "mj-crowd");
    crowd.setAttribute("aria-hidden", "true");
    crowd.innerHTML = crowdSvg();
    const exit = el("button", "mj-leave");
    exit.type = "button";
    exit.textContent = "Leave the concert";
    document.body.append(stage, crowd, exit);
    root.classList.add("mj-concert");
    const wall = stage.querySelector(".mj-wall");
    const c = {
      timers: [], stage, crowd, exit, banner: stage.querySelector(".mj-banner"), troupe: stage.querySelector(".mj-troupe"),
      wall, wallAct: wall.querySelector("small"), wallText: wall.querySelector("b"), wallNote: wall.querySelector("span"),
      wallMorph: wall.querySelector(".mj-wall-morph"),
      screens: [...stage.querySelectorAll(".mj-screen img")], floor: stage.querySelector(".mj-stagefloor"),
      dancers: [], wins: [], watch: 0, screenTimer: 0, morphTimer: 0,
    };
    concert = c;
    dressStage(c, from === "bow" || from === "credits" ? "bow" : "intro");
    exit.addEventListener("click", () => { endShow(true); popTicket(); });
    c.watch = setInterval(() => { if (root.classList.contains("call-open") || switchedOff()) endShow(true); }, 500);
    playConcert(false, INTRO_MS / 1000, from);
    const at = (ms, fn) => c.timers.push(setTimeout(() => { if (concert === c) fn(); }, ms));
    at(INTRO_MS, () => stage.classList.add("is-open"));
    let t = INTRO_MS;
    if (!from) {
      ACTS.forEach((act) => {
        const len = actMs(act);
        at(t, () => runAct(c, act, len));
        t += len;
      });
    }
    if (!from || from === "ben") { // the dedications
      at(t, () => tribute(c, "ben"));
      t += BEN_MS;
      at(t, () => tribute(c, "kaity"));
      t += KAITY_MS;
    }
    if (from !== "credits") {
      at(t, () => curtainCall(c));
      t += BOW_MS;
    }
    at(t, () => rollCredits(c));
    t += CREDITS_MS;
    at(t, () => stage.classList.remove("is-open")); // the curtains close
    at(t + CLOSE_MS, () => { endShow(false); popTicket(); });
  }

  // The LED wall and the side screens for an act (or the bow). label: the small line above the title ("Act 1").
  function dressStage(c, id, label = "") {
    const [a, b, text] = WALLS[id];
    c.wall.style.setProperty("--w1", a);
    c.wall.style.setProperty("--w2", b);
    c.wall.classList.toggle("is-long", text.length > 16);
    c.wallAct.textContent = label;
    c.wallText.textContent = text;
    c.wallNote.textContent = NOTES[id] || "";
    clearInterval(c.morphTimer);
    c.wallMorph.textContent = "";
    if (id === "bw") { // Black or White: his faces morph from outfit to outfit on the wall
      const frames = SONGS.filter((s) => POSES[s.id]).map((s, i) => {
        const f = el("span", "mj-frame");
        f.append(dancer(s.id, { start: i % 4, still: true }).el);
        return f;
      });
      frames[0].classList.add("is-on");
      c.wallMorph.append(...frames);
      let k = 0;
      c.morphTimer = setInterval(() => {
        frames[k].classList.remove("is-on");
        k = (k + 1) % frames.length;
        frames[k].classList.add("is-on");
      }, MORPH_EVERY);
    }
    clearInterval(c.screenTimer);
    const pics = SCREENS[id]().filter(Boolean);
    let k = 0;
    const showPics = () => c.screens.forEach((img, i) => { img.src = pics[(i + k) % pics.length]; });
    showPics();
    if (pics.length > 1) c.screenTimer = setInterval(() => { k += 1; showPics(); }, SCREEN_EVERY);
  }

  function runAct(c, act, len) {
    c.banner.textContent = act.banner;
    dressStage(c, act.id, act.banner.split(" \u00B7 ")[0]);
    // Centre stage: him in this song's outfit, dancing to the act's beat (in Remember the Time with the pharaoh Caro
    // beside him); for the encore, the whole cast in a row, with Caro and the backrooms guy at the ends.
    c.dancers.forEach((d) => d.stop());
    c.troupe.textContent = "";
    c.troupe.className = "mj-troupe" + (act.id === "heal" ? " is-cast" : "");
    const ids = act.id === "heal" ? SONGS.map((s) => s.id) : [act.id];
    c.dancers = ids.map((id, i) => dancer(id, { bpm: act.bpm, start: i })).filter(Boolean);
    c.dancers.forEach((d) => c.troupe.append(d.el));
    if (ACT_TEAM[act.id]) { // two of the team dancing beside him, one each side
      const [a, b] = ACT_TEAM[act.id].map((id) => flipbook(TEAM_DANCE[id], { beat: Math.round(60000 / act.bpm), cls: "mj-teamdance is-" + id }));
      c.troupe.prepend(a.el);
      c.troupe.append(b.el);
      c.dancers.push(a, b);
    }
    if (act.id === "rtt" || act.id === "heal") {
      const her = caroDancer(act.bpm);
      c.troupe.append(her.el);
      c.dancers.push(her);
    }
    if (act.id === "heal") {
      const guy = el("img", "mj-hopper");
      guy.alt = "";
      guy.draggable = false;
      guy.src = PEEK_GUY.src;
      guy.style.setProperty("--beat", Math.round(60000 / act.bpm) + "ms");
      c.troupe.prepend(guy);
    }
    if (act.id === "thriller") thrillerNight(len);
    else if (act.id === "billiejean") { floorShow(len, 60000 / act.bpm, c.floor); lightFloor(len, c.floor); discoBall(len); }
    else if (act.id === "bw") blackAndWhite(Math.min(len, 6000));
    else if (act.id === "rtt") { goldenAge(len); pharaoh(len); }
    else if (act.id === "heal") { snow(len + BEN_MS + KAITY_MS + BOW_MS); caroBye(); }
  }

  // Falling petals (or hearts, by their colours) over the stage, in place of any already falling.
  function petals(c, colours, n = 46) {
    c.stage.querySelectorAll(".mj-petals,.mj-balloons").forEach((p) => p.remove());
    if (reducedMotion()) return;
    const layer = el("div", "mj-petals");
    let html = "";
    for (let i = 0; i < n; i++) {
      html += `<i style="left:${rand(0, 100).toFixed(1)}%;--s:${rand(8, 15).toFixed(1)}px;--d:${rand(3, 6).toFixed(2)}s;` +
        `--dl:-${rand(0, 6).toFixed(2)}s;--dx:${Math.round(rand(-80, 80))}px;--c:${pick(colours)}"></i>`;
    }
    layer.innerHTML = html;
    c.troupe.after(layer);
  }

  // The dedications after the encore, each with only them on stage (Caro's pictures of them, a second a pose). Ben's
  // birthday: him with his crown and the 22 cake, balloons going up, and the Happy Birthday tune. Kaity's last day:
  // her waving goodbye, and hearts falling.
  function tribute(c, who) {
    c.banner.textContent = who === "ben" ? "Happy birthday, Ben!" : "Thank you, Kaity!";
    dressStage(c, who, "Special dedication");
    c.dancers.forEach((d) => d.stop());
    c.troupe.textContent = "";
    c.troupe.className = "mj-troupe is-solo is-" + who;
    const star = flipbook(STAGE[who], { beat: 1000, order: STAGE_ORDER[who], loop: false, cls: "mj-star" });
    c.dancers = [star];
    c.troupe.append(star.el);
    if (who === "ben") {
      c.stage.querySelectorAll(".mj-petals,.mj-balloons").forEach((p) => p.remove());
      if (!reducedMotion()) {
        const balloons = el("div", "mj-balloons");
        let html = "";
        for (let i = 0; i < 26; i++) {
          html += `<i style="left:${rand(2, 96).toFixed(1)}%;--d:${rand(5, 8).toFixed(2)}s;--dl:${rand(0, 3).toFixed(2)}s;` +
            `--dx:${Math.round(rand(-60, 60))}px;--c:${pick(["#ff4fa3", "#ffb703", "#4cc9f0", "#7bd389", "#b388ff", "#ff6b6b"])}"></i>`;
        }
        balloons.innerHTML = html;
        c.troupe.after(balloons);
      }
    } else {
      petals(c, ["#ff8ad8", "#ff4fa3", "#fff3c4", "#e9c46a"], 40);
    }
  }

  // The bow: he and Caro take a bow together centre stage (arms open, hand on heart, a deep bow, up again) to
  // applause, under a spotlight, with petals falling.
  function curtainCall(c) {
    c.banner.textContent = "Thank you, Cairo!";
    dressStage(c, "bow", "Thank you, Cairo");
    c.dancers.forEach((d) => d.stop());
    c.troupe.textContent = "";
    c.troupe.className = "mj-troupe is-bow is-team";
    const beat = Math.round(BOW_MS / BOW_ORDER.length);
    const PICS = { mj: MJ_BOW, caro: CARO_BOW, ...TEAM_BOW };
    c.dancers = BOW_ROW.map((id) => flipbook(PICS[id], { beat, order: BOW_ORDER, loop: false, cls: "mj-bower is-" + id }));
    c.dancers.forEach((d) => c.troupe.append(d.el));
    petals(c, ["#e0262c", "#ff8ad8", "#fff3c4", "#f5d76e"]);
  }

  // The credits roll up over the stage.
  function rollCredits(c) {
    c.wallAct.textContent = "";
    const lines = [
      ["", "THE LAST SHIFT TOUR"],
      ["Live at GGO", "23 December 2026"],
      ["Starring", "Michael, in nine outfits"],
      ["The pharaoh", "Caro"],
      ["Backing dancers", "Three more of him"],
      ["Special guest", "The guy from the backrooms"],
      ["Front row", agentName()],
      ["Birthday boy", "Ben (happy birthday!)"],
      ["Last day, best day", "Kaity (we'll miss you)"],
      ["Disco ball", "Itself"],
      ["Leaning (45\u00B0)", "Smooth Criminal, and physics"],
      ["Flying fedora", "Thrown, then found"],
      ["Hee hee", "The sound department"],
      ["Music", "Played live by your browser"],
      ["Pop-ups", "Sorry about those"],
      ["Written and directed by", "Caro"],
      ["", THANKS],
    ];
    const credits = el("div", "mj-credits");
    credits.style.setProperty("--ms", CREDITS_MS + "ms");
    const roll = el("div", "mj-roll");
    lines.forEach(([role, name]) => {
      const p = el("p");
      if (role) { const r = el("small"); r.textContent = role; p.append(r); }
      const b = el("b");
      b.textContent = name;
      p.append(b);
      roll.append(p);
    });
    credits.append(roll);
    c.stage.insertBefore(credits, c.stage.querySelector(".mj-curtain"));
  }

  function caroBye() {
    const buddy = window.dmeBuddy;
    if (!buddy || typeof buddy.say !== "function") return;
    try {
      buddy.say({ key: "mj-finale", kind: "event", pose: "party", title: "That's the show!", text: "Thanks for coming to the Last Shift Tour. Happy holidays, everyone!", confetti: true });
    } catch { /* the encore says it too */ }
  }

  // Ends the concert's stage and effects. stopMusic: also the music (not when the show simply ends, so the last
  // chord rings out under the ticket).
  function endShow(stopMusic) {
    const c = concert;
    if (!c) return;
    concert = null;
    c.timers.forEach(clearTimeout);
    clearInterval(c.watch);
    clearInterval(c.screenTimer);
    clearInterval(c.morphTimer);
    root.classList.remove("mj-concert");
    c.wins.forEach((w) => { if (w.isConnected) closeWin(w); });
    c.dancers.forEach((d) => d.stop());
    stopFx();
    c.exit.remove();
    c.crowd.remove();
    c.stage.classList.add("is-gone");
    setTimeout(() => c.stage.remove(), 1500);
    if (stopMusic && tune) tune.stop();
  }

  // The ticket, made out to whoever is signed in (their own seat, number and barcode, him leaning on it, a VIP seal and
  // a stub to tear off), with a button to download it; then the team picture joins it.
  function popTicket() {
    const name = agentName();
    const t = ticketFor(name);
    const win = makeWindow("is-ticket");
    if (!win) return null;
    setTitle(win, "THE LAST SHIFT TOUR");
    const body = win.querySelector(".mj-body");
    body.innerHTML = '<div class="mj-ticket"><div class="mj-ticket-main">' +
      '<div class="mj-ticket-top"><small>GGO presents</small><small>Live in Cairo</small></div>' +
      '<b>THE LAST SHIFT TOUR</b><span class="mj-ticket-admit">Admit one</span><strong></strong>' +
      "<em>Wed 23 December 2026 \u00B7 Doors 8:50 PM \u00B7 One night only</em>" +
      '<div class="mj-ticket-row"><span>Gate<b>F5</b></span><span>Section<b>Moonwalk</b></span><span>Row<b>Front</b></span>' +
      '<span>Seat<b class="mj-seat"></b></span></div>' +
      '<div class="mj-ticket-foot"><i class="mj-barcode"></i><span class="mj-ticket-no"></span></div>' +
      '<span class="mj-ticket-vip">VIP</span><span class="mj-ticket-guy"></span></div>' +
      '<div class="mj-ticket-stub" role="button" tabindex="0" title="Tear off the stub"><i aria-hidden="true">\u2702</i>' +
      '<span>ADMIT ONE</span><b class="mj-seat"></b></div></div>' +
      '<p class="mj-ticket-note">Dress code: one glove, white socks, black loafers.</p><p class="mj-setlist"></p>';
    body.querySelector(".mj-ticket strong").textContent = name;
    body.querySelectorAll(".mj-seat").forEach((n) => { n.textContent = String(t.seat); });
    body.querySelector(".mj-ticket-no").textContent = t.number;
    body.querySelector(".mj-barcode").style.backgroundImage = barcodeCss(t.bars);
    const guy = dancer("smooth", { start: 1, still: true }); // him, leaning, on the ticket
    if (guy) body.querySelector(".mj-ticket-guy").append(guy.el);
    const ticket = body.querySelector(".mj-ticket");
    const stub = body.querySelector(".mj-ticket-stub");
    const tear = () => {
      if (ticket.classList.contains("is-torn")) return;
      ticket.classList.add("is-torn");
      stub.removeAttribute("tabindex");
      body.querySelector(".mj-ticket-note").textContent = "Stub torn off. The rest is yours to keep.";
    };
    stub.addEventListener("click", tear);
    stub.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tear(); } });
    body.querySelector(".mj-setlist").textContent = "Setlist: " + ACTS.map((a) => SONG[a.id].title).join(" \u00B7 ");
    const buttons = () => {
      const music = canPlay() ? [tune && !tune.blocked() ? "Stop the music" : "Play the music again"] : [];
      setButtons(win, ["Download ticket"].concat(music, ["Goodnight"]));
    };
    ticketRefresh = buttons;
    win.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const label = b.dataset.mjButton;
      if (label === "Download ticket") saveTicket(name, body.querySelector(".mj-ticket-guy img"));
      else if (label === "Stop the music") { if (tune) tune.stop(); buttons(); }
      else if (label === "Play the music again") { if (tune) tune.play(); else playConcert(true); buttons(); }
      else closeWin(win); // the X or "Goodnight"
    });
    whenClosed(win, () => {
      if (ticketRefresh === buttons) ticketRefresh = null;
      if (tune) tune.stop();
      if (finished && live()) { clearTimeout(afterTimer); afterTimer = setTimeout(afterParty, AFTER_TICKET); } // then Ben's and Kaity's pop-ups
    });
    buttons();
    show(win, 0, 0);
    center(win);
    setTimeout(() => {
      if (!win.isConnected) return;
      const fig = el("figure", "mj-team");
      fig.innerHTML = '<img alt="The team in their Michael Jackson outfits" draggable="false"><a class="mj-dl" download="ggo-mj-team.jpg">Download the team picture</a>';
      fig.querySelector("img").src = TEAM_PIC;
      fig.querySelector(".mj-dl").href = TEAM_PIC;
      body.append(fig);
      center(win);
    }, TEAM_AFTER);
    return win;
  }

  /* ---------- timing ---------- */

  function nowPlaying(song) {
    const buddy = window.dmeBuddy;
    if (!buddy || typeof buddy.say !== "function") return;
    try {
      buddy.say({ key: `mj-now-${song.id}`, kind: "event", pose: "wink", title: "Now playing", text: `${song.title}, from ${song.album} (${song.year}). ${song.tease}` });
    } catch { /* the pop-ups say it too */ }
  }

  const gagsDone = () => { try { return JSON.parse(localStorage.getItem(GAGS_KEY) || "[]"); } catch { return []; } };
  function markGag(id) {
    try { localStorage.setItem(GAGS_KEY, JSON.stringify(gagsDone().concat(id))); } catch { /* it may come again after a reload */ }
  }

  function planGag(song) {
    clearTimeout(gagTimer);
    if (gagsDone().includes(song.id)) return;
    gagTimer = setTimeout(() => gagTick(song), rand(GAG_AFTER[0], GAG_AFTER[1]));
  }
  function gagTick(song) {
    if (!live() || finished || slotNow() !== song || finaleDue()) return;
    if (busy()) {
      gagTimer = setTimeout(() => gagTick(song), RETRY);
      return;
    }
    markGag(song.id);
    GAGS[song.id]();
  }

  // Every half minute: the finale when it's time, otherwise (from 3:30 PM) the song for now, announced, with its gag
  // planned, and Caro dressed for it.
  function tick() {
    if (!live() || finished) return;
    if (finaleDue()) {
      dressCaro();
      if (!away()) {
        finale(false);
        return;
      }
    } else if (started()) {
      current = slotNow();
      dressCaro();
      if (current !== announced && !away()) {
        announced = current;
        nowPlaying(current);
        planGag(current);
      }
    }
    tickTimer = setTimeout(tick, TICK);
  }

  function schedulePop(range) {
    clearTimeout(popTimer);
    popTimer = setTimeout(popTick, rand(range[0], range[1]));
  }
  function popTick() {
    if (!live() || finished) return;
    if (!started() || busy() || finaleDue()) {
      popTimer = setTimeout(popTick, RETRY);
      return;
    }
    const song = current || slotNow();
    const roll = Math.random();
    // On each computer, first the team picture, "seen" once it has shown (not when there was no room for it).
    if (fresh(TEAM_KEY)) {
      if (popMeme(MEMES.find((m) => m.id === "team"))) mark(TEAM_KEY);
    } else if (roll >= OUTFIT_FROM) popOutfit();
    else if (roll >= OUTFIT_FROM - DANCEOFF_CHANCE) popDanceOff();
    else if (roll < MEME_CHANCE) popMeme();
    else if (roll < MEME_CHANCE + TRIO_CHANCE) trio(song);
    else pop({ song });
    schedulePop(GAP);
  }

  // After the concert: Ben's birthday cake (and Caro's shout-out), then Kaity's card once that's closed; each once on
  // this computer, when it isn't busy.
  function afterParty() {
    clearTimeout(afterTimer);
    if (!live() || !finished || concert) return;
    const next = [[BEN_KEY, popBirthday], [KAITY_KEY, popKaity]].find(([key]) => fresh(key));
    if (!next) return;
    const win = busy() ? null : next[1]();
    if (!win) { afterTimer = setTimeout(afterParty, RETRY); return; }
    mark(next[0]);
    if (next[0] === BEN_KEY && fresh(SHOUT_KEY)) setTimeout(() => { if (!busy() && shoutOut()) mark(SHOUT_KEY); }, SHOUT_AFTER);
    whenClosed(win, () => { clearTimeout(afterTimer); afterTimer = setTimeout(afterParty, AFTER_GAP); });
  }

  // "seen" pop-ups, kept on this computer. Without storage nothing is fresh: those pop-ups just come now and then.
  function fresh(key) {
    try { return localStorage.getItem(key) !== "seen"; } catch { return false; }
  }
  function mark(key) {
    try { localStorage.setItem(key, "seen"); } catch { /* fine */ }
  }

  // The extras between the pop-ups: during Smooth Criminal he leans in about every minute; otherwise every minute or
  // two the backrooms guy peeks in, a lean, a disco break, the flying fedora, one glove mode, the Billie Jean floor,
  // or nothing this time.
  function scheduleExtra(range) {
    clearTimeout(extraTimer);
    extraTimer = setTimeout(extraTick, rand(range[0], range[1]));
  }
  function extraTick() {
    if (!live() || finished) return;
    if (!started() || busy() || finaleDue() || concert) {
      extraTimer = setTimeout(extraTick, RETRY);
      return;
    }
    if ((current || slotNow()) === SONG.smooth) {
      lean();
      scheduleExtra(LEAN_GAP);
      return;
    }
    const roll = Math.random();
    let sum = 0;
    const hit = EXTRAS.find(([, odds]) => (sum += odds) > roll);
    if (hit) EXTRA_FX[hit[0]]();
    scheduleExtra(EXTRA_GAP);
  }
  const EXTRA_FX = {
    peek: () => peek(), lean: () => lean(), disco: () => discoBall(), hat: () => hatToss(), glove: () => glove(),
    floor: () => lightFloor(FLOOR_SHORT), spot: () => spotlight(), shoes: () => shoes(), shades: () => shades(),
    cameo: () => cameo(), sequins: () => sequins(),
  };

  function startAll() {
    if (!live()) return;
    if (finished) { // the concert is over here: only Ben's and Kaity's pop-ups are still to come
      clearTimeout(afterTimer);
      afterTimer = setTimeout(afterParty, AFTER_LOAD);
      return;
    }
    current = slotNow();
    announced = null;
    clearTimeout(tickTimer);
    tickTimer = setTimeout(tick, FIRST_TICK);
    schedulePop(FIRST);
    scheduleExtra(EXTRA_FIRST);
  }

  function clearAll() {
    [popTimer, gagTimer, tickTimer, extraTimer, afterTimer].forEach(clearTimeout);
    [...open].forEach(closeWin);
    endShow(true);
    stopFx();
    if (tune) tune.stop();
    fedora(false);
    root.classList.remove("mj-pharaoh");
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (open.size) [...open].forEach(closeWin);
      endShow(true);
      stopFx();
      if (tune) tune.stop();
    } else {
      lastKey = Date.now();
    }
  }, true);

  // The memes switch in Caro's panel (shared with swamp week).
  document.addEventListener("change", (e) => {
    if (!e.target.matches || !e.target.matches("[data-swamp-toggle]")) return;
    const on = e.target.checked;
    if (!live()) { if (!on) clearAll(); return; } // the evening before, swamp.js owns the switch
    try { if (on) localStorage.removeItem(OFF_KEY); else localStorage.setItem(OFF_KEY, "off"); } catch { /* not remembered */ }
    if (on) startAll();
    else clearAll();
    if (typeof showToast === "function") showToast(on ? "MJ memes are back on" : "MJ memes are off");
  });

  if (live()) {
    window.dmeSwamp = {
      active: () => live(),
      enabled: () => !switchedOff(),
      label: "MJ memes",
      title: "The Michael Jackson pop-ups and effects, until the end of 23 December",
    };
  }

  // For trying it out: ?mj=<what>, see the top of this file.
  if (ask) {
    const previews = {
      pop: () => pop({ song: pick(SONGS) }),
      trio: () => trio(pick(SONGS)),
      meme: () => popMeme(),
      hehe: () => popMeme(MEMES[0]),
      nohehe: () => popMeme(MEMES[1]),
      camera: () => popMeme(MEMES[2]),
      backrooms: () => popMeme(MEMES[3]),
      team: () => popMeme(MEMES[4]),
      peek: () => peek(),
      lean: () => lean(),
      disco: () => discoBall(),
      hat: () => hatToss(),
      floor: () => lightFloor(FLOOR_SHORT),
      glove: () => glove(),
      spot: () => spotlight(),
      shoes: () => shoes(),
      shades: () => shades(),
      micdrop: () => { const w = pop({ song: pick(SONGS) }); if (w) setTimeout(() => { if (w.isConnected) micDrop(w); }, 2500); },
      vinyl: () => pop({ song: pick(SONGS.filter((s) => s.id !== "rtt")), vinyl: true }),
      outfit: () => popOutfit(),
      birthday: () => popBirthday(),
      kaity: () => popKaity(),
      shout: () => shoutOut(),
      status: () => popStatus(),
      cameo: () => cameo(),
      sequins: () => sequins(),
      zombie: () => popZombie(),
      danceoff: () => popDanceOff(),
      heehee: () => { // the browser plays no sound until the page is clicked: click, and he says it again
        popMeme(MEMES[0]);
        document.addEventListener("pointerdown", () => setTimeout(() => heeNow(), 150), { once: true, capture: true });
      },
      heal: () => popEncore(),
      ticket: () => popTicket(),
      music: () => playConcert(),
      finale: () => finale(true),
      ben: () => finale(true, "ben"),
      bow: () => finale(true, "bow"),
      credits: () => finale(true, "credits"),
    };
    setTimeout(() => {
      if (GAGS[ask]) GAGS[ask]();
      else if (/^pop-/.test(ask) && SONG[ask.slice(4)]) pop({ song: SONG[ask.slice(4)], vinyl: false }); // its memes, no record
      else (previews[ask] || previews.pop)();
    }, 1500);
  }

  if (live()) {
    teamCard();
    try { if (!switchedOff() && localStorage.getItem(FEDORA_KEY) === FINALE_DAY) fedora(true); } catch { /* no hat */ }
    startAll();
  }
})();
