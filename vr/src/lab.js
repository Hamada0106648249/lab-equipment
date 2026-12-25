// The experiment: movable tools, the step engine and every step of the procedure.
import * as T from '../lib/three.min.js';
import { mat, mesh, geo, Panel, Tag, C, font, rr, wrapText, U } from './gfx.js';
import * as ITC from './itc.js';
import { STEPS, LINES, EFFECTS } from './content.js';
const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0), v1 = V(), v2 = V(), q1 = new T.Quaternion(), QX = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2), PI = Math.PI;
export const CANCEL = { cancel: true };
const SHORT = { welcome: 'Welcome. Today you will measure how tightly a sulfonamide inhibitor binds to its enzyme, carbonic anhydrase II.' };     // the spoken line is longer than the guide
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, S = 1.35;

export const STATIONS = {              // where to stand (x, z, direction), view angle on a flat screen, and place and size of the guide
  entrance: { x: 3.05, z: 3.1, yaw: .86, pitch: -.1, name: 'Entrance', guide: [2.28, 1.36, 2.72, 1.1] }, safety: { x: 1.8, z: 3.02, yaw: PI, pitch: -.14, name: 'Safety', guide: [1.27, 1.42, 3.66, 1.1] },
  prep: { x: -2.86, z: .42, yaw: PI / 2, pitch: -.34, name: 'Sample preparation', guide: [-3.72, 1.73, .36, 1.12] }, itc: { x: -.42, z: -1.3, yaw: 0, pitch: -.3, name: 'Calorimeter', guide: [-1.02, 1.67, -1.98, 1.15] },
  screen: { x: .4, z: -1.28, yaw: -.12, pitch: -.24, name: 'Control computer', guide: [1.14, 1.56, -1.95, 1.12] }, clinic: { x: 2.62, z: 2.15, yaw: -PI / 2, pitch: -.03, name: 'Troubleshooting clinic' }
};

class Tool {
  constructor(lab, name, o = {}) { Object.assign(this, { lab, name, o, hand: null, k: 0, parts: {} }); this.g = new T.Group(); this.g.name = name; lab.app.scene.add(this.g); this.home = { p: V(), q: new T.Quaternion() }; this.busy = false; }
  add(key, node, tint) { const n = this.lab.world.node(node, tint); this.parts[key] = n; this.g.add(n); return n; }
  set(p, ry = 0, rx = 0) { this.drop(); this.g.position.copy(p); this.g.quaternion.setFromEuler(new T.Euler(rx, ry, 0, 'YXZ')); this.g.visible = true; return this; }
  homeAt(p, ry = 0, rx = 0) { this.home.p.copy(p); this.home.q.setFromEuler(new T.Euler(rx, ry, 0, 'YXZ')); return this; }
  goHome() { this.drop(); this.g.position.copy(this.home.p); this.g.quaternion.copy(this.home.q); this.g.visible = true; }
  drop() { if (this.hand) { this.hand.held = null; this.hand = null; } }
  take(h) { if (h.held && h.held !== this) this.lab.back(h.held); this.hand = h; h.held = this; this.k = 0; this.busy = false; }
  point(y) { return v1.set(0, y, 0).applyQuaternion(this.g.quaternion).add(this.g.position); }
  tipWorld(out) { return out.set(0, this.o.tip || 0, 0).applyQuaternion(this.g.quaternion).add(this.g.position); }
  update(dt) {
    if (!this.hand || this.busy) return; const a = this.o.pinch ? this.hand.pinch : this.hand.palm; this.k = Math.min(1, this.k + dt * 3.2); q1.copy(a.quaternion).multiply(QX); const f = 1 - Math.exp(-dt * (7 + this.k * this.k * 60)); this.g.quaternion.slerp(q1, f); v1.set(0, -(this.o.hold || 0), 0).applyQuaternion(this.g.quaternion).add(a.position); this.g.position.lerp(v1, f);
  }
}
// flexible cable or hose between two moving points
class Hose {
  constructor(scene, r, color, sag = .16) { this.N = 22; this.R = 7; const n = (this.N + 1) * (this.R + 1), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); const ix = []; for (let i = 0; i < this.N; i++) for (let j = 0; j < this.R; j++) { const a = i * (this.R + 1) + j, b = a + this.R + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } g.setIndex(ix); this.m = mesh(g, mat({ color, vcol: false, rough: .35 }), null, scene); this.m.frustumCulled = false; this.r = r; this.sag = sag; this.last = ''; }
  set(a, b, ua, ub) {
    const key = a.toArray().concat(b.toArray()).map(v => v.toFixed(3)).join(); if (key === this.last) return; this.last = key; const L = a.distanceTo(b), c1 = a.clone().addScaledVector(ua, this.sag + L * .25), c2 = b.clone().addScaledVector(ub, this.sag + L * .25), cv = new T.CubicBezierCurve3(a, c1, c2, b), F = cv.computeFrenetFrames(this.N, false), P = this.m.geometry.attributes.position, Q = this.m.geometry.attributes.normal, p = V(); let k = 0;
    for (let i = 0; i <= this.N; i++) { cv.getPoint(i / this.N, p); for (let j = 0; j <= this.R; j++) { const t = j / this.R * 2 * PI, cx = Math.cos(t), sy = Math.sin(t), n = F.normals[i], b2 = F.binormals[i], nx = n.x * cx + b2.x * sy, ny = n.y * cx + b2.y * sy, nz = n.z * cx + b2.z * sy; P.setXYZ(k, p.x + nx * this.r, p.y + ny * this.r, p.z + nz * this.r); Q.setXYZ(k++, nx, ny, nz); } } P.needsUpdate = Q.needsUpdate = true;
  }
}

export class Lab {
  constructor(app) { this.app = app; app.lab = this; this.world = app.world; this.waits = []; this.tk = 0; this.active = []; this.mode = 'guided'; this.k = -1; this.task = 0; this.flags = new Set(); this.done = new Map(); this.wrong = {}; this.station = 'entrance'; this.goal = null; this.toast = null; this.speed = 1; this.listeners = {}; this.S = { plan: { M0: 5, X0: 50 }, settings: { stir: 200, spacing: 60, seed: 11 }, page: 'home', stage: 0 }; this.lapse = 0; }
  P(name, dx = 0, dy = 0, dz = 0) { const m = this.world.M[name]; return V(dx, dy, dz).applyAxisAngle(UP, m.ry).add(m.p); }
  ry(name) { return this.world.M[name].ry; }

