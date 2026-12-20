"""Dashboard must show real data only and every link must work."""
import re

from app.extensions import db
from app.models import LessonProgress, User
from learning.curriculum import LESSONS
from progress.dashboard import b2_pace, dashboard_data, learning_path, notifications
from tests.test_app import _answer_all_correct, _start


def test_new_pages_render(user):
    for url in ("/speaking", "/listening", "/search", "/search?q=past", "/search?q=meeting", "/search?q=%D8%A7"):
        assert user.get(url).status_code == 200, url


def test_empty_dashboard_shows_no_fake_numbers(user, app):
    html = user.get("/dashboard").get_data(as_text=True)
    assert "Welcome back, Hind!" in html
    assert "Take the placement test" in html
    assert "Record an answer to measure it" in html          # speaking not measured
    assert "Do a grammar exercise to measure it" in html     # grammar not measured
    with app.app_context():
        d = dashboard_data(User.query.first())
        assert d["speaking"]["score"] is None and d["grammar"]["avg"] is None
        assert d["weeks"]["this"]["average"] is None
        assert d["pace"]["weeks"] is None


def test_every_dashboard_link_resolves(user):
    html = user.get("/dashboard").get_data(as_text=True)
    links = set(re.findall(r'href="(/[^"#]*)', html))
    assert len(links) > 10
    for link in links:
        if link.startswith("/static/"):
            continue
        assert user.get(link).status_code in (200, 302), link


def test_dashboard_updates_after_activity(user, app):
    lesson = next(l for l in LESSONS if l["level"] == "A0")
    sid = _start(user, "lesson", ref=lesson["id"])
    user.api(f"/api/quiz/{sid}/submit", {"answers": _answer_all_correct(app, sid)})
    user.api("/api/speech/score", {"target": "I am an engineer.", "transcript": "I am an engineer"})
    with app.app_context():
        u = User.query.first()
        d = dashboard_data(u)
        assert d["grammar"]["avg"] is not None and d["speaking"]["score"] == 100
        assert d["weeks"]["this"]["average"] is not None
        path, current = learning_path(u)
        assert path[0]["status"] == "completed" and path[0]["lesson"]["id"] == lesson["id"]
        assert current["id"] != lesson["id"]
        assert any(i["status"] == "locked" for i in path)
        assert b2_pace(u)["weeks"] is not None
        assert d["b2"] < 100
    html = user.get("/dashboard").get_data(as_text=True)
    assert "Completed" in html and "Continue" in html


def test_weaknesses_reflect_real_scores(user, app):
    sid = _start(user, "daily")
    user.api(f"/api/quiz/{sid}/submit", {"answers": {}})   # all wrong
    with app.app_context():
        d = dashboard_data(User.query.first())
        assert d["weaknesses"] and all(w["value"] < 75 for w in d["weaknesses"])
    assert "Your Weaknesses" in user.get("/dashboard").get_data(as_text=True)


def test_notifications(user, app):
    with app.app_context():
        titles = [n["title"] for n in notifications(User.query.first())]
        assert "Take the placement test" in titles
