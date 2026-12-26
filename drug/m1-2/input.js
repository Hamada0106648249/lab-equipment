// Controllers in, plain events out. Uses the documented three.js path: getController, getControllerGrip,
// and the connected / select / squeeze events. This file never knows what an object is.
import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import { pickFromController } from './interactive.js';

const NAMES = {
  left: ['trigger', 'grip', 'pad', 'stick', 'X', 'Y', 'rest'],
  right: ['trigger', 'grip', 'pad', 'stick', 'A', 'B', 'rest'],
};
const IDLE = new THREE.Color(0x3f7fd8), LIVE = new THREE.Color(0xff7a1a);
const LASER_REACH = 4;

export const buttonName = (side, i) => NAMES[side === 'left' ? 'left' : 'right'][i] || '#' + i;

export function pulse(slot, strength = 0.4, ms = 40) {
  try {
    const motor = slot?.source?.gamepad?.hapticActuators?.[0];
    motor?.pulse?.(strength, ms)?.catch?.(() => {});
  } catch { /* a controller without a motor is not an error */ }
}

// One analogue button, trigger or grip. The browser's own start and end events drive it. Developers have
// reported Quest Browser versions where those events stop arriving, so the gamepad is read as well: a pull that
// is plainly there and brought no event counts all the same, and after two of those the gamepad takes over.
const LATE = 60;                                                  // ms; an event that is coming has come by then

class Press {
  constructor(down, up) { this.onDown = down; this.onUp = up; this.reset(); this.from = 'events'; this.missed = 0; }
  reset() { this.down = false; this.value = 0; this.since = 0; }
  event(on) { if (this.from === 'events') this.set(on); }
  set(on) {
    this.since = 0;
    if (on === this.down) return;
    this.down = on;
    if (on) this.onDown(); else this.onUp();
  }
  miss(on) { if (++this.missed >= 2) this.from = 'gamepad'; this.set(on); }
  poll(button, now) {
    const v = this.value = button ? +button.value || 0 : 0;
    if (this.from === 'gamepad') { if (v > 0.6) this.set(true); else if (v < 0.35) this.set(false); return; }
    const pulled = v > 0.9 && !this.down, loose = v < 0.05 && this.down;
    if (pulled || loose) {
      if (!this.since) this.since = now;
      else if (now - this.since > LATE) this.miss(pulled);
    } else if (this.since && !this.down && v < 0.35) { this.miss(true); this.set(false); }    // pulled and let go, and nothing came
    else if (this.down || v < 0.35) this.since = 0;
  }
}

export class Input {
  // on: { trigger(slot, hit), triggerEnd(slot), grip(slot), gripEnd(slot), button(name, slot), lost(slot) }
  constructor({ renderer, rig, scene, profiles, on }) {
    this.xr = renderer.xr; this.on = on;
    this.repairs = 0; this.oddSince = 0; this.emptySince = 0; this.quiet = false; this.listed = [];

    const models = new XRControllerModelFactory().setPath(profiles);
    const hands = new XRHandModelFactory().setPath(profiles + '/generic-hand/');
    this.slots = [0, 1].map(i => this.makeSlot(i, rig, scene, models, hands));
  }

