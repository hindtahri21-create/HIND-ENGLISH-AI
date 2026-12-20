# -*- coding: utf-8 -*-
import json
from datetime import date

from flask import (Blueprint, Response, abort, current_app, flash, redirect, render_template, request, session,
                   url_for)
from flask_login import current_user, login_required

from ai.corrector import category_label
from ai.teacher import MODES
from app.backup import export_user, import_user
from app.extensions import db
from app.models import LEVELS, AssessmentResult, ChatMessage, LessonProgress, QuizSession, UserWord
from assessments.engine import KIND_LABELS, create_session
from assessments.questions import public
from learning.content.grammar import GRAMMAR_BY_ID, GRAMMAR_TOPICS
from learning.content.scenarios import SCENARIOS, SCENARIOS_BY_ID
from learning.content.skills import LISTENING, LISTENING_BY_ID, READINGS, READINGS_BY_ID
from learning.content.vocabulary import VOCAB_BY_KEY, VOCAB_TOPICS, words_for_topic
from learning.curriculum import LESSONS, LESSONS_BY_ID, LEVEL_INFO, lessons_for_level, modules_for_level
from progress import analytics, tracker
from speech.pronunciation import PRONUNCIATION_BY_ID, PRONUNCIATION_SETS

bp = Blueprint("pages", __name__)


def level_unlocked(level):
    return LEVELS.index(level) <= LEVELS.index(current_user.working_level)


@bp.route("/")
def index():
    if current_user.is_authenticated:
        return redirect(url_for("pages.dashboard"))
    return render_template("pages/landing.html")


@bp.route("/dashboard")
@login_required
def dashboard():
    from progress.dashboard import dashboard_data
    return render_template("pages/dashboard.html", d=dashboard_data(current_user))


@bp.route("/speaking")
@login_required
def speaking():
    from learning.content.skills import SPEAKING_PROMPTS
    level = current_user.working_level
    repeat = [l["text"] for l in LISTENING if l["level"] == level][:3]
    return render_template("pages/speaking.html", scenarios=SCENARIOS, sets=PRONUNCIATION_SETS,
                           prompts=SPEAKING_PROMPTS[level], repeat=repeat, unlocked=level_unlocked,
                           score=analytics.skill_scores(current_user))


@bp.route("/listening")
@login_required
def listening():
    levels = [l for l in LEVELS if level_unlocked(l)]
    items = {lvl: [x for x in LISTENING if x["level"] == lvl] for lvl in levels}
    readings = [r for r in READINGS if r["level"] in levels]
    return render_template("pages/listening.html", items=items, readings=readings,
                           score=analytics.skill_scores(current_user).get("listening"))


@bp.route("/search")
@login_required
def search():
    q = (request.args.get("q") or "").strip()
    results = dict(lessons=[], grammar=[], words=[], scenarios=[])
    if len(q) >= 2:
        low = q.lower()
        results["lessons"] = [l for l in LESSONS if low in l["title"].lower() or low in (l["vocab_title"] or "").lower()][:12]
        results["grammar"] = [t for t in GRAMMAR_TOPICS if low in t["title"].lower() or low in t["summary"].lower()][:12]
        results["words"] = [w for w in VOCAB_BY_KEY.values()
                            if low in w["word"].lower() or q in w["darija"] or low in w["definition"].lower()][:24]
        results["scenarios"] = [s for s in SCENARIOS if low in s["title"].lower() or low in s["description"].lower()][:8]
    owned = {c.word_key for c in UserWord.query.filter_by(user_id=current_user.id).all()}
    return render_template("pages/search.html", q=q, r=results, total=sum(len(v) for v in results.values()),
                           owned=owned, unlocked=level_unlocked)


@bp.route("/placement")
@login_required
def placement():
    last = (AssessmentResult.query.filter_by(user_id=current_user.id, kind="placement")
            .order_by(AssessmentResult.created_at.desc()).first())
    return render_template("pages/placement.html", last=last)


@bp.route("/placement/skip", methods=["POST"])
@login_required
def placement_skip():
    current_user.placement_done = True
    current_user.working_level = "A0"
    db.session.commit()
    flash("You start at A0. You can take the placement test later from Tests and exams.", "info")
    return redirect(url_for("pages.curriculum", level="A0"))


