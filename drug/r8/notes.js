// The words on this page: one or two words for a name, two or three sentences for a note. They name no other ingredient and no
// salt, and they give no rate, no time and no concentration, because nothing on this page computes one.
export const NAMES = { tablet: 'Tablet', surface: 'Surface', molecule: 'Bisoprolol', fluid: 'Fluid' };
export const NOTES = {
  tablet: ['Tablet', 'A tablet of bisoprolol, drawn larger than life so that you can hold it. Go down to its surface to see the molecules. Only bisoprolol is drawn there.'],
  surface: ['Surface', 'Bisoprolol molecules, packed side by side. The molecules are real. Their packing is drawn, not a crystal structure, and you can hold one only after it has come off.'],
  molecule: ['Bisoprolol', 'One molecule that has come off the solid: 23 heavy atoms, with a protonated amine nitrogen, in blue. Squeeze the grip to hold it. Let go and it drifts on.'],
  fluid: ['Fluid', 'The liquid around the tablet. Its own molecules would fill the view, so they are left out. The specks only show that it moves.'],
  real: ['What is real here', 'The molecules are real, read from the bisoprolol file. Their packing is drawn, not a crystal structure. The dissolution is shown, not simulated.'],
};
// the rule of this page, as it stands on the check panel
export const RULE = ['The molecules are real. Their packing is drawn,', 'not a crystal structure.', 'The dissolution is shown, not simulated.'];
