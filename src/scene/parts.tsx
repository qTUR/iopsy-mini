import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export const mat = (color: string, rough = 0.8, metal = 0, extra?: Partial<THREE.MeshStandardMaterialParameters>) => {
  const k = color + rough + metal + (extra ? JSON.stringify(extra) : '');
  let m = matCache.get(k); if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }); matCache.set(k, m); } return m;
};
const geoCache = new Map<string, THREE.BufferGeometry>();
export const rbox = (w: number, h: number, d: number, r = 0.03) => {
  const k = `rb${w},${h},${d},${r}`; let g = geoCache.get(k); if (!g) { g = new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)); geoCache.set(k, g); } return g;
};
export const sbox = (w: number, h: number, d: number) => {
  const k = `b${w},${h},${d}`; let g = geoCache.get(k); if (!g) { g = new THREE.BoxGeometry(w, h, d); geoCache.set(k, g); } return g;
};
type V3 = [number, number, number];
/** rounded box mesh. p = centre position, s = size */
export function Box({ p, s, c, rough = 0.8, metal = 0, r = 0.03, rot, cast = true, receive = true, sharp, m }: { p: V3; s: V3; c?: string; rough?: number; metal?: number; r?: number; rot?: V3; cast?: boolean; receive?: boolean; sharp?: boolean; m?: THREE.Material }) {
  return <mesh position={p} rotation={rot} geometry={sharp ? sbox(...s) : rbox(s[0], s[1], s[2], r)} material={m ?? mat(c!, rough, metal)} castShadow={cast} receiveShadow={receive} />;
}
export function Cyl({ p, r, h, c, rough = 0.8, metal = 0, seg = 20, rot, rt, m, open, cast = true }: { p: V3; r: number; h: number; c?: string; rough?: number; metal?: number; seg?: number; rot?: V3; rt?: number; m?: THREE.Material; open?: boolean; cast?: boolean }) {
  return <mesh position={p} rotation={rot} material={m ?? mat(c!, rough, metal)} castShadow={cast} receiveShadow><cylinderGeometry args={[rt ?? r, r, h, seg, 1, open]} /></mesh>;
}
export function Sph({ p, r, c, rough = 0.8, s, cast = true }: { p: V3; r: number; c: string; rough?: number; s?: V3; cast?: boolean }) {
  return <mesh position={p} scale={s} material={mat(c, rough)} castShadow={cast}><sphereGeometry args={[r, 20, 14]} /></mesh>;
}
export interface Inst { p: V3; s?: V3; r?: V3; c?: string }
/** many copies of one geometry in a single draw call */
export function Instanced({ geo, material, items, cast = false, receive = false }: { geo: THREE.BufferGeometry; material: THREE.Material; items: Inst[]; cast?: boolean; receive?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current!, d = new THREE.Object3D(), col = new THREE.Color();
    items.forEach((it, i) => {
      d.position.set(...it.p); d.rotation.set(...(it.r ?? [0, 0, 0])); d.scale.set(...(it.s ?? [1, 1, 1])); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
      if (it.c) { col.set(it.c); m.setColorAt(i, col); }
    });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[geo, material, items.length]} castShadow={cast} receiveShadow={receive} frustumCulled={false} />;
}
export const useMemoGeo = <T,>(f: () => T) => useMemo(f, []); // eslint-disable-line react-hooks/exhaustive-deps
