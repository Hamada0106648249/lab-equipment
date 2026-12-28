// Molecules drawn as real spheres.
//
// One flat square per atom; the fragment shader intersects the view ray with the sphere and writes its own
// depth, so there are no facets at any distance. Each atom carries its four nearest touching neighbours, and
// the shader darkens where two spheres meet. That contact shading is what makes a space-filling model read as
// one fused solid instead of a heap of beads.
import * as THREE from 'three';

// van der Waals radius in angstrom, and the colour of the element
export const EL = {
  H: [1.10, 0xe9edf0], C: [1.70, 0x8e99a4], N: [1.55, 0x3f74d6], O: [1.52, 0xd8483a], S: [1.80, 0xe0b23a],
  P: [1.80, 0xe08a2e], F: [1.47, 0x74cf57], CL: [1.75, 0x4bbf52], BR: [1.85, 0xa6603a], I: [1.98, 0x8b57c4],
  NA: [2.27, 0x9b6fd4], MG: [1.73, 0x3fc987], K: [2.75, 0x8e55c0], CA: [2.31, 0x35b86f], ZN: [1.39, 0x8392a0],
};
const DEFAULT = [1.70, 0x8e99a4];
export const el = s => EL[(s || '').toUpperCase()] || DEFAULT;

// ---- reading a structure
export function parsePDB(text, { hydrogen = false, water = false, chains = null } = {}) {
  const out = [];
  for (const line of text.split('\n')) {
    const rec = line.slice(0, 6);
    if (rec !== 'ATOM  ' && rec !== 'HETATM') continue;
    const alt = line[16];
    if (alt !== ' ' && alt !== 'A') continue;                       // one conformer only
    const resn = line.slice(17, 20).trim(), chain = line[21];
    if (!water && (resn === 'HOH' || resn === 'WAT' || resn === 'DOD')) continue;
    if (chains && !chains.includes(chain)) continue;
    let e = line.slice(76, 78).trim().toUpperCase();
    if (!e) { const n = line.slice(12, 16).trim(); e = /^\d/.test(n) ? n[1] : n[0]; }
    if (!hydrogen && e === 'H') continue;
    out.push({
      x: +line.slice(30, 38), y: +line.slice(38, 46), z: +line.slice(46, 54), e,
      name: line.slice(12, 16).trim(), resn, resi: +line.slice(22, 26), chain, het: rec === 'HETATM',
    });
  }
  return out;
}

export function centreOf(A) {
  const c = new THREE.Vector3();
  for (const a of A) c.x += a.x, c.y += a.y, c.z += a.z;
  return c.divideScalar(A.length || 1);
}

// a uniform grid, so neighbour questions do not cost n squared
export function grid(A, cell = 6) {
  const m = new Map(), key = (i, j, k) => i + ':' + j + ':' + k;
  A.forEach((a, n) => {
    const k = key(Math.floor(a.x / cell), Math.floor(a.y / cell), Math.floor(a.z / cell));
    let b = m.get(k); if (!b) m.set(k, b = []);
    b.push(n);
  });
  return {
    near(x, y, z, r) {
      const out = [];
      for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++)
        for (let j = Math.floor((y - r) / cell); j <= Math.floor((y + r) / cell); j++)
          for (let k = Math.floor((z - r) / cell); k <= Math.floor((z + r) / cell); k++) {
            const b = m.get(key(i, j, k)); if (b) out.push(...b);
          }
      return out;
    },
  };
}

