// The signal inside the cell, under the membrane: the G protein, adenylyl cyclase, cAMP, protein kinase A, and a heart.
//
// EVERYTHING IN THIS FILE IS DRAWN. These bodies are not structures, they are not to scale with the receptor, and nothing of
// what they do is computed from anything. The order of the steps is the textbook one. There is no number on them, and none
// may be added: no concentration, no rate, no time.
//
// How they say that they are drawn: a measured thing on this page is made of atoms. These are smooth bodies with a dark
// outline. They wait in a pale grey blue. When the signal reaches one it takes on the colour of adrenaline, so the eye can
// follow one colour from the pocket to the heart. Nothing carries a name until he points at it.
//
// All bodies are one mesh, and their outlines one more. Each vertex knows its body, and a body is moved by one matrix.
import * as THREE from 'three';
import { register } from '../m1-2/interactive.js';
import { clay, meet } from './clay.js';

export const SIGNAL = 0x35c26b;                                   // the colour of adrenaline's carbon, and of whatever the signal has reached
const PALE = 0xa9bac6, PALER = 0xbccad3, EDGE = 0x1c2c36, EDGE_WIDE = 0.0021;       // the outline: its width for each metre from the eye
const DOTS = 20, DOT = 0.019;                                     // how many cAMP there are to see, and the radius of one, in metres
const REST = { rate: 0.95, force: 0.42 }, FULL = { rate: 1.9, force: 1 };            // beats in a second and depth of a beat, only for the eye. Never written anywhere

