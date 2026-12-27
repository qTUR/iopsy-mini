import * as THREE from 'three';
import { software } from '../perf';
// All textures are drawn on canvases at start-up (no image files, tiny download).
let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const rr = (a: number, b: number) => a + (b - a) * rnd();
/** run fn with its own random stream, leaving the shared one untouched */
export const withSeed = <T,>(s: number, fn: () => T): T => { const o = seed; seed = s; try { return fn(); } finally { seed = o; } };
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(...repeat);
  t.anisotropy = software ? 1 : 8; return t;
}
/** light oak planks, staggered joints, grain; also returns a matching bump/roughness map */
export function plankTextures(rep: [number, number]) {
  const N = 12, W = 1536, H = 1536, rh = H / N;
  const plan: { x: number; y: number; w: number; tone: number }[] = [];
  for (let r = 0; r < N; r++) { let x = -rnd() * 700; while (x < W) { const w = rr(900, 1500); plan.push({ x, y: r * rh, w, tone: rr(-1, 1) }); x += w; } }
  const diffuse = canvasTex(W, H, (g) => {
    g.fillStyle = '#e8c597'; g.fillRect(0, 0, W, H);
    for (const p of plan) {
      const l = 76 + p.tone * 3, s = 56 + p.tone * 5;
      g.fillStyle = `hsl(31 ${s}% ${l}%)`; g.fillRect(p.x, p.y, p.w, rh);
      for (let i = 0; i < 38; i++) { const yy = p.y + rnd() * rh; g.strokeStyle = `hsla(28 ${40 + rnd() * 20}% ${52 + rnd() * 16}% / ${0.12 + rnd() * 0.18})`; g.lineWidth = 0.6 + rnd() * 1.6; g.beginPath(); g.moveTo(p.x, yy); g.bezierCurveTo(p.x + p.w * 0.3, yy + rr(-4, 4), p.x + p.w * 0.7, yy + rr(-4, 4), p.x + p.w, yy + rr(-2, 2)); g.stroke(); }
      if (rnd() < 0.18) { const kx = p.x + rr(60, p.w - 60), ky = p.y + rr(18, rh - 18); g.fillStyle = 'rgba(120,76,40,.35)'; g.beginPath(); g.ellipse(kx, ky, rr(5, 9), rr(3, 5), 0, 0, 7); g.fill(); }
    }
    for (const p of plan) { g.fillStyle = 'rgba(120,82,50,.8)'; g.fillRect(p.x - 1, p.y, 2.2, rh); g.fillRect(p.x, p.y - 1, p.w, 2.2); g.fillStyle = 'rgba(255,240,215,.22)'; g.fillRect(p.x, p.y + 2, p.w, 1.5); }
  }, rep);
  const bump = canvasTex(W, H, (g) => {
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, W, H);
    for (const p of plan) { g.fillStyle = '#2a2a2a'; g.fillRect(p.x - 1, p.y, 3, rh); g.fillRect(p.x, p.y - 1, p.w, 3); for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},.07)`; g.fillRect(p.x, p.y + rnd() * rh, p.w, 1.2); } }
  }, rep, false);
  return { map: diffuse, bump };
}
export function lawnTexture(rep: [number, number]) {
  const S = 1024;
  return canvasTex(S, S, (g) => {
    g.fillStyle = '#86b25c'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 340; i++) { const x = rnd() * S, y = rnd() * S, r = rr(18, 95), c = rnd() < 0.5 ? '34,84,18' : rnd() < 0.5 ? '214,240,128' : '150,200,70'; for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) { if (x + ox < -r || x + ox > S + r || y + oy < -r || y + oy > S + r) continue; const s = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); s.addColorStop(0, `rgba(${c},.26)`); s.addColorStop(1, `rgba(${c},0)`); g.fillStyle = s; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
    for (let i = 0; i < 60000; i++) { const x = rnd() * S, y = rnd() * S, h = rnd(); g.strokeStyle = `hsla(${82 + h * 24} ${40 + rnd() * 28}% ${26 + h * 48}% / .62)`; g.lineWidth = rr(0.8, 1.6); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-3, 3), y - rr(3, 9)); g.stroke(); }
  }, rep);
}
export function gravelTexture(rep: [number, number]) {
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#b9b5ad'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5200; i++) { const v = rr(130, 235) | 0; g.fillStyle = `rgb(${v},${v - 3},${v - 10})`; g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, rr(1.5, 4.2), rr(1.2, 3), rnd() * 3, 0, 7); g.fill(); }
  }, rep);
}
export function stoneTexture() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#cfd0d0'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '120,118,112' : '240,240,236'},.09)`; g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, rr(10, 40), rr(6, 22), rnd() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 2600; i++) { const v = rr(120, 245) | 0; g.fillStyle = `rgba(${v},${v},${v - 4},.35)`; g.fillRect(rnd() * 256, rnd() * 256, rr(0.6, 2), rr(0.6, 2)); }
  });
}
export function fenceTexture() {
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#c9a47a'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) { const x = i * 64; g.fillStyle = `hsl(${29 + rr(-3, 3)} ${34 + rr(-6, 6)}% ${60 + rr(-6, 6)}%)`; g.fillRect(x, 0, 62, 512); g.fillStyle = 'rgba(60,35,15,.55)'; g.fillRect(x + 62, 0, 2, 512); for (let k = 0; k < 22; k++) { g.strokeStyle = `rgba(110,70,35,${rr(.1, .3)})`; g.beginPath(); const lx = x + rr(4, 58); g.moveTo(lx, 0); g.lineTo(lx + rr(-3, 3), 512); g.stroke(); } }
  }, [6, 1]);
}
export function butterflyArt(body: string, wing: string, wing2: string) {
  return canvasTex(256, 200, (g) => {
    g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 256, 200);
    g.fillStyle = 'rgba(0,0,0,.04)'; g.fillRect(0, 0, 256, 6);
    const w = (sx: number) => { g.save(); g.translate(128, 100); g.scale(sx, 1);
      g.fillStyle = wing; g.beginPath(); g.moveTo(6, -4); g.bezierCurveTo(40, -86, 106, -70, 92, -22); g.bezierCurveTo(86, 0, 40, 6, 6, 2); g.fill();
      g.fillStyle = wing2; g.beginPath(); g.moveTo(6, 4); g.bezierCurveTo(60, 8, 92, 30, 66, 70); g.bezierCurveTo(40, 86, 12, 48, 6, 8); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(54, -34, 14, 8, -0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(40, 44, 8, 5, 0.6, 0, 7); g.fill();
      g.restore(); };
    w(1); w(-1);
    g.fillStyle = body; g.beginPath(); g.ellipse(128, 100, 5, 40, 0, 0, 7); g.fill();
    g.strokeStyle = body; g.lineWidth = 2; g.beginPath(); g.moveTo(126, 62); g.quadraticCurveTo(116, 38, 104, 34); g.moveTo(130, 62); g.quadraticCurveTo(140, 38, 152, 34); g.stroke();
  });
}

