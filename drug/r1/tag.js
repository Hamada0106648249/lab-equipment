// A name that follows the ray, and a note that stays where it was opened. A ray goes straight through both.
import * as THREE from 'three';
import { FONT, rounded } from '../m1-2/panel.js';

const toEye = new THREE.Vector3();

export class Tag {
  // width: in metres at 1.3 m from the eyes. px, high: the size of the drawing. reach: how far from the eyes it may
  // stand. over: drawn over the atoms in front of it, because a name belongs at the depth of the atom it names
  constructor(scene, { name, width, px, high, reach = 99, lift = 0.09, over = false }) {
    this.reach = reach; this.lift = lift; this.key = null;
    this.canvas = document.createElement('canvas'); this.canvas.width = px; this.canvas.height = high;
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * high / px),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, toneMapped: false, fog: false, depthTest: !over }));
    this.mesh.name = name; this.mesh.visible = false; this.mesh.renderOrder = 5; this.mesh.raycast = () => {};
    scene.add(this.mesh);
  }
  get visible() { return this.mesh.visible; }
  show(on) { this.mesh.visible = on; }

  set(title, body = '') {
    const key = title + '|' + body;
    if (key === this.key) return;
    this.key = key;
    const g = this.g, W = this.canvas.width, H = this.canvas.height;
    g.clearRect(0, 0, W, H);
    rounded(g, 3, 3, W - 6, H - 6, 24, '#0d1b24', '#4fb7bb');
    g.textBaseline = 'alphabetic'; g.fillStyle = '#ffffff';
    if (!body) { g.textAlign = 'center'; g.font = `700 60px ${FONT}`; g.fillText(title, W / 2, H / 2 + 21, W - 40); }
    else {
      g.textAlign = 'left'; g.font = `700 46px ${FONT}`; g.fillText(title, 36, 74, W - 72);
      g.fillStyle = '#c4d6df'; g.font = `400 34px ${FONT}`;
      let line = '', y = 130;
      for (const word of body.split(' ')) {
        const longer = line ? line + ' ' + word : word;
        if (line && g.measureText(longer).width > W - 72) { g.fillText(line, 36, y); y += 45; line = word; } else line = longer;
      }
      g.fillText(line, 36, y);
    }
    this.texture.needsUpdate = true;
  }

  // on the line from the eyes to the point, a little above it, and the same size to the eye at any distance
  at(point, eyes) {
    const far = toEye.subVectors(eyes, point).length(), stand = Math.min(this.reach, far - Math.min(0.16, far * 0.4));
    this.mesh.position.copy(eyes).addScaledVector(toEye, -stand / far);
    const size = THREE.MathUtils.clamp(stand / 1.3, 0.35, 2.2);
    this.mesh.position.y += this.lift * size;
    this.mesh.scale.setScalar(size);
    this.mesh.lookAt(eyes);
  }
}