const egg = (at, r, more) => ({ at, r, ...more }), rod = (from, to, r0, r1 = r0, more) => ({ from, to, r: [r0, r1], ...more });
const red = 0xb5383b, dark = 0x9a2f3a, vein = 0x5f7fb8, artery = 0xcf4a45;
const BODIES = {
  alpha: { soft: 0.055, cell: 0.018, pieces: [egg([0, 0, 0], [0.104, 0.084, 0.086], { colour: PALE }), egg([-0.08, -0.014, 0.014], [0.066, 0.064, 0.062], { colour: PALE }), rod([0.014, 0.05, 0], [0.016, 0.285, 0], 0.029, 0.02, { colour: PALE, soft: 0.04 })] },
  beta: { soft: 0.036, cell: 0.0165, pieces: [...[0, 1, 2, 3, 4, 5, 6].map(i => egg([0.063 * Math.cos(i * 2 * Math.PI / 7), 0.063 * Math.sin(i * 2 * Math.PI / 7), 0], [0.041, 0.041, 0.044], { colour: PALER, soft: 0.014 })), egg([0, 0, 0.063], [0.031, 0.031, 0.041], { cut: true }), rod([-0.09, -0.054, 0.024], [0.024, -0.106, 0.024], 0.02, 0.02, { colour: PALE, soft: 0.014 })] },
  cyclase: { soft: 0.03, cell: 0.021, pieces: [egg([-0.062, 0, 0], [0.078, 0.082, 0.078], { colour: PALE }), egg([0.066, 0.006, 0], [0.076, 0.08, 0.076], { colour: PALE }),
    ...[-0.115, -0.07, -0.024, 0.024, 0.07, 0.115].map((x, i) => rod([x * 0.8, 0.1, -0.02], [x, 0.53, i % 2 ? -0.045 : -0.005], 0.027, 0.03, { colour: PALER, soft: 0.02 })), egg([0, -0.045, 0.07], [0.02, 0.05, 0.04], { cut: true, soft: 0.02 })] },
  holder: { soft: 0.04, cell: 0.017, pieces: [rod([-0.12, 0, 0], [0.12, 0, 0], 0.031, 0.031, { colour: PALE }), ...[-1, 1].flatMap(s => [egg([0.12 * s, 0, 0], [0.06, 0.05, 0.055], { colour: PALE }), egg([0.138 * s, 0.03, 0.054], [0.019, 0.019, 0.019], { cut: true, soft: 0.012 }), egg([0.084 * s, -0.022, 0.054], [0.019, 0.019, 0.019], { cut: true, soft: 0.012 })])] },
  worker: { soft: 0.04, cell: 0.0175, pieces: [egg([0, 0.031, 0], [0.06, 0.05, 0.054], { colour: PALER }), egg([0.007, -0.043, 0], [0.072, 0.056, 0.06], { colour: PALER }), egg([0.074, 0.002, 0.014], [0.036, 0.016, 0.048], { cut: true, soft: 0.018 })] },
  heart: { soft: 0.035, cell: 0.0165, pieces: [egg([0.022, -0.045, -0.004], [0.083, 0.112, 0.078], { colour: red }), egg([-0.034, -0.018, 0.03], [0.074, 0.09, 0.06], { colour: red }), egg([0.046, -0.13, 0.004], [0.045, 0.045, 0.045], { colour: red }),
    egg([-0.084, 0.07, 0.004], [0.05, 0.052, 0.05], { colour: dark, soft: 0.018 }), egg([0.076, 0.074, -0.022], [0.046, 0.042, 0.046], { colour: dark, soft: 0.018 }),
    rod([0.006, 0.05, -0.006], [-0.006, 0.145, -0.012], 0.027, 0.025, { colour: artery, soft: 0.016 }), rod([-0.006, 0.145, -0.012], [0.03, 0.182, -0.026], 0.025, 0.024, { colour: artery, soft: 0.016 }), rod([0.03, 0.182, -0.026], [0.066, 0.165, -0.046], 0.024, 0.022, { colour: artery, soft: 0.016 }), rod([0.066, 0.165, -0.046], [0.078, 0.11, -0.062], 0.022, 0.02, { colour: artery, soft: 0.016 }),
    rod([-0.014, 0.05, 0.046], [0.034, 0.128, 0.02], 0.025, 0.021, { colour: vein, soft: 0.014 }), rod([0.034, 0.128, 0.02], [0.088, 0.14, 0.006], 0.019, 0.016, { colour: vein, soft: 0.014 }), rod([-0.086, 0.1, -0.006], [-0.082, 0.19, -0.012], 0.02, 0.02, { colour: vein, soft: 0.014 })] },
};
// Where each one waits, in the room, in metres: the receptor stands on x 0, z -1.9, and the cut face of the membrane is at z -1.905.
// Under the membrane there is about half a metre. The G protein waits on the free side of helix 6, where he sees its finger go into the
// opening. From there the signal runs before the receptor and round to his left: the cyclase in the membrane, and then towards him.
const V = (x, y, z) => new THREE.Vector3(x, y, z), turn = (y, x = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const lean = (x, y, z, round = 0) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(x, y, z).normalize()).multiply(turn(round));      // its finger points this way
const PLACE = {
  alpha: { rest: [V(0.27, 0.165, -1.24), lean(-0.1, 1, -0.1, -0.3)], docked: [V(0.08, 0.26, -1.72), lean(-0.25, 0.92, -0.58, -0.3)], away: [V(-1.0, 0.185, -1.575), lean(-0.25, 1, -0.2, 0.5)], round: [V(0.52, 0.07, -0.74), V(-0.62, 0.07, -0.44)] },
  beta: { rest: [V(0.475, 0.16, -1.30), turn(-0.25)], docked: [V(0.285, 0.215, -1.66), turn(-0.2)], away: [V(0.37, 0.18, -1.60), turn(-0.25)] },
  cyclase: { rest: [V(-1.17, 0.235, -1.735), turn(0.5)] },
  holder: { rest: [V(-1.50, 0.25, -1.29), turn(0.85)] },
  workerA: { rest: [V(-1.545, 0.37, -1.235), turn(0.85, 0, 0.1)], free: [V(-1.66, 0.42, -1.02), turn(1.1, 0, 0.3)] },
  workerB: { rest: [V(-1.44, 0.12, -1.33), turn(0.85, 0, Math.PI - 0.1)], free: [V(-1.44, 0.22, -0.98), turn(1.1, 0, 2.8)] },
  heart: { rest: [V(-1.74, 0.47, -0.74), turn(1.17, -0.1)], size: 1.25 },
};
PLACE.workerA.at = [V(-1.70, 0.615, -0.99), turn(1.2, 0, 0.5)]; PLACE.workerB.at = [V(-1.60, 0.455, -0.50), turn(1.2, 0, 2.6)];      // at the heart
const PARTS = [['alpha', 'alpha', 'gprotein'], ['beta', 'beta', 'gprotein'], ['cyclase', 'cyclase', 'cyclase'], ['holder', 'holder', 'kinase'], ['workerA', 'worker', 'kinase'], ['workerB', 'worker', 'kinase'], ['heart', 'heart', 'heart']], HEART = 6, COUNT = PARTS.length;
// Seconds since the receptor has its new shape. The order is the lesson: none begins before the one before it has come to its place
export const STEPS = { dock: [0.2, 2.2], take: [2.2, 3.0], leave: [3.2, 5.2], wake: [5.2, 5.9], camp: [5.9, 9.6], bind: [8.2, 9.8], open: [9.8, 10.8], go: [10.8, 12.7], heart: [12.7, 15.7] }, END = 15.8;
const soft = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, part = (t, [a, b]) => soft((t - a) / (b - a));
const BOW_A = V(0.03, -0.05, 0.02), BOW_B = V(0.02, -0.02, 0.02), WORKERS = [4, 5];      // the bow in which the two parts of the G protein come to the receptor
const SEATS = [[-0.138, 0.03, 0.056], [0.138, 0.03, 0.056], [-0.084, -0.022, 0.056], [0.084, -0.022, 0.056]].map(p => V(...p));      // where cAMP sits on protein kinase A, in its own frame
// where the others go: between the cyclase and protein kinase A, spread as seeds are in a sunflower
const CLOUD = Array.from({ length: DOTS }, (_, i) => { const a = i * 2.39996, r = (0.07 + 0.016 * i) / 0.32; return V(-1.235 + 0.30 * Math.cos(a) * r, 0.235 + 0.33 * (((i * 7) % DOTS) / DOTS - 0.45), -1.46 + 0.62 * Math.sin(a) * r); });
// one beat: quickly together, slowly apart, then rest. p: how far through the beat, 0 to 1
export const beat = p => (p < 0.16 ? soft(p / 0.16) : p < 0.3 ? 1 - 0.12 * soft((p - 0.16) / 0.14) : p < 0.62 ? 0.88 * (1 - soft((p - 0.3) / 0.32)) : 0);

