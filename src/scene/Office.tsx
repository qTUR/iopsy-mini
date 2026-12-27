import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import Details, { framedButterfly } from './Details';
import { paintingTexture } from './tex';
import { software } from '../perf';
import { cheap } from './cheap';
import { addShort, markStill, restage, STILL_CLEAR } from './Painter';

/** Long rectangular room. Glass: east wall (almost full length) + the right part of the north wall, meeting at a white corner post. Door in the south wall. */
export const ROOM = { x0: -4.5, x1: 4.5, z0: -6, z1: 6, h: 3.8 };
/** walkable-area blockers: [x0, x1, z0, z1] */
export const OBSTACLES: [number, number, number, number][] = [
  [-4.5, -3.95, -4.4, 2.0],      // bookshelf
  [-4.0, -1.7, -6.0, -4.95],   // sofa
  [-1.8, -0.9, -3.75, -2.85],   // coffee table
  [-3.55, -2.45, -3.85, -2.75], // blue armchair
  [-0.15, 0.95, -3.85, -2.75],  // lavender armchair
  [-1.53, -1.03, -5.85, -5.35], // lamp table
  [3.55, 4.5, 1.0, 2.6],        // desk
  [2.85, 3.6, 1.4, 2.2],        // desk chair
  [-4.3, -3.8, -4.97, -4.47], [3.55, 4.05, -5.55, -5.05], [3.65, 4.15, 2.9, 3.4], // plants
];
/** Sit spots. x,z = hip position, ry = facing (avatar yaw), y = seat surface height, exit = where you stand up to. */
export interface Seat { x: number; z: number; ry: number; y: number; exit: [number, number] }
export const SEATS: Seat[] = [
  { x: -3.3, z: -5.43, ry: 0, y: 0.47, exit: [-3.3, -4.3] },          // sofa left
  { x: -2.4, z: -5.43, ry: 0, y: 0.47, exit: [-2.4, -4.35] },          // sofa right
  { x: -2.92, z: -3.28, ry: 1.35, y: 0.47, exit: [-3.0, -2.35] },        // blue armchair
  { x: 0.32, z: -3.31, ry: -1.7, y: 0.47, exit: [0.4, -2.35] },          // lavender armchair
  { x: 3.23, z: 1.8, ry: Math.PI / 2 + 0.15, y: 0.49, exit: [2.4, 1.8] }, // desk chair
];
const KN = 0.45, GT = 3.3, NG0 = -1.0, EG1 = 4.5;

// The room is modelled and light-baked offline (work/blender/room.py). Lightmaps and vertex colours store light / LM_RANGE.
const DIR = '/models/room/', LM_RANGE = 4, GAIN = 1.3, LM_NAMES = ['floor', 'ceil', 'walls', 'furn'];
/** Shorter triangle lists for weak devices, see tools/lod.mjs */
async function shortLists(room: THREE.Object3D) {
  const r = await fetch(DIR + 'room.lod.bin'); if (!r.ok) return; const b = await r.arrayBuffer(), h = new Uint32Array(b, 0, (b.byteLength >> 2)), list: number[][] = [];
  let i = 0; for (; h[i]; i += 3) list.push([h[i], h[i + 1], h[i + 2]]); let at = (i + 1) * 4;
  for (const [v, full, n] of list) { const short = new THREE.BufferAttribute(new Uint16Array(b.slice(at, at + n * 2)), 1); at += n * 2; room.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g?.index?.count === full && g.attributes.position.count === v) addShort(g, short); }); }
}
function Room() {
  const gltf = useLoader(GLTFLoader, DIR + 'room.glb');
  const lms = useLoader(THREE.TextureLoader, LM_NAMES.map((n) => `${DIR}lm_${n}.jpg`));
  const scene = useMemo(() => {
    lms.forEach((t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.channel = 1; t.needsUpdate = true; });
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial, i = LM_NAMES.findIndex((n) => m.name.startsWith(n) || !!m.parent?.name.startsWith(n));
      if (src.map) src.map.anisotropy = 8;
      // unlit: baked light only. MeshBasicMaterial divides the lightmap by PI.
      m.material = cheap(i >= 0
        ? new THREE.MeshBasicMaterial({ map: src.map, color: src.color, lightMap: lms[i], lightMapIntensity: LM_RANGE * Math.PI * GAIN })
        : new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(LM_RANGE * GAIN), side: THREE.DoubleSide }));
      m.renderOrder = /^(furn|vc)/.test(LM_NAMES[i] ?? 'vc') ? 1 : 2; // front to back: people, furniture, walls, garden; hidden pixels are then skipped
      src.dispose();
    });
    markStill(gltf.scene); restage(); void shortLists(gltf.scene).catch(() => {}); return gltf.scene;
  }, [gltf, lms]);
  return <primitive object={scene} />;
}

