// The whole place as one three.js scene: sky, Lakehurst field, base buildings, the Hindenburg airship
// (hull, gas cells, gondola, mooring mast) deformed every frame from the story physics, the park swing,
// fire + smoke, clouds and the cast. update(id, f, camera) poses everything for shot `id` at frame f (pure function of id + f).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, Strand, boxGeo, V, lam, buildTown, flagTex, Kit, Ray, kitClone } from "./build";
import { beam, bed, rep, ctex, planksHD, beamHD, stoneHD, cobbleHD, grassHD, chainHD, cloudHD } from "./paint";
import { Pen, fxSignHindenburg } from "./toon";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, LFB, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, wreckSmokeFx, SIGN_AT, SU_SWING } from "./cast";
import { FPS, D0, SHOTS, PARK, SNAP, camAt, bridgeState, BridgeState, V3, smooth, fireAt, FOREGROUND, ShotDef, shipAt, SHIP_LEN, DECK_Y, MAST_H } from "./story";

// ---------------- assets ----------------
const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_fat", "tree_cone", "tree-high-round", "tree", "plant_bushLarge", "plant_bushDetailed",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass", "lily_large", "lantern", "cart", "stall-red",
  "stall-green", "stall-bench", "banner-red", "banner-green", "windmill", "canoe"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

// ---------------- bridge geometry constants ----------------
const NZ = 121; // deck samples every 0.5 m from z = -30 to 30
const ZS = Array.from({ length: NZ }, (_, j) => -30 + j * 0.5);
const POSTS = Array.from({ length: 41 }, (_, k) => -30 + k * 1.5);
const HANG = Array.from({ length: 35 }, (_, k) => -25.5 + k * 1.5);
const CZ = Array.from({ length: 73 }, (_, k) => -27 + k * 0.75);
const FLAGS = Array.from({ length: 47 }, (_, k) => -25.3 + k * 1.1);
const beamBetween = (a: THREE.Vector3, b: THREE.Vector3, th: number) => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(b), th);
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));
  return g.applyMatrix4(m);
};
/** sun disc (solid, soft rim) and the flat golden halo (lighting.md 6 / depth.md 6.4: r50 13-26 % of the frame width) */
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
/** per-shot sun override (lighting.md 9.1 notes: front-light the town wide); story.ts ShotDef sunAz/sunEl win if present */
// shot 12: the park is ringed by trees and houses, so a low sun ahead-right puts the whole lawn in their shadow
const SUN_SHOT: Record<number, { az?: number; el?: number }> = { 1: { az: 165 }, 2: { az: 120 }, 3: { az: 170 }, 4: { az: 160 }, 5: { az: 165 }, 6: { az: 150 }, 7: { az: 170 }, 8: { az: -30, el: 18 }, 10: { az: -70, el: 8 } };
const smokeTex = () => ctex("smoke", 256, 256, (g) => {
  const p = new Pen(g);
  for (const [x, y, r, c] of [[90, 150, 60, "#8f8d96"], [150, 120, 70, "#a3a1aa"], [170, 165, 55, "#8f8d96"], [120, 100, 50, "#b4b2ba"]] as const) p.ell(x, y, r, r * 0.85, c, 0);
});

/** every lens position of the film looking at its subject: centre, sides and top of frame (houses there are left out) */
const sightLines = (): Ray[] => {
  const out: Ray[] = [];
  for (const s of SHOTS) for (let f = s.a - 8; f < s.b + 8; f += 2) {
    const c = camAt(s.id, Math.max(0, f)), o = V(...c.pos), look = V(...c.look);
    const fw = look.clone().sub(o), len = fw.length();
    fw.normalize();
    const rt = fw.clone().cross(V(0, 1, 0)).normalize(), up = rt.clone().cross(fw);
    const ty = Math.tan((c.fov * Math.PI) / 360), tx = ty * (9 / 16);
    for (const [sx, sy] of [[0, 0], [-0.6, 0], [0.6, 0], [0, 0.6], [0, -0.4]])
      out.push({ o, d: fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty), len, core: sx === 0 && sy === 0 });
  }
  return out;
};

