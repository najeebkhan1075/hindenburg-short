# Hindenburg — voice notes

## Voice
- Voice: default (`avocado_v2:vdc_3756`, "Prudent Seed") — same voice as
  Vasa, one steady tone, English.
- TTS: `/opt/hatch/bin/tts speak --voice default --format wav --speed 135`,
  script from `SCRIPT.md` used verbatim, numbers spelled out as spoken
  ("eight hundred and four feet", "May sixth, nineteen thirty-seven",
  "thirty-four seconds", "sixty-two", "ninety-seven", "seventeen times").
- Speed: **135** (Vasa used 130 for 64.26 s; 135 gives 69.08 s for the
  longer 247-word script — still inside the skill's 55–70 s range).
- File: `voice/voice.wav` — 48 kHz, mono, 16-bit PCM, **69.083 s**,
  247 words, **3.56 words/s**. Raw TTS render kept as
  `voice/voice_raw135.wav` (24 kHz).
- Exact spoken text: `voice/spoken_text.txt`. Script said 246 words;
  the spoken text counts 247 — words.json is built from spoken_text.txt,
  so it is internally exact.

## Word timings (`voice/words.json`)
- Method: **estimated timings, NOT real STT** (same as Vasa — no
  Whisper model on this VM). `voice/make_words.py`: the script was
  re-synthesised sentence-by-sentence (21 sentences, same voice,
  speed 135), each sentence measured with ffprobe, words distributed
  inside each sentence proportional to (character length + 1) with
  0.04 s gaps between words.
- Cross-check: sentence durations summed to 76.293 s vs full voice
  69.083 s, so all timings were scaled by 0.9055 to sum **exactly**
  to 69.083 s. Sentence boundaries in `voice/sentences.json`.
- Verified: all 247 spoken-text words appear exactly once, in order;
  timings are monotonic; last word ends at 69.083 s.
- Honest caveat: within-sentence word boundaries are proportional
  estimates, not measured speech (±0.1–0.3 s). Sentence starts are
  the reliable anchors; SFX/music cues should be keyed to sentence
  starts. If exact per-word timing is ever needed, re-run with a real
  forced aligner/STT.

## Mix (`audio/mix.wav`) — NOT BUILT YET
- Build like Vasa (`~/workspace/vasa-short/audio/` scripts, adapted):
  original score + synthesised SFX, event table keyed to
  `voice/sentences.json` (flame 19.76 s, tail drop 24.19 s, snap
  28.58 s, "Oh, the humanity!" ~37.5–45.9 s, balloon analogy
  45.85–58.95 s), music +3 dB, SFX −6 dB, voice unchanged,
  exactly 69.083 s, target −14 LUFS.
