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
  blood:    { top: 0x9e2c3c, bot: 0x1c050b, fog: 0x6d1a27, near: 40, far: 240 },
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
  frame(modelPoint, scale, worldPoint, spin = 0) {
    this.group.rotation.set(-Math.PI / 2, 0, 0);
    this.group.rotateOnWorldAxis(new T.Vector3(0, 1, 0), spin);
    this.group.scale.setScalar(scale);
    this.group.updateMatrixWorld(true);
    const p = up(...modelPoint).applyAxisAngle(new T.Vector3(0, 1, 0), spin).multiplyScalar(scale);
    this.group.position.set(worldPoint[0] - p.x, worldPoint[1] - p.y, worldPoint[2] - p.z);
  }
  update() { }
}

// Three material families, so a protein does not look like a lipid and neither looks like glass.
// A protein surface is dry and matte; a lipid is waxy; the small ball-and-stick spheres are
// polished, which is the convention a reader of pocket figures already knows.
export const MATTE = lit => Object.assign({ env: .36, spec: .06, rough: .40, fres: .22, keyPower: 1.20, ambPower: .38, fillPower: .18, aoDepth: .82 }, lit);
export const WAXY = lit => Object.assign({ env: .52, spec: .10, rough: .55, fres: .30, keyPower: .98, ambPower: .26, aoDepth: .90 }, lit);
export const POLISH = lit => Object.assign({ env: .95, spec: .26, rough: .88, fres: .45 }, lit);

