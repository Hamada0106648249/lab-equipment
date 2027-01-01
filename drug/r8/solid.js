// The solid: bisoprolol molecules packed in layers, and the surface that they leave.
//
// The molecules are real, read from data/bisoprolol.pdb. Where they lie is drawn: data/packing.json is a pattern made by
// tests/pack.py so that they fit side by side without running into each other. It is not a crystal structure.
//
// In its own frame, in angstrom: x to his right, y up, z out of the solid towards him, 0 at the point he goes down to. Layer 0 is
// the foremost. An oval of every layer is drawn molecule by molecule, three layers deep. Around the oval the surface goes on as
// a picture of the same pattern, worked out here from the same atoms, and it fades into the fluid. The picture shows exactly the
// molecules that are not drawn themselves, so the one begins where the other ends.
//
// Nothing in this file moves, and nothing in it can be taken. A molecule that comes off is handed over by take(), once, with the
// place and the light it had. From then on it is not here any more, neither for the eye nor for a ray.
import * as THREE from 'three';
import { atomsMesh, el } from '../r2/mol.js';
import { domesMesh, detailOf, NEAR, FAR, TINY } from '../r4/domes.js';
import { packedMaterial, PALE, PACKED, CLEAR, CLEAR_GLSL } from './look.js';
import { WATER, WATER_GLSL } from './fluid.js';

const LAYERS = 3, CLOSE = 1.15;                                   // drawn at a time; metres from the eyes: nearer than this the finest atoms
const WALL = 9, INNER = 0.82, LOWEST = -1.02;                            // metres: how far the picture reaches; of the oval: nothing of the picture is needed inside this; metres: below this the floor of the room hides the molecules
const PICTURE = 320;                                              // its points, for one cell of the pattern
const SINKS = 1.5;                                                // angstrom a second: how fast the picture goes back to the next layer
const FRESH = 1.1;                                                // seconds in which the light reaches what has been laid bare
const RAY = atomsMesh([{ x: 0, y: 0, z: 0, e: 'C' }]).raycast;    // the ray test of r2/mol.js. It ends on the surface of an atom
const clamp01 = x => Math.min(1, Math.max(0, x));

// repeatable chance
export function chance(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), line = new THREE.Ray();

