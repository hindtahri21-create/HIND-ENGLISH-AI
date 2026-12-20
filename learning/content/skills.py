# -*- coding: utf-8 -*-
"""Reading passages, listening items and writing/speaking prompts per CEFR level."""

# Reading: id -> dict(level, title, text, questions=[(q, options, answer_index)])
READINGS = [
    dict(id="r_a0_1", level="A0", title="My name is Hind",
         text="Hello! My name is Hind. I am from Morocco. I live in Kenitra. I am an engineer. "
              "I have one brother and two sisters. My brother is a student. My favourite colour is blue.",
         questions=[("Where is Hind from?", ["Morocco", "Spain", "France"], 0),
                    ("What is her job?", ["Engineer", "Student", "Doctor"], 0),
                    ("How many sisters does she have?", ["Two", "One", "Three"], 0)]),
    dict(id="r_a0_2", level="A0", title="In the office",
         text="This is my office. It is small but beautiful. There is a desk and a big computer. "
              "There are two windows. My colleague Omar is here. He is friendly.",
         questions=[("Is the office big?", ["No, it is small", "Yes, it is big", "It is old"], 0),
                    ("How many windows are there?", ["Two", "One", "Four"], 0),
                    ("Who is Omar?", ["A colleague", "A brother", "A teacher"], 0)]),
    dict(id="r_a1_1", level="A1", title="A day in my life",
         text="I usually wake up at 6:30. I take a shower and have breakfast with my family. "
              "I go to work by tram. I start work at 8:30. At lunchtime I eat with my colleagues. "
              "I finish at 5 and go to the gym twice a week. In the evening I study English for thirty minutes.",
         questions=[("How does she go to work?", ["By tram", "By car", "On foot"], 0),
                    ("When does she start work?", ["At 8:30", "At 6:30", "At 5:00"], 0),
                    ("How often does she go to the gym?", ["Twice a week", "Every day", "Never"], 0),
                    ("What does she do in the evening?", ["She studies English", "She cooks", "She works"], 0)]),
    dict(id="r_a1_2", level="A1", title="At the market",
         text="On Saturday I went to the market with my mother. We bought vegetables, fruit and bread. "
              "The tomatoes were cheap but the meat was expensive. We didn't buy fish because there wasn't any. "
              "We paid in cash and went home by taxi.",
         questions=[("When did they go to the market?", ["On Saturday", "On Sunday", "On Friday"], 0),
                    ("What was expensive?", ["The meat", "The tomatoes", "The bread"], 0),
                    ("Why didn't they buy fish?", ["There wasn't any", "It was expensive", "They don't like it"], 0)]),
    dict(id="r_a2_1", level="A2", title="My first trip abroad",
         text="Two years ago I travelled to Spain for the first time. I was nervous because I didn't speak Spanish well. "
              "When I arrived at the airport, my luggage was missing. While I was waiting at the information desk, "
              "a kind woman helped me in English. The next day the airline found my bag. In the end, the trip was amazing "
              "and I'm going to visit Spain again next summer.",
         questions=[("Why was she nervous?", ["She didn't speak Spanish well", "She lost her passport", "The flight was late"], 0),
                    ("What problem did she have?", ["Her luggage was missing", "She missed the flight", "Her hotel was closed"], 0),
                    ("What is she going to do next summer?", ["Visit Spain again", "Learn Spanish", "Stay at home"], 0)]),
    dict(id="r_a2_2", level="A2", title="Healthy habits",
         text="Doctors say we should drink at least one and a half litres of water a day. We should also sleep seven to eight hours. "
              "Many people don't have time to exercise, but walking for thirty minutes is enough. "
              "You don't have to go to an expensive gym. However, you mustn't sit all day without moving.",
         questions=[("How long should we walk?", ["Thirty minutes", "Two hours", "Ten minutes"], 0),
                    ("Is an expensive gym necessary?", ["No", "Yes", "Only for young people"], 0),
                    ("What mustn't we do?", ["Sit all day without moving", "Drink water", "Walk"], 0)]),
    dict(id="r_b1_1", level="B1", title="Working remotely",
         text="Since the pandemic, many engineers have been working from home at least part of the week. "
              "Supporters say remote work saves commuting time and improves concentration. Critics argue that "
              "collaboration suffers, especially for junior employees who learn by watching experienced colleagues. "
              "Many companies have therefore adopted a hybrid model: two or three days in the office and the rest at home. "
              "If companies want hybrid work to succeed, they will need clear rules and good digital tools.",
         questions=[("What is one advantage of remote work mentioned?", ["It saves commuting time", "It increases salaries", "It replaces meetings"], 0),
                    ("Who may suffer most from remote work, according to critics?", ["Junior employees", "Managers", "Clients"], 0),
                    ("What is a hybrid model?", ["Some days at the office, some at home", "Working only at night", "Working for two companies"], 0),
                    ("What do companies need for hybrid work to succeed?", ["Clear rules and good tools", "Bigger offices", "More holidays"], 0)]),
    dict(id="r_b1_2", level="B1", title="The new CAD software",
         text="Last month our department switched from CATIA V5 to a new version of the software. The training was organised by the IT team "
              "and was attended by twenty engineers. At first, several colleagues complained that the interface was confusing. "
              "However, after two weeks most of them said they had become faster at creating assemblies. "
              "The manager told us that the company would review the results in June.",
         questions=[("Who organised the training?", ["The IT team", "The manager", "A supplier"], 0),
                    ("What was the first reaction?", ["Some found the interface confusing", "Everyone loved it", "Nobody attended"], 0),
                    ("What happened after two weeks?", ["Most became faster", "They went back to the old version", "The software crashed"], 0)]),
    dict(id="r_b2_1", level="B2", title="Lightweighting in the automotive industry",
         text="Reducing vehicle weight has become one of the main priorities in automotive engineering. Although high-strength steels "
              "remain dominant in body-in-white structures, aluminium and composite materials are increasingly used in closures and "
              "reinforcements. Lighter vehicles consume less energy, which is particularly significant for electric cars, whose range "
              "depends heavily on mass. Nevertheless, lightweight materials bring challenges: joining aluminium to steel requires "
              "techniques other than conventional spot welding, and repair costs may increase. Had manufacturers not invested in new "
              "joining technologies a decade ago, mixed-material bodies would hardly be feasible today.",
         questions=[("Which material is still dominant in BIW structures?", ["High-strength steel", "Aluminium", "Composites"], 0),
                    ("Why is weight especially important for electric cars?", ["Range depends heavily on mass", "Batteries are cheap", "They are slower"], 0),
                    ("What challenge do mixed materials create?", ["Joining needs techniques other than spot welding", "They cannot be painted", "They are too heavy"], 0),
                    ("What does the last sentence suggest?", ["Earlier investment made mixed-material bodies possible", "Manufacturers ignored joining technology", "Mixed materials are impossible today"], 0)]),
    dict(id="r_b2_2", level="B2", title="Is a degree still necessary?",
         text="For decades, a university degree was seen as the safest path to a well-paid career. Today, some technology companies "
              "have dropped degree requirements, arguing that practical skills and portfolios are better predictors of performance. "
              "Critics point out, however, that degrees still provide a solid theoretical foundation, particularly in fields such as "
              "engineering, where safety depends on rigorous understanding. It seems likely that, in the long run, employers will value "
              "a combination of formal education and demonstrable skills rather than one or the other.",
         questions=[("Why have some companies dropped degree requirements?", ["They value practical skills and portfolios", "Degrees are too expensive", "Universities closed"], 0),
                    ("What do critics say?", ["Degrees give a strong theoretical foundation", "Degrees are useless", "Portfolios are dishonest"], 0),
                    ("What is the writer's conclusion?", ["Employers will value both education and skills", "Degrees will disappear", "Skills don't matter"], 0)]),
]

