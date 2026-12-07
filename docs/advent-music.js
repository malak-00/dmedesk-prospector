/* The advent calendar's music: old carols (all in the public domain) on a little music box the browser plays itself,
   so there are no sound files. It's off until someone turns it on, and then it remembers. It plays only while the
   calendar is open and this tab is in front. */
(() => {
  "use strict";
  // Each tune is beats of melody (note:length) and of chords (chord:length, "-" for silence), which must add up the same.
  const rep = (n, s) => Array(n).fill(s).join(" ");
  const jbVerse = "G3:1 E4:1 D4:1 C4:1 G3:3 G3:.5 G3:.5 G3:1 E4:1 D4:1 C4:1 A3:4 A3:1 F4:1 E4:1 D4:1 B3:4 G4:1 G4:1 F4:1 D4:1 E4:4 G3:1 E4:1 D4:1 C4:1 G3:4 G3:1 E4:1 D4:1 C4:1 A3:3 A3:1 A3:1 F4:1 E4:1 D4:1 G4:1 G4:1 G4:1 G4:1 A4:1 G4:1 F4:1 D4:1 C4:2 G4:2";
  const jbTop = "E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5";
  const deckA = "G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2";
  const treeA = "G3:.5 C4:.75 C4:.25 C4:1.5 D4:.5 E4:.75 E4:.25 E4:1.5 E4:.5 D4:.5 E4:.5 F4:1 B3:1 D4:1 C4:1.5";
  const TUNES = [
    { name: "Jingle Bells", bpm: 152, up: 12,
      tune: `${jbVerse} ${jbTop} E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 ${jbTop} G4:1 G4:1 F4:1 D4:1 C4:4`,
      chords: "C:4 C:4 C:4 F:4 F:4 G:4 G:4 C:4 C:4 C:4 C:4 F:4 F:4 G:4 G:4 C:4 C:4 C:4 C:4 C:4 F:4 C:4 D:4 G:4 C:4 C:4 C:4 C:4 F:4 C:4 G:4 C:4" },
    { name: "Silent Night", bpm: 84, up: 12,
      tune: `${rep(2, "G4:1.5 A4:.5 G4:1 E4:3")} D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 ${rep(2, "A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3")} D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:6`,
      chords: "C:3 C:3 C:3 C:3 G:3 G:3 C:3 C:3 F:3 F:3 C:3 C:3 F:3 F:3 C:3 C:3 G:3 G:3 C:3 C:3 C:3 G:3 C:6" },
    { name: "Deck the Halls", bpm: 138, up: 12,
      tune: `${deckA} ${deckA} D4:1.5 E4:.5 F4:1 D4:1 E4:1.5 F4:.5 G4:1 D4:1 E4:.5 F#4:.5 G4:1 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 E4:1 D4:1 C4:2`,
      chords: `${rep(2, "C:4 C:4 G:2 C:2 C:1 G:1 C:2")} G:4 C:2 G:2 C:2 C:2 G:1 D:1 G:2 C:4 C:4 F:2 C:2 C:1 G:1 C:2` },
    { name: "O Christmas Tree", bpm: 96, up: 12,
      tune: `${treeA} ${treeA} G4:.5 G4:.5 E4:.5 A4:1.5 G4:.5 G4:.5 F4:.5 F4:1.5 F4:.5 F4:.5 D4:.5 G4:1.5 F4:.5 F4:.5 E4:.5 E4:1.5 ${treeA} `,
      chords: `-:.5 ${rep(2, "C:3 C:3 G:3 C:3")} C:3 G:3 G:3 C:3 C:3 C:3 G:3 C:2.5` },
    { name: "Joy to the World", bpm: 92, up: 0,
      tune: "C6:1 B5:.75 A5:.25 G5:1.5 F5:.5 E5:1 D5:1 C5:1.5 G5:.5 A5:1.5 A5:.5 B5:1.5 B5:.5 C6:1.5 C6:.5 C6:.5 B5:.5 A5:.5 G5:.5 G5:.75 F5:.25 E5:.5 C6:.5 C6:.5 B5:.5 A5:.5 G5:.5 G5:.75 F5:.25 E5:.5 E5:.5 E5:.5 E5:.5 E5:.5 E5:.25 F5:.25 G5:1.5 F5:.25 E5:.25 D5:.5 D5:.5 D5:.5 D5:.25 E5:.25 F5:1.5 E5:.25 D5:.25 C5:.5 C6:1 A5:.5 G5:.75 F5:.25 E5:.5 F5:.5 E5:1 D5:1 C5:2",
      chords: "C:2 C:2 C:1 G:1 C:2 F:2 G:2 C:2 C:2 C:2 C:2 C:2 C:2 C:2 G:2 G:2 C:2 C:1 F:1 C:1 G:1 C:2" },
    { name: "We Wish You a Merry Christmas", bpm: 138, up: 12,
      tune: "G3:1 C4:1 C4:.5 D4:.5 C4:.5 B3:.5 A3:1 A3:1 A3:1 D4:1 D4:.5 E4:.5 D4:.5 C4:.5 B3:1 G3:1 G3:1 E4:1 E4:.5 F4:.5 E4:.5 D4:.5 C4:1 A3:1 G3:.5 G3:.5 A3:1 D4:1 B3:1 C4:2 G3:1 C4:1 C4:1 C4:1 B3:2 B3:1 C4:1 B3:1 A3:1 G3:2 D4:1 E4:1 D4:1 C4:1 G4:1 G3:1 G3:.5 G3:.5 A3:1 D4:1 B3:1 C4:2",
      chords: "-:1 C:3 F:3 D:3 G:3 E:3 Am:3 F:1 G:2 C:3 C:3 G:3 D:3 G:3 C:3 G:3 F:1 G:2 C:2" },
  ];

  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = (n) => { const m = /^([A-G])(#?)(\d)$/.exec(n); return 12 * (Number(m[3]) + 1) + STEP[m[1]] + (m[2] ? 1 : 0); };
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const split = (s) => s.trim().split(/\s+/).map((x) => { const [k, l] = x.split(":"); return [k, Number(l)]; });

  // A tune as a list of notes in time order: [seconds, midi note, "lead" | "bass" | "soft"].
  function score(t) {
    const beat = 60 / t.bpm; const out = [];
    let at = 0;
    for (const [n, len] of split(t.tune)) { out.push([at * beat, midi(n) + t.up, "lead"]); at += len; }
    const end = at;
    at = 0;
    for (const [c, len] of split(t.chords)) {
      if (c !== "-") {
        const root = 48 + STEP[c[0]] - (STEP[c[0]] > 7 ? 12 : 0);
        const tones = [root + 12, root + (c[1] === "m" ? 15 : 16), root + 19];
        out.push([at * beat, root, "bass"]);
        for (let b = 1; b < len; b += 1) out.push([(at + b) * beat, tones[(b - 1) % 3], "soft"]);
      }
      at += len;
    }
    return { name: t.name, notes: out.sort((a, b) => a[0] - b[0]), length: end * beat, beats: end, chordBeats: at };
  }

  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
  const ON_KEY = "dmeAdventMusic"; const VOL_KEY = "dmeAdventMusicVol";
  let vol = Math.min(100, Math.max(0, Number(read(VOL_KEY, 60)) || 0));
  let ac = null; let bus = null; let timer = null; let host = null; let playing = null;
  let order = Math.floor(Math.random() * TUNES.length);
  const loud = () => (vol / 100) ** 2 * 0.9;

  function note(when, n, kind) {
    const f = hz(n);
    const ring = kind === "lead" ? 1.7 : kind === "bass" ? 1.5 : 1.1;
    const parts = kind === "lead" ? [[1, 0.2], [2, 0.05], [4.02, 0.028]] : kind === "bass" ? [[1, 0.13], [2, 0.03]] : [[1, 0.055]];
    for (const [k, v] of parts) {
      const osc = ac.createOscillator(); const g = ac.createGain();
      const len = ring / Math.sqrt(k);
      osc.type = kind === "bass" ? "triangle" : "sine"; osc.frequency.value = f * k;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(v, when + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, when + len);
      osc.connect(g).connect(bus);
      osc.start(when); osc.stop(when + len + 0.05);
    }
  }

  // Plays from the next tune, a few notes ahead at a time, and rolls on to the one after.
  function play() {
    halt();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      ac = ac || new Ctx();
      if (ac.state !== "running") ac.resume().catch(() => {});
      bus = ac.createGain(); bus.gain.value = loud();
      // A touch of room: a soft, darker echo.
      const echo = ac.createDelay(1); const back = ac.createGain(); const dark = ac.createBiquadFilter();
      echo.delayTime.value = 0.23; back.gain.value = 0.24; dark.type = "lowpass"; dark.frequency.value = 2200;
      bus.connect(ac.destination); bus.connect(echo); echo.connect(dark); dark.connect(back); back.connect(echo); back.connect(ac.destination);
      bus.echo = [echo, back, dark];
    } catch { bus = null; return; }
    let s = score(TUNES[order]); let i = 0; let t0 = ac.currentTime + 0.15;
    playing = s.name;
    timer = setInterval(() => {
      if (!bus || ac.state !== "running") return;
      const ahead = ac.currentTime + 0.35;
      while (i < s.notes.length && t0 + s.notes[i][0] < ahead) { note(Math.max(ac.currentTime, t0 + s.notes[i][0]), s.notes[i][1], s.notes[i][2]); i += 1; }
      if (i >= s.notes.length && ac.currentTime > t0 + s.length + 2) {
        order = (order + 1) % TUNES.length;
        s = score(TUNES[order]); i = 0; t0 = ac.currentTime + 0.1; playing = s.name; paint();
      }
    }, 90);
    paint();
  }

  // Fades out whatever is playing.
  function halt() {
    clearInterval(timer); timer = null; playing = null;
    if (!bus) return;
    const old = bus; bus = null;
    old.gain.setTargetAtTime(0, ac.currentTime, 0.08);
    setTimeout(() => {
      [old, ...old.echo].forEach((x) => x.disconnect());
      if (!bus && ac.state === "running") ac.suspend().catch(() => {});
    }, 600);
  }

  const wanted = () => read(ON_KEY, false) === true;
  function paint() {
    if (!host || !host.isConnected) return;
    const on = Boolean(timer);
    host.classList.toggle("is-on", on);
    const b = host.querySelector("[data-music-toggle]");
    b.setAttribute("aria-pressed", String(on));
    b.title = on ? "Turn the music off" : "Play Christmas music";
    b.setAttribute("aria-label", b.title);
    host.querySelector("[data-music-name]").textContent = on ? playing : "Music";
  }

  // Puts the controls in the calendar's header, and starts playing if it was left on.
  function mount(el) {
    host = el;
    if (!host) return;
    host.innerHTML = `<button type="button" class="btn btn-ghost btn-small xm-music-btn" data-music-toggle><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M6 12.2V3.4l7-1.6v8.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><ellipse cx="4.2" cy="12.3" rx="2" ry="1.7" fill="currentColor"/><ellipse cx="11.2" cy="10.5" rx="2" ry="1.7" fill="currentColor"/></svg><span data-music-name>Music</span></button>
      <button type="button" class="btn btn-ghost btn-small xm-music-next" data-music-next title="Next carol" aria-label="Next carol"><svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M3 3l7 5-7 5Z" fill="currentColor"/><path d="M12 3v10" stroke="currentColor" stroke-width="1.8"/></svg></button>
      <input type="range" class="xm-music-vol" min="0" max="100" value="${vol}" data-music-vol aria-label="Music volume" title="Volume">`;
    host.onclick = (e) => {
      if (e.target.closest("[data-music-toggle]")) {
        if (timer) { write(ON_KEY, false); halt(); } else { write(ON_KEY, true); play(); }
        paint();
      } else if (e.target.closest("[data-music-next]")) { order = (order + 1) % TUNES.length; play(); }
    };
    host.oninput = (e) => {
      if (!e.target.matches("[data-music-vol]")) return;
      vol = Number(e.target.value); write(VOL_KEY, vol);
      if (bus) bus.gain.setTargetAtTime(loud(), ac.currentTime, 0.03);
    };
    if (wanted() && !document.hidden) play();
    paint();
  }
  function unmount() { halt(); host = null; }

  document.addEventListener("visibilitychange", () => {
    if (!host || !host.isConnected) return;
    if (document.hidden) halt(); else if (wanted() && !timer) play();
    paint();
  });
  // Browsers hold sound back until a click or a key, so if it opened by itself, the first one starts it.
  const wake = () => { if (timer && ac && ac.state === "suspended") ac.resume().catch(() => {}); };
  document.addEventListener("pointerdown", wake, true);
  document.addEventListener("keydown", wake, true);

  window.dmeAdventMusic = { mount, unmount, scores: () => TUNES.map(score), state: () => ({ on: Boolean(timer), playing, ctx: ac && ac.state }) };
})();