// ---- room / sky textures (canvas-generated, no downloads) ----
/** equirect sky: gradient, sun glow, soft clouds, two hill layers and a bumpy treeline just above the horizon */
export function skyTexture() {
  const W = 2048, H = 1024, hz = H / 2;
  const t = canvasTex(W, H, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, hz);
    gr.addColorStop(0, '#3f7fd0'); gr.addColorStop(0.45, '#79b4ea'); gr.addColorStop(0.8, '#b9dcf3'); gr.addColorStop(1, '#e3eef0');
    g.fillStyle = gr; g.fillRect(0, 0, W, hz);
    g.fillStyle = '#d8c7aa'; g.fillRect(0, hz, W, H - hz);
    // sun glow (matches the directional light)
    const sx = 0.441 * W, sy = 0.324 * H;
    const sg = g.createRadialGradient(sx, sy, 0, sx, sy, 260); sg.addColorStop(0, 'rgba(255,248,220,.95)'); sg.addColorStop(0.08, 'rgba(255,240,200,.7)'); sg.addColorStop(0.3, 'rgba(255,235,190,.22)'); sg.addColorStop(1, 'rgba(255,235,190,0)');
    g.fillStyle = sg; g.fillRect(0, 0, W, hz);
    // clouds
    for (let i = 0; i < 70; i++) {
      const cx = rnd() * W, cy = hz - rr(30, 300) * (0.5 + rnd()), sc = rr(0.6, 1.6), n = 7 + ((rnd() * 7) | 0);
      for (let k = 0; k < n; k++) {
        const x = cx + (k - n / 2) * 26 * sc + rr(-10, 10), y = cy + rr(-10, 10) * sc, r = rr(28, 62) * sc;
        const cg = g.createRadialGradient(x, y - r * 0.15, 0, x, y, r);
        cg.addColorStop(0, 'rgba(255,255,255,.85)'); cg.addColorStop(0.55, 'rgba(255,255,255,.4)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = cg; g.save(); g.translate(x, y); g.scale(1.5, 0.62); g.translate(-x, -y); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
      }
    }
    const ridge = (base: number, amp: number, col: string, f: number, ph: number) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, hz + 6);
      for (let x = 0; x <= W; x += 8) { const a = x / W * Math.PI * 2; g.lineTo(x, hz - base - amp * (0.5 + 0.28 * Math.sin(a * f + ph) + 0.15 * Math.sin(a * f * 2.7 + ph * 2) + 0.07 * Math.sin(a * f * 6.1))); }
      g.lineTo(W, hz + 6); g.fill();
    };
    ridge(10, 46, '#a9c4d6', 5, 1); ridge(4, 30, '#8fb2b0', 7, 4);
    // treeline of overlapping crowns
    for (let x = 0; x < W; x += 6) {
      const a = x / W * Math.PI * 2, top = 14 + 7 * Math.sin(a * 9 + 2) + 4 * Math.sin(a * 23), r = rr(9, 17);
      g.fillStyle = `hsl(${105 + rr(-8, 8)} ${28 + rr(0, 12)}% ${30 + rr(0, 12)}%)`; g.beginPath(); g.arc(x, hz - top + r * 0.4, r, 0, 7); g.fill();
    }
    g.fillStyle = '#6c9150'; g.fillRect(0, hz - 2, W, 8);
    const hg = g.createLinearGradient(0, hz - 40, 0, hz + 4); hg.addColorStop(0, 'rgba(227,238,240,0)'); hg.addColorStop(1, 'rgba(227,238,240,.55)'); g.fillStyle = hg; g.fillRect(0, hz - 40, W, 44);
  }, undefined, true);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.mapping = THREE.EquirectangularReflectionMapping; t.anisotropy = 4;
  return t;
}
export function rugTexture() {
  return canvasTex(1024, 768, (g) => {
    g.fillStyle = '#efe4d0'; g.fillRect(0, 0, 1024, 768);
    g.strokeStyle = '#b8603f'; g.lineWidth = 26; g.strokeRect(28, 28, 968, 712);
    g.strokeStyle = '#2f5d6b'; g.lineWidth = 8; g.strokeRect(66, 66, 892, 636); g.strokeStyle = '#d9b46a'; g.lineWidth = 4; g.strokeRect(84, 84, 856, 600);
    const dia = (cx: number, cy: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r * 0.7, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r * 0.7, cy); g.fill(); };
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const cx = 190 + i * 129, cy = 200 + j * 123; dia(cx, cy, 52, (i + j) % 2 ? '#2f5d6b' : '#b8603f'); dia(cx, cy, 26, '#efe4d0'); dia(cx, cy, 11, '#d9b46a'); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '80,50,30' : '255,250,240'},${rr(0.03, 0.09)})`; g.fillRect(rnd() * 1024, rnd() * 768, rr(1, 3), rr(1, 3)); }
    for (let x = 0; x < 1024; x += 14) { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(x, 0, 2, 768); }
  });
}
export function fabricNoise() {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) { const v = 110 + ((x + y) % 4 === 0 ? 40 : 0) + rr(-12, 12); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 2, 2); }
  }, [3, 3], false);
}
export function plaidTexture(a: string, b: string, c: string) {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 256, 256);
    g.fillStyle = b + 'aa'; for (const p of [30, 110, 190]) { g.fillRect(p, 0, 22, 256); g.fillRect(0, p, 256, 22); }
    g.fillStyle = c; for (const p of [8, 88, 168, 248]) { g.fillRect(p, 0, 3, 256); g.fillRect(0, p, 256, 3); }
  });
}
export function paintingTexture(kind: 0 | 1 | 2) {
  return canvasTex(384, 288, (g) => {
    if (kind === 0) { // sunset hills
      const s = g.createLinearGradient(0, 0, 0, 288); s.addColorStop(0, '#f4c98b'); s.addColorStop(0.55, '#f2a27a'); s.addColorStop(1, '#e8847a'); g.fillStyle = s; g.fillRect(0, 0, 384, 288);
      g.fillStyle = '#fbe9b8'; g.beginPath(); g.arc(250, 120, 44, 0, 7); g.fill();
      ['#c6735f', '#8e5a6b', '#52456b', '#2f3a5c'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 288); for (let x = 0; x <= 384; x += 8) g.lineTo(x, 150 + i * 36 + Math.sin(x / 50 + i * 2) * 20); g.lineTo(384, 288); g.fill(); });
    } else if (kind === 1) { // boho shapes
      g.fillStyle = '#f3ead9'; g.fillRect(0, 0, 384, 288);
      g.fillStyle = '#c8704c'; g.beginPath(); g.arc(120, 150, 80, Math.PI, 0); g.fill(); g.fillStyle = '#e0b25a'; g.beginPath(); g.arc(220, 170, 90, Math.PI, 0); g.fill(); g.fillStyle = '#3f6b63'; g.beginPath(); g.arc(300, 190, 70, Math.PI, 0); g.fill();
      g.fillStyle = '#2b2b2b'; g.fillRect(40, 235, 300, 5);
    } else { // botanical line art
      g.fillStyle = '#f7f3ea'; g.fillRect(0, 0, 384, 288); g.strokeStyle = '#3f6b4a'; g.lineWidth = 3; g.beginPath(); g.moveTo(192, 270); g.bezierCurveTo(186, 180, 200, 110, 196, 30); g.stroke();
      for (let i = 0; i < 9; i++) for (const sd of [-1, 1]) { const y = 250 - i * 24, l = 60 - i * 3.5; g.fillStyle = i % 2 ? '#5f9a6a' : '#3f6b4a'; g.beginPath(); g.moveTo(192, y); g.quadraticCurveTo(192 + sd * l * 0.6, y - 30, 192 + sd * l, y - 12); g.quadraticCurveTo(192 + sd * l * 0.5, y + 6, 192, y); g.fill(); }
    }
  });
}
/** soft dark blob used as a fake ambient-occlusion decal under furniture */
export function blobTexture() {
  return canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(0.6, 'rgba(0,0,0,.22)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
}
export function beamTexture() {
  return canvasTex(8, 128, (g) => { const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, 'rgba(255,240,200,0)'); r.addColorStop(1, 'rgba(255,240,200,.9)'); g.fillStyle = r; g.fillRect(0, 0, 8, 128); }, undefined, true);
}

export function wallAoTexture() { // vertical dark->clear gradient, drawn at wall bases / under the cornice
  return canvasTex(8, 64, (g) => { const r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, 'rgba(60,40,20,0)'); r.addColorStop(1, 'rgba(60,40,20,.5)'); g.fillStyle = r; g.fillRect(0, 0, 8, 64); }, undefined, true);
}

/** soft light-blue woven rug with a slightly deeper border */
export function blueRugTexture() {
  return canvasTex(1024, 768, (g) => {
    g.fillStyle = '#a9c4ec'; g.fillRect(0, 0, 1024, 768);
    const gr = g.createRadialGradient(512, 384, 80, 512, 384, 620); gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(60,90,160,.14)'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 768);
    for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '70,100,170' : '255,255,255'},${rr(0.03, 0.08)})`; g.fillRect(rnd() * 1024, rnd() * 768, rr(1, 3), rr(1, 2)); }
  });
}
// ---- garden art (all painted on canvases) ----
const leafShape = (g: CanvasRenderingContext2D, l: number, w: number) => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.45, -w, l, 0); g.quadraticCurveTo(l * 0.45, w, 0, 0); };
/** one painted leaf with a pale midrib; light-grey so instance colours tint it */
const leaf = (g: CanvasRenderingContext2D, x: number, y: number, a: number, l: number, w: number, v: number) => {
  g.save(); g.translate(x, y); g.rotate(a);
  const gr = g.createLinearGradient(0, -w, 0, w); gr.addColorStop(0, `hsl(88 22% ${v + 10}%)`); gr.addColorStop(1, `hsl(100 26% ${v - 14}%)`);
  g.fillStyle = gr; leafShape(g, l, w); g.fill();
  g.strokeStyle = `hsla(80 40% ${Math.min(98, v + 20)}% / .7)`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(1, 0); g.lineTo(l * 0.92, 0); g.stroke(); g.restore();
};
/** alpha sprig of fine leaves on thin twigs: the card every shrub and tree crown is built from */
export function sprigTexture() {
  const t = canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    for (let b = 0; b < 5; b++) {
      const a0 = -Math.PI / 2 + (b - 2) * 0.42 + rr(-0.12, 0.12), L = rr(150, 225), bend = rr(-0.5, 0.5); let x = 128, y = 252, a = a0;
      const n = 13;
      for (let i = 0; i < n; i++) {
        const nx = x + Math.cos(a) * L / n, ny = y + Math.sin(a) * L / n;
        g.strokeStyle = 'hsl(60 18% 38%)'; g.lineWidth = 2.2 - i * 0.12; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        if (i > 1) for (const sd of [-1, 1]) leaf(g, nx, ny, a + sd * rr(0.7, 1.25), rr(22, 34) * (1 - i / n * 0.35), rr(6, 9.5), rr(62, 92));
        x = nx; y = ny; a += bend / n + rr(-0.08, 0.08);
      }
      leaf(g, x, y, a, 30, 8, 90);
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
/** opaque mat of overlapping leaves (tinted by instance colours) for the low filler mounds */
export function foliageTexture() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#565c50'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 520; i++) { const x = rnd() * 256, y = rnd() * 256, a = rnd() * 6.3, l = rr(16, 30), w = rr(4, 8), v = rr(58, 90) * (0.7 + 0.3 * i / 520); for (const ox of [0, -256, 256]) for (const oy of [0, -256, 256]) if (x + ox > -32 && x + ox < 288 && y + oy > -32 && y + oy < 288) leaf(g, x + ox, y + oy, a, l, w, v); }
  });
}
/** opaque tiling flower carpets wrapped on mounds: 0 hot-pink phlox, 1 yellow daisies on leaves, 2 white hydrangea florets */
export function flowerTexture(kind: 0 | 1 | 2) {
  return canvasTex(256, 256, (g) => {
    const tile = (x: number, y: number, r: number, f: (x: number, y: number) => void) => { for (const ox of [0, -256, 256]) for (const oy of [0, -256, 256]) if (x + ox > -r && x + ox < 256 + r && y + oy > -r && y + oy < 256 + r) f(x + ox, y + oy); };
    g.fillStyle = kind === 0 ? '#5d1a4c' : kind === 1 ? '#2f5a22' : '#8fa07c'; g.fillRect(0, 0, 256, 256);
    if (kind !== 2) for (let i = 0; i < (kind === 0 ? 70 : 260); i++) { const x = rnd() * 256, y = rnd() * 256, a = rnd() * 6.3, l = rr(16, 28), v = rr(30, 62); tile(x, y, 30, (X, Y) => { g.save(); g.translate(X, Y); g.rotate(a); g.fillStyle = `hsl(${rr(95, 120)} 45% ${v * 0.62}%)`; leafShape(g, l, l * 0.26); g.fill(); g.restore(); }); }
    const n = kind === 0 ? 300 : kind === 1 ? 62 : 230;
    for (let i = 0; i < n; i++) {
      const x = rnd() * 256, y = rnd() * 256, rot = rnd() * 6.3, sh = i / n; // later flowers sit on top and are brighter
      if (kind === 0) { const r = rr(7, 10), c = `hsl(${rr(316, 332)} ${rr(82, 98)}% ${40 + sh * 24 + rr(-4, 6)}%)`; tile(x, y, 22, (X, Y) => { g.fillStyle = c; for (let k = 0; k < 5; k++) { const a = rot + k * 1.2566; g.beginPath(); g.ellipse(X + Math.cos(a) * r * 0.62, Y + Math.sin(a) * r * 0.62, r * 0.62, r * 0.5, a, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,225,245,.9)'; g.beginPath(); g.arc(X, Y, r * 0.2, 0, 7); g.fill(); g.fillStyle = '#b01872'; g.beginPath(); g.arc(X, Y, r * 0.09, 0, 7); g.fill(); }); }
      else if (kind === 1) { const r = rr(12, 17), c = `hsl(${rr(47, 55)} 98% ${52 + sh * 10}%)`; tile(x, y, 22, (X, Y) => { for (let k = 0; k < 13; k++) { const a = rot + k * 0.4833; g.fillStyle = k % 2 ? c : '#ffe14d'; g.beginPath(); g.ellipse(X + Math.cos(a) * r * 0.6, Y + Math.sin(a) * r * 0.6, r * 0.45, r * 0.16, a, 0, 7); g.fill(); } g.fillStyle = '#9a5a12'; g.beginPath(); g.arc(X, Y, r * 0.3, 0, 7); g.fill(); g.fillStyle = '#d9912a'; g.beginPath(); g.arc(X - 1, Y - 1, r * 0.17, 0, 7); g.fill(); }); }
      else { const r = rr(8, 12), l = 80 + sh * 20; tile(x, y, 22, (X, Y) => { for (let k = 0; k < 4; k++) { const a = rot + k * 1.5708; g.fillStyle = `hsl(${rr(60, 100)} 22% ${Math.min(100, l + rr(-5, 3))}%)`; g.beginPath(); g.ellipse(X + Math.cos(a) * r * 0.55, Y + Math.sin(a) * r * 0.55, r * 0.6, r * 0.5, a, 0, 7); g.fill(); } g.fillStyle = '#c9d48a'; g.beginPath(); g.arc(X, Y, r * 0.14, 0, 7); g.fill(); }); }
    }
  });
}
/** alpha fan of slender stems: 0 lavender spikes, 1 loose daisies on stalks */
export function stalkTexture(kind: 0 | 1) {
  const t = canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 34; i++) { const a = -Math.PI / 2 + rr(-0.75, 0.75); g.save(); g.translate(128 + rr(-34, 34), 256); g.rotate(a + Math.PI / 2); g.fillStyle = `hsl(${rr(95, 130)} ${rr(18, 34)}% ${rr(34, 56)}%)`; g.beginPath(); g.moveTo(-2.4, 0); g.quadraticCurveTo(rr(-8, 8), -50, rr(-10, 10), -rr(60, 105)); g.lineTo(2.4, 0); g.fill(); g.restore(); }
    const n = kind === 0 ? 24 : 15;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n - 0.5 + rr(-0.03, 0.03), a = f * (kind === 0 ? 0.95 : 1.15), L = (kind === 0 ? rr(140, 190) : rr(120, 215)) * Math.cos(a * 0.6), x0 = 128 + f * 60;
      g.save(); g.translate(x0, 256); g.rotate(a);
      g.strokeStyle = `hsl(${rr(95, 115)} 34% ${rr(34, 46)}%)`; g.lineWidth = 1.7; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -L); g.stroke();
      if (kind === 0) { const sl = rr(52, 82), m = 15; for (let k = 0; k < m; k++) { const u = k / (m - 1), w = 6.2 * Math.sin(Math.PI * (0.18 + 0.82 * (1 - u))) + 1.2; for (const sd of [-1, 1]) { g.fillStyle = `hsl(${rr(256, 274)} ${rr(52, 74)}% ${rr(48, 70) + u * 8}%)`; g.beginPath(); g.ellipse(sd * w * 0.5, -L + sl * (1 - u) - sl, w * 0.62, 3.3, sd * 0.5, 0, 7); g.fill(); } } }
      else { const r = rr(11, 15); g.translate(0, -L); for (let k = 0; k < 12; k++) { const pa = k * 0.5236; g.fillStyle = k % 2 ? '#ffd21f' : '#ffe65c'; g.beginPath(); g.ellipse(Math.cos(pa) * r * 0.6, Math.sin(pa) * r * 0.5, r * 0.45, r * 0.17, pa, 0, 7); g.fill(); } g.fillStyle = '#8a4e10'; g.beginPath(); g.ellipse(0, 0, r * 0.3, r * 0.26, 0, 0, 7); g.fill(); }
      g.restore();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
/** sunlit cream plaster with soft dappled shadows of leafy branches (tiles sideways) */
export function gardenWallTexture() {
  const W = 1024, H = 512;
  const t = canvasTex(W, H, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#fdf3dd'); gr.addColorStop(0.55, '#f8e8c6'); gr.addColorStop(0.86, '#ecd9ae'); gr.addColorStop(1, '#cfc58e'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 30; i++) { const x = rnd() * W, y = rnd() * H, r = rr(60, 170); for (const ox of [0, -W, W]) { const s = g.createRadialGradient(x + ox, y, 0, x + ox, y, r); s.addColorStop(0, 'rgba(255,246,214,.5)'); s.addColorStop(1, 'rgba(255,246,214,0)'); g.fillStyle = s; g.fillRect(x + ox - r, y - r, r * 2, r * 2); } }
    for (let c = 0; c < 15; c++) {
      const bx = rnd() * W, by = rr(H * 0.5, H * 1.02), ang = -Math.PI / 2 + rr(-0.8, 0.8), L = rr(190, 420), al = rr(0.03, 0.062);
      for (let pass = 0; pass < 4; pass++) { const jx = rr(-5, 5), jy = rr(-5, 5); for (const ox of [0, -W, W]) {
        g.fillStyle = g.strokeStyle = `rgba(104,92,58,${al})`; g.lineWidth = 5; let x = bx + ox + jx, y = by + jy, a = ang;
        for (let i = 0; i < 16; i++) { const nx = x + Math.cos(a) * L / 16, ny = y + Math.sin(a) * L / 16; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); for (const sd of [-1, 1]) { g.save(); g.translate(nx, ny); g.rotate(a + sd * (0.9 + (i % 3) * 0.2)); leafShape(g, 30 + (i * 7) % 16, 10); g.fill(); g.restore(); } x = nx; y = ny; a += Math.sin(i * 1.7 + c) * 0.16; }
      } }
    }
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '120,100,60' : '255,255,245'},.045)`; g.fillRect(rnd() * W, rnd() * H, rr(1, 3), rr(1, 3)); }
  });
  t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
/** crisp painted panorama of leafy tree crowns (cylinder wrap, transparent sky above). World scale: 251 m round x 18 m high. */
export function backdropTexture() {
  const W = 3072, H = 576, my = 18 / H;
  const t = canvasTex(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    const layers: [number, number, number, number, number, number][] = [[8.5, 13, 112, 20, 60, 90], [6.5, 10.5, 106, 32, 46, 110], [4.5, 8.5, 98, 44, 36, 130]]; // minTop, maxTop, hue, sat, light, trees
    for (const [h0, h1, hue, sat, lig, nT] of layers) {
      for (let k = 0; k < nT; k++) {
        const cx = (k + rnd()) / nT * W, top = rr(h0, h1), R = rr(26, 48), cy = H - top / my + R * 0.8, tall = rr(0.85, 1.25);
        g.fillStyle = `hsl(${hue} ${sat}% ${lig * 0.62}%)`; for (const ox of [0, -W, W]) g.fillRect(cx + ox - R * 0.75, cy, R * 1.5, H - cy);
        for (let i = 0; i < 190; i++) {
          const a = rnd() * 6.3, d = Math.sqrt(rnd()) * R, dx = Math.cos(a) * d, dy = Math.sin(a) * d * tall, sun = (-dy / R + dx / R * 0.5) * 0.5 + i / 190 * 0.5;
          g.fillStyle = `hsl(${hue - sun * 26 + rr(-6, 6)} ${sat + sun * 16}% ${lig * (0.62 + sun * 0.55) + rr(-3, 3)}%)`; const ra = rnd() * 3;
          for (const ox of [0, -W, W]) { g.beginPath(); g.ellipse(cx + ox + dx, cy + dy, rr(3, 6.5), rr(1.6, 3), ra, 0, 7); g.fill(); }
        }
      }
    }
    g.fillStyle = '#3d7030'; g.fillRect(0, H - 60, W, 60);
  }, undefined, true);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; return t;
}
export type WingKind = 'monarch' | 'morpho' | 'swallowtail' | 'white' | 'pink';
/** right-hand wing pair (hinge on the left edge, head up) with its own outline and markings per species */
export function wingTexture(kind: WingKind) {
  const fore: Record<WingKind, number[]> = {
    monarch: [15, 40, 70, 2, 118, 10, 126, 30, 105, 62, 70, 78], morpho: [8, 18, 80, 0, 124, 14, 128, 52, 110, 78, 76, 84], swallowtail: [20, 40, 70, 6, 124, 6, 118, 40, 96, 66, 64, 80],
    white: [10, 40, 60, 16, 102, 26, 114, 46, 98, 70, 66, 80], pink: [30, 52, 62, 12, 110, 4, 108, 36, 86, 62, 58, 80] };
  const hind: Record<WingKind, (g: CanvasRenderingContext2D) => void> = {
    monarch: (g) => { g.bezierCurveTo(30, 80, 80, 78, 96, 100); g.bezierCurveTo(104, 128, 60, 152, 30, 140); g.bezierCurveTo(12, 130, 2, 105, 0, 90); },
    morpho: (g) => { g.bezierCurveTo(40, 80, 100, 84, 110, 110); g.bezierCurveTo(110, 142, 60, 157, 28, 145); g.bezierCurveTo(10, 133, 2, 105, 0, 90); },
    swallowtail: (g) => { g.bezierCurveTo(30, 80, 72, 80, 86, 98); g.bezierCurveTo(92, 112, 86, 122, 78, 128); g.lineTo(84, 159); g.lineTo(72, 159); g.lineTo(64, 133); g.bezierCurveTo(50, 141, 28, 138, 18, 128); g.bezierCurveTo(8, 115, 2, 100, 0, 90); },
    white: (g) => { g.bezierCurveTo(30, 82, 74, 84, 84, 104); g.bezierCurveTo(86, 130, 54, 146, 30, 136); g.bezierCurveTo(12, 126, 2, 105, 0, 90); },
    pink: (g) => { g.bezierCurveTo(30, 82, 60, 86, 70, 102); g.bezierCurveTo(78, 112, 66, 120, 70, 128); g.bezierCurveTo(52, 140, 40, 134, 28, 130); g.bezierCurveTo(12, 122, 2, 104, 0, 90); } };
  const P = { monarch: ['#ffb23f', '#f07c12', '#141110', 8], morpho: ['#c4f2ff', '#1668e0', '#0b1230', 4.5], swallowtail: ['#fff08a', '#ffd21f', '#15120c', 7], white: ['#ffffff', '#eef0ea', '#8a8f8a', 3], pink: ['#ffd6ea', '#ff6fb4', '#c22c84', 4.5] }[kind] as [string, string, string, number];
  const t = canvasTex(512, 640, (g) => {
    g.clearRect(0, 0, 512, 640); g.scale(4, 4);
    const f = fore[kind], paths = [() => { g.beginPath(); g.moveTo(0, 80); g.bezierCurveTo(f[0], f[1], f[2], f[3], f[4], f[5]); g.bezierCurveTo(f[6], f[7], f[8], f[9], f[10], f[11]); g.bezierCurveTo(40, 86, 15, 87, 0, 87); g.closePath(); }, () => { g.beginPath(); g.moveTo(0, 84); hind[kind](g); g.closePath(); }];
    paths.forEach((path, wi) => {
      g.save(); path(); g.clip();
      const gr = g.createRadialGradient(0, 84, 4, 0, 84, 125); gr.addColorStop(0, P[0]); gr.addColorStop(kind === 'morpho' ? 0.45 : 0.8, P[1]); gr.addColorStop(1, kind === 'morpho' ? '#0f3fb0' : P[1]); g.fillStyle = gr; g.fillRect(0, 0, 128, 160);
      for (let k = 0; k < 900; k++) { const a = -1.5 + Math.random() * 3.2, d = 8 + Math.random() * 120, l = 2 + Math.random() * 5; g.strokeStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.08)'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(Math.cos(a) * d, 84 + Math.sin(a) * d); g.lineTo(Math.cos(a) * (d + l), 84 + Math.sin(a) * (d + l)); g.stroke(); }
      const sh = g.createRadialGradient(0, 84, 0, 0, 84, 130); sh.addColorStop(0, 'rgba(20,12,6,.55)'); sh.addColorStop(0.16, 'rgba(20,12,6,0)'); sh.addColorStop(0.55, 'rgba(255,255,255,.1)'); sh.addColorStop(0.8, 'rgba(0,0,0,.08)'); sh.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = sh; g.fillRect(0, 0, 128, 160);
      g.strokeStyle = kind === 'monarch' ? P[2] : kind === 'morpho' ? 'rgba(10,40,130,.35)' : kind === 'swallowtail' ? 'rgba(20,16,8,.55)' : kind === 'white' ? 'rgba(120,126,120,.4)' : 'rgba(200,50,140,.45)';
      g.lineWidth = kind === 'monarch' ? 2.2 : 0.8;
      for (let k = 0; k < 8; k++) { const a = wi === 0 ? -1.25 + k * 0.17 : 0.1 + k * 0.2; g.beginPath(); g.moveTo(0, 84); g.quadraticCurveTo(Math.cos(a) * 60, 84 + Math.sin(a) * 60 - 6, Math.cos(a) * 150, 84 + Math.sin(a) * 150); g.stroke(); }
      if (kind === 'swallowtail' && wi === 0) { g.strokeStyle = P[2]; g.lineWidth = 7; g.lineCap = 'round'; for (const [x0, y0, x1, y1] of [[30, 50, 42, 76], [54, 28, 64, 62], [80, 12, 86, 46]]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } g.lineCap = 'butt'; }
      if (kind === 'swallowtail' && wi === 1) { g.fillStyle = '#2b5fe0'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(26 + k * 15, 118 - Math.abs(k - 1.5) * 4, 4.5, 0, 7); g.fill(); } g.fillStyle = '#e8402a'; g.beginPath(); g.arc(16, 118, 5, 0, 7); g.fill(); }
      if (kind === 'white' && wi === 0) { g.fillStyle = '#4c5050'; g.beginPath(); g.arc(106, 24, 17, 0, 7); g.fill(); g.beginPath(); g.arc(66, 52, 5.5, 0, 7); g.fill(); }
      if (kind === 'white' && wi === 1) { g.fillStyle = 'rgba(250,240,170,.5)'; g.beginPath(); g.arc(30, 104, 26, 0, 7); g.fill(); }
      if (kind === 'pink') { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(wi ? 40 : 72, wi ? 108 : 40, wi ? 5 : 7, 0, 7); g.fill(); g.fillStyle = '#b8247a'; g.beginPath(); g.arc(wi ? 40 : 72, wi ? 108 : 40, wi ? 2.2 : 3, 0, 7); g.fill(); }
      path(); g.strokeStyle = P[2]; g.lineWidth = P[3] * 2; g.stroke();
      if (kind === 'monarch' || kind === 'swallowtail') { const cx = wi ? 45 : 60, cy = wi ? 112 : 50; g.translate(cx, cy); g.scale(0.93, 0.93); g.translate(-cx, -cy); path(); g.setLineDash(kind === 'monarch' ? [0.1, 8] : [5, 8]); g.lineCap = 'round'; g.strokeStyle = kind === 'monarch' ? '#ffffff' : '#ffe14d'; g.lineWidth = kind === 'monarch' ? 3 : 2.6; g.stroke(); g.setLineDash([]); }
      g.restore();
    });
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
/** soft dark ellipse laid on the ground under plants, stones and boulders */
export function shadeTexture() {
  const t = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(14,36,8,.62)'); r.addColorStop(0.55, 'rgba(14,36,8,.36)'); r.addColorStop(1, 'rgba(18,40,10,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
