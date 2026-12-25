// ITC virtual laboratory. Starts the engine, loads the room, connects all parts.
import * as T from '../lib/three.min.js';
import { U, Tag, mat, mesh, geo } from './gfx.js';
import { World } from './world.js';
import { Input } from './input.js';
import { Lab, STATIONS } from './lab.js';
import { Screen } from './screen.js';
import { Guide, Board, Menu } from './guide.js';
import { Xray } from './xray.js';
import { Clinic } from './clinic.js';
import { Audio } from './audio.js';
import { Props } from './props.js';
import { Tutor } from './tutor.js';
import { EQUIPMENT, STEPS } from './content.js';
import { lang, setLang, place, tr } from './i18n.js';
import { PAGE } from './page.js';

const VERSION = 6, $ = id => document.getElementById(id), q = new URLSearchParams(location.search), NAMES = Object.fromEntries(Object.entries(STATIONS).map(([k, v]) => [k, v.name]));
// ---- start page, in both languages. `now` holds what is shown, so that it can be written again in the other language
const now = { gl: ['checking'], sec: ['checking'], xr: ['checking'], note: ['load', 0] }, T9 = (k, ...a) => a.reduce((t, v, i) => t.replaceAll(`{${i}}`, v), PAGE[lang.code][k] ?? k);
const page = () => { document.documentElement.lang = lang.code; document.title = T9('title'); $('card').dir = lang.rtl ? 'rtl' : 'ltr'; for (const k of ['h', 'p', 'enter', 'flat', 'send', 'gl', 'sec', 'xr']) $('t-' + k).textContent = T9(k); $('ver').textContent = T9('ver', VERSION); for (const k of ['gl', 'sec', 'xr']) { const [t, ok] = now[k]; $('s-' + k).textContent = T9(t); $('s-' + k).className = ok === undefined ? '' : ok ? 'ok' : 'bad'; } if (!window.failed) $('note').textContent = T9(...now.note); for (const b of document.querySelectorAll('#lang button')) b.setAttribute('aria-pressed', b.dataset.l === lang.code); };
const say = (id, t, ok) => { now[id] = [t, ok]; page(); }, note = (...a) => { now.note = a; page(); }; let first = q.get('lang'); try { first ??= localStorage.getItem('itclang'); } catch { } setLang(first === 'ar' ? 'ar' : 'en'); for (const k in STATIONS) STATIONS[k].name = place(k, NAMES[k]);
let xrOK = false; window.ready = false; page(); say('sec', isSecureContext ? 'yes' : 'nohttps', isSecureContext); for (const b of document.querySelectorAll('#lang button')) b.onclick = () => app.setLang(b.dataset.l);
const offerSend = () => { $('t-send').href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.origin + location.pathname + (lang.rtl ? '?lang=ar' : '')); $('t-send').hidden = false; };
const probe = navigator.xr ? navigator.xr.isSessionSupported('immersive-vr').catch(e => { fail(T9('noxr', e.name)); return false; }) : Promise.resolve(false);
probe.then(y => { xrOK = y; say('xr', y ? 'ready' : 'nodev', y || undefined); if (!y) offerSend(); });