export class MembraneWorld extends World {
  async build() {
    const L = ENV.membrane, lit = { fogNear: L.near, fogFar: L.far, fog: L.fog };
    const matte = MATTE(lit), waxy = WAXY(lit), polish = POLISH(lit);
    const txt = await (await fetch('data/b1ar.pdb' + (window.REV || ''))).text();
    const A = read(txt); this.prot = A.filter(a => !a.het); this.lig = A.filter(a => a.het);

    const occ = footprint(this.prot, { zLo: -20, zHi: 20, clear: 5.0 });
    this.lip = bilayer({ width: 200, depth: 200, occupied: occ, seed: 11 });
    const aoL = occlusion(this.lip, { cut: 9 });
    this.mem = atoms(this.lip, { ao: aoL, material: atomMaterial(Object.assign({ scale: .8 }, waxy)), colour: LIPID_COLOUR() });

    this.skin = surface(this.prot, Object.assign({ colour: () => C.receptor, blob: 5, grow: .5 }, matte));
    this.drug = atoms(this.lig, { ao: occlusion(A).slice(this.prot.length), material: atomMaterial(polish),
      colour: a => elemColour(a.e, C.drug) });

    // A bowl of just the pocket, so the binding site can be seen without the rest of the receptor in the way.
    const c = [0, 1, 2].map(k => this.lig.reduce((t, a) => t + a['xyz'[k]], 0) / this.lig.length);
    const near = this.prot.filter(a => (a.x - c[0]) ** 2 + (a.y - c[1]) ** 2 + (a.z - c[2]) ** 2 < 12.5 * 12.5);
    // only the far wall is drawn, so it reads as a bowl the ligands sit in rather than a bag around them
    this.bowl = surface(near, Object.assign({ colour: () => C.receptor, blob: 5, grow: .5, side: T.BackSide, opacity: .92 }, matte));
    // The cavity wall behind the ligand. Model +y points away from the visitor once the station is
    // framed, so keeping that half gives a solid back to the pocket without walling the view in.
    // Without it the binding site hangs in an empty blue void and reads as scattered beads.
    const back = this.prot.filter(a => (a.x - c[0]) ** 2 + (a.y - c[1]) ** 2 + (a.z - c[2]) ** 2 < 17 * 17 && a.y > c[1] - 1.5);
    this.wall = surface(back, Object.assign({ colour: () => 0xc7bfe4, blob: 5, grow: .5, opacity: 1, keyPower: 1.25, ambPower: .46, fillPower: .20 }, matte));
    // The residues that actually hold the drug, in ball and stick, which is the language a pocket figure speaks.
    const KEY = [1134, 1135, 1138, 1139, 1142, 1143, 1218, 1220, 1224, 1225, 1228, 1229, 1232, 1337, 1340, 1341, 1344, 1363, 1367];
    const KS = new Set(KEY), key = this.prot.filter(a => KS.has(a.resi));
    const kc = a => elemColour(a.e, 0x9a90c8);          // pocket residues take the receptor's own colour family
    this.sticks = new T.Group();
    this.sticks.add(atoms(key, { ao: occlusion(key, { cut: 7 }), material: atomMaterial(Object.assign({ scale: .30 }, polish)), colour: kc }));
    this.sticks.add(bonds(key, Object.assign({ radius: .19, colour: kc }, polish)));
    // the ligand a little fatter, so the eye goes to it first
    const dc = a => elemColour(a.e, C.drug);
    this.ball = new T.Group();
    this.ball.add(atoms(this.lig, { ao: occlusion(this.lig, { cut: 7 }), material: atomMaterial(Object.assign({ scale: .38 }, polish)), colour: dc }));
    this.ball.add(bonds(this.lig, Object.assign({ radius: .26, colour: dc }, polish)));

    this.group.add(this.mem, this.skin, this.drug, this.bowl, this.wall, this.sticks, this.ball);
    this.orig = this.mem.geometry.getAttribute('iPos').array.slice();
    // the docked bisoprolol pose, so the computed answer can be seen beside the measured one
    const bd = read(await (await fetch('data/bisoprolol_docked.pdb' + (window.REV || ''))).text());
    const bc = a => elemColour(a.e, 0xff5fa8);          // the computed pose, in a colour nothing else uses
    this.dock = new T.Group();
    this.dock.add(atoms(bd, { ao: occlusion(bd, { cut: 7 }), material: atomMaterial(Object.assign({ scale: .36 }, polish)), colour: bc }));
    this.dock.add(bonds(bd, Object.assign({ radius: .24, colour: bc }, polish)));
    this.dock.visible = false; this.group.add(this.dock);
    this.dockCentre = [0, 1, 2].map(k => bd.reduce((t, a) => t + a['xyz'[k]], 0) / bd.length);

    const camp = read(await (await fetch('data/camp.pdb' + (window.REV || ''))).text());
    const cc = a => elemColour(a.e, C.camp), cao = occlusion(camp, { cut: 7 });
    this.camp = new T.Group();
    const rr2 = (s2 => () => (s2 = (s2 * 1664525 + 1013904223) >>> 0) / 4294967296)(31);
    this.campHomes = [];
    for (let n = 0; n < 22; n++) {
      const g = new T.Group();
      g.add(atoms(camp, { ao: cao, material: atomMaterial(Object.assign({ scale: .40 }, polish)), colour: cc }));
      g.add(bonds(camp, Object.assign({ radius: .26, colour: cc }, polish)));
      const p = new T.Vector3((rr2() - .5) * 120, (rr2() - .5) * 120, -34 - rr2() * 70);
      g.position.copy(p); this.campHomes.push(p.clone()); this.camp.add(g);
    }
    this.camp.visible = false; this.group.add(this.camp);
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

  wobble(v, t) {       // atoms move by the amount the crystallographers measured
    for (const g of [this.sticks, this.ball]) for (const m of g.children) {
      const u = m.material.uniforms;
      if (!u.uWobble) { m.visible = v === 0; continue; }   // bonds cannot follow, so they step aside
      u.uWobble.value = v; u.uTime.value = t;
    }
  }
  only(what) {   // which parts this station shows
    this.mem.visible = !!what.mem; this.skin.visible = !!what.skin;
    this.bowl.visible = !!what.bowl; this.wall.visible = !!what.wall; this.sticks.visible = !!what.sticks;
    this.ball.visible = !!what.ball; this.drug.visible = !!what.drug; this.camp.visible = !!what.camp; this.dock.visible = !!what.dock;
  }
  update(dt, now) {
    if (this.shaking) this.wobble(1, (now || 0) * .001);
    if (!this.camp?.visible) return;
    this.camp.children.forEach((g, i) => {        // the messengers spread away from the inner face
      const h = this.campHomes[i], t = (now || 0) * .00035 + i;
      g.position.set(h.x + Math.sin(t) * 9, h.y + Math.cos(t * .8 + i) * 9, h.z + Math.sin(t * .6) * 7);
      g.rotation.y += dt * .3;
    });
  }
  glass(v) { const u = this.skin.material; u.uniforms.uOpacity.value = v; u.transparent = v < 1; u.depthWrite = v >= 1; u.needsUpdate = true; }
}

// Stations that have no world of their own yet show the membrane world, so the journey can be walked end to end.
export const WORLD_OF = { stomach: 'stomach', gut: 'gut', blood: 'blood', surface: 'membrane',
  pocket: 'membrane', motion: 'membrane', energy: 'membrane', signal: 'signal', heart: 'none' };

// Where the visitor stands at each station, and what the world is doing.
// Where the visitor stands at each station. The visitor is always at the room's origin looking towards -z,
// so a station is set by where the model is put, how big it is, and which half of the bilayer is taken away
// to open the view. Model y maps to world -z, so cutting on axis 1 clears the space between eye and subject.
export const SHOT = {
  surface: { scale: .024, at: [0, 0, 0],       put: [0, 1.00, -1.75], cut: [1, 1, -4], glass: 1,
             show: { mem: 1, skin: 1 } },
  pocket:  { scale: .052, at: [3.1, 3.6, 9.2], put: [0, 1.78, -1.66], cut: [1, 1, -4], glass: 1,
             show: { sticks: 1, ball: 1, dock: 1, wall: 1 } },
  energy:  { scale: .052, at: [3.1, 3.6, 9.2], put: [0, 1.78, -1.66], cut: [1, 1, -4], glass: 1,
             show: { sticks: 1, ball: 1, dock: 1, wall: 1 } },
  motion:  { scale: .062, at: [3.1, 3.6, 7.0], put: [0, 1.35, -1.75], cut: [1, 1, -4], glass: 1,
             show: { sticks: 1, ball: 1, wall: 1 } },
  stomach: { scale: .019, at: [0, -30, 0],     put: [0, 0.60, -2.35], cut: [0, 0, 0], glass: 1, show: {} },
  gut:     { scale: .026, at: [0, 0, 0],       put: [0, 1.05, -1.70], cut: [1, 1, -4], glass: 1, show: {} },
  blood:   { scale: .016, at: [0, 0, 0],       put: [0, 1.15, -1.90], cut: [0, 0, 0], glass: 1, show: {} },
  signal:  { scale: .018, at: [0, -10, -32],   put: [0, 1.20, -2.70], cut: [1, -1, -4], glass: 1, show: {}, spin: Math.PI },
  heart:   { scale: .018, at: [0, 0, 0],       put: [0, 1.10, -2.40], cut: [1, 1, -4], glass: 1,
             show: { mem: 1, skin: 1 } }
};


// What is labelled at each station. `fixed` means the name stays on screen; the rest appear when pointed at.
export function pinsFor(world, id) {
  if (world instanceof SignalWorld) return signalPins(world);
  if (world instanceof StomachWorld) return stomachPins(world);
  if (world instanceof BloodWorld) return bloodPins(world);
  if (world instanceof GutWorld) return gutPins(world);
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
    add(M.drug, 'Measured: carazolol', 'A β-blocker, in turquoise, exactly where the crystallographers found it. Its amine is 2.47 Å from Asp138.', { fixed: true, off: [0, -.34, 0] });
    add(world.dockCentre || M.drug, 'Computed: bisoprolol', 'In pink, the pose AutoDock Vina ranked best, at −7.72 kcal/mol. Its amine is 5.26 Å from Asp138, so it never makes the salt bridge. Compare the two and you can see the error for yourself.', { fixed: true, off: [0, .40, 0], care: true });
    add([0, 70, 0], 'This is one frozen pose', 'A crystal structure is an average over billions of molecules. The real complex moves; the next station shows that.', { care: true });
  }

