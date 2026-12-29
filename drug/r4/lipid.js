// One lipid, out of the sheet and in the hand. Its frame at home is that of the sheet, in angstrom, so its place in the
// belt is exact: the same numbers the sheet is drawn from.
import * as THREE from 'three';
import { occlusion } from '../r2/mol.js';
import { domesMesh, domeMaterial, NEAR } from './domes.js';
import { COLOUR, turnOf } from './bilayer.js';

const MIDDLE = 11;                                                // angstrom above the midplane: the middle of a lipid, where the hand holds it

export function makeLipid(sheet) {
  const group = new THREE.Group(); group.name = 'lipid'; group.visible = false;
  const material = domeMaterial({ family: 'lipid' }), met = new WeakMap(), home = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  // one body for each shape. An atom has two lights: the one of its place in the sheet, and its own in the hand
  const bodies = sheet.kit.shapes.map(shape => {
    const A = shape.map(a => ({ ...a, z: a.z - MIDDLE }));
    const body = domesMesh(A, { material, detail: NEAR, ao: new Float32Array(A.length), aoOpen: occlusion(A, { cut: 8, floor: 0.45 }), radius: a => a.r, colour: a => COLOUR[a.part] });
    body.name = 'lipid body'; body.visible = false; body.renderOrder = -1;      // in the hand it is the nearest thing of all, so it is drawn first
    const test = body.raycast;
    body.raycast = (ray, found) => { const n = found.length; test.call(body, ray, found); if (found.length > n) met.set(found[n].point, found[n].atom); };
    group.add(body);
    return body;
  });
  const me = {
    group, home, from: null,                                      // from: the lipid of the sheet that is out now
    // the sheet's own lipid goes, and this one stands in its place, atom for atom
    leave(lipid) {
      const body = bodies[lipid.shape], light = sheet.lightOf(lipid.id), atom = body.geometry.getAttribute('iAtom');
      light.forEach((v, i) => atom.setY(i, v)); atom.needsUpdate = true;
      bodies.forEach(b => { b.visible = b === body; });
      home.p.set(lipid.x, lipid.y, lipid.leaf * MIDDLE); home.q.copy(turnOf(lipid));
      group.position.copy(home.p); group.quaternion.copy(home.q); group.scale.setScalar(1); group.visible = true; group.updateWorldMatrix(true, true);
      me.from = lipid; me.light(0); sheet.take(lipid);
    },
    arrive() { me.from = null; group.visible = false; sheet.take(null); },
    light(k) { material.uniforms.uOpen.value = k; },               // 0 in the sheet, 1 in the hand
    glow(k) { material.uniforms.uGlow.value = k; },
    part: hit => { const a = met.get(hit.point); return a ? (a.part === 'tail' ? 'tails' : a.part === 'link' ? 'bilayer' : 'head') : null; },
  };
  return me;
}
