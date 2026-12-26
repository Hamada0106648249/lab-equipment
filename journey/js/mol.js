// Molecules: reading structures, ambient occlusion, and the atom renderer.
// Atoms are drawn as true spheres: one flat square per atom, and the fragment shader
// intersects the view ray with the sphere and writes its own depth. No facets at any distance.
import * as T from '../lib/three.min.js';
import { SHADOW_GLSL } from './shadow.js';

// van der Waals radius in angstrom, colour
export const EL = {
  H: [1.10, 0xe8e8e8], C: [1.70, 0x8d97a2], N: [1.55, 0x3f74d6], O: [1.52, 0xd84a3c], S: [1.80, 0xe0b53a],
  P: [1.80, 0xe08a2e], F: [1.47, 0x74cf57], CL: [1.75, 0x4bbf52], BR: [1.85, 0xa6603a], I: [1.98, 0x8b57c4],
  NA: [2.27, 0x9b6fd4], K: [2.75, 0x8e55c0], MG: [1.73, 0x3fc987], CA: [2.31, 0x35b86f], ZN: [1.39, 0x8392a0],
  FE: [2.00, 0xc0533a], SE: [1.90, 0xdd8b3a]
};
const DEF = [1.70, 0x8d97a2];
export const el = s => EL[s] || DEF;

// ---- reading structures -------------------------------------------------
export function parsePDB(text, o = {}) {
  const { water = false, hydrogen = false, chains = null } = o, A = [];
  for (const line of text.split('\n')) {
    const rec = line.slice(0, 6);
    if (rec !== 'ATOM  ' && rec !== 'HETATM') continue;
    const alt = line[16]; if (alt !== ' ' && alt !== 'A') continue;
    const resn = line.slice(17, 20).trim(), chain = line[21];
    if (!water && (resn === 'HOH' || resn === 'DOD' || resn === 'WAT')) continue;
    if (chains && !chains.includes(chain)) continue;
    let e = line.slice(76, 78).trim().toUpperCase();
    if (!e) { const n = line.slice(12, 16).trim(); e = /^\d/.test(n) ? n[1] : n[0]; }
    if (!hydrogen && e === 'H') continue;
    A.push({ x: +line.slice(30, 38), y: +line.slice(38, 46), z: +line.slice(46, 54), e,
      name: line.slice(12, 16).trim(), resn, resi: +line.slice(22, 26), chain, het: rec === 'HETATM', b: +line.slice(60, 66) || 0 });
  }
  return A;
}

// mmCIF: only the atom_site loop is read, which is all a picture needs
export function parseCIF(text, o = {}) {
  const { water = false, hydrogen = false, chains = null, model = 1 } = o, A = [], L = text.split('\n');
  let i = 0, col = null, keys = [];
  for (; i < L.length; i++) if (L[i].startsWith('_atom_site.')) break;
  if (i >= L.length) return A;
  for (; i < L.length && L[i].startsWith('_atom_site.'); i++) keys.push(L[i].trim().slice(11));
  col = Object.fromEntries(keys.map((k, n) => [k, n]));
  const g = (f, k) => { const n = col[k]; return n === undefined ? '' : f[n]; };
  for (; i < L.length; i++) {
    const s = L[i];
    if (!s || s[0] === '#' || s.startsWith('loop_') || s[0] === '_') break;
    const f = s.match(/'[^']*'|"[^"]*"|\S+/g); if (!f || f.length < keys.length) continue;
    const un = v => v && v[0] === "'" || v && v[0] === '"' ? v.slice(1, -1) : v;
    if (+g(f, 'pdbx_PDB_model_num') > model) break;
    const alt = g(f, 'label_alt_id'); if (alt !== '.' && alt !== '?' && alt !== 'A') continue;
    const resn = un(g(f, 'auth_comp_id') || g(f, 'label_comp_id')), chain = un(g(f, 'auth_asym_id') || g(f, 'label_asym_id'));
    if (!water && (resn === 'HOH' || resn === 'DOD' || resn === 'WAT')) continue;
    if (chains && !chains.includes(chain)) continue;
    const e = (g(f, 'type_symbol') || '').toUpperCase();
    if (!hydrogen && e === 'H') continue;
    A.push({ x: +g(f, 'Cartn_x'), y: +g(f, 'Cartn_y'), z: +g(f, 'Cartn_z'), e,
      name: un(g(f, 'auth_atom_id') || g(f, 'label_atom_id')), resn, resi: +(g(f, 'auth_seq_id') || g(f, 'label_seq_id')),
      chain, het: g(f, 'group_PDB') === 'HETATM', b: +g(f, 'B_iso_or_equiv') || 0 });
  }
  return A;
}

