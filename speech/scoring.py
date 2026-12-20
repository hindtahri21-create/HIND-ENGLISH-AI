"""Text comparison used for dictation, repeat-after-me and pronunciation practice.

IMPORTANT (honesty note): browser speech recognition returns *words*, not phonemes.
These scores measure how many target words the recogniser understood, which is a
useful intelligibility signal, but NOT a phoneme-level pronunciation analysis.
"""
import re
from difflib import SequenceMatcher

_CONTRACTIONS = {
    "i'm": "i am", "you're": "you are", "he's": "he is", "she's": "she is", "it's": "it is",
    "we're": "we are", "they're": "they are", "isn't": "is not", "aren't": "are not",
    "wasn't": "was not", "weren't": "were not", "don't": "do not", "doesn't": "does not",
    "didn't": "did not", "can't": "cannot", "won't": "will not", "i'll": "i will",
    "you'll": "you will", "we'll": "we will", "they'll": "they will", "i've": "i have",
    "we've": "we have", "they've": "they have", "you've": "you have", "i'd": "i would",
    "haven't": "have not", "hasn't": "has not", "hadn't": "had not", "shouldn't": "should not",
    "wouldn't": "would not", "couldn't": "could not", "mustn't": "must not", "let's": "let us",
    "that's": "that is", "there's": "there is", "what's": "what is",
}

_NUMBERS = {"0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six",
            "7": "seven", "8": "eight", "9": "nine", "10": "ten", "12": "twelve", "20": "twenty",
            "25": "twenty five", "100": "one hundred"}


def normalize(text, expand=True):
    text = (text or "").lower().replace("\u2019", "'").replace("\u2018", "'")
    text = text.replace("can not", "cannot")
    text = re.sub(r"[^a-z0-9'\s-]", " ", text)
    text = text.replace("-", " ")
    words = text.split()
    out = []
    for w in words:
        w = w.strip("'")
        if expand and w in _CONTRACTIONS:
            out.extend(_CONTRACTIONS[w].split())
        elif expand and w in _NUMBERS:
            out.extend(_NUMBERS[w].split())
        elif w:
            out.append(w)
    return out


def compare(target, attempt):
    """Align target and attempt word lists.

    Returns dict(score 0-100, matched, total, words=[{word, status}], missing, extra)
    status: ok | missing | wrong
    """
    t = normalize(target)
    a = normalize(attempt)
    if not t:
        return dict(score=0, matched=0, total=0, words=[], missing=[], extra=[])
    sm = SequenceMatcher(a=t, b=a, autojunk=False)
    words, missing, extra = [], [], []
    matched = 0
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for w in t[i1:i2]:
                words.append(dict(word=w, status="ok"))
                matched += 1
        elif tag == "replace":
            for w in t[i1:i2]:
                words.append(dict(word=w, status="wrong"))
                missing.append(w)
            extra.extend(a[j1:j2])
        elif tag == "delete":
            for w in t[i1:i2]:
                words.append(dict(word=w, status="missing"))
                missing.append(w)
        elif tag == "insert":
            extra.extend(a[j1:j2])
    total = len(t)
    penalty = min(len(extra), total) * 0.25
    score = max(0.0, (matched - penalty) / total) * 100
    return dict(score=round(score, 1), matched=matched, total=total, words=words, missing=missing, extra=extra)


def is_equivalent(answer, accepted, threshold=0.93):
    """True if answer matches one of the accepted strings (normalised), with small tolerance."""
    a = " ".join(normalize(answer))
    for acc in accepted:
        b = " ".join(normalize(acc))
        if a == b:
            return True
        if len(b) > 12 and SequenceMatcher(a=a, b=b).ratio() >= threshold:
            return True
    return False
