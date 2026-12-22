// Scroll-driven tour of a real skeleton.
// Geometry: BodyParts3D (CC BY-SA 2.1 JP), packed in skeleton-data.js.
import * as THREE from 'three';
import Lenis from 'lenis';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const host = document.querySelector('[data-stage]');
const D = window.__SKELETON;
// The tour only moves when the visitor scrolls, so it is on for everyone. Visitors whose system asks
// for reduced motion get a visible switch that turns it into plain cuts between stops.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const saved = () => { try { return localStorage.getItem('tour-motion'); } catch { return null; } };
let calm = reduce && saved() === 'off';
const rtl = document.documentElement.dir === 'rtl';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;

const VERT = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10', 't11', 't12', 'l1', 'l2', 'l3', 'l4', 'l5'];
const ALL = { spine: 1, ribs: 1, skull: 1, shoulderR: 1, shoulderL: 1, armR: 1, armL: 1, hip: 1, femur: 1, knee: 1, shin: 1, foot: 1 };

// Which group each bone belongs to, for focus.
function groupOf(k) {
  if (/^[vd]_/.test(k) || k === 'sacrum') return 'spine';
  if (k === 'ribs' || k === 'cart') return 'ribs';
  if (k === 'skull' || k === 'teeth') return 'skull';
  const s = k.slice(-1), n = k.slice(0, -1);
  if (n === 'scapula' || n === 'clavicle') return 'shoulder' + s;
  if (n === 'humerus' || n === 'forearm' || n === 'hand') return 'arm' + s;
  return { pelvis: 'hip', femurU: 'femur', femurD: 'femur', patella: 'knee', tibia: 'shin', fibula: 'shin', foot: 'foot' }[n];
}

// Camera stops. az 0 looks at the front, negative az is the patient's right side.
// one: how far the left leg drops back. lit: groups in full light. hot: brass highlight. Everything else falls back to a dim film.
const STOPS = {
  hero: [{ p: 0, at: [0, 12.35, -0.35], az: -3.72, el: 0.02, d: 12.6, lit: { spine: 1, ribs: .55, shoulderL: .5, shoulderR: .5, skull: .3, hip: .4, armL: .25, armR: .25 }, hot: { spine: .55 } }],
  spine: [
    { p: 0, at: [0, 14.0, -0.55], az: -3.6, el: 0.08, d: 5.2, f: 3, open: 1, lit: { spine: 1, ribs: .08, skull: .15 } },
    { p: .5, at: [0, 11.9, -0.7], az: -2.75, el: 0.02, d: 5.6, f: 12, open: 1, lit: { spine: 1, ribs: .12 } },
    { p: 1, at: [0, 9.5, -0.45], az: -2.2, el: -0.02, d: 6.2, f: 21, open: 1, lit: { spine: 1, hip: .25 } }],
  shoulder: [{ p: 0, at: [-1.55, 12.9, -0.5], az: -1.05, el: 0.1, d: 6.8, lit: { shoulderR: 1, armR: 1, ribs: .2 } }, { p: 1, at: [-1.55, 12.9, -0.5], az: -0.45, el: 0.08, d: 6.2, lit: { shoulderR: 1, armR: 1, ribs: .2 } }],
  fractures: [{ p: 0, at: [-2.35, 9.7, 0], az: -0.95, el: 0.05, d: 9.4, lit: { armR: 1, shoulderR: .25 } }, { p: 1, at: [-2.6, 8.2, 0.1], az: -0.55, el: 0.05, d: 7.4, lit: { armR: 1 } }],
  hip: [{ one: 0.55, p: 0, at: [-0.75, 8.5, -0.25], az: -0.75, el: 0.08, d: 7, lit: { hip: 1, femur: 1, spine: .25 } }, { one: 0.55, p: 1, at: [-0.75, 8.45, -0.25], az: -0.2, el: 0.06, d: 6.4, lit: { hip: 1, femur: 1, spine: .25 } }],
  limb: [{ p: 0, at: [0, 6.2, -0.25], az: 0.3, el: 0.03, d: 13.5, grow: 0, lit: { femur: 1, hip: .3, knee: .6, shin: .6 } }, { p: .12, at: [0, 6.2, -0.25], az: 0.3, el: 0.03, d: 13.2, grow: 0, lit: { femur: 1, hip: .3, knee: .5, shin: .5 } }, { p: .88, at: [0, 6.2, -0.25], az: 0.12, el: 0.03, d: 12.4, grow: 1, lit: { femur: 1, hip: .3, knee: .5, shin: .5 } }, { p: 1, at: [0, 6.2, -0.25], az: 0.08, el: 0.03, d: 12.4, grow: 1, lit: { femur: 1, hip: .3, knee: .5, shin: .5 } }],
  knee: [{ one: 1, p: 0, at: [-0.8, 4.1, -0.35], az: -0.35, el: 0.12, d: 5.4, lit: { knee: 1, femur: 1, shin: 1 } }, { one: 1, p: 1, at: [-0.8, 4.1, -0.35], az: -1.05, el: 0.08, d: 5, lit: { knee: 1, femur: 1, shin: 1 } }],
  foot: [{ one: 1, p: 0, at: [-1.0, 0.55, 0.1], az: -1.35, el: 0.22, d: 5.4, lit: { foot: 1, shin: 1 } }, { one: 1, p: 1, at: [-1.0, 0.5, 0.15], az: -0.7, el: 0.4, d: 5, lit: { foot: 1, shin: 1 } }],
  whole: [{ p: 0, at: [0, 8.75, 0], az: 0.2, el: 0.02, d: 42, lit: ALL }],
};
STOPS.cover = [{ p: 0, at: [0, 11.2, -0.3], az: -3.3, el: 0.06, d: 27, lit: { spine: .35, ribs: .12, hip: .1 }, hot: { spine: .2 } }];

