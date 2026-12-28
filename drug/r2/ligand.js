// Carazolol, to take in the hand, and the crystal pose it belongs to.
//
// Both are children of the receptor model, so their coordinates are angstrom in the frame of the deposited structure.
// The one in the hand is built around its own middle: put its group at `origin`, unturned, and it is the crystal pose.
import * as THREE from 'three';
import { atomsMesh, bondsMesh, el, centreOf } from './mol.js';

const CARBON = 0xf2a81d, GHOST = 0xf4f8fa, MATCH = [0.16, 0.86, 0.42];
export const GOOD = 2.0;                                          // angstrom; the usual limit for a pose that counts as reproduced

function stick(atoms, { colour, ball, bond, hit }) {
  const g = new THREE.Group();
  g.add(atomsMesh(atoms, { family: 'stick', scale: ball, colour, contact: 0, hit }), bondsMesh(atoms, { radius: bond, colour, family: 'stick' }));
  g.uniforms = g.children.map(m => m.material.uniforms);
  return g;
}

export function makeLigand(atoms) {
  const c = centreOf(atoms), local = atoms.map(a => ({ ...a, x: a.x - c.x, y: a.y - c.y, z: a.z - c.z }));
  const group = new THREE.Group(); group.name = 'carazolol';
  // to a ray the atoms are larger than they look, because sticks are hard to point at
  const body = stick(local, { colour: a => (a.e === 'C' ? CARBON : el(a.e)[1]), ball: 0.30, bond: 0.19, hit: 0.8 });
  group.add(body);
  // thinner than the one in the hand, so that a good pose covers it
  const ghost = stick(atoms, { colour: () => GHOST, ball: 0.17, bond: 0.10 });
  ghost.name = 'crystal pose'; ghost.visible = false;

  // how far the molecule in the hand is from the crystal pose, atom by atom, wherever it is held
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  const rmsd = model => {
    group.updateWorldMatrix(true, false); model.updateWorldMatrix(true, false);
    m.copy(model.matrixWorld).invert().multiply(group.matrixWorld);
    let s = 0;
    for (const a of local) { v.set(a.x, a.y, a.z).applyMatrix4(m); s += (v.x - a.x - c.x) ** 2 + (v.y - a.y - c.y) ** 2 + (v.z - a.z - c.z) ** 2; }
    return Math.sqrt(s / local.length);
  };
  const glow = k => { for (const u of body.uniforms) u.uGlow.value = k; };
  const match = on => { for (const u of ghost.uniforms) { u.uTint.value.set(...MATCH, on ? 1 : 0); u.uGlow.value = on ? 0.5 : 0.25; } };
  match(false);
  return { group, ghost, origin: c, rmsd, glow, match };
}
