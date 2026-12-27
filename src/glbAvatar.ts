// شخصيات ثلاثية الأبعاد جاهزة (GLB بهيكل عظمي) تُحرَّك بالكود: مشي، جري، جلوس، تحيّات.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { software } from './perf';
export type EmoteName = 'wave' | 'chest' | 'clap' | 'nose' | 'thumb';
interface Look { g: 'm' | 'f'; c?: number }
interface BuiltAvatar { group: THREE.Group; sitting: boolean; setSit(v: boolean, seatY?: number): void; retain(): void; release(): void; setExpression(): void; setFar(v: boolean): void; emote(n: EmoteName): void; update(dt: number, moving: boolean, speed: number): void }

/** Weak devices: the coarser figure for people across the room, coloured per point instead of from a picture. See tools/lod.mjs for the file. */
const fars = new Map<THREE.BufferGeometry, { geo: THREE.BufferGeometry; mat: THREE.Material }>();
function unpack(m: THREE.Mesh, b: ArrayBuffer) {
  const [near, far, n] = new Uint32Array(b, 0, 3); let at = 12;
  const part = <T,>(T: { new (b: ArrayBuffer, o: number, n: number): T; BYTES_PER_ELEMENT: number }, count: number) => { const a = new T(b, at, count); at += Math.ceil(count * T.BYTES_PER_ELEMENT / 4) * 4; return a; };
  m.geometry.setIndex(new THREE.BufferAttribute(part(Uint16Array, near), 1));
  const geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(part(Uint16Array, far), 1));
  geo.setAttribute('position', new THREE.BufferAttribute(part(Float32Array, n * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(part(Float32Array, n * 3), 3)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(part(Float32Array, n * 4), 4));
  geo.setAttribute('color', new THREE.BufferAttribute(part(Uint16Array, n * 3), 3, true)); geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(part(Uint16Array, n * 4), 4));
  fars.set(m.geometry, { geo, mat: new THREE.MeshLambertMaterial({ vertexColors: true, side: (m.material as THREE.Material).side }) });
}
const cache = new Map<string, Promise<THREE.Object3D>>();
const load = (g: 'm' | 'f', c = 0) => {
  const url = `/models/${g === 'f' ? 'woman' : 'man'}${c === 1 ? '2' : ''}.glb`; // c: رقم الشكل (0 أو 1)
  if (!cache.has(url)) cache.set(url, Promise.all([new GLTFLoader().loadAsync(url), software ? fetch(url.replace('.glb', '.lod.bin')).then((x) => (x.ok ? x.arrayBuffer() : null)).catch(() => null) : null]).then(([r, lod]) => {
    r.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { if (lod?.byteLength) unpack(m, lod);
      const mat = m.material as THREE.MeshStandardMaterial; mat.metalness = 0; mat.roughness = Math.max(mat.roughness, 0.75); if (software) m.material = new THREE.MeshLambertMaterial({ map: mat.map, color: mat.color, side: mat.side }); } });
    return r.scene;
  }));
  return cache.get(url)!;
};
const balls = new Map<string, THREE.Sphere>();
export const preloadAvatars = () => { void load('m'); void load('f'); };

// أسماء العظام حسب الهيكل المولَّد
const NAMES = { hips: /^hips$/i, spine: /^spine0?2$/i, chest: /^spine$/i, head: /^head$/i, armL: /^leftarm$/i, armR: /^rightarm$/i, foreL: /^leftforearm$/i, foreR: /^rightforearm$/i, legL: /^leftupleg$/i, legR: /^rightupleg$/i, kneeL: /^leftleg$/i, kneeR: /^rightleg$/i };
type BoneKey = keyof typeof NAMES;
interface Rig { b: THREE.Object3D; q0: THREE.Quaternion; w0: THREE.Quaternion; w0i: THREE.Quaternion }