// One stop per complaint. Each inherits the light of its chapter and adds a camera, a pin on the exact spot (pt)
// and, where it helps, a small change to the model: bend (scoliosis), hump (kyphosis), slip, lux (shoulder out of joint).
// glow lights single bones in brass. The drawings are illustrative, not diagnostic.
const ITEMS = {
  spine: {
    scoliosis: { at: [0, 11.5, -0.6], az: -3.14, el: 0.03, d: 10.5, open: 0, bend: 1, lit: { spine: 1, ribs: .07, hip: .3, skull: .2 }, hot: { spine: .3 } },
    kyphosis: { at: [0, 12.2, -0.6], az: -2.45, el: 0.05, d: 9.2, open: 0, hump: 1, lit: { spine: 1, ribs: .07, skull: .25 }, hot: { spine: .3 } },
    stenosis: { at: [0, 9.6, -0.45], az: -2.7, el: 0.02, d: 4.6, open: 1, f: 22.5, lit: { spine: 1, hip: .2 }, glow: { d_l4: 1, d_l3: .5 }, pt: [0, 9.56, -0.62], pin: 1 },
    spondylolisthesis: { at: [0, 9.6, -0.4], az: -2.25, el: 0.03, d: 5.2, open: 0, slip: 1, lit: { spine: 1, hip: .2 }, glow: { v_l4: 1 }, pt: [-0.1, 9.72, -0.72], pin: 1 },
    'spine-fractures': { at: [0, 10.85, -0.5], az: -3.0, el: 0.02, d: 5, open: .7, f: 18, lit: { spine: 1, ribs: .1 }, pt: [0, 10.92, -0.8], pin: 1 },
  },
  shoulder: {
    'rotator-cuff': { at: [-1.75, 13.2, -0.4], az: -0.95, el: 0.42, d: 4.3, glow: { humerusR: .3 }, pt: [-1.98, 13.42, -0.36], pin: 1 },
    'frozen-shoulder': { at: [-1.7, 13.1, -0.4], az: -0.3, el: 0.05, d: 4.5, pt: [-1.6, 13.16, -0.28], pin: 1 },
    'shoulder-dislocation': { at: [-1.7, 13.0, -0.3], az: 0.12, el: -0.08, d: 4.7, lux: 1, glow: { humerusR: .45 }, pt: [-1.5, 13.0, -0.22], pin: 1 },
    'shoulder-replacement': { at: [-1.72, 13.2, -0.35], az: -0.6, el: 0.16, d: 3.9, glow: { humerusR: .55, scapulaR: .25 }, pt: [-1.74, 13.24, -0.24], pin: 1 },
  },
  hip: {
    'hip-replacement': { at: [-0.9, 8.3, -0.2], az: -0.3, el: 0.05, d: 4.7, glow: { femurUR: .5, pelvisR: .2 }, pt: [-0.9, 8.26, -0.12], pin: 1 },
    'hip-fractures': { at: [-1.05, 8.1, -0.2], az: 0.16, el: -0.04, d: 4.2, glow: { femurUR: .3 }, pt: [-1.12, 8.06, -0.14], pin: 1 },
  },
  knee: {
    'knee-replacement': { at: [-0.78, 4.15, -0.3], az: -0.12, el: 0.05, d: 4.3, glow: { femurDR: .35, tibiaR: .35 }, pt: [-0.78, 4.08, -0.14], pin: 1 },
    'partial-knee': { at: [-0.7, 4.1, -0.35], az: 0.55, el: 0.04, d: 4, glow: { tibiaR: .3 }, pt: [-0.52, 4.09, -0.3], pin: 1 },
    meniscus: { at: [-0.8, 4.1, -0.38], az: -1.0, el: 0.3, d: 3.9, pt: [-1.0, 4.09, -0.36], pin: 1 },
    cartilage: { at: [-0.8, 4.2, -0.3], az: -1.45, el: 0.02, d: 3.9, glow: { femurDR: .4 }, pt: [-0.98, 4.24, -0.2], pin: 1 },
    acl: { at: [-0.78, 4.15, -0.4], az: -2.75, el: 0.06, d: 4.1, pt: [-0.76, 4.16, -0.55], pin: 1 },
  },
  foot: {
    'hallux-valgus': { at: [-0.9, 0.2, 0.5], az: 0.5, el: 0.72, d: 4.5, glow: { footR: .25 }, pt: [-0.7, 0.16, 0.74], pin: 1 },
    'hallux-rigidus': { at: [-0.85, 0.25, 0.6], az: 1.3, el: 0.14, d: 3.7, pt: [-0.66, 0.2, 0.76], pin: 1 },
    'ankle-arthroscopy': { at: [-0.88, 0.75, -0.25], az: -0.5, el: 0.16, d: 4.1, pt: [-0.86, 0.74, -0.16], pin: 1 },
  },
  fractures: {
    _intro: { at: [-0.6, 8.6, 0], az: -0.35, el: 0.03, d: 25, lit: { ...ALL, skull: .5, ribs: .5 } },
    'clavicle-shoulder': { at: [-0.9, 13.4, 0], az: -0.25, el: 0.26, d: 4.8, lit: { shoulderR: 1, armR: .6, ribs: .2 }, glow: { clavicleR: .6 }, pt: [-0.85, 13.56, 0.16], pin: 1 },
    'arm-wrist': { at: [-2.4, 8.9, 0], az: -0.7, el: 0.05, d: 5.4, lit: { armR: 1 }, glow: { forearmR: .45 }, pt: [-2.45, 8.42, 0.02], pin: 1 },
    'femur-patella': { at: [-0.85, 5.6, -0.3], az: -0.5, el: 0.04, d: 7.2, one: .85, lit: { femur: 1, knee: 1, hip: .3, shin: .3 }, pt: [-0.98, 6.0, -0.16], pin: 1 },
    'tibia-fibula': { at: [-0.8, 2.4, -0.4], az: -0.4, el: 0.05, d: 6.6, one: 1, lit: { shin: 1, knee: .5, foot: .5 }, pt: [-0.78, 2.5, -0.2], pin: 1 },
    'ankle-heel': { at: [-1.0, 0.55, -0.1], az: -1.9, el: 0.16, d: 5.6, one: 1, lit: { foot: 1, shin: 1 }, pt: [-1.02, 0.3, -0.82], pin: 1 },
  },
};
const GLOW = [...new Set(Object.values(ITEMS).flatMap(c => Object.values(c)).flatMap(i => Object.keys(i.glow || {})))];
const norm = f => ({ one: 0, open: 0, f: 12, grow: 0, bend: 0, hump: 0, slip: 0, lux: 0, pin: 0, hot: {}, glow: {}, ...f, pt: f.pt || f.at });
const INTRO = .3, REACH = .45; // share of one complaint's scroll spent on the chapter title, and on travelling to a spot