@bp.route("/curriculum")
@login_required
def curriculum():
    level = request.args.get("level", current_user.working_level)
    if level not in LEVELS:
        level = current_user.working_level
    done = {p.lesson_id: p for p in LessonProgress.query.filter_by(user_id=current_user.id).all()}
    level_stats = {}
    for lvl in LEVELS:
        d, t = analytics.lesson_completion(current_user, lvl)
        level_stats[lvl] = dict(done=d, total=t, unlocked=level_unlocked(lvl),
                                certified=lvl in current_user.certified_levels)
    return render_template("pages/curriculum.html", level=level, modules=modules_for_level(level),
                           lessons=LESSONS_BY_ID, progress=done, level_stats=level_stats,
                           unlocked=level_unlocked(level), info=LEVEL_INFO[level])


@bp.route("/lesson/<lesson_id>")
@login_required
def lesson(lesson_id):
    l = LESSONS_BY_ID.get(lesson_id) or abort(404)
    if not level_unlocked(l["level"]):
        flash(f"{l['level']} is locked. Pass the {current_user.working_level} end-of-level exam "
              f"(or the placement test) to unlock it.", "info")
        return redirect(url_for("pages.curriculum", level=l["level"]))
    level_lessons = lessons_for_level(l["level"])
    idx = level_lessons.index(l)
    owned = {w.word_key for w in UserWord.query.filter_by(user_id=current_user.id).all()}
    return render_template(
        "pages/lesson.html", lesson=l, grammar=GRAMMAR_BY_ID.get(l["grammar_id"]),
        words=words_for_topic(l["vocab_topic"]) if l["vocab_topic"] else [], owned=owned,
        reading=READINGS_BY_ID.get(l["reading_id"]), listening=LISTENING_BY_ID.get(l["listening_id"]),
        scenario=SCENARIOS_BY_ID.get(l["scenario_id"]),
        progress=LessonProgress.query.filter_by(user_id=current_user.id, lesson_id=lesson_id).first(),
        prev=level_lessons[idx - 1] if idx > 0 else None,
        next=level_lessons[idx + 1] if idx + 1 < len(level_lessons) else None)


@bp.route("/quiz/start", methods=["POST"])
@login_required
def quiz_start():
    kind = request.form.get("kind", "")
    ref = request.form.get("ref") or None
    level = request.form.get("level") or None
    if kind not in KIND_LABELS:
        abort(400)
    if kind == "lesson" and (ref not in LESSONS_BY_ID or not level_unlocked(LESSONS_BY_ID[ref]["level"])):
        abort(400)
    if kind == "grammar" and ref not in GRAMMAR_BY_ID:
        abort(400)
    if kind == "level":
        level = current_user.working_level
    if kind == "mock" and level not in LEVELS:
        level = current_user.working_level
    s = create_session(current_user, kind, level=level, ref=ref)
    return redirect(url_for("pages.quiz", session_id=s.id))


@bp.route("/quiz/<int:session_id>")
@login_required
def quiz(session_id):
    s = QuizSession.query.filter_by(id=session_id, user_id=current_user.id).first_or_404()
    if s.completed:
        r = (AssessmentResult.query.filter_by(user_id=current_user.id, kind=s.kind, ref=s.ref)
             .order_by(AssessmentResult.created_at.desc()).first())
        if r:
            return redirect(url_for("pages.result", result_id=r.id))
    qs = [public(q) for q in s.questions]
    back = url_for("pages.lesson", lesson_id=s.ref) if s.kind == "lesson" else url_for("pages.assessments")
    return render_template("pages/quiz.html", session=s, questions=qs, title=KIND_LABELS[s.kind], back=back,
                           questions_json=json.dumps(qs, ensure_ascii=False).replace("</", "<\\/"))


@bp.route("/result/<int:result_id>")
@login_required
def result(result_id):
    r = AssessmentResult.query.filter_by(id=result_id, user_id=current_user.id).first_or_404()
    return render_template("pages/result.html", r=r, title=KIND_LABELS.get(r.kind, "Result"),
                           labels=analytics.SKILL_LABELS, lesson=LESSONS_BY_ID.get(r.ref))


