// Milestone 2: the binding pocket, one station end to end.
// The interaction layer is the one you already tested on the headset in Milestone 1, imported unchanged.
import * as THREE from 'three';
import { Input } from '../m1-2/input.js';
import { Grabber } from '../m1-2/grab.js';
import { Walker } from '../m1-2/walk.js';
import { INTERACTIVE, register } from '../m1-2/interactive.js';
import { checkPanel, before } from '../m1-2/panel.js';
import { Diagnostics } from '../m1-2/diagnostics.js';
import { unlock, click } from '../m1-2/sound.js';
import { loadStation, buildStation, ligand, helixOf, HELIX, GREY } from './pocket.js';
import { makeScorer, calibrate, rmsd, poseOf } from './dock.js';
import { grid } from './mol.js';
import { StepPanel, WristBar, BoardPanel, Tag } from './panels.js';
import { STEPS, NOTES, HELIX_NOTE } from './story.js';
import { DeviceCheck } from './check.js';

const BUILD = window.BUILD, SPACE = 'local-floor';
const SESSION = { optionalFeatures: [SPACE, 'bounded-floor', 'layers', 'hand-tracking'] };
const SCALE = { wide: 0.030, close: 0.090 };                        // metres per angstrom
const PLAY = 3.2, UP = new THREE.Vector3(0, 1, 0), $ = id => document.getElementById(id);
const PANEL = { angle: 0.55, distance: 1.15, drop: 0.42 };    // to the left, clear of the line to the pocket
const SIDE = { angle: -0.8, distance: 1.2, drop: 0.16 };      // diagnostics to the right
const CHECK = { angle: -1.05, distance: 1.0, drop: 0.58 };    // the device check, low on the right, out of the way of the step panel
const tell = (t, tone = '') => { $('note').textContent = t; $('note').className = tone; };

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('s-gl').textContent = 'off'; $('s-gl').className = 'bad'; tell('This browser cannot draw 3D graphics. Open the page in the Quest 3 Browser.', 'bad'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;                    // ACES desaturates and the author asked for vivid colour
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType(SPACE);
renderer.xr.setFramebufferScaleFactor(1.15);
renderer.xr.setFoveation(0.3);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.03, 120);
const rig = new THREE.Group(); rig.name = 'visitor'; rig.add(camera);
const world = new THREE.Group(); world.name = 'world';
scene.add(rig, world);
const head = { position: new THREE.Vector3(0, 1.6, 0), quaternion: new THREE.Quaternion(), yaw: 0, height: 0 };

// the sky the molecule shaders also sample, so the background and the reflections agree
scene.background = new THREE.Color(0x16222c);
{
  const g = new THREE.SphereGeometry(60, 32, 16), p = g.attributes.position, c = [], lo = new THREE.Color(0x121c25), hi = new THREE.Color(0x9fc4d8), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { t.lerpColors(lo, hi, THREE.MathUtils.smoothstep(p.getY(i) / 60, -0.85, 0.6)); c.push(t.r, t.g, t.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false, depthWrite: false }));
  dome.renderOrder = -1; dome.name = 'sky'; scene.add(dome);
}
const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x24323c, toneMapped: false }));
floor.name = 'floor'; register(floor, { kind: 'floor', name: 'floor' }); world.add(floor);
const ring = new THREE.Mesh(new THREE.RingGeometry(PLAY - 0.02, PLAY + 0.02, 128).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x5d8796, toneMapped: false }));
ring.position.y = 0.004; world.add(ring);

// ---- the station
const data = await loadStation();
const station = buildStation(data, { scale: SCALE.wide });
const { model, meta } = station;
world.add(model);
const POCKET = new THREE.Vector3(...meta.pocket.centre);
// the structure's z axis is the membrane normal, so the model stands upright in the room
model.rotation.x = -Math.PI / 2;
// and its cytoplasmic tip rests just clear of the floor
model.position.set(0, 1.12 - meta.pocket.centre[2] * SCALE.wide, -2.05);  // the pocket at hand height, the membrane below the eyes

const nameOf = new Map();                                            // residue number to the label a student reads
for (const r of meta.pocket.residues) nameOf.set(r.resi, r.resn[0] + r.resn.slice(1, 3).toLowerCase() + r.resi);
const protGrid = grid(station.protein, 6);
const residueAt = p => {                                             // what you are pointing at, from the hit point
  const l = model.worldToLocal(p.clone());
  let best = null, bd = 9;
  for (const i of protGrid.near(l.x, l.y, l.z, 6)) {
    const a = station.protein[i], d = Math.hypot(a.x - l.x, a.y - l.y, a.z - l.z);
    if (d < bd) { bd = d; best = a; }
  }
  return best;
};
const label = a => a.resn[0] + a.resn.slice(1, 3).toLowerCase() + a.resi;

