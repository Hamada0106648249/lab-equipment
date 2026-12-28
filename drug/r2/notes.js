// The words on this page. Two or three sentences each. Every distance is measured in the deposited structure, 7BVQ.
export const NOTES = {
  receptor: ['Beta1 adrenergic receptor', 'A G protein coupled receptor on the heart muscle cell. Adrenaline and noradrenaline activate it; a beta blocker sits in the same pocket and stops them.'],
  carazolol: ['Carazolol', 'The beta blocker that was crystallised in this structure, so its true pose is known. That is why you dock this one first.'],
  Asp138: ['Asp138', 'The anchor. Its carboxyl takes the positive charge on the ligand nitrogen, 2.47 angstrom away in this structure. Nearly every beta blocker makes this contact.'],
  Ser228: ['Ser228', 'On helix 5. Its oxygen is 2.84 angstrom from the carbazole nitrogen of carazolol in this structure, close enough for a hydrogen bond.'],
};
export function noteFor(residue) {
  if (NOTES[residue?.name]) return NOTES[residue.name];
  if (residue?.lining) return [residue.name, `Part of the pocket lining. Its nearest atom comes ${residue.lining.d.toFixed(2)} angstrom from carazolol in this structure.`];
  return NOTES.receptor;
}
