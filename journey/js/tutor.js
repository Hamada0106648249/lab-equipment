// Tutor mode. A window explains every step before it is done: what we do, why we do it, with a moving picture and a voice.
// Then the window moves into the small guide, which shows and speaks every single action together with its reason.
import * as T from '../lib/three.min.js';
import { Panel, C, font, rr, wrapText, lines, badge, tick, toFront } from './gfx.js';
import { STEPS, PHASES } from './content.js';
import { TUTOR } from './tutor_text.js';
import { lang, tr } from './i18n.js';
import { Art, rounded } from './art.js';
import { CANCEL } from './lab.js';
const W = 1240, H = 940, PIC = [40, 198, 560, 430], SMALL = [34, 182, 430, 330], a1 = new T.Vector3(), a2 = new T.Vector3(), b1 = new T.Quaternion(), b2 = new T.Quaternion();
const fit = (x, t, X, Y, w, fs, wt, min = 24) => { do font(x, fs, wt); while (x.measureText(t).width > w && --fs > min); x.fillText(t, X, Y, w); };
const block = (x, parts, w, h, fs, min) => { for (; fs > min; fs--) { font(x, fs, 520); if (parts.reduce((a, t) => a + lines(x, t, w), 0) * fs * 1.34 <= h) break; } font(x, fs, 520); return fs; };     // largest letters with which everything fits

// actions whose second sentence is a hint, not a reason
const TIP = new Set('plan_2 stock_1 stock_2 dmso_1 dmso_2 a280_2 a280_3 spin_0 wash_0 cell_0 cell_1 cell_2 insert_1 insert_2 insert_3 params_2 start_0 start_1 run_0 run_1 control_0 fit_0 interpret_0 interpret_1 cleanup_2'.split(' '));

export class Tutor extends Panel {
  constructor(app) {
    super(W / 1000, H / 1000, W); this.app = app; app.tutor = this; this.lab = app.lab; this.mesh.geometry.dispose(); this.mesh.geometry = rounded(W / 1000, H / 1000, .03); this.mesh.visible = false; this.mesh.renderOrder = 50; app.scene.add(this.mesh); app.input.panels.push(this);
    this.art = new Art(app); app.scene.add(this.art.mesh); this.page = null; this.part = 0; this.ready = false; this.flat = null; this.timers = []; this.box = null; this.paint = this.main; this.away = 0;
  }
  get text() { return TUTOR[lang.code]; }
  words() { const P = this.page, X = this.text; return P.kind === 'intro' ? [X.intro[P.i].x] : P.kind === 'end' ? [X.more.end[1]] : [X.steps[P.id].what, X.steps[P.id].why]; }
  clip(k) { const P = this.page; return P.kind === 'intro' ? 'i_' + P.i : P.kind === 'end' ? 'm_end' : (k ? 'y_' : 'w_') + P.id; }

  // ---- called by the experiment
  async intro() { for (let i = 0; i < 3; i++) { this.open({ kind: 'intro', i }); if (await this.choice() === 'skip') break; } this.close(); }
  async explain(id) { this.cur = this.after = this.extra = null; this.over = false; this.open({ kind: 'step', id }); await this.choice(); this.close(true); }
  choice() { return this.lab.any(['tutor', 'skip']); }
  again() { const s = STEPS[this.lab.k]; if (!s) return; this.after = null; this.open({ kind: 'step', id: s.id, again: true }); }
  end() { this.open({ kind: 'end' }); }
  go(st) { this.extra = null; this.app.audio.say('m_go_' + st); }
  // an action begins: text and picture change at once; the voice lets a short rest of the running sentence finish
  act(i, silent = false, force = false) { const s = STEPS[this.lab.k], A = this.text.steps[s?.id]?.act; if (!A || !A[i]) return; const key = `a_${s.id}_${i}`; this.extra = null; this.over = false; if (key === this.cur && !force) { this.lab.guide.draw(); return; } this.cur = key; this.idx = i; if (!this.page) this.art.show(s.id, 'act', i); this.lab.guide.draw(); if (!silent || force) this.voice(key); }
  voice(key) { const A = this.app.audio; if (this.page) return; if (A.talking && A.rest < 3.4) this.after = key; else { this.after = null; A.say(key); } }
  // a remark that belongs to no action: the course of the titration, reading the result
  async more(id, wait = false) { this.extra = id; if (!this.page) this.art.show('more', id); this.lab.guide.draw(); if (!wait) { this.voice('m_' + id); return; } this.after = null; await this.hear('m_' + id, this.text.more[id].join(' ')); }
  // closing words of a step
  async finish(id) { const L = this.lab, tk = L.tk; if (this.page) this.close(); this.after = this.extra = null; this.over = true; L.guide.draw(); const A = this.app.audio, my = this.hr = {}, r = A.rest; if (!r || r > 5 || await this.pause(r + .3, my)) await this.hear('d_' + id, this.text.steps[id].done); if (tk !== L.tk) throw CANCEL; }        // the running sentence may end first
  quiet() { this.after = null; }

