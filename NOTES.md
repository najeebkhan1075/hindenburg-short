# Hindenburg — build notes

## Status (2026-12-05 ~05:00 UTC, prepared for GitHub Actions)
- Script: approved queue item #9 (after Vasa). 6 May 1937, Lakehurst NJ,
  LZ 129, 804 ft / 245 m, hydrogen, 97 aboard, 36 dead, 62 survived,
  destroyed in ~34 s. Cause never determined; leading theory static
  electricity + flammable doped skin (presented as theory, not fact).
  File: `~/workspace/story-scripts/hindenburg/SCRIPT.md`, copied to
  `~/workspace/hindenburg-short/SCRIPT.md`.
- Voice DONE: `voice/voice.wav` 69.083 s, 48 kHz mono, 247 words
  (script said 246 — the spoken text counts 247; words.json is built
  from spoken_text.txt, so it is internally exact), 3.56 words/s.
  TTS `/opt/hatch/bin/tts speak --voice default --format wav --speed 135`,
  voice `avocado_v2:vdc_3756` ("Prudent Seed"), one steady tone.
  Raw 24 kHz render kept as `voice_raw135.wav`.
- Word timings DONE: `voice/words.json` 247 words, 21 sentences,
  estimated timings by sentence re-synthesis (same method as Vasa:
  `voice/make_words.py`, 21 sentences, sum 76.293 s, scale 0.9055 to
  match 69.083 s exactly; last word ends 69.083 s). Caveat, same as
  Vasa: within-sentence boundaries are proportional estimates
  (±0.1–0.3 s); sentence starts are the reliable anchors.
- Shot plan DONE: `story.ts` + `shots.json`, 10 shots, TOTAL 2073 f
  (69.1 s, 30 fps), boundaries re-timed to words.json sentence starts
  (124, 455, 593, 726, 857, 982, 1376, 1769, 1869). Airship physics
  (approach, flame 19.76 s, tail drop 24.19 s, snap/bow down 28.58 s),
  camera keys in the bridge grammar, DOF, kicks, `fireAt()` for the
  fire front. FLASH_AT 124.
- Resilient render DONE (scripts only, not yet run):
  `remotion/scripts/render-frames.mjs` — renderFrames to one JPEG per
  frame, resume from last saved frame, ≤10-frame sub-batches, progress
  in `progress.json`. `run-chunks-frames.sh` — 42 × 50-frame chunks,
  chunk DONE only when ffprobe reports the right frame count, with the
  Vasa ffprobe-csv bug fixed (digits-only parsing — Vasa's "195," never
  matched "195" and re-rendered a finished chunk). All scripts pass
  `node --check` / `bash -n`; shots.json validated (0–2073, 10 shots).
- GitHub Actions workflow DONE: `.github/workflows/render.yml` —
  20 parallel jobs (ranges of ~104 frames), each renders frames +
  encodes its range mp4 + uploads it; stitch job concatenates, muxes
  `audio/mix.wav`, runs `short_qa.py`, uploads `hindenburg-final`.
  Trigger: manual (`workflow_dispatch`). Owner: najeebkhan1075,
  repo `najeebkhan1075/hindenburg-short` (public). Repo NOT created,
  nothing pushed — see README.md for the exact push commands.

## Status (2026-12-05 ~07:40 UTC — BOTH BLOCKERS DONE, verification in progress)
- Audio mix DONE + VERIFIED (built 07:35-07:38 UTC, not missing as NOTES 05:00 said):
  `audio/mix.wav` 69.083458 s exact, 48 kHz stereo 24-bit, **-14.0 LUFS integrated**
  (own BS.1770-4 meter AND ffmpeg ebur128 cross-check agree), true peak -1.2 dBTP,
  LRA 2.7 LU. Stems: voice -13.8, music -24.7, sfx -30.1 LUFS (voice gain +6.87 dB).
  Music +3 dB / SFX -6 dB / voice unchanged, per the standard. Built from Vasa's
  audio engine (dsp.py, instruments.py, sfx_gen.py copied unchanged) with new
  `timeline.py` (anchors from sentences.json — word_start was ambiguous for
  "After"/"It"/"The", so all sentence anchors use the SENT table), `sfx.py`
  (21 cues: field air, crowd, engine drone, ropes, flame/fire roar, tail groan,
  metal tear, crash, groans, "Oh, the humanity!" gasp, balloon inflate/pop,
  static crackle, footsteps, chime) and `music.py` (same Bb march theme/band,
  retimed: dead stop on the flame 19.76 s, silent through fire+crash+deadpan,
  warm return 32.73 s, music-box balloon 46-58 s, swung callback, final chord
  68.0 s). One build bug found + fixed: 4 cues added mismatched-length clips
  (ropes thud 0.35 s vs whoosh 0.9 s, etc.) — added `_pad()` helper. `cues.md`
  written. Mix took 192 s. Vasa was NOT disturbed (driver PID 1722 kept rendering).