function Glass() {
  const glass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#eaf4fb', roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.06, depthWrite: false }), []);
  const { x1, z0 } = ROOM, nw = x1 - NG0, ew = EG1 - z0;
  return <>
    <mesh position={[(NG0 + x1) / 2, (KN + GT) / 2, z0 - 0.12]} material={glass} layers-mask={1 << STILL_CLEAR}><planeGeometry args={[nw, GT - KN]} /></mesh>
    <mesh position={[x1 + 0.12, (KN + GT) / 2, (z0 + EG1) / 2]} rotation={[0, -Math.PI / 2, 0]} material={glass} layers-mask={1 << STILL_CLEAR}><planeGeometry args={[ew, GT - KN]} /></mesh>
  </>;
}

/** flat picture inside a baked frame; tint ~ the light level of the wall it hangs on */
function Art({ p, s, tex, ry = 0, tint = 0.8 }: { p: [number, number, number]; s: [number, number]; tex: THREE.Texture; ry?: number; tint?: number }) {
  return <mesh position={p} rotation={[0, ry, 0]}><planeGeometry args={s} /><meshBasicMaterial map={tex} color={new THREE.Color().setScalar(tint)} /></mesh>;
}
function Clock() {
  const hand = useRef<THREE.Group>(null), min = useRef<THREE.Group>(null);
  useFrame(() => { const d = new Date(); if (hand.current) hand.current.rotation.z = -((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2; if (min.current) min.current.rotation.z = -(d.getMinutes() / 60) * Math.PI * 2; });
  return (
    <group position={[-2.9, 2.75, ROOM.z0 + 0.013]}>
      <mesh position={[0, 0, -0.001]}><circleGeometry args={[0.157, 40]} /><meshBasicMaterial color="#d9d6cf" /></mesh>
      {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[Math.sin(i / 12 * 6.283) * 0.135, Math.cos(i / 12 * 6.283) * 0.135, 0.001]} rotation={[0, 0, -i / 12 * 6.283]}><planeGeometry args={[0.006, i % 3 ? 0.012 : 0.022]} /><meshBasicMaterial color="#222" /></mesh>)}
      <group ref={hand} position={[0, 0, 0.003]}><mesh position={[0, 0.04, 0]}><planeGeometry args={[0.01, 0.09]} /><meshBasicMaterial color="#111" /></mesh></group>
      <group ref={min} position={[0, 0, 0.005]}><mesh position={[0, 0.06, 0]}><planeGeometry args={[0.007, 0.125]} /><meshBasicMaterial color="#111" /></mesh></group>
    </group>
  );
}
function Frames() {
  const t = useMemo(() => [paintingTexture(0), paintingTexture(1), paintingTexture(2)], []);
  const fb = useMemo(() => [framedButterfly('blue'), framedButterfly('yellow'), framedButterfly('purple')], []), d = 0.012;
  return (
    <group>
      {[-3.75, -2.9, -2.05].map((x, i) => <Art key={i} p={[x, 1.85, ROOM.z0 + d]} s={[0.46, 0.36]} tex={fb[i]} />)}
      <Clock />
      <Art p={[ROOM.x0 + d, 1.75, 4.4]} s={[0.9, 0.7]} tex={t[0]} ry={Math.PI / 2} />
      <Art p={[ROOM.x1 - d, 1.7, 5.2]} s={[0.7, 0.9]} tex={t[2]} ry={-Math.PI / 2} />
      <Art p={[-2.5, 1.6, ROOM.z1 - d]} s={[1.0, 0.75]} tex={t[0]} ry={Math.PI} />
      <Art p={[-1.2, 1.6, ROOM.z1 - d]} s={[0.5, 0.65]} tex={t[2]} ry={Math.PI} />
    </group>
  );
}

export default function Office() {
  return (
    <group>
      <Room />
      {!software && <Glass />}
      <group ref={markStill}><Frames /></group>
      <Details />
    </group>
  );
}
