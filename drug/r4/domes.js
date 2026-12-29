// Atoms the graphics chip can skip when they are hidden.
//
// Up to R3.0 every atom is a flat square, and the shader works out the depth of each pixel by itself. The chip then cannot
// know that a pixel is hidden before the shader has run, so it runs for every atom behind every other atom: about sixteen
// times for each pixel of the receptor. Here each atom is a small dome that always faces the eye and lies on the sphere
// itself. Its depth is plain geometry, the shader throws nothing away, and what is hidden costs next to nothing.
// The dome is only a carrier. What is seen on it is the sphere, worked out for each pixel as before, and the light is that
// of r2/mol.js, line by line. The ray test is the one of r2/mol.js too: it ends on the surface of an atom.
import * as THREE from 'three';
import { atomsMesh, grid, el, UNIFORMS, FAMILY } from '../r2/mol.js';

// How far out each ring of a dome lies, 1 being the outline, and its corners. For near by, further off, and far away
export const NEAR = [[0.75, 12], [1, 24]], FAR = [[0.75, 8], [1, 16]], TINY = [[0.75, 6], [1, 12]];     // 48, 32 and 24 triangles

// Corners: x is the ring, 0 at the pole and 1 at the outline; y and z the direction around it. Flat pieces lie inside a
// round thing, so the outline stands out a little and the rings are lifted a little: half of the error outside, half inside.
const built = new Map();
function dome(rings) {
  if (built.has(rings)) return built.get(rings);
  const out = 2 / (1 + Math.cos(Math.PI / rings.at(-1)[1])), steps = [0, ...rings.map(r => Math.asin(r[0]))];
  const lift = 2 / (1 + Math.cos(Math.max(...steps.slice(1).map((a, i) => a - steps[i])) / 2));
  const at = [0, 0, 0], index = [];
  let from = 0, size = 1;
  for (const [r, n] of rings) {
    const start = at.length / 3, far = r === 1 ? out : 1;
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; at.push(r, Math.cos(a) * far, Math.sin(a) * far); }
    for (let i = 0; i < n; i++) {
      const b = start + i, c = start + (i + 1) % n;
      if (size === 1) { index.push(0, b, c); continue; }
      const p = from + (i >> 1), q = from + ((i >> 1) + 1) % size;  // twice as many corners as the ring before
      if (i & 1) index.push(p, b, c, p, c, q); else index.push(p, b, c);
    }
    from = start; size = n;
  }
  const d = { corners: new THREE.BufferAttribute(new Float32Array(at), 3), index: new THREE.BufferAttribute(new Uint16Array(index), 1), lift, triangles: index.length / 3 };
  built.set(rings, d);
  return d;
}

const VERT = /* glsl */`
precision highp float;
attribute vec3 iPos, iCol;
attribute vec4 iAtom;                                               // radius; light when closed; light when open; when it leaves, 0 to 1, or -1 if it stays
attribute vec4 iNa, iNb, iNc, iNd;                                  // a neighbour's place and radius; the radius is negative if that neighbour leaves
#ifdef WHOLE
attribute float iWhole;                                             // the number of the molecule this atom belongs to
uniform float uGone;                                                // this one is not here now
uniform vec2 uHot;                                                  // these two shine: one for each hand
flat varying float vHot;
#endif
uniform float uOpen, uLift;
varying vec3 vOut;
flat varying vec3 vCen, vCol;
flat varying float vRad, vAo;
flat varying vec4 wNa, wNb, wNc, wNd;
vec4 toView(vec4 nb, float s) { return vec4((modelViewMatrix * vec4(nb.xyz, 1.0)).xyz, (nb.w < 0.0 ? -nb.w * (1.0 - uOpen) : nb.w) * s); }
void main() {
  float s = length(modelViewMatrix[0].xyz);                         // the object's own scale, baked into modelView
  // Opening: the atoms in front shrink to nothing, the ones beside the pocket first
  float here = iAtom.w < 0.0 ? 1.0 : 1.0 - smoothstep(iAtom.w * 0.7, iAtom.w * 0.7 + 0.3, uOpen);
  vCen = (modelViewMatrix * vec4(iPos, 1.0)).xyz; vCol = iCol; vAo = mix(iAtom.y, iAtom.z, uOpen);
  vRad = iAtom.x * s * here;
  wNa = toView(iNa, s); wNb = toView(iNb, s); wNc = toView(iNc, s); wNd = toView(iNd, s);
#ifdef WHOLE
  if (abs(iWhole - uGone) < 0.5) here = 0.0;
  vHot = abs(iWhole - uHot.x) < 0.5 || abs(iWhole - uHot.y) < 0.5 ? 1.0 : 0.0;
#endif
  // The part of a sphere that can be seen from one point is a cap. Its edge is the outline, a little in front of the middle.
  float far = length(vCen), sine = min(vRad / far, 0.99);
  vec3 f = vCen / -far, side = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  float a = position.x * sqrt(1.0 - sine * sine), lift = position.x < 0.99 ? uLift : 1.0;
  vOut = ((side * position.y + cross(f, side) * position.z) * a + f * sqrt(1.0 - a * a)) * lift;
  gl_Position = here < 0.004 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * vec4(vCen + vOut * vRad, 1.0);    // a gone atom costs no pixel
}`;

