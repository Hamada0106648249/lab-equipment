// The molecules that have come off. They drift in the fluid, a hand can take one, and after a while they fade into the distance.
//
// This is the first stop with many molecules that move, so the cost is settled here. There are never more than MOST of them, the
// ones in his hands included, and all of them are drawn in one call for each eye.
//
// What can be taken is kept in one place only, the list of ../m1-2/interactive.js. A molecule goes through these states:
//   leaving   it has let go of the solid and is moving out. A ray still finds the surface there, and no grip can take it
//   free      it is clear of the solid. From this frame on it has a name, a note, and it can be taken
//   fading    it has drifted out of the clear part of the view. It is not in the list any more
// Which hand holds which is written in slot.holding of ../m1-2/grab.js. Nothing here keeps a copy. And nothing here moves a
// molecule that a hand holds, except the way to the hand, which is ../r4/carry.js, as for the molecules before.
//
// How they drift is drawn, not simulated. Nothing here computes how fast a tablet dissolves.
import * as THREE from 'three';
import { register, unregister } from '../m1-2/interactive.js';
import { atomsMesh, el } from '../r2/mol.js';
import { domesMesh, NEAR } from '../r4/domes.js';
import { Carry } from '../r4/carry.js';
import { looseMaterial } from './look.js';
import { chance } from './solid.js';

export const MOST = 12;                                           // in flight at one time, those in his hands included
const EVERY = [3.6, 5.4];                                         // seconds from one that comes off to the next
const OUT = 0.085, CLEAR = 7.5, LOOSEN = 0.9;                     // metres a second on the way out; angstrom from its place: from here on it has come off; seconds in which it works itself loose
const SPEED = [0.058, 0.088], LEAST = 0.035, SLOWEST = 0.022, SPIN = [0.12, 0.32];                 // metres a second; whatever it has to give way to, it tries to go this fast, and it never goes slower than that; radians a second
const SOFT = 1.1, SLOW = 0.9;                                     // seconds: how gently it changes its way; how soon it forgets how it was thrown
const THROWN = 0.5, TWIRL = 1.6;                                  // metres and radians a second, at most, as it leaves a hand
const FADE = 1.7, LATE = 30, AFTER = 9;                           // seconds: to fade; from this age on it goes a little faster; the shortest it drifts after a hand has let it go
const HEAD = 0.66, APART = 0.56, WALL = 0.34, LOW = 0.36;      // metres from its middle: to his eyes, to another one, to the surface, to the floor
const RIM = 1.34;                                                 // of the clear oval: this far out it is gone in the distance
const GAP = 0.12, ASIDE = 0.35, TURNS = 0.02, FASTEST = [0.25, 1.4];   // angstrom that stay between it and the solid; of the way out of a neighbour, and of the turn, in one frame; metres and radians a second, at most
const BRIGHT = 1.4;                                               // seconds in which it takes its own colours and its own light
const HOLD = 0.26, FREE = 0.065, SLACK = 0.08;                    // as in ../r6/molecule.js: before the hand, clear of the hand, how much further off it may be gripped and stay as it was
const RAY = atomsMesh([{ x: 0, y: 0, z: 0, e: 'C' }]).raycast;    // the ray test of r2/mol.js. It ends on the surface of an atom

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), at = new THREE.Vector3(), want = new THREE.Vector3(), q = new THREE.Quaternion(), spot = new THREE.Vector3(), size = new THREE.Matrix4();
const spots = new Float32Array(23 * 3 * 4);                        // the atoms of one of them, while it is asked whether it runs into the solid
const { clamp } = THREE.MathUtils, soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// from afar it comes to a place before the hand. Near by it stays as it was gripped
class Trip extends Carry {
  constructor(object, hold) { super(object, new THREE.Vector3(0, -0.02, -hold)); this.near = hold + SLACK; }
  taken(slot) { super.taken(slot); if (this.pull && this.from.distanceTo(spot.setFromMatrixPosition(slot.controller.matrixWorld)) <= this.near) this.pull = null; }
}

