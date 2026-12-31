// A small molecule to take in the hand, for every stop of the journey. This file knows no receptor, no room and no drug by
// name. The page says which atoms, which colour, the world it belongs to and the place where it waits. Carazolol and
// bisoprolol are both made here, and neither of them has a line of its own.
//
// Its own frame is its middle, in angstrom, the atoms as they stand in the file. The world it belongs to is a group in
// angstrom too, `scale` metres in the room for one of them.
//   in the hand  from afar it comes to a place before the hand, further off the longer it is. Near by it stays as it was
//                gripped. Two hands turn it and never resize it.
//   let go       it stays where it is. Only a molecule whose pose was measured in this structure has something to settle onto.
//   home         a place of its own, over its own stand. It is out from the moment it is taken until it has arrived there again.
// Which hand holds which molecule is written in one place only, slot.holding of ../m1-2/grab.js. Nothing here keeps a copy.
import * as THREE from 'three';
import { register } from '../m1-2/interactive.js';
import { pulse } from '../m1-2/input.js';
import { atomsMesh, bondsMesh, el, centreOf } from '../r2/mol.js';
import { Carry } from '../r4/carry.js';

const BALL = 0.30, STICK = 0.19, FOR_RAYS = 0.8;                  // of the van der Waals radius; angstrom; of the radius again: to a ray an atom is larger than it looks, because sticks are hard to point at
const HOLD = 0.26, CLEAR = 0.065, SLACK = 0.08;                   // metres: its middle before the hand, at least; from its nearest end to the hand; how much further off it may be gripped and still stay as it was
const HOMEWARD = 0.8, SETTLING = 0.35;                            // seconds
const WHITE = 0xf4f8fa, MATCH = [0.16, 0.86, 0.42];               // the model of the measured pose, and its colour when it is met
const STILL = new THREE.Vector3(), spot = new THREE.Vector3(), m = new THREE.Matrix4();

function sticks(atoms, { colour, ball, bond, hit }) {
  const g = new THREE.Group();
  g.add(atomsMesh(atoms, { family: 'stick', scale: ball, colour, contact: 0, hit }), bondsMesh(atoms, { radius: bond, colour, family: 'stick' }));
  g.uniforms = g.children.map(k => k.material.uniforms);
  return g;
}

// a long molecule stands further from the hand than a short one, and may be gripped further from its middle
class Trip extends Carry {
  constructor(object, hold) { super(object, new THREE.Vector3(0, -0.02, -hold)); this.near = hold + SLACK; }
  taken(slot) { super.taken(slot); if (this.pull && this.from.distanceTo(spot.setFromMatrixPosition(slot.controller.matrixWorld)) <= this.near) this.pull = null; }
}

