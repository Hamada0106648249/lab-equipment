// Controllers, tracked hands, mouse and touch screen: one common "pointer" for all of them.
import * as T from '../lib/three.min.js';
import { mat, C } from './gfx.js';
const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), q1 = new T.Quaternion(), m1 = new T.Matrix4(), m2 = new T.Matrix4(), UP = new T.Vector3(0, 1, 0);
const JOINTS = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip', ...['index', 'middle', 'ring', 'pinky'].flatMap(f => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(s => `${f}-finger-${s}`))];

class Pointer {
  constructor(app, i, kind) {
    this.app = app; this.i = i; this.kind = kind; this.src = null; this.active = false; this.down = false; this.side = null; this.held = null; this.hit = null; this.poking = null; this.near = 0; this.keys = new Set();
    this.o = new T.Vector3(); this.d = new T.Vector3(0, 0, -1); this.palm = new T.Object3D(); this.pinch = new T.Object3D(); this.tip = new T.Vector3(); this.tipOn = false; app.scene.add(this.palm, this.pinch);
    if (kind === 'xr') {
      const xr = app.renderer.xr; this.ray = xr.getController(i); this.grip = xr.getControllerGrip(i); this.hand = xr.getHand(i); app.rig.add(this.ray, this.grip, this.hand); this.squeeze = 0;
      this.ray.addEventListener('connected', e => { if (e.data.targetRayMode !== 'tracked-pointer') return; this.src = e.data; this.side = e.data.handedness; this.active = true; app.onDevice?.(e.data.hand ? 'hand' : 'controller'); });
      this.ray.addEventListener('disconnected', () => { this.src = null; this.active = false; this.down = false; this.keys.clear(); this.beam.visible = this.dot.visible = false; if (this.model) this.model.root.visible = false; });
      for (const k of ['select', 'squeeze']) { this.ray.addEventListener(k + 'start', () => this.start(k)); this.ray.addEventListener(k + 'end', () => this.end(k)); }
      const g = new T.CylinderGeometry(.0009, .0016, 1, 6, 1, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, -.5); this.beam = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: .55, toneMapped: false })); this.beam.visible = false; app.scene.add(this.beam);
    }
    this.dot = new T.Mesh(new T.RingGeometry(.004, .0075, 24), new T.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: .95, toneMapped: false, depthTest: false, side: T.DoubleSide })); this.dot.renderOrder = 30; this.dot.visible = false; app.scene.add(this.dot);
  }
  // trigger and grip both hold things: something falls only when both are released
  start(k) { this.keys.add(k); if (this.down) return; this.down = true; this.app.input.select(this); }
  end(k) { this.keys.delete(k); if (this.keys.size) return; this.down = false; this.app.input.release(this); }
  pulse(a = .5, ms = 35) { try { this.src?.gamepad?.hapticActuators?.[0]?.pulse?.(a, ms); } catch { } }
  get tracked() { return !!(this.src?.hand && this.hand.joints?.wrist?.visible); }
}

export class Input {
  constructor(app) {
    this.app = app; app.input = this; this.panels = []; this.targets = () => []; this.pads = () => []; this.pins = () => []; this.keys = new Set(); this.snapped = false; this.gloves = false; this.head = new T.Vector3(); this.headQ = new T.Quaternion();
    this.xr = [new Pointer(app, 0, 'xr'), new Pointer(app, 1, 'xr')]; this.mouse = new Pointer(app, 2, 'mouse'); this.mouse.active = true; this.look = { x: 0, y: 0 }; this.mouseXY = new T.Vector2(9, 9); this.desk(); this.rc = new T.Raycaster();
  }
  get pointers() { return this.app.renderer.xr.isPresenting ? this.xr.filter(p => p.active) : [this.mouse]; }