  if (id === 'motion') {
    add(M.drug, 'The ligand', 'Held by the same contacts, but never still.', { fixed: true, off: [0, .34, 0] });
    add(M.asp138, 'Asp138', 'In a simulation this contact breaks and reforms. How often it holds across a trajectory is one way to judge a pose.');
    add([-14, 0, 6], 'This motion is measured, not invented', 'Each atom is moving by the amount the crystallographers refined for it. A B-factor of 30 means an RMS displacement of about 0.6 Å, and that is what you are seeing.', { fixed: true, off: [0, -.36, 0] });
    add([0, 70, 0], 'But it is not a simulation', 'Thermal displacement from B-factors is not molecular dynamics. It has no time axis and no correlation between atoms: real atoms move together, these move independently.', { care: true });
  }

  if (id === 'signal') {
    add(M.bottom, 'The inner face', 'Where helix six swings outward when the receptor is switched on, opening a slot for the G protein.', { fixed: true, off: [0, .36, 0] });
    add([30, -30, -70], 'Cyclic AMP', 'The second messenger. One activated receptor makes thousands of these, which is where the amplification in the cascade comes from. Real structure, C10H12N5O6P.', { fixed: true, off: [0, .34, 0] });
    add([-40, 40, -60], 'Where it goes', 'Cyclic AMP wakes protein kinase A, which phosphorylates the ion channels that set the pace of the heartbeat.', {});
    add([0, 70, 0], 'The G protein itself is not here', 'No structure of the active human β1 receptor with its Gs protein was reachable from this workspace, so the coupling step is described rather than shown. The receptor and the messenger are real; the step between them is not drawn.', { care: true });
  }
  return P;
}

