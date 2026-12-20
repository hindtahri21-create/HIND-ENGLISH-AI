# -*- coding: utf-8 -*-
"""Rule-based English corrector focused on frequent errors of Darija / French / Arabic speakers.

Works fully offline. It does not catch everything (a real teacher or an AI provider
catches more), but every correction it makes comes with a Darija explanation and a
category, which is used to detect recurring mistakes.
"""
import re

IRREGULAR_BASE = {
    "went": "go", "saw": "see", "did": "do", "had": "have", "made": "make", "took": "take",
    "came": "come", "bought": "buy", "said": "say", "gave": "give", "got": "get", "ate": "eat",
    "wrote": "write", "spoke": "speak", "told": "tell", "found": "find", "thought": "think",
    "knew": "know", "left": "leave", "met": "meet", "ran": "run", "sent": "send", "began": "begin",
    "brought": "bring", "felt": "feel", "paid": "pay", "drove": "drive", "slept": "sleep",
}

PAST_PARTICIPLE = {"build": "built", "send": "sent", "make": "made", "write": "written", "do": "done",
                   "see": "seen", "go": "gone", "take": "taken", "give": "given", "speak": "spoken",
                   "cancel": "cancelled", "sign": "signed", "approve": "approved", "check": "checked",
                   "test": "tested", "design": "designed", "finish": "finished", "deliver": "delivered"}

THIRD_PERSON_VERBS = {
    "go": "goes", "do": "does", "have": "has", "work": "works", "live": "lives", "like": "likes",
    "want": "wants", "need": "needs", "study": "studies", "watch": "watches", "play": "plays",
    "make": "makes", "take": "takes", "speak": "speaks", "know": "knows", "think": "thinks",
    "say": "says", "come": "comes", "drive": "drives", "eat": "eats", "drink": "drinks",
    "read": "reads", "write": "writes", "love": "loves", "get": "gets", "use": "uses",
    "teach": "teaches", "rain": "rains", "cost": "costs", "mean": "means", "finish": "finishes", "start": "starts", "help": "helps", "design": "designs",
}

MODALS_AND_AUX = {"does", "did", "doesn't", "didn't", "can", "can't", "cannot", "will", "won't", "would",
                  "should", "must", "might", "may", "could", "let", "to", "not", "make", "help", "do", "don't",
                  "see", "watch", "hear", "saw", "heard", "makes", "made", "lets"}

JOBS = ["engineer", "teacher", "doctor", "student", "designer", "manager", "developer", "nurse",
        "architect", "technician", "accountant", "lawyer", "consultant", "intern", "employee", "assistant"]

NUMBER_WORDS = r"(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|many|a few)"


class Correction(dict):
    pass


def _c(category, original, corrected, darija, english):
    return Correction(category=category, original=original, corrected=corrected, darija=darija, english=english)


def _match_case(src, repl):
    if src[:1].isupper():
        return repl[:1].upper() + repl[1:]
    return repl


