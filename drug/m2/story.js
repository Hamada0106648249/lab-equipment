// The teaching text of the station. Edit the words here; no code needs to change.
//
// Wording rules this text follows, because a reviewer of your own work insisted on them:
// a docking score is a score, never an affinity or a binding free energy; a redock that reproduces a known
// pose shows pose reproduction, not that the method can tell a binder from a nonbinder; geometry is
// necessary for binding, not sufficient.

export const STEPS = [
  {
    id: 'arrive', title: 'The receptor in its membrane',
    text: 'The human beta1 adrenergic receptor, structure 7BVQ, every atom as deposited. The bilayer around it is generated to measured geometry rather than copied from a deposited patch: 41.7 angstrom between the phosphate layers, 65 square angstrom per lipid.',
    hint: 'Walk around it. Point at anything to see what it is.',
    scale: 'wide',
  },
  {
    id: 'helices', title: 'Seven helices cross the membrane',
    text: 'Each helix is found here by geometry, not quoted from a table, and they alternate direction as a G protein coupled receptor must. The pocket you are about to work in is the space they enclose, near the outer face.',
    hint: 'Point at the receptor to name a residue.',
    scale: 'wide', colour: 'helix',
  },
  {
    id: 'dock', title: 'Dock it by hand',
    text: 'The receptor is cut open above the pocket, because from outside you could not see into it at all. Pick carazolol up with the grip and put it in. The three numbers change as you move it. The contact score is geometry worked out here in the headset: it is not AutoDock Vina, and it is not an affinity.',
    hint: 'Grip to pick up. Both grips to turn it. Press Compare to see the crystal pose.',
    scale: 'wide', colour: 'pocket', ligand: 'carazolol', score: true, cut: true,
  },
  {
    id: 'contacts', title: 'What holds it there',
    text: 'The pocket at four times the size, cut open. Asp138 makes the salt bridge that anchors a beta blocker, 2.47 angstrom in this crystal. Ser228, Ser229 and Ser232 sit on helix 5, Asn363 on helix 7. Nineteen residues come within 4.5 angstrom of the ligand.',
    hint: 'Point at a residue to read it.',
    scale: 'close', colour: 'pocket', ligand: 'carazolol', score: true, cut: true,
  },
  {
    id: 'bisoprolol', title: 'Where docking gets it wrong',
    text: 'Bisoprolol is the drug this journey follows. Dock it and watch its nitrogen. In the real AutoDock Vina run it reached 5.26 angstrom from Asp138 in its best pose, and no closer than 3.93 angstrom in any of nine. The miss belongs to the scoring function, not to you.',
    hint: 'Dock bisoprolol, then read the board.',
    scale: 'wide', colour: 'pocket', ligand: 'bisoprolol', score: true, cut: true, board: true,
  },
];

// Short notes, opened by pulling the trigger on a thing. Two or three sentences, and only one is ever open.
export const NOTES = {
  receptor: ['Beta1 adrenergic receptor', 'A G protein coupled receptor on the heart muscle cell. Adrenaline and noradrenaline activate it; a beta blocker sits in the same pocket and stops them.'],
  membrane: ['Lipid bilayer', 'Generated to measured geometry, not deposited coordinates: phosphate layers 41.7 angstrom apart, 65 square angstrom per lipid. The beads are a coarse stand-in for whole lipids.'],
  carazolol: ['Carazolol', 'The beta blocker that was crystallised in this structure, so its true pose is known. That is why you dock this one first: the distance from your pose to the real one can be measured.'],
  bisoprolol: ['Bisoprolol', 'The cardioselective beta1 blocker this journey follows. No crystal structure with this receptor was available, so its pose here comes from docking.'],
  crystal: ['The crystal pose', 'Where carazolol actually sits in the deposited structure. Your pose is measured against this one.'],
  Asp138: ['Asp138', 'The anchor. Its carboxyl takes the positive charge on the ligand nitrogen, 2.47 angstrom away in this structure. Nearly every beta blocker makes this contact.'],
  Ser228: ['Ser228', 'On helix 5, one of three serines that hydrogen bond to the catechol or ether oxygens of a ligand.'],
  Ser232: ['Ser232', 'On helix 5, with Ser228 and Ser229. Together they read the polar end of the ligand.'],
  Asn363: ['Asn363', 'On helix 7, closing the pocket on the opposite side from Asp138.'],
};

export const HELIX_NOTE = n => [`Helix ${n}`, `Transmembrane helix ${n} of seven. Measured here from the structure: the chain crosses the hydrophobic belt and turns back, and the seven crossings alternate in direction.`];

// what the board says about the real docking run
export const BOARD = {
  title: 'What the docking run actually did',
  sub: 'AutoDock Vina 1.2.5, nine poses each, 22 angstrom box',
  left: ['Carazolol put back into its own site', 'Best score −9.82, and that same pose is 0.51 angstrom from the crystal. The protocol reproduces a pose that was already known.'],
  right: ['Bisoprolol', 'Best score −7.72, nitrogen 5.26 angstrom from Asp138. No pose of the nine came nearer than 3.93 angstrom.'],
  foot: 'Reproducing a known pose is not the same as telling a binder from a nonbinder. That would need compounds known not to bind, run through the same protocol. A score ranks within one series against one target. It is not a binding free energy.',
};
