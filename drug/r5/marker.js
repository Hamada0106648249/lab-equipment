// Where the receptor stands while it is too small to be seen: a point on the floor, a ring around it, and a pin, so that he
// finds it from anywhere in the room. It is life size and belongs to the room.
//
// While the scale changes, rings run over the floor from this point, one for each power of ten, in the molecular world: a
// ring that passes him was ten times smaller when the one before it was here. So the change can be followed from its first
// moment, long before the receptor is large enough to be seen. When it can be seen, the rings are gone.
import * as THREE from 'three';
import { smooth } from './travel.js';

const TALL = 1.1, RING = 0.12, WIDE = 1.35, COLOUR = 0xd0530c;    // metres: the pin; the ring; how far the running rings are seen
const VERT = 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = /* glsl */`
uniform float uPower, uSeen, uWide;                                 // the magnification as a power of ten; how clear the rings are; how far they are seen
varying vec2 vAt;
void main() {
  float r = max(length(vAt), 1e-4), p = log2(r) / log2(10.0) - uPower, d = abs(fract(p) - 0.5);     // d is 0.5 on a ring
  float line = smoothstep(0.455, 0.5, d), near = smoothstep(0.03, 0.14, r), far = 1.0 - smoothstep(0.45 * uWide, uWide, r);
  gl_FragColor = vec4(0.63, 0.21, 0.02, 0.5 * line * near * far * uSeen);
  #include <colorspace_fragment>
}`;

export function makeMarker(at) {
  const object = new THREE.Group(); object.name = 'marker'; object.position.copy(at);
  const paint = new THREE.MeshBasicMaterial({ color: COLOUR, toneMapped: false });
  const add = (parent, geometry, y, material = paint) => { const m = new THREE.Mesh(geometry, material); m.position.y = y; parent.add(m); return m; };
  const pin = new THREE.Group(); object.add(pin);
  add(pin, new THREE.CylinderGeometry(0.004, 0.004, TALL, 12), TALL / 2 + 0.01);
  const ball = add(object, new THREE.SphereGeometry(0.02, 24, 16), TALL);
  const ring = add(object, new THREE.RingGeometry(RING - 0.016, RING, 72).rotateX(-Math.PI / 2), 0.004);
  const dot = add(object, new THREE.CircleGeometry(0.009, 24).rotateX(-Math.PI / 2), 0.005);
  // a thin pin is hard to point at, so the ray meets a wider one that is not drawn
  const wide = add(object, new THREE.CylinderGeometry(0.07, 0.07, TALL + 0.04, 12), TALL / 2 + 0.02, new THREE.MeshBasicMaterial({ visible: false }));
  for (const o of [ball, dot, ...pin.children]) o.raycast = () => {};

  const running = new THREE.Mesh(new THREE.CircleGeometry(WIDE, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: { uPower: { value: 0 }, uSeen: { value: 0 }, uWide: { value: WIDE } } }));
  running.name = 'running rings'; running.position.copy(at).y = 0.006; running.raycast = () => {}; running.visible = false;
  const up = k => { pin.visible = ball.visible = ring.visible = wide.visible = k > 0; pin.scale.y = ball.position.y = Math.max(k, 1e-3); ball.position.y *= TALL; ball.scale.setScalar(Math.max(k, 1e-3)); ring.scale.set(Math.max(k, 1e-3), 1, Math.max(k, 1e-3)); };
  return {
    object, running, wide, ring, height: TALL,
    // travel: at which stop it is seen, and when it goes and comes. rest: the stop where the receptor is a speck
    follow(travel, rest) {
      const w = travel.way, k = !w ? +(travel.stop.key === rest) : w.to.key === rest ? w.t : 1 - w.t;      // 1 at that stop, 0 at the other one
      object.visible = k > 0.5;                                     // the point stays until the receptor itself can be seen there
      up(w ? smooth((k - 0.62) / 0.38) : k);
      const seen = w ? Math.min(smooth((1 - k) / 0.08), smooth((k - 0.34) / 0.16)) : 0;
      running.visible = seen > 0;
      if (!running.visible) return;
      running.material.uniforms.uPower.value = Math.log10(travel.magnification) % 1;
      running.material.uniforms.uSeen.value = seen;
    },
  };
}