  // ---- voice, or the time needed for reading when the voice is off
  pause(s, my) { return new Promise(res => this.timers.push({ s, my, res })); }
  async hear(id, text) {
    const A = this.app.audio, my = this.hr = {}; if (A.ctx && A.voiceOn) { const t0 = A.ctx.currentTime, all = await A.say(id); if (this.hr !== my || !all) return false; if (A.ctx.currentTime - t0 > .4) return true; } return this.pause(1.5 + text.split(' ').length * .3, my);
  }
  hush() { this.hr = null; this.after = null; this.app.audio.hush(); }
  async read(k = 0, only = false) {
    const P = this.page, my = this.rd = {}, X = this.words(), alive = () => this.rd === my && this.page === P; this.ready = false;
    for (; k < X.length; k++) { this.part = k; this.show(); this.draw(); const all = await this.hear(this.clip(k), X[k]); if (!alive()) return; if (!all || only) break; if (k + 1 < X.length) { await this.pause(.4, this.hr); if (!alive()) return; } } this.ready = true; this.draw();
  }
  show() { const P = this.page; P.kind === 'intro' ? this.art.show('more', 'intro_' + P.i) : P.kind === 'end' ? this.art.show('more', 'end') : this.art.show(P.id, this.part ? 'why' : 'acts'); this.art.now = 0; }