export class Loose {
  // atoms: one molecule about its own middle. frame: where they live, in angstrom, the frame of the solid. scale: metres for one angstrom
  // solid: where they come from. stood: { eyes, keep }, where he will stand when he arrives, for the ones that came off before. on: { select(hit), off(me), taken(me, slot), left(me), gone(me) }
  constructor({ atoms, carbon, frame, scale, solid, stood, seed = 23, on = {} }) {
    Object.assign(this, { atoms, frame, scale, solid, seed, on });
    const n = this.count = atoms.length, radii = Float32Array.from(atoms, k => el(k.e)[0]), own = this.ownLight(atoms, radii);
    this.reach = Math.max(...atoms.map(k => Math.hypot(k.x, k.y, k.z))) * scale;
    // ---- one mesh for all of them. It stands at the middle of the room, and every molecule brings its own place in the room
    const all = Array.from({ length: MOST }, (_, w) => atoms.map(k => ({ ...k, w }))).flat();
    this.material = looseMaterial(MOST);
    this.mesh = domesMesh(all, { material: this.material, detail: NEAR, wholes: all.map(k => k.w), ao: new Float32Array(all.length).fill(1), aoOpen: Float32Array.from(all, (k, i) => own[i % n]), colour: k => (k.e === 'C' ? carbon : el(k.e)[1]) });
    this.mesh.name = 'molecules that have come off'; this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.mesh.renderOrder = 1;
    this.mesh.geometry.getAttribute('iAtom').setUsage(THREE.DynamicDrawUsage);
    this.first = new THREE.Mesh(this.mesh.geometry, this.material.userData.before); this.first.name = 'how far off they are'; this.first.frustumCulled = false; this.first.raycast = () => {}; this.first.renderOrder = 0.5; this.mesh.add(this.first);
    // ---- what a hand and a ray meet: a thing for each, with the atoms in it but nothing to draw
    const box = new THREE.Box3(); atoms.forEach((k, i) => box.union(new THREE.Box3(a.set(k.x, k.y, k.z).clone().subScalar(radii[i]), b.set(k.x, k.y, k.z).clone().addScalar(radii[i]))));
    const shape = new THREE.BufferGeometry(); shape.boundingBox = box; shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.max(...atoms.map((k, i) => Math.hypot(k.x, k.y, k.z) + radii[i])));
    const nothing = new THREE.MeshBasicMaterial({ visible: false });
    this.all = Array.from({ length: MOST }, (_, w) => {
      const group = new THREE.Group(), body = new THREE.Mesh(shape, nothing); group.name = `bisoprolol ${w + 1}`; body.name = 'atoms for the ray';
      Object.assign(body.userData, { atoms, radii, leaves: null }); body.raycast = RAY; group.add(body); group.visible = false; frame.add(group);
      const me = { w, group, body, box, state: 'none', trip: new Trip(group, Math.max(HOLD, this.reach + FREE)), from: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Vector3(), turning: new THREE.Vector3(), out: new THREE.Vector3(), goal: new THREE.Vector3(), age: 0, since: 0, fade: 0, own: 0, speed: 0, hands: new Set(), let: null };
      return me;
    });
    // eyes: where his eyes are, and keep: the lines that have to stay clear. Both in metres from the point he goes down to, in the frame of the solid. The page writes them
    this.log = { off: 0, taken: 0, let: 0, gone: 0, most: 0, drifted: 0 }; this.eyes = new THREE.Vector3(); this.keep = []; this.stood = stood;
    this.reset(); this.ready(Infinity);
  }
  // how much of the light each atom of a molecule that stands alone keeps to itself
  ownLight(A, radii) { return Float32Array.from(A, (k, i) => { let s = 0; A.forEach((o, j) => { if (j === i) return; const d = Math.hypot(o.x - k.x, o.y - k.y, o.z - k.z); if (d < 7) s += radii[j] ** 2 / Math.max(d, radii[j] + 1) ** 2 * (1 - d / 7); }); return clamp(1.12 - 0.155 * s, 0.5, 1); }); }

  get live() { return this.all.filter(me => me.state !== 'none'); }
  get free() { return this.all.filter(me => me.state === 'free'); }
  held(me) { return me.group.parent !== this.frame; }              // a hand has it, or both

  // ---- as it is when he arrives. Some have come off before: the drift is run on for a while, before anything is drawn
  reset(before = 34) {
    for (const me of this.all) this.end(me, true);
    this.rnd = chance(this.seed); this.wait = 0.5; this.solid.reset(); this.ahead = before; this.eyes.copy(this.stood.eyes); this.keep = this.stood.keep;
  }
  // so many steps of that, or all that is left. At human size a few in each frame, so that no frame has to wait for it
  ready(steps = 24) {
    const { off, most } = this.log;
    for (let n = 0; n < steps && this.ahead > 0; n++) { this.ahead -= 1 / 20; this.move(1 / 20); this.solid.move(1 / 20); }
    Object.assign(this.log, { off, most });                        // what came off before he was there is not counted
  }
  end(me, quiet = false) {
    if (me.state === 'none') return;
    unregister(me.group); me.state = 'none'; me.group.visible = false; me.hands.clear();
    if (!quiet) { this.log.gone++; this.on.gone?.(me); }
  }

  // ---- one comes off. It is drawn from here on, atom for atom in the place that it had, in the light that it had
  release() {
    const me = this.all.find(k => k.state === 'none'); if (!me) return false;
    const s = this.scale, clear = place => !this.live.some(k => k.group.position.distanceTo(place) * s < 0.75) && !this.keep.some(k => this.near(k, place, 0.1) < 1);
    const from = this.solid.next(this.rnd, clear); if (!from) return false;
    const { p, q: turn, out, light } = this.solid.take(from), A = this.mesh.geometry.getAttribute('iAtom');
    if (me.group.parent !== this.frame) this.frame.add(me.group);
    me.group.position.copy(p); me.group.quaternion.copy(turn); me.group.scale.setScalar(1); me.group.visible = true;
    for (let t = 0; t < this.count; t++) A.setY(me.w * this.count + t, light[t]); A.needsUpdate = true;
    me.from.copy(p); me.out.copy(out); me.v.set(0, 0, 0); me.turning.set(0, 0, 0); me.age = me.since = me.fade = me.own = 0; me.haze = 1; me.let = null; me.trip.pull = me.trip.flight = null;
    me.speed = SPEED[0] + (SPEED[1] - SPEED[0]) * this.rnd(); me.spin.set(this.rnd() - 0.5, this.rnd() - 0.5, this.rnd() - 0.5).normalize().multiplyScalar(SPIN[0] + (SPIN[1] - SPIN[0]) * this.rnd());
    me.state = 'leaving'; this.log.off++; this.log.most = Math.max(this.log.most, this.live.length);
    register(me.group, {
      kind: 'surface', name: me.group.name, grabbable: false, minScale: this.scale, maxScale: this.scale, box: me.box, loose: me,
      onReach: (yes, slot) => { if (yes) me.hands.add(slot); else me.hands.delete(slot); },
      onSelect: hit => this.on.select?.(hit),
      onGrab: slot => { me.let = null; me.fade = 0; me.trip.taken(slot); this.log.taken++; this.on.taken?.(me, slot); },
      onRelease: ({ velocity, spin }) => this.letGo(me, velocity, spin),
    });
    this.aim(me); this.on.off?.(me);
    return true;
  }
  // where it is going: across before the surface, up before it, or past him, within his reach on the way. So some of them are always in
  // his view, and every way ends where the clear part of the view ends. In metres, in the frame of the solid
  aim(me) {
    const r = this.rnd, e = this.eyes, kind = r(), x = me.from.x * this.scale, side = Math.abs(x) > 0.5 ? -Math.sign(x) : r() < 0.5 ? -1 : 1;
    at.copy(me.from).multiplyScalar(this.scale); me.past = null;
    if (kind < 0.4) this.way(me, c.set(side, 0.36 * (r() - 0.45), 0.1 + 0.2 * r()));
    else if (kind < 0.62) this.way(me, c.set(0.7 * (r() - 0.5), 1, 0.12 + 0.2 * r()));
    else { const p = new THREE.Vector3(e.x + (r() < 0.5 ? -1 : 1) * (0.62 + 0.4 * r()), e.y - 0.5 + 0.5 * r(), e.z - 0.1); this.way(me, c.copy(p).sub(at)); me.past = me.goal.clone(); me.goal.copy(p); }
  }
  // from `at` straight on in this direction, until it is out of the clear part of the view or well behind him
  way(me, d) {
    d.normalize(); const g = me.goal.copy(at);
    for (let i = 0; i < 60; i++) {
      g.addScaledVector(d, 0.1); g.y = clamp(g.y, LOW - this.low + 0.2, 2.1); g.z = Math.max(g.z, this.face() + 0.5);
      if (this.solid.rho(g.x, g.y) > RIM || g.z > this.eyes.z + 0.8) break;
    }
  }

  // ---- let go: it has the swing of the hand for a moment, and then it drifts on. It is never left hanging
  letGo(me, velocity, spin) {
    me.trip.pull = null; me.group.scale.setScalar(1); me.group.quaternion.normalize(); this.log.let++;
    this.frame.getWorldQuaternion(q).invert();                     // from the room into the frame of the solid, which may be turned
    at.copy(me.group.position).multiplyScalar(this.scale); const swing = a.copy(velocity).applyQuaternion(q).clampLength(0, THROWN);
    c.copy(at).sub(this.eyes).setY(0); if (c.length() < 0.05) c.set(0, 0, 1); c.normalize();      // on, away from him, or the way it was thrown
    if (swing.length() > 0.2) c.copy(swing).normalize();
    if (Math.abs(c.x) < 0.45 && c.z < 0.3) c.x = 0.7 * (Math.sign(c.x) || 1);       // not at the surface, but along it
    c.y += 0.3 * (this.rnd() - 0.35); me.past = null; this.way(me, c);
    me.v.copy(swing).addScaledVector(c.copy(me.goal).sub(at).normalize(), me.speed); me.turning.copy(spin).applyQuaternion(q).clampLength(0, TWIRL);
    me.since = 0; me.own = Math.max(me.own, 1); me.let = { at: me.group.position.clone(), far: 0 };
    this.on.left?.(me);
  }

  face() { return this.solid.face * this.scale; }                  // metres from the point he goes down to
  // how near a place is to a line that has to stay clear, from his eyes, or from a hand, to a panel: less than 1 is too near. Written to `a`: the way out
  near({ to, wide, from = this.eyes }, place, more = 0) {
    const s = this.scale, e = from; a.copy(place).multiplyScalar(s).sub(e); b.copy(to).sub(e);
    const t = clamp(a.dot(b) / b.lengthSq(), 0, 1); a.addScaledVector(b, -t); return a.length() / (wide * (0.35 + 0.65 * t) + 0.3 + more);
  }

  // once a frame
  move(dt) {
    this.wait -= dt;
    if (this.wait <= 0) { if (this.live.length < MOST && this.release()) this.wait = EVERY[0] + (EVERY[1] - EVERY[0]) * this.rnd(); else this.wait = 0.25; }
    for (const me of this.all) {
      if (me.state === 'none') continue;
      const mine = this.held(me); me.haze = clamp(me.haze + (mine ? -dt : dt) / 0.5, 0, 1);      // in a hand it comes clear of the haze
      if (mine) { me.trip.move(dt); me.own = Math.min(1, me.own + dt / BRIGHT); me.fade = 0; continue; }
      me.age += dt; me.since += dt;
      if (me.state === 'leaving') this.leave(me, dt); else this.drift(me, dt);
    }
    this.send();
  }
  // out of its place: first it only trembles, and then it goes, along the way that is free of its neighbours
  leave(me, dt) {
    const g = me.group, go = soft((me.age - LOOSEN) / 2.2), shake = Math.min(1, me.age / LOOSEN) * (1 - go);
    me.v.copy(me.out).multiplyScalar(OUT * go);
    g.position.addScaledVector(me.v, dt / this.scale);
    const turn = c.copy(me.spin).multiplyScalar(soft((g.position.distanceTo(me.from) - 2) / 6)); this.turn(g, turn, dt);
    if (shake > 0) { const w = me.age * 21; this.turn(g, c.set(Math.cos(w), Math.cos(w * 1.31 + 1), Math.cos(w * 0.83 + 2)).multiplyScalar(0.42 * shake), dt); }
    this.keepOut(me, dt); me.own = soft(g.position.distanceTo(me.from) / CLEAR);
    if (g.position.distanceTo(me.from) < CLEAR) return;
    me.state = 'free'; me.since = 0; me.own = 1; me.turning.copy(me.spin); Object.assign(me.group.userData.interaction, { kind: 'molecule', grabbable: true });      // it has come off
  }
  drift(me, dt) {
    const g = me.group, s = this.scale, t = me.age * 0.23 + me.w * 1.7;
    at.copy(g.position).multiplyScalar(s); want.copy(me.goal).sub(at); let left = want.length(); if (left < 0.25 && me.past) { me.goal.copy(me.past); me.past = null; left = 1; } want.normalize();
    want.x += 0.34 * Math.sin(t * 1.7); want.y += 0.3 * Math.sin(t * 1.3 + 2); want.z += 0.22 * Math.sin(t + 4); want.normalize().multiplyScalar(me.speed * (1 + Math.max(0, me.age - LATE) / 30));
    // it keeps clear of his face, of the lines to the panels, of the surface, the floor and the others
    const push = (v3, far, limit, most) => { if (far < limit && v3.lengthSq() > 1e-9) want.addScaledVector(v3.normalize(), most * (1 - far / limit)); };
    c.copy(at).sub(this.eyes); const far = c.length(); c.y *= 0.3; push(c, far, HEAD, 0.34);      // rather aside than down
    for (const k of this.keep) { const far = this.near(k, g.position); push(a, far, 1, 0.22); }
    for (const o of this.all) if (o !== me && o.state !== 'none' && !this.held(o)) { c.copy(g.position).sub(o.group.position).multiplyScalar(s); push(c, c.length(), APART, 0.2); }
    push(c.set(0, 0, 1), Math.max(0, at.z - this.face()), WALL, 0.4); push(c.set(0, 1, 0), Math.max(0, at.y + this.low), LOW, 0.5);
    if (want.length() < LEAST) want.addScaledVector(c.set(Math.sin(t * 3 + me.w), 0.6, Math.cos(t * 3 + me.w)).normalize(), LEAST * 2);
    // it turns round in a bow, and does not come to a stop on the way
    if (me.v.dot(want) < 0) { c.set(me.v.z, 0.5 * (me.w % 3 - 1) * me.v.length(), -me.v.x); if (c.lengthSq() > 1e-10) want.addScaledVector(c.normalize(), (me.w & 1 ? 1 : -1) * Math.max(0.05, want.length())); }
    // softly into the new way. What the hand gave it is gone after about a second
    const k = 1 - Math.exp(-dt / (me.let && me.since < 2 ? SLOW : SOFT)); me.v.lerp(want, k); me.turning.lerp(me.spin, k); const now = me.v.length(); if (now < SLOWEST && now > 1e-6) me.v.multiplyScalar(SLOWEST / now);
    g.position.addScaledVector(me.v, dt / s); this.turn(g, me.turning, dt); this.keepOut(me, dt);
    me.own = Math.min(1, me.own + dt / BRIGHT);
    if (me.let) { me.let.far = g.position.distanceTo(me.let.at) * s; if (me.let.far > this.log.drifted) this.log.drifted = me.let.far; }
    // at the end of its way it fades. One that he has just let go stays for a while, wherever it is
    const over = left < 0.25 || this.solid.rho(at.x, at.y) > RIM || at.z > this.eyes.z + 0.9;
    if (me.state === 'free' && over && (!me.let || me.since > AFTER) && !me.hands.size) { me.state = 'fading'; me.fade = 0; unregister(g); }
    if (me.state === 'fading') { me.fade += dt / FADE; if (me.fade >= 1) this.end(me); }
  }
  turn(g, w, dt) { const r = w.length() * dt; if (r > 1e-9) g.quaternion.premultiply(q.setFromAxisAngle(c.copy(w).normalize(), r)).normalize(); }
  // It slides past the molecules of the solid and does not go through them
  keepOut(me, dt) {
    const g = me.group, s = this.scale; if ((g.position.z * s - this.face()) > 0.75) return;
    for (let t = 0; t < this.count; t++) { const k = this.atoms[t]; c.set(k.x, k.y, k.z).applyQuaternion(g.quaternion).add(g.position); spots[3 * t] = c.x; spots[3 * t + 1] = c.y; spots[3 * t + 2] = c.z; }
    if (!this.solid.meets(spots, g.position, GAP, a, b)) return;
    g.position.add(a.multiplyScalar(ASIDE).clampLength(0, FASTEST[0] * dt / s)); this.turn(g, b.multiplyScalar(TURNS / Math.max(dt, 1e-4)).clampLength(0, FASTEST[1]), dt);
  }
  low = 1;                                                         // metres from the floor to the point he goes down to

  // ---- to the graphics chip: the place and the turn of each in the room, as they will be drawn in this frame
  send() {
    const { uPlace, uOwn, uFrame } = this.material.uniforms, big = this.frame.matrixWorld.getMaxScaleOnAxis();
    uFrame.value.copy(this.frame.matrixWorld).invert().premultiply(size.makeScale(big, big, big));
    for (const me of this.all) {
      const o = uOwn.value[me.w]; if (me.state === 'none') { o.w = -1; continue; }
      me.group.updateWorldMatrix(true, true); uPlace.value[me.w].copy(me.group.matrixWorld);
      o.set(soft(me.fade), me.haze, me.hands.size ? 0.3 : 0, me.own);
    }
  }
}
