import * as THREE from 'three';
// All textures are drawn on canvases at start-up (no image files, tiny download).
let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const rr = (a: number, b: number) => a + (b - a) * rnd();
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(...repeat);
  t.anisotropy = 8; return t;
}
/** light oak planks, staggered joints, grain; also returns a matching bump/roughness map */
export function plankTextures(rep: [number, number]) {
  const N = 12, W = 1536, H = 1536, rh = H / N;
  const plan: { x: number; y: number; w: number; tone: number }[] = [];
  for (let r = 0; r < N; r++) { let x = -rnd() * 700; while (x < W) { const w = rr(520, 900); plan.push({ x, y: r * rh, w, tone: rr(-1, 1) }); x += w; } }
  const diffuse = canvasTex(W, H, (g) => {
    g.fillStyle = '#d6a878'; g.fillRect(0, 0, W, H);
    for (const p of plan) {
      const l = 74 + p.tone * 3.5, s = 52 + p.tone * 5;
      g.fillStyle = `hsl(31 ${s}% ${l}%)`; g.fillRect(p.x, p.y, p.w, rh);
      for (let i = 0; i < 38; i++) { const yy = p.y + rnd() * rh; g.strokeStyle = `hsla(28 ${40 + rnd() * 20}% ${52 + rnd() * 16}% / ${0.12 + rnd() * 0.18})`; g.lineWidth = 0.6 + rnd() * 1.6; g.beginPath(); g.moveTo(p.x, yy); g.bezierCurveTo(p.x + p.w * 0.3, yy + rr(-4, 4), p.x + p.w * 0.7, yy + rr(-4, 4), p.x + p.w, yy + rr(-2, 2)); g.stroke(); }
      if (rnd() < 0.18) { const kx = p.x + rr(60, p.w - 60), ky = p.y + rr(18, rh - 18); g.fillStyle = 'rgba(120,76,40,.35)'; g.beginPath(); g.ellipse(kx, ky, rr(5, 9), rr(3, 5), 0, 0, 7); g.fill(); }
    }
    for (const p of plan) { g.fillStyle = 'rgba(88,58,34,.85)'; g.fillRect(p.x - 1, p.y, 2.2, rh); g.fillRect(p.x, p.y - 1, p.w, 2.2); g.fillStyle = 'rgba(255,240,215,.22)'; g.fillRect(p.x, p.y + 2, p.w, 1.5); }
  }, rep);
  const bump = canvasTex(W, H, (g) => {
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, W, H);
    for (const p of plan) { g.fillStyle = '#2a2a2a'; g.fillRect(p.x - 1, p.y, 3, rh); g.fillRect(p.x, p.y - 1, p.w, 3); for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},.07)`; g.fillRect(p.x, p.y + rnd() * rh, p.w, 1.2); } }
  }, rep, false);
  return { map: diffuse, bump };
}
export function lawnTexture(rep: [number, number]) {
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#5f9a2a'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const x = rnd() * 512, y = rnd() * 512, h = rr(0, 1); g.strokeStyle = `hsla(${78 + h * 22} ${50 + rnd() * 25}% ${26 + h * 24}% / .55)`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-2, 2), y - rr(3, 8)); g.stroke(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(40,90,20,.18)'; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, rr(14, 40), 0, 7); g.fill(); }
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
    g.fillStyle = '#c9ccd2'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) { const v = rr(160, 225) | 0; g.fillStyle = `rgba(${v},${v + 2},${v + 8},.5)`; g.fillRect(rnd() * 256, rnd() * 256, rr(1, 5), rr(1, 5)); }
    g.strokeStyle = 'rgba(90,96,110,.25)'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(rnd() * 256, rnd() * 256); g.lineTo(rnd() * 256, rnd() * 256); g.stroke(); }
  });
}
export function fenceTexture() {
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#c99a62'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) { const x = i * 64; g.fillStyle = `hsl(${28 + rr(-3, 3)} ${48 + rr(-8, 8)}% ${52 + rr(-7, 7)}%)`; g.fillRect(x, 0, 62, 512); g.fillStyle = 'rgba(60,35,15,.55)'; g.fillRect(x + 62, 0, 2, 512); for (let k = 0; k < 22; k++) { g.strokeStyle = `rgba(110,70,35,${rr(.1, .3)})`; g.beginPath(); const lx = x + rr(4, 58); g.moveTo(lx, 0); g.lineTo(lx + rr(-3, 3), 512); g.stroke(); } }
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
