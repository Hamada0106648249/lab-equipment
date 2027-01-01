// The free molecules. They drift in the fluid on the gut side, now and then one crosses the wall, and on the blood side it drifts
// away. A hand can take any of them, also one that is part way through, and push it into the wall.
//
// They are drawn as at the surface of the tablet, with ../r8/look.js: all of them in one call for each eye, and never more than
// MOST of them, the ones in his hands included. What can be taken is kept in one place only, the list of ../m1-2/interactive.js.
// A molecule goes through these states:
//   coming    far off, it comes out of the haze. Not in the list yet
//   gut       free on the gut side. With a lane it is on its way to the wall
//   cross     part way through the wall, by itself. It always goes on, to one side or the other
//   blood     free on the blood side
//   fading    it has drifted away. Not in the list any more
//
// There is one way from one side to the other, and that is through the sheet. The wall is cut open towards him, and in front of
// the cut it goes on, although it is not drawn there. So nothing passes there: not one that drifts, and not one that a hand
// carries. settle() sees to that. It lets a molecule go where the hand goes, and holds it back where the wall is.
//
// The frame is that of ./wall.js: x across the wall, 0 at its face on the gut side; y up; z out of the cut. Lengths here are in
// metres in the room, unless they say angstrom. How they drift and cross is drawn, not simulated. Nothing here computes a rate.
import * as THREE from 'three';
import { register, unregister } from '../m1-2/interactive.js';
import { pulse } from '../m1-2/input.js';
import { atomsMesh, el } from '../r2/mol.js';
import { domesMesh, NEAR } from '../r4/domes.js';
import { Carry } from '../r4/carry.js';
import { looseMaterial } from '../r8/look.js';
import { HALF, THICK, MIST } from './wall.js';

