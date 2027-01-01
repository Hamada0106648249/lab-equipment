// The wall as a whole, at every size. At human size it is a thin sheet that stands across the room: a lipid bilayer is far too thin
// to show an edge there. On the way down it grows, always with the same grain, its edge gets a thickness, and then the lipids come
// out of it. Where the lipids themselves are drawn (./wall.js) there is nothing of this one; further off it goes on as a picture of
// them, and fades into the fluid.
//
// It is life size and stands at the place that he goes down to. Only what is on it grows. In its own frame, in metres: x across
// the wall, 0 on the gut side; y up; z out of the cut edge. So it has the axes of ./wall.js.
import * as THREE from 'three';
import { COLOUR } from '../r4/bilayer.js';
import { WATER, WATER_GLSL } from '../r8/fluid.js';
import { HALF, MIST } from './wall.js';

export const SHEET = { high: 2.05, deep: 1.5 };                   // metres: how high it is at human size, and how far it reaches from its cut edge
const MOST = { high: 5.7, deep: 9 };                              // metres from the point he goes down to: larger than this it need not be, the fluid hides the rest
const SKIN = 0xe3a195;                                            // the colour of the sheet at human size
const linear = hex => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`; };
const line = new THREE.Ray(), inverse = new THREE.Matrix4();
const AHEAD = new THREE.Vector3(0, 0, -1), along = new THREE.Vector3();

export class Far {
  // grain: the picture of ../r8/tablet.js. scale: metres for one angstrom at full size. floor: metres from the point he goes down to, down to the floor
  // belt: angstrom, the greasy middle. key: where the light comes from, in this frame
  constructor({ grain, scale, floor, belt, key }) {
    Object.assign(this, { scale, floor }); this.thick = 0; this.hole = null; this.low = -floor; this.high = SHEET.high - floor; this.deep = SHEET.deep;
    // three faces: to the gut, to him, and to the blood side. Each one is seen from outside only, and is made of strips that leave out the part
    // that the lipids themselves take. position: which corner. x: 0 or 1. y: 0 the lower end, 1 and 2 that part from and to, 3 the upper end.
    // z: 0 the cut, 1 as deep as that part, 2 the far end
    const at = [], face = [], index = [], put = (k, ...c) => { const n = at.length / 3; for (const p of c) { at.push(...p); face.push(k); } index.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    for (const [low, high, near, deep] of [[0, 3, 1, 2], [0, 1, 0, 1], [2, 3, 0, 1]]) { put(0, [0, low, deep], [0, low, near], [0, high, near], [0, high, deep]); put(2, [1, low, near], [1, low, deep], [1, high, deep], [1, high, near]); }
    for (const [low, high] of [[0, 1], [2, 3]]) put(1, [0, low, 0], [1, low, 0], [1, high, 0], [0, high, 0]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('face', new THREE.Float32BufferAttribute(face, 1)); g.setIndex(index);
    this.uniforms = { ...WATER, uGrain: { value: grain }, uSize: { value: new THREE.Vector4(0, this.low, this.high, this.deep) }, uHole: { value: new THREE.Vector3(this.low, this.low, 0) }, uZoom: { value: 0 }, uSharp: { value: 1 }, uLipid: { value: 0 }, uHuman: { value: 1 }, uGlow: { value: 0 }, uLight: { value: key.clone().normalize() } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `attribute float face; uniform vec4 uSize; uniform vec3 uHole; varying vec3 vAt, vRay; flat varying float vFace;
void main() {
  float y = position.y < 0.5 ? uSize.y : position.y < 1.5 ? uHole.x : position.y < 2.5 ? uHole.y : uSize.z, z = position.z < 0.5 ? 0.0 : position.z < 1.5 ? uHole.z : uSize.w;
  vAt = vec3(position.x * uSize.x, clamp(y, uSize.y, uSize.z), -min(z, uSize.w)); vFace = face;
  vec4 p = modelViewMatrix * vec4(vAt, 1.0); vRay = p.xyz; gl_Position = projectionMatrix * p;
}`,
      fragmentShader: `uniform sampler2D uGrain; uniform vec4 uSize; uniform vec3 uLight; uniform float uZoom, uSharp, uLipid, uHuman, uGlow; varying vec3 vAt, vRay; flat varying float vFace;
