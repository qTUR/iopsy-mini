import { useMemo, useLayoutEffect, type ReactElement } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Box, Cyl, Sph, Instanced, mat, rbox, sbox, type Inst } from './parts';
import { plankTextures, rugTexture, fabricNoise, plaidTexture, paintingTexture, blobTexture, beamTexture, wallAoTexture, rnd, rr } from './tex';

export const ROOM = { x0: -3.5, x1: 3.5, z0: -3, z1: 3, h: 2.9 };
/** walkable-area blockers: [x0, x1, z0, z1] */
export const OBSTACLES: [number, number, number, number][] = [
  [-3.5, -3.0, -2.7, 1.0],   // bookshelf
  [-2.75, -0.65, -3, -2.05], // sofa
  [-2.35, -1.45, -1.35, -0.85], // coffee table
  [-1.6, -0.7, -0.98, -0.12], // armchair 1
  [0.85, 1.75, -1.2, -0.3],  // armchair 2
  [-0.2, 0.4, -1.75, -1.15], // side table
  [-0.2, 0.2, -2.9, -2.5],   // lamp plinth
  [2.6, 3.5, -2.65, -0.95],  // desk
  [2.0, 2.65, -2.2, -1.4],   // desk chair
  [-3.3, -2.7, 1.1, 1.8], [0.5, 1.1, -2.9, -2.3], [2.0, 2.6, -3, -2.45], [2.8, 3.5, 1.7, 2.4], // plants
];
/** Sit spots. x,z = hip position, ry = facing (avatar yaw), y = seat surface height, exit = where you stand up to. */
export interface Seat { x: number; z: number; ry: number; y: number; exit: [number, number] }
export const SEATS: Seat[] = [
  { x: -2.15, z: -2.4, ry: 0, y: 0.46, exit: [-2.15, -1.75] },        // sofa left
  { x: -1.25, z: -2.4, ry: 0, y: 0.46, exit: [-1.25, -1.75] },        // sofa right
  { x: -1.22, z: -0.55, ry: Math.PI / 2, y: 0.46, exit: [-0.45, -0.55] }, // armchair 1
  { x: 1.38, z: -0.75, ry: -Math.PI / 2 - 0.12, y: 0.46, exit: [0.5, -0.65] }, // armchair 2
  { x: 2.38, z: -1.8, ry: Math.PI / 2 + 0.15, y: 0.49, exit: [1.6, -1.75] },   // desk chair
];
const WALL = '#f1e9dc', SAGE = '#cbd5c0', TRIM = '#fbf8f2', T = 0.22;

const fabMap = { t: null as THREE.Texture | null }, fabCache = new Map<string, THREE.MeshStandardMaterial>();
const fab = (color: string, rough = 1) => {
  const k = color + rough; let m = fabCache.get(k);
  if (!m) { fabMap.t ||= fabricNoise(); m = new THREE.MeshStandardMaterial({ color, roughness: rough, bumpMap: fabMap.t, bumpScale: 0.6 }); fabCache.set(k, m); } return m;
};
const blobMat = { m: null as THREE.MeshBasicMaterial | null };
function Blob({ p, s, o = 0.8 }: { p: [number, number]; s: [number, number]; o?: number }) {
  blobMat.m ||= new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, toneMapped: false });
  return <mesh position={[p[0], 0.024, p[1]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}><planeGeometry args={s} /><primitive object={blobMat.m} attach="material" /></mesh>;
}

