"""Integrity checks for the learning content."""
from ai.corrector import correct_text
from learning.content.grammar import GRAMMAR_BY_ID, GRAMMAR_TOPICS
from learning.content.scenarios import SCENARIOS
from learning.content.skills import LISTENING, READINGS
from learning.content.vocabulary import VOCABULARY, VOCAB_TOPICS
from learning.curriculum import LESSONS, LEVELS
from speech.scoring import compare, is_equivalent


def test_every_level_has_content():
    for lvl in LEVELS:
        assert [t for t in GRAMMAR_TOPICS if t["level"] == lvl]
        assert [l for l in LESSONS if l["level"] == lvl]
        assert [r for r in READINGS if r["level"] == lvl]
        assert [l for l in LISTENING if l["level"] == lvl]
        assert len([v for v in VOCABULARY if v["level"] == lvl]) >= 30


def test_exercises_are_well_formed():
    for t in GRAMMAR_TOPICS:
        assert t["darija"] and t["structure"] and t["positive"] and len(t["exercises"]) >= 3, t["id"]
        for ex in t["exercises"]:
            if ex[0] == "mc":
                assert 0 <= ex[3] < len(ex[2])
            else:
                assert ex[0] in ("fill", "fix") and ex[2]


def test_lessons_reference_existing_content():
    for l in LESSONS:
        assert l["grammar_id"] is None or l["grammar_id"] in GRAMMAR_BY_ID
        assert l["vocab_topic"] is None or l["vocab_topic"] in VOCAB_TOPICS
        assert l["repeat_sentences"]


def test_unique_keys():
    keys = [v["key"] for v in VOCABULARY]
    assert len(keys) == len(set(keys))
    assert len({l["id"] for l in LESSONS}) == len(LESSONS)
    assert len({s["id"] for s in SCENARIOS}) == len(SCENARIOS)


def test_engineering_module_present():
    titles = " ".join(l["title"] for l in LESSONS)
    assert "CATIA" in titles and "Body in White" in titles
    assert any(s["id"] == "biw_engineering" for s in SCENARIOS)


def test_corrector_does_not_touch_correct_sentences():
    for s in ["I have five years of experience in CAD design.", "Does she work in Rabat?",
              "I agree with you.", "She has been working here since 2020.", "Let it go.",
              "If it rains, we will stay at home.", "I didn't see the email."]:
        fixed, corr = correct_text(s)
        assert not corr, (s, corr)


def test_answer_matching():
    assert is_equivalent("I'm 22 years old", ["I am 22 years old."])
    assert not is_equivalent("I have 22 years", ["I am 22 years old."])
    assert compare("I am an engineer", "I'm an engineer")["score"] == 100
