# -*- coding: utf-8 -*-
"""Builds quizzes/exams, grades answers and applies the honest level rules."""
import json
import random
from collections import defaultdict
from datetime import date, datetime

from flask import current_app

from ai.providers import get_provider
from app.extensions import db
from app.models import LEVELS, AssessmentResult, LessonProgress, QuizSession, UserWord
from assessments import questions as Q
from assessments.writing import evaluate as evaluate_writing
from learning.content.grammar import GRAMMAR_BY_ID
from learning.content.skills import LISTENING_BY_ID, READINGS_BY_ID
from learning.content.vocabulary import VOCAB_BY_KEY, words_for_topic
from learning.curriculum import LESSONS_BY_ID, next_level
from progress import tracker
from speech.scoring import compare, is_equivalent

KIND_LABELS = {
    "lesson": "Lesson quiz", "placement": "Placement test", "daily": "Daily quiz", "weekly": "Weekly assessment",
    "monthly": "Monthly assessment", "level": "End-of-level exam", "mock": "Mock CEFR assessment",
    "grammar": "Grammar practice", "custom": "Practice",
}
XP = {"lesson": 30, "placement": 40, "daily": 15, "weekly": 40, "monthly": 60, "level": 80, "mock": 50, "grammar": 10}


def _rng(user, kind):
    return random.Random(f"{user.id}:{kind}:{datetime.utcnow().isoformat()}")


# --------------------------------------------------------------------------- builders
def build_lesson_quiz(user, lesson_id):
    lesson = LESSONS_BY_ID[lesson_id]
    rng = _rng(user, lesson_id)
    qs = []
    if lesson["grammar_id"]:
        g = GRAMMAR_BY_ID[lesson["grammar_id"]]
        qs += [Q.grammar_question(g["id"], i, rng) for i in range(len(g["exercises"]))]
    if lesson["vocab_topic"]:
        words = words_for_topic(lesson["vocab_topic"])
        qs += Q.vocab_questions(words, 3 if lesson["grammar_id"] else 7, rng, lesson["level"])
    if lesson["listening_id"]:
        qs.append(Q.listening_question(LISTENING_BY_ID[lesson["listening_id"]], rng))
    if lesson["repeat_sentences"]:
        qs.append(Q.dictation_question(lesson["repeat_sentences"][0], lesson["level"]))
    return qs


def build_placement(user):
    rng = _rng(user, "placement")
    qs = []
    for level in LEVELS:
        qs += Q.grammar_questions(Q.level_grammar_ids(level), 4, rng, only_mc=True)
        qs += Q.vocab_questions(Q.level_words(level), 1, rng, level)
        items = [l for l in Q.listening_for_level(level) if not l.get("dictation")]
        if items:
            qs.append(Q.listening_question(rng.choice(items), rng))
    return qs


def _due_words(user, n):
    rows = (UserWord.query.filter(UserWord.user_id == user.id, UserWord.is_custom.is_(False),
                                  UserWord.due_date <= date.today()).limit(n).all())
    return [VOCAB_BY_KEY[r.word_key] for r in rows if r.word_key in VOCAB_BY_KEY]


def _weak_topics(user, level):
    from app.models import GrammarMastery
    level_ids = Q.level_grammar_ids(level)
    rows = GrammarMastery.query.filter_by(user_id=user.id).all()
    weak = [r.topic_id for r in sorted(rows, key=lambda r: r.mastery) if r.mastery < 70 and r.topic_id in GRAMMAR_BY_ID]
    return (weak + level_ids)[:6] or level_ids


