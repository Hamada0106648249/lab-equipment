// How tall he is in the molecular world, in nanometres, on his left wrist. A band lies round the wrist with a small dark face
// on each side of it. Turned to his eyes, a face opens into a bar and the number stands on it, level with his eyes. Turned
// away, there are no words at all.
//
// The number comes from the height of his eyes, as the headset measures it now, and from the magnification that is drawn now.
// While the scale changes it counts, on every frame. To redraw and send a panel that often is slow on the headset. So all the
// letters are drawn once, at the start, and only the places of a few small squares change.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FONT } from '../m1-2/panel.js';

const WIDE = 0.114, HIGH = 0.044, SHUT = 0.36, LINE = 0.102;      // metres: the open bar; how much of its width is left when it is closed; how long a line of text may be
const NUMBER = 0.0215, CAPTION = 0.0064;                          // metres: the letters, at most
const BAND = { across: 0.034, through: 0.025, wide: 0.02 };       // metres: half of the wrist from side to side and from back to front; the width of the band
// Where the wrist is, in the frame that the headset gives for a left hand, and which way the arm runs to the elbow and the palm looks.
// With a controller this is the grip: x comes out of the palm, y runs along the arm, -z towards the thumb. A bare hand has a joint there.
const GRIP = { at: [0, 0.1, 0.036], arm: [0, 0.94, 0.34], palm: [1, 0, 0] };
const JOINT = { at: [0, 0, 0.035], arm: [0, 0, 1], palm: [0, -1, 0] };
const TURNED = [0.74, 0.60], LOOKED = [0.80, 0.72], REACH = 0.95; // cosines, from here on and until there: the face towards his eyes, and his eyes towards the face. metres
const OPENS = 0.12;                                               // seconds
export const CAPTION_TEXT = 'Your height in the molecular world';
const FACE = '#101b23', INK = '#ffffff', DIM = '#a9c0cb';

const thousands = s => s.replace(/\B(?=(\d{3})+$)/g, ',');
// Three digits, and one place after the point below a hundred: 1,650,000,000 or 5.5
export const written = nm => {
  if (nm < 99.95) return nm.toFixed(1);
  const step = 10 ** (Math.floor(Math.log10(nm)) - 2);
  return thousands(String(Math.round(nm / step) * step));
};
const lastDigit = nm => (nm < 99.95 ? 0.1 : 10 ** (Math.floor(Math.log10(nm)) - 2));

// every letter it will ever need, once
function makeLetters() {
  const PX = 104, PAD = 14, canvas = document.createElement('canvas'), g = canvas.getContext('2d'), at = new Map();
  canvas.width = 1400; canvas.height = 256;
  g.fillStyle = FACE; g.fillRect(0, 0, canvas.width, canvas.height); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  let x = PAD;
  g.fillStyle = INK; g.font = `700 ${PX}px ${FONT}`;
  for (const c of [...'0123456789,.', 'nm']) {
    const w = g.measureText(c).width;
    g.fillText(c, x, 104); at.set(c, { x: x - 3, y: 14, w: w + 6, h: 118, em: PX, wide: w / PX }); x += w + 2 * PAD;
  }
  const small = 46;
  g.fillStyle = DIM; g.font = `500 ${small}px ${FONT}`;
  const w = g.measureText(CAPTION_TEXT).width;
  g.fillText(CAPTION_TEXT, PAD, 214); at.set(CAPTION_TEXT, { x: PAD - 3, y: 170, w: w + 6, h: 60, em: small, wide: w / small });
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  return { canvas, texture, at };
}

const v = new THREE.Vector3(), eye = new THREE.Vector3(), out = new THREE.Vector3(), arm = new THREE.Vector3(), mid = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion();
const MOST = 16;                                                  // letters in one number, and one square for the caption

