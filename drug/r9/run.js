// One run: adrenaline comes, and either it binds, the receptor changes its shape and the signal runs, or its place is taken and
// nothing of that happens. Which of the two it is, is not written anywhere beforehand. Adrenaline goes its way, and at every
// step it asks whether an atom of another molecule is where it is about to go.
//
//   rest      adrenaline waits outside the cell, the receptor is inactive, the heart beats at its rest
//   coming    on its way in
//   bound     in the pocket, at its docked pose. A moment to see it
//   changing  the receptor changes its shape
//   signal    the signal runs under the membrane, and then  done  the heart beats faster and stronger
//   turned    the place is taken. It has touched what is there, and  leaving  goes back
//   easing    adrenaline has left the pocket: the receptor and everything after it go back to rest
import * as THREE from 'three';
import { Way } from './adrenaline.js';

export const CHANGE = 5, BACK = 3;                                // seconds: the change of shape, and the way back
const COME = 3.6, HOLD = 0.9, GO = 2.6, TRY = 2.0;                // seconds: its way in; in the pocket before anything else happens; its way home; before the taken place
const TOUCH = 3.3, BEFORE = 14;                                   // angstrom: nearer than this to an atom of another molecule there is no room; how far before the pocket it turns in
const NEAR = 7;                                                   // angstrom: let go by his hand this near to its place, it goes in from there
const soft = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, clamp = THREE.MathUtils.clamp;
const next = new THREE.Vector3(), turned = new THREE.Quaternion(), STRAIGHT = new THREE.Quaternion();

export class Run {
  // inward: the direction from the pocket to him, out of which it comes in. others: the molecules that may be in its place
  // on: { start, bound, changed, signal, done, taken(blocker), rest, state }
  constructor({ adrenaline, receptor, shape, cascade, others, inward, on = {} }) {
    Object.assign(this, { adrenaline, receptor, shape, cascade, others, inward, on });
    this.before = adrenaline.pose.p.clone().addScaledVector(inward, BEFORE);
    this.home = new Way(adrenaline.home.p, this.before, adrenaline.pose.p);
    this.state = 'rest'; this.t = 0; this.x = 0; this.want = 0; this.low = 0; this.s = 0; this.again = false; this.closing = 0;      // x: how far the change of shape has gone in time, 0 to 1
    this.blocker = null; this.log = { runs: 0, bound: 0, blocked: 0, changed: 0, signals: 0 };
  }
  set(state) { this.state = state; this.t = 0; this.on.state?.(state); }
  get inside() { return ['coming', 'bound', 'changing', 'signal', 'done', 'turned'].includes(this.state); }      // it is in the pocket, or on its way there
  get bound() { return ['bound', 'changing', 'signal', 'done'].includes(this.state); }
  get moving() { return this.x > 0 && this.x < 1; }               // the atoms of the receptor are on their way, there or back
  // a run is on its way, or something is still going back. Let go by his hand somewhere in the room, it can be called in from there
  get busy() { return ['coming', 'bound', 'changing', 'turned', 'easing'].includes(this.state) || (this.state === 'leaving' && !!this.back) || this.again; }

  // the button. After a run it is played again from the start: everything goes back to rest first
  start() {
    if (this.busy) return false;
    this.closing = 0;
    if (this.state !== 'rest' && this.state !== 'leaving') { this.again = true; this.leave(); return true; }
    this.come(); return true;
  }
  come() {
    const { adrenaline: a, receptor } = this;
    this.again = false; this.blocker = null; this.back = this.loose = null; this.log.runs++; a.trip.flight = a.trip.pull = null; a.out = true;
    if (receptor.opened === 0) this.low = 1;                      // the front under the pocket never leaves: this is the part that there is to see
    receptor.open(true);
    // from outside it turns in at its own distance. Let go by his hand near the pocket, it goes in from where it is
    const level = clamp(next.subVectors(a.group.position, a.pose.p).dot(this.inward), 1.5, BEFORE);
    this.way = new Way(a.group.position, a.pose.p.clone().addScaledVector(this.inward, level), a.pose.p); this.long = Math.max(1.3, COME * Math.min(1, this.way.length / this.home.length)); this.from = { q: a.group.quaternion.clone(), form: a.form }; this.s = 0;
    this.set('coming'); this.on.start?.();
  }
  // let go by his hand. Near its place, and with the pocket open, it goes in. Otherwise it goes home
  released() {
    const a = this.adrenaline;
    if (this.state === 'rest' && this.receptor.isOpen && a.group.position.distanceTo(a.pose.p) < NEAR) return this.come();
    this.fly(); if (this.state === 'rest') this.set('leaving');
  }
  // he has taken it, out of the pocket or from anywhere: whatever it had started ends
  taken() { this.again = false; if (this.state !== 'rest') this.relax(); }
  leave() { this.fly(); this.relax(); }
  relax() { this.want = 0; this.cascade.stop(); this.set('easing'); }
  // home: out of the pocket the way it came in, and then over the membrane
  fly() {
    const a = this.adrenaline, d = a.group.position.distanceTo(a.pose.p), onWay = this.inside && d <= this.home.straight + 1e-6;
    this.back = onWay ? { from: this.home.length - d, form: a.form, q: a.group.quaternion.clone(), t: 0 } : null;
    if (onWay) this.back.off = this.home.at(this.back.from, new THREE.Vector3()).negate().add(a.group.position);      // a little beside that way, if his hand had brought it there
    if (!onWay) { a.trip.send(a.home, 1.3, new THREE.Vector3(0, 0, 3), () => {}); this.loose = { form: a.form, t: 0 }; }
  }
  // the control that puts everything back. The drugs are brought home by the page
  reset() { this.again = false; this.closing = 1.1; if (this.state !== 'rest') this.leave(); }
  // at once, while nobody sees it: a visit begins or ends
  still() {
    const a = this.adrenaline;
    a.trip.flight = a.trip.pull = null; a.group.position.copy(a.home.p); a.group.quaternion.copy(a.home.q); a.bend(0); a.out = false; this.back = this.loose = null;
    this.again = false; this.closing = 0; this.x = this.want = this.low = 0; this.cascade.still(); this.show(); this.set('rest');
  }
  show() { this.shape.t = soft(this.x); this.shape.mark(clamp(this.x * 6, 0, 1)); this.shape.lower(soft(this.low)); }