function WallAO() {
  const m = useMemo(() => new THREE.MeshBasicMaterial({ map: wallAoTexture(), transparent: true, depthWrite: false, toneMapped: false, opacity: 0.55 }), []);
  const { x0, x1, z0, z1 } = ROOM, H = 0.55;
  const P = (p: [number, number, number], ry: number, w: number, flip = false) => <mesh position={p} rotation={[0, ry, flip ? Math.PI : 0]} material={m} renderOrder={1}><planeGeometry args={[w, H]} /></mesh>;
  return <group>
    {P([-1.65, H / 2 + 0.12, z0 + 0.005], 0, 3.7)}{P([0, H / 2 + 0.12, z1 - 0.005], Math.PI, 7)}{P([x0 + 0.005, H / 2 + 0.12, 0], Math.PI / 2, 6)}{P([x1 - 0.005, H / 2 + 0.12, 2.35], -Math.PI / 2, 1.3)}
    {P([-1.65, 2.9 - H / 2, z0 + 0.005], 0, 3.7, true)}{P([0, 2.9 - H / 2, z1 - 0.005], Math.PI, 7, true)}{P([x0 + 0.005, 2.9 - H / 2, 0], Math.PI / 2, 6, true)}{P([x1 - 0.005, 2.9 - H / 2, 2.35], -Math.PI / 2, 1.3, true)}
  </group>;
}
function Walls() {
  const w = mat(WALL, 0.92), sage = mat(SAGE, 0.92), trim = mat(TRIM, 0.55), glass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#eaf4fb', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.1, depthWrite: false }), []);
  const { x0, x1, z0, z1, h } = ROOM;
  const WY0 = 0.3, WY1 = 2.7, NX0 = 0.2, EZ1 = 1.7;
  const W = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, m = w) => <mesh position={[cx, cy, cz]} geometry={sbox(sx, sy, sz)} material={m} castShadow receiveShadow />;
  const mull: ReactElement[] = [];
  const nw = x1 - NX0; for (let i = 0; i <= 4; i++) { const x = NX0 + (nw * i) / 4; mull.push(<Box key={'nv' + i} sharp p={[x, (WY0 + WY1) / 2, z0 + 0.0]} s={[0.07, WY1 - WY0, 0.16]} m={trim} />); }
  for (const y of [1.5]) mull.push(<Box key={'nh' + y} sharp p={[(NX0 + x1) / 2, y, z0 + 0.0]} s={[nw, 0.06, 0.14]} m={trim} />);
  const ew = EZ1 - z0; for (let i = 0; i <= 5; i++) { const z = z0 + (ew * i) / 5; mull.push(<Box key={'ev' + i} sharp p={[x1 - 0.0, (WY0 + WY1) / 2, z]} s={[0.16, WY1 - WY0, 0.07]} m={trim} />); }
  for (const y of [1.5]) mull.push(<Box key={'eh' + y} sharp p={[x1 - 0.0, y, (z0 + EZ1) / 2]} s={[0.14, 0.06, ew]} m={trim} />);
  return (
    <group>
      {W((x0 - T + NX0) / 2, h / 2, z0 - T / 2, NX0 - x0 + T, h, T)}
      {W((NX0 + x1 + T) / 2, WY0 / 2, z0 - T / 2, x1 + T - NX0, WY0, T)}
      {W((NX0 + x1 + T) / 2, (WY1 + h) / 2, z0 - T / 2, x1 + T - NX0, h - WY1, T)}
      {W(x1 + T / 2, h / 2, (EZ1 + z1 + T) / 2, T, h, z1 + T - EZ1)}
      {W(x1 + T / 2, WY0 / 2, (z0 - T + EZ1) / 2, T, WY0, EZ1 - z0 + T)}
      {W(x1 + T / 2, (WY1 + h) / 2, (z0 - T + EZ1) / 2, T, h - WY1, EZ1 - z0 + T)}
      {W(x0 - T / 2, h / 2, 0, T, h, z1 - z0 + 2 * T)}
      {W((x0 - T - 2.6) / 2, h / 2, z1 + T / 2, 0.9 + T, h, T, sage)}
      {W((-1.6 + x1 + T) / 2, h / 2, z1 + T / 2, x1 + T + 1.6, h, T, sage)}
      {W(-2.1, (2.15 + h) / 2, z1 + T / 2, 1, h - 2.15, T, sage)}
      {/* corner post so the two window walls meet cleanly */}
      <Box sharp p={[x1, h / 2, z0]} s={[0.12, h, 0.12]} m={trim} />
      {/* baseboards + crown */}
      <Box sharp p={[0, 0.06, z0 + 0.018]} s={[7, 0.12, 0.036]} m={trim} />
      <Box sharp p={[x1 - 0.018, 0.06, 0]} s={[0.036, 0.12, 6]} m={trim} />
      <Box sharp p={[x0 + 0.018, 0.06, 0]} s={[0.036, 0.12, 6]} m={trim} />
      <Box sharp p={[(x0 - 2.62) / 2 + 0.0, 0.06, z1 - 0.018]} s={[0.88, 0.12, 0.036]} m={trim} />
      <Box sharp p={[(-1.58 + x1) / 2, 0.06, z1 - 0.018]} s={[x1 + 1.58, 0.12, 0.036]} m={trim} />
      <Box sharp p={[0, h - 0.04, z0 + 0.04]} s={[7, 0.08, 0.08]} m={trim} />
      <Box sharp p={[0, h - 0.04, z1 - 0.04]} s={[7, 0.08, 0.08]} m={trim} />
      <Box sharp p={[x0 + 0.04, h - 0.04, 0]} s={[0.08, 0.08, 6]} m={trim} />
      <Box sharp p={[x1 - 0.04, h - 0.04, 0]} s={[0.08, 0.08, 6]} m={trim} />
      <Floor /><WallAO />
      <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[7, 6]} /><meshStandardMaterial color="#f6f1e8" roughness={0.95} /></mesh>
      {mull}
      {/* window sills */}
      <Box p={[(NX0 + x1) / 2, WY0 + 0.015, z0 + 0.1]} s={[nw + 0.1, 0.04, 0.34]} m={trim} r={0.012} />
      <Box p={[x1 - 0.1, WY0 + 0.015, (z0 + EZ1) / 2]} s={[0.34, 0.04, ew + 0.1]} m={trim} r={0.012} />
      {/* header trim (casing) */}
      <Box sharp p={[(NX0 + x1) / 2, WY1 + 0.04, z0 + 0.02]} s={[nw + 0.12, 0.1, 0.16]} m={trim} />
      <Box sharp p={[x1 - 0.02, WY1 + 0.04, (z0 + EZ1) / 2]} s={[0.16, 0.1, ew + 0.12]} m={trim} />
      <mesh position={[(NX0 + x1) / 2, (WY0 + WY1) / 2, z0 - 0.05]} material={glass}><planeGeometry args={[nw, WY1 - WY0]} /></mesh>
      <mesh position={[x1 + 0.05, (WY0 + WY1) / 2, (z0 + EZ1) / 2]} rotation={[0, Math.PI / 2, 0]} material={glass}><planeGeometry args={[ew, WY1 - WY0]} /></mesh>
      {/* doorway: warm wooden frame */}
      <Box sharp p={[-2.62, 1.08, z1 + 0.01]} s={[0.1, 2.16, 0.24]} c="#a8683a" rough={0.5} />
      <Box sharp p={[-1.58, 1.08, z1 + 0.01]} s={[0.1, 2.16, 0.24]} c="#a8683a" rough={0.5} />
      <Box sharp p={[-2.1, 2.17, z1 + 0.01]} s={[1.14, 0.1, 0.24]} c="#a8683a" rough={0.5} />
      <mesh position={[-2.1, 1.4, 4.3]}><boxGeometry args={[2.4, 2.8, 2.4]} /><meshStandardMaterial color="#d8d3ca" side={THREE.BackSide} roughness={1} /></mesh>
    </group>
  );
}

