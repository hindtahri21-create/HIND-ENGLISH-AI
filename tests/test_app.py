import io
import json
from datetime import date, timedelta

from app.extensions import db
from app.models import AssessmentResult, LessonProgress, MistakeLog, QuizSession, User, UserWord
from learning.curriculum import LESSONS
from learning.content.grammar import GRAMMAR_TOPICS
from learning.content.scenarios import SCENARIOS
from speech.pronunciation import PRONUNCIATION_SETS


# --------------------------------------------------------------------------- auth
def test_landing_and_auth_pages(client):
    for url in ("/", "/login", "/register"):
        assert client.get(url).status_code == 200


def test_protected_pages_redirect_to_login(client):
    r = client.get("/dashboard")
    assert r.status_code == 302 and "/login" in r.headers["Location"]


def test_register_login_logout(browser, app):
    browser.get("/register")
    r = browser.post("/register", {"name": "Hind", "email": "Hind@Example.com", "password": "secret123",
                                   "confirm": "secret123"})
    assert r.status_code == 302
    with app.app_context():
        u = User.query.filter_by(email="hind@example.com").first()
        assert u is not None and u.password_hash != "secret123" and u.check_password("secret123")
    browser.get("/dashboard")
    assert browser.post("/logout").status_code == 302
    assert browser.c.get("/dashboard").status_code == 302
    browser.get("/login")
    r = browser.post("/login", {"email": "hind@example.com", "password": "wrong"})
    assert b"Incorrect email or password" in r.data
    r = browser.post("/login", {"email": "hind@example.com", "password": "secret123"})
    assert r.status_code == 302 and "/dashboard" in r.headers["Location"]


def test_register_validation(browser):
    browser.get("/register")
    r = browser.post("/register", {"name": "", "email": "bad", "password": "1", "confirm": "2"})
    assert b"valid email" in r.data and b"at least 8" in r.data


def test_csrf_required(user):
    r = user.c.post("/api/tutor", json={"mode": "learn", "message": "hi"})
    assert r.status_code == 400


# --------------------------------------------------------------------------- pages
def test_all_pages_render(user):
    urls = ["/dashboard", "/placement", "/curriculum", "/vocabulary", "/vocabulary/review", "/grammar",
            "/tutor", "/conversation", "/pronunciation", "/assessments", "/progress", "/settings"]
    urls += [f"/curriculum?level={l}" for l in ("A0", "A1", "A2", "B1", "B2")]
    urls += [f"/grammar/{t['id']}" for t in GRAMMAR_TOPICS]
    urls += [f"/conversation/{s['id']}" for s in SCENARIOS]
    urls += [f"/pronunciation/{p['id']}" for p in PRONUNCIATION_SETS]
    urls += [f"/tutor?mode={m}" for m in ("learn", "practice", "grammar", "vocabulary", "exam", "revision")]
    urls += ["/vocabulary/topic/greetings", "/vocabulary/topic/engineering_cad"]
    for url in urls:
        r = user.get(url)
        assert r.status_code == 200, url


def test_every_lesson_renders_when_unlocked(user, app):
    with app.app_context():
        u = User.query.first()
        u.working_level = "B2"
        db.session.commit()
    for l in LESSONS:
        r = user.get(f"/lesson/{l['id']}")
        assert r.status_code == 200, l["id"]


def test_locked_lesson_redirects(user):
    b2 = next(l for l in LESSONS if l["level"] == "B2")
    r = user.get(f"/lesson/{b2['id']}")
    assert r.status_code == 302


def test_404(user):
    assert user.get("/lesson/nope").status_code == 404
    assert user.get("/does-not-exist").status_code == 404


