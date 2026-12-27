import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import Office from './Office';
import Garden from './Garden';
import People, { SeatPrompt } from './People';
import { skyTexture } from './tex';
import Painter, { LEVELS } from './Painter';
import { software } from '../perf';

const everywhere = (l: THREE.Light | null) => { l?.layers.enableAll(); };
export default function Scene() {
  return (
    <>
      <Canvas dpr={LEVELS[0]} frameloop={software ? 'never' : 'always'} camera={{ fov: 66, near: 0.05, far: 300, position: [1.0, 1.83, 6.95] }}
        gl={{ antialias: !software, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
        onCreated={({ gl, scene }) => {
          gl.setClearColor('#cfe6f5', 1); // the room and the garden picture cover every direction, so a painted sky would be work nobody sees
          if (software) return; // nothing reflects there
          const sky = skyTexture(), pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromEquirectangular(sky).texture; scene.environmentIntensity = 0.6; pm.dispose();
        }}>
        <hemisphereLight ref={everywhere} args={['#eaf2ff', '#e8cfa6', software ? 1.7 : 0.62]} />
        {/* no shadow map: the room's light is baked, so nothing would receive it */}
        <directionalLight ref={everywhere} position={[11, 7, -7.5]} intensity={2.3} color="#ffe9c4" />
        <Suspense fallback={null}><Office /></Suspense><Garden /><People /><Painter />
      </Canvas>
      <SeatPrompt />
    </>
  );
}
