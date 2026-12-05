# Hindenburg - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,316,006 samples = 69.083 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.7 LU, max momentary -8.3 LUFS, max short-term -11.2 LUFS
- Stems: voice -13.8 LUFS, music -24.7 LUFS, sfx -30.1 LUFS (voice gain +6.87 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 4.61 dB, active (>0.1 dB) on 14.29 % of samples, >0.5 dB on 6.69 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.1 LUFS
  Loudness range:
    LRA:         2.7 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.6 LUFS
    LRA high:  -13.0 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-4.15 | -11.7 | -21.4 | -44.6 | -21.4 | 9.7 | 9.4 | 7.0 |
| setting | 4.15-15.17 | -13.5 | -24.0 | -30.7 | -24.5 | 11.0 | 10.9 | 4.1 |
| action | 15.17-19.76 | -12.8 | -23.1 | -28.4 | -22.6 | 9.8 | 10.1 | 3.3 |
| flame+crash (dropout) | 19.76-32.73 | -13.9 | -49.8 | -28.6 | -28.6 | 14.7 | 14.7 | 9.4 |
| return | 32.73-45.85 | -14.1 | -26.1 | -39.0 | -25.9 | 11.8 | 11.1 | 5.4 |
| balloon | 45.85-58.95 | -14.8 | -26.3 | -35.0 | -25.8 | 10.9 | 12.0 | 5.3 |
| consequence | 58.95-62.29 | -13.0 | -23.5 | -44.0 | -23.5 | 10.5 | 6.2 | 3.5 |
| callback | 62.29-69.08 | -14.4 | -25.5 | -38.7 | -25.3 | 10.9 | 10.8 | 5.7 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, balloon -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -10.6, setting -9.9, action -10.5, return -9.2, balloon -10.9, consequence -8.7, callback -12.8, dropout -10.5.

Rides (music only, dB): 3.65-4.05 s -3.0, 18.90-19.70 s -4.0, 68.00-68.90 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-4.0 under 'burned to the ground.' |
| 4.50 | 135 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.50 | 255 | full band: theme A3-A5 (cymbal) under the size of the ship and the Atlantic crossings |
| 15.00 | 450 | landing: soft oompah as she comes in, snare roll crescendo into the dead stop |
| 19.76 | 593 | DEAD STOP on the flame - music silent through the fire, the crash and the deadpan |
| 32.73 | 982 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes on 'Luckily, sixty-two walked away...' |
| 46.00 | 1380 | balloon: music-box theme A1-A4 over the hydrogen explanation and the balloon analogy |
| 54.00 | 1620 | music-box theme A5-A6 under 'static electricity... flammable paint' |
| 59.20 | 1776 | consequence: march returns soft, 6 whistlers, theme A1-A2 |
| 62.60 | 1878 | callback: relaxed swung version, laid-back vibes melody, walking pizzicato bass, brushes |
| 68.00 | 2040 | final Bb chord on 'most famous airship in the world', rings out, faded to silence at 69.08 |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.8 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_field (bed, integrated) | Lakehurst field day air: breeze, birds, flags (hook-setting-action) | -30 | -30.0 | -43.8 | +0.00 |
| 2 | 4.147 | 124.4 | crowd_murmur | Lakehurst onlookers on the field: murmur of ~22 voices, a few early hurrahs | -10 | -16.0 | -30.0 | +0.00 |
| 3 | 14.370 | 431.1 | crowd_cheer | crowd cheers on 'seventeen times': hurrahs, kids, applause swell | -6 | -12.0 | -26.0 | +0.00 |
| 4 | 15.166 | 455.0 | engine_drone | airship engines on approach: low hum + prop wash as she comes in to land | -12 | -18.0 | -31.8 | +0.00 |
| 5 | 19.431 | 582.9 | ropes_catch | ground crew catches the ropes: canvas whoosh + rope thuds | -8 | -14.0 | -27.8 | +0.00 |
| 6 | 19.757 | 592.7 | amb_fire (bed, integrated) | hydrogen fire roar bed, growing cell by cell (flame through deadpan) | -19 | -19.0 | -32.8 | +0.00 |
| 7 | 19.757 | 592.7 | flame_ignition | a small flame appears at the tail: sharp ignition whoosh + first crackle | -5 | -11.0 | -24.8 | +0.00 |
| 8 | 21.892 | 656.8 | fire_race | the fire races forward, cell by cell: roar swell + crackle burst | -6 | -12.0 | -25.8 | +0.00 |
| 9 | 24.188 | 725.6 | tail_groan | the tail drops: metal structure groans as the stern falls | -7 | -13.0 | -26.8 | +0.00 |
| 10 | 26.657 | 799.7 | metal_tear | the whole ship falls from the sky: structure tears + splintering crack | -5 | -11.0 | -24.8 | +0.00 |
| 11 | 28.580 | 857.4 | crash_big | BIG CRASH as the bow hits the field: crack + deep boom + dust | -2 | -8.0 | -21.8 | +0.00 |
| 12 | 32.727 | 981.8 | amb_field2 (bed, integrated) | quiet field air returns: breeze, faint birds (deadpan-balloon-callback) | -30 | -30.0 | -43.8 | +0.00 |
| 13 | 37.691 | 1130.7 | groans | a few quiet groans from the field on 'Unluckily...' | -14 | -20.0 | -34.1 | +0.00 |
| 14 | 41.149 | 1234.5 | crowd_gasp | the crowd gasps on 'Oh, the humanity!': a cried 'whoa' + held breath | -9 | -15.0 | -28.8 | +0.00 |
| 15 | 45.850 | 1375.5 | balloon_inflate | filling a balloon with stove gas: rising air hiss | -11 | -17.0 | -30.8 | +0.00 |
| 16 | 49.317 | 1479.5 | balloon_pop | one tiny spark: the balloon pops + a lick of flame | -6 | -12.0 | -25.8 | +0.00 |
| 17 | 54.132 | 1624.0 | static_crackle | static electricity on the skin: faint crackle + tiny clinks | -12 | -18.0 | -31.8 | +0.00 |
| 18 | 64.324 | 1929.7 | field_step | quiet footstep 1/3 on the field as visitors pass | -16 | -22.0 | -35.8 | +0.20 |
| 19 | 65.124 | 1953.7 | field_step | quiet footstep 2/3 on the field as visitors pass | -16 | -22.0 | -35.8 | +0.00 |
| 20 | 65.924 | 1977.7 | field_step | quiet footstep 3/3 on the field as visitors pass | -16 | -22.0 | -35.8 | -0.20 |
| 21 | 67.500 | 2025.0 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.8 | +0.30 |