def build_periodic(user, kind):
    level = user.working_level
    rng = _rng(user, kind)
    sizes = {"daily": (3, 4, 0, 1, 0, 0), "weekly": (6, 4, 1, 2, 1, 0), "monthly": (8, 6, 1, 3, 1, 2)}
    g, v, r, l, w, s = sizes[kind]
    qs = Q.grammar_questions(_weak_topics(user, level), g, rng)
    words = _due_words(user, v) or []
    if len(words) < v:
        pool = [x for x in Q.level_words(level) if x not in words]
        rng.shuffle(pool)
        words += pool[: v - len(words)]
    qs += [Q.vocab_question(x, rng, level) for x in words[:v]]
    if r:
        readings = Q.readings_for_level(level)
        if readings:
            qs += Q.reading_questions(rng.choice(readings))
    items = Q.listening_for_level(level)
    rng.shuffle(items)
    qs += [Q.listening_question(x, rng) for x in items[:l]]
    if w:
        qs.append(Q.writing_question(rng.choice(Q.writing_prompts(level)), level))
    if s:
        sentences = [x["text"] for x in Q.listening_for_level(level)]
        qs.append(Q.speak_repeat_question(rng.choice(sentences), level))
        qs.append(Q.speak_free_question(rng.choice(Q.speaking_prompts(level)), level))
    return qs


def build_level_exam(user, level):
    rng = _rng(user, f"level:{level}")
    qs = Q.grammar_questions(Q.level_grammar_ids(level), 10, rng)
    qs += Q.vocab_questions(Q.level_words(level), 8, rng, level)
    readings = Q.readings_for_level(level)
    qs += Q.reading_questions(rng.choice(readings))
    items = Q.listening_for_level(level)
    qs += [Q.listening_question(x, rng) for x in items]
    qs.append(Q.writing_question(rng.choice(Q.writing_prompts(level)), level))
    repeat_pool = [ex[0] for t in Q.level_grammar_ids(level) for ex in GRAMMAR_BY_ID[t]["positive"]]
    rng.shuffle(repeat_pool)
    qs += [Q.speak_repeat_question(s, level, i) for i, s in enumerate(repeat_pool[:2])]
    qs.append(Q.speak_free_question(rng.choice(Q.speaking_prompts(level)), level))
    return qs


def build_grammar_practice(user, topic_id):
    rng = _rng(user, topic_id)
    t = GRAMMAR_BY_ID[topic_id]
    return [Q.grammar_question(topic_id, i, rng) for i in range(len(t["exercises"]))]


def create_session(user, kind, level=None, ref=None):
    if kind == "lesson":
        qs = build_lesson_quiz(user, ref)
        level = LESSONS_BY_ID[ref]["level"]
    elif kind == "placement":
        qs = build_placement(user)
    elif kind in ("daily", "weekly", "monthly"):
        qs = build_periodic(user, kind)
        level = user.working_level
    elif kind in ("level", "mock"):
        level = level or user.working_level
        qs = build_level_exam(user, level)
    elif kind == "grammar":
        qs = build_grammar_practice(user, ref)
        level = GRAMMAR_BY_ID[ref]["level"]
    else:
        raise ValueError(f"Unknown quiz kind: {kind}")
    for i, q in enumerate(qs):
        q["n"] = i
    s = QuizSession(user_id=user.id, kind=kind, level=level, ref=ref, questions_json=json.dumps(qs, ensure_ascii=False))
    db.session.add(s)
    db.session.commit()
    return s


# --------------------------------------------------------------------------- grading
def grade_question(q, answer, provider=None):
    """Return dict(score 0-1, correct bool, feedback, extra)."""
    t = q["type"]
    if t in ("mc", "listen_mc"):
        try:
            ok = int(answer) == q["answer"]
        except (TypeError, ValueError):
            ok = False
        return dict(score=1.0 if ok else 0.0, correct=ok, feedback=q.get("explain", ""), correct_answer=q.get("correct_text"))
    if t in ("fill", "fix"):
        ok = is_equivalent(str(answer or ""), q["accepted"])
        return dict(score=1.0 if ok else 0.0, correct=ok, feedback=q.get("explain", ""), correct_answer=q["accepted"][0])
    if t == "dictation":
        r = compare(q["text"], str(answer or ""))
        sc = r["score"] / 100
        return dict(score=sc, correct=sc >= 0.85, feedback=q.get("explain", ""), correct_answer=q["text"], words=r["words"])
    if t == "speak":
        r = compare(q["target"], str(answer or ""))
        sc = r["score"] / 100
        return dict(score=sc, correct=sc >= 0.75, feedback=f"Recognised {r['matched']}/{r['total']} words.",
                    correct_answer=q["target"], words=r["words"])
    if t in ("write", "speak_free"):
        res = evaluate_writing(str(answer or ""), q["level"], q["min_words"], q["prompt"], provider)
        sc = res["score"] / 100
        fb = res["feedback"]
        if res.get("estimated"):
            fb = fb + ["(Offline estimate. Configure an AI provider for a more detailed evaluation.)"]
        return dict(score=sc, correct=sc >= 0.6, feedback=" ".join(fb) if isinstance(fb, list) else fb,
                    corrections=[dict(c) for c in res.get("corrections", [])][:8])
    return dict(score=0.0, correct=False, feedback="Unknown question type.")