SIMPLE_RULES = [
    # (pattern, replacement, category, darija, english)
    (r"\b(I)\s*(?:am|'m)\s+not\s+agree\b", r"\1 don't agree", "agree_be",
     "agree فعل، ما كياخدش am. النفي: I don't agree.", "'Agree' is a verb: say 'I don't agree'."),
    (r"\b(I|we|they|you)\s*(?:am|'m|are|'re)\s+agree\b", r"\1 agree", "agree_be",
     "agree فعل: قولي I agree ماشي I am agree.", "'Agree' is a verb: 'I agree', not 'I am agree'."),
    (r"\b(he|she)\s+is\s+agree\b", r"\1 agrees", "agree_be",
     "agree فعل: she agrees.", "'Agree' is a verb: 'she agrees'."),
    (r"\b(I)\s+have\s+(\d+|twenty|thirty|forty)(\s+\w+)?\s+years(?!\s+of)\b(\s+old)?", r"\1 am \2\3 years old", "age_have",
     "العمر ف الإنجليزية كيتقال ب be: I am 25 years old.", "Age uses 'be': I am 25 years old."),
    (r"\binformations\b", "information", "uncountable",
     "information ما كتاخدش s (ما كتحسبش).", "'Information' is uncountable (no -s)."),
    (r"\badvices\b", "advice", "uncountable", "advice ما كتاخدش s.", "'Advice' is uncountable."),
    (r"\bequipments\b", "equipment", "uncountable", "equipment ما كتاخدش s.", "'Equipment' is uncountable."),
    (r"\bfurnitures\b", "furniture", "uncountable", "furniture ما كتاخدش s.", "'Furniture' is uncountable."),
    (r"\bchilds\b", "children", "plural", "child جمعها children (جمع شاذ).", "Plural of child is children."),
    (r"\bmans\b", "men", "plural", "man جمعها men.", "Plural of man is men."),
    (r"\bwomans\b", "women", "plural", "woman جمعها women.", "Plural of woman is women."),
    (r"\bpeoples\b", "people", "plural", "people هي ديجا جمع.", "'People' is already plural."),
    (r"\bpersons\b", "people", "plural", "ف الكلام العادي: people ماشي persons.", "Use 'people' as the plural."),
    (r"\bevery\s+(day|week|month|year|morning|evening)s\b", r"every \1", "plural",
     "every مورها مفرد: every day.", "'Every' is followed by a singular noun."),
    (r"\bfeedbacks\b", "feedback", "uncountable", "feedback ما كتاخدش s.", "'Feedback' is uncountable."),
    (r"\bdiscuss(ed|es|ing)?\s+about\b", r"discuss\1", "preposition",
     "discuss ما كتاخدش about: We discussed the plan.", "'Discuss' takes no preposition."),
    (r"\bexplain(ed|s)?\s+(me|him|her|us|them)\s+(this|that|it|the\s+\w+)", r"explain\1 \3 to \2", "preposition",
     "explain something to someone: Explain it to me.", "Say 'explain (something) to me'."),
    (r"\bexplain(ed|s)?\s+(me|him|her|us|them)\b", r"explain\1 to \2", "preposition",
     "explain something to someone: Explain it to me.", "Say 'explain (something) to me'."),
    (r"\blisten(ing|ed|s)?\s+(music|the radio|him|her|me|you|them)\b", r"listen\1 to \2", "preposition",
     "listen ديما معاها to: listen to music.", "'Listen' needs 'to'."),
    (r"\bmore\s+(better|worse|bigger|easier|cheaper|faster|smaller|harder)\b", r"\1", "comparative",
     "ما تجمعيش more مع er: better (ماشي more better).", "Don't use 'more' with an -er comparative."),
    (r"\b(can|must|should|will|might)\s+to\s+(\w+)", r"\1 \2", "modal_to",
     "مور can / must / should / will ما كاينش to.", "No 'to' after modal verbs."),
    (r"\b(\w+)\s+(?:is|are)\s+agree\b", r"\1 agree", "agree_be",
     "agree فعل ماشي صفة.", "'Agree' is a verb."),
    (r"\bpeople\s+is\b", "people are", "subject_verb",
     "people جمع: people are.", "'People' is plural: 'people are'."),
    (r"\b(he|she|it)\s+are\b", r"\1 is", "subject_verb", "he / she / it ← is.", "Use 'is' with he/she/it."),
    (r"\b(they|we)\s+is\b", r"\1 are", "subject_verb", "they / we ← are.", "Use 'are' with we/they."),
    (r"\b(they|we|you)\s+was\b", r"\1 were", "subject_verb", "they / we / you ← were.", "Use 'were' with we/you/they."),
    (r"\bI\s+is\b", "I am", "subject_verb", "I ← am.", "Use 'am' with I."),
    (r"\bI\s+are\b", "I am", "subject_verb", "I ← am.", "Use 'am' with I."),
    (r"\bsince\s+(" + NUMBER_WORDS + r")\s+(years?|months?|weeks?|days?|hours?)\b", r"for \1 \2", "since_for",
     "for مع المدة (for two years)، since مع نقطة البداية (since 2020).", "Use 'for' with a duration, 'since' with a starting point."),
    (r"\bif\s+(I|you|he|she|it|we|they)\s+will\s+", r"if \1 ", "conditional",
     "مور if ما كنستعملوش will: If it rains...", "Don't use 'will' after 'if'."),
    (r"\bwhat\s+means\s+([\w']+)", r"what does \1 mean", "question_form",
     "السؤال: What does X mean?", "Question form: 'What does X mean?'"),
    (r"\benjoy(s|ed)?\s+to\s+(\w+?)e?\b(?=\s|$|[.,!?])", None, "gerund", "", ""),  # handled specially
    (r"\b(depend|depends|depended)\s+of\b", r"\1 on", "preposition", "depend on ماشي depend of.", "'Depend on', not 'depend of'."),
    (r"\bmarried\s+with\b", "married to", "preposition", "married to ماشي married with.", "'Married to'."),
    (r"\bdespite\s+of\b", "despite", "linking", "despite بلا of.", "'Despite' has no 'of'."),
    (r"\bsaid\s+(me|him|her|us|them)\b", r"told \1", "reported_speech",
     "said ما كياخدش الشخص مباشرة: told me / said to me.", "Use 'told me' (or 'said to me')."),
]

BE_BASE_VERBS = ["work", "live", "study", "go", "want", "need", "play", "watch", "eat", "drink", "speak",
                 "travel", "cook", "read", "write", "use", "know", "understand", "learn", "teach"]


