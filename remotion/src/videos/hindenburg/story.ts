// Hindenburg timeline — adapted from the Vasa story.ts camera grammar.
// Shot boundaries RE-TIMED 2026-12-05 to voice/words.json (247 words,
// 69.083 s, 21 sentences, TTS speed 135, same estimated-timing method as
// Vasa): cuts land on the last word of the outgoing sentence, 0-3 f before
// the next sentence where the crossfade allows. TOTAL 2073 f = 69.1 s at 30 fps.
// Beats (words.json sentence starts, seconds): hook 0-4.15, setting
// 4.15-15.17, landing 15.17-19.76, flame 19.76-24.19, tail-drop 24.19-28.58,
// snap 28.58-32.73, deadpan 32.73-45.85, balloon analogy 45.85-58.95,
// consequence 58.95-62.29, callback 62.29-69.08.
// Boundaries (f): 124, 455, 593, 726, 857, 982, 1376, 1769, 1869.
// Every visual reaction lands 0-3 frames before its word (LEAD in cast.ts).
export const FPS = 30;
export const TOTAL = 2073;
export const D0 = 6.0; // field / ground top (m)
export const PARK: V3 = [70, D0, -75]; // analogy lawn (kept from the bridge world)
export const BOOKS_AT: V3 = [74, D0, -68]; // balloon-analogy spot: open lawn, clear of the swing frame, sand pit and park bushes
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
const lin = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};

// ---------------- airship physics (tau = story time in seconds) ----------------
// The Hindenburg flies +x toward the Lakehurst mooring mast (z = 0), from
// x = -60 at 40 m altitude down to the field at x = -10. Kept names from the
// Vasa template so world.ts / cast.ts contracts survive the rename:
//   shipX = horizontal position, heelDeg = tail-drop angle,
//   sinkY = descent from the sky, pitchDeg = nose-up as the tail falls.
export const SHIP_LEN = 60, DECK_Y = 8, MAST_H = 40, SHIP_Z = 0;
export const SNAP = 28.58, DROP0 = 19.76, DROP1 = 28.58; // snap (bow crashes down) / flame appears / wreck on the field
export const shipX = (tau: number) => lin([[-10, -60], [13.7, -60], [26.4, -10], [70, -10]], tau);
export const heelDeg = (tau: number) =>
  lin([[0, 0], [19.76, 0], [24.19, 12], [26.63, 20], [28.58, 25], [70, 25]], tau);
// heel keyed to words.json: flame at 19.76 s, tail drops on "The tail
// dropped." 24.19 s, nose rises to 25 deg as the bow crashes down 28.58 s.
export const sinkY = (tau: number) => 32 * smooth((tau - 19.76) / 8.82); // descent starts at the flame (19.76 s), on the field by ~28.58 s
export const pitchDeg = (tau: number) => 6 * smooth((tau - 19.76) / 8.82); // nose-up follows the same fire curve
export type ShipPose = { x: number; heel: number; sink: number; pitch: number };
export const shipAt = (tau: number): ShipPose => ({
  x: shipX(tau), heel: (heelDeg(tau) * Math.PI) / 180, sink: sinkY(tau), pitch: (pitchDeg(tau) * Math.PI) / 180,
});
// Fire front: 0 = tail only, 1 = whole hull burning (19.76 s -> 28.58 s).
export const fireAt = (tau: number) => smooth((tau - DROP0) / (DROP1 - DROP0));

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type Crowd = "shore" | "crew" | "water" | "bank" | "tourists" | "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 124, light: "day", crowd: "shore", tau: (t) => 26 + t * 1.1, towns: true }, // hook: flash-forward, burning hull in the sky (tau 26: fire racing, tail dropping)
  { id: 2, a: 124, b: 455, light: "day", crowd: "shore", tau: (t) => t, towns: true },   // setting: Lakehurst 1937, the giant airship
  { id: 3, a: 455, b: 593, light: "day", crowd: "crew", tau: (t) => t },                  // landing: ground crew catches the ropes
  { id: 4, a: 593, b: 726, light: "day", crowd: "crew", tau: (t) => t },                  // flame: small flame at the tail, fire races forward
  { id: 5, a: 726, b: 857, light: "day", crowd: "crew", tau: (t) => t },                  // tail drops, nose rises, ship falls
  { id: 6, a: 857, b: 982, light: "day", crowd: "water", tau: (t) => t },                 // snap: skeleton of smoking metal on the field
  { id: 7, a: 982, b: 1376, light: "day", crowd: "water", tau: (t) => t },                // deadpan: survivors walking away, "Oh, the humanity!"
  { id: 8, a: 1376, b: 1769, light: "golden", crowd: "none", tau: (t) => t },             // balloon analogy: filling a balloon with stove gas
  { id: 9, a: 1769, b: 1869, light: "day", crowd: "bank", tau: (t) => t },                // consequence: no more hydrogen passenger airships
  { id: 10, a: 1869, b: TOTAL, light: "golden", crowd: "tourists", tau: (t) => t, towns: true }, // callback: most famous airship in the world
];
/** crossfades (frames) at place/time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 2: 8, 6: 6, 8: 8, 9: 8, 10: 8 };
export const FLASH_AT = 124;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** world.ts / cast.ts read this per shot+frame (kept name BridgeState so the
 *  template's world/cast contracts survive the rename). */
