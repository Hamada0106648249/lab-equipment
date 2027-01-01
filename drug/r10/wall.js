// The wall of the gut: one lipid bilayer, standing upright across the space and cut open towards him, so that he sees into it.
//
// The sheet is the one of ../r4/bilayer.js, used as it is: the same shapes, the same measured geometry, the same net. It is not
// copied and not changed there. Three things are this page's own, and all of them are in this file:
//   it stands upright. In ../r4/ the sheet lies flat with its cut edge towards him; here it is turned, nothing more
//   it makes way. Where a molecule is in the sheet, the lipids around it stand aside, each as a whole, so that the molecule is not
//   drawn inside them. How far each one stands aside goes to the graphics chip as one small picture, 1 point for a lipid, and the
//   shader of ../r4/domes.js gets one line more that reads it. That is drawn, not computed: no force and no energy is behind it
//   it fades into the fluid further off, like everything else that stands in it
//
// The frame of this file, the frame of the wall, is in angstrom, from the point that he goes down to, which lies on the corner of
// the wall: x goes across, from the face on the gut side (0) through the wall to the face on the blood side (THICK). y is up.
// z comes out of the cut, towards him; the wall goes on behind the cut, where z is less than 0.
import * as THREE from 'three';
import { Bilayer, COLOUR } from '../r4/bilayer.js';
import { detailOf, FAR } from '../r4/domes.js';
import { WATER, WATER_GLSL } from '../r8/fluid.js';

export const HALF = 26.6, THICK = 2 * HALF;                       // angstrom from the middle of the sheet to the outermost headgroups; the whole wall
const COLUMNS = 24, ROWS = 24, RISE = 30;                         // how large the sheet is: lipids upwards and into the depth; angstrom from the point he goes down to up to the middle of its height
const CLOSE = 1.05, FARTHER = 3.4, SLACK = 0.12;                  // metres from his eyes: up to here the finest atoms, up to there whole lipids, beyond it beads
const WIDE = 8.2, NEAR = 15, NONE = 28, MOST = 11;              // angstrom: how wide a way is made; up to here a lipid stands aside in full, from there on not at all; no lipid goes further than this
const BEFORE = 3.5, OVER = 8, SETTLE = 0.16;                      // angstrom: so far before the molecule the lipids begin; over this much they get there; seconds in which a lipid follows
const SIDE = 64;                                                  // points in one row of the picture
// Behind the whole lipids ../r4/ draws heads alone, two balls for each, on a dark board: that is enough for eyes before the cut. Here he can stand close to a face.
// There the heads of the next rows are drawn atom by atom instead, in patches, and the board gets a picture of what lies under the heads
const FACES = { rows: 8, columns: 8, near: 1.25, slack: 0.12, period: 26 };      // rows that have such heads; how large one patch is, in lipids; metres from his eyes, up to there they are drawn; angstrom after which the picture repeats
// From where he may look at it, in the frame of the sheet: x up, y into the depth, z to the gut. The atoms that are nearest to his eyes are drawn first, so that
// the ones behind them cost nothing. ../r4/ knows one order, for eyes before the cut. Here he can also stand at either face, so there are five
const WAYS = [[0, -1, 0], [0, -0.7, 0.72], [0, -0.7, -0.72], [0, 0, 1], [0, 0, -1]];
export const MIST = { from: 2.0, to: 5.2 };                       // metres from his eyes: where the wall begins to fade, and where it is gone