# --------------------------------------------------------------------------- quizzes
def _answer_all_correct(app, session_id):
    with app.app_context():
        s = db.session.get(QuizSession, session_id)
        answers = {}
        for q in s.questions:
            if q["type"] in ("mc", "listen_mc"):
                answers[str(q["n"])] = q["answer"]
            elif q["type"] in ("fill", "fix"):
                answers[str(q["n"])] = q["accepted"][0]
            elif q["type"] == "dictation":
                answers[str(q["n"])] = q["text"]
            elif q["type"] == "speak":
                answers[str(q["n"])] = q["target"]
            elif q["type"] in ("write", "speak_free"):
                answers[str(q["n"])] = (
                    "I have been working as a design engineer for four years in an automotive company. "
                    "However, I want to improve my English because I often work with international clients. "
                    "In my opinion, regular practice is the most important thing. Moreover, I read technical "
                    "documents every day and I write emails to suppliers. Therefore, my vocabulary is growing. "
                    "Although speaking is still difficult for me, I practise with conversations every evening. "
                    "In addition, I listen to podcasts on the way to work. As a result, I understand more. "
                    "On the other hand, I need more grammar practice. In conclusion, I am motivated and organised, "
                    "and I believe that I will reach my goal next year with daily effort and good habits.")
        return answers


def _start(user, kind, ref=None, level=None):
    data = {"kind": kind}
    if ref:
        data["ref"] = ref
    if level:
        data["level"] = level
    r = user.post("/quiz/start", data)
    assert r.status_code == 302, r.data
    sid = int(r.headers["Location"].rstrip("/").split("/")[-1])
    assert user.get(f"/quiz/{sid}").status_code == 200
    return sid


def test_lesson_quiz_pass_completes_lesson(user, app):
    lesson = LESSONS[3]  # A0 to_be
    sid = _start(user, "lesson", ref=lesson["id"])
    answers = _answer_all_correct(app, sid)
    r = user.api(f"/api/quiz/{sid}/submit", {"answers": answers})
    assert r.status_code == 200, r.json
    assert r.json["passed"] is True and r.json["overall"] >= 95
    assert user.get(f"/result/{r.json['result_id']}").status_code == 200
    with app.app_context():
        lp = LessonProgress.query.filter_by(lesson_id=lesson["id"]).first()
        assert lp.status == "completed"
    # double submit refused
    assert user.api(f"/api/quiz/{sid}/submit", {"answers": answers}).status_code == 400


def test_lesson_quiz_fail_logs_mistakes(user, app):
    lesson = LESSONS[3]
    sid = _start(user, "lesson", ref=lesson["id"])
    r = user.api(f"/api/quiz/{sid}/submit", {"answers": {}})
    assert r.json["passed"] is False
    with app.app_context():
        assert LessonProgress.query.filter_by(lesson_id=lesson["id"]).first().status != "completed"
        assert MistakeLog.query.count() > 0


def test_placement_sets_level_but_never_certifies(user, app):
    sid = _start(user, "placement")
    answers = _answer_all_correct(app, sid)
    r = user.api(f"/api/quiz/{sid}/submit", {"answers": answers})
    assert r.status_code == 200
    with app.app_context():
        u = User.query.first()
        assert u.placement_done and u.working_level == "B2"
        assert u.certified_levels == []  # placement never certifies


def test_level_exam_rules(user, app):
    # Failing exam: no certification, level unchanged
    sid = _start(user, "level")
    user.api(f"/api/quiz/{sid}/submit", {"answers": {}})
    with app.app_context():
        u = User.query.first()
        assert u.working_level == "A0" and u.certified_levels == []
    # Passing exam: A0 certified, A1 unlocked
    sid = _start(user, "level")
    r = user.api(f"/api/quiz/{sid}/submit", {"answers": _answer_all_correct(app, sid)})
    assert r.json["passed"] is True
    with app.app_context():
        u = User.query.first()
        assert u.certified_levels == ["A0"] and u.working_level == "A1"
        res = db.session.get(AssessmentResult, r.json["result_id"])
        assert set(res.skill_scores) >= {"grammar", "vocabulary", "reading", "listening", "writing", "speaking"}


def test_exam_requires_every_skill(app, user):
    """High overall score but zero speaking must fail."""
    sid = _start(user, "level")
    answers = _answer_all_correct(app, sid)
    with app.app_context():
        s = db.session.get(QuizSession, sid)
        for q in s.questions:
            if q["skill"] == "speaking":
                answers[str(q["n"])] = ""
    r = user.api(f"/api/quiz/{sid}/submit", {"answers": answers})
    assert r.json["passed"] is False