def _feedback_for(skill_scores, kind, level, passed):
    from progress.analytics import SKILL_LABELS
    tips = {
        "grammar": "Revise the grammar topics of this level in the Grammar Center and redo the exercises you missed.",
        "vocabulary": "Do your spaced-repetition review every day and add the words you missed to your collection.",
        "reading": "Read the lesson texts again and answer the questions without looking back first.",
        "listening": "Use the listening exercises at normal speed, then slow speed, then write what you hear.",
        "writing": "Write a short text every day in Practice mode and study the corrections.",
        "speaking": "Do a voice conversation every day. Speak in full sentences and use the scenario phrases.",
    }
    fb = []
    for skill, sc in sorted(skill_scores.items(), key=lambda x: x[1]):
        label = SKILL_LABELS.get(skill, skill)
        if sc < 60:
            fb.append(dict(skill=label, score=sc, status="needs work", tip=tips.get(skill, "")))
        elif sc < 75:
            fb.append(dict(skill=label, score=sc, status="almost", tip=tips.get(skill, "")))
        else:
            fb.append(dict(skill=label, score=sc, status="good", tip="Solid. Keep practising to maintain it."))
    return fb


def finish_session(user, session, answers):
    """Grade all answers, store results, update progress and level. Returns result dict."""
    cfg = current_app.config
    provider = get_provider(cfg)
    qs = session.questions
    results = []
    by_skill = defaultdict(list)
    by_topic = defaultdict(list)
    for q in qs:
        ans = answers.get(str(q["n"]))
        r = grade_question(q, ans, provider)
        r.update(n=q["n"], skill=q["skill"], type=q["type"], prompt=q.get("prompt"), given=ans)
        results.append(r)
        by_skill[q["skill"]].append(r["score"])
        if q["skill"] == "grammar" and q.get("topic"):
            by_topic[q["topic"]].append(r["score"])
        if not r["correct"]:
            tracker.log_wrong_answer(user, q, ans)
        if q["skill"] == "vocabulary" and q.get("word_key"):
            _vocab_from_quiz(user, q["word_key"], r["correct"])
    skill_scores = {k: round(sum(v) / len(v) * 100, 1) for k, v in by_skill.items()}
    overall = round(sum(r["score"] for r in results) / len(results) * 100, 1) if results else 0

    weight = {"lesson": 1.0, "daily": 0.8, "weekly": 1.5, "monthly": 2.0, "level": 3.0, "mock": 2.5,
              "placement": 2.0, "grammar": 0.7}.get(session.kind, 1.0)
    for skill, sc in skill_scores.items():
        tracker.record_skill(user, skill, sc, source=session.kind, weight=weight)
    for topic, scores in by_topic.items():
        tracker.update_grammar(user, topic, sum(scores) / len(scores), n=len(scores))

    passed = False
    message = ""
    if session.kind == "lesson":
        passed = overall >= cfg["LESSON_PASS"]
        _save_lesson(user, session.ref, overall, passed)
        message = ("Lesson completed." if passed else
                   f"You need {cfg['LESSON_PASS']}% to complete this lesson. Review the explanation and try again.")
    elif session.kind == "placement":
        placed = placement_level(results, qs)
        user.working_level = placed
        user.placement_done = True
        message = (f"Your placement result suggests starting at {placed}. This sets your study level only. "
                   "A level is certified only by passing its end-of-level exam.")
        passed = True
    elif session.kind == "level":
        core = ["grammar", "vocabulary", "reading", "listening", "writing", "speaking"]
        missing = [s for s in core if s not in skill_scores]
        per_skill_ok = all(skill_scores.get(s, 0) >= cfg["PASS_PER_SKILL"] for s in core)
        passed = overall >= cfg["PASS_OVERALL"] and per_skill_ok and not missing
        if passed:
            nxt = next_level(session.level)
            if nxt and LEVELS.index(user.working_level) <= LEVELS.index(session.level):
                user.working_level = nxt
            message = (f"Congratulations. You passed the {session.level} exam with {overall}% and at least "
                       f"{cfg['PASS_PER_SKILL']}% in every skill. {session.level} is now certified"
                       + (f" and {nxt} is unlocked." if nxt else ". You have demonstrated B2 across all skills."))
        else:
            weak = [s for s in core if skill_scores.get(s, 0) < cfg["PASS_PER_SKILL"]]
            message = (f"Not passed yet ({overall}%). To pass you need {cfg['PASS_OVERALL']}% overall and "
                       f"{cfg['PASS_PER_SKILL']}% in every skill. Skills below the requirement: "
                       + (", ".join(weak) if weak else "none") + ".")
    else:
        passed = overall >= 70
        message = f"{KIND_LABELS.get(session.kind, 'Quiz')} finished: {overall}%."

    feedback = _feedback_for(skill_scores, session.kind, session.level, passed)
    ar = AssessmentResult(user_id=user.id, kind=session.kind, level=session.level, ref=session.ref, score=overall,
                          passed=passed if session.kind not in ("placement",) else False,
                          skill_scores_json=json.dumps(skill_scores),
                          feedback_json=json.dumps(dict(message=message, skills=feedback, review=_review(results)), ensure_ascii=False))
    db.session.add(ar)
    session.completed = True
    tracker.add_xp(user, XP.get(session.kind, 10) * (1 if overall >= 50 else 0.5))
    db.session.commit()
    return dict(overall=overall, passed=passed, message=message, skill_scores=skill_scores, results=results,
                feedback=feedback, result_id=ar.id, kind=session.kind, level=session.level)


