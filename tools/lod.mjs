// Makes the shorter triangle lists (over the same vertices) used on weak devices: public/models/{man,woman}.lod.bin and public/models/room/room.lod.bin.
// Needs Python with Pillow, and `npm i meshoptimizer` somewhere; point MESHOPT at that folder's package.json.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
const { MeshoptSimplifier: S } = createRequire(process.env.MESHOPT || import.meta.url)('meshoptimizer'); await S.ready;
const open = (f) => { const b = fs.readFileSync(f), len = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + len)), o = 28 + len;
  return { j, acc: (i, k) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], C = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType], bytes = C.BYTES_PER_ELEMENT, st = v.byteStride || bytes * k, s = o + (v.byteOffset || 0) + (a.byteOffset || 0), out = new C(a.count * k);
    for (let e = 0; e < a.count; e++) out.set(new C(b.buffer.slice(b.byteOffset + s + e * st, b.byteOffset + s + e * st + bytes * k)), e * k); return out; } }; };
for (const n of ['man', 'woman']) {
  const { j, acc } = open(`public/models/${n}.glb`), pr = j.meshes[0].primitives[0], idx = Uint32Array.from(acc(pr.indices, 1)), pos = acc(pr.attributes.POSITION, 3), uv = acc(pr.attributes.TEXCOORD_0, 2), nor = acc(pr.attributes.NORMAL, 3);
  const at = new Float32Array(pos.length / 3 * 5); for (let i = 0; i < pos.length / 3; i++) at.set([uv[i * 2], uv[i * 2 + 1], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], i * 5);
  if (pos.length / 3 > 65535) throw Error('too many vertices');
  const short = (want, max, p, a, k, w, x) => { const [out, err] = S.simplifyWithAttributes(x, p, 3, a, k, w, null, want, max, []); console.log(n, x.length / 3, '->', out.length / 3, 'vertices', new Set(out).size, 'error', err); return out; };
  const near = Uint16Array.from(short(18000, 0.02, pos, at, 5, [1, 1, 0.3, 0.3, 0.3], idx));
  // Across the room: colours moved from the picture onto the points, so the seams of the picture no longer keep thousands of extra points alive.
  const v = j.bufferViews[j.images[0].bufferView], b = fs.readFileSync(`public/models/${n}.glb`), o = 28 + b.readUInt32LE(12) + (v.byteOffset || 0), SZ = 512;
  const px = execFileSync('python3', ['-c', `import sys,io;from PIL import Image;sys.stdout.buffer.write(Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB').resize((${SZ},${SZ}),Image.BOX).tobytes())`], { input: b.subarray(o, o + v.byteLength), maxBuffer: 1e8 });
  const lin = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4), jo = acc(pr.attributes.JOINTS_0, 4), we = acc(pr.attributes.WEIGHTS_0, 4), wm = we instanceof Float32Array ? 1 : we instanceof Uint8Array ? 255 : 65535;
  const seen = new Map(), to = new Uint32Array(pos.length / 3), P = [], N = [], C = [], J = [], W = [];
  for (let i = 0; i < to.length; i++) {
    const key = [0, 1, 2].map((c) => Math.round(pos[i * 3 + c] * 1e4)).join(); let q = seen.get(key);
    if (q === undefined) { q = P.length / 3; seen.set(key, q); const x = Math.min(SZ - 1, Math.floor(uv[i * 2] * SZ)), y = Math.min(SZ - 1, Math.floor(uv[i * 2 + 1] * SZ)); for (let c = 0; c < 3; c++) { P.push(pos[i * 3 + c]); N.push(nor[i * 3 + c]); C.push(px[(y * SZ + x) * 3 + c]); } for (let c = 0; c < 4; c++) { J.push(jo[i * 4 + c]); W.push(we[i * 4 + c] / wm); } }
    to[i] = q;
  }
  const xi = [], fa = new Float32Array(P.length * 2); for (let i = 0; i < idx.length; i += 3) { const t = [to[idx[i]], to[idx[i + 1]], to[idx[i + 2]]]; if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) xi.push(...t); }
  for (let i = 0; i < P.length / 3; i++) fa.set([C[i * 3] / 255, C[i * 3 + 1] / 255, C[i * 3 + 2] / 255, N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], i * 6);
  const far = short(5000 * 3, 0.05, Float32Array.from(P), fa, 6, [0.5, 0.5, 0.5, 0.05, 0.05, 0.05], Uint32Array.from(xi)), keep = [...new Set(far)], re = new Map(keep.map((q, i) => [q, i])), pick = (a, k, T, f = (x) => x) => T.from(keep.flatMap((q) => a.slice(q * k, q * k + k).map(f)));
  // [near list length, far list length, far points] as u32, then: near list, far list (u16), far positions, normals, weights (f32), colours (u16, linear), bones (u16); each part starts at a multiple of 4
  const parts = [near, Uint16Array.from(far, (q) => re.get(q)), pick(P, 3, Float32Array), pick(N, 3, Float32Array), pick(W, 4, Float32Array), pick(C, 3, Uint16Array, (c) => Math.round(lin(c) * 65535)), pick(J, 4, Uint16Array)];
  fs.writeFileSync(`public/models/${n}.lod.bin`, Buffer.concat([Buffer.from(Uint32Array.of(near.length, far.length, keep.length).buffer), ...parts.flatMap((p) => [Buffer.from(p.buffer), Buffer.alloc((4 - (p.byteLength % 4)) % 4)])]));
}
// room: for every large part [vertex count, full index count, short index count] as u32, 0 ends the list, then the short lists as u16
const { j, acc } = open('public/models/room/room.glb'), head = [], lists = [];
for (const m of j.meshes) for (const p of m.primitives) {
  const idx = Uint32Array.from(acc(p.indices, 1)); if (idx.length < 6000) continue;
  const pos = acc(p.attributes.POSITION, 3), n = pos.length / 3, c = p.attributes.COLOR_0, a = c !== undefined ? acc(c, j.accessors[c].type === 'VEC4' ? 4 : 3) : acc(p.attributes.TEXCOORD_1, 2), k = a.length / n, max = c !== undefined && j.accessors[c].componentType !== 5126 ? (j.accessors[c].componentType === 5121 ? 255 : 65535) : 1;
  const at = Float32Array.from(a, (v) => v / max);
  const [out, err] = S.simplifyWithAttributes(idx, pos, 3, at, k, Array(k).fill(c !== undefined ? 0.4 : 1), null, Math.floor(idx.length * 0.2 / 3) * 3, 0.008, ['ErrorAbsolute']);
  head.push(n, idx.length, out.length); lists.push(Uint16Array.from(out)); console.log(m.name, idx.length / 3, '->', out.length / 3, 'error', err);
}
fs.writeFileSync('public/models/room/room.lod.bin', Buffer.concat([Buffer.from(Uint32Array.from([...head, 0]).buffer), ...lists.map((l) => Buffer.from(l.buffer))]));
