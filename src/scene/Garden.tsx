import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { wingTexture, type WingKind } from './tex';
import { ROOM } from './Office';
import { isTouchDevice } from '../config';
import { software } from '../perf';
import { cheap } from './cheap';
import { addShort, restage, STILL } from './Painter';

const WN = ROOM.z0, WE = ROOM.x1;

// two textured quads hinged on the body; rx/rz keep each one over its own patch of garden, clear of the glass
const wingGeo = new THREE.PlaneGeometry(0.8, 1).translate(0.4, 0, 0);
function Butterfly({ kind, size, o, c, rx, rz, flap }: { kind: WingKind; size: number; o: number; c: [number, number, number]; rx: number; rz: number; flap: number }) {
  const g = useRef<THREE.Group>(null), l = useRef<THREE.Group>(null), r = useRef<THREE.Group>(null);
  const m = useMemo(() => new THREE.MeshBasicMaterial({ map: wingTexture(kind), alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false }), [kind]);
  const at = (t: number, v: THREE.Vector3) => v.set(c[0] + Math.sin(t * 0.31 + o) * rx + Math.sin(t * 0.87 + o * 2) * 0.35, c[1] + Math.sin(t * 0.53 + o * 3) * 0.45 + Math.sin(t * 2.1 + o) * 0.08, c[2] + Math.cos(t * 0.27 + o * 1.7) * rz + Math.cos(t * 0.71 + o) * 0.35);
  const a = useMemo(() => new THREE.Vector3(), []), b = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + o * 9, glide = Math.sin(t * 0.9 + o) > 0.82 ? 0.25 : 1; // short glides between bursts of flapping
    const f = 0.45 + Math.sin(t * flap) * 0.8 * glide;
    if (l.current) l.current.rotation.z = f; if (r.current) r.current.rotation.z = -f;
    if (g.current) { at(t, a); at(t + 0.08, b); g.current.position.copy(a); g.current.rotation.y = Math.atan2(a.x - b.x, a.z - b.z); g.current.rotation.x = 0.25; }
  });
  return (
    <group ref={g} scale={size} rotation-order="YXZ">
      <group ref={l}><mesh geometry={wingGeo} material={m} rotation={[-Math.PI / 2, 0, 0]} /></group>
      <group ref={r} scale={[-1, 1, 1]}><mesh geometry={wingGeo} material={m} rotation={[-Math.PI / 2, 0, 0]} /></group>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={[0.045, 0.34, 0.045]}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#1c1612" /></mesh>
    </group>
  );
}

// The garden is a Cycles render (work/blender_garden/build.py, Poly Haven CC0 plants): a panorama taken from the room centre,
// draped over a mesh built from the render's own depth, so the lawn, path, beds and walls sit where they really are and shift correctly as you walk.
const PANO = { eye: [0, 1.7, 0], lon: 120, lat0: -24, lat1: 36, w: 512, h: 128 }; // must match build.py (EYE, LON, LAT0, LAT1) and depth.bin
const base = import.meta.env.BASE_URL;

const SLICES = 12;
/** One mesh per slice of the view, so slices behind the camera are skipped. */
function panoGeometry(depth: Uint16Array): THREE.BufferGeometry[] {
  const { eye, lon, lat0, lat1, w, h } = PANO, rows = h + 1, pos = new Float32Array(w * rows * 3), uv = new Float32Array(w * rows * 2), R = Math.PI / 180;
  for (let j = 0; j < rows; j++) for (let i = 0; i < w; i++) {
    const top = j === h, v = top ? 1 : (j + 0.5) / h, u = (i + 0.5) / w, el = top ? 89 * R : (lat0 + (lat1 - lat0) * v) * R, az = (45 - (u * 2 - 1) * lon) * R; // az: angle from east towards north
    const d = depth[Math.min(j, h - 1) * w + i] / 1000, k = (j * w + i) * 3;
    pos[k] = eye[0] + Math.cos(el) * Math.cos(az) * d; pos[k + 1] = eye[1] + Math.sin(el) * d; pos[k + 2] = eye[2] - Math.cos(el) * Math.sin(az) * d;
    uv[(j * w + i) * 2] = u; uv[(j * w + i) * 2 + 1] = v;
  }
  const per = Math.ceil((w - 1) / SLICES);
  const lines = (step: number) => { const l: number[] = []; for (let j = 0; j < rows - 1; j += step) l.push(j); l.push(rows - 1); return l; };
  return Array.from({ length: SLICES }, (_, k) => {
    const a = k * per, n = Math.min(per, w - 1 - a) + 1, g = new THREE.BufferGeometry(), p = new Float32Array(n * rows * 3), t = new Float32Array(n * rows * 2);
    for (let j = 0; j < rows; j++) { const s = j * w + a; p.set(pos.subarray(s * 3, (s + n) * 3), j * n * 3); t.set(uv.subarray(s * 2, (s + n) * 2), j * n * 2); }
    const index = (step: number) => { const cols: number[] = []; for (let i = 0; i < n - 1; i += step) cols.push(i); cols.push(n - 1); const ls = lines(step), idx: number[] = [];
      for (let y = 0; y < ls.length - 1; y++) for (let x = 0; x < cols.length - 1; x++) { const q = ls[y] * n + cols[x], r = ls[y] * n + cols[x + 1], u = ls[y + 1] * n + cols[x], v = ls[y + 1] * n + cols[x + 1]; idx.push(q, r, u, r, v, u); }
      return new THREE.BufferAttribute(new Uint16Array(idx), 1); };
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setIndex(index(1)); g.computeBoundingSphere(); addShort(g, index(4)); return g;
  });
}

export default function Garden() {
  const [geo, setGeo] = useState<THREE.BufferGeometry[]>();
  const material = useMemo(() => {
    const t = new THREE.TextureLoader().load(`${base}garden/pano_${isTouchDevice() || software ? 4096 : 8192}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
    return cheap(new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false, fog: false }));
  }, []);
  useEffect(() => { let live = true; fetch(`${base}garden/depth.bin`).then((r) => r.arrayBuffer()).then((b) => { if (live) setGeo(panoGeometry(new Uint16Array(b))); }).catch((e) => console.error('garden depth', e)); return () => { live = false; }; }, []);
  useEffect(restage, [geo]);
  const bf: [WingKind, number, number, [number, number, number], number, number, number][] = [
    ['monarch', 0.11, 0, [WE + 2.6, 1.2, 1.5], 1.2, 2.4, 11], ['morpho', 0.13, 1.3, [0.5, 1.5, WN - 2.9], 2.6, 1.2, 8], ['swallowtail', 0.12, 2.1, [WE + 3.0, 1.7, WN - 2.4], 1.4, 1.4, 9.5],
    ['white', 0.09, 3.4, [-3, 1.0, WN - 3.2], 1.8, 1.3, 13], ['pink', 0.085, 4.6, [WE + 3.2, 0.95, 5.2], 1.5, 1.6, 14]];
  return (
    <group>
      {geo?.map((g, i) => <mesh key={i} geometry={g} material={material} renderOrder={5} layers-mask={1 << STILL} />)}
      {bf.map(([kind, size, o, c, rx, rz, flap]) => <Butterfly key={kind} kind={kind} size={size} o={o} c={c} rx={rx} rz={rz} flap={flap} />)}
    </group>
  );
}
