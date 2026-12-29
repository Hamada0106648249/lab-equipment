// The device check: eight things that have to work on the real headset. A box ticks when the program sees the thing
// happen, never because someone says it did. Box 8 counts real frames, and only those next to the membrane.
import { Panel, FONT, rounded } from '../m1-2/panel.js';

const BOXES = [
  ['controllers', 'Both controllers seen'],
  ['point',       'Point at the membrane: it is named'],
  ['note',        'Pull the trigger on it: a note opens'],
  ['button',      'Press Open the pocket'],
  ['grab',        'Squeeze the grip on a lipid: it comes out in your hand'],
  ['back',        'Let go: it returns to the belt'],
  ['move',        'Walk with the left stick, or turn with the right'],
  ['frames',      '72 fps held for ten seconds, standing close to the membrane'],
];
const TOP = 152, LINE = 55;                                       // px: the first box, and from one to the next
const GOOD = '#58d39b', DIM = '#8fa6b3', INK = '#eef4f7';

export class DeviceCheck extends Panel {
  // pace: { fps, held, near }, read from the frame counter. toggle, height and bring: what the buttons do; isOpen: the pocket now
  constructor({ pace, toggle, height, bring, isOpen }) {
    super({ name: 'device check', width: 0.68, height: 0.56, px: 1088, edge: 0x24323c });
    this.pace = pace; this.next = 0; this.warning = '';
    this.done = new Map(BOXES.map(([key]) => [key, 0]));
    this.buttons = [
      { id: 'open', get label() { return isOpen() ? 'Close the pocket' : 'Open the pocket'; }, x: 48, y: 592, w: 488, h: 100, action: () => { toggle(); if (isOpen()) this.mark('button'); } },
      { id: 'height', label: 'Pocket height', x: 552, y: 592, w: 488, h: 100, action: height },
      { id: 'back', label: 'Bring carazolol back', x: 48, y: 708, w: 992, h: 100, action: bring },
    ];
  }

  get boxes() { return BOXES.map(([key, text]) => ({ key, text, done: !!this.done.get(key) })); }
  get count() { return this.boxes.filter(b => b.done).length; }

  mark(key) {
    if (this.done.get(key)) return;
    this.done.set(key, performance.now()); this.dirty = true;
  }
  warn(text) { if (text !== this.warning) { this.warning = text; this.dirty = true; } }

  refresh(now) {                                                   // the frame rate line changes once a second, the rest when something happens
    if (now >= this.next) { this.next = now + 1000; this.dirty = true; }
    super.refresh(now);
  }

  draw(g, W, H, now) {
    const n = this.count, all = n === BOXES.length, { fps, held, near } = this.pace();
    g.fillStyle = '#101b23'; g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.lineCap = g.lineJoin = 'round';
    if (this.warning) {
      rounded(g, 24, 18, W - 48, 104, 16, '#b7410e');
      g.fillStyle = '#fff'; g.font = `700 32px ${FONT}`;
      this.warning.split('\n').forEach((line, i) => g.fillText(line, 48, 62 + i * 42));
    } else {
      g.fillStyle = '#fff'; g.font = `700 48px ${FONT}`; g.fillText(all ? 'All eight work' : 'Device check', 48, 84);
      g.fillStyle = all ? GOOD : DIM; g.textAlign = 'right'; g.fillText(`${n} of ${BOXES.length}`, W - 48, 84); g.textAlign = 'left';
    }
    let y = TOP;
    for (const { key, text, done } of this.boxes) {
      g.strokeStyle = done ? GOOD : '#56707f'; g.lineWidth = 4;
      g.beginPath(); g.roundRect(50, y - 28, 34, 34, 7); g.stroke();
      if (done) { g.lineWidth = 7; g.beginPath(); g.moveTo(58, y - 12); g.lineTo(65, y - 4); g.lineTo(77, y - 21); g.stroke(); }
      const room = W - (key === 'frames' ? 250 : 156);              // a long line gets smaller letters, not narrower ones
      g.fillStyle = done ? GOOD : INK; g.font = `500 37px ${FONT}`; g.font = `500 ${Math.floor(37 * Math.min(1, room / g.measureText(text).width))}px ${FONT}`; g.fillText(text, 108, y, room);
      if (key === 'frames' && !done) { g.fillStyle = DIM; g.font = `500 37px ${FONT}`; g.textAlign = 'right'; g.fillText(near ? `${Math.min(10, Math.floor(held))} s` : 'closer', W - 48, y); g.textAlign = 'left'; }
      y += LINE;
    }
    for (const b of this.buttons) {
      const down = b.pressed && now - b.pressed < 200, over = this.hovered(b), d = down ? 6 : 0;
      rounded(g, b.x, b.y + d, b.w, b.h, 24, down ? '#8f3d08' : over ? '#e0661a' : '#c2540d', over ? '#ffffff' : null);
      g.fillStyle = '#fff'; g.font = `700 44px ${FONT}`; g.textAlign = 'center'; g.fillText(b.label, b.x + b.w / 2, b.y + d + 65, b.w - 40); g.textAlign = 'left';
    }
    g.fillStyle = DIM; g.font = `500 32px ${FONT}`; g.textAlign = 'right';
    g.fillText(`now ${fps} fps`, W - 48, 856); g.textAlign = 'left';
    g.fillText('A or X: this panel.  B or Y: diagnostics.', 48, 856);
  }
}