  // is there room for it at this place? Against every atom of the other molecules, where they are now
  room(at, turn) {
    const mine = this.adrenaline.placed(at, turn);
    for (const other of this.others()) {
      const its = other.locate();
      for (let i = 0; i < mine.length; i += 3) for (let j = 0; j < its.length; j += 3) {
        const x = mine[i] - its[j], y = mine[i + 1] - its[j + 1], z = mine[i + 2] - its[j + 2];
        if (x * x + y * y + z * z < TOUCH * TOUCH) return other;
      }
    }
    return null;
  }

  update(dt) {
    const a = this.adrenaline, { group } = a, { receptor, cascade } = this; this.t += dt;
    if (this.state === 'coming') {
      const u = this.t / this.long, s = this.way.length * soft(u), k = s / this.way.length;
      a.bend(this.from.form + (1 - this.from.form) * soft((k - 0.25) / 0.35)); this.way.at(s, next); turned.slerpQuaternions(this.from.q, STRAIGHT, soft(k / 0.6));
      if (k > 0.999) turned.identity();
      const other = this.room(next, turned);
      if (other) { this.blocker = other; this.stopped = this.s; this.log.blocked++; this.set('turned'); this.on.taken?.(other); }
      else {
        this.s = s; group.position.copy(next); group.quaternion.copy(turned);
        if (u >= 1) { group.position.copy(a.pose.p); group.quaternion.identity(); a.bend(1); this.log.bound++; this.set('bound'); this.on.bound?.(); }
      }
    } else if (this.state === 'bound') { if (this.t >= HOLD) { this.want = 1; this.set('changing'); } }
    else if (this.state === 'changing') { if (this.x === 1) { this.log.changed++; this.on.changed?.(); cascade.play(); this.set('signal'); this.on.signal?.(); } }
    else if (this.state === 'signal') { if (cascade.done) { this.log.signals++; this.set('done'); this.on.done?.(); } }
    else if (this.state === 'turned') {                           // it knocks twice, softly, and there is no room
      const back = 2.2 * Math.abs(Math.sin(Math.min(1, this.t / TRY) * 2 * Math.PI));
      this.way.at(this.stopped - back, group.position);
      if (this.t >= TRY) { this.fly(); this.set('leaving'); }
    } else if (this.state === 'leaving' || this.state === 'easing') {
      const home = !a.out || !!a.holder; if (home && this.x === 0 && !cascade.playing && cascade.T === 0) { this.set('rest'); this.on.rest?.(); if (this.again) this.come(); }
    }

    // its own way home, out of the pocket first
    if (this.back && !a.holder) {
      const b = this.back; b.t += dt; const u = Math.min(1, b.t / GO), s = b.from * (1 - soft(u)), k = s / this.home.length;
      this.home.at(s, group.position).addScaledVector(b.off, 1 - soft(u * 3)); group.quaternion.slerpQuaternions(b.q, a.home.q, soft((0.62 - k) / 0.5)); a.bend(b.form * soft(k / 0.55));
      if (u === 1) { this.back = null; group.position.copy(a.home.p); group.quaternion.copy(a.home.q); a.bend(0); a.out = false; }
    } else if (this.back) this.back = null;
    if (this.loose) { const l = this.loose; l.t += dt; a.bend(l.form * (1 - soft(l.t / 0.8))); if (!a.trip.flight && !a.holder) { a.out = false; this.loose = null; } else if (a.holder) this.loose = null; }
    if (a.holder && a.form > 0 && !this.loose) a.bend(Math.max(0, a.form - dt / 0.6));      // in his hand it is free

    // the shape, and the part of the front that has to be there while it changes
    if (this.x !== this.want) this.x = this.want > this.x ? Math.min(1, this.x + dt / CHANGE) : Math.max(0, this.x - dt / BACK);
    if (this.state !== 'rest') { if (this.low < 1) this.low = Math.min(1, this.low + dt / 0.8); } else if (receptor.opened === 0) this.low = 0;
    if (this.closing > 0) { this.closing = Math.max(0, this.closing - dt); if (this.closing === 0) receptor.open(false); }
    this.show();
  }
}
