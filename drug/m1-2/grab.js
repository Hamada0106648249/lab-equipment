// Grabbing, once, for every object in the world.
//
// What the grip takes, in this order: the object the controller is touching, the object the laser is on,
// the nearest object within 15 cm. Whatever it would take is outlined before the grip is pressed.
import * as THREE from 'three';
import { INTERACTIVE, shown } from './interactive.js';
import { pulse } from './input.js';

const TOUCH = 0.03, NEAR = 0.15, FASTEST = 12;
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), mid = new THREE.Vector3();
const q = new THREE.Quaternion(), r = new THREE.Quaternion(), m = new THREE.Matrix4(), box = new THREE.Box3();

export class Grabber {
  constructor({ input, rig, world, on }) {
    this.input = input; this.rig = rig; this.world = world; this.on = on || {};
    this.held = new Map();                                        // object -> { hands, home, two }
    this.past = new Map(input.slots.map(s => [s, []]));           // the last few poses of each controller, in the rig's own space
  }

  // metres from the controller to the surface of an object, 0 if inside it
  distance(slot, object) {
    const spec = object.userData.interaction;
    if (!spec.box) spec.box = localBox(object);
    object.updateWorldMatrix(true, false);
    m.copy(object.matrixWorld).invert();
    const size = object.matrixWorld.getMaxScaleOnAxis();
    let best = Infinity;
    for (const part of [slot.controller, slot.grip]) {
      if (!part.visible) continue;
      a.setFromMatrixPosition(part.matrixWorld).applyMatrix4(m);
      best = Math.min(best, spec.box.distanceToPoint(a) * size);
    }
    return best;
  }

  candidate(slot) {
    let touching = null, near = null, dt = TOUCH, dn = NEAR;
    for (const o of INTERACTIVE) {
      if (!o.userData.interaction.grabbable || !shown(o)) continue;
      const d = this.distance(slot, o);
      if (d <= dt) { dt = d; touching = o; }
      if (d <= dn) { dn = d; near = o; }
    }
    return touching || (slot.hit?.spec.grabbable ? slot.hit.object : near);
  }

  start(slot) {
    if (slot.holding || !slot.source) return;
    slot.hit = this.input.look(slot);
    const object = this.candidate(slot);
    if (!object) return;
    const rec = this.held.get(object);
    if (!rec) {
      this.reach(slot, null);
      this.held.set(object, { hands: [slot], home: object.parent, two: null });
      slot.holding = object;
      slot.controller.attach(object);                             // keeps the world transform, so nothing jumps
      object.userData.interaction.onGrab?.(slot);
      this.on.grab?.(object, slot);
    } else if (rec.hands.length === 1) {
      this.reach(slot, null);
      rec.hands.push(slot);
      slot.holding = object;
      this.world.attach(object);
      rec.two = this.span(rec.hands, { from: object.scale.x, wide: 0 });
      rec.two.wide = rec.two.d;
    } else return;
    this.input.point(slot, null);
    pulse(slot);
  }

  end(slot) {
    const object = slot.holding;
    if (!object) return;
    const rec = this.held.get(object);
    slot.holding = null;
    rec.hands = rec.hands.filter(h => h !== slot);
    pulse(slot);
    if (rec.hands.length) {                                       // the other hand keeps it
      rec.two = null;
      rec.hands[0].controller.attach(object);
      return;
    }
    this.held.delete(object);
    const { velocity, spin } = this.throwOf(slot, object);
    rec.home.attach(object);
    object.userData.interaction.onRelease?.({ slot, velocity, spin });
    this.on.release?.(object, slot, velocity.length());
  }

  update(now) {
    for (const s of this.input.slots) {
      const past = this.past.get(s);
      if (!s.source || !s.controller.visible) past.length = 0;
      else {
        past.push({ t: now, p: s.controller.position.clone(), q: s.controller.quaternion.clone() });
        if (past.length > 4) past.shift();                        // four poses are three frames of motion
      }
      this.reach(s, s.source && s.controller.visible && !s.holding ? this.candidate(s) : null);
    }
    for (const [object, rec] of this.held) if (rec.two) this.stretch(object, rec);
  }