const FRAG = /* glsl */`
precision highp float;
uniform mat3 uToWorld;
uniform vec4 uTint;                                                 // a colour laid over the atom's own, and how much of it
uniform float uContact, uGlow;
varying vec3 vOut;
flat varying vec3 vCen, vCol;
flat varying float vRad, vAo;
flat varying vec4 wNa, wNb, wNc, wNd;
#ifdef WHOLE
flat varying float vHot;
#endif
uniform vec3 uSky, uGround, uKey, uFill, uBack;
uniform float uRough, uSpec, uEnv, uFres, uAoDepth;
const vec3 KEYDIR = vec3(-0.42, 0.74, 0.52), FILLDIR = vec3(0.68, -0.12, 0.36), BACKDIR = vec3(0.10, 0.25, -0.95);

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
  vec3 refl = normalize(mix(reflect(-v, n), n, uRough));
  vec3 env = envSample(refl);
  float fres = uFres * pow(1.0 - max(dot(n, v), 0.0), 4.0);
  float shine = pow(max(dot(n, normalize(normalize(KEYDIR) + v)), 0.0), mix(14.0, 190.0, 1.0 - uRough)) * uSpec;
  float shadeAo = mix(1.0, ao, uAoDepth) * mix(1.0, 0.34, occ);
  return (diffuse + env * uEnv * 0.22) * shadeAo + env * fres * ao + uKey * shine * ao;
}
float touch(vec3 p, vec4 nb) {
  if (nb.w <= 0.0) return 0.0;
  float d = length(p - nb.xyz) - nb.w;                              // distance from this point to the neighbour's surface
  return 1.0 - smoothstep(0.0, nb.w * 0.45, d);
}
// Two atoms that are bonded cut each other in a ring. Flat pieces would cut in a jagged line. So a pixel asks whether the
// ray meets the neighbour first, and then shows the neighbour.
void before(vec3 rd, vec4 nb, inout float t, inout vec4 ball) {
  float b = dot(rd, nb.xyz), h = b * b - dot(nb.xyz, nb.xyz) + nb.w * nb.w;
  if (nb.w <= 0.0 || h <= 0.0) return;
  float u = b - sqrt(h);
  if (u < t) { t = u; ball = nb; }
}
void main() {
  vec3 rd = normalize(vCen + vOut * vRad);
  float b = dot(rd, vCen), t = b - sqrt(max(b * b - dot(vCen, vCen) + vRad * vRad, 0.0));
  vec4 ball = vec4(vCen, vRad);
  before(rd, wNa, t, ball); before(rd, wNb, t, ball); before(rd, wNc, t, ball); before(rd, wNd, t, ball);
  vec3 p = rd * t, n = normalize(uToWorld * ((p - ball.xyz) / ball.w)), v = normalize(uToWorld * -rd);
  float occ = max(max(touch(p, wNa), touch(p, wNb)), max(touch(p, wNc), touch(p, wNd))) * uContact;
  vec3 base = mix(vCol, uTint.rgb, uTint.a);
  float glow = uGlow;
#ifdef WHOLE
  glow += vHot * 0.32;
#endif
  gl_FragColor = vec4(shade(n, v, base, vAo, clamp(occ, 0.0, 1.0)) + base * glow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// whole: the atoms carry the number of their molecule, so that one molecule can be taken away or lit
export function domeMaterial({ family = 'protein', whole = false, contact, ...o } = {}) {
  const f = FAMILY[family];
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, defines: whole ? { WHOLE: 1 } : {},
    uniforms: {
      uOpen: { value: 0 }, uLift: { value: 1 }, uContact: { value: contact ?? f.contact }, uToWorld: { value: new THREE.Matrix3() },
      uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uGlow: { value: 0 }, uGone: { value: -1 }, uHot: { value: new THREE.Vector2(-1, -1) },
      ...UNIFORMS({ ...f, ...o }),
    },
  });
  // The eye's turn comes from its matrix. Never from getWorldPosition(): that rebuilds the matrix without the visitor's own movement.
  m.onBeforeRender = (r, s, cam, g) => {
    m.uniforms.uToWorld.value.setFromMatrix4(cam.matrixWorld); m.uniforms.uLift.value = g.userData.lift;
    m.uniformsNeedUpdate = true;                                    // the two eyes differ, so send it for each eye
  };
  return m;
}

// One mesh for many atoms, with the attributes of r2/mol.js. They are drawn in the order of the list, so the ones in front
// belong first. leaves: when an atom goes as the molecule opens, 0 to 1, or -1 if it stays. wholes: the number of the
// molecule each atom belongs to; atoms of different molecules are not neighbours, so that one can be taken away.
const RAY = atomsMesh([{ x: 0, y: 0, z: 0, e: 'C' }]).raycast;
export function domesMesh(A, { material, detail = NEAR, wholes = null, leaves = null, ao = null, aoOpen = ao, radius = a => el(a.e)[0], colour = a => el(a.e)[1], ...look } = {}) {
  const n = A.length, g = new THREE.InstancedBufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), atom = new Float32Array(n * 4);
  const nb = [0, 1, 2, 3].map(() => new Float32Array(n * 4)), radii = Float32Array.from(A, radius), c = new THREE.Color();
  const most = radii.reduce((a, b) => Math.max(a, b), 0), G = grid(A, 2 * most || 1), found = [], box = new THREE.Box3(), v = new THREE.Vector3();
  A.forEach((a, i) => {
    pos.set([a.x, a.y, a.z], i * 3); box.expandByPoint(v.set(a.x, a.y, a.z));
    c.set(colour(a, i)).toArray(col, i * 3);
    atom.set([radii[i], ao ? ao[i] : 1, aoOpen ? aoOpen[i] : 1, leaves ? leaves[i] : -1], i * 4);
    found.length = 0;                                             // the four nearest atoms whose spheres touch this one
    for (const j of G.near(a.x, a.y, a.z, radii[i] + most)) {
      if (j === i || (wholes && wholes[j] !== wholes[i])) continue;
      const d = Math.hypot(A[j].x - a.x, A[j].y - a.y, A[j].z - a.z);
      if (d <= radii[i] + radii[j]) found.push([d, j]);
    }
    found.sort((p, q) => p[0] - q[0]);
    for (let k = 0; k < 4 && k < found.length; k++) { const j = found[k][1]; nb[k].set([A[j].x, A[j].y, A[j].z, radii[j] * (leaves && leaves[j] >= 0 ? -1 : 1)], i * 4); }
  });
  const give = (name, array, size) => g.setAttribute(name, new THREE.InstancedBufferAttribute(array, size));
  give('iPos', pos, 3); give('iCol', col, 3); give('iAtom', atom, 4);
  ['iNa', 'iNb', 'iNc', 'iNd'].forEach((k, i) => give(k, nb[i], 4));
  if (wholes) give('iWhole', Float32Array.from(wholes), 1);
  g.instanceCount = n;
  g.boundingBox = box.expandByScalar(most * 1.2);                   // three.js knows only one dome, so the bounds are set by hand
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  const mesh = new THREE.Mesh(g, material || domeMaterial({ ...look, whole: !!wholes }));
  Object.assign(mesh.userData, { atoms: A, radii, leaves });
  mesh.raycast = RAY;
  detailOf(mesh, detail);
  return mesh;
}
export function detailOf(mesh, detail) {
  const g = mesh.geometry;
  if (g.userData.detail === detail) return;
  const d = dome(detail);
  g.setAttribute('position', d.corners); g.setIndex(d.index);
  Object.assign(g.userData, { detail, lift: d.lift, triangles: d.triangles });
}
