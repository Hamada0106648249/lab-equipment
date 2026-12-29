// The three numbers of the readout, from the same coordinates the page draws. Everything is in angstrom, in the frame of
// the deposited structure. This is geometry and nothing else.
//   contacts  of the residues that touch carazolol in the crystal (data/pocket.json), how many have an atom nearer than CUT now
//   rmsd      every atom of the molecule in the hand against the same atom of the crystal pose, with no fitting
//   anchor    from the amine nitrogen N19 to Asp138 OD2. In the deposited structure it is 2.47
import * as THREE from 'three';

export const CUT = 4.5;                                           // the cut that found the 19 residues, in tests/geom.py

// receptor and lig: what loadReceptor() and makeLigand() return
export function makeScore({ atoms, meta, ligand, model }, lig) {
  const own = new Float64Array(ligand.length * 3), crystal = own.slice(), now = own.slice(), c = lig.origin;
  ligand.forEach((a, i) => { crystal.set([a.x, a.y, a.z], i * 3); own.set([a.x - c.x, a.y - c.y, a.z - c.z], i * 3); });
  const residues = meta.pocket.residues.map(r => Float64Array.from(atoms.filter(a => a.resi === r.resi).flatMap(a => [a.x, a.y, a.z])));
  const amine = ligand.findIndex(a => a.name === 'N19') * 3, acid = atoms.find(a => a.resi === 138 && a.name === 'OD2');
  if (amine < 0 || !acid || !residues.every(r => r.length)) throw new Error('The data files do not hold the atoms that the readout measures.');

  const touches = r => {
    for (let i = 0; i < r.length; i += 3) for (let j = 0; j < now.length; j += 3) {
      const x = r[i] - now[j], y = r[i + 1] - now[j + 1], z = r[i + 2] - now[j + 2];
      if (x * x + y * y + z * z < CUT * CUT) return true;
    }
    return false;
  };
  const m = new THREE.Matrix4(), out = { contacts: 0, rmsd: 0, anchor: 0 };
  const read = () => {
    lig.group.updateWorldMatrix(true, false); model.updateWorldMatrix(true, false);
    const e = m.copy(model.matrixWorld).invert().multiply(lig.group.matrixWorld).elements;
    let s = 0;
    for (let j = 0; j < now.length; j += 3) {
      const x = own[j], y = own[j + 1], z = own[j + 2];
      now[j] = e[0] * x + e[4] * y + e[8] * z + e[12];
      now[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      now[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      s += (now[j] - crystal[j]) ** 2 + (now[j + 1] - crystal[j + 1]) ** 2 + (now[j + 2] - crystal[j + 2]) ** 2;
    }
    out.contacts = 0;
    for (const r of residues) if (touches(r)) out.contacts++;
    out.rmsd = Math.sqrt(s / ligand.length);
    out.anchor = Math.hypot(now[amine] - acid.x, now[amine + 1] - acid.y, now[amine + 2] - acid.z);
    return out;
  };
  return { of: residues.length, read };
}
