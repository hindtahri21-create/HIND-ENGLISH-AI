"""Command-line helpers: flask --app run backup-db / flask --app run reset-password."""
import shutil
from datetime import datetime

import click


def register_cli(app):
    @app.cli.command("backup-db")
    def backup_db():
        """Copy the SQLite database file into backups/."""
        uri = app.config["SQLALCHEMY_DATABASE_URI"]
        if not uri.startswith("sqlite:///") or uri.endswith(":memory:"):
            click.echo("Only file-based SQLite databases can be copied. Use Settings > Export instead.")
            return
        src = uri.replace("sqlite:///", "", 1)
        app.config["BACKUP_DIR"].mkdir(exist_ok=True)
        dest = app.config["BACKUP_DIR"] / f"hind_english_{datetime.now():%Y%m%d_%H%M%S}.db"
        shutil.copy2(src, dest)
        click.echo(f"Backup written to {dest}")

    @app.cli.command("reset-password")
    @click.argument("email")
    @click.argument("password")
    def reset_password(email, password):
        """Reset a user's password (local use only)."""
        from app.extensions import db
        from app.models import User
        user = User.query.filter_by(email=email.lower()).first()
        if not user:
            click.echo("No user with that email.")
            return
        user.set_password(password)
        db.session.commit()
        click.echo("Password updated.")
