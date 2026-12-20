# -*- coding: utf-8 -*-
"""Question generators. Every question is a dict that is stored (with its answer)
in a QuizSession; only the public part is sent to the browser."""
import random

from learning.content.grammar import GRAMMAR_BY_ID, topics_for_level
from learning.content.skills import LISTENING, LISTENING_BY_ID, READINGS, SPEAKING_PROMPTS, WRITING_PROMPTS
from learning.content.vocabulary import VOCABULARY, VOCAB_BY_KEY, words_for_level

LEVEL_ORDER = ["A0", "A1", "A2", "B1", "B2"]
PUBLIC_FIELDS = {"n", "id", "type", "skill", "prompt", "options", "text", "passage_id", "passage_title",
                 "passage", "level", "topic", "hint", "min_words", "audio_only", "target"}


def public(q):
    out = {k: v for k, v in q.items() if k in PUBLIC_FIELDS}
    if q["type"] in ("listen_mc", "dictation"):
        out["audio_only"] = True
    return out


def grammar_question(topic_id, index, rng):
    topic = GRAMMAR_BY_ID[topic_id]
    ex = topic["exercises"][index]
    base = dict(id=f"g:{topic_id}:{index}", skill="grammar", topic=topic_id, level=topic["level"])
    if ex[0] == "mc":
        _, prompt, options, answer, explain = ex
        order = list(range(len(options)))
        rng.shuffle(order)
        return dict(base, type="mc", prompt=prompt, options=[options[i] for i in order],
                    answer=order.index(answer), explain=explain, correct_text=options[answer])
    kind, prompt, accepted, explain = ex
    return dict(base, type=kind, prompt=prompt, accepted=accepted, explain=explain,
                hint="Write the corrected sentence." if kind == "fix" else "Type the missing word(s).")


def grammar_questions(topic_ids, n, rng, only_mc=False):
    pool = []
    for tid in topic_ids:
        for i, ex in enumerate(GRAMMAR_BY_ID[tid]["exercises"]):
            if only_mc and ex[0] != "mc":
                continue
            pool.append((tid, i))
    rng.shuffle(pool)
    return [grammar_question(t, i, rng) for t, i in pool[:n]]


def vocab_question(word, rng, level=None, mode=None):
    level = level or word["level"]
    same = [w for w in VOCABULARY if w["key"] != word["key"] and w["pos"].split("/")[0] == word["pos"].split("/")[0]]
    if len(same) < 3:
        same = [w for w in VOCABULARY if w["key"] != word["key"]]
    distractors = rng.sample(same, 3)
    mode = mode or ("darija" if LEVEL_ORDER.index(level) <= 1 else rng.choice(["definition", "word"]))
    base = dict(id=f"v:{word['key']}:{mode}", skill="vocabulary", topic=word["topic"], level=word["level"],
                word_key=word["key"])
    if mode == "darija":
        options = [word["darija"]] + [d["darija"] for d in distractors]
        prompt = f"What does \u201c{word['word']}\u201d mean?"
        correct = word["darija"]
    elif mode == "definition":
        options = [word["definition"]] + [d["definition"] for d in distractors]
        prompt = f"Choose the best definition of \u201c{word['word']}\u201d."
        correct = word["definition"]
    else:
        options = [word["word"]] + [d["word"] for d in distractors]
        prompt = f"Which word matches: \u201c{word['definition']}\u201d?"
        correct = word["word"]
    rng.shuffle(options)
    return dict(base, type="mc", prompt=prompt, options=options, answer=options.index(correct),
                explain=f"{word['word']} = {word['darija']} \u2014 {word['example']}", correct_text=correct,
                text=word["word"])


def vocab_questions(words, n, rng, level=None):
    words = list(words)
    rng.shuffle(words)
    return [vocab_question(w, rng, level) for w in words[:n]]


def reading_questions(reading):
    out = []
    for i, (q, options, answer) in enumerate(reading["questions"]):
        rng = random.Random(f"{reading['id']}:{i}")
        order = list(range(len(options)))
        rng.shuffle(order)
        out.append(dict(id=f"r:{reading['id']}:{i}", type="mc", skill="reading", level=reading["level"],
                        passage_id=reading["id"], passage_title=reading["title"], passage=reading["text"],
                        prompt=q, options=[options[j] for j in order], answer=order.index(answer),
                        explain=f"Answer: {options[answer]}", correct_text=options[answer]))
    return out


def listening_question(item, rng):
    if item.get("dictation"):
        return dict(id=f"l:{item['id']}", type="dictation", skill="listening", level=item["level"], text=item["text"],
                    prompt="Listen and write exactly what you hear.", accepted=[item["text"]],
                    explain=f"Text: {item['text']}")
    order = list(range(len(item["options"])))
    rng.shuffle(order)
    return dict(id=f"l:{item['id']}", type="listen_mc", skill="listening", level=item["level"], text=item["text"],
                prompt=item["question"], options=[item["options"][j] for j in order],
                answer=order.index(item["answer"]), explain=f"Audio: \u201c{item['text']}\u201d",
                correct_text=item["options"][item["answer"]])


def dictation_question(sentence, level, idx=0):
    return dict(id=f"d:{level}:{idx}", type="dictation", skill="listening", level=level, text=sentence,
                prompt="Listen and write exactly what you hear.", accepted=[sentence], explain=f"Text: {sentence}")


def speak_repeat_question(sentence, level, idx=0):
    return dict(id=f"s:{level}:{idx}", type="speak", skill="speaking", level=level, target=sentence,
                prompt="Listen, then say this sentence aloud.", text=sentence,
                explain=f"Target: {sentence}")


def speak_free_question(prompt, level, idx=0):
    min_words = {"A0": 6, "A1": 12, "A2": 20, "B1": 35, "B2": 50}[level]
    return dict(id=f"sf:{level}:{idx}", type="speak_free", skill="speaking", level=level, prompt=prompt,
                min_words=min_words, explain="Speaking is scored on length, accuracy and range (estimated).")


def writing_question(prompt, level, idx=0):
    min_words = {"A0": 15, "A1": 35, "A2": 60, "B1": 100, "B2": 140}[level]
    return dict(id=f"w:{level}:{idx}", type="write", skill="writing", level=level, prompt=prompt,
                min_words=min_words, explain="Writing is scored on length, accuracy, organisation and range.")


def listening_for_level(level):
    return [l for l in LISTENING if l["level"] == level]


def readings_for_level(level):
    return [r for r in READINGS if r["level"] == level]


def writing_prompts(level):
    return WRITING_PROMPTS[level]


def speaking_prompts(level):
    return SPEAKING_PROMPTS[level]


def level_grammar_ids(level):
    return [t["id"] for t in topics_for_level(level)]


def level_words(level):
    return words_for_level(level)


__all__ = ["public", "grammar_questions", "grammar_question", "vocab_questions", "vocab_question",
           "reading_questions", "listening_question", "dictation_question", "speak_repeat_question",
           "speak_free_question", "writing_question", "LISTENING_BY_ID", "VOCAB_BY_KEY"]