export const read = (text, o) => text.includes('_atom_site.') ? parseCIF(text, o) : parsePDB(text, o);

// ---- geometry helpers ---------------------------------------------------
export function bounds(A) {
  let x = 0, y = 0, z = 0; for (const a of A) { x += a.x; y += a.y; z += a.z; }
  const c = new T.Vector3(x / A.length, y / A.length, z / A.length); let r = 0;
  for (const a of A) r = Math.max(r, (a.x - c.x) ** 2 + (a.y - c.y) ** 2 + (a.z - c.z) ** 2);
  return { centre: c, radius: Math.sqrt(r) };
}

// a uniform grid for neighbour questions
export function grid(A, cell = 6) {
  const m = new Map(), key = (i, j, k) => i + ',' + j + ',' + k;
  A.forEach((a, n) => { const k = key(Math.floor(a.x / cell), Math.floor(a.y / cell), Math.floor(a.z / cell)); (m.get(k) || m.set(k, []).get(k)).push(n); });
  return { near(x, y, z, r) { const o = [], i0 = Math.floor((x - r) / cell), i1 = Math.floor((x + r) / cell), j0 = Math.floor((y - r) / cell), j1 = Math.floor((y + r) / cell), k0 = Math.floor((z - r) / cell), k1 = Math.floor((z + r) / cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) { const b = m.get(key(i, j, k)); if (b) o.push(...b); } return o; } };
}

// Ambient occlusion per atom: how much of the sky each atom can see.
// This soft shading in the crevices is what makes a molecule look solid rather than like a pile of balls.
export function occlusion(A, o = {}) {
  const { cut = 10, contrast = 1, floor = .1 } = o, G = grid(A, cut), raw = new Float32Array(A.length);
  for (let n = 0; n < A.length; n++) {
    const a = A[n]; let s = 0;
    for (const m of G.near(a.x, a.y, a.z, cut)) {
      if (m === n) continue; const b = A[m], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > cut * cut) continue; const d = Math.sqrt(d2), rb = el(b.e)[0], h = Math.max(d, rb + 1);
      s += (rb * rb) / (h * h) * (1 - d / cut);          // solid angle of the neighbour, faded with distance
    }
    raw[n] = s;
  }
  // the darkest and brightest atoms of this structure set the scale, so the contrast is the same for a small ligand and a whole complex
  const srt = Float32Array.from(raw).sort(), lo = srt[Math.floor(srt.length * .04)], hi = srt[Math.floor(srt.length * .97)] || 1;
  const out = new Float32Array(A.length);
  for (let n = 0; n < A.length; n++) {
    const u = Math.min(1, Math.max(0, (raw[n] - lo) / Math.max(hi - lo, 1e-6)));
    out[n] = floor + (1 - floor) * Math.pow(1 - u, .85 * contrast);
  }
  return out;
}

// ---- the atom renderer --------------------------------------------------

