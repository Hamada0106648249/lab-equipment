// The journey, station by station. Each step is one thing the tutor says and one thing the student does.
// Numbers here are the ones I checked; anything modelled rather than measured says so in the text.

export const DRUG = { name: 'Bisoprolol', cls: 'β1-selective adrenergic antagonist' };

export const STATIONS = [
  { id: 'stomach', name: 'The stomach', sub: 'A tablet comes apart',
    teach: 'Dissolution and ionisation', env: 'lumen', scale: 0.02 },
  { id: 'gut', name: 'The duodenum', sub: 'Crossing the wall',
    teach: 'Absorption, lipophilicity, the pH partition', env: 'mucosa', scale: 0.02 },
  { id: 'blood', name: 'The bloodstream', sub: 'Part of the dose is held',
    teach: 'Plasma protein binding and the free fraction', env: 'blood', scale: 0.02 },
  { id: 'surface', name: 'The heart cell', sub: 'Arriving at the membrane',
    teach: 'The target: a receptor in a lipid bilayer', env: 'membrane', scale: 0.02 },
  { id: 'pocket', name: 'The pocket', sub: 'Where the drug sits',
    teach: 'Docking, and what holds a ligand in place', env: 'membrane', scale: 0.045 },
  { id: 'motion', name: 'In motion', sub: 'Nothing here is still',
    teach: 'Molecular dynamics and what RMSD measures', env: 'membrane', scale: 0.045 },
  { id: 'energy', name: 'The price of binding', sub: 'Why it stays',
    teach: 'Binding free energy, and what a docking score is not', env: 'membrane', scale: 0.045 },
  { id: 'signal', name: 'Inside the cell', sub: 'The message that does not arrive',
    teach: 'Gs, cyclic AMP, PKA, and what blockade means', env: 'cell', scale: 0.02 },
  { id: 'heart', name: 'The whole heart', sub: 'The beat slows',
    teach: 'From one molecule to one patient', env: 'heart', scale: 1 }
];

