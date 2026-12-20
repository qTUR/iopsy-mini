import { useMemo, type ReactElement } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Box, Cyl, Sph, Instanced, mat, rbox, sbox, type Inst } from './parts';
import { plankTextures, butterflyArt, rnd, rr } from './tex';

export const ROOM = { x0: -3.5, x1: 3.5, z0: -3, z1: 3, h: 2.9 };
/** walkable-area blockers: [x0, x1, z0, z1] */
export const OBSTACLES: [number, number, number, number][] = [
  [-3.5, -3.0, -2.7, 1.0],   // bookshelf
  [-2.75, -0.65, -3, -2.05], // sofa
  [-1.6, -0.7, -0.98, -0.12], // blue armchair
  [0.85, 1.75, -1.2, -0.3],  // lavender armchair
  [-0.2, 0.4, -1.75, -1.15], // side table
  [-0.2, 0.2, -2.9, -2.5],   // lamp plinth
  [2.6, 3.5, -2.65, -0.95],  // desk
  [2.0, 2.65, -2.2, -1.4],   // desk chair
  [-3.3, -2.7, 1.1, 1.8], [0.5, 1.1, -2.9, -2.3], [2.0, 2.6, -3, -2.45], [2.8, 3.5, 1.7, 2.4], // plants
];
const WALL = '#f2f1ee', T = 0.22;