// ---- The bloodstream: albumin, and the drug that is and is not bound to it.
export class BloodWorld extends World {
  async build() {
    const L = ENV.blood, lit = { fogNear: L.near, fogFar: L.far, fog: L.fog };
    const matte = MATTE(lit), waxy = WAXY(lit), polish = POLISH(lit);
    const A = read(await (await fetch('data/albumin.pdb' + (window.REV || '')))?.text?.() ?? '');
    this.prot = A;
    this.skin = surface(A, Object.assign({ colour: () => C.albumin, blob: 4, grow: .7, res: .7, keyPower: 1.35, ambPower: .42 }, matte));
    this.group.add(this.skin);

    const d = read(await (await fetch('data/bisoprolol.pdb' + (window.REV || ''))).text());
    const dc = a => elemColour(a.e, C.drug);
    const ao = occlusion(d, { cut: 7 });
    // seven molecules in the field of view: two held by the albumin, five free, which is near enough the real split
    this.drugs = new T.Group();
    const spots = [[26, -18, 10, 1], [-30, 14, -8, 1], [74, 36, 18, 0], [-80, -30, 40, 0],
                   [40, 86, -36, 0], [-54, 62, 66, 0], [86, -56, -44, 0]];
    this.free = [];
    for (const [x, y, z, bound] of spots) {
      const g = new T.Group();
      g.add(atoms(d, { ao, material: atomMaterial(Object.assign({ scale: .42 }, polish)), colour: dc }));
      g.add(bonds(d, Object.assign({ radius: .28, colour: dc }, polish)));
      g.position.set(x, y, z); g.rotation.set(x, y, z);
      g.userData.bound = !!bound; g.userData.home = g.position.clone(); g.userData.phase = Math.random() * 7;
      this.drugs.add(g); if (!bound) this.free.push(g);
    }
    this.group.add(this.drugs);
    this.marks = {
      albumin: [0, 0, 36], bound: spots[0].slice(0, 3), free: spots[2].slice(0, 3),
      siteI: [14, -12, 4], siteII: [-18, 10, -6]
    };
  }
  update(dt, now) {
    if (!this.free) return;
    for (const g of this.free) {           // the free drug drifts; the bound drug stays put
      const t = (now || 0) * .0004 + g.userData.phase, h = g.userData.home;
      g.position.set(h.x + Math.sin(t) * 6, h.y + Math.sin(t * 1.3 + 1) * 6, h.z + Math.cos(t * .8) * 6);
      g.rotation.y += dt * .25; g.rotation.x += dt * .17;
    }
  }
}

