# -*- coding: utf-8 -*-
"""Read-side of progress tracking: skill scores, weaknesses, reports, weekly plan, B2 estimate."""
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

from ai.corrector import category_label
from app.models import (LEVELS, Activity, AssessmentResult, GrammarMastery, LessonProgress, MistakeLog,
                        PronunciationAttempt, SkillEvent, UserWord)
from learning.content.grammar import GRAMMAR_BY_ID
from learning.curriculum import LESSONS_BY_ID, lessons_for_level

SKILL_LABELS = {
    "grammar": "Grammar", "vocabulary": "Vocabulary", "reading": "Reading", "writing": "Writing",
    "listening": "Listening", "speaking": "Speaking", "pronunciation": "Pronunciation", "fluency": "Conversation fluency",
}
CORE_SKILLS = ["grammar", "vocabulary", "reading", "writing", "listening", "speaking"]


def skill_scores(user, since=None, until=None):
    """Recency-weighted average of the last 25 events per skill (None if no data)."""
    q = SkillEvent.query.filter_by(user_id=user.id)
    if since:
        q = q.filter(SkillEvent.created_at >= since)
    if until:
        q = q.filter(SkillEvent.created_at < until)
    events = q.order_by(SkillEvent.created_at.desc()).all()
    grouped = defaultdict(list)
    for e in events:
        if len(grouped[e.skill]) < 25:
            grouped[e.skill].append(e)
    scores = {}
    for skill in SKILL_LABELS:
        evs = grouped.get(skill)
        if not evs:
            scores[skill] = None
            continue
        num = den = 0.0
        for i, e in enumerate(evs):
            w = (e.weight or 1) * (0.92 ** i)
            num += e.score * w
            den += w
        scores[skill] = round(num / den, 1)
    return scores


def skill_history(user, weeks=8):
    start = datetime.combine(date.today() - timedelta(days=7 * weeks - 1), datetime.min.time())
    events = SkillEvent.query.filter(SkillEvent.user_id == user.id, SkillEvent.created_at >= start).all()
    buckets = defaultdict(lambda: defaultdict(list))
    for e in events:
        idx = (e.created_at.date() - start.date()).days // 7
        buckets[e.skill][idx].append(e.score)
    labels = [(start.date() + timedelta(days=7 * i)).strftime("%d %b") for i in range(weeks)]
    series = {}
    for skill in SKILL_LABELS:
        series[skill] = [round(sum(buckets[skill][i]) / len(buckets[skill][i]), 1) if buckets[skill][i] else None
                         for i in range(weeks)]
    return labels, series


def xp_by_day(user, days=7):
    start = date.today() - timedelta(days=days - 1)
    acts = {a.day: a.xp for a in Activity.query.filter(Activity.user_id == user.id, Activity.day >= start).all()}
    out = []
    for i in range(days):
        d = start + timedelta(days=i)
        out.append(dict(label=d.strftime("%a"), date=d.isoformat(), xp=acts.get(d, 0)))
    return out


def lesson_completion(user, level):
    ids = [l["id"] for l in lessons_for_level(level)]
    done = LessonProgress.query.filter(LessonProgress.user_id == user.id, LessonProgress.lesson_id.in_(ids),
                                       LessonProgress.status == "completed").count()
    return done, len(ids)


def vocab_stats(user):
    words = UserWord.query.filter_by(user_id=user.id).all()
    today = date.today()
    learned = [w for w in words if w.reviews > 0]
    return dict(total=len(words), learned=len(learned),
                mastered=sum(1 for w in words if w.mastery >= 70),
                due=sum(1 for w in words if w.due_date and w.due_date <= today),
                forgotten=[w for w in words if (w.lapses or 0) >= 2])


def grammar_overview(user):
    rows = GrammarMastery.query.filter_by(user_id=user.id).all()
    out = []
    for r in rows:
        t = GRAMMAR_BY_ID.get(r.topic_id)
        if t:
            out.append(dict(id=r.topic_id, title=t["title"], level=t["level"], mastery=r.mastery, attempts=r.attempts))
    avg = round(sum(o["mastery"] for o in out) / len(out), 1) if out else None
    return out, avg


