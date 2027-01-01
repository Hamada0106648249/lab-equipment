// What the headset really did, written down so that it can be sent back. An emulator cannot answer these questions.
//   place   is each thing drawn where it is? Build M2.4 passed every test and drew the controllers 1.1 m away. The molecules that
//           have come off are drawn in one call, so for them the place that was sent to the graphics chip is looked at too
//   pace    real frames: at human size, during the moves, at the surface, and there with something in the hand. And once more those
//           at the surface while molecules come off: the ten seconds in a row of box 8 count only there
//   report  the whole visit as plain text, with every error in full. It is kept if the page dies.
import * as THREE from 'three';

const KEEP = 'tablet test report', BEFORE = 'board test report', RATE = 72, WRONG = 0.005;    // metres; a thing drawn further off than this is an error
const ZONES = { small: 'At human size', moving: 'During the moves', surface: 'At the surface', holding: 'The same with something in the hand', coming: 'At the surface, with molecules coming off' };
const seen = new THREE.Matrix4(), sent = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3();

export class Witness {
  constructor({ renderer, rig }) {
    this.renderer = renderer; this.rig = rig;
    this.off = new Map(); this.told = new Set(); this.looking = false; this.frames = 0;
    this.fps = 0; this.longest = 0; this.held = 0; this.coming = false; this.closely = 0;     // closely: so many frames more are looked at, every one of them
    this.times = []; this.last = 0; this.streak = 0;
    this.zone = Object.fromEntries(Object.keys(ZONES).map(k => [k, { n: 0, ms: 0, late: 0, script: 0, triangles: 0, calls: 0 }]));
    this.panels = [];                                             // { name, texture, version, since, late }: frames since it was redrawn, late frames right after
  }

  // ---- place. Called by three.js straight after the object is drawn, once for each eye.
  // many: for things that are drawn in one call, () => pairs of matrices: what was sent, and where it is in the room
  watch(object, name, many = null) {
    object.onAfterRender = (renderer, scene, eye) => {
      if (!this.looking || !renderer.xr.isPresenting) return;
      // where it is, seen from this eye: the eye's own pose, carried by the visitor's movement
      seen.multiplyMatrices(this.rig.matrixWorld, eye.matrix).invert();
      if (!many) return this.note(name, a.setFromMatrixPosition(seen.multiply(object.matrixWorld)).distanceTo(b.setFromMatrixPosition(object.modelViewMatrix)));
      for (const [chip, room] of many()) this.note(name, a.setFromMatrixPosition(room).applyMatrix4(seen).distanceTo(b.setFromMatrixPosition(sent.multiplyMatrices(object.modelViewMatrix, chip))));
    };
  }
  note(name, d) {
    this.off.set(name, Math.max(this.off.get(name) || 0, d));
    if (d > WRONG && !this.told.has(name)) { this.told.add(name); console.error(`${name} is drawn ${Math.round(d * 1000)} mm from where it is`); }
  }
  get worst() { return Math.max(0, ...this.off.values()); }

  follow(name, texture) { this.panels.push({ name, texture, version: texture.version, since: 99, late: 0 }); }

  // ---- pace. now: the time the headset gives this frame. zone: where the visitor is, one of ZONES. coming: is he at the surface while molecules come off? script: the page's own work, in ms
  begin() { this.times.length = 0; this.last = 0; this.streak = 0; this.held = 0; this.skip = 3 * RATE; }     // the first seconds are loading
  frame(now, { visible, zone, coming, script, triangles, calls }) {
    const gap = this.last ? now - this.last : 0;
    this.last = now; this.looking = ++this.frames % 24 === 0 || this.closely > 0; this.coming = coming;
    if (this.closely > 0) this.closely--;
    if (!visible || gap > 1000) { this.times.length = 0; this.streak = 0; this.held = 0; return; }              // the Meta menu is open, not a slow frame
    this.times.push(now);
    while (this.times.length > 2 && now - this.times[0] > 1000) this.times.shift();
    const n = this.times.length - 1, span = now - this.times[0];
    this.fps = n > 0 ? Math.round(n * 1000 / span) : 0;
    this.longest = Math.round(this.times.reduce((m, t, i) => (i ? Math.max(m, t - this.times[i - 1]) : 0), 0));
    // held: seconds in a row, all of them at the surface with molecules coming off, in which no single second lost more than two frames
    const good = coming && span > 900 && n * 1000 / span > RATE - 2.6;
    if (!good) this.streak = 0; else if (!this.streak) this.streak = now;
    this.held = this.streak ? (now - this.streak) / 1000 : 0;

    for (const p of this.panels) { p.since++; if (p.texture.version !== p.version) { p.version = p.texture.version; p.since = 0; } }
    if (this.skip > 0) { this.skip--; return; }
    const late = gap > 1500 / RATE;
    for (const z of [this.zone[zone], ...(coming ? [this.zone.coming] : [])]) { z.n++; z.ms += gap; z.script += script; z.triangles = Math.max(z.triangles, triangles); z.calls = Math.max(z.calls, calls); if (late) z.late++; }
    if (late) for (const p of this.panels) if (p.since <= 2) p.late++;
  }

