/* HIND ENGLISH AI (phone version): screens. Each view returns HTML; main.js binds behaviour. */
(function () {
  "use strict";
  const E = window.E;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const P = {
    home: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    lessons: '<path d="M2 4.5h6a4 4 0 0 1 4 4V21a3 3 0 0 0-3-3H2z"/><path d="M22 4.5h-6a4 4 0 0 0-4 4V21a3 3 0 0 1 3-3h7z"/>',
    tutor: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 4h6"/><circle cx="9" cy="14" r="1.2" fill="currentColor"/><circle cx="15" cy="14" r="1.2" fill="currentColor"/><path d="M2 13v2M22 13v2"/>',
    vocab: '<path d="M4 19.5V5a2 2 0 0 1 2-2h14v15H6.5A2.5 2.5 0 0 0 4 20.5 2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="m9 13 2.5-6 2.5 6M9.8 11h3.4"/>',
    grammar: '<path d="M15 6.5a2.5 2.5 0 1 1 3.5 3.5H21v4h-2.5a2.5 2.5 0 1 0 0 3.5V21h-4v-2.5a2.5 2.5 0 1 0-3.5 0V21H7v-4H4.5a2.5 2.5 0 1 1 0-3.5H7V10h4V6.5a2.5 2.5 0 0 1 4 0z"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4M8 22h8"/>',
    listening: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
    exam: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    progress: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    search: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.3-4.3"/>', bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', chevron: '<path d="m9 18 6-6-6-6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    trending: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>', target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', check: '<path d="M20 6 9 17l-5-5"/>',
    lock: '<rect x="4" y="11" width="16" height="11" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', playc: '<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4z" fill="currentColor"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>', quiz: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z"/><path d="M14 2v6h6"/><path d="M9.5 12.5a2.5 2.5 0 1 1 3 2.45V16M12 19h.01"/>',
    signal: '<path d="M5 20v-3M10 20v-7M15 20V9M20 20V4"/>', play: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    slow: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/>', send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  };
  const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;
  const say = (t, slow) => `<button class="say-btn" type="button" data-say="${esc(t)}" ${slow ? 'data-slow="1"' : ""} aria-label="Listen${slow ? " slowly" : ""}">${icon(slow ? "slow" : "play")}</button>`;
  const dm = () => E.darijaMode(), showAr = () => dm() !== "minimal";
  const lvlBars = i => `<svg class="bars" viewBox="0 0 40 32" width="40" height="32" aria-hidden="true">${[0, 1, 2, 3, 4].map(k => `<rect x="${k * 8}" y="${26 - k * 6}" width="6" height="${6 + k * 6}" rx="1.5" fill="${k <= i ? "var(--cyan)" : "rgba(120,146,255,.25)"}"/>`).join("")}</svg>`;
  const pageHead = (t, p) => `<div class="page-head"><h1>${t}</h1>${p ? `<p>${p}</p>` : ""}</div>`;
  const lvlTag = l => `<span class="lvl">${l}</span>`;

  function skyline(id, compact) {
    const wins = [], spires = [], tw = [];
    for (let x = 208; x < 366; x += 10) for (const y of [164, 178]) wins.push(`<rect x="${x}" y="${y}" width="3" height="6" rx="1"/>`);
    for (let x = 206; x < 368; x += 14) spires.push(`<path d="M${x} 154v-12l4-8 4 8v12z"/>`);
    for (let y = 126; y < 206; y += 12) tw.push(`<rect x="416" y="${y}" width="4" height="7" rx="1" fill="#FFD98A" opacity=".7"/><rect x="436" y="${y}" width="4" height="7" rx="1" fill="#FFD98A" opacity=".7"/>`);
    const eye = compact ? "" : `<g transform="translate(565 150)" stroke="#BFD3FF" stroke-opacity=".55" fill="none"><circle r="64" stroke-width="2.5"/><circle r="6" fill="#BFD3FF" fill-opacity=".6"/>${[0, 20, 40, 60, 80, 100, 120, 140, 160].map(a => `<line x1="-64" y1="0" x2="64" y2="0" transform="rotate(${a})" stroke-width=".8"/>`).join("")}<path d="M-20 64 0 0 20 64" stroke-width="2"/></g>`;
    return `<svg viewBox="0 0 640 240" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs>
      <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3D7BFF"/><stop offset=".55" stop-color="#1E4FD8"/><stop offset="1" stop-color="#0E2675"/></linearGradient>
      <radialGradient id="${id}g" cx=".72" cy=".38" r=".5"><stop offset="0" stop-color="#9CC4FF" stop-opacity=".75"/><stop offset="1" stop-color="#9CC4FF" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6E8FE8"/><stop offset="1" stop-color="#1B347F"/></linearGradient>
      <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2D57C9"/><stop offset="1" stop-color="#16307D"/></linearGradient></defs>
      <rect width="640" height="240" fill="url(#${id}s)"/><rect width="640" height="240" fill="url(#${id}g)"/>
      <g stroke="#C9DCFF" stroke-opacity=".22" stroke-width="1.2"><path d="M250 0 640 150"/><path d="M330 0 640 110"/><path d="M420 0 640 70"/></g>${eye}
      <path d="M180 200V160h18v-14h14v24h22v-30h16v40h20v-22h26v32h30v-48h12v48h40v-26h24v26h220v40H180z" fill="url(#${id}f)" opacity=".75"/>
      <g fill="url(#${id}t)"><path d="M200 200v-46h170v46z"/>${spires.join("")}<path d="M232 154v-40h22v40z"/><path d="M232 114l11-18 11 18z"/><path d="M300 154v-28h16v28z"/><path d="M300 126l8-14 8 14z"/><path d="M188 200v-82h26v82z"/><path d="M186 118h30l-3-8h-24z"/></g>
      <g fill="#FFD98A" opacity=".85">${wins.join("")}</g>
      <path d="M410 214V86h36v128z" fill="url(#${id}t)"/><path d="M406 86h44v-10h-44z" fill="#7C9BEB"/><path d="M410 76V58h36v18z" fill="url(#${id}t)"/><path d="M410 58l18-36 18 36z" fill="#5C7EDB"/>
      <circle cx="428" cy="104" r="12" fill="#FFE7A8"/><circle cx="428" cy="104" r="12" fill="none" stroke="#2A4AA8" stroke-width="2"/><path d="M428 104v-7M428 104l5 3" stroke="#2A4AA8" stroke-width="1.6" stroke-linecap="round"/>${tw.join("")}
      <rect y="210" width="640" height="30" fill="#0E2470"/><g stroke="#9CC4FF" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"><path d="M420 220h18M412 228h30M230 222h40M300 224h36M500 226h40"/></g></svg>`;
  }
  function mountain(p) {
    p = Math.max(0, Math.min(100, p)) / 100;
    return `<svg viewBox="0 0 160 120" role="img" aria-label="Mountain with a flag: B2"><defs>
      <linearGradient id="ma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7FA8FF"/><stop offset="1" stop-color="#1D3E9E"/></linearGradient>
      <linearGradient id="mb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4C6FD8"/><stop offset="1" stop-color="#14286A"/></linearGradient></defs>
      <path d="M0 118 46 58l22 24 32-56 60 92z" fill="url(#mb)"/><path d="M40 118 100 26l60 92z" fill="url(#ma)"/><path d="M100 26 88 44l7-2 5 8 6-9 6 4z" fill="#EAF1FF"/>
      <path d="M100 26V4" stroke="#EAF1FF" stroke-width="2"/><path d="M100 4h18l-5 6 5 6h-18z" fill="#FB5A73"/>
      <path id="mtp" d="M52 116 C70 100 66 88 82 76 S94 52 99 30" fill="none" stroke="#FFE08A" stroke-width="2" stroke-dasharray="3 4"/>
      <circle r="5" fill="#22D3EE" stroke="#fff" stroke-width="1.5"><animateMotion dur="1.4s" fill="freeze" keyPoints="0;${p.toFixed(2)}" keyTimes="0;1" calcMode="linear"><mpath href="#mtp"/></animateMotion></circle></svg>`;
  }

  // ------------------------------------------------------------------ widgets
  const speakBox = (t, kind, item) => `<div class="speak-box" data-target="${esc(t)}" data-kind="${kind || "speaking"}" data-item="${esc(item || "")}">
    <div class="row between"><span class="target">${esc(t)}</span><span class="row">${say(t)}${say(t, true)}</span></div>
    <div class="row"><button class="btn mic" type="button">${icon("mic")} Record</button><span class="transcript" aria-live="polite"></span></div>
    <form class="type-fallback row" ${E.canListen ? "hidden" : ""}><input type="text" placeholder="Type what you said" aria-label="What you said"><button class="btn sm">Check</button></form>
    <div class="result" aria-live="polite"></div></div>`;
  const freeSpeak = p => `<div class="speak-box free-speak"><span class="target">${esc(p)}</span>
    <div class="row"><button class="btn mic" type="button">${icon("mic")} Answer by voice</button><span class="transcript" aria-live="polite"></span></div>
    <form class="type-fallback row" ${E.canListen ? "hidden" : ""}><input type="text" placeholder="Type your answer" aria-label="Your answer"><button class="btn sm">Check</button></form>
    <div class="result" aria-live="polite"></div></div>`;
  const mcInline = (q, opts, ans, explain, skill, audio) => `<div class="mc-inline sub" data-answer="${ans}" data-explain="${esc(explain)}" data-skill="${skill || ""}">
    ${audio ? `<div class="row" style="margin-bottom:12px"><button class="btn" data-say="${esc(audio)}" type="button">Play</button><button class="btn ghost" data-say="${esc(audio)}" data-slow="1" type="button">Play slowly</button></div>` : ""}
    <div style="font-weight:600">${esc(q)}</div><div class="mcq">${opts.map((o, i) => `<button type="button" class="opt"><span class="k">${"ABCD"[i]}</span><span>${esc(o)}</span></button>`).join("")}</div><div class="feedback" aria-live="polite"></div></div>`;
  const exercise = ex => ex[0] === "mc" ? mcInline(ex[1], ex[2], ex[3], ex[4], "grammar-inline")
    : `<div class="fill-inline sub" data-accepted='${esc(JSON.stringify(ex[2]))}' data-explain="${esc(ex[3])}"><div style="font-weight:600">${esc(ex[1])}</div>
       <p class="help">${ex[0] === "fix" ? "Write the corrected sentence." : "Type the missing word(s)."}</p>
       <form class="row" style="margin-top:8px"><input type="text" autocomplete="off" spellcheck="false" style="flex:1;min-width:180px" aria-label="Your answer"><button class="btn">Check</button></form><div class="feedback"></div></div>`;
  const dictation = (text, label) => `<div class="dictation sub" data-text="${esc(text)}"><p style="font-weight:600">${label || "Listen and write exactly what you hear."}</p>
    <div class="row" style="margin-bottom:12px"><button class="btn" data-say="${esc(text)}" type="button">Play</button><button class="btn ghost" data-say="${esc(text)}" data-slow="1" type="button">Play slowly</button></div>
    <form class="row"><input type="text" autocomplete="off" spellcheck="false" style="flex:1;min-width:180px" placeholder="Type what you hear" aria-label="Your dictation"><button class="btn primary">Check</button></form><div class="result" aria-live="polite"></div></div>`;
  function grammarBody(t) {
    return `${showAr() ? `<div class="darija explain">${esc(t.darija)}</div>` : ""}<p class="${showAr() ? "muted" : ""}">${esc(t.summary)}</p>
      <h4>When to use it</h4><ul class="${showAr() ? "darija" : ""}" style="${showAr() ? "padding-right:20px" : ""}">${t.usage.map(u => `<li>${esc(u)}</li>`).join("")}</ul>
      <h4>Structure</h4><ul class="structure">${t.structure.map(s => `<li>${esc(s)}</li>`).join("")}</ul>`;
  }
  function examples(t) {
    let h = "";
    [["Positive", t.positive], ["Negative", t.negative], ["Questions", t.questions]].forEach(([lab, items]) => {
      if (!items.length) return;
      h += `<div class="ex-group"><h4>${lab}</h4><div class="examples">${items.map(([en, ar]) => `<div class="example">${say(en)}<span class="en">${esc(en)}</span>${showAr() ? `<span class="ar darija">${esc(ar)}</span>` : "<span></span>"}</div>`).join("")}</div></div>`;
    });
    if (t.mistakes.length) h += `<h4>Common mistakes</h4><div class="stack">${t.mistakes.map(([w, r, why]) => `<div class="mistake"><span><span class="wrong">${esc(w)}</span> → <span class="right">${esc(r)}</span></span><span class="small darija">${esc(why)}</span></div>`).join("")}</div>`;
    return h;
  }
  const wordCard = (w, owned) => `<div class="word"><div class="w"><span>${esc(w.word)} <span class="pos">${esc(w.pos)}</span></span><span class="row">${say(w.word)}</span></div>
    ${showAr() ? `<div class="darija">${esc(w.darija)}</div>` : ""}<div class="def">${esc(w.definition)}</div><div class="exs">${esc(w.example)} ${say(w.example, true)}</div>
    ${w.synonyms ? `<div class="small faint">Synonyms: ${esc(w.synonyms)}</div>` : ""}${owned ? "" : `<button class="btn sm ghost" data-add-words="${w.key}" style="justify-self:start;margin-top:6px">Add to deck</button>`}</div>`;
  const startBtn = (kind, label, opts = {}) => `<button class="btn ${opts.primary ? "primary" : ""} ${opts.cls || ""}" data-start="${kind}" ${opts.ref ? `data-ref="${opts.ref}"` : ""} ${opts.level ? `data-level="${opts.level}"` : ""}>${label}</button>`;

  // ------------------------------------------------------------------ welcome
  V.welcome = () => `<div class="auth"><div class="auth-art">
      <div class="brand">${window.BRANDMARK}<span>HIND ENGLISH AI<small>Personal English teacher</small></span></div>
      <div><h1>From your first word to a real B2.</h1><p class="ar-line">نتعلمو الإنجليزية خطوة بخطوة، بالدارجة، حتى توصلي ل B2 بصح.</p></div>
      <p class="small muted">Your progress is saved on this phone. Make a backup from Settings from time to time.</p></div>
    <div class="auth-form"><form id="welcome-form" style="max-width:380px;width:100%">
      <h2>Welcome</h2><p class="muted">What should the teacher call you?</p>
      <div class="field"><label for="wname">Your name</label><input id="wname" type="text" autocomplete="given-name" required maxlength="40" value="Hind"></div>
      <button class="btn primary lg" style="width:100%">Start learning</button>
      <p class="small muted" style="margin-top:16px">Moving from another phone? <a href="#" data-import-start>Restore a backup</a><input type="file" id="welcome-import" accept=".json,application/json" hidden></p>
    </form></div></div>`;
  function V(){}

  // ------------------------------------------------------------------ dashboard
  V.dashboard = () => {
    const d = E.dashboard(), lv = d.level, u = E.S.user;
    let cta;
    if (!lv.placement) cta = `<a class="btn-banner" href="#/placement">Take the placement test ${icon("chevron")}</a><button class="btn-banner ghost" data-skip-placement>I'm a complete beginner</button>`;
    else if (d.next) cta = `<a class="btn-banner" href="#/lesson/${d.next.id}">Continue Learning ${icon("chevron")}</a>`;
    else cta = `<a class="btn-banner" href="#/tests">Take the ${lv.code} exam ${icon("chevron")}</a>`;
    const statusCell = it => it.status === "completed" ? `<span class="status ok">${icon("check")}Completed</span>`
      : it.status === "current" ? `<a class="btn primary sm" href="#/lesson/${it.lesson.id}">Continue</a>`
      : it.status === "locked" ? `<span class="status muted">${icon("lock")}</span>` : `<a class="status muted" href="#/lesson/${it.lesson.id}">Up next</a>`;
    const node = it => it.status === "completed" ? icon("check") : it.status === "locked" ? icon("lock") : it.status === "current" ? icon("lessons") : "";
    return `<div class="dash">
    <div class="dash-row row-hero">
      <section class="banner"><div class="banner-art">${skyline("hero")}</div>
        <h1>Welcome back, ${esc(u.name)}!</h1><p>Let's continue your English journey towards B2.</p><div class="cta">${cta}</div></section>
      <section class="card overall"><div class="card-head" style="margin:0 0 6px;grid-column:1/-1"><h2>Overall Progress</h2></div>
        <div class="ring"><svg viewBox="0 0 120 120"><defs><linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2F7BFF"/><stop offset="1" stop-color="#22D3EE"/></linearGradient></defs>
          <circle class="track" cx="60" cy="60" r="50" fill="none" stroke-width="11"/><circle class="arc" cx="60" cy="60" r="50" fill="none" stroke-width="11" stroke-linecap="round" stroke-dasharray="314.16" stroke-dashoffset="314.16" data-ring="${d.b2}"/></svg>
          <div class="val"><span data-count="${d.b2}" data-suffix="%">${d.b2}%</span><small>to B2</small></div></div>
        <div class="side"><strong>${icon("signal")}Studying ${lv.code}</strong><p>${d.done} of ${d.total} ${lv.code} lessons done. An estimate: only exams certify a level.</p>
          <svg class="spark" id="spark" viewBox="0 0 200 54"></svg><p style="margin:2px 0 0">Average score, last 8 weeks</p></div></section>
    </div>
    <div class="dash-row row-stats">
      <a class="card stat-card level" href="#/lessons"><span class="t">Current Level</span><span class="big">${lv.code}</span><span class="s">${lv.name}</span><span class="s" style="font-size:12px">${lv.certified ? "Certified: " + lv.certified : "Not certified yet"}</span><span class="corner">${lvlBars(lv.index)}</span></a>
      <div class="card stat-card streak"><span class="t"><span style="color:var(--orange)">${icon("flame")}</span>Learning Streak</span><span class="big"><span data-count="${d.streak}">${d.streak}</span><small>day${d.streak === 1 ? "" : "s"}</small></span>
        ${d.streak && d.todayXP ? '<span class="s good">Keep going!</span>' : d.streak ? '<span class="s">Practise today to keep it</span>' : '<span class="s">Do any activity today to start one</span>'}</div>
      <a class="card stat-card vocab" href="#/vocab"><span class="t"><span style="color:var(--teal)">${icon("vocab")}</span>Vocabulary Learned</span><span class="big"><span data-count="${d.vocab.learned}">${d.vocab.learned}</span>${d.vocab.newThisWeek ? `<span class="trend">${icon("trending")}+${d.vocab.newThisWeek}</span>` : ""}</span><span class="s">words, ${d.vocab.mastered} mastered</span></a>
      <a class="card stat-card grammar" href="#/grammar"><span class="t"><span style="color:#B79BFF">${icon("grammar")}</span>Grammar Mastery</span>
        ${d.grammar.avg !== null ? `<span class="big"><span data-count="${d.grammar.avg}" data-suffix="%">${d.grammar.avg}%</span></span><span class="s">${d.grammar.topics} of ${d.grammar.total} topics practised</span><div class="meter"><span class="fill-purple" data-fill="${d.grammar.avg}"></span></div>` : '<span class="big">&ndash;</span><span class="s">Do a grammar exercise to measure it</span>'}</a>
      <a class="card stat-card speak" href="#/speaking"><span class="t"><span style="color:var(--cyan)">${icon("mic")}</span>Speaking Score</span>
        ${d.speaking !== null ? `<span class="big"><span data-count="${d.speaking}" data-suffix="%">${d.speaking}%</span></span><span class="s">From your recorded answers</span><div class="meter"><span class="fill-blue" data-fill="${d.speaking}"></span></div>` : '<span class="big">&ndash;</span><span class="s">Record an answer to measure it</span>'}</a>
    </div>
    <div class="dash-row row-main">
      <section class="card"><div class="card-head"><span class="ico blue">${icon("calendar")}</span><h2>Weekly Progress</h2>
        <select class="week-select right" id="week-select" aria-label="Choose the week"><option value="this">This Week</option><option value="last">Last Week</option></select></div>
        <div class="week-chart" id="week-chart"></div><div class="week-summary" id="week-summary"></div><p class="card-note">Each bar is your average score in the exercises you did that day.</p></section>
      <section class="card"><div class="card-head"><span class="ico gold">${icon("lessons")}</span><h2>Your Learning Path</h2><a class="link-more right" href="#/lessons">All lessons ${icon("chevron")}</a></div>
        ${d.path.length ? `<ol class="path">${d.path.map(it => `<li class="${it.status}"><span class="node">${node(it)}</span><span class="info"><strong>${it.lesson.level} Lesson ${it.lesson.order}</strong><span>${esc(it.lesson.title)}${it.reason ? ". " + it.reason : ""}</span></span>${statusCell(it)}</li>`).join("")}</ol>`
          : `<div class="empty-mini">You completed every lesson. Pass the exam to open the next level.<a class="btn primary sm" href="#/tests">Go to the exam</a></div>`}</section>
      <section class="card"><div class="card-head"><span class="ico red">${icon("target")}</span><h2>Your Weaknesses</h2><a class="link-more right" href="#/progress">View details ${icon("chevron")}</a></div>
        ${d.weak.length ? `<div class="weak-list">${d.weak.map(w => `<div class="weak-row"><a href="${w.url}"><div class="top"><span>${esc(w.label)}</span><em>${w.value}%</em></div><div class="meter"><span class="${w.value < 50 ? "fill-red" : w.value < 65 ? "fill-orange" : "fill-blue"}" data-fill="${w.value}"></span><i></i></div></a></div>`).join("")}</div><p class="card-note">Lowest scores from your quizzes and exercises. The marker shows the 75% goal. Tap a row to practise it.</p>`
          : d.anyScores ? '<div class="empty-mini">Every measured skill is at 75% or more. Keep your daily routine.</div>'
          : `<div class="empty-mini">No results yet. Take a short quiz so the app can find your weak points.${startBtn("daily", "Take the daily quiz", { cls: "sm" })}</div>`}</section>
    </div>
    <div class="dash-row row-bottom">
      <section class="card"><div class="card-head"><span class="ico purple">${icon("playc")}</span><h2>Next Lesson</h2></div>
        ${d.next ? `<div class="next"><div class="thumb">${skyline("th", true)}<span class="lvl-tag">${d.next.level}</span></div><div><h3>${esc(d.next.title)}</h3><p>${d.next.grammar_id ? "Grammar, words about " : "Words about "}${esc((d.next.vocab_title || "").toLowerCase())}, listening and speaking. About 25 minutes.</p><a class="btn primary" href="#/lesson/${d.next.id}">Start Lesson</a></div></div>`
          : `<div class="empty-mini">No lesson left at ${lv.code}. The end-of-level exam is your next step.<a class="btn primary sm" href="#/tests">Open exams</a></div>`}</section>
      <section class="card"><div class="card-head"><span class="ico gold">${icon("trophy")}</span><h2>Estimated Progress to B2</h2></div>
        <div class="b2"><div>${d.pace.weeks ? `<div class="num"><span data-count="${d.pace.weeks}">${d.pace.weeks}</span><small>weeks</small></div><p class="note">At your pace (${d.pace.perWeek} lessons a week) for the ${d.pace.remaining} lessons left. The exams still decide.</p>`
          : `<div class="num"><span data-count="${d.b2}" data-suffix="%">${d.b2}%</span></div><p class="note">${d.pace.remaining} lessons left up to B2. Complete lessons to see a time estimate.</p>`}</div>
          <div class="mountain">${mountain(d.b2)}</div><div class="bar"><span data-fill="${d.b2}"></span></div><div class="scale"><span>A0</span><span>A1</span><span>A2</span><span>B1</span><b>B2</b></div></div></section>
      <section class="card"><div class="card-head"><span class="ico gold">${icon("zap")}</span><h2>Quick Actions</h2></div>
        <div class="qa-grid"><button class="qa purple" data-start="daily"><span class="qi">${icon("quiz")}</span>Take a Quiz</button>
          <a class="qa green" href="#/speaking"><span class="qi">${icon("mic")}</span>Practice Speaking</a>
          <a class="qa orange" href="#/vocab/review"><span class="qi">${icon("vocab")}</span>Review Vocabulary${d.vocab.due ? `<span class="badge-n">${d.vocab.due}</span>` : ""}</a>
          <a class="qa blue" href="#/tutor/grammar"><span class="qi">${icon("grammar")}</span>Grammar Practice</a></div>
        <p class="qa-help">Quiz: 8 questions on your due words and weakest grammar, about 5 minutes.</p></section>
    </div></div>`;
  };
  V.dashboardData = () => { const d = E.dashboard(); return { this: d.weeks.this, last: d.weeks.last, trend: d.trend }; };

  // ------------------------------------------------------------------ placement / lessons / lesson
  V.placement = () => {
    const last = E.S.results.filter(r => r.kind === "placement").pop();
    return `${pageHead("Placement test", "Thirty questions, from absolute beginner to upper-intermediate. Leave a question empty when it's too hard: wrong guesses make the result less accurate.")}
    <div class="panel stack"><div class="darija">هاد الاختبار كيعاونا نعرفو منين نبداو. ماشي امتحان ديال النجاح ولا الرسوب. إلا ما عرفتيش شي سؤال، خليه خاوي وكملي.</div>
      <ul><li>Grammar and vocabulary for each level, A0 to B2.</li><li>One listening question per level. Turn on your sound.</li><li>The result sets the level you study. It does not certify a level: only end-of-level exams do.</li></ul>
      ${last ? `<p class="callout info">Last placement: ${new Date(last.t).toLocaleDateString()}, score ${Math.round(last.score)}%. Taking it again will change your study level.</p>` : ""}
      <div class="row">${startBtn("placement", "Start the placement test", { primary: true, cls: "lg" })}${!E.S.user.placementDone ? '<button class="btn ghost" data-skip-placement>I am a complete beginner: start at A0</button>' : ""}</div></div>`;
  };
  V.lessons = (lvl) => {
    const u = E.S.user; lvl = E.LEVELS.includes(lvl) ? lvl : u.level; const open = E.unlocked(lvl), info = E.C.levelInfo[lvl], cert = E.certifiedLevels();
    const tabs = E.LEVELS.map(l => { const [d, t] = E.lessonCompletion(l); return `<a href="#/lessons/${l}" class="${l === lvl ? "active" : ""} ${E.unlocked(l) ? "" : "locked"}"><strong>${l}</strong><span>${cert.includes(l) ? "Certified" : E.unlocked(l) ? `${d} / ${t} lessons` : "Locked"}</span></a>`; }).join("");
    const mods = E.C.modules.filter(m => m.level === lvl).map(m => `<section class="module"><div class="module-head"><h2>${esc(m.title)}</h2><span class="small muted">${m.lessons.length} lessons</span></div><div class="lessons">
      ${m.lessons.map(id => { const l = E.L[id], p = E.S.lessons[id], done = p && p.status === "completed";
        return `<a class="lesson-row ${done ? "done" : ""} ${open ? "" : "locked"}" href="#/lesson/${id}"><span class="idx">${done ? icon("check") : !open ? icon("lock") : l.order}</span><span><span class="t">${esc(l.title)}</span><br><span class="m">${l.vocab_title ? "Words: " + esc(l.vocab_title) : ""}${l.scenario_id ? ", with a speaking scenario" : ""}</span></span><span class="small muted">${p ? "Best " + p.best + "%" : ""}</span></a>`; }).join("")}</div></section>`).join("");
    return `${pageHead("My Lessons", "Five CEFR levels. A new level opens only after you pass the exam of the level before, or after the placement test puts you there.")}
      <nav class="level-tabs">${tabs}</nav>
      <section class="panel" style="margin-bottom:32px"><div class="grid g-2"><div><h2>${lvl}: ${info.name}</h2>${showAr() ? `<p class="darija">${esc(info.darija)}</p>` : ""}</div>
        <div><h4 class="muted" style="font-weight:500">At the end of this level you can</h4><ul style="margin:0;padding-left:18px">${info.can_do.map(c => `<li>${esc(c)}</li>`).join("")}</ul></div></div>
        ${open ? "" : `<p class="callout warn" style="margin-top:16px">This level is locked. Pass the ${u.level} end-of-level exam to open it.</p>`}</section>${mods}`;
  };
  V.lesson = id => {
    const l = E.L[id]; if (!l) return V.notFound();
    if (!E.unlocked(l.level)) return `${pageHead(l.title)}<p class="callout warn">${l.level} is locked. Pass the ${E.S.user.level} end-of-level exam (or the placement test) to open it.</p><a class="btn" href="#/lessons/${l.level}">Back to lessons</a>`;
    const g = E.G[l.grammar_id], words = l.vocab_topic ? E.C.vocab.filter(w => w.topic === l.vocab_topic) : [], r = E.READ[l.reading_id], li = E.LISTEN[l.listening_id], sc = E.SCEN[l.scenario_id];
    const p = E.S.lessons[id], lvlL = E.C.lessons.filter(x => x.level === l.level), i = lvlL.indexOf(l), prev = lvlL[i - 1], next = lvlL[i + 1];
    const missing = words.filter(w => !E.S.words[w.key]).map(w => w.key);
    return `<div class="page-head">${lvlTag(l.level)}<h1 style="margin-top:10px">${esc(l.title)}</h1><p>${p && p.status === "completed" ? `Completed, best score ${p.best}%.` : "Work through each section, then take the quiz. You need 70% to complete the lesson."}</p></div>
    ${g ? `<section class="section"><h2>Explanation <span class="step">${esc(g.title)}</span></h2>${grammarBody(g)}</section>
      <section class="section"><h2>Examples and mistakes</h2>${examples(g)}<h4 style="margin-top:24px">Check yourself</h4><div class="stack">${g.exercises.slice(0, 2).map(exercise).join("")}</div></section>` : ""}
    ${words.length ? `<section class="section"><h2>Vocabulary <span class="step">${esc(l.vocab_title)}</span></h2><div class="row between" style="margin-bottom:16px"><p class="muted" style="margin:0">Listen to each word, then add them to your review deck.</p>
      ${missing.length ? `<button class="btn" data-add-words="${missing.join(",")}">Add ${missing.length} words to my deck</button>` : '<span class="badge sage">All in your deck</span>'}</div><div class="words">${words.map(w => wordCard(w, true)).join("")}</div></section>` : ""}
    <section class="section"><h2>Listening</h2>${li ? (li.dictation ? dictation(li.text) : mcInline(li.question, li.options, li.answer, `Audio: “${li.text}”`, "listening", li.text)) : ""}
      ${l.repeat_sentences.length ? `<div style="margin-top:16px">${dictation(l.repeat_sentences[l.repeat_sentences.length - 1], "Dictation: write the sentence you hear.")}</div>` : ""}</section>
    <section class="section"><h2>Speaking</h2><p class="muted">Listen, then press Record and say the sentence. The score shows how many words were understood: it measures how clear you are, not each sound.</p>
      <div class="stack">${l.repeat_sentences.map(s => speakBox(s)).join("")}<h4 style="margin-top:24px">Answer freely</h4>${freeSpeak(l.speaking_prompt)}</div>
      ${sc ? `<div class="callout info" style="margin-top:16px"><strong>Real-life practice: ${esc(sc.title)}</strong><p class="small" style="margin:4px 0 8px">${esc(sc.description)}</p><a class="btn sm" href="#/conversation/${sc.id}">Start the conversation</a></div>` : ""}</section>
    ${r ? `<section class="section"><h2>Reading <span class="step">${esc(r.title)}</span></h2><div class="passage">${esc(r.text)} ${say(r.text)}</div><div class="stack" style="margin-top:16px">${r.questions.map(([q, o, a]) => mcInline(q, o, a, "Answer: " + o[a], "reading")).join("")}</div></section>` : ""}
    <section class="section"><h2>Writing</h2><div class="write-box" data-level="${l.level}"><p><strong>${esc(l.writing_prompt)}</strong></p><form><textarea rows="6" placeholder="Write your answer in English"></textarea>
      <div class="row between" style="margin-top:8px"><span class="help count">0 words</span><button class="btn primary" type="submit">Check my writing</button></div></form><div class="result" aria-live="polite"></div></div></section>
    <section class="section"><h2>Lesson quiz</h2><p class="muted">${g ? g.exercises.length + " grammar questions, " : ""}vocabulary, listening and dictation. You need 70% to complete the lesson.</p>
      ${startBtn("lesson", p && p.status === "completed" ? "Retake the quiz" : "Start the quiz", { primary: true, cls: "lg", ref: id })}
      <div class="row between" style="margin-top:32px">${prev ? `<a class="btn ghost" href="#/lesson/${prev.id}">Previous</a>` : "<span></span>"}${next ? `<a class="btn ghost" href="#/lesson/${next.id}">Next: ${esc(next.title)}</a>` : ""}</div></section>`;
  };

  // ------------------------------------------------------------------ quiz & result
  V.quiz = sid => {
    const s = E.S.sessions[sid]; if (!s) return `${pageHead("Quiz not found", "This quiz was already submitted or replaced by a newer one.")}<a class="btn" href="#/tests">Tests and exams</a>`;
    return `<div class="quiz-wrap" id="quiz" data-session="${sid}"><div class="row between"><h1 style="margin:0;font-size:1.5rem">${E.KIND[s.kind]}${s.level ? " " + lvlTag(s.level) : ""}</h1><span class="small muted">${s.qs.length} questions</span></div>
      ${s.kind === "level" || s.kind === "mock" ? `<p class="callout info" style="margin-top:16px">Six skills. You need ${E.RULES.PASS_OVERALL}% overall and ${E.RULES.PASS_PER_SKILL}% in each skill${s.kind === "mock" ? " (mock: practice only, it does not certify)" : ""}.</p>` : ""}
      <div class="quiz-progress"><span style="width:0"></span></div><div class="panel q-card"><div class="q-meta"></div><div class="q-body"></div>
      <div class="q-nav"><button class="btn ghost prev" type="button">Previous</button><button class="btn primary next" type="button">Next question</button></div></div></div>`;
  };
  V.result = id => {
    const r = E.S.results.find(x => x.id === id); if (!r) return V.notFound();
    const l = E.L[r.ref];
    return `<section class="panel result-hero"><div class="big-score">${Math.round(r.score)}%</div><div>
      ${r.kind === "placement" ? `<span class="badge accent verdict">Study level set to ${E.S.user.level}</span>` : r.passed ? `<span class="badge sage verdict">${["level", "lesson"].includes(r.kind) ? "Passed" : "Good result"}</span>` : `<span class="badge danger verdict">${["level", "lesson"].includes(r.kind) ? "Not passed yet" : "Keep practising"}</span>`}
      <h1 style="font-size:1.4rem;margin:4px 0">${E.KIND[r.kind]}${r.level ? " " + lvlTag(r.level) : ""}</h1><p class="muted" style="margin:0">${esc(r.message)}</p></div></section>
    <section class="panel"><h3>Skill by skill</h3><div class="skills">${r.fb.map(s => `<div class="skill-row"><span>${s.skill}</span><div class="bar"><span class="${s.score < 60 ? "low" : s.score < 75 ? "mid" : "high"}" style="width:${s.score}%"></span><i></i></div><span class="num">${Math.round(s.score)}%</span></div>`).join("")}</div>
      <h4 style="margin-top:24px">What to do next</h4><ul class="list-plain">${r.fb.filter(s => s.status !== "good").map(s => `<li><strong>${s.skill}</strong> <span class="badge ${s.status === "needs work" ? "danger" : "saffron"}">${s.status}</span><br><span class="small muted">${esc(s.tip)}</span></li>`).join("") || '<li class="small muted">All skills are at a good level for this test.</li>'}</ul></section>
    <section class="panel"><div class="panel-head"><h3>Question review</h3><button class="btn sm ghost" type="button" data-toggle="#review">Show answers</button></div><div id="review" hidden><ul class="list-plain">
      ${r.review.map((q, i) => `<li><div class="row between"><strong class="small">${i + 1}. ${esc(q.prompt)}</strong><span class="badge ${q.correct ? "sage" : "danger"}">${q.score}%</span></div>
        ${q.given !== undefined && q.given !== "" ? `<div class="small">Your answer: ${esc(q.given)}</div>` : '<div class="small">Your answer: (no answer)</div>'}
        ${q.answer && !q.correct ? `<div class="small" style="color:var(--sage)">Correct: ${esc(q.answer)}</div>` : ""}${q.feedback ? `<div class="small muted">${esc(q.feedback)}</div>` : ""}</li>`).join("")}</ul></div></section>
    <div class="row" style="margin-top:24px">${l ? `<a class="btn ${r.passed ? "" : "primary"}" href="#/lesson/${l.id}">Back to the lesson</a>${r.passed ? '<a class="btn primary" href="#/dashboard">Continue</a>' : ""}` : r.kind === "placement" ? '<a class="btn primary" href="#/lessons">Open my lessons</a>' : '<a class="btn primary" href="#/dashboard">Back to the dashboard</a>'}<a class="btn ghost" href="#/tutor/revision">Revise my mistakes</a></div>`;
  };

  // ------------------------------------------------------------------ vocabulary
  V.vocab = () => {
    const st = E.vocabStats(), cards = Object.values(E.S.words).sort((a, b) => (b.introducedTs || 0) - (a.introducedTs || 0));
    const topics = Object.entries(E.C.vocabTopics).map(([id, t]) => { const ws = E.C.vocab.filter(w => w.topic === id); return `<li class="row between"><span>${lvlTag(t.level)} ${E.unlocked(t.level) ? `<a href="#/vocab/topic/${id}">${esc(t.title)}</a>` : `<span class="faint">${esc(t.title)}</span>`}</span><span class="small muted">${ws.filter(w => E.S.words[w.key]).length} / ${ws.length}</span></li>`; }).join("");
    return `<div class="hello"><div><h1 style="font-size:2rem">Vocabulary</h1><p>Spaced repetition: each word comes back just before you would forget it.</p></div><a class="btn primary lg" href="#/vocab/review">Review now${st.due ? ` (${st.due} due)` : ""}</a></div>
    <section class="stats-strip"><div class="stat"><span class="v">${st.total}</span><span class="k">In your deck</span></div><div class="stat"><span class="v">${st.learned}</span><span class="k">Reviewed</span></div><div class="stat"><span class="v">${st.mastered}</span><span class="k">Mastered</span></div><div class="stat"><span class="v">${st.forgotten.length}</span><span class="k">Often forgotten</span></div></section>
    <div class="grid g-main" style="margin-top:24px"><section class="panel"><div class="panel-head"><h3>My collection</h3><span class="small muted">${E.S.user.newWords} new words per day</span></div>
      ${cards.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Word</th><th>Meaning</th><th>Mastery</th><th></th></tr></thead><tbody>${cards.map(c => { const w = E.cardInfo(c);
        return `<tr><td><strong>${esc(w.word)}</strong> ${say(w.word)}</td><td>${showAr() && w.darija ? `<span class="darija-inline">${esc(w.darija)}</span>` : `<span class="muted">${esc(w.definition)}</span>`}</td><td>${w.mastery}%${w.lapses >= 2 ? ` <span class="badge saffron">forgotten ${w.lapses}x</span>` : ""}</td><td><button class="btn sm ghost danger" data-del-word="${esc(c.key)}">Remove</button></td></tr>`; }).join("")}</tbody></table></div>`
        : `<div class="empty"><h3>Your deck is empty</h3><p>Start a review: today's new words are added automatically.</p><a class="btn primary" href="#/vocab/review">Start today's review</a></div>`}</section>
      <div class="stack"><section class="panel"><h3>Add your own word</h3><form id="custom-word" class="stack"><div><label for="cw">English word</label><input id="cw" name="word" type="text" required></div>
        <div><label for="cd">Darija translation</label><input id="cd" name="darija" type="text" dir="auto"></div><div><label for="cdef">Definition (optional)</label><input id="cdef" name="definition" type="text"></div>
        <button class="btn primary">${icon("plus")} Add to my deck</button></form></section><section class="panel"><h3>Topics</h3><ul class="list-plain">${topics}</ul></section></div></div>`;
  };
  V.vocabTopic = id => {
    const t = E.C.vocabTopics[id]; if (!t) return V.notFound(); const ws = E.C.vocab.filter(w => w.topic === id), miss = ws.filter(w => !E.S.words[w.key]).map(w => w.key);
    return `<div class="hello"><div>${lvlTag(t.level)}<h1 style="font-size:2rem;margin-top:8px">${esc(t.title)}</h1><p>${ws.length} words with pronunciation, Darija and examples.</p></div>
      ${miss.length ? `<button class="btn primary lg" data-add-words="${miss.join(",")}">Add ${miss.length} words to my deck</button>` : '<span class="badge sage">All in your deck</span>'}</div><div class="words">${ws.map(w => wordCard(w, !!E.S.words[w.key])).join("")}</div>`;
  };
  V.vocabReview = () => `<div class="flash-stage"><div class="row between" style="margin-bottom:16px"><h1 style="margin:0;font-size:1.5rem">Daily review</h1>
      <label class="row small" style="margin:0;gap:8px">Show <select id="direction" style="width:auto"><option value="en">English first</option><option value="ar">Darija first</option></select></label></div>
    <div id="review"><p class="small muted counter">Loading…</p><div class="fcard" tabindex="0" role="button" aria-label="Flashcard. Tap to reveal."><div class="fface front"></div><div class="fface back"></div></div>
      <div class="grades" hidden><button class="btn again" data-grade="0">Again<small>Forgot</small></button><button class="btn" data-grade="1">Hard<small>With effort</small></button><button class="btn" data-grade="2">Good<small>Remembered</small></button><button class="btn easy" data-grade="3">Easy<small>Instant</small></button></div>
      <p class="small faint" style="margin-top:16px">Be honest: choosing Again for a word you forgot is what makes it come back more often.</p></div>
    <div id="review-done" class="panel empty" hidden><h3>Review complete</h3><p>You reviewed <span class="n">0</span> card(s).</p><div class="row" style="justify-content:center"><a class="btn primary" href="#/dashboard">Back to the dashboard</a><a class="btn" href="#/tutor/vocabulary">Practise words with the teacher</a></div></div></div>`;

  // ------------------------------------------------------------------ grammar
  V.grammar = () => {
    const [gm, avg] = E.grammarOverview(), m = Object.fromEntries(gm.map(g => [g.id, g]));
    return `${pageHead("Grammar", `${E.C.grammar.length} topics, each with a Darija explanation, structure, examples, common mistakes and exercises.${avg !== null ? ` Your average mastery: ${Math.round(avg)}%.` : ""}`)}
    ${E.LEVELS.map(l => `<section class="module"><div class="module-head"><h2>${l}: ${E.C.levelInfo[l].name}</h2></div><div class="lessons">${E.C.grammar.filter(t => t.level === l).map((t, i) => { const g = m[t.id];
      return `<a class="lesson-row" href="#/grammar/${t.id}"><span class="idx">${i + 1}</span><span><span class="t">${esc(t.title)}</span><br><span class="m">${esc(t.summary.slice(0, 110))}</span></span><span>${g ? `<span class="badge ${g.mastery >= 75 ? "sage" : g.mastery >= 60 ? "saffron" : "danger"}">${Math.round(g.mastery)}%</span>` : '<span class="small faint">Not practised</span>'}</span></a>`; }).join("")}</div></section>`).join("")}`;
  };
  V.grammarTopic = id => {
    const t = E.G[id]; if (!t) return V.notFound(); const g = E.S.grammar[id];
    return `<div class="page-head">${lvlTag(t.level)}<h1 style="margin-top:10px">${esc(t.title)}</h1><p>${g ? `Mastery ${Math.round(g.mastery)}% after ${g.attempts} answers.` : "Not practised yet."}</p></div>
      <section class="section"><h2>1. The rule</h2>${grammarBody(t)}</section><section class="section"><h2>2. Examples and common mistakes</h2>${examples(t)}</section>
      <section class="section"><h2>3. Try it</h2><div class="stack">${t.exercises.map(exercise).join("")}</div></section>
      <section class="section"><h2>4. Graded practice</h2><p class="muted">A scored session: your mastery is updated and wrong answers go to your revision list.</p><div class="row">${startBtn("grammar", "Start graded practice", { primary: true, ref: id })}<a class="btn" href="#/tutor/grammar">Drill with the teacher</a></div></section>`;
  };

  // ------------------------------------------------------------------ tutor & conversation
  const chatUI = (mode, scenario, quick) => `<section class="chat" id="chat" data-mode="${mode}" data-scenario="${scenario || ""}">
    <div class="chat-head"><div><strong>${scenario ? esc(E.SCEN[scenario].title) : E.MODES[mode][0] + " mode"}</strong> <span class="small muted">Offline teacher</span></div>
      <div class="row"><label class="check small" style="margin:0"><input type="checkbox" id="auto-speak" ${scenario ? "checked" : ""}> Read aloud</label>${scenario ? '<label class="check small" style="margin:0"><input type="checkbox" id="hands-free"> Hands-free</label>' : ""}<button class="btn sm ghost reset" type="button">Clear</button></div></div>
    <div class="messages" aria-live="polite"></div>
    <div class="row" style="padding:0 12px 8px;gap:6px">${quick.map(([l, m]) => `<button class="btn sm ghost" type="button" data-quick="${esc(m)}">${l}</button>`).join("")}</div>
    <form class="composer"><textarea placeholder="Type or press the microphone" aria-label="Message" rows="1"></textarea><button class="btn icon mic" type="button" aria-label="Speak">${icon("mic")}</button><button class="btn icon primary" aria-label="Send">${icon("send")}</button></form></section>`;
  V.tutor = mode => {
    mode = E.MODES[mode] ? mode : "learn";
    const quick = mode === "learn" ? [["Present perfect", "present perfect"], ["since / for", "since or for"], ["Passive", "passive"], ["An exercise", "next"]] : [["Start", "start"]];
    return `<div class="chat-layout"><nav class="modes">${Object.entries(E.MODES).map(([k, [t, d]]) => `<a href="#/tutor/${k}" class="${k === mode ? "active" : ""}"><strong>${t}</strong><span>${d}</span></a>`).join("")}<a href="#/speaking"><strong>Conversation</strong><span>Role-play real situations by voice.</span></a></nav>${chatUI(mode, null, quick)}</div>`;
  };
  V.conversation = id => {
    const sc = E.SCEN[id]; if (!sc) return V.notFound();
    return `<div class="grid g-main"><div style="height:calc(100vh - 170px);min-height:520px;display:flex">${chatUI("conversation", id, [["Start", "start"], ["Repeat", "repeat"], ["Simplify", "simplify"]])}</div>
      <aside class="stack"><section class="panel"><h3>The situation</h3><p>${esc(sc.description)}</p>${showAr() ? `<p class="darija">${esc(sc.darija)}</p>` : ""}<p class="small muted">The teacher plays ${esc(sc.role)}.</p></section>
        <section class="panel"><h3>Useful phrases</h3><div class="phrases">${sc.phrases.map(([en, ar]) => `<div class="phrase">${say(en)}<div><div>${esc(en)}</div>${showAr() ? `<div class="small muted darija">${esc(ar)}</div>` : ""}</div></div>`).join("")}</div></section></aside></div>`;
  };

  // ------------------------------------------------------------------ speaking / listening / pronunciation
  V.speaking = () => {
    const sc = E.skillScores(), lvl = E.S.user.level, rep = E.C.listening.filter(x => x.level === lvl).slice(0, 3).map(x => x.text);
    return `${pageHead("Speaking", `Talk with the teacher in real situations, train difficult sounds, or answer quick questions out loud.${sc.speaking !== null ? ` Your speaking score: <strong>${Math.round(sc.speaking)}%</strong>.` : ""}`)}
    ${E.canListen ? "" : '<p class="callout warn" style="margin-bottom:20px">Speech recognition is not available here. You can still listen and type your answers. On iPhone, try opening the app in Safari (not from the home screen icon) to use the microphone.</p>'}
    <section class="panel" style="margin-bottom:24px"><div class="panel-head"><h2 style="font-size:1.15rem">Quick practice at ${lvl}</h2></div><div class="grid g-2">
      <div class="stack"><h4 class="muted" style="font-weight:600">Repeat after the teacher</h4>${rep.map(s => speakBox(s)).join("")}</div>
      <div class="stack"><h4 class="muted" style="font-weight:600">Answer the question</h4>${E.C.speakingPrompts[lvl].map(freeSpeak).join("")}</div></div></section>
    <section class="module"><div class="module-head"><h2>Conversations with the teacher</h2></div><div class="scenario-list">${E.C.scenarios.map(s => `<a class="scenario" href="#/conversation/${s.id}"><span class="row between"><h3>${esc(s.title)}</h3>${lvlTag(s.level)}</span><p>${esc(s.description)}</p>${E.unlocked(s.level) ? "" : '<p class="small" style="color:var(--saffron)">Above your current level</p>'}</a>`).join("")}</div></section>
    <section class="module"><div class="module-head"><h2>Pronunciation training</h2></div><p class="small muted">Scores show how many words the recogniser understood. That's a measure of clarity, not a sound-by-sound analysis.</p>
      <div class="scenario-list" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">${E.C.pronunciation.map(p => `<a class="scenario" href="#/pron/${p.id}"><span class="small muted">${p.category}</span><h3>${esc(p.title)}</h3><p>${p.items.length} items</p></a>`).join("")}</div></section>`;
  };
  V.pron = id => {
    const p = E.PRON[id]; if (!p) return V.notFound();
    return `${pageHead(esc(p.title), "Listen at normal speed, then slowly. Record yourself and repeat each item until you reach at least 80%.")}
      <section class="panel" style="margin-bottom:24px"><h3>How to make this sound</h3><p class="darija" style="margin:0">${esc(p.darija)}</p></section><div class="stack">${p.items.map(t => speakBox(t, "pronunciation", id)).join("")}</div>`;
  };
  V.listening = () => {
    const sc = E.skillScores().listening, levels = E.LEVELS.filter(E.unlocked);
    return `${pageHead("Listening", `Play each recording, at normal speed first, then slowly. Every answer updates your listening score${sc !== null ? ` (now <strong>${Math.round(sc)}%</strong>)` : ""}.`)}
    ${levels.map(l => `<section class="module"><div class="module-head"><h2>${l}: ${E.C.levelInfo[l].name}</h2></div><div class="stack">${E.C.listening.filter(x => x.level === l).map(it => it.dictation ? dictation(it.text, "Dictation: write exactly what you hear.") : mcInline(it.question, it.options, it.answer, `Audio: “${it.text}”`, "listening", it.text)).join("")}</div></section>`).join("")}
    <section class="module"><div class="module-head"><h2>Listen to the reading texts</h2></div><div class="stack">${E.C.readings.filter(r => levels.includes(r.level)).map(r => `<details class="sub"><summary class="row between" style="cursor:pointer"><span>${lvlTag(r.level)} <strong>${esc(r.title)}</strong></span><span class="row">${say(r.text)}${say(r.text, true)}</span></summary><p style="margin-top:12px">${esc(r.text)}</p></details>`).join("")}</div></section>`;
  };

  // ------------------------------------------------------------------ tests / progress / settings / search
  V.tests = () => {
    const u = E.S.user, rd = E.readiness(u.level), res = E.S.results.filter(r => r.kind !== "lesson").slice(-20).reverse();
    return `${pageHead("Tests & Exams", "Short quizzes keep your skills measured. A level is certified only by its end-of-level exam, never by finishing lessons.")}
    <section class="panel" style="margin-bottom:24px"><div class="grid g-2"><div>${lvlTag(u.level)}<h2 style="margin-top:10px">End-of-level exam</h2>
      <p class="muted">Grammar, vocabulary, a reading text, listening, one writing task and three speaking tasks. Pass mark: ${E.RULES.PASS_OVERALL}% overall and ${E.RULES.PASS_PER_SKILL}% in each of the six skills. Passing certifies ${u.level} and opens the next level.</p>${startBtn("level", `Start the ${u.level} exam`, { primary: true })}</div>
      <div class="sub"><h4>Are you ready?</h4><ul class="list-plain small"><li>Lessons completed: <strong>${rd.done} / ${rd.total}</strong> ${rd.ratio < .8 ? '<span class="badge saffron">80% recommended</span>' : '<span class="badge sage">ready</span>'}</li>
        <li>Skills below 60%: ${rd.weak.length ? "<strong>" + rd.weak.join(", ") + "</strong>" : "none"}</li><li>Not measured yet: ${rd.missing.join(", ") || "none"}</li></ul></div></div></section>
    <div class="grid g-3"><section class="panel"><h3>Daily quiz</h3><p class="muted small">8 questions, about 5 minutes.</p>${startBtn("daily", "Start daily quiz")}</section>
      <section class="panel"><h3>Weekly assessment</h3><p class="muted small">About 17 questions with reading, listening and writing.</p>${startBtn("weekly", "Start weekly")}</section>
      <section class="panel"><h3>Monthly assessment</h3><p class="muted small">About 25 questions, including speaking.</p>${startBtn("monthly", "Start monthly")}</section></div>
    <div class="grid g-2" style="margin-top:24px"><section class="panel"><h3>Mock CEFR assessment</h3><p class="muted small">The full exam format for practice. It never certifies.</p><div class="row">${E.LEVELS.filter(E.unlocked).map(l => startBtn("mock", "Mock " + l, { level: l })).join("")}</div></section>
      <section class="panel"><h3>Placement test</h3><p class="muted small">Retake it to reset your study level. It does not certify any level.</p><a class="btn" href="#/placement">Open the placement test</a></section></div>
    <section class="panel" style="margin-top:24px"><h3>History</h3>${res.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Date</th><th>Test</th><th>Score</th><th>Result</th></tr></thead><tbody>${res.map(r => `<tr><td>${new Date(r.t).toLocaleDateString()}</td><td><a href="#/result/${r.id}">${E.KIND[r.kind]}</a> ${r.level || ""}</td><td><strong>${Math.round(r.score)}%</strong></td><td>${r.kind === "level" ? (r.passed ? '<span class="badge sage">Certified</span>' : '<span class="badge danger">Not passed</span>') : ""}</td></tr>`).join("")}</tbody></table></div>` : '<p class="muted small">No tests taken yet.</p>'}</section>`;
  };
  V.progress = () => {
    const sc = E.skillScores(), weak = E.weaknessList(), plan = E.weeklyPlan(), [gm] = E.grammarOverview(), rec = E.recurringMistakes(1).slice(0, 8);
    const todayName = new Date().toLocaleDateString("en-US", { weekday: "long" });
    return `${pageHead("Progress", "Eight skills tracked separately, your weak points and a plan for the next seven days.")}
    <section class="panel"><h3>Skills now</h3><div class="skills">${Object.entries(E.SKILL_LABELS).map(([k, lab]) => { const s = sc[k]; return `<div class="skill-row"><span>${lab}</span><div class="bar"><span class="${s !== null && s < 60 ? "low" : s !== null && s < 75 ? "mid" : "high"}" style="width:${s || 0}%"></span><i></i></div><span class="num ${s === null ? "na" : ""}">${s === null ? "n/a" : Math.round(s) + "%"}</span></div>`; }).join("")}</div></section>
    <section class="panel"><div class="panel-head"><h3>Your plan for the next 7 days</h3></div><div class="plan">${plan.map(d => `<div class="plan-day ${d.day === todayName ? "today" : ""}"><h4>${d.day.slice(0, 3)} <span class="faint">${d.total} min</span></h4>${d.tasks.map(t => `<a href="${t.url}">${esc(t.title)}</a>`).join("")}</div>`).join("")}</div></section>
    <div class="grid g-2"><section class="panel"><h3>Weak points</h3>${weak.length ? `<ul class="list-plain">${weak.slice(0, 8).map(w => `<li class="weak-item"><strong>${esc(w.title)}</strong><span>${esc(w.detail)}</span></li>`).join("")}</ul>` : '<p class="muted small">No weak points detected.</p>'}</section>
      <section class="panel"><h3>Repeated mistakes</h3>${rec.length ? `<ul class="list-plain">${rec.map(m => `<li><div class="row between"><strong class="small">${esc(m.label)}</strong><span class="badge danger">${m.count}x</span></div><span class="small muted">“${esc((m.example.original || "").slice(0, 70))}” → “${esc((m.example.corrected || "").slice(0, 70))}”</span></li>`).join("")}</ul><a class="btn sm" href="#/tutor/revision">Fix them in revision mode</a>` : '<p class="muted small">No open mistakes.</p>'}</section></div>
    <div class="grid g-2" style="margin-top:24px"><section class="panel"><h3>Grammar mastery by topic</h3>${gm.length ? `<div class="skills">${gm.sort((a, b) => a.mastery - b.mastery).slice(0, 12).map(g => `<div class="skill-row"><a href="#/grammar/${g.id}">${esc(g.title.slice(0, 24))}</a><div class="bar"><span class="${g.mastery < 60 ? "low" : g.mastery < 75 ? "mid" : "high"}" style="width:${g.mastery}%"></span><i></i></div><span class="num">${Math.round(g.mastery)}%</span></div>`).join("")}</div>` : '<p class="muted small">Practise grammar to see mastery per topic.</p>'}</section>
      <section class="panel"><h3>Activity, last 30 days</h3><div class="chart" id="xp30"></div></section></div>`;
  };
  V.settings = () => {
    const u = E.S.user;
    return `${pageHead("Settings")}<form class="panel" id="settings-form"><h3>Learning preferences</h3><div class="grid g-2" style="gap:16px">
      <div class="field"><label for="s-name">Name</label><input id="s-name" name="name" type="text" value="${esc(u.name)}" maxlength="40"></div>
      <div class="field"><label for="s-goal">Daily goal (XP)</label><input id="s-goal" name="dailyGoal" type="number" min="10" max="500" value="${u.dailyGoal}"><p class="help">60 XP is about 20 to 30 minutes.</p></div>
      <div class="field"><label for="s-nw">New words per day</label><input id="s-nw" name="newWords" type="number" min="0" max="30" value="${u.newWords}"></div>
      <div class="field"><label for="s-dar">Darija support</label><select id="s-dar" name="darija">${[["auto", "Automatic: less Darija as my level rises"], ["full", "Full Darija explanations"], ["balanced", "English first, with Darija"], ["minimal", "English only"]].map(([v, l]) => `<option value="${v}" ${u.darija === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div class="field"><label for="s-rate">Speech speed: <span id="rate-v">${u.rate}</span></label><input id="s-rate" name="rate" type="range" min="0.6" max="1.2" step="0.05" value="${u.rate}"></div>
      <div class="field"><label for="s-theme">Theme</label><select id="s-theme" name="theme"><option value="dark" ${u.theme === "dark" ? "selected" : ""}>Dark</option><option value="light" ${u.theme === "light" ? "selected" : ""}>Light</option></select></div></div>
      <button class="btn primary">Save settings</button></form>
    <section class="panel"><h3>Voice</h3><div class="field"><label for="voice">English voice</label><select id="voice"></select></div><div class="row"><button class="btn" type="button" id="test-voice">Play a test sentence</button><button class="btn" type="button" id="test-mic">Test the microphone</button><span class="small muted" id="mic-result"></span></div></section>
    <section class="panel"><h3>Backup and restore</h3><p class="small muted">Your progress is stored only on this phone. Download a backup regularly (save it in Files or iCloud Drive). Restoring replaces your current progress.</p>
      <div class="row"><button class="btn" type="button" id="export">Download backup</button><button class="btn" type="button" id="import-btn">Restore backup</button><input type="file" id="import-file" accept=".json,application/json" hidden></div></section>
    <section class="panel"><h3>About</h3><p class="small muted">HIND ENGLISH AI phone version. It works offline after the first visit. The teacher here is the free offline teacher: corrections, exercises and scripted conversations. The PC version has the same lessons and can connect an online AI.</p>
      <button class="btn danger" type="button" id="reset">Delete all my progress on this phone</button></section>`;
  };
  V.search = q => {
    q = (q || "").trim(); const low = q.toLowerCase(); let res = { l: [], g: [], w: [], s: [] };
    if (q.length >= 2) res = { l: E.C.lessons.filter(l => l.title.toLowerCase().includes(low)).slice(0, 12), g: E.C.grammar.filter(t => (t.title + t.summary).toLowerCase().includes(low)).slice(0, 12),
      w: E.C.vocab.filter(w => w.word.toLowerCase().includes(low) || w.darija.includes(q) || w.definition.toLowerCase().includes(low)).slice(0, 24), s: E.C.scenarios.filter(s => (s.title + s.description).toLowerCase().includes(low)).slice(0, 8) };
    const total = res.l.length + res.g.length + res.w.length + res.s.length;
    return `${pageHead(q ? `Results for “${esc(q)}”` : "Search", q.length < 2 ? "Type at least 2 letters." : total ? `${total} result(s).` : "Nothing found. Try “past”, “meeting” or “interview”.")}
      ${res.l.length ? `<section class="module"><div class="module-head"><h2>Lessons</h2></div><div class="lessons">${res.l.map(l => `<a class="lesson-row" href="#/lesson/${l.id}"><span class="idx">${l.level}</span><span><span class="t">${esc(l.title)}</span></span><span></span></a>`).join("")}</div></section>` : ""}
      ${res.g.length ? `<section class="module"><div class="module-head"><h2>Grammar</h2></div><div class="lessons">${res.g.map(t => `<a class="lesson-row" href="#/grammar/${t.id}"><span class="idx">${t.level}</span><span><span class="t">${esc(t.title)}</span></span><span></span></a>`).join("")}</div></section>` : ""}
      ${res.w.length ? `<section class="module"><div class="module-head"><h2>Words</h2></div><div class="words">${res.w.map(w => wordCard(w, !!E.S.words[w.key])).join("")}</div></section>` : ""}
      ${res.s.length ? `<section class="module"><div class="module-head"><h2>Speaking scenarios</h2></div><div class="scenario-list">${res.s.map(s => `<a class="scenario" href="#/conversation/${s.id}"><h3>${esc(s.title)}</h3><p>${esc(s.description)}</p></a>`).join("")}</div></section>` : ""}`;
  };
  V.notFound = () => `<div class="empty"><h3>Page not found</h3><a class="btn primary" href="#/dashboard">Go to the dashboard</a></div>`;

  window.VIEWS = V; window.H = { esc, icon, say };
})();