function decode() {
  const bin = Uint8Array.from(atob(D.b64), c => c.charCodeAt(0)), out = {};
  for (const [k, p] of Object.entries(D.parts)) {
    const vb = new Uint8Array(p.n * 12), ib = new Uint8Array(p.m * 4);
    MeshoptDecoder.decodeVertexBuffer(vb, p.n, 12, bin.subarray(p.v[0], p.v[0] + p.v[1]));
    MeshoptDecoder.decodeIndexBuffer(ib, p.m, 4, bin.subarray(p.i[0], p.i[0] + p.i[1]));
    const g = new THREE.BufferGeometry(), s = D.scale * 32767;
    const i16 = new THREE.InterleavedBuffer(new Int16Array(vb.buffer), 6), u16 = new THREE.InterleavedBuffer(new Uint16Array(vb.buffer), 6), i8 = new THREE.InterleavedBuffer(new Int8Array(vb.buffer), 12);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(i16, 3, 0, true));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(i8, 3, 8, true));
    g.setAttribute('aAo', new THREE.InterleavedBufferAttribute(u16, 1, 3, true));
    g.setIndex(new THREE.BufferAttribute(p.n < 65536 ? new Uint16Array(new Uint32Array(ib.buffer)) : new Uint32Array(ib.buffer), 1));
    const a = new THREE.Vector3(...p.min), b = new THREE.Vector3(...p.max);
    g.boundingSphere = new THREE.Sphere(a.clone().add(b).multiplyScalar(.5 / s), a.distanceTo(b) * .5 / s);
    out[k] = g;
  }
  return out;
}

