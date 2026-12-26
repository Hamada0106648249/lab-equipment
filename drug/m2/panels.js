// The panels of the station. Nothing is labelled by default: a name appears when you point at something,
// and the full note only when you pull the trigger. One note at a time.
import * as THREE from 'three';
import { Panel, FONT, rounded } from '../m1-2/panel.js';
import { BOARD } from './story.js';

const INK = '#14222d', SOFT = '#5a6b76', LINE = '#c9d4d9', PAPER = '#f7f9fa';
const GOOD = '#16845b', WARM = '#c2540d', TEAL = '#0f8f93';

export class StepPanel extends Panel {
  constructor(actions) {
    super({ name: 'step panel', width: 0.86, height: 0.42, px: 1504 });
    this.step = null; this.n = 1; this.total = 1; this.score = null; this.comparing = false;
    const w = 300, gap = 20, y = 596, h = 128, x0 = 48;
    const b = (id, label, action, kind) => ({ id, label, kind, x: x0 + this.buttons.length * (w + gap), y, w, h, action });
    this.buttons = [];
    this.buttons.push(b('back', 'Back', actions.back, 'plain'));
    this.buttons.push(b('next', 'Next', actions.next, 'main'));
    this.buttons.push(b('compare', 'Compare', actions.compare, 'plain'));
    this.buttons.push(b('reset', 'Reset', actions.reset, 'plain'));
  }

  put(step, n, total) { this.step = step; this.n = n; this.total = total; this.dirty = true; }
  setScore(s) { this.score = s; this.dirty = true; }
  setComparing(on) { this.comparing = on; this.dirty = true; }

  draw(g, W, H, now) {
    const s = this.step; if (!s) return;
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = INK; g.font = `700 54px ${FONT}`; g.fillText(s.title, 48, 86, W - 320);
    g.fillStyle = SOFT; g.font = `500 34px ${FONT}`; g.textAlign = 'right';
    g.fillText(`${this.n} of ${this.total}`, W - 48, 86); g.textAlign = 'left';

    g.fillStyle = INK; g.font = `400 33px ${FONT}`;
    let y = wrap(g, s.text, 48, 146, this.score ? W - 560 : W - 96, 44, 5);
    g.fillStyle = SOFT; g.font = `500 30px ${FONT}`;
    wrap(g, s.hint, 48, y + 16, this.score ? W - 560 : W - 96, 40, 2);

    if (this.score) this.readout(g, W - 470, 132, 422);

    for (const b of this.buttons) {
      if (b.id === 'compare' && !this.score) continue;
      const down = b.pressed && now - b.pressed < 200, over = this.hovered(b), lift = down ? 5 : 0;
      const on = b.id === 'compare' && this.comparing;
      const face = b.kind === 'main' ? '#c2540d' : on ? TEAL : '#ffffff';
      if (!down) rounded(g, b.x, b.y + 7, b.w, b.h, 22, '#0b1a2422');
      rounded(g, b.x, b.y + lift, b.w, b.h, 22, face, b.kind === 'main' || on ? null : over ? INK : LINE);
      if (over && !down) rounded(g, b.x, b.y + lift, b.w, b.h, 22, b.kind === 'main' || on ? '#ffffff26' : '#0f8f9316');
      g.fillStyle = b.kind === 'main' || on ? '#fff' : INK;
      g.font = `700 44px ${FONT}`; g.textAlign = 'center';
      g.fillText(b.id === 'compare' && this.comparing ? 'Hide' : b.label, b.x + b.w / 2, b.y + lift + 82);
      g.textAlign = 'left';
    }
  }