export function bloodPins(world) {
  const M = world.marks; if (!M) return [];
  return [
    { p: M.albumin, name: 'Albumin', sub: 'The most abundant protein in blood, and the one that carries whatever else needs carrying. Human serum albumin, PDB 1AO6.', kind: 'fact', fixed: true, off: [0, .45, 0] },
    { p: M.bound, name: 'Bound drug', sub: 'About three molecules in ten are held by albumin at any moment. These cannot leave the blood or reach a receptor.', kind: 'fact', fixed: true, off: [0, .32, 0] },
    { p: M.free, name: 'Free drug', sub: 'The other seven. Only free drug acts. Only free drug is cleared.', kind: 'fact', fixed: true, off: [0, .32, 0] },
    { p: M.siteI, name: 'Sudlow site I', sub: 'One of the two classic drug pockets on albumin, in subdomain IIA.', kind: 'fact' },
    { p: M.siteII, name: 'Sudlow site II', sub: 'The other, in subdomain IIIA. Most drugs prefer one or the other.', kind: 'fact' },
    { p: [0, 0, 120], name: 'The positions here are illustrative', sub: 'Albumin is real coordinates. Where each drug molecule sits is drawn to show the seven-to-three split, not computed.', kind: 'care' }
  ];
}

// ---- The duodenum: the same bilayer, without a receptor, and a drug crossing it.
export class GutWorld extends World {
  async build() {
    const L = ENV.mucosa, lit = { fogNear: L.near, fogFar: L.far, fog: L.fog };
    const matte = MATTE(lit), waxy = WAXY(lit), polish = POLISH(lit);
    this.lip = bilayer({ width: 190, depth: 190, seed: 23 });
    this.mem = atoms(this.lip, { ao: occlusion(this.lip, { cut: 9 }),
      material: atomMaterial(Object.assign({ scale: .8 }, waxy)), colour: LIPID_COLOUR(0x6fc9e8, 0xffc34d, 0xe0924a, 0xd4762e) });
    this.group.add(this.mem);
    const d = read(await (await fetch('data/bisoprolol.pdb' + (window.REV || ''))).text());
    const dc = a => elemColour(a.e, C.drug), ao = occlusion(d, { cut: 7 });
    this.drugs = new T.Group();
    // three molecules, caught at three stages of the crossing
    this.stages = [[-26, 8, 34], [4, -6, 2], [30, 10, -34]];
    for (const p of this.stages) {
      const g = new T.Group();
      g.add(atoms(d, { ao, material: atomMaterial(Object.assign({ scale: .42 }, polish)), colour: dc }));
      g.add(bonds(d, Object.assign({ radius: .28, colour: dc }, polish)));
      g.position.set(...p); this.drugs.add(g);
    }
    this.group.add(this.drugs);
    this.orig = this.mem.geometry.getAttribute('iPos').array.slice();
    this.marks = { lumen: [0, 10, 40], core: [34, 10, 0], cyto: [0, 10, -40],
      a: this.stages[0], b: this.stages[1], c: this.stages[2] };
    this.t0 = 0;
  }
  cut(axis, sign, at = -4) { MembraneWorld.prototype.cut.call(this, axis, sign, at); }
  only() { }
  glass() { }
  // One crossing takes about half a minute, and the molecule slows in the middle, where the grease is.
  update(dt, now) {
    if (!this.drugs) return;
    const T = 20000, kids = this.drugs.children;
    kids.forEach((g, i) => {
      let u = (((now || 0) / T) + i / kids.length) % 1;
      // ease through the core: most of the time is spent getting in and out of the greasy middle
      const e = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
      const z = 44 - e * 88;                               // from the gut side, through, and out
      const x = -26 + e * 56 + Math.sin(u * 12.6) * 3;
      const y = 8 + Math.sin(u * 9.4 + i) * 5;
      g.position.set(x, y, z);
      g.rotation.y += dt * .5; g.rotation.x += dt * .31;
    });
  }
}