def _gerund(verb):
    if verb.endswith("ie"):
        return verb[:-2] + "ying"
    if verb.endswith("e") and not verb.endswith("ee"):
        return verb[:-1] + "ing"
    return verb + "ing"


def correct_text(text):
    """Return (corrected_text, [Correction]) for an English text."""
    if not text or not text.strip():
        return text, []
    if len(re.findall(r"[\u0600-\u06FF]", text)) > len(text) * 0.3:
        return text, []  # mostly Arabic script: not an English attempt
    corrections = []
    out = text

    def sub_rule(pattern, repl, category, darija, english):
        nonlocal out

        def _r(m):
            orig = m.group(0)
            new = m.expand(repl)
            new = _match_case(orig, new)
            if new != orig:
                corrections.append(_c(category, orig, new, darija, english))
            return new
        out = re.sub(pattern, _r, out, flags=re.IGNORECASE)

    for pattern, repl, category, darija, english in SIMPLE_RULES:
        if repl is None:
            continue
        sub_rule(pattern, repl, category, darija, english)

    # enjoy to do -> enjoy doing
    def _enjoy(m):
        orig = m.group(0)
        new = f"enjoy{m.group(1) or ''} {_gerund(m.group(2))}"
        corrections.append(_c("gerund", orig, new, "enjoy مورها ing: I enjoy reading.", "'Enjoy' + -ing."))
        return _match_case(orig, new)
    out = re.sub(r"\benjoy(s|ed)?\s+to\s+(\w+)", _enjoy, out, flags=re.IGNORECASE)

    # be + base verb ("I am work every day")
    def _be_base(m):
        orig = m.group(0)
        new = f"{m.group(1)} {m.group(3)}"
        corrections.append(_c("be_base_verb", orig, new,
                              "ما تجمعيش am/is/are مع الفعل العادي. I work (عادة) ولا I am working (دابا).",
                              "Don't put am/is/are before a base verb: 'I work' or 'I am working'."))
        return new
    out = re.sub(r"\b(I|you|we|they)\s+(am|are|'m|'re)\s+(" + "|".join(BE_BASE_VERBS) + r")\b(?!ing)",
                 _be_base, out, flags=re.IGNORECASE)

    # aux + past form ("didn't went", "does works")
    def _aux_base(m):
        aux, subj, verb = m.group(1), m.group(2) or "", m.group(3)
        low = verb.lower()
        base = "have" if low == "has" else IRREGULAR_BASE.get(low)
        if base is None:
            if aux.lower().startswith("do") and low.endswith("es") and low[:-2] in THIRD_PERSON_VERBS:
                base = low[:-2]
            elif aux.lower().startswith("do") and low.endswith("s") and low[:-1] in THIRD_PERSON_VERBS:
                base = low[:-1]
            elif aux.lower().startswith("did") and low.endswith("ed") and len(low) > 4 and not low.endswith("eed"):
                base = low[:-2] if not low.endswith("ied") else low[:-3] + "y"
                if base.endswith(base[-1] * 2):
                    base = base[:-1]
        if not base:
            return m.group(0)
        orig = m.group(0)
        new = f"{aux} {subj}{base}"
        corrections.append(_c("aux_base", orig, new,
                              "مور do / does / did / didn't / doesn't الفعل كيرجع لأصلو: didn't go, does work.",
                              "After do/does/did, use the base verb."))
        return new
    out = re.sub(r"\b(didn't|did not|did|doesn't|does not|does)\s+((?:you|he|she|it|we|they|I)\s+)?(\w+)\b",
                 lambda m: _aux_base_wrapper(m, _aux_base), out, flags=re.IGNORECASE)

    # third person -s: "he go", "she have"
    def _third(m):
        prev = (m.group(1) or "").strip().lower()
        if prev in MODALS_AND_AUX:
            return m.group(0)
        subj, verb = m.group(2), m.group(3)
        new_verb = THIRD_PERSON_VERBS[verb.lower()]
        orig = f"{subj} {verb}"
        corrections.append(_c("third_person_s", orig, f"{subj} {new_verb}",
                              "مع he / she / it ف Present Simple كنزيدو s: she works, he goes, it has.",
                              "Present Simple with he/she/it adds -s."))
        return (m.group(1) or "") + f"{subj} {new_verb}"
    out = re.sub(r"(\b\w+'?\w*\s+)?\b(he|she|it)\s+(" + "|".join(THIRD_PERSON_VERBS) + r")\b",
                 _third, out, flags=re.IGNORECASE)

    # "my brother work" -> "my brother works" (singular family / job nouns after a possessive)
    def _noun_third(m):
        orig = m.group(0)
        new = f"{m.group(1)} {THIRD_PERSON_VERBS[m.group(2).lower()]}"
        corrections.append(_c("third_person_s", orig, new,
                              "مع شخص واحد (my brother, my sister) ف Present Simple كنزيدو s: my brother works.",
                              "A singular subject takes -s in the Present Simple."))
        return new
    out = re.sub(r"\b((?:my|your|his|her|our|their|the)\s+(?:brother|sister|father|mother|friend|manager|boss|colleague|husband|wife|son|daughter|teacher|company|team))\s+("
                 + "|".join(THIRD_PERSON_VERBS) + r")\b", _noun_third, out, flags=re.IGNORECASE)

    # don't with he/she/it
    sub_rule(r"\b(he|she|it)\s+don't\b", r"\1 doesn't", "third_person_s",
             "he / she / it ← doesn't.", "Use 'doesn't' with he/she/it.")

    # missing article before a job
    def _job(m):
        orig = m.group(0)
        job = m.group(2)
        art = "an" if job[0].lower() in "aeiou" else "a"
        new = f"{m.group(1)} {art} {job}"
        corrections.append(_c("article_job", orig, new, "مع الخدمة خاص a / an: I am an engineer.",
                              "Use a/an before a job: 'I am an engineer'."))
        return new
    out = re.sub(r"\b(am|is|are|'m|'s|'re)\s+(" + "|".join(JOBS) + r")\b", _job, out, flags=re.IGNORECASE)

    # a/an
    def _article(m):
        orig = m.group(0)
        art, word = m.group(1), m.group(2)
        lw = word.lower()
        vowel_sound = lw[0] in "aeiou" and not re.match(r"^(uni|use|usu|euro|one|once|ui)", lw)
        if lw.startswith(("hour", "honest", "honour", "honor")):
            vowel_sound = True
        right = "an" if vowel_sound else "a"
        if art.lower() == right:
            return orig
        new = _match_case(art, right) + " " + word
        corrections.append(_c("article_a_an", orig, new, "an قبل صوت حرف علة (an apple)، a قبل صوت ساكن (a car).",
                              "Use 'an' before a vowel sound and 'a' before a consonant sound."))
        return new
    out = re.sub(r"\b(a|an)\s+([A-Za-z]+)", _article, out)

    # lowercase i
    if re.search(r"(^|\s)i(\s|'|$)", out):
        corrections.append(_c("capitalisation", "i", "I", "الضمير I ديما بحرف كبير.", "The pronoun 'I' is always a capital letter."))
        out = re.sub(r"(^|\s)i(?=\s|'|$)", lambda m: m.group(1) + "I", out)

    # passive with base verb ("was build", "must be send")
    def _pp(m):
        base = m.group(2).lower()
        if base not in PAST_PARTICIPLE:
            return m.group(0)
        orig = m.group(0)
        new = f"{m.group(1)} {PAST_PARTICIPLE[base]}"
        corrections.append(_c("passive_pp", orig, new, "ف المبني للمجهول خاص past participle: was built, must be sent.",
                              "Passive voice needs the past participle."))
        return new
    out = re.sub(r"\b(was|were|is|are|be|been)\s+(" + "|".join(PAST_PARTICIPLE) + r")\b", _pp, out, flags=re.IGNORECASE)

    # capital letter at the start
    stripped = out.lstrip()
    if stripped and stripped[0].islower() and len(stripped.split()) > 2:
        out = out[: len(out) - len(stripped)] + stripped[0].upper() + stripped[1:]

    # dedupe identical corrections
    seen, unique = set(), []
    for c in corrections:
        k = (c["category"], c["original"].lower())
        if k not in seen:
            seen.add(k)
            unique.append(c)
    return out, unique


def _aux_base_wrapper(m, fn):
    return fn(m)


CATEGORY_LABELS = {
    "agree_be": "Using 'be' with agree", "age_have": "Saying your age", "uncountable": "Uncountable nouns",
    "preposition": "Verb + preposition", "comparative": "Comparatives", "modal_to": "Modal verbs + to",
    "subject_verb": "Subject-verb agreement", "since_for": "since vs for", "conditional": "Conditionals",
    "question_form": "Question forms", "gerund": "-ing vs to-infinitive", "linking": "Linking words",
    "reported_speech": "Reported speech", "be_base_verb": "be + base verb", "aux_base": "do/does/did + base verb",
    "third_person_s": "Third person -s", "article_job": "Articles with jobs", "article_a_an": "a vs an",
    "capitalisation": "Capital letters", "passive_pp": "Passive past participle",
}


def category_label(cat):
    if cat in CATEGORY_LABELS:
        return CATEGORY_LABELS[cat]
    from learning.content.grammar import GRAMMAR_BY_ID
    if cat in GRAMMAR_BY_ID:
        return GRAMMAR_BY_ID[cat]["title"]
    return cat.replace("_", " ").capitalize()
