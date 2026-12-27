import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { buildGlbAvatar } from '../glbAvatar';
import { live, useGame, type Person } from '../store';
import { myPos, seatTaken, sendMove } from '../net';
import { touch, isTouchDevice } from '../config';
import { software } from '../perf';
import { OBSTACLES, SEATS, ROOM } from './Office';
import { blobTexture } from './tex';

const keys: Record<string, boolean> = {};
if (typeof window !== 'undefined') { addEventListener('keydown', (e) => { if ((e.target as HTMLElement)?.tagName !== 'INPUT') keys[e.code] = true; }); addEventListener('keyup', (e) => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); /* switching windows mid-step must not leave a key held */ }
export const cam = { yaw: 0, pitch: 0.2 };

// ---- sitting: nearest free seat hint + toggle (E key / on-screen button) ----
const seatUI = { hint: -1, seated: -1, subs: new Set<() => void>() };
const setUI = (hint: number, seated: number) => { if (hint !== seatUI.hint || seated !== seatUI.seated) { seatUI.hint = hint; seatUI.seated = seated; seatUI.subs.forEach((f) => f()); } };
const taken = (i: number) => { const me = useGame.getState().myId; for (const [id, l] of live) if (id !== me && l.s === i) return true; return false; };
export function toggleSeat() {
  if (myPos.s >= 0) { const q = SEATS[myPos.s]; myPos.s = -1; myPos.x = q.exit[0]; myPos.z = q.exit[1]; return; }
  if (seatUI.hint >= 0 && !taken(seatUI.hint)) myPos.s = seatUI.hint;
}
seatTaken.f = (s) => { if (myPos.s === s) { toggleSeat(); useGame.getState().notify('Someone just took this seat. · المكان انحجز'); } };
if (typeof window !== 'undefined') addEventListener('keydown', (e) => { if (e.code === 'KeyE' && !e.repeat && (e.target as HTMLElement)?.tagName !== 'INPUT') toggleSeat(); });
export function SeatPrompt() {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump((n) => n + 1); seatUI.subs.add(f); return () => { seatUI.subs.delete(f); }; }, []);
  const sit = seatUI.seated >= 0; if (!sit && seatUI.hint < 0) return null;
  const go = (e: { preventDefault(): void }) => { e.preventDefault(); toggleSeat(); };
  return <button onPointerDown={go} style={{ position: 'fixed', ...(isTouchDevice() ? { right: 18, bottom: 150 } : { left: '50%', bottom: 104, transform: 'translateX(-50%)' }), /* phones: right thumb, clear of the joystick */ zIndex: 20, padding: '12px 22px', borderRadius: 999, border: '1px solid rgba(255,255,255,.35)', background: 'rgba(30,24,20,.78)', color: '#fff', font: '600 16px system-ui,sans-serif', backdropFilter: 'blur(6px)', cursor: 'pointer', touchAction: 'manipulation' }}>
    {sit ? 'Stand · قف' : 'Sit · اجلس'}{!isTouchDevice() && <span style={{ opacity: 0.7, marginLeft: 8 }}>[E]</span>}
  </button>;
}

// soft contact shadow: the room is light-baked, so avatars do not cast real shadows on it
const blob = { m: null as THREE.MeshBasicMaterial | null };
function Blob() {
  blob.m ||= new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, toneMapped: false, opacity: 0.8 });
  return <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1} material={blob.m}><planeGeometry args={[0.95, 0.95]} /></mesh>;
}
function Figure({ g, onMove }: { g: 'f' | 'm'; onMove: { current: { moving: boolean; s: number } } }) {
  const built = useMemo(() => buildGlbAvatar({ g, c: 0 }), [g]);
  useFrame(({ camera }, dt) => { const q = SEATS[onMove.current.s]; if (software) { const e = built.group.matrixWorld.elements; built.setFar(Math.hypot(camera.position.x - e[12], camera.position.z - e[14]) > 4.5); } built.setSit(!!q, q?.y); built.update(Math.min(dt, 0.05), onMove.current.moving, 1); });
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
  const g = useRef<THREE.Group>(null), tg = useRef<THREE.Group>(null), st = useRef({ moving: false, s: -1 }), first = useRef(true);
  useFrame((_, dt) => {
    const t = live.get(p.id), o = g.current; if (!t || !o) return;
    if (first.current) { o.position.set(t.x, 0, t.z); o.rotation.y = t.ry; first.current = false; }
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 10);
    o.position.x += (t.x - o.position.x) * k; o.position.z += (t.z - o.position.z) * k;
    o.rotation.y += Math.atan2(Math.sin(t.ry - o.rotation.y), Math.cos(t.ry - o.rotation.y)) * k; st.current.moving = !!t.mv; st.current.s = t.s;
    if (tg.current) tg.current.position.y += ((t.s >= 0 ? -0.42 : 0) - tg.current.position.y) * k;
  });
  return <group ref={g}><Blob /><Figure g={p.g} onMove={st} /><group ref={tg}><Tag p={p} me={false} /></group></group>;
}
const blocked = (x: number, z: number) => OBSTACLES.some(([a, b, c, d]) => x > a - 0.22 && x < b + 0.22 && z > c - 0.22 && z < d + 0.22);

