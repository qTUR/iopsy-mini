import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { wingTexture, type WingKind } from './tex';
import { ROOM } from './Office';
import { isTouchDevice } from '../config';
import { software } from '../perf';
import { cheap } from './cheap';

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
/** One mesh per slice of the view, so slices behind the camera are skipped. step > 1 uses a coarser mesh with the same picture. */
function panoGeometry(depth: Uint16Array, step = 1): THREE.BufferGeometry[] {
  const { eye, lon, lat0, lat1, w, h } = PANO, rows = h + 1, pos = new Float32Array(w * rows * 3), uv = new Float32Array(w * rows * 2), R = Math.PI / 180;
  for (let j = 0; j < rows; j++) for (let i = 0; i < w; i++) {
    const top = j === h, v = top ? 1 : (j + 0.5) / h, u = (i + 0.5) / w, el = top ? 89 * R : (lat0 + (lat1 - lat0) * v) * R, az = (45 - (u * 2 - 1) * lon) * R; // az: angle from east towards north
    const d = depth[Math.min(j, h - 1) * w + i] / 1000, k = (j * w + i) * 3;
    pos[k] = eye[0] + Math.cos(el) * Math.cos(az) * d; pos[k + 1] = eye[1] + Math.sin(el) * d; pos[k + 2] = eye[2] - Math.cos(el) * Math.sin(az) * d;
    uv[(j * w + i) * 2] = u; uv[(j * w + i) * 2 + 1] = v;
  }
  const cols: number[] = [], lines: number[] = []; for (let i = 0; i < w - 1; i += step) cols.push(i); cols.push(w - 1); for (let j = 0; j < rows - 1; j += step) lines.push(j); lines.push(rows - 1);
  const per = Math.ceil((cols.length - 1) / SLICES);
  return Array.from({ length: SLICES }, (_, k) => cols.slice(k * per, (k + 1) * per + 1)).filter((c) => c.length > 1).map((c) => {
    const p: number[] = [], t: number[] = [], idx: number[] = [], n = c.length;
    lines.forEach((j, y) => c.forEach((i, x) => {
      const s = j * w + i; p.push(pos[s * 3], pos[s * 3 + 1], pos[s * 3 + 2]); t.push(uv[s * 2], uv[s * 2 + 1]);
      if (x < n - 1 && y < lines.length - 1) { const a = y * n + x; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
    }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
  });
}

export default function Garden() {
  const [geo, setGeo] = useState<THREE.BufferGeometry[]>();
  const material = useMemo(() => {
    const t = new THREE.TextureLoader().load(`${base}garden/pano_${isTouchDevice() || software ? 4096 : 8192}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
    return cheap(new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false, fog: false }));
  }, []);
  useEffect(() => { let live = true; fetch(`${base}garden/depth.bin`).then((r) => r.arrayBuffer()).then((b) => { if (live) setGeo(panoGeometry(new Uint16Array(b), software ? 2 : 1)); }).catch((e) => console.error('garden depth', e)); return () => { live = false; }; }, []);
  const bf: [WingKind, number, number, [number, number, number], number, number, number][] = [
    ['monarch', 0.11, 0, [WE + 2.6, 1.2, 1.5], 1.2, 2.4, 11], ['morpho', 0.13, 1.3, [0.5, 1.5, WN - 2.9], 2.6, 1.2, 8], ['swallowtail', 0.12, 2.1, [WE + 3.0, 1.7, WN - 2.4], 1.4, 1.4, 9.5],
    ['white', 0.09, 3.4, [-3, 1.0, WN - 3.2], 1.8, 1.3, 13], ['pink', 0.085, 4.6, [WE + 3.2, 0.95, 5.2], 1.5, 1.6, 14]];
  return (
    <group>
      {geo?.map((g, i) => <mesh key={i} geometry={g} material={material} renderOrder={5} />)}
      {bf.map(([kind, size, o, c, rx, rz, flap]) => <Butterfly key={kind} kind={kind} size={size} o={o} c={c} rx={rx} rz={rz} flap={flap} />)}
    </group>
  );
}