function Floor() {
  const { map, bump } = useMemo(() => plankTextures([7 / 2.4, 6 / 2.4]), []);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[7, 6]} /><meshStandardMaterial color="#e6bd8e" map={map} bumpMap={bump} bumpScale={0.6} roughness={0.38} metalness={0.02} /></mesh>;
}

function Rug() {
  const tex = useMemo(() => rugTexture(), []);
  return (
    <group position={[0, 0.006, -1.0]}>
      <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[3.4, 2.55]} /><meshStandardMaterial map={tex} roughness={1} bumpMap={tex} bumpScale={0.6} /></mesh>
    </group>
  );
}

function Pillow({ p, c, rot, s = [0.36, 0.34, 0.1] }: { p: [number, number, number]; c: string; rot: [number, number, number]; s?: [number, number, number] }) {
  return <mesh position={p} rotation={rot} geometry={rbox(s[0], s[1], s[2], 0.045)} material={fab(c)} castShadow receiveShadow />;
}
function Mug({ p, c = '#f4efe6' }: { p: [number, number, number]; c?: string }) {
  return <group position={p}><Cyl p={[0, 0.045, 0]} r={0.04} h={0.09} c={c} rough={0.35} seg={18} /><Cyl p={[0, 0.088, 0]} r={0.034} h={0.004} c="#5a3a22" rough={0.3} seg={18} cast={false} /><mesh position={[0.045, 0.045, 0]} rotation={[0, 0, 0]} material={mat(c, 0.35)}><torusGeometry args={[0.02, 0.006, 6, 12]} /></mesh></group>;
}

function Sofa() {
  const body = '#8d9c80', seat = '#9bab8e';
  const plaid = useMemo(() => new THREE.MeshStandardMaterial({ map: plaidTexture('#e9dcc2', '#b8603f', '#2f5d6b'), roughness: 1, bumpMap: fabricNoise(), bumpScale: 0.5 }), []);
  const m = (c: string) => fab(c), R = (p: [number, number, number], s: [number, number, number], c: string, r = 0.07, rot?: [number, number, number]) => <Box p={p} s={s} m={m(c)} r={r} rot={rot} />;
  return (
    <group position={[-1.7, 0, -2.45]}>
      {R([0, 0.24, 0], [2.05, 0.3, 0.86], body, 0.07)}
      {R([0, 0.62, -0.31], [2.05, 0.56, 0.22], body, 0.09)}
      {R([-0.97, 0.45, 0.0], [0.17, 0.46, 0.86], body, 0.08)}
      {R([0.97, 0.45, 0.0], [0.17, 0.46, 0.86], body, 0.08)}
      {R([-0.44, 0.39, 0.06], [0.88, 0.14, 0.7], seat, 0.06)}
      {R([0.44, 0.39, 0.06], [0.88, 0.14, 0.7], seat, 0.06)}
      {R([-0.44, 0.72, -0.17], [0.84, 0.32, 0.15], seat, 0.06, [-0.14, 0, 0])}
      {R([0.44, 0.72, -0.17], [0.84, 0.32, 0.15], seat, 0.06, [-0.14, 0, 0])}
      <Pillow p={[-0.78, 0.66, -0.02]} c="#d79a52" rot={[-0.22, 0.4, -0.1]} />
      <Pillow p={[0.76, 0.66, -0.02]} c="#c0674a" rot={[-0.22, -0.35, 0.1]} />
      <Pillow p={[0.5, 0.6, 0.0]} c="#efe7d6" rot={[-0.3, 0.1, 0.5]} s={[0.3, 0.3, 0.09]} />
      <mesh position={[0.97, 0.71, 0.0]} geometry={rbox(0.22, 0.05, 0.7, 0.02)} material={plaid} castShadow receiveShadow rotation={[0, 0, -0.05]} />
      <mesh position={[1.075, 0.5, 0.02]} geometry={rbox(0.03, 0.4, 0.62, 0.012)} material={plaid} castShadow receiveShadow />
      {[[-0.9, -0.35], [0.9, -0.35], [-0.9, 0.35], [0.9, 0.35]].map(([x, z], i) => <Cyl key={i} p={[x, 0.045, z]} r={0.02} rt={0.026} h={0.09} c="#7a5236" seg={8} />)}
    </group>
  );
}

