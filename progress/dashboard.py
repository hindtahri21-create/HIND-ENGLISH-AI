# -*- coding: utf-8 -*-
"""Everything the dashboard shows, computed from the real database. No invented numbers:
when there is not enough data, values are None and the UI shows an explanation instead."""
import math
from datetime import date, datetime, timedelta

from app.models import LEVELS, Activity, LessonProgress, SkillEvent, UserWord
from learning.content.grammar import GRAMMAR_BY_ID
from learning.curriculum import LESSONS, LEVEL_INFO
from progress import analytics, tracker

DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def _week_scores(user, monday):
    """Average activity score (0-100) per day for the week starting on `monday`."""
    start = datetime.combine(monday, datetime.min.time())
    end = start + timedelta(days=7)
    events = SkillEvent.query.filter(SkillEvent.user_id == user.id, SkillEvent.created_at >= start,
                                     SkillEvent.created_at < end).all()
    xp = {a.day: a.xp for a in Activity.query.filter(Activity.user_id == user.id, Activity.day >= monday,
                                                        Activity.day < monday + timedelta(days=7)).all()}
    buckets = [[] for _ in range(7)]
    for e in events:
        buckets[(e.created_at.date() - monday).days].append(e.score)
    today = date.today()
    days = []
    for i in range(7):
        d = monday + timedelta(days=i)
        vals = buckets[i]
        days.append(dict(label=DAY_LABELS[i], date=d.isoformat(), score=round(sum(vals) / len(vals)) if vals else None,
                         activities=len(vals), xp=xp.get(d, 0), future=d > today, today=d == today))
    scored = [d["score"] for d in days if d["score"] is not None]
    return dict(days=days, average=round(sum(scored) / len(scored)) if scored else None,
                active_days=sum(1 for d in days if d["xp"] > 0))


def learning_path(user):
    """Last completed lesson, current lesson, the next ones, and the first lesson of the next locked level."""
    done = {p.lesson_id for p in LessonProgress.query.filter_by(user_id=user.id, status="completed").all()}
    unlocked = set(LEVELS[: LEVELS.index(user.working_level) + 1])
    level_lessons = [l for l in LESSONS if l["level"] == user.working_level]
    items = []
    current = next((l for l in level_lessons if l["id"] not in done), None)
    completed_in_level = [l for l in level_lessons if l["id"] in done]
    if completed_in_level:
        items.append(dict(lesson=completed_in_level[-1], status="completed"))
    if current:
        items.append(dict(lesson=current, status="current"))
        idx = level_lessons.index(current)
        for l in level_lessons[idx + 1: idx + 2]:
            items.append(dict(lesson=l, status="done" if l["id"] in done else "upcoming"))
    nxt_level = LEVELS[LEVELS.index(user.working_level) + 1] if user.working_level != "B2" else None
    if nxt_level and nxt_level not in unlocked:
        first = next(l for l in LESSONS if l["level"] == nxt_level)
        items.append(dict(lesson=first, status="locked",
                          reason=f"Opens after you pass the {user.working_level} exam"))
    return items[:4], current


def weakness_bars(user, scores):
    """Lowest measured skills and grammar topics, with their real scores."""
    bars = []
    for skill in analytics.CORE_SKILLS + ["pronunciation"]:
        s = scores.get(skill)
        if s is not None and s < 75:
            bars.append(dict(label=analytics.SKILL_LABELS[skill], value=round(s), url=_skill_url(skill),
                             kind="skill"))
    gm, _ = analytics.grammar_overview(user)
    max_level = LEVELS.index(user.working_level)
    for g in gm:
        if g["mastery"] < 75 and g["attempts"] >= 2 and LEVELS.index(g["level"]) <= max_level:
            bars.append(dict(label=g["title"], value=round(g["mastery"]), url=f"/grammar/{g['id']}", kind="grammar"))
    bars.sort(key=lambda b: b["value"])
    return bars[:4]


def _skill_url(skill):
    return {"grammar": "/grammar", "vocabulary": "/vocabulary/review", "reading": "/curriculum",
            "writing": "/tutor?mode=practice", "listening": "/listening", "speaking": "/speaking",
            "pronunciation": "/pronunciation"}.get(skill, "/progress")


