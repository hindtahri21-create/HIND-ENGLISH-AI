# -*- coding: utf-8 -*-
"""The personal teacher.

modes: learn, practice, conversation, grammar, vocabulary, exam, revision

- Without an AI provider: a deterministic offline teacher (explanations in Darija, exercises,
  scripted scenario conversations, vocabulary drills, exam questions, mistake revision).
- With an AI provider: free conversation guided by a system prompt that includes the learner's
  level, recurring mistakes and the mode. The offline corrector still runs on every English
  message so mistakes are always logged.
"""
import logging
import random
import re
from datetime import date

from ai.corrector import category_label, correct_text
from ai.providers import AIUnavailable
from app.models import ChatMessage, MistakeLog, UserWord
from assessments import questions as Q
from learning.content.grammar import GRAMMAR_BY_ID, GRAMMAR_TOPICS, topics_for_level
from learning.content.scenarios import SCENARIOS_BY_ID
from learning.content.vocabulary import VOCAB_BY_KEY, words_for_level
from speech.scoring import is_equivalent, normalize

log = logging.getLogger(__name__)

MODES = {
    "learn": ("Learn", "Ask about any grammar point or word. Explanations in Darija with English examples."),
    "practice": ("Practice", "Short exercises chosen from your weak points. Write a sentence and get corrections."),
    "conversation": ("Conversation", "Role-play real situations. Works with your voice."),
    "grammar": ("Grammar", "Focused grammar drills with explanations of every mistake."),
    "vocabulary": ("Vocabulary", "Translate and use words from your deck. Forgotten words come back more."),
    "exam": ("Exam", "Exam-style questions at your level, graded immediately."),
    "revision": ("Revision", "Fix the mistakes you made before until they stop coming back."),
}

KEYWORDS = {
    "present simple": "present_simple", "present continuous": "present_continuous", "progressive": "present_continuous",
    "past simple": "past_simple", "simple past": "past_simple", "was were": "past_be", "past continuous": "past_continuous",
    "present perfect continuous": "present_perfect_continuous", "present perfect": "present_perfect",
    "since": "present_perfect", "for or since": "present_perfect", "past perfect": "past_perfect",
    "going to": "going_to", "will": "will_future", "future": "will_future", "future perfect": "future_perfect_continuous",
    "comparative": "comparatives", "superlative": "comparatives", "better": "comparatives",
    "must": "modals_obligation", "have to": "modals_obligation", "should": "modals_obligation",
    "used to": "used_to", "gerund": "gerund_infinitive", "infinitive": "gerund_infinitive", "ing": "gerund_infinitive",
    "conditional": "first_conditional", "if": "first_conditional", "second conditional": "second_conditional",
    "if i were": "second_conditional", "third conditional": "third_mixed_conditional", "passive": "passive_basic",
    "reported": "reported_speech", "indirect": "reported_speech", "relative": "relative_clauses", "who which": "relative_clauses",
    "opinion": "opinions_agreeing", "agree": "opinions_agreeing", "wish": "wishes", "phrasal": "phrasal_verbs",
    "although": "linking_words", "however": "linking_words", "despite": "linking_words", "linking": "linking_words",
    "might have": "modals_deduction", "must have": "modals_deduction", "deduction": "modals_deduction",
    "article": "articles_plurals", "a an": "articles_plurals", "plural": "articles_plurals",
    "there is": "demonstratives_there_is", "this that": "demonstratives_there_is", "to be": "verb_to_be",
    "am is are": "verb_to_be", "pronoun": "pronouns_possessives", "his her": "pronouns_possessives",
    "possessive": "pronouns_possessives", "have has": "have_got", "can": "can_ability", "question": "wh_questions",
    "some any": "countable_quantifiers", "much many": "countable_quantifiers", "uncountable": "countable_quantifiers",
    "in on at": "prepositions_time_place", "preposition": "prepositions_movement", "always": "adverbs_frequency",
    "frequency": "adverbs_frequency", "alphabet": "alphabet", "spell": "alphabet", "causative": "passive_advanced",
    "have something done": "passive_advanced",
    # Darija keywords
    "الماضي": "past_simple", "المضارع": "present_simple", "الحاضر": "present_simple", "المستقبل": "will_future",
    "المبني للمجهول": "passive_basic", "الشرط": "first_conditional", "المقارنة": "comparatives",
}