def _review(results):
    out = []
    for r in results:
        given = r.get("given")
        if isinstance(given, str):
            given = given[:300]
        out.append(dict(prompt=(r.get("prompt") or "")[:200], skill=r["skill"], type=r["type"], correct=r["correct"],
                        score=round(r["score"] * 100), given=given, answer=r.get("correct_answer"),
                        feedback=(r.get("feedback") or "")[:400],
                        corrections=[dict(original=c["original"], corrected=c["corrected"]) for c in r.get("corrections", [])][:5]))
    return out


def placement_level(results, qs):
    acc = defaultdict(list)
    for r, q in zip(results, qs):
        acc[q["level"]].append(r["score"])
    placed = "A0"
    for lvl in LEVELS:
        vals = acc.get(lvl)
        if vals and sum(vals) / len(vals) >= 0.7:
            nxt = next_level(lvl)
            placed = nxt or lvl
        else:
            break
    if placed == "B2" and acc.get("B2") and sum(acc["B2"]) / len(acc["B2"]) >= 0.7:
        placed = "B2"  # still must pass the B2 exam to be certified
    return placed


def _save_lesson(user, lesson_id, score, passed):
    lp = LessonProgress.query.filter_by(user_id=user.id, lesson_id=lesson_id).first()
    if not lp:
        lp = LessonProgress(user_id=user.id, lesson_id=lesson_id, attempts=0, best_score=0)
        db.session.add(lp)
    lp.attempts = (lp.attempts or 0) + 1
    lp.best_score = max(lp.best_score or 0, int(score))
    if passed and lp.status != "completed":
        lp.status = "completed"
        lp.completed_at = datetime.utcnow()


def _vocab_from_quiz(user, key, correct):
    from learning.srs import schedule
    card = UserWord.query.filter_by(user_id=user.id, word_key=key).first()
    if not card:
        card = UserWord(user_id=user.id, word_key=key, ease=2.5, interval=0, repetitions=0, lapses=0, reviews=0,
                        due_date=date.today())
        db.session.add(card)
    schedule(card, 2 if correct else 0)
