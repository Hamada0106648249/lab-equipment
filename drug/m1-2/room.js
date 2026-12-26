// The test room: a floor, a table and three cubes. Nothing else.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { register } from './interactive.js';

export const PLAY = 4;                                            // metres from the middle to the ring
export const TABLE = { width: 1.2, depth: 0.5, top: 0.88, thick: 0.045, z: -0.7 };   // a laboratory bench
const SIDE = 0.12, SKY_LOW = 0xdce6ea, SKY_HIGH = 0x9fbccb;

export function makeRoom({ scene, world, physics }) {
  // ---- sky and light
  scene.background = new THREE.Color(SKY_LOW);
  scene.fog = new THREE.Fog(SKY_LOW, 7, 17);
  const sky = new THREE.SphereGeometry(30, 32, 16), up = sky.attributes.position, tint = [], lo = new THREE.Color(SKY_LOW), hi = new THREE.Color(SKY_HIGH), t = new THREE.Color();
  for (let i = 0; i < up.count; i++) { t.lerpColors(lo, hi, THREE.MathUtils.smoothstep(up.getY(i) / 30, 0.02, 0.85)); tint.push(t.r, t.g, t.b); }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const dome = new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
  dome.renderOrder = -1; dome.name = 'sky';
  scene.add(dome, new THREE.HemisphereLight(0xffffff, 0xb7c3c9, 2.1));
  const sun = new THREE.DirectionalLight(0xfff6ea, 2.3);
  sun.position.set(-1.6, 3.4, 1.5); sun.target.position.set(0, 0.6, -0.6);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.012; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -1.9, right: 1.9, top: 1.9, bottom: -1.9, near: 0.5, far: 8 });
  scene.add(sun, sun.target);

  // ---- floor: the grid is there so that walking and turning can be seen
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grid(), roughness: 0.95 }));
  floor.name = 'floor'; floor.receiveShadow = true;
  register(floor, { kind: 'floor', name: 'floor' });
  const ring = new THREE.Mesh(new THREE.RingGeometry(PLAY - 0.02, PLAY + 0.02, 128).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5d8796, toneMapped: false }));
  ring.position.y = 0.003; ring.name = 'edge of the play area';
  world.add(floor, ring);

  // ---- table
  const table = new THREE.Group(); table.name = 'table';
  const wood = new THREE.MeshStandardMaterial({ color: 0xe9dcc6, roughness: 0.65 }), metal = new THREE.MeshStandardMaterial({ color: 0x5b6b74, roughness: 0.5 });
  const top = new THREE.Mesh(new RoundedBoxGeometry(TABLE.width, TABLE.thick, TABLE.depth, 3, 0.012), wood);
  top.position.y = TABLE.top - TABLE.thick / 2;
  table.add(top);
  for (const x of [-1, 1]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.04, TABLE.top - TABLE.thick, TABLE.depth - 0.08, 2, 0.008), metal);
    leg.position.set(x * (TABLE.width / 2 - 0.07), (TABLE.top - TABLE.thick) / 2, 0);
    table.add(leg);
    physics.addSolid([leg.position.x, leg.position.y, TABLE.z], [0.02, leg.position.y, TABLE.depth / 2 - 0.04]);
  }
  table.traverse(n => { if (n.isMesh) n.castShadow = n.receiveShadow = true; });
  table.position.z = TABLE.z;
  register(table, { kind: 'table', name: 'table' });
  world.add(table);
  physics.addSolid([0, TABLE.top - TABLE.thick / 2, TABLE.z], [TABLE.width / 2, TABLE.thick / 2, TABLE.depth / 2]);

  // ---- cubes
  const cubes = [['Red', 0xe5383b, -0.32], ['Green', 0x23a455, 0], ['Blue', 0x2f6fe4, 0.32]].map(([word, colour, x]) => {
    const cube = makeCube(word, colour);
    cube.position.set(x, TABLE.top + SIDE / 2, TABLE.z + 0.04);
    world.add(cube);
    physics.add(cube, SIDE / 2);
    Object.assign(cube.userData.interaction, {
      onGrab: () => physics.hold(cube),
      onRelease: ({ velocity, spin }) => physics.drop(cube, velocity, spin),
    });
    return cube;
  });
  return { floor, table, cubes, tick: now => cubes.forEach(c => c.userData.glow(now)) };
}

function makeCube(word, colour) {
  // drawn on both sides, so that a laser starting inside a cube still meets it first
  const skin = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.42, side: THREE.DoubleSide });
  const cube = new THREE.Mesh(new RoundedBoxGeometry(SIDE, SIDE, SIDE, 4, 0.01), skin);
  cube.name = word + ' cube'; cube.castShadow = cube.receiveShadow = true;

  // the white edge means: the grip would take this one
  const edge = new THREE.Mesh(new RoundedBoxGeometry(SIDE + 0.008, SIDE + 0.008, SIDE + 0.008, 4, 0.013), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, toneMapped: false }));
  edge.visible = false; edge.raycast = () => {}; edge.userData.decoration = true;
  cube.add(edge);

  const pointed = new Set(), reached = new Set();
  let flash = 0;
  register(cube, {
    kind: 'cube', name: cube.name, grabbable: true, minScale: 0.4, maxScale: 4,
    onHover: (hit, slot) => { if (hit) pointed.add(slot); else pointed.delete(slot); },
    onReach: (on, slot) => { if (on) reached.add(slot); else reached.delete(slot); edge.visible = reached.size > 0; },
    onSelect: () => { flash = performance.now(); cube.userData.selected = (cube.userData.selected || 0) + 1; },
  });
  cube.userData.glow = now => {
    const k = Math.max(0, 1 - (now - flash) / 350);
    skin.emissive.set(k > 0 ? 0xffffff : colour);
    skin.emissiveIntensity = k > 0 ? 0.9 * k : pointed.size ? 0.28 : 0;
  };
  return cube;
}

function grid() {
  const c = document.createElement('canvas'), n = c.width = c.height = 512, g = c.getContext('2d');
  g.fillStyle = '#e7edef'; g.fillRect(0, 0, n, n);
  g.fillStyle = '#d3dde1'; for (let i = 0; i < 2; i++) { g.fillRect(i * n / 2 - 2, 0, 4, n); g.fillRect(0, i * n / 2 - 2, n, 4); }
  g.fillStyle = '#b4c5cc'; g.fillRect(0, 0, 5, n); g.fillRect(n - 5, 0, 5, n); g.fillRect(0, 0, n, 5); g.fillRect(0, n - 5, n, 5);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(32, 32); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return t;                                                       // one tile is one metre
}
