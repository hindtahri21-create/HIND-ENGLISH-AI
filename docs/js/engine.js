/* HIND ENGLISH AI (phone version): learning engine.
   A JavaScript port of the Flask app's logic: storage, speech scoring, corrector, spaced repetition,
   question generation, grading (same honest level rules), analytics and the offline teacher.
   All data stays on this device (localStorage). */
(function () {
  "use strict";
  const C = window.CONTENT;
  const LEVELS = C.levels;
  const G = Object.fromEntries(C.grammar.map(t => [t.id, t]));
  const V = Object.fromEntries(C.vocab.map(w => [w.key, w]));
  const L = Object.fromEntries(C.lessons.map(l => [l.id, l]));
  const LISTEN = Object.fromEntries(C.listening.map(l => [l.id, l]));
  const READ = Object.fromEntries(C.readings.map(r => [r.id, r]));
  const SCEN = Object.fromEntries(C.scenarios.map(s => [s.id, s]));
  const PRON = Object.fromEntries(C.pronunciation.map(p => [p.id, p]));
  const RULES = { PASS_OVERALL: 70, PASS_PER_SKILL: 60, LESSON_PASS: 70 };
  const SKILL_LABELS = { grammar: "Grammar", vocabulary: "Vocabulary", reading: "Reading", writing: "Writing",
    listening: "Listening", speaking: "Speaking", pronunciation: "Pronunciation", fluency: "Conversation fluency" };
  const CORE = ["grammar", "vocabulary", "reading", "writing", "listening", "speaking"];

  // ------------------------------------------------------------------ dates & helpers
  const pad = n => String(n).padStart(2, "0");
  const dayStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => dayStr(new Date());
  const addDays = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return dayStr(d); };
  const daysBetween = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
  const shuffle = (arr, rnd = Math.random) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sample = (arr, n) => shuffle(arr).slice(0, n);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const levelIdx = l => LEVELS.indexOf(l);

  // ------------------------------------------------------------------ storage
  const KEY = "hind-english-ai";
  const blank = () => ({
    app: "HIND ENGLISH AI", v: 1,
    user: null, lessons: {}, words: {}, grammar: {}, events: [], mistakes: [], activity: {}, results: [],
    chat: {}, pron: [], tutor: {}, sessions: {},
  });
  let S;
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { S = blank(); }
    const b = blank(); for (const k in b) if (S[k] === undefined) S[k] = b[k];
    return S;
  }
  let saveTimer = null;
  function save(now) {
    if (S.events.length > 4000) S.events = S.events.slice(-3000);
    if (S.pron.length > 600) S.pron = S.pron.slice(-500);
    if (S.results.length > 300) S.results = S.results.slice(-250);
    const write = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.error("Save failed", e); } };
    clearTimeout(saveTimer);
    if (now) write(); else saveTimer = setTimeout(write, 60);
  }
  load();

  function createUser(name) {
    S.user = { name: name.trim().slice(0, 40) || "Learner", level: "A0", placementDone: false, theme: "dark",
      dailyGoal: 60, newWords: 8, darija: "auto", rate: 0.95, created: new Date().toISOString() };
    save(true);
  }
  function darijaMode() {
    const u = S.user; if (!u) return "full";
    if (u.darija !== "auto") return u.darija;
    return { A0: "full", A1: "full", A2: "balanced", B1: "balanced", B2: "minimal" }[u.level];
  }
  function certifiedLevels() {
    return [...new Set(S.results.filter(r => r.kind === "level" && r.passed).map(r => r.level))].sort((a, b) => levelIdx(a) - levelIdx(b));
  }
  const certifiedLevel = () => { const c = certifiedLevels(); return c.length ? c[c.length - 1] : null; };
  const unlocked = lvl => levelIdx(lvl) <= levelIdx(S.user.level);

  // ------------------------------------------------------------------ tracking
  function addXP(n) {
    const t = today(); const a = S.activity[t] || (S.activity[t] = { xp: 0, actions: 0 });
    a.xp += Math.round(n); a.actions++; save();
  }
  function recordSkill(skill, score, source = "", weight = 1) {
    S.events.push({ skill, score: clamp(+score, 0, 100), weight, source, t: Date.now() }); save();
  }
  function updateGrammar(id, frac, n = 1) {
    const g = S.grammar[id] || (S.grammar[id] = { attempts: 0, correct: 0, mastery: 0 });
    g.attempts += n; g.correct += frac * n;
    const a = g.attempts <= 3 ? .5 : .3;
    g.mastery = Math.round(((1 - a) * g.mastery + a * frac * 100) * 10) / 10; g.last = Date.now(); save();
  }
  function logMistakes(list, source) {
    list.forEach(c => S.mistakes.push({ id: uid(), category: c.category, original: c.original, corrected: c.corrected,
      explanation: c.darija || c.english, source, resolved: false, t: Date.now() }));
    save();
  }
  function streak() {
    const days = new Set(Object.keys(S.activity).filter(d => S.activity[d].xp > 0));
    let d = today(); if (!days.has(d)) { d = addDays(d, -1); if (!days.has(d)) return 0; }
    let n = 0; while (days.has(d)) { n++; d = addDays(d, -1); } return n;
  }
  const todayXP = () => (S.activity[today()] || {}).xp || 0;

  // ------------------------------------------------------------------ speech scoring
  const CONTR = { "i'm": "i am", "you're": "you are", "he's": "he is", "she's": "she is", "it's": "it is", "we're": "we are",
    "they're": "they are", "isn't": "is not", "aren't": "are not", "wasn't": "was not", "weren't": "were not", "don't": "do not",
    "doesn't": "does not", "didn't": "did not", "can't": "cannot", "won't": "will not", "i'll": "i will", "you'll": "you will",
    "we'll": "we will", "they'll": "they will", "i've": "i have", "we've": "we have", "they've": "they have", "you've": "you have",
    "i'd": "i would", "haven't": "have not", "hasn't": "has not", "hadn't": "had not", "shouldn't": "should not",
    "wouldn't": "would not", "couldn't": "could not", "mustn't": "must not", "let's": "let us", "that's": "that is",
    "there's": "there is", "what's": "what is" };
  const NUMS = { 0: "zero", 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 9: "nine",
    10: "ten", 12: "twelve", 20: "twenty", 25: "twenty five", 100: "one hundred" };
  function normalize(text) {
    let t = String(text || "").toLowerCase().replace(/[\u2019\u2018]/g, "'").replace(/can not/g, "cannot")
      .replace(/[^a-z0-9'\s-]/g, " ").replace(/-/g, " ");
    const out = [];
    t.split(/\s+/).forEach(w => {
      w = w.replace(/^'+|'+$/g, ""); if (!w) return;
      if (CONTR[w]) out.push(...CONTR[w].split(" ")); else if (NUMS[w]) out.push(...NUMS[w].split(" ")); else out.push(w);
    });
    return out;
  }
  function lcsAlign(a, b) {
    const n = a.length, m = b.length, dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const inA = new Array(n).fill(false), inB = new Array(m).fill(false); let i = 0, j = 0;
    while (i < n && j < m) { if (a[i] === b[j]) { inA[i] = inB[j] = true; i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
    return { inA, inB, len: dp[0][0] };
  }
  function compare(target, attempt) {
    const t = normalize(target), a = normalize(attempt);
    if (!t.length) return { score: 0, matched: 0, total: 0, words: [], missing: [], extra: [] };
    const { inA, inB, len } = lcsAlign(t, a);
    const words = t.map((w, i) => ({ word: w, status: inA[i] ? "ok" : "missing" }));
    const missing = t.filter((w, i) => !inA[i]), extra = a.filter((w, j) => !inB[j]);
    const score = Math.max(0, (len - Math.min(extra.length, t.length) * .25) / t.length) * 100;
    return { score: Math.round(score * 10) / 10, matched: len, total: t.length, words, missing, extra };
  }
  function ratio(a, b) {
    if (!a.length && !b.length) return 1;
    return 2 * lcsAlign(a.split(""), b.split("")).len / (a.length + b.length);
  }
  function equivalent(answer, accepted, th = .93) {
    const a = normalize(answer).join(" ");
    return accepted.some(acc => { const b = normalize(acc).join(" "); return a === b || (b.length > 12 && ratio(a, b) >= th); });
  }

  // ------------------------------------------------------------------ corrector
  const IRREG = { went: "go", saw: "see", did: "do", had: "have", made: "make", took: "take", came: "come", bought: "buy",
    said: "say", gave: "give", got: "get", ate: "eat", wrote: "write", spoke: "speak", told: "tell", found: "find",
    thought: "think", knew: "know", left: "leave", met: "meet", ran: "run", sent: "send", began: "begin", brought: "bring",
    felt: "feel", paid: "pay", drove: "drive", slept: "sleep" };
  const PP = { build: "built", send: "sent", make: "made", write: "written", do: "done", see: "seen", go: "gone", take: "taken",
    give: "given", speak: "spoken", cancel: "cancelled", sign: "signed", approve: "approved", check: "checked", test: "tested",
    design: "designed", finish: "finished", deliver: "delivered" };
  const THIRD = { go: "goes", do: "does", have: "has", work: "works", live: "lives", like: "likes", want: "wants", need: "needs",
    study: "studies", watch: "watches", play: "plays", make: "makes", take: "takes", speak: "speaks", know: "knows",
    think: "thinks", say: "says", come: "comes", drive: "drives", eat: "eats", drink: "drinks", read: "reads", write: "writes",
    love: "loves", get: "gets", use: "uses", teach: "teaches", rain: "rains", cost: "costs", mean: "means", finish: "finishes",
    start: "starts", help: "helps", design: "designs" };
  const AUXSET = new Set(["does", "did", "doesn't", "didn't", "can", "can't", "cannot", "will", "won't", "would", "should", "must",
    "might", "may", "could", "let", "to", "not", "make", "help", "do", "don't", "see", "watch", "hear", "saw", "heard", "makes", "made", "lets"]);
  const JOBS = ["engineer", "teacher", "doctor", "student", "designer", "manager", "developer", "nurse", "architect", "technician",
    "accountant", "lawyer", "consultant", "intern", "employee", "assistant"];
  const BEBASE = ["work", "live", "study", "go", "want", "need", "play", "watch", "eat", "drink", "speak", "travel", "cook", "read",
    "write", "use", "know", "understand", "learn", "teach"];
  const NUMW = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|many|a few)";
  const R = (cat, re, repl, darija, english) => ({ cat, re: new RegExp(re, "gi"), repl, darija, english });
  const SIMPLE = [
    R("agree_be", "\\b(I)\\s*(?:am|'m)\\s+not\\s+agree\\b", "$1 don't agree", "agree فعل، ما كياخدش am. النفي: I don't agree.", "'Agree' is a verb: say 'I don't agree'."),
    R("agree_be", "\\b(I|we|they|you)\\s*(?:am|'m|are|'re)\\s+agree\\b", "$1 agree", "agree فعل: قولي I agree ماشي I am agree.", "'Agree' is a verb."),
    R("agree_be", "\\b(he|she)\\s+is\\s+agree\\b", "$1 agrees", "agree فعل: she agrees.", "'Agree' is a verb: 'she agrees'."),
    R("age_have", "\\b(I)\\s+have\\s+(\\d+|twenty|thirty|forty)(\\s+\\w+)?\\s+years(?!\\s+of)\\b(\\s+old)?", "$1 am $2$3 years old", "العمر ف الإنجليزية كيتقال ب be: I am 25 years old.", "Age uses 'be'."),
    R("uncountable", "\\binformations\\b", "information", "information ما كتاخدش s (ما كتحسبش).", "'Information' is uncountable."),
    R("uncountable", "\\badvices\\b", "advice", "advice ما كتاخدش s.", "'Advice' is uncountable."),
    R("uncountable", "\\bequipments\\b", "equipment", "equipment ما كتاخدش s.", "'Equipment' is uncountable."),
    R("uncountable", "\\bfurnitures\\b", "furniture", "furniture ما كتاخدش s.", "'Furniture' is uncountable."),
    R("plural", "\\bchilds\\b", "children", "child جمعها children (جمع شاذ).", "Plural of child is children."),
    R("plural", "\\bmans\\b", "men", "man جمعها men.", "Plural of man is men."),
    R("plural", "\\bwomans\\b", "women", "woman جمعها women.", "Plural of woman is women."),
    R("plural", "\\bpeoples\\b", "people", "people هي ديجا جمع.", "'People' is already plural."),
    R("plural", "\\bevery\\s+(day|week|month|year|morning|evening)s\\b", "every $1", "every مورها مفرد: every day.", "'Every' takes a singular noun."),
    R("uncountable", "\\bfeedbacks\\b", "feedback", "feedback ما كتاخدش s.", "'Feedback' is uncountable."),
    R("preposition", "\\bdiscuss(ed|es|ing)?\\s+about\\b", "discuss$1", "discuss ما كتاخدش about: We discussed the plan.", "'Discuss' takes no preposition."),
    R("preposition", "\\bexplain(ed|s)?\\s+(me|him|her|us|them)\\s+(this|that|it|the\\s+\\w+)", "explain$1 $3 to $2", "explain something to someone: Explain it to me.", "Say 'explain it to me'."),
    R("preposition", "\\bexplain(ed|s)?\\s+(me|him|her|us|them)\\b", "explain$1 to $2", "explain something to someone: Explain it to me.", "Say 'explain to me'."),
    R("preposition", "\\blisten(ing|ed|s)?\\s+(music|the radio|him|her|me|you|them)\\b", "listen$1 to $2", "listen ديما معاها to: listen to music.", "'Listen' needs 'to'."),
    R("comparative", "\\bmore\\s+(better|worse|bigger|easier|cheaper|faster|smaller|harder)\\b", "$1", "ما تجمعيش more مع er: better.", "Don't use 'more' with -er."),
    R("modal_to", "\\b(can|must|should|will|might)\\s+to\\s+(\\w+)", "$1 $2", "مور can / must / should / will ما كاينش to.", "No 'to' after modal verbs."),
    R("subject_verb", "\\bpeople\\s+is\\b", "people are", "people جمع: people are.", "'People' is plural."),
    R("subject_verb", "\\b(he|she|it)\\s+are\\b", "$1 is", "he / she / it ← is.", "Use 'is' with he/she/it."),
    R("subject_verb", "\\b(they|we)\\s+is\\b", "$1 are", "they / we ← are.", "Use 'are' with we/they."),
    R("subject_verb", "\\b(they|we|you)\\s+was\\b", "$1 were", "they / we / you ← were.", "Use 'were'."),
    R("subject_verb", "\\bI\\s+is\\b", "I am", "I ← am.", "Use 'am' with I."),
    R("subject_verb", "\\bI\\s+are\\b", "I am", "I ← am.", "Use 'am' with I."),
    R("since_for", "\\bsince\\s+(" + NUMW + ")\\s+(years?|months?|weeks?|days?|hours?)\\b", "for $1 $2", "for مع المدة (for two years)، since مع نقطة البداية (since 2020).", "'For' + duration, 'since' + starting point."),
    R("conditional", "\\bif\\s+(I|you|he|she|it|we|they)\\s+will\\s+", "if $1 ", "مور if ما كنستعملوش will: If it rains...", "No 'will' after 'if'."),
    R("question_form", "\\bwhat\\s+means\\s+([\\w']+)", "what does $1 mean", "السؤال: What does X mean?", "Question form: 'What does X mean?'"),
    R("preposition", "\\b(depend|depends|depended)\\s+of\\b", "$1 on", "depend on ماشي depend of.", "'Depend on'."),
    R("preposition", "\\bmarried\\s+with\\b", "married to", "married to ماشي married with.", "'Married to'."),
    R("linking", "\\bdespite\\s+of\\b", "despite", "despite بلا of.", "'Despite' has no 'of'."),
    R("reported_speech", "\\bsaid\\s+(me|him|her|us|them)\\b", "told $1", "said ما كياخدش الشخص مباشرة: told me.", "Use 'told me'."),
  ];
  const matchCase = (src, rep) => /^[A-Z]/.test(src) ? rep.charAt(0).toUpperCase() + rep.slice(1) : rep;
  const expand = (tpl, m) => tpl.replace(/\$(\d)/g, (_, n) => m[+n] || "");
  const gerund = v => v.endsWith("ie") ? v.slice(0, -2) + "ying" : (v.endsWith("e") && !v.endsWith("ee") ? v.slice(0, -1) + "ing" : v + "ing");

  function correctText(text) {
    if (!text || !text.trim()) return [text, []];
    if ((text.match(/[\u0600-\u06FF]/g) || []).length > text.length * .3) return [text, []];
    const corr = []; let out = text;
    const add = (category, original, corrected, darija, english) => corr.push({ category, original, corrected, darija, english });
    SIMPLE.forEach(r => {
      out = out.replace(r.re, (...args) => {
        const m = args.slice(0, -2); const orig = m[0];
        const rep = matchCase(orig, expand(r.repl, m));
        if (rep !== orig) add(r.cat, orig, rep, r.darija, r.english);
        return rep;
      });
    });
    out = out.replace(/\benjoy(s|ed)?\s+to\s+(\w+)/gi, (o, s1, v) => { const n = `enjoy${s1 || ""} ${gerund(v)}`; add("gerund", o, n, "enjoy مورها ing: I enjoy reading.", "'Enjoy' + -ing."); return matchCase(o, n); });
    out = out.replace(new RegExp(`\\b(I|you|we|they)\\s+(am|are|'m|'re)\\s+(${BEBASE.join("|")})\\b(?!ing)`, "gi"), (o, s, b, v) => {
      const n = `${s} ${v}`; add("be_base_verb", o, n, "ما تجمعيش am/is/are مع الفعل العادي. I work (عادة) ولا I am working (دابا).", "Don't put am/is/are before a base verb."); return n; });
    out = out.replace(/\b(didn't|did not|did|doesn't|does not|does)\s+((?:you|he|she|it|we|they|I)\s+)?(\w+)\b/gi, (o, aux, subj, verb) => {
      const low = verb.toLowerCase(); let base = low === "has" ? "have" : IRREG[low];
      if (!base) {
        if (/^do/i.test(aux) && low.endsWith("es") && THIRD[low.slice(0, -2)]) base = low.slice(0, -2);
        else if (/^do/i.test(aux) && low.endsWith("s") && THIRD[low.slice(0, -1)]) base = low.slice(0, -1);
        else if (/^did/i.test(aux) && low.endsWith("ed") && low.length > 4 && !low.endsWith("eed")) {
          base = low.endsWith("ied") ? low.slice(0, -3) + "y" : low.slice(0, -2);
          if (base.length > 2 && base[base.length - 1] === base[base.length - 2]) base = base.slice(0, -1);
        }
      }
      if (!base) return o;
      const n = `${aux} ${subj || ""}${base}`; add("aux_base", o, n, "مور do / does / did / didn't / doesn't الفعل كيرجع لأصلو: didn't go, does work.", "After do/does/did, use the base verb."); return n; });
    out = out.replace(new RegExp(`(\\b\\w+'?\\w*\\s+)?\\b(he|she|it)\\s+(${Object.keys(THIRD).join("|")})\\b`, "gi"), (o, prev, subj, verb) => {
      if (prev && AUXSET.has(prev.trim().toLowerCase())) return o;
      const nv = THIRD[verb.toLowerCase()]; add("third_person_s", `${subj} ${verb}`, `${subj} ${nv}`, "مع he / she / it ف Present Simple كنزيدو s: she works, he goes, it has.", "Present Simple with he/she/it adds -s.");
      return (prev || "") + `${subj} ${nv}`; });
    out = out.replace(new RegExp(`\\b((?:my|your|his|her|our|their|the)\\s+(?:brother|sister|father|mother|friend|manager|boss|colleague|husband|wife|son|daughter|teacher|company|team))\\s+(${Object.keys(THIRD).join("|")})\\b`, "gi"), (o, s, v) => {
      const n = `${s} ${THIRD[v.toLowerCase()]}`; add("third_person_s", o, n, "مع شخص واحد (my brother) ف Present Simple كنزيدو s: my brother works.", "A singular subject takes -s."); return n; });
    out = out.replace(/\b(he|she|it)\s+don't\b/gi, (o, s) => { const n = `${s} doesn't`; add("third_person_s", o, n, "he / she / it ← doesn't.", "Use 'doesn't'."); return n; });
    out = out.replace(new RegExp(`\\b(am|is|are|'m|'s|'re)\\s+(${JOBS.join("|")})\\b`, "gi"), (o, b, job) => {
      const n = `${b} ${/^[aeiou]/i.test(job) ? "an" : "a"} ${job}`; add("article_job", o, n, "مع الخدمة خاص a / an: I am an engineer.", "Use a/an before a job."); return n; });
    out = out.replace(/\b(a|an)\s+([A-Za-z]+)/g, (o, art, word) => {
      const lw = word.toLowerCase();
      let vowel = /^[aeiou]/.test(lw) && !/^(uni|use|usu|euro|one|once|ui)/.test(lw);
      if (/^(hour|honest|honour|honor)/.test(lw)) vowel = true;
      const right = vowel ? "an" : "a"; if (art.toLowerCase() === right) return o;
      const n = matchCase(art, right) + " " + word; add("article_a_an", o, n, "an قبل صوت حرف علة (an apple)، a قبل صوت ساكن (a car).", "'an' before a vowel sound."); return n; });
    if (/(^|\s)i(\s|'|$)/.test(out)) { add("capitalisation", "i", "I", "الضمير I ديما بحرف كبير.", "'I' is always capital."); out = out.replace(/(^|\s)i(?=\s|'|$)/g, "$1I"); }
    out = out.replace(new RegExp(`\\b(was|were|is|are|be|been)\\s+(${Object.keys(PP).join("|")})\\b`, "gi"), (o, b, v) => {
      const n = `${b} ${PP[v.toLowerCase()]}`; add("passive_pp", o, n, "ف المبني للمجهول خاص past participle: was built.", "Passive needs the past participle."); return n; });
    const st = out.replace(/^\s+/, ""); if (st && /^[a-z]/.test(st) && st.split(/\s+/).length > 2) out = out.slice(0, out.length - st.length) + st[0].toUpperCase() + st.slice(1);
    const seen = new Set(); const uniq = corr.filter(c => { const k = c.category + "|" + c.original.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    return [out, uniq];
  }
  const CAT = { agree_be: "Using 'be' with agree", age_have: "Saying your age", uncountable: "Uncountable nouns", plural: "Plurals",
    preposition: "Verb + preposition", comparative: "Comparatives", modal_to: "Modal verbs + to", subject_verb: "Subject-verb agreement",
    since_for: "since vs for", conditional: "Conditionals", question_form: "Question forms", gerund: "-ing vs to-infinitive",
    linking: "Linking words", reported_speech: "Reported speech", be_base_verb: "be + base verb", aux_base: "do/does/did + base verb",
    third_person_s: "Third person -s", article_job: "Articles with jobs", article_a_an: "a vs an", capitalisation: "Capital letters",
    passive_pp: "Passive past participle" };
  const catLabel = c => CAT[c] || (G[c] ? G[c].title : String(c).replace(/_/g, " "));

  // ------------------------------------------------------------------ spaced repetition (SM-2 variant)
  function schedule(card, grade) {
    grade = clamp(+grade, 0, 3); const q = [1, 3, 4, 5][grade];
    card.reviews = (card.reviews || 0) + 1; card.last = Date.now();
    if (grade === 0) { card.lapses = (card.lapses || 0) + 1; card.reps = 0; card.interval = 0; card.ease = Math.max(1.3, (card.ease || 2.5) - .2); card.due = today(); return card; }
    const reps = card.reps || 0; let iv;
    if (reps === 0) iv = grade < 3 ? 1 : 3; else if (reps === 1) iv = grade === 1 ? 3 : 6;
    else iv = Math.max(1, Math.round((card.interval || 1) * (grade === 1 ? 1.2 : (card.ease || 2.5))));
    card.ease = clamp((card.ease || 2.5) + (.1 - (5 - q) * (.08 + (5 - q) * .02)), 1.3, 3);
    card.reps = reps + 1; card.interval = iv; card.due = addDays(today(), iv); return card;
  }
  const mastery = c => !c.reviews ? 0 : clamp(Math.min(100, Math.round(c.interval * 4.5) + c.reps * 8) - c.lapses * 6, 0, 100);
  function newCard(key, custom) { return Object.assign({ key, ease: 2.5, interval: 0, reps: 0, lapses: 0, reviews: 0, due: today(), introduced: today() }, custom || {}); }
  function addWords(keys) { let n = 0; keys.forEach(k => { if (V[k] && !S.words[k]) { S.words[k] = newCard(k); n++; } }); save(); return n; }
  function cardInfo(c) {
    const w = V[c.key] || {};
    return { key: c.key, word: c.custom ? c.word : w.word, darija: c.custom ? c.darija : w.darija, definition: c.custom ? c.definition : w.definition,
      example: c.custom ? c.example : w.example, synonyms: w.synonyms || "", antonyms: w.antonyms || "", pos: w.pos || "", level: w.level || "",
      mastery: mastery(c), lapses: c.lapses || 0, isNew: !c.reviews, due: c.due };
  }
  function dailyNewWords() {
    const introducedToday = Object.values(S.words).filter(c => c.introduced === today() && !c.custom).length;
    let need = Math.max(0, S.user.newWords - introducedToday); if (!need) return 0;
    let pool = [];
    for (const lvl of LEVELS.slice(0, levelIdx(S.user.level) + 1).reverse()) {
      pool = pool.concat(C.vocab.filter(w => w.level === lvl && !S.words[w.key])); if (pool.length >= need) break;
    }
    pool.slice(0, need).forEach(w => { S.words[w.key] = newCard(w.key); }); save(); return Math.min(need, pool.length);
  }
  function dueCards() {
    return Object.values(S.words).filter(c => c.due <= today()).sort((a, b) => (b.lapses || 0) - (a.lapses || 0) || a.due.localeCompare(b.due)).slice(0, 60);
  }
  function vocabStats() {
    const cards = Object.values(S.words);
    return { total: cards.length, learned: cards.filter(c => c.reviews > 0).length, mastered: cards.filter(c => mastery(c) >= 70).length,
      due: cards.filter(c => c.due <= today()).length, forgotten: cards.filter(c => (c.lapses || 0) >= 2) };
  }

  // ------------------------------------------------------------------ questions
  function grammarQ(id, i) {
    const t = G[id], ex = t.exercises[i];
    const base = { id: `g:${id}:${i}`, skill: "grammar", topic: id, level: t.level };
    if (ex[0] === "mc") {
      const order = shuffle([...ex[2].keys()]);
      return Object.assign(base, { type: "mc", prompt: ex[1], options: order.map(k => ex[2][k]), answer: order.indexOf(ex[3]), explain: ex[4], correct_text: ex[2][ex[3]] });
    }
    return Object.assign(base, { type: ex[0], prompt: ex[1], accepted: ex[2], explain: ex[3], hint: ex[0] === "fix" ? "Write the corrected sentence." : "Type the missing word(s)." });
  }
  function grammarQs(ids, n, onlyMC) {
    const pool = []; ids.forEach(id => G[id].exercises.forEach((ex, i) => { if (!onlyMC || ex[0] === "mc") pool.push([id, i]); }));
    return shuffle(pool).slice(0, n).map(([id, i]) => grammarQ(id, i));
  }
  function vocabQ(w, level) {
    level = level || w.level;
    let same = C.vocab.filter(x => x.key !== w.key && x.pos.split("/")[0] === w.pos.split("/")[0]);
    if (same.length < 3) same = C.vocab.filter(x => x.key !== w.key);
    const d = sample(same, 3);
    const mode = levelIdx(level) <= 1 ? "darija" : (Math.random() < .5 ? "definition" : "word");
    let prompt, correct, options;
    if (mode === "darija") { prompt = `What does \u201c${w.word}\u201d mean?`; correct = w.darija; options = [w.darija, ...d.map(x => x.darija)]; }
    else if (mode === "definition") { prompt = `Choose the best definition of \u201c${w.word}\u201d.`; correct = w.definition; options = [w.definition, ...d.map(x => x.definition)]; }
    else { prompt = `Which word matches: \u201c${w.definition}\u201d?`; correct = w.word; options = [w.word, ...d.map(x => x.word)]; }
    options = shuffle(options);
    return { id: `v:${w.key}`, type: "mc", skill: "vocabulary", topic: w.topic, level: w.level, word_key: w.key, prompt, options,
      answer: options.indexOf(correct), explain: `${w.word} = ${w.darija}. ${w.example}`, correct_text: correct };
  }
  const vocabQs = (words, n, level) => shuffle(words).slice(0, n).map(w => vocabQ(w, level));
  function readingQs(r) {
    return r.questions.map(([q, opts, ans], i) => { const o = shuffle([...opts.keys()]);
      return { id: `r:${r.id}:${i}`, type: "mc", skill: "reading", level: r.level, passage_id: r.id, passage_title: r.title, passage: r.text,
        prompt: q, options: o.map(k => opts[k]), answer: o.indexOf(ans), explain: `Answer: ${opts[ans]}`, correct_text: opts[ans] }; });
  }
  function listenQ(it) {
    if (it.dictation) return { id: `l:${it.id}`, type: "dictation", skill: "listening", level: it.level, text: it.text, prompt: "Listen and write exactly what you hear.", accepted: [it.text], explain: `Text: ${it.text}` };
    const o = shuffle([...it.options.keys()]);
    return { id: `l:${it.id}`, type: "listen_mc", skill: "listening", level: it.level, text: it.text, prompt: it.question, options: o.map(k => it.options[k]),
      answer: o.indexOf(it.answer), explain: `Audio: \u201c${it.text}\u201d`, correct_text: it.options[it.answer] };
  }
  const dictQ = (s, level) => ({ id: `d:${level}`, type: "dictation", skill: "listening", level, text: s, prompt: "Listen and write exactly what you hear.", accepted: [s], explain: `Text: ${s}` });
  const speakQ = (s, level) => ({ id: `s:${level}`, type: "speak", skill: "speaking", level, target: s, text: s, prompt: "Listen, then say this sentence aloud.", explain: `Target: ${s}` });
  const MINS = { A0: 6, A1: 12, A2: 20, B1: 35, B2: 50 }, MINW = { A0: 15, A1: 35, A2: 60, B1: 100, B2: 140 };
  const speakFreeQ = (p, level) => ({ id: `sf:${level}`, type: "speak_free", skill: "speaking", level, prompt: p, min_words: MINS[level], explain: "Scored on length, accuracy and range (estimated)." });
  const writeQ = (p, level) => ({ id: `w:${level}`, type: "write", skill: "writing", level, prompt: p, min_words: MINW[level], explain: "Scored on length, accuracy, organisation and range (estimated)." });
  const levelGrammar = l => C.grammar.filter(t => t.level === l).map(t => t.id);
  const levelWords = l => C.vocab.filter(w => w.level === l);
  const levelListen = l => C.listening.filter(x => x.level === l);
  const levelReadings = l => C.readings.filter(x => x.level === l);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function weakTopics(level) {
    const weak = Object.entries(S.grammar).filter(([id, g]) => G[id] && g.mastery < 70).sort((a, b) => a[1].mastery - b[1].mastery).map(([id]) => id);
    return [...new Set(weak.concat(levelGrammar(level)))].slice(0, 6);
  }
  function buildQuiz(kind, ref, level) {
    let qs = []; const u = S.user;
    if (kind === "lesson") {
      const l = L[ref]; level = l.level;
      if (l.grammar_id) qs = G[l.grammar_id].exercises.map((_, i) => grammarQ(l.grammar_id, i));
      if (l.vocab_topic) qs = qs.concat(vocabQs(C.vocab.filter(w => w.topic === l.vocab_topic), l.grammar_id ? 3 : 7, l.level));
      if (l.listening_id) qs.push(listenQ(LISTEN[l.listening_id]));
      if (l.repeat_sentences.length) qs.push(dictQ(l.repeat_sentences[0], l.level));
    } else if (kind === "placement") {
      LEVELS.forEach(lv => {
        qs = qs.concat(grammarQs(levelGrammar(lv), 4, true), vocabQs(levelWords(lv), 1, lv));
        const it = levelListen(lv).filter(x => !x.dictation); if (it.length) qs.push(listenQ(pick(it)));
      });
    } else if (["daily", "weekly", "monthly"].includes(kind)) {
      level = u.level; const [g, v, r, l, w, s] = { daily: [3, 4, 0, 1, 0, 0], weekly: [6, 4, 1, 2, 1, 0], monthly: [8, 6, 1, 3, 1, 2] }[kind];
      qs = grammarQs(weakTopics(level), g);
      let words = dueCards().filter(c => !c.custom && V[c.key]).map(c => V[c.key]).slice(0, v);
      if (words.length < v) words = words.concat(shuffle(levelWords(level).filter(x => !words.includes(x))).slice(0, v - words.length));
      qs = qs.concat(words.map(x => vocabQ(x, level)));
      if (r && levelReadings(level).length) qs = qs.concat(readingQs(pick(levelReadings(level))));
      qs = qs.concat(shuffle(levelListen(level)).slice(0, l).map(listenQ));
      if (w) qs.push(writeQ(pick(C.writingPrompts[level]), level));
      if (s) { qs.push(speakQ(pick(levelListen(level)).text, level)); qs.push(speakFreeQ(pick(C.speakingPrompts[level]), level)); }
    } else if (kind === "level" || kind === "mock") {
      level = kind === "level" ? u.level : (level || u.level);
      qs = grammarQs(levelGrammar(level), 10).concat(vocabQs(levelWords(level), 8, level), readingQs(pick(levelReadings(level))), levelListen(level).map(listenQ));
      qs.push(writeQ(pick(C.writingPrompts[level]), level));
      const rep = shuffle(levelGrammar(level).flatMap(id => G[id].positive.map(p => p[0])));
      rep.slice(0, 2).forEach(sn => qs.push(speakQ(sn, level)));
      qs.push(speakFreeQ(pick(C.speakingPrompts[level]), level));
    } else if (kind === "grammar") {
      level = G[ref].level; qs = G[ref].exercises.map((_, i) => grammarQ(ref, i));
    }
    qs.forEach((q, i) => { q.n = i; });
    const id = uid(); S.sessions = { [id]: { id, kind, ref: ref || null, level, qs, answers: {}, created: Date.now() } }; save(true);
    return id;
  }

  // ------------------------------------------------------------------ writing evaluation (offline estimate)
  const CONN = { A0: ["and", "but"], A1: ["and", "but", "because", "then", "so"], A2: ["because", "so", "then", "after that", "when", "while", "but"],
    B1: ["however", "although", "because", "for example", "in my opinion", "first", "finally", "so", "also"],
    B2: ["however", "although", "despite", "therefore", "moreover", "in addition", "whereas", "as a result", "on the other hand", "nevertheless", "in conclusion"] };
  function evaluateWriting(text, level, minWords) {
    text = (text || "").trim(); const words = text.match(/[A-Za-z']+/g) || []; const n = words.length;
    if (!n) return { score: 0, feedback: ["No answer was given."], corrections: [], estimated: true };
    const sentences = text.split(/[.!?]+/).filter(s => s.trim());
    const [corrected, corrections] = correctText(text);
    const length = Math.min(1, n / Math.max(1, minWords));
    const accuracy = Math.max(0, 1 - 8 * corrections.length / Math.max(n, 10));
    const uniq = new Set(words.map(w => w.toLowerCase())).size;
    const diversity = n >= 10 ? Math.min(1, (uniq / n) / .6) : .7;
    const low = text.toLowerCase(); const conns = CONN[level].filter(c => new RegExp("\\b" + c + "\\b").test(low));
    const org = Math.min(1, .4 + .2 * conns.length + (sentences.length >= 3 ? .2 : 0));
    const caps = sentences.filter(s => /^[A-Z]/.test(s.trim())).length / Math.max(1, sentences.length);
    let score = 100 * (.25 * length + .45 * accuracy + .12 * diversity + .13 * org + .05 * caps);
    if (corrections.length) score = Math.min(score, 100 - 6 * corrections.length);
    score = Math.min(score, 92);
    const fb = [];
    if (length < 1) fb.push(`Write more: ${n} words, target at least ${minWords}.`);
    if (corrections.length) fb.push(`${corrections.length} grammar issue(s) found. Check the corrections.`);
    if (conns.length < 2 && ["A2", "B1", "B2"].includes(level)) fb.push("Use more linking words, for example: " + CONN[level].slice(0, 4).join(", ") + ".");
    if (diversity < .8 && n >= 20) fb.push("Vary your vocabulary and avoid repeating the same words.");
    if (!fb.length) fb.push("Well organised and accurate for this level. Keep going.");
    return { score: Math.round(score), feedback: fb, corrections, corrected, estimated: true };
  }

  // ------------------------------------------------------------------ grading
  function gradeQ(q, a) {
    const t = q.type;
    if (t === "mc" || t === "listen_mc") { const ok = +a === q.answer && a !== undefined && a !== null && a !== ""; return { score: ok ? 1 : 0, correct: ok, feedback: q.explain || "", answer: q.correct_text }; }
    if (t === "fill" || t === "fix") { const ok = equivalent(String(a || ""), q.accepted); return { score: ok ? 1 : 0, correct: ok, feedback: q.explain || "", answer: q.accepted[0] }; }
    if (t === "dictation") { const r = compare(q.text, a || ""); return { score: r.score / 100, correct: r.score >= 85, feedback: q.explain, answer: q.text }; }
    if (t === "speak") { const r = compare(q.target, a || ""); return { score: r.score / 100, correct: r.score >= 75, feedback: `Recognised ${r.matched}/${r.total} words.`, answer: q.target }; }
    const res = evaluateWriting(String(a || ""), q.level, q.min_words);
    return { score: res.score / 100, correct: res.score >= 60, feedback: res.feedback.join(" ") + " (Offline estimate.)", corrections: res.corrections.slice(0, 6) };
  }
  const TIPS = { grammar: "Revise this level's grammar topics and redo the exercises you missed.", vocabulary: "Do your word review every day and add the words you missed.",
    reading: "Read the lesson texts again and answer without looking back first.", listening: "Listen at normal speed, then slowly, then write what you hear.",
    writing: "Write a short text every day in Practice mode and study the corrections.", speaking: "Speak every day: full sentences, and use the scenario phrases." };
  const KIND = { lesson: "Lesson quiz", placement: "Placement test", daily: "Daily quiz", weekly: "Weekly assessment", monthly: "Monthly assessment",
    level: "End-of-level exam", mock: "Mock CEFR assessment", grammar: "Grammar practice" };
  const XPK = { lesson: 30, placement: 40, daily: 15, weekly: 40, monthly: 60, level: 80, mock: 50, grammar: 10 };
  const nextLevel = l => LEVELS[levelIdx(l) + 1] || null;

  function finishQuiz(sid) {
    const s = S.sessions[sid]; if (!s || s.done) return null;
    const results = s.qs.map(q => Object.assign(gradeQ(q, s.answers[q.n]), { q }));
    const bySkill = {}, byTopic = {};
    results.forEach(r => {
      (bySkill[r.q.skill] = bySkill[r.q.skill] || []).push(r.score);
      if (r.q.skill === "grammar" && r.q.topic) (byTopic[r.q.topic] = byTopic[r.q.topic] || []).push(r.score);
      if (!r.correct && r.q.skill === "grammar") {
        let given = s.answers[r.q.n]; if (r.q.options && given !== undefined && given !== "") given = r.q.options[+given];
        const gt = given === undefined || given === "" ? "(no answer)" : String(given);
        const orig = r.q.type === "fix" && given ? gt : (r.q.prompt.includes("___") && given ? r.q.prompt.replace("___", gt) : `${r.q.prompt} [${gt}]`);
        let corr = r.answer || ""; if (r.q.type === "fill" && r.q.prompt.includes("___")) corr = r.q.prompt.replace("___", corr);
        S.mistakes.push({ id: uid(), category: r.q.topic, original: orig.slice(0, 400), corrected: corr, explanation: r.q.explain, source: "quiz", resolved: false, t: Date.now() });
      }
      if (r.q.skill === "vocabulary" && r.q.word_key) { const c = S.words[r.q.word_key] || (S.words[r.q.word_key] = newCard(r.q.word_key)); schedule(c, r.correct ? 2 : 0); }
    });
    const skills = Object.fromEntries(Object.entries(bySkill).map(([k, v]) => [k, Math.round(v.reduce((a, b) => a + b, 0) / v.length * 1000) / 10]));
    const overall = Math.round(results.reduce((a, r) => a + r.score, 0) / results.length * 1000) / 10;
    const w = { lesson: 1, daily: .8, weekly: 1.5, monthly: 2, level: 3, mock: 2.5, placement: 2, grammar: .7 }[s.kind] || 1;
    Object.entries(skills).forEach(([k, v]) => recordSkill(k, v, s.kind, w));
    Object.entries(byTopic).forEach(([t, v]) => updateGrammar(t, v.reduce((a, b) => a + b, 0) / v.length, v.length));
    let passed = false, message = "";
    if (s.kind === "lesson") {
      passed = overall >= RULES.LESSON_PASS;
      const lp = S.lessons[s.ref] || (S.lessons[s.ref] = { status: "started", best: 0, attempts: 0 });
      lp.attempts++; lp.best = Math.max(lp.best, Math.round(overall));
      if (passed && lp.status !== "completed") { lp.status = "completed"; lp.completedAt = Date.now(); }
      message = passed ? "Lesson completed." : `You need ${RULES.LESSON_PASS}% to complete this lesson. Review the explanation and try again.`;
    } else if (s.kind === "placement") {
      const acc = {}; results.forEach(r => (acc[r.q.level] = acc[r.q.level] || []).push(r.score));
      let placed = "A0";
      for (const lv of LEVELS) { const v = acc[lv]; if (v && v.reduce((a, b) => a + b, 0) / v.length >= .7) placed = nextLevel(lv) || lv; else break; }
      S.user.level = placed; S.user.placementDone = true;
      message = `Your placement result suggests starting at ${placed}. This sets your study level only. A level is certified only by passing its end-of-level exam.`;
    } else if (s.kind === "level") {
      const missing = CORE.filter(k => skills[k] === undefined);
      const okSkills = CORE.every(k => (skills[k] || 0) >= RULES.PASS_PER_SKILL);
      passed = overall >= RULES.PASS_OVERALL && okSkills && !missing.length;
      if (passed) {
        const nx = nextLevel(s.level); if (nx && levelIdx(S.user.level) <= levelIdx(s.level)) S.user.level = nx;
        message = `Congratulations. You passed the ${s.level} exam with ${overall}% and at least ${RULES.PASS_PER_SKILL}% in every skill. ${s.level} is now certified` + (nx ? ` and ${nx} is unlocked.` : ". You have demonstrated B2 across all skills.");
      } else {
        const weak = CORE.filter(k => (skills[k] || 0) < RULES.PASS_PER_SKILL);
        message = `Not passed yet (${overall}%). You need ${RULES.PASS_OVERALL}% overall and ${RULES.PASS_PER_SKILL}% in every skill. Skills below the requirement: ${weak.join(", ") || "none"}.`;
      }
    } else { passed = overall >= 70; message = `${KIND[s.kind]} finished: ${overall}%.`; }
    const fbSkills = Object.entries(skills).sort((a, b) => a[1] - b[1]).map(([k, v]) => ({ skill: SKILL_LABELS[k] || k, score: v,
      status: v < 60 ? "needs work" : v < 75 ? "almost" : "good", tip: v >= 75 ? "Solid. Keep practising to maintain it." : TIPS[k] || "" }));
    const review = results.map(r => ({ prompt: (r.q.prompt || "").slice(0, 200), type: r.q.type, correct: r.correct, score: Math.round(r.score * 100),
      given: r.q.options && s.answers[r.q.n] !== undefined && s.answers[r.q.n] !== "" ? r.q.options[+s.answers[r.q.n]] : s.answers[r.q.n], answer: r.answer, feedback: (r.feedback || "").slice(0, 400),
      corrections: (r.corrections || []).map(c => ({ original: c.original, corrected: c.corrected })) }));
    const res = { id: uid(), kind: s.kind, level: s.level, ref: s.ref, score: overall, passed: s.kind === "placement" ? false : passed,
      skills, message, fb: fbSkills, review, t: Date.now() };
    S.results.push(res); s.done = true; delete S.sessions[sid];
    addXP((XPK[s.kind] || 10) * (overall >= 50 ? 1 : .5)); save(true);
    return res;
  }

  // ------------------------------------------------------------------ analytics
  function skillScores(since, until) {
    const out = {};
    Object.keys(SKILL_LABELS).forEach(k => {
      const evs = S.events.filter(e => e.skill === k && (!since || e.t >= since) && (!until || e.t < until)).slice(-25).reverse();
      if (!evs.length) { out[k] = null; return; }
      let num = 0, den = 0; evs.forEach((e, i) => { const w = (e.weight || 1) * Math.pow(.92, i); num += e.score * w; den += w; });
      out[k] = Math.round(num / den * 10) / 10;
    });
    return out;
  }
  function lessonCompletion(level) {
    const ls = C.lessons.filter(l => l.level === level);
    return [ls.filter(l => (S.lessons[l.id] || {}).status === "completed").length, ls.length];
  }
  function grammarOverview() {
    const rows = Object.entries(S.grammar).filter(([id]) => G[id]).map(([id, g]) => ({ id, title: G[id].title, level: G[id].level, mastery: g.mastery, attempts: g.attempts }));
    return [rows, rows.length ? rows.reduce((a, r) => a + r.mastery, 0) / rows.length : null];
  }
  function recurringMistakes(minCount = 2, days = 45) {
    const since = Date.now() - days * 864e5; const rows = S.mistakes.filter(m => !m.resolved && m.t >= since);
    const counts = {}; rows.forEach(m => { counts[m.category] = (counts[m.category] || 0) + 1; });
    return Object.entries(counts).filter(([, n]) => n >= minCount).sort((a, b) => b[1] - a[1])
      .map(([c, n]) => ({ category: c, label: catLabel(c), count: n, example: rows.filter(m => m.category === c).sort((a, b) => b.t - a.t)[0] }));
  }
  const recommended = () => C.lessons.find(l => l.level === S.user.level && (S.lessons[l.id] || {}).status !== "completed") || null;
  function b2Estimate() {
    const cert = new Set(certifiedLevels()), sc = skillScores(); const core = CORE.map(k => sc[k]).filter(v => v !== null);
    const readiness = core.length ? core.reduce((a, b) => a + b, 0) / core.length / 100 : 0, coverage = core.length / CORE.length;
    let total = 0;
    for (const lv of LEVELS) {
      if (cert.has(lv)) total += 20;
      else if (lv === S.user.level) { const [d, n] = lessonCompletion(lv); total += 20 * (.6 * (n ? d / n : 0) + .4 * readiness * coverage); break; }
      else if (levelIdx(lv) < levelIdx(S.user.level)) total += 17;
    }
    if (!cert.has("B2")) total = Math.min(total, 99);
    return Math.round(total);
  }
  function readiness(level) {
    const [d, n] = lessonCompletion(level), sc = skillScores();
    return { done: d, total: n, ratio: n ? d / n : 0, missing: CORE.filter(k => sc[k] === null).map(k => SKILL_LABELS[k]),
      weak: CORE.filter(k => sc[k] !== null && sc[k] < 60).map(k => `${SKILL_LABELS[k]} (${Math.round(sc[k])}%)`) };
  }
  const SKILL_URL = { grammar: "#/grammar", vocabulary: "#/vocab/review", reading: "#/lessons", writing: "#/tutor/practice", listening: "#/listening", speaking: "#/speaking", pronunciation: "#/speaking" };
  function weaknessBars(sc) {
    const bars = [];
    CORE.concat(["pronunciation"]).forEach(k => { if (sc[k] !== null && sc[k] < 75) bars.push({ label: SKILL_LABELS[k], value: Math.round(sc[k]), url: SKILL_URL[k] }); });
    grammarOverview()[0].forEach(g => { if (g.mastery < 75 && g.attempts >= 2 && levelIdx(g.level) <= levelIdx(S.user.level)) bars.push({ label: g.title, value: Math.round(g.mastery), url: `#/grammar/${g.id}` }); });
    return bars.sort((a, b) => a.value - b.value).slice(0, 4);
  }
  function weaknessList() {
    const sc = skillScores(), items = [];
    CORE.concat(["pronunciation"]).forEach(k => {
      if (sc[k] === null) items.push({ title: `${SKILL_LABELS[k]}: not assessed yet`, detail: "Do an activity so the app can measure this skill.", p: 2 });
      else if (sc[k] < 65) items.push({ title: `${SKILL_LABELS[k]} is weak (${Math.round(sc[k])}%)`, detail: "Practise this skill a little every day this week.", p: 3 + (65 - sc[k]) / 20 });
    });
    recurringMistakes().slice(0, 4).forEach(m => items.push({ title: `Repeated mistake: ${m.label} (${m.count}x)`, detail: `\u201c${(m.example.original || "").slice(0, 70)}\u201d \u2192 \u201c${(m.example.corrected || "").slice(0, 70)}\u201d`, p: 3 + m.count / 3 }));
    const vs = vocabStats(); if (vs.forgotten.length) items.push({ title: `${vs.forgotten.length} word(s) you keep forgetting`, detail: vs.forgotten.slice(0, 6).map(c => cardInfo(c).word).join(", "), p: 2.4 });
    return items.sort((a, b) => b.p - a.p);
  }
  function weekScores(mondayStr) {
    const start = new Date(mondayStr + "T00:00:00").getTime(), end = start + 7 * 864e5, t = today();
    const buckets = [[], [], [], [], [], [], []];
    S.events.forEach(e => { if (e.t >= start && e.t < end) buckets[Math.floor((e.t - start) / 864e5)].push(e.score); });
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => {
      const d = addDays(mondayStr, i), v = buckets[i];
      return { label, date: d, score: v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null, activities: v.length,
        xp: (S.activity[d] || {}).xp || 0, future: d > t, today: d === t };
    });
    const sc = days.filter(d => d.score !== null);
    return { days, average: sc.length ? Math.round(sc.reduce((a, d) => a + d.score, 0) / sc.length) : null, active: days.filter(d => d.xp > 0).length };
  }
  function weeklyTrend() {
    const out = []; const now = Date.now();
    for (let i = 7; i >= 0; i--) {
      const from = now - (i + 1) * 7 * 864e5, to = now - i * 7 * 864e5;
      const v = S.events.filter(e => CORE.includes(e.skill) && e.t >= from && e.t < to).map(e => e.score);
      out.push(v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null);
    }
    return out;
  }
  function learningPath() {
    const lvl = S.user.level, ls = C.lessons.filter(l => l.level === lvl), done = id => (S.lessons[id] || {}).status === "completed";
    const items = []; const cur = ls.find(l => !done(l.id)); const comp = ls.filter(l => done(l.id));
    if (comp.length) items.push({ lesson: comp[comp.length - 1], status: "completed" });
    if (cur) { items.push({ lesson: cur, status: "current" }); const nx = ls[ls.indexOf(cur) + 1]; if (nx) items.push({ lesson: nx, status: done(nx.id) ? "completed" : "upcoming" }); }
    const nl = nextLevel(lvl); if (nl) items.push({ lesson: C.lessons.find(l => l.level === nl), status: "locked", reason: `Opens after you pass the ${lvl} exam` });
    return items.slice(0, 4);
  }
  function pace() {
    const remaining = C.lessons.filter(l => levelIdx(l.level) >= levelIdx(S.user.level) && (S.lessons[l.id] || {}).status !== "completed").length;
    const since = Date.now() - 28 * 864e5; const recent = Object.values(S.lessons).filter(p => p.completedAt && p.completedAt >= since).map(p => p.completedAt);
    let perWeek = 0; if (recent.length) perWeek = recent.length / Math.max(1, (Date.now() - Math.min(...recent)) / (7 * 864e5));
    return { remaining, perWeek: Math.round(perWeek * 10) / 10, weeks: perWeek > 0 ? Math.ceil(remaining / perWeek) : null };
  }
  function dashboard() {
    const sc = skillScores(), t = new Date(); const monday = addDays(today(), -((t.getDay() + 6) % 7));
    const vs = vocabStats(), [gm, gavg] = grammarOverview(); const [done, total] = lessonCompletion(S.user.level);
    const weekStartTs = new Date(monday + "T00:00:00").getTime();
    return {
      level: { code: S.user.level, name: C.levelInfo[S.user.level].name, certified: certifiedLevel(), placement: S.user.placementDone, index: levelIdx(S.user.level) },
      streak: streak(), todayXP: todayXP(),
      vocab: { learned: vs.learned, mastered: vs.mastered, due: vs.due, newThisWeek: Object.values(S.words).filter(c => c.reviews > 0 && new Date(c.introduced + "T00:00:00").getTime() >= weekStartTs).length },
      grammar: { avg: gavg === null ? null : Math.round(gavg), topics: gm.length, total: C.grammar.length },
      speaking: sc.speaking === null ? null : Math.round(sc.speaking),
      weeks: { this: weekScores(monday), last: weekScores(addDays(monday, -7)) },
      path: learningPath(), next: recommended(), weak: weaknessBars(sc), anyScores: Object.values(sc).some(v => v !== null),
      b2: b2Estimate(), pace: pace(), trend: weeklyTrend(), done, total,
    };
  }
  function notifications() {
    const n = []; if (!S.user.placementDone) n.push({ title: "Take the placement test", detail: "It sets the level you start from.", url: "#/placement" });
    const due = vocabStats().due; if (due) n.push({ title: `${due} word${due > 1 ? "s" : ""} to review`, detail: "Review on time so you don't forget them.", url: "#/vocab/review" });
    const xp = todayXP(); if (xp < S.user.dailyGoal) n.push({ title: "Daily goal not reached yet", detail: `${xp} of ${S.user.dailyGoal} XP today.`, url: "#/dashboard" });
    const r = readiness(S.user.level); if (r.total && r.done === r.total) n.push({ title: `Ready for the ${S.user.level} exam`, detail: "You finished every lesson of this level.", url: "#/tests" });
    const rm = recurringMistakes(); if (rm.length) n.push({ title: `Repeated mistake: ${rm[0].label}`, detail: "Fix it in revision mode.", url: "#/tutor/revision" });
    return n;
  }
  function weeklyPlan() {
    const weak = []; weaknessList().forEach(w => { const k = Object.keys(SKILL_LABELS).find(s => w.title.startsWith(SKILL_LABELS[s])); if (k && !weak.includes(k)) weak.push(k); });
    ["speaking", "listening", "grammar", "writing", "pronunciation", "reading"].forEach(s => { if (!weak.includes(s)) weak.push(s); });
    const tasks = { grammar: ["Grammar: exercises on your weakest topic", "#/grammar"], vocabulary: ["Vocabulary: review + new words", "#/vocab/review"],
      reading: ["Reading: one lesson text + questions", "#/lessons"], writing: ["Writing: short text with the teacher", "#/tutor/practice"],
      listening: ["Listening: recordings and dictation", "#/listening"], speaking: ["Speaking: a 10-minute conversation", "#/speaking"],
      pronunciation: ["Pronunciation: one sound set", "#/speaking"], fluency: ["Speaking: a 10-minute conversation", "#/speaking"] };
    const upcoming = C.lessons.filter(l => l.level === S.user.level && (S.lessons[l.id] || {}).status !== "completed").slice(0, 4);
    const lessonDays = { 0: 0, 1: 1, 3: 2, 4: 3 };
    return ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day, i) => {
      let ts = [{ title: "Word review", url: "#/vocab/review", min: 10 }];
      if (lessonDays[i] !== undefined && upcoming[lessonDays[i]]) ts.push({ title: `Lesson: ${upcoming[lessonDays[i]].title}`, url: `#/lesson/${upcoming[lessonDays[i]].id}`, min: 25 });
      const [tt, uu] = tasks[weak[i % weak.length]]; ts.push({ title: tt, url: uu, min: 15 });
      if (i === 3) ts.push({ title: "Revision: fix past mistakes", url: "#/tutor/revision", min: 10 });
      if (i === 6) ts = [{ title: "Weekly assessment", url: "#/tests", min: 25 }, { title: "Read your progress report", url: "#/progress", min: 5 }];
      return { day, tasks: ts, total: ts.reduce((a, x) => a + x.min, 0) };
    });
  }

  // ------------------------------------------------------------------ offline teacher
  const MODES = { learn: ["Learn", "Ask about any grammar point or word. Explanations in Darija with English examples."],
    practice: ["Practice", "Short exercises from your weak points. Write a sentence and get corrections."],
    grammar: ["Grammar", "Focused grammar drills with explanations of every mistake."],
    vocabulary: ["Vocabulary", "Translate and use words from your deck. Forgotten words come back more."],
    exam: ["Exam", "Exam-style questions at your level, graded immediately."],
    revision: ["Revision", "Fix the mistakes you made before until they stop coming back."] };
  const KW = { "present simple": "present_simple", "present continuous": "present_continuous", "past simple": "past_simple", "simple past": "past_simple",
    "was were": "past_be", "past continuous": "past_continuous", "present perfect continuous": "present_perfect_continuous", "present perfect": "present_perfect",
    "since": "present_perfect", "past perfect": "past_perfect", "going to": "going_to", "will": "will_future", "future": "will_future",
    "future perfect": "future_perfect_continuous", "comparative": "comparatives", "superlative": "comparatives", "must": "modals_obligation",
    "have to": "modals_obligation", "should": "modals_obligation", "used to": "used_to", "gerund": "gerund_infinitive", "infinitive": "gerund_infinitive",
    "conditional": "first_conditional", "if": "first_conditional", "second conditional": "second_conditional", "if i were": "second_conditional",
    "third conditional": "third_mixed_conditional", "passive": "passive_basic", "reported": "reported_speech", "relative": "relative_clauses",
    "opinion": "opinions_agreeing", "agree": "opinions_agreeing", "wish": "wishes", "phrasal": "phrasal_verbs", "although": "linking_words",
    "however": "linking_words", "despite": "linking_words", "might have": "modals_deduction", "must have": "modals_deduction", "article": "articles_plurals",
    "a an": "articles_plurals", "plural": "articles_plurals", "there is": "demonstratives_there_is", "to be": "verb_to_be", "am is are": "verb_to_be",
    "pronoun": "pronouns_possessives", "his her": "pronouns_possessives", "have has": "have_got", "can": "can_ability", "question": "wh_questions",
    "some any": "countable_quantifiers", "much many": "countable_quantifiers", "in on at": "prepositions_time_place", "preposition": "prepositions_movement",
    "always": "adverbs_frequency", "alphabet": "alphabet", "spell": "alphabet", "causative": "passive_advanced",
    "الماضي": "past_simple", "المضارع": "present_simple", "المستقبل": "will_future", "المبني للمجهول": "passive_basic", "الشرط": "first_conditional", "المقارنة": "comparatives" };
  const TRIG = ["explain", "what is", "what's", "how do", "how to", "difference", "rule", "grammar", "شرح", "شنو", "كيفاش", "علاش", "الفرق", "?"];
  function findTopic(text) {
    const low = (text || "").toLowerCase(); if (low.split(/\s+/).length > 6 && !TRIG.some(t => low.includes(t))) return null;
    for (const k of Object.keys(KW).sort((a, b) => b.length - a.length)) if (new RegExp("(^|[^\\w\u0600-\u06FF])" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^\\w\u0600-\u06FF]|$)").test(low)) return KW[k];
    return null;
  }
  function explainTopic(t, dm) {
    const L2 = [`**${t.title}** (${t.level})`]; if (dm !== "minimal") L2.push(t.darija); if (dm !== "full") L2.push(t.summary);
    L2.push("**Structure**"); t.structure.forEach(s => L2.push(`- ${s}`)); L2.push("**Examples**");
    t.positive.slice(0, 2).concat(t.negative.slice(0, 1), t.questions.slice(0, 1)).forEach(([en, dr]) => { L2.push(`- ${en}`); if (dm !== "minimal") L2.push(`> ${dr}`); });
    if (t.mistakes.length) { const [w, r, why] = t.mistakes[0]; L2.push(`**Common mistake:** ~~${w}~~ \u2192 ${r}`); if (dm !== "minimal") L2.push(`> ${why}`); }
    return L2.join("\n");
  }
  function fmtCorr(c, dm) { if (!c.length) return ""; const o = ["**Corrections**"]; c.slice(0, 5).forEach(x => { o.push(`~~${x.original}~~ \u2192 **${x.corrected}**`); o.push(`> ${dm === "minimal" ? x.english : x.darija}`); }); return o.join("\n"); }
  const mcText = q => `${q.prompt}\n${q.options.map((o, i) => `${"abcd"[i]}) ${o}`).join("\n")}\n\nAnswer with a, b or c.`;
  function checkEx(q, msg) {
    if (q.type === "mc") { const m = /^\s*([a-d])\b/i.exec(msg); const g = m ? "abcd".indexOf(m[1].toLowerCase()) : q.options.findIndex(o => normalize(o).join(" ") === normalize(msg).join(" ")); return [g === q.answer, q.options[q.answer]]; }
    return [equivalent(msg, q.accepted), q.accepted[0]];
  }
  const ACK = ["Thanks.", "I see.", "Good.", "Okay.", "Interesting.", "Great, thank you.", "Nice."];
  function teacher(mode, msg, scenarioId) {
    const st = S.tutor[mode + ":" + (scenarioId || "")] || (S.tutor[mode + ":" + (scenarioId || "")] = {});
    const dm = darijaMode(); const [corrected, corr] = correctText(msg); let graded = null; const parts = []; let speak = "";
    const weakIds = () => { const w = Object.entries(S.grammar).filter(([id, g]) => G[id] && g.mastery < 70).sort((a, b) => a[1].mastery - b[1].mastery).map(([id]) => id).slice(0, 3); return w.concat(levelGrammar(S.user.level)); };
    const newEx = ids => { ids = ids || weakIds(); const tid = pick(ids.slice(0, 6)); const t = G[tid]; const q = grammarQ(tid, Math.floor(Math.random() * t.exercises.length)); st.pending = q;
      return `**Exercise: ${t.title}**\n` + (q.type === "mc" ? mcText(q) : `${q.prompt}\n\n${q.hint}`); };
    const gradePending = () => { const q = st.pending; if (!q) return null; delete st.pending; const [ok, right] = checkEx(q, msg); graded = [q, ok ? 1 : 0];
      return ok ? `Correct. ${q.explain || ""}` : `Not quite. The answer is **${right}**. ${q.explain || ""}`; };
    const low = msg.trim().toLowerCase();
    if (mode === "learn") {
      const g = gradePending(); if (g) parts.push(g, "Ask me about another topic, or type **next** for another question.");
      else {
        if (corr.length) parts.push(fmtCorr(corr, dm));
        const tid = findTopic(msg); const wk = V[low.replace(/[^a-z_ ]/g, "").trim().replace(/ /g, "_")];
        if (tid) { parts.push(explainTopic(G[tid], dm)); parts.push("**Quick check**\n" + newEx([tid]).split("\n").slice(1).join("\n")); speak = G[tid].positive[0][0]; }
        else if (wk) { parts.push(`**${wk.word}** (${wk.pos}): ${wk.darija}\n${wk.definition}\n\nExample: ${wk.example}` + (wk.synonyms ? `\nSynonyms: ${wk.synonyms}` : "")); speak = `${wk.word}. ${wk.example}`; }
        else if (["next", "another", "more", "start"].includes(low)) parts.push(newEx());
        else if (corr.length) parts.push("Try writing the sentence again with the corrections.");
        else if (msg.split(/\s+/).length >= 3 && /[a-z]/i.test(msg)) parts.push("Your sentence looks correct to the offline checker. Good work.\n\nAsk me about a grammar point (for example *present perfect*, *since*, *passive*) or a word (for example *deadline*).");
        else parts.push("Ask me about a grammar point (for example *present perfect*, *a an*, *if*, *passive*) or a word, and I'll explain it in Darija with examples. Type **next** for a quick exercise.");
      }
    } else if (mode === "grammar") {
      const g = gradePending(); if (g) parts.push(g); else if (corr.length) parts.push(fmtCorr(corr, dm));
      const tid = !g ? findTopic(msg) : null; if (tid) { parts.push(explainTopic(G[tid], dm)); parts.push(newEx([tid])); } else parts.push(newEx());
    } else if (mode === "practice") {
      const g = gradePending(); if (g) parts.push(g);
      else if (corr.length) { parts.push(fmtCorr(corr, dm)); parts.push(`**Corrected:** ${corrected}`); }
      else if (msg.split(/\s+/).length >= 4) parts.push("No mistakes detected by the offline checker. Well done.");
      parts.push(newEx());
    } else if (mode === "exam") {
      const g = gradePending(); if (g) { const sc = st.score || [0, 0]; sc[1]++; if (graded && graded[1]) sc[0]++; st.score = sc; parts.push(g + `\n\nScore so far: ${sc[0]}/${sc[1]}`); }
      parts.push(newEx(levelGrammar(S.user.level)));
    } else if (mode === "vocabulary") {
      if (st.vocab) { const w = V[st.vocab]; delete st.vocab;
        if (w) { const ok = equivalent(msg, [w.word]) || normalize(msg).includes(normalize(w.word)[0]); const c = S.words[w.key]; if (c) schedule(c, ok ? 2 : 0);
          parts.push((ok ? "Correct: " : "The word is: ") + `**${w.word}**. ${w.example}`); graded = [{ skill: "vocabulary" }, ok ? 1 : 0]; } }
      const due = dueCards().filter(c => V[c.key]); const w = due.length ? V[due[0].key] : pick(levelWords(S.user.level));
      st.vocab = w.key; parts.push(`**Translate into English:** ${w.darija}\n_Hint: ${w.definition}_`);
    } else if (mode === "revision") {
      if (st.rev) { const m = S.mistakes.find(x => x.id === st.rev); delete st.rev;
        if (m) { const ok = equivalent(msg, [m.corrected || ""]); if (ok) { m.resolved = true; parts.push(`Correct: **${m.corrected}**. This mistake is marked as fixed.`); } else parts.push(`Not yet. The correct version is **${m.corrected}**. ${m.explanation || ""}`); graded = [{ skill: "grammar", topic: m.category }, ok ? 1 : 0]; } }
      const m = S.mistakes.filter(x => !x.resolved && x.source !== "quiz").sort((a, b) => b.t - a.t)[0];
      if (m) { st.rev = m.id; parts.push(`**Revision: ${catLabel(m.category)}**\nCorrect this: \u201c${m.original}\u201d`); }
      else { const qm = S.mistakes.find(x => !x.resolved && x.source === "quiz" && G[x.category]);
        if (qm) { parts.push(`You had trouble with **${G[qm.category].title}**. Let's practise it.`); parts.push(newEx([qm.category])); qm.resolved = true; }
        else { parts.push("You have no open mistakes to revise. Excellent. Here is a review exercise:"); parts.push(newEx()); } }
    } else if (mode === "conversation") {
      const sc = SCEN[scenarioId] || SCEN.introduce_yourself; const idx = st.idx || 0;
      if (["repeat", "again", "عاود"].includes(low)) { const q = sc.questions[Math.max(0, idx - 1)]; return { reply: `Sure. ${q}`, speak: q, corr: [] }; }
      if (["simplify", "easier", "ما فهمتش"].includes(low)) { const q = sc.questions[Math.max(0, idx - 1)]; return { reply: `Let me say it more simply: **${q}**\nUseful phrase: ${sc.phrases[0][0]} (${sc.phrases[0][1]})`, speak: q, corr: [] }; }
      if (msg.trim() && (idx > 0 || corr.length) && low !== "start") {
        if (corr.length) { parts.push(fmtCorr(corr, dm)); parts.push(`A more natural way: **${corrected}**`); }
        else if (msg.split(/\s+/).length < 4) parts.push("Try to answer with a full sentence. For example: " + sc.phrases[Math.min(1, sc.phrases.length - 1)][0]);
        else parts.push(pick(ACK));
      }
      if (idx >= sc.questions.length) { st.idx = 0; parts.push("That's the end of this conversation. Well done. Type anything to start again, or choose another scenario."); speak = "Well done. That's the end of this conversation."; }
      else { const q = sc.questions[idx]; st.idx = idx + 1; parts.push(`**${q}**`); speak = q; }
    }
    // tracking
    if (corr.length) logMistakes(corr, mode);
    const en = msg.split(/\s+/).filter(w => /^[\x00-\x7F]+$/.test(w)).length;
    if (en >= 3) { const acc = Math.max(0, 100 - 20 * corr.length); recordSkill(st.voice ? "speaking" : "writing", acc, "tutor:" + mode, .4);
      if (mode === "conversation") recordSkill("fluency", Math.min(100, 40 + en * 4) * (.6 + .4 * acc / 100), "conversation", .5); }
    if (graded) { const [q, s] = graded; if (q.skill === "grammar" && q.topic && G[q.topic]) { updateGrammar(q.topic, s); recordSkill("grammar", s * 100, "tutor", .5); } else if (q.skill === "vocabulary") recordSkill("vocabulary", s * 100, "tutor", .5); }
    addXP(3); save();
    return { reply: parts.join("\n\n"), speak, corr };
  }
  function opening(mode, scenarioId) {
    if (mode === "conversation") { const sc = SCEN[scenarioId] || SCEN.introduce_yourself; return `**${sc.title}**\n${darijaMode() !== "minimal" ? sc.darija : sc.description}\n\nSay **start** (or press the microphone) when you are ready. Say **repeat** or **simplify** anytime.`; }
    return `**${MODES[mode][0]} mode.** ${MODES[mode][1]}`;
  }

  // ------------------------------------------------------------------ backup
  function exportData() { return JSON.stringify(Object.assign({}, S, { exported: new Date().toISOString() })); }
  function importData(text) {
    const d = JSON.parse(text); if (d.app !== "HIND ENGLISH AI" || !d.user) throw new Error("This file is not a HIND ENGLISH AI backup.");
    S = Object.assign(blank(), d); delete S.exported; save(true);
  }
  function resetAll() { localStorage.removeItem(KEY); load(); }

  window.E = {
    C, G, V, L, LISTEN, READ, SCEN, PRON, LEVELS, RULES, SKILL_LABELS, CORE, KIND, MODES,
    get S() { return S; }, save, createUser, darijaMode, certifiedLevels, certifiedLevel, unlocked, levelIdx,
    addXP, recordSkill, updateGrammar, logMistakes, streak, todayXP, compare, equivalent, correctText, catLabel,
    schedule, mastery, cardInfo, addWords, dailyNewWords, dueCards, vocabStats, newCard,
    buildQuiz, finishQuiz, evaluateWriting, skillScores, lessonCompletion, grammarOverview, recurringMistakes, recommended,
    b2Estimate, readiness, weaknessList, dashboard, notifications, weeklyPlan, teacher, opening, exportData, importData, resetAll, today, uid,
  };
})();
