// A sheet of lipids, for any stop of the journey: here the heart cell around the receptor, later the wall of the gut.
//
// It is built to measured geometry (data/pocket.json, and the area per lipid below) out of the twelve shapes in
// data/lipid.json. It is not a simulated membrane. In its own frame, in angstrom: x runs along the cut edge, y goes into
// the sheet, away from the visitor, and z is up, 0 at the middle between the two leaflets. The cut edge is at y = 0.
//
// What it costs is decided here. The first rows behind the edge are whole lipids; further in, where only the surface can
// be seen, there are heads alone. The sheet is drawn in pieces, so that a piece behind the visitor is not drawn at all,
// and a piece far from him is drawn with fewer and plainer atoms.
import * as THREE from 'three';
import { occlusion, grid } from '../r2/mol.js';
import { domesMesh, domeMaterial, detailOf, NEAR, FAR, TINY } from './domes.js';

export const AREA = 65;                                           // square angstrom of sheet for each lipid of one leaflet
const WHOLE_ROWS = 3, PIECE = 4;                                  // rows of whole lipids behind the edge; columns in one piece
const CLOSE = 1.4, FARTHER = 4.0;                                 // metres from the eyes: up to here the finest atoms, up to there whole lipids, beyond it beads
const RADIUS = { C: 1.70, N: 1.55, O: 1.52, P: 1.80 };
export const COLOUR = { tail: 0xb7a878, link: 0xb98766, phosphate: 0xd4703a, choline: 0x6d8fc2 };      // by part, so that heads and tails tell themselves apart
const DEEP = 0x2b261d;                                            // what is behind the last whole row

// repeatable chance, so that the sheet is the same on every visit and in every test
function chance(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Which atoms are drawn as one when the sheet is far away
const BEADS = [['CN1', 'CN2', 'CN3', 'N'], ['CA', 'CB'], ['P', 'OG', 'OC', 'O1P', 'O2P'], ['G3', 'G2', 'G1'], ['O2', 'B1', 'OB'], ['O1', 'A1', 'OA'],
  ...['A', 'B'].flatMap(t => [2, 5, 8, 11, 14].map(i => [t + i, t + (i + 1), t + (i + 2)])), ['B17', 'B18']];
const BEAD = { choline: 2.45, phosphate: 2.6, link: 2.15, tail: 2.2 };

// The shapes, with the parts of each. Lipids of the lower leaflet are the same ones turned over, never mirrored.
export function readShapes(data) {
  const atoms = data.atoms.map(([name, e, part]) => ({ name, e, part })), at = new Map(atoms.map((a, i) => [a.name, i]));
  const shapes = data.shapes.map(s => atoms.map((a, i) => ({ ...a, x: s[i * 3], y: s[i * 3 + 1], z: s[i * 3 + 2], r: RADIUS[a.e] })));
  const beads = shapes.map(s => BEADS.map(names => {
    const g = names.map(n => s[at.get(n)]), part = g[0].part, mean = k => g.reduce((t, a) => t + a[k], 0) / g.length;
    return { name: names[0], e: part === 'phosphate' ? 'P' : part === 'choline' ? 'N' : 'C', part, x: mean('x'), y: mean('y'), z: mean('z'), r: BEAD[part] };
  }));
  return { atoms, bonds: data.bonds, shapes, beads };
}

// where an atom of a shape comes to lie in the sheet
export function placed(a, l) {
  const c = Math.cos(l.turn), s = Math.sin(l.turn), y = l.leaf * a.y;
  return { ...a, x: l.x + c * a.x - s * y, y: l.y + s * a.x + c * y, z: l.leaf * a.z, lipid: l.id };
}
export const turnOf = l => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), l.turn).multiply(new THREE.Quaternion(l.leaf < 0 ? 1 : 0, 0, 0, l.leaf < 0 ? 0 : 1));