${WATER_GLSL}
// the same grain at every size, as on the way to the surface of the tablet (../r8/solid.js): each size of grain grows with the magnification, the
// largest fades out and a finer one comes in
vec2 grain(vec2 at) {
  vec2 s = vec2(0.0); float f = fract(uZoom), n = floor(uZoom);
  for (int i = 0; i < 5; i++) {
    float k = float(i) - f, w = sin(3.14159 * (k + 1.0) / 5.0), h = n + float(i);
    s += w * w * (texture2D(uGrain, at * exp2(k) * 0.9 + fract(vec2(h * 0.7548, h * 0.5698))).xy - 0.5);
  }
  return s;
}
void main() {
  bool cut = vFace > 0.5 && vFace < 1.5; vec2 at = cut ? vAt.xy : vec2(-vAt.z, vAt.y), g = grain(at);
  // at human size it lies in folds, as the inside of the gut does: soft ridges one over the other that wander a little
  float ridge = at.y * 27.0 + 0.9 * sin(at.x * 3.1 + at.y * 1.7) + 0.5 * sin(at.x * 6.7 - at.y * 2.3 + 1.0), fold = cut ? 0.0 : uHuman * 0.26 * sin(ridge), crest = cut ? 1.0 : 1.0 - uHuman * 0.13 * (0.5 + 0.5 * cos(ridge));
  vec3 bend = vec3(-g * 1.5 * uSharp, 1.0); bend.y += fold; bend = normalize(bend);
  vec3 n = cut ? vec3(bend.x, bend.y, bend.z) : vFace < 0.5 ? vec3(-bend.z, bend.y, -bend.x) : vec3(bend.z, bend.y, -bend.x);
  float lit = 0.40 + 0.62 * max(dot(n, uLight), 0.0) + 0.16 * (0.5 + 0.5 * n.y);
  float rim = min(min(vAt.y - uSize.y, uSize.z - vAt.y), min(-vAt.z, uSize.w + vAt.z));
  vec3 skin = mix(${linear(SKIN)}, ${linear(0xf6d3ca)}, uHuman * (1.0 - smoothstep(0.008, 0.011, rim)));      // a lighter border, so that the sheet is seen to end there
  vec3 heads = mix(${linear(COLOUR.phosphate)}, ${linear(COLOUR.choline)}, smoothstep(-0.18, 0.18, g.x + g.y));
  float deep = abs(vAt.x / max(uSize.x, 1e-9) * 2.0 - 1.0);                 // on the cut: 0 in the middle of the wall, 1 at its faces
  vec3 fat = cut ? mix(${linear(COLOUR.tail)}, heads, smoothstep(${(belt / 2 / HALF - 0.03).toFixed(3)}, ${(belt / 2 / HALF + 0.03).toFixed(3)}, deep)) : heads;
  gl_FragColor = vec4(mix(skin, fat * 0.8, uLipid) * lit * crest + skin * uGlow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, water(vRay), uWet * smoothstep(${MIST.from.toFixed(2)}, ${MIST.to.toFixed(2)}, length(vRay)));
}`,
    }));
    this.mesh.name = 'wall further off'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
    this.mesh.raycast = (ray, found) => this.meet(ray, found);
  }

  // how it is at this magnification. k: how large the lipids are, of their full size. lipid: 0 to 1, how much of a lipid bilayer it looks like
  // hole: the part that the lipids themselves take, { low, high, deep } in angstrom, or null
  set({ magnification, k, lipid, human, sharp, hole }) {
    const u = this.uniforms, s = this.scale * k; this.thick = 2 * HALF * s; this.high = Math.min((SHEET.high - this.floor) * magnification, MOST.high); this.deep = Math.min(SHEET.deep * magnification, MOST.deep);
    this.hole = hole && { low: hole.low * s, high: hole.high * s, deep: hole.deep * s };
    u.uSize.value.set(this.thick, this.low, this.high, this.deep); if (hole) u.uHole.value.set(this.hole.low, this.hole.high, this.hole.deep); else u.uHole.value.set(this.low, this.low, 0);
    u.uZoom.value = Math.log2(magnification); u.uLipid.value = lipid; u.uHuman.value = human; u.uSharp.value = sharp;
  }
  glow(k) { this.uniforms.uGlow.value = k; }

  // a ray meets the three faces from outside, and never where the lipids themselves are
  meet(ray, found) {
    const mesh = this.mesh, t = this.thick, hole = this.hole; line.copy(ray.ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
    const o = line.origin, d = line.direction; let best = Infinity;
    const ask = (s, inside) => {
      if (!(s > 0) || s >= best) return; const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s;
      if (!inside(x, z) || y < this.low || y > this.high || -z > this.deep || (hole && y > hole.low && y < hole.high && -z < hole.deep)) return; best = s;
    };
    if (d.x > 0 && o.x < 0) ask(-o.x / d.x, (x, z) => z <= 0);
    if (d.x < 0 && o.x > t) ask((t - o.x) / d.x, (x, z) => z <= 0);
    if (d.z < 0 && o.z > 0) ask(-o.z / d.z, x => x >= 0 && x <= t);
    if (best === Infinity) return;
    const point = line.at(best, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), distance = ray.ray.origin.distanceTo(point);
    if (distance >= ray.near && distance <= ray.far) found.push({ distance, point, object: mesh, face: null, uv: null });
  }
}

// ---- the wall goes on in front of its cut, where it is not drawn so that he can see inside. When he holds a molecule against that
// part, it shows itself: a faint net around the place, in the plane of the face that holds the molecule back
export class Limit {
  constructor({ floor }) {
    const g = new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2).translate(0, 0.5, 0.5); this.size = [3.4, 2.6]; this.floor = floor; this.on = 0; this.to = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uAt: { value: new THREE.Vector2() }, uOn: { value: 0 } },
      vertexShader: `varying vec2 vAt; void main() { vec3 p = vec3(0.0, position.y * ${this.size[0].toFixed(2)} - ${floor.toFixed(4)}, position.z * ${this.size[1].toFixed(2)}); vAt = p.yz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform vec2 uAt; uniform float uOn; varying vec2 vAt;
void main() {
  vec2 k = abs(fract(vAt / 0.09) - 0.5) * 0.09, w = fwidth(vAt) * 0.8 + 0.0012; float net = max(1.0 - smoothstep(0.0, w.x, 0.045 - k.x), 1.0 - smoothstep(0.0, w.y, 0.045 - k.y)), near = 1.0 - smoothstep(0.08, 0.62, distance(vAt, uAt));
  gl_FragColor = vec4(0.10, 0.27, 0.34, uOn * near * (0.16 + 0.62 * net));
}`,
    }));
    this.mesh.name = 'where the wall goes on'; this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 7.5; this.mesh.raycast = () => {};
  }
  // a molecule is held back here. x: which face, y and z: the place on it, in metres, in the frame of the wall
  show(x, y, z) { this.mesh.position.x = x; this.mesh.material.uniforms.uAt.value.set(y, z); this.to = 1; }
  move(dt) { this.on += (this.to - this.on) * (1 - Math.exp(-dt / (this.to ? 0.06 : 0.3))); if (!this.to && this.on < 0.01) this.on = 0; this.to = 0; this.mesh.visible = this.on > 0; this.mesh.material.uniforms.uOn.value = this.on; }
  hide() { this.on = this.to = 0; this.mesh.visible = false; }
}

// ---- a molecule in the wall, or held back by it, follows the hand slowly. Then a thin thread shows that the hand still has it: from
// the place where it would be to the place where it is. One for each hand
export class Threads {
  constructor(colour) {
    this.object = new THREE.Group(); this.object.name = 'threads'; const g = new THREE.CylinderGeometry(0.0016, 0.0016, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.5);
    this.all = [0, 1].map(k => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: colour, toneMapped: false, transparent: true, opacity: 0, depthWrite: false, fog: false })); m.name = `thread ${k}`; m.visible = false; m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = 7.6; this.object.add(m); return m; });
    this.used = 0;
  }
  clear() { this.used = 0; for (const m of this.all) m.visible = false; }
  // from, to: metres, in the frame of the wall
  lay(from, to) { const far = from.distanceTo(to), m = this.all[this.used]; if (!m || far < 0.03) return; this.used++; m.visible = true; m.position.copy(from); m.quaternion.setFromUnitVectors(AHEAD, along.copy(to).sub(from).divideScalar(far)); m.scale.set(1, 1, far); m.material.opacity = 0.85 * Math.min(1, (far - 0.03) / 0.08); }
}
