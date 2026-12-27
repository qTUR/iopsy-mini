// Makes public/models/{man,woman}.lod.bin: a shorter triangle list over the same vertices, for browsers without a graphics card. Needs `npm i meshoptimizer` somewhere on NODE_PATH.
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { MeshoptSimplifier: S } = createRequire(process.env.MESHOPT || import.meta.url)('meshoptimizer'); await S.ready;
for (const n of ['man', 'woman']) {
  const b = fs.readFileSync(`public/models/${n}.glb`), len = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + len)), o = 28 + len, pr = j.meshes[0].primitives[0];
  const acc = (i, C, k) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView]; if (v.byteStride && v.byteStride !== C.BYTES_PER_ELEMENT * k) throw Error('interleaved'); const s = o + (v.byteOffset || 0) + (a.byteOffset || 0); return new C(b.buffer.slice(b.byteOffset + s, b.byteOffset + s + a.count * k * C.BYTES_PER_ELEMENT)); };
  const ia = j.accessors[pr.indices], idx = Uint32Array.from(acc(pr.indices, ia.componentType === 5125 ? Uint32Array : Uint16Array, 1)), pos = acc(pr.attributes.POSITION, Float32Array, 3), uv = acc(pr.attributes.TEXCOORD_0, Float32Array, 2), nor = acc(pr.attributes.NORMAL, Float32Array, 3);
  const at = new Float32Array(pos.length / 3 * 5); for (let i = 0; i < pos.length / 3; i++) at.set([uv[i * 2], uv[i * 2 + 1], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], i * 5);
  const [out, err] = S.simplifyWithAttributes(idx, pos, 3, at, 5, [1, 1, 0.3, 0.3, 0.3], null, 18000, 0.02, []);
  if (pos.length / 3 > 65535) throw Error('too many vertices'); fs.writeFileSync(`public/models/${n}.lod.bin`, Uint16Array.from(out)); console.log(n, idx.length / 3, '->', out.length / 3, 'vertices', pos.length / 3, '->', new Set(out).size, 'error', err);
}
