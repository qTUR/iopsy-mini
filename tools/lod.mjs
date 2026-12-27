// Makes the shorter triangle lists (over the same vertices) used on weak devices: public/models/{man,woman}.lod.bin and public/models/room/room.lod.bin.
// Needs `npm i meshoptimizer` somewhere; point MESHOPT at that folder's package.json.
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { MeshoptSimplifier: S } = createRequire(process.env.MESHOPT || import.meta.url)('meshoptimizer'); await S.ready;
const open = (f) => { const b = fs.readFileSync(f), len = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + len)), o = 28 + len;
  return { j, acc: (i, k) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], C = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType], bytes = C.BYTES_PER_ELEMENT, st = v.byteStride || bytes * k, s = o + (v.byteOffset || 0) + (a.byteOffset || 0), out = new C(a.count * k);
    for (let e = 0; e < a.count; e++) out.set(new C(b.buffer.slice(b.byteOffset + s + e * st, b.byteOffset + s + e * st + bytes * k)), e * k); return out; } }; };
for (const n of ['man', 'woman']) {
  const { j, acc } = open(`public/models/${n}.glb`), pr = j.meshes[0].primitives[0], idx = Uint32Array.from(acc(pr.indices, 1)), pos = acc(pr.attributes.POSITION, 3), uv = acc(pr.attributes.TEXCOORD_0, 2), nor = acc(pr.attributes.NORMAL, 3);
  const at = new Float32Array(pos.length / 3 * 5); for (let i = 0; i < pos.length / 3; i++) at.set([uv[i * 2], uv[i * 2 + 1], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], i * 5);
  if (pos.length / 3 > 65535) throw Error('too many vertices');
  // [near count, far count] as u32, then both lists as u16. The far one is for people across the room.
  const lists = [[18000, 0.02, [1, 1, 0.3, 0.3, 0.3], []], [6000, 0.08, [0.2, 0.2, 0.02, 0.02, 0.02], ['Permissive']]].map(([want, max, w, flags]) => {
    const [out, err] = S.simplifyWithAttributes(idx, pos, 3, at, 5, w, null, want, max, flags); console.log(n, idx.length / 3, '->', out.length / 3, 'vertices', new Set(out).size, 'error', err); return Uint16Array.from(out); });
  fs.writeFileSync(`public/models/${n}.lod.bin`, Buffer.concat([Buffer.from(Uint32Array.from(lists.map((l) => l.length)).buffer), ...lists.map((l) => Buffer.from(l.buffer))]));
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
