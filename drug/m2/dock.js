// Scoring a pose the student has placed by hand.
//
// Three numbers are reported, and they are not the same kind of thing.
//   contact score  a live geometric score computed in the headset, unitless. It uses the functional form
//                  published for AutoDock Vina, but it is not Vina: no search, no torsions, no solvation.
//                  It says how well the shape and the polar contacts fit. It is not a binding affinity.
//   RMSD           how far this pose is from the crystallographic pose, in angstrom. A real measurement.
//   Asp138         the distance from the ligand's nitrogen to the nearest carboxyl oxygen of Asp138,
//                  the salt bridge that anchors a beta blocker. In the crystal it is 2.47 A.
import * as THREE from 'three';
import { grid } from './mol.js';

const RADIUS = { C: 1.9, N: 1.8, O: 1.7, S: 2.0, P: 2.1, F: 1.5, CL: 1.8, BR: 2.0, I: 2.2 };
const xs = e => RADIUS[(e || '').toUpperCase()] ?? 1.9;
const polar = e => e === 'N' || e === 'O';
const greasy = e => e === 'C' || e === 'F' || e === 'CL' || e === 'BR' || e === 'I';
const W = { g1: -0.0356, g2: -0.00516, rep: 0.840, phob: -0.0351, hb: -0.587 };
const CUT = 8;

export function makeScorer(protein, { centre, radius = 16, asp = 138 } = {}) {
  const near = protein.filter(a => Math.hypot(a.x - centre[0], a.y - centre[1], a.z - centre[2]) < radius);
  const G = grid(near, CUT);
  const aspO = protein.filter(a => a.resi === asp && (a.name === 'OD1' || a.name === 'OD2'));

  // score one pose. `pose` is a list of {x,y,z,e} already in the receptor's own frame.
  return function score(pose) {
    let g1 = 0, g2 = 0, rep = 0, phob = 0, hb = 0, worst = 0, touching = 0;
    for (const L of pose) {
      const rl = xs(L.e);
      let any = false;
      for (const j of G.near(L.x, L.y, L.z, CUT)) {
        const P = near[j], dx = P.x - L.x, dy = P.y - L.y, dz = P.z - L.z;
        const r = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (r > CUT) continue;
        const d = r - (rl + xs(P.e));                                  // distance between the two surfaces
        g1 += Math.exp(-((d / 0.5) ** 2));
        g2 += Math.exp(-(((d - 3) / 2) ** 2));
        if (d < 0) { rep += d * d; worst = Math.min(worst, d); }
        if (d < 1.5 && greasy(L.e) && greasy(P.e)) phob += d < 0.5 ? 1 : (1.5 - d) / 1.0;
        if (d < 0 && polar(L.e) && polar(P.e)) hb += d < -0.7 ? 1 : -d / 0.7;
        if (d < 0.8) any = true;
      }
      if (any) touching++;
    }
    const raw = W.g1 * g1 + W.g2 * g2 + W.rep * rep + W.phob * phob + W.hb * hb;
    let aspD = Infinity;
    for (const L of pose) {
      if (L.e !== 'N') continue;
      for (const O of aspO) aspD = Math.min(aspD, Math.hypot(O.x - L.x, O.y - L.y, O.z - L.z));
    }
    return {
      raw, fit: fit(raw), clash: -worst, buried: touching / pose.length,
      asp: Number.isFinite(aspD) ? aspD : null,
      bridge: Number.isFinite(aspD) && aspD <= 3.5,
    };
  };
}

// The raw number is mapped to 0 to 100 only so that a student can see progress while moving the ligand.
// 0 is "nowhere near", 100 is "as good as the crystal pose scores under this same simple function".
let span = { best: -2.2 };
export const calibrate = (crystalRaw) => { span = { best: crystalRaw }; };
const fit = raw => Math.max(0, Math.min(100, Math.round(100 * raw / span.best)));

// Root mean square deviation against the crystal pose, atom by atom in the order the file gives them.
export function rmsd(pose, reference) {
  if (pose.length !== reference.length) return null;
  let s = 0;
  for (let i = 0; i < pose.length; i++) {
    const a = pose[i], b = reference[i];
    s += (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
  }
  return Math.sqrt(s / pose.length);
}

// the ligand's atoms, in the receptor's frame, wherever the student is currently holding it
const _v = new THREE.Vector3(), _m = new THREE.Matrix4();
export function poseOf(group, model, out = []) {
  const atoms = group.userData.atoms;
  group.updateWorldMatrix(true, false);
  model.updateWorldMatrix(true, false);
  _m.copy(model.matrixWorld).invert().multiply(group.matrixWorld);   // from the ligand's own space into the receptor's
  for (let i = 0; i < atoms.length; i++) {
    const a = atoms[i];
    _v.set(a.x, a.y, a.z).applyMatrix4(_m);
    const v = out[i] || (out[i] = {});
    v.x = _v.x; v.y = _v.y; v.z = _v.z; v.e = a.e; v.name = a.name;
  }
  out.length = atoms.length;
  return out;
}
