// Molecular surface: a smooth skin around the atoms, with the shading of its own crevices baked in.
// The field is the Blinn form, so an atom on its own keeps exactly its van der Waals radius,
// and neighbouring atoms merge into one surface the way a solvent sees them.
import * as T from '../lib/three.min.js';
import { el, grid, LIGHT, LIGHT_UNIFORMS } from './mol.js';

export function density(A, o = {}) {
  const { res = .55, pad = 3.2, grow = .30, blob = 2.9, floorIso = .02 } = o;
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (const a of A) { const r = el(a.e)[0] + grow; x0 = Math.min(x0, a.x - r); y0 = Math.min(y0, a.y - r); z0 = Math.min(z0, a.z - r); x1 = Math.max(x1, a.x + r); y1 = Math.max(y1, a.y + r); z1 = Math.max(z1, a.z + r); }
  const org = [x0 - pad, y0 - pad, z0 - pad];
  const nx = Math.ceil((x1 + pad - org[0]) / res) + 1, ny = Math.ceil((y1 + pad - org[1]) / res) + 1, nz = Math.ceil((z1 + pad - org[2]) / res) + 1;
  const F = new Float32Array(nx * ny * nz);
  for (const a of A) {
    const R = el(a.e)[0] + grow, reach = R * Math.sqrt(1 + Math.log(1 / floorIso) / blob), k = blob / (R * R);
    const i0 = Math.max(0, Math.ceil((a.x - reach - org[0]) / res)), i1 = Math.min(nx - 1, Math.floor((a.x + reach - org[0]) / res));
    const j0 = Math.max(0, Math.ceil((a.y - reach - org[1]) / res)), j1 = Math.min(ny - 1, Math.floor((a.y + reach - org[1]) / res));
    const k0 = Math.max(0, Math.ceil((a.z - reach - org[2]) / res)), k1 = Math.min(nz - 1, Math.floor((a.z + reach - org[2]) / res));
    for (let k2 = k0; k2 <= k1; k2++) { const dz = org[2] + k2 * res - a.z, z2 = dz * dz;
      for (let j = j0; j <= j1; j++) { const dy = org[1] + j * res - a.y, yz = z2 + dy * dy, row = (k2 * ny + j) * nx;
        for (let i = i0; i <= i1; i++) { const dx = org[0] + i * res - a.x, d2 = yz + dx * dx;
          if (d2 > reach * reach) continue; F[row + i] += Math.exp(-k * d2 + blob); } } }
  }
  return { F, nx, ny, nz, res, org };
}

const at = (D, i, j, k) => D.F[(k * D.ny + j) * D.nx + i];
export function sample(D, x, y, z) {
  const fx = (x - D.org[0]) / D.res, fy = (y - D.org[1]) / D.res, fz = (z - D.org[2]) / D.res;
  const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
  if (i < 0 || j < 0 || k < 0 || i >= D.nx - 1 || j >= D.ny - 1 || k >= D.nz - 1) return 0;
  const u = fx - i, v = fy - j, w = fz - k, m = (a, b, t) => a + (b - a) * t;
  const c00 = m(at(D, i, j, k), at(D, i + 1, j, k), u), c10 = m(at(D, i, j + 1, k), at(D, i + 1, j + 1, k), u);
  const c01 = m(at(D, i, j, k + 1), at(D, i + 1, j, k + 1), u), c11 = m(at(D, i, j + 1, k + 1), at(D, i + 1, j + 1, k + 1), u);
  return m(m(c00, c10, v), m(c01, c11, v), w);
}

