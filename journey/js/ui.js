// The tutor window and the contents list. English only, and deliberately plain: the molecules are the subject,
// the panel is only there to say what is being looked at.
import * as T from '../lib/three.min.js';
import { Panel, C, font, rr, wrapText, lines, badge, plate } from './gfx.js';
import { STATIONS, STEPS, ABOUT } from './story.js';

// These scenes are open space, so a panel only needs to sit in front of the visitor at a readable height.
const F = new T.Vector3();
export function inFront(m, app, dist = 1.05, drop = .30) {
  const h = app.input.head;
  F.set(0, 0, -1).applyQuaternion(app.input.headQ).setY(0);
  if (F.lengthSq() < .01) F.set(0, 0, -1);
  F.normalize();
  m.position.copy(h).addScaledVector(F, dist);
  m.position.y = Math.max(.70, h.y - drop);
  m.lookAt(h.x, m.position.y + (h.y - m.position.y) * .65, h.z);
}

const INK = '#0f2230', PANEL = '#f7fafa', TEAL = '#0f8f93', WARM = '#d2651a';

export class Tutor extends Panel {
  constructor(app) {
    super(1.00, .345, 1240, { alpha: true });
    this.app = app; this.s = 0; this.k = 0; this.mesh.renderOrder = 30; this.mesh.visible = false;
    this.paint = (x, w, h) => this.render(x, w, h);
    app.scene.add(this.mesh);
  }
  at(s, k) { this.s = Math.max(0, Math.min(STATIONS.length - 1, s)); const n = this.steps.length; this.k = Math.max(0, Math.min(n - 1, k)); this.draw(); }
  get station() { return STATIONS[this.s]; }
  get steps() { return STEPS[this.station.id] || []; }
  get step() { return this.steps[this.k]; }
  next() { if (this.k < this.steps.length - 1) this.app.goStep(this.k + 1); else if (this.s < STATIONS.length - 1) this.app.goStation(this.s + 1, 0); }
  back() { if (this.k > 0) this.app.goStep(this.k - 1); else if (this.s > 0) this.app.goStation(this.s - 1, 1e3); }
  render(x, w, h) {
    const st = this.station, sp = this.step; if (!sp) return;
    x.clearRect(0, 0, w, h);
    rr(x, 0, 0, w, h, 22, PANEL, '#ffffff44', 3);
    rr(x, 0, 0, w, 60, 22, INK); x.fillRect(0, 38, w, 24);
    badge(x, 36, 30, 19);
    font(x, 26, 700); x.fillStyle = '#fff'; x.fillText(st.name, 66, 39);
    font(x, 19, 500); x.fillStyle = '#9fc3cb'; x.textAlign = 'right';
    x.fillText(`${this.s + 1}/${STATIONS.length} · step ${this.k + 1}/${this.steps.length}`, w - 24, 39);
    x.textAlign = 'left';

    font(x, 20, 700); x.fillStyle = TEAL; x.fillText(sp.k.toUpperCase(), 28, 98);
    font(x, 25, 500); x.fillStyle = C.text;
    wrapText(x, sp.t, 28, 136, w - 56, 34, 4);

    const railY = h - 92, seg = (w - 56) / STATIONS.length;
    for (let i = 0; i < STATIONS.length; i++)
      rr(x, 28 + i * seg + 2, railY, seg - 4, 6, 3, i < this.s ? TEAL : i === this.s ? WARM : '#d7e2e5');

    const B = h - 74, bw = 150, on = this.app.voice?.on;
    this.button('back', 'Back', 28, B, bw, 58, () => this.back(), { kind: 'plain', size: 24 });
    this.button('next', this.k < this.steps.length - 1 ? 'Next' : this.s < STATIONS.length - 1 ? 'Next place' : 'Finish',
      28 + bw + 12, B, bw + 70, 58, () => this.next(), { kind: 'main', size: 24 });
    this.button('voice', on ? 'Voice on' : 'Voice off', 28 + bw + 12 + bw + 70 + 12, B, 160, 58,
      () => { this.app.voice?.toggle(); this.draw(); }, { kind: on ? 'teal' : 'plain', size: 22 });
    this.button('menu', 'Contents', w - 28 - 170, B, 170, 58, () => this.app.menu.toggle(true), { kind: 'plain', size: 24 });
  }
}

export class Menu extends Panel {
  constructor(app) {
    super(.80, .86, 1000, { alpha: true });
    this.app = app; this.mesh.renderOrder = 32; this.mesh.visible = false; this.about = false;
    this.paint = (x, w, h) => this.render(x, w, h);
    app.scene.add(this.mesh);
  }
  toggle(on) { const v = on ?? !this.mesh.visible; this.mesh.visible = v; if (v) { this.draw(); inFront(this.mesh, this.app, 1.0, .18); } }
  render(x, w, h) {
    x.clearRect(0, 0, w, h);
    rr(x, 0, 0, w, h, 28, PANEL, '#ffffff55', 3);
    plate(x, 30, 24, 250);
    font(x, 34, 700); x.fillStyle = INK; x.fillText(this.about ? 'About this model' : 'The journey of a drug', 30, 180);
    if (this.about) {
      font(x, 23, 500); x.fillStyle = C.text; let y = 232;
      for (const line of ABOUT) y = wrapText(x, '·  ' + line, 30, y, w - 60, 33, 6) + 14;
      this.button('back', 'Back', 30, h - 104, 240, 72, () => { this.about = false; this.draw(); }, { kind: 'plain', size: 27 });
      return;
    }
    font(x, 22, 500); x.fillStyle = C.soft;
    x.fillText('Bisoprolol, a β1 blocker, from the stomach to one heartbeat.', 30, 212);
    let y = 244;
    STATIONS.forEach((s, i) => {
      const on = i === this.app.tutor.s;
      this.button('s' + i, '', 30, y, w - 60, 58, () => { this.toggle(false); this.app.goStation(i, 0); }, { kind: on ? 'teal' : 'plain', r: 11 });
      font(x, 25, 700); x.fillStyle = on ? '#fff' : INK; x.fillText(`${i + 1}.  ${s.name}`, 52, y + 37);
      font(x, 22, 500); x.fillStyle = on ? '#cfeced' : C.soft; x.textAlign = 'right'; x.fillText(s.sub, w - 52, y + 37); x.textAlign = 'left';
      y += 64;
    });
    this.button('about', 'About this model', 30, h - 104, 330, 72, () => { this.about = true; this.draw(); }, { kind: 'plain', size: 27 });
    this.button('close', 'Close', w - 30 - 200, h - 104, 200, 72, () => this.toggle(false), { kind: 'main', size: 27 });
  }
}

// A small label that floats beside a molecule and always faces the visitor.
export class Note {
  constructor(app, text, sub, colour = TEAL) {
    this.app = app; this.tex = new Panel(.46, .17, 560, { alpha: true });
    this.tex.paint = (x, w, h) => {
      x.clearRect(0, 0, w, h); rr(x, 0, 0, w, h, 18, '#0f2230e8');
      x.fillStyle = colour; x.fillRect(0, 0, 9, h);
      font(x, 31, 700); x.fillStyle = '#fff'; x.fillText(text, 26, 62);
      if (sub) { font(x, 23, 500); x.fillStyle = '#9fc3cb'; wrapText(x, sub, 26, 104, w - 46, 29, 2); }
    };
    this.tex.draw(); this.mesh = this.tex.mesh; this.mesh.renderOrder = 25;
    this.mesh.material.depthTest = false;
  }
  put(x, y, z) { this.mesh.position.set(x, y, z); return this; }
  face(head) { this.mesh.lookAt(head); }
}