// Each step: what the tutor says, and the one idea it carries.
export const STEPS = {
  stomach: [
    { t: 'You are about two nanometres tall. At this size a water molecule is the size of your fist, and the tablet you are standing on is a mountain.',
      k: 'Scale' },
    { t: 'The tablet is not the drug. It is mostly filler, binder and a disintegrant that swells in water and breaks the tablet apart. Only then can the drug itself dissolve.',
      k: 'A tablet is a delivery device' },
    { t: 'Gastric acid here is around pH 1 to 3. Bisoprolol carries a secondary amine, and at this pH almost every molecule of it has picked up a proton and carries a positive charge.',
      k: 'Ionisation' },
    { t: 'A charged molecule dissolves well in water and crosses a greasy membrane badly. That is the tension the whole of absorption turns on, and it is why very little is absorbed from the stomach.',
      k: 'Charge helps dissolving and hinders crossing' }
  ],
  gut: [
    { t: 'The duodenum. The wall is folded into villi, and each cell of the lining carries a brush border, so a surface the size of a room is packed into a tube. Almost all absorption happens here, not in the stomach.',
      k: 'Surface area' },
    { t: 'The pH here is about 6. A larger share of the drug is now uncharged, and the uncharged form is the one that can slip through a membrane.',
      k: 'The pH partition hypothesis' },
    { t: 'Bisoprolol crosses well. More than eight tenths of an oral dose reaches the circulation, and less than two tenths is lost to first pass through the liver. Most β-blockers do far worse than that.',
      k: 'Bioavailability' }
  ],
  blood: [
    { t: 'In plasma the drug meets albumin, the most abundant protein in blood and the one that carries most things that are not meant to be carried.',
      k: 'The carrier' },
    { t: 'About three molecules in ten are bound to protein at any moment. The other seven are free, and only the free ones can leave the blood and reach a receptor.',
      k: 'The free fraction acts' },
    { t: 'Binding is not a trap. It is a fast equilibrium, so as free drug is used up, bound drug is released to replace it. Albumin is a buffer, not a prison.',
      k: 'Equilibrium' }
  ],
  surface: [
    { t: 'A heart muscle cell. Its surface is a lipid bilayer, two sheets of fat molecules back to back, about four nanometres thick and completely fluid.',
      k: 'The membrane' },
    { t: 'The blue heads face the water on both sides. The warm tails face each other in the middle, where no water goes. That greasy middle is what a drug must cross, or avoid.',
      k: 'Why the membrane is a barrier' },
    { t: 'Standing in it is the β1 adrenergic receptor. These are the real coordinates of the human receptor, solved by X-ray crystallography at 2.5 ångström.',
      k: 'The target' },
    { t: 'Seven helices cross the membrane. Adrenaline binds on the outside; the message comes out on the inside. The receptor is a machine for carrying news across a wall.',
      k: 'Seven transmembrane helices' }
  ],
  pocket: [
    { t: 'The binding pocket sits about a third of the way down the receptor, open to the outside. Every β-blocker ever made binds here.',
      k: 'The orthosteric site' },
    { t: 'Aspartate 138 is the anchor. Its negative charge holds the drug\'s positively charged amine. I measured this contact in the crystal structure: 2.47 ångström, a strong salt bridge.',
      k: 'The salt bridge' },
    { t: 'Serines 228, 229 and 232 on helix five line the far wall and offer hydrogen bonds to the drug\'s hydroxyl and ether oxygens.',
      k: 'Hydrogen bonds' },
    { t: 'Docking tries to predict this pose by computer, before any experiment. To find out whether it can, I took the crystal ligand out and asked the program to put it back. It returned the pose to within 0.51 ångström, scoring it at −9.82 kcal per mole.',
      k: 'Testing the method on a known answer' },
    { t: 'Then I docked bisoprolol, which had no crystal structure to copy. The best-scoring answer came back at −7.72 kcal per mole, and its amine landed 5.26 ångström from Asp138. The anchor every β-blocker needs was simply not made.',
      k: 'And then it got one wrong' },
    { t: 'Letting the pocket side chains move did not rescue it: 4.60 ångström at best. So a method that reproduced a crystal pose to half an ångström gave a confident, wrong answer for the very next molecule. That is why you validate, and why you check the result against the chemistry you already know.',
      k: 'The lesson' }
  ],
  motion: [
    { t: 'Everything you have seen so far has been a still photograph. A crystal structure is an average over billions of molecules and a long exposure. Real molecules never stop moving.',
      k: 'A structure is an average' },
    { t: 'Molecular dynamics solves Newton\'s equations for every atom, a femtosecond at a time, and plays the result back. A hundred nanoseconds of simulation is a hundred million steps.',
      k: 'What MD does' },
    { t: 'RMSD asks one question each frame: how far has everything moved from where it started? A line that rises then flattens means the complex has settled. A line that keeps climbing means it has not.',
      k: 'Reading an RMSD plot' }
  ],
  energy: [
    { t: 'Why does the drug stay? Because leaving costs energy. The binding free energy, ΔG, is the size of that cost.',
      k: 'ΔG' },
    { t: 'ΔG has two parts pulling against each other. Enthalpy is the contacts made: the salt bridge, the hydrogen bonds. Entropy is the freedom lost: the drug stops tumbling, side chains stop turning, water is pushed out of the pocket.',
      k: 'Enthalpy against entropy' },
    { t: 'Now the number. Docking scored bisoprolol at about −7.7 kcal per mole. Measured affinities at the β1 receptor run from roughly one to a hundred nanomolar, depending on the tissue and the method used.',
      k: 'Score against measurement' },
    { t: 'Convert those affinities and you get a real ΔG somewhere between about −10 and −12 kcal per mole. So the docking score is several kcal per mole short of the truth, and the experiments disagree among themselves as well.',
      k: 'The gap, and the spread' },
    { t: 'A docking score is built to rank poses quickly, not to predict a thermodynamic quantity. Use it to sort a library. Do not put it in a paper as a binding free energy.',
      k: 'A score is not an energy' },
    { t: 'If you want ΔG, measure it. Isothermal titration calorimetry gives you ΔG, ΔH and the entropy term from one experiment, because it measures the heat directly.',
      k: 'Where a real ΔG comes from' }
  ],
  signal: [
    { t: 'Now watch what happens without the drug. This is the same receptor, but with an agonist in the pocket and its G protein attached underneath, solved by cryo-electron microscopy.',
      k: 'The receptor switched on' },
    { t: 'Compare it with the resting receptor you were standing in a moment ago. I laid one on the other using only the helices that do not move, which matched to 1.21 ångström, and then measured the one that does.',
      k: 'How you measure a shape change' },
    { t: 'The sixth helix has swung 12.4 ångström at the inner end and barely moved at the outer end. It pivots rather than slides. The grey trace shows where it used to be, and the gap between grey and violet is the whole of activation.',
      k: 'Twelve ångström' },
    { t: 'That opening is what the G protein docks into. Gs lets go of GDP, takes up GTP, breaks apart, and its alpha subunit switches on adenylyl cyclase, which turns ATP into cyclic AMP by the thousand.',
      k: 'Amplification' },
    { t: 'Cyclic AMP wakes protein kinase A, which adds phosphates to the ion channels that set the pace of the heartbeat. The pacemaker current rises and the heart speeds up.',
      k: 'The cascade' },
    { t: 'The drug does none of this. It fills the pocket, holds the receptor in its resting shape, and the helix never swings. It starts nothing. It only makes sure adrenaline cannot.',
      k: 'An antagonist blocks, it does not act' }
  ],
  heart: [
    { t: 'Step back to the size of a person. Every heartbeat begins in the sinoatrial node, a patch of cells that fire on their own.',
      k: 'The pacemaker' },
    { t: 'Adrenaline makes them fire faster. With β1 receptors blocked, that push is weakened: the node fires more slowly, the heart beats more slowly, and it needs less oxygen to do its work.',
      k: 'The clinical effect' },
    { t: 'That is the whole journey. A tablet in the stomach, a 2.47 ångström contact in a pocket, and a pulse that drops from ninety to seventy.',
      k: 'From one molecule to one patient' }
  ]
};