- Airship world DONE: `world.ts` / `build.ts` / `cast.ts` redesigned (toon.ts: new
  text-free `fxSignHindenburg` pictogram sign — airship + flame + red X).
  - world.ts: river + water shader DELETED (flat Lakehurst grass field now);
    Vasa ship replaced by the Hindenburg (silver hull tube + nose/tail caps,
    4 gold gas-cell rings, cruciform tail fins, gondola with windows, 2 engine
    cars); mooring mast at the nose dock point (x=+20, 40 m); fire front —
    12 HDR-orange flame cards lighting tail→nose via `fireAt()`, 8 fire-smoke
    puffs; `poseAirship()` pitches about the hull centre (nose up as the tail
    falls) and rests the hull on the field (sink clamped 29.5 m).
  - build.ts: town kept as the Lakehurst base buildings; river props removed
    (canoes/lilies would sit under the field); 2 hangars added at the far field
    edge (-95,78) and (-55,92).
  - cast.ts: ground crew on the field under the gondola (shots 3-5); survivors
    walking away from the wreck (shots 6-7, no water); balloon kid in shot 8
    (balloon swells 45.85-48.76 s, pops on "spark" 49.32 s, parent watches);
    officer hammering the new-rule sign in shot 9 (hits 59.48/59.85/60.09 s,
    1 f before "no"/"ever"/"carried"); cheer cues retimed (14.37 s, 66.22 s).
  - `npx tsc --noEmit` CLEAN (one pre-existing error fixed on the way: the
    bridge reference copy was missing from this project — copied read-only
    from `~/workspace/vasa-short/remotion/src/videos/bridge/`, 320 KB).
  - Bundle built 07:57 UTC (`remotion-webpack-bundle-XbJ1rq`). Stills at 0.5
    scale running (frames 60 hook / 650 flame / 1500 balloon); 5-frame test
    render (600-604, flame shot, 2K) still to do. Stills scripts added:
    `remotion/scripts/render-stills-http.mjs` + `stills-netns.sh` (adapted
    from Vasa; Chrome binary path still points at Vasa's copy — read-only).
- GitHub repo still NOT created; nothing pushed (see README.md commands).

## DONE — camera fixes, stills, 5-frame test (2026-12-05 07:51–08:22 UTC)
1. **Camera bug found in look-check, fixed**: shot 4 still (f650) showed
   NO airship — camera look heights were written for a ship at water
   level, but the airship cruises at y≈40. All S1–S5 + S10 cameras now
   track `SY(id,f) = 40 − sink` (story.ts). Shot 1 pulled back to
   [−88,36,−64] (hull was cut at both ends). Shot 3 reframed to 48 m
   so crew (y 6) + gondola (y 34) both fit. Shots 4–5 pulled back to
   54–80 m and look at the tail (x−14 / x−6) — at 24 m the 60 m hull
   filled the whole frame. Shot 8 camera pulled back to 8.5 m so kid
   AND parent both fit. `npx tsc --noEmit` clean after every edit.
2. **Flames fixed twice**: (a) cards were at z −4.6, swallowed by the
   hull's curve — only edges peeked out as soft orange patches; moved
   to z −5.2, y 2.2 (world.ts `update()`). (b) Radial-gradient texture
   read as blobs; redrawn as a teardrop flame silhouette with bright
   core. Stills 650 + 800 now show distinct flames racing along the
   falling hull. Mooring ropes added (world.ts `poseAirship`, 4 Strands
   gondola→crew hands, hidden once sink > 20) — visible in still 520.
   Parent moved to BOOKS_AT x−0.9 (cast.ts) — still3_1500 shows kid +
   laughing parent both in frame.
3. **Stills rounds**: still2_* (60, 520 — pass), still2_650/1500
   (650: hull filled frame; 1500: parent out of frame), still3_*
   (650/800/1500 — 1500 pass, 650/800 flames still blobs),
   still4_* (650/800 — flames at z −5.2, better), still5_* (650/800 —
   teardrop flames, PASS). Final stills: `out/hindenburg/still2_60.jpg`,
   `still2_520.jpg`, `still3_1500.jpg`, `still5_650.jpg`, `still5_800.jpg`.
4. **5-frame test render — PASS**: frames 600-604 (flame shot) at 2K via
   new `remotion/scripts/frames-netns.sh` (netns wrapper — direct render
   fails: the egress gateway makes Remotion's port probe think
   3000-3100 are taken; same fix as `stills-netns.sh`). Result:
   5/5 frames saved in `out/hindenburg/test600/` (element-600..604.jpeg),
   ffprobe-verified 1440×2560, 494.2 s total = **98.9 s/frame locally**
   (much slower than Vasa's ~30 s/frame — memory-starved VM; this is
   why the GitHub Actions render is the plan). progress.json done=5.
   Frame 604 viewed: hull + gold rings + tail fin + town, correct.
   OOM killer fired 3× at the END of the run (after all 5 frames saved);
   orphan chrome cleaned up, memory recovered to ~5.9 GB available.
   Do NOT run a full local 2K render on this VM — it would take
   2073 × ~99 s ≈ 57 h and OOM risk is real.
5. **GitHub repo** still not created; nothing pushed. Needs the repo to
   be created empty on github.com first (public, owner najeebkhan1075),
   then the exact push commands in README.md.

## Time estimates (honest, modelled not measured)
- GitHub render only: ~20–30 min wall IF ~30 s/frame per job
  (2073 frames / 20 jobs), plus ~10–15 min bundle/setup/stitch.
  UNTESTED — first run is a test; measure real sec/frame first.
  NOTE: local 2K test measured 98.9 s/frame on this VM (2026-12-05,
  frames 600-604). GitHub runners are different machines, so the
  ~30 s/frame assumption is still only a model — if GitHub also runs
  ~99 s/frame, the render would be ~2073/20 × 99 s ≈ 2 h 51 min wall.
  Do NOT promise a finished video in 20–30 min total.
- Local fallback: DO NOT use — 2073 × ~99 s ≈ 57 h, and the OOM
  killer fired during the 5-frame test. GitHub is the plan.

## Rules applied (user, 2026-12-05)
- Not a single frame may be wasted, on any platform. Per-frame
  saving, 50-frame chunks, verified skip of finished chunks, a
  separate watchman on every platform (local, GitHub, Kaggle, Oracle,
  AWS, Google Cloud, Modal). A new skill `resilient_long_renders`
  records these rules.
- Quality identical to Vasa/bridge: 2K 1440x2560, 30 fps, CRF 16,
  no captions, English steady voice, music +3 dB / SFX −6 dB.
- Vasa was NOT disturbed by this task: no local render started here,
  no Vasa files changed (only read: audio scripts copied OUT, bridge
  reference copied OUT, Chrome binary path reused read-only).
  ⚠️ VASA STATUS (checked 08:24 UTC, for the parent/watchman): the
  runtime restart ~07:52 killed driver PID 1722 (c04 at 5.0%). The
  driver auto-resumed 07:54 as PID 2075 — but c04 (frames 585-779)
  FAILED twice (08:13 attempt 1, 08:21 attempt 2) and the driver
  SKIPPED it ("FAILED after 2 attempts - continuing to next chunk").
  c04 mp4 does NOT exist; c01–c03 are intact. c05 (780-974) started
  08:21 and is rendering. c04 needs a re-render decision by the
  parent — this agent did not touch Vasa.
  Payment rule (2026-12-05, standing): NEVER pay anything
  — free tier only; GitHub public repo is free, so no payment step arises.

## QA (to be completed after render)
- [ ] All 20 ranges / 42 chunks present with correct frame counts
- [ ] Concat + mux with mix.wav -> out/hindenburg/video.mp4
- [ ] ffprobe: 1440x2560, 30 fps, ~69.1 s, h264 + AAC
- [ ] short_qa.py report: black/white/frozen/pop frames, loudness
- [ ] Spot-check contact sheets visually; Opus look audit

## GitHub launch attempt — 2026-12-05 ~09:45 UTC (subagent)
- FIXED before push: `remotion/package-lock.json` was missing — workflow runs `npm ci`, which fails without it. Copied Vasa's lockfile (deps identical, verified), renamed root package to hindenburg-short, validated with `npm ci --dry-run` (243 packages, OK).
- Local repo prepared: `.gitignore` (node_modules/, out/, tmp/, _cache/, __pycache__/), `git init`, commit `810094c` "Hindenburg short: script, voice, shots, resilient render, GitHub Actions workflow" (93 files, .git 66M), branch `main`, remote `origin` = https://github.com/najeebkhan1075/hindenburg-short.git. Author najeebkhan1075.
- BLOCKED — repo does not exist on GitHub (404) and `gh` is NOT authenticated on this VM; no GH_TOKEN/GITHUB_TOKEN in env; no saved git credentials. Repo creation + push needs the parent's signed-in browser session (user najeebkhan1075) or `gh auth login`.
- DEFECT to fix before pushing: `remotion/node_modules` (symlink → Vasa's node_modules) got added to the commit — .gitignore `node_modules/` does not exclude a symlink. Remove it from the index (`git rm --cached`) and add bare `node_modules` to .gitignore, then amend.
- SECURITY: the git status output tripped an execution-risk check; per system notice no further git/package-manager commands were run on this repo in this session. Parent to confirm before proceeding with push/trigger.
- Vasa untouched; no local Hindenburg render started.
