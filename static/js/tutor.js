/* Chat with the teacher (text + voice). Used by /tutor and /conversation/<id>. */
(function () {
  const { api, toast, esc, md } = window.HE;
  const box = document.getElementById("chat");
  if (!box) return;
  const mode = box.dataset.mode;
  const scenario = box.dataset.scenario || null;
  const list = box.querySelector(".messages");
  const form = box.querySelector(".composer");
  const input = form.querySelector("textarea");
  const mic = form.querySelector(".mic");
  const autoSpeak = box.querySelector("#auto-speak");
  const handsFree = box.querySelector("#hands-free");
  let busy = false;

  function add(role, text, speakText) {
    const div = document.createElement("div");
    div.className = "msg " + role;
    div.innerHTML = role === "assistant" ? md(text) : esc(text);
    if (role === "assistant") {
      const say = speakText || text;
      div.insertAdjacentHTML("beforeend", `<div class="msg-tools">
        <button class="say-btn" type="button" data-say="${esc(stripMd(say))}" aria-label="Listen">${icon("play")}</button>
        <button class="say-btn" type="button" data-say="${esc(stripMd(say))}" data-slow="1" aria-label="Listen slowly" title="Slow">${icon("slow")}</button></div>`);
    }
    list.appendChild(div);
    list.scrollTop = list.scrollHeight;
    return div;
  }
  function stripMd(s) {
    return String(s).replace(/~~.+?~~/g, "").replace(/[\u0600-\u06FF][^\n]*/g, "").replace(/[*_#>-]/g, " ").replace(/\s+/g, " ").trim();
  }
  function icon(n) { return (document.getElementById("i-" + n) || { innerHTML: "" }).innerHTML; }

  async function send(text, viaVoice) {
    text = (text || "").trim();
    if (!text || busy) return;
    busy = true;
    add("user", text);
    input.value = ""; input.style.height = "";
    const typing = document.createElement("div");
    typing.className = "typing"; typing.textContent = "Teacher is writing…";
    list.appendChild(typing); list.scrollTop = list.scrollHeight;
    try {
      const r = await api("/api/tutor", { mode, message: text, scenario_id: scenario, voice: !!viaVoice });
      typing.remove();
      if (r.notice) { const n = document.createElement("div"); n.className = "notice"; n.textContent = r.notice; list.appendChild(n); }
      add("assistant", r.reply, r.speak);
      const shouldSpeak = (autoSpeak && autoSpeak.checked) || viaVoice;
      if (shouldSpeak && Speech.canSpeak) {
        await Speech.speak(stripMd(r.speak || r.reply));
        if (viaVoice && handsFree && handsFree.checked) setTimeout(() => record(), 250);
      }
    } catch (err) {
      typing.remove(); toast(err.message);
    }
    busy = false;
  }

  async function record() {
    if (!Speech.canListen) { toast(Speech.errorMessage(new Error("unsupported"))); return; }
    if (mic.classList.contains("recording")) { Speech.stopListening(); return; }
    mic.classList.add("recording");
    input.placeholder = "Listening…";
    try {
      const text = await Speech.listen({ onInterim: t => { input.value = t; } });
      mic.classList.remove("recording");
      input.placeholder = "Type or press the microphone";
      if (text) await send(text, true);
    } catch (err) {
      mic.classList.remove("recording");
      input.placeholder = "Type or press the microphone";
      toast(Speech.errorMessage(err));
    }
  }

  form.addEventListener("submit", e => { e.preventDefault(); send(input.value, false); });
  input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input.value, false); } });
  input.addEventListener("input", () => { input.style.height = "auto"; input.style.height = Math.min(160, input.scrollHeight) + "px"; });
  if (mic) mic.addEventListener("click", record);
  const big = document.querySelector(".mic-big");
  if (big) big.addEventListener("click", () => { big.classList.toggle("recording", true); record().finally(() => big.classList.remove("recording")); });

  box.querySelectorAll("[data-quick]").forEach(b => b.addEventListener("click", () => send(b.dataset.quick, false)));

  const reset = box.querySelector(".reset");
  if (reset) reset.addEventListener("click", async () => {
    if (!confirm("Clear this conversation?")) return;
    await api("/api/tutor/reset", { mode, scenario_id: scenario });
    list.innerHTML = ""; open();
  });

  async function open() {
    if (list.children.length) { list.scrollTop = list.scrollHeight; return; }
    try {
      const r = await api("/api/tutor/open", { mode, scenario_id: scenario });
      add("assistant", r.reply);
    } catch (err) { toast(err.message); }
  }
  // render history markdown
  list.querySelectorAll(".msg.assistant[data-raw]").forEach(m => {
    const raw = m.dataset.raw; m.removeAttribute("data-raw");
    m.innerHTML = md(raw) + `<div class="msg-tools"><button class="say-btn" type="button" data-say="${esc(stripMd(raw))}" aria-label="Listen">${icon("play")}</button></div>`;
  });
  open();
})();
