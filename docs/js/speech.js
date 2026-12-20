/* Browser-native speech: synthesis (listening) and recognition (speaking).
   Recognition returns words, not phonemes. Scores built on it measure intelligibility, not exact pronunciation. */
(function () {
  const synth = window.speechSynthesis || null;
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let voices = [];

  function loadVoices() {
    if (!synth) return [];
    voices = synth.getVoices().filter(v => /^en(-|_)/i.test(v.lang));
    return voices;
  }
  if (synth) {
    loadVoices();
    if (typeof synth.onvoiceschanged !== "undefined") synth.onvoiceschanged = loadVoices;
  }

  function pickVoice() {
    const saved = localStorage.getItem("he-voice");
    const all = voices.length ? voices : loadVoices();
    if (saved) {
      const v = all.find(x => x.name === saved);
      if (v) return v;
    }
    return all.find(v => /en-US/i.test(v.lang) && /natural|google|samantha|aria|jenny/i.test(v.name))
      || all.find(v => /en-GB/i.test(v.lang) && /natural|google|daniel|sonia/i.test(v.name))
      || all.find(v => /en-US/i.test(v.lang)) || all[0] || null;
  }

  function baseRate() {
    const r = parseFloat(document.body.dataset.speechRate || "0.95");
    return isNaN(r) ? 0.95 : r;
  }

  function speak(text, opts = {}) {
    return new Promise(resolve => {
      if (!synth || !text) { resolve(false); return; }
      synth.cancel();
      const u = new SpeechSynthesisUtterance(String(text).replace(/[*_~#]/g, ""));
      const v = pickVoice();
      if (v) u.voice = v;
      u.lang = v ? v.lang : "en-US";
      u.rate = opts.slow ? Math.max(0.5, baseRate() * 0.65) : baseRate();
      u.pitch = 1;
      u.onend = () => resolve(true);
      u.onerror = () => resolve(false);
      synth.speak(u);
    });
  }

  function stopSpeaking() { if (synth) synth.cancel(); }

  let active = null;
  function listen(opts = {}) {
    return new Promise((resolve, reject) => {
      if (!Recognition) { reject(new Error("unsupported")); return; }
      if (active) { try { active.abort(); } catch (e) { /* ignore */ } }
      stopSpeaking();
      const rec = new Recognition();
      active = rec;
      rec.lang = opts.lang || "en-US";
      rec.interimResults = !!opts.onInterim;
      rec.maxAlternatives = 3;
      rec.continuous = false;
      let finalText = "";
      rec.onresult = e => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalText += r[0].transcript;
          else interim += r[0].transcript;
        }
        if (opts.onInterim) opts.onInterim(finalText + interim);
      };
      rec.onerror = e => { active = null; reject(new Error(e.error || "error")); };
      rec.onend = () => { active = null; resolve(finalText.trim()); };
      try { rec.start(); } catch (err) { reject(err); }
    });
  }

  function stopListening() { if (active) try { active.stop(); } catch (e) { /* ignore */ } }

  function errorMessage(err) {
    const m = (err && err.message) || "";
    if (m === "unsupported") return "Speech recognition is not supported in this browser. Use Google Chrome or Microsoft Edge on a desktop or Android, or type your answer.";
    if (m === "not-allowed" || m === "service-not-allowed") return "Microphone access was blocked. Click the lock icon in the address bar, allow the microphone, then try again.";
    if (m === "no-speech") return "No speech was detected. Check your microphone and speak a little louder.";
    if (m === "network") return "Speech recognition needs an internet connection in this browser.";
    if (m === "audio-capture") return "No microphone was found.";
    return "Speech recognition stopped (" + (m || "unknown") + "). Try again.";
  }

  window.Speech = {
    canSpeak: !!synth, canListen: !!Recognition, speak, stopSpeaking, listen, stopListening, errorMessage,
    voices: () => (voices.length ? voices : loadVoices())
  };
})();
