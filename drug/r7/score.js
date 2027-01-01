// The numbers of the readout, for whichever molecule is in the hand, from the same coordinates the page draws. Everything is in
// angstrom, in the frame of the deposited structure. This is geometry and nothing else.
//   contacts  of the residues that touch carazolol in the crystal (data/pocket.json), how many have an atom nearer than CUT now
//   rmsd      every atom against the same atom of its own crystal pose, with no fitting. null for a molecule that has none here
//   anchor    from the amine nitrogen of the molecule to the NEARER of the two carboxylate oxygens of Asp138
//
// This is the one measure that differs from r6/score.js, which always took OD2. A carboxylate is delocalised and either oxygen
// can take the amine, so the shorter of the two is the honest distance, and OD1 and OD2 are naming conventions rather than
// chemistry. For carazolol nothing moves: OD2 is already the nearer one, so its crystal distance is 2.47 either way. For a pose
// whose amine leans towards OD1 the two measures differ, which is why data/docking.json and the readout of /drug/second/
// disagree about bisoprolol. The published /drug/second/ page keeps its OD2 measure untouched; this page supersedes it.
import { CUT } from '../r3/score.js';
export { CUT };

// What a molecule is measured against. receptor: what loadReceptor() returns
export function readSite({ atoms, meta }) {
  const residues = meta.pocket.residues.map(r => Float64Array.from(atoms.filter(a => a.resi === r.resi).flatMap(a => [a.x, a.y, a.z])));
  const acids = atoms.filter(a => a.resi === 138 && (a.name === 'OD1' || a.name === 'OD2')).sort((a, b) => a.name < b.name ? -1 : 1);
  if (acids.length !== 2 || !residues.every(r => r.length)) throw new Error('The receptor file does not hold the atoms that the readout measures.');
  return { residues, acids, of: residues.length };
}

// molecule: from molecule.js, a child of the receptor's own model. amine: the name of its amine nitrogen in its own file
export function makeScore({ residues, acids }, molecule, amine) {
  const n = molecule.atoms.findIndex(a => a.name === amine && a.e === 'N') * 3, out = { contacts: 0, rmsd: null, anchor: 0, oxygen: null };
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
    out.anchor = Infinity;
    for (const o of acids) {
      const d = Math.hypot(now[n] - o.x, now[n + 1] - o.y, now[n + 2] - o.z);
      if (d < out.anchor) { out.anchor = d; out.oxygen = o.name; }
    }
    return out;
  };
  return { amine, read };
}

// The same measure for a set of coordinates that is not a molecule in the hand: a pose read from a file, in the frame of the
// structure. Used by the board, so that a pose it shows and the readout of a molecule in the hand are measured the same way.
export function measure({ residues, acids }, atoms, amine) {
  // A file of docked poses often names its atoms plainly, C and N and O, rather than as the molecule's own file names them.
  // So the amine is looked for by its name first, and where that name is not in the file, the one nitrogen of the molecule is
  // taken. If the file holds more than one nitrogen and none of them carries the name, nothing is measured rather than guessed.
  let n = atoms.findIndex(a => a.name === amine && a.e === 'N');
  if (n < 0) { const only = atoms.map((a, i) => [a, i]).filter(([a]) => a.e === 'N'); n = only.length === 1 ? only[0][1] : -1; }
  if (n < 0) return null;
  const now = Float64Array.from(atoms.flatMap(a => [a.x, a.y, a.z]));
  let contacts = 0;
  for (const r of residues) {
    let touching = false;
    for (let i = 0; i < r.length && !touching; i += 3) for (let j = 0; j < now.length; j += 3) {
      const x = r[i] - now[j], y = r[i + 1] - now[j + 1], z = r[i + 2] - now[j + 2];
      if (x * x + y * y + z * z < CUT * CUT) { touching = true; break; }
    }
    if (touching) contacts++;
  }
  let anchor = Infinity, oxygen = null;
  for (const o of acids) {
    const d = Math.hypot(atoms[n].x - o.x, atoms[n].y - o.y, atoms[n].z - o.z);
    if (d < anchor) { anchor = d; oxygen = o.name; }
  }
  return { contacts, anchor, oxygen };
}