const VERT = /* glsl */`
attribute vec3 aCol; attribute float aBody;
uniform mat4 uBody[${COUNT}];
uniform vec4 uLook[${COUNT}];                                       // how far the signal has reached this body; how much it shines because a ray is on it
uniform vec4 uDot[${DOTS}];                                         // one cAMP: its place and its size
uniform vec2 uDots; uniform float uBeat, uEdge;
uniform vec3 uSignal;
varying vec3 vN, vV, vCol; varying float vLit, vHot, vRed;
void main() {
  vec3 p = position, n = normal; int i = int(aBody + 0.5); float here = 1.0;
  vCol = aCol; vRed = 0.0;
  if (i >= ${COUNT}) { vec4 d = uDot[i - ${COUNT}]; here = d.w; p = p * d.w + d.xyz; vLit = uDots.x; vHot = uDots.y; }
  else {
    if (i == ${HEART}) {                                            // the ventricles draw together and the tip comes up; the vessels stay
      float w = uBeat * (1.0 - smoothstep(-0.01, 0.1, p.y)); p.xz *= 1.0 - 0.22 * w; p.y += (0.06 - p.y) * 0.13 * w; vRed = 1.0;
    }
    p = (uBody[i] * vec4(p, 1.0)).xyz; n = mat3(uBody[i]) * n; vLit = uLook[i].x; vHot = uLook[i].y;
  }
  vec4 eye = modelViewMatrix * vec4(p, 1.0); vec3 seen = normalize(normalMatrix * n);
  eye.xyz += seen * uEdge * -eye.z;
  vN = n; vV = normalize(-eye.xyz) * mat3(viewMatrix) * mat3(modelMatrix);      // the light belongs to this small world, so it stays when the world is turned
  gl_Position = here < 0.0005 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * eye;
}`;
const FRAG = /* glsl */`
varying vec3 vN, vV, vCol; varying float vLit, vHot, vRed;
uniform vec3 uSignal, uEdgeCol; uniform float uEdge;
void main() {
  if (uEdge > 0.0) gl_FragColor = vec4(uEdgeCol, 1.0);
  else {
    vec3 n = normalize(vN), v = normalize(vV);
    float light = dot(n, normalize(vec3(-0.42, 0.74, 0.52))) * 0.5 + 0.5, rim = 1.0 - max(dot(n, v), 0.0);
    float tone = 0.42 + 0.26 * smoothstep(0.36, 0.50, light) + 0.20 * smoothstep(0.66, 0.78, light) + 0.22 * smoothstep(0.90, 0.97, light);      // four tones with soft borders, as with a brush
    vec3 base = mix(vCol, uSignal, vLit * (1.0 - vRed));
    vec3 c = base * tone + base * (0.06 * vLit + 0.28 * vHot) + vec3(0.14) * smoothstep(0.55, 0.95, rim) * (0.5 + 0.5 * n.y);
    gl_FragColor = vec4(c, 1.0);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---- the trace: a pen goes over a plate again and again, and the line is as high as the beat is strong. No number, no scale
const PEN = 256, SWEEP = 6.5, TRACE = { w: 0.56, h: 0.18 };
const TRACE_FRAG = /* glsl */`
uniform sampler2D uLine; uniform float uPen; uniform vec3 uCol; uniform float uHot; varying vec2 vUv;
float y(float i) { return 0.16 + 0.66 * texture2D(uLine, vec2((i + 0.5) / ${PEN}.0, 0.5)).r; }
float near(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
void main() {
  vec2 size = vec2(${TRACE.w}, ${TRACE.h}), p = vUv * size, q = abs(p - size * 0.5) - size * 0.5 + 0.014;
  float out_ = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.014; if (out_ > 0.0) discard;
  float u = (vUv.x - 0.04) / 0.92 * ${PEN}.0, i = floor(u - 0.5), d = 1.0;
  if (u > 0.0 && u < ${PEN}.0) for (float k = -2.0; k <= 2.0; k += 1.0) {
    float a = i + k, b = a + 1.0, gone = mod(a - uPen, ${PEN}.0);
    if (a < 0.0 || b > ${PEN - 1}.0 || gone < 12.0) continue;                   // a gap runs before the pen
    d = min(d, near(p, vec2((0.04 + 0.92 * (a + 0.5) / ${PEN}.0) * size.x, y(a) * size.y), vec2((0.04 + 0.92 * (b + 0.5) / ${PEN}.0) * size.x, y(b) * size.y)));
  }
  float edge = smoothstep(-0.0035, -0.0025, out_);
  vec3 c = mix(mix(vec3(0.012, 0.028, 0.042), vec3(0.03, 0.06, 0.08), uHot), vec3(0.08, 0.42, 0.44), edge);
  gl_FragColor = vec4(mix(c, uCol, 1.0 - smoothstep(0.0016, 0.0030, d)), 1.0);
  #include <colorspace_fragment>
}`;

const ray = new THREE.Ray(), inverse = new THREE.Matrix4(), ball = new THREE.Sphere(), spot = new THREE.Vector3(), q0 = new THREE.Quaternion();

export class Cascade {
  // on: { select(hit) }
  constructor({ on = {} } = {}) {
    this.object = new THREE.Group(); this.object.name = 'the signal';
    this.T = 0; this.k = 1; this.playing = false; this.vigour = 0; this.beats = 0; this.now = 0; this.clock = 0;      // T: seconds into the signal. k: 1 as the signal says, 0 everything back in its place
    const skins = Object.fromEntries(Object.entries(BODIES).map(([k, b]) => [k, clay(b.pieces, b)])), sphere = new THREE.IcosahedronGeometry(1, 1);
    const all = { position: [], normal: [], aCol: [], aBody: [] }, index = [], add = (pos, nor, col, idx, n) => { const from = all.aBody.length; all.position.push(...pos); all.normal.push(...nor); all.aCol.push(...col); for (let i = 0; i < pos.length / 3; i++) all.aBody.push(n); for (const i of idx) index.push(from + i); };
    PARTS.forEach(([, skin], n) => { const s = skins[skin]; add(s.position, s.normal, s.colour, s.index, n); });
    const pale = new THREE.Color(SIGNAL); for (let i = 0; i < DOTS; i++) add(sphere.attributes.position.array, sphere.attributes.normal.array, Array.from({ length: sphere.attributes.position.count }, () => pale.toArray()).flat(), [...Array(sphere.attributes.position.count).keys()], COUNT + i);
    const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(all)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, k === 'aBody' ? 1 : 3)); g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(V(-0.8, 0.4, -1.3), 1.5); g.boundingBox = new THREE.Box3(V(-2, 0, -2), V(0.5, 1, -0.3)); this.triangles = index.length / 3;

    this.look = PARTS.map(() => new THREE.Vector4()); this.dots = Array.from({ length: DOTS }, () => new THREE.Vector4(0, 0, 0, 0));
    this.nodes = PARTS.map(([name, skin, what], n) => this.node(name, skins[skin], what, n));
    this.uniforms = { uBody: { value: this.nodes.map(n => n.matrix) }, uLook: { value: this.look }, uDot: { value: this.dots }, uDots: { value: new THREE.Vector2(1, 0) }, uBeat: { value: 0 }, uSignal: { value: new THREE.Color(SIGNAL) }, uEdgeCol: { value: new THREE.Color(EDGE) } };
    const material = (edge, side) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side, uniforms: { ...this.uniforms, uEdge: { value: edge } } });
    this.body = new THREE.Mesh(g, material(0, THREE.FrontSide)); this.edge = new THREE.Mesh(g, material(EDGE_WIDE, THREE.BackSide)); this.body.name = 'bodies'; this.edge.name = 'outlines';
    this.body.raycast = this.edge.raycast = () => {};             // the nodes answer for them, each for its own body
    this.object.add(this.body, this.edge, ...this.nodes);

    // all the cAMP together: one thing to point at
    this.camp = new THREE.Group(); this.camp.name = 'cAMP'; this.camp.raycast = (caster, found) => {
      ray.copy(caster.ray).applyMatrix4(inverse.copy(this.camp.matrixWorld).invert());
      for (const d of this.dots) { if (d.w < DOT / 2) continue; const h = ray.intersectSphere(ball.set(spot.copy(d), d.w), new THREE.Vector3()); if (h) this.report(caster, found, h, this.camp); }
    };
    this.object.add(this.camp); this.give(this.camp, 'camp', on);
    this.nodes.forEach((n, i) => this.give(n, PARTS[i][2], on));

    this.samples = new Uint8Array(PEN); this.line = new THREE.DataTexture(this.samples, PEN, 1, THREE.RedFormat); this.line.magFilter = this.line.minFilter = THREE.NearestFilter; this.line.needsUpdate = true;
    this.trace = new THREE.Mesh(new THREE.PlaneGeometry(TRACE.w, TRACE.h), new THREE.ShaderMaterial({ uniforms: { uLine: { value: this.line }, uPen: { value: 0 }, uCol: { value: new THREE.Color(0xdfe9ee) }, uHot: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: TRACE_FRAG }));
    this.trace.name = 'trace'; this.trace.position.set(-1.52, 0.115, -0.64); this.trace.quaternion.copy(turn(1.17, -0.75)); this.object.add(this.trace); this.give(this.trace, 'heart', on);
    this.step = {}; this.shine = new Float32Array(COUNT); this.round = new THREE.CubicBezierCurve3(PLACE.alpha.docked[0], ...PLACE.alpha.round, PLACE.alpha.away[0]);
    this.cleft = V(0, -0.05, 0.09).applyQuaternion(PLACE.cyclase.rest[1]).add(PLACE.cyclase.rest[0]);
    this.pen = 0; for (let t = 0; t < SWEEP; t += 1 / 72) this.write(1 / 72);      // the plate is not empty when he first sees it
    this.update(0);
  }

  // one body: nothing is drawn by it. It says where the body is, and it answers a ray at the very skin that is drawn
  node(name, skin, what, n) {
    const o = new THREE.Group(), size = PLACE[name].size || 1, r = Math.sqrt(skin.position.reduce((m, _, i, a) => (i % 3 ? m : Math.max(m, a[i] ** 2 + a[i + 1] ** 2 + a[i + 2] ** 2)), 0)); o.name = name; o.skin = skin; o.scale.setScalar(size); o.reach = r * size;
    o.raycast = (caster, found) => {
      ray.copy(caster.ray).applyMatrix4(inverse.copy(o.matrixWorld).invert());
      if (ray.distanceSqToPoint(spot.set(0, 0, 0)) > r * r) return;
      const t = meet(skin, ray, n === HEART ? (i, out) => this.squeeze(out.fromArray(skin.position, i * 3)) : undefined);
      if (t < Infinity) this.report(caster, found, ray.at(t, new THREE.Vector3()), o);
    };
    return o;
  }
  report(caster, found, at, object) { at.applyMatrix4(object.matrixWorld); const distance = at.distanceTo(caster.ray.origin); if (distance >= caster.near && distance <= caster.far) found.push({ distance, point: at, object, face: null, uv: null }); }
  // the same as in the shader
  squeeze(p) { const w = this.uniforms.uBeat.value * (1 - THREE.MathUtils.smoothstep(p.y, -0.01, 0.1)); p.x *= 1 - 0.22 * w; p.z *= 1 - 0.22 * w; p.y += (0.06 - p.y) * 0.13 * w; return p; }
  give(object, what, on) {
    const pointed = new Set();
    register(object, { kind: 'cascade', name: what, onSelect: hit => on.select?.(hit), onHover: (hit, slot) => { if (hit) pointed.add(slot); else pointed.delete(slot); object.hot = pointed.size ? 1 : 0; } });
    object.hot = 0;
  }

  // ---- the signal
  get running() { return this.playing && this.T < END; }
  get done() { return this.playing && this.T >= END; }
  get silent() { return !this.playing && this.T === 0 && this.vigour === 0; }
  play() { this.playing = true; this.T = 0; this.k = 1; }
  stop() { this.playing = false; }
  still() { this.playing = false; this.T = 0; this.k = 1; this.vigour = 0; this.update(0); }

  // body n between two places of its own. bow: how far it leaves the straight way in the middle
  go(n, a, b, t, bow = null) { const o = this.nodes[n]; o.position.lerpVectors(a[0], b[0], t); if (bow) o.position.addScaledVector(bow, Math.sin(Math.PI * t)); o.quaternion.slerpQuaternions(a[1], b[1], t); }
  // once a frame
  update(dt) {
    if (this.playing) this.T = Math.min(END, this.T + dt);
    else if (this.T > 0) { this.k = Math.max(0, this.k - dt / 2.2); if (this.k === 0) { this.T = 0; this.k = 1; } }
    this.clock += dt;
    const T = this.T, k = this.playing || !T ? 1 : soft(this.k), s = this.step, { nodes: at, look, dots } = this;
    for (const n in STEPS) s[n] = T ? part(T, STEPS[n]) : 0;
    if (s.leave > 0) { this.go(0, PLACE.alpha.docked, PLACE.alpha.away, s.leave); this.round.getPoint(s.leave, at[0].position); this.go(1, PLACE.beta.docked, PLACE.beta.away, s.leave); }
    else { this.go(0, PLACE.alpha.rest, PLACE.alpha.docked, s.dock, BOW_A); this.go(1, PLACE.beta.rest, PLACE.beta.docked, s.dock, BOW_B); }
    this.go(2, PLACE.cyclase.rest, PLACE.cyclase.rest, 0); this.go(3, PLACE.holder.rest, PLACE.holder.rest, 0); this.go(HEART, PLACE.heart.rest, PLACE.heart.rest, 0);
    for (const n of WORKERS) { const w = PLACE[PARTS[n][0]]; if (s.go > 0) this.go(n, w.free, w.at, s.go); else this.go(n, w.rest, w.free, s.open); }
    // how far the signal has reached each of them. On the way back everything returns to its place, and the colour goes
    const shine = this.shine; shine[0] = s.take; shine[1] = s.take * 0.45 * (1 - s.leave * 0.6); shine[2] = s.wake; shine[3] = s.bind * 0.55; shine[4] = shine[5] = s.bind; shine[HEART] = 0;
    for (let n = 0; n < COUNT; n++) {
      const o = at[n]; if (k < 1) { const rest = PLACE[PARTS[n][0]].rest; o.position.lerp(rest[0], 1 - k); o.quaternion.slerp(rest[1], 1 - k); }
      o.updateMatrix(); look[n].set(shine[n] * k, o.hot, 0, 0);
    }

    // cAMP comes out of the cleft of the cyclase one after another. The first four take their places on protein kinase A
    for (let i = 0; i < DOTS; i++) {
      const d = dots[i], age = T - (STEPS.camp[0] + i / DOTS * (STEPS.camp[1] - STEPS.camp[0] - 1.1)), from = this.cleft;
      if (age <= 0) { d.w = 0; continue; }
      if (i < SEATS.length) { const t = soft(age / 2); spot.copy(SEATS[i]).applyMatrix4(at[3].matrix); d.x = from.x + (spot.x - from.x) * t; d.y = from.y + (spot.y - from.y) * t + 0.09 * Math.sin(Math.PI * t) * (i % 2 ? 1 : 0.5); d.z = from.z + (spot.z - from.z) * t; }
      else { const t = soft(age / 1.7), w = this.clock * 0.55 + i * 1.7, to = CLOUD[i]; d.x = from.x + (to.x - from.x) * t + 0.012 * Math.sin(w); d.y = from.y + (to.y - from.y) * t + 0.010 * Math.sin(w * 1.3 + 1); d.z = from.z + (to.z - from.z) * t + 0.012 * Math.cos(w * 0.9); }      // never quite still
      d.w = DOT * soft(age / 0.35) * k;
    }
    this.uniforms.uDots.value.set(1, this.camp.hot);

    // ---- the heart. Faster and stronger when the signal has come, and back to its rest when it has gone. It never stops
    const want = s.heart * k;
    this.vigour = this.playing ? want : Math.min(this.vigour, want);
    this.write(dt); this.trace.material.uniforms.uHot.value = this.trace.hot; at[HEART].hot = Math.max(at[HEART].hot, 0);
    this.trace.material.uniforms.uCol.value.set(0xdfe9ee).lerp(this.uniforms.uSignal.value, this.vigour);
  }
  get rate() { return REST.rate + (FULL.rate - REST.rate) * this.vigour; }
  get force() { return REST.force + (FULL.force - REST.force) * this.vigour; }
  write(dt) {
    this.beats += this.rate * dt; const now = this.force * beat(this.beats % 1), was = this.pen;
    this.uniforms.uBeat.value = now; this.pen += dt / SWEEP * PEN;
    for (let i = Math.floor(was); i <= Math.floor(this.pen); i++) this.samples[i % PEN] = Math.round(255 * now);
    this.pen %= PEN; this.line.needsUpdate = true; if (this.trace) this.trace.material.uniforms.uPen.value = Math.floor(this.pen);
  }
  // is a place in the room, told in the frame this was built in, near one of the bodies? A panel must not stand there
  near(at, margin) { return this.nodes.some(o => Math.hypot(o.position.x - at.x, o.position.z - at.z) < o.reach + margin); }
}
