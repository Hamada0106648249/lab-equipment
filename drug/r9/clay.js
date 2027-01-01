// Smooth bodies for the things on this page that are drawn and not measured. A body is a handful of round pieces that run
// into each other, and the skin over them is laid once, at the start, as a mesh of triangles. Nothing here comes from a file
// of coordinates: whoever wants to know what one of these bodies is made of finds all of it in the list that describes it.
import * as THREE from 'three';

const { hypot, max, min, abs, exp } = Math;
// how far a point is outside a piece; below 0 inside it. { at, r: [x, y, z] } is an egg, { from, to, r: [a, b] } a rod with round ends
function far(k, x, y, z) {
  if (k.at) {
    const a = x - k.at[0], b = y - k.at[1], c = z - k.at[2], [p, q, s] = k.r, u = hypot(a / p, b / q, c / s), v = hypot(a / (p * p), b / (q * q), c / (s * s));
    return v < 1e-9 ? -min(p, q, s) : u * (u - 1) / v;
  }
  const [fx, fy, fz] = k.from, dx = k.to[0] - fx, dy = k.to[1] - fy, dz = k.to[2] - fz, t = min(1, max(0, ((x - fx) * dx + (y - fy) * dy + (z - fz) * dz) / (dx * dx + dy * dy + dz * dz)));
  return hypot(x - fx - dx * t, y - fy - dy * t, z - fz - dz * t) - (k.r[0] + (k.r[1] - k.r[0]) * t);
}
// the whole body. soft: how far the pieces run into each other, in metres. A piece with cut: true is taken away from what came before it
function body(pieces, soft) {
  return (x, y, z) => {
    let d = 1e3;
    for (const k of pieces) {
      const e = far(k, x, y, z), w = k.soft ?? soft;
      if (k.cut) { const h = max(w - abs(d + e), 0) / w; d = max(d, -e) + h * h * w / 4; } else { const h = max(w - abs(d - e), 0) / w; d = min(d, e) - h * h * w / 4; }
    }
    return d;
  };
}

// pieces: as above, each with its colour. cell: metres between two corners of the net
export function clay(pieces, { soft = 0.03, cell = 0.012 } = {}) {
  const d = body(pieces, soft), box = new THREE.Box3(), v = new THREE.Vector3(), solid = pieces.filter(k => !k.cut);
  for (const k of solid) for (const [c, r] of k.at ? [[k.at, k.r]] : [[k.from, Array(3).fill(k.r[0])], [k.to, Array(3).fill(k.r[1])]]) for (const s of [-1, 1]) box.expandByPoint(v.set(c[0] + s * r[0], c[1] + s * r[1], c[2] + s * r[2]));
  box.expandByScalar(cell * 2);
  const size = box.getSize(new THREE.Vector3()), N = [size.x, size.y, size.z].map(s => Math.ceil(s / cell) + 1), [nx, ny, nz] = N, { x: ox, y: oy, z: oz } = box.min;
  const value = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) value[id(i, j, k)] = d(ox + i * cell, oy + j * cell, oz + k * cell);

  // one corner of the skin in every cell that the surface passes through, in the middle of where it crosses the edges of the cell
  const corner = new Int32Array(nx * ny * nz).fill(-1), pos = [], index = [], EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map(q => value[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); let n = 0, x = 0, y = 0, z = 0;
    for (const [a, b] of EDGES) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    if (n) { corner[id(i, j, k)] = pos.length / 3; pos.push(ox + (i + x / n) * cell, oy + (j + y / n) * cell, oz + (k + z / n) * cell); }
  }
  const quad = (a, b, c, e, turn) => { if (turn) index.push(a, c, b, a, e, c); else index.push(a, b, c, a, c, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = value[id(i, j, k)] < 0;
    if (here !== value[id(i + 1, j, k)] < 0) quad(corner[id(i, j - 1, k - 1)], corner[id(i, j, k - 1)], corner[id(i, j, k)], corner[id(i, j - 1, k)], !here);
    if (here !== value[id(i, j + 1, k)] < 0) quad(corner[id(i - 1, j, k - 1)], corner[id(i - 1, j, k)], corner[id(i, j, k)], corner[id(i, j, k - 1)], !here);
    if (here !== value[id(i, j, k + 1)] < 0) quad(corner[id(i - 1, j - 1, k)], corner[id(i, j - 1, k)], corner[id(i, j, k)], corner[id(i - 1, j, k)], !here);
  }
  // each corner is brought onto the surface itself, looks straight out of it, and has the colour of the piece it lies on
  const n = pos.length / 3, out = { position: Float32Array.from(pos), normal: new Float32Array(n * 3), colour: new Float32Array(n * 3), index: Uint32Array.from(index), pieces }, e = cell * 0.4, c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    for (let pass = 0; pass < 2; pass++) {
      v.set(d(x + e, y, z) - d(x - e, y, z), d(x, y + e, z) - d(x, y - e, z), d(x, y, z + e) - d(x, y, z - e)).normalize();
      if (!pass) { const t = max(-cell / 2, min(cell / 2, d(x, y, z))); x -= v.x * t; y -= v.y * t; z -= v.z * t; }
    }
    out.position.set([x, y, z], i * 3); out.normal.set([v.x, v.y, v.z], i * 3);
    let R = 0, G = 0, B = 0, all = 0;
    for (const k of solid) { const w = exp(-max(0, far(k, x, y, z)) / (cell * 0.45)); c.set(k.colour ?? 0xffffff); R += c.r * w; G += c.g * w; B += c.b * w; all += w; }
    out.colour.set([R / all, G / all, B / all], i * 3);
  }
  return out;
}

// where a ray meets the skin: metres along the ray, or Infinity. place(i, out): where corner i is, if the body has changed its form
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), at = new THREE.Vector3();
export function meet(skin, ray, place = (i, o) => o.fromArray(skin.position, i * 3)) {
  let least = Infinity;
  const { index } = skin;
  for (let i = 0; i < index.length; i += 3) if (ray.intersectTriangle(place(index[i], a), place(index[i + 1], b), place(index[i + 2], c), true, at)) least = min(least, at.distanceTo(ray.origin));
  return least;
}
