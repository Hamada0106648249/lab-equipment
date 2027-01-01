// The words of this page. One rule stands over all of them: what is measured, what is predicted and what is drawn are never
// said in the same breath without saying which is which. And adrenaline's docking score is not here. Beside the scores of the
// two blockers it would read as "adrenaline binds worst", which is false. If it is ever shown, its ligand efficiency is too.
import { NOTES as BEFORE, noteFor as before } from '../r6/notes.js';

export const NOTES = {
  ...BEFORE,
  adrenaline: ['Adrenaline', 'The body\u2019s own hormone. It binds this receptor and makes the heart beat faster and stronger.'],
  // the docked pose, and what is not right about it. It is not hidden, and no atom was moved to make it better
  docked: ['Adrenaline, docked pose', 'A prediction, not a measurement. The amine and the hydroxyl group reach Asp138, and a catechol oxygen reaches Ser228. Ser229 and Ser232 on helix 5 are not fully engaged. That is expected: the pose was docked into an inactive, antagonist bound structure, where helix 5 has not moved in.'],
};
// the receptor, where it has moved. What has not moved keeps the words of the pages before
const ACTIVE = 'This active shape is an illustration. It is not a structure and not a simulation. On activation helix 6 swings outwards at its inner end. That is the hallmark of this receptor family.';
export const noteFor = residue => (residue?.moved ? [`${residue.name}, moved`, ACTIVE] : before(residue));

// name on pointing, and the note on the trigger
export const DRAWN = {
  gprotein: ['G protein', 'Drawn by hand, not a structure and not to scale. It waits inside the cell. Only the active receptor lets its finger in, and it carries the signal on.'],
  cyclase: ['Adenylyl cyclase', 'Drawn by hand, not a structure. An enzyme in the membrane, and only its inner part is drawn. Switched on by the G protein, it makes cAMP.'],
  camp: ['cAMP', 'Drawn by hand, not counted. A small messenger inside the cell. It switches on protein kinase A.'],
  kinase: ['Protein kinase A', 'Drawn by hand, not a structure. cAMP sets its two working parts free. They act on the proteins that drive the heartbeat.'],
  heart: ['Heart rate and force', 'Drawn by hand, not measured. Closer peaks mean a faster heart. Higher peaks mean a stronger beat.'],
};

// one line at a time, on the screen, while a run goes on. Each is said once and goes by itself. blocker: the name of the molecule in the way
export const SAID = {
  bound: 'Adrenaline has bound. Now watch the green helix, helix 6.',
  shape: 'This active shape is an illustration, not a structure.',
  signal: 'Inside the cell the signal runs. It is drawn, not computed.',
  heart: 'The heart beats faster and stronger.',
  'taken carazolol': 'Carazolol holds the place. Adrenaline cannot bind.',
  'taken bisoprolol': 'Bisoprolol holds the place. Adrenaline cannot bind.',
  nothing: 'The receptor keeps its shape, and no signal runs.',
  blocker: 'A beta blocker works by blocking the body\u2019s own adrenaline and noradrenaline\nat this receptor, and it does not stop the heart.',
};
