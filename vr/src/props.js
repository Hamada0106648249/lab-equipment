// Everything in the room that answers to touch: doors, drawers, stools, taps, coats and all loose objects.
// The pieces are drawn together with the room; only a small table with their positions changes, so they cost almost no extra drawing work.
import * as T from '../lib/three.min.js';
import { U, Tag, canvasTexture, font } from './gfx.js';
import { tr } from './i18n.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), UP = V(0, 1, 0), PI = Math.PI, clamp = T.MathUtils.clamp, hyp = Math.hypot;
const a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), a6 = V(), b1 = Q(), b2 = Q(), b3 = Q(), EX = V(1, 0, 0), EY = V(0, 1, 0), EZ = V(0, 0, 1), AX = [V(), V(), V()];
const ROUND = new Set(['bottle', 'flask', 'beaker', 'cylinder', 'cylg', 'washbottle', 'dish', 'pens', 'extinguisher']), TOGGLE = new Set(['tap', 'switch', 'knob', 'shower', 'eyewash', 'vortex']);
const NAMES = { drawer: 'Drawer', cupboard: 'Cupboard', cabinet: 'Glass cabinet', door: 'Door', fridge: 'Fridge', bin: 'Waste bin', sash: 'Fume hood window', aid: 'First aid box', bottle: 'Reagent bottle', flask: 'Erlenmeyer flask', beaker: 'Beaker', cylinder: 'Measuring cylinder', cylg: 'Measuring cylinder', washbottle: 'Wash bottle', box: 'Box', carton: 'Carton', book: 'Book', rack: 'Tube rack', mouse: 'Computer mouse', pens: 'Pens', dish: 'Weighing dish', timer: 'Timer', extinguisher: 'Fire extinguisher', stool: 'Stool', seat: 'Stool', coat: 'Laboratory coat', tap: 'Tap', switch: 'Light switch', soap: 'Soap', purifier: 'Purified water', knob: 'Knob', focus: 'Focus knob', keys: 'Keyboard', vortex: 'Vortex mixer', shower: 'Emergency shower', eyewash: 'Eyewash' };
// furniture as boxes: x0, x1, y0, y1, z0, z1
const BLOCKS = [[-2.55, 2.2, 0, .92, -2.6, -1.8], [-4.2, -3.42, 0, .92, -1.55, 2.45], [-1.53, .73, 0, .92, 1.5, 2.45], [3.58, 4.2, 0, .92, -1.62, .98], [2.57, 4.07, 0, .92, -2.6, -1.76], [2.57, 4.07, 2.18, 2.9, -2.6, -1.8], [-4.2, -3.52, 0, 2.07, -2.58, -1.86], [-4.18, -3.22, 0, 2, 3.57, 4], [3.94, 4.2, 0, 1.45, .99, 1.24], [-2.92, -2.58, 0, .56, -2.13, -1.79]];
const FEET = [[-2.55, -.15, -2.6, -1.8], [1, 2.2, -2.6, -1.8], [-.15, 1, -2.6, -2.2], [-4.2, -3.42, -1.55, 2.45], [-1.53, .73, 1.5, 2.45], [3.58, 4.2, -1.62, -.32], [3.58, 4.2, .33, .98], [3.9, 4.2, -.32, .33], [2.57, 4.07, -2.6, -1.76], [-4.2, -3.52, -2.58, -1.86], [-4.18, -3.22, 3.57, 4], [3.94, 4.2, .99, 1.24], [-2.92, -2.58, -2.13, -1.79], [3.8, 4.2, 3.3, 3.8]];

// heights of all surfaces that face upwards, in a grid of 2.5 cm
class Ground {
  constructor(frame, geoms) {
    const [fx, fy, fz, fs] = frame, k = fs / 65535, s = this.s = .025, X = this.x0 = -4.3, Z = this.z0 = -2.7, nx = this.nx = 368, nz = this.nz = 356; const head = this.head = new Int32Array(nx * nz).fill(-1); let cap = 1 << 18, next = new Int32Array(cap), h = new Float32Array(cap), n = 0;
    for (const g of geoms) {
      const P = g.attributes.position.array, I = g.index.array;
      for (let i = 0; i < I.length; i += 3) {
        const a = I[i] * 4, b = I[i + 1] * 4, c = I[i + 2] * 4, ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az, ny = uz * vx - ux * vz; if (ny <= 0) continue; const n1 = uy * vz - uz * vy, n3 = ux * vy - uy * vx; if (ny * ny < n1 * n1 + n3 * n3) continue;
        const wx = fx + ax * k, wy = fy + ay * k, wz = fz + az * k, x1 = ux * k, z1 = uz * k, x2 = vx * k, z2 = vz * k, y1 = uy * k, y2 = vy * k, D = 1 / (z1 * x2 - x1 * z2), i0 = Math.max(0, Math.ceil((wx + Math.min(0, x1, x2) - X) / s - .5)), i1 = Math.min(nx - 1, Math.floor((wx + Math.max(0, x1, x2) - X) / s - .5)), j0 = Math.max(0, Math.ceil((wz + Math.min(0, z1, z2) - Z) / s - .5)), j1 = Math.min(nz - 1, Math.floor((wz + Math.max(0, z1, z2) - Z) / s - .5));
        for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const px = X + (q + .5) * s - wx, pz = Z + (j + .5) * s - wz, u = (pz * x2 - px * z2) * D, v = (z1 * px - x1 * pz) * D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0002) continue; if (n === cap) { cap *= 2; const N = new Int32Array(cap), H = new Float32Array(cap); N.set(next); H.set(h); next = N; h = H; } h[n] = wy + u * y1 + v * y2; const e = j * nx + q; next[n] = head[e]; head[e] = n++; }
      }
    }
    this.next = next.slice(0, n); this.h = h.slice(0, n);
    // height of the furniture and instruments in every square (without lamps and ceiling), a little widened
    const top = new Float32Array(nx * nz), wide = this.top = new Float32Array(nx * nz); for (let e = 0; e < head.length; e++) for (let q = head[e]; q >= 0; q = next[q]) if (h[q] < 2.15 && h[q] > top[e]) top[e] = h[q]; for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const e = j * nx + i; let m = 0; for (const o of [-nx - 1, -nx, -nx + 1, -1, 0, 1, nx - 1, nx, nx + 1]) if (top[e + o] > m) m = top[e + o]; wide[e] = m; }
  }
  high(x, z) { const i = Math.floor((x - this.x0) / this.s), j = Math.floor((z - this.z0) / this.s); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? 9 : this.top[j * this.nx + i]; }
  below(x, z, y) { const i = Math.floor((x - this.x0) / this.s), j = Math.floor((z - this.z0) / this.s); if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return 0; let b = 0; for (let e = this.head[j * this.nx + i]; e >= 0; e = this.next[e]) if (this.h[e] <= y && this.h[e] > b) b = this.h[e]; return b; }
}