function Walls() {
  const w = mat(WALL, 0.92), black = mat('#16181d', 0.45, 0.2);
  const { x0, x1, z0, z1, h } = ROOM;
  const WY0 = 0.3, WY1 = 2.7; // window sill / head
  const NX0 = 0.2, EZ1 = 1.7; // window starts (north wall from x=NX0 eastwards; east wall from z=EZ1 northwards)
  const W = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => <mesh position={[cx, cy, cz]} geometry={sbox(sx, sy, sz)} material={w} castShadow receiveShadow />;
  const mull: ReactElement[] = [];
  // north-wall window grid
  const nw = x1 - NX0; for (let i = 0; i <= 4; i++) { const x = NX0 + (nw * i) / 4; mull.push(<Box key={'nv' + i} sharp p={[x, (WY0 + WY1) / 2, z0 - 0.02]} s={[0.05, WY1 - WY0, 0.09]} m={black} />); }
  for (const y of [WY0, 1.2, 2.3, WY1]) mull.push(<Box key={'nh' + y} sharp p={[(NX0 + x1) / 2, y, z0 - 0.02]} s={[nw, 0.05, 0.09]} m={black} />);
  const ew = EZ1 - z0; for (let i = 0; i <= 5; i++) { const z = z0 + (ew * i) / 5; mull.push(<Box key={'ev' + i} sharp p={[x1 + 0.02, (WY0 + WY1) / 2, z]} s={[0.09, WY1 - WY0, 0.05]} m={black} />); }
  for (const y of [WY0, 1.2, 2.3, WY1]) mull.push(<Box key={'eh' + y} sharp p={[x1 + 0.02, y, (z0 + EZ1) / 2]} s={[0.09, 0.05, ew]} m={black} />);
  return (
    <group>
      {/* north */}
      {W((x0 - T + NX0) / 2, h / 2, z0 - T / 2, NX0 - x0 + T, h, T)}
      {W((NX0 + x1 + T) / 2, WY0 / 2, z0 - T / 2, x1 + T - NX0, WY0, T)}
      {W((NX0 + x1 + T) / 2, (WY1 + h) / 2, z0 - T / 2, x1 + T - NX0, h - WY1, T)}
      {/* east */}
      {W(x1 + T / 2, h / 2, (EZ1 + z1 + T) / 2, T, h, z1 + T - EZ1)}
      {W(x1 + T / 2, WY0 / 2, (z0 - T + EZ1) / 2, T, WY0, EZ1 - z0 + T)}
      {W(x1 + T / 2, (WY1 + h) / 2, (z0 - T + EZ1) / 2, T, h - WY1, EZ1 - z0 + T)}
      {/* west */}
      {W(x0 - T / 2, h / 2, 0, T, h, z1 - z0 + 2 * T)}
      {/* south with doorway x -2.6..-1.6 */}
      {W((x0 - T - 2.6) / 2, h / 2, z1 + T / 2, 2.6 + T + x0 * -1 - 0 - 0 + 0 - 3.5 + 0 - 0 + 0 + 0, h, T)}
      {W((-1.6 + x1 + T) / 2, h / 2, z1 + T / 2, x1 + T + 1.6, h, T)}
      {W(-2.1, (2.15 + h) / 2, z1 + T / 2, 1, h - 2.15, T)}
      {/* ceiling bulkhead (white band that drops from the navy ceiling) */}
      <Box sharp p={[0, h - 0.11, z0 + 0.14]} s={[7, 0.22, 0.28]} m={w} />
      <Box sharp p={[x1 - 0.14, h - 0.11, 0]} s={[0.28, 0.22, 6]} m={w} />
      <Box sharp p={[x0 + 0.14, h - 0.11, 0]} s={[0.28, 0.22, 6]} m={w} />
      <Box sharp p={[0, h - 0.11, z1 - 0.14]} s={[7, 0.22, 0.28]} m={w} />
      {/* skirting */}
      <Box sharp p={[x0 + 0.02, 0.05, 0]} s={[0.04, 0.1, 6]} m={mat('#ffffff', 0.7)} />
      <Box sharp p={[1.7 * 0 - 1.65, 0.05, z0 + 0.02]} s={[3.7, 0.1, 0.04]} m={mat('#ffffff', 0.7)} />
      {/* floor, ceiling */}
      <Floor />
      <mesh position={[0, h + 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[7.6, 6.6]} /><meshStandardMaterial color="#26355a" roughness={0.95} side={THREE.FrontSide} /></mesh>
      <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[7, 6]} /><meshStandardMaterial color="#27365c" roughness={0.93} /></mesh>
      {/* window frames + corner post */}
      {mull}
      <Box sharp p={[x1 + 0.02, (WY0 + WY1) / 2, z0 - 0.02]} s={[0.09, WY1 - WY0 + 0.05, 0.09]} m={black} />
      {/* doorway: warm wooden frame */}
      <Box sharp p={[-2.62, 1.08, z1 + 0.01]} s={[0.1, 2.16, 0.24]} c="#b4611f" rough={0.5} />
      <Box sharp p={[-1.58, 1.08, z1 + 0.01]} s={[0.1, 2.16, 0.24]} c="#b4611f" rough={0.5} />
      <Box sharp p={[-2.1, 2.17, z1 + 0.01]} s={[1.14, 0.1, 0.24]} c="#b4611f" rough={0.5} />
      <mesh position={[-2.1, 1.4, 4.3]}><boxGeometry args={[2.4, 2.8, 2.4]} /><meshStandardMaterial color="#d8d3ca" side={THREE.BackSide} roughness={1} /></mesh>
    </group>
  );
}

function Floor() {
  const { map, bump } = useMemo(() => plankTextures([7 / 2.4, 6 / 2.4]), []);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[7, 6]} /><meshStandardMaterial color="#eec9a0" map={map} bumpMap={bump} bumpScale={0.6} roughness={0.42} metalness={0.02} /></mesh>;
}

function Rug() {
  return (
    <group position={[0, 0.006, -1.0]}>
      <Box p={[0, 0.006, 0]} s={[3.4, 0.014, 2.5]} c="#93b7e9" rough={1} r={0.006} cast={false} />
      <Box p={[0, 0.0135, 0]} s={[3.34, 0.004, 2.44]} c="#9cbfee" rough={1} r={0.002} cast={false} />
    </group>
  );
}

