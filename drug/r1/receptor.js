// The human beta1 adrenergic receptor, PDB 7BVQ, drawn the way the station draws it when you arrive: every atom as
// deposited, space filling, grey, 3 cm to the angstrom. This is the only thing on the page that comes from Milestone 2.
import * as THREE from 'three';
import { parsePDB, occlusion, atomsMesh, grid } from './mol.js';

export const SCALE = 0.030;                                       // metres per angstrom, as in the station
const GREY = 0x95a1ab, CLEAR = 0.05;                              // CLEAR: the gap between the lowest atom and the floor

export async function loadReceptor({ data, x = 0, z = -2.6 }) {
  const get = async (file, as) => {
    const r = await fetch(`${data}/${file}`);
    if (!r.ok) throw new Error(`${file} did not arrive (${r.status})`);
    return r[as]();
  };
  const [pdb, meta] = await Promise.all([get('b1ar.pdb', 'text'), get('pocket.json', 'json')]);
  const atoms = parsePDB(pdb).filter(a => !a.het);
  for (const a of atoms) a.resi -= meta.offset;                   // the file counts from 1054; people read 54

  const mesh = atomsMesh(atoms, { ao: occlusion(atoms), family: 'protein', colour: () => GREY });
  mesh.name = 'receptor';
  const model = new THREE.Group(); model.name = 'receptor model';
  model.add(mesh);
  model.scale.setScalar(SCALE);
  model.rotation.x = -Math.PI / 2;                                // the file's z axis is the membrane normal: it stands upright
  const box = mesh.geometry.boundingBox;
  model.position.set(x, CLEAR - box.min.z * SCALE, z);

  // the residue under a point on the surface, as a student reads it: Asp138
  const near = grid(atoms, 6), p = new THREE.Vector3();
  const nameAt = point => {
    p.copy(point); model.worldToLocal(p);
    let best = null, least = 9;
    for (const i of near.near(p.x, p.y, p.z, 6)) {
      const a = atoms[i], d = Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z);
      if (d < least) { least = d; best = a; }
    }
    return best ? best.resn[0] + best.resn.slice(1).toLowerCase() + best.resi : null;
  };

  // metres from a head to the side of the receptor, along the floor; 0 when standing in it
  const half = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) * SCALE / 2;
  const gap = head => Math.max(0, Math.hypot(head.x - x, head.z - z) - half);
  return { model, mesh, atoms, nameAt, gap };
}
