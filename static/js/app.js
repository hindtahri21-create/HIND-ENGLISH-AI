/* Core helpers shared by every page. */
(function () {
  const csrf = () => (document.querySelector('meta[name="csrf-token"]') || {}).content || "";

  async function api(url, data, method) {
    const opts = { method: method || (data === undefined ? "GET" : "POST"), headers: { "X-CSRF-Token": csrf() } };
    if (data !== undefined) { opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(data); }
    const res = await fetch(url, opts);
    let json = {};
    try { json = await res.json(); } catch (e) { /* non-json */ }
    if (!res.ok) throw new Error(json.error || ("Request failed (" + res.status + ")"));
    return json;
  }

  let toastTimer;
  function toast(msg) {
    let t = document.querySelector(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* Minimal, safe markdown: **bold**, _italic_, ~~strike~~, "- " lists, "> " notes, paragraphs.
     Each block gets its own direction: lines that are mostly Arabic script are right-to-left. */
  function dirOf(s, isNote) {
    const ar = (s.match(/[\u0600-\u06FF]/g) || []).length;
    const lat = (s.match(/[A-Za-z]/g) || []).length;
    if (isNote) return ar > 0 ? "rtl" : "ltr";
    return ar > lat * 0.5 ? "rtl" : "ltr";
  }
  function md(text) {
    const lines = esc(text).split(/\n/);
    let html = "", inList = false;
    const inline = s => s
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/~~(.+?)~~/g, "<del>$1</del>")
      .replace(/(^|\s)_(.+?)_(?=\s|$|[.,!?])/g, "$1<em>$2</em>")
      .replace(/(^|\s)\*(?!\s)(.+?)\*(?=\s|$|[.,!?])/g, "$1<em>$2</em>");
    for (const raw of lines) {
      const line = raw.trimEnd();
      if (/^\s*-\s+/.test(line)) {
        if (!inList) { html += "<ul>"; inList = true; }
        const t = line.replace(/^\s*-\s+/, "");
        html += `<li dir="${dirOf(t)}">` + inline(t) + "</li>";
      } else {
        if (inList) { html += "</ul>"; inList = false; }
        if (/^\s*&gt;\s+/.test(line)) {
          const t = line.replace(/^\s*&gt;\s+/, "");
          html += `<p class="note" dir="${dirOf(t, true)}">` + inline(t) + "</p>";
        } else if (line.trim()) {
          html += `<p dir="${dirOf(line)}">` + inline(line) + "</p>";
        }
      }
    }
    if (inList) html += "</ul>";
    return html;
  }

  // speaker buttons: <button class="say-btn" data-say="text" data-slow="1">
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-say]");
    if (!b) return;
    e.preventDefault();
    if (!window.Speech || !Speech.canSpeak) { toast("Audio playback is not available in this browser."); return; }
    Speech.speak(b.dataset.say, { slow: b.dataset.slow === "1" });
  });

  // add words to deck: <button data-add-words="key1,key2">
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-add-words]");
    if (!b) return;
    e.preventDefault();
    try {
      const keys = b.dataset.addWords.split(",").filter(Boolean);
      const r = await api("/api/vocab/add", { keys });
      toast(r.added ? r.added + " word(s) added to your review deck" : "Already in your deck");
      b.disabled = true;
      b.textContent = "In your deck";
    } catch (err) { toast(err.message); }
  });

  // theme toggle
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-theme-toggle]");
    if (!b) return;
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("he-theme", next);
    try { await api("/api/settings/theme", { theme: next }); } catch (err) { /* offline ok */ }
  });

  // render markdown blocks
  document.querySelectorAll("[data-md]").forEach(el => { el.innerHTML = md(el.textContent); });

  // reveal on demand: <button data-toggle="#id">
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-toggle]");
    if (!b) return;
    const t = document.querySelector(b.dataset.toggle);
    if (t) { t.hidden = !t.hidden; b.setAttribute("aria-expanded", String(!t.hidden)); }
  });

  window.HE = { api, toast, esc, md };
})();
