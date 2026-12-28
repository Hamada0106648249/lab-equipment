// The receptor test. The Milestone 1 shell, which works on the headset, plus one thing from Milestone 2: the receptor.
// Everything imported from ../m1-2/ is unchanged.
import * as THREE from 'three';
import { Input } from '../m1-2/input.js';
import { Grabber } from '../m1-2/grab.js';
import { Walker } from '../m1-2/walk.js';
import { Physics } from '../m1-2/physics.js';
import { makeRoom, PLAY, TABLE } from '../m1-2/room.js';
import { checkPanel, before } from '../m1-2/panel.js';
import { Diagnostics } from '../m1-2/diagnostics.js';
import { INTERACTIVE, register } from '../m1-2/interactive.js';
import { unlock, click } from '../m1-2/sound.js';
import { NOTES } from '../m2/story.js';
import { loadReceptor } from './receptor.js';
import { DeviceCheck } from './check.js';
import { Witness } from './witness.js';
import { Tag } from './tag.js';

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
renderer.xr.setFramebufferScaleFactor(1.15);                      // the station's value
renderer.xr.setFoveation(0.3);
document.body.prepend(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', () => { console.error('the graphics stopped (context lost)'); tell('The graphics stopped. Reload the page.', 'bad'); });

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 60);
const rig = new THREE.Group(); rig.name = 'visitor'; rig.add(camera);
const world = new THREE.Group(); world.name = 'world';
scene.add(rig, world);
const head = { position: new THREE.Vector3(0, 1.6, 0), quaternion: new THREE.Quaternion(), yaw: 0, height: 0 };

// ---- the shell, and the receptor
const physics = new Physics({ reach: PLAY + 0.6 });
const room = makeRoom({ scene, world, physics });
const receptor = await loadReceptor({ data: new URL('../data', import.meta.url).href });
register(receptor.mesh, { kind: 'receptor', name: 'receptor', onSelect: hit => openNote(hit) });
world.add(receptor.model);

const name = new Tag(scene, { name: 'name', width: 0.24, px: 400, high: 104, over: true });
const note = new Tag(scene, { name: 'note', width: 0.56, px: 860, high: 268, lift: 0.2, reach: 1.1 });   // near enough to read, and clear of the atoms
function openNote(hit) {
  note.set(...NOTES.receptor); note.at(hit.point, head.position); note.show(true);
  check.mark('note');
}

// ---- hands
const input = new Input({
  renderer, rig, scene, profiles: PROFILES,
  on: {
    trigger: (slot, hit) => {
      if (hit?.spec.onSelect) click('press');
      if (hit?.spec.kind !== 'receptor') note.show(false);         // a pull anywhere else closes the note
      if (slot.isHand) grabber.start(slot);
    },
    triggerEnd: slot => { if (slot.isHand) grabber.end(slot); },
    grip: slot => grabber.start(slot),
    gripEnd: slot => grabber.end(slot),
    lost: slot => { grabber.end(slot); grabber.reach(slot, null); },
    button: button => {
      if (button === 'A' || button === 'X') toggle(check, { angle: 0, distance: 1, drop: 0.2 });
      if (button === 'B' || button === 'Y') toggle(diagnostics, SIDE);
    },
  },
});
const taken = { object: null, from: new THREE.Vector3(), moved: false, back: null };      // for boxes 5 and 6
const spot = new THREE.Vector3();
const grabber = new Grabber({
  input, rig, world,
  on: {
    grab: object => { object.getWorldPosition(taken.from); Object.assign(taken, { object, moved: false, back: null }); click('grab'); },
    release: object => { if (taken.moved) taken.back = object; taken.object = null; click('drop'); },
  },
});
const walker = new Walker({
  rig, input, head, scene, radius: PLAY,
  on: { walk: metres => { if (metres > 0.5) check.mark('move'); }, turn: () => check.mark('move') },
});

// ---- panels
const SIDE = { angle: 0.78, distance: 1.2, drop: 0.16 };          // diagnostics on the left, as in Milestone 1
const RIGHT = { angle: -0.72, distance: 1.15, drop: 0.24 };       // the check on the right. The line to the receptor stays free
const witness = new Witness({ renderer, rig });
const check = new DeviceCheck({ pace: () => witness, action: () => { taken.back = null; for (const c of room.cubes) physics.sendHome(c, Math.PI * 2); } });
const diagnostics = new Diagnostics(() => ({
  build: BUILD, session: renderer.xr.getSession(), space: SPACE, input, height: head.height, raised: rig.position.y,
  fps: witness.fps, longest: witness.longest, script,
  module: 'receptor test', station: receptor.gap(head.position) < CLOSE ? 'close to the receptor' : 'far from the receptor', step: `${check.count} of ${check.boxes.length}`,
}));
scene.add(check.object, diagnostics.object);
for (const fault of [...checkPanel(check), ...checkPanel(diagnostics)]) console.error(fault);
for (const s of input.slots) witness.watch(s.laser, `laser ${s.index}`);
witness.watch(check.face, 'check panel'); witness.watch(diagnostics.face, 'diagnostics'); witness.watch(receptor.mesh, 'receptor');
witness.textures.push(check.texture, diagnostics.texture);

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function inView(p) {
  const x = p.object.position.x - head.position.x, z = p.object.position.z - head.position.z;
  return p.visible && Math.hypot(x, z) < 2.3 && Math.abs(wrap(Math.atan2(-x, -z) - head.yaw)) < 1.05;
}
function toggle(p, place) { if (inView(p)) p.show(false); else { p.bring(head, place); p.show(true); } }