function Armchair({ p, ry, body, seat, pillow }: { p: [number, number, number]; ry: number; body: string; seat: string; pillow: string }) {
  const R = (q: [number, number, number], s: [number, number, number], c: string, r = 0.07, rot?: [number, number, number]) => <Box p={q} s={s} m={fab(c)} r={r} rot={rot} />;
  return (
    <group position={p} rotation={[0, ry, 0]}>
      {R([0, 0.25, 0], [0.84, 0.26, 0.82], body, 0.08)}
      {R([0, 0.66, -0.33], [0.84, 0.62, 0.17], body, 0.09, [-0.1, 0, 0])}
      {R([-0.38, 0.45, 0.04], [0.15, 0.34, 0.74], body, 0.07)}
      {R([0.38, 0.45, 0.04], [0.15, 0.34, 0.74], body, 0.07)}
      {R([0, 0.4, 0.06], [0.62, 0.13, 0.62], seat, 0.06)}
      <Pillow p={[0.18, 0.6, -0.2]} c={pillow} rot={[-0.35, 0.3, 0.15]} s={[0.34, 0.32, 0.1]} />
      {[[-0.31, -0.3], [0.31, -0.3], [-0.31, 0.3], [0.31, 0.3]].map(([x, z], i) => <Cyl key={i} p={[x, 0.06, z]} r={0.02} rt={0.028} h={0.12} c="#7a5236" seg={8} rot={[z > 0 ? 0.1 : -0.1, 0, x > 0 ? -0.08 : 0.08]} />)}
    </group>
  );
}

function CoffeeTable() {
  return (
    <group position={[-1.9, 0, -1.1]}>
      <Box p={[0, 0.38, 0]} s={[0.9, 0.04, 0.5]} c="#8a5a38" rough={0.45} r={0.015} />
      <Box p={[0, 0.2, 0]} s={[0.8, 0.03, 0.4]} c="#8a5a38" rough={0.5} r={0.01} />
      {[[-0.4, -0.2], [0.4, -0.2], [-0.4, 0.2], [0.4, 0.2]].map(([x, z], i) => <Cyl key={i} p={[x, 0.19, z]} r={0.018} rt={0.024} h={0.38} c="#6e4629" seg={8} />)}
      <Box p={[-0.2, 0.425, 0.0]} s={[0.26, 0.04, 0.19]} c="#2f5d6b" rough={0.7} r={0.008} rot={[0, 0.2, 0]} />
      <Box p={[-0.2, 0.46, 0.0]} s={[0.23, 0.035, 0.17]} c="#efe7d6" rough={0.7} r={0.008} rot={[0, -0.1, 0]} />
      <Mug p={[0.15, 0.4, 0.1]} c="#e9c9a0" />
      <Mug p={[0.28, 0.4, -0.08]} c="#f4efe6" />
      <Cyl p={[0.0, 0.43, -0.12]} r={0.05} h={0.06} c="#b8603f" rough={0.7} seg={16} />
      <Sph p={[0.0, 0.5, -0.12]} r={0.05} c="#5aa24a" s={[1, 0.8, 1]} />
      <Cyl p={[-0.35, 0.43, 0.15]} r={0.03} h={0.06} c="#f7f2e8" rough={0.6} seg={14} />
    </group>
  );
}