let renderer;
try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); say('gl', 'working', true); }
catch (e) { say('gl', 'off', false); fail(T9('nogl')); window.told = true; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .62; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
let quality = 1.15; try { quality = +localStorage.getItem('itcq') || 1.15; } catch { } renderer.xr.setFramebufferScaleFactor(quality); renderer.xr.setFoveation(.35); document.body.prepend(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', () => fail(T9('lost')));
const scene = new T.Scene(); scene.background = new T.Color(0xdfe6e8); const camera = new T.PerspectiveCamera(66, innerWidth / innerHeight, .03, 40); camera.rotation.order = 'YXZ'; const rig = new T.Group(); rig.add(camera); scene.add(rig);

const app = window.app = { T, renderer, scene, camera, rig, packSize: window.PACK_SIZE || 3e6, version: VERSION, seated: false, explore: false, fps: 0 };
app.solids = [[-3, 2.35, -9, -1.6], [2.35, 9, -9, -1.58], [-9, -3.26, -9, -1.64], [-9, -3.24, -1.7, 2.6], [-1.66, .87, 1.34, 2.61], [3.4, 9, -1.75, 1.12], [-9, -3.08, 3.38, 9]];
app.audio = new Audio(app); new Input(app); app.world = new World(app);

// ---- moving between places
const dark = mesh(new T.SphereGeometry(.35, 16, 12), new T.MeshBasicMaterial({ color: 0x0b1418, side: T.BackSide, transparent: true, opacity: 0, depthTest: false, toneMapped: false }), null, scene); dark.renderOrder = 99; dark.visible = false; let fd = null;
app.fade = (s, mid) => { fd = { t: 0, s, mid, done: false }; };
app.goto = st => { const s = STATIONS[st]; app.fade(.42, () => { app.input.place(s.x, s.z, s.yaw, s.pitch); app.at = st; if (app.explore) app.goGuide(st); }); };
app.goGuide = st => app.lab.guide.put(st);
app.toClinic = () => { app.menu.toggle(false); app.lab.leave(); app.explore = false; app.lab.guide.mesh.visible = false; app.goto('clinic'); app.clinic.begin(); };
app.exploreMode = () => { app.menu.toggle(false); app.lab.leave(); app.explore = true; app.clinic.open = false; app.clinic.draw(); app.lab.guide.put(STATIONS[app.at]?.guide ? app.at : 'entrance'); app.audio.say('l_explore'); };
app.begin = (mode, k = 0, was) => { app.menu.toggle(false); app.explore = false; app.clinic.open = false; app.clinic.draw(); app.lab.start(mode, k, was).catch(e => { if (!e?.cancel) { console.error(e); fail(e.message); } }); };
app.setSeated = on => { app.seated = on; rig.position.y = on && renderer.xr.isPresenting ? .36 : 0; };

app.setLang = code => { setLang(code); try { localStorage.setItem('itclang', lang.code); } catch { } for (const k in STATIONS) STATIONS[k].name = place(k, NAMES[k]); page(); if (!window.ready) return; for (const p of pads) p.tag.set(STATIONS[p.id].name, null, 'go'); app.xray.tags.forEach(t => t.set(tr(t.name), null, 'light')); app.lab.redraw(); app.menu.draw(); app.clinic.draw(); app.tutor.relabel(); app.audio.relang(); };

const pads = []; function makePads() {
  for (const [id, s] of Object.entries(STATIONS)) {
    if (id === 'entrance') continue; const g = new T.Group(); g.position.set(s.x, .006, s.z); const mk = (r0, r1, o) => { const m = mesh(new T.RingGeometry(r0, r1, 56).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: o, depthWrite: false, toneMapped: false }), null, g); return m; }; const ring = mk(.27, .3, .8), disc = mk(0, .26, .16);
    const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, 'rgba(255,128,32,.75)'); gr.addColorStop(1, 'rgba(255,128,32,0)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 64); const beam = mesh(new T.CylinderGeometry(.285, .285, 1.5, 40, 1, true).translate(0, .75, 0), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, side: T.DoubleSide, depthWrite: false, toneMapped: false }), null, g); const tag = new Tag(); tag.set(s.name, null, 'go'); tag.m.scale.setScalar(.52); tag.m.position.set(0, 1.72, 0); g.add(tag.m); scene.add(g); pads.push({ id, x: s.x, z: s.z, g, ring, disc, beam, tag, go: () => app.goto(id) });
  }
  app.input.pads = () => pads.filter(p => p.g.visible);
}
function drawPads(now) { const h = app.input.head, L = app.lab; for (const p of pads) { const d = Math.hypot(h.x - p.x, h.z - p.z), goal = L.goal === p.id; p.g.visible = goal ? d > .3 : d > .7 && (app.explore || L.k < 0 && !app.menu.mesh.visible); if (p.id === 'screen' && !goal) p.g.visible = false; p.beam.visible = goal; p.tag.m.visible = goal || app.explore; const c = goal ? 0xff7a1a : 0xffffff; p.ring.material.color.set(c); p.disc.material.color.set(c); p.disc.material.opacity = goal ? .3 + .14 * Math.sin(now * .006) : .14; p.ring.scale.setScalar(goal ? 1 + .05 * Math.sin(now * .006) : 1); if (p.tag.m.visible) { p.tag.m.lookAt(h); p.tag.m.position.y = goal ? 1.72 : .5; p.tag.m.scale.setScalar(goal ? .3 + .1 * d : .2 + .06 * d); } } }

