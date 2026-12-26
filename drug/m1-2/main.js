// Milestone 1: the interaction shell. A floor, a table, three cubes, one panel, the diagnostics. No content.
import * as THREE from 'three';
import { Input } from './input.js';
import { Grabber } from './grab.js';
import { Walker } from './walk.js';
import { Physics } from './physics.js';
import { makeRoom, PLAY } from './room.js';
import { checkPanel, before } from './panel.js';
import { TestPanel } from './testpanel.js';
import { Diagnostics } from './diagnostics.js';
import { INTERACTIVE } from './interactive.js';
import { unlock, click } from './sound.js';

const BUILD = window.BUILD, SPACE = 'local-floor', PROFILES = new URL('../lib/profiles', import.meta.url).href;
const SESSION = { optionalFeatures: [SPACE, 'bounded-floor', 'layers', 'hand-tracking'] };   // the set that already opened on this headset
const UP = new THREE.Vector3(0, 1, 0), $ = id => document.getElementById(id);

// ---- engine
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) {
  $('s-gl').textContent = 'off'; $('s-gl').className = 'bad'; $('note').textContent = 'This browser cannot draw 3D graphics. Open the page in the Quest 3 Browser.'; $('note').className = 'bad';
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType(SPACE);
renderer.xr.setFramebufferScaleFactor(1.2);
renderer.xr.setFoveation(0.3);
document.body.prepend(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', () => tell('The graphics stopped. Reload the page.', 'bad'));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 60);
const rig = new THREE.Group(); rig.name = 'visitor'; rig.add(camera);
const world = new THREE.Group(); world.name = 'world';              // free objects live here; it never moves
scene.add(rig, world);

const head = { position: new THREE.Vector3(0, 1.6, 0), quaternion: new THREE.Quaternion(), yaw: 0, height: 0 };

// ---- the shell
const physics = new Physics({ reach: PLAY + 0.6 });
const room = makeRoom({ scene, world, physics });
const input = new Input({
  renderer, rig, scene, profiles: PROFILES,
  on: {
    // a bare hand has no grip: its pinch presses, and also holds
    trigger: (slot, hit) => { if (hit?.spec.onSelect) click('press'); if (slot.isHand) grabber.start(slot); },
    triggerEnd: slot => { if (slot.isHand) grabber.end(slot); },
    grip: slot => grabber.start(slot),
    gripEnd: slot => grabber.end(slot),
    lost: slot => { grabber.end(slot); grabber.reach(slot, null); },
    button: name => {
      if (name === 'A' || name === 'X') toggle(panel, { angle: 0, distance: 1, drop: 0.2 });
      if (name === 'B' || name === 'Y') toggle(diagnostics, SIDE);
    },
  },
});
const grabber = new Grabber({
  input, rig, world,
  on: {
    grab: object => { panel.mark('pick', object.name); click('grab'); },
    release: (object, slot, speed) => { if (speed > 1.2) panel.mark('throw'); click('drop'); },
    stretch: (object, ratio) => { if (ratio > 1.25 || ratio < 0.8) panel.mark('stretch'); },
  },
});
const walker = new Walker({
  rig, input, head, scene, radius: PLAY,
  on: { walk: metres => { if (metres > 1) panel.mark('walk'); }, turn: () => panel.mark('turn'), jump: () => panel.mark('jump') },
});
const panel = new TestPanel({ cubes: room.cubes, call: cube => { physics.sendHome(cube, Math.PI * 2); } });
const SIDE = { angle: 0.78, distance: 1.2, drop: 0.16 };
const diagnostics = new Diagnostics(() => ({
  build: BUILD, session: renderer.xr.getSession(), space: SPACE, input, height: head.height, raised: rig.position.y, ...pace,
  module: 'interaction shell', station: 'test room', step: `${Math.min(panel.finished + 1, panel.tasks.length)} of ${panel.tasks.length}`,
}));
scene.add(panel.object, diagnostics.object);
for (const fault of [...checkPanel(panel), ...checkPanel(diagnostics)]) console.error(fault);

// ---- panels: a button hides what is in view, and brings what is not
function inView(p) {
  const x = p.object.position.x - head.position.x, z = p.object.position.z - head.position.z;
  return p.visible && Math.hypot(x, z) < 2.3 && Math.abs(wrap(Math.atan2(-x, -z) - head.yaw)) < 1.05;
}
function toggle(p, spot) {
  if (inView(p)) p.show(false);
  else { p.bring(head, spot); p.show(true); }
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// the diagnostics stay with the visitor: left behind for a moment, they glide back to his left side
const goal = new THREE.Object3D();
let left = 0, gliding = false;
function follow(dt) {
  if (!diagnostics.visible) return;
  const at = diagnostics.object.position, x = at.x - head.position.x, z = at.z - head.position.z;
  const behind = Math.hypot(x, z) > 2.3 || Math.abs(wrap(Math.atan2(-x, -z) - head.yaw)) > 1.75;
  left = behind ? left + dt : 0;
  if (left > 0.7) gliding = true;
  if (!gliding) return;
  before(goal, head, SIDE);
  const k = 1 - Math.exp(-dt * 7);
  at.lerp(goal.position, k); diagnostics.object.quaternion.slerp(goal.quaternion, k);
  if (at.distanceTo(goal.position) < 0.03) gliding = false;
}

// ---- the visitor starts at the table and faces it, wherever he really stands and looks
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
    rig.position.y = p.y < SEATED ? STANDING - p.y : 0;            // seated, he sees the room from a standing height
  }
  // he began seated and has now stood up: the room comes back to its true height
  risen = rig.position.y > 0 && p.y > SEATED + 0.08 ? risen + dt : 0;
  if (risen > 0.7) rig.position.y = Math.max(0, rig.position.y - dt * 0.9);
  head.position.applyAxisAngle(UP, rig.rotation.y).add(rig.position);
  head.quaternion.premultiply(rig.quaternion);
  head.yaw = turnOf(head.quaternion);
  if (placing > 0 && --placing === 0) {
    panel.object.position.set(0, THREE.MathUtils.clamp(head.position.y - 0.2, 1.33, 1.55), -1.2);   // behind the table, above the cubes
    panel.object.lookAt(head.position);
    diagnostics.bring(head, SIDE);
  }
}

// ---- pace: frames in the last second, the longest gap, and the time our own code takes
const pace = { fps: 0, longest: 0, script: '0.0' }, times = [];
let cost = 0;
function measure(now, spent) {
  times.push(now);
  while (times.length > 1 && now - times[0] > 1000) times.shift();
  pace.fps = times.length > 1 ? Math.round((times.length - 1) * 1000 / (now - times[0])) : 0;
  pace.longest = Math.round(times.reduce((m, t, i) => i ? Math.max(m, t - times[i - 1]) : 0, 0));
  cost += (spent - cost) * 0.05; pace.script = cost.toFixed(1);
}

// one broken part must not take the others down with it
const told = new Map();
function guard(part, job) {
  try { job(); } catch (e) {
    const t = performance.now();
    if (t - (told.get(part) ?? -1e9) > 1000) { told.set(part, t); console.error(part + ':', e); }
  }
}

let last = 0;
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
    guard('panels', () => { follow(dt); watchControllers(); });
  }
  room.tick(performance.now());
  guard('drawing', () => { panel.refresh(performance.now()); diagnostics.refresh(performance.now()); });
  measure(now, performance.now() - began);
  renderer.render(scene, camera);
}

