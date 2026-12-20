/* HIND ENGLISH AI (phone version): router and interactions. */
(function () {
  "use strict";
  const E = window.E, V = window.VIEWS, { esc, icon } = window.H;
  E.canListen = !!(window.Speech && Speech.canListen);
  const main = document.getElementById("main");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ------------------------------------------------------------------ helpers
  let tt; function toast(m) { let t = document.querySelector(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = m; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2600); }
  const dirOf = (s, note) => { const ar = (s.match(/[\u0600-\u06FF]/g) || []).length, la = (s.match(/[A-Za-z]/g) || []).length; return note ? (ar ? "rtl" : "ltr") : (ar > la * .5 ? "rtl" : "ltr"); };
  function md(text) {
    const inl = s => s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/~~(.+?)~~/g, "<del>$1</del>").replace(/(^|\s)_(.+?)_(?=\s|$|[.,!?])/g, "$1<em>$2</em>").replace(/(^|\s)\*(?!\s)(.+?)\*(?=\s|$|[.,!?])/g, "$1<em>$2</em>");
    let h = "", list = false;
    esc(text).split("\n").forEach(raw => { const l = raw.trimEnd();
      if (/^\s*-\s+/.test(l)) { if (!list) { h += "<ul>"; list = true; } const t = l.replace(/^\s*-\s+/, ""); h += `<li dir="${dirOf(t)}">${inl(t)}</li>`; return; }
      if (list) { h += "</ul>"; list = false; }
      if (/^\s*&gt;\s+/.test(l)) { const t = l.replace(/^\s*&gt;\s+/, ""); h += `<p class="note" dir="${dirOf(t, 1)}">${inl(t)}</p>`; }
      else if (l.trim()) h += `<p dir="${dirOf(l)}">${inl(l)}</p>`; });
    return h + (list ? "</ul>" : "");
  }
  const stripMd = s => String(s).replace(/~~.+?~~/g, "").replace(/^>.*$/gm, "").replace(/[\u0600-\u06FF][^\n]*/g, "").replace(/[*_#>-]/g, " ").replace(/\s+/g, " ").trim();
  const speak = (t, slow) => { if (!window.Speech || !Speech.canSpeak) { toast("Audio playback is not available on this device."); return Promise.resolve(); } return Speech.speak(t, { slow }); };
  const diff = words => `<div class="diff">${words.map(w => `<span class="${w.status}">${esc(w.word)}</span>`).join(" ")}</div>`;
  const corrHtml = c => c.map(x => `<div class="mistake"><span><span class="wrong">${esc(x.original)}</span> → <span class="right">${esc(x.corrected)}</span></span><span class="small darija">${esc(E.darijaMode() === "minimal" ? x.english : x.darija)}</span></div>`).join("");
  function applyTheme() { document.documentElement.dataset.theme = (E.S.user && E.S.user.theme) || "dark"; document.body.dataset.speechRate = (E.S.user && E.S.user.rate) || .95; }

  // ------------------------------------------------------------------ router
  const routes = [
    [/^\/?$|^\/dashboard$/, () => V.dashboard(), "dashboard"], [/^\/placement$/, () => V.placement(), "tests"],
    [/^\/lessons(?:\/(\w+))?$/, m => V.lessons(m[1]), "lessons"], [/^\/lesson\/(\w+)$/, m => V.lesson(m[1]), "lessons"],
    [/^\/quiz\/(\w+)$/, m => V.quiz(m[1]), "tests"], [/^\/result\/(\w+)$/, m => V.result(m[1]), "tests"],
    [/^\/vocab$/, () => V.vocab(), "vocab"], [/^\/vocab\/review$/, () => V.vocabReview(), "vocab"], [/^\/vocab\/topic\/(\w+)$/, m => V.vocabTopic(m[1]), "vocab"],
    [/^\/grammar$/, () => V.grammar(), "grammar"], [/^\/grammar\/(\w+)$/, m => V.grammarTopic(m[1]), "grammar"],
    [/^\/tutor(?:\/(\w+))?$/, m => V.tutor(m[1] || "learn"), "tutor"], [/^\/conversation\/(\w+)$/, m => V.conversation(m[1]), "speaking"],
    [/^\/speaking$/, () => V.speaking(), "speaking"], [/^\/pron\/(\w+)$/, m => V.pron(m[1]), "speaking"], [/^\/listening$/, () => V.listening(), "listening"],
    [/^\/tests$/, () => V.tests(), "tests"], [/^\/progress$/, () => V.progress(), "progress"], [/^\/settings$/, () => V.settings(), "settings"],
    [/^\/search$/, () => V.search(new URLSearchParams(location.hash.split("?")[1] || "").get("q")), "search"],
  ];
  function render() {
    if (window.Speech) Speech.stopSpeaking();
    document.body.classList.remove("drawer-open");
    if (!E.S.user) { document.getElementById("app-shell").hidden = true; const w = document.getElementById("welcome"); w.hidden = false; w.innerHTML = V.welcome(); bindWelcome(); return; }
    document.getElementById("app-shell").hidden = false; document.getElementById("welcome").hidden = true; applyTheme();
    const path = (location.hash.replace(/^#/, "") || "/dashboard").split("?")[0];
    let html = V.notFound(), nav = "";
    for (const [re, fn, n] of routes) { const m = path.match(re); if (m) { html = fn(m); nav = n; break; } }
    main.innerHTML = html; main.style.animation = "none"; void main.offsetWidth; main.style.animation = "";
    document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("active", a.dataset.nav === nav));
    updateShell(); window.scrollTo(0, 0); animate(); bind(path);
  }
  window.addEventListener("hashchange", render);

  function updateShell() {
    const u = E.S.user, n = E.notifications();
    document.querySelectorAll("[data-user-name]").forEach(e => { e.textContent = u.name; });
    document.querySelectorAll("[data-user-initial]").forEach(e => { e.textContent = u.name.charAt(0).toUpperCase(); });
    document.querySelectorAll("[data-user-level]").forEach(e => { e.textContent = u.level; });
    document.querySelector("[data-level-name]").textContent = E.C.levelInfo[u.level].name;
    document.querySelector("[data-level-cert]").textContent = E.certifiedLevel() ? "Certified: " + E.certifiedLevel() : "Studying level, not yet certified";
    const dot = document.getElementById("notif-dot"); dot.hidden = !n.length; dot.textContent = n.length;
    document.getElementById("notif-list").innerHTML = n.length ? n.map(x => `<a href="${x.url}" role="menuitem">${esc(x.title)}<small>${esc(x.detail)}</small></a>`).join("") : '<p class="empty-note">Nothing pending. You are up to date.</p>';
    const bars = document.getElementById("side-bars"); const i = E.levelIdx(u.level);
    bars.innerHTML = [0, 1, 2, 3, 4].map(k => `<rect x="${k * 8}" y="${26 - k * 6}" width="6" height="${6 + k * 6}" rx="1.5" fill="${k <= i ? "var(--cyan)" : "rgba(120,146,255,.25)"}"/>`).join("");
  }
  function animate() {
    const run = el => { if (el.dataset.count !== undefined) { const t = +el.dataset.count, s = el.dataset.suffix || ""; if (reduce) { el.textContent = t + s; return; } const t0 = performance.now();
        const st = now => { const p = Math.min(1, (now - t0) / 900); el.textContent = Math.round(t * (1 - Math.pow(1 - p, 3))) + s; if (p < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); }
      else el.style.width = Math.max(0, Math.min(100, +el.dataset.fill || 0)) + "%"; };
    const els = main.querySelectorAll("[data-count],[data-fill]");
    if ("IntersectionObserver" in window && !reduce) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } }), { rootMargin: "0px 0px 120px 0px" }); els.forEach(e => io.observe(e)); }
    else els.forEach(run);
    const arc = main.querySelector("[data-ring]"); if (arc) setTimeout(() => { arc.style.strokeDashoffset = 314.16 * (1 - Math.min(100, +arc.dataset.ring) / 100); }, reduce ? 0 : 150);
  }

  // ------------------------------------------------------------------ global delegated clicks
  document.addEventListener("click", e => {
    const t = e.target;
    const s = t.closest("[data-say]"); if (s) { e.preventDefault(); speak(s.dataset.say, s.dataset.slow === "1"); return; }
    const st = t.closest("[data-start]"); if (st) { e.preventDefault(); const id = E.buildQuiz(st.dataset.start, st.dataset.ref, st.dataset.level); location.hash = "#/quiz/" + id; return; }
    const aw = t.closest("[data-add-words]"); if (aw) { const n = E.addWords(aw.dataset.addWords.split(",")); toast(n ? n + " word(s) added to your review deck" : "Already in your deck"); aw.disabled = true; aw.textContent = "In your deck"; return; }
    if (t.closest("[data-skip-placement]")) { E.S.user.placementDone = true; E.S.user.level = "A0"; E.save(true); toast("You start at A0."); location.hash = "#/lessons/A0"; render(); return; }
    const tg = t.closest("[data-toggle]"); if (tg) { const x = document.querySelector(tg.dataset.toggle); if (x) x.hidden = !x.hidden; return; }
    const dw = t.closest("[data-del-word]"); if (dw) { if (confirm("Remove this word and its review history?")) { delete E.S.words[dw.dataset.delWord]; E.save(true); dw.closest("tr").remove(); } return; }
    if (t.closest("[data-theme-toggle]")) { E.S.user.theme = E.S.user.theme === "dark" ? "light" : "dark"; E.save(true); applyTheme(); return; }
    if (t.closest("[data-drawer-open]")) { document.body.classList.add("drawer-open"); return; }
    if (t.closest("[data-drawer-close]") || t.closest(".sidebar a")) document.body.classList.remove("drawer-open");
    const dd = t.closest("[data-dropdown-toggle]");
    document.querySelectorAll("[data-dropdown].open").forEach(o => { if (!dd || o !== dd.closest("[data-dropdown]")) o.classList.remove("open"); });
    if (dd) dd.closest("[data-dropdown]").classList.toggle("open");
    if (t.closest(".dropdown-menu a")) document.querySelectorAll("[data-dropdown].open").forEach(o => o.classList.remove("open"));
    if (t.closest("[data-search-toggle]")) { const f = document.querySelector(".search"); f.classList.toggle("mobile-open"); if (f.classList.contains("mobile-open")) f.querySelector("input").focus(); }
    // inline multiple choice
    const opt = t.closest(".mc-inline button.opt");
    if (opt) { const q = opt.closest(".mc-inline"); if (q.dataset.done) return; q.dataset.done = 1; const btns = [...q.querySelectorAll("button.opt")], i = btns.indexOf(opt), a = +q.dataset.answer, ok = i === a;
      opt.classList.add(ok ? "correct" : "wrong"); if (!ok) btns[a].classList.add("correct");
      const fb = q.querySelector(".feedback"); fb.className = "feedback " + (ok ? "ok" : "bad"); fb.textContent = (ok ? "Correct. " : "Not quite. ") + (q.dataset.explain || "");
      if (q.dataset.skill === "reading" || q.dataset.skill === "listening") { E.recordSkill(q.dataset.skill, ok ? 100 : 0, "lesson", .3); E.addXP(1); } }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { document.querySelectorAll("[data-dropdown].open").forEach(o => o.classList.remove("open")); document.body.classList.remove("drawer-open"); } });
  document.querySelector(".search").addEventListener("submit", e => { e.preventDefault(); const q = e.target.querySelector("input").value.trim(); location.hash = "#/search?q=" + encodeURIComponent(q); e.target.classList.remove("mobile-open"); });

  // forms inside views (delegated submit)
  document.addEventListener("submit", e => {
    const f = e.target;
    if (f.closest(".dictation")) { e.preventDefault(); const box = f.closest(".dictation"), r = E.compare(box.dataset.text, f.querySelector("input").value);
      E.recordSkill("listening", r.score, "dictation", .5); E.addXP(3); const res = box.querySelector(".result");
      res.className = "result feedback " + (r.score >= 85 ? "ok" : "bad"); res.innerHTML = `<strong>${Math.round(r.score)}%</strong>${diff(r.words)}`; return; }
    if (f.closest(".fill-inline")) { e.preventDefault(); const q = f.closest(".fill-inline"), acc = JSON.parse(q.dataset.accepted), ok = E.equivalent(f.querySelector("input").value, acc);
      const fb = q.querySelector(".feedback"); fb.className = "feedback " + (ok ? "ok" : "bad"); fb.textContent = ok ? "Correct. " + q.dataset.explain : `Answer: ${acc[0]}. ${q.dataset.explain}`; return; }
    if (f.classList.contains("type-fallback")) { e.preventDefault(); const v = f.querySelector("input").value.trim(); if (v) handleSpoken(f.closest(".speak-box"), v, true); return; }
    if (f.closest(".write-box")) { e.preventDefault(); const box = f.closest(".write-box"), text = f.querySelector("textarea").value, lv = box.dataset.level;
      const r = E.evaluateWriting(text, lv, { A0: 15, A1: 35, A2: 60, B1: 100, B2: 140 }[lv]); E.recordSkill("writing", r.score, "lesson", .7); if (r.corrections.length) E.logMistakes(r.corrections, "writing"); E.addXP(8);
      box.querySelector(".result").innerHTML = `<div class="row"><span class="score-pill">${r.score}%</span><span class="badge">Offline estimate</span></div><ul>${r.feedback.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${corrHtml(r.corrections)}${r.corrected && r.corrected !== text ? `<p class="small muted">Corrected version:</p><div class="sub">${esc(r.corrected)}</div>` : ""}`; return; }
  });
  document.addEventListener("input", e => { const ta = e.target.closest(".write-box textarea"); if (ta) ta.closest(".write-box").querySelector(".count").textContent = (ta.value.trim().match(/\S+/g) || []).length + " words"; });

  // ------------------------------------------------------------------ speaking widgets
  function handleSpoken(box, text, typed) {
    box.querySelector(".transcript").textContent = `${typed ? "You typed" : "You said"}: “${text}”`;
    const res = box.querySelector(".result");
    if (box.classList.contains("free-speak")) {
      const [fixed, corr] = E.correctText(text); if (corr.length) E.logMistakes(corr, "speaking");
      E.recordSkill("speaking", Math.max(0, 100 - 20 * corr.length) * Math.min(1, text.split(/\s+/).length / 8), "free", .5); E.addXP(3);
      res.innerHTML = corr.length ? corrHtml(corr) + `<p class="small muted">Natural version:</p><div class="sub">${esc(fixed)}</div>` : `<div class="feedback ok">No mistakes detected by the offline checker. ${text.split(/\s+/).length < 8 ? "Try to say more: 2 or 3 full sentences." : "Good length."}</div>`;
      return;
    }
    const r = E.compare(box.dataset.target, text), kind = box.dataset.kind;
    if (kind === "pronunciation") { E.S.pron.push({ item: box.dataset.item, target: box.dataset.target, transcript: text, score: r.score, t: Date.now() }); E.recordSkill("pronunciation", r.score, "pronunciation", .6); }
    else E.recordSkill("speaking", r.score, "repeat", .5);
    E.addXP(3);
    res.innerHTML = `<div class="row"><span class="score-pill">${Math.round(r.score)}%</span><span class="small muted">${r.matched} of ${r.total} words recognised</span></div>${diff(r.words)}${r.missing.length ? `<p class="small muted">Practise: ${r.missing.map(esc).join(", ")}</p>` : ""}`;
  }
  document.addEventListener("click", async e => {
    const mic = e.target.closest(".speak-box .mic"); if (!mic) return;
    const box = mic.closest(".speak-box"), out = box.querySelector(".transcript");
    if (!E.canListen) { box.querySelector(".type-fallback").hidden = false; out.textContent = "Speech recognition is not available here: type what you would say."; return; }
    if (mic.classList.contains("recording")) { Speech.stopListening(); return; }
    mic.classList.add("recording"); out.textContent = "Listening…";
    try { const t = await Speech.listen({ onInterim: x => { out.textContent = x; } }); if (t) handleSpoken(box, t); else out.textContent = "Nothing was recognised."; }
    catch (err) { out.textContent = Speech.errorMessage(err); box.querySelector(".type-fallback").hidden = false; }
    mic.classList.remove("recording");
  });

  // ------------------------------------------------------------------ per-view binding
  function bind(path) {
    if (path === "/" || path === "/dashboard") bindDashboard();
    else if (path.startsWith("/quiz/")) bindQuiz();
    else if (path === "/vocab/review") bindReview();
    else if (path.startsWith("/tutor") || path.startsWith("/conversation/")) bindChat();
    else if (path === "/settings") bindSettings();
    else if (path === "/vocab") bindVocab();
    else if (path === "/progress") { const days = []; for (let i = 29; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = d.toISOString().slice(0, 10); days.push(k); }
      const loc = k => { const d = new Date(k + "T12:00:00"); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
      Charts.barChart(document.getElementById("xp30"), days.map((k, i) => ({ label: i % 5 === 0 ? k.slice(8) : "", value: (E.S.activity[loc(k)] || {}).xp || 0 })), { goal: E.S.user.dailyGoal, height: 140 }); }
  }
  function bindDashboard() {
    const d = E.dashboard(), chart = document.getElementById("week-chart"), sum = document.getElementById("week-summary");
    const draw = key => { const w = d.weeks[key], sc = w.days.filter(x => x.score !== null), best = sc.length ? Math.max(...sc.map(x => x.score)) : null;
      chart.innerHTML = w.days.map(x => `<div class="wbar ${x.today ? "today" : ""}" title="${x.score === null ? (x.future ? "Not yet" : "No exercises") : x.score + "%"}"><div class="col ${x.score === null ? "none" : ""} ${x.score !== null && x.score === best ? "best" : ""}" data-h="${x.score === null ? 0 : Math.max(8, x.score)}">${x.score === null ? "" : `<span class="pct">${x.score}%</span>`}</div><span class="day">${x.label}</span></div>`).join("");
      requestAnimationFrame(() => requestAnimationFrame(() => chart.querySelectorAll(".col:not(.none)").forEach(c => { c.style.height = `calc(${c.dataset.h}% - 26px)`; })));
      sum.innerHTML = w.average === null ? `<span>No exercises ${key === "this" ? "yet this week" : "last week"}.</span>` : `<span>Average <strong>${w.average}%</strong></span><span>Active days <strong>${w.active} / 7</strong></span>`; };
    const sel = document.getElementById("week-select"); sel.addEventListener("change", () => draw(sel.value)); draw("this");
    const sp = document.getElementById("spark"), vals = d.trend, css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const pts = vals.map((v, i) => v === null ? null : [4 + i * 192 / 7, 50 - v / 100 * 46]).filter(Boolean);
    sp.innerHTML = pts.length >= 2 ? `<path d="${pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("")}" fill="none" stroke="${css("--cyan")}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="3" fill="${css("--cyan")}"/>`
      : `<path d="M4 40 H196" stroke="${css("--faint")}" stroke-dasharray="4 5" fill="none"/><text x="100" y="30" text-anchor="middle" font-size="10" fill="${css("--faint")}">Builds up after 2 weeks of practice</text>`;
  }

  function bindQuiz() {
    const root = document.getElementById("quiz"); if (!root) return; const s = E.S.sessions[root.dataset.session]; let i = 0;
    const names = { grammar: "Grammar", vocabulary: "Vocabulary", reading: "Reading", listening: "Listening", writing: "Writing", speaking: "Speaking" };
    const draw = () => {
      const q = s.qs[i], a = s.answers[q.n]; root.querySelector(".quiz-progress span").style.width = (i / s.qs.length * 100) + "%";
      let b = "";
      if (q.passage) b += `<details class="passage-sm" ${i === 0 || s.qs[i - 1].passage_id !== q.passage_id ? "open" : ""}><summary><strong>${esc(q.passage_title)}</strong></summary><p>${esc(q.passage)}</p></details>`;
      if (q.type === "listen_mc" || q.type === "dictation") b += `<div class="row" style="margin-bottom:16px"><button class="btn" data-say="${esc(q.text)}" type="button">${icon("play")} Play audio</button><button class="btn ghost" data-say="${esc(q.text)}" data-slow="1" type="button">Play slowly</button></div>`;
      b += `<div class="q-prompt">${esc(q.prompt)}</div>`;
      if (q.options) b += `<div class="mcq">${q.options.map((o, k) => `<button type="button" class="opt ${a === k ? "selected" : ""}" data-k="${k}"><span class="k">${"ABCD"[k]}</span><span>${esc(o)}</span></button>`).join("")}</div>`;
      else if (["fill", "fix", "dictation"].includes(q.type)) b += `<input type="text" class="ans" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(a || "")}" placeholder="${q.type === "dictation" ? "Type what you hear" : esc(q.hint)}">`;
      else if (q.type === "write") b += `<textarea class="ans" rows="8" placeholder="At least ${q.min_words} words">${esc(a || "")}</textarea>`;
      else { if (q.type === "speak") b += `<div class="sub" style="margin-bottom:12px"><span style="font-size:1.2rem;font-weight:500">${esc(q.target)}</span> <button class="say-btn" type="button" data-say="${esc(q.target)}">${icon("play")}</button></div>`;
        else b += `<p class="help">Speak for at least ${q.min_words} words.</p>`;
        b += `<div class="row"><button type="button" class="btn primary rec">${icon("mic")} Record answer</button></div><p class="transcript">${a ? "Recorded: “" + esc(a) + "”" : ""}</p><textarea class="ans" rows="3" ${E.canListen ? "hidden" : ""} placeholder="Your spoken answer as text">${esc(a || "")}</textarea>`; }
      root.querySelector(".q-body").innerHTML = b;
      root.querySelector(".q-meta").innerHTML = `<span>Question ${i + 1} of ${s.qs.length}</span><span>${names[q.skill]}</span>`;
      root.querySelector(".prev").disabled = i === 0; root.querySelector(".next").textContent = i === s.qs.length - 1 ? "Submit answers" : "Next question";
      root.querySelectorAll(".opt").forEach(o => o.onclick = () => { s.answers[q.n] = +o.dataset.k; E.save(); root.querySelectorAll(".opt").forEach(x => x.classList.remove("selected")); o.classList.add("selected"); });
      const inp = root.querySelector(".ans"); if (inp) inp.oninput = () => { s.answers[q.n] = inp.value; E.save(); };
      const rec = root.querySelector(".rec"); if (rec) rec.onclick = async () => {
        if (!E.canListen) { inp.hidden = false; inp.focus(); return; } if (rec.classList.contains("recording")) { Speech.stopListening(); return; }
        rec.classList.add("recording"); const tr = root.querySelector(".transcript"); tr.textContent = "Listening…";
        try { const t = await Speech.listen({ onInterim: x => { tr.textContent = x; } }); s.answers[q.n] = t; inp.value = t; E.save(); tr.textContent = t ? "Recorded: “" + t + "”" : "Nothing was recognised."; }
        catch (err) { tr.textContent = Speech.errorMessage(err); inp.hidden = false; } rec.classList.remove("recording"); };
    };
    root.querySelector(".prev").onclick = () => { if (i > 0) { i--; draw(); } };
    root.querySelector(".next").onclick = () => {
      if (i < s.qs.length - 1) { i++; draw(); window.scrollTo(0, 0); return; }
      const miss = s.qs.filter(q => s.answers[q.n] === undefined || s.answers[q.n] === "").length;
      if (miss && !confirm(`${miss} question(s) have no answer. Submit anyway?`)) return;
      const r = E.finishQuiz(s.id); location.hash = "#/result/" + r.id;
    };
    draw();
  }

  function bindReview() {
    const added = E.dailyNewWords(); if (added) toast(added + " new word(s) added for today");
    let cards = E.dueCards(), i = 0, n = 0; const card = document.querySelector(".fcard"), front = card.querySelector(".front"), back = card.querySelector(".back"), grades = document.querySelector(".grades"), dir = document.getElementById("direction");
    const show = () => {
      if (i >= cards.length) { document.getElementById("review").hidden = true; const d = document.getElementById("review-done"); d.hidden = false; d.querySelector(".n").textContent = n; return; }
      const c = E.cardInfo(cards[i]); card.classList.remove("flipped"); grades.hidden = true;
      document.querySelector(".counter").textContent = `${i + 1} / ${cards.length}` + (c.isNew ? ", new word" : "") + (c.lapses >= 2 ? ", often forgotten" : "");
      front.innerHTML = dir.value === "en" ? `<div class="fword">${esc(c.word)}</div><button class="btn sm ghost" data-say="${esc(c.word)}" type="button">Listen</button><p class="muted small">Do you know what it means? Tap to reveal.</p>`
        : `<div class="fword darija">${esc(c.darija || c.definition)}</div><p class="muted small">What is the English word? Say it, then tap to reveal.</p>`;
      back.innerHTML = `<div class="row between"><div class="fword" style="font-size:1.8rem">${esc(c.word)}</div><span class="row"><button class="say-btn" data-say="${esc(c.word)}">${icon("play")}</button>${c.example ? `<button class="say-btn" data-say="${esc(c.example)}">${icon("slow")}</button>` : ""}</span></div>
        <p class="darija" style="font-size:1.25rem;margin:8px 0">${esc(c.darija || "")}</p><p>${esc(c.definition || "")}</p>${c.example ? `<p><em>${esc(c.example)}</em></p>` : ""}${c.synonyms ? `<p class="small muted">Synonyms: ${esc(c.synonyms)}</p>` : ""}`;
    };
    card.onclick = e => { if (e.target.closest("[data-say]")) return; card.classList.add("flipped"); grades.hidden = false; };
    grades.querySelectorAll("button").forEach(b => b.onclick = () => { const raw = cards[i], g = +b.dataset.grade; E.schedule(raw, g);
      E.recordSkill("vocabulary", [0, 55, 85, 100][g], "flashcard", .3); E.addXP(2); E.save(); n++; if (g === 0) cards.push(raw); i++; show(); });
    dir.onchange = show; show();
  }

  function bindChat() {
    const box = document.getElementById("chat"); if (!box) return;
    const mode = box.dataset.mode, sc = box.dataset.scenario || null, key = mode + ":" + (sc || ""), list = box.querySelector(".messages"), input = box.querySelector("textarea"), mic = box.querySelector(".mic");
    const hist = E.S.chat[key] || (E.S.chat[key] = []);
    const add = (role, text, sp) => { const d = document.createElement("div"); d.className = "msg " + role;
      d.innerHTML = role === "assistant" ? md(text) + `<div class="msg-tools"><button class="say-btn" data-say="${esc(stripMd(sp || text))}">${icon("play")}</button><button class="say-btn" data-say="${esc(stripMd(sp || text))}" data-slow="1">${icon("slow")}</button></div>` : esc(text);
      list.appendChild(d); list.scrollTop = list.scrollHeight; };
    if (!hist.length) hist.push({ role: "assistant", content: E.opening(mode, sc) });
    hist.slice(-40).forEach(m => add(m.role, m.content, m.speak));
    const send = async (text, voice) => {
      text = (text || "").trim(); if (!text) return; add("user", text); input.value = "";
      const st = E.S.tutor[key] || (E.S.tutor[key] = {}); st.voice = !!voice;
      const r = E.teacher(mode, text, sc); add("assistant", r.reply, r.speak);
      hist.push({ role: "user", content: text }, { role: "assistant", content: r.reply, speak: r.speak }); if (hist.length > 120) hist.splice(0, hist.length - 100); E.save();
      const auto = box.querySelector("#auto-speak"), hf = box.querySelector("#hands-free");
      if ((auto && auto.checked) || voice) { await speak(stripMd(r.speak || r.reply)); if (voice && hf && hf.checked) setTimeout(record, 250); }
      updateShell();
    };
    const record = async () => {
      if (!E.canListen) { toast("Speech recognition is not available here. Type your answer."); return; }
      if (mic.classList.contains("recording")) { Speech.stopListening(); return; }
      mic.classList.add("recording"); input.placeholder = "Listening…";
      try { const t = await Speech.listen({ onInterim: x => { input.value = x; } }); mic.classList.remove("recording"); input.placeholder = "Type or press the microphone"; if (t) send(t, true); }
      catch (err) { mic.classList.remove("recording"); input.placeholder = "Type or press the microphone"; toast(Speech.errorMessage(err)); }
    };
    box.querySelector(".composer").onsubmit = e => { e.preventDefault(); send(input.value); };
    input.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input.value); } };
    mic.onclick = record;
    box.querySelectorAll("[data-quick]").forEach(b => b.onclick = () => send(b.dataset.quick));
    box.querySelector(".reset").onclick = () => { if (!confirm("Clear this conversation?")) return; E.S.chat[key] = []; delete E.S.tutor[key]; E.save(true); render(); };
  }

  function bindVocab() {
    document.getElementById("custom-word").onsubmit = e => { e.preventDefault(); const f = new FormData(e.target), w = (f.get("word") || "").trim(); if (!w) return;
      const k = "custom:" + w.toLowerCase(); if (E.S.words[k]) { toast("Already in your deck"); return; }
      E.S.words[k] = E.newCard(k, { custom: true, word: w, darija: f.get("darija") || "", definition: f.get("definition") || "", example: "" }); E.save(true); toast("Word added"); render(); };
  }

  function bindSettings() {
    const f = document.getElementById("settings-form"), rate = document.getElementById("s-rate");
    rate.oninput = () => { document.getElementById("rate-v").textContent = rate.value; document.body.dataset.speechRate = rate.value; };
    f.onsubmit = e => { e.preventDefault(); const u = E.S.user, d = new FormData(f);
      u.name = (d.get("name") || u.name).trim().slice(0, 40) || u.name; u.dailyGoal = Math.max(10, Math.min(500, +d.get("dailyGoal") || 60)); u.newWords = Math.max(0, Math.min(30, +d.get("newWords") || 0));
      u.darija = d.get("darija"); u.rate = +d.get("rate"); u.theme = d.get("theme"); E.save(true); applyTheme(); updateShell(); toast("Settings saved"); };
    const sel = document.getElementById("voice"); const fill = () => { const vs = Speech.voices(), saved = localStorage.getItem("he-voice");
      sel.innerHTML = Speech.canSpeak ? '<option value="">Automatic</option>' + vs.map(v => `<option ${v.name === saved ? "selected" : ""}>${esc(v.name)}</option>`).join("") : "<option>Not available on this device</option>"; };
    fill(); setTimeout(fill, 700); sel.onchange = () => localStorage.setItem("he-voice", sel.value);
    document.getElementById("test-voice").onclick = () => speak("I have been working here for two years.");
    document.getElementById("test-mic").onclick = async () => { const o = document.getElementById("mic-result"); if (!E.canListen) { o.textContent = Speech.errorMessage(new Error("unsupported")); return; } o.textContent = "Say something in English…";
      try { const t = await Speech.listen(); o.textContent = t ? `Heard: “${t}”` : "Nothing recognised."; } catch (err) { o.textContent = Speech.errorMessage(err); } };
    document.getElementById("export").onclick = () => { const blob = new Blob([E.exportData()], { type: "application/json" }), a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `hind-english-backup-${E.today()}.json`; document.body.appendChild(a); a.click(); a.remove(); toast("Backup downloaded"); };
    const file = document.getElementById("import-file"); document.getElementById("import-btn").onclick = () => file.click();
    file.onchange = () => importFile(file);
    document.getElementById("reset").onclick = () => { if (confirm("Delete ALL your progress on this phone? Download a backup first. This cannot be undone.") && confirm("Are you sure?")) { E.resetAll(); location.hash = "#/dashboard"; render(); } };
  }
  function importFile(input) {
    const f = input.files[0]; if (!f) return; const rd = new FileReader();
    rd.onload = () => { try { if (E.S.user && !confirm("Replace your current progress with this backup?")) return; E.importData(rd.result); toast("Backup restored"); location.hash = "#/dashboard"; render(); } catch (err) { toast(err.message || "Could not read this file."); } };
    rd.readAsText(f);
  }
  function bindWelcome() {
    document.getElementById("welcome-form").onsubmit = e => { e.preventDefault(); E.createUser(document.getElementById("wname").value); location.hash = "#/dashboard"; render(); };
    const fi = document.getElementById("welcome-import"); document.querySelector("[data-import-start]").onclick = e => { e.preventDefault(); fi.click(); }; fi.onchange = () => importFile(fi);
  }

  // ------------------------------------------------------------------ start
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  render();
})();