export function gutPins(world) {
  const M = world.marks; if (!M) return [];
  return [
    { p: M.lumen, name: 'The gut side', sub: 'pH about six here. A larger share of the drug carries no charge at this pH, and the uncharged form is the one that can cross.', kind: 'fact', fixed: true, off: [0, .36, 0] },
    { p: M.a, name: 'Arriving', sub: 'Bisoprolol in the water outside the cell. Watch one molecule pass this point, then the next.', kind: 'fact' },
    { p: M.b, name: 'Crossing', sub: 'Inside the greasy middle. No pump is moving it; it dissolves through, which is why this is called passive diffusion.', kind: 'fact', fixed: true, off: [0, .34, 0] },
    { p: M.c, name: 'Through', sub: 'Out the other side, into the cell and on towards the blood. More than eight parts in ten of an oral dose make this journey.', kind: 'fact' },
    { p: M.core, name: 'The greasy middle', sub: 'A charged molecule will not come in here. That single fact explains most of what pH does to absorption.', kind: 'fact', fixed: true, off: [0, -.38, 0] },
    { p: [0, 0, 120], name: 'The crossing is drawn, not simulated', sub: 'The molecules move along a path I chose, slowing in the greasy middle because that is the slow step. It is not a simulation of this drug crossing this bilayer, and no rate should be read from it.', kind: 'care' }
  ];
}

// Copy one molecule many times, each with its own place and turn, into a single atom list.
function copies(A, places) {
  const out = [];
  for (const [x, y, z, rx, ry, rz, s = 1] of places) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    for (const a of A) {
      let px = a.x * s, py = a.y * s, pz = a.z * s;
      let t = py * cx - pz * sx; pz = py * sx + pz * cx; py = t;
      t = px * cy + pz * sy; pz = -px * sy + pz * cy; px = t;
      t = px * cz - py * sz; py = px * sz + py * cz; px = t;
      out.push({ e: a.e, x: px + x, y: py + y, z: pz + z, het: true, resn: a.resn, resi: a.resi, chain: a.chain, name: a.name });
    }
  }
  return out;
}
const rnd = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;