  // ---- window
  open(P) { const c = this.app.clinic; if (c?.open) { c.open = false; c.draw(); } this.hush(); this.page = P; this.part = 0; this.shut = null; this.live = true; this.seen = false; this.read(0); }
  close(fly = false) { if (!this.page) return; this.page = null; this.rd = null; this.hush(); this.live = false; this.shut = fly && this.mesh.visible ? { t: 0, p: this.mesh.position.clone(), q: this.mesh.quaternion.clone(), s: this.mesh.scale.x } : null; if (!this.shut) this.mesh.visible = false; if (!this.app.menu.mesh.visible && this.lab.k < STEPS.length) this.lab.guide.put(this.app.at || this.lab.station); }
  relabel() { this.draw(); this.lab.guide.draw(); this.art.redo(); }
  dress(m, on, order) { m.material.depthTest = m.material.depthWrite = !on; m.material.transparent = on || m === this.art.mesh; m.renderOrder = order; m.material.needsUpdate = true; }
  update(dt) {
    const A = this.app, xr = A.renderer.xr.isPresenting, menu = A.menu.mesh.visible, G = this.lab.guide, on = !!this.page && !menu, m = this.mesh; if (this.flat !== !xr) { this.flat = !xr; this.dress(m, !xr, 50); this.dress(this.art.mesh, !xr, 52); if (xr) this.seen = false; }
    for (const t of this.timers.slice()) if (t.my !== this.hr || (t.s -= dt) <= 0) { this.timers.splice(this.timers.indexOf(t), 1); t.res(t.my === this.hr); }
    if (this.page && menu && m.visible) { this.held = this.part; this.rd = null; this.hush(); m.visible = false; }
    if (on) {
      if (!m.visible || !this.seen) { if (xr) toFront(m, A, .62); if (this.held != null && !m.visible) this.read(this.held); this.held = null; m.visible = true; this.seen = true; this.away = 0; } G.mesh.visible = false;
      if (!xr) this.stick(); else { a1.copy(m.position).sub(A.input.head); const d = a1.length(); a1.setY(0).normalize(); a2.set(0, 0, -1).applyQuaternion(A.input.headQ).setY(0).normalize(); this.away = a1.dot(a2) < .5 || d > 1.7 || d < .25 ? this.away + dt : 0; if (this.away > 1.1) { this.away = 0; toFront(m, A, .62); } }      // it follows when the student turns or walks away
    } else if (this.shut) { const q = this.shut, g = G.mesh; q.t += dt / .34; const k = Math.min(1, q.t), e = k * k * (3 - 2 * k); if (!xr) G.corner(A.camera); m.position.lerpVectors(q.p, g.position, e); m.quaternion.slerpQuaternions(q.q, g.quaternion, e); m.scale.setScalar(q.s + (g.scale.x * .47 / (W / 1000) - q.s) * e); if (k >= 1) { this.shut = null; m.visible = false; } }
    if (this.after && !this.page && !A.audio.talking) { const k = this.after; this.after = null; A.audio.say(k); }
    // the picture belongs to the window or to the guide
    const small = !on && !this.shut && G.mesh.visible && this.lab.mode === 'tutor' && this.box; const host = m.visible ? m : small ? G.mesh : null, pic = this.art.mesh; pic.visible = !!host; if (host) { const [X, Y, w] = small ? this.box : PIC, big = !small, S = big ? .001 : .47 / 940, full = big ? W : 940, tall = big ? H : 840, h = w * 430 / 560, XX = lang.rtl ? full - X - w : X; if (pic.parent !== host) host.add(pic); pic.position.set((XX + w / 2 - full / 2) * S, (tall / 2 - Y - h / 2) * S, .003); pic.quaternion.identity(); pic.scale.setScalar(w * S / .56); }
    const n = this.art.now; this.art.tick(dt); if (on && n !== this.art.now && this.page.kind === 'step' && !this.part) this.draw();
  }
  // on an ordinary screen the window stays in the middle of the picture
  stick() { const c = this.app.camera, d = .5, h = 2 * d * Math.tan(c.fov * Math.PI / 360), w = h * c.aspect, k = Math.min(.93 * h / (H / 1000), .95 * w / (W / 1000)); this.mesh.scale.setScalar(k); this.mesh.position.set(0, 0, -d).applyMatrix4(c.matrixWorld); this.mesh.quaternion.copy(this.app.input.headQ); }