def test_periodic_and_mock_and_grammar_quizzes(user, app):
    for kind in ("daily", "weekly", "monthly"):
        sid = _start(user, kind)
        r = user.api(f"/api/quiz/{sid}/submit", {"answers": _answer_all_correct(app, sid)})
        assert r.status_code == 200 and r.json["overall"] > 80, kind
    sid = _start(user, "mock", level="A0")
    r = user.api(f"/api/quiz/{sid}/submit", {"answers": _answer_all_correct(app, sid)})
    with app.app_context():
        assert User.query.first().certified_levels == []  # mock never certifies
    sid = _start(user, "grammar", ref="present_simple")
    r = user.api(f"/api/quiz/{sid}/submit", {"answers": _answer_all_correct(app, sid)})
    assert r.status_code == 200
    assert user.get("/progress").status_code == 200
    assert user.get("/dashboard").status_code == 200


# --------------------------------------------------------------------------- vocabulary
def test_vocab_queue_review_and_srs(user, app):
    r = user.api("/api/vocab/queue", method="GET")
    assert r.status_code == 200 and r.json["new_added"] == 8 and len(r.json["cards"]) == 8
    card = r.json["cards"][0]
    r = user.api("/api/vocab/review", {"id": card["id"], "grade": 2})
    assert r.json["interval"] == 1
    other = r.json
    r = user.api("/api/vocab/review", {"id": r.json and card["id"], "grade": 0})
    with app.app_context():
        c = db.session.get(UserWord, card["id"])
        assert c.lapses == 1 and c.due_date == date.today()
    # no new words added twice the same day
    assert user.api("/api/vocab/queue", method="GET").json["new_added"] == 0


def test_vocab_add_custom_and_delete(user, app):
    r = user.api("/api/vocab/add", {"custom": True, "word": "torque", "darija": "عزم الدوران"})
    assert r.json["added"] == 1
    r = user.api("/api/vocab/add", {"keys": ["deadline", "supplier", "nonexistent"]})
    assert r.json["added"] == 2
    with app.app_context():
        cid = UserWord.query.filter_by(word_key="custom:torque").first().id
    assert user.api(f"/api/vocab/{cid}", method="DELETE").status_code == 200
    assert user.get("/vocabulary").status_code == 200


def test_srs_algorithm():
    from learning.srs import schedule

    class C:
        ease, interval, repetitions, lapses, reviews, due_date, last_reviewed = 2.5, 0, 0, 0, 0, None, None
    c = C()
    schedule(c, 2); assert c.interval == 1
    schedule(c, 2); assert c.interval == 6
    schedule(c, 3); assert c.interval >= 15
    schedule(c, 0); assert c.interval == 0 and c.lapses == 1 and c.ease < 2.6


# --------------------------------------------------------------------------- tutor
def test_tutor_all_modes_offline(user, app):
    for mode in ("learn", "practice", "grammar", "vocabulary", "exam", "revision"):
        r = user.api("/api/tutor/open", {"mode": mode})
        assert r.status_code == 200 and r.json["reply"]
        r = user.api("/api/tutor", {"mode": mode, "message": "start"})
        assert r.status_code == 200 and r.json["reply"], mode
        r = user.api("/api/tutor", {"mode": mode, "message": "a"})
        assert r.status_code == 200, mode


def test_tutor_explains_and_corrects(user, app):
    r = user.api("/api/tutor", {"mode": "learn", "message": "explain present perfect"})
    assert "Present Perfect" in r.json["reply"]
    r = user.api("/api/tutor", {"mode": "practice", "message": "I am agree, he go to work and I have 25 years"})
    cats = {c["category"] for c in r.json["corrections"]}
    assert {"agree_be", "third_person_s", "age_have"} <= cats
    with app.app_context():
        assert MistakeLog.query.filter_by(category="agree_be").count() == 1
    # revision mode brings the mistake back and resolves it
    r = user.api("/api/tutor", {"mode": "revision", "message": "start"})
    assert "Correct this" in r.json["reply"]