// Shared lighting, so every representation in the scene is lit by the same studio set-up.
export const LIGHT = /* glsl */`
`+SHADOW_GLSL+`

uniform vec3 uKey, uFill, uBack, uRim, uSky, uGround, uFog; uniform vec2 uFogRange;
uniform float uGloss, uRimPow, uAoDepth, uSpec, uSat, uEnv, uRough, uFres;
const vec3 KEYDIR = vec3(-0.42, 0.74, 0.52), FILLDIR = vec3(0.68, -0.12, 0.36), BACKDIR = vec3(0.1, 0.25, -0.95);

// What the surroundings look like in a given direction. The scene has no cube map, so the sky is
// evaluated analytically: a vertical gradient with the key light sitting in it as a soft disc.
vec3 envSample(vec3 d) {
  float h = d.y;
  vec3 c = mix(uGround, uSky, smoothstep(-0.9, 0.55, h));
  c += uSky * smoothstep(0.75, -0.1, abs(h)) * 0.35;              // a brighter band at the horizon, as a room has
  float s = max(dot(d, normalize(KEYDIR)), 0.0);
  c += uKey * (pow(s, 120.0) * 2.2 + pow(s, 6.0) * 0.45);         // the key light, seen in the reflection
  float f = max(dot(d, normalize(FILLDIR)), 0.0);
  c += uFill * pow(f, 5.0) * 0.8;
  return c;
}

vec3 shadeLit(vec3 col, vec3 nw, vec3 vw, float rimT, float aoIn, float sun) {
  float ao = mix(1.0, aoIn, uAoDepth), shade = (0.10 + 0.90 * ao) * mix(0.34, 1.0, sun);
  float ndv = max(dot(nw, vw), 1e-4);
  vec3 kd = normalize(KEYDIR), fd = normalize(FILLDIR), bd = normalize(BACKDIR);

  vec3 irr = mix(uGround, uSky, nw.y * 0.5 + 0.5) * ao * ao;
  irr += uKey * max(dot(nw, kd), 0.0) * shade;
  irr += uFill * max(dot(nw, fd), 0.0) * (0.35 + 0.65 * ao);
  irr += uBack * max(dot(nw, bd), 0.0) * ao;
  vec3 lit = col * irr;

  // A real object reflects what is around it, and reflects more of it at a glancing angle.
  // This is what the old hand-drawn rim light was standing in for.
  // a protein is not polished: the reflection is blurred towards the normal, and the grazing
  // brightening is held well below what a mirror would give
  float F = 0.030 + uFres * pow(1.0 - ndv, 5.0);
  vec3 refl = normalize(mix(nw, reflect(-vw, nw), uRough));
  lit += envSample(refl) * F * uEnv * (0.22 + 0.78 * ao);
  lit += uKey * pow(max(dot(nw, normalize(kd + vw)), 0.0), uGloss) * uSpec * shade;

  return mix(vec3(dot(lit, vec3(0.2126, 0.7152, 0.0722))), lit, uSat);
}
vec3 shadeAtom(vec3 col, vec3 nw, vec3 vw, float rimT, float aoIn) { return shadeLit(col, nw, vw, rimT, aoIn, 1.0); }

// How much of the sky a point loses to one neighbouring sphere. Used for the darkening you see
// where two atoms meet, which is the main thing that makes a space-filling model look solid.
float occSphere(vec3 p, vec3 n, vec3 c, float r) {
  if (r <= 0.0) return 0.0;
  vec3 d = c - p; float l2 = max(dot(d, d), 1e-4), l = sqrt(l2);
  float sn = min(1.0, r / l);
  return (1.0 - sqrt(max(0.0, 1.0 - sn * sn))) * max(dot(n, d / l), 0.0);
}
vec3 depthCue(vec3 lit, float dist) { return mix(lit, uFog, clamp((dist - uFogRange.x) / max(uFogRange.y - uFogRange.x, 0.001), 0.0, 1.0)); }
`;

// One rig lights the whole scene, so every material shares these uniform objects by reference
// and a single bake reaches all of them.
export let SHADOW_UNIFORMS = {
  uShadow: { value: null }, uShadowMat: { value: new T.Matrix4() },
  uShadowTexel: { value: new T.Vector2(1, 1) }, uShadowOn: { value: 0 }, uShadowBias: { value: .0016 }
};
export function useShadow(u) { for (const k in SHADOW_UNIFORMS) if (u[k]) SHADOW_UNIFORMS[k] = u[k]; }

