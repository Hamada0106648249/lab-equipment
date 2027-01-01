// How a molecule is drawn at this stop: the domes of ../r4/domes.js, used as they are, with three things added to their
// shader by name. A molecule may be paler than its own colours, as it is while it is packed in the solid. It may fade into the
// colour of the fluid. And many molecules can be drawn in one call, each with a place and a turn of its own.
//
// The shader is changed by replacing exact pieces of it. If a piece is not there any more, the page says so at once.
import * as THREE from 'three';
import { domeMaterial } from '../r4/domes.js';
import { WATER, WATER_GLSL } from './fluid.js';

export const PALE = [0.93, 0.90, 0.92];                           // what a pale molecule is mixed with, in the light of the scene
export const PACKED = 0.48;                                       // how pale the molecules in the solid are, 0 to 1

function patch(source, changes) {
  for (const [old, now] of changes) { if (!source.includes(old)) throw new Error(`the shader of r4/domes.js has changed: ${old.slice(0, 50)}`); source = source.replaceAll(old, now); }
  return source;
}
// The oval of clear view on the surface. Further out the solid fades into the fluid. at: metres from the point he goes down to
export const CLEAR = { x: 0, y: 0.13, wide: 1.82, high: 1.36, from: 0.5, to: 1.55 };
export const CLEAR_GLSL = /* glsl */`
float mist(vec2 at) { return uWet * smoothstep(${CLEAR.from.toFixed(3)}, ${CLEAR.to.toFixed(3)}, length((at - vec2(${CLEAR.x.toFixed(3)}, ${CLEAR.y.toFixed(3)})) / vec2(${CLEAR.wide.toFixed(3)}, ${CLEAR.high.toFixed(3)}))); }
`;

const FRAGMENT = [
  ['uniform float uContact, uGlow;', `uniform float uContact, uGlow;\nflat varying vec3 vOwn;                                            // how far it has faded; how pale it is; how much it shines\n${WATER_GLSL}`],
  ['vec3 base = mix(vCol, uTint.rgb, uTint.a);', `vec3 base = mix(mix(vCol, vec3(${PALE.join(', ')}), vOwn.y), uTint.rgb, uTint.a);`],
  ['float glow = uGlow;', 'float glow = uGlow + vOwn.z;'],
  ['#include <colorspace_fragment>', '#include <colorspace_fragment>\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, water(rd), vOwn.x);'],
];

// ---- for the solid, in which no molecule moves. They are all in the frame of their layer, in angstrom
export function packedMaterial() {
  const m = domeMaterial({ family: 'lipid' });
  m.vertexShader = patch(m.vertexShader, [
    ['uniform float uOpen, uLift;', `uniform float uOpen, uLift;\nuniform float uWet;\nflat varying vec3 vOwn;\n${CLEAR_GLSL}`],
    ['vRad = iAtom.x * s * here;', `vRad = iAtom.x * s * here; vOwn = vec3(mist(iPos.xy * s), ${PACKED.toFixed(3)}, 0.0);`],      // s is the size of one angstrom in the room now
  ]);
  m.fragmentShader = patch(m.fragmentShader, FRAGMENT);
  Object.assign(m.uniforms, WATER); m.uniforms.uOpen.value = 1;    // an atom whose iAtom.w is 0 is gone, and one whose iAtom.w is -1 is there
  return m;
}

// ---- for the molecules that have come off. iWhole says which molecule an atom belongs to
// uPlace: the place and the turn of each in the room. uOwn: faded; how much the haze at the rim of the clear oval counts for it, 0 while
// a hand has it; shining; and free: 0 as it stood in the solid, 1 on its own. Less than 0 is not there. uFrame: from the room to metres
// from the point he goes down to, as the oval is measured. One that stands in the solid is hidden as the solid is; on its own it comes
// clear when it is near his eyes
export function looseMaterial(most) {
  const m = domeMaterial({ family: 'lipid' });
  m.vertexShader = patch(m.vertexShader, [
    ['uniform float uOpen, uLift;', `uniform float uOpen, uLift;\nattribute float iWhole;\nuniform mat4 uPlace[${most}], uFrame;\nuniform vec4 uOwn[${most}];\nuniform float uWet;\nflat varying vec3 vOwn;\nmat4 mine;\n${CLEAR_GLSL}`],
    ['modelViewMatrix', 'mine'],
    ['float s = length(mine[0].xyz);', 'int who = int(iWhole + 0.5); vec4 own = uOwn[who]; mine = modelViewMatrix * uPlace[who];\n  float s = length(mine[0].xyz);'],
    ['float here = iAtom.w < 0.0 ? 1.0 : 1.0 - smoothstep(iAtom.w * 0.7, iAtom.w * 0.7 + 0.3, uOpen);', 'float here = own.w < 0.0 ? 0.0 : 1.0;'],
    ['vRad = iAtom.x * s * here;', `vRad = iAtom.x * s * here;
  float free = clamp(own.w, 0.0, 1.0), hazy = mist((uFrame * (uPlace[who] * vec4(iPos, 1.0))).xy) * own.y * mix(1.0, smoothstep(0.9, 1.7, length(vCen)), free);
  vOwn = vec3(max(own.x, hazy), ${PACKED.toFixed(3)} * (1.0 - free), own.z);`],
    ['vAo = mix(iAtom.y, iAtom.z, uOpen);', 'vAo = mix(iAtom.y, iAtom.z, clamp(own.w, 0.0, 1.0));'],
  ]);
  m.fragmentShader = patch(m.fragmentShader, FRAGMENT);
  // The ones before him are drawn in two goes. The first one writes only how far off they are, so that in the second no atom behind
  // another one costs anything. It lies a hair further back, so that the second one is never hidden by it
  const before = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', uniforms: m.uniforms, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });
  before.onBeforeRender = m.onBeforeRender; m.userData.before = before;
  Object.assign(m.uniforms, WATER, { uFrame: { value: new THREE.Matrix4() }, uPlace: { value: Array.from({ length: most }, () => new THREE.Matrix4()) }, uOwn: { value: Array.from({ length: most }, () => new THREE.Vector4(0, 0, 0, -1)) } });
  return m;
}
