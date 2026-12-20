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