// How much sky each atom can see. The soft darkening in the crevices is most of what makes a protein look solid.
export function occlusion(A, { cut = 10, floor = 0.12, contrast = 1 } = {}) {
  const G = grid(A, cut), raw = new Float32Array(A.length);
  for (let n = 0; n < A.length; n++) {
    const a = A[n]; let s = 0;
    for (const m of G.near(a.x, a.y, a.z, cut)) {
      if (m === n) continue;
      const b = A[m], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > cut * cut) continue;
      const d = Math.sqrt(d2), rb = el(b.e)[0], h = Math.max(d, rb + 1);
      s += (rb * rb) / (h * h) * (1 - d / cut);                     // the neighbour's solid angle, faded with distance
    }
    raw[n] = s;
  }
  // this structure's own darkest and brightest atoms set the scale, so a ligand and a whole receptor get the same contrast
  const sorted = Float32Array.from(raw).sort();
  const lo = sorted[Math.floor(sorted.length * 0.04)], hi = sorted[Math.floor(sorted.length * 0.97)] || 1;
  const out = new Float32Array(A.length);
  for (let n = 0; n < A.length; n++) {
    const u = Math.min(1, Math.max(0, (raw[n] - lo) / Math.max(hi - lo, 1e-6)));
    out[n] = floor + (1 - floor) * Math.pow(1 - u, 0.85 * contrast);
  }
  return out;
}

// ---- the shared lighting, so every representation in a scene agrees
const LIGHT = /* glsl */`
uniform vec3 uSky, uGround, uKey, uFill, uBack;
uniform float uRough, uSpec, uEnv, uFres, uAoDepth;
const vec3 KEYDIR = vec3(-0.42, 0.74, 0.52), FILLDIR = vec3(0.68, -0.12, 0.36), BACKDIR = vec3(0.10, 0.25, -0.95);

// What the surroundings look like in a given direction. There is no cube map: the sky is evaluated
// analytically, as a vertical gradient with the key light sitting in it as a soft disc. The background
// of the scene draws the same function, so the reflection and the sky always agree.
vec3 envSample(vec3 d) {
  vec3 c = mix(uGround, uSky, smoothstep(-0.85, 0.6, d.y));
  c += uSky * (1.0 - smoothstep(-0.05, 0.7, abs(d.y))) * 0.22;      // the brighter band a room has at its horizon
  c += uKey * pow(max(dot(d, normalize(KEYDIR)), 0.0), 26.0) * 0.55;
  return c;
}

vec3 shade(vec3 n, vec3 v, vec3 base, float ao, float occ) {
  float key = max(dot(n, normalize(KEYDIR)), 0.0);
  float fill = max(dot(n, normalize(FILLDIR)), 0.0) * 0.42;
  float back = max(dot(n, normalize(BACKDIR)), 0.0) * 0.26;
  vec3 diffuse = base * (uKey * key + uFill * fill + uBack * back);

  // the reflection is blurred towards the normal, so protein reads dry and lipid reads waxy rather than wet
  vec3 refl = normalize(mix(reflect(-v, n), n, uRough));
  vec3 env = envSample(refl);
  float fres = uFres * pow(1.0 - max(dot(n, v), 0.0), 4.0);
  float shine = pow(max(dot(n, normalize(normalize(KEYDIR) + v)), 0.0), mix(14.0, 190.0, 1.0 - uRough)) * uSpec;

  float shadeAo = mix(1.0, ao, uAoDepth) * mix(1.0, 0.34, occ);
  return (diffuse + env * uEnv * 0.22) * shadeAo + env * fres * ao + uKey * shine * ao;
}`;

export const UNIFORMS = (o = {}) => ({
  uSky:    { value: new THREE.Color(o.sky ?? 0x9fc4d8) },
  uGround: { value: new THREE.Color(o.ground ?? 0x2b3740) },
  uKey:    { value: new THREE.Color(o.key ?? 0xfff3e2) },
  uFill:   { value: new THREE.Color(o.fill ?? 0x9fc8e8) },
  uBack:   { value: new THREE.Color(o.back ?? 0xffd9b0) },
  uRough:  { value: o.rough ?? 0.6 },
  uSpec:   { value: o.spec ?? 0.35 },
  uEnv:    { value: o.env ?? 0.4 },
  uFres:   { value: o.fres ?? 0.35 },
  uAoDepth:{ value: o.aoDepth ?? 1 },
});