  // the three numbers, which are three different kinds of thing
  readout(g, x, y, w) {
    const s = this.score;
    rounded(g, x, y, w, 412, 20, '#eef3f5');
    g.fillStyle = SOFT; g.font = `600 27px ${FONT}`;
    g.fillText('CONTACT SCORE', x + 26, y + 48);
    g.fillStyle = INK; g.font = `700 76px ${FONT}`;
    g.fillText(s.placed ? String(s.fit) : '--', x + 26, y + 126);
    g.fillStyle = SOFT; g.font = `400 25px ${FONT}`;
    g.fillText('geometry, worked out here. Not Vina,', x + 26, y + 162);
    g.fillText('and not an affinity.', x + 26, y + 192);
    const bw = w - 52, f = s.placed ? s.fit / 100 : 0;
    rounded(g, x + 26, y + 210, bw, 18, 9, '#d8e1e5');
    if (f > 0) rounded(g, x + 26, y + 210, Math.max(14, bw * f), 18, 9, s.fit > 70 ? GOOD : s.fit > 35 ? WARM : '#b3261e');
    // a score of zero on its own teaches nothing; say what is wrong with the pose
    if (s.placed && s.fit === 0 && s.clash > 0.4) {
      g.fillStyle = '#b3261e'; g.font = `600 25px ${FONT}`;
      g.fillText(`atoms overlapping by ${s.clash.toFixed(1)} \u00c5`, x + 26, y + 258);
      g.fillStyle = SOFT; g.font = `400 24px ${FONT}`;
      g.fillText('turn it, or back it out a little', x + 26, y + 284);
    }

    const row = (label, value, yy, tone) => {
      g.fillStyle = SOFT; g.font = `500 28px ${FONT}`; g.fillText(label, x + 26, yy);
      g.fillStyle = tone || INK; g.font = `700 34px ${FONT}`; g.textAlign = 'right';
      g.fillText(value, x + w - 26, yy); g.textAlign = 'left';
    };
    row('to the crystal pose', s.rmsd == null ? 'no crystal pose' : `${s.rmsd.toFixed(2)} \u00c5`, y + 316,
        s.rmsd == null ? SOFT : s.rmsd < 2 ? GOOD : null);
    row('nitrogen to Asp138', s.asp == null ? '--' : `${s.asp.toFixed(2)} \u00c5`, y + 360,
        s.asp == null ? SOFT : s.bridge ? GOOD : '#b3261e');
    g.fillStyle = SOFT; g.font = `400 25px ${FONT}`;
    g.fillText(s.bridge ? 'salt bridge made' : s.asp == null ? '' : 'no salt bridge, the crystal is 2.47 \u00c5', x + 26, y + 390);
  }
}

// On the left wrist: how tall you are at this scale, and whether names are pinned on.
export class WristBar extends Panel {
  constructor(onLabels) {
    super({ name: 'scale bar', width: 0.17, height: 0.085, px: 544, edge: 0x24323c });
    this.nm = 0; this.cm = 0; this.labels = false;
    this.buttons = [{ id: 'labels', label: 'Labels', x: 352, y: 150, w: 168, h: 92, action: onLabels }];
  }
  set(nm, cmPerNm) {
    if (Math.abs(nm - this.nm) < 0.005 && Math.abs(cmPerNm - this.cm) < 0.5) return;
    this.nm = nm; this.cm = cmPerNm; this.dirty = true;
  }
  setLabels(on) { this.labels = on; this.dirty = true; }
  draw(g, W, H) {
    g.fillStyle = '#101b23'; g.fillRect(0, 0, W, H);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#8fa6b3'; g.font = `600 30px ${FONT}`; g.fillText('YOU ARE', 28, 52);
    g.fillStyle = '#fff'; g.font = `700 72px ${FONT}`; g.fillText(`${this.nm.toFixed(1)} nm`, 28, 128);
    g.fillStyle = '#8fa6b3'; g.font = `500 26px ${FONT}`; g.fillText('tall', 28, 170);
    // a ruler one nanometre long, so the number is something you can see rather than read
    const x = 28, y = 212, w = 300;
    g.strokeStyle = '#7fc4e8'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y + 16); g.lineTo(x + w, y + 16);
    for (let i = 0; i <= 10; i++) { const t = x + w * i / 10; g.moveTo(t, y + 16 - (i % 5 ? 8 : 16)); g.lineTo(t, y + 16); }
    g.stroke();
    g.fillStyle = '#7fc4e8'; g.font = `500 26px ${FONT}`; g.fillText(`1 nm is ${this.cm.toFixed(0)} cm here`, x, y + 64);
    const b = this.buttons[0], over = this.hovered(b);
    rounded(g, b.x, b.y, b.w, b.h, 16, this.labels ? '#0f8f93' : '#24323c', over ? '#7fc4e8' : '#3b4a56');
    g.fillStyle = '#fff'; g.font = `700 34px ${FONT}`; g.textAlign = 'center';
    g.fillText(this.labels ? 'Names' : 'Names', b.x + b.w / 2, b.y + 60); g.textAlign = 'left';
  }
}

