/* Quiz / exam runner. Questions come from the server without answers; grading happens server-side. */
(function () {
  const { api, toast, esc } = window.HE;
  const root = document.getElementById("quiz");
  if (!root) return;
  const questions = JSON.parse(document.getElementById("quiz-data").textContent);
  const sessionId = root.dataset.session;
  const storeKey = "he-quiz-" + sessionId;
  let answers = {};
  try { answers = JSON.parse(sessionStorage.getItem(storeKey) || "{}"); } catch (e) { answers = {}; }
  let i = 0;

  const skillName = { grammar: "Grammar", vocabulary: "Vocabulary", reading: "Reading", listening: "Listening", writing: "Writing", speaking: "Speaking" };
  const save = () => sessionStorage.setItem(storeKey, JSON.stringify(answers));

  function render() {
    const q = questions[i];
    const total = questions.length;
    document.querySelector(".quiz-progress span").style.width = ((i) / total * 100) + "%";
    let body = "";
    if (q.passage && (i === 0 || questions[i - 1].passage_id !== q.passage_id || true)) {
      body += `<details class="passage-sm" ${i === 0 || questions[i - 1].passage_id !== q.passage_id ? "open" : ""}><summary><strong>${esc(q.passage_title)}</strong></summary><p>${esc(q.passage)}</p></details>`;
    }
    if (q.audio_only) {
      body += `<div class="row" style="margin-bottom:16px">
        <button class="btn" data-say="${esc(q.text)}" type="button">${icon("play")} Play audio</button>
        <button class="btn ghost" data-say="${esc(q.text)}" data-slow="1" type="button">Play slowly</button></div>`;
    }
    body += `<div class="q-prompt">${esc(q.prompt)}</div>`;
    const a = answers[q.n];
    if (q.type === "mc" || q.type === "listen_mc") {
      body += `<div class="mcq" role="radiogroup">${q.options.map((o, k) =>
        `<button type="button" class="opt ${a === k ? "selected" : ""}" role="radio" aria-checked="${a === k}" data-k="${k}"><span class="k">${"ABCD"[k]}</span><span>${esc(o)}</span></button>`).join("")}</div>`;
    } else if (q.type === "fill" || q.type === "fix" || q.type === "dictation") {
      body += `<input type="text" class="ans" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(a || "")}" placeholder="${q.type === "dictation" ? "Type what you hear" : esc(q.hint || "Your answer")}">`;
      if (q.hint && q.type !== "dictation") body += `<p class="help">${esc(q.hint)}</p>`;
    } else if (q.type === "write") {
      body += `<textarea class="ans" rows="8" placeholder="Write here (at least ${q.min_words} words)">${esc(a || "")}</textarea><p class="help count">0 words</p>`;
    } else if (q.type === "speak" || q.type === "speak_free") {
      if (q.type === "speak") body += `<div class="sub" style="margin-bottom:12px"><span style="font-size:1.2rem;font-weight:500">${esc(q.target)}</span>
        <button class="say-btn" type="button" data-say="${esc(q.target)}" aria-label="Listen">${icon("play")}</button></div>`;
      else body += `<p class="help">Speak for at least ${q.min_words} words. Use full sentences.</p>`;
      body += `<div class="row"><button type="button" class="btn primary rec">${icon("mic")} Record answer</button>
        <span class="small muted">${Speech.canListen ? "" : "Speech recognition unavailable: type what you would say."}</span></div>
        <p class="transcript">${a ? "Recorded: “" + esc(a) + "”" : ""}</p>
        <textarea class="ans" rows="3" ${Speech.canListen ? "hidden" : ""} placeholder="Your spoken answer as text">${esc(a || "")}</textarea>`;
    }
    root.querySelector(".q-body").innerHTML = body;
    root.querySelector(".q-meta").innerHTML = `<span>Question ${i + 1} of ${total}</span><span>${skillName[q.skill] || q.skill}${q.level ? ", level " + q.level : ""}</span>`;
    root.querySelector(".prev").disabled = i === 0;
    root.querySelector(".next").textContent = i === total - 1 ? "Submit answers" : "Next question";

    root.querySelectorAll(".opt").forEach(b => b.addEventListener("click", () => {
      answers[q.n] = parseInt(b.dataset.k, 10); save();
      root.querySelectorAll(".opt").forEach(x => { x.classList.remove("selected"); x.setAttribute("aria-checked", "false"); });
      b.classList.add("selected"); b.setAttribute("aria-checked", "true");
    }));
    const inp = root.querySelector(".ans");
    if (inp) {
      inp.addEventListener("input", () => {
        answers[q.n] = inp.value; save();
        const c = root.querySelector(".count");
        if (c) c.textContent = (inp.value.trim().match(/\S+/g) || []).length + " words";
      });
      if (inp.tagName === "INPUT") { inp.focus(); inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); next(); } }); }
    }
    const rec = root.querySelector(".rec");
    if (rec) rec.addEventListener("click", async () => {
      if (!Speech.canListen) { inp.hidden = false; inp.focus(); return; }
      if (rec.classList.contains("recording")) { Speech.stopListening(); return; }
      rec.classList.add("recording");
      const tr = root.querySelector(".transcript");
      tr.textContent = "Listening…";
      try {
        const text = await Speech.listen({ onInterim: t => { tr.textContent = t; } });
        answers[q.n] = text; save();
        tr.textContent = text ? "Recorded: “" + text + "”" : "Nothing was recognised. Try again.";
        inp.value = text;
      } catch (err) { tr.textContent = Speech.errorMessage(err); inp.hidden = false; }
      rec.classList.remove("recording");
    });
  }

  function icon(n) { return (document.getElementById("i-" + n) || { innerHTML: "" }).innerHTML; }

  async function submit() {
    const missing = questions.filter(q => answers[q.n] === undefined || answers[q.n] === "").length;
    if (missing && !confirm(`${missing} question(s) have no answer. Submit anyway?`)) return;
    const btn = root.querySelector(".next");
    btn.disabled = true; btn.textContent = "Grading…";
    try {
      const r = await api(`/api/quiz/${sessionId}/submit`, { answers });
      sessionStorage.removeItem(storeKey);
      window.location = "/result/" + r.result_id;
    } catch (err) { toast(err.message); btn.disabled = false; btn.textContent = "Submit answers"; }
  }
  function next() { if (i < questions.length - 1) { i++; render(); window.scrollTo({ top: 0 }); } else submit(); }
  root.querySelector(".next").addEventListener("click", next);
  root.querySelector(".prev").addEventListener("click", () => { if (i > 0) { i--; render(); } });
  render();
})();
