// Gravity, the table, the floor, and the way home. The solver is cannon-es.
import * as THREE from 'three';
import { World, Body, Box, Plane, Vec3 } from 'cannon-es';

const STEP = 1 / 120, HOP = 0.75;
const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();

export class Physics {
  constructor({ reach }) {
    this.reach = reach;                                           // things that leave this radius come home
    this.items = []; this.solids = [];
    const w = this.world = new World({ gravity: new Vec3(0, -9.81, 0) });
    w.allowSleep = true;
    w.solver.iterations = 12;
    w.defaultContactMaterial.friction = 0.45;
    w.defaultContactMaterial.restitution = 0.25;
    const floor = new Body({ type: Body.STATIC, shape: new Plane() });
    floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    w.addBody(floor);
  }

  addSolid(centre, half) {
    this.solids.push({ centre, half });
    this.world.addBody(new Body({ type: Body.STATIC, position: new Vec3(...centre), shape: new Box(new Vec3(...half)) }));
  }

  // A hand can push a cube into the table or through the floor. Let go there, the cube starts from the nearest free place.
  clear(position, quaternion, half) {
    const e = new THREE.Matrix4().makeRotationFromQuaternion(quaternion).elements;
    const [x, y, z] = [0, 1, 2].map(i => half * (Math.abs(e[i]) + Math.abs(e[4 + i]) + Math.abs(e[8 + i])));
    for (const { centre: c, half: h } of this.solids) {
      if (Math.abs(position.x - c[0]) > h[0] + x * 0.9 || Math.abs(position.z - c[2]) > h[2] + z * 0.9) continue;
      const up = c[1] + h[1] - (position.y - y), down = position.y + y - (c[1] - h[1]);
      if (up <= 0 || down <= 0) continue;
      position.y += up <= down ? up + 0.002 : -(down + 0.002);
    }
    position.y = Math.max(position.y, y + 0.002);
  }

  // half: half the side of the cube at scale 1
  add(object, half, mass = 0.4) {
    const body = new Body({ mass, shape: new Box(new Vec3(half, half, half)), linearDamping: 0.02, angularDamping: 0.12, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.4 });
    const item = { object, body, half, size: 1, state: 'free', home: { p: object.position.clone(), q: object.quaternion.clone() }, fly: null, away: 0 };
    this.place(item, object.position, object.quaternion);
    this.world.addBody(body);
    this.items.push(item);
    return item;
  }

  of(object) { return this.items.find(i => i.object === object); }

  place(item, position, quaternion) {
    const b = item.body;
    b.position.set(position.x, position.y, position.z); b.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
    b.previousPosition.copy(b.position); b.interpolatedPosition.copy(b.position);
    b.previousQuaternion.copy(b.quaternion); b.interpolatedQuaternion.copy(b.quaternion);
    b.velocity.setZero(); b.angularVelocity.setZero(); b.aabbNeedsUpdate = true;
  }

  resize(item, size) {
    if (Math.abs(size - item.size) < 0.01) return;
    item.size = size;
    const h = item.half * size, b = item.body;
    b.removeShape(b.shapes[0]);
    b.addShape(new Box(new Vec3(h, h, h)));
  }

  kind(item, type) {
    item.body.type = type;
    item.body.updateMassProperties();
    item.body.wakeUp();
  }

  // in the hand: it follows the hand, and can push the others
  hold(object) {
    const i = this.of(object);
    i.state = 'held'; i.fly = null; i.away = 0;
    this.kind(i, Body.KINEMATIC);
  }

  drop(object, velocity, spin) {
    const i = this.of(object);
    object.getWorldPosition(p); object.getWorldQuaternion(q); object.getWorldScale(s);
    this.resize(i, s.x);
    this.clear(p, q, i.half * i.size);
    object.position.copy(p);
    i.state = 'free';
    this.kind(i, Body.DYNAMIC);
    this.place(i, p, q);
    i.body.velocity.set(velocity.x, velocity.y, velocity.z);
    i.body.angularVelocity.set(spin.x, spin.y, spin.z);
  }

  // a smooth hop back to where it started, at its own size
  sendHome(object, spin = 0) {
    const i = this.of(object);
    if (i.state === 'held') return false;
    i.state = 'home';
    this.kind(i, Body.KINEMATIC);
    i.body.velocity.setZero(); i.body.angularVelocity.setZero();
    i.fly = { t: 0, p: object.position.clone(), q: object.quaternion.clone(), s: object.scale.x, spin, lift: 0.16 + 0.12 * object.position.distanceTo(i.home.p) };
    return true;
  }

  step(dt) {
    for (const i of this.items) {
      const { object, body } = i;
      if (i.state === 'held') {
        object.getWorldPosition(p); object.getWorldQuaternion(q); object.getWorldScale(s);
        this.resize(i, s.x);
        if (dt > 0) body.velocity.set(...['x', 'y', 'z'].map(k => THREE.MathUtils.clamp((p[k] - body.position[k]) / dt, -4, 4)));
        body.position.set(p.x, p.y, p.z); body.quaternion.set(q.x, q.y, q.z, q.w); body.aabbNeedsUpdate = true;
      } else if (i.state === 'home') {
        const f = i.fly; f.t = Math.min(1, f.t + dt / HOP);
        const k = f.t * f.t * (3 - 2 * f.t);
        object.position.lerpVectors(f.p, i.home.p, k); object.position.y += f.lift * Math.sin(Math.PI * f.t);
        object.quaternion.slerpQuaternions(f.q, i.home.q, k);
        if (f.spin) object.quaternion.premultiply(q.setFromAxisAngle(p.set(0, 1, 0), f.spin * k));
        object.scale.setScalar(THREE.MathUtils.lerp(f.s, 1, k));
        body.position.set(object.position.x, object.position.y, object.position.z);
        if (f.t === 1) {
          object.position.copy(i.home.p); object.quaternion.copy(i.home.q); object.scale.setScalar(1);
          this.resize(i, 1); i.state = 'free'; i.fly = null; i.away = 0;
          this.kind(i, Body.DYNAMIC); this.place(i, i.home.p, i.home.q);
        }
      }
    }
    this.world.step(STEP, dt, 12);
    for (const i of this.items) {
      if (i.state !== 'free') continue;
      const { object, body } = i, v = body.velocity;
      const speed = v.length(); if (speed > 14) v.scale(14 / speed, v);
      object.position.copy(body.interpolatedPosition); object.quaternion.copy(body.interpolatedQuaternion);
      const out = Math.hypot(object.position.x, object.position.z) > this.reach || object.position.y < -0.5 || !Number.isFinite(object.position.x);
      i.away = out ? i.away + dt : 0;
      if (i.away > 0.25) {
        if (!Number.isFinite(object.position.x)) object.position.copy(i.home.p);
        this.sendHome(object);
      }
    }
  }
}
