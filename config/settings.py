"""Application configuration loaded from environment variables (.env)."""
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _bool(name, default=False):
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _int(name, default):
    try:
        return int(os.getenv(name, default))
    except (TypeError, ValueError):
        return default


class Config:
    BASE_DIR = BASE_DIR
    SECRET_KEY = os.getenv("SECRET_KEY") or "dev-only-insecure-key-change-me"
    DEBUG = _bool("FLASK_DEBUG", False)
    HOST = os.getenv("HOST", "127.0.0.1")
    PORT = _int("PORT", 5000)

    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL") or (
        "sqlite:///" + (BASE_DIR / "database" / "hind_english.db").as_posix()
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    REMEMBER_COOKIE_HTTPONLY = True
    MAX_CONTENT_LENGTH = 5 * 1024 * 1024  # 5 MB (backup uploads)

    # AI provider: "offline" (default, free) or "openai_compatible"
    AI_PROVIDER = os.getenv("AI_PROVIDER", "offline").strip().lower()
    AI_BASE_URL = os.getenv("AI_BASE_URL", "").strip()
    AI_API_KEY = os.getenv("AI_API_KEY", "").strip()
    AI_MODEL = os.getenv("AI_MODEL", "").strip()
    AI_TIMEOUT = _int("AI_TIMEOUT", 30)
    AI_MAX_TOKENS = _int("AI_MAX_TOKENS", 700)

    LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()
    LOG_DIR = BASE_DIR / "logs"
    BACKUP_DIR = BASE_DIR / "backups"

    DEFAULT_DAILY_GOAL_XP = _int("DEFAULT_DAILY_GOAL_XP", 60)
    DEFAULT_NEW_WORDS_PER_DAY = _int("DEFAULT_NEW_WORDS_PER_DAY", 8)

    # Assessment rules (do not lower these if you want an honest level)
    PASS_OVERALL = 70
    PASS_PER_SKILL = 60
    LESSON_PASS = 70


class TestConfig(Config):
    TESTING = True
    SECRET_KEY = "test-key"
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    AI_PROVIDER = "offline"
    LOG_DIR = BASE_DIR / "logs"
