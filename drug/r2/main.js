// Carazolol by hand. The receptor test page, which works on the headset, plus one thing: the pocket opens and carazolol
// goes into it by hand. Everything imported from ../m1-2/ and ../r1/ is unchanged.
import * as THREE from 'three';
import { Input, pulse } from '../m1-2/input.js';
import { Grabber } from '../m1-2/grab.js';
import { Walker } from '../m1-2/walk.js';
import { makeRoom, PLAY } from '../m1-2/room.js';
import { checkPanel, before } from '../m1-2/panel.js';
import { Diagnostics } from '../m1-2/diagnostics.js';
import { INTERACTIVE, register, unregister } from '../m1-2/interactive.js';
import { unlock, click } from '../m1-2/sound.js';
import { Tag } from '../r1/tag.js';
import { loadReceptor, SCALE } from './receptor.js';
import { makeLigand, GOOD } from './ligand.js';
import { makeStand, STAND } from './stand.js';
import { NOTES, noteFor } from './notes.js';
import { DeviceCheck } from './check.js';
import { Witness } from './witness.js';

const BUILD = window.BUILD, SPACE = 'local-floor', FPS = 72, PROFILES = new URL('../lib/profiles', import.meta.url).href;
const SESSION = { optionalFeatures: [SPACE, 'bounded-floor', 'layers', 'hand-tracking'] };   // the set that already opened on this headset
const UP = new THREE.Vector3(0, 1, 0), $ = id => document.getElementById(id);
const tell = (text, tone = '') => { $('note').textContent = text; $('note').className = tone; };

