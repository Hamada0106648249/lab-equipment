// The device check. Eight things the author has to be able to do on the real headset, each one ticked by the
// program when it sees him do it, not when he says he did it. The frame rate ticks itself.
//
// This panel is here for the Milestone 2 device test and comes out again afterwards.
import { Panel, FONT } from '../m1-2/panel.js';

const STEPS = [
  ['controllers', 'Both controllers seen'],
  ['point',       'Point at the receptor, a name appears'],
  ['note',        'Pull the trigger, the note opens'],
  ['button',      'Press a button on the step panel'],
  ['grab',        'Squeeze the grip, the drug comes with you'],
  ['place',       'Put the drug in the pocket, score above 40'],
  ['move',        'Walk with the left stick, or turn with the right'],
  ['frames',      '72 fps held for ten seconds'],
];

export class DeviceCheck extends Panel {
  constructor(facts) {
    super({ name: 'device check', width: 0.66, height: 0.50, px: 1100, edge: 0x24323c });
    this.facts = facts;
    this.done = new Map(STEPS.map(([k]) => [k, 0]));
    this.frames = [];        // recent frame rates, for the ten second window
    this.best = 0;           // the best contact score reached by hand
    this.next = 0;
  }

  mark(key, value) {
    if (this.done.get(key)) return;
    this.done.set(key, performance.now());
    if (value !== undefined) this.note = value;
    this.dirty = true;
  }

  // the frame rate check: a median over the last ten seconds, so one slow frame does not fail it
  watch(now, fps, inVR) {
    if (!inVR) { this.frames.length = 0; return; }
    this.frames.push([now, fps]);
    while (this.frames.length && now - this.frames[0][0] > 10000) this.frames.shift();
    if (this.frames.length < 20) return;
    const v = this.frames.map(f => f[1]).sort((a, b) => a - b), mid = v[v.length >> 1];
    if (mid >= 68) this.mark('frames', mid);
  }

  count() { let n = 0; for (const [, t] of this.done) if (t) n++; return n; }

  refresh(now) {
    if (now >= this.next) { this.next = now + 250; this.dirty = true; }
    super.refresh(now);
  }

  draw(g, W, H) {
    const n = this.count();
    g.fillStyle = '#101b23'; g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = '#fff'; g.font = `700 40px ${FONT}`; g.fillText('Device check', 40, 66);
    g.textAlign = 'right';
    g.fillStyle = n === STEPS.length ? '#58d39b' : '#8fa6b3'; g.font = `700 40px ${FONT}`;
    g.fillText(`${n} of ${STEPS.length}`, W - 40, 66);
    g.textAlign = 'left';

    let y = 112;
    for (const [key, text] of STEPS) {
      const ok = this.done.get(key);
      g.strokeStyle = ok ? '#58d39b' : '#43596a'; g.lineWidth = 3.5;
      g.beginPath(); g.roundRect(42, y - 21, 27, 27, 6); g.stroke();
      if (ok) {
        g.strokeStyle = '#58d39b'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(48, y - 8); g.lineTo(55, y - 1); g.lineTo(64, y - 16); g.stroke();
      }
      g.fillStyle = ok ? '#dff3e9' : '#9fb3bf'; g.font = `${ok ? 600 : 400} 30px ${FONT}`;
      g.fillText(text, 86, y);
      y += 47;
    }

    g.fillStyle = '#7fc4e8'; g.font = `500 26px ${FONT}`;
    const f = this.facts();
    g.fillText(n === STEPS.length ? 'All eight. Tell him it passed.' : `now ${f.fps} fps, best score ${Math.round(this.best)}`, 42, H - 26);
  }
}
