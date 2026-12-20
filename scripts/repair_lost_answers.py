"""Remove test results that were saved without any answer (bug fixed on 20 Dec 2026).

Before that fix, the quiz page did not send answers, so every placement test, quiz or exam was
graded as if it were empty (0%). This script deletes ONLY those empty results and what they
changed, so your dashboard shows your real level again. Everything else is kept.

    python scripts/repair_lost_answers.py          (shows what it would remove)
    python scripts/repair_lost_answers.py --apply  (removes it; a backup copy is made first)
"""
import json
import shutil
import sqlite3
import sys
from datetime import datetime, timedelta
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
DB = BASE / "database" / "hind_english.db"
apply = "--apply" in sys.argv

if not DB.exists():
    sys.exit("No database found in database/hind_english.db")

con = sqlite3.connect(DB)
con.row_factory = sqlite3.Row
bad = []
for r in con.execute("SELECT id, user_id, kind, level, created_at, feedback_json FROM assessment_result"):
    review = json.loads(r["feedback_json"] or "{}").get("review") if r["feedback_json"].startswith("{") else None
    if review and all(q.get("given") in (None, "") for q in review):
        bad.append(r)

if not bad:
    print("Nothing to repair: no empty results found.")
    sys.exit(0)

parse = lambda s: datetime.fromisoformat(s)
plan = []
for r in bad:
    t = parse(r["created_at"])
    lo, hi = (t - timedelta(seconds=15)).isoformat(sep=" "), (t + timedelta(seconds=15)).isoformat(sep=" ")
    uid = r["user_id"]
    events = con.execute("SELECT COUNT(*) FROM skill_event WHERE user_id=? AND source=? AND created_at BETWEEN ? AND ?", (uid, r["kind"], lo, hi)).fetchone()[0]
    mistakes = con.execute("SELECT COUNT(*) FROM mistake_log WHERE user_id=? AND source='quiz' AND created_at BETWEEN ? AND ?", (uid, lo, hi)).fetchone()[0]
    words = con.execute("SELECT COUNT(*) FROM user_word WHERE user_id=? AND reviews=1 AND lapses=1 AND last_reviewed BETWEEN ? AND ?", (uid, lo, hi)).fetchone()[0]
    grammar = con.execute("SELECT COUNT(*) FROM grammar_mastery WHERE user_id=? AND last_practiced BETWEEN ? AND ?", (uid, lo, hi)).fetchone()[0]
    print(f"- {r['kind']} {r['level'] or ''} of {r['created_at'][:16]}: result, {events} skill scores, {mistakes} logged mistakes, "
          f"{grammar} grammar scores, {words} words marked as forgotten")
    plan.append((r, uid, lo, hi))

if not apply:
    print("\nNothing was changed. Run again with --apply to remove these.")
    sys.exit(0)

backup = BASE / "backups" / f"before_repair_{datetime.now():%Y%m%d_%H%M%S}.db"
backup.parent.mkdir(exist_ok=True)
shutil.copy2(DB, backup)
for r, uid, lo, hi in plan:
    con.execute("DELETE FROM skill_event WHERE user_id=? AND source=? AND created_at BETWEEN ? AND ?", (uid, r["kind"], lo, hi))
    con.execute("DELETE FROM mistake_log WHERE user_id=? AND source='quiz' AND created_at BETWEEN ? AND ?", (uid, lo, hi))
    con.execute("DELETE FROM grammar_mastery WHERE user_id=? AND last_practiced BETWEEN ? AND ?", (uid, lo, hi))
    con.execute("DELETE FROM user_word WHERE user_id=? AND reviews=1 AND lapses=1 AND last_reviewed BETWEEN ? AND ?", (uid, lo, hi))
    con.execute("DELETE FROM assessment_result WHERE id=?", (r["id"],))
    if r["kind"] == "placement":
        con.execute("UPDATE user SET placement_done=0 WHERE id=?", (uid,))
con.commit()
print(f"\nDone. A copy of the old database was saved in {backup}.")
print("Take the placement test again so your study level is set correctly.")