function patch(source, changes) {
  for (const [old, now] of changes) { if (!source.includes(old)) throw new Error(`the shader of r4/domes.js has changed: ${old.slice(0, 50)}`); source = source.replaceAll(old, now); }
  return source;
}
const a = new THREE.Vector3(), b = new THREE.Vector3(), inverse = new THREE.Matrix4(), line = new THREE.Ray();
const { clamp } = THREE.MathUtils, soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// one colour or a picture, without light, that fades into the fluid exactly as the lipids before it do
const misty = (colour, map = null, times = [1, 1]) => new THREE.ShaderMaterial({
  uniforms: { ...WATER, uMap: { value: map }, uColour: { value: colour || new THREE.Color() } }, defines: map ? { PICTURE: 1 } : {},
  vertexShader: `varying vec2 vAt; varying vec3 vRay; void main() { vAt = uv * vec2(${times.map(t => t.toFixed(4)).join(', ')}); vec4 p = modelViewMatrix * vec4(position, 1.0); vRay = p.xyz; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform sampler2D uMap; uniform vec3 uColour; varying vec2 vAt; varying vec3 vRay;
${WATER_GLSL}
void main() {
#ifdef PICTURE
  gl_FragColor = vec4(texture2D(uMap, vAt).rgb, 1.0);
#else
  gl_FragColor = vec4(uColour, 1.0);
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, water(vRay), uWet * smoothstep(${MIST.from.toFixed(2)}, ${MIST.to.toFixed(2)}, length(vRay)));
}`,
});
// what lies under the heads: links and tails, seen from above, as a picture that repeats. Round things side by side, lit from above, the deeper the darker
function under(N = 256, M = 6) {
  let s = 21; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, at = Array.from({ length: M * M }, () => [0.5 + 0.7 * (rnd() - 0.5), 0.5 + 0.7 * (rnd() - 0.5), rnd(), 0.5 + 0.5 * rnd()]), mod = i => (i + M) % M, out = new Uint8Array(N * N * 4), colours = [COLOUR.link, COLOUR.tail].map(h => new THREE.Color(h)), c = new THREE.Color();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * M, v = y / N * M, i = Math.floor(u), j = Math.floor(v); let high = 0.02, own = null, nx = 0, rim = 0;
    for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const k = at[mod(j + n) * M + mod(i + m)], dx = (u - i - m - k[0]) / 0.72, dy = (v - j - n - k[1]) / 0.72, h = 1 - dx * dx - dy * dy; if (h > 0) { const z = Math.sqrt(h) * 0.5 + k[3] * 0.6; if (z > high) { high = z; own = k; nx = dx; rim = h; } } }
    c.setRGB(0, 0, 0); if (own) c.copy(colours[own[2] < 0.55 ? 0 : 1]).multiplyScalar((0.03 + 0.36 * high * (0.62 + 0.45 * nx)) * (0.12 + 0.88 * soft(rim / 0.55))); c.convertLinearToSRGB(); out.set([c.r * 255, c.g * 255, c.b * 255, 255], (y * N + x) * 4);
  }
  const t = new THREE.DataTexture(out, N, N); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export class Wall {
  // data: data/lipid.json. measured: the membrane of data/pocket.json. scale: metres for one angstrom
  constructor({ data, measured, scale }) {
    const sheet = this.sheet = new Bilayer({ columns: COLUMNS, rows: ROWS, data, measured, scale });
    this.scale = scale; this.measured = measured; this.thick = THICK;
    // upright: along the cut edge becomes up, into the sheet becomes away from him, and its upper side looks to the gut
    this.object = sheet.object; this.object.name = 'wall'; this.object.scale.setScalar(1);
    this.object.quaternion.setFromRotationMatrix(inverse.makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0))); this.object.position.set(HALF, RISE, 0);
    this.high = [RISE - sheet.half, RISE + sheet.half]; this.deep = sheet.deep;      // how far the sheet reaches up and down, and into the depth
    // ---- the picture that says how far each lipid stands aside. Only the whole lipids, the ones at the cut, ever do
    this.whole = sheet.lipids.filter(l => sheet.isWhole(l)); const rows = Math.ceil(sheet.lipids.length / SIDE);
    this.aside = new Float32Array(SIDE * rows * 4); this.want = new Float32Array(SIDE * rows * 2);
    this.picture = new THREE.DataTexture(this.aside, SIDE, rows, THREE.RGBAFormat, THREE.FloatType); this.picture.minFilter = this.picture.magFilter = THREE.NearestFilter; this.picture.needsUpdate = true;
    const m = this.material = sheet.material;
    m.vertexShader = patch(m.vertexShader, [
      ['uniform float uOpen, uLift;', 'uniform float uOpen, uLift;\nuniform highp sampler2D uAside;                                     // how far each lipid stands aside now, in angstrom'],
      ['vCen = (modelViewMatrix * vec4(iPos, 1.0)).xyz;', `int who = int(iWhole + 0.5); vec4 told = texelFetch(uAside, ivec2(who % ${SIDE}, who / ${SIDE}), 0); vec3 aside = told.xyz; if (told.w > 0.5 && iAtom.x > 2.0) here = 0.0;      // its head is drawn atom by atom now\n  vCen = (modelViewMatrix * vec4(iPos + aside, 1.0)).xyz;`],
      ['wNa = toView(iNa, s); wNb = toView(iNb, s); wNc = toView(iNc, s); wNd = toView(iNd, s);', 'vec4 by = vec4(aside, 0.0); wNa = toView(iNa + by, s); wNb = toView(iNb + by, s); wNc = toView(iNc + by, s); wNd = toView(iNd + by, s);      // the atoms of one lipid go together'],
    ]);
    m.fragmentShader = patch(m.fragmentShader, [
      ['uniform float uContact, uGlow;', `uniform float uContact, uGlow;\n${WATER_GLSL}`],
      ['#include <colorspace_fragment>', `#include <colorspace_fragment>\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, water(rd), uWet * smoothstep(${MIST.from.toFixed(2)}, ${MIST.to.toFixed(2)}, length(vCen)));`],
    ]);
    Object.assign(m.uniforms, WATER, { uAside: { value: this.picture } });
    // ---- the heads near his eyes, atom by atom. The deeper an atom lies, the darker it is
    const shapes = sheet.kit.shapes.map(l => l.filter(k => k.part === 'choline' || k.part === 'phosphate' || k.name === 'G3')), first = Math.max(...this.whole.map(l => l.row)) + 1, patches = new Map();
    for (const l of sheet.lipids) if (l.row >= first && l.row < first + FACES.rows) { const key = `${l.leaf} ${Math.floor(l.col / FACES.columns)}`; (patches.get(key) || patches.set(key, []).get(key)).push(l); }
    this.patches = [...patches.values()].map(list => {
      const mesh = sheet.draw(list, shapes, FAR, 1), g = mesh.geometry, light = g.getAttribute('iAtom'), P = g.getAttribute('iPos'); for (let i = 0; i < P.count; i++) { const v = 0.34 + 0.66 * soft((Math.abs(P.getZ(i)) - 18.6) / 4.2); light.setY(i, v); light.setZ(i, v); }
      const x = list.map(l => l.x), y = list.map(l => l.y); mesh.name = 'heads near by'; return { mesh, list, leaf: list[0].leaf, on: false, low: [Math.min(...x) - 4, Math.min(...y) - 4], high: [Math.max(...x) + 4, Math.max(...y) + 4] };
    });
    const top = sheet.slab.geometry.boundingBox || (sheet.slab.geometry.computeBoundingBox(), sheet.slab.geometry.boundingBox), size = top.getSize(new THREE.Vector3()), picture = under(), times = [size.x / FACES.period, size.y / FACES.period]; sheet.slab.material = misty(sheet.slab.material.color); sheet.slab.renderOrder = 3;
    this.boards = [1, -1].map(leaf => { const b5 = new THREE.Mesh(new THREE.PlaneGeometry(size.x, size.y), misty(null, picture, times)); b5.name = 'under the heads'; b5.position.set(0, (top.min.y + top.max.y) / 2, leaf * (top.max.z + 0.06)); if (leaf < 0) b5.rotation.y = Math.PI; b5.renderOrder = 2; b5.userData.leaf = leaf; this.object.add(b5); return b5; });
    // ---- a ray meets every atom where it is drawn now, and ends on its surface
    for (const mesh of this.object.children) if (mesh.userData.atoms) this.meetable(mesh);
    this.meshes = [...sheet.pieces.flatMap(p => [p.atoms, p.beads, p.backAtoms, p.backBeads].map(mesh => ({ mesh, x: p.middle, y: 12 }))), ...sheet.fields.map(mesh => ({ mesh, x: mesh.geometry.boundingSphere.center.x, y: 60 })), ...this.patches.map(({ mesh, low, high }) => ({ mesh, x: (low[0] + high[0]) / 2, y: (low[1] + high[1]) / 2 }))];
    for (const k of this.meshes) { k.ways = WAYS.map((w, i) => (i ? this.sorted(k.mesh.geometry, w) : k.mesh.geometry)); k.now = 0; }
    this.moving = false;
  }

  // the same atoms in another order: the ones that are furthest this way come first
  sorted(g, [x, y, z]) {
    const P = g.getAttribute('iPos'), n = P.count, key = Float32Array.from({ length: n }, (_, i) => P.getX(i) * x + P.getY(i) * y + P.getZ(i) * z), order = [...key.keys()].sort((i, j) => key[j] - key[i]), out = new THREE.InstancedBufferGeometry();
    for (const [name, A] of Object.entries(g.attributes)) { if (!A.isInstancedBufferAttribute) continue; const k = A.itemSize, to = new Float32Array(n * k); order.forEach((from, at) => { for (let c = 0; c < k; c++) to[at * k + c] = A.array[from * k + c]; }); out.setAttribute(name, new THREE.InstancedBufferAttribute(to, k)); }
    out.instanceCount = n; out.boundingBox = g.boundingBox; out.boundingSphere = g.boundingSphere; return out;
  }
  // every mesh in each of its orders, drawn once, so that nothing has to be sent to the graphics chip later, while he walks about
  load(draw) {
    const kept = this.meshes.map(k => [k, k.now, k.mesh.visible, k.mesh.frustumCulled]);
    WAYS.forEach((_, way) => { for (const k of this.meshes) { k.mesh.visible = true; k.mesh.frustumCulled = false; this.turnTo(k, way); } draw(); });
    for (const [k, way, seen, culled] of kept) { this.turnTo(k, way); k.mesh.visible = seen; k.mesh.frustumCulled = culled; }
  }
  turnTo(k, way) { if (k.now === way) return; const detail = k.mesh.geometry.userData.detail; k.now = way; k.mesh.geometry = k.ways[way]; detailOf(k.mesh, detail); }

  // the atoms of one mesh by lipid, so that a ray asks only the lipids that it passes near
  meetable(mesh) {
    const A = mesh.userData.atoms, R = mesh.userData.radii, sheet = this.sheet, groups = new Map();
    A.forEach((k, i) => { let g = groups.get(k.lipid); if (!g) groups.set(k.lipid, g = { id: k.lipid, list: [] }); g.list.push(i); });
    for (const g of groups.values()) { a.set(0, 0, 0); for (const i of g.list) a.add(b.set(A[i].x, A[i].y, A[i].z)); a.divideScalar(g.list.length); g.x = a.x; g.y = a.y; g.z = a.z; g.r = Math.max(...g.list.map(i => Math.hypot(A[i].x - a.x, A[i].y - a.y, A[i].z - a.z) + R[i])); }
    const all = [...groups.values()], ball = mesh.geometry.boundingSphere; ball.radius += MOST;      // a lipid that stands aside may reach further than the mesh did
    mesh.raycast = (ray, found) => {
      if (!mesh.visible || !this.object.visible) return;
      const grow = mesh.matrixWorld.getMaxScaleOnAxis(); a.copy(ball.center).applyMatrix4(mesh.matrixWorld);
      if (ray.ray.distanceSqToPoint(a) > (ball.radius * grow) ** 2 || ray.ray.origin.distanceTo(a) - ball.radius * grow > ray.far) return;
      line.copy(ray.ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
      const { x: ox, y: oy, z: oz } = line.origin, { x: dx, y: dy, z: dz } = line.direction; let best = -1, top = Infinity;
      for (const g of all) {
        if (this.aside[g.id * 4 + 3] > 0.5 && R[g.list[0]] > 2) continue;      // not drawn now: the same head is there atom by atom
        const sx = this.aside[g.id * 4], sy = this.aside[g.id * 4 + 1], gx = g.x + sx - ox, gy = g.y + sy - oy, gz = g.z - oz, far = gx * dx + gy * dy + gz * dz;
        if (far + g.r < 0 || far - g.r > top || gx * gx + gy * gy + gz * gz - far * far > g.r * g.r) continue;
        for (const i of g.list) {
          const k = A[i], r = R[i], x = k.x + sx - ox, y = k.y + sy - oy, z = k.z - oz, t = x * dx + y * dy + z * dz;
          if (t < 0 || t - r >= top) continue;
          const off = x * x + y * y + z * z - t * t; if (off > r * r) continue;
          const near = t - Math.sqrt(r * r - off); if (near < top) { top = near; best = i; }
        }
      }
      if (best < 0) return;
      const point = line.direction.clone().multiplyScalar(top).add(line.origin).applyMatrix4(mesh.matrixWorld), distance = ray.ray.origin.distanceTo(point);
      if (distance < ray.near || distance > ray.far) return;
      sheet.met.set(point, A[best]); found.push({ distance, point, object: mesh, index: best, atom: A[best], face: null, uv: null });
    };
  }

  // what is under a hit: 'head', 'tails', or 'wall' for what is neither
  part(hit) { const k = this.sheet.what(hit)?.part; return k === 'head' || k === 'tails' ? k : 'wall'; }

  // ---- the molecules that are in the sheet now: each { at, axis, long }, its middle, which way it lies, and half of its length, in angstrom.
  // Each lipid slides away from it, along the sheet, and the further one is, the less it goes. Afterwards it comes back to its place
  make(way, dt) {
    const { whole, want, aside } = this; if (!way.length && !this.moving) return;
    const lanes = [];
    for (const m of way) for (const leaf of [1, -1]) {
      // the part of the molecule that lies in this half of the wall: how much, and where its middle is
      const from = leaf > 0 ? 0 : HALF, to = from + HALF, x = m.axis.x * m.long, lo = m.at.x - Math.abs(x) - BEFORE, hi = m.at.x + Math.abs(x) + BEFORE, over = Math.min(hi, to) - Math.max(lo, from);
      if (over <= 0) continue;
      const t = Math.abs(x) < 0.5 ? 0 : clamp(((Math.max(lo, from) + Math.min(hi, to)) / 2 - m.at.x) / x, -1, 1);
      lanes.push({ leaf, k: soft(over / OVER), up: m.at.y + m.axis.y * m.long * t - RISE, into: -(m.at.z + m.axis.z * m.long * t) });
    }
    const follow = 1 - Math.exp(-dt / SETTLE); let most = 0;
    for (const l of whole) {
      let x = 0, y = 0;
      for (const w of lanes) {
        if (w.leaf !== l.leaf) continue; let dx = l.x - w.up, dy = l.y - w.into; const d = Math.hypot(dx, dy); if (d >= NONE) continue;
        if (d < 0.4) { dx = 0; dy = 1; } else { dx /= d; dy /= d; }
        const go = (Math.sqrt(d * d + WIDE * WIDE * w.k) - d) * (1 - soft((d - NEAR) / (NONE - NEAR))); x += dx * go; y += dy * go;
      }
      const far = Math.hypot(x, y); if (far > MOST) { x *= MOST / far; y *= MOST / far; }
      const i = l.id * 4; want[l.id * 2] = x; want[l.id * 2 + 1] = y; aside[i] += (x - aside[i]) * follow; aside[i + 1] += (y - aside[i + 1]) * follow;
      if (Math.abs(aside[i]) + Math.abs(aside[i + 1]) < 1e-4) aside[i] = aside[i + 1] = 0; else most = Math.max(most, Math.abs(aside[i]) + Math.abs(aside[i + 1]));
    }
    this.moving = most > 0; this.picture.needsUpdate = true;
  }
  still() { for (const l of this.whole) this.aside[l.id * 4] = this.aside[l.id * 4 + 1] = 0; this.moving = false; this.picture.needsUpdate = true; }

  // ---- how much of it is drawn. eyes: in the frame of the wall. k: how large it is now, of its full size
  see(eyes, k = 1) {
    const { sheet } = this, x = eyes.y - RISE, y = -eyes.z, z = HALF - eyes.x, s = this.scale * k, top = this.measured.headToHead / 2;
    for (const p of sheet.pieces) {
      const far = Math.hypot(Math.max(0, Math.abs(x - p.middle) - 2 * sheet.step), Math.max(0, -y, y - 24), Math.max(0, Math.abs(z) - HALF)) * s;
      sheet.show(p, k < 0.3 ? 2 : far < CLOSE + (p.level === 0 ? SLACK : 0) ? 0 : far < FARTHER - (p.level === 2 ? SLACK : 0) ? 1 : 2);
    }
    sheet.slab.visible = y < sheet.slab.geometry.boundingBox.min.y + 1;      // further back than that only the picture on it can be seen
    const faces = leaf => (leaf > 0 ? z > top - 3 : z < 3 - top); for (const f of [...sheet.fields, ...this.boards]) f.visible = faces(f.userData.leaf);
    for (const p of this.patches) {
      const far = Math.hypot(Math.max(0, p.low[0] - x, x - p.high[0]), Math.max(0, p.low[1] - y, y - p.high[1]), z - p.leaf * top) * s, on = k > 0.99 && faces(p.leaf) && far < FACES.near + (p.on ? FACES.slack : 0); if (on === p.on) continue;
      p.on = p.mesh.visible = on; for (const l of p.list) this.aside[l.id * 4 + 3] = on ? 1 : 0; this.picture.needsUpdate = true;
    }
    for (const m of this.meshes) {
      if (!m.mesh.visible) continue; const dx = x - m.x, dy = y - m.y, far = Math.hypot(dx, dy, z) || 1; let best = m.now, most = (WAYS[m.now][1] * dy + WAYS[m.now][2] * z) / far + 0.04;      // a little slack, so that it does not change to and fro
      WAYS.forEach((w, i) => { const t = (w[1] * dy + w[2] * z) / far; if (t > most) { most = t; best = i; } }); this.turnTo(m, best);
    }
  }
  // metres from a place to the wall, less than 0 inside it. at: metres, in the frame of the wall. Up and down and into the depth it has no end for him
  outside(at, k = 1) {
    const t = THICK * this.scale * k, dx = Math.max(-at.x, at.x - t), dz = at.z;
    return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
  }
}
