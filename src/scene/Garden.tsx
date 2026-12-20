import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Instanced, mat, type Inst } from './parts';
import { lawnTexture, gravelTexture, stoneTexture, fenceTexture, rnd, rr } from './tex';

const GY = -0.14; // garden ground level (just below the floor)
function Butterfly({ c, c2, o }: { c: string; c2: string; o: number }) {
  const g = useRef<THREE.Group>(null), l = useRef<THREE.Mesh>(null), r = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + o * 9, f = Math.sin(t * 14) * 0.9;
    if (l.current) l.current.rotation.z = f; if (r.current) r.current.rotation.z = -f;
    if (g.current) { g.current.position.set(3 + Math.sin(t * 0.35 + o) * 2.4, 0.9 + Math.sin(t * 0.8 + o * 3) * 0.35 + o * 0.5, -5 + Math.cos(t * 0.3 + o) * 1.8 - o * 2); g.current.rotation.y = t * 0.35 + o + Math.PI / 2; }
  });
  const wing = useMemo(() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.04, 0.12, 0.2, 0.12, 0.17, 0.02); s.bezierCurveTo(0.2, -0.1, 0.06, -0.12, 0, 0); return new THREE.ShapeGeometry(s); }, []);
  const m1 = useMemo(() => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), [c]);
  return (
    <group ref={g} scale={0.9}>
      <mesh ref={l} geometry={wing} material={m1} rotation={[-Math.PI / 2, 0, 0]} />
      <mesh ref={r} geometry={wing} material={m1} rotation={[-Math.PI / 2, 0, 0]} scale={[-1, 1, 1]} />
      <mesh position={[0, 0, 0]}><sphereGeometry args={[0.012, 6, 5]} /><meshBasicMaterial color={c2} /></mesh>
    </group>
  );
}

