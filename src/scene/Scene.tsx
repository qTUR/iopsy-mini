import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import Office from './Office';
import Garden from './Garden';
import People, { SeatPrompt } from './People';
import { skyTexture } from './tex';
import { isTouchDevice } from '../config';

const lowEnd = typeof window !== 'undefined' && isTouchDevice();
export default function Scene() {
  return (
    <>
      <Canvas shadows="soft" dpr={[1, lowEnd ? 1.5 : 1.75]} camera={{ fov: 66, near: 0.05, far: 300, position: [1.0, 1.83, 6.95] }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
        onCreated={({ gl, scene }) => {
          const sky = skyTexture(), pm = new THREE.PMREMGenerator(gl);
          scene.background = sky; scene.environment = pm.fromEquirectangular(sky).texture; scene.environmentIntensity = 0.6; pm.dispose();
          scene.fog = new THREE.Fog('#e4ebd2', 60, 160);
        }}>
        <hemisphereLight args={['#eaf2ff', '#e8cfa6', 0.62]} />
        <directionalLight castShadow position={[11, 7, -7.5]} intensity={2.3} color="#ffe9c4" shadow-mapSize={lowEnd ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03}
          shadow-camera-left={-9.5} shadow-camera-right={9.5} shadow-camera-top={9.5} shadow-camera-bottom={-9.5} shadow-camera-near={0.5} shadow-camera-far={40} />
        <Suspense fallback={null}><Office /></Suspense><Garden /><People />
      </Canvas>
      <SeatPrompt />
    </>
  );
}
