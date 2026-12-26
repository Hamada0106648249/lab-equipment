// The one panel: three buttons, and a list that ticks itself as each action really happens.
import { Panel, FONT, rounded } from './panel.js';

const INK = '#14222d', SOFT = '#5a6b76', GOOD = '#16845b', LINE = '#c9d4d9';

export class TestPanel extends Panel {
  constructor({ cubes, call }) {
    super({ name: 'test panel', width: 0.92, height: 0.6, px: 1472 });
    this.warning = '';
    const seen = () => new Set();
    this.tasks = [
      { id: 'controllers', text: 'Both controllers seen', need: 1, done: seen() },
      { id: 'buttons', text: 'Trigger: press the three buttons', need: 3, done: seen() },
      { id: 'pick', text: 'Grip: pick up each cube', need: 3, done: seen() },
      { id: 'throw', text: 'Throw a cube', need: 1, done: seen() },
      { id: 'stretch', text: 'Both grips: stretch a cube', need: 1, done: seen() },
      { id: 'walk', text: 'Left stick: walk', need: 1, done: seen() },
      { id: 'turn', text: 'Right stick, left or right: turn', need: 1, done: seen() },
      { id: 'jump', text: 'Right stick forward, let go: teleport', need: 1, done: seen() },
    ];
    const w = 432, gap = 36, x0 = (this.W - 3 * w - 2 * gap) / 2, colours = ['#d92f33', '#1d8f49', '#2a62cf'];
    this.buttons = cubes.map((cube, i) => ({
      id: cube.name, label: cube.name.split(' ')[0], colour: colours[i],
      x: x0 + i * (w + gap), y: 704, w, h: 156,
      action: () => { call(cube); this.mark('buttons', cube.name); },
    }));
  }

  mark(id, what = id) {
    const t = this.tasks.find(k => k.id === id);
    if (t.done.has(what)) return;
    t.done.add(what); this.dirty = true;
  }
  warn(text) { if (text !== this.warning) { this.warning = text; this.dirty = true; } }
  get finished() { return this.tasks.filter(t => t.done.size >= t.need).length; }

  draw(g, W, H, now) {
    g.fillStyle = '#f7f9fa'; g.fillRect(0, 0, W, H);
    const all = this.finished === this.tasks.length;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    if (this.warning) {
      rounded(g, 40, 34, W - 80, 132, 20, '#b7410e');
      g.fillStyle = '#fff'; g.font = `700 40px ${FONT}`;
      this.warning.split('\n').forEach((line, i) => g.fillText(line, 72, 88 + i * 50));
    } else {
      g.fillStyle = INK; g.font = `700 60px ${FONT}`; g.fillText(all ? 'Everything works' : 'Interaction test', 64, 112);
      g.fillStyle = all ? GOOD : SOFT; g.font = `500 38px ${FONT}`; g.textAlign = 'right';
      g.fillText(`${this.finished} of ${this.tasks.length} done`, W - 64, 112); g.textAlign = 'left';
    }
    this.tasks.forEach((t, i) => {
      const x = i < 4 ? 64 : 776, y = 232 + (i % 4) * 108, ok = t.done.size >= t.need;
      g.beginPath(); g.arc(x + 24, y, 24, 0, 7);
      if (ok) { g.fillStyle = GOOD; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + 13, y + 1); g.lineTo(x + 21, y + 10); g.lineTo(x + 36, y - 9); g.stroke(); }
      else { g.strokeStyle = LINE; g.lineWidth = 6; g.stroke(); }
      g.fillStyle = ok ? SOFT : INK; g.font = `${ok ? 500 : 600} 36px ${FONT}`;
      g.fillText(t.text + (t.need > 1 && !ok ? `  ${t.done.size}/${t.need}` : ''), x + 66, y + 13, i < 4 ? 630 : 612);
    });
    for (const b of this.buttons) {
      const down = b.pressed && now - b.pressed < 200, over = this.hovered(b), d = down ? 6 : 0;
      if (!down) rounded(g, b.x, b.y + 8, b.w, b.h, 26, '#0b1a2430');
      rounded(g, b.x, b.y + d, b.w, b.h, 26, b.colour, over ? '#14222d' : null);
      if (over && !down) rounded(g, b.x, b.y, b.w, b.h, 26, '#ffffff33');
      if (down) rounded(g, b.x, b.y + d, b.w, b.h, 26, '#00000040');
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 54px ${FONT}`;
      g.fillText(b.label + (b.count ? `  ${b.count}` : ''), b.x + b.w / 2, b.y + d + 97); g.textAlign = 'left';
    }
    g.fillStyle = SOFT; g.font = `500 31px ${FONT}`;
    g.fillText('A button calls its cube back.     A or X: this panel.     B or Y: diagnostics.', 64, H - 36);
  }
}