@bp.route("/vocabulary")
@login_required
def vocabulary():
    cards = UserWord.query.filter_by(user_id=current_user.id).order_by(UserWord.introduced_at.desc()).all()
    rows = []
    for c in cards:
        w = VOCAB_BY_KEY.get(c.word_key)
        rows.append(dict(card=c, word=c.custom_word if c.is_custom else (w["word"] if w else c.word_key),
                         darija=c.custom_darija if c.is_custom else (w["darija"] if w else ""),
                         definition=c.custom_definition if c.is_custom else (w["definition"] if w else ""),
                         level=w["level"] if w else "—"))
    owned = {c.word_key for c in cards}
    topics = []
    for tid, (lvl, title, words) in VOCAB_TOPICS.items():
        topics.append(dict(id=tid, level=lvl, title=title, count=len(words),
                           owned=sum(1 for w in words_for_topic(tid) if w["key"] in owned),
                           unlocked=level_unlocked(lvl)))
    return render_template("pages/vocabulary.html", rows=rows, stats=analytics.vocab_stats(current_user),
                           topics=topics)


@bp.route("/vocabulary/topic/<topic_id>")
@login_required
def vocab_topic(topic_id):
    if topic_id not in VOCAB_TOPICS:
        abort(404)
    lvl, title, _ = VOCAB_TOPICS[topic_id]
    owned = {c.word_key for c in UserWord.query.filter_by(user_id=current_user.id).all()}
    return render_template("pages/vocab_topic.html", topic_id=topic_id, title=title, level=lvl,
                           words=words_for_topic(topic_id), owned=owned)


@bp.route("/vocabulary/review")
@login_required
def vocab_review():
    return render_template("pages/vocab_review.html")


@bp.route("/grammar")
@login_required
def grammar():
    gm, avg = analytics.grammar_overview(current_user)
    mastery = {g["id"]: g for g in gm}
    return render_template("pages/grammar.html", topics=GRAMMAR_TOPICS, mastery=mastery, avg=avg)


@bp.route("/grammar/<topic_id>")
@login_required
def grammar_topic(topic_id):
    t = GRAMMAR_BY_ID.get(topic_id) or abort(404)
    gm, _ = analytics.grammar_overview(current_user)
    m = next((g for g in gm if g["id"] == topic_id), None)
    related = [l for l in LESSONS if l["grammar_id"] == topic_id]
    return render_template("pages/grammar_topic.html", t=t, mastery=m, related=related)


@bp.route("/tutor")
@login_required
def tutor():
    mode = request.args.get("mode", "learn")
    if mode not in MODES or mode == "conversation":
        if mode == "conversation":
            return redirect(url_for("pages.conversation"))
        mode = "learn"
    history = (ChatMessage.query.filter_by(user_id=current_user.id, mode=mode, scenario_id=None)
               .order_by(ChatMessage.created_at.desc()).limit(30).all())
    return render_template("pages/tutor.html", mode=mode, modes=MODES, history=list(reversed(history)))


@bp.route("/conversation")
@login_required
def conversation():
    return render_template("pages/scenarios.html", scenarios=SCENARIOS, unlocked=level_unlocked)


@bp.route("/conversation/<scenario_id>")
@login_required
def conversation_room(scenario_id):
    sc = SCENARIOS_BY_ID.get(scenario_id) or abort(404)
    history = (ChatMessage.query.filter_by(user_id=current_user.id, mode="conversation", scenario_id=scenario_id)
               .order_by(ChatMessage.created_at.desc()).limit(30).all())
    return render_template("pages/conversation.html", sc=sc, history=list(reversed(history)))


@bp.route("/pronunciation")
@login_required
def pronunciation():
    trend = analytics.pronunciation_trend(current_user, 40)
    return render_template("pages/pronunciation.html", sets=PRONUNCIATION_SETS, trend=trend)


@bp.route("/pronunciation/<set_id>")
@login_required
def pronunciation_set(set_id):
    p = PRONUNCIATION_BY_ID.get(set_id) or abort(404)
    return render_template("pages/pronunciation_set.html", p=p)


