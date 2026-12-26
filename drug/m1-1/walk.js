// Moving about: left stick walks, right stick turns in steps, right stick forward teleports.
import * as THREE from 'three';
import { pickBetween } from './interactive.js';
import { pulse } from './input.js';

const SPEED = 1.5, SNAP = Math.PI / 6, UP = new THREE.Vector3(0, 1, 0);
const DEAD = 0.18, THROW = 6.2, DT = 0.022, POINTS = 70;
const f = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), FORE = new THREE.Vector3(0, 0, 1);

export class Walker {
  // head: { position, yaw } in the world. radius: how far from the middle the visitor may stand
  constructor({ rig, input, head, scene, radius, on }) {
    Object.assign(this, { rig, input, head, radius, on: on || {} });
    this.latched = false; this.aiming = null; this.landing = null; this.walked = 0; this.turns = 0; this.jumps = 0;

    const piece = new THREE.CylinderGeometry(0.006, 0.006, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    this.arc = new THREE.InstancedMesh(piece, new THREE.MeshBasicMaterial({ toneMapped: false }), POINTS);
    this.arc.frustumCulled = false; this.arc.visible = false; this.arc.name = 'teleport arc';
    this.spot = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x18b38a, toneMapped: false }));
    this.spot.add(new THREE.Mesh(new THREE.CircleGeometry(0.05, 24).rotateX(-Math.PI / 2), this.spot.material));
    this.spot.visible = false; this.spot.name = 'teleport spot';
    scene.add(this.arc, this.spot);
  }

  update(dt) {
    const left = this.input.side('left'), right = this.input.side('right');
    if (left) this.walk(left.stick, dt);
    this.teleport(right);
    if (right && !this.aiming) this.turn(right.stick);
  }

  walk(stick, dt) {
    const size = Math.hypot(stick.x, stick.y);
    if (size < DEAD) return;
    const speed = SPEED * Math.min(1, (size - DEAD) / (0.95 - DEAD)) / size;
    f.set(0, 0, -1).applyAxisAngle(UP, this.head.yaw); s.set(1, 0, 0).applyAxisAngle(UP, this.head.yaw);
    v.copy(this.head.position).addScaledVector(f, -stick.y * speed * dt).addScaledVector(s, stick.x * speed * dt);
    this.walked += this.stand(v.x, v.z);
    this.on.walk?.(this.walked);
  }

  // put the head over a place on the floor; returns how far that was
  stand(x, z) {
    const r = Math.hypot(x, z);
    if (r > this.radius) { x *= this.radius / r; z *= this.radius / r; }
    const dx = x - this.head.position.x, dz = z - this.head.position.z;
    this.rig.position.x += dx; this.rig.position.z += dz;
    this.head.position.x = x; this.head.position.z = z;
    return Math.hypot(dx, dz);
  }

  turn(stick) {
    const x = Math.abs(stick.x);
    if (x < 0.35) this.latched = false;
    if (this.latched || x < 0.65 || x < Math.abs(stick.y)) return;
    this.latched = true;
    const angle = -Math.sign(stick.x) * SNAP, h = this.head.position;
    v.copy(this.rig.position).sub(h).applyAxisAngle(UP, angle).add(h);         // turn about the head, not about the room
    this.rig.position.x = v.x; this.rig.position.z = v.z; this.rig.rotation.y += angle; this.head.yaw += angle;
    this.on.turn?.(++this.turns);
  }

  teleport(right) {
    const x = right ? right.stick.x : 0, y = right ? -right.stick.y : 0;        // forward on the stick is negative
    if (!this.aiming) {
      if (!right || y < 0.6 || y < Math.abs(x)) return;
      this.aiming = right; right.jumping = true;
    }
    if (this.aiming !== right) this.stop();
    else if (Math.hypot(x, y) > 0.35) this.trace(right);
    else {
      const to = this.landing;
      this.stop();
      if (!to) return;
      this.stand(to.x, to.z);
      pulse(right, 0.5, 50);
      this.on.jump?.(++this.jumps);
    }
  }

  stop() { if (this.aiming) this.aiming.jumping = false; this.aiming = null; this.landing = null; this.arc.visible = this.spot.visible = false; }

  // The arc is a chain of short rays through the same picking as the laser. It lands where it first meets
  // something, and only a floor inside the ring is a place to stand.
  trace(right) {
    right.controller.updateWorldMatrix(true, false);
    const from = new THREE.Vector3().setFromMatrixPosition(right.controller.matrixWorld), to = new THREE.Vector3();
    v.set(0, 0, -1).transformDirection(right.controller.matrixWorld).multiplyScalar(THROW);
    let n = 0, hit = null;
    while (n < POINTS && !hit) {
      to.copy(from).addScaledVector(v, DT); v.y -= 9.81 * DT;
      hit = pickBetween(from, to, right.holding);
      const end = hit ? hit.point : to;
      q.setFromUnitVectors(FORE, f.subVectors(end, from).normalize());
      this.arc.setMatrixAt(n++, m.compose(from, q, s.set(1, 1, from.distanceTo(end))));
      from.copy(to);
    }
    const good = hit?.spec.kind === 'floor' && Math.hypot(hit.point.x, hit.point.z) <= this.radius;
    this.landing = good ? hit.point.clone() : null;
    this.arc.count = n; this.arc.instanceMatrix.needsUpdate = true;
    this.arc.material.color.set(good ? 0x18b38a : 0xd6483b);
    this.arc.visible = true;
    this.spot.visible = good;
    if (good) this.spot.position.set(hit.point.x, hit.point.y + 0.008, hit.point.z);
  }
}
