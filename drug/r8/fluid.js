// The fluid that he stands in at the surface of the tablet, for this stop and for every later one that is wet.
//
// Its own molecules are not drawn: at this size they would fill the whole view. What is drawn is the colour of the distance,
// and a few specks that show that it moves. The room and he himself stay life size, so nothing here grows with the
// magnification. It comes and goes: wet is 0 at human size and 1 at the surface, and it follows from the magnification alone,
// so the way up is the way down, backwards.
import * as THREE from 'three';

export const LEVEL = 0x7db6c2, HIGH = 0xc4e4e8;                   // the fluid level with his eyes and lower, and above him, as the screen shows them
const SKY = { low: 0xdce6ea, high: 0x9fbccb, radius: 30 };        // the sky of ../m1-2/room.js, which this one takes the place of without a step
const DRY = { near: 7, far: 17 }, WET = { near: 1.1, far: 5.4 };  // metres: where the floor begins to fade, and where it is gone
const SPECKS = 84, BOX = [5.2, 3.0, 5.2], SIZE = 0.0042;          // how many; metres: the space around him that they fill; half the width of one
const SHELL = 5.2;                                                // metres from the middle of the room: where a ray ends that has met nothing else

const screen = hex => { const c = new THREE.Color(hex).convertLinearToSRGB(); return new THREE.Vector3(c.r, c.g, c.b); };
// Every material that stands in the fluid shares these, so that all of them fade into the same colour on the same frame
export const WATER = { uWet: { value: 0 }, uLevel: { value: screen(LEVEL) }, uHigh: { value: screen(HIGH) } };
// water(): the colour of the fluid along a ray, as the screen shows it. viewMatrix[1] is straight up, seen from this eye
export const WATER_GLSL = /* glsl */`
uniform float uWet;
uniform vec3 uLevel, uHigh;
vec3 water(vec3 ray) { return mix(uLevel, uHigh, smoothstep(0.0, 0.9, dot(normalize(ray), viewMatrix[1].xyz))); }
`;

const linear = hex => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`; };

export function makeFluid({ scene, sky }) {
  const object = new THREE.Group(); object.name = 'fluid';
  // ---- the distance. Dry, it is the sky of the room, point for point
  const dome = new THREE.Mesh(new THREE.SphereGeometry(SKY.radius - 0.5, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...WATER },
    vertexShader: `varying vec3 vRay; varying float vTall;
void main() { vTall = position.y / ${(SKY.radius - 0.5).toFixed(1)}; vec4 p = modelViewMatrix * vec4(position, 1.0); vRay = p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec3 vRay; varying float vTall; ${WATER_GLSL}
void main() {
  gl_FragColor = vec4(mix(${linear(SKY.low)}, ${linear(SKY.high)}, smoothstep(0.02, 0.85, vTall)), 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, water(vRay), uWet);
}`,
  }));
  dome.name = 'fluid far off'; dome.raycast = () => {}; dome.visible = false;

  // ---- the specks: soft dots that drift, always around him. One that leaves the space on one side comes in on the other, where it is faint
  const g = new THREE.InstancedBufferGeometry(), at = new Float32Array(SPECKS * 4); let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < SPECKS; i++) at.set([rnd() * BOX[0], rnd() * BOX[1], rnd() * BOX[2], 0.55 + 0.9 * rnd()], i * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iAt', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = SPECKS;
  const specks = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uHead: { value: new THREE.Vector3(0, 1.6, 0) }, uWet: WATER.uWet },
    vertexShader: `attribute vec4 iAt; uniform float uTime, uWet; uniform vec3 uHead; varying vec2 vAt; varying float vClear;
const vec3 BOX = vec3(${BOX.map(v => v.toFixed(1)).join(', ')});
void main() {
  vec3 flow = vec3(0.021 * sin(iAt.w * 40.0), 0.012 + 0.008 * iAt.w, 0.021 * cos(iAt.w * 40.0)), low = vec3(uHead.x - BOX.x * 0.5, 0.0, uHead.z - BOX.z * 0.5);
  vec3 p = iAt.xyz + flow * uTime + 0.03 * sin(uTime * 0.31 * iAt.w + iAt.zxy * 5.0); p = low + mod(p - low, BOX);
  vec3 side = abs(p - low - BOX * 0.5) / (BOX * 0.5); float away = distance(p, uHead);
  vClear = uWet * (1.0 - smoothstep(0.72, 1.0, max(side.x, max(side.y, side.z)))) * smoothstep(0.35, 0.8, away);
  vec4 eye = viewMatrix * vec4(p, 1.0); vAt = position.xy; eye.xy += position.xy * ${SIZE.toFixed(4)} * iAt.w; gl_Position = projectionMatrix * eye;
}`,
    fragmentShader: 'varying vec2 vAt; varying float vClear; void main() { gl_FragColor = vec4(0.97, 1.0, 1.0, 0.75 * vClear * (1.0 - smoothstep(0.25, 1.0, length(vAt)))); }',
  }));
  specks.name = 'specks'; specks.frustumCulled = false; specks.raycast = () => {}; specks.visible = false; specks.renderOrder = 4;

  // ---- what a ray meets that has met nothing else: a ball around the room, never drawn. It is behind everything that can be
  // pointed at, so it can never stand in a way
  const shell = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false })), o = new THREE.Vector3();
  shell.name = 'fluid'; shell.visible = false; shell.frustumCulled = false; shell.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), SHELL);
  shell.raycast = function (ray, found) {
    const { origin, direction } = ray.ray, b = o.copy(origin).dot(direction), h = b * b - origin.lengthSq() + SHELL * SHELL;
    if (h < 0) return;
    const distance = -b + Math.sqrt(h);                            // from inside there is one way out
    if (distance > ray.near && distance < ray.far) found.push({ distance, point: origin.clone().addScaledVector(direction, distance), object: this, face: null, uv: null });
  };
  object.add(dome, specks, shell);

  const fog = scene.fog, dry = new THREE.Color(SKY.low), wetFog = new THREE.Color(LEVEL);
  return {
    object, dome, specks, shell, radius: SHELL, get wet() { return WATER.uWet.value; },
    // wet: 0 to 1. there: does he stand in it, with nothing on the way? Only then a ray can end on it
    set(wet, there) {
      WATER.uWet.value = wet; dome.visible = specks.visible = wet > 0; sky.visible = wet === 0; shell.visible = there;
      fog.color.copy(dry).lerp(wetFog, wet); fog.near = THREE.MathUtils.lerp(DRY.near, WET.near, wet); fog.far = THREE.MathUtils.lerp(DRY.far, WET.far, wet);
    },
    move(dt, head) { specks.material.uniforms.uTime.value = (specks.material.uniforms.uTime.value + dt) % 3600; specks.material.uniforms.uHead.value.copy(head); },
  };
}