function SideTable() {
  return (
    <group position={[0.1, 0, -1.45]}>
      <Cyl p={[0, 0.5, 0]} r={0.31} h={0.035} c="#b98558" rough={0.45} seg={40} />
      <Cyl p={[0, 0.26, 0]} r={0.02} h={0.48} c="#2a2a2e" metal={0.6} rough={0.35} seg={10} />
      <Cyl p={[0, 0.012, 0]} r={0.16} h={0.024} c="#2a2a2e" metal={0.6} rough={0.35} seg={28} />
      <Box p={[-0.09, 0.555, 0.02]} s={[0.17, 0.07, 0.12]} c="#f7f6f2" rough={0.9} r={0.02} />
      <Box p={[-0.09, 0.6, 0.02]} s={[0.15, 0.025, 0.1]} c="#b8603f" rough={0.9} r={0.01} rot={[0, 0.3, 0]} />
      {/* small table lamp */}
      <Cyl p={[0.12, 0.58, -0.03]} r={0.05} h={0.12} c="#d79a52" rough={0.4} seg={16} rt={0.035} />
      <mesh position={[0.12, 0.72, -0.03]}><cylinderGeometry args={[0.07, 0.1, 0.15, 24, 1, true]} /><meshStandardMaterial color="#fff2da" emissive="#ffd9a0" emissiveIntensity={0.9} roughness={0.9} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

function FloorLamp() {
  return (
    <group position={[0.0, 0, -2.7]}>
      <Cyl p={[0, 0.015, 0]} r={0.16} h={0.03} c="#2a2a2e" metal={0.5} rough={0.4} seg={24} />
      <Cyl p={[0, 0.8, 0]} r={0.012} h={1.5} c="#b08a4a" metal={0.8} rough={0.3} seg={8} />
      <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[0.16, 0.24, 0.3, 28, 1, true]} /><meshStandardMaterial color="#fff0d8" emissive="#ffd596" emissiveIntensity={1.0} roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <pointLight position={[0, 1.45, 0.1]} color="#ffcf8a" intensity={2.2} distance={4.2} decay={2} />
    </group>
  );
}
function Pendant() {
  return (
    <group position={[-0.3, 0, -1.2]}>
      <Cyl p={[0, 2.78, 0]} r={0.004} h={0.25} c="#222" seg={4} cast={false} />
      <mesh position={[0, 2.62, 0]} scale={[1, 0.85, 1]}><sphereGeometry args={[0.15, 24, 16]} /><meshStandardMaterial color="#fff1d6" emissive="#ffe0a8" emissiveIntensity={1.4} roughness={0.9} /></mesh>
      <pointLight position={[0, 2.5, 0]} color="#ffe3b0" intensity={2.4} distance={6} decay={2} />
    </group>
  );
}

function Curtain({ p, w, h = 2.45, c, ry = 0, amp = 0.05, folds = 7, flip = 1 }: { p: [number, number, number]; w: number; h?: number; c: string; ry?: number; amp?: number; folds?: number; flip?: number }) {
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(w, h, folds * 6, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin((a.getX(i) / w) * folds * Math.PI * 2) * amp); g.computeVertexNormals(); return g; }, [w, h, amp, folds]);
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: c, roughness: 1, side: THREE.DoubleSide }), [c]);
  return <group position={p} rotation={[0, ry, 0]} scale={[flip, 1, 1]}><mesh geometry={geo} material={m} position={[0, h / 2, 0]} castShadow /><Cyl p={[0, h + 0.04, 0]} r={0.015} h={w + 0.2} c="#2a2a2e" metal={0.6} seg={8} rot={[0, 0, Math.PI / 2]} cast={false} /></group>;
}
function Curtains() {
  const { x1, z0 } = ROOM;
  return (
    <group>
      <Curtain p={[0.47, 0.0, z0 + 0.14]} w={0.55} c="#d7c3a0" folds={4} />
      <Curtain p={[3.18, 0.0, z0 + 0.14]} w={0.5} c="#d7c3a0" folds={4} />
      <Curtain p={[x1 - 0.14, 0.0, -2.75]} w={0.5} c="#d7c3a0" ry={-Math.PI / 2} folds={4} />
      <Curtain p={[x1 - 0.14, 0.0, 1.45]} w={0.5} c="#d7c3a0" ry={-Math.PI / 2} folds={4} />
    </group>
  );
}

function Art({ p, s, tex, ry = 0, frame = '#3a2a1e' }: { p: [number, number, number]; s: [number, number]; tex: THREE.Texture; ry?: number; frame?: string }) {
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <Box p={[0, 0, 0.012]} s={[s[0] + 0.06, s[1] + 0.06, 0.03]} c={frame} rough={0.5} r={0.008} />
      <mesh position={[0, 0, 0.03]}><planeGeometry args={[s[0], s[1]]} /><meshStandardMaterial map={tex} roughness={0.75} /></mesh>
    </group>
  );
}
function Frames() {
  const t = useMemo(() => [paintingTexture(0), paintingTexture(1), paintingTexture(2)], []);
  return (
    <group>
      <Art p={[-1.7, 1.62, ROOM.z0 + 0.02]} s={[0.95, 0.71]} tex={t[0]} />
      <Art p={[-2.62, 1.56, ROOM.z0 + 0.02]} s={[0.36, 0.5]} tex={t[2]} frame="#d9c7a4" />
      <Art p={[-0.78, 1.56, ROOM.z0 + 0.02]} s={[0.36, 0.5]} tex={t[1]} frame="#d9c7a4" />
      <Art p={[0.4, 1.55, ROOM.z1 - 0.02]} s={[0.9, 0.68]} tex={t[1]} ry={Math.PI} />
      <Art p={[1.7, 1.55, ROOM.z1 - 0.02]} s={[0.55, 0.42]} tex={t[0]} ry={Math.PI} frame="#d9c7a4" />
      <Art p={[2.5, 1.55, ROOM.z1 - 0.02]} s={[0.4, 0.55]} tex={t[2]} ry={Math.PI} />
      <group position={[0, 0, ROOM.z0 + 0.02]}><Clock /></group>
    </group>
  );
}

