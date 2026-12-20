"""Spaced repetition (SM-2 variant) for vocabulary.

Grades: 0 = Again (forgot), 1 = Hard, 2 = Good, 3 = Easy.
Forgotten words get a short interval and a lower ease, so they come back more often.
"""
from datetime import date, datetime, timedelta

GRADE_QUALITY = {0: 1, 1: 3, 2: 4, 3: 5}  # map to SM-2 quality 0-5


def schedule(card, grade, today=None):
    """Update a UserWord-like object in place according to the grade."""
    today = today or date.today()
    grade = max(0, min(3, int(grade)))
    q = GRADE_QUALITY[grade]
    card.reviews = (card.reviews or 0) + 1
    card.last_reviewed = datetime.utcnow()

    if grade == 0:
        card.lapses = (card.lapses or 0) + 1
        card.repetitions = 0
        card.interval = 0  # see it again today
        card.ease = max(1.3, (card.ease or 2.5) - 0.2)
        card.due_date = today
        return card

    reps = card.repetitions or 0
    if reps == 0:
        interval = 1 if grade < 3 else 3
    elif reps == 1:
        interval = 3 if grade == 1 else 6
    else:
        factor = card.ease or 2.5
        if grade == 1:
            factor = 1.2
        interval = max(1, round((card.interval or 1) * factor))

    ease = (card.ease or 2.5) + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
    card.ease = max(1.3, min(3.0, ease))
    card.repetitions = reps + 1
    card.interval = int(interval)
    card.due_date = today + timedelta(days=card.interval)
    return card