  makeSlot(index, rig, scene, models, hands) {
    const controller = this.xr.getController(index), grip = this.xr.getControllerGrip(index), hand = this.xr.getHand(index);
    const slot = {
      index, controller, grip, hand, source: null, side: 'none', isHand: false,
      stick: { x: 0, y: 0 }, was: [], hit: null, hover: null,
      holding: null, reach: null,                                 // the object in the hand; the object the grip would take
      jumping: false,                                             // this hand is choosing a place to stand
    };
    slot.trigger = new Press(() => this.pullTrigger(slot), () => this.on.triggerEnd?.(slot));
    slot.squeeze = new Press(() => this.on.grip?.(slot), () => this.on.gripEnd?.(slot));

    // what the user sees in his hand: the real controller model, or a plain stand-in until it has loaded
    slot.model = models.createControllerModel(grip);
    slot.standIn = standIn();
    grip.add(slot.model, slot.standIn);
    hand.add(hands.createHandModel(hand, 'mesh'));

    // the laser is a child of the controller, so it can never lag behind it
    const beam = new THREE.CylinderGeometry(0.0013, 0.0013, 1, 8, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
    slot.laser = new THREE.Mesh(beam, new THREE.MeshBasicMaterial({ color: IDLE, toneMapped: false }));
    slot.laser.name = 'laser ' + index;
    controller.add(slot.laser);
    slot.cursor = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: LIVE, toneMapped: false }));
    slot.cursor.visible = false;
    scene.add(slot.cursor);
    rig.add(controller, grip, hand);

    controller.addEventListener('connected', e => this.connected(slot, e.data));
    controller.addEventListener('disconnected', () => this.disconnected(slot));
    controller.addEventListener('selectstart', () => slot.trigger.event(true));
    controller.addEventListener('selectend', () => slot.trigger.event(false));
    controller.addEventListener('squeezestart', () => slot.squeeze.event(true));
    controller.addEventListener('squeezeend', () => slot.squeeze.event(false));
    return slot;
  }

  connected(slot, source) {
    if (!source) return;
    if (slot.source && slot.source !== source) this.disconnected(slot);
    slot.source = source;
    slot.isHand = !!source.hand || (source.profiles || []).some(p => p.includes('hand'));
    slot.side = source.handedness;
    slot.trigger.reset(); slot.squeeze.reset();
    slot.was = Array.from(source.gamepad?.buttons || [], b => !!b?.pressed);    // a button already down is not a new press
  }

  disconnected(slot) {
    if (!slot.source) return;
    this.point(slot, null);
    this.on.lost?.(slot);
    slot.cursor.visible = false;
    slot.source = null; slot.side = 'none'; slot.isHand = false; slot.was = [];
    slot.stick.x = slot.stick.y = 0; slot.trigger.reset(); slot.squeeze.reset();
  }

  side(name) { return this.slots.find(s => s.source && !s.isHand && s.side === name) || null; }
  get tracked() { return this.slots.filter(s => s.source && s.controller.visible); }

  // what this controller points at, now
  look(slot) {
    if (!slot.source || !slot.controller.visible || slot.holding || slot.jumping) return null;
    return pickFromController(slot.controller);
  }

  pullTrigger(slot) {
    const hit = this.look(slot);
    this.point(slot, hit);
    if (hit) hit.spec.onSelect?.(hit, slot);
    this.on.trigger?.(slot, hit);
  }

  // sticks and buttons, once per frame, before anything moves
  read(session, now) {
    this.watch(session, now);
    const live = session.visibilityState === 'visible';
    for (const s of this.slots) {
      const pad = s.source?.gamepad;
      if (!pad || !live) { s.stick.x = s.stick.y = 0; continue; }
      const a = pad.axes, two = a.length >= 4 ? 2 : 0;             // xr-standard keeps the thumbstick on axes 2 and 3
      s.stick.x = +a[two] || 0; s.stick.y = +a[two + 1] || 0;
      s.trigger.poll(pad.buttons[0], now);
      if (s.isHand) continue;                                      // a bare hand has a pinch and nothing else
      s.squeeze.poll(pad.buttons[1], now);
      for (let i = 3; i < pad.buttons.length; i++) {
        const on = !!pad.buttons[i]?.pressed;
        if (on && !s.was[i]) this.on.button?.(buttonName(s.side, i), s);
        s.was[i] = on;
      }
    }
  }

  // hover and laser, once per frame, after everything has moved
  aim(head) {
    for (const s of this.slots) {
      const hit = this.look(s);
      this.point(s, hit);
      const useful = !!hit && !!(hit.spec.onSelect || hit.spec.grabbable);
      s.laser.visible = !s.holding && !s.jumping;
      s.laser.scale.z = hit ? hit.distance : LASER_REACH;
      s.laser.material.color.copy(useful ? LIVE : IDLE);
      s.cursor.visible = !!hit;
      if (hit) {
        s.cursor.position.copy(hit.point);
        s.cursor.scale.setScalar(Math.max(0.004, 0.006 * head.distanceTo(hit.point)));
        s.cursor.material.color.copy(useful ? LIVE : IDLE);
      }
      s.standIn.visible = s.model.children.length === 0;
    }
  }

  point(slot, hit) {
    const now = hit?.object || null;
    if (slot.hover && slot.hover !== now) slot.hover.userData.interaction.onHover?.(null, slot);
    slot.hover = now; slot.hit = hit;
    if (now) hit.spec.onHover?.(hit, slot);
  }

  // The session's own list is the truth. If it names a controller that was never announced to three.js
  // (the "controllers never connect" fault), announce it. If it names nothing at all, say so.
  watch(session, now) {
    const listed = this.listed = Array.from(session.inputSources || []);
    const best = {};
    for (const s of listed) {
      if (s.targetRayMode !== 'tracked-pointer') continue;
      if (!best[s.handedness] || (best[s.handedness].hand && !s.hand)) best[s.handedness] = s;    // a held controller beats a bare hand
    }
    const wanted = Object.values(best).slice(0, 2), bound = this.slots.map(s => s.source).filter(Boolean);
    const added = wanted.filter(s => !bound.includes(s)), removed = bound.filter(s => !wanted.includes(s));
    if (!added.length && !removed.length) this.oddSince = 0;
    else if (!this.oddSince) this.oddSince = now;
    else if (now - this.oddSince > 400) {
      this.oddSince = 0; this.repairs++;
      const e = new Event('inputsourceschange');
      e.added = added; e.removed = removed; e.session = session;
      session.dispatchEvent(e);
    }
    if (listed.length) this.emptySince = 0; else if (!this.emptySince) this.emptySince = now;
    this.quiet = !!this.emptySince && now - this.emptySince > 2500;
  }

  // a new session starts from nothing
  restart() { this.oddSince = this.emptySince = 0; this.quiet = false; this.listed = []; }
}

function standIn() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.6 });
  g.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.075, 4, 12).rotateX(Math.PI / 2), m));
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 20), m);
  ring.position.set(0, 0.012, -0.045); g.add(ring);
  return g;
}
