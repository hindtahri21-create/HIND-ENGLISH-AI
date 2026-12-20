"""Copy the SQLite database to backups/ with a timestamp.  Usage:  python scripts/backup_db.py"""
import shutil
import sys
from datetime import datetime
from pathlib import Path

base = Path(__file__).resolve().parent.parent
src = base / "database" / "hind_english.db"
if not src.exists():
    sys.exit("No database found yet (database/hind_english.db). Run the app once first.")
(base / "backups").mkdir(exist_ok=True)
dest = base / "backups" / f"hind_english_{datetime.now():%Y%m%d_%H%M%S}.db"
shutil.copy2(src, dest)
print(f"Backup written to {dest}")