function watchControllers() {
  const l = input.side('left'), r = input.side('right');
  if (l?.controller.visible && r?.controller.visible) panel.mark('controllers');
  panel.warn(input.quiet ? 'No controllers yet. Pull a trigger on each one.\nStill nothing? Press the Meta button, then Resume.' : '');
}

// ---- in and out of VR
const tell = (text, tone = '') => { $('note').textContent = text; $('note').className = tone; };
async function start(session) {
  try { await renderer.xr.setSession(session); }
  catch (e) { console.error(e); tell(`VR did not start: ${e.message}`, 'bad'); session.end().catch(() => {}); }
}
async function enter() {
  unlock();
  try { await start(await navigator.xr.requestSession('immersive-vr', SESSION)); }
  catch (e) { console.error(e); tell(`The headset refused to start VR: ${e.message}`, 'bad'); }
}
const offer = () => navigator.xr.offerSession?.('immersive-vr', SESSION).then(start).catch(() => {});   // the browser's own VR button

renderer.xr.addEventListener('sessionstart', () => {
  placing = 8; last = performance.now(); times.length = 0; input.restart(); gliding = false; left = 0;
  $('card').hidden = true;
  renderer.xr.getReferenceSpace().addEventListener('reset', () => { placing = 2; });      // held Meta button: back to the table
});
renderer.xr.addEventListener('sessionend', () => {
  walker.stop(); preview();
  $('card').hidden = false; $('last').hidden = false;
  $('last-title').textContent = `Last visit: ${panel.finished} of ${panel.tasks.length} done, ${window.ERRORS.total || 'no'} error${window.ERRORS.total === 1 ? '' : 's'}`;
  $('last-text').textContent = [...panel.tasks.map(t => `${t.done.size >= t.need ? 'done' : 'open'}  ${t.text}`), ...window.ERRORS.list.map(x => `error  ${x.msg}  ${x.src}`)].join('\n');
  tell('You left VR. Press Enter VR to go back in.');
  offer();
});

// the page outside VR shows the room from the visitor's place
function preview() {
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  camera.position.set(0.05, 1.62, 0.55); camera.rotation.set(-0.3, 0.02, 0);
  camera.fov = 55; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  head.position.set(0, 1.62, 0); head.yaw = 0;
  panel.object.position.set(0, 1.42, -1.2); panel.object.lookAt(head.position); diagnostics.bring(head, SIDE);
}
addEventListener('resize', () => {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});

// Read-only window for the tests. They look here; they never act here.
window.M1 = { THREE, BUILD, INTERACTIVE, input, grabber, walker, physics, room, panel, diagnostics, head, rig, scene, renderer, checkPanel };

preview();
renderer.setAnimationLoop(frame);
for (const f of ['profilesList.json', 'meta-quest-touch-plus/profile.json', 'meta-quest-touch-plus/left.glb', 'meta-quest-touch-plus/right.glb']) fetch(`${PROFILES}/${f}`).catch(() => {});
const able = navigator.xr ? await navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : false;
$('s-gl').textContent = 'working'; $('s-gl').className = 'ok';
$('s-xr').textContent = able ? 'ready' : 'not found'; $('s-xr').className = able ? 'ok' : '';
if (able) {
  $('enter').hidden = false; $('enter').onclick = enter; offer();
  tell('Put the headset on and press Enter VR.');
} else {
  $('send').hidden = false; $('send').href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.origin + location.pathname);
  tell('This test needs the Quest 3. Open this same address in the headset\u2019s Browser.');
}
window.READY = true;
