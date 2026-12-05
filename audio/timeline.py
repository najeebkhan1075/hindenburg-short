# Hindenburg picture/sound timeline. DUR is the measured voice.wav duration; every
# beat is anchored to words.json (sentence-by-sentence estimated timings).
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 69.083 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    """start time of the n-th occurrence of a word in words.json"""
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.147, 2: 6.979, 3: 12.924, 4: 15.166, 5: 17.971, 6: 19.757,
        7: 21.892, 8: 24.188, 9: 25.357, 10: 26.633, 11: 28.58, 12: 32.727,
        13: 37.491, 14: 45.85, 15: 48.763, 16: 51.917, 17: 54.132, 18: 58.95,
        19: 62.292, 20: 64.024}

# ---- anchors from the narration (words.json / sentences.json) ----
# Sentence starts (exact, from sentences.json) are the reliable anchors;
# word_start is only used for words that occur exactly once.
HOOK_END = SENT[1]                       # 4.147  hook -> setting ("Lakehurst, New Jersey...")
SETTING_END = SENT[4]                    # 15.166 action (landing: "After three days...")
LANDING = SENT[4]                        # 15.166 "After three days in the air, it came in to land."
ROPES = word_start("ropes.")             # 19.431 ground crew catches the ropes
FLAME = SENT[6]                          # 19.757 "A small flame appeared at the tail."
FIRE_RACE = SENT[7]                      # 21.892 "Then the fire raced forward, cell by cell."
TAIL_DROP = SENT[8]                      # 24.188 "The tail dropped."
NOSE = SENT[9]                           # 25.357 "The nose rose."
SNAP = SENT[11]                          # 28.58  "In about thirty-four seconds..." / bow crashes down
WRECK = SNAP                             # skeleton of smoking metal on the field
LUCKILY = SENT[12]                       # 32.727 deadpan: survivors walked away
UNLUCKY = SENT[13]                       # 37.491
HUMANITY = word_start('humanity!"')      # 41.149 "Oh, the humanity!"
BALLOON = SENT[14]                       # 45.85  balloon analogy ("It is like filling a balloon...")
STOVE_END = word_end("stove.")           # 48.763 "...gas from a stove."
SPARK = word_start("spark")              # 49.317 "One tiny spark is enough" (first occurrence)
NEVER_FOUND = SENT[16]                   # 51.917 "The exact spark was never found."
STATIC = SENT[17]                        # 54.132 "The leading idea is static electricity..."
AFTER = SENT[18]                         # 58.95  consequence ("After that, no one ever...")
FLEW = SENT[19]                          # 62.292 callback: "It flew for just one year."
FAMOUS = SENT[20]                        # 64.024 "It is still the most famous airship in the world"
END = DUR

# music dropout: silent from the flame through the wreck + deadpan start
DROPOUT_START = FLAME
RETURN = LUCKILY
CRASH = SNAP
POP = SPARK

# music sections (name, start, end) — also the mix level-automation sections
SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, FLAME),
    ("dropout", FLAME, RETURN),
    ("return", RETURN, BALLOON),
    ("balloon", BALLOON, AFTER),
    ("consequence", AFTER, FLEW),
    ("callback", FLEW, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