// ---- laying them out
// Each leaflet is an even net with the measured area for each lipid; every second row is shifted. A lipid takes the shape
// and the turn that fit best beside the ones already there. Where the receptor stands there is none, and none reaches into it:
// next to it a lipid may move aside a little to find its place.
function layOut({ columns, rows, area, shapes, solid, seed }) {
  const step = Math.sqrt(2 * area / Math.sqrt(3)), depth = area / step, half = columns * step / 2, first = 5.4, rnd = chance(seed);
  const X = Math.ceil(half + 12), Y0 = -8, Y = Math.ceil(first + WHOLE_ROWS * depth + 10) - Y0, Z = 32, nx = 2 * X, nz = 2 * Z, taken = new Uint8Array(nx * Y * nz);
  const cell = (x, y, z) => { const i = Math.floor(x) + X, j = Math.floor(y) - Y0, k = Math.floor(z) + Z; return i < 0 || j < 0 || k < 0 || i >= nx || j >= Y || k >= nz ? -1 : (i * Y + j) * nz + k; };
  const fill = (a, r, v) => {
    for (let x = Math.floor(a.x - r); x <= a.x + r; x++) for (let y = Math.floor(a.y - r); y <= a.y + r; y++) for (let z = Math.floor(a.z - r); z <= a.z + r; z++) {
      if ((x + 0.5 - a.x) ** 2 + (y + 0.5 - a.y) ** 2 + (z + 0.5 - a.z) ** 2 > r * r) continue;
      const c = cell(x + 0.5, y + 0.5, z + 0.5); if (c >= 0) taken[c] = Math.max(taken[c], v);
    }
  };
  for (const a of solid) fill(a, 3.1, 99);
  const body = grid(solid, 6), out = [];
  for (let row = 0; row < rows; row++) for (const leaf of [1, -1]) for (let k = 0; k < columns; k++) {
    // from the middle outwards, so that the best fit is where the receptor is
    const col = (columns >> 1) + (k & 1 ? -(k + 1 >> 1) : k >> 1), shift = (row & 1) === (leaf > 0 ? 0 : 1) ? 0.25 : -0.25;
    const x0 = (col + 0.5 + shift) * step - half, y0 = first + row * depth, whole = row < WHOLE_ROWS;
    let best = null, least = Infinity;
    for (let n = 0; n < (whole ? 600 : 1) && least > 0; n++) {
      if (n >= 110 && least < 99) break;                          // it fits as well as it will
      const aside = n < 110 ? 1.3 : 5;
      const l = { x: x0 + (rnd() - 0.5) * aside, y: y0 + (rnd() - 0.5) * (row ? aside : 0.5), leaf, turn: rnd() * 2 * Math.PI, shape: Math.floor(rnd() * shapes.length), row, col, id: -1 };
      if (!whole) { best = l; least = body.near(l.x, l.y, leaf * 21, 7).some(i => Math.hypot(solid[i].x - l.x, solid[i].y - l.y) < 6) ? 99 : 0; break; }
      const c = Math.cos(l.turn), s = Math.sin(l.turn); let bad = 0;
      for (const a of shapes[l.shape]) { const y = leaf * a.y, i = cell(l.x + c * a.x - s * y, l.y + s * a.x + c * y, leaf * a.z); if (i >= 0) bad += taken[i]; if (bad >= least) break; }
      if (bad < least) { least = bad; best = l; }
    }
    if (least >= (whole ? 99 : 1)) continue;                      // no room: the receptor is here
    best.id = out.length; out.push(best);
    if (whole) for (const a of shapes[best.shape]) fill(placed(a, best), 2.7, 1);
  }
  return { lipids: out, step, depth, half, first };
}

export class Bilayer {
  // columns and rows: how large. solid: atoms that stand in the sheet, in its own frame. measured: { belt, headToHead } in angstrom
  constructor({ columns = 48, rows = 18, area = AREA, data, measured, solid = [], seed = 5, scale }) {
    const kit = readShapes(data), net = layOut({ columns, rows, area, shapes: kit.shapes, solid, seed });
    Object.assign(this, { kit, measured, area, scale, lipids: net.lipids, step: net.step, depth: net.depth, half: net.half });
    this.deep = net.first + (rows - 0.5) * net.depth; this.out = -1; this.eye = new THREE.Vector3();
    this.object = new THREE.Group(); this.object.name = 'membrane';
    this.material = domeMaterial({ family: 'lipid', whole: true }); this.met = new WeakMap(); this.pieces = [];

    // ---- the whole lipids, in pieces of four columns. The light on each atom is worked out for the sheet as it stands
    const whole = net.lipids.filter(l => l.row < WHOLE_ROWS), all = whole.flatMap(l => kit.shapes[l.shape].map(a => placed(a, l)));
    const light = occlusion([...all, ...solid], { cut: 8, floor: 0.16 }).map((v, i) => i < all.length ? v * (1 - 0.62 * THREE.MathUtils.smoothstep(all[i].y, 5, 24)) : v);
    const lightOf = new Map(); whole.forEach((l, k) => lightOf.set(l.id, light.subarray(k * kit.atoms.length, (k + 1) * kit.atoms.length)));
    this.lightOf = id => lightOf.get(id);
    for (let from = 0; from < columns; from += PIECE) {
      const mine = whole.filter(l => l.col >= from && l.col < from + PIECE);
      const front = mine.filter(l => l.row < WHOLE_ROWS - 1), last = mine.filter(l => l.row === WHOLE_ROWS - 1);
      const piece = { atoms: this.draw(front, kit.shapes, FAR), beads: this.draw(front, kit.beads, FAR), backAtoms: this.draw(last, kit.shapes, FAR), backBeads: this.draw(last, kit.beads, TINY), middle: (from + PIECE / 2) * net.step - net.half, level: -1 };
      this.pieces.push(piece);
    }
    // ---- further in: heads alone, on a dark slab where the tails would be. The upper ones are drawn only for eyes above them, the lower ones only for eyes below
    const heads = kit.beads.map(s => s.filter(a => a.part === 'phosphate' || a.name === 'CN1'));
    this.fields = [1, -1].flatMap(leaf => Array.from({ length: columns / PIECE / 2 }, (_, k) => {
      const m = this.draw(net.lipids.filter(l => l.row >= WHOLE_ROWS && l.leaf === leaf && Math.floor(l.col / PIECE / 2) === k), heads, TINY, 0.8); m.userData.leaf = leaf; return m;
    }));
    const behind = net.first + (WHOLE_ROWS - 0.5) * net.depth + 2, thick = measured.headToHead - 3;
    this.slab = new THREE.Mesh(new THREE.BoxGeometry(2 * net.half, this.deep - behind, thick).translate(0, (this.deep + behind) / 2, 0), new THREE.MeshBasicMaterial({ color: DEEP }));
    this.slab.name = 'inside of the sheet'; this.object.add(this.slab);
    this.object.scale.setScalar(scale);
  }

