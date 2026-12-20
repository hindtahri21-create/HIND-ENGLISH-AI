/* Small dependency-free SVG charts. */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const PALETTE = ["--accent", "--sage", "--saffron", "--danger", "--muted", "--faint"];

  /* lineChart(container, labels, [{name, values, color}], {min,max,height}) ; null values break the line */
  function lineChart(box, labels, series, o = {}) {
    const W = box.clientWidth || 600, H = o.height || 200, P = { l: 30, r: 10, t: 10, b: 24 };
    const min = o.min ?? 0, max = o.max ?? 100;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": o.label || "Line chart" });
    const x = i => P.l + (labels.length < 2 ? 0 : i * (W - P.l - P.r) / (labels.length - 1));
    const y = v => H - P.b - (v - min) / (max - min || 1) * (H - P.t - P.b);
    [0, .25, .5, .75, 1].forEach(f => {
      const v = min + f * (max - min);
      el("line", { x1: P.l, x2: W - P.r, y1: y(v), y2: y(v), class: "gridline" }, svg);
      el("text", { x: P.l - 6, y: y(v) + 4, "text-anchor": "end" }, svg).textContent = Math.round(v);
    });
    const step = Math.ceil(labels.length / 8);
    labels.forEach((l, i) => { if (i % step === 0 || i === labels.length - 1) el("text", { x: x(i), y: H - 6, "text-anchor": "middle" }, svg).textContent = l; });
    series.forEach((s, si) => {
      const color = s.color || css(PALETTE[si % PALETTE.length]);
      let d = "", pen = false;
      s.values.forEach((v, i) => {
        if (v == null) { pen = false; return; }
        d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1);
        pen = true;
      });
      if (d) el("path", { d, fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
      s.values.forEach((v, i) => { if (v != null) el("circle", { cx: x(i), cy: y(v), r: 2.8, fill: color }, svg).appendChild(Object.assign(el("title", {}), { textContent: `${s.name || ""} ${labels[i]}: ${v}` })); });
    });
    box.innerHTML = ""; box.appendChild(svg);
    if (series.length > 1) {
      const lg = document.createElement("div"); lg.className = "legend";
      series.forEach((s, si) => { lg.insertAdjacentHTML("beforeend", `<span><i style="background:${s.color || css(PALETTE[si % PALETTE.length])}"></i>${s.name}</span>`); });
      box.appendChild(lg);
    }
  }

  /* barChart(container, [{label, value}], {max, height, goal}) */
  function barChart(box, items, o = {}) {
    const W = box.clientWidth || 600, H = o.height || 160, P = { l: 6, r: 6, t: 14, b: 22 };
    const max = Math.max(o.max || 0, o.goal || 0, ...items.map(i => i.value), 1);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": o.label || "Bar chart" });
    const bw = (W - P.l - P.r) / items.length;
    const y = v => H - P.b - v / max * (H - P.t - P.b);
    if (o.goal) {
      el("line", { x1: P.l, x2: W - P.r, y1: y(o.goal), y2: y(o.goal), stroke: css("--saffron"), "stroke-dasharray": "4 4" }, svg);
    }
    items.forEach((it, i) => {
      const h = H - P.b - y(it.value);
      const met = o.goal && it.value >= o.goal;
      const r = el("rect", { x: P.l + i * bw + bw * .22, y: y(it.value), width: bw * .56, height: Math.max(h, it.value ? 2 : 0), rx: 3,
        fill: met ? css("--sage") : css("--accent"), opacity: it.value ? 1 : .3 }, svg);
      el("title", {}, r).textContent = `${it.label}: ${it.value}`;
      el("text", { x: P.l + i * bw + bw / 2, y: H - 6, "text-anchor": "middle" }, svg).textContent = it.label;
      if (it.value && items.length <= 10) el("text", { x: P.l + i * bw + bw / 2, y: y(it.value) - 4, "text-anchor": "middle" }, svg).textContent = it.value;
    });
    box.innerHTML = ""; box.appendChild(svg);
  }

  /* ring(svg element, fraction) */
  function ring(svg, frac) {
    const r = 36, c = 2 * Math.PI * r;
    svg.setAttribute("viewBox", "0 0 84 84");
    el("circle", { cx: 42, cy: 42, r, fill: "none", stroke: css("--line"), "stroke-width": 6 }, svg);
    el("circle", { cx: 42, cy: 42, r, fill: "none", stroke: frac >= 1 ? css("--sage") : css("--accent"), "stroke-width": 6,
      "stroke-linecap": "round", "stroke-dasharray": `${c * Math.min(1, frac)} ${c}`, transform: "rotate(-90 42 42)" }, svg);
  }

  /* The CEFR path drawn as a dimension line on an engineering drawing. */
  function dimLine(box, o) {
    const levels = ["A0", "A1", "A2", "B1", "B2"];
    const names = { A0: "Start", A1: "Beginner", A2: "Elementary", B1: "Intermediate", B2: "Target" };
    const W = box.clientWidth || 700, H = 64, P = 14;
    const svg = el("svg", { viewBox: `0 -34 ${W} ${H + 34}`, role: "img", "aria-label": `Progress toward B2: ${o.percent}%` });
    const x = i => P + i * (W - 2 * P) / (levels.length - 1);
    const line = css("--faint"), acc = css("--accent"), sage = css("--sage");
    // extension lines
    levels.forEach((l, i) => el("line", { x1: x(i), x2: x(i), y1: 6, y2: 36, stroke: line, "stroke-width": 1 }, svg));
    // dimension line with arrowheads
    el("line", { x1: x(0), x2: x(4), y1: 22, y2: 22, stroke: line, "stroke-width": 1 }, svg);
    const arrow = (x0, dir) => el("path", { d: `M${x0} 22 l${8 * dir} -3.5 v7 z`, fill: line }, svg);
    arrow(x(0), 1); arrow(x(4), -1);
    // filled progress
    const px = x(0) + (x(4) - x(0)) * Math.min(1, o.percent / 100);
    el("line", { x1: x(0), x2: px, y1: 22, y2: 22, stroke: acc, "stroke-width": 3, "stroke-linecap": "round" }, svg);
    levels.forEach((l, i) => {
      const cert = o.certified.includes(l);
      el("circle", { cx: x(i), cy: 22, r: 4.5, fill: cert ? sage : css("--panel"), stroke: cert ? sage : line, "stroke-width": 1.5 }, svg);
      const t = el("text", { x: x(i), y: 54, "text-anchor": i === 0 ? "start" : i === 4 ? "end" : "middle", class: "tick-label" }, svg);
      t.textContent = l;
      const s = el("text", { x: x(i), y: 68, "text-anchor": i === 0 ? "start" : i === 4 ? "end" : "middle", class: "tick-sub" }, svg);
      s.textContent = cert ? "certified" : names[l];
    });
    // learner marker (tolerance-style callout)
    el("line", { x1: px, x2: px, y1: 22, y2: -14, stroke: acc, "stroke-width": 1 }, svg);
    el("circle", { cx: px, cy: 22, r: 6, fill: acc }, svg);
    const anchor = px > W - 120 ? "end" : px < 120 ? "start" : "middle";
    el("text", { x: px + (anchor === "start" ? -2 : anchor === "end" ? 2 : 0), y: -20, "text-anchor": anchor, class: "marker-label" }, svg)
      .textContent = `${o.who || "You"}: ${o.percent}%  (studying ${o.working})`;
    box.innerHTML = ""; box.appendChild(svg);
  }

  window.Charts = { lineChart, barChart, ring, dimLine };
})();
