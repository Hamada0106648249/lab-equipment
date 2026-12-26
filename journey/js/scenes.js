// The worlds the journey passes through. Each one builds itself the first time it is needed and then stays.
// Everything inside a world is in ångström with z as the membrane normal; the group turns it so y is up.
import * as T from '../lib/three.min.js';
import { read, occlusion, atoms, atomMaterial, bonds, el } from './mol.js';
import { surface } from './surf.js';
import { bilayer, footprint, LIPID_COLOUR } from './membrane.js';
import { C, BG, elemColour, sky, byPhobic } from './palette.js';

export const ENV = {
  lumen:    { top: 0xb8702e, bot: 0x2a1206, fog: 0x7a4418, near: 40, far: 260 },
  mucosa:   { top: 0xd0705e, bot: 0x3a1210, fog: 0x8f4036, near: 40, far: 260 },
  blood:    { top: 0xc0394a, bot: 0x2a0710, fog: 0x7e1f2e, near: 40, far: 240 },
  membrane: { top: 0x3f86a8, bot: 0x123044, fog: 0x2c5f7e, near: 60, far: 300 },
  cell:     { top: 0x3f9a86, bot: 0x0e2a28, fog: 0x2a6a5e, near: 60, far: 300 },
  heart:    { top: 0xa83c4a, bot: 0x240a10, fog: 0x6e2430, near: 2,  far: 40 }
};

// model (x, y, z) with z up  ->  the same point after the group has stood it upright
export const up = (x, y, z) => new T.Vector3(x, z, -y);

export class World {
  constructor(app, id) { this.app = app; this.id = id; this.group = new T.Group(); this.group.rotation.x = -Math.PI / 2; this.group.visible = false; app.scene.add(this.group); this.built = false; }
  async build() { }
  async ready() { if (!this.built) { await this.build(); this.built = true; } return this; }
  show(on) { this.group.visible = on; }
  // put a point of the model at a chosen place in the room, at a chosen size
  frame(modelPoint, scale, worldPoint) {
    this.group.scale.setScalar(scale);
    const p = up(...modelPoint).multiplyScalar(scale);
    this.group.position.set(worldPoint[0] - p.x, worldPoint[1] - p.y, worldPoint[2] - p.z);
  }
  update() { }
}