// ---- engine
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('s-gl').textContent = 'off'; $('s-gl').className = 'bad'; tell('This browser cannot draw 3D graphics. Open the page in the Quest 3 Browser.', 'bad'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType(SPACE);
renderer.xr.setFramebufferScaleFactor(1.15);                      // as on the page that held 72 frames a second
renderer.xr.setFoveation(0.3);
document.body.prepend(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', () => { console.error('the graphics stopped (context lost)'); tell('The graphics stopped. Reload the page.', 'bad'); });

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 60);
const rig = new THREE.Group(); rig.name = 'visitor'; rig.add(camera);
const world = new THREE.Group(); world.name = 'world';
scene.add(rig, world);
const head = { position: new THREE.Vector3(0, 1.6, 0), quaternion: new THREE.Quaternion(), yaw: 0, height: 0 };

// ---- the room of Milestone 1, with a stand in place of the table and the cubes. Nothing here falls, so there is no physics
const room = makeRoom({ scene, world, physics: { addSolid() {}, add() {} } });
for (const o of [room.table, ...room.cubes]) { unregister(o); o.removeFromParent(); }
const stand = register(makeStand(), { kind: 'table', name: 'stand' });
const receptor = await loadReceptor({ data: new URL('../data', import.meta.url).href });
register(receptor.mesh, { kind: 'receptor', name: 'receptor', onSelect: hit => openNote(hit) });
world.add(stand, receptor.model);

// ---- carazolol. It waits over the stand, turned as it is in the crystal
const lig = makeLigand(receptor.ligand), mol = lig.group, model = receptor.model;
model.add(mol, lig.ghost);
model.updateWorldMatrix(true, false);
const home = { p: model.worldToLocal(new THREE.Vector3(STAND.x, STAND.top + 0.1, STAND.z)), q: new THREE.Quaternion() };
const crystal = { p: lig.origin, q: new THREE.Quaternion() };
mol.position.copy(home.p);

const HOLD = new THREE.Vector3(0, -0.02, -0.26);                  // taken from afar it comes to this place in front of the hand
const log = { taken: 0, let: 0, nearest: Infinity, settled: null, since: 0 };
const spot = new THREE.Vector3(), from = new THREE.Vector3();
let pull = null, flight = null, matched = false, settled = false;
const reached = new Set();
const shine = () => lig.glow(reached.size ? 0.35 : 0);
register(mol, {
  kind: 'ligand', name: 'carazolol', grabbable: true, minScale: SCALE, maxScale: SCALE,      // two hands turn it, and never resize it
  onReach: (on, slot) => { if (on) reached.add(slot); else reached.delete(slot); shine(); },
  onSelect: hit => openNote(hit),
  onGrab: slot => {
    flight = null; settled = false; log.taken++; log.since ||= performance.now();
    const far = mol.getWorldPosition(from).distanceTo(spot.setFromMatrixPosition(slot.controller.matrixWorld));
    pull = far > 0.34 ? { t: 0, slot, from: mol.position.clone() } : null;
  },
  onRelease: () => {
    pull = null; log.let++;
    mol.scale.setScalar(1); mol.quaternion.normalize();
    const d = lig.rmsd(model);
    if (receptor.isOpen && d <= GOOD) {                            // near enough: it settles into the crystal pose
      settled = true; log.settled ??= { d, s: (performance.now() - log.since) / 1000 };
      send(crystal, 0.35, 0, () => { check.mark('place'); click('press'); for (const s of input.slots) pulse(s, 0.7, 90); });
    }
  },
});
// a short flight in the receptor's own frame. rise is in angstrom
function send(to, seconds, rise, done) { flight = { t: 0, seconds, rise, p: mol.position.clone(), q: mol.quaternion.clone(), to, done }; }
function bringBack() {
  for (const s of input.slots) if (s.holding === mol) grabber.end(s);
  settled = false; send(home, 0.8, 6);
}
function moveLigand(dt) {
  if (pull) {
    if (pull.slot.holding !== mol || mol.parent !== pull.slot.controller) pull = null;
    else {
      pull.t = Math.min(1, pull.t + dt / 0.22);
      mol.position.lerpVectors(pull.from, HOLD, pull.t * pull.t * (3 - 2 * pull.t));
      if (pull.t === 1) { mol.getWorldPosition(from); pull = null; }
    }
  }
  if (flight) {
    const f = flight; f.t = Math.min(1, f.t + dt / f.seconds);
    const k = f.t * f.t * (3 - 2 * f.t);
    mol.position.lerpVectors(f.p, f.to.p, k); mol.position.z += f.rise * Math.sin(Math.PI * f.t);
    mol.quaternion.slerpQuaternions(f.q, f.to.q, k);
    if (f.t === 1) { flight = null; f.done?.(); }
  }
  const holder = input.slots.find(s => s.holding === mol);
  if (holder && !pull && mol.getWorldPosition(spot).distanceTo(from) > 0.15) check.mark('grab');
  // in the hand and near enough: the white model turns green, which means let go now
  const d = holder && receptor.isOpen ? lig.rmsd(model) : Infinity, near = d <= GOOD;
  if (d < log.nearest) log.nearest = d;
  if (near !== matched) { matched = near; lig.match(near); if (near) pulse(holder, 0.5, 60); }
  lig.ghost.visible = receptor.opened > 0.5 && !settled;
}

// ---- names and notes
const name = new Tag(scene, { name: 'name', width: 0.24, px: 400, high: 104, over: true });
const note = new Tag(scene, { name: 'note', width: 0.56, px: 860, high: 268, lift: 0.2, reach: 1.1 });
const speaks = hit => hit && (hit.spec.kind === 'receptor' || hit.spec.kind === 'ligand');
function openNote(hit) {
  note.set(...(hit.spec.kind === 'ligand' ? NOTES.carazolol : noteFor(receptor.residueAt(hit.point))));
  note.at(hit.point, head.position); note.show(true);
  if (hit.spec.kind === 'receptor') check.mark('note');
}

// ---- hands
const input = new Input({
  renderer, rig, scene, profiles: PROFILES,
  on: {
    trigger: (slot, hit) => {
      if (hit?.spec.onSelect) click('press');
      if (!speaks(hit)) note.show(false);                          // a pull anywhere else closes the note
      if (slot.isHand) grabber.start(slot);
    },
    triggerEnd: slot => { if (slot.isHand) grabber.end(slot); },
    grip: slot => grabber.start(slot),
    gripEnd: slot => grabber.end(slot),
    lost: slot => { grabber.end(slot); grabber.reach(slot, null); },
    button: button => {
      if (button === 'A' || button === 'X') toggle(check, NEAR);
      if (button === 'B' || button === 'Y') toggle(diagnostics, SIDE);
    },
  },
});
const grabber = new Grabber({ input, rig, world, on: { grab: () => { click('grab'); note.show(false); }, release: () => click('drop') } });
const walker = new Walker({
  rig, input, head, scene, radius: PLAY,
  on: { walk: metres => { if (metres > 0.5) check.mark('move'); }, turn: () => check.mark('move') },
});

// ---- panels
const SIDE = { angle: 0.78, distance: 1.2, drop: 0.16 };          // diagnostics on the left, when asked for or when something fails
const RIGHT = { angle: -0.8, distance: 1.15, drop: 0.24 };        // the check on the right. The line to the receptor stays free
const NEAR = { angle: -0.8, distance: 0.85, drop: 0.2 };          // the check when he calls it: beside the way he looks
const witness = new Witness({ renderer, rig });
const check = new DeviceCheck({ pace: () => witness, toggle: () => receptor.open(!receptor.isOpen), bring: bringBack, isOpen: () => receptor.isOpen });
const isClose = () => receptor.gap(head.position) < CLOSE;
const diagnostics = new Diagnostics(() => ({
  build: BUILD, session: renderer.xr.getSession(), space: SPACE, input, height: head.height, raised: rig.position.y,
  fps: witness.fps, longest: witness.longest, script,
  module: 'carazolol by hand', station: isClose() ? 'close to the receptor' : 'far from the receptor', step: `${check.count} of ${check.boxes.length}`,
}));
diagnostics.show(false);
scene.add(check.object, diagnostics.object);
for (const fault of [...checkPanel(check), ...checkPanel(diagnostics)]) console.error(fault);
for (const s of input.slots) witness.watch(s.laser, `laser ${s.index}`);
witness.watch(check.face, 'check panel'); witness.watch(diagnostics.face, 'diagnostics'); witness.watch(receptor.mesh, 'receptor');
mol.traverse(n => { if (n.isMesh) witness.watch(n, 'carazolol'); }); lig.ghost.traverse(n => { if (n.isMesh) witness.watch(n, 'crystal pose'); });
witness.textures.push(check.texture, diagnostics.texture);

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function inView(p) {
  const x = p.object.position.x - head.position.x, z = p.object.position.z - head.position.z;
  return p.visible && Math.hypot(x, z) < 2.3 && Math.abs(wrap(Math.atan2(-x, -z) - head.yaw)) < Math.max(1.05, (p.round || 0) + 0.4);
}
function put(p, place) { const spot = clearOf(place, p); p.round = Math.abs(spot.angle); p.bring(head, spot); p.show(true); }
function toggle(p, place) { if (inView(p)) p.show(false); else put(p, place); }

// A panel must not land inside the receptor, nor between the eyes and the pocket, nor on the other panel. Close to the
// receptor, straight ahead is both of the first two. So the wished place is tried first, then others, further and further round.
const trial = new THREE.Object3D(), edge = new THREE.Vector3(), pocketAt = new THREE.Vector3();
function clearOf(place, panel) {
  model.localToWorld(pocketAt.copy(crystal.p));
  const toPocket = Math.atan2(head.position.x - pocketAt.x, head.position.z - pocketAt.z);
  for (const angle of [place.angle, -0.8, 0.8, -1.1, 1.1, -1.5, 1.5, -2.2, 2.2]) {
    before(trial, head, { ...place, angle }); trial.updateMatrixWorld();
    const free = [-0.45, 0, 0.45].every(x => !receptor.holds(trial.localToWorld(edge.set(x, 0, 0)), 0.1));
    const alone = [check, diagnostics].every(p => p === panel || !p.visible || p.object.position.distanceTo(trial.position) > 0.8);
    if (free && alone && Math.abs(wrap(head.yaw + angle - toPocket)) > 0.55) return { ...place, angle };
  }
  return place;
}

// something failed: the diagnostics open by themselves, so that it is seen
let failures = 0;
function watchErrors() {
  if (window.ERRORS.total === failures) return;
  if (!failures && !diagnostics.visible) put(diagnostics, SIDE);
  failures = window.ERRORS.total;
}
// left behind for a moment, the diagnostics glide back to his left side
const goal = new THREE.Object3D();
let left = 0, gliding = false;
function follow(dt) {
  if (!diagnostics.visible) return;
  const at = diagnostics.object.position, x = at.x - head.position.x, z = at.z - head.position.z;
  left = Math.hypot(x, z) > 2.3 || Math.abs(wrap(Math.atan2(-x, -z) - head.yaw)) > 1.75 ? left + dt : 0;
  if (left > 0.7) gliding = true;
  if (!gliding) return;
  const spot = clearOf(SIDE, diagnostics); diagnostics.round = Math.abs(spot.angle); before(goal, head, spot);
  const k = 1 - Math.exp(-dt * 7);
  at.lerp(goal.position, k); diagnostics.object.quaternion.slerp(goal.quaternion, k);
  if (at.distanceTo(goal.position) < 0.03) gliding = false;
}

// ---- the visitor starts in the middle and faces the receptor, wherever he really stands and looks (Milestone 1, unchanged)
const SEATED = 1.35, STANDING = 1.55;
let placing = 0, risen = 0;
const euler = new THREE.Euler(), turnOf = q => euler.setFromQuaternion(q, 'YXZ').y;
function readHead(frame, dt) {
  const pose = frame.getViewerPose(renderer.xr.getReferenceSpace());
  if (!pose) return;
  const { position: p, orientation: o } = pose.transform;
  head.quaternion.set(o.x, o.y, o.z, o.w);
  head.position.set(p.x, p.y, p.z);
  head.height = p.y;
  if (placing > 0) {
    rig.rotation.set(0, -turnOf(head.quaternion), 0);
    rig.position.copy(head.position).setY(0).applyAxisAngle(UP, rig.rotation.y).negate();
    rig.position.y = p.y < SEATED ? STANDING - p.y : 0;
  }
  risen = rig.position.y > 0 && p.y > SEATED + 0.08 ? risen + dt : 0;
  if (risen > 0.7) rig.position.y = Math.max(0, rig.position.y - dt * 0.9);
  head.position.applyAxisAngle(UP, rig.rotation.y).add(rig.position);
  head.quaternion.premultiply(rig.quaternion);
  head.yaw = turnOf(head.quaternion);
  if (placing > 0 && --placing === 0) { check.bring(head, RIGHT); diagnostics.bring(head, SIDE); }
}

// ---- what is being pointed at. One name at a time, and none while a note is open
let shownFor = 0;
function nameIt(dt) {
  let best = null;
  for (const s of input.slots) if (s.source && !s.holding && speaks(s.hit) && (!best || s.hit.distance < best.distance)) best = s.hit;
  const text = best && !note.visible && (best.spec.kind === 'ligand' ? 'Carazolol' : receptor.residueAt(best.point)?.name);
  name.show(!!text);
  shownFor = text && best.spec.kind === 'receptor' ? shownFor + dt : 0;
  if (!text) return;
  name.set(text); name.at(best.point, head.position);
  if (shownFor > 0.5) check.mark('point');                         // long enough to be seen, not a ray passing by
}
function watchHands() {
  const l = input.side('left'), r = input.side('right');
  if (l?.controller.visible && r?.controller.visible) check.mark('controllers');
  check.warn(input.quiet ? 'No controllers yet. Pull a trigger on each one.\nStill nothing? Press the Menu button, then Resume.' : '');
}

// one broken part must not take the others down with it
const told = new Map();
function guard(part, job) {
  try { job(); } catch (e) {
    const t = performance.now();
    if (t - (told.get(part) ?? -1e9) > 1000) { told.set(part, t); console.error(part + ':', e); }
  }
}

const CLOSE = 0.8, SAVE = 5000;
let last = 0, script = '0.0', cost = 0, saved = 0;
function frame(now, xrFrame) {
  const began = performance.now(), dt = Math.min(0.1, Math.max(0, (now - last) / 1000)), session = renderer.xr.getSession();
  last = now;
  if (session && xrFrame) {
    guard('head', () => readHead(xrFrame, dt));
    guard('controllers', () => input.read(session, now));
    guard('walking', () => walker.update(dt));
    guard('pocket', () => receptor.update(dt));
    scene.updateMatrixWorld();
    guard('pointing', () => input.aim(head.position));
    guard('grabbing', () => grabber.update(now));
    guard('carazolol', () => moveLigand(dt));
    guard('panels', () => { follow(dt); watchHands(); nameIt(dt); watchErrors(); });
    guard('pace', () => {
      witness.frame(now, { visible: session.visibilityState === 'visible', zone: !isClose() ? 'far' : receptor.isOpen ? 'pocket' : 'close' });
      if (witness.held >= 10) check.mark('frames');
      if (now - saved > SAVE) { saved = now; keep(); witness.save(report(false), false); }
    });
  }
  guard('drawing', () => { check.refresh(performance.now()); diagnostics.refresh(performance.now()); });
  cost += (performance.now() - began - cost) * 0.05; script = cost.toFixed(1);
  renderer.render(scene, camera);
}

// ---- in and out of VR
let rows = [];                                                    // the diagnostics as they were in VR; afterwards they are empty
const keep = () => { rows = diagnostics.rows().filter(r => !['errors', ''].includes(r[0]) || r[2] === 'head'); witness.layer(); };
const byHand = () => [
  `carazolol: taken ${log.taken} times, let go ${log.let} times, nearest to the crystal pose ${Number.isFinite(log.nearest) ? log.nearest.toFixed(2) + ' angstrom' : 'not tried'}`,
  log.settled ? `settled from ${log.settled.d.toFixed(2)} angstrom, ${log.settled.s.toFixed(0)} s after it was first taken` : 'not settled', ''];
const report = ended => witness.report({ build: BUILD, check, rows, ended, more: byHand() });
async function start(session) {
  try { await renderer.xr.setSession(session); }
  catch (e) { console.error(e); tell(`VR did not start: ${e.message}`, 'bad'); session.end().catch(() => {}); }
}
async function enter() {
  unlock();
  try { await start(await navigator.xr.requestSession('immersive-vr', SESSION)); }
  catch (e) { console.error(e); tell(`The headset refused to start VR: ${e.message}`, 'bad'); }
}
const offer = () => navigator.xr.offerSession?.('immersive-vr', SESSION).then(start).catch(() => {});
renderer.xr.addEventListener('sessionstart', () => {
  const session = renderer.xr.getSession();
  placing = 8; last = saved = performance.now(); input.restart(); witness.begin(); gliding = false; left = 0;
  $('card').hidden = true;
  // the headset may start at 90 frames a second; this page is built for 72
  try { if (Array.from(session.supportedFrameRates || []).includes(FPS)) session.updateTargetFrameRate(FPS).catch(() => {}); } catch { /* it keeps its own rate */ }
  renderer.xr.getReferenceSpace().addEventListener('reset', () => { placing = 2; });
});
renderer.xr.addEventListener('sessionend', () => {
  const text = report(true); witness.save(text, true);
  walker.stop(); note.show(false); name.show(false); preview();
  $('card').hidden = false; showReport(witness.short(check), text);
  tell('You left VR. Please copy the report and paste it into the chat.'); offer();
});

function showReport(short, full) {
  $('visit').hidden = false; $('short').textContent = short; $('full').textContent = full; $('copy').textContent = 'Copy the report';
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(full); $('copy').textContent = 'Copied. Paste it into the chat.'; }
    catch { $('more').open = true; getSelection().selectAllChildren($('full')); $('copy').textContent = 'Selected below. Copy it by hand.'; }
  };
}
function preview() {
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  camera.position.set(0.05, 1.62, 0.75); camera.rotation.set(-0.16, 0.02, 0);
  camera.fov = 55; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  head.position.set(0, 1.62, 0); head.yaw = 0;
  check.bring(head, RIGHT); diagnostics.bring(head, SIDE);
}
addEventListener('resize', () => {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});

// Read-only window for the tests. They look here; they never act here.
window.R2 = { THREE, BUILD, INTERACTIVE, input, grabber, walker, room, stand, receptor, lig, mol, home, log, check, panel: check, diagnostics, name, note, witness, head, rig, scene, renderer, camera, checkPanel, STAND, SCALE, GOOD,
  state: () => ({ pull: !!pull, flight: !!flight, matched, settled }) };

preview();
renderer.setAnimationLoop(frame);
const earlier = Witness.left();
if (earlier) showReport(earlier.ended ? 'The report of your last visit is kept here.' : 'The last visit stopped without warning. Please send its report.', earlier.text);
const able = navigator.xr ? await navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : false;
$('s-gl').textContent = 'working'; $('s-gl').className = 'ok';
$('s-xr').textContent = able ? 'ready' : 'not found'; $('s-xr').className = able ? 'ok' : '';
if (able) { $('enter').hidden = false; $('enter').onclick = enter; offer(); tell('Put the headset on and press Enter VR.'); }
else {
  $('send').hidden = false; $('send').href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.origin + location.pathname);
  tell('This page needs the Quest 3. Open this same address in the headset\u2019s Browser.');
}
window.READY = true;
