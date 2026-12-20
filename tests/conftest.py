import re

import pytest

from app import create_app
from app.extensions import db
from config import TestConfig


@pytest.fixture()
def app():
    app = create_app(TestConfig)
    yield app
    with app.app_context():
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def csrf_from(html):
    m = re.search(r'name="csrf-token" content="([^"]+)"', html)
    return m.group(1) if m else None


class Browser:
    """Small helper that keeps the CSRF token and posts like the real frontend."""

    def __init__(self, client):
        self.c = client
        self.token = None

    def get(self, url, **kw):
        r = self.c.get(url, **kw)
        if r.content_type.startswith("text/html"):
            t = csrf_from(r.get_data(as_text=True))
            if t:
                self.token = t
        return r

    def post(self, url, data=None, **kw):
        if self.token is None:
            self.get("/login")
        data = dict(data or {})
        data["_csrf"] = self.token
        return self.c.post(url, data=data, **kw)

    def api(self, url, payload=None, method="POST"):
        if self.token is None:
            self.get("/login")
        return self.c.open(url, method=method, json=payload or {}, headers={"X-CSRF-Token": self.token})


@pytest.fixture()
def browser(client):
    return Browser(client)


@pytest.fixture()
def user(browser):
    browser.get("/register")
    r = browser.post("/register", {"name": "Hind", "email": "hind@example.com", "password": "secret123",
                                   "confirm": "secret123"}, follow_redirects=True)
    assert r.status_code == 200
    browser.get("/dashboard")
    return browser
