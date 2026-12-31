// The tunnel. While the scale changes, the edges of his view go dark and only the middle stays open, because what moves at
// the edge of the view is what makes people feel sick. It belongs to each eye and not to the room, so it has no place and
// no turn of its own, and nothing about it can lag behind his head.
//
// The dark part is drawn first and in front of everything, so the chip skips all that is behind it: a move costs less than
// standing still. The soft rim is drawn last.
import * as THREE from 'three';
import { smooth } from './travel.js';

const OPEN = 1.25, NARROW = 0.55, SOFT = 0.16, EDGE = 1.5;         // radians from the middle of the view: open, it begins beyond what the headset shows; narrow, 31 degrees; its rim; its far edge
const CLOSING = 0.3, OPENING = 0.4;                               // seconds
const VERT = /* glsl */`
uniform float uFrom, uTo;
varying float vDark;
void main() {
  float a = mix(uFrom, uTo, position.z);                            // position: a direction around the middle of the view, and which edge of the ring
  vDark = position.z;
  vec4 p = projectionMatrix * vec4(sin(a) * position.xy, -cos(a), 1.0);
  gl_Position = vec4(p.xy, -0.999 * p.w, p.w);                      // nearer than anything else
}`;

export function makeTunnel(colour = 0x0a1319) {
  const at = [], index = [], N = 72;
  for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI; at.push(Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 1); }
  for (let i = 0; i < N; i++) { const a = 2 * i, b = 2 * ((i + 1) % N); index.push(a, a + 1, b, b, a + 1, b + 1); }
  const ring = new THREE.BufferGeometry(); ring.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); ring.setIndex(index);
  const c = new THREE.Color(colour).convertLinearToSRGB(), rgb = `${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)}`;
  const piece = (name, order, transparent, alpha) => {
    const m = new THREE.Mesh(ring, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying float vDark; void main() { gl_FragColor = vec4(${rgb}, ${alpha}); }`, uniforms: { uFrom: { value: OPEN }, uTo: { value: EDGE } }, side: THREE.DoubleSide, transparent, depthWrite: !transparent }));
    m.name = name; m.renderOrder = order; m.frustumCulled = false; m.raycast = () => {};
    return m;
  };
  const dark = piece('tunnel', -1000, false, '1.0'), rim = piece('tunnel rim', 1000, true, 'smoothstep(0.0, 1.0, vDark)');
  const object = new THREE.Group(); object.name = 'tunnel'; object.add(dark, rim); object.visible = false;
  return {
    object, dark, rim, narrow: 0,                                 // narrow: 0 open, 1 as narrow as it gets
    // travel: closes as a move sets off and is open again as it ends
    follow(travel) {
      const t = travel.t * travel.seconds, k = travel.moving ? Math.min(smooth(t / CLOSING), smooth((travel.seconds - t) / OPENING)) : 0;
      this.narrow = k; object.visible = k > 0;
      const from = THREE.MathUtils.lerp(OPEN, NARROW, k);
      rim.material.uniforms.uFrom.value = from; rim.material.uniforms.uTo.value = dark.material.uniforms.uFrom.value = from + SOFT;
    },
  };
}