// The results of the real docking run, which is a different kind of evidence from the live score.
export class BoardPanel extends Panel {
  constructor(data) {
    super({ name: 'docking board', width: 0.86, height: 0.56, px: 1376 });
    this.data = data;
  }
  draw(g, W, H) {
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = INK; g.font = `700 48px ${FONT}`; g.fillText(BOARD.title, 44, 72);
    g.fillStyle = SOFT; g.font = `500 28px ${FONT}`; g.fillText(BOARD.sub, 44, 112);
    const D = this.data;
    if (D) {
      plot(g, 92, 148, 540, 300, { xr: [0, 10], yr: [-10.2, -7], xl: 'RMSD to the crystal pose, \u00c5', yl: 'score' },
        (px, py) => {
          g.strokeStyle = '#b8c6cc'; g.setLineDash([6, 6]); g.lineWidth = 2;
          g.beginPath(); g.moveTo(px(2), 148); g.lineTo(px(2), 448); g.stroke(); g.setLineDash([]);
          g.fillStyle = '#7d8f97'; g.font = `600 24px ${FONT}`; g.fillText('2 \u00c5', px(2) + 8, 176);
          for (const p of D.carazolol) {
            const best = p.rmsd < 1;
            g.beginPath(); g.arc(px(Math.min(9.9, p.rmsd)), py(Math.max(-10.1, p.score)), best ? 13 : 9, 0, 7);
            g.fillStyle = best ? TEAL : '#9fb4bc'; g.fill();
          }
        });
      plot(g, 780, 148, 540, 300, { xr: [2, 14], yr: [-10.2, -7], xl: 'nitrogen to Asp138, \u00c5', yl: '' },
        (px, py) => {
          g.strokeStyle = '#2bbd9c'; g.setLineDash([5, 5]); g.lineWidth = 3;
          g.beginPath(); g.moveTo(px(2.47), 148); g.lineTo(px(2.47), 448); g.stroke(); g.setLineDash([]);
          g.fillStyle = '#17807a'; g.font = `600 24px ${FONT}`; g.fillText('crystal 2.47 \u00c5', px(2.47) + 8, 176);
          for (const p of D.carazolol) { g.beginPath(); g.arc(px(Math.min(13.9, p.asp)), py(Math.max(-10.1, p.score)), 9, 0, 7); g.fillStyle = '#4fd2c2'; g.fill(); }
          for (const p of D.bisoprolol) { g.beginPath(); g.arc(px(Math.min(13.9, p.asp)), py(Math.max(-10.1, p.score)), 9, 0, 7); g.fillStyle = '#ff5fa8'; g.fill(); }
        });
    }
    g.fillStyle = TEAL; g.font = `700 28px ${FONT}`; g.fillText(BOARD.left[0], 92, 498);
    g.fillStyle = INK; g.font = `400 26px ${FONT}`; wrap(g, BOARD.left[1], 92, 534, 540, 34, 2);
    g.fillStyle = '#c0407e'; g.font = `700 28px ${FONT}`; g.fillText(BOARD.right[0], 780, 498);
    g.fillStyle = INK; g.font = `400 26px ${FONT}`; wrap(g, BOARD.right[1], 780, 534, 540, 34, 2);
    rounded(g, 44, 620, W - 88, 160, 16, '#fdf3e8', '#e6c9a8');
    g.fillStyle = WARM; g.font = `500 28px ${FONT}`; wrap(g, BOARD.foot, 72, 668, W - 144, 38, 3);
  }
}