// Surface nets: one vertex per cell that the surface passes through, joined into quads.
// It gives a smoother skin than marching cubes and needs no lookup tables.
export function build(D, iso = 1) {
  const { nx, ny, nz, res, org } = D, idx = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const P = [], EDGE = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  const CO = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { const o = CO[c], f = at(D, i + o[0], j + o[1], k + o[2]); v[c] = f; if (f > iso) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of EDGE) {
      const fa = v[a], fb = v[b]; if ((fa > iso) === (fb > iso)) continue;
      const t = (iso - fa) / (fb - fa), A2 = CO[a], B2 = CO[b];
      sx += A2[0] + (B2[0] - A2[0]) * t; sy += A2[1] + (B2[1] - A2[1]) * t; sz += A2[2] + (B2[2] - A2[2]) * t; n++;
    }
    idx[(k * (ny - 1) + j) * (nx - 1) + i] = P.length / 3;
    P.push(org[0] + (i + sx / n) * res, org[1] + (j + sy / n) * res, org[2] + (k + sz / n) * res);
  }
  const I = [], cell = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) ? -1 : idx[(k * (ny - 1) + j) * (nx - 1) + i];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const f0 = at(D, i, j, k) > iso;
    if (i > 0 && j > 0 && (at(D, i, j, k + 1) > iso) !== f0) quad(cell(i, j, k), cell(i - 1, j, k), cell(i - 1, j - 1, k), cell(i, j - 1, k), f0);
    if (i > 0 && k > 0 && (at(D, i, j + 1, k) > iso) !== f0) quad(cell(i, j, k), cell(i, j, k - 1), cell(i - 1, j, k - 1), cell(i - 1, j, k), f0);
    if (j > 0 && k > 0 && (at(D, i + 1, j, k) > iso) !== f0) quad(cell(i, j, k), cell(i, j - 1, k), cell(i, j - 1, k - 1), cell(i, j, k - 1), f0);
  }
  return { positions: new Float32Array(P), indices: I.length > 65535 ? new Uint32Array(I) : new Uint16Array(I) };
}

// Normals straight from the slope of the field: smoother than averaging triangle normals.
export function normals(D, P) {
  const N = new Float32Array(P.length), h = D.res * .9;
  for (let n = 0; n < P.length; n += 3) {
    const x = P[n], y = P[n + 1], z = P[n + 2];
    let gx = sample(D, x - h, y, z) - sample(D, x + h, y, z), gy = sample(D, x, y - h, z) - sample(D, x, y + h, z), gz = sample(D, x, y, z - h) - sample(D, x, y, z + h);
    const L = Math.hypot(gx, gy, gz) || 1; N[n] = gx / L; N[n + 1] = gy / L; N[n + 2] = gz / L;
  }
  return N;
}

// How much sky each point of the skin can see: rays into the hemisphere, blocked where the field is solid.
// This is what puts real shadow into the grooves and the mouth of a pocket.
export function skyview(D, P, N, o = {}) {
  const { rays = 16, steps = [0.9, 1.6, 2.6, 4.0, 6.0, 8.8, 12.5], iso = 1, floor = .035, contrast = 1.45, fall = 6 } = o;
  const dirs = [], gr = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < rays; i++) { const y = 1 - (i + .5) / rays, r = Math.sqrt(Math.max(0, 1 - y * y)), th = gr * i; dirs.push([Math.cos(th) * r, y, Math.sin(th) * r]); }
  const near = steps.map(s => Math.exp(-s / fall));          // a blocker close to the surface darkens it most
  const raw = new Float32Array(P.length / 3);
  for (let n = 0, m = 0; n < P.length; n += 3, m++) {
    const nx = N[n], ny = N[n + 1], nz = N[n + 2];
    const px = P[n] + nx * .35, py = P[n + 1] + ny * .35, pz = P[n + 2] + nz * .35;
    let ax = Math.abs(nx) < .9 ? 1 : 0, ay = 1 - ax;
    let tx = ay * nz, ty = -ax * nz, tz = ax * ny - ay * nx;
    const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    let open = 0;
    for (const d of dirs) {
      const dx = tx * d[0] + nx * d[1] + bx * d[2], dy = ty * d[0] + ny * d[1] + by * d[2], dz = tz * d[0] + nz * d[1] + bz * d[2];
      let hit = 0;
      for (let k = 0; k < steps.length; k++) {               // the first thing the ray meets is what shades this point
        const s = steps[k];
        if (sample(D, px + dx * s, py + dy * s, pz + dz * s) > iso) { hit = near[k]; break; }
      }
      open += (1 - hit) * Math.max(d[1], .05);               // rays near the normal matter more, as diffuse light does
    }
    raw[m] = open;
  }
  const srt = Float32Array.from(raw).sort(), lo = srt[Math.floor(srt.length * .01)], hi = srt[Math.floor(srt.length * .98)] || 1;
  for (let m = 0; m < raw.length; m++) { const u = Math.min(1, Math.max(0, (raw[m] - lo) / Math.max(hi - lo, 1e-6))); raw[m] = floor + (1 - floor) * Math.pow(u, contrast); }
  return raw;
}

