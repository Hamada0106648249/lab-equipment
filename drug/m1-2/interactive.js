// The one list, and the one way to hit anything in it.
//
// Every object that can be pointed at is in INTERACTIVE. The laser, the trigger, the grip and the
// teleport arc all ask the same question of it: what is the nearest thing along this ray?
// There are no special cases for panels, cubes or floors, and none may be added here.
import * as THREE from 'three';

export const INTERACTIVE = [];

// spec: { kind, name, grabbable, onHover(hit | null, slot), onReach(on, slot), onSelect(hit, slot), onGrab, onRelease }
export function register(object, spec) {
  object.userData.interaction = { kind: 'thing', name: object.name || 'unnamed', grabbable: false, ...spec };
  if (!INTERACTIVE.includes(object)) INTERACTIVE.push(object);
  return object;
}

export function unregister(object) {
  const i = INTERACTIVE.indexOf(object);
  if (i >= 0) INTERACTIVE.splice(i, 1);
}

// A ray hits a mesh; the interaction belongs to that mesh or to one of its parents.
export function ownerOf(node) {
  for (let o = node; o; o = o.parent) if (o.userData.interaction) return o;
  return null;
}

// three.js raycasts hidden objects too, so a hidden panel would still block the laser. It must not.
export function shown(node) {
  for (let o = node; o; o = o.parent) if (!o.visible) return false;
  return true;
}

const raycaster = new THREE.Raycaster();
const direction = new THREE.Vector3();

function nearest(ignore, far) {
  raycaster.near = 0;
  raycaster.far = far;
  for (const h of raycaster.intersectObjects(INTERACTIVE, true)) {      // sorted, nearest first
    if (!shown(h.object)) continue;
    const object = ownerOf(h.object);
    if (object === ignore) continue;
    return { object, spec: object.userData.interaction, mesh: h.object, point: h.point, distance: h.distance, uv: h.uv };
  }
  return null;
}

// The laser. `ignore` is only ever the object this same hand is already holding.
export function pickFromController(controller, ignore = null, far = 20) {
  controller.updateWorldMatrix(true, false);
  raycaster.setFromXRController(controller);
  return nearest(ignore, far);
}

// One straight piece of the teleport arc.
export function pickBetween(a, b, ignore = null) {
  direction.subVectors(b, a);
  const length = direction.length();
  if (length < 1e-6) return null;
  raycaster.set(a, direction.divideScalar(length));
  return nearest(ignore, length);
}