/** faint sun shafts through the east window (additive, cheap) */
function Shafts() {
  const tex = useMemo(() => beamTexture(), []);
  const geos = useMemo(() => [-2.3, -1.0, 0.3, 1.2].map((z) => {
    const D = new THREE.Vector3(-9, -6, 3.5).multiplyScalar(0.46), g = new THREE.BufferGeometry(), wd = 0.7;
    const a = new THREE.Vector3(3.45, 2.6, z), b = new THREE.Vector3(3.45, 2.6, z + wd), pts = [a, b, b.clone().add(D), a.clone().add(D)];
    g.setFromPoints(pts); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); return g;
  }), []);
  const m = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), [tex]);
  return <group>{geos.map((g, i) => <mesh key={i} geometry={g} material={m} renderOrder={2} />)}</group>;
}

function Plant({ p, s = 1, seed = 1 }: { p: [number, number, number]; s?: number; seed?: number }) {
  const leaves = useMemo(() => {
    const items: Inst[] = [], stems: Inst[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + seed, rad = 0.07 + rnd() * 0.05, hgt = 0.7 + rnd() * 0.65, lean = 0.12 + rnd() * 0.12;
      const bx = Math.cos(a) * rad, bz = Math.sin(a) * rad, tx = bx + Math.cos(a) * lean, tz = bz + Math.sin(a) * lean;
      stems.push({ p: [(bx + tx) / 2, 0.3 + hgt / 2, (bz + tz) / 2], s: [1, hgt, 1], r: [Math.sin(a) * lean / hgt * -1, 0, Math.cos(a) * lean / hgt * -1] });
      for (let l = 0; l < 9; l++) {
        const la = (l / 9) * Math.PI * 2 + rnd() * 0.5, pitch = rr(0.5, 1.15);
        items.push({ p: [tx, 0.3 + hgt, tz], s: [0.045, 0.34 + rnd() * 0.14, 0.012], r: [pitch * Math.sin(la) * -1 + 0, la * 0 + 0, 0], c: rnd() < 0.4 ? '#4f9a3a' : '#69b14a' });
        const last = items[items.length - 1]; last.r = [0, 0, 0];
        // orient: leaf points outward and droops: rotate around Y by la, tilt by pitch
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, la, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0)));
        const e = new THREE.Euler().setFromQuaternion(q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -(Math.PI / 2 - pitch + 0.2))), 'XYZ');
        last.r = [e.x, e.y, e.z]; const len = last.s![1]; last.p = [tx + Math.sin(la) * len * 0.42 * Math.cos(pitch), 0.3 + hgt + Math.sin(pitch) * len * 0.1 * -1 + len * 0.18, tz + Math.cos(la) * len * 0.42 * Math.cos(pitch)];
      }
    }
    return { items, stems };
  }, [seed]);
  const leafGeo = useMemo(() => { const g = new THREE.SphereGeometry(1, 8, 6); return g; }, []);
  const stemGeo = useMemo(() => new THREE.CylinderGeometry(0.008, 0.01, 1, 5), []);
  return (
    <group position={p} scale={s}>
      <mesh castShadow receiveShadow material={mat('#c97d56', 0.7)} position={[0, 0.17, 0]}><cylinderGeometry args={[0.2, 0.14, 0.34, 24]} /></mesh>
      <Cyl p={[0, 0.33, 0]} r={0.185} h={0.02} c="#3b2a1f" rough={1} />
      <Instanced geo={stemGeo} material={mat('#6c8f3d', 0.8)} items={leaves.stems} cast />
      <Instanced geo={leafGeo} material={mat('#ffffff', 0.55)} items={leaves.items} cast receive />
    </group>
  );
}