let pinMesh, pins = []; function makePins() {
  const at = { injector: ['holder', .16], cellport: ['cell', .05], refport: ['ref', .05], itc: ['itcdisplay', .02], washmod: ['washmod', 0], xray: ['xray', .8], pc: ['screen', .26], spectro: ['spectro', -.08], centrifuge: ['centrifuge', -.05], degasser: ['degasser', -.09], pipettes: ['pipettes', -.05], ice: ['ice', 0], buffers: ['buffers', 0], ph: ['ph', 0], vortex: ['vortex', 0], fridge: ['fridge', -.6], hood: ['hood', 0], balance: ['balance', 0], microscope: ['microscope', 0], hotplate: ['hotplate', 0], hplc: ['hplc', 0], sink: ['sink', .05], shower: ['shower', .55], extinguisher: ['extinguisher', .06], firstaid: ['firstaid', 0], ppe: ['gloves', .08], bin: ['bin', .05], clinic: ['clinic', .55] };
  for (const k in EQUIPMENT) { const a = at[k]; const p = k === 'coats' ? new T.Vector3(.93, 1.62, 3.72) : app.world.M[a[0]].p.clone().add(new T.Vector3(0, a[1], 0)); pins.push({ pos: () => p, r: .06, label: () => EQUIPMENT[k][0], sub: () => EQUIPMENT[k][1] }); }
  pinMesh = new T.InstancedMesh(new T.SphereGeometry(.013, 14, 10), new T.MeshBasicMaterial({ color: 0x19b5b0, toneMapped: false }), pins.length); const m = new T.Matrix4(); pins.forEach((p, i) => pinMesh.setMatrixAt(i, m.setPosition(p.pos()))); pinMesh.frustumCulled = false; pinMesh.visible = false; scene.add(pinMesh); app.input.pins = () => app.explore ? pins : [];
}

// ---- every frame
let last = 0, nf = 0, t0 = 0, settle = 0, low = 0, stay = null, spot = null;
app.tick = (dt, now) => {
  U.time.value += dt; app.input.update(dt); app.lab.update(dt, now); app.props.update(dt); const ex = app.world.expo ?? 1; U.expo.value += (ex - U.expo.value) * Math.min(1, dt * 2.5); app.xray.update(dt); app.audio.update(dt, app.input.head, app.input.headQ); if (!renderer.xr.isPresenting) app.lab.guide.corner(camera); else if (app.lab.guide.flat) app.lab.guide.uncorner(app.at || app.lab.station); app.tutor.update(dt); drawPads(now); pinMesh.visible = app.explore;
  if (fd) { fd.t += dt; const k = fd.t / fd.s; if (k >= .5 && !fd.done) { fd.done = true; fd.mid?.(); } dark.position.copy(app.input.head); dark.material.opacity = k < .5 ? Math.min(1, k * 2.4) : Math.max(0, 1 - (k - .5) * 2.2); dark.visible = true; if (k >= 1) { fd = null; dark.visible = false; } }
};
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; const xr = renderer.xr.isPresenting;
  if (xr) { if (settle && --settle === 0) { const s = stay || (app.clinic.open ? STATIONS.clinic : app.lab.k >= 0 || app.explore ? STATIONS[app.at || app.lab.station] : STATIONS.entrance); app.setSeated(app.seated); app.input.place(s.x, s.z, s.yaw, s.pitch); if (!stay && app.lab.k < 0 && !app.clinic.open && !app.explore && !app.tutor.page) setTimeout(() => app.menu.toggle(true), 120); stay = null; } if (!t0) { t0 = now; nf = 0; } else if (++nf && now - t0 > 3000) { app.fps = Math.round(nf * 1000 / (now - t0)); t0 = now; nf = 0; if (app.fps < 66) { low++; renderer.xr.setFoveation(1); if (low === 4) try { localStorage.setItem('itcq', '1'); } catch { } } else low = 0; } } else t0 = 0;
  // one error in the program must never freeze the picture in the headset; it is shown in the menu instead
  try { app.tick(dt, now); } catch (e) { if (!app.bug) { console.error(e); app.bug = e.message; app.menu.draw(); } }
  renderer.render(scene, camera);
  if (xr && !settle) { const f = app.input.headQ, h = app.input.head; spot = { x: h.x, z: h.z, yaw: Math.atan2(2 * (f.w * f.y + f.x * f.z), 1 - 2 * (f.x * f.x + f.y * f.y)) }; }
}
const flat = () => { rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.fov = 66; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); const s = STATIONS[app.at || 'entrance']; camera.position.set(s.x, 1.62, s.z); camera.rotation.set(-.12, s.yaw, 0); };
renderer.xr.addEventListener('sessionstart', () => { settle = 8; stay = null; $('card').hidden = true; app.audio.unlock(); const ses = renderer.xr.getSession(); try { ses.updateTargetFrameRate?.(72)?.catch?.(() => { }); } catch { } ses.addEventListener('visibilitychange', () => app.audio.sleep(ses.visibilityState === 'hidden')); renderer.xr.getReferenceSpace()?.addEventListener?.('reset', () => { stay = spot; settle = 6; }); });
renderer.xr.addEventListener('sessionend', () => { flat(); $('card').hidden = false; note('ended'); });
document.addEventListener('visibilitychange', () => { if (!renderer.xr.isPresenting) app.audio.sleep(document.hidden); });
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'm' && $('card').hidden) app.menu.toggle(); });
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

