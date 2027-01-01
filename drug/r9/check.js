// The device check: eight things that have to work on the real headset. A box ticks when the program sees the thing
// happen, never because someone says it did. Box 8 counts real frames, and only those in which the receptor changes its shape.
//
// The panel also holds the controls of the run. One lets adrenaline in, and plays the run again when it has ended. One puts
// everything back. They are at the top of the buttons, because they are what this page is for.
import { Panel, FONT, rounded } from '../m1-2/panel.js';

const BOXES = [                                                   // the words before the line break are what to do or to see first
  ['controllers', 'Both controllers seen'],
  ['named',       'Point at adrenaline: it is named'],
  ['note',        'Pull the trigger on it: a note opens'],
  ['binds',       'Press Let adrenaline in:\nit binds and the receptor changes shape'],
  ['signal',      'Follow the cascade to the end:\nrate and force rise'],
  ['blocked',     'Put bisoprolol in the pocket,\nthen let adrenaline in again: nothing moves'],
  ['move',        'Walk with the left stick, or turn with the right'],
  ['frames',      '72 fps held for ten seconds\nwhile the receptor is changing shape'],
];
const TOP = 146, LINE = 53, MORE = 36, SIZE = 37, SMALL = 31;     // px: the first box, from one to the next, a second line, its letters and the smaller ones
const GOOD = '#58d39b', DIM = '#8fa6b3', INK = '#eef4f7';

export class DeviceCheck extends Panel {
  // pace: { fps, held, out }, read from the frame counter. travel, toggle, height: what the buttons do. drugs: the molecules, each
  // with a button of its own that brings it back to its own stand, bring(drug). small: is he at human size now? busy: is a move on? isOpen: the pocket now
  // run: { start, reset, busy } of the run. colour: of adrenaline
  constructor({ pace, travel, toggle, height, drugs, bring, small, busy, isOpen, run, colour }) {
    super({ name: 'device check', width: 0.68, height: 0.795, px: 1088, edge: 0x24323c });
    this.pace = pace; this.next = 0; this.warning = '';
    this.done = new Map(BOXES.map(([key]) => [key, 0]));
    const all = () => true, there = () => !small(), low = this.H;     // the buttons hang from the foot of the panel, under the eight boxes
    this.all = [
      { id: 'run', label: 'Let adrenaline in', dot: colour, x: 48, y: low - 486, w: 680, h: 104, first: true, works: () => there() && !run.busy(), action: run.start },
      { id: 'reset', label: 'Reset', x: 744, y: low - 486, w: 296, h: 104, big: true, works: there, action: run.reset },
      { id: 'travel', get label() { return small() ? 'Go to protein size' : 'Go to human size'; }, x: 48, y: low - 366, w: 992, h: 90, main: small, works: all, action: travel },
      { id: 'open', get label() { return isOpen() ? 'Close the pocket' : 'Open the pocket'; }, x: 48, y: low - 262, w: 488, h: 90, works: there, action: toggle },
      { id: 'height', label: 'Pocket height', x: 552, y: low - 262, w: 488, h: 90, works: there, action: height },
      ...drugs.map((drug, i) => ({ id: `back ${drug.key}`, label: `${drug.name} back`, dot: drug.carbon, x: 48 + 504 * i, y: low - 158, w: 488, h: 90, works: there, action: () => bring(drug) })),
    ];
    this.busy = busy; this.small = small; this.sort();
  }

  // A button that has nothing to act on is grey, and no ray finds it: at human size the molecules are too small, and while a move is on nothing starts another
  sort() { this.buttons = this.all.filter(b => !this.busy() && b.works()); this.over.clear(); this.dirty = true; }

  get boxes() { return BOXES.map(([key, text]) => ({ key, text: text.replace('\n', ' '), lines: text.split('\n'), done: !!this.done.get(key) })); }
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
    const n = this.count, all = n === BOXES.length, { fps, held } = this.pace();
    g.fillStyle = '#101b23'; g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.lineCap = g.lineJoin = 'round';
    if (this.warning) {
      rounded(g, 24, 18, W - 48, 104, 16, '#b7410e');
      g.fillStyle = '#fff'; g.font = `700 32px ${FONT}`;
      this.warning.split('\n').forEach((line, i) => g.fillText(line, 48, 62 + i * 42));
    } else {
      g.fillStyle = '#fff'; g.font = `700 48px ${FONT}`; g.fillText(all ? 'All eight work' : 'Device check', 48, 80);
      g.fillStyle = all ? GOOD : DIM; g.textAlign = 'right'; g.fillText(`${n} of ${BOXES.length}`, W - 48, 80); g.textAlign = 'left';
    }
    let y = TOP;
    for (const { key, lines, done } of this.boxes) {
      g.strokeStyle = done ? GOOD : '#56707f'; g.lineWidth = 4;
      g.beginPath(); g.roundRect(50, y - 28, 34, 34, 7); g.stroke();
      if (done) { g.lineWidth = 7; g.beginPath(); g.moveTo(58, y - 12); g.lineTo(65, y - 4); g.lineTo(77, y - 21); g.stroke(); }
      const room = W - (key === 'frames' ? 250 : 156);
      lines.forEach((line, i) => {                                 // a long line gets smaller letters, not narrower ones
        const size = i ? SMALL : SIZE; if (i) y += MORE;
        g.fillStyle = done ? GOOD : i ? '#c4d6df' : INK; g.font = `500 ${size}px ${FONT}`; g.font = `500 ${Math.floor(size * Math.min(1, room / g.measureText(line).width))}px ${FONT}`; g.fillText(line, 108, y, room);
      });
      if (key === 'frames' && !done && held > 0) { g.fillStyle = DIM; g.font = `500 ${SIZE}px ${FONT}`; g.textAlign = 'right'; g.fillText(`${Math.min(10, Math.floor(held))} s`, W - 48, y); g.textAlign = 'left'; }
      y += LINE;
    }
    const small = this.small();
    for (const b of this.all) {
      const live = this.buttons.includes(b), down = b.pressed && now - b.pressed < 200, over = live && this.hovered(b), d = down ? 5 : 0;
      const warm = b.first ? !small : !!b.main?.(), large = b.first || b.big;      // the orange one is what comes next: at human size that is the move to protein size
      rounded(g, b.x, b.y + d, b.w, b.h, 24, !live && !down ? '#1c2b35' : warm ? (down ? '#8f3d08' : over ? '#e0661a' : '#c2540d') : down ? '#24404e' : over ? '#3f6c80' : '#31566a', over ? '#ffffff' : null);
      const x = b.x + b.w / 2 + (b.dot ? 18 : 0), line = b.y + d + b.h / 2 + (large ? 17 : 15);
      g.fillStyle = live || down ? '#fff' : '#5d7482'; g.font = `700 ${large ? 48 : 42}px ${FONT}`; g.textAlign = 'center'; g.fillText(b.label, x, line, b.w - 40);
      if (b.dot) { const half = g.measureText(b.label).width / 2; g.globalAlpha = live || down ? 1 : 0.35; g.fillStyle = '#' + b.dot.toString(16).padStart(6, '0'); g.beginPath(); g.arc(x - half - 28, line - 14, 13, 0, 2 * Math.PI); g.fill(); g.globalAlpha = 1; }      // the colour of its molecule
      g.textAlign = 'left';
    }
    g.fillStyle = DIM; g.font = `500 32px ${FONT}`; g.textAlign = 'right';
    g.fillText(`now ${fps} fps`, W - 48, H - 26); g.textAlign = 'left';
    g.fillText('A or X: this panel.  B or Y: diagnostics.', 48, H - 26);
  }
}