function Clock() {
  const hand = useRef<THREE.Group>(null), min = useRef<THREE.Group>(null);
  useFrame(() => { const d = new Date(); if (hand.current) hand.current.rotation.z = -((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2; if (min.current) min.current.rotation.z = -(d.getMinutes() / 60) * Math.PI * 2; });
  return (
    <group position={[-1.7, 2.42, 0.03]}>
      <Cyl p={[0, 0, 0]} r={0.17} h={0.03} c="#161616" seg={36} rot={[Math.PI / 2, 0, 0]} />
      <mesh position={[0, 0, 0.0165]}><circleGeometry args={[0.155, 36]} /><meshStandardMaterial color="#fbfbf8" roughness={0.6} /></mesh>
      {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[Math.sin(i / 12 * 6.283) * 0.135, Math.cos(i / 12 * 6.283) * 0.135, 0.019]} rotation={[0, 0, -i / 12 * 6.283]}><boxGeometry args={[0.006, i % 3 ? 0.012 : 0.022, 0.002]} /><meshBasicMaterial color="#222" /></mesh>)}
      <group ref={hand} position={[0, 0, 0.022]}><mesh position={[0, 0.04, 0]}><boxGeometry args={[0.01, 0.09, 0.002]} /><meshBasicMaterial color="#111" /></mesh></group>
      <group ref={min} position={[0, 0, 0.024]}><mesh position={[0, 0.06, 0]}><boxGeometry args={[0.007, 0.125, 0.002]} /><meshBasicMaterial color="#111" /></mesh></group>
    </group>
  );
}

function Bookshelf() {
  const { books, stripes, stacks, boards } = useMemo(() => {
    const cols = ['#1b2130', '#262a36', '#33281f', '#5b3b27', '#1f2f4b', '#141414', '#6e5b46', '#3b475c', '#7a4a2a', '#2b3a31'];
    const books: Inst[] = [], stripes: Inst[] = [], stacks: Inst[] = [];
    const ys = [0.84, 1.24, 1.64, 2.04], z0 = -2.55, z1 = 0.85;
    ys.forEach((y, row) => {
      let z = z0 + rr(0, 0.1);
      while (z < z1 - 0.1) {
        if (rnd() < 0.14) { // horizontal stack
          const n = 2 + ((rnd() * 4) | 0), len = rr(0.26, 0.34), dz = rr(0.2, 0.26);
          for (let i = 0; i < n; i++) stacks.push({ p: [-3.3 + rr(-0.012, 0.012), y + 0.02 + i * 0.04 + 0.02, z + dz / 2 + rr(-0.01, 0.01)], s: [len, 0.04, dz], r: [0, rr(-0.06, 0.06), 0], c: cols[(rnd() * cols.length) | 0] });
          z += dz + 0.04; continue;
        }
        if (rnd() < 0.07) { z += rr(0.12, 0.3); continue; } // gap
        const run = 3 + ((rnd() * 8) | 0);
        for (let i = 0; i < run && z < z1 - 0.1; i++) {
          const w = rr(0.028, 0.06), h = rr(0.2, 0.34), d = rr(0.2, 0.26), c = cols[(rnd() * cols.length) | 0];
          books.push({ p: [-3.3 + (0.26 - d) * 0.5 * -1 * 0.5, y + 0.02 + h / 2, z + w / 2], s: [d, h, w], c });
          if (rnd() < 0.55) { const k = rnd() < 0.5 ? 0.62 : 0.3; stripes.push({ p: [-3.3 + 0.0 + (d / 2) * 0 + 0.0, y + 0.02 + h * k, z + w / 2], s: [d + 0.006, 0.012, w + 0.004] }); }
          z += w + 0.003;
        }
        z += rr(0.02, 0.08);
      }
    });
    const boards = ys.map((y) => y);
    return { books, stripes, stacks, boards };
  }, []);
  const blue = '#7a5236';
  return (
    <group>
      <Box sharp p={[-3.49, 1.55, -0.85]} s={[0.02, 1.7, 3.55]} c={blue} rough={0.8} />
      <Box p={[-3.27, 0.4, -0.85]} s={[0.46, 0.8, 3.6]} c={blue} rough={0.75} r={0.012} />
      {boards.map((y, i) => <Box key={i} sharp p={[-3.3, y, -0.85]} s={[0.4, 0.035, 3.55]} c={blue} rough={0.75} />)}
      {[-2.62, -1.7, -0.78, 0.14, 0.88].map((z, i) => <Box key={i} sharp p={[-3.3, 1.45, z]} s={[0.4, 1.35, 0.03]} c="#3a2a1e" rough={0.5} metal={0.1} />)}
      <Instanced geo={sbox(1, 1, 1)} material={mat('#ffffff', 0.7)} items={books} cast receive />
      <Instanced geo={sbox(1, 1, 1)} material={mat('#d9b35a', 0.4, 0.5)} items={stripes} />
      <Instanced geo={sbox(1, 1, 1)} material={mat('#ffffff', 0.7)} items={stacks} cast receive />
      <Sph p={[-3.22, 1.455, -1.1]} r={0.075} c="#f8f6f0" rough={0.35} />
      {/* trailing vine on the shelf edge */}
      {Array.from({ length: 14 }, (_, i) => <Sph key={i} p={[-3.12 + rr(-0.03, 0.03), 1.04 - (i % 4) * 0.03, -0.35 + i * 0.045]} r={0.022} c="#4aa03a" s={[1.6, 0.7, 1]} />)}
    </group>
  );
}

