// The narration of r5/line.js, with room for a second row. A line of one row looks exactly as it did on the pages before.
import * as THREE from 'three';
import { FONT, rounded } from '../m1-2/panel.js';
import { Narration } from '../r5/line.js';

const PX = 1480, ROW = 104, TWO = 174, LETTERS = 52;              // the drawing: the first two are those of r5/line.js

export class Lines extends Narration {
  constructor(holder, lines, o) { super(holder, lines, o); this.low = this.height; this.shapes = { 1: this.object.geometry, 2: new THREE.PlaneGeometry(this.width, this.width * TWO / PX) }; }
  write(text) {
    const rows = text.split('\n');
    if (rows.length === 1) return { ...super.write(text), rows: 1 };
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d'); canvas.width = PX; canvas.height = TWO;
    rounded(g, 3, 3, PX - 6, TWO - 6, 26, '#0d1b24', '#4fb7bb');
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#ffffff';
    let size = LETTERS; do g.font = `600 ${size}px ${FONT}`; while (rows.some(r => g.measureText(r).width > PX - 70) && --size);
    rows.forEach((r, i) => g.fillText(r, PX / 2, TWO / 2 + (i - 0.5) * 66 + size * 0.35));
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
    return { canvas, texture, rows: 2 };
  }
  say(key) { super.say(key); const { rows } = this.pages.get(key); this.object.geometry = this.shapes[rows]; this.height = this.low * (rows === 2 ? TWO / ROW : 1); }
}