  // ------------------------------------------------------------------------------- objects
  build() {
    const L = this, W = this.world, sc = this.app.scene, t = this.t = {};
    const tube = (n, liq) => { const o = t[n] = new Tool(L, n, { pinch: true, hold: .01, tip: -.042 }); o.add('body', n); o.add('cap', n + '_cap').position.y = .0088; o.add('liq', n + '_liq', liq); o.fill = f => { o.level = f; const l = o.parts.liq; l.visible = f > .01; const s = .78 + .22 * Math.min(1, f * 2.4); l.scale.set(s, Math.max(.01, f), s); l.position.y = -.0308 * S * (1 - f); }; o.open = async on => { const c = o.parts.cap; if (!!o.isOpen === on) return; o.isOpen = on; L.app.audio.sfx('cap', .35, o.g.position); await L.tween(.22, k => { const a = on ? k : 1 - k; c.position.set(0, .0088 + .008 * Math.sin(a * PI) * .8, -.0088 * S * a * 1.1); c.rotation.x = -1.75 * a; }); }; return o; };
    tube('t_ca2').fill(.62); tube('t_cbs').fill(0); tube('t_h2o').fill(.92); tube('t_stock').fill(.4); tube('t_dmso').fill(.55);
    t.t_cbs.homeAt(this.P('rack1'), this.ry('rack1')); t.t_stock.homeAt(this.P('rack2'), this.ry('rack2')); t.t_dmso.homeAt(this.P('rack3'), this.ry('rack3')); t.t_ca2.homeAt(this.P('icetube'), this.ry('icetube'), .18); t.t_h2o.homeAt(this.P('rackC'));
    const pip = (n, tip, home, ry) => { const o = t[n] = new Tool(L, n, { hold: -.05, tip: -.218 - tip }); o.add('body', n); const a = o.add('tip', n + '_tip'), b = o.add('liq', n + '_liq'); a.position.y = b.position.y = -.218; b.visible = false; o.homeAt(this.P(home), this.ry(home) + ry); o.load = c => { b.visible = c != null; if (c != null) b.children.forEach(m => m.material.uniforms.tint.value.set(c)); }; };
    pip('p1000', .07, 'pip1', -PI / 4); pip('p10', .036, 'pip2', PI / 4);
    const inj = t.injector = new Tool(L, 'injector', { hold: .1, tip: -.175 }); for (const [k, n] of [['body', 'injector'], ['ring', 'inj_ring'], ['glass', 'inj_glass'], ['plunger', 'inj_plunger'], ['liq', 'inj_liq']]) inj.add(k, n); inj.bubble = mesh(geo(new T.SphereGeometry(.0031, 14, 10), 0xffffff, .05), mat({ glass: true, vcol: false, color: 0xffffff, alpha: .55 }), [0, -.01, 0], inj.g); inj.homeAt(this.P('holder'));
    inj.level = f => { inj.f = f; const y = -.0622 + .058 * f; inj.parts.plunger.position.y = y; inj.parts.liq.position.y = y; inj.parts.liq.scale.y = Math.max(.0005, y + .064); inj.parts.liq.visible = f > .01; inj.bubble.position.y = y - .0036; }; inj.setBubble = s => { inj.bub = s; inj.bubble.visible = s > .02; inj.bubble.scale.setScalar(Math.max(.01, s)); }; inj.level(0); inj.setBubble(0);
    const ld = t.loader = new Tool(L, 'loader', { hold: .225, tip: 0 }); for (const [k, n] of [['body', 'loader'], ['glass', 'loader_glass'], ['liq', 'loader_liq'], ['plunger', 'loader_plunger']]) ld.add(k, n); ld.homeAt(this.P('loaderhome')); ld.level = (f, c) => { ld.f = f; ld.parts.liq.position.y = .179; ld.parts.liq.scale.y = Math.max(.0005, .078 * f); ld.parts.liq.visible = f > .01; ld.parts.plunger.position.y = .179 + .078 * f; if (c != null) ld.parts.liq.children[0].material.uniforms.tint.value.set(c); }; ld.level(0);
    const wp = t.washprobe = new Tool(L, 'washprobe', { hold: .045, tip: 0 }); wp.add('body', 'washprobe'); wp.homeAt(this.P('washhome'));
    const rc = t.refcap = new Tool(L, 'refcap', { pinch: true, hold: .01 }); rc.add('body', 'refcap'); rc.homeAt(this.P('ref')); const gg = t.goggles = new Tool(L, 'goggles', { pinch: true }); gg.add('body', 'goggles'); gg.homeAt(this.P('goggles'), PI);
    const ts = t.tissue = new Tool(L, 'tissue', { pinch: true, tip: 0 }); ts.add('body', 'tissue'); ts.homeAt(this.P('wipes', 0, .012)); const gb = t.gloveball = new Tool(L, 'gloveball', { pinch: true }); gb.add('body', 'gloveball'); gb.g.visible = false;
    for (const o of Object.values(t)) if (o !== gb) o.goHome();
    const part = (n, mk, ry = 0) => { const g = W.node(n); g.position.copy(this.P(mk)); g.rotation.y = this.ry(mk) + ry; sc.add(g); return g; }, hinge = (n, mk) => { const p = new T.Group(); p.position.copy(this.P(mk)); p.rotation.y = this.ry(mk); p.add(W.node(n)); sc.add(p); p.lid = p.children[0]; return p; };
    this.rotor = part('rotor', 'rotor'); this.cflid = hinge('cflid', 'cflid'); this.dglid = hinge('dglid', 'dglid'); this.specarm = hinge('specarm', 'spechinge'); this.stirbar = part('stirbar', 'stirbar'); this.cflid.lid.rotation.x = -1.25; this.dglid.lid.rotation.x = -1.15; this.specarm.lid.rotation.x = -1.05;
    this.hands = ['hand_h', 'hand_m', 'hand_s'].map((n, i) => { const g = part(n, 'clock'); g.position.z += i * .0016; return g; });
    this.drop = mesh(geo(new T.SphereGeometry(.0042, 16, 10), 0xa9dde0, .05), mat({}), this.P('pedestal').toArray(), sc); this.drop.scale.y = .55; this.drop.visible = false;
    const bg = geo(new T.SphereGeometry(1, 8, 6), 0xffffff, .1); this.fizz = new T.InstancedMesh(bg, mat({ glass: true, vcol: false, color: 0xffffff, alpha: .6 }), 44); this.fizz.visible = false; this.fizz.frustumCulled = false; sc.add(this.fizz); this.fz = Array.from({ length: 44 }, (_, i) => ({ t: i % 2, a: Math.random() * 6.28, r: Math.random() * .004, y: Math.random(), s: .4 + Math.random() * .8 }));
    this.cable = new Hose(sc, .0034, 0x20282c, .1); this.hose1 = new Hose(sc, .0026, 0xe8f2f4, .1); this.hose2 = new Hose(sc, .0026, 0xe8f2f4, .13);
    // small instrument displays and push buttons
    const disp = (mk, w, h, px, rx = 0) => { const p = new Panel(w, h, px); p.mesh.position.copy(this.P(mk)); p.mesh.rotation.set(rx, this.ry(mk), 0, 'YXZ'); sc.add(p.mesh); p.live = false; return p; };
    const lcd = (big, small, fg = '#7ff0e0') => (x, w, h) => { x.fillStyle = '#06151a'; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textBaseline = 'middle'; font(x, h * .4, 650); x.fillText(big(), w * .05, h * .32, w * .9); x.fillStyle = '#d6e9ea'; font(x, h * .25, 500); x.fillText(small(), w * .05, h * .74, w * .9); };
    this.d = { itc: disp('itcdisplay', .168, .066, 420), spec: disp('specdisplay', .112, .046, 340, -.12), cf: disp('cfdisplay', .122, .034, 340), dg: disp('dgdisplay', .092, .038, 320) }; const st = this.dtext = { itc: ['25.00 °C', 'Ready'], spec: ['A280', 'Place 2 µL'], cf: ['5:00', '14,000 × g'], dg: ['10:00', 'Vacuum off'] }; for (const k in this.d) { this.d[k].paint = lcd(() => st[k][0], () => st[k][1], k === 'cf' ? '#ffce7a' : '#7ff0e0'); this.d[k].draw(); }
    this.led = mesh(new T.PlaneGeometry(.3, .003), new T.MeshBasicMaterial({ color: 0x27c4c0, toneMapped: false }), this.P('itcled').toArray(), sc);
    const knob = (mk, col) => { const g = geo(new T.CylinderGeometry(.0115, .0125, .009, 28).rotateX(PI / 2), col, .3), m = mesh(g, mat({}), this.P(mk, 0, 0, .003).toArray(), sc); m.rotation.y = this.ry(mk); return m; }; this.knob = { cf: knob('cfbutton', 0x1b9a5b), dg: knob('dgbutton', 0x1c62b8), spec: knob('specdisplay', 0x138a8d) }; this.knob.spec.position.copy(this.P('specdisplay', .068, -.002, .004));
    // markers that point at the next object
    const ring = new T.TorusGeometry(1, .035, 8, 48), cone = new T.ConeGeometry(.013, .026, 4).rotateX(PI), mk = c => new T.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: .95, depthTest: false });
    this.beacons = Array.from({ length: 5 }, () => { const g = new T.Group(), r = mesh(ring, mk(0xff7a1a), null, g), c = mesh(cone, mk(0xff7a1a), null, g), tag = new Tag(); r.renderOrder = c.renderOrder = 18; sc.add(g, tag.m); g.visible = false; return { g, r, c, tag }; }); this.hoverTag = new Tag(); sc.add(this.hoverTag.m);
    this.shadows = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const m = mesh(new T.PlaneGeometry(.24, .24).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }), null, sc); m.visible = false; return m; });
    this.app.input.targets = () => this.active; this.hands.forEach(() => { });
  }

  // ------------------------------------------------------------------------------- waiting, moving, asking
  wait4(test) { const tk = this.tk; return new Promise((res, rej) => this.waits.push({ tk, test, res, rej })); }
  wait(s) { return this.wait4(dt => (s -= dt) <= 0); }
  tween(s, fn, e = ease) { let t = 0; return this.wait4(dt => { t = Math.min(1, t + dt / Math.max(.001, s)); fn(e(t)); return t >= 1; }); }
  on(id) { return new Promise((res, rej) => { (this.listeners[id] ??= []).push({ res, rej, tk: this.tk }); }); }
  any(ids) { let hit = false; return Promise.race(ids.map(i => this.on(i).then(() => i))).then(i => { ids.forEach(j => { if (j !== i) this.listeners[j] = []; }); return i; }); }
  emit(id) { const l = this.listeners[id] || []; this.listeners[id] = []; l.forEach(x => x.res(id)); this.redraw(); }
  abort() { this.tk++; this.lapse = 0; this.idle = null; const w = this.waits; this.waits = []; w.forEach(x => x.rej(CANCEL)); for (const k in this.listeners) { const l = this.listeners[k]; this.listeners[k] = []; l.forEach(x => x.rej(CANCEL)); } this.active = []; this.app.audio.hush(); }
  get hints() { return this.mode === 'guided' || this.showMe; }
  // shows one or more places to choose; resolves with the chosen one
  ask(list) {
    return new Promise((res, rej) => {
      const done = (it, p) => { if (it.fired) return; this.active.forEach(a => a.fired = true); this.active = []; this.showMe = false; res({ key: it.key, hand: p, it }); };
      this.active = list.map(o => { const it = { r: .05, kind: 'place', show: true, ...o }; it.pos ??= () => o.at; it.fire = p => done(it, p); return it; }); this.listeners._ask = [{ res: () => { }, rej, tk: this.tk }];
    });
  }
  async grab(name, label, y, o = {}) { const t = this.t[name]; if (t.hand) return t.hand; const { hand } = await this.ask([{ key: name, kind: 'grab', pos: () => t.point(y ?? (t.o.hold || 0)).clone(), r: o.r || .05, label }]); this.pick(t, hand); return hand; }
  pick(t, hand) { this.app.audio.sfx('pick', .5, t.g.position); if (hand.kind === 'mouse' || hand.active) t.take(hand); }
  back(t, s = .45) { t.drop(); if (t.moving) return; const p = t.g.position.clone(), q = t.g.quaternion.clone(), up = Math.max(p.y, t.home.p.y) + .06; t.moving = true; return this.tween(s, k => { t.g.position.lerpVectors(p, t.home.p, k); t.g.position.y += Math.sin(k * PI) * (up - Math.max(p.y, t.home.p.y)) * .8; t.g.quaternion.slerpQuaternions(p && q, t.home.q, k); }).then(() => { t.moving = false; this.app.audio.sfx('place', .35, t.home.p); }, e => { t.moving = false; throw e; }); }
  // brings the end of a tool to a point, lets it act there, and returns it to the hand
  async dock(t, end, { depth = 0, rise = .1, ry = 0, act, stay = false, quick = 1 } = {}) {
    const h = t.hand, tip = t.o.tip || 0, q = new T.Quaternion().setFromAxisAngle(UP, ry), a = t.g.position.clone(), qa = t.g.quaternion.clone(), over = V(end.x, end.y - tip + rise, end.z), low = V(end.x, end.y - tip - depth, end.z); t.busy = true;
    await this.tween(.38 * quick, k => { t.g.position.lerpVectors(a, over, k); t.g.quaternion.slerpQuaternions(qa, q, k); }); await this.tween(.34 * quick, k => t.g.position.lerpVectors(over, low, k)); if (act) await act();
    if (stay) { t.drop(); t.busy = false; return; } await this.tween(.26 * quick, k => t.g.position.lerpVectors(low, over, k)); t.busy = false; t.k = .1; if (!h?.active && h?.kind !== 'mouse') this.back(t);
  }
  async place(t, p, ry = 0, sfx = 'place') { const a = t.g.position.clone(), qa = t.g.quaternion.clone(), q = new T.Quaternion().setFromAxisAngle(UP, ry); t.drop(); t.busy = true; const over = p.clone().add(V(0, .05, 0)); await this.tween(.28, k => { t.g.position.lerpVectors(a, over, k); t.g.quaternion.slerpQuaternions(qa, q, k); }); await this.tween(.2, k => t.g.position.lerpVectors(over, p, k)); this.app.audio.sfx(sfx, .5, p); t.busy = false; }
  say(id) { return this.app.audio.say(id, this.mode === 'assess' && !/^l_/.test(id)); }
  async speak(id) { const tk = this.tk; await this.say(id); if (tk !== this.tk) throw CANCEL; }        // like say, but ends together with its run
  line(id) { this.toast = { text: (SHORT[id] || LINES[id])?.replace(/\b([A-Z]) (?=[A-Z]\b)/g, '$1').replace(/p H/g, 'pH').replace(/K D/g, 'KD') || id, t: 14 }; this.redraw(); return this.app.audio.say('l_' + id, false); }
  step(i) { this.task = i; this.guide?.draw(); }
  // a wrong choice: corrected in guided mode, accepted (with its effect on the data) otherwise
  slip(flag, line) { const id = STEPS[this.k]?.id; this.wrong[id] = (this.wrong[id] || 0) + 1; if (this.mode === 'guided') { this.app.audio.sfx('no', .4); if (line) this.line(line); return true; } if (flag) this.flags.add(flag); return false; }
  redraw() { this.guide?.draw(); this.screen?.draw(); this.board?.draw(); }
  async timelapse(real, fake, fn) { this.lapse = fake / real; await this.tween(real, k => fn?.(k), t => t); this.lapse = 0; }
  show(k, big, small) { this.dtext[k] = [big, small]; this.d[k].draw(); }

  // ------------------------------------------------------------------------------- course of the experiment
  // `was`: what was saved when an unfinished experiment is continued
  async start(mode, from = 0, was = null) {
    this.abort(); const tk = this.tk; this.clear(); this.mode = mode; this.app.props?.tidy(true); if (was) { Object.assign(this.S.plan, was.plan); Object.assign(this.S.settings, was.settings); (was.flags || []).forEach(f => this.flags.add(f)); Object.assign(this.wrong, was.wrong); }
    const old = new Map(was?.done || []); for (let i = 0; i < from; i++) { const id = STEPS[i].id; this.done.set(id, old.get(id) || 'auto'); this.post(id); }
    this.redraw(); try { this.app.goGuide(this.near('entrance') ? 'entrance' : this.station); if (from === 0) this.line(mode === 'practice' ? 'practice' : mode === 'assess' ? 'assess' : 'welcome').then(all => { if (all && tk === this.tk && this.k === 0 && this.goal) this.line('go'); }, () => { }); for (let k = from; k < STEPS.length; k++) await this.play(k); this.finish(); } catch (e) { if (e !== CANCEL) throw e; }
  }
  async play(k) {
    const s = STEPS[k]; this.k = k; this.task = 0; this.toast = null; this.skipping = false; this.S.page = { plan: 'plan', wash: 'load', ref: 'load', cell: 'load', syringe: 'load', insert: 'load', params: 'params', start: 'run', run: 'run', integrate: 'analyse', control: 'analyse', fit: 'analyse', interpret: 'results', cleanup: 'load' }[s.id] || 'home'; this.redraw(); this.save(); this.app.audio.prefetch([k, k + 1].flatMap(i => STEPS[i] ? ['s_' + STEPS[i].id, 'o_' + STEPS[i].id] : []));
    const skip = e => { if (e !== CANCEL || !this.skipping) throw e; this.skipping = false; return true; }; let skipped = false;     // "Skip" ends whatever is going on: the way to the place, the step, or the closing words
    try { await this.arrive(s.station); if (this.mode !== 'assess') this.say('s_' + s.id); await this['do_' + s.id](); this.done.set(s.id, this.wrong[s.id] ? 'fixed' : 'ok'); } catch (e) { skipped = skip(e); this.done.set(s.id, 'skipped'); const f = { buffer: 'buf_skip', stock: 'stock', dmso: 'dmso', a280: 'a280', spin: 'spin', degas: 'degas', wash: 'wash', ref: 'ref', insert: 'wipe' }[s.id]; if (f) this.flags.add(f); }
    this.goal = null; this.active = []; this.post(s.id); this.task = 99; if (!skipped) this.app.audio.sfx('ok', .5); this.redraw(); try { if (!skipped && this.mode !== 'assess') await this.speak('o_' + s.id); await this.wait(.35); } catch (e) { skip(e); }
  }
  skip() { if (!this.canSkip) { if (STEPS[this.k]?.id === 'run') this.speed = 900; return; } this.skipping = true; for (const o of Object.values(this.t)) { o.busy = false; o.moving = false; } this.abort(); }
  get canSkip() { return !!STEPS[this.k] && this.mode !== 'guided' && !['cell', 'syringe', 'start', 'run', 'interpret'].includes(STEPS[this.k]?.id); }
  async arrive(st) { if (!this.near(st)) { this.goal = st; this.redraw(); if (this.k === 1 && this.mode === 'guided') this.line('go'); await this.wait4(() => this.near(st)); this.goal = null; this.toast = null; } this.station = this.app.at = st; this.app.goGuide(st); this.redraw(); }
  near(st) { const h = this.app.input.head; const d = q => Math.hypot(h.x - STATIONS[q].x, h.z - STATIONS[q].z), o = { itc: 'screen', screen: 'itc' }[st]; return d(st) < (o ? 1.05 : .9) && (!o || d(st) < d(o) + .12); }
  save() { const { plan, settings } = this.S; try { localStorage.setItem('itclab', JSON.stringify({ k: this.k, mode: this.mode, plan, settings, flags: [...this.flags], wrong: this.wrong, done: [...this.done] })); } catch { } }
  static saved() { try { return JSON.parse(localStorage.getItem('itclab') || 'null'); } catch { return null; } }

  clear() { this.flags.clear(); this.done.clear(); this.wrong = {}; this.answers = []; this.goal = this.toast = null; this.showMe = false; this.speed = 1; this.S.plan = { M0: 5, X0: 50 }; this.S.settings = { stir: 200, spacing: 60, seed: 5 + Math.floor(Math.random() * 40) }; Object.assign(this.S, { run: null, an: null, stage: 0, page: 'home', act: null, wash: null, eq: 0, t: 0 }); this.reset(); }
  // the experiment is left for the clinic or a walk round the lab: all tools go back, the hands are free
  leave() { this.abort(); this.k = -1; this.clear(); this.redraw(); }
  reset() {
    const t = this.t; for (const o of Object.values(t)) { o.busy = o.moving = false; if (o !== t.gloveball) o.goHome(); } t.gloveball.g.visible = false; for (const n of ['t_ca2', 't_cbs', 't_h2o', 't_stock', 't_dmso']) { const c = t[n].parts.cap; c.position.set(0, .0088, 0); c.rotation.x = 0; t[n].isOpen = false; } t.t_ca2.homeAt(this.P('icetube'), this.ry('icetube'), .18).goHome(); t.t_cbs.homeAt(this.P('rack1'), this.ry('rack1')).goHome(); t.t_ca2.fill(.62); t.t_cbs.fill(0); t.t_h2o.fill(.92); t.t_stock.fill(.4); t.t_dmso.fill(.55); t.p1000.load(null); t.p10.load(null); t.injector.homeAt(this.P('holder')).goHome(); t.injector.level(0); t.injector.setBubble(0); t.loader.level(0);
    this.cflid.lid.rotation.x = -1.25; this.dglid.lid.rotation.x = -1.15; this.specarm.lid.rotation.x = -1.05; this.drop.visible = this.fizz.visible = false; this.stir = 0; this.other = 6; this.app.input.setGloves(false); this.show('itc', '25.00 °C', 'Ready'); this.show('spec', 'A280', 'Place 2 µL'); this.show('cf', '5:00', '14,000 × g'); this.show('dg', '10:00', 'Vacuum off'); this.app.xray?.mode('idle'); this.S.quiz = 0;
  }
  // the state of the room after a step, used when a step is finished, skipped or jumped over
  post(id) {
    const t = this.t, S = this.S, sk = this.done.get(id) === 'skipped', hm = n => { t[n].busy = t[n].moving = false; t[n].goHome(); };
    ({
      ppe: () => { this.app.input.setGloves(true); t.goggles.drop(); t.goggles.g.visible = false; }, plan: () => { if (this.done.get('plan') === 'auto' || (ITC.planProblem(S.plan.M0, S.plan.X0) && this.mode === 'guided')) S.plan = { M0: 30, X0: 300 }; const p = ITC.planProblem(S.plan.M0, S.plan.X0); if (p) this.flags.add(p); },
      buffer: () => { hm('p1000'); t.p1000.load(null); t.t_cbs.fill(.6); }, stock: () => { hm('p10'); t.p10.load(null); t.t_cbs.fill(.62); }, dmso: () => { hm('p10'); t.p10.load(null); t.t_ca2.fill(.64); }, a280: () => { hm('p10'); t.p10.load(null); this.specarm.lid.rotation.x = -1.05; this.drop.visible = false; if (sk) this.show('spec', 'A280', 'Not measured'); else this.showA280(); },
      spin: () => { this.cflid.lid.rotation.x = -1.25; if (sk) this.show('cf', '5:00', '14,000 × g'); else this.inRotor(); }, degas: () => { this.dglid.lid.rotation.x = -1.15; this.fizz.visible = false; if (sk) this.show('dg', '10:00', 'Vacuum off'); t.t_ca2.homeAt(this.P('rackA')).goHome(); t.t_cbs.homeAt(this.P('rackB')).goHome(); this.caps(false); },
      wash: () => { hm('washprobe'); this.show('itc', '25.00 °C', sk ? 'Cell not cleaned' : 'Cell clean'); }, ref: () => { hm('loader'); t.loader.level(0); if (!sk) t.t_h2o.fill(.55); hm('refcap'); }, cell: () => { hm('loader'); t.loader.level(0); t.t_ca2.fill(.2); this.app.xray?.mode('filled'); },
      syringe: () => { t.t_cbs.goHome(); t.t_cbs.fill(.35); t.injector.level(1); t.injector.setBubble(this.flags.has('purge') ? 1 : 0); }, insert: () => { t.tissue.goHome(); t.injector.homeAt(this.P('cell')).goHome(); this.show('itc', '25.00 °C', 'Injector seated'); }, params: () => { if (this.done.get('params') === 'auto' || this.mode === 'guided') Object.assign(S.settings, { stir: 750, spacing: 150 }); if (S.settings.stir < 500) this.flags.add('p_stir'); if (S.settings.spacing < 120) this.flags.add('p_spacing'); },
      start: () => { if (!S.run) this.makeRun(); S.t = S.run.o.delay; }, run: () => { if (!S.run) this.makeRun(); S.t = S.run.end; this.stir = 0; t.injector.level(.1); this.show('itc', '25.00 °C', 'Run finished'); }, integrate: () => { this.analyse(2); }, control: () => { this.analyse(3); }, fit: () => { this.analyse(4); }, interpret: () => { }, cleanup: () => { t.injector.homeAt(this.P('holder')).goHome(); t.injector.level(0); hm('washprobe'); t.gloveball.drop(); t.gloveball.g.visible = false; this.app.input.setGloves(false); this.show('itc', '25.00 °C', 'Clean'); }
    })[id]?.();
  }
  caps(open) { for (const n of ['t_ca2', 't_cbs']) { const c = this.t[n].parts.cap; this.t[n].isOpen = open; c.position.set(0, .0088, open ? -.013 : 0); c.rotation.x = open ? -1.75 : 0; } }
  inRotor() { for (const [n, i] of [['t_ca2', 0], ['t_cbs', this.other]]) { const p = this.hole(i); this.t[n].set(p.p, 0, 0); this.t[n].g.quaternion.copy(p.q); } }
  hole(i) { const ry = i * PI / 6 + this.rotor.rotation.y, p = V(0, .0215, .064).applyAxisAngle(UP, ry).add(this.rotor.position), q = new T.Quaternion().setFromEuler(new T.Euler(.35, ry, 0, 'YXZ')); return { p, q }; }
  showA280() { const real = this.S.plan.M0, a = real * 1e-6 * ITC.EPS; this.show('spec', a >= 10 ? 'A280 ' + a.toFixed(2) : 'A280 = ' + a.toFixed(3), `CA II ${real.toFixed(1)} µM`); }
  makeRun() {
    const S = this.S, o = ITC.optionsFrom(S.plan, this.flags, S.settings), clean = [...this.flags].every(f => f === 'balance'); S.stage = 0; S.t = 0; S.an = null;
    for (let i = 0; i < 9; i++) { S.run = ITC.simulate({ ...o, seed: o.seed + i * 41 }); if (!clean) break; const p = ITC.subtract(ITC.integrate(S.run).points, S.run.o), f = ITC.fit(p, S.run.o); if (ITC.agrees(f) && !Object.keys(ITC.judge(f, p)).length) break; }
  }
  analyse(st) { const S = this.S; if (!S.run) this.makeRun(); S.t = S.run.end; if (!S.an) { const i = ITC.integrate(S.run); S.an = { line: i.line, raw: i.points, sub: ITC.subtract(i.points, S.run.o) }; S.an.fit = ITC.fit(S.an.sub, S.run.o); } S.stage = Math.max(S.stage, st); }

  // ------------------------------------------------------------------------------- the steps
  async do_ppe() {
    await this.ask([{ key: 'gloves', at: this.P('gloves'), r: .09, label: 'Gloves', kind: 'grab' }]); this.app.audio.sfx('glove', .8, this.P('gloves')); this.app.input.setGloves(true); await this.wait(.5); this.step(1);
    const { hand } = await this.ask([{ key: 'goggles', kind: 'grab', pos: () => this.t.goggles.g.position.clone(), r: .08, label: 'Safety glasses' }]); this.pick(this.t.goggles, hand); await this.wait(.45); const g = this.t.goggles, a = g.g.position.clone(); g.drop(); await this.tween(.4, k => { g.g.position.lerpVectors(a, this.app.input.head, k); g.g.scale.setScalar(1 - .2 * k); }); g.g.visible = false; g.g.scale.setScalar(1); this.app.fade(.25); this.app.audio.sfx('place', .5);
  }
  async do_plan() {
    for (; ;) { await this.on('confirm'); const p = ITC.planProblem(this.S.plan.M0, this.S.plan.X0); if (!p) break; if (!this.slip(p, p)) break; }
  }
  async pipette(tool, from, to, colour, opt = {}) {            // take, draw, dispense
    const t = this.t[tool], A = this.app.audio; this.step(0); await this.grab(tool, tool === 'p1000' ? '1000 µL pipette' : '10 µL pipette', -.07, { r: .06 }); this.step(1);
    for (; ;) { const { key, it } = await this.ask(from); if (it.tube) await this.t[it.tube].open(true); await this.dock(t, it.end ? it.end() : it.pos(), { depth: it.depth ?? .03, act: async () => { A.sfx('draw', .7, t.g.position); t.load(it.colour ?? colour); await this.wait(.45); } }); if (it.tube) this.t[it.tube].open(false); if (opt.check && !opt.check(key)) { t.load(null); continue; } break; }
    this.step(2); const { it } = await this.ask(to); if (it.tube) await this.t[it.tube].open(true); await this.dock(t, it.end ? it.end() : it.pos(), { depth: it.depth ?? .02, act: async () => { A.sfx('dispense', .7, t.g.position); await this.wait(.2); t.load(null); await it.then?.(); } }); if (it.tube) this.t[it.tube].open(false);
  }
  tube(n, label, then, extra = {}) { const t = this.t[n]; return { key: n, tube: n, pos: () => t.point(.01).clone(), end: () => t.g.position.clone(), r: .032, label, then, ...extra }; }
  async do_buffer() {
    const b = (k, l, good) => ({ key: k, at: this.P(k), pos: () => this.P(k, 0, -.09), end: () => this.P(k), depth: .15, r: .07, label: l, show: good, touchPos: () => this.P(k), kind: 'choice' });
    await this.pipette('p1000', [b('buf_dial', 'Dialysis buffer', true), b('buf_pbs', 'Fresh PBS'), b('buf_water', 'Purified water')], [this.tube('t_cbs', 'CBS tube', () => this.tween(.5, k => this.t.t_cbs.fill(.6 * k)))], 0xbfe6ea, { check: k => k === 'buf_dial' || !this.slip(k, k) }); await this.back(this.t.p1000);
  }
  async do_stock() { await this.pipette('p10', [this.tube('t_stock', 'CBS stock, 100×')], [this.tube('t_cbs', 'CBS tube', () => this.tween(.3, k => this.t.t_cbs.fill(.6 + .02 * k)))], 0xf0a868); await this.back(this.t.p10); }
  async do_dmso() { await this.pipette('p10', [this.tube('t_dmso', 'DMSO')], [this.tube('t_ca2', 'CA II tube', () => this.tween(.3, k => this.t.t_ca2.fill(.62 + .02 * k)))], 0xd9bfe0); await this.back(this.t.p10); }
  async do_a280() {
    this.showing = false; this.show('spec', 'A280', 'Place 2 µL'); await this.pipette('p10', [this.tube('t_ca2', 'CA II tube')], [{ key: 'ped', at: this.P('pedestal'), pos: () => this.P('pedestal'), r: .04, depth: -.002, label: 'Sample pedestal', then: () => { this.drop.visible = true; } }], 0xa9dde0); await this.back(this.t.p10); this.app.audio.sfx('lid', .4, this.P('spectro')); await this.tween(.5, k => this.specarm.lid.rotation.x = -1.05 * (1 - k)); this.step(3);
    await this.press('spec', 'Measure'); this.show('spec', 'Measuring', '280 nm'); this.app.audio.sfx('beep', .4, this.P('spectro')); await this.wait(1.3); this.showA280(); this.app.audio.sfx('beep2', .5, this.P('spectro')); await this.wait(1.1); await this.tween(.5, k => this.specarm.lid.rotation.x = -1.05 * k); this.drop.visible = false;
  }
  async press(k, label) { const m = this.knob[k]; await this.ask([{ key: k, kind: 'press', at: m.position.clone(), r: .026, label }]); this.app.audio.sfx('button', .6, m.position); const p = m.position.clone(), n = V(0, 0, -.004).applyQuaternion(m.quaternion); await this.tween(.09, t => m.position.copy(p).addScaledVector(n, t)); this.tween(.12, t => m.position.copy(p).addScaledVector(n, 1 - t)).catch(() => m.position.copy(p)); }
  async do_spin() {
    const A = this.app.audio, t = this.t, H = [0, 6, 2].map(i => this.hole(i)); this.step(0); await this.grab('t_ca2', 'CA II tube', .01, { r: .035 }); await this.ask([{ key: 'h0', at: H[0].p, r: .035, label: 'Rotor' }]); await this.place(t.t_ca2, H[0].p); t.t_ca2.g.quaternion.copy(H[0].q); this.step(1);
    await this.grab('t_cbs', 'CBS tube', .01, { r: .035 }); for (; ;) { const { key } = await this.ask([{ key: 'opp', at: H[1].p, r: .03, label: 'Opposite position' }, { key: 'next', at: H[2].p, r: .026, label: 'This position', show: false, kind: 'choice' }]); const h = key === 'opp' ? H[1] : H[2]; if (key !== 'opp' && this.slip('balance', 'balance')) continue; this.other = key === 'opp' ? 6 : 2; await this.place(t.t_cbs, h.p); t.t_cbs.g.quaternion.copy(h.q); break; }
    this.step(2); await this.ask([{ key: 'lid', at: this.P('cflid', 0, .16, .06), r: .1, label: 'Close the lid', kind: 'press' }]); await this.tween(.6, k => this.cflid.lid.rotation.x = -1.25 * (1 - k)); A.sfx('lid', .7, this.P('centrifuge')); this.step(3); await this.press('cf', 'Start');
    const a0 = this.rotor.rotation.y, c = this.rotor.position, off = ['t_ca2', 't_cbs'].map(n => ({ t: t[n], p: t[n].g.position.clone().sub(c), q: t[n].g.quaternion.clone() })); const quiet = A.sfx('spin', .8, this.P('centrifuge')); this.line('time'); let ang = 0;
    try { await this.timelapse(8, 300, k => { const s = k < .22 ? k / .22 : k > .74 ? Math.max(0, (1 - k) / .26) : 1; ang += s * 1.1; const a = k >= 1 ? 0 : ang; this.rotor.rotation.y = a0 + a; q1.setFromAxisAngle(UP, a); for (const o of off) { o.t.g.position.copy(o.p).applyQuaternion(q1).add(c); o.t.g.quaternion.copy(q1).multiply(o.q); } const left = Math.round(300 * (1 - k)); this.show('cf', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, `${Math.round(14000 * s).toLocaleString('en-US')} × g`); }); } catch (e) { quiet(); throw e; }
    A.sfx('beep2', .5, this.P('centrifuge')); this.show('cf', 'Finished', 'Open the lid'); await this.tween(.6, k => this.cflid.lid.rotation.x = -1.25 * k);
  }
  async do_degas() {
    const A = this.app.audio, t = this.t; for (const [i, n, l] of [[0, 't_ca2', 'CA II tube'], [1, 't_cbs', 'CBS tube']]) { this.step(i); await this.grab(n, l, .01, { r: .035 }); await this.ask([{ key: 'dg', at: this.P(i ? 'dg2' : 'dg1'), r: .035, label: 'Degasser' }]); await this.place(t[n], this.P(i ? 'dg2' : 'dg1'), this.ry('degasser')); await t[n].open(true); }
    this.step(2); await this.ask([{ key: 'lid', at: this.P('dglid', 0, .12, .05), r: .09, label: 'Close the lid', kind: 'press' }]); await this.tween(.6, k => this.dglid.lid.rotation.x = -1.15 * (1 - k)); A.sfx('lid', .6, this.P('degasser')); this.step(3); await this.press('dg', 'Vacuum'); const stop = A.loop('pump', this.P('degasser'), .35); this.fizz.visible = true; this.fizzK = 1; this.line('time');
    try { await this.timelapse(9, 600, k => { this.fizzK = 1 - k * .95; const s = Math.round(600 * (1 - k)); this.show('dg', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, 'Vacuum on'); }); } finally { stop(); this.fizz.visible = false; } A.sfx('beep2', .5, this.P('degasser')); this.show('dg', 'Finished', 'Vacuum off'); await this.tween(.6, k => this.dglid.lid.rotation.x = -1.15 * k); this.caps(false);
  }
  async washing(t0) {
    const A = this.app.audio, S = this.S; S.wash = { k: 0, stage: 'Detergent' }; const stop = A.loop('wash', this.P('itc'), .35); this.show('itc', '25.00 °C', 'Washing'); try { await this.timelapse(7.5, 600, k => { const i = Math.min(2, Math.floor(k * 3)); S.wash.k = k; if (S.wash.i !== i) { S.wash.i = i; S.wash.stage = ['Detergent', 'Water', 'Matched buffer'][i]; this.hose1.m.material.uniforms.tint.value.set([0xf0b070, 0x9cc8f0, 0x86d0c8][i]); } if (Math.floor(k * 60) !== S.wash.f) { S.wash.f = Math.floor(k * 60); this.screen.draw(); } }); } finally { stop(); S.wash = null; this.hose1.m.material.uniforms.tint.value.set(0xe8f2f4); } A.sfx('beep2', .5, this.P('itc'));
  }
  async do_wash() {
    this.step(0); this.S.act = null; await this.grab('washprobe', 'Wash probe', .04); this.step(1); await this.ask([{ key: 'cell', at: this.P('cell', 0, .02), r: .05, label: 'Sample cell' }]); await this.dock(this.t.washprobe, this.P('cell'), { stay: true }); this.app.audio.sfx('seat', .7, this.P('cell')); this.step(2); this.S.act = 'wash'; this.screen.draw(); await this.on('wash'); this.S.act = null; await this.washing(); await this.back(this.t.washprobe, .7);
  }
  async loaderDraw(tube, label, colour, lvl) { const ld = this.t.loader; await this.grab('loader', 'Glass loading syringe', .22, { r: .06 }); this.step(1); await this.ask([this.tube(tube, label)]); await this.t[tube].open(true); const f0 = this.t[tube].level; await this.dock(ld, this.t[tube].g.position.clone(), { depth: .037, rise: .06, act: async () => { this.app.audio.sfx('draw', .6, ld.g.position); await this.tween(1.5, k => { ld.level(k, colour); this.t[tube].fill(f0 + (lvl - f0) * k); }); } }); this.t[tube].open(false); this.step(2); }
  async do_ref() {
    const ld = this.t.loader, c = this.t.refcap; this.step(0); await this.loaderDraw('t_h2o', 'Degassed water', 0xbcdcf2, .55); const a = c.g.position.clone(), side = this.P('ref', .055, -.012, -.03); await this.tween(.35, k => { c.g.position.lerpVectors(a, side, k); c.g.position.y += Math.sin(k * PI) * .04; }); await this.ask([{ key: 'ref', at: this.P('ref', 0, .015), r: .04, label: 'Reference cell' }]); await this.dock(ld, this.P('ref'), { depth: .14, rise: .04, act: async () => { this.app.audio.sfx('fill', .5, this.P('ref')); await this.tween(2.4, k => ld.level(1 - k), t => t); } }); await this.back(ld); const b = c.g.position.clone(); await this.tween(.35, k => { c.g.position.lerpVectors(b, c.home.p, k); c.g.position.y += Math.sin(k * PI) * .04; }); this.app.audio.sfx('place', .5, this.P('ref'));
  }
  async do_cell() {
    const ld = this.t.loader, A = this.app.audio, X = this.app.xray; this.step(0); await this.loaderDraw('t_ca2', 'CA II tube', 0xa9dde0, .2); await this.ask([{ key: 'cell', at: this.P('cell', 0, .015), r: .045, label: 'Sample cell' }]); X.mode('fill');
    await this.dock(ld, this.P('cell'), { depth: .15, rise: .04, act: async () => { A.sfx('tick', .7, this.P('cell')); await this.wait(.35); const y = ld.g.position.y; await this.tween(.4, k => ld.g.position.y = y + .004 * k); X.needle(1); this.step(3); let f = 0, stop = null; try { await new Promise((res, rej) => { this.listeners._ask = [{ res() { }, rej, tk: this.tk }]; const it = { key: 'push', hold: true, kind: 'press', pos: () => ld.point(.25).clone(), r: .1, label: 'Hold to fill slowly', show: true, sticky: true, tick: dt => { stop ??= A.loop('fill', this.P('cell'), .5); f = Math.min(1, f + dt / 4.2); it.k = f; ld.level(1 - f * .9); X.level(f); it.t = .15; if (f >= 1) { stop?.(); this.active = []; res(); } } }; this.active = [it]; this.idle = dt => { it.t = (it.t || 0) - dt; if (it.t < 0 && stop) { stop(); stop = null; } }; }); } finally { stop?.(); this.idle = null; }
      this.step(4); if (this.mode === 'guided') this.line('burst'); for (let i = 0; i < 3; i++) { const list = [{ key: 'b', kind: 'press', pos: () => ld.point(.25).clone(), r: .1, label: `Short burst ${i + 1} of 3` }]; if (i === 0 && this.mode !== 'guided') this.S.act = 'nobubble'; this.screen.draw(); const r = await Promise.race([this.ask(list), ...(i === 0 && this.mode !== 'guided' ? [this.on('nobubble')] : [])]); this.S.act = null; if (r === 'nobubble') { this.flags.add('burst'); this.active = []; break; } A.sfx('burst', .7, this.P('cell')); X.burst(i); await this.tween(.12, k => ld.level(.1 - .03 * i - .03 * k)); } this.S.act = null; } }); X.needle(0); await this.back(ld);
  }
  async do_syringe() {
    const t = this.t.t_cbs, j = this.t.injector, A = this.app.audio; this.step(0); await this.grab('t_cbs', 'CBS tube', .01, { r: .035 }); await this.ask([{ key: 'clip', at: this.P('clip'), r: .045, label: 'Under the injector' }]); await t.open(true); await this.place(t, this.P('clip'), 0, 'seat'); this.step(1); this.S.act = 'fill'; this.screen.draw(); await this.on('fill'); this.S.act = null; this.screen.draw(); let stop = A.loop('motor', j.g.position, .6); try { await this.tween(2.4, k => { j.level(k); j.setBubble(Math.min(1, k * 2)); t.fill(.62 - .27 * k); }, x => x); } finally { stop(); } this.step(2); if (this.mode === 'guided') this.line('bubble'); let b = 1;
    while (b > .05) { this.S.act = this.mode === 'guided' ? 'purge' : 'purge+go'; this.screen.draw(); const r = await this.any(this.mode === 'guided' ? ['purge'] : ['purge', 'nopurge']); this.S.act = null; this.screen.draw(); if (r === 'nopurge') { this.flags.add('purge'); break; } stop = A.loop('motor', j.g.position, .6); try { await this.tween(1, k => { j.level(1 - k); t.fill(.35 + .27 * k); }, x => x); b = b > .6 ? .45 : 0; await this.tween(1.1, k => { j.level(k); j.setBubble(b * Math.min(1, k * 2)); t.fill(.62 - .27 * k); }, x => x); } finally { stop(); } }
    await t.open(false); await this.back(t);
  }
  async do_insert() {
    const j = this.t.injector, s = this.t.tissue; let wiped = false; this.step(0);
    for (; ;) { const { key, hand } = await this.ask([{ key: 'tissue', kind: 'grab', at: this.P('wipes'), pos: () => this.P('wipes', 0, .01), r: .06, label: 'Lint-free tissue' }, { key: 'inj', kind: 'choice', pos: () => j.point(.1).clone(), r: .06, label: 'Injector', show: false }]); if (key === 'inj') { this.wrong.insert = (this.wrong.insert || 0) + 1; if (this.mode === 'guided') { this.app.audio.sfx('no', .4); this.line('wipefirst'); continue; } this.flags.add('wipe'); this.pick(j, hand); break; }
      s.set(this.P('wipes', 0, .03)); this.pick(s, hand); this.step(1); await this.ask([{ key: 'needle', pos: () => j.point(-.12).clone(), r: .05, label: 'Needle' }]); const h = s.hand; s.busy = true; const a = s.g.position.clone(), p0 = j.point(-.08).clone(), p1 = j.point(-.155).clone(); await this.tween(.3, k => s.g.position.lerpVectors(a, p0, k)); this.app.audio.sfx('wipe', .6, p0); for (let i = 0; i < 2; i++) { await this.tween(.45, k => s.g.position.lerpVectors(p0, p1, k)); if (!i) await this.tween(.2, k => s.g.position.lerpVectors(p1, p0, k)); } wiped = true; s.busy = false; s.drop(); await this.tween(.35, k => s.g.scale.setScalar(1 - k)); s.g.scale.setScalar(1); s.goHome(); break; }
    this.step(2); await this.grab('injector', 'Injector', .1, { r: .06 }); this.step(3); await this.ask([{ key: 'cell', at: this.P('cell', 0, .03), r: .05, label: 'Sample cell' }]); const jt = j.o.tip; j.o.tip = 0; try { await this.dock(j, this.P('cell'), { rise: .2, stay: true, quick: 1.5 }); } finally { j.o.tip = jt; } this.app.audio.sfx('seat', .8, this.P('cell'));
  }
  async do_params() { for (; ;) { await this.on('apply'); const s = this.S.settings, p = s.stir < 500 ? 'p_stir' : s.spacing < 120 ? 'p_spacing' : null; if (!p) break; if (!this.slip(p, p)) { if (s.spacing < 120) this.flags.add('p_spacing'); break; } } }
  async do_start() {
    const S = this.S; this.makeRun(); S.eq = 0; S.act = 'start'; this.screen.draw(); await this.on('start'); S.act = null; this.step(1); this.stir = 1; this.app.audio.sfx('beep', .5, this.P('itc')); this.app.xray.mode('run'); let f = -1; await this.timelapse(8, 480, k => { S.eq = k; const n = Math.floor(k * 80); if (n !== f) { f = n; this.screen.draw(); if (n % 8 === 0) this.show('itc', (25 - 1.2 * Math.exp(-k * 7)).toFixed(2) + ' °C', 'Equilibrating'); } }); S.eq = 1; this.app.audio.sfx('beep2', .5, this.P('itc'));
  }
  async do_run() {
    const S = this.S, R = S.run, j = this.t.injector; this.speed = 32; this.stir = 1; this.app.xray.mode('run'); S.t = Math.max(0, R.o.delay - 40); let n = -1, last = 0, mid = false, lastDraw = 0; const tot = R.inj.reduce((a, b) => a + b.vol, 0);
    await this.wait4(dt => {
      S.t = Math.min(R.end, S.t + dt * this.speed); this.lapse = this.speed; const k = R.inj.filter(i => i.t <= S.t).length; if (k !== n) { n = k; if (k > 0) { this.app.audio.sfx('inject', .28, this.P('itc')); const v = R.inj.slice(0, k).reduce((a, b) => a + b.vol, 0); j.level(1 - .9 * v / tot); this.app.xray.inject(R.inj[k - 1], k); this.show('itc', '25.00 °C', `Injection ${k} / ${R.inj.length}`); } } lastDraw += dt; if (lastDraw > .2) { lastDraw = 0; this.screen.draw(); } if (!mid && S.t > R.end * .36) { mid = true; if (this.mode !== 'assess' && this.speed < 200) { this.step(1); this.line('run_mid'); this.toast = null; } } return S.t >= R.end;
    }); this.lapse = 0; this.stir = 0; this.screen.draw();
  }
  async do_integrate() { const S = this.S; S.act = 'baseline'; this.screen.draw(); await this.on('baseline'); this.analyse(1); this.app.audio.sfx('beep', .4); this.step(1); S.act = 'integrate'; this.screen.draw(); await this.on('integrate'); S.act = null; S.pop = 0; this.analyse(2); await this.tween(1.6, k => { S.pop = k; this.screen.draw(); }, t => t); S.pop = 1; }
  async do_control() { const S = this.S; S.act = 'control'; this.screen.draw(); await this.on('control'); S.act = null; this.analyse(3); await this.tween(.9, k => { S.shift = k; this.screen.draw(); }); S.shift = 1; }
  async do_fit() { const S = this.S; S.act = 'fit'; this.screen.draw(); await this.on('fit'); S.act = null; this.analyse(4); await this.tween(1.4, k => { S.fitk = k; this.screen.draw(); }, t => t); S.fitk = 1; }
  async do_interpret() { const S = this.S; S.page = 'results'; this.screen.draw(); await this.on('questions'); this.answers = []; for (S.quiz = 0; S.quiz < this.screen.questions; S.quiz++) { S.page = 'quiz'; S.pick = null; this.screen.shuffle(); this.screen.draw(); const a = await this.on('answer'); const ok = S.pick === 0; this.answers.push(ok); this.app.audio.sfx(ok ? 'ok' : 'no', .5); if (this.mode !== 'assess') this.say(ok ? 'l_right' + (1 + S.quiz % 3) : 'l_wrong' + (1 + S.quiz % 2)); this.screen.draw(); await this.on('next'); } S.page = 'report'; this.step(1); this.screen.draw(); const bad = Object.keys(ITC.judge(S.an.fit, S.an.sub)).length; this.line(bad ? 'report_bad' : [...this.flags].every(f => f === 'balance') ? 'report_good' : 'report_mixed'); await this.on('finish'); }
  async do_cleanup() {
    const j = this.t.injector; this.step(0); await this.grab('injector', 'Injector', .1, { r: .06 }); await this.ask([{ key: 'holder', at: this.P('holder', 0, .1), r: .06, label: 'Holder' }]); j.homeAt(this.P('holder')); await this.back(j, .8); this.app.audio.sfx('seat', .6, j.home.p); this.step(1); const w = this.t.washprobe; w.busy = true; const a = w.g.position.clone(), b = this.P('cell'); await this.tween(.8, k => { w.g.position.lerpVectors(a, b, k); w.g.position.y += Math.sin(k * PI) * .15; }); w.busy = false; this.S.act = 'wash'; this.screen.draw(); await this.on('wash'); this.S.act = null; await this.washing(); await this.back(w, .7); this.step(2); await this.ask([{ key: 'bin', at: this.P('bin', 0, -.04), r: .2, label: 'Laboratory waste' }]); this.app.props?.set('bin', 1); const g = this.t.gloveball, p = this.app.input.pointers[0]?.palm.position.clone() || this.app.input.head.clone(); g.g.visible = true; g.g.scale.setScalar(1.3); this.app.input.setGloves(false); this.app.audio.sfx('glove', .7); const e = this.P('bin', 0, -.08); await this.tween(.8, k => { g.g.position.lerpVectors(p, e, k); g.g.position.y += Math.sin(k * PI) * .45; g.g.rotation.set(k * 6, k * 4, 0); }); g.g.visible = false; this.app.audio.sfx('bin', .7, e);
  }
  finish() { this.k = STEPS.length; this.goal = null; this.redraw(); this.line('to_clinic'); try { localStorage.removeItem('itclab'); } catch { } }
  get score() { let p = 0; for (const s of STEPS) { const d = this.done.get(s.id) || (this.k >= 19 && ['interpret', 'cleanup'].includes(s.id) ? 'ok' : null); if (d && d !== 'skipped' && d !== 'auto') p += this.wrong[s.id] ? .4 : 1; } return Math.max(0, Math.round(70 * p / STEPS.length + (this.answers || []).filter(Boolean).length * 5 - this.flags.size * 2.5)); }
  get problems() { return [...this.flags].map(f => EFFECTS[f]).filter(Boolean); }

  // ------------------------------------------------------------------------------- every frame
  update(dt, now) {
    for (const w of this.waits.slice()) { let ok = false; try { ok = w.test(dt); } catch (e) { this.waits.splice(this.waits.indexOf(w), 1); w.rej(e); continue; } if (ok) { const i = this.waits.indexOf(w); if (i >= 0) { this.waits.splice(i, 1); w.res(); } } }
    this.idle?.(dt); for (const t of Object.values(this.t)) t.update(dt); if (this.toast && (this.toast.t -= dt) < 0) { this.toast = null; this.guide.draw(); }
    if (this.stir) this.t.injector.parts.ring.rotation.y += dt * 14; this.stirbar.rotation.y += dt * 9 * (this.app.props?.stir ?? 1);
    // wall clock: real time, faster while time is speeded up
    this.clockOff = (this.clockOff || 0) + this.lapse * dt; const d = new Date(), s = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + this.clockOff; this.hands[0].rotation.z = -s / 43200 * 2 * PI; this.hands[1].rotation.z = -s / 3600 * 2 * PI; this.hands[2].rotation.z = -Math.floor(s) / 60 * 2 * PI;
    if (this.fizz.visible) { const m = new T.Matrix4(); this.fz.forEach((b, i) => { b.y += dt * (.5 + b.s * .7); if (b.y > 1) { b.y = 0; b.a = Math.random() * 6.28; } const p = this.t[b.t ? 't_cbs' : 't_ca2'].g.position, on = (i % 22) / 22 < this.fizzK ? 1 : 0, y = -.038 + b.y * .028, r = Math.min(.0052, .0014 + (y + .04) * .3) * b.r / .004; m.makeScale(1, 1, 1).scale(v1.setScalar(.00095 * b.s * on + 1e-6)); m.setPosition(p.x + Math.cos(b.a) * r, p.y + y, p.z + Math.sin(b.a) * r); this.fizz.setMatrixAt(i, m); }); this.fizz.instanceMatrix.needsUpdate = true; }
    const j = this.t.injector, w = this.t.washprobe; this.cable.set(j.point(.236).clone(), this.P('holder', -.012, .13, -.17), v2.set(0, 1, 0).applyQuaternion(j.g.quaternion).clone(), V(0, 1, 0)); const top = w.point(.078).clone(), up = V(0, 1, 0).applyQuaternion(w.g.quaternion); this.hose1.set(top.clone().add(V(.004, 0, 0)), this.P('wwat', 0, -.004, 0), up, UP.clone()); this.hose2.set(top.clone().add(V(-.004, 0, 0)), this.P('wwaste', 0, -.004, 0), up, UP.clone());
    this.markers(now); this.app.input.pointers.forEach((p, i) => { const m = this.shadows[i]; if (!m) return; const q = p.palm.position, on = p.kind === 'xr' && p.active && q.y > .93 && q.y < 1.35 && (q.z < -1.78 && q.x > -2.5 && q.x < 2.2 || q.x < -3.4 && q.z > -1.5 && q.z < 2.4); m.visible = on; if (on) { m.position.set(q.x, .9225, q.z); m.material.opacity = Math.max(0, .75 - (q.y - .93) * 2); m.scale.setScalar(.8 + (q.y - .93) * 1.6); } });
  }
  markers(now) {
    const act = this.active, h = this.app.input.head; const list = act.filter(a => a.show !== false && this.hints); const hov = new Set(this.app.input.pointers.map(p => p.hit?.item).filter(Boolean));
    this.beacons.forEach((b, i) => { const a = list[i]; b.g.visible = !!a; b.tag.m.visible = !!a; if (!a) return; const p = a.pos(), hot = hov.has(a), pu = 1 + .06 * Math.sin(now * .005), dist = p.distanceTo(h); b.g.position.copy(p); b.g.lookAt(h); const r = Math.max(a.r * .8, .012 * dist) * pu; b.r.scale.setScalar(r); b.c.position.y = r + .03 + .008 * Math.sin(now * .006); b.c.scale.setScalar(Math.max(.8, dist)); const col = hot ? 0xffd23a : 0xff7a1a; b.r.material.color.set(col); b.c.material.color.set(col); b.tag.set(a.k ? `${a.label}: ${Math.round(a.k * 100)}%` : a.label, null, 'dark'); const s = .235 * Math.max(.7, dist); b.tag.m.position.copy(p).add(v1.set(0, r + .05 + (.034 + (list.length > 1 ? i % 3 * .042 : 0)) * dist, 0)); b.tag.m.lookAt(h); b.tag.m.scale.setScalar(s); });
    const q = [...hov].find(a => !list.includes(a)), pin = this.app.input.pointers.map(p => p.hit).find(x => x?.type === 'pin')?.item, it = q || pin; this.hoverTag.m.visible = !!it; if (it) { const p = it.pos(), dist = p.distanceTo(h); this.hoverTag.set(it.label, it.sub, 'light'); this.hoverTag.m.position.copy(p).add(v1.set(0, (it.r || .05) + .04 + .03 * dist, 0)); this.hoverTag.m.lookAt(h); this.hoverTag.m.scale.setScalar(.27 * Math.max(.75, dist)); }
  }
}