function Desk() {
  const white = '#efe8dc';
  return (
    <group position={[3.08, 0, -1.8]}>
      <Box p={[0, 0.73, 0]} s={[0.7, 0.04, 1.55]} c={white} rough={0.55} r={0.012} />
      <Box p={[0, 0.36, -0.7]} s={[0.62, 0.72, 0.05]} c={white} rough={0.55} r={0.01} />
      <Box p={[0.0, 0.36, 0.62]} s={[0.6, 0.72, 0.28]} c={white} rough={0.55} r={0.01} />
      <Box p={[0.0, 0.67, 0.62]} s={[0.58, 0.01, 0.01]} c="#cfd0d2" />
      <Box p={[-0.02, 0.5, 0.62]} s={[0.56, 0.01, 0.01]} c="#cfd0d2" />
      <Cyl p={[0, 0.02, 0.36]} r={0.012} h={0.03} c="#111" />
      <group position={[0.08, 0.75, -0.55]}>
        <Cyl p={[0, 0.01, 0]} r={0.07} h={0.02} c="#14151a" metal={0.4} />
        <Cyl p={[0, 0.16, 0]} r={0.008} h={0.3} c="#14151a" metal={0.4} seg={6} rot={[0, 0, 0.18]} />
        <Box p={[-0.05, 0.31, 0]} s={[0.15, 0.04, 0.07]} c="#14151a" rough={0.4} rot={[0, 0, 0.35]} />
      </group>
      <Cyl p={[-0.12, 0.79, -0.25]} r={0.035} h={0.08} c="#3b7ac9" rough={0.4} seg={14} />
      <Box p={[0.0, 0.77, 0.12]} s={[0.24, 0.012, 0.32]} c="#e9eaec" rough={0.4} metal={0.3} r={0.004} />
      <Box p={[0.1, 0.9, 0.12]} s={[0.012, 0.22, 0.32]} c="#f2f3f4" rough={0.4} r={0.004} rot={[0, 0, 0.1]} />
      <Box p={[-0.1, 0.76, -0.05]} s={[0.2, 0.014, 0.28]} c="#6e5fb8" rough={0.7} r={0.004} rot={[0, 0.3, 0]} />
      {/* chair */}
      <group position={[-0.7, 0, 0]} rotation={[0, Math.PI / 2 + 0.15, 0]}>
        <Box p={[0, 0.48, 0]} s={[0.5, 0.07, 0.48]} c={white} rough={0.6} r={0.03} />
        <Box p={[0, 0.8, -0.23]} s={[0.46, 0.5, 0.06]} c={white} rough={0.6} r={0.03} rot={[-0.08, 0, 0]} />
        <Cyl p={[0, 0.25, 0]} r={0.025} h={0.4} c="#16171b" metal={0.6} rough={0.3} seg={10} />
        {[0, 1, 2, 3, 4].map((i) => <Box key={i} p={[Math.sin(i * 1.2566) * 0.18, 0.04, Math.cos(i * 1.2566) * 0.18]} s={[0.035, 0.03, 0.22]} c="#16171b" rough={0.4} rot={[0, i * 1.2566, 0]} r={0.01} />)}
      </group>
    </group>
  );
}

export default function Office() {
  return (
    <group>
      <Walls />
      <Rug />
      <Blob p={[-1.7, -2.3]} s={[2.9, 1.5]} /><Blob p={[-1.15, -0.55]} s={[1.3, 1.3]} /><Blob p={[1.3, -0.75]} s={[1.3, 1.3]} /><Blob p={[-1.9, -1.1]} s={[1.4, 0.9]} />
      <Blob p={[0.1, -1.45]} s={[0.9, 0.9]} /><Blob p={[3.0, -1.8]} s={[1.4, 2.0]} /><Blob p={[2.38, -1.8]} s={[0.9, 0.9]} /><Blob p={[-3.0, -0.85]} s={[1.0, 4.0]} />
      {[[-3.0, 1.45], [0.8, -2.6], [2.3, -2.72], [3.1, 2.05]].map(([x, z], i) => <Blob key={i} p={[x, z]} s={[0.8, 0.8]} />)}
      <Sofa />
      <Armchair p={[-1.15, 0, -0.55]} ry={Math.PI / 2} body="#c47a5a" seat="#cf8a69" pillow="#efe7d6" />
      <Armchair p={[1.3, 0, -0.75]} ry={-Math.PI / 2 - 0.12} body="#d7a447" seat="#e0b259" pillow="#2f5d6b" />
      <CoffeeTable />
      <SideTable />
      <FloorLamp />
      <Pendant />
      <Curtains />
      <Shafts />
      <Frames />
      <Bookshelf />
      <Desk />
      <Plant p={[-3.0, 0, 1.45]} s={1.15} seed={1} />
      <Plant p={[0.8, 0, -2.6]} s={1.05} seed={2} />
      <Plant p={[2.3, 0, -2.72]} s={0.9} seed={3} />
      <Plant p={[3.1, 0, 2.05]} s={1.1} seed={4} />
    </group>
  );
}
export { rbox };
