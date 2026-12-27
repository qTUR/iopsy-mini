import * as THREE from 'three';
import { software } from '../perf';
/** Same picture with less work per pixel, for browsers that draw on the processor: textures are read raw and turned into light by a short formula, and so is the final step back to screen colours. */
export function cheap<T extends THREE.MeshBasicMaterial>(m: T): T {
  if (!software) return m;
  for (const t of [m.map, m.lightMap]) if (t) { t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapNearestFilter; t.anisotropy = 1; t.needsUpdate = true; }
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvec3 toLight(vec3 c){return c*(c*(c*0.305306011+0.682171111)+0.012522878);}\nvec3 toScreen(vec3 c){c=clamp(c,0.,1.);vec3 a=sqrt(c),b=sqrt(a),d=sqrt(b);return 0.662002687*a+0.684122060*b-0.323583601*d-0.0225411470*c;}')
      .replace('#include <map_fragment>', '#ifdef USE_MAP\ndiffuseColor.rgb*=toLight(texture2D(map,vMapUv).rgb);\n#endif')
      .replace('vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );', 'vec4 lightMapTexel = vec4(toLight(texture2D(lightMap,vLightMapUv).rgb),1.);')
      .replace('#include <colorspace_fragment>', 'gl_FragColor.rgb=toScreen(gl_FragColor.rgb);');
  };
  m.customProgramCacheKey = () => 'cheap'; return m;
}
