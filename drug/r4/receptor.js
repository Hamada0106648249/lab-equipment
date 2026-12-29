// The human beta1 adrenergic receptor, PDB 7BVQ, as in r2/receptor.js: the same atoms, colours and opening. Two things are
// new. The atoms are drawn as domes, the ones towards the visitor first, so that the chip can skip what they hide. And the
// plane it opens at is told, because the membrane is cut along the same plane.
import * as THREE from 'three';
import { parsePDB, occlusion, grid } from '../r2/mol.js';
import { SCALE } from '../r2/receptor.js';
import { domesMesh, detailOf, NEAR, FAR } from './domes.js';

const GREY = 0x95a1ab, LINING = 0xd8c89a, KEY = 0x2bb7b0;         // the station's own colours for the pocket
const CLEAR = 0.05, SIDE = 160, PLANE = 1.5, SECONDS = 1.6;       // metres; degrees; angstrom in front of the ligand's middle; seconds

export async function loadReceptor({ data, x = 0, z = -1.9 }) {
  const get = async (file, as) => {
    const r = await fetch(`${data}/${file}`);
    if (!r.ok) throw new Error(`${file} did not arrive (${r.status})`);
    return r[as]();
  };
  const [pdb, meta, cau] = await Promise.all([get('b1ar.pdb', 'text'), get('pocket.json', 'json'), get('carazolol.pdb', 'text')]);
  const side = THREE.MathUtils.degToRad(SIDE), fx = Math.cos(side), fy = Math.sin(side), [cx, cy, cz] = meta.pocket.centre;
  const front = a => (a.x - cx) * fx + (a.y - cy) * fy;            // angstrom in front of the ligand's middle
  const atoms = parsePDB(pdb).filter(a => !a.het).sort((a, b) => front(b) - front(a));
  for (const a of atoms) a.resi -= meta.offset;                   // the file counts from 1054; people read 54

  // ---- which atoms leave, and when: the ones beside the pocket first
  const leaves = Float32Array.from(atoms, a => (front(a) <= PLANE ? -1 : Math.min(1, Math.hypot((a.y - cy) * fx - (a.x - cx) * fy, a.z - cz) / 40)));
  // light reaches the inside once the front is gone, so the inside gets its own shading
  const ao = occlusion(atoms), aoOpen = Float32Array.from(ao), stay = [...atoms.keys()].filter(i => leaves[i] < 0);
  occlusion(stay.map(i => atoms[i]), { floor: 0.2 }).forEach((v, k) => { aoOpen[stay[k]] = v; });

  const mesh = domesMesh(atoms, { ao, aoOpen, leaves, family: 'protein', colour: () => GREY });
  mesh.name = 'receptor';
  const model = new THREE.Group(); model.name = 'receptor model';
  model.add(mesh);
  model.scale.setScalar(SCALE);
  model.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 - side);       // upright, with the side that opens towards the visitor
  const box = mesh.geometry.boundingBox;
  model.position.set(x, CLEAR - box.min.z * SCALE, z);
  model.updateMatrixWorld(true);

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
  const wide = Math.max(...atoms.map(a => Math.hypot(a.x, a.y))) * SCALE, cut = z + (cx * fx + cy * fy + PLANE) * SCALE;
  const holds = (at, margin) => Math.hypot(at.x - x, at.z - z) < wide + margin && (want === 0 || at.z < cut + margin);
  // rounder atoms for eyes near by. A little slack, so that it does not change to and fro
  let fine = true;
  const see = eyes => { fine = gap(eyes) < (fine ? 1.0 : 0.9); detailOf(mesh, fine ? NEAR : FAR); };
  return { model, mesh, atoms, meta, holds, leaves, open, update, residueAt, gap, see, cut, ligand: parsePDB(cau), get isOpen() { return want === 1; }, get opened() { return t; } };
}