export const MOST = 12, CROSSING = 3;                             // in flight at one time, those in his hands included; on their way through by themselves at one time
const GUT = 7, COME = [1.6, 3.2];                                 // so many the gut side is kept at; seconds from one that drifts in to the next
const FIRST = 2.5, EVERY = [5.5, 8.0];                            // seconds after he has come until the first one sets out; from one to the next
const SPEED = [0.058, 0.088], LEAST = 0.035, SLOWEST = 0.022, SPIN = [0.12, 0.32];      // as in ../r8/loose.js: metres a second; whatever it gives way to it tries to go this fast, and it never goes slower than that; radians a second
const SOFT = 1.1, SLOW = 0.9, THROWN = 0.5, TWIRL = 1.6;          // as there: how gently it changes its way; how soon it forgets a throw; metres and radians a second, at most, as it leaves a hand
const HEAD = 0.66, APART = 0.56, LOW = 0.36, TOP = 0.95;          // metres from its middle: to his eyes, to another one, to the floor; how far above the point he goes down to
const FACE = 0.62, CLOSE = 0.34;                                  // metres from its middle to a face of the wall: from here on it gives way, here it turns back. One that wants to cross does neither
const GO = 0.14, THROUGH = 0.135, HEADS = 0.72;                   // metres a second: on the way to the wall, and through it; among the headgroups it goes at this part of that
const DOOR = 0.42, INSIDE = 0.1, LANES = [0.12, -0.24, 0.44];     // metres: where it turns into the wall; how far behind the cut it goes through; how high, from the point he goes down to
const EDGE = 0.06, KEEP = 0.03;                                   // metres: a middle nearer to a face than EDGE is in the wall, and in the wall it stays at least KEEP behind the cut
const TOUCH = 0.2, CLEAR = 0.36;                                  // metres from a face: let go nearer than this it is in the wall; from here on it is clear of it
const PUSH = 0.55, TURN = 2.4, DRAW = 0.55, TAKEN = 0.34;         // in a hand, in the wall: metres and radians a second, at most; how fast the edge of the wall draws one in that is held before the cut, and from how far
const ENTER = 0.35, SEEN = 0.2, CATCH = 1.8;                      // metres behind the cut: a hand brings one in no deeper than ENTER, and through no deeper than SEEN, so that it can be seen all the way; metres a second: how fast it comes back to the hand afterwards
const FADE = 1.7, STAY = 15, AFTER = 9;                           // seconds: to fade; how long one is followed on the blood side; the shortest it drifts after a hand has let it go
const HOLD = 0.26, FREE = 0.065, SLACK = 0.08;                    // as in ../r8/loose.js: before the hand, clear of the hand, how much further off it may be gripped and stay as it was
const RAY = atomsMesh([{ x: 0, y: 0, z: 0, e: 'C' }]).raycast;    // the ray test of r2/mol.js. It ends on the surface of an atom

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), at = new THREE.Vector3(), want = new THREE.Vector3(), spot = new THREE.Vector3(), goal = new THREE.Vector3(), wish = new THREE.Vector3(), from = new THREE.Vector3();
const q = new THREE.Quaternion(), turn = new THREE.Quaternion(), wishQ = new THREE.Quaternion(), none = new THREE.Quaternion(), m4 = new THREE.Matrix4(), inverse = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), size = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
const { clamp } = THREE.MathUtils, soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function chance(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// from afar it comes to a place before the hand. Near by, and in the wall, it stays as it was gripped
class Trip extends Carry {
  constructor(object, hold) { super(object, new THREE.Vector3(0, -0.02, -hold)); this.near = hold + SLACK; }
  taken(slot, stays) { super.taken(slot); if (this.pull && (stays || this.from.distanceTo(spot.setFromMatrixPosition(slot.controller.matrixWorld)) <= this.near)) this.pull = null; }
}

export class Swarm {
  // atoms: one molecule about its own middle. frame: where they live, in angstrom, the frame of the wall. scale: metres for one angstrom
  // wall: ./wall.js. floor: metres from the point he goes down to, down to the floor. stood: { eyes, keep }, where he will stand when he arrives
  // on: { select(hit), taken(me, slot), left(me), through(me), held(me, x, y, z), behind(me, hand, at) }
  constructor({ atoms, carbon, frame, scale, wall, floor, stood, seed = 31, on = {} }) {
    Object.assign(this, { atoms, frame, scale, wall, floor, stood, seed, on }); this.thick = THICK * scale;
    const n = this.count = atoms.length, radii = this.radii = Float32Array.from(atoms, k => el(k.e)[0]), own = this.ownLight(atoms, radii);
    this.reach = Math.max(...atoms.map(k => Math.hypot(k.x, k.y, k.z))) * scale;
    // which way the molecule is long, and how long half of it is, in angstrom
    const sums = [0, 0, 0, 0, 0, 0]; for (const k of atoms) { sums[0] += k.x * k.x; sums[1] += k.x * k.y; sums[2] += k.x * k.z; sums[3] += k.y * k.y; sums[4] += k.y * k.z; sums[5] += k.z * k.z; }
    this.axis = new THREE.Vector3(1, 0.3, 0.2); for (let i = 0; i < 60; i++) { const { x, y, z } = this.axis; this.axis.set(sums[0] * x + sums[1] * y + sums[2] * z, sums[1] * x + sums[3] * y + sums[4] * z, sums[2] * x + sums[4] * y + sums[5] * z).normalize(); }
    this.long = Math.max(...atoms.map(k => Math.abs(a.set(k.x, k.y, k.z).dot(this.axis))));
    // ---- one mesh for all of them. It stands at the middle of the room, and every molecule brings its own place in the room
    const all = Array.from({ length: MOST }, (_, w) => atoms.map(k => ({ ...k, w }))).flat();
    this.material = looseMaterial(MOST);
    this.mesh = domesMesh(all, { material: this.material, detail: NEAR, wholes: all.map(k => k.w), ao: Float32Array.from(all, (k, i) => own[i % n]), colour: k => (k.e === 'C' ? carbon : el(k.e)[1]) });
    this.mesh.name = 'free molecules'; this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.mesh.renderOrder = -1;
    this.first = new THREE.Mesh(this.mesh.geometry, this.material.userData.before); this.first.name = 'how far off they are'; this.first.frustumCulled = false; this.first.raycast = () => {}; this.first.renderOrder = -1.5; this.mesh.add(this.first);
    // ---- what a hand and a ray meet: a thing for each, with the atoms in it but nothing to draw
    const box = new THREE.Box3(); atoms.forEach((k, i) => box.union(new THREE.Box3(a.set(k.x, k.y, k.z).clone().subScalar(radii[i]), b.set(k.x, k.y, k.z).clone().addScalar(radii[i]))));
    const shape = new THREE.BufferGeometry(); shape.boundingBox = box; shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.max(...atoms.map((k, i) => Math.hypot(k.x, k.y, k.z) + radii[i])));
    const nothing = new THREE.MeshBasicMaterial({ visible: false });
    this.all = Array.from({ length: MOST }, (_, w) => {
      const group = new THREE.Group(), body = new THREE.Mesh(shape, nothing); group.name = `bisoprolol ${w + 1}`; body.name = 'atoms for the ray';
      Object.assign(body.userData, { atoms, radii, leaves: null }); body.raycast = RAY; group.add(body); group.visible = false; frame.add(group);
      return { w, group, body, box, state: 'none', side: -1, came: -1, dir: 1, lane: null, in: false, zone: 'fluid', pushed: false, trip: new Trip(group, Math.max(HOLD, this.reach + FREE)), v: new THREE.Vector3(), spin: new THREE.Vector3(), turning: new THREE.Vector3(), goal: new THREE.Vector3(), age: 0, since: 0, fade: 0, haze: 1, speed: 0, hands: new Set(), let: null,
        wish: null, real: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, lag: new THREE.Vector3(), lags: false };
    });
    // eyes: where his eyes are, and keep: the lines that have to stay clear. Both in metres, in the frame of the wall. The page writes them
    this.log = { crossed: 0, back: 0, pushed: 0, taken: 0, let: 0, stopped: 0, gone: 0, most: 0, many: 0, drifted: 0 }; this.eyes = new THREE.Vector3(); this.keep = []; this.way = [];
    this.reset(); this.ready(Infinity);
  }
  // how much of the light each atom of a molecule that stands alone keeps to itself
  ownLight(A, radii) { return Float32Array.from(A, (k, i) => { let s = 0; A.forEach((o, j) => { if (j === i) return; const d = Math.hypot(o.x - k.x, o.y - k.y, o.z - k.z); if (d < 7) s += radii[j] ** 2 / Math.max(d, radii[j] + 1) ** 2 * (1 - d / 7); }); return clamp(1.12 - 0.155 * s, 0.5, 1); }); }

  get live() { return this.all.filter(me => me.state !== 'none'); }
  get crossing() { return this.all.filter(me => me.state === 'cross' || (this.held(me) && me.side === 0)); }      // part way through now, by themselves or in a hand
  held(me) { return me.state !== 'none' && me.group.parent !== this.frame; }      // a hand has it, or both
  within(r, [lo, hi]) { return lo + (hi - lo) * r; }

  // ---- as it is when he arrives: some drift on the gut side, none is in the wall, and the blood side is empty
  reset(before = 12) {
    for (const me of this.all) this.end(me, true);
    this.rnd = chance(this.seed); this.ahead = before; this.wait = 0; this.next = FIRST; this.eyes.copy(this.stood.eyes); this.keep = this.stood.keep; this.way.length = 0; this.wall.still();
    for (let i = 0; i < GUT; i++) this.come(true);
  }
  // the drift is run on for a while before he comes, so many steps of it, or all that is left
  ready(steps = 24) { const kept = { ...this.log }; for (let n = 0; n < steps && this.ahead > 0; n++) { this.ahead -= 1 / 20; this.move(1 / 20); } Object.assign(this.log, kept); }
  end(me, quiet = false) {
    if (me.state === 'none') return;
    unregister(me.group); me.state = 'none'; me.group.visible = false; me.hands.clear(); me.wish = null; me.lane = null; me.in = false;      // one that is gone is not on its way any more
    if (!quiet) this.log.gone++;
  }

  // ---- one more on the gut side. It comes out of the haze, or, before he is there, it simply is
  come(there = false) {
    const me = this.all.find(k => k.state === 'none'); if (!me) return false; const r = this.rnd;
    for (let i = 0; i < 30; i++) {                                 // where it begins: further off, not before his face, not on another one
      if (there) c.set(this.within(r(), [-2.0, -0.6]), this.within(r(), [-0.6, 0.55]), this.within(r(), [-1.5, 0.7])); else c.set(this.within(r(), [-2.6, -1.0]), this.within(r(), [-0.5, 0.7]), this.within(r(), [-2.7, -2.0]));
      if (c.distanceTo(this.eyes) > 0.9 && !this.live.some(k => this.place(k, a).distanceTo(c) < 0.62)) break;
    }
    if (me.group.parent !== this.frame) this.frame.add(me.group);
    me.group.position.copy(c).divideScalar(this.scale); me.group.quaternion.set(r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5).normalize(); me.group.scale.setScalar(1); me.group.visible = true;
    Object.assign(me, { side: -1, came: -1, dir: 1, lane: null, in: false, zone: 'fluid', pushed: false, age: 0, since: 0, fade: there ? 0 : 1, haze: 1, let: null, wish: null, lags: false }); me.v.set(0, 0, 0); me.lag.set(0, 0, 0); me.trip.pull = me.trip.flight = null; me.hands.clear(); this.real(me);
    me.speed = this.within(r(), SPEED); me.spin.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(this.within(r(), SPIN)); me.turning.copy(me.spin); me.state = 'coming'; this.aim(me);
    me.v.copy(me.goal).sub(c).normalize().multiplyScalar(me.speed); if (there) this.free(me);
    this.log.most = Math.max(this.log.most, this.live.length); return true;
  }
  // from now on it has a name, a note, and it can be taken
  free(me) {
    me.state = 'gut';
    register(me.group, {
      kind: 'molecule', name: me.group.name, grabbable: true, minScale: this.scale, maxScale: this.scale, box: me.box, loose: me,
      onReach: (yes, slot) => { if (yes) me.hands.add(slot); else me.hands.delete(slot); },
      onSelect: hit => this.on.select?.(hit),
      onGrab: slot => this.take(me, slot),
      onRelease: ({ velocity, spin }) => this.letGo(me, velocity, spin),
    });
  }
  place(me, out) { return out.copy(me.real.p); }                    // where its middle is, in metres, in the frame of the wall

  // where it drifts to next: somewhere on its own side, not before his face
  aim(me) {
    const r = this.rnd, far = this.thick;
    for (let i = 0; i < 12; i++) {
      if (me.state !== 'blood') me.goal.set(this.within(r(), [-2.0, -0.66]), this.within(r(), [-0.62, 0.6]), this.within(r(), [-1.7, 0.9]));
      else if (!me.seen) me.goal.set(far + this.within(r(), [0.62, 1.1]), me.goal.y * 0.5 + 0.5 * this.within(r(), [-0.4, 0.5]), this.within(r(), [0.15, 0.75])); else me.goal.set(far + this.within(r(), [2.2, 3.2]), this.within(r(), [-0.4, 0.9]), this.within(r(), [-1.8, 0.9]));
      if (me.goal.distanceTo(this.eyes) > 0.85 && me.goal.distanceTo(this.place(me, a)) > 0.5) break;
    }
    if (me.state === 'blood') me.seen = true;
  }

  // ---- one sets out to cross: the one that is nearest to the wall and that nobody is about to take. It goes where no other one is in the way
  send1() {
    const list = this.all.filter(me => me.state === 'gut' && !me.lane && !this.held(me) && !me.hands.size && !me.fade && !(me.let && me.since < AFTER)); if (!list.length) return false;
    const busy = this.all.filter(me => me.lane && !this.held(me)), free = LANES.map(y => ({ y, room: Math.min(9, ...busy.map(o => Math.hypot((o.lane.y - y) * 3, this.place(o, a).x + DOOR))) })).sort((p, k) => k.room - p.room)[0];
    const me = list.map(k => ({ k, far: this.place(k, a).distanceTo(c.set(-DOOR, free.y, -INSIDE)) })).sort((p, k) => p.far - k.far)[0].k;
    me.lane = { y: free.y, z: -INSIDE }; me.in = false; me.dir = 1; me.let = null; return true;
  }

  // ---- taken by a hand
  take(me, slot) {
    me.let = null; me.fade = 0; me.lane = null; me.in = false; me.wish = null; me.lags = false; me.lag.set(0, 0, 0); this.log.taken++;
    me.trip.taken(slot, me.side === 0); this.on.taken?.(me, slot);
  }
  // let go. In the fluid it has the swing of the hand for a moment, and then it drifts on. In the wall it goes on to the side that he pushed it to
  letGo(me, velocity, spin) {
    const g = me.group, ahead = me.lags ? -me.lag.x : 0;           // how much further on his hand is, to the blood side
    // It is where he sees it, and not where his hand is. The same if the hand went past a face in the very frame in which it let go
    const t = this.thick, x = g.position.x * this.scale, z = g.position.z * this.scale; if (me.lags || (me.side < 0 ? x > -EDGE : me.side > 0 ? x < t + EDGE : x < -EDGE || x > t + EDGE || z > -KEEP)) { g.position.copy(me.real.p).divideScalar(this.scale); g.quaternion.copy(me.real.q); }
    me.trip.pull = null; me.wish = null; me.lags = false; g.scale.setScalar(1); g.quaternion.normalize(); this.log.let++; this.real(me);
    this.frame.getWorldQuaternion(q).invert(); this.place(me, at); const swing = a.copy(velocity).applyQuaternion(q).clampLength(0, THROWN);
    me.v.copy(swing); me.turning.copy(spin).applyQuaternion(q).clampLength(0, TWIRL); me.since = 0; me.let = { at: g.position.clone(), far: 0 }; me.hands.clear();
    const middle = at.x > -TOUCH && at.x < t + TOUCH && at.z < KEEP;
    if (me.side === 0 || middle) {
      // on to the side that it was pushed to: where his hand is, or where it was going. Was it held still, then the way it was going before
      me.dir = ahead > 0.08 ? 1 : ahead < -0.08 ? -1 : swing.x > 0.15 ? 1 : swing.x < -0.15 ? -1 : -me.came; if (me.side < 0 && me.dir > 0) me.pushed = true;
      me.state = 'cross'; me.in = true; me.lane = { y: at.y, z: -INSIDE }; me.v.clampLength(0, 0.25);
    } else {
      if (me.side > 0 && me.pushed) this.passed(me); me.pushed = false; me.state = me.side < 0 ? 'gut' : 'blood'; me.seen = true; me.lane = null; me.in = false;
      c.copy(at).sub(this.eyes).setY(0); if (c.length() < 0.05) c.set(0, 0, -1); c.normalize(); if (swing.length() > 0.2) c.copy(swing).normalize();      // on, away from him, or the way it was thrown
      c.y += 0.3 * (this.rnd() - 0.35); me.goal.copy(at).addScaledVector(c.normalize(), 1.1); this.bound(me);
      me.v.addScaledVector(b.copy(me.goal).sub(at).normalize(), me.speed);
    }
    this.on.left?.(me);
  }
  // a goal lies on its own side, over the floor and not too high
  bound(me) { const g = me.goal, t = this.thick; g.y = clamp(g.y, LOW - this.floor + 0.2, TOP - 0.1); if (me.side < 0) g.x = clamp(g.x, -2.4, -FACE); else g.x = clamp(g.x, t + FACE, t + 3); g.z = clamp(g.z, -2, 1.6); }

  // how near a place is to a line that has to stay clear, from his eyes, or from a hand, to a panel: less than 1 is too near. Written to `a`: the way out
  near({ to, wide, from: e = this.eyes }, place) {
    a.copy(place).sub(e); b.copy(to).sub(e); const t = clamp(a.dot(b) / b.lengthSq(), 0, 1);
    a.addScaledVector(b, -t); return a.length() / (wide * (0.35 + 0.65 * t) + 0.3);
  }

  // ---- once a frame, before the rays
  move(dt) {
    const gut = this.all.filter(me => (me.state === 'gut' || me.state === 'coming') && !this.held(me)).length, live = this.live.length;
    this.wait -= dt; if (this.wait <= 0) { if (gut < GUT && live < MOST) this.come(); this.wait = this.within(this.rnd(), COME); }
    if (this.ahead <= 0) { this.next -= dt; if (this.next <= 0) { const busy = this.all.filter(me => me.lane && !this.held(me)).length; this.next = busy < CROSSING && this.send1() ? this.within(this.rnd(), EVERY) : 0.5; } }
    for (const me of this.all) {
      if (me.state === 'none') continue;
      const mine = this.held(me); me.haze = clamp(me.haze + (mine ? -dt : dt) / 0.5, 0, 1);      // in a hand it comes clear of the haze
      if (mine) {
        if (me.wish && me.wish.parent === me.group.parent) { me.group.position.copy(me.wish.p); me.group.quaternion.copy(me.wish.q); }      // where the hand wants it, not where the wall held it back
        me.trip.move(dt); me.fade = 0; continue;
      }
      me.age += dt; me.since += dt; this.real(me);
      if (me.lane) this.cross(me, dt); else this.drift(me, dt);
      this.real(me);
    }
  }
  real(me) { me.real.p.copy(me.group.position).multiplyScalar(this.scale); me.real.q.copy(me.group.quaternion); }

  // what it gives way to: his face, the lines to the panels, the floor and the others. One that is on its way to the wall goes first. Added to `want`
  giveWay(me, more = 1) {
    const push = (v3, far, limit, most) => { if (far < limit && v3.lengthSq() > 1e-9) want.addScaledVector(v3.normalize(), most * more * (1 - far / limit)); };
    c.copy(at).sub(this.eyes); const far = c.length(); c.y *= 0.3; push(c, far, HEAD, 0.34);      // rather aside than down
    for (const k of this.keep) { const d = this.near(k, at); push(a, d, 1, 0.22); }
    for (const o of this.all) if (o !== me && o.state !== 'none') { c.copy(at).sub(this.place(o, b)); push(c, c.length(), APART, me.lane && !o.lane ? 0.08 : o.lane && !me.lane ? 0.34 : 0.2); }
    push(c.set(0, 1, 0), Math.max(0, at.y + this.floor), LOW, 0.5); push(c.set(0, -1, 0), Math.max(0, TOP + 0.3 - at.y), 0.3, 0.3);
  }
  drift(me, dt) {
    const g = me.group, s = this.scale, t = me.age * 0.23 + me.w * 1.7, far = this.thick; this.place(me, at);
    want.copy(me.goal).sub(at); if (want.length() < 0.25) { this.aim(me); want.copy(me.goal).sub(at); } want.normalize();
    want.x += 0.34 * Math.sin(t * 1.7); want.y += 0.3 * Math.sin(t * 1.3 + 2); want.z += 0.3 * Math.sin(t + 4); want.normalize().multiplyScalar(me.speed);
    this.giveWay(me);
    // it stays on its side of the wall: of the sheet, and of the part before the cut that is not drawn
    const gap = me.side < 0 ? -at.x : at.x - far, out = me.side; if (gap < FACE) want.x += out * 0.3 * (1 - gap / FACE);
    if (want.length() < LEAST) want.addScaledVector(c.set(Math.sin(t * 3 + me.w), 0.6, Math.cos(t * 3 + me.w)).normalize(), LEAST * 2);
    // it turns round in a bow, and does not come to a stop on the way
    if (me.v.dot(want) < 0) { c.set(me.v.z, 0.5 * (me.w % 3 - 1) * me.v.length(), -me.v.x); if (c.lengthSq() > 1e-10) want.addScaledVector(c.normalize(), (me.w & 1 ? 1 : -1) * Math.max(0.05, want.length())); }
    const k = 1 - Math.exp(-dt / (me.let && me.since < 2 ? SLOW : SOFT)); me.v.lerp(want, k); me.turning.lerp(me.spin, k);
    if (gap < CLOSE) { const least = 0.06 * (1 - gap / CLOSE) + 0.01; if (me.v.x * out < least) me.v.x = out * least; }      // never into the wall by drifting
    const now = me.v.length(); if (now < SLOWEST && now > 1e-6) me.v.multiplyScalar(SLOWEST / now);
    g.position.addScaledVector(me.v, dt / s); this.turn(g, me.turning, dt);
    if (me.let) { me.let.far = g.position.distanceTo(me.let.at) * s; if (me.let.far > this.log.drifted) this.log.drifted = me.let.far; }
    if (me.state === 'coming') { me.fade = Math.max(0, me.fade - dt / FADE); if (me.fade < 0.35) this.free(me); } else if (me.state === 'gut') me.fade = Math.max(0, me.fade - dt / FADE);
    // on the blood side it drifts away, and after a while it has gone in the distance. One that he has just let go stays for a while, wherever it is
    if (me.state === 'blood' && (me.since > STAY || at.x > far + 2) && (!me.let || me.since > AFTER) && !me.hands.size) { me.state = 'fading'; unregister(g); }
    if (me.state === 'fading') { me.fade += dt / FADE; if (me.fade >= 1) this.end(me); }
  }

  // ---- to the wall, into it, through it and out again, as one movement. Lane: how high it goes, and how far behind the cut
  cross(me, dt) {
    const g = me.group, s = this.scale, t = this.thick, lane = me.lane, d = me.dir; this.place(me, at);
    if (!me.in) {                                                  // on the way to the place where it turns into the wall
      c.set(-DOOR, lane.y, lane.z).sub(at); const far = c.length(); want.copy(c).normalize().multiplyScalar(GO * Math.min(1, 0.35 + far)); this.giveWay(me, 0.7);
      if (-at.x < CLOSE) want.x = Math.min(want.x, -0.02); if (far < 0.11) me.in = true;
    } else {
      const up = clamp((lane.y + 0.012 * Math.sin(me.age * 0.8 + me.w) - at.y) * 1.6, -0.08, 0.08), into = clamp((lane.z - at.z) * 1.6, -0.12, 0.06), off = Math.hypot(lane.y - at.y, Math.max(0, at.z - lane.z));
      const middle = Math.abs(at.x - t / 2) / (t / 2), among = soft((middle - 0.5) / 0.2) * (1 - soft((middle - 1.05) / 0.2));      // 1 among the headgroups, 0 among the tails and in the fluid
      let go = THROUGH * (1 - (1 - HEADS) * among); const before = d > 0 ? -at.x : at.x - t;      // metres that are left to the face
      if (before > EDGE) go *= clamp(1.15 - off / 0.1, 0.12, 1); if (at.z > -KEEP - 0.012 && before < 0.14 && before > -0.02) go = -0.03;      // first behind the cut, and then into the wall
      want.set(d * go, up, into);
      for (const o of this.all) if (o !== me && o.state !== 'none') { c.copy(at).sub(this.place(o, b)); const far = c.length(); if (far < 0.42) want.y += (c.y < 0 ? -1 : 1) * 0.09 * (1 - far / 0.42); }      // two in the wall go past each other
    }
    me.v.lerp(want, 1 - Math.exp(-dt / 0.55)); g.position.addScaledVector(me.v, dt / s);
    const inside = at.x > -EDGE && at.x < t + EDGE; if (inside && g.position.z * s > -KEEP) g.position.z = Math.min(at.z, -KEEP) / s;
    // it turns until it lies across the wall, along the tails, whichever end is nearer to that, and goes on turning about itself
    const near = soft((Math.min(at.x, t - at.x) + 1.0) / 0.55); a.copy(this.axis).applyQuaternion(g.quaternion); b.set(a.x < 0 ? -1 : 1, 0.13 * Math.sin(me.age * 0.7), 0.1 * Math.cos(me.age * 0.9)).normalize();
    turn.setFromUnitVectors(a, b); const angle = 2 * Math.acos(Math.min(1, Math.abs(turn.w))), most = 0.75 * near * dt; if (angle > 1e-6) g.quaternion.premultiply(q.copy(none).slerp(turn, Math.min(1, most / angle, 1 - Math.exp(-dt * near / 0.7)))).normalize();
    me.turning.lerp(c.copy(me.spin).multiplyScalar(1 - near).addScaledVector(X, 0.16 * near), 1 - Math.exp(-dt / SOFT)); this.turn(g, me.turning, dt);
    // where it is now. On its way in it is still one of the gut side; clear of the wall again it is free
    this.place(me, c).copy(g.position).multiplyScalar(s); me.side = c.x < -EDGE ? -1 : c.x > t + EDGE ? 1 : 0; if (me.state === 'gut' && me.in && c.x > -TOUCH) { me.state = 'cross'; me.came = -1; } if (me.state === 'gut') me.fade = Math.max(0, me.fade - dt / FADE);
    if (me.state === 'cross' && (d > 0 ? c.x > t + CLEAR : c.x < -CLEAR)) {
      me.state = d > 0 ? 'blood' : 'gut'; me.side = d; me.came = d; me.lane = null; me.in = false; me.since = 0; me.seen = false; me.let = null; me.goal.copy(c); this.aim(me);
      if (d < 0) this.log.back++; else if (me.pushed) { this.log.pushed++; this.on.through?.(me); } else this.log.crossed++; me.pushed = false;
    }
  }
  turn(g, w, dt) { const r = w.length() * dt; if (r > 1e-9) g.quaternion.premultiply(q.setFromAxisAngle(c.copy(w).normalize(), r)).normalize(); }

  // ---- In a hand. The group hangs on the hand, and where the hand wants it is its own place there. What the wall allows is worked out here,
  // once the hands stand where they are in this frame. Outside it follows the hand exactly. Into the wall it goes only behind the cut, slowly.
  // Before the cut it is held back, and near the edge the wall draws it in. last: the second call in a frame, when the hands have done what they do. It is for
  // the ones that both hands hold, and for those that have only now come into this hand
  settle(dt, last) {
    const hand = me => this.slots.find(k => k.controller === me.group.parent), mine = me => this.held(me) && (last ? !hand(me) || me.wish?.parent !== me.group.parent : !!hand(me)); if (!this.all.some(mine)) return; const whole = dt;
    this.frame.updateWorldMatrix(true, false); inverse.copy(this.frame.matrixWorld).invert(); const t = this.thick, s = this.scale;
    for (const me of this.all) {
      if (!mine(me)) continue; const g = me.group, parent = g.parent; dt = last && hand(me) ? 0 : whole;
      me.wish = { parent, p: g.position.clone(), q: g.quaternion.clone() }; parent.updateWorldMatrix(true, false);
      m4.compose(g.position, g.quaternion, g.scale).premultiply(parent.matrixWorld).premultiply(inverse).decompose(wish, wishQ, size); wish.multiplyScalar(s);
      const was = from.copy(me.real.p), side = me.side, face = side < 0 ? -EDGE : t + EDGE, step = (v, to, most) => v + clamp(to - v, -most, most); let held = false; at.copy(was);
      if (side !== 0) {
        // free of the wall again it comes back to the hand, not faster than CATCH
        goal.copy(wish); if (me.lags) { const far = me.lag.length(); if (far > 0) me.lag.multiplyScalar(Math.max(Math.exp(-dt / 0.12), 1 - CATCH * dt / far)); goal.add(me.lag); }
        if (side < 0 ? goal.x <= face : goal.x >= face) at.copy(goal);
        else {                                                     // it wants to go on past this face. First as far as the face
          held = true; c.lerpVectors(was, goal, clamp((face - was.x) / (goal.x - was.x), 0, 1)).sub(was).clampLength(0, 2.6 * dt); at.add(c);
          if (Math.abs(at.x - face) < 1e-6) {
            if (at.z >= -ENTER && at.z <= -KEEP) {                 // near the cut, where one can see it, it goes in
              c.copy(wish).setZ(clamp(wish.z, -ENTER, -KEEP)).sub(at).clampLength(0, PUSH * dt); at.add(c); if (side < 0 ? at.x > face : at.x < face) { me.side = 0; me.came = side; if (side < 0) me.pushed = true; }
            } else {
              // Further back, and before the cut, it slides along the face. The wall draws it to the cut if it is behind it, or held close before it, or if the hand has gone on to the other side
              const drawn = at.z < -ENTER || wish.z < TAKEN || (side < 0 ? wish.x > t + EDGE : wish.x < -EDGE), to = drawn ? clamp(wish.z, -ENTER + 0.005, -KEEP - 0.005) : wish.z;
              at.set(face, step(at.y, wish.y, (drawn ? 1 : 1.5) * dt), step(at.z, to, (drawn ? DRAW : 1.5) * dt)); if (at.z > -KEEP) this.on.held?.(me, side < 0 ? 0 : t, at.y, at.z); if (me.zone !== 'held') { this.log.stopped++; this.feel(me, 0.55, 45); } me.zone = 'held';
            }
          }
        }
      } else {                                                     // in the wall: after the hand, slowly, and where one can see it
        held = true; c.copy(wish).setZ(clamp(wish.z, -SEEN, -KEEP)).sub(was).clampLength(0, PUSH * dt); at.add(c);
        if (at.x < -EDGE) { me.side = -1; me.came = -1; me.pushed = false; } else if (at.x > t + EDGE) me.side = 1;
      }
      // what the hand feels: the faces of the wall, and the middle of it
      const middle = Math.abs(at.x - t / 2) / s, zone = me.side !== 0 ? (me.zone === 'held' && held ? 'held' : 'fluid') : middle > this.wall.measured.belt / 2 ? 'heads' : 'tails'; if (zone !== me.zone) { if (me.zone !== 'held' || zone === 'heads') this.feel(me, zone === 'heads' ? 0.4 : 0.22, 32); me.zone = zone; }
      if (me.side === 1 && me.pushed && at.x > t + CLEAR) this.passed(me);
      if (held || me.lags) {
        const angle = me.real.q.angleTo(wishQ); turn.copy(me.real.q).slerp(wishQ, angle < 1e-5 ? 1 : Math.min(1, (me.side === 0 ? TURN : 9) * dt / angle));
        me.lag.copy(at).sub(wish); me.lags = me.lag.length() > 1e-4 || turn.angleTo(wishQ) > 1e-4;
        if (me.lags) { m4.compose(c.copy(at).divideScalar(s), turn, one).premultiply(this.frame.matrixWorld).premultiply(b4.copy(parent.matrixWorld).invert()).decompose(g.position, g.quaternion, size); me.real.p.copy(at); me.real.q.copy(turn); } else { me.lag.set(0, 0, 0); me.real.p.copy(wish); me.real.q.copy(wishQ); }
      } else { me.real.p.copy(wish); me.real.q.copy(wishQ); }
      if (me.lags) this.on.behind?.(me, wish, at);                 // the hand is ahead of it
    }
  }
  passed(me) { me.pushed = false; this.log.pushed++; this.on.through?.(me); }      // he has pushed it through, and it is clear of the wall on the blood side
  feel(me, strength, ms) { for (const k of this.slots) if (k.holding === me.group) pulse(k, strength, ms); }
  slots = [];                                                      // both hands, as in ../m1-2/input.js. The page writes them

  // ---- the lipids make way for every molecule that is in the wall or about to go in
  part(dt) {
    this.way.length = 0; const s = this.scale, t = this.thick;
    for (const me of this.all) { if (me.state === 'none') continue; const p = me.real.p; if (p.x < -0.42 || p.x > t + 0.42 || p.z > 0.4) continue; this.way.push({ at: p.clone().divideScalar(s), axis: this.axis.clone().applyQuaternion(me.real.q), long: this.long }); }
    this.wall.make(this.way, dt); this.log.many = Math.max(this.log.many, this.crossing.length);
  }

  // ---- to the graphics chip: the place and the turn of each in the room, as they will be drawn in this frame. k: how large the molecular world is
  // now, of its full size, and wet: how much fluid there is. Both are 1 but on the way
  send(k = 1, wet = 1) {
    const { uPlace, uOwn } = this.material.uniforms;
    for (const me of this.all) {
      const o = uOwn.value[me.w]; if (me.state === 'none') { o.w = -1; continue; }
      me.group.updateWorldMatrix(true, true); uPlace.value[me.w].copy(me.group.matrixWorld); this.place(me, a);
      const mist = soft((a.distanceTo(this.eyes) * k - MIST.from) / (MIST.to - MIST.from)) * me.haze * wet;      // it fades into the distance as the wall does
      o.set(1 - (1 - soft(me.fade)) * (1 - mist), 0, me.hands.size ? 0.3 : 0, 1);
    }
  }
}
const b4 = new THREE.Matrix4();