ACKS = ["Thanks.", "I see.", "Good.", "Okay.", "Interesting.", "Great, thank you.", "Nice."]


TRIGGERS = ("explain", "what is", "what's", "how do", "how to", "when do", "difference", "rule", "grammar",
            "شرح", "شنو", "كيفاش", "علاش", "الفرق", "?")


def find_topic(text):
    low = (text or "").lower()
    best = None
    if len(low.split()) > 6 and not any(t in low for t in TRIGGERS):
        return None
    for kw in sorted(KEYWORDS, key=len, reverse=True):
        if re.search(r"(^|\W)" + re.escape(kw) + r"(\W|$)", low):
            best = KEYWORDS[kw]
            break
    if not best:
        for t in GRAMMAR_TOPICS:
            if t["title"].lower() in low or t["id"].replace("_", " ") in low:
                return t["id"]
    return best


def explain_topic(topic, darija_mode="full"):
    lines = [f"**{topic['title']}** ({topic['level']})"]
    if darija_mode in ("full", "balanced"):
        lines.append(topic["darija"])
    if darija_mode in ("balanced", "minimal"):
        lines.append(topic["summary"])
    lines.append("**Structure**")
    lines += [f"- {s}" for s in topic["structure"]]
    lines.append("**Examples**")
    for en, dr in (topic["positive"][:2] + topic["negative"][:1] + topic["questions"][:1]):
        lines.append(f"- {en}")
        if darija_mode != "minimal":
            lines.append(f"> {dr}")
    if topic["mistakes"]:
        w, r, why = topic["mistakes"][0]
        lines.append(f"**Common mistake:** ~~{w}~~ → {r}")
        if darija_mode != "minimal":
            lines.append(f"> {why}")
    return "\n".join(lines)


def format_corrections(corrections, darija_mode="full"):
    if not corrections:
        return ""
    lines = ["**Corrections**"]
    for c in corrections[:5]:
        expl = c["darija"] if darija_mode != "minimal" else c["english"]
        lines.append(f"~~{c['original']}~~ → **{c['corrected']}**")
        lines.append(f"> {expl}")
    return "\n".join(lines)


def _mc_text(q):
    letters = "abcd"
    opts = "\n".join(f"{letters[i]}) {o}" for i, o in enumerate(q["options"]))
    return f"{q['prompt']}\n{opts}\n\nAnswer with a, b or c."


def _check_exercise(q, message):
    msg = (message or "").strip()
    if q["type"] == "mc":
        letters = "abcd"
        m = re.match(r"^\s*([a-d])\b", msg.lower())
        if m:
            given = letters.index(m.group(1))
        else:
            given = next((i for i, o in enumerate(q["options"]) if normalize(o) == normalize(msg)), -1)
        ok = given == q["answer"]
        right = q["options"][q["answer"]]
    else:
        ok = is_equivalent(msg, q["accepted"])
        right = q["accepted"][0]
    return ok, right