// The three material families the brief asks for. One material for everything is why the last build looked
// like plastic.
export const FAMILY = {
  protein: { rough: 0.92, spec: 0.10, env: 0.22, fres: 0.14, contact: 1.3 },
  lipid:   { rough: 0.62, spec: 0.30, env: 0.34, fres: 0.28, contact: 1.0 },
  stick:   { rough: 0.20, spec: 0.95, env: 0.72, fres: 0.55, contact: 0.8 },
};

const ATOM_VERT = /* glsl */`
precision highp float;
attribute vec3 iPos, iCol;
attribute vec4 iAtom;                                               // radius; light when closed; light when open; when it leaves, 0 to 1, or -1 if it stays
attribute vec4 iNa, iNb, iNc, iNd;                                  // a neighbour's place and radius; the radius is negative if that neighbour leaves
uniform float uScale, uGrow, uOpen;
varying vec3 vCen, vRay, vCol;
varying float vRad, vAo;
varying vec4 wNa, wNb, wNc, wNd;
vec4 toView(vec4 nb, float s) { return vec4((modelViewMatrix * vec4(nb.xyz, 1.0)).xyz, (nb.w < 0.0 ? -nb.w * (1.0 - uOpen) : nb.w) * uScale * s); }
void main() {
  float s = length(modelViewMatrix[0].xyz);                         // the object's own scale, baked into modelView
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  // Opening: the atoms in front shrink to nothing, the ones beside the pocket first
  float here = iAtom.w < 0.0 ? 1.0 : 1.0 - smoothstep(iAtom.w * 0.7, iAtom.w * 0.7 + 0.3, uOpen);
  vCen = mv.xyz; vCol = iCol; vAo = mix(iAtom.y, iAtom.z, uOpen);
  vRad = iAtom.x * uScale * s * here;
  wNa = toView(iNa, s); wNb = toView(iNb, s); wNc = toView(iNc, s); wNd = toView(iNd, s);
  // A square that faces the eye, not the screen, and is just as wide as the sphere's outline seen from there. A square
  // that faces the screen cuts the atoms flat near the edge of the view, where a headset looks all the time.
  float d2 = dot(vCen, vCen), reach = vRad * sqrt(d2 / max(d2 - vRad * vRad, d2 * 0.02)) * uGrow;
  vec3 f = normalize(vCen), side = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vRay = vCen + (side * position.x + cross(side, f) * position.y) * reach;
  gl_Position = here < 0.004 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * vec4(vRay, 1.0);    // a gone atom costs no pixel
}`;