const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return n3(p)*.55+n3(p*2.7)*.28+n3(p*7.1)*.17;}`;

// The bone grain is baked once into a small tiling 3D texture (gradient in rgb, value in a).
// One texture read replaces dozens of noise evaluations per pixel.
function grain() {
  const N = 64, v = new Float32Array(N * N * N); let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [L, w] of [[8, .55], [16, .29], [32, .16]]) {
    const c = Float32Array.from({ length: L * L * L }, rnd), k = N / L;
    const ax = Array.from({ length: N }, (_, i) => { const a = Math.floor(i / k), f = i / k - a; return [a, (a + 1) % L, f * f * (3 - 2 * f)]; });
    for (let z = 0, n = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, n++) {
      const [x0, x1, fx] = ax[x], [y0, y1, fy] = ax[y], [z0, z1, fz] = ax[z], q = (a, b, d) => c[(d * L + b) * L + a];
      v[n] += w * mix(mix(mix(q(x0, y0, z0), q(x1, y0, z0), fx), mix(q(x0, y1, z0), q(x1, y1, z0), fx), fy), mix(mix(q(x0, y0, z1), q(x1, y0, z1), fx), mix(q(x0, y1, z1), q(x1, y1, z1), fx), fy), fz);
    }
  }
  const d = new Uint8Array(N * N * N * 4), at = (x, y, z) => v[(((z + N) % N) * N + (y + N) % N) * N + (x + N) % N], e = t => Math.round(clamp(t * .5 + .5) * 255);
  for (let z = 0, n = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, n += 4) {
    d[n] = e((at(x + 1, y, z) - at(x - 1, y, z)) * 4); d[n + 1] = e((at(x, y + 1, z) - at(x, y - 1, z)) * 4); d[n + 2] = e((at(x, y, z + 1) - at(x, y, z - 1)) * 4); d[n + 3] = Math.round(clamp(v[n / 4]) * 255);
  }
  const t = new THREE.Data3DTexture(d, N, N, N);
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
const GRAIN = { value: null };
const SPOT = { value: new THREE.Vector4(0, 0, 0, 0) }; // the sore area, lit on the bone itself: xyz and strength
const NM = { value: new THREE.Matrix3() }; // bones never rotate, so one matrix serves them all
function boneMaterial(kind) {
  const m = new THREE.MeshStandardMaterial({ roughness: kind === 'disc' ? .42 : .62, metalness: 0 });
  m.userData.u = { uLit: { value: 1 }, uHot: { value: 0 } };
  const soft = kind === 'disc' ? 1 : kind === 'cart' ? .7 : 0;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u, { uSoft: { value: soft }, uNM: NM, uGrain: GRAIN, uSpot: SPOT });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAo;varying float vAo;varying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo=aAo;vP=position*20.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;varying vec3 vP;uniform float uLit,uHot,uSoft;uniform mat3 uNM;uniform mediump sampler3D uGrain;uniform vec4 uSpot;')
      .replace('#include <color_fragment>', `#include <color_fragment>
float occ=smoothstep(.08,.86,vAo);float g=texture(uGrain,vP*vec3(.375,.2,.375)).a;vec4 fine=texture(uGrain,vP*vec3(1.7,.95,1.7));float pore=fine.a;
vec3 ivory=mix(vec3(.86,.77,.61),vec3(.95,.89,.78),smoothstep(.2,.75,g));ivory*=mix(.86,1.04,pore);
ivory=mix(ivory,vec3(.62,.72,.80),uSoft*.75);
ivory=mix(vec3(.36,.19,.10)*ivory*1.3,ivory,mix(.25,1.,occ));
diffuseColor.rgb=mix(ivory,vec3(.93,.60,.17)*mix(.7,1.1,pore),uHot*.85);
float sore=uSpot.w*smoothstep(.46,.06,distance(vP,uSpot.xyz));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.16,.10)*mix(.8,1.1,pore),sore*.82);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal=normalize(normal-uNM*((fine.rgb-.5)*.62*(1.-uSoft*.8)));`)
      // Bones that are faded to film skip the lighting altogether.
      .replace('#include <lights_fragment_begin>', 'if(uLit>.004){\n#include <lights_fragment_begin>').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n}')
      .replace('#include <opaque_fragment>', `float shade=mix(.16,1.,occ);outgoingLight*=shade;outgoingLight+=vec3(.95,.20,.08)*sore*sore*.5;
float rim=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.4);
vec3 film=vec3(.020,.034,.072)+vec3(.12,.21,.40)*rim*.85*shade+vec3(.05,.08,.15)*shade*.35;
outgoingLight=mix(film,outgoingLight,uLit);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'bone';
  return m;
}

// Soft studio: one large warm key, a cool fill, thin strips for the rims.
function studio(renderer) {
  const s = new THREE.Scene(), box = (c, i, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0x0a1122);
  box(0xfff0dc, 7, 7, 7, [-7, 7, 6]); box(0x8fb2ff, 2.2, 9, 5, [8, 1, 4]); box(0xffffff, 5, 1.6, 12, [7, 3, -8]); box(0xbcd0ff, 4, 1.6, 12, [-8, 2, -7]);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .035).texture; g.dispose(); return t;
}

// The cut faces and the new bone that grows between them.
function femurGap(side) {
  const c = D.cuts[side], axis = new THREE.Vector3(...c.axis), o = new THREE.Vector3(...c.o), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis), qi = q.clone().invert();
  const loop = c.loops[0].map(p => new THREE.Vector3(...p).sub(o).applyQuaternion(qi)), n = loop.length;
  const mid = loop.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(n);
  const rings = [[1, [.93, .86, .72]], [.62, [.88, .78, .60]], [.56, [.42, .16, .10]], [0, [.50, .20, .12]]];
  const pos = [], col = [], idx = [];
  rings.forEach(([r, k]) => loop.forEach(p => { pos.push(mid.x + (p.x - mid.x) * r, 0, mid.z + (p.z - mid.z) * r); col.push(...k); }));
  for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  const face = new THREE.BufferGeometry(); face.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); face.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); face.setIndex(idx); face.computeVertexNormals();
  const fm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide });
  const top = new THREE.Mesh(face, fm), bottom = new THREE.Mesh(face, fm);
  const wp = [], wi = [], H = 24;
  for (let h = 0; h <= H; h++) { const t = h / H, pinch = 1 - .05 * Math.sin(Math.PI * t); loop.forEach(p => wp.push(mid.x + (p.x - mid.x) * .97 * pinch, t, mid.z + (p.z - mid.z) * .97 * pinch)); }
  for (let h = 0; h < H; h++) for (let i = 0; i < n; i++) { const a = h * n + i, b = h * n + (i + 1) % n; wi.push(a, b, a + n, b, b + n, a + n); }
  const wall = new THREE.BufferGeometry(); wall.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wall.setIndex(wi); wall.computeVertexNormals();
  const cm = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uGap: { value: 0 } },
    vertexShader: 'varying vec3 vP;varying vec3 vN;varying vec3 vV;void main(){vP=position;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader: `varying vec3 vP;varying vec3 vN;varying vec3 vV;uniform float uGap;${NOISE}