const score = makeScorer(station.protein, { centre: meta.pocket.centre });
calibrate(score(data.carazolol).raw);
const CRYSTAL_POSE = data.carazolol.map(a => ({ x: a.x, y: a.y, z: a.z }));

for (const a of data.bisoprolol) { a.x += POCKET.x; a.y += POCKET.y; a.z += POCKET.z; }
const LIG = {
  carazolol: ligand(data.carazolol, { name: 'carazolol', carbon: 0xf0f3f5 }),
  bisoprolol: ligand(data.bisoprolol, { name: 'bisoprolol', carbon: 0xffd9a0 }),
};
// clear of the lipid collar, so the molecule waiting for you is neither buried nor hidden
const grabA = new THREE.Vector3(), grabB = new THREE.Vector3();
const START = { carazolol: new THREE.Vector3(46, -12, 6), bisoprolol: new THREE.Vector3(46, -12, 6) };
for (const [key, g] of Object.entries(LIG)) {
  g.position.copy(g.userData.origin).add(START[key]);
  g.userData.home = { p: g.position.clone(), q: g.quaternion.clone() };
  g.visible = false;
  model.add(g);
  register(g, {
    kind: 'ligand', name: key, grabbable: true, minScale: 1, maxScale: 1,
    // taken from across the room, the molecule comes to the hand. Carrying it at arm's length from three
    // metres away would mean walking it in sideways, which is not how anyone wants to place a ligand.
    onGrab: slot => {
      held = key;
      const reach = g.getWorldPosition(grabA).distanceTo(slot.controller.getWorldPosition(grabB));
      if (reach > 0.45 && g.parent === slot.controller) g.position.set(0, -0.04, -0.33);
      dev.mark('grab');
      click('grab');
    },
    onRelease: () => { held = null; click('drop'); },
  });
}
register(station.receptor, { kind: 'receptor', name: 'receptor' });
register(station.membrane, { kind: 'membrane', name: 'lipid bilayer' });

// ---- panels
const board = new BoardPanel(await fetch('../data/docking.json').then(r => r.json()).catch(() => null));
const step = new StepPanel({
  back: () => { dev.mark('button'); go(at - 1); }, next: () => { dev.mark('button'); go(at + 1); },
  compare: () => { comparing = !comparing; station.crystal.visible = comparing && STEPS[at].ligand === 'carazolol'; step.setComparing(comparing); },
  reset: () => resetLigand(),
});
const wrist = new WristBar(() => { names = !names; wrist.setLabels(names); paintNames(); });
const tip = new Tag(scene, { width: 0.26, px: 460 });
const note = new Tag(scene, { width: 0.42, px: 640, full: true });
scene.add(step.object, board.object, wrist.object);
board.show(false);
for (const f of [...checkPanel(step), ...checkPanel(wrist), ...checkPanel(board)]) console.error(f);

const dev = new DeviceCheck(() => pace);
scene.add(dev.object);
for (const f of checkPanel(dev)) console.error(f);

const diagnostics = new Diagnostics(() => ({
  build: BUILD, session: renderer.xr.getSession(), space: SPACE, input, height: head.height, raised: rig.position.y, ...pace,
  module: 'binding pocket', station: STEPS[at].id, step: `${at + 1} of ${STEPS.length}`,
}));
scene.add(diagnostics.object);
diagnostics.show(false);

// ---- input, grabbing, walking
let held = null, comparing = false, names = false, at = 0, startedAt = null;
const input = new Input({
  renderer, rig, scene, profiles: new URL('../lib/profiles', import.meta.url).href,
  on: {
    trigger: (slot, hit) => { if (hit?.spec.onSelect) click('press'); openNote(hit); if (slot.isHand) grabber.start(slot); },
    triggerEnd: slot => { if (slot.isHand) grabber.end(slot); },
    grip: slot => grabber.start(slot), gripEnd: slot => grabber.end(slot), lost: slot => grabber.end(slot),
    button: name => {
      if (name === 'A' || name === 'X') { const v = !step.visible; step.show(v); if (v) place(step, PANEL); }
      if (name === 'B' || name === 'Y') { const v = !diagnostics.visible; diagnostics.show(v); if (v) place(diagnostics, SIDE); }
    },
  },
});
const grabber = new Grabber({ input, rig, world });
const walker = new Walker({ rig, input, head, scene, radius: PLAY });

