# -*- coding: utf-8 -*-
"""CEFR curriculum A0-B2: levels -> modules -> lessons.

Every lesson combines: an explanation (grammar topic), vocabulary, listening,
speaking (repeat + free answer), reading (some lessons), writing and a quiz.
"""
from learning.content.grammar import GRAMMAR_BY_ID
from learning.content.skills import LISTENING, SPEAKING_PROMPTS, WRITING_PROMPTS
from learning.content.vocabulary import VOCAB_TOPICS, words_for_topic

LEVELS = ["A0", "A1", "A2", "B1", "B2"]

LEVEL_INFO = {
    "A0": dict(name="Absolute Beginner", darija="البداية من الصفر: الحروف، الأرقام، التحية، وجمل بسيطة.",
               can_do=["Spell your name", "Say numbers and the time", "Introduce yourself", "Use am / is / are"]),
    "A1": dict(name="Beginner", darija="تهضري على الحياة اليومية، العائلة، الخدمة، والماضي البسيط.",
               can_do=["Describe your routine", "Talk about the past simply", "Ask questions", "Shop and order food"]),
    "A2": dict(name="Elementary", darija="تحكي تجاربك، تهضري على المستقبل، تقارني وتعطي نصائح.",
               can_do=["Tell a story in the past", "Make plans", "Compare things", "Give advice"]),
    "B1": dict(name="Intermediate", darija="تعبري على رأيك، تهضري على التجارب، وتستعملي الإنجليزية ف الخدمة.",
               can_do=["Use the present perfect", "Express opinions", "Take part in meetings", "Explain technical problems"]),
    "B2": dict(name="Upper Intermediate", darija="تهضري بطلاقة، تناقشي، تقدمي، وتنجحي ف الأنترفيو والإيميلات المهنية.",
               can_do=["Discuss complex topics", "Pass job interviews", "Write professional emails", "Negotiate"]),
}

# (lesson_key, title, grammar_id, vocab_topic, reading_id, scenario_id)
_SYLLABUS = {
    "A0": [
        ("First steps", [
            ("alphabet", "The alphabet and spelling", "alphabet", "greetings", None, None),
            ("greetings", "Hello, goodbye and polite words", None, "greetings", None, "introduce_yourself"),
            ("numbers", "Numbers and telling the time", None, "numbers", None, None),
        ]),
        ("Who I am", [
            ("to_be", "I am, you are: the verb to be", "verb_to_be", "colors_adjectives", "r_a0_1", "introduce_yourself"),
            ("pronouns", "My, your, his, her", "pronouns_possessives", "family", None, None),
            ("articles", "A, an, the and plurals", "articles_plurals", "colors_adjectives", None, None),
        ]),
        ("My world", [
            ("there_is", "This, that and there is / there are", "demonstratives_there_is", "colors_adjectives", "r_a0_2", None),
            ("have", "Have and has: my family and things", "have_got", "family", None, None),
        ]),
    ],
    "A1": [
        ("Daily life", [
            ("present_simple", "Present Simple: my routine", "present_simple", "home_routine", "r_a1_1", "daily_life"),
            ("frequency", "Always, usually, never", "adverbs_frequency", "days_months", None, "daily_life"),
            ("present_continuous", "Present Continuous: what's happening now", "present_continuous", "home_routine", None, None),
            ("simple_vs_cont", "Routine or right now?", "simple_vs_continuous", "work_jobs", None, None),
        ]),
        ("The past and questions", [
            ("was_were", "Was and were", "past_be", "days_months", None, None),
            ("past_simple", "Past Simple: what I did", "past_simple", "food", "r_a1_2", None),
            ("questions", "Asking questions: who, what, where", "wh_questions", "shopping", None, "shopping"),
        ]),
        ("Practical English", [
            ("can", "Can and can't", "can_ability", "work_jobs", None, None),
            ("quantities", "Some, any, much, many", "countable_quantifiers", "food", None, "restaurant"),
            ("in_on_at", "In, on, at: time and place", "prepositions_time_place", "days_months", None, None),
        ]),
    ],
    "A2": [
        ("Stories and experiences", [
            ("past_continuous", "Past Continuous: telling stories", "past_continuous", "experiences", "r_a2_1", None),
            ("used_to", "Used to: how life was", "used_to", "experiences", None, None),
        ]),
        ("The future", [
            ("going_to", "Plans with going to", "going_to", "town_travel", None, "travel"),
            ("will", "Will: decisions, promises, predictions", "will_future", "weather_nature", None, None),
        ]),
        ("Comparing and advising", [
            ("comparatives", "Bigger, better, the best", "comparatives", "feelings", None, None),
            ("obligation", "Must, have to, should", "modals_obligation", "health_body", "r_a2_2", None),
            ("ing_to", "Enjoy doing / want to do", "gerund_infinitive", "feelings", None, "colleagues"),
            ("prepositions", "Verbs with prepositions", "prepositions_movement", "town_travel", None, None),
        ]),
    ],
    "B1": [
        ("Life experience", [
            ("present_perfect", "Present Perfect: experience and results", "present_perfect", "workplace", None, None),
            ("perfect_vs_past", "Present Perfect or Past Simple?", "perfect_vs_past", "experiences", None, None),
            ("pp_continuous", "I have been working here for two years", "present_perfect_continuous", "workplace", None, "remote_work"),
        ]),
        ("Possibilities", [
            ("first_conditional", "If it rains, we will...", "first_conditional", "technology", None, None),
            ("second_conditional", "If I were you, I would...", "second_conditional", "opinions", None, None),
        ]),
        ("Professional communication", [
            ("passive", "The passive voice in technical English", "passive_basic", "engineering_cad", "r_b1_2", "cad_design"),
            ("reported", "Reporting what people said", "reported_speech", "workplace", None, "meeting"),
            ("relative", "Who, which, that, where", "relative_clauses", "technology", None, "technical_problem"),
            ("opinions", "Giving opinions and agreeing", "opinions_agreeing", "opinions", "r_b1_1", "meeting"),
        ]),
    ],
    "B2": [
        ("Advanced grammar", [
            ("past_perfect", "Past Perfect: what had happened", "past_perfect", "experiences", None, None),
            ("third_conditional", "Third and mixed conditionals", "third_mixed_conditional", "society", None, None),
            ("wishes", "I wish / If only", "wishes", "interviews", None, None),
            ("deduction", "Must have, might have, can't have", "modals_deduction", "society", None, None),
            ("future_perfect", "Future Continuous and Future Perfect", "future_perfect_continuous", "meetings_business", None, None),
        ]),
        ("Fluent communication", [
            ("passive_advanced", "Advanced passive and causative", "passive_advanced", "automotive_biw", "r_b2_1", None),
            ("reported_questions", "Reported questions and commands", "reported_questions", "interviews", None, None),
            ("linking", "Although, however, despite", "linking_words", "society", "r_b2_2", None),
            ("phrasal_verbs", "Phrasal verbs at work", "phrasal_verbs", "phrasal_verbs", None, "client"),
            ("idioms", "Natural idioms and expressions", None, "idioms", None, "colleagues"),
        ]),
        ("Professional English for Engineers", [
            ("pro_biw", "Body in White and automotive engineering", "passive_advanced", "automotive_biw", "r_b2_1", "biw_engineering"),
            ("pro_cad", "CAD reviews: CATIA V5 and Siemens NX", "relative_clauses", "engineering_cad", None, "cad_design"),
            ("pro_email", "Professional emails", "linking_words", "emails", None, "professional_email"),
            ("pro_interview", "Technical job interviews", "present_perfect_continuous", "interviews", None, "job_interview"),
            ("pro_salary", "Negotiating salary and conditions", "second_conditional", "meetings_business", None, "salary"),
        ]),
    ],
}