export class WristBar {
  constructor({ input, head }) {
    this.input = input; this.head = head; this.letters = makeLetters();
    this.lit = false; this.open = 0; this.side = 1; this.value = 0; this.text = ''; this.changes = 0; this.magnification = 0;
    this.object = new THREE.Group(); this.object.name = 'wrist bar'; this.object.visible = false;
    const dark = new THREE.MeshStandardMaterial({ color: 0x2b3b46, roughness: 0.55, side: THREE.DoubleSide });
    this.band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), dark); this.band.name = 'wrist band'; this.band.scale.set(BAND.across, BAND.wide, BAND.through);
    this.bar = new THREE.Group();
    this.plate = new THREE.Mesh(new RoundedBoxGeometry(WIDE, HIGH, 0.007, 3, 0.003), new THREE.MeshBasicMaterial({ color: FACE, toneMapped: false })); this.plate.name = 'wrist plate';
    const g = this.geometry = new THREE.BufferGeometry(), index = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((MOST + 1) * 12), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((MOST + 1) * 8), 2).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i <= MOST; i++) index.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3);
    g.setIndex(index);
    this.words = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.letters.texture, toneMapped: false })); this.words.name = 'wrist words'; this.words.frustumCulled = false; this.words.position.z = 0.0041;
    this.bar.add(this.plate, this.words); this.object.add(this.band, this.bar);
    this.object.traverse(o => { if (o.isMesh) o.raycast = () => {}; });      // no ray ever ends on it
  }

  // nm: how tall he is now, at this magnification. As long as the magnification stays the same, the last digit does not
  // tremble with his breath: it changes when he really is higher or lower
  tell(nm, magnification) {
    if (magnification === this.magnification && Math.abs(nm - this.value) < 0.65 * lastDigit(nm)) return;
    this.value = nm; this.magnification = magnification;
    const text = written(nm);
    if (text === this.text) return;
    this.text = text; this.changes++;
    const L = this.letters.at, list = [...text, 'nm'], gap = 0.2, long = list.reduce((s, c) => s + L.get(c).wide, gap);      // in heights of a letter
    const size = Math.min(NUMBER, LINE / long), cap = L.get(CAPTION_TEXT), small = Math.min(CAPTION, LINE / cap.wide);
    let x = -long * size / 2, n = 0;
    for (const c of list) { if (c === 'nm') x += gap * size; const l = L.get(c); this.square(n++, l, x, -0.0135, size); x += l.wide * size; }
    this.square(n++, cap, -cap.wide * small / 2, 0.0105, small);
    this.geometry.setDrawRange(0, 6 * n);
    this.geometry.attributes.position.needsUpdate = this.geometry.attributes.uv.needsUpdate = true;
  }
  // one letter, its lower left corner at x and on the line y, `size` metres high
  square(i, l, x, y, size) {
    const P = this.geometry.attributes.position, U = this.geometry.attributes.uv, k = size / l.em, W = this.letters.canvas.width, H = this.letters.canvas.height;
    const base = l.em === 104 ? 104 : 214, x0 = x - 3 * k, x1 = x0 + l.w * k, y1 = y + (base - l.y) * k, y0 = y1 - l.h * k, u0 = l.x / W, u1 = (l.x + l.w) / W, v1 = 1 - l.y / H, v0 = 1 - (l.y + l.h) / H;
    [[x0, y0, u0, v0], [x1, y0, u1, v0], [x1, y1, u1, v1], [x0, y1, u0, v1]].forEach(([a, b, c, d], j) => { P.setXYZ(4 * i + j, a, b, 0); U.setXY(4 * i + j, c, d); });
  }

  // once a frame, after his head and hands have been read
  update(dt) {
    const slot = this.input.slots.find(s => s.source?.handedness === 'left'), bare = !!slot?.isHand, frame = slot && (bare ? slot.hand.joints?.wrist : slot.grip), P = bare ? JOINT : GRIP;
    this.object.visible = !!frame && frame.visible && (!bare || slot.hand.visible);
    if (!this.object.visible) { this.lit = false; this.open = 0; return; }
    if (this.object.parent !== frame) {
      frame.add(this.object);
      this.band.position.set(...P.at); right.crossVectors(arm.set(...P.arm), out.set(...P.palm)).normalize();
      this.band.quaternion.setFromRotationMatrix(m.makeBasis(right, arm.normalize(), v.crossVectors(right, arm)));
    }
    frame.updateWorldMatrix(true, false);
    mid.set(...P.at).applyMatrix4(frame.matrixWorld); out.set(...P.palm).transformDirection(frame.matrixWorld); arm.set(...P.arm).transformDirection(frame.matrixWorld);
    eye.subVectors(this.head.position, mid); const far = eye.length(); eye.divideScalar(far);
    const towards = out.dot(eye); if (!this.lit) this.side = towards < 0 ? -1 : 1;            // the inside of the wrist, or the back of it
    const turned = towards * this.side, looked = -v.set(0, 0, -1).applyQuaternion(this.head.quaternion).dot(eye), i = this.lit ? 1 : 0;
    this.lit = far < REACH && turned > TURNED[i] && looked > LOOKED[i];
    this.open = THREE.MathUtils.clamp(this.open + (this.lit ? dt : -dt) / OPENS, 0, 1);
    // the bar lies on the wrist, and its words are level with his eyes, whichever way the arm runs
    out.multiplyScalar(this.side); right.set(1, 0, 0).applyQuaternion(this.head.quaternion).addScaledVector(out, -right.dot(out));
    if (right.length() < 0.25) right.copy(arm).negate(); right.normalize(); up.crossVectors(out, right);
    this.bar.position.set(...P.at).addScaledVector(v.set(...P.palm), this.side * (BAND.through + 0.004));
    this.bar.quaternion.setFromRotationMatrix(m.makeBasis(right, up, out)).premultiply(frame.getWorldQuaternion(q).invert());
    this.plate.scale.x = THREE.MathUtils.lerp(SHUT, 1, this.open);
    this.words.visible = this.lit && this.open === 1;
  }
  get speaks() { return this.object.visible && this.words.visible; }        // are there words on it now?
}
