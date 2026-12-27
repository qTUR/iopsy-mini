import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { isTouchDevice } from '../config';
import { governor, levels, software } from '../perf';

/** Draws the frame. A strong device simply draws everything every time.
 *  A weak one (no graphics card, or frames turned out slow) is spared: the room and the garden never change, so while the camera rests they are painted once, at full sharpness,
 *  and each frame only copies that painting and draws the people over it. While the camera moves everything is drawn, smaller and with fewer triangles. */
export const STILL = 1, STILL_CLEAR = 2; // layers of everything that never moves; the second is see-through glass
export const markStill = (o: THREE.Object3D | null) => { o?.traverse((c) => c.layers.set(STILL)); };
/** Something in the still part arrived or changed. */
let paintAgain = 0; export const restage = () => { paintAgain = performance.now() + 700; };

const swaps: { geo: THREE.BufferGeometry; full: THREE.BufferAttribute; short: THREE.BufferAttribute }[] = [];
/** Registers a shorter triangle list for a still mesh, used only while the camera moves on a weak device. */
export const addShort = (geo: THREE.BufferGeometry, short: THREE.BufferAttribute) => { if (!swaps.some((s) => s.geo === geo)) swaps.push({ geo, full: geo.index!, short }); };

const phone = typeof window !== 'undefined' && isTouchDevice();
export const LEVELS = levels(Math.max(1, Math.min(typeof window !== 'undefined' ? devicePixelRatio : 1, software ? 1 : phone ? 1.5 : 1.75)));

/** Hides the parts of moving things that stand behind the painted room, which is no longer in the depth buffer. */
const cover = { uRoomDepth: { value: null as THREE.Texture | null }, uRoomOn: { value: 0 } }, covered = new WeakSet<THREE.Material>();
function coverable(m: THREE.Material) {
  if (covered.has(m) || !m.depthTest) return; covered.add(m); const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); Object.assign(s.uniforms, cover);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform highp sampler2D uRoomDepth;uniform float uRoomOn;\nvoid main() {\nif(uRoomOn>.5&&gl_FragCoord.z>texelFetch(uRoomDepth,ivec2(gl_FragCoord.xy),0).r)discard;'); };
  m.customProgramCacheKey = () => key + 'covered'; m.needsUpdate = true;
}

class Weak {
  private at = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; private calm = 0; private painted = 0; private size = new THREE.Vector2(); private short = false; private full = 1; private seen = 0;
  private depth = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  private wall = document.createElement('canvas'); private ink = this.wall.getContext('2d', { alpha: false })!;
  /** true while the last frame was the cheap kind */
  resting = false;
  constructor(private gl: THREE.WebGLRenderer) {
    this.full = gl.getPixelRatio(); const c = gl.domElement; this.wall.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;visibility:hidden';
    c.parentElement!.insertBefore(this.wall, c); c.style.position = 'relative'; cover.uRoomDepth.value = this.depth.depthTexture;
  }
  private detail(short: boolean) { if (short === this.short && swaps.length === this.seen) return; this.short = short; this.seen = swaps.length; for (const s of swaps) s.geo.setIndex(short ? s.short : s.full); }
  private scale(r: number) { if (this.gl.getPixelRatio() !== r) this.gl.setPixelRatio(r); }
  /** the still part once: its colours onto the canvas behind, its depth into a texture */
  private paint(scene: THREE.Scene, cam: THREE.Camera) {
    const { gl, wall, depth } = this, { x: W, y: H } = gl.getDrawingBufferSize(this.size);
    this.detail(false); if (wall.width !== W || wall.height !== H) { wall.width = W; wall.height = H; } if (depth.width !== W || depth.height !== H) depth.setSize(W, H);
    gl.setClearAlpha(1); cam.layers.set(STILL); cam.layers.enable(STILL_CLEAR); gl.render(scene, cam); this.ink.drawImage(gl.domElement, 0, 0);
    scene.overrideMaterial = this.plain; cam.layers.set(STILL); gl.setRenderTarget(depth); gl.render(scene, cam); gl.setRenderTarget(null); scene.overrideMaterial = null;
  }
  draw(scene: THREE.Scene, cam: THREE.Camera, ratio: number) {
    const { gl, at } = this, now = performance.now();
    if (at.p.distanceToSquared(cam.position) > 4e-6 || 1 - Math.abs(at.q.dot(cam.quaternion)) > 1e-7) { at.p.copy(cam.position); at.q.copy(cam.quaternion); this.calm = 0; this.painted = 0; } else this.calm++;
    if (this.painted && ((paintAgain && now > paintAgain) || now - this.painted > 60_000 || this.depth.width !== gl.domElement.width || this.depth.height !== gl.domElement.height)) this.painted = 0; // new picture, new window size, or the wall clock moved on
    if (this.calm >= 3 && !this.painted) {
      this.scale(this.full); this.paint(scene, cam); at.p.copy(cam.position); at.q.copy(cam.quaternion); this.painted = now; if (now > paintAgain) paintAgain = 0;
    }
    const rest = !!this.painted; if (rest !== this.resting) { this.resting = rest; this.wall.style.visibility = rest ? 'visible' : 'hidden'; }
    cover.uRoomOn.value = rest ? 1 : 0;
    if (rest) scene.traverseVisible((o) => { const m = (o as THREE.Mesh).material; if (m && o.layers.isEnabled(0)) (Array.isArray(m) ? m : [m]).forEach(coverable); }); // also whoever has just walked in
    if (rest) { gl.setClearAlpha(0); cam.layers.set(0); } else { this.scale(this.full * ratio); this.detail(true); gl.setClearAlpha(1); cam.layers.enableAll(); }
    gl.render(scene, cam);
  }
}

export default function Painter() {
  const get = useThree((s) => s.get), gl = useThree((s) => s.gl), advance = useThree((s) => s.advance);
  const st = useMemo(() => ({ weak: software ? new Weak(gl) : null, level: software ? Math.max(0, LEVELS.indexOf(0.65)) : 0, last: 0, judge: software ? governor(50, 36.5) : governor(37, 18, 11) }), [gl]);
  useFrame(({ scene, camera }) => {
    const n = performance.now(), ms = n - st.last, step = st.last && !st.weak?.resting ? st.judge.step(ms) : 0; st.last = n;
    if (step < 0 && !st.weak) st.weak = new Weak(gl); // first remedy: stop redrawing what doesn't change
    else if (step) st.level = Math.max(0, Math.min(LEVELS.length - 1, st.level - step));
    if (st.weak) st.weak.draw(scene, camera, LEVELS[st.level] / LEVELS[0]); else { camera.layers.enableAll(); gl.render(scene, camera); }
  }, 1);
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>; w.__three = get; w.__paint = st;
    const f = () => { st.last = 0; st.judge.reset(); }; document.addEventListener('visibilitychange', f); THREE.DefaultLoadingManager.onLoad = restage; return () => document.removeEventListener('visibilitychange', f);
  }, [get, st]);
  useEffect(() => { // at most 30 pictures a second in software, to leave the processor for voice and camera
    if (!software) return; const t0 = performance.now(); let id = 0, drawn = 0;
    const f = (t: number) => { id = requestAnimationFrame(f); if (t - drawn < 30) return; drawn = t; advance(Math.max(0.001, (t - t0) / 1000)); };
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
  }, [advance]);
  return null;
}
