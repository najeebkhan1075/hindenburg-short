# Hindenburg — cartoon 3D short (2K vertical, Remotion + three.js)

Same cartoon-3D-short style and quality as the bridge video and Vasa:
2K 1440x2560, 30 fps, h264 CRF 16, no captions, English steady voice,
music +3 dB / SFX −6 dB. Story: the Hindenburg disaster, Lakehurst,
6 May 1937 — 804 ft airship, hydrogen fire, destroyed in ~34 seconds,
36 dead, 62 survived. Script and facts: `SCRIPT.md`.

## Status (2026-12-05, prepared — NOT finished)

Ready:
- Script (approved queue item #9, after Vasa), facts + sources, analogy.
- Voice: `voice/voice.wav` 69.083 s, 48 kHz mono, 247 words, 3.56 words/s,
  TTS speed 135, same voice as Vasa (`avocado_v2:vdc_3756`). Raw 24 kHz
  render kept as `voice/voice_raw135.wav`.
- Word timings: `voice/words.json` (247 words, 21 sentences, estimated
  timings by sentence re-synthesis, same method as Vasa — see
  `voice/make_words.py`). Shot boundaries in `story.ts` / `shots.json`
  are re-timed to these sentence starts. TOTAL 2073 frames = 69.1 s.
- Shot plan: `remotion/src/videos/hindenburg/story.ts` (10 shots, airship
  physics, camera keys, DOF, kicks) and `shots.json`.
- Resilient render: `remotion/scripts/render-frames.mjs` (per-frame JPEGs,
  resume from last saved frame, ≤10-frame sub-batches) and
  `run-chunks-frames.sh` (42 × 50-frame chunks, verified skip of finished
  chunks — the Vasa ffprobe bug is fixed here).
- GitHub Actions workflow: `.github/workflows/render.yml` — 20 parallel
  jobs, one per frame range, then stitch + mux + QA. See below.

READY — both blockers done 2026-12-05 ~08:22 UTC (verified, see NOTES.md):
1. **Audio mix** `audio/mix.wav` BUILT and verified: exactly 69.083458 s,
   −14.0 LUFS integrated, true peak −1.2 dBTP (own BS.1770-4 meter AND
   ffmpeg ebur128 agree). Music +3 dB / SFX −6 dB / voice unchanged.
2. **Airship world** built: hull + gas-cell rings + gondola + mooring mast,
   Lakehurst field, ground crew, balloon kid (shot 8), fire front via
   `fireAt()`, mooring ropes gondola→crew. `npx tsc --noEmit` clean.
   Stills at 0.5 scale look-checked (hook 60, landing/ropes 520, flame 650,
   tail drop 800, balloon 1500 — all pass; flames are teardrop cards now,
   parent + kid both in frame in shot 8). 5-frame 2K test (frames 600-604)
   rendered: 1440×2560, 5/5 frames saved, 98.9 s/frame locally.

## GitHub repo — ready to push (repo NOT created yet)

Owner: **najeebkhan1075** (confirmed 2026-12-05)
Repo: **najeebkhan1075/hindenburg-short** (public — required for the
free unlimited-minutes tier; private would cost ~400 of 2,000 free
minutes for one render).

Create the repo first (on github.com, empty, no README — this folder
already has one), then from this folder:

```bash
cd ~/workspace/hindenburg-short
git init
git add .
git commit -m "Hindenburg short: script, voice, shots, resilient render, GitHub Actions workflow"
git branch -M main
git remote add origin https://github.com/najeebkhan1075/hindenburg-short.git
git push -u origin main
```

Then run it: GitHub → repo → Actions → "Render Hindenburg (2K)" →
Run workflow. When it finishes, download the `hindenburg-final`
artifact (final mp4, kept 7 days) — or the 20 `range-XX` mp4s if the
stitch job failed.

## Time — honest numbers

- GitHub render itself (modelled, UNTESTED): ~20-30 min wall if each
  job renders at ~30 s/frame on one tab (2073 frames / 20 jobs).
  The first run is a test — measure the real sec/frame before
  promising anything. Setup + bundle + stitch adds ~10-15 min.
  CAUTION: local 2K test measured 98.9 s/frame on this VM (2026-12-05);
  if GitHub runners are that slow, the wall time is ~2 h 51 min.
  Do NOT promise a finished video in 20-30 min total.
- Both blockers are DONE (see above) — what remains is: create the
  public repo, push, trigger the workflow, download the artifact.
- Local fallback: DO NOT use — 2073 × ~99 s ≈ 57 h locally, and the
  OOM killer fired during the 5-frame test. GitHub is the plan.

## Local layout

- `SCRIPT.md` — facts, analogy, script, video rules
- `voice/` — voice.wav, words.json, sentences.json, spoken_text.txt
- `audio/` — mix.wav (built + verified 2026-12-05, 69.083 s, −14.0 LUFS)
- `remotion/` — Remotion project (HindenburgShort, 1080x1920, 2073 f)
- `shots.json` — 10 shots + flash + xfades for QA
- `.github/workflows/render.yml` — the GitHub Actions render
- `NOTES.md` — full build notes and status

Vasa is still rendering locally (PID 3976, chunk c02) — this project
was prepared without touching it: no local render was started here.
