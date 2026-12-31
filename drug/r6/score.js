// The numbers of the readout for whichever molecule is in the hand, from the same coordinates the page draws. Everything is in
// angstrom, in the frame of the deposited structure. This is geometry and nothing else.
//   contacts  of the residues that touch carazolol in the crystal (data/pocket.json), how many have an atom nearer than CUT now
//   rmsd      every atom against the same atom of its own crystal pose, with no fitting. null for a molecule that has none here
//   anchor    from the amine nitrogen of the molecule to Asp138 OD2
import { CUT } from '../r3/score.js';
export { CUT };

// What a molecule is measured against. receptor: what loadReceptor() returns
export function readSite({ atoms, meta }) {
  const residues = meta.pocket.residues.map(r => Float64Array.from(atoms.filter(a => a.resi === r.resi).flatMap(a => [a.x, a.y, a.z])));
  const acid = atoms.find(a => a.resi === 138 && a.name === 'OD2');
  if (!acid || !residues.every(r => r.length)) throw new Error('The receptor file does not hold the atoms that the readout measures.');
  return { residues, acid, of: residues.length };
}

// molecule: from molecule.js, a child of the receptor's own model. amine: the name of its amine nitrogen in its own file
export function makeScore({ residues, acid }, molecule, amine) {
  const n = molecule.atoms.findIndex(a => a.name === amine && a.e === 'N') * 3, out = { contacts: 0, rmsd: null, anchor: 0 };
  if (n < 0) throw new Error(`The file of ${molecule.name} has no nitrogen called ${amine}.`);
  const touches = (r, now) => {
    for (let i = 0; i < r.length; i += 3) for (let j = 0; j < now.length; j += 3) {
      const x = r[i] - now[j], y = r[i + 1] - now[j + 1], z = r[i + 2] - now[j + 2];
      if (x * x + y * y + z * z < CUT * CUT) return true;
    }
    return false;
  };
  const read = () => {
    const now = molecule.locate();
    out.contacts = 0;
    for (const r of residues) if (touches(r, now)) out.contacts++;
    out.rmsd = molecule.rmsd(now);
    out.anchor = Math.hypot(now[n] - acid.x, now[n + 1] - acid.y, now[n + 2] - acid.z);
    return out;
  };
  return { amine, read };
}
