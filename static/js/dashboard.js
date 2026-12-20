/* Dashboard charts: weekly bars (this week / last week), progress ring and 8-week sparkline.
   All values come from the server (#dash-data); nothing is invented client-side. */
(function () {
  const data = JSON.parse(document.getElementById("dash-data").textContent);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = window.HE.esc;

  // ---------------------------------------------------------------- weekly bars
  const chart = document.getElementById("week-chart");
  const summary = document.getElementById("week-summary");

  function renderWeek(key) {
    const week = data[key];
    const scored = week.days.filter(d => d.score !== null);
    const best = scored.length ? Math.max(...scored.map(d => d.score)) : null;
    chart.innerHTML = week.days.map(d => {
      const none = d.score === null;
      const title = none ? (d.future ? "Not yet" : "No exercises this day") : `${d.score}% average over ${d.activities} result(s), ${d.xp} XP`;
      return `<div class="wbar ${d.today ? "today" : ""}" title="${esc(title)}">
        <div class="col ${none ? "none" : ""} ${!none && d.score === best ? "best" : ""}" data-h="${none ? 0 : Math.max(8, d.score)}">
          ${none ? "" : `<span class="pct">${d.score}%</span>`}</div>
        <span class="day">${d.label}</span></div>`;
    }).join("");
    requestAnimationFrame(() => requestAnimationFrame(() => {
      chart.querySelectorAll(".col").forEach(c => { if (!c.classList.contains("none")) c.style.height = `calc(${c.dataset.h}% - 26px)`; });
    }));
    summary.innerHTML = week.average === null
      ? `<span>No exercises ${key === "this" ? "yet this week" : "last week"}.</span>`
      : `<span>Average <strong>${week.average}%</strong></span><span>Active days <strong>${week.active_days} / 7</strong></span>`;
    chart.setAttribute("aria-label", week.days.map(d => `${d.label}: ${d.score === null ? "no data" : d.score + "%"}`).join(", "));
  }
  const sel = document.getElementById("week-select");
  sel.addEventListener("change", () => renderWeek(sel.value));
  renderWeek("this");

  // ---------------------------------------------------------------- ring
  const arc = document.querySelector("[data-ring]");
  if (arc) {
    const c = 2 * Math.PI * 50, v = Math.max(0, Math.min(100, parseFloat(arc.dataset.ring) || 0));
    const target = c * (1 - v / 100);
    if (reduce) arc.style.strokeDashoffset = target;
    else setTimeout(() => { arc.style.strokeDashoffset = target; }, 150);
  }

  // ---------------------------------------------------------------- sparkline (weekly average score)
  const spark = document.getElementById("spark");
  if (spark) {
    const vals = data.trend, W = 200, H = 54, pad = 4;
    const pts = vals.map((v, i) => v === null ? null : [pad + i * (W - 2 * pad) / (vals.length - 1), H - pad - v / 100 * (H - 2 * pad)]);
    const real = pts.filter(Boolean);
    const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    if (real.length >= 2) {
      const line = real.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
      const area = line + `L${real[real.length - 1][0]} ${H}L${real[0][0]} ${H}Z`;
      spark.innerHTML = `<defs><linearGradient id="sp-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${css("--cyan")}" stop-opacity=".45"/><stop offset="1" stop-color="${css("--cyan")}" stop-opacity="0"/></linearGradient></defs>
        <path d="${area}" fill="url(#sp-g)"/><path d="${line}" fill="none" stroke="${css("--cyan")}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <circle cx="${real[real.length - 1][0]}" cy="${real[real.length - 1][1]}" r="3" fill="${css("--cyan")}"/>`;
    } else {
      spark.innerHTML = `<path d="M4 40 H196" stroke="${css("--faint")}" stroke-dasharray="4 5" fill="none" vector-effect="non-scaling-stroke"/>
        <text x="100" y="30" text-anchor="middle" font-size="10" fill="${css("--faint")}">Builds up after 2 weeks of practice</text>`;
    }
  }
})();
