# -*- coding: utf-8 -*-
"""JSON API used by the frontend."""
import logging
from datetime import date

from flask import Blueprint, current_app, jsonify, request, session
from flask_login import current_user, login_required

from ai.corrector import correct_text
from ai.providers import AIUnavailable, get_provider
from ai.teacher import MODES, OfflineTeacher, ai_reply, opening_message, recent_history
from app.extensions import db
from app.models import ChatMessage, PronunciationAttempt, QuizSession, UserWord
from assessments.engine import finish_session
from assessments.writing import evaluate as evaluate_writing
from learning.content.scenarios import SCENARIOS_BY_ID
from learning.content.vocabulary import VOCAB_BY_KEY, words_for_level
from learning.curriculum import LEVELS
from learning.srs import schedule
from progress import analytics, tracker
from speech.scoring import compare

bp = Blueprint("api", __name__)
log = logging.getLogger(__name__)


def body():
    return request.get_json(silent=True) or {}


# ------------------------------------------------------------------ quizzes
@bp.route("/quiz/<int:session_id>/submit", methods=["POST"])
@login_required
def quiz_submit(session_id):
    s = QuizSession.query.filter_by(id=session_id, user_id=current_user.id).first_or_404()
    if s.completed:
        return jsonify(error="This quiz was already submitted."), 400
    answers = body().get("answers") or {}
    if not isinstance(answers, dict):
        return jsonify(error="Invalid answers."), 400
    result = finish_session(current_user, s, {str(k): v for k, v in answers.items()})
    return jsonify(result_id=result["result_id"], overall=result["overall"], passed=result["passed"])


# ------------------------------------------------------------------ vocabulary
def _card_json(c):
    w = VOCAB_BY_KEY.get(c.word_key, {})
    return dict(id=c.id, key=c.word_key, word=c.custom_word if c.is_custom else w.get("word", c.word_key),
                darija=c.custom_darija if c.is_custom else w.get("darija", ""),
                definition=c.custom_definition if c.is_custom else w.get("definition", ""),
                example=c.custom_example if c.is_custom else w.get("example", ""),
                synonyms=w.get("synonyms", ""), antonyms=w.get("antonyms", ""), pos=w.get("pos", ""),
                level=w.get("level", ""), mastery=c.mastery, lapses=c.lapses, is_new=c.reviews == 0)


def _ensure_daily_new_words():
    """Introduce today's new words (up to the user's daily limit) from the working level and below."""
    u = current_user
    today = date.today()
    introduced_today = UserWord.query.filter(UserWord.user_id == u.id,
                                             db.func.date(UserWord.introduced_at) == today.isoformat()).count()
    need = max(0, (u.new_words_per_day or 0) - introduced_today)
    if not need:
        return 0
    owned = {c.word_key for c in UserWord.query.filter_by(user_id=u.id).all()}
    pool = []
    for lvl in LEVELS[: LEVELS.index(u.working_level) + 1][::-1]:
        pool += [w for w in words_for_level(lvl) if w["key"] not in owned]
        if len(pool) >= need:
            break
    for w in pool[:need]:
        db.session.add(UserWord(user_id=u.id, word_key=w["key"], due_date=today, ease=2.5, interval=0,
                                repetitions=0, lapses=0, reviews=0))
    db.session.commit()
    return min(need, len(pool))


@bp.route("/vocab/queue")
@login_required
def vocab_queue():
    added = _ensure_daily_new_words()
    today = date.today()
    cards = (UserWord.query.filter(UserWord.user_id == current_user.id, UserWord.due_date <= today)
             .order_by(UserWord.lapses.desc(), UserWord.due_date).limit(60).all())
    return jsonify(cards=[_card_json(c) for c in cards], new_added=added)


@bp.route("/vocab/review", methods=["POST"])
@login_required
def vocab_review():
    data = body()
    card = UserWord.query.filter_by(id=data.get("id"), user_id=current_user.id).first_or_404()
    try:
        grade = int(data.get("grade"))
    except (TypeError, ValueError):
        return jsonify(error="Invalid grade"), 400
    schedule(card, grade)
    tracker.record_skill(current_user, "vocabulary", [0, 55, 85, 100][max(0, min(3, grade))], "flashcard", 0.3)
    tracker.add_xp(current_user, 2)
    db.session.commit()
    return jsonify(ok=True, due=card.due_date.isoformat(), interval=card.interval, mastery=card.mastery)