const place = (p, spot) => p.bring(head, spot);
function resetLigand() {
  const g = LIG[STEPS[at].ligand]; if (!g) return;
  for (const s of input.slots) if (s.holding === g) grabber.end(s);
  g.position.copy(g.userData.home.p); g.quaternion.copy(g.userData.home.q);
  touched = false; click('drop');
}

// ---- notes: one at a time, opened with the trigger, closed by opening another or by pointing at nothing
let noteFor = null;
function openNote(hit) {
  if (!hit) { noteFor = null; note.show(false); return; }
  const o = hit.object, kind = o.userData.interaction.kind;
  let key = null, title = null, body = null;
  if (kind === 'receptor') {
    const a = residueAt(hit.point);
    const h = a ? helixOf(meta, a.resi) : -1;
    key = a ? label(a) : 'receptor';
    [title, body] = NOTES[key] || (h >= 0 ? HELIX_NOTE(h + 1) : NOTES.receptor);
    if (!NOTES[key] && a) { title = label(a); body = pocketLine(a) || (h >= 0 ? HELIX_NOTE(h + 1)[1] : NOTES.receptor[1]); }
  } else if (kind === 'membrane') [title, body] = NOTES.membrane;
  else if (kind === 'ligand') [title, body] = NOTES[o.name] || [o.name, ''];
  else if (o === station.crystal) [title, body] = NOTES.crystal;
  else { noteFor = null; note.show(false); return; }
  noteFor = title; note.set(title, body); note.at(hit.point, head.position, 1.1); note.show(true);
  dev.mark('note');
}
const pocketLine = a => {
  const r = meta.pocket.residues.find(r => r.resi === a.resi);
  return r ? `Part of the pocket lining. Its nearest atom comes ${r.d.toFixed(2)} angstrom from the ligand in this structure.` : null;
};

// ---- names pinned on, when the wrist toggle is on
const plates = [];
function paintNames() {
  for (const p of plates) p.show(false);
  if (!names) return;
  const want = meta.pocket.key.map(n => ({ n, at: residueCentre(n) })).filter(x => x.at);
  want.forEach((x, i) => {
    const p = plates[i] || (plates[i] = new Tag(scene, { width: 0.2, px: 360 }));
    p.set(nameOf.get(x.n) || String(x.n), '');
    p.userData = x.at;
    p.show(true);
  });
}
function residueCentre(resi) {
  const v = new THREE.Vector3(); let n = 0;
  for (const a of station.protein) if (a.resi === resi) { v.x += a.x; v.y += a.y; v.z += a.z; n++; }
  return n ? v.divideScalar(n) : null;
}

// ---- steps
let tween = null;
function go(i) {
  for (const s of input.slots) if (s.holding) grabber.end(s);
  at = THREE.MathUtils.clamp(i, 0, STEPS.length - 1);
  const s = STEPS[at];
  step.put(s, at + 1, STEPS.length);
  comparing = false; step.setComparing(false); station.crystal.visible = false;
  for (const [k, g] of Object.entries(LIG)) g.visible = s.ligand === k;
  if (s.ligand) { const g = LIG[s.ligand]; g.position.copy(g.userData.home.p); g.quaternion.copy(g.userData.home.q); }
  touched = false;
  step.setScore(s.score ? blank() : null);
  station.paint(s.colour === 'helix'
    ? a => { const h = helixOf(meta, a.resi); return h >= 0 ? HELIX[h] : GREY; }
    : s.colour === 'pocket'
      ? a => (meta.pocket.key.includes(a.resi) ? 0x2bb7b0 : meta.pocket.residues.some(r => r.resi === a.resi) ? 0xd8c89a : GREY)
      : () => GREY);
  board.show(!!s.board);
  if (s.board) place(board, { angle: -0.85, distance: 1.45, drop: 0.1 });
  setScale(SCALE[s.scale], 2.2);
  setCut(!!s.cut);
}
const blank = () => ({ placed: false, fit: 0, rmsd: null, asp: null, bridge: false });