export class Molecule {
  // atoms: from parsePDB(), used as they are. carbon: the colour of its carbon atoms, by which it is told from the others.
  // home: { p, q } in its world. arc: how far the way home leaves the straight line, in its world. hands: () => the slots of the input.
  // known: { limit, open } if the atoms in the file stand in the pose that was measured in this world. It settles onto that pose
  // when it is let go within `limit` angstrom and open() says that the place can be reached.
  // on: { select(hit), taken(me, slot), left(me), settled(me), home(me) }
  constructor({ name, atoms, carbon, world, scale, home, arc = STILL, hands, known = null, on = {} }) {
    Object.assign(this, { name, atoms, carbon, world, scale, home, arc, hands, known, on });
    this.key = name.toLowerCase(); this.middle = centreOf(atoms);
    this.out = false; this.settled = false; this.matched = false;
    this.log = { taken: 0, let: 0, home: 0, nearest: Infinity, since: 0, settled: null };
    const { x, y, z } = this.middle, local = atoms.map(a => ({ ...a, x: a.x - x, y: a.y - y, z: a.z - z })), n = atoms.length;
    this.own = Float64Array.from(local.flatMap(a => [a.x, a.y, a.z])); this.now = new Float64Array(n * 3); this.file = Float64Array.from(atoms.flatMap(a => [a.x, a.y, a.z]));
    this.reach = Math.max(...local.map(a => Math.hypot(a.x, a.y, a.z))) * scale;      // metres from its middle to its furthest atom

    this.group = new THREE.Group(); this.group.name = this.key;
    this.body = sticks(local, { colour: a => (a.e === 'C' ? carbon : el(a.e)[1]), ball: BALL, bond: STICK, hit: FOR_RAYS });
    this.group.add(this.body); this.group.position.copy(home.p); this.group.quaternion.copy(home.q);
    world.add(this.group);
    // the measured pose, white and thinner than the one in the hand, so that a good pose covers it
    this.white = null;
    if (known) {
      this.pose = { p: this.middle, q: new THREE.Quaternion() };
      this.white = sticks(atoms, { colour: () => WHITE, ball: 0.17, bond: 0.10 }); this.white.name = 'crystal pose'; this.white.visible = false;
      world.add(this.white); this.meet(false);
    }

    this.trip = new Trip(this.group, Math.max(HOLD, this.reach + CLEAR));
    const reached = new Set();
    register(this.group, {
      kind: 'ligand', name: this.key, molecule: this, grabbable: true, minScale: scale, maxScale: scale,
      onReach: (yes, slot) => { if (yes) reached.add(slot); else reached.delete(slot); for (const u of this.body.uniforms) u.uGlow.value = reached.size ? 0.35 : 0; },
      onSelect: hit => this.on.select?.(hit),
      onGrab: slot => { this.settled = false; this.out = true; this.log.taken++; this.log.since ||= performance.now(); this.trip.taken(slot); this.on.taken?.(this, slot); },
      onRelease: () => this.letGo(),
    });
  }

  // the hand that has it, or one of the two
  get holder() { return this.hands().find(s => s.holding === this.group) || null; }
  get flying() { return !!this.trip.flight; }
  get coming() { return !!this.trip.pull; }                       // it is still on its way to the hand

  // where its atoms are now, in the frame of its world: x, y, z of each, in the order of the file
  locate() {
    this.group.updateWorldMatrix(true, false); this.world.updateWorldMatrix(true, false);
    const e = m.copy(this.world.matrixWorld).invert().multiply(this.group.matrixWorld).elements, { own, now } = this;
    for (let i = 0; i < own.length; i += 3) {
      const x = own[i], y = own[i + 1], z = own[i + 2];
      now[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
      now[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      now[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
    return now;
  }
  // how far it is from its measured pose: every atom against the same atom, with no fitting. null if this structure has no such pose
  rmsd(now = this.locate()) {
    if (!this.known) return null;
    let s = 0;
    for (let i = 0; i < now.length; i++) s += (now[i] - this.file[i]) ** 2;
    return Math.sqrt(3 * s / now.length);
  }
  meet(yes) { for (const u of this.white.uniforms) { u.uTint.value.set(...MATCH, yes ? 1 : 0); u.uGlow.value = yes ? 0.5 : 0.25; } }

  letGo() {
    this.trip.pull = null; this.log.let++;
    this.group.scale.setScalar(1); this.group.quaternion.normalize();
    const d = this.known?.open() ? this.rmsd() : Infinity;
    if (d <= this.known?.limit) {
      this.settled = true; this.log.settled ??= { d, s: (performance.now() - this.log.since) / 1000 };
      this.trip.send(this.pose, SETTLING, STILL, () => this.on.settled?.(this));
    }
    this.on.left?.(this);
  }
  // to its own place, from wherever it is. The page has taken it out of the hands before
  goHome() {
    this.settled = false;
    this.trip.send(this.home, HOMEWARD, this.arc, () => { this.out = false; this.log.home++; this.on.home?.(this); });
  }

  // once a frame, after the hands have moved
  move(dt) {
    this.trip.move(dt);
    if (!this.known) return;
    // in the hand and near enough: the white model turns green, which means let go now
    const held = this.holder, d = held && this.known.open() ? this.rmsd() : Infinity, near = d <= this.known.limit;
    if (d < this.log.nearest) this.log.nearest = d;
    if (near !== this.matched) { this.matched = near; this.meet(near); if (near) pulse(held, 0.5, 60); }
  }
}