// left behind for a moment, the diagnostics glide back to his left side
const goal = new THREE.Object3D();
let left = 0, gliding = false;
function follow(dt) {
  if (!diagnostics.visible) return;
  const at = diagnostics.object.position, x = at.x - head.position.x, z = at.z - head.position.z;
  left = Math.hypot(x, z) > 2.3 || Math.abs(wrap(Math.atan2(-x, -z) - head.yaw)) > 1.75 ? left + dt : 0;
  if (left > 0.7) gliding = true;
  if (!gliding) return;
  before(goal, head, SIDE);
  const k = 1 - Math.exp(-dt * 7);
  at.lerp(goal.position, k); diagnostics.object.quaternion.slerp(goal.quaternion, k);
  if (at.distanceTo(goal.position) < 0.03) gliding = false;
}

// ---- the visitor starts at the table and faces it, wherever he really stands and looks (Milestone 1, unchanged)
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
  for (const s of input.slots) if (s.source && !s.holding && s.hit?.spec.kind === 'receptor' && (!best || s.hit.distance < best.distance)) best = s.hit;
  const text = best && !note.visible && receptor.nameAt(best.point);
  name.show(!!text);
  shownFor = text ? shownFor + dt : 0;
  if (!text) return;
  name.set(text); name.at(best.point, head.position);
  if (shownFor > 0.5) check.mark('point');                         // long enough to be seen, not a ray passing by
}

// ---- boxes 1, 5 and 6
function watchHands() {
  const l = input.side('left'), r = input.side('right');
  if (l?.controller.visible && r?.controller.visible) check.mark('controllers');
  check.warn(input.quiet ? 'No controllers yet. Pull a trigger on each one.\nStill nothing? Press the Menu button, then Resume.' : '');
  if (taken.object && taken.object.getWorldPosition(spot).distanceTo(taken.from) > 0.15) { taken.moved = true; check.mark('grab'); }
  const cube = taken.back; if (!cube) return;
  const { state, body } = physics.of(cube), p = cube.position;
  const onTable = Math.abs(p.x) < TABLE.width / 2 && Math.abs(p.z - TABLE.z) < TABLE.depth / 2 && p.y > TABLE.top && p.y < TABLE.top + 0.4;
  if (state === 'free' && onTable && body.velocity.length() < 0.06) { taken.back = null; check.mark('place'); }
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
    scene.updateMatrixWorld();
    guard('pointing', () => input.aim(head.position));
    guard('grabbing', () => grabber.update(now));
    guard('physics', () => physics.step(dt));
    guard('panels', () => { follow(dt); watchHands(); nameIt(dt); });
    guard('pace', () => {
      witness.frame(now, { visible: session.visibilityState === 'visible', close: receptor.gap(head.position) < CLOSE });
      if (witness.held >= 10) check.mark('frames');
      if (now - saved > SAVE) { saved = now; keep(); witness.save(report(false), false); }
    });
  }
  room.tick(performance.now());
  guard('drawing', () => { check.refresh(performance.now()); diagnostics.refresh(performance.now()); });
  cost += (performance.now() - began - cost) * 0.05; script = cost.toFixed(1);
  renderer.render(scene, camera);
}

// ---- in and out of VR
let rows = [];                                                    // the diagnostics as they were in VR; afterwards they are empty
const keep = () => { rows = diagnostics.rows().filter(r => !['errors', ''].includes(r[0]) || r[2] === 'head'); witness.layer(); };
const report = ended => witness.report({ build: BUILD, check, rows, ended });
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
  tell('You left VR. Press Enter VR to go back in.'); offer();
});

function showReport(short, full) {
  $('visit').hidden = false; $('short').textContent = short; $('full').textContent = full;
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(full); $('copy').textContent = 'Copied. Paste it into the chat.'; }
    catch { $('more').open = true; getSelection().selectAllChildren($('full')); $('copy').textContent = 'Selected below. Copy it by hand.'; }
  };
}
function preview() {
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  camera.position.set(0.05, 1.62, 0.55); camera.rotation.set(-0.16, 0.02, 0);
  camera.fov = 55; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  head.position.set(0, 1.62, 0); head.yaw = 0;
  check.bring(head, RIGHT); diagnostics.bring(head, SIDE);
}
addEventListener('resize', () => {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});

// Read-only window for the tests. They look here; they never act here.
window.R1 = { THREE, BUILD, INTERACTIVE, input, grabber, walker, physics, room, receptor, check, panel: check, diagnostics, name, note, witness, head, rig, scene, renderer, camera, checkPanel, TABLE, taken };

preview();
renderer.setAnimationLoop(frame);
const earlier = Witness.left();
if (earlier && !earlier.ended) showReport('The last visit stopped without warning. Please send its report.', earlier.text);
const able = navigator.xr ? await navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : false;
$('s-gl').textContent = 'working'; $('s-gl').className = 'ok';
$('s-xr').textContent = able ? 'ready' : 'not found'; $('s-xr').className = able ? 'ok' : '';
if (able) { $('enter').hidden = false; $('enter').onclick = enter; offer(); tell('Put the headset on and press Enter VR.'); }
else {
  $('send').hidden = false; $('send').href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.origin + location.pathname);
  tell('This test needs the Quest 3. Open this same address in the headset\u2019s Browser.');
}
window.READY = true;
