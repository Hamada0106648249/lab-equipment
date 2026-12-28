// A small round stand, so that carazolol has somewhere to wait. It takes the place of the table and the three cubes.
import * as THREE from 'three';

export const STAND = { x: 0.64, z: -0.60, top: 0.90, radius: 0.2 };   // below the check panel, in view when he reads it

export function makeStand() {
  const g = new THREE.Group(); g.name = 'stand';
  const wood = new THREE.MeshStandardMaterial({ color: 0xe9dcc6, roughness: 0.65 }), metal = new THREE.MeshStandardMaterial({ color: 0x5b6b74, roughness: 0.5 });
  const part = (geometry, material, y) => { const m = new THREE.Mesh(geometry, material); m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); };
  part(new THREE.CylinderGeometry(STAND.radius, STAND.radius, 0.03, 48), wood, STAND.top - 0.015);
  part(new THREE.CylinderGeometry(0.022, 0.022, STAND.top - 0.05, 20), metal, STAND.top / 2 - 0.005);
  part(new THREE.CylinderGeometry(0.15, 0.16, 0.02, 40), metal, 0.01);
  g.position.set(STAND.x, 0, STAND.z);
  return g;
}