  draw(lipids, shapes, detail, evenLight = null) {
    const A = lipids.flatMap(l => shapes[l.shape].map(a => placed(a, l)));
    let ao = null;
    if (evenLight !== null) ao = new Float32Array(A.length).fill(evenLight);
    else if (shapes === this.kit.shapes) ao = Float32Array.from(lipids.flatMap(l => [...this.lightOf(l.id)]));
    else ao = Float32Array.from(lipids.flatMap(l => { const light = this.lightOf(l.id), s = this.kit.atoms; return BEADS.map(names => names.reduce((t, n) => t + light[s.findIndex(a => a.name === n)], 0) / names.length); }));
    const order = [...A.keys()].sort((i, j) => A[i].y - A[j].y);   // the front ones first, so that they hide the others before those are drawn
    const B = order.map(i => A[i]);
    const mesh = domesMesh(B, { material: this.material, detail, wholes: B.map(a => a.lipid), ao: Float32Array.from(order, i => ao[i]), radius: a => a.r, colour: a => COLOUR[a.part] });
    mesh.name = 'lipids'; mesh.visible = false;
    const test = mesh.raycast;                                    // the ray test of r2/mol.js; it ends on the surface of an atom. What was hit is kept with the point
    mesh.raycast = (ray, found) => {
      if (!mesh.visible) return;
      const n = found.length; test.call(mesh, ray, found);
      if (found.length > n) this.met.set(found[n].point, found[n].atom);
    };
    this.object.add(mesh);
    return mesh;
  }

  // how much of it is drawn, for eyes at this place in the room. Called once a frame
  see(eyes) {
    const e = this.object.worldToLocal(this.eye.copy(eyes)), top = this.measured.headToHead / 2;
    for (const p of this.pieces) {
      const far = Math.hypot(Math.max(0, Math.abs(e.x - p.middle) - PIECE * this.step / 2), e.y) * this.scale;
      // a little slack, so that a piece on a limit does not change to and fro
      this.show(p, far < CLOSE + (p.level === 0 ? 0.15 : 0) ? 0 : far < FARTHER - (p.level === 2 ? 0.15 : 0) ? 1 : 2);
    }
    for (const f of this.fields) f.visible = f.userData.leaf > 0 ? e.z > top - 3 : e.z < 3 - top;
  }
  show(p, level) {
    if (p.level === level) return;
    p.level = level;
    p.atoms.visible = level < 2; p.beads.visible = level === 2; p.backAtoms.visible = level === 0; p.backBeads.visible = level > 0;
    detailOf(p.atoms, level === 0 ? NEAR : FAR);
  }
  // every lipid of the first rows atom by atom, for one look of a ray. see() puts it back before the next picture
  sharp() { for (const p of this.pieces) this.show(p, 0); }
  isWhole(lipid) { return lipid.row < WHOLE_ROWS; }
  // is this place in the room inside the sheet, or nearer to it than `margin` metres?
  holds(at, margin) {
    const p = this.object.worldToLocal(this.eye.copy(at)), m = margin / this.scale;
    return p.y > -m && Math.abs(p.x) < this.half + m && p.y < this.deep + m && Math.abs(p.z) < this.measured.headToHead / 2 + 5 + m;
  }

  // what is under a hit: the part of the lipid, and which lipid
  what(hit) {
    const a = hit && this.met.get(hit.point);
    if (a) return { part: a.part === 'tail' ? 'tails' : a.part === 'link' ? 'bilayer' : 'head', lipid: this.lipids[a.lipid], atom: a };
    return hit?.mesh === this.slab ? { part: 'bilayer', lipid: null, atom: null } : null;
  }
  shine(slot, lipid) { this.material.uniforms.uHot.value.setComponent(slot, lipid ? lipid.id : -1); }

  // one lipid out of the sheet, or back in it. It is neither drawn nor hit while it is out
  take(lipid) {
    const id = lipid ? lipid.id : -1;
    for (const mesh of this.object.children) {
      const A = mesh.userData.atoms; if (!A) continue;
      A.forEach((a, i) => { if (a.lipid === this.out) mesh.userData.radii[i] = a.r; if (a.lipid === id) mesh.userData.radii[i] = -Infinity; });     // no ray meets it, not even one through its middle
    }
    this.out = id; this.material.uniforms.uGone.value = id;
  }
}
