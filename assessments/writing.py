# -*- coding: utf-8 -*-
"""Writing and free-speaking evaluation.

With an AI provider, the text is scored by the model (JSON rubric). Without one, an
offline estimator is used. Offline scores are labelled "estimated" in the UI.
"""
import logging
import re

from ai.corrector import correct_text
from ai.providers import AIUnavailable

log = logging.getLogger(__name__)

CONNECTORS = {
    "A0": ["and", "but"],
    "A1": ["and", "but", "because", "then", "so"],
    "A2": ["because", "so", "then", "after that", "when", "while", "but"],
    "B1": ["however", "although", "because", "for example", "in my opinion", "first", "finally", "so", "also"],
    "B2": ["however", "although", "despite", "therefore", "moreover", "in addition", "whereas", "as a result",
           "on the other hand", "nevertheless", "in conclusion"],
}


def offline_evaluate(text, level, min_words):
    text = (text or "").strip()
    words = re.findall(r"[A-Za-z']+", text)
    n = len(words)
    if n == 0:
        return dict(score=0, feedback=["No answer was given."], corrections=[], estimated=True)
    sentences = [s for s in re.split(r"[.!?]+", text) if s.strip()]
    corrected, corrections = correct_text(text)

    length = min(1.0, n / max(1, min_words))
    # errors per word: 1 error in 10 words costs 0.8 accuracy points of 1.0... scaled so that
    # a short text full of mistakes scores low and a long text with one slip still scores well.
    accuracy = max(0.0, 1.0 - 8.0 * len(corrections) / max(n, 10))
    unique = len({w.lower() for w in words})
    diversity = min(1.0, (unique / n) / 0.6) if n >= 10 else 0.7
    low = text.lower()
    conns = [c for c in CONNECTORS[level] if re.search(r"\b" + re.escape(c) + r"\b", low)]
    organisation = min(1.0, 0.4 + 0.2 * len(conns) + (0.2 if len(sentences) >= 3 else 0))
    caps = sum(1 for s in sentences if s.strip()[:1].isupper()) / max(1, len(sentences))

    score = 100 * (0.25 * length + 0.45 * accuracy + 0.12 * diversity + 0.13 * organisation + 0.05 * caps)
    if corrections:
        score = min(score, 100 - 6 * len(corrections))
    score = min(score, 92)  # offline cannot judge content or task completion, so never claim a perfect score
    feedback = []
    if length < 1:
        feedback.append(f"Write more: {n} words, target at least {min_words}.")
    if corrections:
        feedback.append(f"{len(corrections)} grammar issue(s) found. Check the corrections below.")
    if len(conns) < 2 and level in ("A2", "B1", "B2"):
        feedback.append("Use more linking words, for example: " + ", ".join(CONNECTORS[level][:4]) + ".")
    if diversity < 0.8 and n >= 20:
        feedback.append("Try to vary your vocabulary and avoid repeating the same words.")
    if not feedback:
        feedback.append("Well organised and accurate for this level. Keep going.")
    return dict(score=round(score), feedback=feedback, corrections=corrections, corrected=corrected, estimated=True)


def ai_evaluate(provider, text, level, prompt, min_words):
    messages = [
        {"role": "system", "content": (
            "You are a strict but kind CEFR examiner. Score the learner's English answer for the target level. "
            "Return ONLY JSON: {\"score\": 0-100, \"feedback\": [short strings in simple English], "
            "\"darija_tip\": \"one tip in Moroccan Darija (Arabic script)\", \"corrected\": \"corrected text\"}. "
            f"Target level: {level}. Minimum words: {min_words}. Score task completion, accuracy, range and organisation. "
            "Never inflate scores.")},
        {"role": "user", "content": f"Task: {prompt}\n\nAnswer:\n{text}"},
    ]
    data = provider.chat_json(messages, max_tokens=600)
    score = max(0, min(100, int(float(data.get("score", 0)))))
    fb = data.get("feedback") or []
    if isinstance(fb, str):
        fb = [fb]
    if data.get("darija_tip"):
        fb.append(str(data["darija_tip"]))
    return dict(score=score, feedback=[str(f) for f in fb][:6], corrected=data.get("corrected", ""), estimated=False)


def evaluate(text, level, min_words, prompt="", provider=None):
    base = offline_evaluate(text, level, min_words)
    if provider is not None and provider.available() and base["score"] > 0:
        try:
            result = ai_evaluate(provider, text, level, prompt, min_words)
            result["corrections"] = base["corrections"]
            return result
        except AIUnavailable as exc:
            log.info("Falling back to offline writing evaluation: %s", exc)
    return base