// ---- The stomach: a tablet coming apart in acid.
export class StomachWorld extends World {
  async build() {
    const L = ENV.lumen, lit = { fogNear: L.near, fogFar: L.far, fog: L.fog };
    const matte = MATTE(lit), waxy = WAXY(lit), polish = POLISH(lit);
    const d = read(await (await fetch('data/bisoprolol.pdb' + (window.REV || ''))).text());
    const w = read(await (await fetch('data/water.pdb' + (window.REV || ''))).text());
    const r = rnd(5);

    // the solid: molecules packed on a lattice, with the top face already losing some
    const solid = [], loose = [];
    for (let i = -4; i <= 4; i++) for (let j = -3; j <= 2; j++) for (let k = -4; k <= 4; k++) {
      const top = j === 2 || (j === 1 && r() < .45);
      const p = [i * 13.5 + (r() - .5) * 1.6, j * 11.5 - 18 + (r() - .5) * 1.6, k * 13.5 + (r() - .5) * 1.6,
                 r() * 6.3, r() * 6.3, r() * 6.3];
      if (top && r() < .55) continue;                       // dissolved away already
      (top ? loose : solid).push(p);
    }
    // and molecules that have left the surface entirely
    for (let n = 0; n < 26; n++)
      loose.push([(r() - .5) * 190, 20 + r() * 110, (r() - .5) * 190, r() * 6.3, r() * 6.3, r() * 6.3]);

    const dc = a => elemColour(a.e, C.drug), dim = a => elemColour(a.e, C.drugDeep);
    const S = copies(d, solid), F = copies(d, loose);
    this.tablet = atoms(S, { ao: occlusion(S, { cut: 8 }), material: atomMaterial(Object.assign({ scale: .62 }, polish)), colour: dim });
    this.looseMol = atoms(F, { ao: occlusion(F, { cut: 8 }), material: atomMaterial(Object.assign({ scale: .52 }, polish)), colour: dc });

    // water, in the quantity that makes the point: the drug is a rarity here
    const wp = [];
    for (let n = 0; n < 1100; n++) {
      const x = (r() - .5) * 230, y = (r() - .5) * 190 + 26, z = (r() - .5) * 230;
      if (Math.abs(x) < 62 && y < -4 && Math.abs(z) < 62) continue;     // not inside the tablet
      wp.push([x, y, z, r() * 6.3, r() * 6.3, r() * 6.3]);
    }
    const W = copies(w, wp);
    this.water = atoms(W, { ao: null, material: atomMaterial(Object.assign({ scale: .55 }, POLISH(lit))), colour: a => a.e === 'O' ? 0x4f9fd8 : 0xcfe4f2 });

    this.group.add(this.tablet, this.looseMol, this.water);
    this.marks = { tablet: [0, -30, 0], loose: loose[0].slice(0, 3), water: [70, 40, 40], acid: [-70, 50, -40] };
  }
  only() { } glass() { } cut() { }
}

export function stomachPins(world) {
  const M = world.marks; if (!M) return [];
  return [
    { p: M.tablet, name: 'The tablet', sub: 'Bisoprolol molecules packed solid. A tablet is mostly filler and binder; this is the drug inside it.', kind: 'fact', fixed: true, off: [0, .50, 0] },
    { p: M.loose, name: 'Dissolving', sub: 'Molecules leaving the surface one at a time. Nothing is absorbed until this has happened.', kind: 'fact', fixed: true, off: [0, .34, 0] },
    { p: M.water, name: 'Water', sub: 'Every speck is one water molecule. Right at the tablet face the drug is crowded; a few micrometres away it is one molecule among millions.', kind: 'fact', fixed: true, off: [0, .30, 0] },
    { p: M.acid, name: 'pH 1 to 3', sub: 'At this acidity the amine on bisoprolol is protonated and the molecule carries a charge. Charged molecules dissolve well and cross membranes badly.', kind: 'fact' },
    { p: [0, 150, 0], name: 'The packing is drawn', sub: 'Bisoprolol is a real molecule here, built and energy-minimised. How the molecules stack in a real tablet is not this; no crystal structure is being shown.', kind: 'care' }
  ];
}

