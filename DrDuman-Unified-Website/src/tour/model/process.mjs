import fs from 'node:fs';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const pick = JSON.parse(fs.readFileSync('../bp/pick.json'));
const budget = (n, p) => p.startsWith('v_') ? (p === 'v_c1' || p[2] === 'c' ? 2800 : 3600) : p.startsWith('d_') ? 500 : ({ skull: 900, teeth: 110, ribs: 900, cart: 260, sacrum: 5000, scapula: 3600, clavicle: 1400, humerus: 3200, forearm: 1700, hand: 280, pelvis: 6500, femur: 7000, tibia: 4600, fibula: 1300, patella: 1000, foot: 420 })[p.replace(/[LR]$/, '')] || 800;

function load(id) {
  const b = fs.readFileSync(`../bp/stl/${id}.stl`), n = b.readUInt32LE(80);
  const map = new Map(), pos = [], idx = new Uint32Array(n * 3);
  for (let i = 0, o = 84; i < n; i++, o += 50) for (let k = 0; k < 3; k++) {
    const x = b.readFloatLE(o + 12 + k * 12), y = b.readFloatLE(o + 16 + k * 12), z = b.readFloatLE(o + 20 + k * 12);
    const key = `${Math.round(x * 500)},${Math.round(y * 500)},${Math.round(z * 500)}`;
    let v = map.get(key); if (v === undefined) { v = pos.length / 3; map.set(key, v); pos.push(x, z, -y); } // z-up -> y-up
    idx[i * 3 + k] = v;
  }
  const good = []; for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1] && idx[i + 1] !== idx[i + 2] && idx[i] !== idx[i + 2]) good.push(idx[i], idx[i + 1], idx[i + 2]);
  return { pos: new Float32Array(pos), idx: new Uint32Array(good) };
}
function normals({ pos, idx }) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g.attributes.normal.array;
}
function compact(pos, nor, idx) {
  const m = new Map(), p = [], q = [], out = new Uint32Array(idx.length);
  idx.forEach((v, i) => { let w = m.get(v); if (w === undefined) { w = p.length / 3; m.set(v, w); p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); q.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); } out[i] = w; });
  return { pos: p, nor: q, idx: Array.from(out) };
}
const parts = {};
for (const [id, name, part] of pick) {
  const m = load(id), nor = normals(m), target = budget(name, part) * 3;
  let idx = m.idx; if (idx.length > target) [idx] = MeshoptSimplifier.simplify(m.idx, m.pos, 3, target, 0.02, ['LockBorder'].slice(1));
  const c = compact(m.pos, nor, idx);
  const P = parts[part] ||= { pos: [], nor: [], idx: [] }, base = P.pos.length / 3;
  for (const v of c.pos) P.pos.push(v); for (const v of c.nor) P.nor.push(v); for (const v of c.idx) P.idx.push(v + base);
}
// Recentre: x=0 midline, feet at y=0, decimetres.
const box = new THREE.Box3(); for (const p of Object.values(parts)) for (let i = 0; i < p.pos.length; i += 3) box.expandByPoint(new THREE.Vector3(p.pos[i], p.pos[i + 1], p.pos[i + 2]));
const sb = new THREE.Box3(); for (const k of ['sacrum', 'v_l5', 'v_t6']) for (let i = 0; i < parts[k].pos.length; i += 3) sb.expandByPoint(new THREE.Vector3(...parts[k].pos.slice(i, i + 3)));
const cx = (sb.min.x + sb.max.x) / 2, cz = (box.min.z + box.max.z) / 2, S = .01;
for (const p of Object.values(parts)) for (let i = 0; i < p.pos.length; i += 3) { p.pos[i] = (p.pos[i] - cx) * S; p.pos[i + 1] = (p.pos[i + 1] - box.min.y) * S; p.pos[i + 2] = (p.pos[i + 2] - cz) * S; }
console.log('size', box.getSize(new THREE.Vector3()).multiplyScalar(S));