const E = new THREE.Euler(), Q = new THREE.Quaternion();
/** يدير العظمة بزوايا على محاور المجسم (لا محاور العظمة) انطلاقًا من وضع الراحة */
function turn(r: Rig | undefined, x: number, y: number, z: number) {
  if (!r) return;
  Q.setFromEuler(E.set(x, y, z, 'ZYX'));
  r.b.quaternion.copy(r.q0).multiply(r.w0i).multiply(Q).multiply(r.w0);
}

export function buildGlbAvatar(look: Look): BuiltAvatar {
  const root = new THREE.Group();
  const rig: Partial<Record<BoneKey, Rig>> = {};
  let skin: THREE.SkinnedMesh | null = null, near: THREE.BufferGeometry | null = null, skinMat: THREE.Material | null = null, isFar = false, hipY = 0, ready = false, armDown = 0.6;
  void load(look.g, look.c).then((src) => {
    const model = clone(src);
    root.add(model); root.updateMatrixWorld(true);
    model.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; m.skeleton.update(); const key = look.g + (look.c ?? 0); let ball = balls.get(key); if (!ball) { m.computeBoundingSphere(); ball = m.boundingSphere!.clone(); ball.radius *= 1.6; balls.set(key, ball); } m.boundingSphere = ball.clone(); skin = m; near = m.geometry; skinMat = m.material as THREE.Material; }); // measured once, roomy enough for sitting; people behind the camera are skipped
    const rootQi = root.getWorldQuaternion(new THREE.Quaternion()).invert();
    model.traverse((o) => {
      for (const key in NAMES) if (NAMES[key as BoneKey].test(o.name.replace(/[^a-z0-9]/gi, ''))) {
        const w0 = rootQi.clone().multiply(o.getWorldQuaternion(new THREE.Quaternion()));
        rig[key as BoneKey] = { b: o, q0: o.quaternion.clone(), w0, w0i: w0.clone().invert() };
      }
    });
    if (rig.hips) hipY = rig.hips.b.position.y;
    // زاوية إنزال الذراع من وضع A إلى جانب الجسم
    if (rig.armL && rig.foreL) { const a = rig.armL.b.getWorldPosition(new THREE.Vector3()), f = rig.foreL.b.getWorldPosition(new THREE.Vector3()).sub(a); armDown = Math.max(0, Math.atan2(Math.abs(f.x), -f.y) - 0.12); }
    ready = true;
  });

  const st = { phase: Math.random() * 6, blend: 0, run: 0, sit: 0, sitT: 0, seatY: 0.45, t: Math.random() * 10, em: null as null | { n: EmoteName; t: number; d: number } };
  const lerp = THREE.MathUtils.lerp;
  return {
    group: root,
    get sitting() { return st.sitT > 0.5; },
    setSit(v, y) { st.sitT = v ? 1 : 0; if (y !== undefined) st.seatY = y; },
    setFar(v) { if (v === isFar || !skin) return; isFar = v; const f = fars.get(near!); if (f) { skin.geometry = v ? f.geo : near!; skin.material = v ? f.mat : skinMat!; } },
    retain() { /* الأشكال مشتركة بين النسخ */ }, release() { /* */ }, setExpression() { /* الوجه مرسوم */ },
    emote(n) { st.em = { n, t: 0, d: n === 'clap' ? 3 : n === 'thumb' ? 2.2 : 2.4 }; },
    update(dt, moving, speed) {
      if (!ready) return;
      const run = speed > 1.2 && moving ? 1 : 0;
      st.blend += ((moving ? 1 : 0) - st.blend) * Math.min(1, dt * 9);
      st.run += (run - st.run) * Math.min(1, dt * 6);
      st.sit += (st.sitT - st.sit) * Math.min(1, dt * 7);
      st.phase += dt * (moving ? lerp(8.5, 12.5, st.run) : 0); st.t += dt;
      const w = Math.sin(st.phase), b = st.blend, sit = st.sit, breathe = Math.sin(st.t * 1.8) * (1 - b);
      let e = 0, en: EmoteName = 'wave';
      if (st.em) { st.em.t += dt; if (st.em.t >= st.em.d) st.em = null; else { e = Math.sin(Math.PI * Math.min(1, st.em.t / st.em.d)) ** 0.5; en = st.em.n; } }

      const h = rig.hips;
      if (h) {
        const s = h.b.parent ? h.b.parent.getWorldScale(new THREE.Vector3()).y / root.getWorldScale(new THREE.Vector3()).y : 1;
        h.b.position.y = hipY + (Math.abs(Math.cos(st.phase)) * lerp(0.025, 0.05, st.run) * b - sit * (hipY * s - (st.seatY + 0.1))) / s;
        turn(h, 0, 0, w * 0.03 * b);
      }
      let bow = lerp(0.04, 0.16, st.run) * b + -0.03 * sit, headBow = 0;
      const swing = lerp(0.5, 0.95, st.run) * b;
      // [يسار, يمين]: x للأمام سالب، z إنزال الذراع، el ثني المرفق
      let ay = [0, 0], ax = [-w * swing, w * swing], az = [-armDown, armDown], el = [-0.15 - Math.max(0, w) * lerp(0.3, 1.3, st.run) * b, -0.15 - Math.max(0, -w) * lerp(0.3, 1.3, st.run) * b];
      ax = ax.map((v) => lerp(v, -0.3, sit)); el = el.map((v) => lerp(v, -1.35, sit));
      if (e > 0) {
        const R = 1; // اليد اليمنى للتحيّات
        if (en === 'wave') { az[R] = lerp(az[R], armDown - 2.3 + Math.sin(st.t * 14) * 0.15, e); ax[R] = lerp(ax[R], 0, e); el[R] = lerp(el[R], -0.4 + Math.sin(st.t * 14) * 0.4, e); }
        else if (en === 'chest') { ax[R] = lerp(ax[R], -0.7, e); az[R] = lerp(az[R], armDown - 0.35, e); el[R] = lerp(el[R], -2.0, e); headBow = 0.3 * e; bow += 0.12 * e; }
        else if (en === 'clap') { const c = Math.sin(st.t * 15) * 0.12; ax = ax.map((v) => lerp(v, -1.0, e)); az = [lerp(az[0], -armDown + 0.3 + c, e), lerp(az[1], armDown - 0.3 - c, e)]; el = el.map((v) => lerp(v, -1.1, e)); ay = [(-0.55 - c) * e, (0.55 + c) * e]; }
        else if (en === 'nose') { bow += 0.4 * e; headBow = 0.25 * e; ax[R] = lerp(ax[R], -0.4, e); el[R] = lerp(el[R], -1.6, e); }
        else if (en === 'thumb') { ax[R] = lerp(ax[R], -0.9, e); el[R] = lerp(el[R], -1.25 + Math.sin(st.t * 10) * 0.1, e); }
      }
      turn(rig.spine, bow * 0.6 + breathe * 0.01, 0, -w * 0.03 * b);
      turn(rig.chest, bow * 0.4, w * 0.08 * b, 0);
      turn(rig.head, headBow - 0.04 * b + Math.sin(st.t * 0.9) * 0.02 * (1 - b), Math.sin(st.t * 0.6) * 0.12 * (1 - b), 0);
      turn(rig.armL, ax[0], ay[0], az[0]); turn(rig.armR, ax[1], ay[1], az[1]);
      turn(rig.foreL, el[0], 0, 0); turn(rig.foreR, el[1], 0, 0);
      const stride = lerp(0.3, 0.6, st.run) * b;
      const thigh = [lerp(w * stride, -1.45, sit), lerp(-w * stride, -1.45, sit)], splay = 0.22 * sit;
      const knee = [lerp(Math.max(0, -Math.cos(st.phase)) * lerp(0.7, 1.3, st.run) * b, 1.25, sit), lerp(Math.max(0, Math.cos(st.phase)) * lerp(0.7, 1.3, st.run) * b, 1.25, sit)];
      turn(rig.legL, thigh[0], splay, 0); turn(rig.legR, thigh[1], -splay, 0);
      turn(rig.kneeL, knee[0], 0, 0); turn(rig.kneeR, knee[1], 0, 0);
    },
  };
}