export const LIGHT_UNIFORMS = o => {
  const C = (h, k) => new T.Color(h).multiplyScalar(k);
  return Object.assign({}, SHADOW_UNIFORMS, {
    uKey: { value: C(o.key ?? 0xfff4e4, o.keyPower ?? 0.88) },
    uFill: { value: C(o.fill ?? 0x9ec4ff, o.fillPower ?? 0.10) },
    uBack: { value: C(o.back ?? 0xbcd8ff, o.backPower ?? 0.08) },
    uRim: { value: C(o.rim ?? 0xd8ecff, o.rimPower ?? 0.09) },
    uSky: { value: C(o.sky ?? 0xbcd2ee, o.ambPower ?? 0.22) },
    uGround: { value: C(o.ground ?? 0x4a5566, o.ambPower ?? 0.22) },
    uFog: { value: new T.Color(o.fog ?? 0x0b1118) }, uFogRange: { value: new T.Vector2(o.fogNear ?? 40, o.fogFar ?? 160) },
    uSpec: { value: o.spec ?? 0.10 }, uEnv: { value: o.env ?? 0.80 }, uRough: { value: o.rough ?? 0.58 }, uFres: { value: o.fres ?? 0.38 }, uSat: { value: o.sat ?? 1.2 }, uGloss: { value: o.gloss ?? 38 }, uRimPow: { value: o.rimSharp ?? 3.0 }, uAoDepth: { value: o.aoDepth ?? 1 }
  });
};

const VERT = /* glsl */`
attribute vec3 iPos; attribute vec3 iCol; attribute vec2 iRadAo; attribute float iAmp;
attribute vec4 iNbA, iNbB, iNbC, iNbD;
uniform float uScale, uGrow, uWobble, uTime;
varying vec3 vCen, vCol, vRay; varying float vRad, vAo; varying vec4 vNA, vNB, vNC, vND;
void main() {
  float s = length(modelViewMatrix[0].xyz);
  vec3 jig = iPos;
  if (uWobble > 0.0) jig += vec3(sin(uTime * 2.3 + iPos.x * 7.1 + iPos.y),
                                 sin(uTime * 1.9 + iPos.y * 6.3 + iPos.z),
                                 sin(uTime * 2.7 + iPos.z * 5.9 + iPos.x)) * iAmp * uWobble;
  vec4 mv = modelViewMatrix * vec4(jig, 1.0);
  vCen = mv.xyz; vRad = iRadAo.x * uScale * s; vAo = iRadAo.y; vCol = iCol;
  mat3 mv3 = mat3(modelViewMatrix);
  vNA = vec4(mv3 * iNbA.xyz, iNbA.w * uScale * s); vNB = vec4(mv3 * iNbB.xyz, iNbB.w * uScale * s);
  vNC = vec4(mv3 * iNbC.xyz, iNbC.w * uScale * s); vND = vec4(mv3 * iNbD.xyz, iNbD.w * uScale * s);
  vRay = mv.xyz + vec3(position.xy * vRad * uGrow, 0.0);
  gl_Position = projectionMatrix * vec4(vRay, 1.0);
}`;

const FRAG = /* glsl */`
precision highp float;
uniform mat4 projectionMatrix;
uniform mat3 uToWorld;
${LIGHT}
varying vec3 vCen, vCol, vRay; varying float vRad, vAo; varying vec4 vNA, vNB, vNC, vND;
uniform float uContact;
void main() {
  vec3 rd = normalize(vRay);
  float b = dot(rd, vCen), c = dot(vCen, vCen) - vRad * vRad, h = b * b - c;
  if (h < 0.0) discard;
  float t = b - sqrt(h);
  vec3 hit = rd * t, n = (hit - vCen) / vRad, v = -rd;
  vec3 nw = normalize(uToWorld * n), wp = cameraPosition + uToWorld * hit;
  float cont = occSphere(hit, n, vCen + vNA.xyz, vNA.w) + occSphere(hit, n, vCen + vNB.xyz, vNB.w)
             + occSphere(hit, n, vCen + vNC.xyz, vNC.w) + occSphere(hit, n, vCen + vND.xyz, vND.w);
  float ao = vAo * clamp(1.0 - cont * uContact, 0.06, 1.0);
  float sun = litBy(wp, nw, dot(nw, normalize(KEYDIR)));
  vec3 lit = depthCue(shadeLit(vCol, nw, normalize(uToWorld * v), max(dot(n, v), 0.0), ao, sun), -hit.z);
  gl_FragColor = vec4(lit, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec4 cl = projectionMatrix * vec4(hit, 1.0);
  gl_FragDepthEXT = 0.5 + 0.5 * cl.z / cl.w;
}`;