function plot(g, x, y, w, h, o, body) {
  const px = v => x + (v - o.xr[0]) / (o.xr[1] - o.xr[0]) * w;
  const py = v => y + h - (v - o.yr[0]) / (o.yr[1] - o.yr[0]) * h;
  g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h);
  g.strokeStyle = '#dde5e8'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { const t = y + h * i / 4; g.beginPath(); g.moveTo(x, t); g.lineTo(x + w, t); g.stroke(); }
  body(px, py);
  g.strokeStyle = '#8fa0a8'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h); g.lineTo(x + w, y + h); g.stroke();
  g.fillStyle = SOFT; g.font = `500 24px ${FONT}`; g.textAlign = 'center';
  g.fillText(o.xl, x + w / 2, y + h + 38); g.textAlign = 'left';
  if (o.yl) { g.save(); g.translate(x - 48, y + h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillText(o.yl, 0, 0); g.restore(); }
  for (let i = 0; i <= 4; i++) {
    const v = o.yr[0] + (o.yr[1] - o.yr[0]) * i / 4;
    g.fillStyle = SOFT; g.font = `500 22px ${FONT}`; g.textAlign = 'right';
    g.fillText(v.toFixed(0), x - 10, py(v) + 8); g.textAlign = 'left';
  }
}

// A name that follows the ray, and a note that stays until it is replaced.
export class Tag {
  constructor(scene, { width = 0.3, px = 480, full = false } = {}) {
    this.full = full;
    this.canvas = document.createElement('canvas');
    this.canvas.width = px; this.canvas.height = Math.round(px * (full ? 0.52 : 0.23));
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 8;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, width * this.canvas.height / px),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, toneMapped: false, depthTest: false }));
    this.mesh.renderOrder = 40; this.mesh.visible = false; this.mesh.raycast = () => {};
    scene.add(this.mesh);
    this.key = null;
  }
  set(title, body) {
    const k = title + '|' + (body || '');
    if (k === this.key) return;
    this.key = k;
    const g = this.g, W = this.canvas.width, H = this.canvas.height;
    g.clearRect(0, 0, W, H);
    rounded(g, 0, 0, W, H, 22, '#0d1b24f0');
    g.fillStyle = TEAL; g.fillRect(0, 0, 10, H);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#fff'; g.font = `700 ${this.full ? 46 : 42}px ${FONT}`;
    g.fillText(title, 30, this.full ? 66 : 72, W - 56);
    if (this.full && body) { g.fillStyle = '#a8c0cc'; g.font = `400 31px ${FONT}`; wrap(g, body, 30, 118, W - 60, 40, 4); }
    this.texture.needsUpdate = true;
  }
  at(point, head, size = 1) {
    this.mesh.position.copy(point);
    this.mesh.lookAt(head);
    this.mesh.scale.setScalar(Math.max(0.55, Math.min(2.4, point.distanceTo(head) / 1.4)) * size);
  }
  show(on) { this.mesh.visible = on; }
}

export function wrap(g, text, x, y, w, lh, max = 99) {
  let line = '', n = 0;
  for (const word of String(text).split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (line && g.measureText(t).width > w) {
      g.fillText(line, x, y); y += lh; line = word;
      if (++n >= max) return y;
    } else line = t;
  }
  if (line) { g.fillText(line, x, y); y += lh; }
  return y;
}
