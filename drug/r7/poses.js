// Predicted poses, read from a file of docked coordinates and drawn in the pocket one at a time.
//
// A file may hold one pose or many. AutoDock Vina writes every pose of a run into one file as MODEL ... ENDMDL, so this reads
// however many models the file holds and nothing here assumes a number. data/bisoprolol_docked.pdb holds one, the top-ranked
// pose of the run. When a file with all nine arrives, the rest of the dots answer with no change to this code.
//
// A predicted pose is never a thing in the room: it is not registered, so no ray ends on it, no grip can take it, and it
// cannot disturb either molecule on its stand or in a hand. It is drawn in the colour of its own molecule and in a thinner
// cage than the measured pose, which is white, so that a measurement and a prediction never look alike.
import * as THREE from 'three';
import { parsePDB, atomsMesh, bondsMesh, el } from '../r2/mol.js';

const BALL = 0.15, STICK = 0.055, GLOW = 0.45;                    // of the van der Waals radius, angstrom, and how much it glows

// A PDB split into its models, in the order the file gives. A file with no MODEL records is one model.
export function splitModels(text) {
  if (!/^MODEL\s/m.test(text)) return [text];
  const out = [];
  let now = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('MODEL ')) { now = []; continue; }
    if (line.startsWith('ENDMDL')) { if (now) out.push(now.join('\n')); now = null; continue; }
    if (now) now.push(line);
  }
  if (now) out.push(now.join('\n'));
  return out;
}

// Every model of the file, as lists of atoms. Models whose atoms do not match the first are dropped and counted, because a
// pose of another molecule in the same file would be drawn as this one.
export async function loadPoses({ data, file }) {
  const r = await fetch(`${data}/${file}`);
  if (!r.ok) throw new Error(`${file} did not arrive (${r.status})`);
  const models = splitModels(await r.text()).map(t => parsePDB(t)).filter(a => a.length);
  if (!models.length) throw new Error(`${file} holds no atoms.`);
  const first = models[0].map(a => a.e).join(), same = models.filter(m => m.map(a => a.e).join() === first);
  return { poses: same, dropped: models.length - same.length, file };
}

function cage(atoms, colour) {
  const g = new THREE.Group();
  g.add(atomsMesh(atoms, { family: 'stick', scale: BALL, colour, contact: 0 }), bondsMesh(atoms, { radius: STICK, colour, family: 'stick' }));
  g.uniforms = g.children.map(k => k.material.uniforms);
  return g;
}

// One predicted pose at a time, in the frame of the structure. world: the receptor's own model group, in angstrom
export class Pose {
  constructor({ world, name = 'predicted pose' }) {
    this.world = world; this.name = name;
    this.object = new THREE.Group(); this.object.name = name; this.object.visible = false;
    world.add(this.object);
    this.shown = null; this.models = new Map();                   // which pose is drawn, and the one model built for each
  }

  // key: which dot this pose belongs to, so that pointing at the same dot twice does not build it twice
  show(key, atoms, carbon) {
    if (this.shown === key) return;
    this.hide();
    let built = this.models.get(key);
    if (!built) {
      built = cage(atoms, a => (a.e === 'C' ? carbon : el(a.e)[1]));
      built.name = `${this.name} ${key}`;
      for (const u of built.uniforms) u.uGlow.value = GLOW;
      this.object.add(built); this.models.set(key, built);
    }
    for (const m of this.models.values()) m.visible = m === built;
    this.object.visible = true; this.shown = key;
  }

  hide() { this.object.visible = false; this.shown = null; for (const m of this.models.values()) m.visible = false; }
  get visible() { return this.object.visible; }
}