READINGS_BY_ID = {r["id"]: r for r in READINGS}

# Listening: the text is played with speech synthesis; learner answers a question or writes a dictation.
LISTENING = [
    dict(id="l_a0_1", level="A0", text="Hello, my name is Sara. I am twenty-five years old.",
         question="How old is Sara?", options=["25", "35", "20"], answer=0),
    dict(id="l_a0_2", level="A0", text="This is my brother. He is a doctor.",
         question="What is her brother's job?", options=["Doctor", "Engineer", "Teacher"], answer=0),
    dict(id="l_a0_3", level="A0", text="There are three books on the table.", dictation=True),
    dict(id="l_a1_1", level="A1", text="I usually get up at seven, but on Saturdays I get up at ten.",
         question="When does the speaker get up on Saturdays?", options=["At ten", "At seven", "At eight"], answer=0),
    dict(id="l_a1_2", level="A1", text="Excuse me, how much is this jacket? It's four hundred dirhams.",
         question="How much is the jacket?", options=["400 dirhams", "40 dirhams", "4000 dirhams"], answer=0),
    dict(id="l_a1_3", level="A1", text="She works in an office and she goes to work by bus.", dictation=True),
    dict(id="l_a2_1", level="A2", text="I was driving to work when I saw the accident, so I called the police.",
         question="What was the speaker doing when he saw the accident?", options=["Driving to work", "Walking home", "Calling the police"], answer=0),
    dict(id="l_a2_2", level="A2", text="We are going to visit my grandmother next weekend because it's her birthday.",
         question="Why are they visiting the grandmother?", options=["It's her birthday", "She is ill", "She is moving"], answer=0),
    dict(id="l_a2_3", level="A2", text="You should drink more water and you mustn't skip breakfast.", dictation=True),
    dict(id="l_b1_1", level="B1", text="I've been working on this project since January, and we've already finished the first prototype.",
         question="What have they already finished?", options=["The first prototype", "The whole project", "The budget"], answer=0),
    dict(id="l_b1_2", level="B1", text="If the supplier delivers the parts on Monday, we will start the tests on Wednesday.",
         question="When will the tests start if the parts arrive on Monday?", options=["Wednesday", "Monday", "Friday"], answer=0),
    dict(id="l_b1_3", level="B1", text="The new drawings were sent to the client yesterday afternoon.", dictation=True),
    dict(id="l_b2_1", level="B2", text="Had we tested the prototype earlier, we would have identified the clash before the tooling was ordered.",
         question="What is the speaker's main point?", options=["Earlier testing would have revealed the clash", "The tooling was perfect", "The prototype was never tested"], answer=0),
    dict(id="l_b2_2", level="B2", text="Although the budget is tight, I'd suggest we carry out a feasibility study before committing to aluminium panels.",
         question="What does the speaker suggest?", options=["A feasibility study first", "Buying aluminium immediately", "Cancelling the project"], answer=0),
    dict(id="l_b2_3", level="B2", text="By the end of the quarter, the team will have reduced the body weight by six percent.", dictation=True),
]