function Sofa() {
  const body = '#7e66c8', seat = '#9a86dd', pill = '#e9e4f3';
  return (
    <group position={[-1.7, 0, -2.45]}>
      <Box p={[0, 0.3, 0]} s={[2.05, 0.3, 0.86]} c={body} rough={0.95} r={0.07} />
      <Box p={[0, 0.62, -0.31]} s={[2.05, 0.5, 0.22]} c={body} rough={0.95} r={0.09} />
      <Box p={[-0.97, 0.5, 0.0]} s={[0.17, 0.52, 0.86]} c={body} rough={0.95} r={0.08} />
      <Box p={[0.97, 0.5, 0.0]} s={[0.17, 0.52, 0.86]} c={body} rough={0.95} r={0.08} />
      <Box p={[-0.45, 0.5, 0.06]} s={[0.88, 0.16, 0.68]} c={seat} rough={0.95} r={0.07} />
      <Box p={[0.45, 0.5, 0.06]} s={[0.88, 0.16, 0.68]} c={seat} rough={0.95} r={0.07} />
      <Box p={[-0.45, 0.78, -0.17]} s={[0.84, 0.3, 0.14]} c={seat} rough={0.95} r={0.06} rot={[-0.12, 0, 0]} />
      <Box p={[0.45, 0.78, -0.17]} s={[0.84, 0.3, 0.14]} c={seat} rough={0.95} r={0.06} rot={[-0.12, 0, 0]} />
      <Box p={[0.78, 0.66, 0.1]} s={[0.38, 0.34, 0.1]} c={pill} rough={1} r={0.05} rot={[-0.25, -0.35, 0.1]} />
      {[[-0.9, -0.35], [0.9, -0.35], [-0.9, 0.35], [0.9, 0.35]].map(([x, z], i) => <Cyl key={i} p={[x, 0.07, z]} r={0.02} rt={0.028} h={0.14} c="#c79a64" seg={8} />)}
    </group>
  );
}

function Armchair({ p, ry, body, seat }: { p: [number, number, number]; ry: number; body: string; seat: string }) {
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <Box p={[0, 0.3, 0]} s={[0.84, 0.28, 0.82]} c={body} rough={0.95} r={0.08} />
      <Box p={[0, 0.7, -0.33]} s={[0.84, 0.56, 0.17]} c={body} rough={0.95} r={0.08} rot={[-0.1, 0, 0]} />
      <Box p={[-0.38, 0.52, 0.04]} s={[0.15, 0.32, 0.74]} c={body} rough={0.95} r={0.07} />
      <Box p={[0.38, 0.52, 0.04]} s={[0.15, 0.32, 0.74]} c={body} rough={0.95} r={0.07} />
      <Box p={[0, 0.5, 0.06]} s={[0.62, 0.15, 0.62]} c={seat} rough={0.95} r={0.07} />
      {[[-0.31, -0.3], [0.31, -0.3], [-0.31, 0.3], [0.31, 0.3]].map(([x, z], i) => <Cyl key={i} p={[x, 0.085, z]} r={0.022} rt={0.03} h={0.17} c="#c79a64" seg={8} rot={[z > 0 ? 0.1 : -0.1, 0, x > 0 ? -0.08 : 0.08]} />)}
    </group>
  );
}

function SideTable() {
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#e8f3f7', roughness: 0.05, transmission: 0.9, thickness: 0.02, ior: 1.4, transparent: true, opacity: 0.55 }), []);
  return (
    <group position={[0.1, 0, -1.45]}>
      <Cyl p={[0, 0.53, 0]} r={0.33} h={0.035} c="#e7c79b" rough={0.5} seg={40} />
      <Cyl p={[0, 0.28, 0]} r={0.02} h={0.5} c="#15161a" metal={0.6} rough={0.35} seg={10} />
      <Cyl p={[0, 0.012, 0]} r={0.17} h={0.024} c="#15161a" metal={0.6} rough={0.35} seg={28} />
      <Box p={[-0.09, 0.585, 0.02]} s={[0.16, 0.07, 0.12]} c="#f7f6f2" rough={0.9} r={0.02} />
      <mesh position={[0.1, 0.62, -0.03]} material={glass}><cylinderGeometry args={[0.035, 0.03, 0.14, 14]} /></mesh>
      <Cyl p={[0.1, 0.665, -0.03]} r={0.004} h={0.16} c="#5aa24a" seg={5} rot={[0.1, 0, 0.1]} />
      <Sph p={[0.12, 0.72, -0.04]} r={0.03} c="#ffffff" />
    </group>
  );
}