class OfflineTeacher:
    def __init__(self, user, state):
        self.user = user
        self.state = state  # dict persisted in the Flask session
        self.dmode = user.effective_darija_mode()
        self.rng = random.Random()

    # ------------------------------------------------------------- helpers
    def _weak_topic_ids(self):
        from app.models import GrammarMastery
        rows = GrammarMastery.query.filter_by(user_id=self.user.id).order_by(GrammarMastery.mastery).all()
        weak = [r.topic_id for r in rows if r.mastery < 70 and r.topic_id in GRAMMAR_BY_ID]
        level_ids = [t["id"] for t in topics_for_level(self.user.working_level)]
        return weak[:3] + level_ids

    def _new_exercise(self, topic_ids=None):
        ids = topic_ids or self._weak_topic_ids()
        tid = self.rng.choice(ids[:6])
        topic = GRAMMAR_BY_ID[tid]
        idx = self.rng.randrange(len(topic["exercises"]))
        q = Q.grammar_question(tid, idx, self.rng)
        self.state["pending"] = q
        body = _mc_text(q) if q["type"] == "mc" else f"{q['prompt']}\n\n{q.get('hint', '')}"
        return f"**Exercise — {topic['title']}**\n{body}"

    def _grade_pending(self, message):
        q = self.state.pop("pending", None)
        if not q:
            return None, None
        ok, right = _check_exercise(q, message)
        if ok:
            return f"Correct. {q.get('explain', '')}", (q, 1.0)
        return f"Not quite. The answer is **{right}**. {q.get('explain', '')}", (q, 0.0)

    # ------------------------------------------------------------- modes
    def respond(self, mode, message, scenario_id=None):
        corrected, corrections = correct_text(message)
        result = dict(reply="", speak="", corrections=corrections, graded=None)
        handler = getattr(self, f"mode_{mode}", self.mode_learn)
        reply, speak, graded = handler(message, corrections, scenario_id)
        result.update(reply=reply, speak=speak, graded=graded)
        return result

    def mode_learn(self, message, corrections, scenario_id):
        parts = []
        grade_text, graded = self._grade_pending(message)
        if grade_text:
            parts.append(grade_text)
            return "\n\n".join(parts + ["Ask me about another topic, or type **next** for another question."]), "", graded
        topic_id = find_topic(message)
        if corrections:
            parts.append(format_corrections(corrections, self.dmode))
        if topic_id:
            topic = GRAMMAR_BY_ID[topic_id]
            parts.append(explain_topic(topic, self.dmode))
            parts.append("**Quick check**\n" + self._new_exercise([topic_id]).split("\n", 1)[1])
            return "\n\n".join(parts), topic["positive"][0][0], None
        word = VOCAB_BY_KEY.get(re.sub(r"[^a-z_ ]", "", message.lower()).strip().replace(" ", "_"))
        if word:
            parts.append(f"**{word['word']}** ({word['pos']}) — {word['darija']}\n{word['definition']}\n\nExample: {word['example']}"
                         + (f"\nSynonyms: {word['synonyms']}" if word['synonyms'] else "")
                         + (f"\nOpposite: {word['antonyms']}" if word['antonyms'] else ""))
            return "\n\n".join(parts), f"{word['word']}. {word['example']}", None
        if message.strip().lower() in ("next", "another", "more"):
            return self._new_exercise(), "", None
        if corrections:
            parts.append("Try writing the sentence again with the corrections.")
            return "\n\n".join(parts), corrected_sentence(message), None
        if len(message.split()) >= 3 and re.search(r"[a-zA-Z]", message):
            return ("Your sentence looks correct to my offline checker. Good work.\n\n"
                    "You can ask me about a grammar point (for example: *present perfect*, *since for*, *passive*) "
                    "or a word (for example: *deadline*)."), "", None
        return ("Ask me about a grammar point (for example *present perfect*, *a an*, *if*, *passive*) "
                "or a word, and I'll explain it in Darija with examples. Type **next** for a quick exercise."), "", None

    def mode_grammar(self, message, corrections, scenario_id):
        grade_text, graded = self._grade_pending(message)
        parts = []
        if grade_text:
            parts.append(grade_text)
        elif corrections:
            parts.append(format_corrections(corrections, self.dmode))
        topic_id = find_topic(message) if not grade_text else None
        if topic_id:
            parts.append(explain_topic(GRAMMAR_BY_ID[topic_id], self.dmode))
            parts.append(self._new_exercise([topic_id]))
        else:
            parts.append(self._new_exercise())
        return "\n\n".join(parts), "", graded

    def mode_practice(self, message, corrections, scenario_id):
        parts = []
        grade_text, graded = self._grade_pending(message)
        if grade_text:
            parts.append(grade_text)
        else:
            if corrections:
                parts.append(format_corrections(corrections, self.dmode))
                parts.append(f"**Corrected:** {corrected_sentence(message)}")
            elif len(message.split()) >= 4:
                parts.append("No mistakes detected by the offline checker. Well done.")
        parts.append(self._new_exercise())
        return "\n\n".join(parts), "", graded

    def mode_vocabulary(self, message, corrections, scenario_id):
        parts = []
        pending = self.state.pop("vocab_pending", None)
        graded = None
        if pending:
            word = VOCAB_BY_KEY.get(pending)
            if word:
                ok = is_equivalent(message, [word["word"]]) or normalize(word["word"])[0] in normalize(message)
                card = UserWord.query.filter_by(user_id=self.user.id, word_key=pending).first()
                if card:
                    from learning.srs import schedule
                    schedule(card, 2 if ok else 0)
                parts.append(("Correct: " if ok else "The word is: ") + f"**{word['word']}** — {word['example']}")
                graded = ({"skill": "vocabulary", "topic": word["topic"]}, 1.0 if ok else 0.0)
        today = date.today()
        due = (UserWord.query.filter(UserWord.user_id == self.user.id, UserWord.is_custom.is_(False),
                                     UserWord.due_date <= today).order_by(UserWord.lapses.desc()).first())
        word = VOCAB_BY_KEY.get(due.word_key) if due else None
        if not word:
            word = self.rng.choice(words_for_level(self.user.working_level))
        self.state["vocab_pending"] = word["key"]
        parts.append(f"**Translate into English:** {word['darija']}\n_Hint: {word['definition']}_")
        return "\n\n".join(parts), "", graded

    def mode_exam(self, message, corrections, scenario_id):
        parts = []
        grade_text, graded = self._grade_pending(message)
        if grade_text:
            score = self.state.get("exam_score", [0, 0])
            score[1] += 1
            score[0] += 1 if graded and graded[1] == 1.0 else 0
            self.state["exam_score"] = score
            parts.append(grade_text + f"\n\nScore so far: {score[0]}/{score[1]}")
        ids = [t["id"] for t in topics_for_level(self.user.working_level)]
        parts.append(self._new_exercise(ids))
        return "\n\n".join(parts), "", graded

    def mode_revision(self, message, corrections, scenario_id):
        parts = []
        graded = None
        pending_id = self.state.pop("revision_id", None)
        if pending_id:
            from app.extensions import db
            m = db.session.get(MistakeLog, pending_id)
            if m:
                ok = is_equivalent(message, [m.corrected or ""])
                if ok:
                    m.resolved = True
                    parts.append(f"Correct: **{m.corrected}**. This mistake is marked as fixed.")
                else:
                    parts.append(f"Not yet. The correct version is **{m.corrected}**. {m.explanation or ''}")
                graded = ({"skill": "grammar", "topic": m.category}, 1.0 if ok else 0.0)
        m = (MistakeLog.query.filter_by(user_id=self.user.id, resolved=False)
             .filter(MistakeLog.source != "quiz").order_by(MistakeLog.created_at.desc()).first())
        if m:
            self.state["revision_id"] = m.id
            parts.append(f"**Revision — {category_label(m.category)}**\nCorrect this: “{m.original}”")
        else:
            quiz_m = MistakeLog.query.filter_by(user_id=self.user.id, resolved=False, source="quiz").first()
            if quiz_m and quiz_m.category in GRAMMAR_BY_ID:
                parts.append(f"You had trouble with **{GRAMMAR_BY_ID[quiz_m.category]['title']}**. Let's practise it.")
                parts.append(self._new_exercise([quiz_m.category]))
                quiz_m.resolved = True
            else:
                parts.append("You have no open mistakes to revise. Excellent. Here is a review exercise:")
                parts.append(self._new_exercise())
        return "\n\n".join(parts), "", graded

    def mode_conversation(self, message, corrections, scenario_id):
        sc = SCENARIOS_BY_ID.get(scenario_id or "") or SCENARIOS_BY_ID["introduce_yourself"]
        key = f"conv_{sc['id']}"
        idx = self.state.get(key, 0)
        parts = []
        if message.strip().lower() in ("repeat", "again", "عاود"):
            q = sc["questions"][max(0, idx - 1)]
            return f"Sure. {q}", q, None
        if message.strip().lower() in ("simplify", "easier", "ما فهمتش"):
            q = sc["questions"][max(0, idx - 1)]
            return (f"Let me say it more simply: **{q}**\nUseful phrase: {sc['phrases'][0][0]} ({sc['phrases'][0][1]})"), q, None
        if message.strip() and (idx > 0 or corrections):
            words = len(message.split())
            if corrections:
                parts.append(format_corrections(corrections, self.dmode))
                parts.append(f"A more natural way: **{corrected_sentence(message)}**")
            elif words < 4:
                parts.append("Try to answer with a full sentence. For example: " + sc["phrases"][min(1, len(sc["phrases"]) - 1)][0])
            else:
                parts.append(self.rng.choice(ACKS))
        if idx >= len(sc["questions"]):
            self.state[key] = 0
            parts.append("That's the end of this conversation. Well done. Type anything to start again, "
                         "or choose another scenario.")
            return "\n\n".join(parts), "Well done. That's the end of this conversation.", None
        question = sc["questions"][idx]
        self.state[key] = idx + 1
        parts.append(f"**{question}**")
        return "\n\n".join(parts), question, None