@bp.route("/assessments")
@login_required
def assessments():
    results = (AssessmentResult.query.filter_by(user_id=current_user.id)
               .filter(AssessmentResult.kind != "lesson").order_by(AssessmentResult.created_at.desc()).limit(20).all())
    readiness = analytics.level_readiness(current_user, current_user.working_level)
    return render_template("pages/assessments.html", results=results, labels=KIND_LABELS, readiness=readiness)


@bp.route("/progress")
@login_required
def progress():
    u = current_user
    labels, series = analytics.skill_history(u, 8)
    gm, gavg = analytics.grammar_overview(u)
    pron = analytics.pronunciation_trend(u, 30)
    return render_template(
        "pages/progress.html", scores=analytics.skill_scores(u), skill_labels=analytics.SKILL_LABELS,
        hist_labels=labels, series=series, report=analytics.weekly_report(u), plan=analytics.weekly_plan(u),
        weaknesses=analytics.weaknesses(u), strengths=analytics.strengths(u), grammar=sorted(gm, key=lambda g: g["mastery"]),
        recurring=analytics.recurring_mistakes(u, min_count=1)[:8], vocab=analytics.vocab_stats(u),
        pron=[dict(score=p.score, date=p.created_at.strftime("%d %b")) for p in pron],
        xp30=analytics.xp_by_day(u, 30), b2=analytics.b2_estimate(u))


@bp.route("/settings", methods=["GET", "POST"])
@login_required
def settings():
    u = current_user
    if request.method == "POST":
        u.name = (request.form.get("name") or u.name).strip()[:80]
        try:
            u.daily_goal_xp = max(10, min(500, int(request.form.get("daily_goal_xp", u.daily_goal_xp))))
            u.new_words_per_day = max(0, min(30, int(request.form.get("new_words_per_day", u.new_words_per_day))))
            u.speech_rate = max(0.5, min(1.3, float(request.form.get("speech_rate", u.speech_rate))))
        except ValueError:
            flash("Please enter valid numbers.", "error")
            return redirect(url_for("pages.settings"))
        if request.form.get("darija_support") in ("auto", "full", "balanced", "minimal"):
            u.darija_support = request.form["darija_support"]
        if request.form.get("theme") in ("dark", "light"):
            u.theme = request.form["theme"]
        db.session.commit()
        flash("Settings saved.", "success")
        return redirect(url_for("pages.settings"))
    cfg = current_app.config
    ai = dict(provider=cfg["AI_PROVIDER"], base_url=cfg["AI_BASE_URL"], model=cfg["AI_MODEL"],
              has_key=bool(cfg["AI_API_KEY"]))
    return render_template("pages/settings.html", ai=ai)


@bp.route("/settings/password", methods=["POST"])
@login_required
def change_password():
    if not current_user.check_password(request.form.get("current", "")):
        flash("Current password is incorrect.", "error")
    elif len(request.form.get("new", "")) < 8:
        flash("New password must be at least 8 characters.", "error")
    else:
        current_user.set_password(request.form["new"])
        db.session.commit()
        flash("Password changed.", "success")
    return redirect(url_for("pages.settings"))


@bp.route("/settings/export")
@login_required
def export_data():
    data = export_user(current_user)
    fname = f"hind-english-backup-{date.today().isoformat()}.json"
    return Response(json.dumps(data, ensure_ascii=False, indent=1), mimetype="application/json",
                    headers={"Content-Disposition": f"attachment; filename={fname}"})


@bp.route("/settings/import", methods=["POST"])
@login_required
def import_data():
    f = request.files.get("backup")
    if not f or not f.filename:
        flash("Choose a backup file first.", "error")
        return redirect(url_for("pages.settings"))
    try:
        data = json.loads(f.read().decode("utf-8"))
        counts = import_user(current_user, data)
        flash(f"Backup restored ({sum(counts.values())} records).", "success")
    except (ValueError, UnicodeDecodeError) as exc:
        flash(f"Could not restore backup: {exc}", "error")
    return redirect(url_for("pages.settings"))


@bp.app_template_filter("catlabel")
def catlabel(c):
    return category_label(c)