type Mats = Record<string, THREE.Material>;

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private swing: Actor;
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private airship = new THREE.Group();
  private ropes: Strand[] = [];
  private fireFlames: THREE.Mesh[] = [];
  private fireSmoke: { m: THREE.Mesh; mat: THREE.MeshLambertMaterial; k: number }[] = [];
  private smoke: { m: THREE.Mesh; mat: THREE.MeshLambertMaterial; top: V3; k: number }[] = [];
  private clouds: THREE.Mesh[] = [];
  private sign = new THREE.Group();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root, M: Mats = {};
    // ---- sky + light ----
    // sky: 5 colour stops by elevation (textures.md 5.2 #5 + depth.md 2/6.5), written as tone-map-inverted linear values
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- ground: one flat Lakehurst field (grass everywhere; no river here) ----
    const b = new Batch();
    // HD painted textures (textures.md 5.1/5.2); every material is two-tone via lam() (shade.ts)
    M.grass = lam("grassHD", () => ({ map: grassHD() }));
    M.cobble = lam("cobbleHD", () => ({ map: cobbleHD() }));
    M.wall = lam("wallHD", () => ({ map: stoneHD("wallHD", ["#c9bcaa", "#bfb19f", "#d1c5b4", "#b8aa97"], "#958776") }));
    M.cope = lam("copeHD", () => ({ map: stoneHD("copeHD", ["#e6dccd", "#ddd3c3", "#ece4d6", "#d6cbba"], "#aea293") }));
    M.tower = lam("towerHD", () => ({ map: stoneHD("towerHD") }));
    // iron: a coloured dark (navy, L* 16-22 in shade, never black) with one soft metal highlight (lighting.md 9.3)
    M.iron = twoTone(new THREE.MeshPhongMaterial({ color: "#3d414c", specular: "#8a8a8a", shininess: 60 }), 0.15);
    M.steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7d8088", specular: "#b0b0b0", shininess: 45 }), 0.15); // bolts + eyes
    M.wood = lam("wood", () => ({ map: beam() }));
    M.bed = lam("bed", () => ({ map: bed() }));
    M.sand = lam("sand", () => ({ color: "#e2c992" }));
    for (const s of [-1, 1]) {
      const zn = s * 30, zf = s * 900;
      b.add(s < 0 ? quadUp(-900, 900, zf, zn, 450, 217.5) : quadUp(-900, 900, zn, zf, 450, 217.5), M.grass);
      // concrete apron strips along the field edge (the landing ground)
      b.add(s < 0 ? quadUp(-160, 160, -36.5, -30, 80, 1.625, 0.012) : quadUp(-160, 160, 30, 36.5, 80, 1.625, 0.012), M.cobble);
      b.add(s < 0 ? quadUp(-6, 6, -170, -36.5, 3, 33.375, 0.012) : quadUp(-6, 6, 36.5, 170, 3, 33.375, 0.012), M.cobble);
    }
    // the field itself: grass all the way across where the river used to run
    b.add(quadUp(-900, 900, -30, 30, 225, 7.5, 0), M.grass);
    // No bridge towers here: the Hindenburg flies over an open field.
    // park swing set (frame only; the swing itself is a sprite hanging from the bar at PARK, travelling in x):
    // top bar along z, one A-frame at each end (legs spread in x, wide enough that the arc stays inside both A's
    // on screen), the seat midway between them
    // (A's at z +-2.2 with legs +-3.0: the near A is close enough to the lens that the parent and the arc stay inside it)
    for (const zz of [-2.2, 2.2]) for (const s of [-1, 1])
      b.add(beamBetween(V(PARK[0], D0 + 3.0, PARK[2] + zz), V(PARK[0] + s * 3.0, D0, PARK[2] + zz), 0.15), M.wood);
    b.add(beamBetween(V(PARK[0], D0 + 3.0, PARK[2] - 2.35), V(PARK[0], D0 + 3.0, PARK[2] + 2.35), 0.17), M.wood);
    const sandG = new THREE.CircleGeometry(3.4, 32); sandG.rotateX(-Math.PI / 2);
    b.add(sandG, M.sand, new THREE.Matrix4().makeTranslation(PARK[0], D0 + 0.012, PARK[2]));
    // mooring mast at the nose dock point (x = +20, where the bow ends up when
    // shipX reaches -10): a tall steel tower with a platform and a cupola at the top
    b.add(boxGeo(V(19.2, D0, -0.8), V(20.8, D0 + MAST_H, 0.8), 2), M.iron);
    b.add(boxGeo(V(17.6, D0 + MAST_H - 1.2, -2.4), V(22.4, D0 + MAST_H, 2.4), 2), M.steel); // top platform
    b.add(new THREE.CylinderGeometry(1.4, 1.8, 2.2, 10), M.steel, new THREE.Matrix4().makeTranslation(20, D0 + MAST_H + 1.1, 0)); // cupola
    b.build(R);
    buildTown(R, kit, sightLines());

    // ---- the Hindenburg (dynamic): hull, tail fins, gondola, engine cars ----
    // Built from the same primitives/paint system as the bridge (lam() two-tone
    // materials). Airship-local origin at the hull centre, long axis +x, nose at
    // +SHIP_LEN/2, tail at -SHIP_LEN/2. The group is posed with the hull centre
    // at world y = 40 (see poseAirship), so children sit around local y = 0.
    // The model keeps the bridge world's ~60 m hero-object scale (the real ship
    // was 245 m) so the cameras still fit the frame.
    {
      const hullM = lam("airHull", () => ({ color: "#c9ccd2" }));
      const finM = lam("airFin", () => ({ color: "#3d414c" }));
      const gondM = lam("airGondola", () => ({ color: "#8a5a3a" }));
      const darkM = lam("airDark", () => ({ color: "#2b2e35" }));
      const goldM = lam("airGold", () => ({ color: "#c9a24e" }));
      const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
        m.castShadow = true; m.receiveShadow = true; this.airship.add(m); return m;
      };
      const hullCyl = new THREE.CylinderGeometry(4.5, 4.5, SHIP_LEN - 9, 24, 1); hullCyl.rotateZ(Math.PI / 2);
      add(hullCyl, hullM, 0, 0, 0); // main hull tube
      const nose = new THREE.SphereGeometry(4.5, 24, 16); nose.scale(2.0, 1, 1);
      add(nose, hullM, (SHIP_LEN - 9) / 2, 0, 0); // rounded nose
      const tail = new THREE.SphereGeometry(4.5, 24, 16); tail.scale(1.6, 1, 1);
      add(tail, hullM, -(SHIP_LEN - 9) / 2, 0, 0); // tapered tail
      const ring = new THREE.TorusGeometry(4.55, 0.14, 8, 32); ring.rotateY(Math.PI / 2);
      for (const rx of [-18, -6, 6, 18]) add(ring, goldM, rx, 0, 0); // gas-cell rings
      add(new THREE.CylinderGeometry(4.52, 4.52, 1.2, 24, 1).rotateZ(Math.PI / 2), goldM, SHIP_LEN / 2 - 12, 0, 0); // gold nose ring
      // tail fins: cruciform, dark (up / down / left / right)
      add(new THREE.BoxGeometry(7, 6, 0.35), finM, -SHIP_LEN / 2 + 4, 4.5, 0);
      add(new THREE.BoxGeometry(7, 6, 0.35), finM, -SHIP_LEN / 2 + 4, -4.5, 0);
      add(new THREE.BoxGeometry(7, 0.35, 6), finM, -SHIP_LEN / 2 + 4, 0, 4.5);
      add(new THREE.BoxGeometry(7, 0.35, 6), finM, -SHIP_LEN / 2 + 4, 0, -4.5);
      add(new THREE.BoxGeometry(9, 2.4, 3.2), gondM, 12, -5.6, 0); // control gondola under the nose half
      for (let i = 0; i < 6; i++) { // gondola windows, both sides
        const x = 8.8 + i * 1.3;
        add(new THREE.BoxGeometry(0.8, 0.8, 0.15), darkM, x, -5.4, -1.65);
        add(new THREE.BoxGeometry(0.8, 0.8, 0.15), darkM, x, -5.4, 1.65);
      }
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(3.5, 2, 2.5), darkM, -6, -4.8, s * 4.6); // engine cars, outboard
      this.airship.traverse((o) => { o.frustumCulled = false; });
      R.add(this.airship);
    }
    // mooring ropes: hang from the gondola to the ground crew's hands (shots 3-5)
    {
      const ropeM = lam("ropeMat", () => ({ color: "#b9a06a" }));
      for (let i = 0; i < 4; i++) {
        const s = new Strand(8, 0.14, 0.14, ropeM);
        s.mesh.frustumCulled = false;
        this.ropes.push(s); R.add(s.mesh);
      }
    }
    // fire front: billboard flame cards along the hull, lit as the fire races
    // forward (fireAt 0 = tail only, 1 = whole hull). HDR orange so bloom picks them up.
    {
      // teardrop flame silhouette (pointed tip up, wavy sides) — the old radial
      // gradient read as soft orange blobs pasted on the hull, not flames
      const flameTex = ctex("flameTex", 128, 256, (g) => {
        const drawFlame = (scale: number, bright: boolean) => {
          g.save(); g.translate(64, 128); g.scale(scale, scale);
          g.beginPath();
          g.moveTo(0, 118);
          g.bezierCurveTo(-52, 70, -46, 10, -18, -38);
          g.bezierCurveTo(-8, -62, -4, -80, 0, -118);
          g.bezierCurveTo(6, -78, 12, -60, 22, -34);
          g.bezierCurveTo(48, 8, 54, 66, 0, 118);
          g.closePath();
          const gr = g.createLinearGradient(0, -118, 0, 118);
          if (bright) {
            gr.addColorStop(0, "rgba(255,255,220,0)"); gr.addColorStop(0.3, "rgba(255,250,200,0.95)");
            gr.addColorStop(0.7, "rgba(255,220,120,0.95)"); gr.addColorStop(1, "rgba(255,180,60,1)");
          } else {
            gr.addColorStop(0, "rgba(255,160,40,0)"); gr.addColorStop(0.25, "rgba(255,140,30,0.85)");
            gr.addColorStop(0.7, "rgba(255,110,20,0.95)"); gr.addColorStop(1, "rgba(255,80,10,1)");
          }
          g.fillStyle = gr; g.fill(); g.restore();
        };
        drawFlame(1, false); drawFlame(0.55, true);
      });
      for (let i = 0; i < 12; i++) {
        const mat = new THREE.MeshBasicMaterial({ map: flameTex, transparent: true, depthWrite: false, color: new THREE.Color(2.2, 1.0, 0.3), side: THREE.DoubleSide });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 6), mat);
        m.layers.set(NOINK); m.visible = false;
        this.fireFlames.push(m); R.add(m);
      }
      // fire smoke: dark puffs rising off the burning hull (posed in update())
      const fireSmokeT = smokeTex();
      for (let k = 0; k < 8; k++) {
        const mat = new THREE.MeshLambertMaterial({ map: fireSmokeT, transparent: true, depthWrite: false });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        m.layers.set(NOINK); m.visible = false;
        this.fireSmoke.push({ m, mat, k: k / 8 }); R.add(m);
      }
    }
    // chimney smoke
    const smokeT = smokeTex();
    for (const [top, n] of [[[-22, D0 + 30.6, -77], 7], [[-80, D0 + 24.6, 93], 6]] as const)
      for (let k = 0; k < n; k++) {
        const mat = new THREE.MeshLambertMaterial({ map: smokeT, transparent: true, depthWrite: false });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        m.layers.set(NOINK);
        this.smoke.push({ m, mat, top: top as unknown as V3, k: k / n }); R.add(m);
      }
    // the new rule's sign (shot 9): no more hydrogen airships
    // unlit painted face: lit by the side sun it went grey-blue and the pictogram could not be read
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.04), new THREE.MeshBasicMaterial({ map: ctex("signHindenburg", 700, 520, (g) => fxSignHindenburg(new Pen(g))), alphaTest: 0.5, color: 0xe6e6e6 }));
    board.layers.set(NOINK);
    board.position.set(SIGN_AT[0], D0 + 1.62, SIGN_AT[2] - 0.04); board.rotation.y = Math.PI;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.46, 1.1, 0.06), M.wood); back.position.set(SIGN_AT[0], D0 + 1.62, SIGN_AT[2] + 0.0);
    this.sign.add(board, back);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.15, 0.12), M.wood); p.position.set(SIGN_AT[0] + s * 0.52, D0 + 1.07, SIGN_AT[2] + 0.07); this.sign.add(p); }
    this.sign.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
    R.add(this.sign);
    this.swing = new Actor(R, swingGeo);
    // the CAM agent's near framing objects: built once, never passed through the sight-line filter, toggled per frame
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  /** camera-relative sun, frozen per shot: the shot's mean view direction turned by az toward screen right, lifted by el */
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const ss = s as ShotDef & { sunAz?: number; sunEl?: number };
    const az = THREE.MathUtils.degToRad(ss.sunAz ?? SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(ss.sunEl ?? SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az); // screen right = (-fz, fx)
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), b = bridgeState(id, t), L = LIGHTS[s.light];
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK); // sky, clouds, smoke and sun sprites live on the no-ink layer but are still rendered
    // ---- light rig (lighting.md 9.4): camera-relative sun frozen per shot, two-tone uniforms, shadow fit ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30); // el 7: 2 m cards throw ~16 m shadows, houses much longer
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0; // not used by the two-tone shading
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog (colour = horizon colour, linear fogNear -> fogFar), sun disc + halo, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    // ---- foreground framing objects: inside their frames AND their own shot (so a crossfade layer never shows them) ----
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;
    // ---- the Hindenburg ----
    this.poseAirship(b, t, tau, id);
    this.sign.visible = id === 9;
    // fire smoke: dark puffs rising off the burning hull, billboarded, drifting up
    {
      const fa = fireAt(tau);
      for (const sm of this.fireSmoke) {
        const on = fa > 0.05 && this.airship.visible;
        sm.m.visible = on;
        if (!on) continue;
        const u = (t * 0.12 + sm.k) % 1, sz = 4 + u * 11;
        const v = new THREE.Vector3(-SHIP_LEN / 2 + 4 + ((sm.k * 8 * 7.3) % (SHIP_LEN - 8)) * fa, 3 + u * 12, -2 + (sm.k * 8 % 3));
        this.airship.localToWorld(v);
        sm.m.position.copy(v);
        sm.m.scale.set(sz, sz, 1); sm.m.quaternion.copy(cam.quaternion);
        sm.mat.opacity = 0.8 * (1 - u) ** 1.1 * Math.min(1, fa * 3);
      }
    }
    for (const sm of this.smoke) {
      const u = (t * 0.11 + sm.k) % 1, sz = 3 + u * 9;
      sm.m.position.set(sm.top[0] - u * 18, sm.top[1] + u * 13 + u * u * 4, sm.top[2] + u * 3);
      sm.m.scale.set(sz, sz, 1); sm.m.quaternion.copy(cam.quaternion);
      sm.mat.opacity = 0.85 * (1 - u) ** 1.2;
    }
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, b, { pos: cam.position, right });
    if (id === 6 || id === 7) wreckSmokeFx(tau, st);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (p.geo !== "swing" && !this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = p.geo === "swing" ? this.swing : this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint); // legacy emissive card until the CHAR agent's cardShade lands
      a.mesh.castShadow = p.geo === "swing" ? true : L.actorShadow; // day: soft contact blobs instead (CHAR agent)
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    if (!used.includes(this.swing)) this.swing.mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e = this.fx(fi++);
      e.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e.use(!!p.soft);
      e.mesh.visible = true;
      e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(p.rot ?? 0); }
      e.mesh.scale.set(p.w, p.h, 1);
      fused.push(e);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e of fused) e.bind();
    return focus;
  }

  private poseAirship(b: BridgeState, t: number, tau: number, id: number) {
    // Hide the airship where it is not on screen (park balloon shot, field consequence);
    // otherwise pose it from the story physics: flies +x, tail drops as the fire
    // races forward (pitch about the hull centre, nose up), sinks to the field.
    this.airship.visible = id !== 8 && id !== 9;
    const sink = Math.min(b.sink, 29.5); // hull rests on the field, not under it
    this.airship.position.set(b.x, 40 - sink, 0);
    // tail-drop is a pitch about z (nose up as the tail falls); a touch of roll
    this.airship.rotation.set(-b.heel * 0.15, 0, b.heel + b.pitch);
    this.airship.updateMatrixWorld(true);
    // mooring ropes from the gondola down to the crew (only while she is still in the air)
    const ropeOn = this.airship.visible && b.sink < 20;
    this.ropes.forEach((s, i) => {
      s.mesh.visible = ropeOn;
      if (!ropeOn) return;
      const lx = 8 + i * 2.6, lz = i % 2 ? 1.2 : -1.2;
      const top = this.airship.localToWorld(new THREE.Vector3(lx, -6.8, lz));
      const bot = new THREE.Vector3(top.x + (lz > 0 ? 1.2 : -1.2), D0 + 1.0, lz * 2.6);
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j < 8; j++) {
        const u = j / 7;
        pts.push(new THREE.Vector3(
          top.x + (bot.x - top.x) * u + Math.sin(u * Math.PI) * 0.9,
          top.y + (bot.y - top.y) * u,
          top.z + (bot.z - top.z) * u));
      }
      s.set(pts);
    });
    // fire front: flames light from the tail forward as fireAt goes 0 -> 1
    const fa = fireAt(tau);
    const v = new THREE.Vector3();
    this.fireFlames.forEach((m, i) => {
      const on = fa > i / this.fireFlames.length;
      m.visible = this.airship.visible && on && fa > 0;
      if (!m.visible) return;
      const lx = -SHIP_LEN / 2 + 3 + (i * (SHIP_LEN - 6)) / this.fireFlames.length;
      // z -5.2, not -4.6: a flat card at the hull's equator is swallowed by the
      // cylinder's curve (only its edges peeked out as soft orange patches) —
      // 0.7 m clear of the surface the whole flame reads, and y 2.2 licks upward
      v.set(lx, 2.2 + 1.2 * Math.sin(t * 3 + i * 1.3), -5.2);
      this.airship.localToWorld(v);
      m.position.copy(v);
      const s = 0.6 + 0.7 * fa;
      m.scale.set(s, s * (1 + 0.25 * Math.sin(t * 5 + i)), 1);
      m.quaternion.copy(this.airship.quaternion); // flames stay glued to the hull's pitch
    });
  }
}

const swingGeo = (() => { const g = new THREE.PlaneGeometry(700 * SU_SWING, 2300 * SU_SWING); g.translate(0, -(1150 - 20) * SU_SWING, 0); return g; })();
/** horizontal quad facing up at height D0 + dy covering x0..x1, z0..z1 (z0 < z1) */
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
/** embankment wall from the river bed to the bank top at z, facing +z (dir 1) or -z (dir -1) */
function wallQuad(x0: number, x1: number, z: number, dir: number) {
  const g = new THREE.BufferGeometry(), y0 = -0.6, y1 = D0;
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 0, dir]).flat(), 3));
  const u = Math.abs(x1 - x0) / 4, v = (y1 - y0) / 4;
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