def recurring_mistakes(user, days=45, min_count=2):
    since = datetime.utcnow() - timedelta(days=days)
    rows = MistakeLog.query.filter(MistakeLog.user_id == user.id, MistakeLog.created_at >= since,
                                   MistakeLog.resolved.is_(False)).all()
    counts = Counter(r.category for r in rows)
    examples = {}
    for r in sorted(rows, key=lambda r: r.created_at, reverse=True):
        examples.setdefault(r.category, r)
    return [dict(category=c, label=category_label(c), count=n, example=examples[c])
            for c, n in counts.most_common() if n >= min_count]


def pronunciation_trend(user, limit=30):
    rows = (PronunciationAttempt.query.filter_by(user_id=user.id)
            .order_by(PronunciationAttempt.created_at.desc()).limit(limit).all())
    return list(reversed(rows))


def weaknesses(user):
    scores = skill_scores(user)
    items = []
    for skill in CORE_SKILLS + ["pronunciation"]:
        s = scores.get(skill)
        if s is None:
            items.append(dict(kind="no_data", skill=skill, title=f"{SKILL_LABELS[skill]}: not assessed yet",
                              detail="Do an activity so the platform can measure this skill.", priority=2))
        elif s < 65:
            items.append(dict(kind="skill", skill=skill, title=f"{SKILL_LABELS[skill]} is weak ({round(s)}%)",
                              detail="Practise this skill a little every day this week.", priority=3 + (65 - s) / 20))
    for m in recurring_mistakes(user)[:4]:
        items.append(dict(kind="mistake", skill="grammar", title=f"Repeated mistake: {m['label']} ({m['count']}x)",
                          detail=f"Last time: \u201c{(m['example'].original or '')[:80]}\u201d \u2192 \u201c{(m['example'].corrected or '')[:80]}\u201d",
                          priority=3 + m["count"] / 3, category=m["category"]))
    gm, _ = grammar_overview(user)
    for g in sorted(gm, key=lambda x: x["mastery"]):
        if g["mastery"] < 60 and g["attempts"] >= 3:
            items.append(dict(kind="grammar", skill="grammar", title=f"Grammar to revise: {g['title']} ({round(g['mastery'])}%)",
                              detail="Open this topic in the Grammar Center and redo the exercises.",
                              priority=2.5, topic=g["id"]))
    vs = vocab_stats(user)
    if vs["forgotten"]:
        items.append(dict(kind="vocab", skill="vocabulary",
                          title=f"{len(vs['forgotten'])} word(s) you keep forgetting",
                          detail=", ".join(w.custom_word or w.word_key.replace('_', ' ') for w in vs["forgotten"][:6]),
                          priority=2.4))
    items.sort(key=lambda x: -x["priority"])
    return items


def strengths(user):
    return [dict(skill=k, label=SKILL_LABELS[k], score=v) for k, v in skill_scores(user).items() if v is not None and v >= 75]


def improvements(user):
    now = datetime.utcnow()
    recent = skill_scores(user, since=now - timedelta(days=14))
    before = skill_scores(user, since=now - timedelta(days=28), until=now - timedelta(days=14))
    out = []
    for k in SKILL_LABELS:
        if recent.get(k) is not None and before.get(k) is not None:
            delta = round(recent[k] - before[k], 1)
            out.append(dict(skill=k, label=SKILL_LABELS[k], delta=delta, now=recent[k]))
    return sorted(out, key=lambda x: -x["delta"])


def recommended_lesson(user):
    done = {p.lesson_id for p in LessonProgress.query.filter_by(user_id=user.id, status="completed").all()}
    for l in lessons_for_level(user.working_level):
        if l["id"] not in done:
            return l
    return None


def b2_estimate(user):
    """Estimated progress from A0 to a *certified* B2 (0-100). Never 100 without passing the B2 exam."""
    certified = set(user.certified_levels)
    total = 0.0
    scores = skill_scores(user)
    core = [scores[s] for s in CORE_SKILLS if scores.get(s) is not None]
    readiness = (sum(core) / len(core) / 100) if core else 0
    coverage = len(core) / len(CORE_SKILLS)
    for lvl in LEVELS:
        if lvl in certified:
            total += 20
        elif lvl == user.working_level:
            done, n = lesson_completion(user, lvl)
            total += 20 * (0.6 * (done / n if n else 0) + 0.4 * readiness * coverage)
            break
        elif LEVELS.index(lvl) < LEVELS.index(user.working_level):
            total += 20 * 0.85  # placed above this level by assessment but not certified by exam
    if "B2" not in certified:
        total = min(total, 99)
    return round(total)