export class Solid {
  // packing: data/packing.json. atoms: one molecule about its own middle. carbon: the colour of its carbon atoms. scale: metres for one angstrom
  // floor: metres from the point he goes down to, down to the floor
  constructor({ packing, atoms, carbon, scale, floor, seed = 11 }) {
    Object.assign(this, { packing, atoms, scale, seed });
    this.count = atoms.length; this.thick = packing.cell.d;
    this.radii = Float32Array.from(atoms, a => el(a.e)[0]); this.reach = Math.max(...atoms.map((a, i) => Math.hypot(a.x, a.y, a.z) + this.radii[i]));
    this.colour = a => (a.e === 'C' ? carbon : el(a.e)[1]);
    this.kinds = packing.molecules.map(k => ({ at: new THREE.Vector3(...k.at), q: new THREE.Quaternion(...k.q), out: new THREE.Vector3(...k.out) }));
    this.object = new THREE.Group(); this.object.name = 'solid';
    this.material = packedMaterial(); this.sizes = { near: 0 };
    this.places = this.spread();
    // the neighbours of every place, in the order of data/packing.json: which place of its layer each of them is, or -1 beyond the oval
    const index = new Map(this.places.map((p, w) => [`${p.i},${p.j},${p.m}`, w]));
    this.links = this.places.map(p => Int16Array.from(packing.near[p.m], e => index.get(`${p.i + e.i},${p.j + e.j},${e.n}`) ?? -1));
    this.spots = Float32Array.from(this.places.flatMap(p => this.atoms.flatMap(a => v.set(a.x, a.y, a.z).applyMatrix4(p.pose).toArray())));      // the atoms of one layer, as if it lay at depth 0
    this.layers = Array.from({ length: LAYERS }, () => this.build());
    // what is behind the last layer: the dark between molecules. And under them, so that the white floor of the room is not seen in the solid
    const { wide, high, x, y } = CLEAR;
    this.back = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { ...WATER },
      vertexShader: `varying vec2 vAt; varying vec3 vRay; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vAt = position.xy * length(modelViewMatrix[0].xyz); vRay = p.xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 vAt; varying vec3 vRay; ${WATER_GLSL}${CLEAR_GLSL} void main() { gl_FragColor = vec4(mix(vec3(0.27, 0.17, 0.22), water(vRay), min(mist(vAt), 0.45)), 1.0); }` })); this.back.name = 'inside of the solid'; this.back.renderOrder = 7; this.object.add(this.back);
    const [l, r, b, t, foot] = [x - 2.6 * wide, x + 2.6 * wide, y - 2 * high, y + 2.6 * high, 0.004 - floor].map(k => k / scale);
    this.back.geometry.setAttribute('position', new THREE.Float32BufferAttribute([l, b, 0, r, b, 0, r, t, 0, l, t, 0, l, foot, 1, r, foot, 1, r, foot, 0, l, foot, 0], 3)); this.back.geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    this.wall = this.picture(); this.probe = { userData: { atoms, radii: this.radii, leaves: null }, geometry: { boundingSphere: new THREE.Sphere(new THREE.Vector3(), this.reach) }, material: {}, matrixWorld: new THREE.Matrix4() };
    this.reset();
  }

  // the places of one layer: every molecule whose middle lies in the oval. They are the same in every layer, because the
  // layers of this pattern stand straight behind each other
  spread() {
    const { a, b } = this.packing.cell, S = this.scale, out = [];
    for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) this.kinds.forEach((k, m) => {
      const x = i * a[0] + j * b[0] + k.at.x, y = i * a[1] + j * b[1] + k.at.y, rho = this.rho(x * S, y * S);
      if (rho > 1 || y * S < LOWEST) return;
      const p = new THREE.Vector3(x, y, k.at.z), pose = new THREE.Matrix4().compose(p, k.q, one);
      out.push({ i, j, m, p, q: k.q, rho, pose });
    });
    return out;
  }
  rho(x, y) { return Math.hypot((x - CLEAR.x) / CLEAR.wide, (y - CLEAR.y) / CLEAR.high); }      // metres from the point; 1 is the rim of the oval

  // one layer, as one mesh. Its atoms are drawn in the order of their distance from him, so that what is hidden costs nothing
  build() {
    const n = this.count, all = this.places.flatMap((p, w) => this.atoms.map((a, t) => ({ e: a.e, w, t, ...v.set(a.x, a.y, a.z).applyMatrix4(p.pose) })));
    const order = [...all.keys()].sort((i, j) => all[j].z - all[i].z), A = order.map(i => all[i]), where = new Int32Array(all.length);
    order.forEach((i, at) => { where[i] = at; });                   // the atom t of molecule w is drawn as number where[w * n + t]
    const mesh = domesMesh(A, { material: this.material, detail: FAR, wholes: A.map(a => a.w), leaves: new Float32Array(A.length).fill(-1), ao: new Float32Array(A.length).fill(1), colour: this.colour });
    mesh.name = 'solid'; this.object.add(mesh);
    const layer = { mesh, where, k: 0, there: new Uint8Array(this.places.length), left: 0, raw: new Float32Array(all.length), light: new Float32Array(all.length), fresh: new Map(), dirty: false };
    mesh.geometry.getAttribute('iAtom').setUsage(THREE.DynamicDrawUsage);
    mesh.raycast = (ray, found) => this.meet(layer, ray, found);
    return layer;
  }
  depthOf(k) { return (0.5 - k) * this.thick; }                    // where the middle of a layer lies, in angstrom

  // ---- as it is when he arrives: a step runs across the surface, so that there are edges from which molecules leave
  reset() {
    const rnd = chance(this.seed); this.front = 0; this.taken = 0; this.last = [];
    this.layers.forEach((layer, k) => {
      layer.k = k; layer.there.fill(1);
      if (k === 0) this.places.forEach((p, w) => { const x = p.p.x * this.scale, y = p.p.y * this.scale; if (x * 0.86 + (y - 0.3) * 0.5 + 0.16 * Math.sin(y * 4.2) > -0.12 || rnd() < 0.05) layer.there[w] = 0; });
      this.settle(layer);
    });
    for (const layer of this.layers) this.lightUp(layer); this.face = this.level; this.place();
  }
  settle(layer) { layer.left = layer.there.reduce((s, x) => s + x, 0); layer.mesh.position.z = this.depthOf(layer.k); layer.mesh.updateMatrix(); layer.fresh.clear(); }
  layerAt(k) { return this.layers.find(l => l.k === k) || null; }
  // is there a molecule at place u of layer k? beyond: what to say of one beyond the oval (u is -1), where the surface goes on
  has(k, u, beyond) {
    if (k < this.front) return false;
    if (u < 0) return beyond;
    const layer = this.layerAt(k); return !layer || !!layer.there[u];
  }

  // ---- the light on each atom: how much its neighbours hide. What each neighbour hides of it is in data/packing.json, so that
  // one that leaves can be taken out of the sum
  lightOf(raw) { const { lo, hi, floor, power } = this.packing.light; return floor + (1 - floor) * (1 - clamp01((raw - lo) / (hi - lo))) ** power; }
  lightUp(layer) {
    const n = this.count, { self } = this.packing.light;
    this.places.forEach((p, w) => {
      const sum = self[p.m].slice();
      this.packing.near[p.m].forEach((e, i) => { if (this.has(layer.k + e.k, this.links[w][i], layer.k + e.k > this.front)) for (let t = 0; t < n; t++) sum[t] += e.takes[t]; });
      for (let t = 0; t < n; t++) { layer.raw[w * n + t] = sum[t]; layer.light[w * n + t] = this.lightOf(sum[t]); }
      this.write(layer, w);
    });
  }
  // to the graphics chip: w is there or not, and this is the light on its atoms
  write(layer, w) {
    const n = this.count, A = layer.mesh.geometry.getAttribute('iAtom');
    for (let t = 0; t < n; t++) { const at = layer.where[w * n + t]; A.setZ(at, layer.light[w * n + t]); A.setW(at, layer.there[w] ? -1 : 0); }
    layer.dirty = true;
  }

  // ---- what leaves next. Only a molecule with nothing before it can go, and one that few neighbours hold goes first. So the
  // edges of a layer melt away, and a new layer is opened only when little is left of the one before. It is drawn, not computed
  hold(layer, w) {
    const near = this.packing.near[this.places[w].m], links = this.links[w]; let hold = 0;
    for (let i = 0; i < near.length; i++) { const e = near[i]; if (!this.has(layer.k + e.k, links[i], !e.blocks)) continue; if (e.blocks) return Infinity; hold += e.hold; }
    return hold;
  }
  next(rnd, free = () => true) {
    const list = [];
    for (const layer of this.layers) if (layer.k <= this.front + 1) this.places.forEach((p, w) => { if (layer.there[w]) { const hold = this.hold(layer, w); if (hold < Infinity) list.push({ layer, w, p, hold }); } });
    const least = list.reduce((m, c) => Math.min(m, c.hold), Infinity); let sum = 0;
    for (const c of list) {
      v.set(c.p.p.x, c.p.p.y, this.depthOf(c.layer.k) + c.p.p.z);
      c.weight = Math.exp((least - c.hold) / 5) * (1.15 - 0.75 * Math.min(1, c.p.rho)) * (this.last.some(q => q.distanceTo(v) < 16) ? 0.06 : 1) * (free(v) ? 1 : 1e-4); sum += c.weight;
    }
    let r = rnd() * sum; for (const c of list) { r -= c.weight; if (r <= 0) return c; }
    return list.at(-1) || null;
  }
  // it is not in the solid any more. What it had is given to the one that carries on with it: place and turn in this frame, the light on each atom, and the way out
  take({ layer, w, p }) {
    const n = this.count, at = new THREE.Vector3(p.p.x, p.p.y, this.depthOf(layer.k) + p.p.z), light = layer.light.slice(w * n, w * n + n);
    layer.there[w] = 0; layer.left--; this.taken++; layer.fresh.delete(w); this.write(layer, w);
    this.last.push(at.clone()); if (this.last.length > 3) this.last.shift();
    this.packing.near[p.m].forEach((e, i) => {                      // the light reaches the ones around it
      const other = this.layerAt(layer.k + e.k), u = this.links[w][i];
      if (!other || u < 0 || !other.there[u]) return;
      for (let t = 0; t < n; t++) other.raw[u * n + t] -= e.gives[t];
      other.fresh.set(u, 0);
    });
    if (layer.left === 0) this.advance(layer);
    return { p: at, q: p.q.clone(), out: this.kinds[p.m].out, light };
  }
  // the foremost layer has gone: it comes up again behind the last one, where nothing can be seen of it yet
  advance(layer) {
    this.front = layer.k + 1; layer.k += LAYERS; layer.there.fill(1); this.settle(layer); this.lightUp(layer);
  }

  // ---- Does one that has let go run into the solid? at: its atoms in this frame, x, y and z of each. mid: its middle. keep: angstrom that have to stay
  // between two balls. Gives the number of places where they come nearer than that, the way out of it, and the turn that helps. It is no force and no
  // simulation: it only sees to it that one molecule is not drawn inside another
  meets(at, mid, keep, out, turn) {
    const n = this.count, R = this.radii, B = this.spots, far = this.reach * 2 + keep; let hits = 0; out.set(0, 0, 0); turn.set(0, 0, 0);
    for (const layer of this.layers) {
      const dz = this.depthOf(layer.k); if (Math.abs(mid.z - dz) > far + 1) continue;
      for (let w = 0; w < this.places.length; w++) {
        if (!layer.there[w]) continue; const p = this.places[w].p, x = p.x - mid.x, y = p.y - mid.y, z = p.z + dz - mid.z; if (x * x + y * y + z * z > far * far) continue;
        for (let s = 0; s < n; s++) {
          const i = (w * n + s) * 3, bx = B[i], by = B[i + 1], bz = B[i + 2] + dz, ex = bx - mid.x, ey = by - mid.y, ez = bz - mid.z, near = this.reach + R[s] + keep; if (ex * ex + ey * ey + ez * ez > near * near) continue;
          for (let t = 0; t < n; t++) {
            const ax = at[3 * t], ay = at[3 * t + 1], az = at[3 * t + 2], dx = ax - bx, dy = ay - by, dh = az - bz, need = R[s] + R[t] + keep, d2 = dx * dx + dy * dy + dh * dh; if (d2 >= need * need || d2 < 1e-6) continue;
            const k = need / Math.sqrt(d2) - 1, px = dx * k, py = dy * k, pz = dh * k, lx = ax - mid.x, ly = ay - mid.y, lz = az - mid.z; hits++;
            out.x += px; out.y += py; out.z += pz; turn.x += ly * pz - lz * py; turn.y += lz * px - lx * pz; turn.z += lx * py - ly * px;
          }
        }
      }
    }
    if (hits) { out.divideScalar(hits); turn.divideScalar(hits); }
    return hits;
  }

  // ---- once a frame. k: how large the molecules are, of their full size
  move(dt) {
    const n = this.count;
    for (const layer of this.layers) for (const [w, t0] of layer.fresh) {
      const t1 = t0 + dt, part = t1 >= FRESH ? 1 : dt / (FRESH - t0);
      for (let t = 0; t < n; t++) { const i = w * n + t; layer.light[i] += (this.lightOf(layer.raw[i]) - layer.light[i]) * part; }
      this.write(layer, w); if (t1 >= FRESH) layer.fresh.delete(w); else layer.fresh.set(w, t1);
    }
    const to = this.level - this.face; this.face += Math.sign(to) * Math.min(Math.abs(to), SINKS * dt); this.place();
  }
  // where the picture has to stand, in angstrom: level with the foremost layer only while that is whole, and with the next one as soon as it has gaps, and so on. So
  // what is left of the layers before it stands out from the picture, and nowhere does he look past the edge of the picture into the solid. It moves there slowly: see move()
  get level() {
    const open = k => { const x = clamp01((0.97 - this.layerAt(k).left / this.places.length) / 0.27); return x * x * (3 - 2 * x); }, one = open(this.front);
    return this.depthOf(this.front + one + one * open(this.front + 1)) + 0.9;
  }
  place() {
    for (const layer of this.layers) { layer.mesh.renderOrder = 2 + layer.k - this.front; if (layer.dirty) { layer.dirty = false; layer.mesh.geometry.getAttribute('iAtom').needsUpdate = true; } }
    this.back.position.z = this.depthOf(this.front + LAYERS - 1) - this.thick * 0.75;
    const P = this.back.geometry.getAttribute('position'), z = this.face - 0.8 - this.back.position.z; if (Math.abs(P.getZ(4) - z) > 1e-4) { P.setZ(4, z); P.setZ(5, z); P.needsUpdate = true; }      // the dark under them ends just behind the picture
  }
  // how finely it is drawn: by the distance of his eyes, in metres
  see(metres) {
    const near = metres < CLOSE + (this.sizes.near ? 0.15 : 0) ? 1 : 0; this.sizes.near = near;
    for (const l of this.layers) detailOf(l.mesh, l.k - this.front > 1 ? TINY : near ? NEAR : FAR);
  }

  // ---- a ray: first the ball around each molecule, and then the atoms of those it passes through, with the ray test of r2/mol.js
  meet(layer, ray, found) {
    const o = layer.mesh.matrixWorld; line.copy(ray.ray).applyMatrix4(m4.copy(o).invert());
    const { origin: f, direction: d } = line, R2 = this.reach * this.reach, hits = [], P = this.probe;
    for (let w = 0; w < this.places.length; w++) {
      if (!layer.there[w]) continue;
      const p = this.places[w].p, x = p.x - f.x, y = p.y - f.y, z = p.z - f.z, t = x * d.x + y * d.y + z * d.z, far2 = x * x + y * y + z * z;
      if (far2 - t * t > R2 || t < 0 && far2 > R2) continue;
      P.matrixWorld.multiplyMatrices(o, this.places[w].pose); const before = hits.length; RAY.call(P, ray, hits);
      if (hits.length > before) hits[before].place = { k: layer.k, w };
    }
    if (!hits.length) return;
    const hit = hits.reduce((a, b) => (b.distance < a.distance ? b : a)); hit.object = layer.mesh; found.push(hit);
  }

  // ---- the surface around the oval: one cell of the pattern, seen from straight before it, and repeated. The picture is
  // worked out here, point by point, from the same atoms, the same light and the same colours
  picture() {
    const { a, b } = this.packing.cell, N = PICTURE, out = new Uint8Array(N * N * 4), whose = new Uint8Array(N * N), c = new THREE.Color(), pale = new THREE.Color(...PALE), n = this.count, light = this.packing.light;
    const near = [];
    for (let k = 0; k < 2; k++) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) this.kinds.forEach((kind, m) => {
      const pose = new THREE.Matrix4().compose(new THREE.Vector3(i * a[0] + j * b[0] + kind.at.x, i * a[1] + j * b[1] + kind.at.y, kind.at.z - k * this.thick), kind.q, one);
      const sum = light.self[m].slice(); for (const e of this.packing.near[m]) if (k + e.k >= 0) for (let t = 0; t < n; t++) sum[t] += e.takes[t];
      this.atoms.forEach((q, t) => { v.set(q.x, q.y, q.z).applyMatrix4(pose); c.set(this.colour(q)).lerp(pale, PACKED); near.push({ x: v.x, y: v.y, z: v.z, r: this.radii[t], ao: this.lightOf(sum[t]), c: [c.r, c.g, c.b], who: 1 + ((i + 2) * 5 + j + 2) * 2 + m }); });
    });
    near.sort((p, q) => q.z + q.r - p.z - p.r);
    const u = this.material.uniforms, sky = u.uSky.value, ground = u.uGround.value, key = u.uKey.value, fill = u.uFill.value, back = u.uBack.value, unit = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
    const K = unit(-0.42, 0.74, 0.52), F = unit(0.68, -0.12, 0.36), B = unit(0.10, 0.25, -0.95), step = (lo, hi, x) => { const t = clamp01((x - lo) / (hi - lo)); return t * t * (3 - 2 * t); }, mean = [0, 0, 0];
    // the points of one row, and which atoms can come into it
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const s = (i + 0.5) / N, t = (j + 0.5) / N, x = s * a[0] + t * b[0], y = s * a[1] + t * b[1]; let best = null, top = -Infinity;
      for (const p of near) { if (p.z + p.r <= top) break; const dx = x - p.x, dy = y - p.y, h = p.r * p.r - dx * dx - dy * dy; if (h <= 0) continue; const z = p.z + Math.sqrt(h); if (z > top) { top = z; best = p; } }
      let rgb = [0.03, 0.014, 0.025]; whose[j * N + i] = best ? best.who : 0;      // which molecule this point belongs to: 0 none, or its cell, from 2 to the left and below, and which of the two
      if (best) {
        const nx = (x - best.x) / best.r, ny = (y - best.y) / best.r, nz = (top - best.z) / best.r, k1 = Math.max(0, nx * K[0] + ny * K[1] + nz * K[2]), k2 = Math.max(0, nx * F[0] + ny * F[1] + nz * F[2]) * 0.42, k3 = Math.max(0, nx * B[0] + ny * B[1] + nz * B[2]) * 0.26;
        const e = step(-0.85, 0.6, ny), band = (1 - step(-0.05, 0.7, Math.abs(ny))) * 0.22, env = ['r', 'g', 'b'].map(q => ground[q] + (sky[q] - ground[q]) * e + sky[q] * band);
        rgb = ['r', 'g', 'b'].map((q, w) => (best.c[w] * (key[q] * k1 + fill[q] * k2 + back[q] * k3) + env[w] * u.uEnv.value * 0.22) * best.ao);
      }
      c.setRGB(...rgb).convertLinearToSRGB(); out.set([clamp01(c.r) * 255, clamp01(c.g) * 255, clamp01(c.b) * 255, 255], (j * N + i) * 4); rgb.forEach((q, w) => { mean[w] += q / N / N; });
    }
    const map = new THREE.DataTexture(out, N, N); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = 8; map.needsUpdate = true;
    const which = new THREE.DataTexture(whose, N, N, THREE.RedFormat); which.wrapS = which.wrapT = THREE.RepeatWrapping; which.needsUpdate = true;      // never mixed: read point by point
    this.mean = mean; this.map = map; this.which = which; this.whose = whose; const at = this.kinds.map(k => new THREE.Vector2(k.at.x, k.at.y));
    const D = a[0] * b[1] - a[1] * b[0], S = this.scale;            // from metres on the surface to the cell
    // A ring around the oval, so that the chip has nothing to do where the molecules themselves are drawn. position: a direction, and 0 at the inner edge, 1 at the outer one
    const ring = new THREE.BufferGeometry(), corners = [], index = [], M = 96; for (let i = 0; i < M; i++) { const t = i / M * 2 * Math.PI, p = 2 * i, q = 2 * ((i + 1) % M); corners.push(Math.cos(t), Math.sin(t), 0, Math.cos(t), Math.sin(t), 1); index.push(p, p + 1, q, q, p + 1, q + 1); }
    ring.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)); ring.setIndex(index); ring.boundingSphere = new THREE.Sphere(new THREE.Vector3(), WALL);
    const wall = new THREE.Mesh(ring, new THREE.ShaderMaterial({
      uniforms: { ...WATER, uMap: { value: map }, uWhose: { value: which }, uA: { value: new THREE.Vector2(...a) }, uB: { value: new THREE.Vector2(...b) }, uTwo: { value: at }, uScale: { value: S }, uCell: { value: new THREE.Matrix3().set(b[1] / D / S, -b[0] / D / S, 0, -a[1] / D / S, a[0] / D / S, 0, 0, 0, 1) }, uK: { value: 1 }, uDry: { value: 0 }, uFace: { value: 1 }, uSize: { value: 99 }, uLower: { value: 0 }, uZoom: { value: 0 }, uSharp: { value: 1 }, uGrain: { value: null }, uPowder: { value: new THREE.Color(0xf3efe6) } },
      vertexShader: `uniform float uK, uDry; varying vec2 vAt; varying vec3 vRay;
void main() {
  vAt = position.z > 0.5 ? position.xy * ${WALL.toFixed(1)} : (vec2(${CLEAR.x.toFixed(3)}, ${CLEAR.y.toFixed(3)}) + position.xy * vec2(${CLEAR.wide.toFixed(3)}, ${CLEAR.high.toFixed(3)}) * ${INNER.toFixed(2)}) * uK * step(uDry, 0.499);      // on the way there is no hole in it at first
  vec4 p = modelViewMatrix * vec4(vAt, 0.0, 1.0); vRay = p.xyz; gl_Position = projectionMatrix * p;
}`,
      fragmentShader: `uniform sampler2D uMap, uWhose, uGrain; uniform vec2 uA, uB, uTwo[2]; uniform float uScale; uniform mat3 uCell; uniform float uK, uDry, uFace, uSize, uLower, uZoom, uSharp; uniform vec3 uPowder; varying vec2 vAt; varying vec3 vRay;
${WATER_GLSL}${CLEAR_GLSL}
const vec2 OVAL = vec2(${CLEAR.x.toFixed(3)}, ${CLEAR.y.toFixed(3)}), HALF = vec2(${CLEAR.wide.toFixed(3)}, ${CLEAR.high.toFixed(3)}); const float LOWEST = ${LOWEST.toFixed(3)};
// The powder on the way down: the same grain at every size. As the magnification grows, each size of grain grows with it, the
// largest fades out and a finer one comes in. uZoom is the magnification as a power of two. uSharp: where the magnification grows
// fastest the grain is fainter, as it would be to an eye that cannot follow it, so that it does not flicker
vec2 grain(vec2 at) {
  vec2 s = vec2(0.0); float f = fract(uZoom), n = floor(uZoom);
  for (int i = 0; i < 5; i++) {
    float k = float(i) - f, w = sin(3.14159 * (k + 1.0) / 5.0), h = n + float(i);
    s += w * w * (texture2D(uGrain, at * exp2(k) * 1.3 + fract(vec2(h * 0.7548, h * 0.5698))).xy - 0.5);
  }
  return s;
}
void main() {
  vec2 own = vAt / uK;
  vec2 cell = (uCell * vec3(own, 0.0)).xy;
  if (uDry < 0.5 && length((own - OVAL) / HALF) < 1.3) {           // near the oval: does this point belong to a molecule that is drawn itself?
    float who = floor(texture2D(uWhose, cell).r * 255.0 + 0.5) - 1.0; vec2 middle = own;
    if (who >= 0.0) { float m = mod(who, 2.0), c = floor(who / 2.0); vec2 at = floor(cell) + vec2(floor(c / 5.0), mod(c, 5.0)) - 2.0; middle = (at.x * uA + at.y * uB + (m < 0.5 ? uTwo[0] : uTwo[1])) * uScale; }
    if (length((middle - OVAL) / HALF) <= 1.0 && middle.y >= LOWEST) discard;
  }
  if (length(vAt + vec2(0.0, uLower)) > uSize) discard;            // on the way it is only as large as the face of the tablet is by then
  if (uFace < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > uFace) discard;      // and it takes the place of that face point by point
  vec3 c = texture2D(uMap, cell).rgb;
  if (uDry > 0.0) {
    vec2 g = grain(vAt); vec3 n = normalize(vec3(-g * 1.9 * uSharp, 1.0));
    c = mix(c, uPowder * (0.52 + 0.50 * max(0.0, dot(n, normalize(vec3(-0.42, 0.74, 0.62))))), uDry);
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, water(vRay), mist(vAt));
}`,
    }));
    wall.name = 'solid further off'; wall.renderOrder = 6; wall.frustumCulled = false;
    wall.raycast = (ray, found) => {                                // a plane, without the points that belong to a molecule that is drawn itself
      line.copy(ray.ray).applyMatrix4(m4.copy(wall.matrixWorld).invert()); const t = -line.origin.z / line.direction.z;
      if (!(t > 0) || line.origin.z < 0) return;
      v.copy(line.direction).multiplyScalar(t).add(line.origin); if (Math.hypot(v.x, v.y) > WALL || this.drawn(v.x, v.y)) return;
      const point = v.applyMatrix4(wall.matrixWorld).clone(), distance = ray.ray.origin.distanceTo(point); if (distance >= ray.near && distance <= ray.far) found.push({ distance, point, object: wall, face: null, uv: null });
    };
    return wall;
  }
  // does this point of the surface belong to a molecule that is drawn itself? The same question as in the shader. Metres from the point he goes down to
  drawn(x, y) {
    if (this.rho(x, y) > 1.3) return false;
    const { a, b } = this.packing.cell, D = a[0] * b[1] - a[1] * b[0], S = this.scale, s = (x * b[1] - y * b[0]) / D / S, t = (y * a[0] - x * a[1]) / D / S, i = Math.floor(s), j = Math.floor(t), N = PICTURE;
    const who = this.whose[Math.floor((t - j) * N) * N + Math.floor((s - i) * N)] - 1; if (who < 0) return this.rho(x, y) <= 1 && y >= LOWEST;
    const m = who % 2, c = who >> 1, u = i + Math.floor(c / 5) - 2, w = j + c % 5 - 2, k = this.kinds[m].at, px = (u * a[0] + w * b[0] + k.x) * S, py = (u * a[1] + w * b[1] + k.y) * S;
    return this.rho(px, py) <= 1 && py >= LOWEST;
  }
}
