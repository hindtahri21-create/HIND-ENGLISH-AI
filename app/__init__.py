"""HIND ENGLISH AI - application factory."""
import logging
import secrets
from logging.handlers import RotatingFileHandler

from flask import Flask, abort, jsonify, render_template, request, session

from config import Config


def create_app(config_class=Config):
    base = config_class.BASE_DIR
    app = Flask(__name__, template_folder=str(base / "templates"), static_folder=str(base / "static"))
    app.config.from_object(config_class)

    _setup_logging(app)
    if app.config["SECRET_KEY"].startswith("dev-only") and not app.testing:
        app.logger.warning("SECRET_KEY is not set. Copy .env.example to .env and set a SECRET_KEY.")

    from app.extensions import db, login_manager
    db.init_app(app)
    login_manager.init_app(app)

    from app.models import User

    @login_manager.user_loader
    def load_user(user_id):
        return db.session.get(User, int(user_id))

    from app.routes.api import bp as api_bp
    from app.routes.auth import bp as auth_bp
    from app.routes.pages import bp as pages_bp
    app.register_blueprint(auth_bp)
    app.register_blueprint(pages_bp)
    app.register_blueprint(api_bp, url_prefix="/api")

    _setup_csrf(app)
    _setup_context(app)
    _setup_errors(app)

    with app.app_context():
        (base / "database").mkdir(exist_ok=True)
        db.create_all()

    from app.cli import register_cli
    register_cli(app)
    return app


def _setup_logging(app):
    level = getattr(logging, app.config.get("LOG_LEVEL", "INFO"), logging.INFO)
    app.logger.setLevel(level)
    log_dir = app.config["LOG_DIR"]
    try:
        log_dir.mkdir(exist_ok=True)
        handler = RotatingFileHandler(log_dir / "app.log", maxBytes=1_000_000, backupCount=3, encoding="utf-8")
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s [%(name)s] %(message)s"))
        handler.setLevel(level)
        root = logging.getLogger()
        if not any(isinstance(h, RotatingFileHandler) for h in root.handlers):
            root.addHandler(handler)
        root.setLevel(level)
    except OSError:
        app.logger.warning("Could not create log file; logging to console only.")


def csrf_token():
    if "_csrf" not in session:
        session["_csrf"] = secrets.token_urlsafe(32)
    return session["_csrf"]


def _setup_csrf(app):
    @app.before_request
    def check_csrf():
        if request.method in ("POST", "PUT", "DELETE", "PATCH") and not app.config.get("TESTING_NO_CSRF"):
            token = request.headers.get("X-CSRF-Token") or request.form.get("_csrf")
            if not token or token != session.get("_csrf"):
                if request.path.startswith("/api/"):
                    return jsonify(error="Your session expired. Please reload the page."), 400
                abort(400, description="Invalid form token. Please reload the page and try again.")


def _setup_context(app):
    from flask_login import current_user

    from learning.curriculum import LEVEL_INFO, LEVELS

    @app.context_processor
    def inject():
        provider_on = app.config.get("AI_PROVIDER") == "openai_compatible" and bool(app.config.get("AI_MODEL"))
        dmode = current_user.effective_darija_mode() if current_user.is_authenticated else "full"
        notes = []
        if current_user.is_authenticated and request.endpoint and not request.endpoint.startswith("api."):
            from progress.dashboard import notifications
            try:
                notes = notifications(current_user)
            except Exception:  # never break a page because of reminders
                app.logger.exception("Could not build notifications")
        return dict(csrf_token=csrf_token, LEVELS=LEVELS, LEVEL_INFO=LEVEL_INFO, ai_online=provider_on,
                    darija_mode=dmode, show_darija=dmode != "minimal", notifications=notes)


def _setup_errors(app):
    @app.errorhandler(404)
    def not_found(e):
        if request.path.startswith("/api/"):
            return jsonify(error="Not found"), 404
        return render_template("errors/error.html", code=404, title="Page not found",
                               message="This page does not exist."), 404

    @app.errorhandler(400)
    def bad_request(e):
        if request.path.startswith("/api/"):
            return jsonify(error=getattr(e, "description", "Bad request")), 400
        return render_template("errors/error.html", code=400, title="Request problem",
                               message=getattr(e, "description", "Bad request")), 400

    @app.errorhandler(500)
    def server_error(e):
        from app.extensions import db
        db.session.rollback()
        app.logger.exception("Server error: %s", e)
        if request.path.startswith("/api/"):
            return jsonify(error="Internal error. Details are in logs/app.log."), 500
        return render_template("errors/error.html", code=500, title="Something went wrong",
                               message="An internal error occurred. Details were written to logs/app.log."), 500