// Cut each femur across the shaft.
const cuts = {};
for (const s of ['L', 'R']) {
  const f = parts['femur' + s], n = f.pos.length / 3; let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { lo = Math.min(lo, f.pos[i * 3 + 1]); hi = Math.max(hi, f.pos[i * 3 + 1]); }
  const cen = t => { const y = lo + (hi - lo) * t, a = [0, 0, 0]; let k = 0; for (let i = 0; i < n; i++) if (Math.abs(f.pos[i * 3 + 1] - y) < (hi - lo) * .04) { a[0] += f.pos[i * 3]; a[1] += f.pos[i * 3 + 1]; a[2] += f.pos[i * 3 + 2]; k++; } return new THREE.Vector3(...a.map(v => v / k)); };
  const axis = cen(.68).sub(cen(.45)).normalize(), o = cen(.56), d = i => (f.pos[i * 3] - o.x) * axis.x + (f.pos[i * 3 + 1] - o.y) * axis.y + (f.pos[i * 3 + 2] - o.z) * axis.z;
  const mk = () => ({ pos: [], nor: [], idx: [], m: new Map() }), U = mk(), D = mk(), segs = [];
  const put = (P, key, p, q) => { let v = P.m.get(key); if (v === undefined) { v = P.pos.length / 3; P.m.set(key, v); P.pos.push(...p); P.nor.push(...q); } return v; };
  const vert = i => [f.pos.slice(i * 3, i * 3 + 3), f.nor.slice(i * 3, i * 3 + 3)];
  for (let t = 0; t < f.idx.length; t += 3) {
    const v = [f.idx[t], f.idx[t + 1], f.idx[t + 2]], dd = v.map(d);
    const poly = { u: [], d: [] }, cross = [];
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3], da = dd[k], db = dd[(k + 1) % 3];
      (da >= 0 ? poly.u : poly.d).push(['' + a, ...vert(a)]);
      if ((da >= 0) !== (db >= 0)) { const r = da / (da - db), [pa, na] = vert(a), [pb, nb] = vert(b), e = [`${Math.min(a, b)}_${Math.max(a, b)}`, pa.map((x, j) => x + (pb[j] - x) * r), na.map((x, j) => x + (nb[j] - x) * r)]; poly.u.push(e); poly.d.push(e); cross.push(e); }
    }
    for (const [P, q] of [[U, poly.u], [D, poly.d]]) for (let k = 1; k + 1 < q.length; k++) P.idx.push(put(P, ...q[0]), put(P, ...q[k]), put(P, ...q[k + 1]));
    if (cross.length === 2) segs.push(cross);
  }
  const adj = new Map(); for (const [a, b] of segs) { for (const [x, y] of [[a, b], [b, a]]) { if (!adj.has(x[0])) adj.set(x[0], { p: x[1], n: [] }); adj.get(x[0]).n.push(y[0]); } }
  const loops = [], seen = new Set(); for (const k0 of adj.keys()) { if (seen.has(k0)) continue; const L = []; let k = k0; while (k && !seen.has(k)) { seen.add(k); L.push(adj.get(k).p); k = adj.get(k).n.find(x => !seen.has(x)); } loops.push(L); }
  loops.sort((a, b) => b.length - a.length);
  const per = L => { const q = L.map(p => new THREE.Vector3(...p)); return new THREE.Box3().setFromPoints(q).getSize(new THREE.Vector3()).length(); };
  loops.sort((a, b) => per(b) - per(a)); console.log(s, 'loops', loops.map(l => l.length + ':' + per(l).toFixed(3)), 'axis', axis.toArray().map(x => x.toFixed(3)), 'o', o.toArray().map(x => +x.toFixed(2)));
  delete U.m; delete D.m; parts['femurU' + s] = U; parts['femurD' + s] = D; delete parts['femur' + s];
  cuts[s] = { axis: axis.toArray(), o: o.toArray(), loops: loops.slice(0, 2).map(l => l.map(p => p.map(x => +x.toFixed(4)))) };
}

