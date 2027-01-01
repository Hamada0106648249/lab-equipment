// The words on this page: one or two words for a name, two or three sentences for a note. They give no rate, no time and no
// number for how well a molecule crosses, because nothing on this page computes one. The three numbers of the wall are
// measured: they come from data/pocket.json and ../r4/bilayer.js, so that the words and the picture cannot part.
import { AREA } from '../r4/bilayer.js';

export const NAMES = { wall: 'Gut wall', head: 'Headgroup', tails: 'Tails', molecule: 'Bisoprolol', gut: 'Gut side', blood: 'Blood side' };
export function makeNotes({ headToHead, belt }) {
  return {
    wall: ['Gut wall', 'A sheet of lipids, two layers thick. Here one such sheet stands for the wall of the gut. A real gut wall membrane has a different mix of lipids.'],
    head: ['Headgroup', 'The end of a lipid that likes water. Headgroups face the fluid on both sides of the wall. A molecule that crosses meets them first and last.'],
    tails: ['Tails', 'The greasy middle of the wall, made of the fatty tails of the lipids. Water hardly enters it. A molecule has to pass through it to reach the blood side.'],
    molecule: ['Bisoprolol', 'One molecule from the tablet, 23 heavy atoms. Squeeze the grip to hold it, and push it into the wall. Let go on either side and it drifts on.'],
    gut: ['Gut side', 'The fluid inside the gut. Here the molecules that came off the tablet drift about. To get any further they have to cross the wall.'],
    blood: ['Blood side', 'The side of the wall that leads to the blood. It was empty when you came. Every molecule that you see here has crossed the wall.'],
    real: ['What is real here', `The molecules are real. The wall is generated to measured geometry: ${headToHead} angstrom between phosphates, a ${belt} angstrom greasy belt, ${AREA} square angstrom for each lipid. The crossing is shown, not simulated.`],
  };
}
// the rule of this page, as it stands on the check panel
export const RULE = ['The molecules are real. The wall is generated', 'to measured geometry.', 'The crossing is shown, not simulated.'];