export type BridgeState = ShipPose & { sunk: boolean };
export const bridgeState = (id: number, t: number): BridgeState => {
  const tau = SHOTS[id - 1].tau(t);
  const p = shipAt(tau);
  if (id === 10) return { x: -10, heel: 0, sink: 0, pitch: 0, sunk: false }; // callback: intact airship in a golden sky
  if (id === 8 || id === 9) return { x: -10, heel: 0, sink: 32, pitch: 0, sunk: true }; // park / field: airship off-screen, wrecked
  return { ...p, sunk: tau >= DROP1 };
};
export const vasaState = bridgeState;

// ---------------- camera ----------------
// Same grammar as the bridge template: smootherstep glides 18-40 f, cuts on big
// jumps, holds creep (push-in 0.15-0.35 %/f, ~0.6 %/f punch), rolls 4-4.6 deg,
// impact kicks decaying over 7 f. Airship position is tracked via shipAt(tau).
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const SX = (id: number, f: number) => shipAt(SHOTS[id - 1].tau(T(f))).x;
const SY = (id: number, f: number) => 40 - shipAt(SHOTS[id - 1].tau(T(f))).sink; // airship altitude
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });

// shot 1 (hook, flash-forward burning hull): wide 3/4 of the airship, fire at the tail.
// The ship is already sinking in the flash-forward (SY 15 -> 8), so the look
// tracks SY and the camera stands well back — the 60 m hull must fit the 9:16 frame.
const S1a = (f: number) => dolly([-88, 36, -64], [-10, SY(1, f), 0], pushK(f, 0, 0.0025), { fov: 48 });
const S1b = (f: number) => dolly([-96, 32, -70], [-10, SY(1, f) - 2, 0], pushK(f, 40, 0.001), { fov: 44, roll: -0.04 });
// shot 2 (Lakehurst aerial): zoom pushes over the field, airship coming in below.
// The ship cruises at SY = 40 m (sink 0 here), so every look/pos height is SY-relative.
const S2a = (f: number) => zoom([28, SY(2, f) + 10, -48], [-30, SY(2, f), 0], 44, pushK(f, 120, 0.002));
const S2b = (f: number) => zoom([16, SY(2, f) + 4, -40], [-28, SY(2, f) + 2, 0], 42, pushK(f, 220, 0.002));
const S2c = (f: number) => zoom([6, SY(2, f), -32], [-24, SY(2, f) + 4, 0], 40, pushK(f, 300, 0.0015, 0.006, 35));
// shot 3 (landing / ropes CU): far enough back that the frame spans the ground crew
// (y 6) up to the gondola (y 34) — 28 m of vertical needs ~48 m of distance at fov 42.
// S3a is the wide (crew + ropes + gondola); S3b pushes in on the gondola/ropes.
const S3a = (f: number) => { const x = SX(3, f); return dolly([x - 30, 20, -38], [x, 20, 0], pushK(f, 455, 0.0025), { fov: 42 }); };
const S3b = (f: number) => { const x = SX(3, f); return dolly([x - 20, 16, -26], [x, 22, 0], pushK(f, 520, 0.002), { fov: 38 }); };
// shot 4 (flame at the tail): side view, closer as the fire races forward; looks track SY as she sinks.
// The flame is the subject, so the look sits on the TAIL (x-14), not the centre — and the
// camera stands 60-80 m back: a 60 m hull fills a 9:16 frame at 24 m, and only at ~100 m
// (shot 1) does it fit whole; these shots show the tail + fire with the hull running diagonally.
const S4a = (f: number) => { const x = SX(4, f); return dolly([x - 48, SY(4, f) + 10, -62], [x - 14, SY(4, f), 0], pushK(f, 593, 0.002)); };
const S4b = (f: number) => { const x = SX(4, f); return dolly([x - 38, SY(4, f) + 6, -50], [x - 14, SY(4, f) - 2, 0], pushK(f, 650, 0.0015, 0.006, 30), { fov: 38, roll: -0.035 }); };
// shot 5 (tail drops): lower and closer, roll as the nose rises; looks track SY as she falls,
// centred between tail and middle so the dropping tail and rising nose both stay in frame
const S5a = (f: number) => { const x = SX(5, f); return dolly([x - 42, SY(5, f) + 10, -52], [x - 6, SY(5, f), 0], pushK(f, 726, 0.002), { fov: 40 }); };
const S5b = (f: number) => { const x = SX(5, f); return dolly([x - 34, SY(5, f) + 6, -42], [x - 6, SY(5, f), 0], pushK(f, 775, 0.002), { fov: 36, roll: 0.04 }); };
// shot 6 (wreck on the field): aerial down to ground level
const S6a = (f: number) => { const x = SX(6, f); return dolly([x - 16, 30, -36], [x, 8, 0], pushK(f, 857, 0.0025), { fov: 42 }); };
const S6b = (f: number) => { const x = SX(6, f); return dolly([x - 20, 3, -26], [x, 4, 0], pushK(f, 920, 0.002), { fov: 44, roll: -0.04 }); };
// shot 7 (survivors): low, at face height of the people walking away
const S7a = (f: number) => { const x = SX(7, f); return dolly([x - 20, 4, -26], [x, 6, 0], pushK(f, 982, 0.0018), { fov: 40, roll: -0.03 }); };
const S7b = (f: number) => { const x = SX(7, f); return dolly([x - 15, 3.5, -20], [x, 6.5, 0], pushK(f, 1075, 0.0018), { fov: 37, roll: 0.04 }); };
// shot 8 (balloon analogy): park, kid with a balloon — same lawn as the bridge swing.
// Camera stands back far enough (8.5 m) that kid AND parent both fit the 9:16 frame.
const S8a = (f: number) => dolly([BOOKS_AT[0] + 0.55, D0 + 1.4, BOOKS_AT[2] - 7.5], [BOOKS_AT[0] - 0.2, D0 + 1.75, BOOKS_AT[2]], pushK(f, 1376, 0.001), { fov: 40 });
const S8b = (f: number) => dolly([BOOKS_AT[0] - 1.2, D0 + 1.7, BOOKS_AT[2] - 8.5], [BOOKS_AT[0] - 0.2, D0 + 1.95, BOOKS_AT[2]], pushK(f, 1530, 0.0015), { fov: 42 });
// shot 9 (consequence): dazed crew on the field, then the officer at the sign
const S9a = (f: number) => dolly([-4.7, D0 + 1.5, -40.4], [-4.6, D0 + 0.85, -33], pushK(f, 1769, 0.002), { fov: 42 });
const S9b = (f: number) => zoom([1.3, D0 + 1.6, -36.6], [2.9, D0 + 1.3, -31.2], 42, pushK(f, 1815, 0.0025, 0.004, 24));
// shot 10 (callback, golden): wide over the field, airship in a golden sky — the
// intact ship hangs at y 40, so the looks sit up there, not at the old waterline heights
const S10a = (f: number) => zoom([30, 34, -48], [-10, 40, 0], 40, pushK(f, 1869, 0.0016));
const S10b = (f: number) => dolly([-2, D0 + 8, -42], [-10, 38, 0], pushK(f, 2000, 0.0025), { fov: 40 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 40, dur: 37, s: S1b },
  ],
  2: [
    { f: 120, s: S2a },
    { f: 220, dur: 18, s: S2b },
    { f: 300, dur: 18, s: S2c },
  ],
  3: [
    { f: 455, s: S3a },
    { f: 520, dur: 30, s: S3b },
  ],
  4: [
    { f: 593, s: S4a },
    { f: 650, dur: 20, s: S4b },
    { f: 670, dur: 20, s: rolled(S4b, 0.035) },
  ],
  5: [
    { f: 726, s: S5a },
    { f: 775, dur: 18, s: S5b },
  ],
  6: [
    { f: 857, s: S6a },
    { f: 920, cut: true, s: S6b },
  ],
  7: [
    { f: 982, s: S7a },
    { f: 1075, dur: 18, s: S7b },
  ],
  8: [
    { f: 1376, s: S8a },
    { f: 1530, dur: 28, s: S8b },
  ],
  9: [
    { f: 1769, s: S9a },
    { f: 1815, cut: true, s: S9b },
  ],
  10: [
    { f: 1869, s: S10a },
    { f: 2000, cut: true, s: S10b },
  ],
};