function Me({ p }: { p: Person }) {
  const g = useRef<THREE.Group>(null), tg = useRef<THREE.Group>(null), st = useRef({ moving: false, s: -1 }), look = useRef(1.2), { camera, gl } = useThree();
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
    let moving = len > 0.08;
    if (myPos.s >= 0) {
      if (len > 0.5) { toggleSeat(); } // walking input stands you up
      else {
        const q = SEATS[myPos.s], k = 1 - Math.exp(-dt * 10);
        myPos.x += (q.x - myPos.x) * k; myPos.z += (q.z - myPos.z) * k; myPos.ry += Math.atan2(Math.sin(q.ry - myPos.ry), Math.cos(q.ry - myPos.ry)) * k; moving = false;
      }
    }
    if (myPos.s < 0 && moving) {
      const sp = (keys.ShiftLeft ? 3.2 : 2.0) * dt, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
      const dx = (ix * c + iz * s) * sp, dz = (-ix * s + iz * c) * sp;
      const nx = Math.max(ROOM.x0 + 0.3, Math.min(ROOM.x1 - 0.3, myPos.x + dx)), nz = Math.max(ROOM.z0 + 0.3, Math.min(ROOM.z1 - 0.3, myPos.z + dz));
      if (!blocked(nx, myPos.z)) myPos.x = nx; if (!blocked(myPos.x, nz)) myPos.z = nz;
      const want = Math.atan2(dx, dz); myPos.ry += Math.atan2(Math.sin(want - myPos.ry), Math.cos(want - myPos.ry)) * Math.min(1, dt * 12);
    }
    st.current.moving = moving && myPos.s < 0; st.current.s = myPos.s;
    let hint = -1;
    if (myPos.s < 0) { let best = 1.25; SEATS.forEach((q, i) => { const d = Math.hypot(q.x - myPos.x, q.z - myPos.z); if (d < best && !taken(i)) { best = d; hint = i; } }); }
    setUI(hint, myPos.s);
    if (tg.current) tg.current.position.y += ((myPos.s >= 0 ? -0.42 : 0) - tg.current.position.y) * (1 - Math.exp(-dt * 8));
    look.current += ((myPos.s >= 0 ? 0.95 : 1.2) - look.current) * (1 - Math.exp(-dt * 6));
    sendMove(moving);
    if (g.current) { g.current.position.set(myPos.x, 0, myPos.z); g.current.rotation.y = myPos.ry; }
    const D = innerWidth < innerHeight ? 4.8 : 3.4, cx = myPos.x + Math.sin(cam.yaw) * D * Math.cos(cam.pitch), cz = myPos.z + Math.cos(cam.yaw) * D * Math.cos(cam.pitch);
    const hall = Math.abs(cx - 1.0) < 0.45 && cz > ROOM.z1 - 0.2; // camera may back out through the doorway so the wooden frame shows
    const px = hall ? cx : Math.max(ROOM.x0 + 0.7, Math.min(ROOM.x1 - 0.25, cx)), pz = Math.max(ROOM.z0 + 0.25, Math.min(hall ? ROOM.z1 + 0.95 : ROOM.z1 - 0.2, cz));
    const cy = 1.15 + Math.sin(cam.pitch) * D;
    camera.position.lerp(new THREE.Vector3(px, Math.min(cy, 2.8), pz), 1 - Math.exp(-dt * 12)); camera.lookAt(myPos.x, look.current, myPos.z);
  });
  return <group ref={g}><Blob /><Figure g={p.g} onMove={st} /><group ref={tg}><Tag p={p} me /></group></group>;
}
export default function People() {
  const players = useGame((s) => s.players), me = useGame((s) => s.myId);
  return <>{Object.values(players).map((p) => (p.id === me ? <Me key={p.id} p={p} /> : <Remote key={p.id} p={p} />))}</>;
}
(window as unknown as { __cam: unknown; __live: unknown }).__live = live; (window as unknown as { __cam: unknown; __my: unknown }).__cam = cam; (window as unknown as { __my: unknown }).__my = myPos;
