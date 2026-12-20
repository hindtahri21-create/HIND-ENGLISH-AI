"""Database models for HIND ENGLISH AI."""
import json
from datetime import date, datetime

from flask_login import UserMixin
from werkzeug.security import check_password_hash, generate_password_hash

from app.extensions import db

LEVELS = ["A0", "A1", "A2", "B1", "B2"]
SKILLS = ["grammar", "vocabulary", "reading", "writing", "listening", "speaking", "pronunciation", "fluency"]


def utcnow():
    return datetime.utcnow()


class User(UserMixin, db.Model):
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    name = db.Column(db.String(80), nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow)

    # Learning state
    working_level = db.Column(db.String(2), default="A0")  # level currently being studied
    placement_done = db.Column(db.Boolean, default=False)

    # Settings
    theme = db.Column(db.String(10), default="dark")
    daily_goal_xp = db.Column(db.Integer, default=60)
    new_words_per_day = db.Column(db.Integer, default=8)
    darija_support = db.Column(db.String(10), default="auto")  # auto|full|balanced|minimal
    speech_rate = db.Column(db.Float, default=0.95)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    @property
    def certified_levels(self):
        rows = AssessmentResult.query.filter_by(user_id=self.id, kind="level", passed=True).all()
        return sorted({r.level for r in rows}, key=LEVELS.index)

    @property
    def certified_level(self):
        """Highest level proven by an end-of-level exam (None if none yet)."""
        levels = self.certified_levels
        return levels[-1] if levels else None

    def effective_darija_mode(self):
        if self.darija_support != "auto":
            return self.darija_support
        return {"A0": "full", "A1": "full", "A2": "balanced", "B1": "balanced", "B2": "minimal"}.get(
            self.working_level, "full"
        )


class LessonProgress(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), index=True, nullable=False)
    lesson_id = db.Column(db.String(60), nullable=False)
    status = db.Column(db.String(12), default="started")  # started|completed
    best_score = db.Column(db.Integer, default=0)
    attempts = db.Column(db.Integer, default=0)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow)
    completed_at = db.Column(db.DateTime)
    __table_args__ = (db.UniqueConstraint("user_id", "lesson_id"),)


class UserWord(db.Model):
    """A word in the learner's spaced-repetition deck (built-in or custom)."""
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), index=True, nullable=False)
    word_key = db.Column(db.String(120), nullable=False)  # built-in key or "custom:<word>"
    is_custom = db.Column(db.Boolean, default=False)
    custom_word = db.Column(db.String(120))
    custom_darija = db.Column(db.String(255))
    custom_definition = db.Column(db.String(255))
    custom_example = db.Column(db.String(255))
    favorite = db.Column(db.Boolean, default=False)

    ease = db.Column(db.Float, default=2.5)
    interval = db.Column(db.Integer, default=0)
    repetitions = db.Column(db.Integer, default=0)
    lapses = db.Column(db.Integer, default=0)
    reviews = db.Column(db.Integer, default=0)
    due_date = db.Column(db.Date, default=date.today)
    last_reviewed = db.Column(db.DateTime)
    introduced_at = db.Column(db.DateTime, default=utcnow)
    __table_args__ = (db.UniqueConstraint("user_id", "word_key"),)

    @property
    def mastery(self):
        """0-100 estimate based on interval length and lapses."""
        if self.reviews == 0:
            return 0
        base = min(100, int(self.interval * 4.5) + self.repetitions * 8)
        return max(0, min(100, base - self.lapses * 6))


class GrammarMastery(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), index=True, nullable=False)
    topic_id = db.Column(db.String(60), nullable=False)
    attempts = db.Column(db.Integer, default=0)
    correct = db.Column(db.Float, default=0)
    mastery = db.Column(db.Float, default=0)  # 0-100 exponential moving average
    last_practiced = db.Column(db.DateTime, default=utcnow)
    __table_args__ = (db.UniqueConstraint("user_id", "topic_id"),)


class SkillEvent(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), index=True, nullable=False)
    skill = db.Column(db.String(20), nullable=False, index=True)
    score = db.Column(db.Float, nullable=False)  # 0-100
    weight = db.Column(db.Float, default=1.0)
    source = db.Column(db.String(40))
    created_at = db.Column(db.DateTime, default=utcnow, index=True)


class MistakeLog(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), index=True, nullable=False)
    category = db.Column(db.String(60), nullable=False, index=True)
    original = db.Column(db.Text)
    corrected = db.Column(db.Text)
    explanation = db.Column(db.Text)
    source = db.Column(db.String(30))
    resolved = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=utcnow)


class Activity(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), index=True, nullable=False)
    day = db.Column(db.Date, default=date.today, nullable=False)
    xp = db.Column(db.Integer, default=0)
    actions = db.Column(db.Integer, default=0)
    __table_args__ = (db.UniqueConstraint("user_id", "day"),)


class QuizSession(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), index=True, nullable=False)
    kind = db.Column(db.String(20), nullable=False)  # lesson|placement|daily|weekly|monthly|level|mock|grammar
    level = db.Column(db.String(2))
    ref = db.Column(db.String(60))  # lesson id / topic id
    questions_json = db.Column(db.Text, nullable=False)
    completed = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=utcnow)

    @property
    def questions(self):
        return json.loads(self.questions_json)


class AssessmentResult(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), index=True, nullable=False)
    kind = db.Column(db.String(20), nullable=False)
    level = db.Column(db.String(2))
    ref = db.Column(db.String(60))
    score = db.Column(db.Float, nullable=False)
    passed = db.Column(db.Boolean, default=False)
    skill_scores_json = db.Column(db.Text, default="{}")
    feedback_json = db.Column(db.Text, default="[]")
    created_at = db.Column(db.DateTime, default=utcnow)

    @property
    def skill_scores(self):
        return json.loads(self.skill_scores_json or "{}")

    @property
    def feedback(self):
        return json.loads(self.feedback_json or "[]")


class ChatMessage(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), index=True, nullable=False)
    mode = db.Column(db.String(20), default="learn")
    scenario_id = db.Column(db.String(60))
    role = db.Column(db.String(10), nullable=False)  # user|assistant
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow)


class PronunciationAttempt(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), index=True, nullable=False)
    item_id = db.Column(db.String(60))
    target = db.Column(db.Text)
    transcript = db.Column(db.Text)
    score = db.Column(db.Float)
    created_at = db.Column(db.DateTime, default=utcnow)


USER_TABLES = [LessonProgress, UserWord, GrammarMastery, SkillEvent, MistakeLog, Activity,
               QuizSession, AssessmentResult, ChatMessage, PronunciationAttempt]