// ---- Inside the cell: the receptor switched on, with the G protein docked underneath it.
export class SignalWorld extends World {
  async build() {
    const L = ENV.cell, lit = { fogNear: L.near, fogFar: L.far, fog: L.fog };
    const matte = MATTE(lit), waxy = WAXY(lit), polish = POLISH(lit);
    const all = read(await (await fetch('data/b1ar_active.pdb' + (window.REV || ''))).text());
    const rec = all.filter(a => a.chain === 'R' && !a.het);
    const ga = all.filter(a => a.chain === 'A'), gb = all.filter(a => a.chain === 'B'), gg = all.filter(a => a.chain === 'G');
    const iso = all.filter(a => a.resn === '5FW');
    this.rec = rec;

    const occ = footprint(rec, { zLo: -20, zHi: 20, clear: 5.0 });
    this.lip = bilayer({ width: 170, depth: 170, occupied: occ, seed: 17 });
    this.mem = atoms(this.lip, { ao: occlusion(this.lip, { cut: 9 }),
      material: atomMaterial(Object.assign({ scale: .8 }, waxy)), colour: LIPID_COLOUR() });
    this.orig = this.mem.geometry.getAttribute('iPos').array.slice();

    const skin = (A, col) => surface(A, Object.assign({ colour: () => col, blob: 4, grow: .62, res: .75 }, matte));
    this.skinR = skin(rec, C.receptor);
    this.skinA = skin(ga, C.gprotein);
    this.skinB = skin(gb, 0x3f86c8);
    this.skinG = skin(gg, 0x5fc47a);

    const ic = a => elemColour(a.e, C.camp);
    this.iso = new T.Group();
    this.iso.add(atoms(iso, { ao: occlusion(iso, { cut: 7 }), material: atomMaterial(Object.assign({ scale: .40 }, polish)), colour: ic }));
    this.iso.add(bonds(iso, Object.assign({ radius: .26, colour: ic }, polish)));

    // the resting position of helix six, as a ghost, so the swing can be seen rather than described
    const old = read(await (await fetch('data/b1ar.pdb' + (window.REV || ''))).text());
    const ghost = old.filter(a => !a.het && a.resi >= 1316 && a.resi <= 1354 && a.name === 'CA');
    this.ghost = atoms(ghost, { ao: null, material: atomMaterial(Object.assign({ scale: 1.5 }, lit)), colour: () => 0x6a7f94 });
    this.ghost.material.transparent = true; this.ghost.material.depthWrite = false;

    this.group.add(this.mem, this.skinR, this.skinA, this.skinB, this.skinG, this.iso, this.ghost);
    const mid = A => [0, 1, 2].map(k => A.reduce((t, a) => t + a['xyz'[k]], 0) / A.length);
    const tm6 = rec.filter(a => a.resi >= 282 && a.resi <= 292 && a.name === 'CA');
    this.marks = { ga: mid(ga), gb: mid(gb), gg: mid(gg), iso: mid(iso),
      tm6: tm6.length ? mid(tm6) : mid(rec), ghost: mid(ghost), rec: mid(rec) };
  }
  cut(axis, sign, at = -4) { MembraneWorld.prototype.cut.call(this, axis, sign, at); }
  only() { } glass() { }
}

export function signalPins(world) {
  const M = world.marks; if (!M) return [];
  const P = [];
  const add = (p, name, sub, o = {}) => { if (p) P.push(Object.assign({ p, name, sub, kind: o.care ? 'care' : 'fact' }, o)); };
  add(M.iso, 'Isoprenaline', 'The agonist, in the same pocket a β-blocker would fill. This is what the drug keeps out.', { fixed: true, off: [0, .40, 0] });
  add(M.tm6, 'Helix six, swung out', 'Measured from these two structures: 12.4 Å at the cytoplasmic end, tapering to under 1 Å at the other. The helix pivots rather than slides.', { fixed: true, off: [0, .36, 0] });
  add(M.ghost, 'Where helix six was', 'The grey trace is the same helix in the resting receptor. The gap between grey and violet is the whole of activation.', {});
  add(M.ga, 'Gs alpha', 'Docks into the opening helix six leaves behind, lets go of GDP, takes up GTP, and breaks away to switch on adenylyl cyclase.', { fixed: true, off: [0, .44, 0] });
  add(M.gb, 'G beta', 'Stays with gamma. The beta-gamma pair has signalling jobs of its own.', {});
  add(M.gg, 'G gamma', 'Anchored to the membrane by a lipid tail in life, though the tail is not resolved here.');
  add([0, 0, 110], 'This receptor is turkey, not human', 'No structure of the active human β1 receptor with Gs exists that I could reach. The turkey receptor is 81% identical to the human one across the aligned residues, and the two superpose to 1.21 Å over the helices that do not move, so the mechanism is sound. The sequence is not human.', { care: true });
  add([0, 0, 96], 'A nanobody has been removed', 'The deposited structure includes nanobody 35, used to hold the complex still for imaging. It is a laboratory tool, not part of the biology, so it is not shown.', { care: true });
  return P;
}