// the scale change is shown, never cut: the world grows about the pocket while the wrist counts
function setScale(to, seconds) {
  const from = model.scale.x;
  if (Math.abs(from - to) < 1e-6) return;
  if (held) return;                                                  // never rescale the world out of someone's hand
  const anchor = model.localToWorld(POCKET.clone());
  tween = { t: 0, from, to, seconds, anchor };
}
function applyScale(s) {
  const anchor = tween ? tween.anchor : model.localToWorld(POCKET.clone());
  const local = model.worldToLocal(anchor.clone());
  model.scale.setScalar(s);
  model.updateMatrixWorld(true);
  const after = model.localToWorld(local);
  model.position.add(anchor.clone().sub(after));
  model.updateMatrixWorld(true);
}
function setCut(on) {
  const w = on ? model.localToWorld(new THREE.Vector3(POCKET.x, POCKET.y, POCKET.z + 3)).y : 999;
  station.receptor.material.uniforms.uClip.value.set(0, 1, 0, w);
}

// The near half of the bilayer is taken away, and it follows the viewer round. A membrane drawn whole
// hides the very thing this station is about: from outside, a receptor in a membrane is a bump in a carpet.
const mid = new THREE.Vector3(), out = new THREE.Vector3();
function cutMembrane() {
  mid.copy(model.localToWorld(new THREE.Vector3(0, 0, 0)));
  out.copy(head.position).sub(mid); out.y = 0;
  if (out.lengthSq() < 1e-6) return;
  out.normalize();
  station.membrane.material.uniforms.uClip.value.set(out.x, out.y, out.z, out.dot(mid) + 3 * model.scale.x);
}

// ---- the frame
const pace = { fps: 0, longest: 0, script: '0.0' }, times = [];
let cost = 0, placing = 0, last = 0, touched = false, pose = [];
const euler = new THREE.Euler(), yawOf = q => euler.setFromQuaternion(q, 'YXZ').y;

function readHead(frame) {
  const p = renderer.xr.getReferenceSpace() && frame.getViewerPose(renderer.xr.getReferenceSpace());
  if (!p) return;
  const t = p.transform;
  head.quaternion.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w);
  head.position.set(t.position.x, t.position.y, t.position.z);
  head.height = t.position.y;
  if (placing > 0) {
    rig.rotation.set(0, -yawOf(head.quaternion), 0);
    rig.position.copy(head.position).setY(0).applyAxisAngle(UP, rig.rotation.y).negate();
    rig.position.z += 1.1;                                           // a step back, so the receptor is in front of you
  }
  head.position.applyAxisAngle(UP, rig.rotation.y).add(rig.position);
  head.quaternion.premultiply(rig.quaternion);
  head.yaw = yawOf(head.quaternion);
  if (placing > 0 && --placing === 0) {
    place(step, PANEL);
    place(diagnostics, SIDE);
    place(dev, CHECK);
    startedAt = { x: rig.position.x, z: rig.position.z, w: rig.rotation.y };
  }
}

function scoreNow() {
  const s = STEPS[at]; if (!s.score) return;
  const g = LIG[s.ligand]; if (!g) return;
  poseOf(g, model, pose);
  const r = score(pose);
  if (r.fit > dev.best) dev.best = r.fit;
  if (r.fit >= 40) dev.mark('place');
  step.setScore({
    placed: touched, fit: r.fit, asp: r.asp, bridge: r.bridge, clash: r.clash,
    rmsd: s.ligand === 'carazolol' ? rmsd(pose, CRYSTAL_POSE) : null,
  });
}

function aimAndName() {
  let best = null;
  for (const s of input.slots) {
    if (!s.source || !s.hit || s.holding) continue;
    if (!best || s.hit.distance < best.distance) best = s.hit;
  }
  if (!best || note.mesh.visible) { tip.show(false); return; }
  const o = best.object, kind = o.userData.interaction.kind;
  let text = null;
  if (kind === 'receptor') { const a = residueAt(best.point); text = a ? label(a) : 'receptor'; }
  else if (kind === 'membrane') text = 'lipid bilayer';
  else if (kind === 'ligand') text = o.name;
  else if (kind === 'floor') text = null;
  if (!text) { tip.show(false); return; }
  tip.set(text, '');
  tip.at(best.point, head.position, 0.9);
  tip.show(true);
  if (o.userData.interaction.kind === 'receptor') dev.mark('point');
}

const guard = (part, job) => { try { job(); } catch (e) { if (!guard[part] || performance.now() - guard[part] > 1000) { guard[part] = performance.now(); console.error(part + ':', e); } } };

