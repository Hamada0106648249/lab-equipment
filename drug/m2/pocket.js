// The binding pocket station: the human beta1 receptor in a lipid bilayer, and the ligands you dock by hand.
//
// Everything in the model group is in angstrom, in the coordinate frame of the deposited structure, so a
// distance measured here is a distance in the real structure. The group's scale is how many metres one
// angstrom becomes in the room, and that is the only place scale is applied.
import * as THREE from 'three';
import { parsePDB, occlusion, atomsMesh, bondsMesh, el, grid, centreOf } from './mol.js';
import { register } from '../m1-2/interactive.js';

export const GREY = 0x95a1ab;
export const HELIX = [0xe4572e, 0xf4a300, 0x3fa34d, 0x2bb7b0, 0x3a7bd5, 0x7a5cc4, 0xd4467f];
const POCKET_LINING = 0xd8c89a, KEY_RESIDUE = 0x2bb7b0, CRYSTAL = 0x7fe0d4;

export async function loadStation(base = '../data') {
  const get = async (f, json = false) => {
    const r = await fetch(`${base}/${f}`, { cache: 'force-cache' });
    if (!r.ok) throw new Error(`${f} did not arrive (${r.status})`);
    return json ? r.json() : r.text();
  };
  const [pdb, meta, cara, biso] = await Promise.all([
    get('b1ar.pdb'), get('pocket.json', true), get('carazolol.pdb'), get('bisoprolol.pdb'),
  ]);
  const protein = parsePDB(pdb).filter(a => !a.het);
  for (const a of protein) a.resi -= meta.offset;                  // the file counts from 1054; teaching uses the real numbers
  return { protein, meta, carazolol: parsePDB(cara), bisoprolol: parsePDB(biso) };
}

// which helix a residue belongs to, or -1
export const helixOf = (meta, resi) => meta.helices.findIndex(h => resi >= h.a && resi <= h.b);

