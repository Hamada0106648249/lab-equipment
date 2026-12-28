// The human beta1 adrenergic receptor, PDB 7BVQ, as on the receptor test page, and now it opens.
//
// It opens like a cut fruit. Every atom whose centre lies in front of one upright plane leaves; the others stay whole.
// The plane passes just in front of the ligand's own middle. SIDE is the side it opens to, in degrees around the
// receptor's axis: of all sides, this one shows the whole ligand and keeps Asp138 and three quarters of the key residues.
import * as THREE from 'three';
import { parsePDB, occlusion, atomsMesh, grid } from './mol.js';

export const SCALE = 0.030;                                       // metres per angstrom, as in the station
const GREY = 0x95a1ab, LINING = 0xd8c89a, KEY = 0x2bb7b0;         // the station's own colours for the pocket
const CLEAR = 0.05, SIDE = 160, PLANE = 1.5, SECONDS = 1.6;       // metres; degrees; angstrom in front of the ligand's middle; seconds

export async function loadReceptor({ data, x = 0, z = -1.9 }) {
  const get = async (file, as) => {
    const r = await fetch(`${data}/${file}`);
    if (!r.ok) throw new Error(`${file} did not arrive (${r.status})`);
    return r[as]();
  };
  const [pdb, meta, cau] = await Promise.all([get('b1ar.pdb', 'text'), get('pocket.json', 'json'), get('carazolol.pdb', 'text')]);
  const atoms = parsePDB(pdb).filter(a => !a.het);
  for (const a of atoms) a.resi -= meta.offset;                   // the file counts from 1054; people read 54

  // ---- which atoms leave, and when: the ones beside the pocket first
  const side = THREE.MathUtils.degToRad(SIDE), fx = Math.cos(side), fy = Math.sin(side), [cx, cy, cz] = meta.pocket.centre;
  const leaves = Float32Array.from(atoms, a => {
    const dx = a.x - cx, dy = a.y - cy, front = dx * fx + dy * fy;
    return front <= PLANE ? -1 : Math.min(1, Math.hypot(dy * fx - dx * fy, a.z - cz) / 40);
  });
  // light reaches the inside once the front is gone, so the inside gets its own shading
  const ao = occlusion(atoms), aoOpen = Float32Array.from(ao), stay = [...atoms.keys()].filter(i => leaves[i] < 0);
  occlusion(stay.map(i => atoms[i]), { floor: 0.2 }).forEach((v, k) => { aoOpen[stay[k]] = v; });

  const mesh = atomsMesh(atoms, { ao, aoOpen, leaves, family: 'protein', colour: () => GREY });
  mesh.name = 'receptor';
  const model = new THREE.Group(); model.name = 'receptor model';
  model.add(mesh);
  model.scale.setScalar(SCALE);
  model.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 - side);       // upright, with the side that opens towards the visitor
  const box = mesh.geometry.boundingBox;
  model.position.set(x, CLEAR - box.min.z * SCALE, z);

  // ---- opening and closing
  const lining = new Map(meta.pocket.residues.map(r => [r.resi, r])), colours = mesh.geometry.getAttribute('iCol'), c = new THREE.Color();
  const paint = pocket => {
    atoms.forEach((a, i) => { c.set(!pocket || !lining.has(a.resi) ? GREY : meta.pocket.key.includes(a.resi) ? KEY : LINING); colours.setXYZ(i, c.r, c.g, c.b); });
    colours.needsUpdate = true;
  };
  const opening = mesh.material.uniforms.uOpen;
  let want = 0, t = 0;
  const open = on => { if (on && t === 0) paint(true); want = on ? 1 : 0; };
  const update = dt => {
    if (t === want) return;
    t = want > t ? Math.min(1, t + dt / SECONDS) : Math.max(0, t - dt / SECONDS);
    opening.value = t;
    if (t === 0) paint(false);
  };

  // ---- the residue under a point on the surface: the atom whose surface is nearest, not the one whose middle is
  const near = grid(atoms, 6), p = new THREE.Vector3(), radii = mesh.userData.radii;
  const residueAt = point => {
    p.copy(point); model.worldToLocal(p);
    let best = null, least = 9;
    for (const i of near.near(p.x, p.y, p.z, 6)) {
      if (t > 0.5 && leaves[i] >= 0) continue;
      const a = atoms[i], d = Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - radii[i];
      if (d < least) { least = d; best = a; }
    }
    return best && { name: best.resn[0] + best.resn.slice(1).toLowerCase() + best.resi, resi: best.resi, lining: lining.get(best.resi) || null };
  };

  // metres from a head to the side of the receptor, along the floor; 0 when standing in it
  const half = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) * SCALE / 2;
  const gap = head => Math.max(0, Math.hypot(head.x - x, head.z - z) - half);
  // is this place in the room inside the receptor, as it stands now, or nearer to it than `margin` metres?
  const wide = Math.max(...atoms.map(a => Math.hypot(a.x, a.y))) * SCALE, front = z + (cx * fx + cy * fy + PLANE) * SCALE;
  const holds = (at, margin) => Math.hypot(at.x - x, at.z - z) < wide + margin && (want === 0 || at.z < front + margin);
  return { model, mesh, atoms, meta, holds, leaves, open, update, residueAt, gap, ligand: parsePDB(cau), get isOpen() { return want === 1; }, get opened() { return t; } };
}
