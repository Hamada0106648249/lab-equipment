// What the headset really did, written down so that it can be sent back. An emulator cannot answer these questions.
//   place   is each thing drawn where it is? Build M2.4 passed every test and drew the controllers 1.1 m away.
//   pace    real frames: far from the receptor, close to it, and close to it with the pocket open
//   report  the whole visit as plain text, with every error in full. It is kept if the page dies.
import * as THREE from 'three';

const KEEP = 'dock test report', BEFORE = 'receptor test report', RATE = 72, WRONG = 0.005;    // metres; a thing drawn further off than this is an error
const ZONES = { far: 'From a distance', close: 'Close to the receptor', pocket: 'Close, with the pocket open' };
const seen = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3();

export class Witness {
  constructor({ renderer, rig }) {
    this.renderer = renderer; this.rig = rig;
    this.off = new Map(); this.told = new Set(); this.looking = false; this.frames = 0;
    this.fps = 0; this.longest = 0; this.held = 0;
    this.times = []; this.last = 0; this.streak = 0;
    this.zone = Object.fromEntries(Object.keys(ZONES).map(k => [k, { n: 0, ms: 0, late: 0 }]));
    this.textures = []; this.versions = []; this.sinceDrawing = 99; this.lateAfterDrawing = 0;
  }

  // ---- place. Called by three.js straight after the object is drawn, once for each eye.
  watch(object, name) {
    object.onAfterRender = (renderer, scene, eye) => {
      if (!this.looking || !renderer.xr.isPresenting) return;
      // where it is, seen from this eye: the eye's own pose, carried by the visitor's movement
      seen.multiplyMatrices(this.rig.matrixWorld, eye.matrix).invert().multiply(object.matrixWorld);
      const d = a.setFromMatrixPosition(seen).distanceTo(b.setFromMatrixPosition(object.modelViewMatrix));
      this.off.set(name, Math.max(this.off.get(name) || 0, d));
      if (d > WRONG && !this.told.has(name)) { this.told.add(name); console.error(`${name} is drawn ${Math.round(d * 1000)} mm from where it is`); }
    };
  }
  get worst() { return Math.max(0, ...this.off.values()); }

  // ---- pace. now: the time the headset gives this frame. zone: where the visitor is, one of ZONES
  begin() { this.times.length = 0; this.last = 0; this.streak = 0; this.held = 0; this.skip = 3 * RATE; }     // the first seconds are loading
  frame(now, { visible, zone }) {
    const gap = this.last ? now - this.last : 0;
    this.last = now; this.looking = ++this.frames % 24 === 0;
    if (!visible || gap > 1000) { this.times.length = 0; this.streak = 0; this.held = 0; return; }              // the Meta menu is open, not a slow frame
    this.times.push(now);
    while (this.times.length > 2 && now - this.times[0] > 1000) this.times.shift();
    const n = this.times.length - 1, span = now - this.times[0];
    this.fps = n > 0 ? Math.round(n * 1000 / span) : 0;
    this.longest = Math.round(this.times.reduce((m, t, i) => (i ? Math.max(m, t - this.times[i - 1]) : 0), 0));
    // held: seconds in a row in which no single second lost more than two frames
    const good = span > 900 && n * 1000 / span > RATE - 2.6;
    if (!good) this.streak = 0; else if (!this.streak) this.streak = this.times[0];
    this.held = this.streak ? (now - this.streak) / 1000 : 0;

    this.sinceDrawing++;
    this.textures.forEach((t, i) => { if (t.version !== this.versions[i]) { this.versions[i] = t.version; this.sinceDrawing = 0; } });
    if (this.skip > 0) { this.skip--; return; }
    const z = this.zone[zone], late = gap > 1500 / RATE;
    z.n++; z.ms += gap; if (late) { z.late++; if (this.sinceDrawing <= 2) this.lateAfterDrawing++; }
  }

  zoneText(name) {
    const z = this.zone[name];
    return z.ms < 1000 ? `${ZONES[name]}: not tried` : `${ZONES[name]}: ${(z.n * 1000 / z.ms).toFixed(1)} fps for ${Math.round(z.ms / 1000)} s, ${z.late} late frames`;
  }

  // ---- the report
  facts() {
    if (this.known) return this.known;
    const gl = this.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), has = n => (gl.getExtension(n) ? 'yes' : 'no');
    this.before = Witness.read(BEFORE)?.text;                        // the page tested before this one kept its report here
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
    const place = [...this.off].map(([k, d]) => `${k} ${(d * 1000).toFixed(1)} mm`).join(', ');
    return [
      `Carazolol by hand ${build}, ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC${ended ? '' : ', still in VR'}`,
      this.short(check), '',
      ...check.boxes.map(b => `[${b.done ? 'x' : ' '}] ${b.text}`), '', ...more,
      `drawn against true place: ${place || 'not measured'}`,
      `late frames within two frames of a panel being redrawn: ${this.lateAfterDrawing}`,
      this.surface || '', ...this.facts(), '',
      ...rows.map(([k, v]) => (k ? `${k}: ${v}` : v)), '',
      `errors in full: ${window.ERRORS.full.length || 'none'}`, ...window.ERRORS.full,
      ...(this.before ? ['', '---- the receptor test, kept by this headset from before ----', this.before] : []),
    ].join('\n');
  }
  save(text, ended) { try { localStorage.setItem(KEEP, JSON.stringify({ text, ended })); } catch { /* no storage: the page still shows the report */ } }
  static read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
  static left() { return Witness.read(KEEP); }
}
