/* Flashcard review with spaced repetition. */
(function () {
  const { api, toast, esc } = window.HE;
  const stage = document.getElementById("review");
  if (!stage) return;
  let cards = [], i = 0, reviewed = 0;
  const card = stage.querySelector(".fcard");
  const front = stage.querySelector(".fface.front");
  const back = stage.querySelector(".fface.back");
  const grades = stage.querySelector(".grades");
  const counter = stage.querySelector(".counter");
  const done = document.getElementById("review-done");
  const direction = () => (document.getElementById("direction") || { value: "en" }).value;

  async function load() {
    try {
      const r = await api("/api/vocab/queue");
      cards = r.cards;
      if (r.new_added) toast(r.new_added + " new word(s) added for today");
      i = 0;
      show();
    } catch (err) { toast(err.message); }
  }

  function show() {
    if (i >= cards.length) {
      stage.hidden = true; done.hidden = false;
      done.querySelector(".n").textContent = reviewed;
      return;
    }
    const c = cards[i];
    card.classList.remove("flipped");
    grades.hidden = true;
    counter.textContent = `${i + 1} / ${cards.length}` + (c.is_new ? ", new word" : "") + (c.lapses >= 2 ? ", often forgotten" : "");
    const showEnglish = direction() === "en";
    front.innerHTML = showEnglish
      ? `<div class="fword">${esc(c.word)}</div><button class="btn sm ghost" data-say="${esc(c.word)}" type="button">Listen</button><p class="muted small">Do you know what it means? Tap to reveal.</p>`
      : `<div class="fword darija">${esc(c.darija || c.definition)}</div><p class="muted small">What is the English word? Say it, then tap to reveal.</p>`;
    back.innerHTML = `<div class="row between"><div class="fword" style="font-size:1.8rem">${esc(c.word)}</div>
        <div class="row"><button class="say-btn" type="button" data-say="${esc(c.word)}">${icon("play")}</button>
        <button class="say-btn" type="button" data-say="${esc(c.example)}">${icon("slow")}</button></div></div>
      ${c.pos ? `<span class="faint small">${esc(c.pos)} ${c.level ? ", level " + c.level : ""}</span>` : ""}
      <p class="darija" style="font-size:1.25rem;margin:8px 0">${esc(c.darija)}</p>
      <p>${esc(c.definition)}</p>
      ${c.example ? `<p><em>${esc(c.example)}</em></p>` : ""}
      ${c.synonyms ? `<p class="small muted">Synonyms: ${esc(c.synonyms)}</p>` : ""}
      ${c.antonyms ? `<p class="small muted">Opposite: ${esc(c.antonyms)}</p>` : ""}`;
    if (showEnglish && Speech.canSpeak) Speech.speak(c.word);
  }
  function icon(n) { return (document.getElementById("i-" + n) || { innerHTML: "" }).innerHTML; }

  card.addEventListener("click", e => {
    if (e.target.closest("[data-say]")) return;
    card.classList.add("flipped");
    grades.hidden = false;
  });
  card.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); card.click(); } });
  grades.querySelectorAll("button").forEach(b => b.addEventListener("click", async () => {
    const c = cards[i];
    const g = parseInt(b.dataset.grade, 10);
    try {
      await api("/api/vocab/review", { id: c.id, grade: g });
      reviewed++;
      if (g === 0) cards.push(Object.assign({}, c, { is_new: false })); // see it again in this session
      i++; show();
    } catch (err) { toast(err.message); }
  }));
  document.addEventListener("keydown", e => {
    if (grades.hidden || stage.hidden) return;
    if (["1", "2", "3", "4"].includes(e.key)) grades.querySelectorAll("button")[parseInt(e.key, 10) - 1].click();
  });
  const dir = document.getElementById("direction");
  if (dir) dir.addEventListener("change", show);
  load();
})();