export default function Garden() {
  const lawn = useMemo(() => lawnTexture([9, 9]), []), gravel = useMemo(() => gravelTexture([6, 6]), []);
  const stone = useMemo(() => stoneTexture(), []), fence = useMemo(() => fenceTexture(), []);
  const d = useMemo(() => {
    const stones: Inst[] = [], flowers: Inst[] = [], spikes: Inst[] = [], leaves: Inst[] = [], rocks: Inst[] = [], pickets: Inst[] = [];
    // stepping stones along a curved path crossing the view
    for (let i = 0; i < 16; i++) { const t = i / 15, x = 0.5 + t * 8 - Math.sin(t * 3.0) * 1.2, z = -9.4 + t * 5.6 + Math.sin(t * 2.6) * 1.6; stones.push({ p: [x, GY + 0.02, z], s: [rr(0.42, 0.55), 0.04, rr(0.38, 0.5)], r: [0, rnd() * 3, 0] }); }
    const bed = (x0: number, z0: number, x1: number, z1: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const x = rr(x0, x1), z = rr(z0, z1), k = rnd();
        leaves.push({ p: [x, GY + 0.25, z], s: [rr(0.35, 0.6), rr(0.25, 0.45), rr(0.35, 0.6)], c: rnd() < 0.5 ? '#3f8a2e' : '#5aa63a' });
        if (k < 0.34) flowers.push({ p: [x, GY + rr(0.5, 0.75), z], s: [rr(0.16, 0.24), rr(0.12, 0.2), rr(0.16, 0.24)], c: rnd() < 0.7 ? '#d63a9e' : '#e86bb8' });
        else if (k < 0.58) flowers.push({ p: [x, GY + rr(0.4, 0.8), z], s: [0.09, 0.09, 0.09], c: '#f4d52b' });
        else if (k < 0.8) spikes.push({ p: [x, GY + rr(0.5, 0.8), z], s: [0.05, rr(0.35, 0.55), 0.05], c: rnd() < 0.5 ? '#8a6bd0' : '#a283e0' });
        else flowers.push({ p: [x, GY + rr(0.5, 0.9), z], s: [0.17, 0.14, 0.17], c: '#f7f5ef' });
      }
    };
    bed(-1, -11.2, 12, -9.6, 280); bed(9.6, -11, 11.2, 1, 160); bed(-6, -10, 0, -9, 70); bed(4.5, -8.6, 6.3, -7.6, 36);
    for (let i = 0; i < 6; i++) rocks.push({ p: [i === 0 ? 4.1 : rr(-2, 9), GY + 0.15, i === 0 ? -8.8 : rr(-9, -6)], s: i === 0 ? [0.95, 0.6, 0.7] : [rr(0.2, 0.4), rr(0.15, 0.25), rr(0.2, 0.35)], r: [0, rnd() * 3, 0], c: i === 0 ? '#b3a58f' : '#a9a79f' });
    return { stones, flowers, spikes, leaves, rocks, pickets };
  }, []);
  const unit = useMemo(() => new THREE.SphereGeometry(1, 10, 8), []), cone = useMemo(() => new THREE.ConeGeometry(1, 1, 6), []), stoneGeo = useMemo(() => new THREE.CylinderGeometry(0.5, 0.5, 1, 12), []);
  const rock = useMemo(() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 1 + Math.sin(v.x * 3.1 + v.y * 2) * 0.12 + Math.sin(v.z * 4.3) * 0.1; p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); return g; }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[6, GY, -6]} receiveShadow><planeGeometry args={[40, 40]} /><meshStandardMaterial map={lawn} roughness={1} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[3.2, GY + 0.004, -6.4]} receiveShadow><circleGeometry args={[4.6, 40]} /><meshStandardMaterial map={gravel} roughness={1} color="#d4d0c7" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.4, GY + 0.008, -6.4]} scale={[1, 0.75, 1]} receiveShadow><circleGeometry args={[2.7, 40]} /><meshStandardMaterial map={lawn} roughness={1} /></mesh>
      <Instanced geo={stoneGeo} material={new THREE.MeshStandardMaterial({ map: stone, roughness: 0.9 })} items={d.stones} receive />
      <Instanced geo={rock} material={mat('#ffffff', 0.95)} items={d.rocks} cast receive />
      <Instanced geo={unit} material={mat('#ffffff', 0.9)} items={d.leaves} />
      <Instanced geo={unit} material={mat('#ffffff', 0.7)} items={d.flowers} />
      <Instanced geo={cone} material={mat('#ffffff', 0.7)} items={d.spikes} />
      {/* wooden fence on the two far sides, lit warm */}
      <mesh position={[6, 1.3, -12]}><planeGeometry args={[40, 3.2]} /><meshStandardMaterial map={fence} roughness={0.85} emissive="#6b4a22" emissiveIntensity={0.25} /></mesh>
      <mesh position={[12.2, 1.3, -4]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[40, 3.2]} /><meshStandardMaterial map={fence} roughness={0.85} emissive="#6b4a22" emissiveIntensity={0.25} /></mesh>
      {/* tall green backdrop behind the fence */}
      {[[-3, -12.6], [-0.5, -12.8], [2, -12.5], [4.5, -12.7], [7, -12.6], [9.5, -12.5], [12, -12.7], [13.2, -9.5], [13.4, -7], [13.3, -4.5], [13.4, -2]].map(([x, z], i) => <mesh key={i} position={[x, 3.3, z]} scale={[1.7, 1.5, 1.5]} material={mat(i % 2 ? '#5f9a3a' : '#487c2e', 1)}><sphereGeometry args={[1, 12, 10]} /></mesh>)}
      {[['#3fa4e0', '#16324f'], ['#f1bf2b', '#3a2a10'], ['#ffffff', '#555'], ['#f08a3c', '#3a2a10'], ['#b79cf0', '#2a1d45'], ['#6fc3ee', '#16324f']].map(([c, c2], i) => <Butterfly key={i} c={c} c2={c2} o={i * 0.7} />)}
    </group>
  );
}