export function atomMaterial(o = {}) {
  const m = new T.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: Object.assign({ uScale: { value: o.scale ?? 1 }, uGrow: { value: 1.18 }, uWobble: { value: 0 }, uTime: { value: 0 }, uContact: { value: o.contact ?? 1.15 }, uToWorld: { value: new T.Matrix3() } }, LIGHT_UNIFORMS(o))
  });
  m.extensions = { fragDepth: true };
  m.onBeforeRender = (r, s, cam) => m.uniforms.uToWorld.value.setFromMatrix4(cam.matrixWorld);
  return m;
}

const DVERT = /* glsl */`
attribute vec3 iPos; attribute vec2 iRadAo;
uniform float uScale, uGrow;
varying vec3 vCen, vRay; varying float vRad;
void main() {
  float s = length(modelViewMatrix[0].xyz);
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  vCen = mv.xyz; vRad = iRadAo.x * uScale * s;
  vRay = mv.xyz + vec3(position.xy * vRad * uGrow, 0.0);
  gl_Position = projectionMatrix * vec4(vRay, 1.0);
}`;
const DFRAG = /* glsl */`
precision highp float;
uniform mat4 projectionMatrix;
varying vec3 vCen, vRay; varying float vRad;
void main() {
  vec3 rd = normalize(vRay);
  float b = dot(rd, vCen), c = dot(vCen, vCen) - vRad * vRad, h = b * b - c;
  if (h < 0.0) discard;
  vec3 hit = rd * (b - sqrt(h));
  vec4 cl = projectionMatrix * vec4(hit, 1.0);
  float z = cl.z / cl.w;
  gl_FragColor = vec4(z * 0.5 + 0.5, 0.0, 0.0, 1.0);
  gl_FragDepthEXT = 0.5 + 0.5 * z;
}`;
export function atomDepthMaterial(src) {
  const m = new T.ShaderMaterial({ vertexShader: DVERT, fragmentShader: DFRAG,
    uniforms: { uScale: src.uniforms.uScale, uGrow: src.uniforms.uGrow } });
  m.extensions = { fragDepth: true };
  return m;
}
const BDFRAG = `precision highp float;
varying vec3 vN, vCol, vW; varying float vD;
void main() { gl_FragColor = vec4(gl_FragCoord.z, 0.0, 0.0, 1.0); }`;
export function bondDepthMaterial(src) {
  return new T.ShaderMaterial({ vertexShader: BVERT, fragmentShader: BDFRAG,
    uniforms: { uRadius: src.uniforms.uRadius, uScale: src.uniforms.uScale } });
}

