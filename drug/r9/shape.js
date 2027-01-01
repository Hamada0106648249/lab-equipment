// The active shape of the receptor on this page. IT IS INVENTED. It is an illustration: not a structure, and not a simulation.
//
// data/active_invented.json holds shifts from the inactive places, made by drug/tests/shape.py with one rule: helix 6 swings
// outwards at its inner end, on the inside of the cell, because that is the hallmark of activation in this family. What stands
// beside it gives way a little. No residue that touches the ligand moves at all: the docked pose and the numbers of the
// readout are measured there, and they must stay true.
import { occlusion } from '../r2/mol.js';
import { Morph } from './morph.js';

// colour: what helix 6 takes on while it is what there is to see
export async function activeShape({ receptor, data, colour }) {
  const r = await fetch(`${data}/active_invented.json`);
  if (!r.ok) throw new Error(`active_invented.json did not arrive (${r.status})`);
  const drawn = await r.json(), { atoms, mesh, leaves, model } = receptor, n = atoms.length;
  const text = await fetch(`${data}/b1ar.pdb`).then(f => f.text());
  // the file counts the atoms as they stand in b1ar.pdb. The drawing has them sorted, the front ones first
  const key = a => `${a.x},${a.y},${a.z}`, order = new Map(text.split('\n').filter(l => l.startsWith('ATOM')).map((l, i) => [`${+l.slice(30, 38)},${+l.slice(38, 46)},${+l.slice(46, 54)}`, i]));
  const shift = new Map(drawn.atoms.map((a, k) => [a, k * 3])), second = new Float64Array(n * 3); let tip = -1, moving = 0;
  atoms.forEach((a, i) => {
    const line = order.get(key(a)), k = shift.get(line), d = k === undefined ? [0, 0, 0] : [0, 1, 2].map(j => drawn.shift[k + j] / 1000);
    if (line === undefined) throw new Error('An atom of the receptor is not in the file that the active shape was made from.');
    if (k !== undefined) moving++; if (line === drawn.tip) tip = i;
    second.set([a.x + d[0], a.y + d[1], a.z + d[2]], i * 3);
  });
  if (moving !== drawn.atoms.length || tip < 0) throw new Error('The invented shape does not belong to this receptor.');
  // what comes into the open gets the light of the open. Above the level nothing moves, and nothing changes
  const ao = occlusion(atoms.map((a, i) => ({ ...a, x: second[i * 3], y: second[i * 3 + 1], z: second[i * 3 + 2] })));
  const light = Float32Array.from(atoms, (a, i) => (a.z < drawn.level ? ao[i] : -1)), [from, to] = drawn.helix6, marked = Float32Array.from(atoms, a => (a.resi >= from && a.resi <= to ? 1 : 0));
  const morph = new Morph(mesh, { second, light, marked, colour, level: drawn.level });

  // the residue at a point on the surface, where the surface is now
  const lining = new Map(receptor.meta.pocket.residues.map(k => [k.resi, k]));
  receptor.residueAt = point => {
    const at = model.worldToLocal(point.clone()), i = morph.nearest(at.x, at.y, at.z), a = atoms[i];
    return a ? { name: a.resn[0] + a.resn.slice(1).toLowerCase() + a.resi, resi: a.resi, lining: lining.get(a.resi) || null, moved: morph.t > 0.05 && morph.way(i) > 1 } : null;
  };
  return Object.assign(morph, { tip, out: drawn.out, leaves, moving });
}
