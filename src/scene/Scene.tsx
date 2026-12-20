import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import Office from './Office';
import Garden from './Garden';
import People from './People';

export default function Scene() {
  return (
    <Canvas shadows="soft" dpr={[1, 1.75]} camera={{ fov: 62, near: 0.05, far: 80, position: [-2.6, 1.8, 4.5] }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.92 }}
      onCreated={({ gl, scene }) => {
        const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4;
        scene.background = new THREE.Color('#d9ecff'); scene.fog = new THREE.Fog('#dfeeff', 26, 70);
      }}>
      <hemisphereLight args={['#dfeaff', '#c9aa80', 0.5]} />
      <directionalLight castShadow position={[9, 6, -3.5]} intensity={2.7} color="#fff0d0" shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-camera-near={0.5} shadow-camera-far={30} />
      <Office /><Garden /><People />
    </Canvas>
  );
}
