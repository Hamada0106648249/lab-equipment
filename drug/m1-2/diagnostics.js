// What the machine thinks is happening, in words that can be read out. Shown at the start, so that it can be
// read even if no button works.
import { Panel, FONT } from './panel.js';
import { INTERACTIVE } from './interactive.js';
import { buttonName } from './input.js';

const n2 = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2);
const REDRAW = 200;

export class Diagnostics extends Panel {
  constructor(facts) {
    super({ name: 'diagnostics', width: 0.84, height: 0.84, px: 1200, edge: 0x24323c });
    this.facts = facts; this.next = 0;
  }

  // rows of [label, value, tone]; the page outside VR and the tests read the same rows
  rows() {
    const f = this.facts(), s = f.session, out = [];
    out.push(['session', s ? `${s.visibilityState}, ${f.space}` : 'not in VR', s?.visibilityState === 'visible' ? '' : 'warn']);
    out.push(['frame rate', `${f.fps} fps${s?.frameRate ? ` of ${Math.round(s.frameRate)} Hz` : ''}, longest ${f.longest} ms, script ${f.script} ms`]);
    out.push(['head height', f.height ? `${f.height.toFixed(2)} m${f.raised > 0.01 ? `, seated: raised by ${f.raised.toFixed(2)} m` : ''}` : 'unknown']);
    out.push(['place', `${f.module}, ${f.station}, step ${f.step}`]);
    out.push(['INTERACTIVE', `${INTERACTIVE.length} objects`]);
    for (const side of ['left', 'right']) {
      const slot = f.input.slots.find(k => k.source && k.side === side);
      out.push(['', side.toUpperCase(), 'head']);
      if (!slot) { out.push(['connected', 'no', 'warn']); continue; }
      const pad = slot.source.gamepad, down = [];
      pad?.buttons.forEach((b, i) => { if (b?.pressed) down.push(buttonName(side, i)); });
      out.push(['connected', `yes, ${slot.source.targetRayMode}${slot.controller.visible ? '' : ', not tracked'}`, slot.controller.visible ? 'good' : 'warn']);
      out.push(['type', slot.isHand ? 'bare hand' : (slot.source.profiles?.[0] || 'unknown') + (slot.model.children.length ? '' : ', model not loaded')]);
      out.push(['stick', `x ${n2(slot.stick.x)}   y ${n2(slot.stick.y)}`]);
      out.push(['buttons down', down.join(' ') || 'none', down.length ? 'live' : '']);
      out.push(['ray hits', slot.holding ? `holding ${slot.holding.name}` : slot.hit ? `${slot.hit.spec.name}, ${slot.hit.distance.toFixed(2)} m` : 'nothing', slot.hit || slot.holding ? 'live' : '']);
    }
    out.push(['', 'BROWSER', 'head']);
    const polled = f.input.slots.some(k => k.trigger.from === 'gamepad' || k.squeeze.from === 'gamepad');
    out.push(['controllers', `${f.input.listed.length} listed, ${f.input.repairs} repaired, presses from ${polled ? 'gamepad' : 'events'}`, f.input.listed.length ? '' : 'warn']);
    const e = window.ERRORS;
    out.push(['errors', e.total ? `${e.total}, last ${e.list.length}:` : 'none', e.total ? 'bad' : 'good']);
    for (const x of e.list) out.push(['', `${x.msg}${x.n > 1 ? ` (${x.n} times)` : ''}${x.src ? '  at ' + x.src : ''}`, 'bad']);
    return out;
  }

  refresh(now) {
    if (now >= this.next) { this.next = now + REDRAW; this.dirty = true; }
    super.refresh(now);
  }

  draw(g, W, H) {
    g.fillStyle = '#101b23'; g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = '#fff'; g.font = `700 44px ${FONT}`; g.fillText('Diagnostics', 44, 72);
    g.fillStyle = '#8fa6b3'; g.font = `500 32px ${FONT}`; g.textAlign = 'right'; g.fillText('build ' + this.facts().build, W - 44, 70); g.textAlign = 'left';
    const tones = { good: '#58d39b', warn: '#ffb454', bad: '#ff8d7a', live: '#ffc07a' };
    let y = 132;
    for (const [label, value, tone] of this.rows()) {
      if (y > H - 14) break;
      if (tone === 'head') { y += 14; g.fillStyle = '#7fc4e8'; g.font = `700 31px ${FONT}`; g.fillText(value, 44, y); y += 42; continue; }
      g.font = `500 31px ${FONT}`;
      if (label) { g.fillStyle = '#8fa6b3'; g.fillText(label, 44, y); }
      g.fillStyle = tones[tone] || '#eef4f7';
      for (const line of wrap(g, value, label ? W - 330 : W - 88).slice(0, 2)) { g.fillText(line, label ? 290 : 44, y); y += 42; }
    }
  }
}

function wrap(g, text, width) {
  const out = []; let line = '';
  for (const word of String(text).split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (line && g.measureText(t).width > width) { out.push(line); line = word; } else line = t;
  }
  return [...out, line];
}