  // ---- hands: a skinned glove follows the tracked joints, or stored poses when a controller is used
  async loadHands(poses, gltf) {
    this.poses = poses; const shapes = {};
    for (const side of ['left', 'right']) {
      const g = await gltf.loadAsync(`data/hand_${side}.glb`), root = g.scene, mesh = root.getObjectByProperty('type', 'SkinnedMesh'), bones = JOINTS.map(n => root.getObjectByName(n)); mesh.material = mat({ color: 0xc9d3d6, vcol: false, rough: .6 }); mesh.frustumCulled = false; root.visible = false; this.app.rig.add(root); shapes[side] = { root, mesh, bones }; bones[0].add(this.sleeve());
      const S = new T.Matrix4().makeScale(-1, 1, 1), P = {}; for (const [k, p] of Object.entries(poses)) P[k] = JOINTS.map(j => { const M = new T.Matrix4().fromArray(p[j]); if (side === 'right') M.premultiply(S).multiply(S); const a = new T.Vector3(), b = new T.Quaternion(); M.decompose(a, b, v1); return [a, b]; }); shapes[side].P = P;
    }
    this.hands = shapes; this.setGloves(this.gloves);
  }
  // cuff and sleeve of the laboratory coat; it fades out towards the elbow
  sleeve() {
    const n = 28, R = [[-.012, .0318, 1], [-.007, .0346, 1], [.016, .0352, 1], [.019, .034, 1], [.045, .0365, 1], [.08, .0392, 1], [.115, .0405, .55], [.15, .0425, 0]], P = [], N = [], I = [], A = [];
    R.forEach(([z, r, a0], i) => { for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI, f = i > 3 ? 1 + .03 * Math.sin(a * 3 + i * 1.7) + .018 * Math.sin(a * 7 + i) : 1; P.push(Math.cos(a) * r * 1.08 * f, Math.sin(a) * r * .88 * f + .001, z); N.push(Math.cos(a), Math.sin(a), i > 3 ? .12 * Math.sin(a * 5 + i * 2) : 0); A.push(a0, 0); if (i && j < n) { const q = i * (n + 1) + j; I.push(q - n - 1, q - n, q, q - n, q + 1, q); } } });
    const c = P.length / 3; P.push(0, .001, .082); N.push(0, 0, 1); A.push(1, 0); for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI; P.push(Math.cos(a) * .0392 * 1.08, Math.sin(a) * .0392 * .88 + .001, .082); N.push(Math.cos(a) * .5, Math.sin(a) * .5, .8); A.push(1, 0); if (j < n) I.unshift(c, c + 1 + j, c + 2 + j); }   // closes the sleeve when it is seen from behind
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); b.setAttribute('aUv', new T.Float32BufferAttribute(A, 2)); b.setIndex(I); const m = new T.Mesh(b, mat({ color: 0xeef0ef, vcol: false, rough: .92, fade: true })); m.material.depthWrite = true; m.frustumCulled = false; m.renderOrder = 45;
    // the logo on the sleeve
    const p = [], q = [], u = [], ix = [], k = 8; for (let i = 0; i <= k; i++) for (const [z, r, v] of [[.042, .0384, 840], [.0775, .0412, 980]]) { const a = Math.PI / 2 - (i / k - .5) * .78; p.push(Math.cos(a) * r * 1.08, Math.sin(a) * r * .88 + .0012, z); q.push(Math.cos(a), Math.sin(a), 0); u.push((17 + 126 * i / k) / 2048, v / 2048); if (i < k && v === 840) { const e = i * 2; ix.push(e, e + 1, e + 2, e + 2, e + 1, e + 3); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q, 3)); g.setAttribute('aUv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); const t = new T.Mesh(g, mat({ map: this.app.world.tex.labels, vcol: false, color: 0xf6f8f7, rough: .9 })); t.frustumCulled = false; m.add(t); return m;
  }
  setGloves(on) { this.gloves = on; if (!this.hands) return; for (const h of Object.values(this.hands)) { h.mesh.material.uniforms.tint.value.set(on ? 0x3a78dc : 0xd2dcdf); h.mesh.material.uniforms.rough.value = on ? .42 : .7; } }
  pose(p, dt) {
    const H = this.hands?.[p.side]; if (!H) return; if (p.model !== H) { if (p.model) p.model.root.visible = false; p.model = H; } H.root.visible = true;
    if (p.tracked) {
      H.root.matrixAutoUpdate = true; if (H.root.parent !== this.app.rig) this.app.rig.add(H.root); H.root.position.set(0, 0, 0); H.root.quaternion.identity(); const J = p.hand.joints;
      JOINTS.forEach((n, i) => { const j = J[n]; if (j && H.bones[i]) { H.bones[i].position.copy(j.position); H.bones[i].quaternion.copy(j.quaternion); } });
      const w = n => J[n].getWorldPosition(new T.Vector3()), W = w('wrist'), im = w('index-finger-phalanx-proximal'), pm = w('pinky-finger-phalanx-proximal'), mm = w('middle-finger-phalanx-proximal'), it = w('index-finger-tip'), tt = w('thumb-tip');
      const zA = v1.copy(pm).sub(im).normalize(), fw = v2.copy(mm).sub(W); fw.addScaledVector(zA, -fw.dot(zA)).normalize(); const xA = v3.crossVectors(fw.clone().negate(), zA); m1.makeBasis(xA, new T.Vector3().crossVectors(zA, xA), zA); q1.setFromRotationMatrix(m1); const k = 1 - Math.exp(-dt * 22);
      const down = v2.crossVectors(zA, fw).multiplyScalar(p.side === 'right' ? 1 : -1); p.palm.position.copy(mm).lerp(W, .25).addScaledVector(down, .032); p.palm.quaternion.slerp(q1, k); p.pinch.position.copy(it).lerp(tt, .5); p.pinch.quaternion.slerp(q1, k); p.tip.copy(it); p.tipOn = true;
    } else {
      const g = p.grip; if (H.root.parent !== g) { g.add(H.root); H.root.position.set(0, 0, 0); H.root.quaternion.identity(); } const gp = p.src?.gamepad, b = gp?.buttons || [], want = p.held ? 1 : Math.max(b[0]?.value || 0, b[1]?.value || 0), pt = !p.held && p.poke ? 1 : 0; p.sq = (p.sq ?? 0) + (want - (p.sq ?? 0)) * (1 - Math.exp(-dt * 20)); p.pk = (p.pk ?? 0) + (pt - (p.pk ?? 0)) * (1 - Math.exp(-dt * 14));
      const A = H.P.relaxed, B = H.P.pinch, D = H.P.point; JOINTS.forEach((n, i) => { const o = H.bones[i]; if (!o) return; o.position.copy(A[i][0]).lerp(B[i][0], p.sq).lerp(D[i][0], p.pk); o.quaternion.copy(A[i][1]).slerp(B[i][1], p.sq).slerp(D[i][1], p.pk); });
      g.updateWorldMatrix(true, false); g.getWorldPosition(p.palm.position); g.getWorldQuaternion(p.palm.quaternion); p.pinch.quaternion.copy(p.palm.quaternion); p.pinch.position.copy(H.bones[9].position).lerp(H.bones[4].position, .5).applyMatrix4(g.matrixWorld); p.tip.copy(H.bones[9].position).applyMatrix4(g.matrixWorld); p.tipOn = true;
    }
  }

  // the window that is open in front of the student; while the tutor explains, the other screens do not react
  get front() { const M = this.app.menu, Q = this.app.tutor; return M?.mesh.visible ? M : Q?.live && Q.mesh.visible ? Q : null; }
  shuts(n) { const f = this.front; return !!f && f === this.app.tutor && n !== f; }
  // ---- what is the pointer aiming at
  cast(p) {
    let best = null; const see = (d, h) => { if (!best || d < best.dist) best = { dist: d, ...h }; }, front = this.front;      // a window in front comes first: the ray reaches it past a monitor or a bottle
    for (const n of this.panels) { if (this.shuts(n)) continue;
      if (!n.live || !n.mesh.visible || !n.shown?.() && n.shown) continue; n.mesh.updateWorldMatrix(true, false); m2.copy(n.mesh.matrixWorld).invert(); v1.copy(p.o).applyMatrix4(m2); v2.copy(p.d).transformDirection(m2); if (v2.z >= -1e-4 || v1.z <= 0) continue; const t = -v1.z / v2.z, x = v1.x + v2.x * t, y = v1.y + v2.y * t;
      if (Math.abs(x) <= n.wm / 2 && Math.abs(y) <= n.hm / 2) { const h = { type: 'panel', panel: n, u: x / n.wm + .5, v: y / n.hm + .5, point: v3.copy(p.o).addScaledVector(p.d, t).clone() }; if (n === front) return { dist: t, front: true, ...h }; see(t, h); }
    }
    const sph = (list, type, grow) => { let b = null; for (const g of list) { v1.copy(g.pos()).sub(p.o); const t = v1.dot(p.d); if (t < .02) continue; const perp = Math.sqrt(Math.max(0, v1.lengthSq() - t * t)), R = g.r + grow * t; if (perp < R && (!b || perp / R < b.s)) b = { s: perp / R, dist: Math.max(.03, t - g.r * .5), type, item: g, point: g.pos().clone() }; } return b; };
    const a = sph(this.targets(), 'target', p.kind === 'mouse' ? .012 : .02); if (a && (!best || a.dist < best.dist + .25)) best = a;
    if (!best || best.dist > 1.2) { const b = sph(this.pins(), 'pin', .02); if (b && (!best || b.dist < best.dist + .1)) best = b; }
    if (!best && p.d.y < -.05) { const t = -p.o.y / p.d.y; v1.copy(p.o).addScaledVector(p.d, t); for (const g of this.pads()) if (Math.hypot(v1.x - g.x, v1.z - g.z) < .36) see(t, { type: 'pad', pad: g, point: v1.clone() }); }
    // doors, drawers, stools and loose objects; the experiment always comes first
    if (this.app.props && !p.prop && !p.held && best?.type !== 'target') { const pin = best?.type === 'pin', q = this.app.props.cast(p.o, p.d, best && !pin && best.type !== 'pad' ? best.dist : 4.5); if (q) { if (pin) best.also = q; else if (!best || q.dist < best.dist - .02 && !(best.type === 'pad' && this.app.lab.goal === best.pad.id)) best = q; } }
    return best;
  }
  select(p) {
    this.app.audio?.unlock(); const h = p.hit, R = this.app.props; this.app.onSelect?.(p, h); if (p.prop) { if (p.kind === 'mouse') R.drop(p); return; }
    if (R && p.kind === 'xr' && !p.held && h?.type !== 'target' && !h?.front) { const n = R.nearest(p.pinch.position, p); if (n) return R.take(n, p, false); }
    if (!h) return; if (h.type === 'part' || h.also) return R.take((h.also || h).part, p, true);
    if (h.type === 'panel') { const b = h.panel.at(h.u, h.v); if (b) { p.pulse(.5, 30); this.app.audio?.sfx('click', .5); h.panel.press(b); } }
    else if (h.type === 'target') { if (!h.item.hold) { p.pulse(.6, 40); h.item.fire(p); } else p.holding = h.item; }
    else if (h.type === 'pad') { p.pulse(.4, 30); h.pad.go(); }
    else if (h.type === 'pin') h.item.fire?.(p);
  }
  release(p) { p.holding = null; if (p.prop && p.kind === 'xr') this.app.props.drop(p); }

  update(dt) {
    const app = this.app, xr = app.renderer.xr.isPresenting; app.camera.getWorldPosition(this.head); app.camera.getWorldQuaternion(this.headQ);
    if (!xr) this.walk(dt); else this.sticks(dt);
    if (!xr) for (const p of this.xr) { p.beam.visible = p.dot.visible = false; if (p.model) p.model.root.visible = false; }
    for (const p of this.pointers) {
      if (p.kind === 'xr') { p.ray.updateWorldMatrix(true, false); p.o.setFromMatrixPosition(p.ray.matrixWorld); p.d.set(0, 0, -1).transformDirection(p.ray.matrixWorld); this.pose(p, dt); }
      else { this.rc.setFromCamera(this.mouseXY, app.camera); p.o.copy(this.rc.ray.origin); p.d.copy(this.rc.ray.direction); p.palm.position.set(.2, -.15, -.52).applyQuaternion(this.headQ).add(this.head); p.palm.quaternion.setFromAxisAngle(v1.set(1, 0, 0), Math.PI / 2 - .2).premultiply(q1.setFromAxisAngle(UP, app.camera.rotation.y)); p.pinch.position.copy(p.palm.position).addScaledVector(UP, .03); p.pinch.quaternion.copy(p.palm.quaternion); p.tipOn = false; }
      const h = p.hit = this.cast(p), at = h?.type === 'panel' ? h.panel : null, over = at ? at.at(h.u, h.v) : null, id = over?.id ?? null; if (p.scr !== at || p.scrId !== id) { const old = p.scr; p.scr = at; p.scrId = id; if (old && old !== at) this.glow(old); if (at && this.glow(at, p) && over) p.pulse(.12, 12); }
      if (p.lastItem !== (h?.item || h?.pad || h?.part)) { p.lastItem = h?.item || h?.pad || h?.part; if (p.lastItem) p.pulse(.15, 14); }
      const useful = h && (h.type !== 'panel' || true); p.dot.visible = !!useful && p.kind === 'xr' && !(h.type === 'target') && !p.prop; if (useful) { p.dot.position.copy(h.point).addScaledVector(p.d, -.006); p.dot.lookAt(this.head); p.dot.scale.setScalar(Math.max(.7, h.dist)); }
      if (p.beam) { p.beam.visible = p.active && !p.poke && !p.prop; p.beam.position.copy(p.o).addScaledVector(p.d, .05); p.beam.quaternion.setFromUnitVectors(v1.set(0, 0, -1), p.d); p.beam.scale.set(1, 1, Math.max(.02, (h ? h.dist : .55) - .05)); p.beam.material.opacity = h ? .6 : .16; }
      if (h?.type === 'target' && h.item.hold && p.down && p.holding === h.item) h.item.tick(dt, p); else if (p.holding && p.down && p.holding.sticky) p.holding.tick(dt, p);
      this.touch(p, dt);
    }
    document.body.style.cursor = !xr && this.mouse.hit && (this.mouse.hit.type !== 'panel' || this.mouse.hit.panel.at(this.mouse.hit.u, this.mouse.hit.v)) ? 'pointer' : 'default';
  }
  // two hands can point at one screen: the button under the hand that moved last lights up. A screen is drawn again only when this changes
  glow(n, p) { const q = p?.scrId != null ? p : this.pointers.find(q => q.scr === n && q.scrId != null); return n.hover(q ? q.scrId : null); }
  // fingertip on a screen button, or hand (or held tool) brought close to a target
  touch(p, dt) {
    p.poke = false; if (!p.tipOn) return;
    for (const n of this.panels) {
      if (!n.live || !n.mesh.visible || this.shuts(n)) continue; m2.copy(n.mesh.matrixWorld).invert(); v1.copy(p.tip).applyMatrix4(m2); if (Math.abs(v1.x) > n.wm / 2 || Math.abs(v1.y) > n.hm / 2 || v1.z < -.06 || v1.z > .1) { if (p.poking === n) p.poking = null; continue; } p.poke = true;
      if (p.poking !== n && v1.z < .004) { p.poking = n; const b = n.at(v1.x / n.wm + .5, v1.y / n.hm + .5); if (b) { p.pulse(.6, 35); this.app.audio?.sfx('click', .5); n.press(b); } } else if (p.poking === n && v1.z > .018) p.poking = null;
    }
    if (p.prop) return; let best = null; for (const g of this.targets()) { if (g.hold && !p.down) continue; const ref = p.held?.tipWorld ? p.held.tipWorld(v2) : g.kind === 'press' ? v2.copy(p.tip) : v2.copy(p.pinch.position), d = ref.distanceTo(g.touchPos ? g.touchPos() : g.pos()); if (d < (g.kind === 'press' ? .022 : .055) + (p.held ? .015 : 0) && (!best || d < best.d)) best = { d, g }; }
    if (best && best.g === p.nearItem) { p.near += dt; if (best.g.hold) { best.g.tick(dt, p); } else if (p.near > (best.g.kind === 'grab' ? .3 : .16) && !best.g.fired && (p.held || best.g.kind !== 'choice')) { p.near = -1; p.pulse(.6, 40); best.g.fire(p); } } else { p.nearItem = best?.g || null; p.near = 0; }
  }

  // ---- moving about
  clampTo(x, z) {
    // through the open door into the corridor and back
    const D = this.app.props?.door, open = D?.x > .85, hall = this.head.z > 4.15; if (D && z > 3.75 && (hall || open && x > 2.8 && x < 3.7)) { if (z < 4.3) { if (!open && hall) return [Math.max(1.95, Math.min(4.5, x)), 4.3]; return [Math.max(2.98, Math.min(3.5, x)), z]; } return [Math.max(1.95, Math.min(x > 3.4 && open && z < 5.2 ? 3.45 : 4.5, x)), Math.min(5.85, z)]; }
    for (const [a, b, c, d] of this.app.solids || []) if (x > a && x < b && z > c && z < d) { const k = [x - a, b - x, z - c, d - z], i = k.indexOf(Math.min(...k)); if (i === 0) x = a; else if (i === 1) x = b; else if (i === 2) z = c; else z = d; } return [Math.max(-3.95, Math.min(3.95, x)), Math.max(-2.3, Math.min(3.75, z))];
  }
  shift(dx, dz) { const h = this.head, [x, z] = this.clampTo(h.x + dx, h.z + dz), r = this.app.rig; if (this.app.renderer.xr.isPresenting) { r.position.x += x - h.x; r.position.z += z - h.z; } else { this.app.camera.position.x += x - h.x; this.app.camera.position.z += z - h.z; } }
  sticks(dt) {
    for (const p of this.xr) {
      const a = p.src?.gamepad?.axes; if (!a || a.length < 4 || p.src.hand) continue; const mb = [4, 5].some(i => p.src.gamepad.buttons[i]?.pressed); if (mb && !p.mb) this.app.menu.toggle(); p.mb = mb; const x = Math.abs(a[2]) > .2 ? a[2] : 0, y = Math.abs(a[3]) > .2 ? a[3] : 0;
      if (p.side === 'right') { if (Math.abs(x) < .4) this.snapped = false; else if (Math.abs(x) > .7 && !this.snapped) { this.snapped = true; this.turn(-Math.sign(x) * Math.PI / 6); } }
      else if (x || y) { v1.set(0, 0, -1).applyQuaternion(this.headQ).setY(0).normalize(); v2.crossVectors(v1, UP); const s = 1.5 * dt; this.shift((v2.x * x - v1.x * y) * s, (v2.z * x - v1.z * y) * s); }
    }
  }
  turn(a) { const r = this.app.rig; v1.copy(r.position).sub(this.head).setY(0).applyAxisAngle(UP, a).add(this.head); r.position.x = v1.x; r.position.z = v1.z; r.rotation.y += a; r.updateMatrixWorld(true); }
  // stand at x,z looking towards yaw (0 = north)
  place(x, z, yaw, pitch = -.2) {
    const { rig, camera } = this.app;
    if (this.app.renderer.xr.isPresenting) { const f = v1.set(0, 0, -1).applyQuaternion(camera.quaternion), a = yaw - Math.atan2(-f.x, -f.z); v2.copy(camera.position).setY(0).applyAxisAngle(UP, a); rig.rotation.set(0, a, 0); rig.position.set(x - v2.x, rig.position.y, z - v2.z); rig.updateMatrixWorld(true); }
    else { rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.position.set(x, 1.62, z); camera.rotation.set(pitch, yaw, 0); }
  }
  walk(dt) {
    const k = this.keys, on = (...a) => a.some(c => k.has(c)) ? 1 : 0, f = on('w', 'arrowup') - on('s', 'arrowdown'), r = on('d', 'arrowright') - on('a', 'arrowleft'); if (!f && !r) return; const y = this.app.camera.rotation.y, s = 1.9 * dt; this.shift((r * Math.cos(y) - f * Math.sin(y)) * s, (-r * Math.sin(y) - f * Math.cos(y)) * s);
  }
  desk() {
    const el = this.app.renderer.domElement, m = this.mouse, cam = this.app.camera; let at = null, moved = 0; const set = e => this.mouseXY.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    el.addEventListener('pointerdown', e => { set(e); at = [e.clientX, e.clientY]; moved = 0; el.setPointerCapture(e.pointerId); this.app.audio?.unlock(); this.update(0); if (m.hit?.type === 'target' && m.hit.item.hold) { m.down = true; m.holding = m.hit.item; } });
    el.addEventListener('pointermove', e => { set(e); if (!at || m.holding) return; const dx = e.clientX - at[0], dy = e.clientY - at[1]; moved += Math.abs(dx) + Math.abs(dy); cam.rotation.y += dx * .0032; cam.rotation.x = T.MathUtils.clamp(cam.rotation.x + dy * .0032, -1.35, 1.25); at = [e.clientX, e.clientY]; });
    const up = () => { if (at && moved < 7 && !m.holding && !this.app.renderer.xr.isPresenting) this.select(m); m.down = false; m.holding = null; at = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { at = null; m.down = false; m.holding = null; });
    addEventListener('keydown', e => { if (!e.ctrlKey && !e.metaKey) this.keys.add(e.key.toLowerCase()); }); addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => this.keys.clear());
    el.addEventListener('wheel', e => { const a = cam.rotation.y, s = -e.deltaY * .0012; this.shift(-Math.sin(a) * s, -Math.cos(a) * s); }, { passive: true });
  }
}