const VERT = /* glsl */`
attribute float aAo; attribute vec3 aCol;
varying vec3 vN, vW, vCol; varying float vAo, vD;
void main() {
  vCol = aCol; vAo = aAo;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vW = (modelMatrix * vec4(position, 1.0)).xyz; vD = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */`
precision highp float;
uniform vec3 uEye; uniform float uOpacity;
${LIGHT}
varying vec3 vN, vW, vCol; varying float vAo, vD;
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vW);
  if (!gl_FrontFacing) n = -n;
  vec3 lit = depthCue(shadeLit(vCol, n, v, max(dot(n, v), 0.0), vAo, litBy(vW, n, dot(n, normalize(KEYDIR)))), vD);
  gl_FragColor = vec4(lit, uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function surfaceMaterial(o = {}) {
  const op = o.opacity ?? 1;
  const m = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: o.side ?? T.DoubleSide,
    transparent: op < 1, depthWrite: op >= 1, uniforms: Object.assign({ uEye: { value: new T.Vector3() }, uOpacity: { value: op } }, LIGHT_UNIFORMS(o)) });
  m.onBeforeRender = (r, s, cam) => cam.getWorldPosition(m.uniforms.uEye.value);
  return m;
}

// Everything together: atoms in, a finished skin out.
export function surface(A, o = {}) {
  const t0 = performance.now();
  const D = density(A, o), iso = o.iso ?? 1;
  const { positions, indices } = build(D, iso);
  const N = normals(D, positions);
  const ao = o.ao === false ? null : skyview(D, positions, N, o);
  const G = grid(A, 8), col = new Float32Array(positions.length), c = new T.Color();
  const colour = o.colour ?? (a => el(a.e)[1]);
  for (let n = 0; n < positions.length; n += 3) {
    const x = positions[n], y = positions[n + 1], z = positions[n + 2];
    let best = -1, bd = 1e9;
    for (const m of G.near(x, y, z, 8)) { const a = A[m], d = (a.x - x) ** 2 + (a.y - y) ** 2 + (a.z - z) ** 2; if (d < bd) { bd = d; best = m; } }
    c.set(best >= 0 ? colour(A[best], best) : 0x888888); col[n] = c.r; col[n + 1] = c.g; col[n + 2] = c.b;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(positions, 3));
  g.setAttribute('normal', new T.BufferAttribute(N, 3));
  g.setAttribute('aCol', new T.BufferAttribute(col, 3));
  g.setAttribute('aAo', new T.BufferAttribute(ao || new Float32Array(positions.length / 3).fill(1), 1));
  g.setIndex(new T.BufferAttribute(indices, 1));
  g.computeBoundingSphere();
  const mesh = new T.Mesh(g, o.material ?? surfaceMaterial(o));
  // a transparent surface should not black out what is behind it, so only an opaque one casts
  if ((o.opacity ?? 1) > .92) mesh.userData.depth = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader:
    'precision highp float; varying vec3 vN, vW, vCol; varying float vAo, vD; void main(){ gl_FragColor = vec4(gl_FragCoord.z, 0.0, 0.0, 1.0); }',
    side: o.side ?? T.DoubleSide, uniforms: o.material ? o.material.uniforms : surfaceMaterial(o).uniforms });
  mesh.userData = Object.assign(mesh.userData || {}, { ms: Math.round(performance.now() - t0), vertices: positions.length / 3, triangles: indices.length / 3, grid: [D.nx, D.ny, D.nz] });
  return mesh;
}
