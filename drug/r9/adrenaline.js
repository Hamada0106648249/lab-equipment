// Adrenaline: the body's own key to this receptor. It is a molecule like the other two, made by r6/molecule.js, and it can be
// taken in the hand like them. Two things are new.
//   its form   free in the water it has the form of data/adrenaline.pdb. In the pocket it has the form, and stands at the very
//              place, of data/adrenaline_docked.pdb: the docked pose of Dr Ahmed Sayed, used as it is. On the way in, its three
//              turnable bonds turn from the one form into the other. No bond is stretched for it.
//   its way    it comes from outside the cell, over the membrane, to a place before the open pocket, and from there straight in
import * as THREE from 'three';
import { Molecule } from '../r6/molecule.js';
import { bondsMesh, bondList, parsePDB, el } from '../r2/mol.js';

// the same atom in the two files: first its name in adrenaline.pdb, then its name in adrenaline_docked.pdb
const SAME = { C1: 'C1', N1: 'N2', C2: 'C3', C3: 'C4', O1: 'O13', C4: 'C5', C9: 'C6', C8: 'C7', O3: 'O12', C7: 'C8', O2: 'O11', C6: 'C9', C5: 'C10' };
const TURNS = [['C10', 'C5', 'C4', 'C3', ['O13', 'C3', 'N2', 'C1']], ['C5', 'C4', 'C3', 'N2', ['N2', 'C1']], ['C4', 'C3', 'N2', 'C1', ['C1']]];      // the bond between the second and the third; what it takes along
const STEPS = 24, STICK = 0.19;                                   // pictures between the two forms, worked out once; angstrom, as in r6/molecule.js
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3(), q = new THREE.Quaternion(), p = new THREE.Vector3();

function torsion(i, j, k, l) {
  a.subVectors(j, i); b.subVectors(k, j); c.subVectors(l, k); n1.crossVectors(a, b); n2.crossVectors(b, c);
  return Math.atan2(b.length() * a.dot(n2), n1.dot(n2));
}
// two forms of one molecule: how far it has gone from the free one, 0, to the docked one, 1
function forms(free, docked) {
  const at = new Map(docked.map((k, i) => [k.name, i])), D = docked.map(k => new THREE.Vector3(k.x, k.y, k.z)), F = Array(docked.length);
  for (const k of free) { const i = at.get(SAME[k.name]); if (i === undefined || docked[i].e !== k.e || F[i]) throw new Error(`The two adrenaline files do not hold the same molecule: ${k.name}.`); F[i] = new THREE.Vector3(k.x, k.y, k.z); }
  const bonds = bondList(docked), same = bondList(docked.map((k, i) => ({ e: k.e, x: F[i].x, y: F[i].y, z: F[i].z }))), key = l => l.map(([i, j]) => `${i}-${j}`).sort().join();
  if (key(bonds) !== key(same)) throw new Error('The two adrenaline files do not have the same bonds.');
  const I = name => at.get(name), turns = TURNS.map(([i, j, k, l, far]) => { const d = torsion(F[I(i)], F[I(j)], F[I(k)], F[I(l)]) - torsion(D[I(i)], D[I(j)], D[I(k)], D[I(l)]); return { j: I(j), k: I(k), by: Math.atan2(Math.sin(d), Math.cos(d)), far: far.map(I) }; });
  const bent = s => { const P = D.map(v => v.clone()); for (const t of turns) { q.setFromAxisAngle(a.subVectors(P[t.k], P[t.j]).normalize(), t.by * s); for (const i of t.far) P[i].sub(P[t.j]).applyQuaternion(q).add(P[t.j]); } return P; };
  // the free file, laid with its ring on the ring of the docked one. What is left is a little in the angles, and it goes along evenly
  const frame = P => { const o = P[I('C5')], x = P[I('C8')].clone().sub(o).normalize(), z = x.clone().cross(P[I('C6')].clone().sub(o)).normalize(); return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(o); };
  const lay = frame(D).multiply(frame(F).invert()), G = F.map(v => v.clone().applyMatrix4(lay)), start = bent(1), rest = G.map((v, i) => v.clone().sub(start[i]));
  return { bonds, at: t => (t === 1 ? D.map(v => v.clone()) : bent(1 - t).map((v, i) => v.addScaledVector(rest[i], 1 - t))) };
}

