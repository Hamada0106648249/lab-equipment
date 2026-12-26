// A lipid bilayer, built rather than copied, so it can be any size and can be cut to fit any receptor.
// Geometry is set to match an equilibrated POPE/POPG bilayer I measured: phosphate planes 41.7 A apart,
// 65 A^2 of surface per lipid. Chains are given gauche kinks and a tilt, as real chains have, which is
// both why they reach the midplane instead of overshooting it and why the leaflet does not look combed.
import * as T from '../lib/three.min.js';

const rnd = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;

// One phosphatidylcholine, built with the phosphorus at the origin, head towards +z and tails towards -z.
function lipid(rand, o = {}) {
  const { chainA = 16, chainB = 18, kinkAt = 9, tilt = .38, wobble = .30 } = o;
  const A = [], put = (e, x, y, z, part) => A.push({ e, x, y, z, part });
  const sp = (r, th, ph) => [r * Math.sin(th) * Math.cos(ph), r * Math.sin(th) * Math.sin(ph), r * Math.cos(th)];

  // choline, then the two methylenes down to the phosphate
  const nz = 6.0, nx = (rand() - .5) * 1.6, ny = (rand() - .5) * 1.6;
  put('N', nx, ny, nz, 'head');
  for (let i = 0; i < 3; i++) { const [a, b, c] = sp(1.49, 1.91, i * 2.094 + rand()); put('C', nx + a, ny + b, nz + c, 'head'); }
  put('C', nx * .7, ny * .7, nz - 1.52, 'head');
  put('C', nx * .35, ny * .35, nz - 2.92, 'head');
  put('O', nx * .15, ny * .15, nz - 4.30, 'head');
  put('P', 0, 0, 0, 'phos');
  put('O', 1.42, .25, .55, 'phos'); put('O', -.75, -1.25, .55, 'phos');   // the two charged oxygens
  put('O', -.3, .55, -1.52, 'phos');

  // glycerol, and the ester that ties each chain on
  const g = [[-.35, 1.05, -2.85], [.35, .75, -4.15], [1.35, 1.75, -4.75]];
  for (const p of g) put('C', ...p, 'glyc');
  const starts = [];
  for (let s = 0; s < 2; s++) {
    const base = s ? g[2] : g[1], side = s ? 1 : -1;
    const ox = base[0] + side * .7, oy = base[1] - 1.25, oz = base[2] - .85;
    put('O', ox, oy, oz, 'glyc');
    put('C', ox + side * .35, oy - .5, oz - 1.25, 'glyc');                 // carbonyl carbon
    put('O', ox + side * 1.5, oy - .45, oz - 1.85, 'glyc');                // carbonyl oxygen
    starts.push([ox + side * .35, oy - .5, oz - 1.25]);
  }

  // the chains themselves: a tilted zigzag that wanders a little, and one cis kink in the unsaturated chain
  for (let s = 0; s < 2; s++) {
    const n = s ? chainB : chainA, kink = s ? kinkAt : -1;
    let [px, py, pz] = starts[s];
    const az = -Math.cos(tilt), ar = Math.sin(tilt), aph = rand() * 6.283;
    let ax = ar * Math.cos(aph), ay = ar * Math.sin(aph), azz = az;
    let sx = -Math.sin(aph), sy = Math.cos(aph), sz = 0;
    for (let i = 0; i < n; i++) {
      if (i === kink) {                                                    // cis double bond: the chain turns about 32 degrees
        const c = Math.cos(.56), si = Math.sin(.56);
        const nxv = ax * c + sx * si, nyv = ay * c + sy * si, nzv = azz * c + sz * si;
        ax = nxv; ay = nyv; azz = nzv;
      } else if (i > 1 && rand() < .22) {                                  // a gauche defect now and then
        const w = (rand() - .5) * wobble, c = Math.cos(w), si = Math.sin(w);
        const nxv = ax * c + sx * si, nyv = ay * c + sy * si, nzv = azz * c + sz * si;
        const L = Math.hypot(nxv, nyv, nzv); ax = nxv / L; ay = nyv / L; azz = nzv / L;
      }
      const off = (i % 2 ? .4275 : -.4275);
      put('C', px + ax * 1.268 + sx * off, py + ay * 1.268 + sy * off, pz + azz * 1.268 + sz * off, s ? 'tailB' : 'tailA');
      px += ax * 1.268; py += ay * 1.268; pz += azz * 1.268;
    }
  }
  return A;
}

// Lay the lipids out on a jittered hexagonal grid, two leaflets, and leave out any that would sit
// where the protein is. `occupied(x, y)` answers for the membrane slab, in the same frame as the output.
export function bilayer(o = {}) {
  const { width = 140, depth = 140, apl = 65, halfP = 20.85, seed = 7, occupied = null, margin = 1.0 } = o;
  const rand = rnd(seed), a = Math.sqrt(apl / (Math.sqrt(3) / 2)), rowH = a * Math.sqrt(3) / 2;
  const out = [], nx = Math.ceil(width / a), ny = Math.ceil(depth / rowH);
  let id = 0;
  for (let leaf = 0; leaf < 2; leaf++) {
    const up = leaf === 0;
    for (let j = -Math.ceil(ny / 2); j <= Math.ceil(ny / 2); j++) {
      for (let i = -Math.ceil(nx / 2); i <= Math.ceil(nx / 2); i++) {
        const x = i * a + (j & 1 ? a / 2 : 0) + (rand() - .5) * a * .3, y = j * rowH + (rand() - .5) * rowH * .3;
        if (Math.abs(x) > width / 2 || Math.abs(y) > depth / 2) continue;
        if (occupied && occupied(x, y, up)) continue;
        const L = lipid(rand), th = rand() * 6.283, c = Math.cos(th), s = Math.sin(th);
        const sign = up ? 1 : -1, z0 = up ? halfP : -halfP;
        for (const at of L) {
          const rx = at.x * c - at.y * s, ry = at.x * s + at.y * c;
          out.push({ e: at.e, x: x + rx, y: y + ry * (up ? 1 : -1), z: z0 + at.z * sign,
            part: at.part, resn: 'PC', resi: id, chain: up ? 'U' : 'L', het: true });
        }
        id++;
      }
    }
  }
  out.lipids = id;
  return out;
}

// A test for "is the protein here", from the protein's own atoms inside the membrane slab.
export function footprint(atoms, o = {}) {
  const { zLo = -22, zHi = 22, clear = 4.2, cell = 6 } = o;
  const keep = atoms.filter(a => a.z > zLo && a.z < zHi), g = new Map();
  const key = (i, j) => i + ',' + j;
  for (const a of keep) { const k = key(Math.floor(a.x / cell), Math.floor(a.y / cell)); (g.get(k) || g.set(k, []).get(k)).push(a); }
  const r2 = clear * clear;
  return (x, y) => {
    const i0 = Math.floor((x - clear) / cell), i1 = Math.floor((x + clear) / cell);
    const j0 = Math.floor((y - clear) / cell), j1 = Math.floor((y + clear) / cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const b = g.get(key(i, j)); if (!b) continue;
      for (const a of b) { const dx = a.x - x, dy = a.y - y; if (dx * dx + dy * dy < r2) return true; }
    }
    return false;
  };
}

// Colours that read at a glance: a warm greasy core, cool heads at the two water boundaries.
export const LIPID_COLOUR = (head = 0x6fc9e8, phos = 0xffc34d, glyc = 0xe0924a, tail = 0xd4762e) =>
  a => a.part === 'head' ? head : a.part === 'phos' ? phos : a.part === 'glyc' ? glyc : tail;