def _build():
    lessons, modules = [], []
    for level in LEVELS:
        listen_items = [l for l in LISTENING if l["level"] == level]
        speak = SPEAKING_PROMPTS[level]
        write = WRITING_PROMPTS[level]
        order = 0
        for m_idx, (module_title, items) in enumerate(_SYLLABUS[level]):
            module_id = f"{level.lower()}_m{m_idx + 1}"
            module_lessons = []
            for key, title, grammar_id, vocab_topic, reading_id, scenario_id in items:
                order += 1
                lesson_id = f"{level.lower()}_{key}"
                g = GRAMMAR_BY_ID.get(grammar_id) if grammar_id else None
                repeat = []
                if g:
                    repeat = [e[0] for e in (g["positive"] + g["questions"])][:3]
                elif vocab_topic:
                    repeat = [w["example"] for w in words_for_topic(vocab_topic)][:3]
                lesson = dict(
                    id=lesson_id, level=level, module_id=module_id, module_title=module_title, order=order,
                    title=title, grammar_id=grammar_id, vocab_topic=vocab_topic,
                    vocab_title=VOCAB_TOPICS[vocab_topic][1] if vocab_topic else None,
                    reading_id=reading_id, scenario_id=scenario_id,
                    listening_id=listen_items[(order - 1) % len(listen_items)]["id"] if listen_items else None,
                    repeat_sentences=repeat,
                    speaking_prompt=speak[(order - 1) % len(speak)],
                    writing_prompt=write[(order - 1) % len(write)],
                )
                lessons.append(lesson)
                module_lessons.append(lesson_id)
            modules.append(dict(id=module_id, level=level, title=module_title, lessons=module_lessons))
    return lessons, modules


LESSONS, MODULES = _build()
LESSONS_BY_ID = {l["id"]: l for l in LESSONS}


def lessons_for_level(level):
    return [l for l in LESSONS if l["level"] == level]


def modules_for_level(level):
    return [m for m in MODULES if m["level"] == level]


def next_level(level):
    i = LEVELS.index(level)
    return LEVELS[i + 1] if i + 1 < len(LEVELS) else None