export class MembraneWorld extends World {
  async build() {
    const L = ENV.membrane, lit = { fogNear: L.near, fogFar: L.far, fog: L.fog };
    const txt = await (await fetch('data/b1ar.pdb' + (window.REV || ''))).text();
    const A = read(txt); this.prot = A.filter(a => !a.het); this.lig = A.filter(a => a.het);

    const occ = footprint(this.prot, { zLo: -20, zHi: 20, clear: 5.0 });
    this.lip = bilayer({ width: 200, depth: 200, occupied: occ, seed: 11 });
    const aoL = occlusion(this.lip, { cut: 9 });
    this.mem = atoms(this.lip, { ao: aoL, material: atomMaterial(Object.assign({ scale: .8 }, lit)), colour: LIPID_COLOUR() });

    this.skin = surface(this.prot, Object.assign({ colour: () => C.receptor, blob: 5, grow: .5 }, lit));
    this.drug = atoms(this.lig, { ao: occlusion(A).slice(this.prot.length), material: atomMaterial(lit),
      colour: a => elemColour(a.e, C.drug) });

    // A bowl of just the pocket, so the binding site can be seen without the rest of the receptor in the way.
    const c = [0, 1, 2].map(k => this.lig.reduce((t, a) => t + a['xyz'[k]], 0) / this.lig.length);
    const near = this.prot.filter(a => (a.x - c[0]) ** 2 + (a.y - c[1]) ** 2 + (a.z - c[2]) ** 2 < 18 * 18);
    this.bowl = surface(near, Object.assign({ colour: () => C.receptor, blob: 5, grow: .5, side: T.DoubleSide }, lit));
    // The residues that actually hold the drug, in ball and stick, which is the language a pocket figure speaks.
    const KEY = [1134, 1135, 1138, 1139, 1142, 1143, 1218, 1220, 1224, 1225, 1228, 1229, 1232, 1337, 1340, 1341, 1344, 1363, 1367];
    const KS = new Set(KEY), key = this.prot.filter(a => KS.has(a.resi));
    const kc = a => elemColour(a.e, 0xe8b24a);
    this.sticks = new T.Group();
    this.sticks.add(atoms(key, { ao: occlusion(key, { cut: 7 }), material: atomMaterial(Object.assign({ scale: .30 }, lit)), colour: kc }));
    this.sticks.add(bonds(key, Object.assign({ radius: .19, colour: kc }, lit)));
    // the ligand a little fatter, so the eye goes to it first
    const dc = a => elemColour(a.e, C.drug);
    this.ball = new T.Group();
    this.ball.add(atoms(this.lig, { ao: occlusion(this.lig, { cut: 7 }), material: atomMaterial(Object.assign({ scale: .38 }, lit)), colour: dc }));
    this.ball.add(bonds(this.lig, Object.assign({ radius: .26, colour: dc }, lit)));

    this.group.add(this.mem, this.skin, this.drug, this.bowl, this.sticks, this.ball);
    this.orig = this.mem.geometry.getAttribute('iPos').array.slice();
    this.marks = this.findMarks();
  }
  // hide the lipids on one side, so the bilayer can be seen in section
  cut(axis, sign, at = -4) {
    const a = this.mem.geometry.getAttribute('iPos'), o = this.orig;
    for (let i = 0; i < o.length; i += 3) {
      const keep = sign === 0 || o[i + axis] * sign > at;
      a.array[i + 1] = keep ? o[i + 1] : 1e6;
    }
    a.needsUpdate = true;
  }
  // Where each label hangs. Side-chain centroids for residues, and real lipid atoms for the membrane parts,
  // so a label never points at empty space.
  findMarks() {
    const BB = new Set(['N', 'CA', 'C', 'O']);
    const side = resi => {
      const a = this.prot.filter(x => x.resi === resi && !BB.has(x.name));
      if (!a.length) return null;
      return [0, 1, 2].map(k => a.reduce((s, x) => s + x['xyz'[k]], 0) / a.length);
    };
    const near = (set, target) => {
      let best = null, bd = 1e9;
      for (const a of set) { const d = (a.x - target[0]) ** 2 + (a.y - target[1]) ** 2 + (a.z - target[2]) ** 2; if (d < bd) { bd = d; best = a; } }
      return best ? [best.x, best.y, best.z] : null;
    };
    const lig = this.lig;
    const mid = [0, 1, 2].map(k => lig.reduce((s, x) => s + x['xyz'[k]], 0) / lig.length);
    const kept = this.lip.filter(a => a.y > 2 && a.x > 12 && a.x < 62);
    return {
      asp138: side(1138), ser228: side(1228), ser229: side(1229), ser232: side(1232), asn363: side(1363),
      drug: mid,
      choline: near(kept.filter(a => a.part === 'head' && a.e === 'N' && a.z > 0), [34, 10, 26]),
      phos: near(kept.filter(a => a.part === 'phos' && a.e === 'P' && a.z > 0), [34, 10, 21]),
      tail: near(kept.filter(a => a.part === 'tailB'), [34, 10, 2]),
      lowerHead: near(kept.filter(a => a.part === 'head' && a.e === 'N' && a.z < 0), [34, 10, -26]),
      outside: [0, 14, 34], inside: [0, 14, -34],
      top: near(this.prot, [0, 0, 30]), bottom: near(this.prot, [0, 0, -32])
    };
  }

  only(what) {   // which parts this station shows
    this.mem.visible = !!what.mem; this.skin.visible = !!what.skin;
    this.bowl.visible = !!what.bowl; this.sticks.visible = !!what.sticks;
    this.ball.visible = !!what.ball; this.drug.visible = !!what.drug;
  }
  glass(v) { const u = this.skin.material; u.uniforms.uOpacity.value = v; u.transparent = v < 1; u.depthWrite = v >= 1; u.needsUpdate = true; }
}

// Stations that have no world of their own yet show the membrane world, so the journey can be walked end to end.
export const WORLD_OF = { stomach: 'membrane', gut: 'membrane', blood: 'membrane', surface: 'membrane',
  pocket: 'membrane', motion: 'membrane', energy: 'membrane', signal: 'membrane', heart: 'membrane' };

// Where the visitor stands at each station, and what the world is doing.
// Where the visitor stands at each station. The visitor is always at the room's origin looking towards -z,
// so a station is set by where the model is put, how big it is, and which half of the bilayer is taken away
// to open the view. Model y maps to world -z, so cutting on axis 1 clears the space between eye and subject.
export const SHOT = {
  surface: { scale: .024, at: [0, 0, 0],       put: [0, 1.00, -1.75], cut: [1, 1, -4], glass: 1,
             show: { mem: 1, skin: 1 } },
  pocket:  { scale: .048, at: [3.1, 3.6, 9.2], put: [0, 1.42, -1.55], cut: [1, 1, -4], glass: 1,
             show: { sticks: 1, ball: 1 } },
  energy:  { scale: .048, at: [3.1, 3.6, 9.2], put: [0, 1.42, -1.55], cut: [1, 1, -4], glass: 1,
             show: { sticks: 1, ball: 1 } },
  motion:  { scale: .042, at: [3.1, 3.6, 7.0], put: [0, 1.35, -1.70], cut: [1, 1, -4], glass: 1,
             show: { sticks: 1, ball: 1 } },
  stomach: { scale: .024, at: [0, 0, 0],       put: [0, 1.00, -1.75], cut: [1, 1, -4], glass: 1,
             show: { mem: 1, skin: 1 } },
  gut:     { scale: .024, at: [0, 0, 0],       put: [0, 1.00, -1.75], cut: [1, 1, -4], glass: 1,
             show: { mem: 1, skin: 1 } },
  blood:   { scale: .024, at: [0, 0, 0],       put: [0, 1.00, -1.75], cut: [1, 1, -4], glass: 1,
             show: { mem: 1, skin: 1 } },
  signal:  { scale: .028, at: [0, 0, -22],     put: [0, 1.20, -1.70], cut: [1, 1, -4], glass: 1,
             show: { mem: 1, skin: 1 } },
  heart:   { scale: .018, at: [0, 0, 0],       put: [0, 1.10, -2.40], cut: [1, 1, -4], glass: 1,
             show: { mem: 1, skin: 1 } }
};


