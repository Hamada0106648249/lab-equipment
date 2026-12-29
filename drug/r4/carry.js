// How a thing comes to the hand and how it goes home, for carazolol and for a lipid alike. As on the page of carazolol by
// hand: taken from afar it comes to a place in front of the hand, and sent home it flies there in a short arc.
import * as THREE from 'three';

const FAR = 0.34, spot = new THREE.Vector3();                     // metres; nearer than this it stays as it was gripped
const soft = t => t * t * (3 - 2 * t);

export class Carry {
  // hold: the place in front of the hand, in metres, in the hand's own frame
  constructor(object, hold) { this.object = object; this.hold = hold; this.pull = null; this.flight = null; this.came = false; this.from = new THREE.Vector3(); }

  taken(slot) {
    this.flight = null; this.came = false;
    const far = this.object.getWorldPosition(this.from).distanceTo(spot.setFromMatrixPosition(slot.controller.matrixWorld));
    this.pull = far > FAR ? { t: 0, slot, from: this.object.position.clone() } : null;
  }
  // to: { p, q } in the frame of its parent. arc: how far it leaves the straight way in the middle, in the same frame
  send(to, seconds, arc, done) { const o = this.object; this.pull = null; this.flight = { t: 0, seconds, arc, p: o.position.clone(), q: o.quaternion.clone(), to, done }; }

  move(dt) {
    const o = this.object, pull = this.pull, f = this.flight;
    if (pull) {
      if (pull.slot.holding !== o || o.parent !== pull.slot.controller) this.pull = null;
      else {
        pull.t = Math.min(1, pull.t + dt / 0.22);
        o.position.lerpVectors(pull.from, this.hold, soft(pull.t));
        if (pull.t === 1) { o.getWorldPosition(this.from); this.pull = null; this.came = true; }
      }
    }
    if (f) {
      f.t = Math.min(1, f.t + dt / f.seconds);
      o.position.lerpVectors(f.p, f.to.p, soft(f.t)).addScaledVector(f.arc, Math.sin(Math.PI * f.t));
      o.quaternion.slerpQuaternions(f.q, f.to.q, soft(f.t));
      if (f.t === 1) { o.position.copy(f.to.p); o.quaternion.copy(f.to.q); this.flight = null; f.done?.(); }      // exactly there, not nearly
    }
  }
}