export class Adrenaline extends Molecule {
  // free, docked: the text of the two files. o: as for every Molecule
  constructor({ free, docked, ...o }) {
    const atoms = parsePDB(docked), form = forms(parsePDB(free), atoms);
    super({ name: 'Adrenaline', atoms, ...o });
    const { x, y, z } = this.middle, colour = k => (k.e === 'C' ? this.carbon : el(k.e)[1]);
    this.pose = { p: this.middle.clone(), q: new THREE.Quaternion() };     // the docked pose: its group here, unturned, and in its docked form
    const [balls, sticks] = this.body.children;
    this.balls = balls; this.sticks = sticks;
    this.pictures = Array.from({ length: STEPS + 1 }, (_, i) => {
      const P = form.at(i / STEPS), now = atoms.map((k, j) => ({ ...k, x: i === STEPS ? k.x - x : P[j].x - x, y: i === STEPS ? k.y - y : P[j].y - y, z: i === STEPS ? k.z - z : P[j].z - z }));
      const g = bondsMesh(now, { radius: STICK, colour, family: 'stick', bonds: form.bonds }).geometry;
      return { own: Float64Array.from(now.flatMap(k => [k.x, k.y, k.z])), pos: g.attributes.position.array, nor: g.attributes.normal.array };
    });
    if (this.pictures[0].pos.length !== sticks.geometry.attributes.position.array.length) throw new Error('The sticks of adrenaline are not those of its docked form.');
    for (const m of [balls, sticks]) { const s = m.geometry.boundingSphere; s.center.set(0, 0, 0); s.radius = Math.max(...this.pictures.flatMap(k => [...Array(atoms.length).keys()].map(i => Math.hypot(k.own[i * 3], k.own[i * 3 + 1], k.own[i * 3 + 2])))) + 1.7; m.geometry.boundingBox.setFromCenterAndSize(s.center, p.setScalar(2 * s.radius)); }
    this.form = -1; this.bend(0);
  }

  // 0: free. 1: as in the docked pose, exactly
  bend(t) {
    if (t === this.form) return;
    this.form = t;
    const s = t * STEPS, i = Math.min(STEPS - 1, Math.floor(s)), k = s - i, A = this.pictures[i], B = this.pictures[i + 1], mix = (out, x, y) => { for (let j = 0; j < out.length; j++) out[j] = k === 1 ? y[j] : x[j] + (y[j] - x[j]) * k; };
    mix(this.own, A.own, B.own);
    const at = this.balls.geometry.getAttribute('iPos'), { position, normal } = this.sticks.geometry.attributes, list = this.balls.userData.atoms;
    at.array.set(this.own); at.needsUpdate = true;
    list.forEach((m, j) => { m.x = this.own[j * 3]; m.y = this.own[j * 3 + 1]; m.z = this.own[j * 3 + 2]; });
    mix(position.array, A.pos, B.pos); mix(normal.array, A.nor, B.nor); position.needsUpdate = normal.needsUpdate = true;
  }

  // the places of its atoms if it stood at this place, in the frame of the world
  placed(at, turn, out = this.trial ||= new Float64Array(this.own.length)) {
    for (let i = 0; i < out.length; i += 3) { p.set(this.own[i], this.own[i + 1], this.own[i + 2]).applyQuaternion(turn).add(at); out[i] = p.x; out[i + 1] = p.y; out[i + 2] = p.z; }
    return out;
  }
  // let go: it is the page that says where it goes from here
  letGo() { this.trip.pull = null; this.log.let++; this.group.scale.setScalar(1); this.group.quaternion.normalize(); this.on.left?.(this); }
}

// A way in space, by its length: from where it is, in a bow, to a place before the pocket, and from there straight to its end
export class Way {
  constructor(from, before, to) {
    const out = new THREE.Vector3().subVectors(before, to), k = from.distanceTo(before) * 0.45, dir = out.clone().normalize();
    const curve = new THREE.CubicBezierCurve3(from.clone(), from.clone().addScaledVector(new THREE.Vector3(0, 0, 1), k * 0.5), before.clone().addScaledVector(dir, k), before.clone());
    this.points = []; for (let i = 0; i <= 48; i++) this.points.push(curve.getPoint(i / 48)); for (let i = 1; i <= 24; i++) this.points.push(new THREE.Vector3().lerpVectors(before, to, i / 24));
    this.long = [0]; for (let i = 1; i < this.points.length; i++) this.long.push(this.long[i - 1] + this.points[i].distanceTo(this.points[i - 1]));
    this.length = this.long.at(-1); this.straight = out.length();
  }
  at(s, out) {
    if (s >= this.length) return out.copy(this.points.at(-1));
    if (s <= 0) return out.copy(this.points[0]);
    let i = 1; while (this.long[i] < s) i++;
    return out.lerpVectors(this.points[i - 1], this.points[i], (s - this.long[i - 1]) / (this.long[i] - this.long[i - 1]));
  }
}
