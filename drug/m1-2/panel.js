// A flat screen with buttons: one canvas, one mesh in INTERACTIVE. The ray says where on the screen it landed,
// and at(u, v) says which button that is.
//
// at, press and touchedBy are the hit-test API. No subclass may define a method with one of these names:
// that is what killed every button in the last build. checkPanel() below is run at start-up and in the tests.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { register } from './interactive.js';
import { pulse } from './input.js';

export const FONT = '"Roboto", system-ui, "Segoe UI", sans-serif';
const RESERVED = ['at', 'press', 'touchedBy'];

export class Panel {
  // width and height in metres; px is the canvas width
  constructor({ name, width, height, px, edge = 0xdfe5e8 }) {
    this.name = name; this.width = width; this.height = height;
    this.W = px; this.H = Math.round(px * height / width);
    this.canvas = document.createElement('canvas'); this.canvas.width = this.W; this.canvas.height = this.H;
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 8;
    this.buttons = []; this.over = new Map(); this.dirty = true; this.lit = 0;

    this.object = new THREE.Group(); this.object.name = name;
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false }));
    this.face.name = name + ' face'; this.face.position.z = 0.0075;
    const back = new THREE.Mesh(new RoundedBoxGeometry(width + 0.024, height + 0.024, 0.014, 3, 0.006), new THREE.MeshStandardMaterial({ color: edge, roughness: 0.7 }));
    back.name = name + ' back';
    this.object.add(back, this.face);
    register(this.object, {
      kind: 'panel', name,
      onHover: (hit, slot) => this.hover(slot, hit && this.touchedBy(hit)),
      onSelect: (hit, slot) => { const b = this.touchedBy(hit); if (b) this.press(b, slot); },
    });
  }

  // ---- hit-test API
  at(u, v) {
    const x = u * this.W, y = (1 - v) * this.H;
    return this.buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
  }
  touchedBy(hit) { return hit.mesh === this.face && hit.uv ? this.at(hit.uv.x, hit.uv.y) : null; }
  press(button, slot) {
    button.pressed = performance.now(); button.count = (button.count || 0) + 1;
    this.lit = button.pressed; this.dirty = true;
    pulse(slot);
    button.action(slot);
  }

  hover(slot, button) {
    const was = this.over.get(slot) || null;
    if (was === (button || null)) return;
    if (button) this.over.set(slot, button); else this.over.delete(slot);
    this.dirty = true;
  }
  hovered(button) { for (const b of this.over.values()) if (b === button) return true; return false; }

  // centre of a button in the panel's own space, in metres
  centre(button) {
    return new THREE.Vector3(((button.x + button.w / 2) / this.W - 0.5) * this.width, (0.5 - (button.y + button.h / 2) / this.H) * this.height, this.face.position.z);
  }

  get visible() { return this.object.visible; }
  show(on) { this.object.visible = on; if (on) this.dirty = true; }

  // redraw at most once a frame, and only if something changed
  refresh(now) {
    if (this.lit && now - this.lit > 200) { this.lit = 0; this.dirty = true; }
    if (!this.dirty || !this.object.visible) return;
    this.dirty = false;
    this.draw(this.g, this.W, this.H, now);
    this.texture.needsUpdate = true;
  }

  bring(head, spot) { before(this.object, head, spot); }
}

// put an object in front of the visitor, facing him: angle to his left, distance in metres, drop below his eyes
export function before(object, head, { angle = 0, distance = 1, drop = 0.2 }) {
  const yaw = head.yaw + angle;
  object.position.set(head.position.x - Math.sin(yaw) * distance, Math.max(0.75, head.position.y - drop), head.position.z - Math.cos(yaw) * distance);
  object.lookAt(head.position);
}

// Every button must be found at its own centre, and no subclass may hide the hit-test API. Returns a list of faults.
export function checkPanel(panel) {
  const faults = [];
  for (let c = panel.constructor; c && c !== Panel; c = Object.getPrototypeOf(c))
    for (const n of RESERVED) if (Object.hasOwn(c.prototype, n)) faults.push(`${c.name} hides Panel.${n}()`);
  for (const b of panel.buttons) {
    const c = panel.centre(b), got = panel.at(c.x / panel.width + 0.5, c.y / panel.height + 0.5);
    if (got !== b) faults.push(`${panel.name}: the centre of "${b.label}" gives ${got ? got.label : 'nothing'}`);
  }
  return faults;
}

export function rounded(g, x, y, w, h, r, fill, line) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (line) { g.strokeStyle = line; g.lineWidth = 4; g.stroke(); }
}
