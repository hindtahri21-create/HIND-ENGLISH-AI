/* Interactive practice widgets used in lessons, grammar topics and pronunciation:
   - .speak-box[data-target]           repeat-after-me with microphone + scoring
   - .dictation[data-text]             listen and type
   - .mc-inline[data-answer]           in-page multiple choice (reading / listening / grammar)
   - .write-box                        writing task with feedback
   - .free-speak[data-prompt]          free answer by voice, corrected by the teacher */
(function () {
  const { api, toast, esc } = window.HE;

  function diffHtml(words) {
    return words.map(w => `<span class="${w.status}">${esc(w.word)}</span>`).join(" ");
  }

  function micSupportNote(box) {
    if (window.Speech && Speech.canListen) return;
    const note = document.createElement("p");
    note.className = "small muted";
    note.textContent = "Your browser does not support speech recognition. You can type what you said instead (Chrome or Edge recommended).";
    box.appendChild(note);
    const fallback = box.querySelector(".type-fallback");
    if (fallback) fallback.hidden = false;
  }

  // ---------------------------------------------------- repeat after me
  document.querySelectorAll(".speak-box").forEach(box => {
    const target = box.dataset.target;
    const kind = box.dataset.kind || "speaking";
    const mic = box.querySelector(".mic");
    const out = box.querySelector(".transcript");
    const res = box.querySelector(".result");
    micSupportNote(box);

    async function score(transcript) {
      try {
        const r = await api("/api/speech/score", { target, transcript, kind, item_id: box.dataset.item || "" });
        res.innerHTML = `<div class="row"><span class="score-pill">${Math.round(r.score)}%</span>
          <span class="small muted">${r.matched} of ${r.total} words recognised</span></div>
          <div class="diff">${diffHtml(r.words)}</div>
          ${r.missing.length ? `<p class="small muted">Practise: ${r.missing.map(esc).join(", ")}</p>` : ""}`;
        box.dispatchEvent(new CustomEvent("scored", { detail: r }));
      } catch (err) { toast(err.message); }
    }

    if (mic) mic.addEventListener("click", async () => {
      if (!Speech.canListen) { toast(Speech.errorMessage(new Error("unsupported"))); return; }
      if (mic.classList.contains("recording")) { Speech.stopListening(); return; }
      mic.classList.add("recording"); mic.setAttribute("aria-pressed", "true");
      out.textContent = "Listening…";
      try {
        const text = await Speech.listen({ onInterim: t => { out.textContent = t; } });
        out.textContent = text ? `You said: “${text}”` : "Nothing was recognised.";
        if (text) await score(text);
      } catch (err) {
        out.textContent = Speech.errorMessage(err);
      } finally {
        mic.classList.remove("recording"); mic.setAttribute("aria-pressed", "false");
      }
    });
    const typed = box.querySelector(".type-fallback");
    if (typed) typed.addEventListener("submit", e => {
      e.preventDefault();
      const v = typed.querySelector("input").value.trim();
      if (v) { out.textContent = `You typed: “${v}”`; score(v); }
    });
  });

  // ---------------------------------------------------- dictation
  document.querySelectorAll(".dictation").forEach(box => {
    const form = box.querySelector("form");
    const res = box.querySelector(".result");
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const answer = form.querySelector("input,textarea").value;
      try {
        const r = await api("/api/listening/check", { text: box.dataset.text, answer });
        res.className = "result feedback " + (r.score >= 85 ? "ok" : "bad");
        res.innerHTML = `<strong>${Math.round(r.score)}%</strong> <div class="diff">${diffHtml(r.words)}</div>`;
      } catch (err) { toast(err.message); }
    });
  });

  // ---------------------------------------------------- in-page multiple choice
  document.querySelectorAll(".mc-inline").forEach(q => {
    const answer = parseInt(q.dataset.answer, 10);
    const fb = q.querySelector(".feedback");
    q.querySelectorAll("button.opt").forEach((b, i) => b.addEventListener("click", () => {
      if (q.dataset.done) return;
      q.dataset.done = "1";
      const ok = i === answer;
      b.classList.add(ok ? "correct" : "wrong");
      if (!ok) q.querySelectorAll("button.opt")[answer].classList.add("correct");
      if (fb) { fb.className = "feedback " + (ok ? "ok" : "bad"); fb.textContent = (ok ? "Correct. " : "Not quite. ") + (q.dataset.explain || ""); }
      if (q.dataset.skill) api("/api/answer/check", { skill: q.dataset.skill, correct: ok }).catch(() => {});
    }));
  });

  // ---------------------------------------------------- in-page fill / fix
  document.querySelectorAll(".fill-inline").forEach(q => {
    const form = q.querySelector("form");
    const fb = q.querySelector(".feedback");
    const accepted = JSON.parse(q.dataset.accepted || "[]");
    const norm = s => s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9'\s]/g, " ").replace(/\s+/g, " ").trim();
    form.addEventListener("submit", e => {
      e.preventDefault();
      const v = norm(form.querySelector("input").value);
      const ok = accepted.some(a => norm(a) === v);
      fb.className = "feedback " + (ok ? "ok" : "bad");
      fb.textContent = ok ? "Correct. " + (q.dataset.explain || "") : `Answer: ${accepted[0]}. ${q.dataset.explain || ""}`;
    });
  });

  // ---------------------------------------------------- writing
  document.querySelectorAll(".write-box").forEach(box => {
    const form = box.querySelector("form");
    const ta = form.querySelector("textarea");
    const count = box.querySelector(".count");
    const res = box.querySelector(".result");
    if (count) ta.addEventListener("input", () => { count.textContent = (ta.value.trim().match(/\S+/g) || []).length + " words"; });
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true; btn.textContent = "Checking…";
      try {
        const r = await api("/api/writing/check", { text: ta.value, level: box.dataset.level, prompt: box.dataset.prompt });
        res.innerHTML = `<div class="row"><span class="score-pill">${r.score}%</span>${r.estimated ? '<span class="badge">Offline estimate</span>' : '<span class="badge accent">AI evaluation</span>'}</div>
          <ul>${(r.feedback || []).map(f => `<li>${esc(f)}</li>`).join("")}</ul>
          ${(r.corrections || []).map(c => `<div class="mistake"><span><span class="wrong">${esc(c.original)}</span> → <span class="right">${esc(c.corrected)}</span></span><span class="small darija">${esc(c.darija)}</span></div>`).join("")}
          ${r.corrected && r.corrected !== ta.value ? `<p class="small muted">Corrected version:</p><div class="sub">${esc(r.corrected)}</div>` : ""}`;
      } catch (err) { toast(err.message); }
      btn.disabled = false; btn.textContent = "Check my writing";
    });
  });

  // ---------------------------------------------------- free speaking (answer a question by voice)
  document.querySelectorAll(".free-speak").forEach(box => {
    const mic = box.querySelector(".mic");
    const out = box.querySelector(".transcript");
    const res = box.querySelector(".result");
    micSupportNote(box);
    async function evaluate(text) {
      try {
        const r = await api("/api/correct", { text });
        res.innerHTML = r.corrections.length
          ? r.corrections.map(c => `<div class="mistake"><span><span class="wrong">${esc(c.original)}</span> → <span class="right">${esc(c.corrected)}</span></span><span class="small darija">${esc(c.darija)}</span></div>`).join("") +
            `<p class="small muted">Natural version:</p><div class="sub">${esc(r.corrected)}</div>`
          : `<div class="feedback ok">No mistakes detected by the offline checker. ${text.split(/\s+/).length < 8 ? "Try to say more: aim for 2 or 3 full sentences." : "Good length."}</div>`;
        api("/api/speech/score", { target: text, transcript: text, kind: "speaking" }).catch(() => {});
      } catch (err) { toast(err.message); }
    }
    mic.addEventListener("click", async () => {
      if (!Speech.canListen) { toast(Speech.errorMessage(new Error("unsupported"))); return; }
      if (mic.classList.contains("recording")) { Speech.stopListening(); return; }
      mic.classList.add("recording");
      out.textContent = "Listening…";
      try {
        const text = await Speech.listen({ onInterim: t => { out.textContent = t; } });
        out.textContent = text ? `You said: “${text}”` : "Nothing was recognised.";
        if (text) evaluate(text);
      } catch (err) { out.textContent = Speech.errorMessage(err); }
      finally { mic.classList.remove("recording"); }
    });
    const typed = box.querySelector(".type-fallback");
    if (typed) typed.addEventListener("submit", e => {
      e.preventDefault();
      const v = typed.querySelector("input").value.trim();
      if (v) { out.textContent = `You typed: “${v}”`; evaluate(v); }
    });
  });

  // ---------------------------------------------------- lesson table of contents highlight
  const toc = document.querySelectorAll(".toc a");
  if (toc.length && "IntersectionObserver" in window) {
    const map = new Map([...toc].map(a => [a.getAttribute("href").slice(1), a]));
    const obs = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { toc.forEach(a => a.classList.remove("active")); const a = map.get(en.target.id); if (a) a.classList.add("active"); }
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    document.querySelectorAll(".section[id]").forEach(s => obs.observe(s));
  }
})();