@bp.route("/vocab/add", methods=["POST"])
@login_required
def vocab_add():
    data = body()
    added = 0
    if data.get("custom"):
        word = (data.get("word") or "").strip()[:120]
        if not word:
            return jsonify(error="Word is required."), 400
        key = "custom:" + word.lower()
        if not UserWord.query.filter_by(user_id=current_user.id, word_key=key).first():
            db.session.add(UserWord(user_id=current_user.id, word_key=key, is_custom=True, custom_word=word,
                                    custom_darija=(data.get("darija") or "")[:255],
                                    custom_definition=(data.get("definition") or "")[:255],
                                    custom_example=(data.get("example") or "")[:255], due_date=date.today()))
            added = 1
    else:
        keys = data.get("keys") or ([data["key"]] if data.get("key") else [])
        owned = {c.word_key for c in UserWord.query.filter_by(user_id=current_user.id).all()}
        for k in keys:
            if k in VOCAB_BY_KEY and k not in owned:
                db.session.add(UserWord(user_id=current_user.id, word_key=k, due_date=date.today()))
                added += 1
    db.session.commit()
    return jsonify(ok=True, added=added)


@bp.route("/vocab/<int:card_id>", methods=["DELETE"])
@login_required
def vocab_delete(card_id):
    card = UserWord.query.filter_by(id=card_id, user_id=current_user.id).first_or_404()
    db.session.delete(card)
    db.session.commit()
    return jsonify(ok=True)


# ------------------------------------------------------------------ tutor
@bp.route("/tutor/open", methods=["POST"])
@login_required
def tutor_open():
    data = body()
    mode = data.get("mode", "learn")
    if mode not in MODES:
        return jsonify(error="Unknown mode"), 400
    return jsonify(reply=opening_message(current_user, mode, data.get("scenario_id")))


@bp.route("/tutor", methods=["POST"])
@login_required
def tutor():
    data = body()
    mode = data.get("mode", "learn")
    message = (data.get("message") or "").strip()[:2000]
    scenario_id = data.get("scenario_id") if mode == "conversation" else None
    if mode not in MODES:
        return jsonify(error="Unknown mode"), 400
    if scenario_id and scenario_id not in SCENARIOS_BY_ID:
        return jsonify(error="Unknown scenario"), 400
    if not message:
        return jsonify(error="Empty message"), 400
    voice = bool(data.get("voice"))

    states = session.setdefault("tutor_state", {})
    state_key = f"{mode}:{scenario_id or ''}"
    state = states.get(state_key, {})
    had_pending = bool(state.get("pending"))
    teacher = OfflineTeacher(current_user, state)
    offline = teacher.respond(mode, message, scenario_id)
    corrections = offline["corrections"]
    reply, speak, notice = offline["reply"], offline["speak"], None

    provider = get_provider(current_app.config)
    if provider.available() and mode in ("learn", "conversation", "practice") and not had_pending:
        try:
            history = recent_history(current_user, mode, scenario_id)
            recurring = [(m["category"], m["count"]) for m in analytics.recurring_mistakes(current_user)[:5]]
            reply = ai_reply(provider, current_user, mode, message, scenario_id, history, recurring)
            speak = reply if mode == "conversation" else ""
            state.pop("pending", None)
        except AIUnavailable as exc:
            notice = f"Online AI unavailable ({exc}). Using the offline teacher."
    states[state_key] = teacher.state
    session["tutor_state"] = states
    session.modified = True

    db.session.add(ChatMessage(user_id=current_user.id, mode=mode, scenario_id=scenario_id, role="user", content=message))
    db.session.add(ChatMessage(user_id=current_user.id, mode=mode, scenario_id=scenario_id, role="assistant", content=reply))
    if corrections:
        tracker.log_mistakes(current_user, corrections, source=mode)
    english_words = len([w for w in message.split() if w.isascii()])
    if english_words >= 3:
        acc = max(0, 100 - 20 * len(corrections))
        skill = "speaking" if voice else "writing"
        tracker.record_skill(current_user, skill, acc, f"tutor:{mode}", 0.4)
        if mode == "conversation":
            fluency = min(100, 40 + english_words * 4) * (0.6 + 0.4 * acc / 100)
            tracker.record_skill(current_user, "fluency", fluency, "conversation", 0.5)
    graded = offline.get("graded")
    if graded:
        q, sc = graded
        if q.get("skill") == "grammar" and q.get("topic"):
            tracker.update_grammar(current_user, q["topic"], sc)
            tracker.record_skill(current_user, "grammar", sc * 100, f"tutor:{mode}", 0.5)
        elif q.get("skill") == "vocabulary":
            tracker.record_skill(current_user, "vocabulary", sc * 100, "tutor:vocabulary", 0.5)
    tracker.add_xp(current_user, 3)
    db.session.commit()
    return jsonify(reply=reply, speak=speak, notice=notice,
                   corrections=[dict(c) for c in corrections])


