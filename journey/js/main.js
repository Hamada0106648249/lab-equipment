// The journey of a drug. Starts the engine, holds the journey's place, and moves the visitor between worlds.
import * as T from '../lib/three.min.js';
import { U, brand } from './gfx.js';
import { Input } from './input.js';
import { Tutor, Menu, Board, inFront } from './ui.js';
import { STATIONS, STEPS } from './story.js';
import { World, MembraneWorld, BloodWorld, GutWorld, StomachWorld, SignalWorld, WORLD_OF, SHOT, ENV, pinsFor } from './scenes.js';
import { Labels } from './labels.js';
import { Voice } from './voice.js';
import { sky } from './palette.js';
import { shadowRig } from './shadow.js';
import { useShadow } from './mol.js';

const VERSION = 2, $ = id => document.getElementById(id), q = new URLSearchParams(location.search);
window.REV = '?v=' + VERSION;
const say = (id, t, cls) => { const e = $('s-' + id); if (e) { e.textContent = t; e.className = cls || ''; } };
const note = t => { if (!window.failed) $('note').textContent = t; };

let xrOK = false; window.ready = false;
say('sec', isSecureContext ? 'yes' : 'needs https', isSecureContext ? 'ok' : 'bad');
const probe = navigator.xr ? navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : Promise.resolve(false);
probe.then(y => { xrOK = y; say('xr', y ? 'ready' : 'not found', y ? 'ok' : ''); if (!y) { $('t-send').href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.origin + location.pathname); $('t-send').hidden = false; } });

let renderer;
try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); say('gl', 'working', 'ok'); }
catch (e) { say('gl', 'off', 'bad'); fail('this browser cannot draw 3D graphics.'); window.told = true; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.3;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
let quality = 1.15; try { quality = +localStorage.getItem('journeyq') || 1.15; } catch { }
renderer.xr.setFramebufferScaleFactor(quality); renderer.xr.setFoveation(.35);
document.body.prepend(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', () => fail('the graphics card dropped the picture. Reload the page.'));

// The key light's depth map. Nothing in a station moves once it is framed, so this is drawn
// once on arrival and read for nothing thereafter.
const sun = shadowRig(renderer, 2048); useShadow(sun.uniforms);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(64, innerWidth / innerHeight, .02, 60); camera.rotation.order = 'YXZ';
const rig = new T.Group(); rig.add(camera); scene.add(rig);
const SKY = sky(scene, ENV.membrane.top, ENV.membrane.bot, 40);
const SKYBASE = { top: new T.Color(), bot: new T.Color() };

const app = window.app = { T, renderer, scene, camera, rig, sun, version: VERSION, fps: 0, s: 0, k: 0 };
new Input(app);
app.clamp = (x, z) => { const r = Math.hypot(x, z); return r > 1.25 ? [x / r * 1.25, z / r * 1.25] : [x, z]; };

// ---- the floor the visitor stands on: a quiet disc, so there is always a sense of where the ground is
const floor = new T.Mesh(new T.RingGeometry(.1, 1.45, 72), new T.MeshBasicMaterial({ color: 0xbfe2ea, transparent: true, opacity: .13, depthWrite: false, toneMapped: false }));
floor.rotation.x = -Math.PI / 2; floor.position.y = .004; scene.add(floor);
const ring = new T.Mesh(new T.RingGeometry(1.42, 1.46, 72), new T.MeshBasicMaterial({ color: 0x9fdfe8, transparent: true, opacity: .4, depthWrite: false, toneMapped: false }));
ring.rotation.x = -Math.PI / 2; ring.position.y = .005; scene.add(ring);

const worlds = {};
async function worldFor(id) {
  const kind = WORLD_OF[id] || 'membrane';
  if (!worlds[kind]) {
    const K = { membrane: MembraneWorld, blood: BloodWorld, gut: GutWorld, stomach: StomachWorld, signal: SignalWorld }[kind] || World;
    worlds[kind] = new K(app, kind);
  }
  return worlds[kind].ready();
}


app.labels = new Labels(app);
app.voice = new Voice(app);
fetch('data/docking.json' + REV).then(r => r.json()).then(d => { app.board = new Board(app, d); app.input.panels.push(app.board); }).catch(() => { });
app.tutor = new Tutor(app);
app.menu = new Menu(app);
app.input.panels = [app.tutor, app.menu];

// ---- moving between stations
const dark = new T.Mesh(new T.SphereGeometry(.3, 16, 12), new T.MeshBasicMaterial({ color: 0x060b10, side: T.BackSide, transparent: true, opacity: 0, depthTest: false, toneMapped: false }));
dark.renderOrder = 99; dark.visible = false; scene.add(dark);
let fd = null;
app.fade = (s, mid) => { fd = { t: 0, s, mid, done: false }; };

let current = null;
async function enter(i, k) {
  const st = STATIONS[i], shot = SHOT[st.id], w = await worldFor(st.id);
  if (current && current !== w) current.show(false);
  current = w; w.show(true);
  if (w.cut) w.cut(...(shot.cut || [0, 0, 0]));
  if (w.glass) w.glass(shot.glass ?? 1);
  if (w.only) w.only(shot.show || { mem: 1, skin: 1, drug: 1 });
  if (w.wobble) { w.shaking = st.id === 'motion'; w.wobble(w.shaking ? 1 : 0, 0); }
  w.frame(shot.at, shot.scale, shot.put, shot.spin || 0);
  w.group.updateMatrixWorld(true);
  app.sunInfo = sun.bake(scene, new T.Box3().setFromObject(w.group));
  const wantBoard = st.id === 'pocket' || st.id === 'energy';
  if (app.board) {
    app.board.put(wantBoard);
    if (wantBoard) {
      app.board.mesh.position.set(-1.32, 1.45, -0.98);
      app.board.mesh.rotation.set(0, Math.PI / 3.2, 0);
    }
  }
  app.labels.use(w.group);
  app.labels.set(pinsFor(w, st.id));
  const e = ENV[st.env] || ENV.membrane;
  SKY.material.uniforms.uTop.value.set(e.top); SKY.material.uniforms.uBot.value.set(e.bot);
  SKYBASE.top.set(e.top); SKYBASE.bot.set(e.bot);
  app.beat = st.id === 'heart' ? { bpm: 92, want: 92 } : null;
  app.tutor.goto(i, k); app.s = i; app.k = app.tutor.k;
  app.voice.say(st.id + '_' + app.k);
  placeTutor();
}
app.goStation = (i, k = 0) => { app.fade(.5, () => enter(Math.max(0, Math.min(STATIONS.length - 1, i)), k)); };
app.goStep = k => { app.tutor.goto(app.s, k); app.k = app.tutor.k; app.voice.say(STATIONS[app.s].id + '_' + app.k); };

function placeTutor() { app.tutor.mesh.visible = true; inFront(app.tutor.mesh, app, 0.86, .80); }

// ---- every frame
let last = 0, nf = 0, t0 = 0, settle = 0, low = 0;
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
  const xr = renderer.xr.isPresenting;
  if (xr) {
    if (settle && --settle === 0) app.input.place(0, 0, 0, -.1);
    if (!t0) { t0 = now; nf = 0; }
    else if (++nf && now - t0 > 3000) { app.fps = Math.round(nf * 1000 / (now - t0)); t0 = now; nf = 0;
      if (app.fps < 66) { low++; renderer.xr.setFoveation(1); if (low === 4) try { localStorage.setItem('journeyq', '1'); } catch { } } else low = 0; }
  } else t0 = 0;
  try {
    U.time.value += dt; app.input.update(dt); current?.update(dt, now); app.labels?.update();
    if (app.beat) {                                  // the last station is felt rather than looked at
      const B = app.beat;
      B.want = [92, 92, 70][Math.min(2, app.k)];
      B.bpm += (B.want - B.bpm) * Math.min(1, dt * .5);
      const ph = ((now || 0) / 1000) * (B.bpm / 60) % 1;
      const k = Math.exp(-ph * 9) * .55 + Math.exp(-Math.max(0, ph - .22) * 11) * .25;
      SKY.material.uniforms.uTop.value.copy(SKYBASE.top).multiplyScalar(1 + k * .9);
      SKY.material.uniforms.uBot.value.copy(SKYBASE.bot).multiplyScalar(1 + k * 1.5);
    }
    if (fd) { fd.t += dt; const k = fd.t / fd.s;
      if (k >= .5 && !fd.done) { fd.done = true; fd.mid?.(); }
      dark.position.copy(app.input.head); dark.material.opacity = k < .5 ? Math.min(1, k * 2.4) : Math.max(0, 1 - (k - .5) * 2.2);
      dark.visible = true; if (k >= 1) { fd = null; dark.visible = false; } }
    floor.position.y = ring.position.y - .001;
  } catch (e) { if (!app.bug) { console.error(e); app.bug = e.message; } }
  renderer.render(scene, camera);
}

const flat = () => { rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.fov = 64; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); camera.position.set(0, 1.6, 0); camera.rotation.set(-.1, 0, 0); };
renderer.xr.addEventListener('sessionstart', () => { settle = 8; $('card').hidden = true; app.voice.replay(); });
renderer.xr.addEventListener('sessionend', () => { flat(); app.voice.stop(); $('card').hidden = false; note('You left VR. Press Enter VR to go back in.'); });
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if ($('card').hidden === false) return;
  if (key === 'm') app.menu.toggle();
  else if (key === 'arrowright' || key === ' ') app.tutor.next();
  else if (key === 'arrowleft') app.tutor.back();
});