// Ambient occlusion, ray traced against the whole skeleton.
const all = { p: [], i: [] }; for (const [k, p] of Object.entries(parts)) { const b = all.p.length / 3; for (const v of p.pos) all.p.push(v); for (const v of p.idx) all.i.push(v + b); }
const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(all.p), 3)); G.setIndex(all.i);
const bvh = new MeshBVH(G), RAYS = 72, R = 1.1, ray = new THREE.Ray(), N = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), dirs = [];
for (let i = 0; i < RAYS; i++) { const u = (i + .5) / RAYS, a = i * 2.399963, r = Math.sqrt(u); dirs.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); }
let t0 = Date.now(), verts = 0, tris = 0;
for (const p of Object.values(parts)) {
  const n = p.pos.length / 3; p.ao = new Uint8Array(n); verts += n; tris += p.idx.length / 3;
  for (let i = 0; i < n; i++) {
    N.fromArray(p.nor, i * 3).normalize(); T.set(Math.abs(N.y) > .9 ? 1 : 0, Math.abs(N.y) > .9 ? 0 : 1, 0).cross(N).normalize(); B.crossVectors(N, T);
    let o = 0; for (const d of dirs) {
      ray.direction.set(0, 0, 0).addScaledVector(T, d[0]).addScaledVector(B, d[1]).addScaledVector(N, d[2]);
      ray.origin.fromArray(p.pos, i * 3).addScaledVector(N, .012);
      const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, R); if (h) o += Math.pow(1 - h.distance / R, .6);
    }
    p.ao[i] = Math.round(255 * (1 - o / RAYS));
  }
}
console.log({ verts, tris, aoSec: (Date.now() - t0) / 1000 });

// Pack
const H = 20, head = { scale: H / 32767, parts: {}, cuts }, chunks = []; let off = 0;
const add = u8 => { chunks.push(Buffer.from(u8)); const o = off; off += u8.length; return [o, u8.length]; };
for (const [k, p] of Object.entries(parts)) {
  let idx = new Uint32Array(p.idx); const n0 = p.pos.length / 3;
  const [remap, count] = MeshoptEncoder.reorderMesh(idx, true, true);
  const vb = new ArrayBuffer(count * 12), dv = new DataView(vb), bb = new THREE.Box3();
  for (let i = 0; i < n0; i++) { const j = remap[i]; if (j === 0xffffffff) continue; N.fromArray(p.nor, i * 3).normalize(); bb.expandByPoint(T.fromArray(p.pos, i * 3));
    for (let c = 0; c < 3; c++) { dv.setInt16(j * 12 + c * 2, Math.round(p.pos[i * 3 + c] / H * 32767), true); dv.setInt8(j * 12 + 8 + c, Math.round(N.getComponent(c) * 127)); } dv.setUint16(j * 12 + 6, p.ao[i] * 257, true); }
  const v = add(MeshoptEncoder.encodeVertexBuffer(new Uint8Array(vb), count, 12));
  const ib = add(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer, idx.byteOffset, idx.byteLength), idx.length, 4));
  head.parts[k] = { v, n: count, i: ib, m: idx.length, min: bb.min.toArray().map(x => +x.toFixed(3)), max: bb.max.toArray().map(x => +x.toFixed(3)) };
}
const bin = Buffer.concat(chunks);
fs.writeFileSync('skeleton-data.js', `/* Skeleton geometry adapted from BodyParts3D, (c) The Database Center for Life Science, licensed under CC Attribution-Share Alike 2.1 Japan. Simplified and repacked; this file is shared under the same licence. */\nwindow.__SKELETON=${JSON.stringify(head)};window.__SKELETON.b64="${bin.toString('base64')}";`);
fs.writeFileSync('head.json', JSON.stringify(head.parts)); console.log('bytes', bin.length, 'js', fs.statSync('skeleton-data.js').size);
