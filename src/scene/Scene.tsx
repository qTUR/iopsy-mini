import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import Office from './Office';
import Garden from './Garden';
import People, { SeatPrompt } from './People';
import { skyTexture } from './tex';
import { isTouchDevice } from '../config';
import { governor, levels, software } from '../perf';

const lowEnd = typeof window !== 'undefined' && isTouchDevice();
const LEVELS = levels(Math.max(1, Math.min(typeof window !== 'undefined' ? devicePixelRatio : 1, lowEnd ? 1.5 : 1.75)));
const START = software ? Math.max(0, LEVELS.indexOf(0.65)) : 0;

/** Keeps the picture moving: drops resolution when frames get slow. In software mode it also draws at most 30 times a second, to leave the processor for voice and camera. */
function Pace() {
  const setDpr = useThree((s) => s.setDpr), advance = useThree((s) => s.advance), at = useRef(START), last = useRef(0);
  const judge = useMemo(() => (software ? governor(50, 36.5) : governor(37, 18, 11)), []);
  const get = useThree((s) => s.get); useEffect(() => { (window as unknown as { __three: unknown }).__three = get; }, [get]);
  useFrame(() => {
    const n = performance.now(), step = last.current ? judge.step(n - last.current) : 0; last.current = n;
    const to = Math.max(0, Math.min(LEVELS.length - 1, at.current - step)); if (to !== at.current) { at.current = to; setDpr(LEVELS[to]); }
  });
  useEffect(() => { const f = () => { last.current = 0; judge.reset(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [judge]);
  useEffect(() => {
    if (!software) return; const t0 = performance.now(); let id = 0, drawn = 0;
    const f = (t: number) => { id = requestAnimationFrame(f); if (t - drawn < 30) return; drawn = t; advance(Math.max(0.001, (t - t0) / 1000)); };
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
  }, [advance]);
  return null;
}
export default function Scene() {
  return (
    <>
      <Canvas dpr={LEVELS[START]} frameloop={software ? 'never' : 'always'} camera={{ fov: 66, near: 0.05, far: 300, position: [1.0, 1.83, 6.95] }}
        gl={{ antialias: !software, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
        onCreated={({ gl, scene }) => {
          scene.background = new THREE.Color('#cfe6f5'); // the room and the garden picture cover every direction, so a painted sky would be work nobody sees
          if (software) return; // nothing reflects there
          const sky = skyTexture(), pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromEquirectangular(sky).texture; scene.environmentIntensity = 0.6; pm.dispose();
        }}>
        <hemisphereLight args={['#eaf2ff', '#e8cfa6', software ? 1.7 : 0.62]} />
        {/* no shadow map: the room's light is baked, so nothing would receive it */}
        <directionalLight position={[11, 7, -7.5]} intensity={2.3} color="#ffe9c4" />
        <Suspense fallback={null}><Office /></Suspense><Garden /><People /><Pace />
      </Canvas>
      <SeatPrompt />
    </>
  );
}