  zoneText(name) {
    const z = this.zone[name];
    return z.ms < 1000 ? `${ZONES[name]}: not tried` : `${ZONES[name]}: ${(z.n * 1000 / z.ms).toFixed(1)} fps for ${Math.round(z.ms / 1000)} s, ${z.late} late frames`;
  }

  // ---- the report
  facts() {
    if (this.known) return this.known;
    const gl = this.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), has = n => (gl.getExtension(n) ? 'yes' : 'no');
    this.before = Witness.read(BEFORE)?.text.split('\n\n---- ')[0];  // the page tested before this one kept its report here
    this.known = [
      `graphics: ${gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}`,
      `extensions: conservative depth ${has('EXT_conservative_depth')}, multiview ${has('OCULUS_multiview') === 'yes' ? 'yes' : has('OVR_multiview2')}, multisampled texture ${has('WEBGL_multisampled_render_to_texture')}, gpu timer ${has('EXT_disjoint_timer_query_webgl2')}`,
      `browser: ${navigator.userAgent}`,
    ];
    return this.known;
  }
  layer() {
    const l = this.renderer.xr.getBaseLayer?.(), s = this.renderer.xr.getSession();
    if (l) this.surface = `drawing surface: ${'textureWidth' in l ? `projection layer ${l.textureWidth} x ${l.textureHeight}, ${l.textureArrayLength || 1} deep` : `plain layer ${l.framebufferWidth} x ${l.framebufferHeight}`}, display ${s?.frameRate ? Math.round(s.frameRate) + ' Hz' : 'rate not given'}`;
  }

  short(check) {
    const e = window.ERRORS.total, w = this.worst;
    return `${check.count} of ${check.boxes.length} boxes. ${Object.keys(ZONES).map(k => this.zoneText(k)).join('. ')}. ${this.off.size ? (w > WRONG ? `Drawn up to ${Math.round(w * 1000)} mm from the true place` : 'Everything drawn in its true place') : 'Place not measured'}. ${e ? e + ' error' + (e > 1 ? 's' : '') : 'No errors'}.`;
  }
  report({ build, check, rows, ended, more = [] }) {
    const place = [...this.off].map(([k, d]) => `${k} ${(d * 1000).toFixed(1)} mm`).join(', '), each = f => Object.keys(ZONES).filter(k => this.zone[k].n > 72).map(k => `${k} ${f(this.zone[k])}`).join(', ') || 'not measured';
    return [
      `Tablet ${build}, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC${ended ? '' : ', still in VR'}`,
      this.short(check), '',
      ...check.boxes.map(b => `[${b.done ? 'x' : ' '}] ${b.text}`), '', ...more,
      `drawn against true place: ${place || 'not measured'}`,
      `late frames within two frames of a panel being redrawn: ${this.panels.map(p => `${p.name} ${p.late}`).join(', ')}`,
      `script in one frame: ${each(z => `${(z.script / z.n).toFixed(2)} ms`)}`,
      `most triangles in one frame, both eyes: ${each(z => `${Math.round(z.triangles / 1000)} thousand`)}`,
      `most draw calls in one frame, both eyes: ${each(z => z.calls)}`,
      this.surface || '', ...this.facts(), '',
      ...rows.map(([k, v]) => (k ? `${k}: ${v}` : v)), '',
      `errors in full: ${window.ERRORS.full.length || 'none'}`, ...window.ERRORS.full,
      ...(this.before ? ['', '---- results board, kept by this headset from before ----', this.before] : []),
    ].join('\n');
  }
  save(text, ended) { try { localStorage.setItem(KEEP, JSON.stringify({ text, ended })); } catch { /* no storage: the page still shows the report */ } }
  static read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
  static left() { return Witness.read(KEEP); }
}