  main(x, w, h) {
    const P = this.page; if (!P) return; const A = this.app, step = P.kind === 'step', k = step ? STEPS.findIndex(s => s.id === P.id) : -1, s = STEPS[k], X = this.text, i = P.i, talk = A.audio.voiceOn; x.fillStyle = C.paper; x.fillRect(0, 0, w, h); x.fillStyle = C.ink; x.fillRect(0, 0, w, 98); badge(x, 62, 49, 37); x.fillStyle = '#fff'; font(x, 34, 760); x.fillText(tr('Tutor'), 114, 61); const n0 = 114 + x.measureText(tr('Tutor')).width + 26; x.fillStyle = '#bcd6dc'; font(x, 27, 560); x.fillText(step ? tr('Step {0} of {1}', k + 1, STEPS.length) + '   ' + PHASES[s.phase] : P.kind === 'intro' ? tr('Introduction {0} of {1}', i + 1, 3) : '', n0, 60, 620);
    this.button('lang', lang.rtl ? 'English' : 'العربية', w - 372, 18, 176, 62, () => A.setLang(lang.rtl ? 'en' : 'ar'), { kind: 'dark', size: 27 }); this.button('menu', tr('Menu'), w - 180, 18, 144, 62, () => A.menu.toggle(true), { kind: 'dark', size: 27 }); if (step) { x.fillStyle = '#d5e2e5'; x.fillRect(0, 98, w, 8); x.fillStyle = '#ff8b3d'; x.fillRect(0, 98, w * (k + 1) / STEPS.length, 8); }
    x.fillStyle = C.text; fit(x, step ? s.title : P.kind === 'end' ? X.more.end[0] : X.intro[i].t, 40, 168, w - 80, 44, 770, 30); const T1 = this.words(), Y0 = PIC[1], B = h - 104, X2 = 632, W2 = w - X2 - 40;
    if (step) {
      const D = X.steps[P.id], room = B - 22 - Y0, fs = block(x, T1, W2 - 52, room - 14 - 2 * 78, 31, 22), LH = fs * 1.34, hs = T1.map(t => lines(x, t, W2 - 52) * LH + 78), gap = Math.min(24, Math.max(14, room - hs[0] - hs[1])); let Y = Y0;
      [['What we do', C.teal, C.tealL], ['Why we do it', C.orange, C.orangeL]].forEach(([t, c, bg], j) => { const now = this.part === j && !this.ready, id = 'part' + j, hot = this.hot === id; rr(x, X2, Y, W2, hs[j], 18, bg, now ? c : hot ? '#9fb4bc' : null, now ? 5 : 3); x.fillStyle = c; font(x, 30, 780); x.fillText(tr(t), X2 + 26, Y + 44); this.speaker(x, X2 + W2 - 46, Y + 34, c, now); x.fillStyle = C.text; font(x, fs, 520); wrapText(x, T1[j], X2 + 26, Y + 55 + fs, W2 - 52, LH); this.btn.push({ id, X: x.flip ? x.flip - X2 - W2 : X2, Y, W: W2, H: hs[j], on: () => { A.audio.voiceOn = true; this.read(j, true); } }); Y += hs[j] + gap; });
      const L = s.tasks, y0 = Y0 + PIC[3] + 20, rh = Math.min(42, (B - 14 - y0) / L.length), f2 = Math.min(26, rh * .66); L.forEach((t, j) => { const y = y0 + j * rh, on = !this.part && this.art.now === j; x.beginPath(); x.arc(60, y + rh / 2, rh * .38, 0, 7); x.fillStyle = on ? C.orange : '#d5e0e4'; x.fill(); x.textAlign = 'center'; font(x, f2 * .86, 760); x.fillStyle = on ? '#fff' : C.text; x.fillText(String(j + 1), 60, y + rh / 2 + f2 * .31); x.textAlign = 'left'; x.fillStyle = on ? C.text : C.soft; fit(x, t, 92, y + rh / 2 + f2 * .34, 508, f2, on ? 700 : 560, 17); });
    } else { const fs = block(x, T1, W2, B - 60 - Y0, 36, 25); x.fillStyle = C.text; wrapText(x, T1[0], X2, Y0 + fs, W2, fs * 1.38); if (P.kind === 'intro') for (let j = 0; j < 3; j++) { x.beginPath(); x.arc(PIC[0] + PIC[2] / 2 + (j - 1) * 34, Y0 + PIC[3] + 44, 9, 0, 7); x.fillStyle = j === i ? C.orange : '#c9d6da'; x.fill(); } }
    const main = (id, t, on, bw = 430) => { const bx = w - 40 - bw; if (this.ready) rr(x, bx - 7, B - 7, bw + 14, 98, 18, null, '#ffb27a', 6); this.button(id, t, bx, B, bw, 84, on, { kind: 'main', size: 36 }); }, L = this.lab, voice = (X0, bw) => { const on = talk && !this.ready && A.audio.ctx; this.button('voice', tr(on ? 'Pause the voice' : 'Listen again'), X0, B, bw, 84, () => { if (on) { this.rd = null; this.hush(); this.ready = true; } else { A.audio.voiceOn = true; this.read(0); } }, { size: 29 }); };
    if (step) { voice(40, 300); main('start', tr(P.again ? 'Back to the step' : 'Start this step'), () => { if (P.again) { this.close(true); if (this.over) return; const c = this.cur; this.cur = null; if (c && c.startsWith('a_' + P.id)) this.act(+c.split('_').pop()); else this.lab.guide.draw(); } else L.emit('tutor'); }); }
    else if (P.kind === 'intro') { voice(40, 270); this.button('skip', tr('Skip the introduction'), 326, B, 330, 84, () => L.emit('skip'), { size: 29 }); main('next', tr(i < 2 ? 'Next' : 'Let us begin'), () => L.emit('tutor'), 400); }
    else { voice(40, 270); this.button('cl', tr('Troubleshooting clinic'), 326, B, 400, 84, () => { this.close(); A.toClinic(); }, { size: 29 }); main('pr', tr('Practice mode'), () => { this.close(); A.begin('practice'); }, 400); }
  }
  speaker(x, X, Y, c, on) { x.fillStyle = c; x.globalAlpha = on ? 1 : .45; x.beginPath(); x.moveTo(X - 13, Y - 6); x.lineTo(X - 5, Y - 6); x.lineTo(X + 4, Y - 14); x.lineTo(X + 4, Y + 14); x.lineTo(X - 5, Y + 6); x.lineTo(X - 13, Y + 6); x.closePath(); x.fill(); if (on) { x.strokeStyle = c; x.lineWidth = 3.5; for (const r of [9, 16]) { x.beginPath(); x.arc(X + 5, Y, r, -.8, .8); x.stroke(); } } x.globalAlpha = 1; }