const ATOM_FRAG = /* glsl */`
precision highp float;
uniform mat4 projectionMatrix;                                      // three.js does not declare this in fragment shaders
uniform mat3 uToWorld;
uniform vec3 uEyeW;
uniform vec4 uClip;                                                 // cutaway: world plane, xyz normal and w offset
uniform vec4 uTint;                                                 // a colour laid over the atom's own, and how much of it
uniform float uContact, uGlow;
varying vec3 vCen, vRay, vCol;
varying float vRad, vAo;
varying vec4 wNa, wNb, wNc, wNd;
` + LIGHT + /* glsl */`
float touch(vec3 p, vec4 nb) {
  if (nb.w <= 0.0) return 0.0;
  float d = length(p - nb.xyz) - nb.w;                              // distance from this point to the neighbour's surface
  return 1.0 - smoothstep(0.0, nb.w * 0.45, d);
}
void main() {
  vec3 rd = normalize(vRay);
  float b = dot(rd, vCen), c = dot(vCen, vCen) - vRad * vRad, h = b * b - c;
  if (h < 0.0) discard;                                             // the ray misses the sphere: nothing here
  vec3 p = rd * (b - sqrt(h));
  vec3 pw = uEyeW + uToWorld * p;
  if (uClip.w < 900.0 && dot(pw, uClip.xyz) > uClip.w) discard;     // in front of the cut: not drawn
  vec4 clip = projectionMatrix * vec4(p, 1.0);
  gl_FragDepthEXT = 0.5 + 0.5 * clip.z / clip.w;                    // three.js maps this to gl_FragDepth

  vec3 n = normalize(uToWorld * ((p - vCen) / vRad)), v = normalize(uToWorld * -rd);
  float occ = max(max(touch(p, wNa), touch(p, wNb)), max(touch(p, wNc), touch(p, wNd))) * uContact;
  vec3 base = mix(vCol, uTint.rgb, uTint.a);
  gl_FragColor = vec4(shade(n, v, base, vAo, clamp(occ, 0.0, 1.0)) + base * uGlow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function atomMaterial(o = {}) {
  const f = FAMILY[o.family || 'protein'];
  const m = new THREE.ShaderMaterial({
    vertexShader: ATOM_VERT, fragmentShader: ATOM_FRAG,
    uniforms: {
      uScale: { value: o.scale ?? 1 }, uGrow: { value: 1.02 }, uOpen: { value: 0 },
      uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uGlow: { value: 0 },
      uContact: { value: o.contact ?? f.contact }, uToWorld: { value: new THREE.Matrix3() },
      uEyeW: { value: new THREE.Vector3() }, uClip: { value: new THREE.Vector4(0, 1, 0, 999) },
      ...UNIFORMS({ ...f, ...o }),
    },
  });
  m.extensions = { fragDepth: true };
  m.onBeforeRender = (r, s, cam) => {
    // Read the eye's place from its matrix. getWorldPosition() rebuilds that matrix without the visitor's own
    // movement, and everything drawn afterwards in this eye (panels, controllers, lasers) lands in the wrong place.
    m.uniforms.uToWorld.value.setFromMatrix4(cam.matrixWorld);
    m.uniforms.uEyeW.value.setFromMatrixPosition(cam.matrixWorld);
    m.uniformsNeedUpdate = true;                                    // the two eyes differ, so send them for each eye
  };
  return m;
}

// One mesh for a whole molecule. leaves: for each atom, when it goes as the molecule opens, 0 to 1, or -1 if it stays.
// aoOpen: the light on each atom once it is open. hit: how large the atoms are to a ray, if not as large as they look.
export function atomsMesh(A, o = {}) {
  const { ao = null, aoOpen = ao, leaves = null, hit: hitScale = null, radius = a => el(a.e)[0], colour = a => el(a.e)[1], scale = 1 } = o;
  const material = o.material || atomMaterial({ ...o, scale });
  const n = A.length, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), atom = new Float32Array(n * 4);
  const nb = [0, 1, 2, 3].map(() => new Float32Array(n * 4));
  const c = new THREE.Color();
  let rmax = 0;
  for (const a of A) rmax = Math.max(rmax, radius(a));
  const span = Math.max(2.4, rmax * scale * 2.6), G = grid(A, span), found = [];
  for (let i = 0; i < n; i++) {
    const a = A[i], r = radius(a);
    pos[i * 3] = a.x; pos[i * 3 + 1] = a.y; pos[i * 3 + 2] = a.z;
    c.set(colour(a, i)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    atom[i * 4] = r; atom[i * 4 + 1] = ao ? ao[i] : 1; atom[i * 4 + 2] = aoOpen ? aoOpen[i] : 1; atom[i * 4 + 3] = leaves ? leaves[i] : -1;
    // the four nearest atoms whose spheres actually touch this one
    found.length = 0;
    for (const j of G.near(a.x, a.y, a.z, span)) {
      if (j === i) continue;
      const b = A[j], d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (d > (r + radius(b)) * scale) continue;
      found.push([d, j]);
    }
    found.sort((p, q) => p[0] - q[0]);
    for (let k = 0; k < 4; k++) {
      const hit = found[k];
      if (!hit) { nb[k][i * 4 + 3] = 0; continue; }
      const b = A[hit[1]];
      nb[k][i * 4] = b.x; nb[k][i * 4 + 1] = b.y; nb[k][i * 4 + 2] = b.z; nb[k][i * 4 + 3] = radius(b) * (leaves && leaves[hit[1]] >= 0 ? -1 : 1);
    }
  }
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3));
  g.setAttribute('iCol', new THREE.InstancedBufferAttribute(col, 3));
  g.setAttribute('iAtom', new THREE.InstancedBufferAttribute(atom, 4));
  ['iNa', 'iNb', 'iNc', 'iNd'].forEach((k, i) => g.setAttribute(k, new THREE.InstancedBufferAttribute(nb[i], 4)));
  g.instanceCount = n;
  // Box3.setFromObject returns the size of one square unless the bounds are set by hand
  const box = new THREE.Box3();
  for (const a of A) box.expandByPoint(new THREE.Vector3(a.x, a.y, a.z));
  box.expandByScalar(rmax * scale * 1.2);
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = true;
  mesh.userData.atoms = A;
  mesh.userData.radii = Float32Array.from(A, (a, i) => radius(a, i) * (hitScale ?? scale));
  mesh.userData.leaves = leaves;
  mesh.raycast = atomRaycast;                                     // the shader draws spheres, so the ray must meet spheres
  return mesh;
}

// A ray test against the atoms themselves. Without this the mesh is one small square to three.js, and a
// laser aimed at a molecule hits nothing at all.
const _inv = new THREE.Matrix4(), _ray = new THREE.Ray(), _hit = new THREE.Vector3(), _world = new THREE.Vector3();
const _plane = new THREE.Plane(), _n = new THREE.Vector3(), _point = new THREE.Vector3();
function atomRaycast(raycaster, intersects) {
  const { atoms: A, radii, leaves } = this.userData;
  if (!A || !A.length) return;
  const open = !!leaves && this.material.uniforms.uOpen.value > 0.5;     // an atom that has left cannot be pointed at
  const sphere = this.geometry.boundingSphere;
  if (sphere) {
    _world.copy(sphere.center).applyMatrix4(this.matrixWorld);
    const grow = this.matrixWorld.getMaxScaleOnAxis();
    if (raycaster.ray.distanceSqToPoint(_world) > (sphere.radius * grow) ** 2) return;
    if (raycaster.ray.origin.distanceTo(_world) - sphere.radius * grow > raycaster.far) return;    // a short ray that ends before the molecule
  }
  _inv.copy(this.matrixWorld).invert();
  _ray.copy(raycaster.ray).applyMatrix4(_inv);
  // atoms the shader has cut away are not there to be pointed at either
  const clip = this.material.uniforms && this.material.uniforms.uClip && this.material.uniforms.uClip.value;
  const cutting = clip && clip.w < 900;
  if (cutting) _plane.set(_n.set(clip.x, clip.y, clip.z), -clip.w).applyMatrix4(_inv);
  let best = -1, bestT = Infinity;
  for (let i = 0; i < A.length; i++) {
    if (open && leaves[i] >= 0) continue;
    const a = A[i], r = radii[i];
    if (cutting && _plane.distanceToPoint(_point.set(a.x, a.y, a.z)) > 0) continue;
    const ox = a.x - _ray.origin.x, oy = a.y - _ray.origin.y, oz = a.z - _ray.origin.z;
    const t = ox * _ray.direction.x + oy * _ray.direction.y + oz * _ray.direction.z;
    if (t < 0 || t - r >= bestT) continue;                         // even its front lies behind what was already met
    const perp = ox * ox + oy * oy + oz * oz - t * t;
    if (perp > r * r) continue;
    const near = t - Math.sqrt(r * r - perp);
    if (near < bestT) { bestT = near; best = i; }
  }
  if (best < 0) return;
  _hit.copy(_ray.direction).multiplyScalar(bestT).add(_ray.origin).applyMatrix4(this.matrixWorld);
  const distance = raycaster.ray.origin.distanceTo(_hit);
  if (distance < raycaster.near || distance > raycaster.far) return;
  intersects.push({ distance, point: _hit.clone(), object: this, index: best, atom: A[best], face: null, uv: null });
}

// ---- bonds, as real cylinders. Molecules here are small, so the geometry is built once on the processor.
export function bondList(A, slack = 0.45) {
  const out = [], G = grid(A, 4);
  for (let i = 0; i < A.length; i++) {
    const a = A[i];
    for (const j of G.near(a.x, a.y, a.z, 4)) {
      if (j <= i) continue;
      const b = A[j], d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      const reach = covalent(a.e) + covalent(b.e) + slack;
      if (d > 0.4 && d < reach) out.push([i, j]);
    }
  }
  return out;
}
const COV = { H: 0.31, C: 0.76, N: 0.71, O: 0.66, S: 1.05, P: 1.07, F: 0.57, CL: 1.02, BR: 1.20, I: 1.39 };
const covalent = e => COV[(e || '').toUpperCase()] ?? 0.76;

const BOND_VERT = /* glsl */`
precision highp float;
attribute vec3 aCol;
varying vec3 vN, vW, vCol;
void main() {
  vCol = aCol;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BOND_FRAG = /* glsl */`
precision highp float;
uniform vec3 uEye;
uniform vec4 uClip, uTint;
uniform float uGlow;
varying vec3 vN, vW, vCol;
` + LIGHT + /* glsl */`
void main() {
  if (uClip.w < 900.0 && dot(vW, uClip.xyz) > uClip.w) discard;
  vec3 base = mix(vCol, uTint.rgb, uTint.a);
  gl_FragColor = vec4(shade(normalize(vN), normalize(uEye - vW), base, 1.0, 0.0) + base * uGlow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function bondMaterial(o = {}) {
  const f = FAMILY[o.family || 'stick'];
  const m = new THREE.ShaderMaterial({
    vertexShader: BOND_VERT, fragmentShader: BOND_FRAG,
    uniforms: {
      uEye: { value: new THREE.Vector3() }, uClip: { value: new THREE.Vector4(0, 1, 0, 999) },
      uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uGlow: { value: 0 }, ...UNIFORMS({ ...f, ...o }),
    },
  });
  m.onBeforeRender = (r, s, cam) => { m.uniforms.uEye.value.setFromMatrixPosition(cam.matrixWorld); m.uniformsNeedUpdate = true; };
  return m;
}

// each bond is drawn as two half cylinders, so it carries the colour of the atom at each end
export function bondsMesh(A, o = {}) {
  const { radius = 0.17, colour = a => el(a.e)[1], bonds = bondList(A), material = bondMaterial(o) } = o;
  const tube = new THREE.CylinderGeometry(radius, radius, 1, 12, 1, true).translate(0, 0.5, 0);
  const pos = [], nor = [], col = [], idx = [];
  const a0 = new THREE.Vector3(), a1 = new THREE.Vector3(), mid = new THREE.Vector3(), dir = new THREE.Vector3();
  const q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), nm = new THREE.Matrix3();
  const c = new THREE.Color(), P = tube.attributes.position, N = tube.attributes.normal, I = tube.index;
  for (const [i, j] of bonds) {
    a0.set(A[i].x, A[i].y, A[i].z); a1.set(A[j].x, A[j].y, A[j].z);
    mid.addVectors(a0, a1).multiplyScalar(0.5);
    for (const [from, to, atom] of [[a0, mid, A[i]], [a1, mid, A[j]]]) {
      dir.subVectors(to, from);
      q.setFromUnitVectors(UP, dir.clone().normalize());
      m.compose(from, q, new THREE.Vector3(1, dir.length(), 1));
      nm.getNormalMatrix(m);
      const base = pos.length / 3;
      c.set(colour(atom));
      for (let k = 0; k < P.count; k++) {
        const v = new THREE.Vector3().fromBufferAttribute(P, k).applyMatrix4(m);
        const nv = new THREE.Vector3().fromBufferAttribute(N, k).applyMatrix3(nm).normalize();
        pos.push(v.x, v.y, v.z); nor.push(nv.x, nv.y, nv.z); col.push(c.r, c.g, c.b);
      }
      for (let k = 0; k < I.count; k++) idx.push(base + I.getX(k));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingBox(); g.computeBoundingSphere();
  tube.dispose();
  return new THREE.Mesh(g, material);
}