export function buildStation(data, { scale }) {
  const { protein, meta } = data;
  const model = new THREE.Group();
  model.name = 'receptor and membrane';
  model.scale.setScalar(scale);

  // ---- the receptor, space filling. Its own crevices are shaded by occlusion computed once here.
  const ao = occlusion(protein);
  const colour = new Array(protein.length).fill(GREY);
  const receptor = atomsMesh(protein, { ao, family: 'protein', colour: (a, i) => colour[i] ?? GREY });
  receptor.name = 'receptor';
  model.add(receptor);

  // the colour attribute is rewritten in place when the step changes; no shader needs to know
  const colourAttr = receptor.geometry.getAttribute('iCol'), tmp = new THREE.Color();
  const paint = fn => {
    for (let i = 0; i < protein.length; i++) {
      tmp.set(fn(protein[i], i) ?? GREY);
      colourAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    colourAttr.needsUpdate = true;
  };

  // ---- the bilayer, generated to measured geometry rather than copied from a deposited patch
  const membrane = buildMembrane(protein, meta);
  model.add(membrane);

  // ---- the crystallographic pose, shown only when it is being compared against
  const crystal = stick(data.carazolol, { colour: () => CRYSTAL, atomScale: 0.22, bondRadius: 0.13 });
  crystal.name = 'the crystal pose';
  crystal.visible = false;
  model.add(crystal);

  return { model, receptor, membrane, crystal, paint, protein, meta };
}

// A ligand you can pick up: ball and stick, at true size, in the receptor's own frame.
// The geometry is centred on the molecule, so the group's position is where the molecule actually is.
// Its origin is remembered, because moving the group back there puts the ligand exactly on the deposited pose.
export function ligand(atoms, { name, carbon = 0xf2f4f6 }) {
  const g = new THREE.Group();
  g.name = name;
  const c = centreOf(atoms);
  const local = atoms.map(a => ({ ...a, x: a.x - c.x, y: a.y - c.y, z: a.z - c.z }));
  g.add(stick(local, { colour: a => (a.e === 'C' ? carbon : el(a.e)[1]) }));
  g.userData.atoms = local;
  g.userData.origin = c.clone();
  g.position.copy(c);
  return g;
}

function stick(atoms, { colour = a => el(a.e)[1], atomScale = 0.30, bondRadius = 0.19 } = {}) {
  const g = new THREE.Group();
  g.add(atomsMesh(atoms, { family: 'stick', scale: atomScale, colour, contact: 0 }));
  g.add(bondsMesh(atoms, { radius: bondRadius, colour, family: 'stick' }));
  return g;
}

// ---- the bilayer
// Head groups sit at the measured phosphate-to-phosphate separation, tails fill the hydrophobic belt, and the
// lipids are left out wherever the receptor already occupies the space.
function buildMembrane(protein, meta, { radius = 31, perLipid = 65 } = {}) {
  const half = meta.membrane.headToHead / 2, belt = meta.membrane.belt / 2;
  const step = Math.sqrt(perLipid), wall = protein.filter(a => Math.abs(a.z) < belt + 4), G = grid(wall, 8);
  // One bead per head group, wide enough to cover the area a lipid really occupies. Rows are offset and
  // every lipid is tilted a little, because a bilayer on a square grid reads as brickwork.
  const headR = step * 0.60, beads = [];
  const rows = Math.ceil(2 * radius / (step * 0.87));
  for (let r = 0; r <= rows; r++)
    for (let c = -radius / step - 1; c <= radius / step + 1; c++) {
      const y0 = -radius + r * step * 0.87, x0 = c * step + (r % 2 ? step / 2 : 0);
      const jx = x0 + (Math.random() - 0.5) * step * 0.3, jy = y0 + (Math.random() - 0.5) * step * 0.3;
      if (Math.hypot(jx, jy) > radius) continue;
      let blocked = false;
      for (const i of G.near(jx, jy, 0, 8)) {
        const a = wall[i];
        if (a && Math.hypot(a.x - jx, a.y - jy) < headR + 1.0) { blocked = true; break; }
      }
      if (blocked) continue;
      for (const side of [1, -1]) {
        const turn = Math.random() * Math.PI * 2, tiltX = Math.cos(turn) * 1.3, tiltY = Math.sin(turn) * 1.3;
        beads.push({ x: jx, y: jy, z: side * half, e: 'HEAD', r: headR * (0.92 + Math.random() * 0.16) });
        for (const arm of [-1, 1]) {
          const ax = Math.cos(turn + Math.PI / 2) * 1.75 * arm, ay = Math.sin(turn + Math.PI / 2) * 1.75 * arm;
          for (let k = 0; k < 4; k++) {
            const t = k + 1;
            beads.push({
              x: jx + ax + tiltX * t * 0.42, y: jy + ay + tiltY * t * 0.42,
              z: side * (belt - 0.4 - k * (belt - 2.2) / 3.1),
              e: 'TAIL', r: 2.55 - k * 0.12,
            });
          }
        }
      }
    }
  const head = new THREE.Color(0x58b0dc), tail = new THREE.Color(0xc87f44);
  const mesh = atomsMesh(beads, {
    family: 'lipid', radius: b => b.r, colour: b => (b.e === 'HEAD' ? head : tail),
    ao: Float32Array.from(beads, b => (b.e === 'HEAD' ? 0.95 : 0.55)),
  });
  mesh.name = 'lipid bilayer';
  mesh.userData.count = beads.length;
  return mesh;
}

// ---- the pocket, as the shell's interaction layer sees it
export function pocketMarkers(station, { onSelect } = {}) {
  const { protein, meta, model } = station;
  const want = new Set(meta.pocket.residues.map(r => r.resi));
  const byRes = new Map();
  protein.forEach((a, i) => { if (want.has(a.resi)) (byRes.get(a.resi) || byRes.set(a.resi, []).get(a.resi)).push(i); });
  const out = [];
  for (const r of meta.pocket.residues) {
    const idx = byRes.get(r.resi) || [];
    if (!idx.length) continue;
    const c = new THREE.Vector3();
    for (const i of idx) c.add(new THREE.Vector3(protein[i].x, protein[i].y, protein[i].z));
    c.divideScalar(idx.length);
    out.push({ ...r, at: c, key: meta.pocket.key.includes(r.resi), atoms: idx });
  }
  return out;
}

export { POCKET_LINING, KEY_RESIDUE, CRYSTAL };