def level_readiness(user, level):
    done, n = lesson_completion(user, level)
    scores = skill_scores(user)
    missing = [SKILL_LABELS[s] for s in CORE_SKILLS if scores.get(s) is None]
    weak = [f"{SKILL_LABELS[s]} ({round(scores[s])}%)" for s in CORE_SKILLS if scores.get(s) is not None and scores[s] < 60]
    return dict(done=done, total=n, ratio=done / n if n else 0, missing=missing, weak=weak,
                recommended=(n and done / n >= 0.8 and not weak))


def weekly_report(user):
    today = date.today()
    start = today - timedelta(days=6)
    prev_start = start - timedelta(days=7)
    acts = Activity.query.filter(Activity.user_id == user.id, Activity.day >= prev_start).all()
    xp_week = sum(a.xp for a in acts if a.day >= start)
    xp_prev = sum(a.xp for a in acts if a.day < start)
    start_dt = datetime.combine(start, datetime.min.time())
    lessons = LessonProgress.query.filter(LessonProgress.user_id == user.id, LessonProgress.completed_at >= start_dt).count()
    reviews = UserWord.query.filter(UserWord.user_id == user.id, UserWord.last_reviewed >= start_dt).count()
    assessments = AssessmentResult.query.filter(AssessmentResult.user_id == user.id,
                                                AssessmentResult.created_at >= start_dt).all()
    mistakes = MistakeLog.query.filter(MistakeLog.user_id == user.id, MistakeLog.created_at >= start_dt).all()
    top = Counter(m.category for m in mistakes).most_common(3)
    active_days = sum(1 for a in acts if a.day >= start and a.xp > 0)
    return dict(xp=xp_week, xp_prev=xp_prev, lessons=lessons, reviews=reviews, assessments=assessments,
                mistakes=len(mistakes), top_mistakes=[(category_label(c), n) for c, n in top],
                active_days=active_days, improvements=improvements(user))


DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def weekly_plan(user):
    """Generate a 7-day plan from weaknesses, next lessons and reviews."""
    weak = weaknesses(user)
    done = {p.lesson_id for p in LessonProgress.query.filter_by(user_id=user.id, status="completed").all()}
    upcoming = [l for l in lessons_for_level(user.working_level) if l["id"] not in done][:4]
    skill_tasks = {
        "grammar": ("Grammar Center: 10 exercises on your weakest topic", "/grammar"),
        "vocabulary": ("Vocabulary: finish today's review + new words", "/vocabulary/review"),
        "reading": ("Reading: one lesson reading + questions", "/curriculum"),
        "writing": ("Writing: write a short text and get feedback from the teacher", "/tutor?mode=practice"),
        "listening": ("Listening: daily quiz with audio questions", "/assessments"),
        "speaking": ("Speaking: 10-minute voice conversation", "/conversation"),
        "pronunciation": ("Pronunciation: one sound set, 3 attempts per item", "/pronunciation"),
    }
    weak_skills = []
    for w in weak:
        if w["skill"] not in weak_skills:
            weak_skills.append(w["skill"])
    for s in ["speaking", "listening", "grammar", "writing", "pronunciation", "reading"]:
        if s not in weak_skills:
            weak_skills.append(s)
    plan = []
    lesson_days = {0: 0, 1: 1, 3: 2, 4: 3}
    for i, day in enumerate(DAY_NAMES):
        tasks = [dict(title="Vocabulary review (spaced repetition)", url="/vocabulary/review", minutes=10)]
        if i in lesson_days and lesson_days[i] < len(upcoming):
            l = upcoming[lesson_days[i]]
            tasks.append(dict(title=f"Lesson: {l['title']}", url=f"/lesson/{l['id']}", minutes=25))
        elif i in lesson_days and not upcoming:
            tasks.append(dict(title=f"Level {user.working_level} exam preparation (mock test)", url="/assessments", minutes=25))
        skill = weak_skills[i % len(weak_skills)]
        t, url = skill_tasks.get(skill, skill_tasks["speaking"])
        tasks.append(dict(title=t, url=url, minutes=15))
        if i == 3:
            tasks.append(dict(title="Revision mode: correct your past mistakes", url="/tutor?mode=revision", minutes=10))
        if i == 6:
            tasks = [dict(title="Weekly assessment", url="/assessments", minutes=25),
                     dict(title="Read your weekly report", url="/progress", minutes=5)]
        plan.append(dict(day=day, tasks=tasks, total=sum(t["minutes"] for t in tasks)))
    return plan
