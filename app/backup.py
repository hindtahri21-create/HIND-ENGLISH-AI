"""Export / import a learner's complete data as JSON (backup and restore)."""
from datetime import date, datetime

from sqlalchemy import inspect as sa_inspect

from app.extensions import db
from app.models import USER_TABLES

USER_FIELDS = ["name", "working_level", "placement_done", "theme", "daily_goal_xp", "new_words_per_day",
               "darija_support", "speech_rate"]
FORMAT_VERSION = 1


def _ser(v):
    if isinstance(v, datetime):
        return {"__dt__": v.isoformat()}
    if isinstance(v, date):
        return {"__d__": v.isoformat()}
    return v


def _de(v):
    if isinstance(v, dict) and "__dt__" in v:
        return datetime.fromisoformat(v["__dt__"])
    if isinstance(v, dict) and "__d__" in v:
        return date.fromisoformat(v["__d__"])
    return v


def export_user(user):
    data = {"app": "HIND ENGLISH AI", "format": FORMAT_VERSION, "exported_at": datetime.utcnow().isoformat(),
            "user": {f: getattr(user, f) for f in USER_FIELDS}, "tables": {}}
    for model in USER_TABLES:
        cols = [c.key for c in sa_inspect(model).mapper.column_attrs if c.key not in ("id", "user_id")]
        rows = model.query.filter_by(user_id=user.id).all()
        data["tables"][model.__name__] = [{c: _ser(getattr(r, c)) for c in cols} for r in rows]
    return data


def import_user(user, data):
    if not isinstance(data, dict) or data.get("app") != "HIND ENGLISH AI":
        raise ValueError("This file is not a HIND ENGLISH AI backup.")
    tables = data.get("tables", {})
    by_name = {m.__name__: m for m in USER_TABLES}
    counts = {}
    try:
        for model in USER_TABLES:
            model.query.filter_by(user_id=user.id).delete()
        for name, rows in tables.items():
            model = by_name.get(name)
            if not model:
                continue
            valid = {c.key for c in sa_inspect(model).mapper.column_attrs}
            for row in rows:
                kwargs = {k: _de(v) for k, v in row.items() if k in valid and k not in ("id", "user_id")}
                db.session.add(model(user_id=user.id, **kwargs))
            counts[name] = len(rows)
        for f, v in (data.get("user") or {}).items():
            if f in USER_FIELDS:
                setattr(user, f, v)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    return counts