// What is labelled at each station. `fixed` means the name stays on screen; the rest appear when pointed at.
export function pinsFor(world, id) {
  const M = world.marks; if (!M) return [];
  const P = [];
  const add = (p, name, sub, o = {}) => { if (p) P.push(Object.assign({ p, name, sub, kind: o.care ? 'care' : 'fact' }, o)); };

  if (id === 'surface' || id === 'stomach' || id === 'gut' || id === 'blood') {
    add(M.choline, 'Choline head', 'Positively charged, and happy in water. These are the bright blue beads along both faces of the membrane.', { fixed: true, off: [0, .42, 0] });
    add(M.phos, 'Phosphate', 'Negatively charged. The head and the phosphate together are why the outside of a membrane is wet and the middle is not.');
    add(M.tail, 'Fatty tails', 'Eighteen carbons of pure grease. No water comes in here. This is the barrier a drug has to cross, and the reason a charged molecule cannot.', { fixed: true, off: [0, -.40, 0] });
    add(M.lowerHead, 'The other leaflet', 'Two sheets, tail to tail. Together about four nanometres thick.');
    add(M.top, 'β1 adrenergic receptor', 'Human, solved by X-ray at 2.50 Å. PDB 7BVQ. Seven helices crossing the membrane.', { fixed: true, off: [0, .50, 0] });
    add(M.outside, 'Outside the cell', 'Where adrenaline arrives, and where the drug arrives.');
    add(M.bottom, 'Inside the cell', 'Where the G protein waits. The message comes out here.');
    add([0, 70, 0], 'This bilayer is generated', 'The lipids are built to match a measured bilayer: phosphate planes 41.7 Å apart, 65 Å² per lipid. They are not simulation coordinates.', { care: true });
  }

  if (id === 'pocket' || id === 'energy') {
    add(M.asp138, 'Asp138', 'The anchor. Its negative charge holds the drug\'s positively charged amine. Measured here: 2.47 Å.', { fixed: true, off: [0, .34, 0] });
    add(M.ser228, 'Ser228', 'Helix five. Hydrogen bonds to the drug\'s oxygens, together with Ser229 and Ser232.', { fixed: true, off: [0, .30, 0] });
    add(M.ser229, 'Ser229', 'The second of the three serines on helix five.');
    add(M.ser232, 'Ser232', 'The third. In an agonist-bound receptor this one turns, and that turn is part of switching the receptor on.');
    add(M.asn363, 'Asn363', 'Helix seven. Also in contact with the ligand in this structure.');
    add(M.drug, 'The ligand', 'Carazolol, a β-blocker, exactly where the crystallographers found it. Bisoprolol binds the same pocket the same way.', { fixed: true, off: [0, -.34, 0] });
    add([0, 70, 0], 'This is one frozen pose', 'A crystal structure is an average over billions of molecules. The real complex moves; the next station shows that.', { care: true });
  }

  if (id === 'motion') {
    add(M.drug, 'The ligand', 'Held by the same contacts, but never still.', { fixed: true, off: [0, .34, 0] });
    add(M.asp138, 'Asp138', 'In a simulation this contact breaks and reforms. How often it holds is one way to judge a pose.');
    add([0, 70, 0], 'No trajectory is loaded yet', 'The motion shown here is illustrative. Real molecular dynamics output would be loaded from a trajectory file.', { care: true });
  }

  if (id === 'signal') {
    add(M.bottom, 'The inner face', 'Where helix six swings outward when the receptor is switched on, opening a slot for the G protein.', { fixed: true, off: [0, .36, 0] });
    add([0, 70, 0], 'The G protein is not modelled yet', 'No structure of the active human β1 receptor with Gs was reachable here, so this step is drawn, not solved.', { care: true });
  }
  return P;
}