function FloorLamp() {
  return (
    <group position={[0.0, 0, -2.7]}>
      <Box p={[0, 0.28, 0]} s={[0.34, 0.56, 0.34]} c="#f3f2ee" rough={0.7} r={0.015} />
      <Cyl p={[0, 0.7, 0]} r={0.09} h={0.26} c="#cf7550" rough={0.5} seg={18} rt={0.06} />
      <mesh position={[0, 1.0, 0]}><cylinderGeometry args={[0.15, 0.2, 0.3, 28, 1, true]} /><meshStandardMaterial color="#f6f1e6" emissive="#ffe9c4" emissiveIntensity={0.35} roughness={0.9} side={THREE.DoubleSide} /></mesh>
      <pointLight position={[0, 1.0, 0.15]} color="#ffd9a0" intensity={1.2} distance={3.2} decay={2} />
    </group>
  );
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

function Frames() {
  const arts = useMemo(() => [butterflyArt('#16324f', '#3fa4e0', '#8fd0f2'), butterflyArt('#3a2a10', '#f1bf2b', '#f7dc6e'), butterflyArt('#2a1d45', '#7a5bd0', '#b79cf0')], []);
  return (
    <group position={[0, 0, ROOM.z0 + 0.02]}>
      {[-1.4, -0.9, -0.4].map((x, i) => (
        <group key={i} position={[x, 1.5, 0]}>
          <Box sharp p={[0, 0, 0.01]} s={[0.4, 0.32, 0.03]} c="#14161a" rough={0.5} />
          <mesh position={[0, 0, 0.0275]}><planeGeometry args={[0.34, 0.26]} /><meshStandardMaterial map={arts[i]} roughness={0.8} /></mesh>
        </group>
      ))}
      <Clock />
    </group>
  );
}
function Clock() {
  const hand = useRef<THREE.Group>(null), min = useRef<THREE.Group>(null);
  useFrame(() => { const d = new Date(); if (hand.current) hand.current.rotation.z = -((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2; if (min.current) min.current.rotation.z = -(d.getMinutes() / 60) * Math.PI * 2; });
  return (
    <group position={[-0.9, 2.2, 0.03]}>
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
  const blue = '#2c5b96';
  return (
    <group>
      <Box sharp p={[-3.49, 1.55, -0.85]} s={[0.02, 1.7, 3.55]} c={blue} rough={0.8} />
      <Box p={[-3.27, 0.4, -0.85]} s={[0.46, 0.8, 3.6]} c={blue} rough={0.75} r={0.012} />
      {boards.map((y, i) => <Box key={i} sharp p={[-3.3, y, -0.85]} s={[0.4, 0.035, 3.55]} c={blue} rough={0.75} />)}
      {[-2.62, -1.7, -0.78, 0.14, 0.88].map((z, i) => <Box key={i} sharp p={[-3.3, 1.45, z]} s={[0.4, 1.35, 0.03]} c="#15171c" rough={0.4} metal={0.5} />)}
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
  const white = '#f7f7f5';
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
      <Sofa />
      <Armchair p={[-1.15, 0, -0.55]} ry={Math.PI / 2} body="#3f80d4" seat="#4f8fe0" />
      <Armchair p={[1.3, 0, -0.75]} ry={-Math.PI / 2 - 0.12} body="#a691e3" seat="#b7a5ee" />
      <SideTable />
      <FloorLamp />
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
