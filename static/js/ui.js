/* Shell behaviour and lightweight micro-animations.
   - [data-dropdown]          click-to-open menus (notifications, account)
   - [data-drawer-open/close] mobile sidebar drawer
   - [data-search-toggle]     search field on small phones
   - [data-count="42"]        numbers that count up once visible
   - [data-fill="68"]         progress bars that grow to a width once visible */
(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // dropdowns
  document.querySelectorAll("[data-dropdown]").forEach(dd => {
    const btn = dd.querySelector("[data-dropdown-toggle]");
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const open = !dd.classList.contains("open");
      document.querySelectorAll("[data-dropdown].open").forEach(o => { o.classList.remove("open"); o.querySelector("[data-dropdown-toggle]").setAttribute("aria-expanded", "false"); });
      dd.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", String(open));
    });
  });
  document.addEventListener("click", e => {
    if (!e.target.closest("[data-dropdown]")) document.querySelectorAll("[data-dropdown].open").forEach(o => o.classList.remove("open"));
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      document.querySelectorAll("[data-dropdown].open").forEach(o => o.classList.remove("open"));
      document.body.classList.remove("drawer-open");
    }
  });

  // mobile drawer
  document.querySelectorAll("[data-drawer-open]").forEach(b => b.addEventListener("click", () => document.body.classList.add("drawer-open")));
  document.querySelectorAll("[data-drawer-close]").forEach(b => b.addEventListener("click", () => document.body.classList.remove("drawer-open")));

  // search toggle on very small screens
  const st = document.querySelector("[data-search-toggle]");
  if (st) st.addEventListener("click", () => {
    const s = document.querySelector(".search");
    s.classList.toggle("mobile-open");
    if (s.classList.contains("mobile-open")) s.querySelector("input").focus();
  });

  // count-up numbers and growing bars, started when they scroll into view
  function countUp(el) {
    const target = parseFloat(el.dataset.count);
    if (isNaN(target)) return;
    const suffix = el.dataset.suffix || "";
    if (reduce) { el.textContent = Math.round(target) + suffix; return; }
    const dur = 900, t0 = performance.now();
    const step = t => {
      const p = Math.min(1, (t - t0) / dur), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function fill(el) { el.style.width = Math.max(0, Math.min(100, parseFloat(el.dataset.fill) || 0)) + "%"; }

  const animated = document.querySelectorAll("[data-count], [data-fill]");
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target;
      if (el.dataset.count !== undefined) countUp(el); else fill(el);
      io.unobserve(el);
    }), { threshold: 0, rootMargin: "0px 0px 120px 0px" });
    animated.forEach(el => io.observe(el));
  } else {
    animated.forEach(el => (el.dataset.count !== undefined ? countUp(el) : fill(el)));
  }

  window.UI = { countUp, fill };
})();
