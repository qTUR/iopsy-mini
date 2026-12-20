import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Instanced, mat, type Inst } from './parts';
import { lawnTexture, stoneTexture, rnd, rr } from './tex';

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
  const lawn = useMemo(() => lawnTexture([60, 60]), []), stone = useMemo(() => { const t = stoneTexture(); t.repeat.set(10, 3); return t; }, []), stone2 = useMemo(() => { const t = stoneTexture(); t.repeat.set(3, 12); return t; }, []);
  const d = useMemo(() => {
    const stones: Inst[] = [], flowers: Inst[] = [], spikes: Inst[] = [], leaves: Inst[] = [], rocks: Inst[] = [], hedge: Inst[] = [], trunks: Inst[] = [], crowns: Inst[] = [], blossom: Inst[] = [];
    for (let i = 0; i < 14; i++) { const t = i / 13, x = 1.2 + t * 7 - Math.sin(t * 3.0) * 1.0, z = -5.6 - t * 2.6 + Math.sin(t * 2.6) * 0.8; stones.push({ p: [x, GY + 0.02, z], s: [rr(0.42, 0.55), 0.04, rr(0.38, 0.5)], r: [0, rnd() * 3, 0] }); }
    const bed = (x0: number, z0: number, x1: number, z1: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const x = rr(x0, x1), z = rr(z0, z1), k = rnd();
        leaves.push({ p: [x, GY + 0.22, z], s: [rr(0.3, 0.5), rr(0.22, 0.36), rr(0.3, 0.5)], c: rnd() < 0.5 ? '#3f8a2e' : '#5aa63a' });
        if (k < 0.3) flowers.push({ p: [x, GY + rr(0.4, 0.62), z], s: [rr(0.13, 0.2), rr(0.1, 0.16), rr(0.13, 0.2)], c: rnd() < 0.7 ? '#d63a9e' : '#f08ac0' });
        else if (k < 0.5) flowers.push({ p: [x, GY + rr(0.35, 0.65), z], s: [0.08, 0.08, 0.08], c: '#f4d52b' });
        else if (k < 0.75) spikes.push({ p: [x, GY + rr(0.4, 0.65), z], s: [0.05, rr(0.3, 0.5), 0.05], c: rnd() < 0.5 ? '#8a6bd0' : '#a283e0' });
        else flowers.push({ p: [x, GY + rr(0.4, 0.7), z], s: [0.15, 0.12, 0.15], c: '#f7f5ef' });
      }
    };
    bed(-1, -8.6, 12, -7.8, 200); bed(9.4, -8, 10.6, 3, 120); bed(-5, -6.2, 0.2, -5.4, 60); bed(3.8, 3.5, 4.6, 3.9, 0);
    for (let i = 0; i < 5; i++) rocks.push({ p: [i === 0 ? 3.0 : rr(-2, 9), GY + 0.12, i === 0 ? -7.1 : rr(-8, -6)], s: i === 0 ? [0.8, 0.5, 0.6] : [rr(0.2, 0.4), rr(0.15, 0.25), rr(0.2, 0.35)], r: [0, rnd() * 3, 0], c: i === 0 ? '#b3a58f' : '#a9a79f' });
    const hedgeRow = (ax: number, az: number, bx: number, bz: number, n: number) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); const y = 0.8 + rr(-0.1, 0.15); hedge.push({ p: [ax + (bx - ax) * t + rr(-0.15, 0.15), GY + y * 0.8, az + (bz - az) * t + rr(-0.15, 0.15)], s: [rr(0.75, 1.0), y, rr(0.75, 1.0)], c: rnd() < 0.5 ? '#3d7a2c' : '#4f9137' }); } };
    hedgeRow(-8, -9.6, 16, -9.6, 40); hedgeRow(12, -9.6, 12, 8, 30);
    const tree = (x: number, z: number, h: number, w: number, pink = false) => {
      trunks.push({ p: [x, GY + h * 0.35, z], s: [w * 0.12, h * 0.7, w * 0.12], r: [rr(-0.04, 0.04), 0, rr(-0.04, 0.04)] });
      for (let k = 0; k < 6; k++) { const a = rnd() * 6.28, rd = rnd() * w * 0.45, s = w * rr(0.45, 0.65); const pos: [number, number, number] = [x + Math.cos(a) * rd, GY + h * 0.7 + rr(-0.1, 0.35) * h * 0.4 + k * h * 0.03, z + Math.sin(a) * rd]; (pink ? blossom : crowns).push({ p: pos, s: [s, s * 0.85, s], c: pink ? (rnd() < 0.5 ? '#f3b5c6' : '#f7cdd8') : ['#3b7a2d', '#4c8f35', '#2f6a29', '#5ca03c'][(rnd() * 4) | 0] }); }
    };
    tree(6.4, -7.0, 3.2, 2.2, true); tree(16, -5.5, 3.6, 2.6); tree(-9, -12, 3.4, 2.6); tree(22, -14, 4, 3);
    return { stones, flowers, spikes, leaves, rocks, hedge, trunks, crowns, blossom };
  }, []);
  const unit = useMemo(() => new THREE.SphereGeometry(1, 10, 8), []), cone = useMemo(() => new THREE.ConeGeometry(1, 1, 6), []), stoneGeo = useMemo(() => new THREE.CylinderGeometry(0.5, 0.5, 1, 12), []);
  const blob = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []), trunkGeo = useMemo(() => new THREE.CylinderGeometry(0.7, 1, 1, 6), []);
  const rock = useMemo(() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 1 + Math.sin(v.x * 3.1 + v.y * 2) * 0.12 + Math.sin(v.z * 4.3) * 0.1; p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); return g; }, []);
  const lush = useMemo(() => mat('#ffffff', 0.95, 0, { emissive: '#1f3d14', emissiveIntensity: 0.55 }), []);
  const planter = useMemo(() => mat('#8a6a4a', 0.8), []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[6, GY, -6]} receiveShadow><planeGeometry args={[300, 300]} /><meshStandardMaterial map={lawn} roughness={1} color="#d8e8b8" /></mesh>
      {/* stone terrace right outside the windows (north strip and east strip) */}
      <mesh position={[4.0, -0.07, -4.3]} receiveShadow><boxGeometry args={[9.6, 0.14, 2.6]} /><meshStandardMaterial map={stone} roughness={0.9} color="#d8d2c6" /></mesh>
      <mesh position={[4.9, -0.07, -0.4]} receiveShadow><boxGeometry args={[2.8, 0.14, 6.2]} /><meshStandardMaterial map={stone2} roughness={0.9} color="#d8d2c6" /></mesh>
      {[[1.0, -5.3], [7.4, -5.3], [5.5, 2.3]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.2, 0]} castShadow receiveShadow material={planter}><boxGeometry args={[0.9, 0.4, 0.5]} /></mesh>
          {[-0.3, 0, 0.3].map((o, j) => <mesh key={j} position={[o, 0.55, 0]} scale={[0.3, 0.26 + j % 2 * 0.07, 0.3]} material={mat(j % 2 ? '#4f9a3a' : '#3d8a30', 0.9)}><sphereGeometry args={[1, 10, 8]} /></mesh>)}
          {[-0.25, 0.1, 0.32].map((o, j) => <mesh key={'f' + j} position={[o, 0.8 + j * 0.02, 0.05]} scale={0.07} material={mat(['#f5f0e8', '#f08ac0', '#f4d52b'][j], 0.6)}><sphereGeometry args={[1, 8, 6]} /></mesh>)}
        </group>
      ))}
      <Instanced geo={stoneGeo} material={mat('#cfcac0', 0.9)} items={d.stones} receive />
      <Instanced geo={rock} material={mat('#ffffff', 0.95)} items={d.rocks} cast receive />
      <Instanced geo={unit} material={lush} items={d.leaves} />
      <Instanced geo={unit} material={mat('#ffffff', 0.7)} items={d.flowers} />
      <Instanced geo={cone} material={mat('#ffffff', 0.7)} items={d.spikes} />
      <Instanced geo={unit} material={lush} items={d.hedge} />
      <Instanced geo={trunkGeo} material={mat('#6b4c34', 0.95)} items={d.trunks} />
      <Instanced geo={blob} material={lush} items={d.crowns} />
      <Instanced geo={blob} material={mat('#ffffff', 0.8, 0, { emissive: '#7a3a4a', emissiveIntensity: 0.25 })} items={d.blossom} />
      {[['#3fa4e0', '#16324f'], ['#f1bf2b', '#3a2a10'], ['#ffffff', '#555'], ['#f08a3c', '#3a2a10']].map(([c, c2], i) => <Butterfly key={i} c={c} c2={c2} o={i * 0.7} />)}
    </group>
  );
}