export const ABOUT = [
  'Receptor: human β1 adrenergic receptor, PDB 7BVQ, X-ray at 2.50 Å, with the β-blocker carazolol in the pocket. The T4 lysozyme used to help it crystallise has been removed.',
  'The membrane plane was computed from the receptor\'s own transmembrane helix axes. The resulting hydrophobic belt is 31.5 Å thick and the pocket sits 9 Å above the midplane, both as expected.',
  'The bilayer is generated, not copied: lipid geometry matches an equilibrated bilayer (phosphate planes 41.7 Å apart, 65 Å² per lipid), with the chain kinks and tilt real chains have.',
  'Docking: AutoDock Vina 1.2.5, box 22 Å on the crystal ligand centroid, exhaustiveness 16 for carazolol and 32 for bisoprolol. Redocking carazolol reproduced the crystal pose at 0.51 Å RMSD.',
  'Six residues whose side chains were not resolved in the crystal (all truncated at CB) were modelled as alanine for docking. The nearest is 14.9 Å from the pocket, so none can affect the result.',
  'Small molecules (bisoprolol, cyclic AMP, ATP, adrenaline) were built from their structures and energy-minimised. Their formulas were checked.',
  'Active state: PDB 7JJO, the β1 receptor with isoprenaline and the Gs heterotrimer, by cryo-EM. That receptor is turkey, not human: 81% identical to the human sequence across the aligned residues. Superposed onto the human resting structure on TM1 to TM5 and TM7 at 1.21 Å RMSD. Nanobody 35, used to stabilise the complex for imaging, has been removed.',
  'Anything shown that is modelled rather than measured is labelled in the text where it appears.'
];
