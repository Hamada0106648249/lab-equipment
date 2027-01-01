// The note of r1/tag.js, which grows when it has more to say. A note of up to three rows is exactly as it was before.
import * as THREE from 'three';
import { FONT } from '../m1-2/panel.js';
import { Tag } from '../r1/tag.js';

export class Note extends Tag {
  constructor(scene, o) { super(scene, o); this.width = o.width; this.low = o.high; }
  get high() { return this.width * this.canvas.height / this.canvas.width; }      // in metres, before it is scaled to his distance
  set(title, body = '') {
    if (title + '|' + body !== this.key) {
      const g = this.g, W = this.canvas.width; g.font = `400 34px ${FONT}`;
      let rows = 1, line = '';
      for (const word of body.split(' ')) { const longer = line ? line + ' ' + word : word; if (line && g.measureText(longer).width > W - 72) { rows++; line = word; } else line = longer; }
      const high = Math.max(this.low, 130 + 45 * (rows - 1) + 48);
      if (high !== this.canvas.height) { this.canvas.height = high; this.texture.dispose(); this.mesh.geometry.dispose(); this.mesh.geometry = new THREE.PlaneGeometry(this.width, this.high); }
    }
    super.set(title, body);
  }
}
