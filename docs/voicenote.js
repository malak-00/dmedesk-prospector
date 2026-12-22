/* "Speak" on the note boxes: say the note and the browser types it. Nothing is recorded or kept by the app, and nothing is
   saved until the rep presses Save as usual. The browser may send the sound to its maker (Google for Chrome, Microsoft for
   Edge) to turn it into text, so the first use says so and asks. Browsers that can't do it get the plain box, no button.
   addSpoken() is pure (worker/test/voicenote.test.js). Loaded after app.js. */
(function (root) {
  "use strict";

  // Adds what was said to what is already in the box, starting with a capital where a sentence starts.
  function addSpoken(before, said, max = 0) {
    const old = String(before || "").trimEnd();
    let text = String(said || "").trim().replace(/\s+/g, " ");
    if (!text) return String(before || "");
    if (!old || /[.!?\n]$/.test(old)) text = text.charAt(0).toUpperCase() + text.slice(1);
    const all = old ? `${old} ${text}` : text;
    return max > 0 ? all.slice(0, max) : all;
  }

  if (typeof module === "object" && module.exports) { module.exports = { addSpoken }; return; }

  const Listen = root.SpeechRecognition || root.webkitSpeechRecognition;
  const OK_KEY = "dmeVoiceOk";
  const QUIET_MS = 12000; // stops by itself after this long without a word
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/></svg>';
  let now = null; // { rec, box, btn, base, timer }
  let last = null; // the one before: its final words can still arrive a moment after Stop

  // Wraps a note box's HTML so it carries the button.
  root.dmeHooks.voiceField = (html) => (Listen ? `<div class="voice-field">${html}<button type="button" class="voice-btn" data-voice aria-pressed="false" title="Say your note and it is typed for you">${MIC}<span>Speak</span></button></div>` : html);

  function agreed() {
    try { if (localStorage.getItem(OK_KEY)) return true; } catch { /* ask again next time */ }
    const yes = root.confirm("Speak your note\n\nYour browser may send what you say to its maker (Google or Microsoft) to turn it into text. Please don't say patients' names or health details.\n\nTurn it on?");
    if (yes) { try { localStorage.setItem(OK_KEY, "1"); } catch { /* ask again next time */ } }
    return yes;
  }

  function paint(btn, on) {
    if (!btn) return;
    btn.classList.toggle("is-on", on);
    btn.setAttribute("aria-pressed", String(on));
    btn.querySelector("span").textContent = on ? "Stop" : "Speak";
  }

  function stop() {
    if (!now) return;
    const was = now;
    now = null;
    last = was;
    clearTimeout(was.timer);
    paint(was.btn, false);
    try { was.rec.stop(); } catch { /* already stopped */ }
  }

  function start(btn) {
    const box = btn.parentElement.querySelector("textarea, input");
    if (!box || !agreed()) return;
    const rec = new Listen();
    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = true;
    const mine = { rec, box, btn, base: box.value, timer: 0 };
    const wait = () => { clearTimeout(mine.timer); mine.timer = setTimeout(() => { if (now === mine) stop(); }, QUIET_MS); };
    rec.onresult = (e) => {
      if (mine.done || !box.isConnected) { if (now === mine) stop(); return; }
      let said = "";
      for (let i = 0; i < e.results.length; i += 1) said += ` ${e.results[i][0].transcript}`;
      box.value = addSpoken(mine.base, said, box.maxLength);
      box.dispatchEvent(new Event("input", { bubbles: true }));
      if (now === mine) wait();
    };
    rec.onerror = (e) => {
      if (e.error === "aborted" || e.error === "no-speech") return;
      showToast(e.error === "not-allowed" ? "Allow the microphone for this page in your browser, then try again." : e.error === "audio-capture" ? "No microphone was found." : "Speaking notes doesn't work in this browser. Try Chrome or Edge.", true);
    };
    rec.onend = () => { mine.done = true; if (now === mine) stop(); };
    // Typing while it listens: keep the typed text and stop, so nothing is overwritten.
    box.addEventListener("keydown", () => { mine.done = true; if (now === mine) stop(); }, { once: true });
    now = mine;
    paint(btn, true);
    wait();
    try { rec.start(); } catch { stop(); }
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest("[data-voice]");
    if (btn) {
      const same = now && now.btn === btn;
      stop();
      if (!same) start(btn);
    } else if ((now || last) && e.target.closest && e.target.closest("button, a")) {
      stop();
      last.done = true; // Save, Skip or another lead: what comes in late must not land in the next note
    }
  }, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  root.dmeVoice = { stop };
})(typeof window !== "undefined" ? window : globalThis);