async function boot() {
  flat();
  const bar = k => { window.beat = Date.now(); if (window.failed) return; $('bar').style.width = Math.round(k * 100) + '%'; note('Building the molecules, ' + Math.round(k * 100) + '%'); };
  bar(.05);
  try { const F = new FontFace('Inter', 'url(lib/inter-latin.woff2)', { weight: '100 900' }); document.fonts.add(await F.load()); } catch { }
  try { brand.img = await createImageBitmap(await (await fetch('lib/logo.webp' + REV)).blob()); } catch { }
  bar(.15);
  await enter(3, 0);              // the heart cell surface: the first station with a world of its own
  bar(.9);
  renderer.compile(scene, camera);
  for (const p of app.input.panels) renderer.initTexture(p.tex);
  bar(1);
  renderer.setAnimationLoop(frame); window.ready = window.READY = true;
  if (window.failed) { window.failed = false; $('note').className = ''; }
  await probe;
  $('barbox').hidden = true; $('t-enter').hidden = !xrOK; $('t-flat').hidden = false; $('t-flat').className = xrOK ? 'second' : '';
  note(xrOK ? 'Put the headset on and press Enter VR.' : 'Press Start on this screen. Arrow keys move through the steps, M opens the contents.');
  const j = q.get('at'); if (j) { const i = STATIONS.findIndex(s => s.id === j); if (i >= 0) await enter(i, 0); }
}
$('t-enter').onclick = () => navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'layers', 'hand-tracking'] })
  .then(s => renderer.xr.setSession(s)).catch(e => fail('the headset refused to start: ' + e.name + ' ' + e.message));
$('t-flat').onclick = () => { $('card').hidden = true; placeTutor(); app.voice.replay(); };
boot().catch(e => { console.error(e); fail(/fetch|load|network/i.test(e.message) ? 'a file did not arrive. Check the connection and reload.' : e.message || String(e)); });