def test_conversation_scenario_flow(user):
    sc = "job_interview"
    r = user.api("/api/tutor", {"mode": "conversation", "scenario_id": sc, "message": "start"})
    assert "Tell me about yourself" in r.json["reply"] and r.json["speak"]
    r = user.api("/api/tutor", {"mode": "conversation", "scenario_id": sc,
                                "message": "I am engineer and I work in Kenitra since three years", "voice": True})
    assert r.json["corrections"]
    r = user.api("/api/tutor", {"mode": "conversation", "scenario_id": sc, "message": "repeat"})
    assert r.json["reply"]
    assert user.api("/api/tutor/reset", {"mode": "conversation", "scenario_id": sc}).status_code == 200
    assert user.api("/api/tutor", {"mode": "conversation", "scenario_id": "bad", "message": "x"}).status_code == 400


# --------------------------------------------------------------------------- speech / writing
def test_speech_scoring_and_pronunciation(user, app):
    r = user.api("/api/speech/score", {"target": "I think it's Thursday.", "transcript": "I think it is thursday",
                                       "kind": "pronunciation", "item_id": "p_th_voiceless"})
    assert r.json["score"] == 100
    r = user.api("/api/speech/score", {"target": "The project plan is ready.", "transcript": "the broject blan is ready"})
    assert r.json["score"] < 70 and "project" in r.json["missing"]
    assert user.get("/pronunciation").status_code == 200


def test_dictation_and_writing(user):
    r = user.api("/api/listening/check", {"text": "She works in an office.", "answer": "she works in a office"})
    assert 50 < r.json["score"] < 100
    r = user.api("/api/writing/check", {"text": "I am agree. He go to school every days.", "level": "A1",
                                        "prompt": "Describe your routine"})
    assert r.json["estimated"] is True and r.json["corrections"]


# --------------------------------------------------------------------------- settings / backup
def test_settings_and_backup_roundtrip(user, app):
    r = user.post("/settings", {"name": "Hind B", "daily_goal_xp": "80", "new_words_per_day": "10",
                                "speech_rate": "0.9", "darija_support": "balanced", "theme": "light"})
    assert r.status_code == 302
    user.api("/api/vocab/add", {"keys": ["deadline"]})
    exported = user.get("/settings/export")
    data = json.loads(exported.data)
    assert data["user"]["name"] == "Hind B" and data["tables"]["UserWord"]
    user.api("/api/vocab/add", {"keys": ["supplier"]})
    r = user.post("/settings/import", {"backup": (io.BytesIO(exported.data), "backup.json")},
                  content_type="multipart/form-data")
    assert r.status_code == 302
    with app.app_context():
        keys = {w.word_key for w in UserWord.query.all()}
        assert keys == {"deadline"}
    r = user.post("/settings/import", {"backup": (io.BytesIO(b'{"x":1}'), "bad.json")},
                  content_type="multipart/form-data", follow_redirects=True)
    assert b"not a HIND ENGLISH AI backup" in r.data


def test_change_password(user, app):
    user.get("/settings")
    user.post("/settings/password", {"current": "secret123", "new": "newsecret456"})
    with app.app_context():
        assert User.query.first().check_password("newsecret456")


def test_ai_test_endpoint_offline(user):
    r = user.api("/api/ai/test", {})
    assert r.json["ok"] is False and "offline" in r.json["message"].lower()


def test_streak(user, app):
    from app.models import Activity
    from progress.tracker import streak
    with app.app_context():
        u = User.query.first()
        for i in range(3):
            db.session.add(Activity(user_id=u.id, day=date.today() - timedelta(days=i), xp=10))
        db.session.commit()
        assert streak(u) == 3


def test_quiz_page_keeps_question_numbers(user):
    """Regression: the browser needs each question's number to send answers back (0% bug)."""
    import json as _json
    import re as _re
    sid = _start(user, "level")
    html = user.get(f"/quiz/{sid}").get_data(as_text=True)
    data = _json.loads(_re.search(r'<script type="application/json" id="quiz-data">(.*?)</script>', html, _re.S).group(1))
    assert [q["n"] for q in data] == list(range(len(data)))
    assert all("answer" not in q and "accepted" not in q for q in data)  # answers stay secret
