"""Write-side of progress tracking: XP, skills, grammar mastery, mistakes."""
from datetime import date, datetime, timedelta

from app.extensions import db
from app.models import Activity, GrammarMastery, MistakeLog, SkillEvent


def add_xp(user, amount, actions=1):
    today = date.today()
    act = Activity.query.filter_by(user_id=user.id, day=today).first()
    if not act:
        act = Activity(user_id=user.id, day=today, xp=0, actions=0)
        db.session.add(act)
    act.xp = (act.xp or 0) + int(amount)
    act.actions = (act.actions or 0) + actions
    return act


def record_skill(user, skill, score, source="", weight=1.0):
    ev = SkillEvent(user_id=user.id, skill=skill, score=float(max(0, min(100, score))), source=source, weight=weight)
    db.session.add(ev)
    return ev


def update_grammar(user, topic_id, fraction_correct, n=1):
    gm = GrammarMastery.query.filter_by(user_id=user.id, topic_id=topic_id).first()
    if not gm:
        gm = GrammarMastery(user_id=user.id, topic_id=topic_id, attempts=0, correct=0, mastery=0)
        db.session.add(gm)
    gm.attempts = (gm.attempts or 0) + n
    gm.correct = (gm.correct or 0) + fraction_correct * n
    # exponential moving average, early attempts move it faster
    alpha = 0.5 if gm.attempts <= 3 else 0.3
    gm.mastery = round((1 - alpha) * (gm.mastery or 0) + alpha * fraction_correct * 100, 1)
    gm.last_practiced = datetime.utcnow()
    return gm


def log_mistakes(user, corrections, source="tutor"):
    for c in corrections:
        db.session.add(MistakeLog(user_id=user.id, category=c["category"], original=c["original"],
                                  corrected=c["corrected"], explanation=c.get("darija") or c.get("english"),
                                  source=source))


def log_wrong_answer(user, question, given):
    """Store a wrong quiz answer as a mistake so it can be revised later."""
    if question["skill"] not in ("grammar",):
        return
    correct = question.get("correct_text") or (question.get("accepted") or [""])[0]
    prompt = question.get("prompt", "")
    if question.get("options") and isinstance(given, int) and 0 <= given < len(question["options"]):
        given = question["options"][given]
    if given in (None, ""):
        given_text = "(no answer)"
    else:
        given_text = str(given)
    if question["type"] == "fix":
        original = given_text if given not in (None, "") else prompt
    elif "___" in prompt and given not in (None, ""):
        original = prompt.replace("___", given_text, 1)
    else:
        original = f"{prompt} [{given_text}]"
    if question["type"] == "fill" and "___" in prompt:
        correct = prompt.replace("___", correct, 1)
    db.session.add(MistakeLog(user_id=user.id, category=question.get("topic", "grammar"),
                              original=original.strip()[:500], corrected=correct,
                              explanation=question.get("explain", ""), source="quiz"))


def streak(user):
    days = {a.day for a in Activity.query.filter(Activity.user_id == user.id, Activity.xp > 0).all()}
    if not days:
        return 0
    d = date.today()
    if d not in days:
        d -= timedelta(days=1)
        if d not in days:
            return 0
    count = 0
    while d in days:
        count += 1
        d -= timedelta(days=1)
    return count


def today_xp(user):
    act = Activity.query.filter_by(user_id=user.id, day=date.today()).first()
    return act.xp if act else 0
