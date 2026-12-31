// The narration: one line for one change of scale, on the screen, without a voice. The lines are written once at the start,
// so that a move does not begin with a picture that has to be sent to the graphics chip. No ray ends on it.
import * as THREE from 'three';
import { FONT, rounded } from '../m1-2/panel.js';

const PX = 1480, HIGH = 104, LETTERS = 58;                        // the drawing

export class Narration {
  // lines: { key: text }. width: in metres, one metre before his eyes
  constructor(holder, lines, { width = 0.58 } = {}) {
    this.width = width; this.height = width * HIGH / PX; this.key = null; this.text = '';
    this.pages = new Map(Object.entries(lines).map(([key, text]) => [key, { text, ...this.write(text) }]));
    this.object = new THREE.Mesh(new THREE.PlaneGeometry(this.width, this.height), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false, depthTest: false, map: this.pages.values().next().value.texture }));
    this.object.name = 'narration'; this.object.visible = false; this.object.renderOrder = 1001; this.object.raycast = () => {};      // over the rim of the tunnel
    holder.add(this.object);
  }
  write(text) {
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d'); canvas.width = PX; canvas.height = HIGH;
    rounded(g, 3, 3, PX - 6, HIGH - 6, 26, '#0d1b24', '#4fb7bb');
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#ffffff';
    let size = LETTERS; do g.font = `600 ${size}px ${FONT}`; while (g.measureText(text).width > PX - 70 && --size);
    g.fillText(text, PX / 2, HIGH / 2 + size * 0.35);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
    return { canvas, texture };
  }
  get visible() { return this.object.visible; }
  show(on) { this.object.visible = on; }
  say(key) { const p = this.pages.get(key); this.key = key; this.text = p.text; this.object.material.map = p.texture; }
}
