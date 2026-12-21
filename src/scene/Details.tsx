import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mat } from './parts';
import { canvasTex } from './tex';

/** Live indoor butterflies + the framed butterfly art for Office's wall frames. Shelf contents and the table set are baked into the room model. */
type V3 = [number, number, number];

// ───────────────────────── butterflies (canvas art) ─────────────────────────
// Paths are in "wing units": body at 0,0, right wing tip near x=1, y negative = towards the head. [moveX, moveY, then 6 numbers per bezier]
interface Spec { fore: number[]; hind: number[]; glow: string; base: string; hindGlow?: string; hindBase?: string; edge: string; edgeW: number; deco: (g: CanvasRenderingContext2D, fore: boolean) => void }
const dots = (g: CanvasRenderingContext2D, c: string, r: number, pts: number[]) => { g.fillStyle = c; for (let i = 0; i < pts.length; i += 2) { g.beginPath(); g.arc(pts[i], pts[i + 1], r, 0, 7); g.fill(); } };
const SPECS: Record<'blue' | 'yellow' | 'purple' | 'orange', Spec> = {
  blue: { // morpho: broad wings, glowing blue, black margin with white dots
    fore: [0.04, -0.1, 0.2, -0.7, 0.7, -0.9, 1.0, -0.78, 1.0, -0.45, 0.85, -0.12, 0.55, 0.0, 0.35, 0.05, 0.15, 0.03, 0.04, 0.0],
    hind: [0.04, -0.02, 0.3, -0.05, 0.62, 0.02, 0.74, 0.28, 0.82, 0.55, 0.58, 0.8, 0.32, 0.74, 0.16, 0.66, 0.06, 0.35, 0.04, -0.02],
    glow: '#7fe0ff', base: '#1c6fe6', edge: '#0d1220', edgeW: 0.075,
    deco: (g, f) => { g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.ellipse(f ? 0.48 : 0.4, f ? -0.45 : 0.3, 0.2, 0.09, f ? -0.6 : 0.7, 0, 7); g.fill(); dots(g, '#f4fbff', 0.022, f ? [0.9, -0.63, 0.88, -0.47, 0.81, -0.31, 0.7, -0.17] : [0.68, 0.33, 0.64, 0.5, 0.52, 0.63, 0.37, 0.66]); },
  },
  yellow: { // swallowtail: pointed forewings, black bars, long tails, blue + red spots
    fore: [0.04, -0.1, 0.25, -0.6, 0.65, -0.98, 1.0, -0.92, 0.92, -0.6, 0.8, -0.22, 0.52, -0.02, 0.35, 0.04, 0.15, 0.03, 0.04, 0.0],
    hind: [0.04, -0.02, 0.3, -0.05, 0.58, 0.02, 0.64, 0.28, 0.67, 0.42, 0.62, 0.55, 0.55, 0.62, 0.6, 0.78, 0.6, 0.9, 0.56, 0.98, 0.5, 1.02, 0.44, 0.98, 0.45, 0.9, 0.47, 0.8, 0.45, 0.72, 0.42, 0.68, 0.3, 0.74, 0.1, 0.5, 0.04, -0.02],
    glow: '#fff3a0', base: '#f4c81e', edge: '#15120c', edgeW: 0.085,
    deco: (g, f) => {
      g.strokeStyle = '#15120c'; g.lineCap = 'butt';
      if (f) { g.lineWidth = 0.075; g.beginPath(); g.moveTo(0.2, -0.52); g.lineTo(0.3, -0.16); g.moveTo(0.4, -0.76); g.lineTo(0.48, -0.36); g.moveTo(0.6, -0.92); g.lineTo(0.66, -0.52); g.stroke(); dots(g, '#f9dc55', 0.026, [0.88, -0.72, 0.84, -0.56, 0.78, -0.4, 0.7, -0.25]); }
      else { g.lineWidth = 0.1; g.beginPath(); g.moveTo(0.62, 0.2); g.quadraticCurveTo(0.6, 0.55, 0.2, 0.6); g.stroke(); dots(g, '#3f86ea', 0.032, [0.55, 0.42, 0.47, 0.53, 0.36, 0.59]); dots(g, '#e2482c', 0.036, [0.2, 0.52]); }
    },
  },
  purple: { // emperor: rounded wings, lilac sheen, white flecks, one eye-spot
    fore: [0.04, -0.1, 0.15, -0.6, 0.55, -0.85, 0.86, -0.68, 1.02, -0.5, 0.9, -0.15, 0.58, 0.0, 0.38, 0.05, 0.15, 0.03, 0.04, 0.0],
    hind: [0.04, -0.02, 0.3, -0.06, 0.66, 0.0, 0.72, 0.3, 0.76, 0.56, 0.6, 0.72, 0.42, 0.7, 0.36, 0.78, 0.26, 0.76, 0.22, 0.66, 0.12, 0.55, 0.05, 0.3, 0.04, -0.02],
    glow: '#d7b8ff', base: '#7a3fd6', edge: '#24143f', edgeW: 0.06,
    deco: (g, f) => {
      if (f) { g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(0.45, -0.42, 0.2, 0.08, -0.6, 0, 7); g.fill(); dots(g, '#fbf6ff', 0.035, [0.7, -0.5, 0.58, -0.3]); dots(g, '#fbf6ff', 0.022, [0.8, -0.36, 0.72, -0.2]); }
      else { dots(g, '#f0a13c', 0.085, [0.45, 0.44]); dots(g, '#1c1030', 0.055, [0.45, 0.44]); dots(g, '#cfe6ff', 0.018, [0.47, 0.42]); }
    },
  },
  orange: { // small copper: short stubby wings, orange with brown margin and dark spots, brown hindwing with an orange band
    fore: [0.04, -0.1, 0.2, -0.5, 0.55, -0.72, 0.88, -0.6, 0.9, -0.38, 0.78, -0.12, 0.52, 0.0, 0.35, 0.04, 0.15, 0.03, 0.04, 0.0],
    hind: [0.04, -0.02, 0.3, -0.04, 0.56, 0.04, 0.6, 0.28, 0.62, 0.48, 0.46, 0.6, 0.3, 0.56, 0.16, 0.5, 0.06, 0.3, 0.04, -0.02],
    glow: '#ffc56a', base: '#f07a12', hindGlow: '#8a5230', hindBase: '#5a341f', edge: '#3a2114', edgeW: 0.07,
    deco: (g, f) => {
      if (f) dots(g, '#2a1a12', 0.04, [0.34, -0.3, 0.5, -0.24, 0.52, -0.46, 0.68, -0.4, 0.36, -0.5]);
      else { g.strokeStyle = '#f58a1e'; g.lineWidth = 0.09; g.beginPath(); g.moveTo(0.56, 0.22); g.quadraticCurveTo(0.52, 0.46, 0.24, 0.48); g.stroke(); dots(g, '#2a1a12', 0.022, [0.5, 0.34, 0.42, 0.44, 0.3, 0.47]); }
    },
  },
};
const trace = (g: CanvasRenderingContext2D, p: number[]) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 6) g.bezierCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]); g.closePath(); };
/** right pair of wings, in wing units (caller sets the transform) */
function drawWings(g: CanvasRenderingContext2D, sp: Spec, shadow = false) {
  for (const fore of [false, true]) {
    const path = fore ? sp.fore : sp.hind, gr = g.createRadialGradient(0.08, 0, 0.05, 0.08, 0, 1.0);
    gr.addColorStop(0, (!fore && sp.hindGlow) || sp.glow); gr.addColorStop(0.75, (!fore && sp.hindBase) || sp.base);
    g.save(); if (shadow) { g.shadowColor = 'rgba(60,45,20,.38)'; g.shadowBlur = 12; g.shadowOffsetX = 5; g.shadowOffsetY = 8; }
    trace(g, path); g.fillStyle = gr; g.fill(); g.restore();
    g.save(); trace(g, path); g.clip();
    g.strokeStyle = 'rgba(10,10,20,.3)'; g.lineWidth = 0.011; g.beginPath();
    for (let i = 0; i < 7; i++) { const a = fore ? -1.4 + i * 0.2 : 0.1 + i * 0.2; g.moveTo(0.05, fore ? -0.05 : 0.02); g.lineTo(Math.cos(a) * 1.4, Math.sin(a) * 1.4); } g.stroke();
    g.strokeStyle = sp.edge; g.lineWidth = sp.edgeW * 2; g.lineJoin = 'round'; trace(g, path); g.stroke();
    sp.deco(g, fore); g.restore();
  }
}
function drawBody(g: CanvasRenderingContext2D) {
  g.fillStyle = '#1b1510'; g.strokeStyle = '#1b1510'; g.lineWidth = 0.014; g.lineCap = 'round';
  g.beginPath(); g.ellipse(0, 0.2, 0.034, 0.2, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, -0.06, 0.048, 0.13, 0, 0, 7); g.fill(); g.beginPath(); g.arc(0, -0.21, 0.045, 0, 7); g.fill();
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.02, -0.24); g.quadraticCurveTo(s * 0.06, -0.46, s * 0.2, -0.54); g.stroke(); g.beginPath(); g.arc(s * 0.2, -0.54, 0.018, 0, 7); g.fill(); }
}
/** art for one of the three wall frames (0.46 x 0.36 m): cream mount, recessed panel, one pinned butterfly that sits fully inside the panel */
export function framedButterfly(kind: 'blue' | 'yellow' | 'purple') {
  const sp = SPECS[kind], S = kind === 'yellow' ? 136 : kind === 'blue' ? 152 : 158, mid = kind === 'yellow' ? 0.02 : kind === 'blue' ? -0.05 : -0.03;
  return canvasTex(512, 400, (g) => {
    g.fillStyle = '#fbf9f4'; g.fillRect(0, 0, 512, 400);
    const pan = g.createLinearGradient(0, 40, 0, 360); pan.addColorStop(0, '#f1ecdf'); pan.addColorStop(1, '#f7f3e9'); g.fillStyle = pan; g.fillRect(52, 40, 408, 320);
    g.fillStyle = 'rgba(70,55,30,.16)'; g.fillRect(52, 40, 408, 5); g.fillRect(52, 40, 4, 320); // bevel shadow of the mount
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(52, 357, 408, 3); g.fillRect(457, 40, 3, 320);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,100,60,${Math.random() * 0.035})`; g.fillRect(52 + Math.random() * 408, 40 + Math.random() * 320, 2, 2); }
    for (const s of [1, -1]) { g.save(); g.translate(256, 196 - mid * S); g.scale(s * S, S); drawWings(g, sp, true); g.restore(); }
    g.save(); g.translate(256, 196 - mid * S); g.scale(S, S); drawBody(g); g.fillStyle = '#d8d8dc'; g.beginPath(); g.arc(0, -0.06, 0.02, 0, 7); g.fill(); g.restore();
    g.fillStyle = 'rgba(60,50,40,.45)'; g.fillRect(226, 338, 60, 2); g.fillRect(238, 344, 36, 2); // tiny specimen label
  });
}
const WU = 122, WPX = 128; // live wing texture: pixels per wing unit, canvas width
function wingTexture(kind: keyof typeof SPECS) {
  const t = canvasTex(WPX, 256, (g) => { g.translate(2, 128); g.scale(WU, WU); drawWings(g, SPECS[kind]); });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
/** one live butterfly: drifts on a slow closed loop inside the box centre ± amp, wings flap about the body */
function Flutter({ kind, span, c, amp, speed, flap, ph }: { kind: keyof typeof SPECS; span: number; c: V3; amp: V3; speed: number; flap: number; ph: number }) {
  const g = useRef<THREE.Group>(null), wl = useRef<THREE.Group>(null), wr = useRef<THREE.Group>(null), prev = useRef(new THREE.Vector3(...c));
  const u = span / 2, { geo, m } = useMemo(() => {
    const geo = new THREE.PlaneGeometry((WPX / WU) * u, (256 / WU) * u); geo.rotateX(-Math.PI / 2); geo.translate((WPX / 2 - 2) / WU * u, 0, 0);
    return { geo, m: new THREE.MeshStandardMaterial({ map: wingTexture(kind), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.55 }) };
  }, [kind, u]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed + ph, o = g.current; if (!o) return;
    const x = c[0] + Math.sin(t) * amp[0] * 0.75 + Math.sin(t * 2.3 + 1) * amp[0] * 0.25, z = c[2] + Math.sin(t * 1.37 + 2) * amp[2] * 0.8 + Math.cos(t * 3.1) * amp[2] * 0.2;
    const fl = Math.sin(clock.elapsedTime * flap + ph), y = c[1] + Math.sin(t * 0.83 + 4) * amp[1] * 0.8 + fl * 0.012;
    const dx = x - prev.current.x, dz = z - prev.current.z; prev.current.set(x, y, z); o.position.set(x, y, z);
    if (dx * dx + dz * dz > 1e-10) { const want = Math.atan2(-dx, -dz); o.rotation.y += Math.atan2(Math.sin(want - o.rotation.y), Math.cos(want - o.rotation.y)) * 0.12; }
    const a = 0.35 + fl * 0.8; if (wr.current) wr.current.rotation.z = a; if (wl.current) wl.current.rotation.z = -a;
  });
  return (
    <group ref={g} position={c}>
      <group rotation={[0.25, 0, 0]}>
        <group ref={wr}><mesh geometry={geo} material={m} /></group>
        <group ref={wl} scale={[-1, 1, 1]}><mesh geometry={geo} material={m} /></group>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.06 * u]} material={mat('#1b1510', 0.7)}><capsuleGeometry args={[0.04 * u, 0.5 * u, 2, 6]} /></mesh>
      </group>
    </group>
  );
}

export default function Details() {
  return (
    <group>
      {/* live butterflies: high above head height near the north glass / close to the east glass */}
      <Flutter kind="purple" span={0.28} c={[2.4, 2.35, -5.1]} amp={[1.3, 0.22, 0.42]} speed={0.16} flap={13} ph={0} />
      <Flutter kind="orange" span={0.17} c={[3.9, 2.22, -2.6]} amp={[0.33, 0.2, 1.2]} speed={0.2} flap={18} ph={2.1} />
    </group>
  );
}
export { Details };