  // tell an object that the grip would take it, so that it can show it
  reach(slot, object) {
    if (slot.reach === object) return;
    slot.reach?.userData.interaction.onReach?.(false, slot);
    slot.reach = object;
    object?.userData.interaction.onReach?.(true, slot);
  }

  // The object's own velocity at the moment of release: the controller's motion over the last three frames,
  // plus what its rotation adds at the object's distance from the hand.
  throwOf(slot, object) {
    const past = this.past.get(slot), velocity = new THREE.Vector3(), spin = new THREE.Vector3();
    const first = past[0], last = past[past.length - 1], dt = first ? (last.t - first.t) / 1000 : 0;
    if (dt < 0.005 || dt > 0.4) return { velocity, spin };
    velocity.subVectors(last.p, first.p).divideScalar(dt);
    q.copy(last.q).multiply(r.copy(first.q).invert()).normalize();
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    const s = Math.sqrt(Math.max(0, 1 - q.w * q.w));
    if (s > 1e-5) spin.set(q.x, q.y, q.z).multiplyScalar(2 * Math.acos(Math.min(1, q.w)) / s / dt);
    this.rig.getWorldQuaternion(r);
    velocity.applyQuaternion(r); spin.applyQuaternion(r);
    object.getWorldPosition(b).sub(a.setFromMatrixPosition(slot.controller.matrixWorld));
    velocity.add(c.crossVectors(spin, b)).clampLength(0, FASTEST);
    spin.clampLength(0, 25);
    return { velocity, spin };
  }

  // ---- two hands
  span([h0, h1], out) {
    out.a = (out.a || new THREE.Vector3()).setFromMatrixPosition(h0.controller.matrixWorld);
    out.b = (out.b || new THREE.Vector3()).setFromMatrixPosition(h1.controller.matrixWorld);
    out.mid = (out.mid || new THREE.Vector3()).addVectors(out.a, out.b).multiplyScalar(0.5);
    out.dir = (out.dir || new THREE.Vector3()).subVectors(out.b, out.a);
    out.d = Math.max(0.02, out.dir.length()); out.dir.normalize();
    out.qa = h0.controller.getWorldQuaternion(out.qa || new THREE.Quaternion());
    out.qb = h1.controller.getWorldQuaternion(out.qb || new THREE.Quaternion());
    return out;
  }

  // Size follows the distance between the hands. Rotation follows the line between them, and the roll of both wrists.
  stretch(object, rec) {
    const t = rec.two, dir = c.copy(t.dir), qa = q.copy(t.qa), qb = r.copy(t.qb);
    mid.copy(t.mid);
    this.span(rec.hands, t);
    const roll = (twist(qa, t.qa, t.dir) + twist(qb, t.qb, t.dir)) / 2;
    const turn = q.setFromUnitVectors(dir, t.dir).premultiply(r.setFromAxisAngle(t.dir, roll));
    object.position.sub(mid).applyQuaternion(turn).add(t.mid);
    object.quaternion.premultiply(turn).normalize();
    const spec = object.userData.interaction;
    object.scale.setScalar(THREE.MathUtils.clamp(t.from * t.d / t.wide, spec.minScale || 0.3, spec.maxScale || 4));
    this.on.stretch?.(object, object.scale.x / t.from);
  }
}

// how far `to` has rolled from `from` about an axis, in radians
const d1 = new THREE.Quaternion(), d2 = new THREE.Quaternion();
function twist(from, to, axis) {
  d1.copy(to).multiply(d2.copy(from).invert());
  const angle = 2 * Math.atan2(d1.x * axis.x + d1.y * axis.y + d1.z * axis.z, d1.w);
  return angle > Math.PI ? angle - 2 * Math.PI : angle < -Math.PI ? angle + 2 * Math.PI : angle;
}

function localBox(object) {
  const out = new THREE.Box3(), inverse = new THREE.Matrix4();
  object.updateWorldMatrix(true, true);
  inverse.copy(object.matrixWorld).invert();
  object.traverse(n => {
    if (!n.isMesh || n.userData.decoration) return;
    if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
    out.union(box.copy(n.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inverse, n.matrixWorld)));
  });
  return out;
}