def corrected_sentence(message):
    return correct_text(message)[0]


def system_prompt(user, mode, scenario, recurring):
    dm = user.effective_darija_mode()
    darija_rule = {
        "full": "Explain everything in Moroccan Darija written in Arabic script, with English examples.",
        "balanced": "Explain mainly in simple English, adding short Moroccan Darija (Arabic script) clarifications.",
        "minimal": "Use English only. Use Darija only if the learner asks or is clearly lost.",
    }[dm]
    mistakes = ", ".join(f"{category_label(c)} ({n}x)" for c, n in recurring) or "none recorded yet"
    base = (
        "You are the personal English teacher of a Moroccan learner inside the app HIND ENGLISH AI. "
        f"Learner's current study level: {user.working_level} (CEFR). Target: genuine B2. "
        f"Recurring mistakes: {mistakes}. {darija_rule} "
        "Be a real professional teacher: correct every mistake briefly (show wrong -> right and why), offer one more "
        "natural alternative, keep replies short (max ~120 words), ask one question at a time, adapt difficulty to the level. "
        "Never claim the learner has reached a CEFR level; only the platform's exams decide that. No emojis."
    )
    mode_rules = {
        "learn": "Mode LEARN: explain the concept the learner asks about, then check understanding with one question.",
        "practice": "Mode PRACTICE: give short exercises targeting the recurring mistakes, grade each answer.",
        "conversation": "Mode CONVERSATION: role-play naturally. Correct mistakes in one short line before continuing. "
                        "If the learner says 'repeat' or 'simplify', repeat or simplify your last question.",
        "grammar": "Mode GRAMMAR: drill one grammar point with explanations and exercises.",
        "vocabulary": "Mode VOCABULARY: teach and test words useful at this level, with Darija translations.",
        "exam": "Mode EXAM: ask exam-style questions at the learner's level, one at a time, and grade strictly.",
        "revision": "Mode REVISION: make the learner fix their recurring mistakes until they get them right.",
    }[mode]
    if scenario:
        mode_rules += (f" Scenario: '{scenario['title']}'. You are {scenario['role']}. "
                       f"Useful phrases to encourage: {', '.join(p[0] for p in scenario['phrases'])}. "
                       "Stay in role; keep each turn to 1-3 sentences plus any correction.")
    return base + " " + mode_rules