async function boot() {
  flat(); const bar = k => { window.beat = Date.now(); if (window.failed) return; $('bar').style.width = Math.round(k * 100) + '%'; note('load', Math.round(k * 100)); }; bar(0);
  const fonts = [['inter-latin.woff2', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'], ['inter-greek.woff2', 'U+0370-03FF']].map(async ([f, r]) => { const F = new FontFace('Inter', `url(lib/${f})`, { weight: '100 900', unicodeRange: r }); document.fonts.add(await F.load()); }).concat([500, 700].map(async w => { const F = new FontFace('Plex Arabic', `url(lib/arabic-${w}.woff2)`, { weight: String(w), unicodeRange: 'U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFC' }); document.fonts.add(await F.load()); }));
  await Promise.all([app.world.load(k => bar(k * .95)), ...fonts.map(p => p.catch(() => { }))]);
  new Lab(app); app.lab.build(); new Props(app); app.xray = new Xray(app); new Screen(app); new Guide(app); new Tutor(app); new Board(app); app.menu = new Menu(app); app.clinic = new Clinic(app); makePads(); makePins();
  const [poses] = await Promise.all([fetch('data/poses.json').then(r => r.json())]); app.input.loadHands(poses, new T.GLTFLoader()).catch(e => console.warn('hands', e));
  // prepare every material and picture now, so that nothing stutters inside the headset
  app.menu.draw(); renderer.compile(scene, camera); for (const p of app.input.panels) renderer.initTexture(p.tex); scene.traverse(o => { const m = o.material?.map; if (m?.isTexture) renderer.initTexture(m); });
  bar(1); renderer.setAnimationLoop(frame); window.ready = true; if (window.failed) { window.failed = false; $('note').className = ''; page(); } setTimeout(() => app.world.prefetchNight(), 20000); await probe; $('barbox').hidden = true; $('t-enter').hidden = !xrOK; $('t-flat').hidden = false; $('t-flat').className = xrOK ? 'second' : ''; note(xrOK ? 'go' : matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse');
  const jump = q.get('step'); if (jump) { $('card').hidden = true; app.begin(q.get('mode') || 'guided', Math.max(0, STEPS.findIndex(s => s.id === jump))); app.goto(STEPS.find(s => s.id === jump)?.station || 'entrance'); }
}
$('t-enter').onclick = () => { app.audio.unlock(); navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'layers', 'hand-tracking'] }).then(s => renderer.xr.setSession(s)).catch(e => fail(T9('nostart', e.name + ' ' + e.message))); };
$('t-flat').onclick = () => { app.audio.unlock(); $('card').hidden = true; if (app.lab.k < 0) app.menu.toggle(true); };
boot().catch(e => { console.error(e); fail(/fetch|load|network/i.test(e.message) ? T9('nofile') : e.message || String(e)); });
