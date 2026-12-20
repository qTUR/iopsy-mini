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
      <Canvas shadows="soft" dpr={[1, lowEnd ? 1.5 : 1.75]} camera={{ fov: 62, near: 0.05, far: 300, position: [-2.6, 1.8, 4.5] }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
        onCreated={({ gl, scene }) => {
          const sky = skyTexture(), pm = new THREE.PMREMGenerator(gl);
          scene.background = sky; scene.environment = pm.fromEquirectangular(sky).texture; scene.environmentIntensity = 0.75; pm.dispose();
          scene.fog = new THREE.Fog('#dde9ee', 40, 150);
        }}>
        <hemisphereLight args={['#e6f0ff', '#d9b98c', 0.55]} />
        <directionalLight castShadow position={[9, 6, -3.5]} intensity={3.0} color="#ffe9c4" shadow-mapSize={lowEnd ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03}
          shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-camera-near={0.5} shadow-camera-far={30} />
        <Office /><Garden /><People />
      </Canvas>
      <SeatPrompt />
    </>
  );
}