def ai_reply(provider, user, mode, message, scenario_id, history, recurring):
    scenario = SCENARIOS_BY_ID.get(scenario_id or "") if mode == "conversation" else None
    msgs = [{"role": "system", "content": system_prompt(user, mode, scenario, recurring)}]
    for h in history[-12:]:
        msgs.append({"role": h.role if h.role in ("user", "assistant") else "user", "content": h.content})
    msgs.append({"role": "user", "content": message})
    return provider.chat(msgs, max_tokens=500, temperature=0.6)


def recent_history(user, mode, scenario_id=None, limit=12):
    q = ChatMessage.query.filter_by(user_id=user.id, mode=mode)
    if scenario_id:
        q = q.filter_by(scenario_id=scenario_id)
    rows = q.order_by(ChatMessage.created_at.desc()).limit(limit).all()
    return list(reversed(rows))


def opening_message(user, mode, scenario_id=None):
    if mode == "conversation":
        sc = SCENARIOS_BY_ID.get(scenario_id or "") or SCENARIOS_BY_ID["introduce_yourself"]
        intro = sc["darija"] if user.effective_darija_mode() != "minimal" else sc["description"]
        return f"**{sc['title']}**\n{intro}\n\nSay **start** (or press the microphone) when you are ready. Say **repeat** or **simplify** anytime."
    title, desc = MODES[mode]
    return f"**{title} mode.** {desc}"
