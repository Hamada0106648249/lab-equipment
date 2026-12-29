// The words about the membrane: two or three words for a name, two or three sentences for a note. Every distance comes
// from data/pocket.json, so that the words and the picture cannot part.
export { NOTES, noteFor } from '../r2/notes.js';

export const PART = { bilayer: 'Lipid bilayer', head: 'Phosphate head', tails: 'Acyl tails' };

export function membraneNotes(meta) {
  const { headToHead, belt, midplane } = meta.membrane, height = meta.pocket.centre[2] - midplane, a = x => `${x.toFixed(1)} angstrom`;
  return {
    bilayer: [PART.bilayer, `Two leaflets of phospholipid. Built to measured geometry, ${a(headToHead)} between the phosphates. Not a simulated membrane.`],
    head: [PART.head, `A phosphate and a choline. They carry charge and face the water. The phosphates of the two leaflets are ${a(headToHead)} apart.`],
    tails: [PART.tails, `Two fatty acid chains on each lipid. Together they make an oily belt ${a(belt)} thick, and the helices of the receptor cross it.`],
    height: ['Pocket height', `The centre of the ligand site is ${a(height)} above the midplane of the bilayer, on the extracellular side. The lines show both levels.`],
  };
}