LISTENING_BY_ID = {l["id"]: l for l in LISTENING}

WRITING_PROMPTS = {
    "A0": ["Write 3 sentences about yourself: your name, your city and your job.",
           "Write 3 sentences about your family."],
    "A1": ["Describe your daily routine in 5 sentences.",
           "Write about what you did last weekend (5 sentences)."],
    "A2": ["Describe a trip you took. What happened? (60-80 words)",
           "Give advice to a friend who wants to be healthier. Use should and must. (60-80 words)"],
    "B1": ["Write an email to your manager asking to work from home two days a week. Give reasons. (100-120 words)",
           "Do you think remote work is better than office work? Give your opinion with examples. (120 words)"],
    "B2": ["Write a professional email to a supplier complaining about late deliveries and proposing a solution. (150 words)",
           "Discuss the advantages and disadvantages of electric cars for Morocco. (180 words)"],
}

SPEAKING_PROMPTS = {
    "A0": ["Say your name, your age and where you are from.", "Describe your family in three sentences."],
    "A1": ["Describe what you do every morning.", "Talk about what you did yesterday."],
    "A2": ["Describe your last holiday.", "What are you going to do next weekend?"],
    "B1": ["Talk about your job and how long you have been doing it.", "Give your opinion about learning English online."],
    "B2": ["Explain a technical problem you solved and how you solved it.", "Describe what you would have done differently in your career."],
}