function frame(now, xrFrame) {
  const began = performance.now(), dt = Math.min(0.1, Math.max(0, (now - last) / 1000)), session = renderer.xr.getSession();
  last = now;
  if (session && xrFrame) {
    guard('head', () => readHead(xrFrame));
    guard('controllers', () => input.read(session, now));
    guard('walking', () => walker.update(dt));
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.seconds);
      const k = tween.t * tween.t * (3 - 2 * tween.t);
      applyScale(THREE.MathUtils.lerp(tween.from, tween.to, k));
      if (tween.t === 1) { tween = null; setCut(!!STEPS[at].cut); }
    }
    scene.updateMatrixWorld();
    guard('pointing', () => input.aim(head.position));
    guard('grabbing', () => grabber.update(now));
    guard('naming', aimAndName);
    guard('membrane', cutMembrane);
    guard('scoring', scoreNow);
    guard('panels', () => {
      if (held) touched = true;
      wrist.set(1.6 / model.scale.x / 10, model.scale.x * 1000);
      const left = input.side('left');
      if (left && left.grip.visible) {
        wrist.object.visible = true;
        left.grip.updateWorldMatrix(true, false);
        wrist.object.position.setFromMatrixPosition(left.grip.matrixWorld);
        wrist.object.quaternion.setFromRotationMatrix(left.grip.matrixWorld);
        wrist.object.translateY(0.06); wrist.object.translateZ(0.02);
        wrist.object.rotateX(-1.1);
      } else wrist.object.visible = false;
      for (const p of plates) if (p.mesh.visible && p.userData) p.at(model.localToWorld(p.userData.clone()), head.position, 0.8);
      if (note.mesh.visible) note.mesh.lookAt(head.position);
    });
  }
  guard('check', () => {
    if (input.slots.filter(k => k.source).length >= 2) dev.mark('controllers');
    if (startedAt) {
      const moved = Math.hypot(rig.position.x - startedAt.x, rig.position.z - startedAt.z);
      if (moved > 0.5 || Math.abs(rig.rotation.y - startedAt.w) > 0.4) dev.mark('move');
    }
    dev.watch(now, pace.fps, !!renderer.xr.getSession());
  });
  guard('drawing', () => { const t = performance.now(); step.refresh(t); wrist.refresh(t); board.refresh(t); diagnostics.refresh(t); dev.refresh(t); });
  times.push(now);
  while (times.length > 1 && now - times[0] > 1000) times.shift();
  pace.fps = times.length > 1 ? Math.round((times.length - 1) * 1000 / (now - times[0])) : 0;
  pace.longest = Math.round(times.reduce((m, t, i) => (i ? Math.max(m, t - times[i - 1]) : 0), 0));
  cost += (performance.now() - began - cost) * 0.05; pace.script = cost.toFixed(1);
  renderer.render(scene, camera);
}

// ---- in and out
async function enter() {
  unlock();
  try {
    const s = await navigator.xr.requestSession('immersive-vr', SESSION);
    await renderer.xr.setSession(s);
  } catch (e) { console.error(e); tell(`The headset refused to start VR: ${e.message}`, 'bad'); }
}
renderer.xr.addEventListener('sessionstart', () => {
  placing = 8; last = performance.now(); times.length = 0; input.restart();
  $('card').hidden = true; step.show(true);
  renderer.xr.getReferenceSpace().addEventListener('reset', () => { placing = 2; });
});
renderer.xr.addEventListener('sessionend', () => {
  walker.stop(); preview(); $('card').hidden = false;
  tell('You left VR. Press Enter VR to go back in.');
});
function preview() {
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  camera.position.set(0.1, 1.6, 1.0); camera.rotation.set(-0.12, 0.03, 0);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  head.position.set(0.1, 1.6, 1.0); head.yaw = 0;
  place(step, PANEL);
}
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

window.M2 = { THREE, BUILD, INTERACTIVE, input, grabber, walker, station, model, LIG, step, wrist, board, tip, note, dev,
  head, rig, scene, renderer, score, poseOf, rmsd, CRYSTAL_POSE, go: i => go(i), stepAt: () => at, STEPS, checkPanel, pace };

go(0);
preview();
renderer.setAnimationLoop(frame);
const able = navigator.xr ? await navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : false;
$('s-gl').textContent = 'working'; $('s-gl').className = 'ok';
$('s-xr').textContent = able ? 'ready' : 'not found'; $('s-xr').className = able ? 'ok' : '';
if (able) { $('enter').hidden = false; $('enter').onclick = enter; navigator.xr.offerSession?.('immersive-vr', SESSION).then(s => renderer.xr.setSession(s)).catch(() => {}); tell('Put the headset on and press Enter VR.'); }
else { $('send').hidden = false; $('send').href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.origin + location.pathname); tell('This station needs the Quest 3. Open this same address in the headset\u2019s Browser.'); }
window.READY = true;