class Part {
  constructor(id, d) {
    Object.assign(this, { id, name: d.name, kind: d.kind, ry: d.ry || 0, rng: d.rng, snd: d.snd, turn: d.turn, move: d.move, tray: d.tray, x: 0, v: 0, goal: null, idle: 0, hot: 0, over: 0, hand: null, kids: [], shut: true, cool: 0, near: 0 });
    this.piv = V(...d.piv); this.base = Q().setFromAxisAngle(UP, this.ry); if (d.axis) this.axis = V(...d.axis); if (d.grip) this.grip = V(...d.grip); this.behind = d.behind ? [].concat(d.behind) : null; this.parentId = d.parent || 0; this.onId = d.on || 0;
    const b = d.box; this.h = V((b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2); this.c = V((b[3] + b[0]) / 2, (b[4] + b[1]) / 2, (b[5] + b[2]) / 2).applyQuaternion(this.base).add(this.piv); this.R = this.h.length(); this.ph = this.h.clone(); this.Q = Q(); this.O = V(); this.cw = this.c.clone(); this.qw = this.base.clone();
    if (this.kind === 'hinge') { this.e1 = this.grip.clone().sub(this.piv); this.e1.addScaledVector(this.axis, -this.e1.dot(this.axis)).normalize(); this.e2 = V().crossVectors(this.axis, this.e1); this.arm = a1.copy(this.grip).sub(this.piv).length(); }
    if (this.kind === 'free') { this.round = ROUND.has(this.name); this.r = this.round ? Math.max(this.h.x, this.h.z) : 0; if (this.round) this.h.x = this.h.z = this.r; this.P = this.c.clone(); this.q = Q(); this.vel = V(); this.w = V(); this.mode = 'home'; this.ey = this.h.y; this.dir = V(1, 0, 0); this.f1 = this.h.x; this.f2 = this.h.z; this.on = null; this.relP = V(); this.relQ = Q(); this.hv = V(); this.hw = V(); this.floor = this.c.y - this.h.y; }
    if (this.kind === 'stool') { this.pos = V(); this.vel = V(); this.yaw = 0; this.yv = 0; } if (this.kind === 'seat') { this.yaw = 0; this.yv = 0; } if (this.kind === 'swing') { this.ax = this.az = this.vx = this.vz = 0; this.ex = V(1, 0, 0).applyQuaternion(this.base); this.ez = V(0, 0, 1).applyQuaternion(this.base); }
  }
}

export class Props {
  constructor(app) {
    this.app = app; app.props = this; const W = app.world, D = W.partData; this.P = D.map((d, i) => d ? new Part(i, d) : null); this.list = this.P.filter(Boolean); this.free = this.list.filter(p => p.kind === 'free'); this.stools = this.list.filter(p => p.kind === 'stool'); this.seats = this.list.filter(p => p.kind === 'seat'); this.trays = this.list.filter(p => p.tray); this.lids = this.list.filter(p => (p.kind === 'slide' || p.kind === 'hinge') && p.name !== 'door'); this.awake = new Set(); this.ground = new Ground(W.frame, W.solidGeoms); this.t = 0; this.flow = 0; this.stir = 1; this.count = {}; this.lampsOn = true;
    const get = n => this.list.find(p => p.name === n); for (const n of ['door', 'lever', 'bin', 'fridge', 'sash', 'switch', 'shower', 'eyewash', 'purifier', 'vortex']) this[n] = get(n); this.taps = this.list.filter(p => p.name === 'tap'); this.knobs = this.list.filter(p => p.name === 'knob');
    for (const p of this.list) { if (p.parentId) { p.parent = this.P[p.parentId]; p.parent.kids.push(p); } if (p.onId) { p.on = p.home = this.P[p.onId]; p.on.kids.push(p); p.relP.copy(p.P); } }
    const N = this.N = this.P.length; this.table = new Float32Array(4 * 4 * N); this.tex = new T.DataTexture(this.table, 4, N, T.RGBAFormat, T.FloatType); this.tex.needsUpdate = true; U.parts.value = this.tex; for (let i = 0; i < N; i++) this.table[i * 16 + 3] = 1; for (const p of this.list) this.write(p); for (const p of this.free) { if (!p.on) p.floor = this.support(p.P.x, p.P.z, p.P.y - p.ey + .015, p).y; this.shade(p); }
    this.shadows(); this.tag = new Tag(); app.scene.add(this.tag.m); this.water(); this.eyepiece();
  }
  // ---- table of positions
  write(p) { const a = this.table, i = p.id * 16; a[i] = p.Q.x; a[i + 1] = p.Q.y; a[i + 2] = p.Q.z; a[i + 3] = p.Q.w; a[i + 4] = p.O.x; a[i + 5] = p.O.y; a[i + 6] = p.O.z; a[i + 7] = p.hot; this.dirty = true; }
  pose(p) {
    const { Q: q, O: o } = p;
    if (p.kind === 'slide') { q.identity(); o.copy(p.axis).multiplyScalar(p.x); }
    else if (p.kind === 'hinge' || p.kind === 'child') { q.setFromAxisAngle(p.axis, p.x); o.copy(p.piv).sub(a1.copy(p.piv).applyQuaternion(q)); }
    else if (p.kind === 'press') { if (p.turn) { q.setFromAxisAngle(p.axis, p.turn * p.x); o.copy(p.piv).sub(a1.copy(p.piv).applyQuaternion(q)); } else { q.identity(); o.copy(p.axis).multiplyScalar(p.move * p.x); } if (p.shake) { o.x += Math.cos(this.t * 131) * .0013 * p.shake; o.z += Math.sin(this.t * 131) * .0013 * p.shake; } }
    else if (p.kind === 'stool') { q.setFromAxisAngle(UP, p.yaw); o.copy(p.piv).add(p.pos).sub(a1.copy(p.piv).applyQuaternion(q)); }
    else if (p.kind === 'seat') { q.setFromAxisAngle(UP, p.yaw); o.copy(p.piv).sub(a1.copy(p.piv).applyQuaternion(q)); }
    else if (p.kind === 'swing') { q.setFromAxisAngle(p.ex, p.ax).multiply(b1.setFromAxisAngle(p.ez, p.az)); o.copy(p.piv).sub(a1.copy(p.piv).applyQuaternion(q)); }
    else if (p.kind === 'free') { if (p.on && p.mode !== 'held') { p.P.copy(p.relP).applyQuaternion(p.on.Q).add(p.on.O); p.q.copy(p.on.Q).multiply(p.relQ); } q.copy(p.q); o.copy(p.P).sub(a1.copy(p.c).applyQuaternion(q)); }
    if (p.parent) { q.premultiply(p.parent.Q); o.applyQuaternion(p.parent.Q).add(p.parent.O); }
    p.cw.copy(p.c).applyQuaternion(q).add(o); p.qw.copy(q).multiply(p.base); this.write(p); if (p.kind === 'free') this.shade(p); if (p.kind === 'stool') this.shadeStool(p); for (const k of p.kids) this.pose(k);
  }
  // size of a loose object as it lies now: half height, and its outline on the surface below
  size(p) {
    const q = b3.copy(p.q).multiply(p.base); AX[0].copy(EX).applyQuaternion(q); AX[1].copy(EY).applyQuaternion(q); AX[2].copy(EZ).applyQuaternion(q);
    if (p.round) { const y = Math.abs(AX[1].y), s = Math.sqrt(Math.max(0, 1 - y * y)); p.ey = y * p.h.y + s * p.r; p.f1 = s * p.h.y + y * p.r; p.f2 = p.r; if (s > .02) p.dir.set(AX[1].x, 0, AX[1].z).normalize(); else p.dir.set(1, 0, 0); }
    else { const H = [p.h.x, p.h.y, p.h.z]; p.ey = Math.abs(AX[0].y) * H[0] + Math.abs(AX[1].y) * H[1] + Math.abs(AX[2].y) * H[2]; const i = [0, 1, 2].reduce((m, k) => Math.abs(AX[k].y) > Math.abs(AX[m].y) ? k : m, 0), j = (i + 1) % 3, k = (i + 2) % 3; p.dir.set(AX[j].x, 0, AX[j].z).normalize(); p.f1 = H[j]; p.f2 = H[k]; }
  }
  shade(p) { this.size(p); const a = this.table, i = p.id * 16 + 8, bot = p.P.y - p.ey, up = Math.max(0, bot - p.floor); a[i] = p.P.x; a[i + 1] = p.floor + .0012; a[i + 2] = p.P.z; a[i + 3] = p.hide ? 0 : .62 * Math.max(0, 1 - up / .4); a[i + 4] = p.dir.x; a[i + 5] = p.dir.z; a[i + 6] = p.round ? -p.f1 : p.f1; a[i + 7] = p.f2; this.dirty = true; }
  shadeStool(p) { const a = this.table, i = p.id * 16 + 8; a[i] = p.piv.x + p.pos.x; a[i + 1] = .0025; a[i + 2] = p.piv.z + p.pos.z; a[i + 3] = .5; a[i + 4] = 1; a[i + 5] = 0; a[i + 6] = -.16; a[i + 7] = .16; }
  // soft contact shadows, all in one piece
  shadows() {
    const L = [...this.free, ...this.stools], n = L.length, id = new Uint16Array(n * 8), c = new Int8Array(n * 16), I = new Uint16Array(n * 6); L.forEach((p, i) => { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => { id[(i * 4 + k) * 2] = p.id; c.set([x, y, 0, 0], (i * 4 + k) * 4); }); I.set([0, 2, 1, 0, 3, 2].map(v => v + i * 4), i * 6); }); for (const p of this.stools) this.shadeStool(p);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(c, 4)); g.setAttribute('aPart', new T.BufferAttribute(id, 2)); g.setIndex(new T.BufferAttribute(I, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { parts: U.parts }, vertexShader: /* glsl */`attribute float aPart; uniform highp sampler2D parts; varying vec2 vP; varying vec3 vE;
      void main(){ int id = int(aPart + .5); vec4 s = texelFetch(parts, ivec2(2, id), 0), e = texelFetch(parts, ivec2(3, id), 0); vec2 h = vec2(abs(e.z), e.w); vE = vec3(h, s.w); vP = position.xy * (h + .045); vec3 w = s.xyz + vec3(e.x, 0., e.y) * vP.x + vec3(-e.y, 0., e.x) * vP.y; vE.z *= 1.; gl_Position = s.w < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(w, 1.); if (e.z > 0.) vE.x = -vE.x; }`,
      fragmentShader: /* glsl */`varying vec2 vP; varying vec3 vE; void main(){ vec2 h = abs(vE.xy); float r = vE.x < 0. ? .012 : min(h.x, h.y); vec2 q = abs(vP) - h + r; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; float a = 1. - smoothstep(-.012, .04, d); gl_FragColor = vec4(0., 0., 0., a * a * vE.z); }` });
    this.sh = new T.Mesh(g, m); this.sh.frustumCulled = false; this.sh.renderOrder = 4; this.app.scene.add(this.sh);
  }

  // ---- what a ray or a hand can reach
  open(p) { return p.rng && p.x > .28 * p.rng[1]; }
  reach(p) { if (p.kind === 'child' || p.hand || p.hide) return false; if (p.kind === 'free') { if (p.on?.kind === 'slide') return p.on.x > .1; if (p.behind && p.mode === 'home') return p.behind.some(i => this.open(this.P[i])); } return true; }
  cast(o, d, max = 4.5) {
    let best = null;
    for (const p of this.list) {
      a2.copy(p.cw).sub(o); const t = a2.dot(d), g = p.kind === 'free' || p.kind === 'press' ? .005 + .009 * Math.max(0, t) : .002, m = p.R + g; if (t < -p.R || t > max + p.R || a2.lengthSq() - t * t > m * m * 1.05 || !this.reach(p)) continue;
      b1.copy(p.qw).conjugate(); a3.copy(a2).negate().applyQuaternion(b1); a4.copy(d).applyQuaternion(b1); let n = -1e9, f = 1e9; for (const k of ['x', 'y', 'z']) { const h = p.ph[k] + g, e = Math.abs(a4[k]) < 1e-9 ? 1e-9 : a4[k], u = (-h - a3[k]) / e, w = (h - a3[k]) / e; n = Math.max(n, Math.min(u, w)); f = Math.min(f, Math.max(u, w)); }
      if (n > f || f < 0 || n > max) continue; n = Math.max(n, .01); const s = n - (p.kind === 'press' ? .22 : p.kind === 'free' ? .06 : 0); if (!best || s < best.s) best = { s, dist: n, part: p };
    }
    if (!best) return null; const c = best.part.cw; for (const [x0, x1, y0, y1, z0, z1] of BLOCKS) { if (c.x > x0 - .04 && c.x < x1 + .04 && c.y > y0 - .04 && c.y < y1 + .02 && c.z > z0 - .04 && c.z < z1 + .04) continue; let n = 0, f = best.dist - .06; for (const [k, l, h] of [['x', x0, x1], ['y', y0, y1], ['z', z0, z1]]) { const e = Math.abs(d[k]) < 1e-9 ? 1e-9 : d[k], u = (l - o[k]) / e, w = (h - o[k]) / e; n = Math.max(n, Math.min(u, w)); f = Math.min(f, Math.max(u, w)); } if (n < f && n > .001) return null; }
    best.type = 'part'; best.point = o.clone().addScaledVector(d, best.dist); return best;
  }
  // distance of a point from the outside of a part; n = direction out of it
  gap(p, pt, n) {
    b1.copy(p.qw).conjugate(); a1.copy(pt).sub(p.cw).applyQuaternion(b1); const x = Math.abs(a1.x) - p.ph.x, y = Math.abs(a1.y) - p.ph.y, z = Math.abs(a1.z) - p.ph.z;
    if (x < 0 && y < 0 && z < 0) { if (n) { if (x > y && x > z) n.set(Math.sign(a1.x), 0, 0); else if (y > z) n.set(0, Math.sign(a1.y), 0); else n.set(0, 0, Math.sign(a1.z)); n.applyQuaternion(p.qw); } return Math.max(x, y, z); }
    const dx = Math.max(0, x), dy = Math.max(0, y), dz = Math.max(0, z), l = hyp(dx, dy, dz); if (n) n.set(dx * Math.sign(a1.x), dy * Math.sign(a1.y), dz * Math.sign(a1.z)).divideScalar(l || 1).applyQuaternion(p.qw); return l;
  }
  // the part next to the closing fingers
  nearest(pt, h, max = .045) { let b = null; for (const p of this.list) { if (a5.copy(p.cw).sub(pt).lengthSq() > (p.R + max) ** 2 || !(p.kind === 'free' && p.hand && p.hand !== h || this.reach(p))) continue; let d = this.gap(p, pt); if (p.kind === 'free' || p.kind === 'press') d -= .012; if (p.grip && p.kind !== 'press') d = Math.min(d, this.gripNow(p, a6).distanceTo(pt) - .03); if (d < max && (!b || d < b.d)) b = { d, part: p }; } return b?.part; }
  gripNow(p, out) { return out.copy(p.grip).applyQuaternion(p.Q).add(p.O); }

  // ---- taking hold and letting go
  take(p, h, far) {
    if (p.kind === 'seat') { p = far ? p : p.parent; if (far) { p.yv += (Math.random() < .5 ? -1 : 1) * 5.5; this.wake(p); this.sfx('seatspin', .5, p.cw); p = p.parent; } } this.count[p.kind] = (this.count[p.kind] || 0) + 1; p.idle = 0;
    if (p.kind === 'press') return this.press(p, h);
    if (p.kind === 'swing') { p.vx -= 1.5; p.vz += (Math.random() - .5) * 2.4; this.sfx('cloth', .5, p.cw); this.wake(p); h.pulse(.3, 30); return; }
    if ((p.kind === 'hinge' || p.kind === 'slide') && (far || h.kind === 'mouse')) { h.pulse(.45, 30); return this.toggle(p); }
    h.pulse(.6, 35); if (p.hand) p.hand.prop = null; h.prop = p; p.hand = h; p.t0 = this.t; p.x0 = p.x; p.goal = null; p.h0 = h.pinch.position.clone(); this.wake(p);
    if (p.kind === 'hinge') p.a0 = this.angle(p, p.h0); if (p.kind === 'stool') { p.pos0 = p.pos.clone(); p.far = far ? Math.max(.7, h.hit?.dist || 1.2) : 0; p.o0 = p.far ? h.o.clone().addScaledVector(h.d, p.far) : null; }
    if (p.kind === 'free') { this.wakeAbove(p); this.leave(p); p.mode = 'held'; p.vel.set(0, 0, 0); p.hv.set(0, 0, 0); p.hw.set(0, 0, 0); const H = h.palm; b1.copy(H.quaternion).conjugate(); p.gq = b1.clone().multiply(p.q); p.gp = V(); if (far || h.kind === 'mouse') { const f = Math.max(p.f1, p.f2); if (h.kind === 'mouse') { p.gp.set(-.12, .02, -.12); p.gq.copy(b1).multiply(this.level(p)); p.gp.copy(a1.set(-.14, .02, -.14).applyQuaternion(this.app.input.headQ).applyQuaternion(b1)); } else p.gp.copy(h.pinch.position).addScaledVector(h.d, f + .035).sub(H.position).applyQuaternion(b1); this.sfx('pick', .5, p.cw); } else { p.gp.copy(p.P).sub(H.position).applyQuaternion(b1); this.sfx('pick', .4, p.cw); } p.k = 0; p.behind = null; }
  }
  level(p) { return b2.setFromAxisAngle(UP, this.app.camera.rotation.y - p.ry); }
  drop(h) {
    const p = h.prop; if (!p) return; h.prop = null; p.hand = null; p.idle = 0; p.ign = h;   // the hand that lets go does not push until it has moved away
    if ((p.kind === 'hinge' || p.kind === 'slide') && this.t - p.t0 < .3 && Math.abs(p.x - p.x0) < .04 * (p.rng[1] - p.rng[0])) { p.v = 0; return this.toggle(p); }
    if (p.kind === 'free') { const sp = p.hv.length(); if (p.P.distanceTo(p.c) < .13 && sp < .8 && !p.home) { p.mode = 'back'; p.fromP = p.P.clone(); p.fromQ = p.q.clone(); p.k = 0; } else { p.mode = 'fall'; p.vel.copy(p.hv).clampLength(0, 5.5); p.w.copy(p.hw).clampLength(0, 14); if (sp < 1) { const b = p.P.y - p.ey, s = this.support(p.P.x, p.P.z, b + .06, p).y; if (s > b) p.P.y = s + p.ey + .002; if (p.rests) { p.vel.multiplyScalar(.4); p.vel.y = 0; p.w.set(0, 0, 0); } } p.rests = false; if (h.kind === 'mouse') { p.vel.set(0, 0, 0); p.w.set(0, 0, 0); const s = this.aim(h.o, h.d); if (s) { p.P.set(s.x, s.y + p.ey + .012, s.z); } } } this.wake(p); }
  }
  // where on a surface does the mouse point
  aim(o, d) { for (let t = .35; t < 3.2; t += .02) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, s = this.support(x, z, y + .03, null).y; if (y - s < .012) return V(x, s, z); } return null; }
  angle(p, pt) { a1.copy(pt).sub(p.piv); return Math.atan2(a1.dot(p.e2), a1.dot(p.e1)); }
  toggle(p, to) { if (p.name === 'sash') p.goal = to ?? (p.x > .1 ? -.5 : p.x < -.25 ? 0 : p.rng[1]); else p.goal = to ?? (p.x > .4 * p.rng[1] ? 0 : p.rng[1] * (p.name === 'door' ? .97 : 1)); p.idle = 0; p.push = false; this.wake(p); }
  set(name, k) { const p = this[name]; if (p) this.toggle(p, k * p.rng[1]); }
  wake(p) { this.awake.add(p); }
  leave(p) { if (p.on) { p.on.kids = p.on.kids.filter(k => k !== p); p.on = null; } }
  wakeAbove(p) { for (const q of this.free) if (q !== p && q.mode !== 'held' && q.base1 === p) { q.base1 = null; q.mode = 'fall'; q.vel.set(0, 0, 0); q.w.set(0, 0, 0); this.wake(q); } }

  // ---- buttons, taps, switches
  press(p, h) {
    if (p.cool > 0) return; p.cool = .35; h?.pulse(.55, 35); this.wake(p); const n = p.name;
    if (n === 'focus') { p.goal = (p.goal ?? Math.round(p.x)) + 1; this.sfx('knob', .5, p.cw); return; } if (n === 'keys') { p.goal = 1; p.back = .05; this.sfx('keys', .6, p.cw, .92 + Math.random() * .2); return; }
    if (!TOGGLE.has(n)) { p.goal = 1; p.back = n === 'purifier' ? 3.2 : .16; if (n === 'soap') this.sfx('soap', .7, p.cw); else { this.sfx('knob', .4, p.cw); this.stream('pure', true); } return; }
    const on = p.goal != null ? p.goal < .5 : p.x < .5; p.goal = on ? 1 : 0; this.sfx({ switch: 'switch', shower: 'chain', knob: 'knob', tap: 'knob', vortex: 'button', eyewash: 'knob' }[n], .6, p.cw);
    if (n === 'tap') { const k = this.taps.filter(q => (q.goal ?? q.x) > .5).length; this.stream('tap', k > 0, k); } if (n === 'switch') this.lamps(!on); if (n === 'shower') { this.stream('shower', on); p.back = on ? 6 : 0; } if (n === 'eyewash') { this.stream('eye', on); p.back = on ? 6 : 0; } if (n === 'vortex') { p.back = on ? 5 : 0; p.shake = on ? 1 : 0; this.vx?.(); this.vx = on ? this.app.audio.loop('vortexloop', p.cw, .4) : null; } if (n === 'knob' && p === this.knobs[1]) this.stirOn = !(this.stirOn ?? true);
  }
  async lamps(on) { this.lampsOn = on; await this.app.world.lamps(on); const b = this.app.lab.board; b?.mesh.material.color.setScalar(this.lampsOn || !this.app.world.night ? 1 : .4); }

  // ---- the picture in the microscope: protein crystals, sharp after a few turns of the focus knob
  eyepiece() {
    const M = this.app.world.M.microscope, S = 384, a = document.createElement('canvas'); if (!M) return; a.width = a.height = S; const x = a.getContext('2d'); let r = 7; const R = () => (r = r * 16807 % 2147483647) / 2147483647, g = x.createRadialGradient(S * .46, S * .44, 20, S / 2, S / 2, S * .54); g.addColorStop(0, '#f3f6ef'); g.addColorStop(.75, '#d5ddd6'); g.addColorStop(1, '#6d7a78'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 34; i++) { const L = 14 + R() * 44, W = L * (.16 + R() * .22), h = [52, 200, 190, 60, 330][i % 5], sat = i % 4 ? 16 : 40; x.save(); x.translate(40 + R() * 304, 40 + R() * 304); x.rotate(R() * 6.28); x.beginPath(); x.moveTo(-L, 0); x.lineTo(-L * .72, -W); x.lineTo(L * .72, -W); x.lineTo(L, 0); x.lineTo(L * .72, W); x.lineTo(-L * .72, W); x.closePath(); const q = x.createLinearGradient(0, -W, 0, W); q.addColorStop(0, `hsla(${h},${sat}%,95%,.92)`); q.addColorStop(.45, `hsla(${h + 12},${sat}%,86%,.92)`); q.addColorStop(.55, `hsla(${h + 18},${sat}%,70%,.92)`); q.addColorStop(1, `hsla(${h},${sat}%,90%,.92)`); x.fillStyle = q; x.shadowColor = 'rgba(20,34,38,.55)'; x.shadowBlur = 5; x.fill(); x.shadowBlur = 0; x.lineWidth = 1.6; x.strokeStyle = '#2c3a3e'; x.stroke(); x.beginPath(); x.moveTo(-L * .72, -W); x.lineTo(-L * .6, 0); x.lineTo(L * .6, 0); x.lineTo(L * .72, -W); x.moveTo(-L * .6, 0); x.lineTo(-L, 0); x.moveTo(L * .6, 0); x.lineTo(L, 0); x.lineWidth = .8; x.stroke(); x.restore(); }
    x.fillStyle = '#17242e'; x.fillRect(228, 318, 62, 4); font(x, 17, 700); x.fillText('0.1 mm', 232, 311); const t = this.view = canvasTexture(S, S); this.sharp = a; this.fk = this.list.filter(p => p.name === 'focus');
    const G = new T.Group(); G.position.copy(M.p).y -= .5; G.rotation.y = M.ry; for (const s of [-1, 1]) { const m = new T.Mesh(new T.CircleGeometry(.0128, 36), new T.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(s * .03, .4056, .0941); m.rotation.x = -.8208; G.add(m); } this.app.scene.add(G); this.blur(true);
  }
  blur(force) { if (!this.view) return; const f = (this.fk[1]?.x || 0) - (this.fk[0]?.x || 0), b = Math.min(24, Math.abs(f - 3) * 5.5), k = Math.round(b * 4); if (k === this.bk && !force) return; this.bk = k; const x = this.view.ctx; x.filter = b > .15 ? `blur(${b.toFixed(1)}px)` : 'none'; x.drawImage(this.sharp, -8, -8, 400, 400); x.filter = 'none'; this.view.needsUpdate = true; if (b < .3 && !force) { if (!this.focused) this.sfx('ok', .35, this.fk[0].cw); this.focused = true; } else if (b > 1) this.focused = false; }

  // ---- water
  water() {
    const M = this.app.world.M, mk = pts => { const n = 26, r = 7, P = [], N = [], A = [], I = []; for (const [a, b, bend, w] of pts) { const o = P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, x = a.x + (b.x - a.x) * t + bend.x * t * (1 - t), y = a.y + (b.y - a.y) * (bend.y ? t : t * t * .65 + t * .35) + bend.y * t * (1 - t), z = a.z + (b.z - a.z) * t + bend.z * t * (1 - t), k = w * (1.12 - .34 * Math.sqrt(t)); for (let j = 0; j <= r; j++) { const q = j / r * 2 * PI; P.push(x + Math.cos(q) * k, y, z + Math.sin(q) * k); N.push(Math.cos(q), .1, Math.sin(q)); A.push(t, q); if (i < n && j < r) { const e = o + i * (r + 1) + j; I.push(e, e + r + 1, e + 1, e + 1, e + r + 1, e + r + 2); } } } const c = P.length / 3; P.push(b.x, b.y + .002, b.z); N.push(0, 1, 0); A.push(2, 0); for (let j = 0; j <= 16; j++) { const q = j / 16 * 2 * PI; P.push(b.x + Math.cos(q) * w * 7, b.y + .002, b.z + Math.sin(q) * w * 7); N.push(0, 1, 0); A.push(3, q); if (j < 16) I.push(c, c + j + 2, c + j + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('a', new T.Float32BufferAttribute(A, 2)); g.setIndex(I); return g; };
    const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: U.time }, vertexShader: 'attribute vec2 a; uniform float t; varying vec2 v; varying vec3 n, w; void main(){ v = a; vec3 p = position; if (a.x <= 1.) p += normal * .0011 * sin(a.x * 46. - t * 38. + a.y * 2.) * a.x; w = (modelMatrix * vec4(p, 1.)).xyz; n = normal; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }', fragmentShader: 'uniform float t; varying vec2 v; varying vec3 n, w; void main(){ float a; vec3 c = vec3(.86, .94, .97); if (v.x > 1.) { float r = v.x - 2.; a = (.55 - .5 * r) * (.6 + .4 * sin(r * 24. - t * 22.)) * (1. - r); } else { float f = 1. - abs(dot(normalize(n), normalize(cameraPosition - w))); a = .22 + .62 * f * f + .16 * sin(v.x * 60. - t * 44. + v.y * 3.); } gl_FragColor = vec4(c, clamp(a, 0., .9)); }' });
    const drop = (p, y) => p.clone().setY(y), add = (k, g, m = mat) => { const o = new T.Mesh(g, m); o.visible = false; o.renderOrder = 7; o.frustumCulled = false; this.app.scene.add(o); return o; }, tp = M.tapout.p, dr = M.drain.p, pu = M.purout.p, ew = M.eyewash.p; this.jets = { tap: add('tap', mk([[tp, drop(tp, dr.y), V(), .0052]])), pure: add('pure', mk([[pu, V(pu.x + .1, dr.y, pu.z), V(.02, 0, 0), .003]])), eye: add('eye', mk([-.05, .05].map(s => [V(ew.x + s, ew.y, ew.z), V(ew.x + s * .1, .965, ew.z - .045), V(0, .62, 0), .0034]))) };
    const n = 130, P = [], S = [], I = []; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()), s = Math.random(), b = P.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(Math.cos(a) * r, u, Math.sin(a) * r); S.push(s, v); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('a', new T.Float32BufferAttribute(S, 2)); g.setIndex(I); const h = M.showerhead.p;
    this.jets.shower = add('shower', g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: U.time, h: { value: h } }, vertexShader: 'attribute vec2 a; uniform float t; uniform vec3 h; varying float v; void main(){ float k = fract(a.x * 7.31 + t * (1.25 + .5 * a.x)), y = h.y * (1. - k * k * .6 - k * .4); float r = .085 + .13 * k; vec3 p = vec3(h.x + position.x * r, max(.004, y - a.y * (.05 + .1 * k)), h.z + position.z * r); vec4 q = viewMatrix * vec4(p, 1.); q.x += position.y * .0017; v = .55; gl_Position = projectionMatrix * q; }', fragmentShader: 'varying float v; void main(){ gl_FragColor = vec4(.88, .95, .98, v); }' }));
    this.loops = {};
  }
  stream(k, on, n = 1) { const j = this.jets[k]; j.visible = on; if (k === 'tap') { j.scale.set(1, 1, 1); } const A = this.app.audio, M = this.app.world.M, at = { tap: M.drain.p, pure: M.drain.p, eye: M.eyewash.p, shower: a1.copy(M.showerhead.p).setY(1).clone() }[k]; if (on && !this.loops[k]) this.loops[k] = A.loop(k === 'shower' ? 'showerloop' : 'taploop', at, k === 'shower' ? .8 : k === 'tap' ? .45 + .15 * n : .3); if (!on && this.loops[k]) { this.loops[k](); this.loops[k] = null; if (k === 'tap') this.sfx('drip', .5, at); } }

  // ---- where a loose object can stand
  support(x, z, y, self) {
    let b = this.ground.below(x, z, y), on = null; const D = this.bin; if (D && D.x < .25 && y > .6 && hyp(x - D.piv.x, z - D.piv.z) < .3 && b < .6 && hyp(x - (-2.75), z + 1.96) < .165) b = .625;
    for (const d of this.trays) if (d.x > .04) { const [cx, ty, cz, hx, hz] = d.tray; if (ty <= y && ty > b && Math.abs(x - cx - d.O.x) < hx && Math.abs(z - cz - d.O.z) < hz) { b = ty; on = d; } }
    for (const s of this.seats) if (y > .62 && b < .65 && hyp(x - s.cw.x, z - s.cw.z) < .17) { b = .65; on = s; }
    for (const q of this.free) { if (q === self || q.mode === 'held' || q.mode === 'fall' || q.hide) continue; const top = q.P.y + q.ey; if (top > y || top <= b) continue; const dx = x - q.P.x, dz = z - q.P.z; if (dx * dx + dz * dz > (q.R + .01) ** 2) continue; const u = Math.abs(dx * q.dir.x + dz * q.dir.z), w = Math.abs(-dx * q.dir.z + dz * q.dir.x); if (q.round ? hyp(u / q.f1, w / q.f2) < .92 : u < q.f1 * .95 && w < q.f2 * .95) { b = top; on = q; } }
    return { y: b, on };
  }
  // the way a free object comes to rest: standing or lying on its nearest stable side
  stable(p) {
    const q = b3.copy(p.q).multiply(p.base), H = [p.h.x, p.h.y, p.h.z], A = [EX, EY, EZ].map(e => e.clone().applyQuaternion(q));
    if (p.round) { const y = A[1].y, up = y > .6 && p.r > .3 * p.h.y; if (up) return b1.setFromUnitVectors(A[1], UP).multiply(p.q).clone(); if (p.h.y < p.r * .6) return b1.setFromUnitVectors(A[1], y > 0 ? UP : V(0, -1, 0)).multiply(p.q).clone(); const f = V(A[1].x, 0, A[1].z); if (f.lengthSq() < 1e-4) f.set(1, 0, .3); return b1.setFromUnitVectors(A[1], f.normalize()).multiply(p.q).clone(); }
    let m = 0, s = -1; for (let i = 0; i < 3; i++) { const o = Math.min(H[(i + 1) % 3], H[(i + 2) % 3]), k = Math.abs(A[i].y) * (o >= .36 * H[i] ? 1 : .3); if (k > s) { s = k; m = i; } } return b1.setFromUnitVectors(A[m], V(0, Math.sign(A[m].y) || 1, 0)).multiply(p.q).clone();
  }
  // furniture and walls stop flying things
  bump(p, x, z) {
    const P = p.P, v = p.vel, r = Math.min(p.f1, p.f2), bot = P.y - p.ey, top = P.y + p.ey; let hit = 0; const hall = P.z > 4.02, gate = this.door.x > .6 && x > 2.78 && x < 3.72; const X0 = hall ? 1.7 : -4.2, X1 = hall ? 4.75 : 4.2, Z0 = hall && !gate ? 4.07 : -2.6, Z1 = hall || gate ? 6.1 : 4;
    if (x < X0 + r) { x = X0 + r; if (v.x < 0) { v.x *= -.35; hit = 1; } } if (x > X1 - r) { x = X1 - r; if (v.x > 0) { v.x *= -.35; hit = 1; } } if (z < Z0 + r) { z = Z0 + r; if (v.z < 0) { v.z *= -.35; hit = 1; } } if (z > Z1 - r) { z = Z1 - r; if (v.z > 0) { v.z *= -.35; hit = 1; } }
    for (const [x0, x1, y0, y1, z0, z1] of BLOCKS) { if (bot > y1 - .025 || top < y0) continue; const was = P.x > x0 - r && P.x < x1 + r && P.z > z0 - r && P.z < z1 + r; if (was) {        // it came over the edge from above: it slides off in front and does not move further in; deeper inside is a shelf of an open cupboard
        const k = [P.x - x0, x1 - P.x, P.z - z0, z1 - P.z], i = k.indexOf(Math.min(...k)), s = i % 2 ? -1 : 1; if (k[i] > .12) continue; const out = bot > y1 - .2 ? Math.min(.011, Math.max(0, k[i] + r)) : 0;
        if (i < 2) { if ((x - P.x) * s > 0) { x = P.x; v.x *= -.35; hit = 1; } x -= out * s; } else { if ((z - P.z) * s > 0) { z = P.z; v.z *= -.35; hit = 1; } z -= out * s; } continue;
      }
      if (x < x0 - r || x > x1 + r || z < z0 - r || z > z1 + r) continue; if (P.x <= x0 - r || P.x >= x1 + r) { x = P.x; v.x *= -.35; } else { z = P.z; v.z *= -.35; } hit = 1; }
    if (hit) this.knock(p, hyp(v.x, v.z) * 2); return [x, z];
  }
  knock(p, speed) { if (this.t - (p.tk || 0) < .09 || speed < .25) return; p.tk = this.t; this.sfx({ glass: 'set_glass', card: 'set_card', book: 'set_book', metal: 'set_metal' }[p.snd] || 'set_plastic', clamp(.18 + speed * .24, .2, 1), p.P, clamp(1.12 - p.R * .9, .75, 1.15)); }
  fall(p, dt) {
    const n = Math.min(12, Math.ceil(dt / .008)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const y0 = p.P.y - p.ey; p.vel.y -= 9.81 * h; const [x, z] = this.bump(p, p.P.x + p.vel.x * h, p.P.z + p.vel.z * h); p.P.set(x, p.P.y + p.vel.y * h, z); const w = p.w.length(); if (w > .01) p.q.premultiply(b1.setFromAxisAngle(a1.copy(p.w).divideScalar(w), w * h)).normalize(); this.size(p); const bot = p.P.y - p.ey, s = this.support(p.P.x, p.P.z, Math.max(y0, bot) + .02, p); p.floor = s.y;
      if (bot <= s.y && p.vel.y <= 0) { p.P.y = s.y + p.ey; const sp = -p.vel.y; this.knock(p, sp); this.hitOthers(p, s.on); if (sp > 1.3 && (p.jumps = (p.jumps || 0) + 1) < 4) { p.vel.y = sp * (p.snd === 'glass' || p.snd === 'book' ? .12 : .22); p.vel.x *= .72; p.vel.z *= .72; p.w.multiplyScalar(.4).add(a1.set(p.vel.z, 0, -p.vel.x).multiplyScalar(2.2)); } else { p.jumps = 0; p.vel.y = 0; p.mode = 'settle'; p.to = this.stable(p); p.sup = s.on; p.rolled = false; return; } }
    }
  }
  hitOthers(p, on) { }
  // finds a free spot next to other things and slides or rolls to a stop
  settle(p, dt) {
    const k = 1 - Math.exp(-dt * 16), lying = p.round && p.f1 > p.f2 * 1.2; if (p.to) { p.q.slerp(p.to, k); if (Math.abs(p.q.dot(p.to)) > .99999) { p.q.copy(p.to); p.to = null; } } const v = p.vel, sp = hyp(v.x, v.z);
    if (sp > .001) { if (lying && !p.to) { const al = v.x * p.dir.x + v.z * p.dir.z, fr = Math.exp(-dt * 7), ro = Math.exp(-dt * .9); v.x = (v.x - p.dir.x * al) * ro + p.dir.x * al * fr; v.z = (v.z - p.dir.z * al) * ro + p.dir.z * al * fr; const s = v.x * -p.dir.z + v.z * p.dir.x; p.q.premultiply(b1.setFromAxisAngle(p.dir, -s / p.r * dt)); } else { const f = Math.exp(-dt * 7.5); v.x *= f; v.z *= f; } const [x, z] = this.bump(p, p.P.x + v.x * dt, p.P.z + v.z * dt); p.P.x = x; p.P.z = z; }
    let push = false, dx0 = 0, dz0 = 0; for (const q of this.free) { if (q === p || q.mode === 'held' || q === p.sup || q.hide) continue; const dx = p.P.x - q.P.x, dz = p.P.z - q.P.z, d = hyp(dx, dz), lim = this.reachTo(p, dx, dz, d) + this.reachTo(q, dx, dz, d) - .002; if (d >= lim || Math.abs(p.P.y - q.P.y) > p.ey + q.ey - .008) continue; const o = lim - d, ux = d > 1e-4 ? dx / d : 1, uz = d > 1e-4 ? dz / d : 0; if (q.mode === 'settle' || sp > .5) { q.vel.x -= ux * sp * .5; q.vel.z -= uz * sp * .5; if (sp > .4) { this.knock(q, sp); if (q.mode === 'home' || q.mode === 'rest') { this.leave(q); q.mode = 'settle'; q.behind = null; q.to = null; q.sup = null; this.wake(q); } } } dx0 += ux * Math.min(o, .5 * dt); dz0 += uz * Math.min(o, .5 * dt); push = o > .002; }
    p.pt = push ? (p.pt || 0) + dt : 0; if (p.pt > 2.5) push = false;        // wedged in: it stays where it is
    if (dx0 || dz0) { const [x, z] = this.bump(p, p.P.x + dx0, p.P.z + dz0); p.P.x = x; p.P.z = z; }        // neighbours can push a thing along, but not into a cupboard
    this.size(p); const s = this.support(p.P.x, p.P.z, p.P.y - p.ey + .025, p), bot = p.P.y - p.ey; if (s.y < bot - .02) { p.mode = 'fall'; p.jumps = 0; p.to = null; p.w.set(p.vel.z, 0, -p.vel.x).multiplyScalar(5); if (p.w.length() < 1) { const e = this.edge(p); p.w.set(e.z, 0, -e.x).multiplyScalar(2.5); p.vel.x += e.x * .25; p.vel.z += e.z * .25; } return; } p.sup = s.on; p.floor = s.y; p.P.y += (s.y + p.ey - p.P.y) * (p.to ? 1 : k);
    if (!p.to && !push && hyp(p.vel.x, p.vel.z) < .025) { p.P.y = s.y + p.ey; p.vel.set(0, 0, 0); p.mode = 'rest'; this.awake.delete(p); if (s.on && s.on.kind !== 'free') this.ride(p, s.on); else p.base1 = s.on; }
  }
  ride(p, on) { p.on = on; on.kids.push(p); b1.copy(on.Q).conjugate(); p.relP.copy(p.P).sub(on.O).applyQuaternion(b1); p.relQ.copy(b1).multiply(p.q); }
  reachTo(p, dx, dz, d) { if (p.round && p.f1 <= p.f2 * 1.05) return p.r; if (d < 1e-4) return Math.min(p.f1, p.f2); const u = Math.abs(dx * p.dir.x + dz * p.dir.z) / d, w = Math.abs(-dx * p.dir.z + dz * p.dir.x) / d; return Math.min(p.f1 / Math.max(u, .001), p.f2 / Math.max(w, .001)); }
  edge(p) { let best = null; for (let i = 0; i < 8; i++) { const a = i * PI / 4, x = Math.cos(a), z = Math.sin(a), y = this.ground.below(p.P.x + x * .05, p.P.z + z * .05, p.P.y); if (!best || y < best.y) best = { y, x, z }; } return best; }

  // ---- every frame
  update(dt) {
    this.t += dt; const I = this.app.input, xr = this.app.renderer.xr.isPresenting; if (dt <= 0) return;
    for (const h of [...I.xr, I.mouse]) if (h.prop && !(h.kind === 'mouse' ? !xr : h.active)) this.drop(h);
    // nobody can walk through a stool, it rolls away; the door waits for people
    const H = I.head; for (const s of this.stools) { const x = s.piv.x + s.pos.x - H.x, z = s.piv.z + s.pos.z - H.z, d = hyp(x, z); if (d < .36 && !s.hand) { const u = d > .01 ? x / d : 1, w = d > .01 ? z / d : 0; s.pos.x += u * (.36 - d) * Math.min(1, dt * 14); s.pos.z += w * (.36 - d) * Math.min(1, dt * 14); s.vel.x = u * .5; s.vel.z = w * .5; this.wake(s); } }
    for (const p of [...this.awake]) this.step(p, dt); for (const h of I.pointers) if (h.kind === 'xr') this.touch(h, dt);
    this.glow(dt, I); const want = this.stirOn === false ? 0 : 1; this.stir += (want - this.stir) * Math.min(1, dt * 2); this.rumble(dt);
    if (this.fridge.x > .3 && !this.fridge.hand) { this.fo = (this.fo || 0) + dt; if (this.fo > 14 && Math.floor(this.fo * .4) !== this.fb) { this.fb = Math.floor(this.fo * .4); this.sfx('beep', .3, this.fridge.cw); } } else this.fo = 0;
    if (this.dirty) { this.tex.needsUpdate = true; this.dirty = false; }
    this.visible(I);
  }
  // what can be seen: drawers that are not quite shut; the corridor through the door or the glass in it
  visible(I) {
    const H = I.head, D = this.door; let hall = H.z > 3.85; a2.set(0, 0, -1).applyQuaternion(I.headQ);
    for (let i = 0; i < 12 && !hall; i++) { a1.set(D.c.x + (i % 3 - 1) * .53, (i / 3 | 0) * .72, 4).sub(H); const r = a1.length(); hall = a1.dot(a2) > r * Math.cos(1.25 + .2 / r); }   // a grid of points in the door opening
    this.app.world.hide(this.lids.some(p => p.x > 1e-4), hall);
  }
  glow(dt, I) {
    const act = new Set(); for (const h of I.pointers) { if (h.hit?.part || h.hit?.also) act.add(h.hit.part || h.hit.also.part); if (h.nearPart) act.add(h.nearPart); }
    for (const p of act) { p.over = 1; if (p.kind === 'seat') { p.parent.over = 1; act.add(p.parent); } } this.lit ??= new Set(); for (const p of act) this.lit.add(p);
    for (const p of this.lit) { const w = act.has(p) && !p.hand ? .42 : 0; p.hot += (w - p.hot) * (1 - Math.exp(-dt * 14)); if (!w && p.hot < .01) { p.hot = 0; this.lit.delete(p); } this.write(p); }
    // name plate: always while exploring, otherwise the first few times
    const h = I.pointers.find(h => h.hit?.type === 'part'), p = h?.hit.part, x = this.app.explore, k = p && (p.kind === 'seat' ? 'stool' : p.kind); this.look = p && p === this.last ? (this.look || 0) + dt : 0; this.last = p; const show = p && this.look > (x ? .12 : .45) && (x || (this.count[k] || 0) < 2) && !h.prop; this.tag.m.visible = !!show;
    if (show) { const w = tr(h.kind === 'mouse' ? 'Click' : h.src?.hand ? 'Pinch' : 'Trigger'), o = this.open(p), oc = o ? '{0}: close' : '{0}: open'; this.tag.set(tr(NAMES[p.name] || p.name), tr({ hinge: oc, slide: oc, free: '{0}: pick up', press: '{0} or touch', stool: '{0}: roll or spin', swing: '{0} or touch' }[k], w), 'light'); const d = h.hit.dist; this.tag.m.position.copy(h.hit.point).addScaledVector(UP, .06 + .06 * d); this.tag.m.lookAt(I.head); this.tag.m.scale.setScalar(.36 * Math.max(.7, d)); }
  }
  step(p, dt) {
    p.idle += dt; if (p.cool > 0) p.cool -= dt;
    if (p.kind === 'hinge' || p.kind === 'slide') this.move(p, dt);
    else if (p.kind === 'press') { const g = p.goal ?? p.x; p.x += (g - p.x) * (1 - Math.exp(-dt * (p.name === 'keys' ? 60 : 18))); if (p.back > 0 && (p.back -= dt) <= 0) { if (TOGGLE.has(p.name) && p.goal > .5) { p.cool = 0; this.press(p); } else { p.goal = 0; if (p.name === 'purifier') this.stream('pure', false); } } if (p.name === 'focus') this.blur(); if (!p.shake && !(p.back > 0) && p.cool <= 0 && Math.abs(g - p.x) < .002) { p.x = g; this.awake.delete(p); } this.pose(p); }
    else if (p.kind === 'free') {
      if (p.mode === 'held') {
        const H = p.hand.palm, k = p.k = Math.min(1, p.k + dt * 4), y0 = p.P.y - p.ey, f = 1 - Math.exp(-dt * (8 + 50 * k * k * Math.min(1, .16 / p.R))); a5.copy(p.P); b2.copy(p.q); a2.copy(p.gp).applyQuaternion(H.quaternion).add(H.position); b3.copy(H.quaternion).multiply(p.gq); if (p.hand.kind === 'mouse') { a2.set(.0, -.12, -.62).applyQuaternion(this.app.input.headQ).add(this.app.input.head); b3.copy(this.level(p)); } p.P.lerp(a2, f); p.q.slerp(b3, f).normalize(); this.size(p);
        const e = 1 - Math.exp(-dt * 16); p.hv.lerp(a1.copy(p.P).sub(a5).divideScalar(dt), e); b1.copy(p.q).multiply(b2.conjugate()); if (b1.w < 0) b1.set(-b1.x, -b1.y, -b1.z, -b1.w); p.hw.lerp(a1.set(b1.x, b1.y, b1.z).multiplyScalar(2 / dt), e);
        // a held bottle stands on the bench and does not sink into it
        const bot = p.P.y - p.ey, s = this.support(p.P.x, p.P.z, Math.max(y0, bot) + .025, p).y; p.floor = s; if (bot < s) { p.P.y = s + p.ey; if (!p.rests) { p.rests = true; if (p.hv.y < -.1) { this.knock(p, .3 - p.hv.y); p.hand.pulse?.(.35, 22); } } } else if (bot > s + .012) p.rests = false;
      } else if (p.mode === 'back') { p.k = Math.min(1, p.k + dt * 5); const e = p.k * p.k * (3 - 2 * p.k); p.P.lerpVectors(p.fromP, p.c, e); p.q.slerpQuaternions(p.fromQ, b1.identity(), e); p.floor = p.c.y - p.h.y; if (p.k >= 1) { p.mode = 'home'; p.behind = this.app.world.partData[p.id].behind ? [].concat(this.app.world.partData[p.id].behind) : null; if (!p.mute) { p.tk = 0; this.knock(p, .8); } p.mute = false; this.awake.delete(p); if (p.home) { p.on = p.home; p.on.kids.push(p); p.relP.copy(p.c); p.relQ.identity(); } } }
      else if (p.mode === 'fall') this.fall(p, dt); else if (p.mode === 'settle') this.settle(p, dt); else this.awake.delete(p); this.pose(p);
    }
    else if (p.kind === 'stool') this.roll(p, dt);
    else if (p.kind === 'seat') { p.yaw += p.yv * dt; p.yv *= Math.exp(-dt * .75); if (Math.abs(p.yv) < .03) { p.yv = 0; this.awake.delete(p); } this.pose(p); }
    else if (p.kind === 'swing') { const n = Math.ceil(dt / .012), h = dt / n; for (let i = 0; i < n; i++) { p.vx += (-10.5 * p.ax - 1.1 * p.vx) * h; p.vz += (-10.5 * p.az - 1.1 * p.vz) * h; p.ax += p.vx * h; p.az += p.vz * h; if (p.ax > .015) { p.ax = .015; p.vx *= -.3; } if (p.ax < -.55) { p.ax = -.55; p.vx = 0; } p.az = clamp(p.az, -.4, .4); } if (hyp(p.vx, p.vz) < .01 && hyp(p.ax, p.az) < .004) { p.ax = p.az = p.vx = p.vz = 0; this.awake.delete(p); } this.pose(p); }
  }
  // doors, drawers, lids
  move(p, dt) {
    const [lo, hi] = p.rng, S = hi - lo, was = p.x, sash = lo < 0;
    if (p.hand) { const h = p.hand.pinch.position; let g; if (p.kind === 'slide') g = p.x0 + a1.copy(h).sub(p.h0).dot(p.axis); else { let d = this.angle(p, h) - p.a0; d -= Math.round(d / (2 * PI)) * 2 * PI; g = p.x0 + d; } p.x += (clamp(g, lo, hi) - p.x) * (1 - Math.exp(-dt * 32)); p.v += ((p.x - was) / dt - p.v) * (1 - Math.exp(-dt * 18)); p.idle = 0; }
    else if (p.goal != null) { const k = p.name === 'door' ? 13 : p.name === 'fridge' ? 17 : p.kind === 'slide' ? 42 : 30, c = 2 * Math.sqrt(k); p.v += (k * (p.goal - p.x) - c * p.v) * dt; p.x += p.v * dt; if (Math.abs(p.goal - p.x) < .003 * S && Math.abs(p.v) < .02 * S) { p.x = p.goal; p.v = 0; p.goal = null; } }
    else { p.v *= Math.exp(-dt * (sash ? 9 : 2.2)); p.x += p.v * dt; if (!sash && p.x < .08 * S && p.v <= .06 * S && p.x > 0) p.goal = 0; }
    if (p.x < lo) { p.x = lo; if (p.v < -.4 * S) this.shutSound(p, 1); p.v = 0; } if (p.x > hi) { p.x = hi; if (p.v > .5 * S) this.sfx('set_plastic', .3, p.cw, .7); p.v *= -.12; }
    if (!sash) { if (p.shut && p.x > .012 * S) { p.shut = false; this.sfx({ drawer: 'drawer_o', door: 'door_o', fridge: 'fridge_o', bin: 'bin_o' }[p.snd] || 'cup_o', .6, p.cw); } else if (!p.shut && p.x <= .006 * S) { p.shut = true; this.shutSound(p, clamp(Math.abs(p.x - was) / dt / S * .5, .35, 1)); } } else if (Math.abs(p.x - was) / dt > .08 && this.t - (p.ts || -1) > .55) { p.ts = this.t; this.sfx('sash', .5, p.cw); }
    if (sash) { if (p.x > .15 && was <= .15) { this.sfx('beep', .5, p.cw); this.sfx('beep', .5, p.cw); this.note('Hood window too high', 'Lower it to protect the air flow', p.cw); } }
    if (p === this.door && p.x > .4 && was <= .4) { const k = this.app.lab.k; if (k >= 13 && k <= 15) this.note('Keep the door closed', 'A draught disturbs the baseline', p.cw); }
    // closers
    const free = !p.hand && p.goal == null && p.x > 0, H = this.app.input.head; if (free && p.name === 'door') { if (H.x > 2.5 && H.x < 4 && H.z > 3.05 && H.z < 5.1) p.idle = 0; else if (p.idle > 1.6) { p.x = Math.max(0, p.x - dt * (p.x > .25 ? .55 : .3)); p.v = 0; } } if (free && p.name === 'bin' && p.idle > 2.5) p.goal = 0; if (free && p.name === 'fridge' && p.idle > 24) p.goal = 0;
    if (p === this.door) { const L = this.lever, g = (p.hand || p.goal > 0) && p.x < .09 ? .62 : 0; L.x += (g - L.x) * (1 - Math.exp(-dt * 20)); }
    if (p.x !== was) for (const s of this.stools) if (!s.hand && Math.abs(s.cw.x - p.cw.x) < 1 && Math.abs(s.cw.z - p.cw.z) < 1) { a6.set(s.piv.x + s.pos.x, clamp(p.cw.y, .1, .6), s.piv.z + s.pos.z); const d = this.gap(p, a6, a5); if (d < .19) { a5.y = 0; if (a5.lengthSq() > .1) { a5.normalize(); s.pos.addScaledVector(a5, Math.min(.19 - d, .03)); s.vel.addScaledVector(a5, .06); this.wake(s); this.pose(s); } } }
    this.pose(p); if (!p.hand && p.goal == null && Math.abs(p.v) < .004 * S && !(p.x > 0 && ['door', 'bin', 'fridge'].includes(p.name)) && !(p === this.door && this.lever.x > .01)) { p.v = 0; this.awake.delete(p); }
  }
  shutSound(p, v) { this.sfx({ drawer: 'drawer_c', door: 'door_c', fridge: 'fridge_c', bin: 'bin_c' }[p.snd] || 'cup_c', .75 * v, p.cw); }
  roll(p, dt) {
    if (p.hand) { let x, z; if (p.far) { a1.copy(p.hand.o).addScaledVector(p.hand.d, p.far); x = a1.x - p.o0.x; z = a1.z - p.o0.z; } else { x = p.hand.pinch.position.x - p.h0.x; z = p.hand.pinch.position.z - p.h0.z; } a2.set(p.pos0.x + x - p.pos.x, 0, p.pos0.z + z - p.pos.z).multiplyScalar(11).clampLength(0, 2.6); p.vel.lerp(a2, 1 - Math.exp(-dt * 14)); } else p.vel.multiplyScalar(Math.exp(-dt * 1.7));
    const ox = p.pos.x, oz = p.pos.z; let x = p.piv.x + ox + p.vel.x * dt, z = p.piv.z + oz + p.vel.z * dt; const r = .24, sp0 = hyp(p.vel.x, p.vel.z); let hit = false;
    for (const [x0, x1, z0, z1] of FEET) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) { const k = [x - x0 + r, x1 + r - x, z - z0 + r, z1 + r - z], i = k.indexOf(Math.min(...k)); hit = true; if (i === 0) { x = x0 - r; if (p.vel.x > 0) p.vel.x *= -.3; } else if (i === 1) { x = x1 + r; if (p.vel.x < 0) p.vel.x *= -.3; } else if (i === 2) { z = z0 - r; if (p.vel.z > 0) p.vel.z *= -.3; } else { z = z1 + r; if (p.vel.z < 0) p.vel.z *= -.3; } }
    const gate = this.door.x > .9 && x > 2.95 && x < 3.55 || z > 4.1, X0 = z > 4.1 ? 1.95 : -3.93, X1 = z > 4.1 ? 4.5 : 3.93, Z0 = -2.34, Z1 = gate ? 5.85 : 3.74; if (x < X0 || x > X1) { x = clamp(x, X0, X1); p.vel.x *= -.3; hit = true; } if (z < Z0 || z > Z1) { z = clamp(z, Z0, Z1); p.vel.z *= -.3; hit = true; }
    for (const q of this.stools) if (q !== p) { const dx = x - q.piv.x - q.pos.x, dz = z - q.piv.z - q.pos.z, d = hyp(dx, dz); if (d < .5 && d > .001) { const o = .5 - d, u = dx / d, w = dz / d; x += u * o * .5; z += w * o * .5; q.pos.x -= u * o * .5; q.pos.z -= w * o * .5; q.vel.x -= u * sp0 * .4; q.vel.z -= w * sp0 * .4; this.wake(q); hit = true; } }
    if (hit && sp0 > .35 && this.t - (p.tk || 0) > .25) { p.tk = this.t; this.sfx('set_metal', clamp(sp0 * .4, .15, .7), p.cw, .8); if (p.hand) p.hand.pulse(.5, 30); }
    p.pos.x = x - p.piv.x; p.pos.z = z - p.piv.z; p.yv += (p.vel.x * .9 - p.vel.z * .7) * dt; p.yaw += p.yv * dt; p.yv *= Math.exp(-dt * 1.6); this.pose(p); if (!p.hand && hyp(p.vel.x, p.vel.z) < .012 && Math.abs(p.yv) < .02) { p.vel.set(0, 0, 0); p.yv = 0; this.awake.delete(p); }
  }
  rumble() { let s = null, m = .16; for (const p of this.stools) { const v = hyp(p.vel.x, p.vel.z); if (this.awake.has(p) && v > m) { m = v; s = p; } } if (s && !this.rl) this.rl = this.app.audio.loop('rollloop', s.cw.clone(), .5); else if (!s && this.rl) { this.rl(); this.rl = null; } }

  // ---- bare touch: fingertips press, push, spin and knock
  touch(h, dt) {
    const T0 = h.tip, P0 = h.palm.position; if (h.hook && h.prop) { const p = h.prop, g = this.gripNow(p, a6).distanceTo(h.pinch.position); h.hook -= dt; if (Math.abs(p.v) > .12 * (p.rng[1] - p.rng[0])) h.hook = .22; if (h.down) h.hook = 0; else if (g > .13 || h.hook <= 0 || p.v < -.2) { h.hook = 0; p.t0 = -9; this.drop(h); } } h.tv ??= V(); h.lt ??= T0.clone(); a1.copy(T0).sub(h.lt).divideScalar(Math.max(dt, .004)); if (a1.lengthSq() > 64) a1.set(0, 0, 0); h.tv.lerp(a1, 1 - Math.exp(-dt * 30)); h.lt.copy(T0); h.nearPart = null; if (h.prop || h.held || h.poke) return; const sp = h.tv.length(); let near = null;
    for (const p of this.list) {
      if (p.kind === 'child' || p.hand || a5.copy(p.cw).sub(T0).lengthSq() > (p.R + .16) ** 2 || !this.reach(p)) { if (p.tipIn === h) p.tipIn = null; if (p.ign === h) p.ign = null; continue; } const d1 = this.gap(p, T0, a3), d2 = this.gap(p, P0, a4) - .034, tip = d1 - .008 < d2, d = tip ? d1 - .008 : d2, n = tip ? a3 : a4, at = tip ? T0 : P0; if (d < .05 && (!near || d < near.d)) near = { d, p }; if (p.ign === h) { if (d > .025) p.ign = null; else continue; }
      if (p.kind === 'press') { const lim = p.name === 'shower' ? .03 : .004; if (d1 - .008 < lim && !p.tipIn) { p.tipIn = h; this.press(p, h); } else if (p.tipIn === h && d1 > lim + .03) p.tipIn = null; continue; }
      if (p.kind === 'hinge' || p.kind === 'slide') {
        const S = p.rng[1] - p.rng[0], g = this.gripNow(p, a6).distanceTo(T0); if (p.kind === 'slide') a5.copy(p.axis); else a5.crossVectors(p.axis, a1.copy(at).sub(p.piv)); const arm = p.kind === 'slide' ? 1 : a5.length(); a5.divideScalar(arm || 1); const s = -n.dot(a5);          // s > 0: the hand pushes towards "open"
        const pull = h.tv.dot(a5) / arm; if (g < .06 && pull * arm > .16 && p.x < .9 * p.rng[1] && p.goal == null) { this.take(p, h, false); h.hook = .25; return; }
        if (p.x < .02 * S && p.rng[0] === 0) { const push = p.name === 'door' && d < 0 && s > .5; if (g < .05 || push) { if (p.tipIn !== h) { p.tipIn = h; p.near = 0; h.pulse(.25, 20); } if (p.near < 9) p.near += dt; if (p.near > (push ? .02 : .4) && p.near < 9) { p.near = 9; h.pulse(.6, 45); this.toggle(p); } } else if (p.tipIn === h && g > .1) p.tipIn = null; }
        else if (d < 0 && arm > .05 && !(p.goal != null && p.near >= 9 && p.x < .9 * p.rng[1])) { const m = -d * s / arm; if (Math.abs(s) > .5) { p.goal = null; p.x = clamp(p.x + clamp(m, -.12, .12), ...p.rng); const v = h.tv.dot(a5) / arm; p.v = Math.sign(m) === Math.sign(v) ? clamp(v, -3 * S, 3 * S) : 0; p.idle = 0; this.wake(p); if (Math.random() < dt * 20) h.pulse(.18, 12); } } else if (g > .1 && p.tipIn === h) p.tipIn = null;
        continue;
      }
      if (d > 0) { if (p.tipIn === h) p.tipIn = null; continue; }
      if (p.kind === 'free') { if (sp < .1 || p.mode === 'back') continue; a5.set(n.x, 0, n.z); if (a5.lengthSq() < .1) continue; a5.normalize().negate(); if (p.tipIn !== h) { p.tipIn = h; h.pulse(.25, 18); this.knock(p, .3 + sp * .5); } this.leave(p); p.behind = null; this.wakeAbove(p); const along = Math.max(0, h.tv.x * a5.x + h.tv.z * a5.z); p.P.addScaledVector(a5, Math.min(.02, -d)); p.vel.x = a5.x * along; p.vel.z = a5.z * along; if (p.mode !== 'fall') { p.mode = 'settle'; const hi = (at.y - p.P.y) / p.ey; if (hi > .35 && along > 1.1 && p.ey > Math.min(p.f1, p.f2) * 1.1) { p.mode = 'fall'; p.vel.y = .35; p.w.set(a5.z, 0, -a5.x).multiplyScalar(Math.min(9, along * 5)); p.jumps = 1; } else p.to ??= null; } p.floor = p.P.y - p.ey; this.wake(p); }
      else if (p.kind === 'seat') { a5.set(at.x - p.cw.x, 0, at.z - p.cw.z); const w = (a5.z * h.tv.x - a5.x * h.tv.z) / Math.max(.02, a5.lengthSq()); if (Math.abs(w) > .8) { p.yv += (clamp(w, -14, 14) - p.yv) * .35; this.wake(p); if (this.t - (p.tk || 0) > .5) { p.tk = this.t; this.sfx('seatspin', .35, p.cw); h.pulse(.25, 20); } } if (Math.abs(n.y) < .5) { const s = p.parent; a5.set(n.x, 0, n.z).normalize().negate(); const al = Math.max(0, h.tv.dot(a5)); if (al > .15) { s.vel.x += (a5.x * al - s.vel.x) * .4; s.vel.z += (a5.z * al - s.vel.z) * .4; this.wake(s); } } }
      else if (p.kind === 'stool') { a5.set(p.cw.x - at.x, 0, p.cw.z - at.z).normalize(); const al = Math.max(0, h.tv.dot(a5)); if (al > .15) { p.vel.x += (a5.x * al - p.vel.x) * .4; p.vel.z += (a5.z * al - p.vel.z) * .4; this.wake(p); } }
      else if (p.kind === 'swing') { if (sp > .12) { const z = h.tv.dot(p.ez), x = h.tv.dot(p.ex); p.vx += (clamp(-z * 1.1, -2.4, 2.4) - p.vx) * .3; p.vz += (clamp(x * 1.1, -2.4, 2.4) - p.vz) * .3; this.wake(p); if (this.t - (p.tk || 0) > .6) { p.tk = this.t; this.sfx('cloth', .45, p.cw); h.pulse(.15, 25); } } }
    }
    h.nearPart = near?.p || null;
  }

  // ---- helpers
  note(t, s, at) { this.msg ??= (() => { const g = new Tag(); this.app.scene.add(g.m); return g; })(); this.msg.set(tr(t), tr(s), 'go'); this.msg.m.visible = true; this.msg.m.position.copy(at).addScaledVector(UP, .2); this.msg.m.lookAt(this.app.input.head); this.msg.m.scale.setScalar(.34 * Math.max(.8, at.distanceTo(this.app.input.head))); clearTimeout(this.mt); this.mt = setTimeout(() => this.msg.m.visible = false, 4200); }
  sfx(n, v, at, r) { this.app.audio.sfx(n, v, at.clone ? at.clone() : at, r); }
  // everything back to its place
  tidy(quick) {
    for (const h of [...this.app.input.xr, this.app.input.mouse]) if (h.prop) this.drop(h); for (const p of this.list) {
      if (p.kind === 'hinge' || p.kind === 'slide') { if (p.x !== 0) { if (quick) { p.x = p.v = 0; p.goal = null; p.shut = true; this.awake.delete(p); this.pose(p); } else this.toggle(p, 0); } }
      else if (p.kind === 'free' && p.mode !== 'home') { this.leave(p); p.base1 = null; if (quick) { p.mode = 'back'; p.fromP = p.c.clone(); p.fromQ = Q(); p.k = .999; p.mute = true; } else { p.mode = 'back'; p.fromP = p.P.clone(); p.fromQ = p.q.clone(); p.k = -Math.random() * .6; } this.wake(p); }
      else if (p.kind === 'stool' && (p.pos.lengthSq() > 1e-6 || p.yaw)) { p.pos.set(0, 0, 0); p.vel.set(0, 0, 0); p.yaw = p.yv = 0; this.pose(p); }
      else if (p.kind === 'press' && TOGGLE.has(p.name) && (p.goal ?? p.x) > .5) { p.cool = 0; this.press(p); }
      else if (p.name === 'focus' && (p.goal ?? p.x)) { p.goal = 0; this.wake(p); }
    }
  }
}