// impact kicks: ropes catch + flame + tail drop + snap + bow down; flip sign
// every frame, decay over 7 f. Times in story seconds from words.json:
// ropes "ropes." 19.76, flame "tail." 21.89, tail drop "dropped." 25.36,
// SNAP "seconds," 28.58, bow down "sky." 28.58.
const KICKS: [number, number][] = [[19.76, 0.6], [21.89, 0.8], [25.36, 0.8], [28.58, 1], [28.58, 1.6]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens: depth of field + foreground framing ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
const shipEyes = (id: number) => (f: number): V3 => [SX(id, f), SY(id, f), 0];
export const DOF: Dof[] = [
  { f: 0, cInf: 10, focus: shipEyes(1) },
  { f: 40, dur: 37, cInf: 10, focus: shipEyes(1) },
  { f: 124, cInf: 0 }, // Lakehurst aerial (establishing)
  { f: 455, cInf: 14, focus: shipEyes(3) }, // ropes / gondola CU
  { f: 593, cInf: 10, focus: shipEyes(4) },
  { f: 726, cInf: 12, focus: shipEyes(5) },
  { f: 857, cInf: 0 }, // wreck: aerial + ground level kept readable
  { f: 982, cInf: 16, focus: (f) => [SX(7, f), 6, 0] }, // survivors on the field
  { f: 1376, cInf: 7 }, // balloon: focus = look (kid + balloon)
  { f: 1769, cInf: 8 }, // field, dazed crew
  { f: 1815, cInf: 12, focus: () => [3.35, D0 + 1.6, -31.55] }, // officer at the sign
  { f: 1869, cInf: 0 }, // callback wide, kept sharp
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [
  { a: 1769, b: 1815, kit: "cart", pos: [-3.8, D0, -38.0], s: 0.85, yaw: 0.6 },
];
