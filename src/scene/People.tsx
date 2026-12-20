import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { buildGlbAvatar } from '../glbAvatar';
import { live, useGame, type Person } from '../store';
import { myPos, sendMove } from '../net';
import { touch } from '../config';
import { OBSTACLES } from './Office';

const keys: Record<string, boolean> = {};
if (typeof window !== 'undefined') { addEventListener('keydown', (e) => { if ((e.target as HTMLElement)?.tagName !== 'INPUT') keys[e.code] = true; }); addEventListener('keyup', (e) => { keys[e.code] = false; }); }
export const cam = { yaw: 0, pitch: 0.22 };

function Figure({ g, onMove }: { g: 'f' | 'm'; onMove: { current: { moving: boolean } } }) {
  const built = useMemo(() => buildGlbAvatar({ g, c: 0 }), [g]);
  useFrame((_, dt) => built.update(Math.min(dt, 0.05), onMove.current.moving, 1));
  return <primitive object={built.group} />;
}
function Tag({ p, me }: { p: Person; me: boolean }) {
  const speaking = useGame((s) => !!s.media.speaking[p.id]), mic = useGame((s) => s.media.micOn[p.id]);
  const tex = useMemo(() => {
    const label = p.name + (me ? ' (you)' : '') + (mic === false ? ' (muted)' : ''), c = document.createElement('canvas'); c.width = 384; c.height = 80;
    const g = c.getContext('2d')!; g.font = 'bold 34px system-ui,sans-serif'; const w = Math.min(372, g.measureText(label).width + 36);
    g.fillStyle = 'rgba(0,0,0,.62)'; g.beginPath(); g.roundRect(192 - w / 2, 12, w, 56, 28); g.fill();
    if (speaking) { g.strokeStyle = '#4ade80'; g.lineWidth = 5; g.stroke(); }
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 192, 41, 340);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, [p.name, me, speaking, mic]);
  useEffect(() => () => tex.dispose(), [tex]);
  return <sprite position={[0, 2.0, 0]} scale={[0.96, 0.2, 1]}><spriteMaterial map={tex} transparent depthTest={false} toneMapped={false} /></sprite>;
}
function Remote({ p }: { p: Person }) {
  const g = useRef<THREE.Group>(null), st = useRef({ moving: false }), first = useRef(true);
  useFrame((_, dt) => {
    const t = live.get(p.id), o = g.current; if (!t || !o) return;
    if (first.current) { o.position.set(t.x, 0, t.z); o.rotation.y = t.ry; first.current = false; }
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 10);
    o.position.x += (t.x - o.position.x) * k; o.position.z += (t.z - o.position.z) * k;
    o.rotation.y += Math.atan2(Math.sin(t.ry - o.rotation.y), Math.cos(t.ry - o.rotation.y)) * k; st.current.moving = !!t.mv;
  });
  return <group ref={g}><Figure g={p.g} onMove={st} /><Tag p={p} me={false} /></group>;
}
const blocked = (x: number, z: number) => OBSTACLES.some(([a, b, c, d]) => x > a - 0.22 && x < b + 0.22 && z > c - 0.22 && z < d + 0.22);

function Me({ p }: { p: Person }) {
  const g = useRef<THREE.Group>(null), st = useRef({ moving: false }), { camera, gl } = useThree();
  useEffect(() => { // drag to look (mouse anywhere on canvas, touch on the right half)
    const el = gl.domElement; let id = -1, lx = 0, ly = 0;
    const down = (e: PointerEvent) => { if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.4) return; id = e.pointerId; lx = e.clientX; ly = e.clientY; };
    const move = (e: PointerEvent) => { if (e.pointerId !== id) return; cam.yaw -= (e.clientX - lx) * 0.006; cam.pitch = Math.max(0.02, Math.min(1.0, cam.pitch + (e.clientY - ly) * 0.004)); lx = e.clientX; ly = e.clientY; };
    const up = (e: PointerEvent) => { if (e.pointerId === id) id = -1; };
    el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  }, [gl]);
  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05);
    let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touch.x, iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + touch.z;
    const len = Math.hypot(ix, iz); if (len > 1) { ix /= len; iz /= len; }
    const moving = len > 0.08; st.current.moving = moving;
    if (moving) {
      const sp = (keys.ShiftLeft ? 3.2 : 2.0) * dt, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
      const dx = (ix * c + iz * s) * sp, dz = (-ix * s + iz * c) * sp;
      const nx = Math.max(-3.25, Math.min(3.25, myPos.x + dx)), nz = Math.max(-2.75, Math.min(2.75, myPos.z + dz));
      if (!blocked(nx, myPos.z)) myPos.x = nx; if (!blocked(myPos.x, nz)) myPos.z = nz;
      const want = Math.atan2(dx, dz); myPos.ry += Math.atan2(Math.sin(want - myPos.ry), Math.cos(want - myPos.ry)) * Math.min(1, dt * 12);
    }
    sendMove(moving);
    if (g.current) { g.current.position.set(myPos.x, 0, myPos.z); g.current.rotation.y = myPos.ry; }
    const D = innerWidth < innerHeight ? 4.8 : 3.3, cx = myPos.x + Math.sin(cam.yaw) * D * Math.cos(cam.pitch), cz = myPos.z + Math.cos(cam.yaw) * D * Math.cos(cam.pitch);
    const px = Math.max(-3.3, Math.min(3.3, cx)), pz = Math.max(-2.8, Math.min(2.85, cz));
    const cy = 1.15 + Math.sin(cam.pitch) * D;
    camera.position.lerp(new THREE.Vector3(px, Math.min(cy, 2.5), pz), 1 - Math.exp(-dt * 12)); camera.lookAt(myPos.x, 1.2, myPos.z);
  });
  return <group ref={g}><Figure g={p.g} onMove={st} /><Tag p={p} me /></group>;
}
export default function People() {
  const players = useGame((s) => s.players), me = useGame((s) => s.myId);
  return <>{Object.values(players).map((p) => (p.id === me ? <Me key={p.id} p={p} /> : <Remote key={p.id} p={p} />))}</>;
}
(window as unknown as { __cam: unknown; __my: unknown }).__cam = cam; (window as unknown as { __my: unknown }).__my = myPos;
