// The tablet at human size: round, flat faced, with a break line, in a small cradle on a stand. It is drawn larger than a real
// tablet, so that it can be held and looked at, and the page says so. It carries no mark of any maker.
//
// at is the point on its face that he goes down to. It lies beside the break line, where the face is flat. When the
// magnification grows, the tablet grows from this point, and its face becomes the surface that the molecules lie in.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { shown } from '../m1-2/interactive.js';

export const TABLET = { radius: 0.066, thick: 0.04, z: -0.8, top: 1.13 };      // metres; z: where the stand is, straight before him; top: how high it is, so that the tablet is in view without looking down
const EDGE = 0.005, GROOVE = { deep: 0.0032, wide: 0.0046 }, PEG = { x: 0.036, radius: 0.006, high: TABLET.top + 0.021 };
const BESIDE = 0.027;                                             // metres from the break line to the point he goes down to

// The grain of pressed powder, as a picture that repeats: how steep the surface is, to the side and upwards. The same picture is
// used for the tablet in his hand and for its surface on the way down
export function grainPicture(N = 256) {
  let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, high = new Float32Array(N * N);
  for (const [cells, tall] of [[7, 1], [15, 0.5], [31, 0.24]]) {
    const at = Array.from({ length: cells * cells }, () => [0.1 + 0.8 * rnd(), 0.1 + 0.8 * rnd(), 0.6 + 0.4 * rnd()]), mod = i => (i + cells) % cells;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * cells, v = y / N * cells, i = Math.floor(u), j = Math.floor(v); let d1 = 9, size = 1;
      for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const c = at[mod(j + n) * cells + mod(i + m)], d = ((i + m + c[0] - u) ** 2 + (j + n + c[1] - v) ** 2) / c[2]; if (d < d1) { d1 = d; size = c[2]; } }
      high[y * N + x] += tall * size * (1 - Math.min(1, d1)) / cells * 7;
    }
  }
  const out = new Uint8Array(N * N * 4), h = (x, y) => high[(y + N) % N * N + (x + N) % N];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const gx = (h(x + 1, y) - h(x - 1, y)) * N / 32, gy = (h(x, y + 1) - h(x, y - 1)) * N / 32, put = g => Math.max(0, Math.min(255, 127.5 - 127.5 * Math.max(-1, Math.min(1, g * 0.22))));
    out.set([put(gx), put(gy), 232, 255], (y * N + x) * 4);       // read as a slope by the surface and as a normal by the tablet
  }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// A ray asks every triangle of a thing that it may meet, also of one that is not there. At the surface the tablet is 300 million
// times as large as here, so every ray would ask all of them. What cannot be seen is not asked
export function notWhenHidden(object) { object.traverse(n => { if (n.isMesh) { const own = n.raycast; n.raycast = function (ray, found) { if (shown(this)) own.call(this, ray, found); }; } }); }

// one face, looking towards +z, in strips along the break line, so that the line has a clean edge
function face(radius, z, groove) {
  const rows = [], STEPS = 34, across = 16;
  for (let i = 0; i <= STEPS; i++) rows.push(radius * Math.sin((i / STEPS - 0.5) * Math.PI));
  if (groove) { const w = GROOVE.wide; for (const k of [-1, -0.82, -0.45, -0.18, 0, 0.18, 0.45, 0.82, 1]) rows.push(k * w); }
  rows.sort((p, q) => p - q); const ys = rows.filter((y, i) => !i || y - rows[i - 1] > 1e-5), pos = [], uv = [], index = [];
  for (const y of ys) { const half = Math.sqrt(Math.max(0, radius * radius - y * y)); for (let i = 0; i <= across; i++) {
    const x = (2 * i / across - 1) * half, k = Math.abs(y) / GROOVE.wide, deep = groove && k < 1 ? GROOVE.deep * (1 - k) ** 0.8 * Math.min(1, (radius - Math.hypot(x, y)) / 0.004) : 0;
    pos.push(x, y, z - deep); uv.push(x / 0.045, y / 0.045);
  } }
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i < across; i++) { const p = j * (across + 1) + i, q = p + across + 1; index.push(p, p + 1, q, q, p + 1, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

export function makeTablet(grain) {
  const { radius: R, thick: T } = TABLET, h = T / 2, white = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.66, normalMap: grain, normalScale: new THREE.Vector2(0.55, 0.55) });
  const tablet = new THREE.Group(); tablet.name = 'tablet';
  const part = (g, m = white) => { const k = new THREE.Mesh(g, m); k.name = 'tablet'; k.castShadow = k.receiveShadow = true; tablet.add(k); return k; };
  part(face(R - EDGE, h, true)); part(face(R - EDGE, h, false).rotateY(Math.PI));
  // the rim, with its edges broken: its outline from one face to the other, turned about the axis
  const bend = [0, 0.25, 0.5, 0.75, 1].map(k => [Math.sin(k * Math.PI / 2), Math.cos(k * Math.PI / 2)]), line = [...bend.map(([s, c]) => new THREE.Vector2(R - EDGE + EDGE * s, -h + EDGE * (1 - c))), ...bend.slice().reverse().map(([s, c]) => new THREE.Vector2(R - EDGE + EDGE * s, h - EDGE * (1 - c)))];
  const rim = new THREE.LatheGeometry(line, 72).rotateX(Math.PI / 2), U = rim.getAttribute('uv'), P = rim.getAttribute('position');
  for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 9, P.getZ(i) / 0.045); part(rim);

  // ---- the stand, made like the ones of the pages before, but higher, and with two pegs that the tablet stands on
  const stand = new THREE.Group(), high = TABLET.top, wood = new THREE.MeshStandardMaterial({ color: 0xe9dcc6, roughness: 0.65 }), metal = new THREE.MeshStandardMaterial({ color: 0x5b6b74, roughness: 0.5 }); stand.position.set(0, 0, TABLET.z); stand.name = 'stand of the tablet';
  const put = (g, m, x, y) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, 0); k.castShadow = k.receiveShadow = true; stand.add(k); };
  put(new THREE.CylinderGeometry(0.15, 0.15, 0.026, 56), wood, 0, high - 0.013); put(new THREE.CylinderGeometry(0.02, 0.02, high - 0.04, 20), metal, 0, high / 2 - 0.008); put(new THREE.CylinderGeometry(0.14, 0.15, 0.02, 40), metal, 0, 0.01);
  put(new RoundedBoxGeometry(0.11, 0.012, 0.064, 3, 0.004), metal, 0, high + 0.006);
  for (const s of [-1, 1]) { put(new THREE.CapsuleGeometry(PEG.radius, 0.05, 6, 16).rotateX(Math.PI / 2), metal, s * PEG.x, PEG.high); put(new THREE.CylinderGeometry(0.004, 0.004, PEG.high - high, 12), metal, s * PEG.x, (PEG.high + high) / 2); }
  notWhenHidden(tablet); notWhenHidden(stand);
  const middle = PEG.high + Math.sqrt((R + PEG.radius) ** 2 - PEG.x ** 2);      // it touches both pegs
  const home = { p: new THREE.Vector3(0, middle, TABLET.z), q: new THREE.Quaternion() }; tablet.position.copy(home.p);
  // flat: how large the flat part of its face is. beside: how far its middle lies below the point `at`
  return { object: tablet, stand, home, at: new THREE.Vector3(0, middle + BESIDE, TABLET.z + h), flat: R - EDGE, beside: BESIDE, glow: k => { white.emissive.setScalar(k); } };
}
