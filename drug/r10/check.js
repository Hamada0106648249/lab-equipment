// The device check of this page. The panel is the one of ../r7/check.js, used as it is: how it is drawn, how a box ticks, how its
// buttons are found. Three things are this page's own, as in ../r8/check.js: the eight boxes, the two buttons, and the rule of the
// page at its foot. A box ticks when the program sees the thing happen, never because someone says it did.
import { DeviceCheck as Panel7 } from '../r7/check.js';
import { FONT } from '../m1-2/panel.js';
import { RULE } from './notes.js';

const BOXES = [                                                   // the words before the line break are what to do first
  ['controllers', 'Both controllers seen'],
  ['wall',        'Point at the wall: it is named'],
  ['note',        'Pull the trigger on it: a note opens'],
  ['down',        'Go down to the wall:\nthe wrist bar changes and one line of narration appears'],
  ['grab',        'Squeeze the grip on a molecule in the fluid'],
  ['cross',       'Push it into the wall:\nit crosses and comes out on the blood side'],
  ['move',        'Walk with the left stick, or turn with the right'],
  ['frames',      '72 fps held for ten seconds at the wall,\nwith molecules crossing'],
];
const WAITS = 'Go down to the wall:\nnow turn your left wrist up and read the bar';     // box 4 after the move, as long as he has not looked at his wrist

export class DeviceCheck extends Panel7 {
  // pace: { fps, held, board }, board: do the seconds of box 8 count now? travel, real: what the buttons do. small: is he at human size now? busy: is a move on?
  constructor({ pace, travel, real, small, busy }) {
    super({ pace, travel, toggle() {}, height() {}, drugs: [], bring() {}, small, busy, isOpen: () => false });
    this.done = new Map(BOXES.map(([key]) => [key, 0])); this.waits = false;
    const low = this.H;
    this.all = [
      { id: 'travel', get label() { return small() ? 'Go down to the wall' : 'Go back to human size'; }, x: 48, y: low - 384, w: 992, h: 104, first: true, works: () => true, action: travel },
      { id: 'real', label: 'What is real here', x: 48, y: low - 264, w: 992, h: 88, works: () => true, action: real },
    ];
    this.sort();
  }
  get boxes() { return BOXES.map(([key, text]) => ({ key, text: text.replace('\n', ' '), lines: (key === 'down' && this.waits ? WAITS : text).split('\n'), done: !!this.done.get(key) })); }
  wait(on) { if (on !== this.waits) { this.waits = on; this.dirty = true; } }

  draw(g, W, H, now) {
    super.draw(g, W, H, now);
    g.fillStyle = '#c4d6df'; g.font = `500 31px ${FONT}`; g.textAlign = 'left';
    g.fillText(`${RULE[0]} ${RULE[1]}`, 48, H - 124, W - 96); g.fillText(RULE[2], 48, H - 82, W - 96);
  }
}