void main(){float a=atan(vP.z,vP.x);float strands=n3(vec3(cos(a)*16.,vP.y*uGap*2.2,sin(a)*16.))*.65+n3(vec3(cos(a)*38.,vP.y*uGap*5.,sin(a)*38.))*.35;
float edge=abs(vP.y-.5)*2.;float dense=smoothstep(.30,.72,strands+edge*.30);
float rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.);
vec3 c=mix(vec3(.58,.33,.10),vec3(.93,.66,.28),dense)+rim*vec3(.5,.34,.12);
c*=mix(.38,1.08,pow(abs(dot(normalize(vN),normalize(vV))),.8));
gl_FragColor=vec4(c,mix(.62,.97,dense)*smoothstep(0.,.05,uGap));
#include <colorspace_fragment>
}` });
  const callus = new THREE.Mesh(wall, cm);
  const g = new THREE.Group(); g.position.copy(o); g.quaternion.copy(q); g.add(top, bottom, callus);
  const set = (gap, y) => { g.position.set(o.x, o.y + y, o.z); bottom.position.y = -gap; callus.position.y = -gap; callus.scale.y = Math.max(gap, .0001); cm.uniforms.uGap.value = gap; g.visible = gap > .002; };
  return { g, axis, set };
}

function start() {
  const mode = host.dataset.stage; // "tour" or "limb"
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const small = matchMedia('(max-width: 800px)');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 120);
  scene.environment = studio(renderer); GRAIN.value = grain(); scene.environmentIntensity = .62;
  const key = new THREE.DirectionalLight(0xfff1df, 2.1), rimA = new THREE.DirectionalLight(0xa9c4ff, 2.4), rimB = new THREE.DirectionalLight(0xffd9a0, 1.1);
  const rig = new THREE.Group(); rig.add(key, rimA, rimB, key.target, rimA.target, rimB.target); scene.add(rig);
  key.position.set(-4, 5, 5); rimA.position.set(6, 3, -5); rimB.position.set(-6, 1, -5);

  const geo = decode(), bones = [], size = D.scale * 32767;
  for (const [k, g] of Object.entries(geo)) {
    const m = new THREE.Mesh(g, boneMaterial(/^d_/.test(k) ? 'disc' : k === 'cart' ? 'cart' : 'bone'));
    m.scale.setScalar(size); scene.add(m);
    const vi = /^[vd]_/.test(k) ? VERT.indexOf(k.slice(2)) + (k[0] === 'd' ? .5 : 0) : null;
    bones.push({ leftLeg: /^(femur[UD]|patella|tibia|fibula|foot)L$/.test(k), k, m, group: groupOf(k), vi, u: m.material.userData.u });
  }
  const gaps = { L: femurGap('L'), R: femurGap('R') }; scene.add(gaps.L.g, gaps.R.g);

  // Offsets: vertebrae part around the one in view, legs lengthen with grow.
  const W = 2.1, erf = x => { const t = 1 / (1 + .5 * Math.abs(x)), r = 1 - t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (.37409196 + t * (.09678418 + t * (-.18628806 + t * (.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-.82215223 + t * .17087277))))))))); return x >= 0 ? r : -r; };
  const SPREAD = .115, spineY = (i, s) => -s.open * SPREAD * W * .886 * erf((i - s.f) / W);
  const GROW = .9; // drawn larger than life so it reads on screen; the caption carries the real figure
  function pose(s) {
    const gap = s.grow * GROW, low = spineY(26, s);
    for (const b of bones) {
      let y = 0, x = 0, z = 0;
      if (b.vi !== null) y = spineY(b.vi, s);
      else if (b.group === 'spine' || b.group === 'hip' || ['femur', 'knee', 'shin', 'foot'].includes(b.group)) y = low;
      else if (b.group === 'skull') y = spineY(-1, s);
      else y = spineY(b.group === 'ribs' ? 13 : 8, s);
      if (b.vi !== null) {
        const v = b.vi, e = (c, w) => Math.exp(-Math.pow((v - c) / w, 2));
        x -= s.bend * (.44 * e(13.5, 3.4) - .27 * e(20.5, 2.3));
        z -= s.hump * .36 * e(11.5, 3.6);
        if (v <= 22) z += s.slip * .15 * e(22, 5);
      }
      if (s.lux && /^(humerus|forearm|hand)R$/.test(b.k)) { x += .1 * s.lux; y -= .24 * s.lux; z += .24 * s.lux; }
      if (/^(femurD|patella|tibia|fibula|foot)/.test(b.k)) { const a = gaps[b.k.slice(-1)].axis; x -= a.x * gap; y -= a.y * gap; z -= a.z * gap; }
      b.m.position.set(x, y, z);
      b.u.uLit.value = (s.lit[b.group] || 0) * (b.leftLeg ? 1 - .94 * s.one : 1); b.u.uHot.value = Math.max(s.hot[b.group] || 0, s.glow[b.k] || 0);
      if (b.group === 'spine' && s.open > 0 && b.vi !== null && b.k[0] === 'v') b.u.uHot.value = Math.max(b.u.uHot.value, s.open * .9 * Math.exp(-Math.pow((b.vi - s.f) / .75, 2)));
    }
    gaps.L.set(gap, low); gaps.R.set(gap, low);
  }

  // A stop as a flat list of numbers, so one smooth curve can run through all of them.
  const NUM = ['az', 'el', 'd', 'open', 'f', 'grow', 'one', 'bend', 'hump', 'slip', 'lux', 'pin'], KEYS = Object.keys(ALL), N0 = 6 + NUM.length, NK = KEYS.length;
  const flat = s => [...s.at, ...s.pt, ...NUM.map(k => s[k]), ...KEYS.map(k => s.lit[k] || 0), ...KEYS.map(k => s.hot[k] || 0), ...GLOW.map(k => s.glow[k] || 0)];
  const cur = { at: [0, 0, 0], pt: [0, 0, 0], lit: {}, hot: {}, glow: {} };
  const unflat = v => { for (let i = 0; i < 3; i++) { cur.at[i] = v[i]; cur.pt[i] = v[3 + i]; } NUM.forEach((k, i) => cur[k] = v[6 + i]); KEYS.forEach((k, i) => { cur.lit[k] = v[N0 + i]; cur.hot[k] = v[N0 + NK + i]; }); GLOW.forEach((k, i) => cur.glow[k] = v[N0 + 2 * NK + i]); return cur; };
  const pin = document.createElement('i'), spot = new THREE.Vector3(); pin.className = 'pin'; pin.setAttribute('aria-hidden', 'true'); const card = document.createElement('div'); card.className = 'spot-card'; card.setAttribute('aria-hidden', 'true'); card.innerHTML = '<strong></strong><span></span>'; let cardW = 0, cardH = 0; let pinOn = '';

  let w = 0, h = 0, ratio = Math.min(devicePixelRatio || 1, small.matches ? 1.75 : 2);
  function size_() {
    const r = host.getBoundingClientRect(); w = Math.round(r.width); h = Math.round(r.height);
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.aspect = w / h;
    marks = null; dirty = true;
  }
  function shoot(s) {
    const portrait = cam.aspect < .9, d = s.d * (portrait ? (s.d > 30 ? 1.62 : mode === 'limb' ? 1 : 1.5) : cam.aspect < 1.35 ? 1.18 : 1), az = s.az;
    cam.position.set(s.at[0] + Math.sin(az) * Math.cos(s.el) * d, s.at[1] + Math.sin(s.el) * d, s.at[2] + Math.cos(az) * Math.cos(s.el) * d);
    cam.lookAt(...s.at);
    if (mode === 'tour') { const side = rtl ? 1 : -1; if (portrait) cam.setViewOffset(w, h, 0, h * (s.d > 30 ? .15 : .21), w, h); else cam.setViewOffset(w, h, side * w * .17, 0, w, h); } else cam.clearViewOffset();
    cam.updateProjectionMatrix(); rig.position.set(...s.at); rig.rotation.y = az; // the light travels with the viewer
    cam.updateMatrixWorld(); NM.value.setFromMatrix4(cam.matrixWorldInverse); pose(s); SPOT.value.set(s.pt[0], s.pt[1], s.pt[2], clamp(s.pin * 1.4 - .3)); renderer.render(scene, cam);
    const o = clamp(s.pin * 1.6 - .6).toFixed(2);
    if (o > 0) {
      spot.set(...s.pt).project(cam); const px = (spot.x * .5 + .5) * w, py = (.5 - spot.y * .5) * h;
      pin.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0)`;
      // The card rides beside the spot, on the side away from the text, and never leaves the stage.
      let x, y, under = portrait;
      if (portrait) { x = clamp(px - cardW / 2, 12, w - cardW - 12); y = py - cardH - 46; if (y < 76) y = py + 46; }
      else { const side = rtl ? -1 : 1, want = side > 0 ? px + 92 : px - 92 - cardW, lo = rtl ? 150 : w * .45, hi = (rtl ? w * .55 : w - 150) - cardW; x = clamp(want, lo, Math.max(lo, hi)); under = Math.abs(x - want) > 30; y = under ? py + 58 : py - 30; y = clamp(y, 84, h - cardH - 20); }
      card.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; if (card.__u !== under) { card.__u = under; card.classList.toggle('under', under); }
    }
    if (o !== pinOn) { pinOn = o; pin.style.opacity = o; card.style.opacity = o; }
  }

  // Map scroll positions to frames.
  let marks = null, dirty = true;
  const stops = [...document.querySelectorAll('[data-stop]')];
  let end = 0, vh = 1;
  function measure() {
    marks = []; vh = innerHeight;
    for (const el of stops) {
      const top = el.getBoundingClientRect().top + scrollY, run = Math.max(0, el.offsetHeight - vh), text = el.querySelector('.ch-text');
      el.__top = top; el.__run = run; el.__text = el.classList.contains('whole') ? null : text; end = top + el.offsetHeight;
      const id = el.dataset.stop, set = ITEMS[id], lis = [...el.querySelectorAll('[data-item]')], base = STOPS[id][0];
      let frames = STOPS[id];
      if (set && lis.length) {
        const T = INTRO + lis.length, intro = { ...base, ...set._intro };
        frames = [{ ...intro, p: 0 }, { ...intro, p: INTRO * .6 / T }];
        lis.forEach((li, i) => { const f = { ...base, ...set[li.dataset.item] }; frames.push({ ...f, p: (INTRO + i + REACH) / T }, { ...f, az: f.az + .1, p: (INTRO + i + 1) / T }); });
        el.__items = lis; el.__T = T; el.__notes = [...el.querySelectorAll('[data-note]')];
      }
      frames.forEach(f => marks.push({ y: top + f.p * run, s: norm(f), v: flat(norm(f)) }));
    }
    // Monotone cubic slopes: the camera keeps its speed through a stop and never overshoots it.
    const n = marks.length, dims = marks[0].v.length;
    marks.forEach(m => { m.k = new Float64Array(dims); });
    for (let c = 0; c < dims; c++) for (let i = 1; i < n - 1; i++) {
      const h0 = marks[i].y - marks[i - 1].y || 1, h1 = marks[i + 1].y - marks[i].y || 1, d0 = (marks[i].v[c] - marks[i - 1].v[c]) / h0, d1 = (marks[i + 1].v[c] - marks[i].v[c]) / h1;
      if (d0 * d1 > 0) { const a = 2 * h1 + h0, b = h1 + 2 * h0; marks[i].k[c] = (a + b) / (a / d0 + b / d1); }
    }
  }
  const limbNums = [...document.querySelectorAll('[data-mm]')], dayNums = [...document.querySelectorAll('[data-day]')], phases = document.querySelector('[data-phases]');
  function readout(grow) {
    if (!limbNums.length) return; const mm = Math.round(grow * 30), day = mm ? mm + 7 : Math.round(clamp(1) * 7);
    limbNums.forEach(e => { if (e.textContent !== '' + mm) e.textContent = mm; }); dayNums.forEach(e => { if (e.textContent !== '' + day) e.textContent = day; });
    if (phases) { const on = mm === 0 ? 0 : mm < 30 ? 1 : 2; [...phases.children].forEach((c, i) => c.classList.toggle('on', i === on)); }
  }
  const tmp = [];
  function at(y) {
    const n = marks.length; if (y <= marks[0].y) return marks[0].s; if (y >= marks[n - 1].y) return marks[n - 1].s;
    let i = 1; while (y > marks[i].y) i++;
    const a = marks[i - 1], b = marks[i], h = b.y - a.y || 1, t = (y - a.y) / h;
    if (calm) return t < .5 ? a.s : b.s;
    const t2 = t * t, t3 = t2 * t, p = 2 * t3 - 3 * t2 + 1, q = t3 - 2 * t2 + t, r = 3 * t2 - 2 * t3, s = t3 - t2;
    for (let c = 0; c < a.v.length; c++) tmp[c] = p * a.v[c] + q * h * a.k[c] + r * b.v[c] + s * h * b.k[c];
    return unflat(tmp);
  }

  const rail = [...document.querySelectorAll('[data-rail]')];
  let pos = null, then = 0, shown = null, lenis = null;
  const limbState = norm({ ...STOPS.limb[2], at: [0, 6.0, -0.25], d: 11, grow: .43 });
  // Wheel notches become one continuous glide, moved in the same frame as the camera.
  function glide() {
    if (lenis) { lenis.destroy(); lenis = null; }
    if (mode === 'tour' && !calm) lenis = new Lenis({ lerp: .085, wheelMultiplier: .9, anchors: { duration: 1.8 }, respectReducedMotion: false });
  }
  function frame(t) {
    requestAnimationFrame(frame);
    if (mode === 'limb') { if (dirty) { dirty = false; shoot(limbState); } return; }
    if (lenis) lenis.raf(t);
    if (document.hidden) return;
    lift(lenis ? lenis.animatedScroll : scrollY);
    if (!marks) measure();
    const y = lenis ? lenis.animatedScroll : scrollY, dt = Math.min(.05, (t - then) / 1000 || 0); then = t;
    if (y > end) { if (shown !== false) { shown = false; host.style.visibility = 'hidden'; } pos = y; return; }
    if (shown !== true) { shown = true; host.style.visibility = ''; dirty = true; }
    if (pos === null) pos = y;
    // Lenis already smooths the wheel; touch and scrollbar dragging get a light smoothing here.
    const gap = y - pos, step = calm || Math.abs(gap) < .25 ? gap : gap * (1 - Math.exp(-(lenis && lenis.isScrolling === 'smooth' ? 22 : 11) * dt));
    if (!step && !dirty) return;
    pos += step; dirty = false; const s = at(pos); shoot(s); readout(s.grow);
    let on = null;
    for (const el of stops) {
      if (el.__top <= y + vh * .5 && el.dataset.stop !== 'cover') on = el.dataset.stop;
      if (el.__items) { // the complaint the camera is on, or none while the chapter title is up
        const k = Math.min(el.__items.length - 1, Math.floor(clamp((pos - el.__top) / (el.__run || 1)) * el.__T - INTRO - REACH * .4));
        if (k !== el.__k) { el.__k = k; el.__items.forEach((li, i) => li.classList.toggle('on', i === k)); el.__notes.forEach((n, i) => n.classList.toggle('on', i === k + 1)); if (k >= 0) { card.firstChild.textContent = el.__items[k].textContent; card.lastChild.textContent = el.__notes[k + 1].firstChild.textContent.trim(); cardW = card.offsetWidth; cardH = card.offsetHeight; dirty = true; } }
      }
      if (el.__text) { const o = calm ? 1 : clamp(Math.min((y - el.__top) / vh + .75, 1.62 - (y - el.__top - el.__run) / vh * 2.4) * 1.6), v = o.toFixed(2); if (el.__o !== v) { el.__o = v; el.__text.style.opacity = v; } }
    }
    if (on !== rail.on) { rail.on = on; rail.forEach(a => a.dataset.rail === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
  }
  // Pick the resolution once, up front, from real render times. Changing it mid-scroll causes a hitch.
  function tune() {
    const gl = renderer.getContext(), px = new Uint8Array(4), time = n => { const t = performance.now(); for (let i = 0; i < n; i++) { shoot(norm(i % 2 ? STOPS.hip[0] : STOPS.spine[1])); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; };
    scene.traverse(o => { o.frustumCulled = false; }); time(2); scene.traverse(o => { o.frustumCulled = true; }); // upload and compile everything now
    const full = ratio; let ms = time(4);
    for (let i = 0; i < 3 && ms > 12.5 && ratio > .6; i++) { ratio = Math.max(.6, ratio * Math.max(.72, Math.sqrt(12 / ms))); size_(); ms = time(4); }
    window.__bench = { ms: +ms.toFixed(1), ratio: +ratio.toFixed(2), full };
  }

  const toggle = document.querySelector('[data-motion]');
  if (toggle && reduce) {
    const show = () => { toggle.hidden = false; toggle.textContent = calm ? toggle.dataset.on : toggle.dataset.off; };
    toggle.addEventListener('click', () => { calm = !calm; dirty = true; glide(); document.documentElement.classList.toggle('calm', calm); try { localStorage.setItem('tour-motion', calm ? 'off' : 'on'); } catch {} show(); }); show();
  }

  host.appendChild(canvas); host.appendChild(pin); host.appendChild(card); size_(); glide(); document.documentElement.classList.toggle('calm', calm);
  new ResizeObserver(() => { const b = host.getBoundingClientRect(); if (Math.round(b.width) !== w || Math.round(b.height) !== h) size_(); else { marks = null; dirty = true; } }).observe(host); addEventListener('load', () => { marks = null; dirty = true; }); document.fonts?.ready.then(() => { marks = null; dirty = true; });

  // The lengthening page drives the same model with a slider.
  window.setLimb = g => { limbState.grow = g; dirty = true; };

  // ?still=knee renders one frame for the static pictures used on inner pages.
  const still = new URLSearchParams(location.search).get('still');
  if (still) { document.documentElement.classList.add('still'); const f = STOPS[still]; size_(); cam.clearViewOffset(); const s = norm(f[f.length - 1]); if (still === 'spine') { s.at = [0, 11.2, -.6]; s.d = 12; s.open = 0; s.az = -2.75; s.lit = { spine: 1, ribs: .15, hip: .2 }; } if (still === 'limb') { s.grow = .6; s.d = 11; } if (still === 'fractures') { s.at = [-2.3, 9.4, 0]; s.d = 11; s.az = -.7; } host.dataset.stage = 'still'; const go = () => { cam.aspect = w / h; const keep = cam.setViewOffset; cam.setViewOffset = cam.clearViewOffset; shoot(s); cam.setViewOffset = keep; requestAnimationFrame(go); }; go(); }
  else { tune(); dirty = true; requestAnimationFrame(frame); }
  document.documentElement.classList.add('has-3d');
}

// The opening screen: the doctor's portrait and signature part like two doors as the visitor scrolls.
const cover = document.querySelector('.cover');
let lifted = -1;
function lift(y) {
  if (!cover) return;
  const p = clamp(y / (innerHeight * .92)), e = p * p * (3 - 2 * p), v = e.toFixed(4);
  if (v === lifted) return; lifted = v;
  cover.style.setProperty('--e', v); cover.style.visibility = e >= 1 ? 'hidden' : '';
}
if (cover) {
  const ink = () => { cover.classList.add('inked'); setTimeout(() => cover.classList.add('set'), 4600); }, font = document.fonts?.load('1em "Mrs Saint Delafield"');
  font ? Promise.race([font, new Promise(r => setTimeout(r, 1800))]).then(ink, ink) : ink();
  lift(scrollY);
}
const plain = () => { document.documentElement.classList.add('no-3d'); if (cover) { addEventListener('scroll', () => lift(scrollY), { passive: true }); lift(scrollY); } };
if (host && D) MeshoptDecoder.ready.then(() => { try { start(); } catch (e) { console.warn('3D view unavailable, using still pictures.', e); plain(); } });
else if (host) plain();