// One mesh for a whole molecule. radius() and colour() decide how each atom looks.
export function atoms(A, o = {}) {
  const { ao = null, radius = a => el(a.e)[0], colour = a => el(a.e)[1], material = atomMaterial(o) } = o;
  const g = new T.InstancedBufferGeometry(), q = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
  g.setAttribute('position', new T.BufferAttribute(q, 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const n = A.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ra = new Float32Array(n * 2), amp = new Float32Array(n), c = new T.Color();
  // The four closest atoms to each one, so the shader can darken where spheres meet.
  // This is the whole difference between a pile of beads and a solid object.
  const nb = o.contact === 0 ? null : new Float32Array(n * 16);
  if (nb) {
    const sc = o.scale ?? 1, reach = a => radius(a, 0) * sc;
    let rmax = 0; for (const a of A) rmax = Math.max(rmax, radius(a, 0));
    const span = Math.max(2.2, rmax * sc * 2.6), G = grid(A, span), near = [];
    for (let i = 0; i < n; i++) {
      const a = A[i]; near.length = 0;
      for (const j of G.near(a.x, a.y, a.z, span)) {
        if (j === i) continue;
        const b = A[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > span * span) continue;
        if (d2 > (reach(a) + reach(b)) ** 2) continue;        // too far apart to touch at this radius
        near.push([d2, dx, dy, dz, radius(b, j)]);
      }
      near.sort((p2, q2) => p2[0] - q2[0]);
      for (let k = 0; k < 4; k++) {
        const t = near[k], o2 = i * 16 + k * 4;
        if (!t) { nb[o2 + 3] = 0; continue; }
        nb[o2] = t[1]; nb[o2 + 1] = t[2]; nb[o2 + 2] = t[3]; nb[o2 + 3] = t[4];
      }
    }
  }
  A.forEach((a, i) => {
    pos[i * 3] = a.x; pos[i * 3 + 1] = a.y; pos[i * 3 + 2] = a.z;
    c.set(colour(a, i)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    ra[i * 2] = radius(a, i); ra[i * 2 + 1] = ao ? ao[i] : 1;
    // the B-factor is a measured mean-square displacement: u = sqrt(B / 8 pi^2), in angstrom
    amp[i] = a.b > 0 ? Math.min(1.4, Math.sqrt(a.b / 78.96)) : 0;
  });
  g.setAttribute('iPos', new T.InstancedBufferAttribute(pos, 3));
  g.setAttribute('iCol', new T.InstancedBufferAttribute(col, 3));
  g.setAttribute('iRadAo', new T.InstancedBufferAttribute(ra, 2));
  g.setAttribute('iAmp', new T.InstancedBufferAttribute(amp, 1));
  const zero = new Float32Array(n * 4);
  for (let k = 0; k < 4; k++) {
    const slice = new Float32Array(n * 4);
    if (nb) for (let i = 0; i < n; i++) slice.set(nb.subarray(i * 16 + k * 4, i * 16 + k * 4 + 4), i * 4);
    g.setAttribute(['iNbA', 'iNbB', 'iNbC', 'iNbD'][k], new T.InstancedBufferAttribute(nb ? slice : zero, 4));
  }
  g.instanceCount = n;
  const b = bounds(A); g.boundingSphere = new T.Sphere(b.centre, b.radius + 4);
  g.boundingBox = new T.Box3().setFromCenterAndSize(b.centre, new T.Vector3(1, 1, 1).multiplyScalar(2 * (b.radius + 4)));
  const mesh = new T.Mesh(g, material); mesh.frustumCulled = false;
  mesh.userData = { atoms: A, material, depth: atomDepthMaterial(material) };
  return mesh;
}

// ---- bonds, for the close work where a pocket has to read as chemistry rather than as coloured balls
const COV = { H: .31, C: .76, N: .71, O: .66, S: 1.05, P: 1.07, F: .57, CL: 1.02, BR: 1.2, I: 1.39, FE: 1.32, ZN: 1.22, MG: 1.41, NA: 1.66, CA: 1.76 };
const cov = e => COV[e] ?? .8;

export function bondList(A, slack = .42) {
  const G = grid(A, 2.6), out = [];
  for (let i = 0; i < A.length; i++) {
    const a = A[i];
    for (const j of G.near(a.x, a.y, a.z, 2.6)) {
      if (j <= i) continue; const b = A[j];
      const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), lim = cov(a.e) + cov(b.e) + slack;
      if (d > .4 && d < lim) out.push([i, j]);
    }
  }
  return out;
}

// Each bond is drawn as two half cylinders, so every half carries the colour of the atom it comes from.
export function bonds(A, o = {}) {
  const { radius = .22, colour = a => el(a.e)[1], material } = o;
  const list = o.list || bondList(A);
  const g = new T.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, .5, 0);
  const m = material || atomMaterial(o);
  const mesh = new T.InstancedMesh(g, new T.MeshBasicMaterial(), list.length * 2);
  mesh.material = bondMaterial(o);
  const col = new Float32Array(list.length * 2 * 3), off = new Float32Array(list.length * 2 * 3);
  const dir = new Float32Array(list.length * 2 * 3), len = new Float32Array(list.length * 2);
  const c = new T.Color();
  list.forEach(([i, j], n) => {
    const a = A[i], b = A[j];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, mz = (a.z + b.z) / 2;
    [[a, [mx, my, mz]], [b, [mx, my, mz]]].forEach(([at, mid], k) => {
      const q = n * 2 + k;
      c.set(colour(at, at === a ? i : j)); col[q * 3] = c.r; col[q * 3 + 1] = c.g; col[q * 3 + 2] = c.b;
      off[q * 3] = at.x; off[q * 3 + 1] = at.y; off[q * 3 + 2] = at.z;
      const dx = mid[0] - at.x, dy = mid[1] - at.y, dz = mid[2] - at.z, L = Math.hypot(dx, dy, dz) || 1;
      dir[q * 3] = dx / L; dir[q * 3 + 1] = dy / L; dir[q * 3 + 2] = dz / L; len[q] = L;
    });
  });
  const G2 = mesh.geometry;
  G2.setAttribute('iPos', new T.InstancedBufferAttribute(off, 3));
  G2.setAttribute('iDir', new T.InstancedBufferAttribute(dir, 3));
  G2.setAttribute('iLen', new T.InstancedBufferAttribute(len, 1));
  G2.setAttribute('iCol', new T.InstancedBufferAttribute(col, 3));
  mesh.material.uniforms.uRadius.value = radius;
  mesh.frustumCulled = false; mesh.count = list.length * 2;
  const bb = bounds(A);
  G2.boundingSphere = new T.Sphere(bb.centre, bb.radius + 2);
  G2.boundingBox = new T.Box3().setFromCenterAndSize(bb.centre, new T.Vector3(1, 1, 1).multiplyScalar(2 * (bb.radius + 2)));
  mesh.userData = { bonds: list.length, depth: bondDepthMaterial(mesh.material) };
  return mesh;
}

const BVERT = /* glsl */`
attribute vec3 iPos, iDir, iCol; attribute float iLen;
uniform float uRadius, uScale;
varying vec3 vN, vCol, vW; varying float vD;
void main() {
  vCol = iCol;
  vec3 up = normalize(iDir);
  vec3 ref = abs(up.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t = normalize(cross(ref, up)), b = cross(up, t);
  vec3 local = t * position.x * uRadius * uScale + up * position.y * iLen + b * position.z * uRadius * uScale;
  vec3 p = iPos + local;
  vN = normalize(mat3(modelMatrix) * (t * position.x + b * position.z));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vW = (modelMatrix * vec4(p, 1.0)).xyz; vD = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const BFRAG = /* glsl */`
precision highp float;
uniform vec3 uEye;
${LIGHT}
varying vec3 vN, vCol, vW; varying float vD;
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vW);
  vec3 lit = depthCue(shadeLit(vCol, n, v, max(dot(n, v), 0.0), 1.0, litBy(vW, n, dot(n, normalize(KEYDIR)))), vD);
  gl_FragColor = vec4(lit, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function bondMaterial(o = {}) {
  const m = new T.ShaderMaterial({ vertexShader: BVERT, fragmentShader: BFRAG,
    uniforms: Object.assign({ uRadius: { value: o.radius ?? .22 }, uScale: { value: o.scale ?? 1 }, uEye: { value: new T.Vector3() } }, LIGHT_UNIFORMS(o)) });
  m.onBeforeRender = (r, s, cam) => cam.getWorldPosition(m.uniforms.uEye.value);
  return m;
}