  // the small guide during the work; returns false when it should show its usual page
  small(x, w, h, G) {
    const L = this.lab, s = STEPS[L.k], D = this.text.steps[s?.id]; this.box = null; if (!D || L.goal) return false; const A = this.app, e = this.extra && this.text.more[this.extra], n = D.act.length, i = Math.min(L.task, n - 1), done = this.over; x.fillStyle = C.text; fit(x, s.title, 34, 150, w - 68, 38, 750, 26); this.box = SMALL; const X = 486, W2 = w - X - 34, Y0 = SMALL[1];
    const nx = STEPS[L.k + 1], [head, body] = done ? [nx ? tr('Next: {0}', nx.title) : null, D.done] : e || D.act[i], chip = done ? tr('Done') : e ? null : tr('Action {0} of {1}', i + 1, n); let Y = Y0 + 4; if (chip) { font(x, 26, 740); const cw = x.measureText(chip).width + (done ? 74 : 40); rr(x, X, Y, cw, 46, 23, done ? C.green : C.orange); x.fillStyle = '#fff'; x.fillText(chip, X + 20, Y + 32); if (done) tick(x, X + cw - 30, Y + 23, '#fff', .9); Y += 62; }
    if (head) { let fs = done ? 33 : 37; for (; fs > 25; fs--) { font(x, fs, 760); if (lines(x, head, W2) * fs * 1.24 < Y0 + SMALL[3] - Y) break; } x.fillStyle = C.text; wrapText(x, head, X, Y + fs, W2, fs * 1.24); }
    const B = h - 100, YB = Y0 + SMALL[3] + 18, HB = B - 18 - YB, note = !done && L.toast; const t = note ? L.note : body, col = note ? C.orange : done ? C.green : C.teal, lab = note || done || e ? null : tr(TIP.has(s.id + '_' + i) ? 'Good to know' : 'Why'); rr(x, 34, YB, w - 68, HB, 18, note ? '#fff1e4' : done ? C.greenL : C.tealL, note ? C.orange : null, 3); let y = YB + 16; if (lab) { font(x, 27, 780); x.fillStyle = col; x.fillText(lab, 60, YB + 42); y = YB + 50; } let fs = 34; for (; fs > 22; fs--) { font(x, fs, 520); if (lines(x, t, w - 124) * fs * 1.28 < YB + HB - 12 - y) break; } x.fillStyle = C.text; wrapText(x, t, 60, y + fs, w - 124, fs * 1.28);
    if (done) G.button('nextstep', tr(nx ? 'Next step' : 'Finish'), 34, B, 330, 76, () => this.hush(), { size: 30, kind: 'main' }); else { G.button('again', tr('Explain again'), 34, B, 300, 76, () => this.again(), { size: 28, kind: 'teal' }); G.button('rep', tr('Repeat voice'), 350, B, 250, 76, () => { A.audio.voiceOn = true; A.audio.say(this.extra ? 'm_' + this.extra : this.cur); }, { size: 28 }); } G.button('menu', tr('Menu'), w - 206, B, 172, 76, () => A.menu.toggle(true), { size: 28 }); return true;
  }
}