@bp.route("/tutor/reset", methods=["POST"])
@login_required
def tutor_reset():
    data = body()
    mode = data.get("mode", "learn")
    scenario_id = data.get("scenario_id")
    q = ChatMessage.query.filter_by(user_id=current_user.id, mode=mode)
    q = q.filter_by(scenario_id=scenario_id) if scenario_id else q.filter(ChatMessage.scenario_id.is_(None))
    q.delete()
    states = session.get("tutor_state", {})
    states.pop(f"{mode}:{scenario_id or ''}", None)
    session["tutor_state"] = states
    db.session.commit()
    return jsonify(ok=True)


@bp.route("/correct", methods=["POST"])
@login_required
def correct():
    text = (body().get("text") or "")[:2000]
    corrected, corrections = correct_text(text)
    return jsonify(corrected=corrected, corrections=[dict(c) for c in corrections])


# ------------------------------------------------------------------ speech & lesson activities
@bp.route("/speech/score", methods=["POST"])
@login_required
def speech_score():
    """Score a spoken attempt (transcript from the browser) against a target sentence."""
    data = body()
    target = (data.get("target") or "")[:500]
    transcript = (data.get("transcript") or "")[:500]
    kind = data.get("kind", "speaking")  # speaking | pronunciation
    if not target:
        return jsonify(error="Missing target"), 400
    r = compare(target, transcript)
    if kind == "pronunciation":
        db.session.add(PronunciationAttempt(user_id=current_user.id, item_id=(data.get("item_id") or "")[:60],
                                            target=target, transcript=transcript, score=r["score"]))
        tracker.record_skill(current_user, "pronunciation", r["score"], "pronunciation", 0.6)
    else:
        tracker.record_skill(current_user, "speaking", r["score"], "repeat", 0.5)
    tracker.add_xp(current_user, 3)
    db.session.commit()
    return jsonify(r)


@bp.route("/listening/check", methods=["POST"])
@login_required
def listening_check():
    data = body()
    r = compare(data.get("text", ""), data.get("answer", ""))
    tracker.record_skill(current_user, "listening", r["score"], "dictation", 0.5)
    tracker.add_xp(current_user, 3)
    db.session.commit()
    return jsonify(r)


@bp.route("/answer/check", methods=["POST"])
@login_required
def answer_check():
    """Check a single in-lesson reading/listening multiple-choice answer."""
    data = body()
    skill = data.get("skill") if data.get("skill") in ("reading", "listening") else "reading"
    ok = bool(data.get("correct"))
    tracker.record_skill(current_user, skill, 100 if ok else 0, "lesson", 0.3)
    tracker.add_xp(current_user, 1)
    db.session.commit()
    return jsonify(ok=True)


@bp.route("/writing/check", methods=["POST"])
@login_required
def writing_check():
    data = body()
    text = (data.get("text") or "")[:5000]
    level = data.get("level") if data.get("level") in LEVELS else current_user.working_level
    min_words = {"A0": 15, "A1": 35, "A2": 60, "B1": 100, "B2": 140}[level]
    res = evaluate_writing(text, level, min_words, data.get("prompt", ""), get_provider(current_app.config))
    tracker.record_skill(current_user, "writing", res["score"], "lesson", 0.7)
    if res.get("corrections"):
        tracker.log_mistakes(current_user, res["corrections"], source="writing")
    tracker.add_xp(current_user, 8)
    db.session.commit()
    res["corrections"] = [dict(c) for c in res.get("corrections", [])]
    return jsonify(res)


@bp.route("/xp", methods=["POST"])
@login_required
def add_xp():
    amount = max(0, min(10, int(body().get("amount", 1))))
    tracker.add_xp(current_user, amount)
    db.session.commit()
    return jsonify(ok=True, today=tracker.today_xp(current_user))


# ------------------------------------------------------------------ settings / AI
@bp.route("/settings/theme", methods=["POST"])
@login_required
def set_theme():
    theme = body().get("theme")
    if theme in ("dark", "light"):
        current_user.theme = theme
        db.session.commit()
    return jsonify(ok=True)


@bp.route("/ai/test", methods=["POST"])
@login_required
def ai_test():
    provider = get_provider(current_app.config)
    if not provider.available():
        return jsonify(ok=False, message="No online AI provider is configured. The offline teacher is active.")
    try:
        text = provider.chat([{"role": "user", "content": "Reply with exactly: OK"}], max_tokens=5, temperature=0)
        return jsonify(ok=True, message=f"Connected. Provider replied: {text[:40]}")
    except AIUnavailable as exc:
        return jsonify(ok=False, message=str(exc))
