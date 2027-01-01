// Two shapes of one molecule, in the drawing that is already there.
//
// The graphics chip holds both places of every atom, and one number, uShape, says how far the drawing has gone from the
// first to the second. So the processor sends one number for each frame, not two thousand places. The atoms are the domes of
// r4/domes.js and nothing else: this file gives them their second place and changes the few lines of their shader that say
// where an atom is. With uShape at 0 every atom stands exactly where it stood before, to the last bit.
//
// A ray has to meet what is drawn. So the ray test, and the question which residue is at a point, read the same number in the
// same frame. Neither keeps a place of its own that could grow old.
import * as THREE from 'three';

const swap = (text, from, to) => { if (!text.includes(from)) throw new Error(`The shader of r4/domes.js has changed. This line is not in it: ${from}`); return text.replace(from, to); };
const inverse = new THREE.Matrix4(), ray = new THREE.Ray(), middle = new THREE.Vector3(), hit = new THREE.Vector3(), p = new THREE.Vector3();

export class Morph {
  // mesh: from domesMesh(). second: the other place of every atom, three numbers each, in the order of its atoms. light: how much
  // light an atom has in the second shape, or below 0 if it keeps its own. marked: 1 for the atoms that take on `colour`, by mark().
  // level: when the molecule is open, the atoms under this height can be there all the same, by lower(), so that the
  // part that changes its shape is seen while the pocket stays open above it
  constructor(mesh, { second, light, marked, colour, level }) {
    const g = mesh.geometry, { atoms, leaves } = mesh.userData, n = atoms.length, first = g.getAttribute('iPos').array;
    Object.assign(this, { mesh, atoms, second, level, leaves, n, radii: mesh.userData.radii }); this.first = Float64Array.from(atoms.flatMap(a => [a.x, a.y, a.z]));
    const key = (a, i) => `${a[i]},${a[i + 1]},${a[i + 2]}`, index = new Map(atoms.map((_, i) => [key(first, i * 3), i]));      // a neighbour is stored as a place: which atom is it?
    const to = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) to.set([second[i * 3], second[i * 3 + 1], second[i * 3 + 2], marked[i]], i * 4);
    g.setAttribute('iTo', new THREE.InstancedBufferAttribute(to, 4));
    ['a', 'b', 'c', 'd'].forEach((k, side) => {
      const was = g.getAttribute('iN' + k).array, there = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const j = was[i * 4 + 3] === 0 ? i : index.get(key(was, i * 4));
        if (j === undefined) throw new Error('A neighbour of an atom is not an atom of this molecule.');
        there.set([second[j * 3], second[j * 3 + 1], second[j * 3 + 2], side ? 0 : light[i]], i * 4);
      }
      g.setAttribute('iT' + k, new THREE.InstancedBufferAttribute(there, 4));
    });
    // it must not be left out of the picture, or missed by a ray, because it has grown out of its old bounds
    const box = new THREE.Box3().copy(g.boundingBox), most = this.radii.reduce((a, b) => Math.max(a, b), 0) * 1.2;
    for (let i = 0; i < n; i++) { p.fromArray(second, i * 3); box.expandByPoint(hit.copy(p).addScalar(most)); box.expandByPoint(hit.copy(p).addScalar(-most)); }
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());

    const m = mesh.material;
    let s = m.vertexShader;
    s = swap(s, 'uniform float uOpen, uLift;', `attribute vec4 iTo;                                                // its second place; 1 if it takes on the colour of the mark
attribute vec4 iTa, iTb, iTc, iTd;                                  // the second places of its neighbours; in the first of them also its light in the second shape
uniform float uOpen, uLift, uShape, uLower, uLevel, uMark;
uniform vec3 uMarkCol;`);
    s = swap(s, 'vec4 toView(vec4 nb, float s) { return vec4((modelViewMatrix * vec4(nb.xyz, 1.0)).xyz, (nb.w < 0.0 ? -nb.w * (1.0 - uOpen) : nb.w) * s); }',
      'vec4 toView(vec4 nb, vec4 to, float s) { return vec4((modelViewMatrix * vec4(mix(nb.xyz, to.xyz, uShape), 1.0)).xyz, (nb.w < 0.0 ? -nb.w * max(1.0 - uOpen, nb.z < uLevel ? uLower : 0.0) : nb.w) * s); }');
    s = swap(s, 'vCen = (modelViewMatrix * vec4(iPos, 1.0)).xyz; vCol = iCol; vAo = mix(iAtom.y, iAtom.z, uOpen);',
      `if (iPos.z < uLevel) here = max(here, uLower);
  vCen = (modelViewMatrix * vec4(mix(iPos, iTo.xyz, uShape), 1.0)).xyz; vCol = mix(iCol, uMarkCol, iTo.w * uMark); vAo = mix(iAtom.y, iAtom.z, uOpen);
  if (iTa.w >= 0.0) vAo = mix(vAo, iTa.w, uShape);`);
    s = swap(s, 'wNa = toView(iNa, s); wNb = toView(iNb, s); wNc = toView(iNc, s); wNd = toView(iNd, s);', 'wNa = toView(iNa, iTa, s); wNb = toView(iNb, iTb, s); wNc = toView(iNc, iTc, s); wNd = toView(iNd, iTd, s);');
    m.vertexShader = s;
    this.uniforms = Object.assign(m.uniforms, { uShape: { value: 0 }, uLower: { value: 0 }, uLevel: { value: level }, uMark: { value: 0 }, uMarkCol: { value: new THREE.Color(colour) } });
    const me = this; mesh.raycast = function (raycaster, found) { me.raycast(this, raycaster, found); };
  }

  // 0: the first shape. 1: the second
  get t() { return this.uniforms.uShape.value; }
  set t(v) { this.uniforms.uShape.value = v; }
  lower(k) { this.uniforms.uLower.value = k; }
  mark(k) { this.uniforms.uMark.value = k; }

  // where an atom is now, and whether it is drawn
  at(i, out) { const { first: a, second: b } = this, t = this.t, k = 1 - t; i *= 3; return out.set(a[i] * k + b[i] * t, a[i + 1] * k + b[i + 1] * t, a[i + 2] * k + b[i + 2] * t); }
  drawn(i) { const u = this.uniforms; return !this.leaves || this.leaves[i] < 0 || u.uOpen.value <= 0.5 || (this.first[i * 3 + 2] < this.level && u.uLower.value > 0.5); }

  // The ray test of r2/mol.js: it ends on the surface of an atom, never at its middle. Only the place of an atom is asked anew
  raycast(mesh, raycaster, found) {
    const sphere = mesh.geometry.boundingSphere, grow = mesh.matrixWorld.getMaxScaleOnAxis(), { radii, n } = this;
    middle.copy(sphere.center).applyMatrix4(mesh.matrixWorld);
    if (raycaster.ray.distanceSqToPoint(middle) > (sphere.radius * grow) ** 2) return;
    if (raycaster.ray.origin.distanceTo(middle) - sphere.radius * grow > raycaster.far) return;
    ray.copy(raycaster.ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
    const o = ray.origin, d = ray.direction; let best = -1, least = Infinity;
    for (let i = 0; i < n; i++) {
      if (!this.drawn(i)) continue;
      const r = radii[i]; this.at(i, p);
      const x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, t = x * d.x + y * d.y + z * d.z;
      if (t < 0 || t - r >= least) continue;
      const off = x * x + y * y + z * z - t * t;
      if (off > r * r) continue;
      const near = t - Math.sqrt(r * r - off);
      if (near < least) { least = near; best = i; }
    }
    if (best < 0) return;
    hit.copy(d).multiplyScalar(least).add(o).applyMatrix4(mesh.matrixWorld);
    const distance = raycaster.ray.origin.distanceTo(hit);
    if (distance < raycaster.near || distance > raycaster.far) return;
    found.push({ distance, point: hit.clone(), object: mesh, index: best, atom: this.atoms[best], face: null, uv: null });
  }

  // the atom whose surface is nearest to a place in the frame of the molecule, or -1 if none is near
  nearest(x, y, z, reach = 9) {
    let best = -1;
    for (let i = 0; i < this.n; i++) {
      if (!this.drawn(i)) continue;
      this.at(i, p); const d = Math.hypot(p.x - x, p.y - y, p.z - z) - this.radii[i];
      if (d < reach) { reach = d; best = i; }
    }
    return best;
  }
  // how far this atom goes, in angstrom
  way(i) { const { first: a, second: b } = this; i *= 3; return Math.hypot(b[i] - a[i], b[i + 1] - a[i + 1], b[i + 2] - a[i + 2]); }
}