def b2_pace(user):
    """Honest estimate of weeks to finish the remaining lessons up to B2 at the current pace."""
    done_rows = LessonProgress.query.filter_by(user_id=user.id, status="completed").all()
    done = {p.lesson_id for p in done_rows}
    start_idx = LEVELS.index(user.working_level)
    remaining = sum(1 for l in LESSONS if LEVELS.index(l["level"]) >= start_idx and l["id"] not in done)
    # pace = lessons per week over the last 4 weeks, measured from the first completion in that window
    now = datetime.utcnow()
    since = now - timedelta(days=28)
    recent = [p.completed_at for p in done_rows if p.completed_at and p.completed_at >= since]
    if recent:
        weeks_active = max(1.0, (now - min(recent)).days / 7)
        per_week = len(recent) / weeks_active
    else:
        per_week = 0
    weeks = math.ceil(remaining / per_week) if per_week > 0 else None
    return dict(remaining=remaining, per_week=round(per_week, 1), weeks=weeks)


def overall_trend(user):
    """Weekly average of core skill scores over the last 8 weeks (None where no data)."""
    labels, series = analytics.skill_history(user, 8)
    out = []
    for i in range(len(labels)):
        vals = [series[s][i] for s in analytics.CORE_SKILLS if series[s][i] is not None]
        out.append(round(sum(vals) / len(vals)) if vals else None)
    return labels, out


def dashboard_data(user):
    scores = analytics.skill_scores(user)
    today = date.today()
    monday = today - timedelta(days=today.weekday())
    this_week = _week_scores(user, monday)
    last_week = _week_scores(user, monday - timedelta(days=7))
    vs = analytics.vocab_stats(user)
    week_start = datetime.combine(monday, datetime.min.time())
    new_words_week = UserWord.query.filter(UserWord.user_id == user.id, UserWord.reviews > 0,
                                           UserWord.introduced_at >= week_start).count()
    gm, grammar_avg = analytics.grammar_overview(user)
    path, current = learning_path(user)
    rec = analytics.recommended_lesson(user)
    trend_labels, trend = overall_trend(user)
    done, total = analytics.lesson_completion(user, user.working_level)
    return dict(
        level=dict(code=user.working_level, name=LEVEL_INFO[user.working_level]["name"],
                   certified=user.certified_level, placement=user.placement_done,
                   index=LEVELS.index(user.working_level)),
        streak=tracker.streak(user), today_xp=tracker.today_xp(user),
        vocab=dict(learned=vs["learned"], mastered=vs["mastered"], due=vs["due"], new_this_week=new_words_week),
        grammar=dict(avg=round(grammar_avg) if grammar_avg is not None else None, topics=len(gm),
                     total_topics=len(GRAMMAR_BY_ID)),
        speaking=dict(score=round(scores["speaking"]) if scores.get("speaking") is not None else None,
                      pronunciation=round(scores["pronunciation"]) if scores.get("pronunciation") is not None else None),
        weeks=dict(this=this_week, last=last_week),
        path=path, next_lesson=rec, weaknesses=weakness_bars(user, scores),
        b2=analytics.b2_estimate(user), pace=b2_pace(user), trend=trend, trend_labels=trend_labels,
        lessons_done=done, lessons_total=total, readiness=analytics.level_readiness(user, user.working_level),
        any_scores=any(v is not None for v in scores.values()),
    )


def notifications(user):
    """Real, actionable reminders shown under the bell icon."""
    items = []
    if not user.placement_done:
        items.append(dict(title="Take the placement test", detail="It sets the level you start from.", url="/placement"))
    due = UserWord.query.filter(UserWord.user_id == user.id, UserWord.due_date <= date.today()).count()
    if due:
        items.append(dict(title=f"{due} word{'s' if due != 1 else ''} to review",
                          detail="Spaced repetition works best when you review on time.", url="/vocabulary/review"))
    xp = tracker.today_xp(user)
    if xp < (user.daily_goal_xp or 60):
        items.append(dict(title="Daily goal not reached yet",
                          detail=f"{xp} of {user.daily_goal_xp} XP today.", url="/dashboard#quick-actions"))
    ready = analytics.level_readiness(user, user.working_level)
    if ready["total"] and ready["done"] == ready["total"]:
        items.append(dict(title=f"Ready for the {user.working_level} exam",
                          detail="You finished every lesson of this level.", url="/assessments"))
    open_mistakes = analytics.recurring_mistakes(user, min_count=2)
    if open_mistakes:
        items.append(dict(title=f"Repeated mistake: {open_mistakes[0]['label']}",
                          detail="Fix it in revision mode.", url="/tutor?mode=revision"))
    return items
