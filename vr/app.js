// ITC lab headset test: one room, one calorimeter, one working button.
// Everything loads from this folder. No outside address is contacted.
import * as T from './lib/three.min.js';

const VERSION = 2;
const $ = id => document.getElementById(id);
const say = (id, text, ok) => { $(id).textContent = text; $(id).className = ok === undefined ? '' : ok ? 'ok' : 'bad'; };

// ---------------------------------------------------------------- what this device can do
const HELP = 'Here you can drag to look around and click the orange button. For VR, send this page to your headset.';
const VRHELP = 'Press Enter VR. If the headset asks for permission, choose Allow.';
let ready = false;
$('ver').textContent = 'version ' + VERSION; $('enter').disabled = true;
say('s-sec', isSecureContext ? 'yes' : 'no (VR needs https)', isSecureContext);
// Meta's own page that opens an address in the headset's browser
const offerSend = () => { $('send').href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.origin + location.pathname); $('send').hidden = false; };
if (!navigator.xr) { say('s-xr', 'not on this device'); offerSend(); }
else navigator.xr.isSessionSupported('immersive-vr').then(yes => {
  say('s-xr', yes ? 'ready' : 'not on this device', yes || undefined); $('enter').hidden = !yes; if (!yes) offerSend(); if (ready) $('note').textContent = yes ? VRHELP : HELP;
}).catch(e => { say('s-xr', 'blocked', false); fail('this page is not allowed to start VR (' + e.name + ').'); });

// ---------------------------------------------------------------- renderer
let renderer;
try {
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  say('s-gl', 'working', true);
} catch (e) {
  say('s-gl', 'turned off', false); fail('3D graphics are turned off in this browser, so the room cannot be shown here. It can still work on your Quest 3.'); window.told = true; throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;           // shadows are computed once, then cost nothing per frame
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(0.5);
renderer.xr.setFramebufferScaleFactor(1.2);      // sharper text; this scene is light enough for it
document.body.prepend(renderer.domElement);

const scene = new T.Scene();
scene.background = new T.Color(0xdfe6e8);
const pm = new T.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const rig = new T.Group(); scene.add(rig);
const camera = new T.PerspectiveCamera(62, innerWidth / innerHeight, 0.03, 30);
camera.rotation.order = 'YXZ';
const START = 0.02;                               // metres from the bench centre line where you stand in VR
const flatView = () => { rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.position.set(.05, 1.6, .5); camera.rotation.set(-.17, 0, 0); camera.fov = 62; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
flatView();
rig.add(camera);

scene.add(new T.HemisphereLight(0xffffff, 0xb9b2a6, 0.55));
const sun = new T.DirectionalLight(0xfff6e8, 1.9);
sun.position.set(-1.3, 2.75, 1.0); sun.target.position.set(0.1, 0.9, -0.95);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.2, bottom: -2.2, near: 0.2, far: 5 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012;
scene.add(sun, sun.target);

// ---------------------------------------------------------------- helpers
const M = (color, roughness = .6, metalness = 0, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const m = {
  wall: M(0xe8ebe8, .95), skirt: M(0x8b959b, .7), cab: M(0xeef0ef, .5), gap: M(0x9aa3a8, .8), top: M(0x343a40, .34),
  white: M(0xf5f6f4, .38), graphite: M(0x2a3036, .48), steel: M(0xc9cdd1, .24, 1), rubber: M(0x181b1e, .85),
  blue: M(0x1d5fb4, .42), orange: M(0xe06a14, .38, 0, { emissive: 0x5a2200 }), teal: M(0x0f8b8d, .45), yellow: M(0xe8b923, .5),
  red: M(0xc23b2e, .5), amber: M(0x7a3f12, .25), liquid: M(0xbfe3ea, .15), card: M(0x3c7fc4, .8), wood: M(0xb98d5f, .65),
  glass: M(0xe6f3f5, .06, 0, { transparent: true, opacity: .26, depthWrite: false }),
  lamp: new T.MeshBasicMaterial({ color: 0xffffff }), screenOff: M(0x0b0f12, .2)
};
for (const k of ['wall', 'glass', 'lamp']) m[k].userData.noCast = true;

const stat = new T.Group(); scene.add(stat);     // everything here is merged into a few draw calls
const put = (geo, mat, p = [0, 0, 0], r = [0, 0, 0], parent = stat) => {
  const o = new T.Mesh(geo, mat); o.position.set(...p); o.rotation.set(...r); parent.add(o); return o;
};
const box = (w, h, d, r = 0) => r ? new T.RoundedBoxGeometry(w, h, d, 3, r) : new T.BoxGeometry(w, h, d);
const cyl = (a, b, h, s = 28, open = false) => new T.CylinderGeometry(a, b, h, s, 1, open);
const group = (x, y, z, ry = 0, parent = stat) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };
const canvasTex = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.ctx = x; return t;
};
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // same room every time

function bake(g) {
  g.updateMatrixWorld(true);
  const by = new Map();
  g.traverse(o => {
    if (!o.isMesh) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    geo.applyMatrix4(o.matrixWorld); geo.clearGroups();
    if (!by.has(o.material)) by.set(o.material, []);
    by.get(o.material).push(geo);
  });
  g.clear();
  for (const [mat, list] of by) {
    const o = new T.Mesh(T.mergeGeometries(list), mat);
    o.castShadow = !mat.userData.noCast; o.receiveShadow = !mat.isMeshBasicMaterial; g.add(o);
  }
}

// ---------------------------------------------------------------- room (6 x 5 x 2.8 m)
const floorTex = canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = '#c3c9cb'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { x.fillStyle = rnd() > .5 ? '#b4bcbf' : '#d3d8d9'; x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.5, 1 + rnd() * 2.5); }
  x.strokeStyle = '#a5adb0'; x.lineWidth = 4; x.strokeRect(0, 0, w, h);
});
floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(10, 5 / .6);
const floor = put(new T.PlaneGeometry(6, 5), M(0xffffff, .42, 0, { map: floorTex }), [0, 0, 1.2], [-Math.PI / 2, 0, 0], scene); floor.receiveShadow = true;
const ceilTex = canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = '#f3f4f2'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { x.fillStyle = '#dfe2df'; x.fillRect(rnd() * w, rnd() * h, 2, 2); }
  x.strokeStyle = '#cfd4d2'; x.lineWidth = 6; x.strokeRect(0, 0, w, h);
});
ceilTex.wrapS = ceilTex.wrapT = T.RepeatWrapping; ceilTex.repeat.set(10, 5 / .6);
put(new T.PlaneGeometry(6, 5), M(0xffffff, .95, 0, { map: ceilTex }), [0, 2.8, 1.2], [Math.PI / 2, 0, 0], scene);
for (const [x, z] of [[-1.5, -.3], [1.5, -.3], [-1.5, 2.1], [1.5, 2.1]]) {
  put(box(1.22, .02, .34), m.steel, [x, 2.795, z]); put(box(1.18, .022, .30), m.lamp, [x, 2.791, z]);
}
put(new T.PlaneGeometry(6, 2.8), m.wall, [0, 1.4, -1.3]);
put(new T.PlaneGeometry(6, 2.8), m.wall, [0, 1.4, 3.7], [0, Math.PI, 0]);
put(new T.PlaneGeometry(5, 2.8), m.wall, [-3, 1.4, 1.2], [0, Math.PI / 2, 0]);
put(new T.PlaneGeometry(5, 2.8), m.wall, [3, 1.4, 1.2], [0, -Math.PI / 2, 0]);
put(box(6, .1, .02), m.skirt, [0, .05, 3.69]); put(box(.02, .1, 5), m.skirt, [-2.99, .05, 1.2]); put(box(.02, .1, 5), m.skirt, [2.99, .05, 1.2]);
// window on the left wall
const sky = canvasTex(256, 192, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7fb6e0'); g.addColorStop(1, '#eaf4f8'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) { const b = 18 + rnd() * 46; x.fillStyle = `rgba(150,165,175,${.45 + rnd() * .35})`; x.fillRect(i * 17 - 4, h - b, 13 + rnd() * 8, b); }
});
put(new T.PlaneGeometry(1.7, 1.15), new T.MeshBasicMaterial({ map: sky }), [-2.985, 1.6, .7], [0, Math.PI / 2, 0], scene);
for (const [y, h, z, d] of [[1.0, .05, .7, 1.8], [2.2, .05, .7, 1.8], [1.6, 1.2, -.175, .05], [1.6, 1.2, 1.575, .05], [1.6, 1.2, .7, .035]]) put(box(.05, h, d), m.cab, [-2.97, y, z]);
// door on the right wall
put(box(.05, 2.1, 1.0), m.gap, [2.985, 1.05, 1.9]); put(box(.055, 2.04, .92), m.wood, [2.975, 1.02, 1.9]);
put(box(.06, .5, .18), m.glass, [2.97, 1.5, 1.66]); put(cyl(.011, .011, .13, 14), m.steel, [2.92, 1.02, 1.56], [Math.PI / 2, 0, 0]);

// ---------------------------------------------------------------- bench, cabinets, wall services
const TOP = 0.92;                                 // bench surface height
put(box(4.6, .036, .8, .008), m.top, [0, TOP - .018, -.9]);
put(box(4.6, .1, .016), m.top, [0, TOP + .05, -1.288]);
put(box(4.5, .1, .6), m.graphite, [0, .05, -.96]);
for (let i = 0; i < 5; i++) {
  const x = -1.8 + i * .9;
  put(box(.89, .78, .66), m.gap, [x, .49, -.95]);
  put(box(.87, .17, .02, .004), m.cab, [x, .79, -.612]); put(box(.2, .012, .02, .004), m.steel, [x, .8, -.595]);
  for (const s of [-1, 1]) { put(box(.431, .57, .02, .004), m.cab, [x + s * .2185, .41, -.612]); put(box(.012, .16, .02, .004), m.steel, [x + s * .04, .56, -.595]); }
}
put(box(4.6, .085, .045, .006), m.cab, [0, 1.13, -1.278]);
for (let i = 0; i < 9; i++) { const x = -2.05 + i * .5; put(box(.075, .06, .006, .004), m.white, [x, 1.13, -1.253]); for (const s of [-1, 1]) put(cyl(.004, .004, .004, 10), m.rubber, [x + s * .011, 1.13, -1.249], [Math.PI / 2, 0, 0]); }
// wall cabinets, right
for (let i = 0; i < 2; i++) {
  const x = 1.28 + i * .62; put(box(.615, .68, .33), m.cab, [x, 1.95, -1.13]); put(box(.6, .67, .004), m.gap, [x, 1.95, -.964]);
  for (const s of [-1, 1]) { put(box(.297, .665, .018, .004), m.cab, [x + s * .152, 1.95, -.957]); put(box(.01, .11, .016, .003), m.steel, [x + s * .022, 1.72, -.942]); }
}
// open shelves, left
for (const y of [1.6, 1.96]) { put(box(1.3, .022, .24, .004), m.cab, [-1.6, y, -1.18]); for (const x of [-2.15, -1.05]) { put(box(.014, .012, .2), m.steel, [x, y - .017, -1.19]); put(box(.014, .1, .012), m.steel, [x, y - .06, -1.292]); }; }

const labelTex = canvasTex(128, 96, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d5fb4'; x.fillRect(0, 0, w, 20); x.fillStyle = '#14212b'; for (let i = 0; i < 4; i++) x.fillRect(12, 34 + i * 14, i % 2 ? 66 : 100, 5); });
const mLabel = M(0xffffff, .8, 0, { map: labelTex });
function bottle(x, y, z, s = 1, body = m.glass, cap = m.blue, fill = .6) {
  const g = group(x, y, z, (rnd() - .5) * .8); g.scale.setScalar(s);
  const p = [[0, 0], [.04, 0], [.043, .004], [.043, .115], [.036, .135], [.018, .15], [.018, .168]].map(a => new T.Vector2(...a));
  put(new T.LatheGeometry(p, 28), body, [0, 0, 0], [0, 0, 0], g); put(cyl(.021, .021, .026, 24), cap, [0, .178, 0], [0, 0, 0], g);
  if (body === m.glass) put(cyl(.0405, .0405, .115 * fill, 28), m.liquid, [0, .004 + .0575 * fill, 0], [0, 0, 0], g);
  put(new T.CylinderGeometry(.0436, .0436, .055, 20, 1, true, -.75, 1.5), mLabel, [0, .062, 0], [0, 0, 0], g);
}
[[-2.08, 1.1, m.glass, m.blue], [-1.94, 1.0, m.amber, m.rubber], [-1.81, 1.15, m.glass, m.orange], [-1.66, .95, m.amber, m.blue], [-1.52, 1.1, m.glass, m.blue], [-1.36, 1.05, m.white, m.red], [-1.22, 1.0, m.glass, m.yellow]]
  .forEach(([x, s, b, c]) => bottle(x, 1.611, -1.17, s, b, c, .35 + rnd() * .5));
[[-2.0, 1.2, m.white, m.blue], [-1.84, 1.2, m.white, m.blue], [-1.45, 1.1, m.amber, m.rubber], [-1.3, 1.1, m.amber, m.rubber]].forEach(([x, s, b, c]) => bottle(x, 1.971, -1.17, s, b, c));

// ---------------------------------------------------------------- small equipment
{ // pipettes on a carousel
  const g = group(-1.02, TOP, -.98); put(cyl(.075, .085, .016, 40), m.graphite, [0, .008, 0], [0, 0, 0], g); put(cyl(.007, .007, .31, 16), m.steel, [0, .165, 0], [0, 0, 0], g); put(cyl(.05, .05, .012, 32), m.graphite, [0, .315, 0], [0, 0, 0], g);
  [m.blue, m.yellow, m.red, m.teal].forEach((c, i) => {
    const a = i * Math.PI / 2 + .5, h = group(Math.cos(a) * .06, 0, Math.sin(a) * .06, -a, g);
    put(cyl(.0125, .0095, .12, 20), m.white, [0, .25, 0], [0, 0, 0], h); put(cyl(.0065, .0045, .075, 16), m.white, [0, .155, 0], [0, 0, 0], h);
    put(cyl(.0042, .0008, .05, 14), m.glass, [0, .094, 0], [0, 0, 0], h); put(cyl(.0055, .0055, .022, 16), c, [0, .322, 0], [0, 0, 0], h); put(box(.012, .012, .03, .004), c, [.012, .3, 0], [0, 0, 0], h);
  });
}
{ // tube rack
  const g = group(-.76, TOP, -.72, .12); put(box(.17, .035, .085, .006), m.blue, [0, .0275, 0], [0, 0, 0], g);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
    const x = -.067 + i * .0268, z = -.026 + j * .026; put(cyl(.0062, .0062, .001, 14), m.rubber, [x, .0455, z], [0, 0, 0], g);
    if ((i + j) % 3 < 2) { put(cyl(.0054, .0054, .02, 14), m.glass, [x, .055, z], [0, 0, 0], g); put(cyl(.0062, .0062, .004, 14), [m.white, m.yellow, m.teal][j], [x, .067, z], [0, 0, 0], g); }
  }
}
{ // glove box and beaker
  const g = group(-1.45, TOP, -1.12, .1); put(box(.24, .075, .12, .004), m.card, [0, .0375, 0], [0, 0, 0], g); put(new T.SphereGeometry(.04, 20, 10, 0, 6.283, 0, 1.3), m.blue, [0, .055, 0], [0, 0, 0], g);
  put(cyl(.036, .036, .09, 32, true), m.glass, [-1.22, TOP + .045, -.78]); put(cyl(.0345, .0345, .045, 32), m.liquid, [-1.22, TOP + .024, -.78]);
}
{ // microcentrifuge
  const g = group(1.18, TOP, -.95, -.2); put(box(.25, .16, .29, .028), m.white, [0, .095, 0], [0, 0, 0], g); put(box(.23, .02, .27, .008), m.graphite, [0, .012, 0], [0, 0, 0], g);
  put(cyl(.1, .108, .024, 44), m.graphite, [0, .184, -.02], [0, 0, 0], g); put(cyl(.018, .018, .014, 24), m.steel, [0, .202, -.02], [0, 0, 0], g);
  put(box(.09, .034, .006, .003), m.screenOff, [-.045, .1, .145], [0, 0, 0], g); put(cyl(.014, .014, .014, 24), m.graphite, [.06, .1, .147], [Math.PI / 2, 0, 0], g);
}
{ // analytical balance
  const g = group(1.72, TOP, -.97, -.3); put(box(.21, .06, .32, .012), m.white, [0, .032, 0], [0, 0, 0], g); put(box(.2, .24, .2), m.glass, [0, .182, -.05], [0, 0, 0], g); put(box(.206, .012, .206, .004), m.graphite, [0, .306, -.05], [0, 0, 0], g);
  put(cyl(.045, .045, .005, 36), m.steel, [0, .074, -.05], [0, 0, 0], g); put(box(.1, .03, .004), m.screenOff, [0, .062, .12], [-1.1, 0, 0], g);
}
{ // stool
  const g = group(1.15, 0, .55); put(cyl(.17, .165, .05, 40), m.graphite, [0, .6, 0], [0, 0, 0], g); put(cyl(.022, .022, .5, 20), m.steel, [0, .33, 0], [0, 0, 0], g);
  for (let i = 0; i < 5; i++) { const a = i * 1.2566; put(box(.26, .022, .035, .008), m.graphite, [Math.cos(a) * .13, .075, Math.sin(a) * .13], [0, -a, 0], g); put(new T.SphereGeometry(.024, 14, 10), m.rubber, [Math.cos(a) * .25, .028, Math.sin(a) * .25], [0, 0, 0], g); }
}

// ---------------------------------------------------------------- the calorimeter (a generic instrument)
const itc = group(-.36, TOP, -.93);
const CELL = [-.06, .06];                        // x, z of the sample cell port
put(box(.34, .045, .46, .012), m.graphite, [0, .026, 0], [0, 0, 0], itc);
put(box(.345, .2, .465, .03), m.white, [0, .146, 0], [0, 0, 0], itc);
put(box(.3, .008, .4, .003), m.cab, [0, .248, 0], [0, 0, 0], itc);
for (let i = 0; i < 9; i++) put(box(.004, .004, .2), m.rubber, [.172, .09 + i * .013, -.05], [0, 0, 0], itc);
put(box(.19, .088, .008, .004), m.screenOff, [0, .168, .2325], [0, 0, 0], itc);
put(cyl(.042, .046, .012, 44), m.graphite, [CELL[0], .256, CELL[1]], [0, 0, 0], itc);
put(new T.TorusGeometry(.03, .0045, 14, 48), m.steel, [CELL[0], .263, CELL[1]], [Math.PI / 2, 0, 0], itc);
put(cyl(.0275, .008, .004, 36), m.rubber, [CELL[0], .262, CELL[1]], [0, 0, 0], itc);
put(cyl(.02, .024, .01, 32), m.graphite, [.05, .256, .06], [0, 0, 0], itc); put(cyl(.011, .013, .022, 24), m.rubber, [.05, .27, .06], [0, 0, 0], itc);          // reference cell cap
put(cyl(.018, .02, .01, 32), m.steel, [.115, .256, .06], [0, 0, 0], itc); put(cyl(.008, .008, .012, 20), m.rubber, [.115, .259, .06], [0, 0, 0], itc);            // wash port
put(box(.066, .42, .07, .014), m.white, [CELL[0], .455, -.13], [0, 0, 0], itc);                                                                           // injector column
put(box(.012, .33, .004), m.graphite, [CELL[0], .455, -.0945], [0, 0, 0], itc);
put(box(.07, .052, .25, .014), m.graphite, [CELL[0], .625, -.03], [0, 0, 0], itc);
put(cyl(.024, .024, .13, 36), m.white, [CELL[0], .545, CELL[1]], [0, 0, 0], itc); put(cyl(.0255, .0255, .012, 36), m.steel, [CELL[0], .478, CELL[1]], [0, 0, 0], itc);
put(cyl(.0055, .0055, .095, 20, true), m.glass, [CELL[0], .398, CELL[1]], [0, 0, 0], itc);
put(cyl(.0075, .0055, .012, 20), m.steel, [CELL[0], .346, CELL[1]], [0, 0, 0], itc); put(cyl(.0014, .0014, .1, 10), m.steel, [CELL[0], .3, CELL[1]], [0, 0, 0], itc);
bottle(-.03, TOP, -1.12, .95, m.glass, m.white, .8); bottle(.07, TOP, -1.15, .95, m.glass, m.red, .25);
for (const [x, z, h] of [[-.03, -1.12, .2], [.07, -1.15, .24]]) {
  const c = new T.CatmullRomCurve3([new T.Vector3(x, TOP + .17, z), new T.Vector3(x, TOP + .17 + h * .5, z + .02), new T.Vector3((x - .245) / 2, TOP + .42, z + .08), new T.Vector3(-.245, TOP + .262, -.87)]);
  put(new T.TubeGeometry(c, 40, .0022, 8), m.glass);
}
// moving parts
const stir = put(cyl(.0275, .0275, .022, 12), m.teal, [CELL[0] - .36, TOP + .459, CELL[1] - .93], [0, 0, 0], scene);
const plunger = put(cyl(.003, .003, .09, 12), m.rubber, [CELL[0] - .36, TOP + .44, CELL[1] - .93], [0, 0, 0], scene);
const led = put(box(.12, .003, .002), new T.MeshBasicMaterial({ color: 0x19c2b0 }), [-.36, TOP + .114, -.697], [0, 0, 0], scene);
const dev = canvasTex(512, 224, () => { }); put(new T.PlaneGeometry(.176, .077), new T.MeshBasicMaterial({ map: dev }), [-.36, TOP + .168, -.6925], [0, 0, 0], scene);
const name = canvasTex(512, 64, (x, w, h) => { x.fillStyle = '#f5f6f4'; x.fillRect(0, 0, w, h); x.fillStyle = '#3a444c'; x.font = '600 32px system-ui,Roboto,sans-serif'; x.textAlign = 'center'; x.fillText('Isothermal titration calorimeter', w / 2, 42); });
put(new T.PlaneGeometry(.2, .025), M(0xffffff, .5, 0, { map: name }), [-.36, TOP + .083, -.6965], [0, 0, 0], scene);

// ---------------------------------------------------------------- inject button
const con = group(-.02, TOP, -.64);
put(box(.15, .05, .12, .012), m.graphite, [0, .025, 0], [0, 0, 0], con); put(cyl(.04, .042, .008, 44), m.steel, [0, .053, -.008], [0, 0, 0], con);
const BTN = new T.Vector3(-.02, TOP + .066, -.648), BTN_R = .031;
const mBtn = m.orange.clone(); const button = put(cyl(BTN_R, BTN_R, .022, 44), mBtn, BTN.toArray(), [0, 0, 0], scene); button.castShadow = true;
const inj = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#2a3036'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '700 44px system-ui,Roboto,sans-serif'; x.textAlign = 'center'; x.fillText('INJECT', w / 2, 48); });
put(new T.PlaneGeometry(.1, .025), new T.MeshBasicMaterial({ map: inj }), [-.02, TOP + .025, -.579], [0, 0, 0], scene);
const hit = put(new T.SphereGeometry(.055, 12, 8), new T.MeshBasicMaterial({ visible: false }), [BTN.x, BTN.y, BTN.z], [0, 0, 0], scene);   // easy target for the ray

// ---------------------------------------------------------------- monitor, keyboard, mouse
const scr = group(.45, TOP, -1.0, -.36);
put(box(.2, .012, .16, .006), m.graphite, [0, .006, 0], [0, 0, 0], scr); put(box(.045, .2, .02, .006), m.graphite, [0, .11, -.03], [0, 0, 0], scr);
put(box(.6, .362, .024, .008), m.rubber, [0, .325, 0], [0, 0, 0], scr);
const mon = canvasTex(1024, 592, () => { });
const monMesh = put(new T.PlaneGeometry(.58, .3353), new T.MeshBasicMaterial({ map: mon, toneMapped: false }), [0, 0, 0], [0, 0, 0], scene);
monMesh.position.set(.45 + Math.sin(-.36) * .0125, TOP + .325, -1.0 + Math.cos(-.36) * .0125); monMesh.rotation.y = -.36;
{
  const g = group(.42, TOP, -.68, -.22); put(box(.37, .014, .13, .005), m.graphite, [0, .008, 0], [0, 0, 0], g);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) { if (r === 4 && c > 3 && c < 9) continue; put(box(.0195, .006, .0195), m.rubber, [-.161 + c * .023, .018, -.047 + r * .0235], [0, 0, 0], g); }
  put(box(.11, .006, .0195), m.rubber, [-.161 + 6 * .023, .018, -.047 + 4 * .0235], [0, 0, 0], g);
  put(new T.SphereGeometry(.03, 24, 12, 0, 6.283, 0, 1.5708).scale(1, .75, 1.6), m.graphite, [.27, .001, .01], [0, 0, 0], g);
}

// ---------------------------------------------------------------- wall board with the three checks
const board = canvasTex(1024, 512, (x, w, h) => {
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#0f6f71'; x.fillRect(0, 0, w, 92);
  x.fillStyle = '#fff'; x.font = '700 52px system-ui,Roboto,sans-serif'; x.fillText('Headset test', 40, 64);
  x.fillStyle = '#14212b'; x.font = '500 41px system-ui,Roboto,sans-serif';
  ['1.  Look around the room.', '2.  Point at the orange button and pull the', '     trigger, or push it with your fingertip.', '3.  A heat peak appears on the screen.'].forEach((t, i) => x.fillText(t, 40, 164 + i * 62));
  x.fillStyle = '#c4550c'; x.font = '600 39px system-ui,Roboto,sans-serif'; x.fillText('All three work? The full ITC lab can run here.', 40, 458);
});
put(box(1.0, .52, .02, .005), m.steel, [-.38, 1.88, -1.288]); put(new T.PlaneGeometry(.97, .485), new T.MeshBasicMaterial({ map: board, toneMapped: false }), [-.38, 1.88, -1.2765], [0, 0, 0], scene);

// speed read-out, shown only in VR: tells us how the real headset copes
const spd = canvasTex(512, 88, () => { }); const plaque = put(new T.PlaneGeometry(.42, .072), new T.MeshBasicMaterial({ map: spd, toneMapped: false }), [.42, 1.7, -1.29], [0, 0, 0], scene); plaque.visible = false;
const showSpeed = t => { const x = spd.ctx; x.fillStyle = '#14212b'; x.fillRect(0, 0, 512, 88); x.fillStyle = '#fff'; x.font = '600 44px system-ui,Roboto,sans-serif'; x.textAlign = 'center'; x.fillText(t, 256, 59); spd.needsUpdate = true; };
showSpeed(`Version ${VERSION}:  measuring`);

bake(stat);
renderer.shadowMap.needsUpdate = true;

// ---------------------------------------------------------------- ITC model: single set of sites, overflow cell
const P = { V0: 200, M0: 20, X0: 250, KD: 0.4, n: 1, dH: -12, inj: [0.4, ...Array(18).fill(2)], gap: 120 };   // uL, uM, uM, uM, -, kcal/mol, uL, s
const runs = (() => {
  let dV = 0, Qp = 0; const K = 1 / P.KD;
  return P.inj.map((v, i) => {
    dV += v; const f = dV / (2 * P.V0), Mt = P.M0 * (1 - f) / (1 + f), Xt = P.X0 * (dV / P.V0) / (1 + f);
    const a = Xt / (P.n * Mt), b = 1 + a + 1 / (P.n * K * Mt);
    const Q = P.n * Mt * P.dH * P.V0 / 2 * (b - Math.sqrt(b * b - 4 * a)) / 1000;                              // ucal
    let q = Q + (v / P.V0) * (Q + Qp) / 2 - Qp; Qp = Q;
    q += -.12 * v / 2 + (rnd() - .5) * .07;                                                                   // heat of dilution, noise
    if (i === 0) q *= .7;                                                                                     // first small injection loses titrant by diffusion
    return { q, x: Xt / Mt, h: q / (v * P.X0) * 1000, t: 60 + i * P.gap };
  });
})();
const noise = Array.from({ length: 1200 }, () => (rnd() + rnd() + rnd() - 1.5) * .006);
const state = { done: 0, clock: 0, goal: 40, speed: 30, pressed: 0 };
const power = (t, n) => { let p = 10 + noise[Math.floor(t / 2) % 1200]; for (let i = 0; i < n; i++) { const s = t - runs[i].t; if (s > 0) p += runs[i].q * (Math.exp(-s / 11) - Math.exp(-s / 3)) / 8; } return p; };

function plot(c, x, y, w, h, xr, yr, xt, yt, xl, yl) {
  const X = v => x + (v - xr[0]) / (xr[1] - xr[0]) * w, Y = v => y + h - (v - yr[0]) / (yr[1] - yr[0]) * h;
  c.lineWidth = 1.5; c.strokeStyle = '#dde3e6'; c.fillStyle = '#33414b'; c.font = '27px system-ui,Roboto,sans-serif';
  c.textAlign = 'center'; for (const v of xt) { c.beginPath(); c.moveTo(X(v), y); c.lineTo(X(v), y + h); c.stroke(); c.fillText(v, X(v), y + h + 28); }
  c.textAlign = 'right'; for (const v of yt) { c.beginPath(); c.moveTo(x, Y(v)); c.lineTo(x + w, Y(v)); c.stroke(); c.fillText(v.toFixed(yr[1] > 5 ? 1 : 0), x - 10, Y(v) + 9); }
  c.strokeStyle = '#33414b'; c.lineWidth = 2; c.strokeRect(x, y, w, h);
  c.textAlign = 'left'; c.font = '600 28px system-ui,Roboto,sans-serif'; c.fillText(yl, x, y - 11); c.textAlign = 'right'; c.fillText(xl, x + w, y - 11);
  return [X, Y];
}
function draw() {
  const c = mon.ctx; c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 592);
  let [X, Y] = plot(c, 88, 44, 908, 208, [0, 40], [9.55, 10.05], [0, 10, 20, 30, 40], [9.6, 9.8, 10], 'Time (min)', 'Differential power (µcal/s)');
  c.strokeStyle = '#1d5fb4'; c.lineWidth = 3; c.beginPath();
  for (let t = 0; t <= state.clock; t += 2) c.lineTo(X(t / 60), Y(power(t, state.done))); c.stroke();
  [X, Y] = plot(c, 88, 340, 908, 208, [0, 2.6], [-14, 1], [0, .5, 1, 1.5, 2, 2.5], [-12, -8, -4, 0], 'Molar ratio', 'Heat per mole of injectant (kcal/mol)');
  c.fillStyle = '#c4550c'; for (let i = 0; i < state.done; i++) if (state.clock > runs[i].t + 60) { c.beginPath(); c.arc(X(runs[i].x), Y(runs[i].h), 10, 0, 7); c.fill(); }
  c.textAlign = 'left'; c.font = '500 25px system-ui,Roboto,sans-serif'; c.fillStyle = '#4b5963'; c.fillText('Simulated 1:1 binding, example values', 532, 532);
  mon.needsUpdate = true;
  const d = dev.ctx; d.fillStyle = '#071013'; d.fillRect(0, 0, 512, 224); d.fillStyle = '#7ff0e0'; d.font = '600 60px system-ui,Roboto,sans-serif'; d.textAlign = 'left'; d.fillText('25.00 °C', 28, 84);
  d.font = '500 44px system-ui,Roboto,sans-serif'; d.fillStyle = '#d6eeee'; d.fillText(state.clock < state.goal ? (state.done ? 'Injecting' : 'Equilibrating') : state.done ? 'Ready' : 'Baseline stable', 28, 172); d.textAlign = 'right'; d.fillText(`${state.done} / ${runs.length}`, 486, 84); dev.needsUpdate = true;
  plunger.position.y = TOP + .44 - .045 * runs.slice(0, state.done).reduce((s, _, i) => s + P.inj[i], 0) / 36.4;
}
let push = 0;
function inject(src) {
  if (push > .3) return; push = 1; state.pressed++;
  src?.gamepad?.hapticActuators?.[0]?.pulse?.(.7, 45);
  if (state.clock < state.goal) return;                       // one injection at a time
  if (state.done === runs.length) { state.done = 0; state.clock = 0; state.goal = 40; return; }
  state.clock = runs[state.done].t - 4; state.done++; state.goal = runs[state.done - 1].t + P.gap - 8;
}

// ---------------------------------------------------------------- controllers and hands (drawn here, nothing downloaded)
const rayc = new T.Raycaster(), tmp = new T.Matrix4(), va = new T.Vector3(), vb = new T.Vector3(), up = new T.Vector3(0, 1, 0);
const sources = [];
const beamMat = new T.LineBasicMaterial({ color: 0xc4550c, transparent: true, opacity: .85 });
const CHAINS = [['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'], ...['index', 'middle', 'ring', 'pinky'].map(f => ['wrist', ...['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(s => `${f}-finger-${s}`)])];
for (const i of [0, 1]) {
  const ray = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), hand = renderer.xr.getHand(i); rig.add(ray, grip, hand);
  const beam = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(0, 0, -1)]), beamMat); beam.scale.z = 1.6; beam.visible = false; ray.add(beam);
  const body = new T.Group(); grip.add(body); body.visible = false;
  put(new T.CapsuleGeometry(.0165, .075, 6, 18), m.white, [0, -.01, .03], [Math.PI / 2 - .35, 0, 0], body); put(cyl(.026, .024, .02, 32), m.graphite, [0, .012, -.022], [.35, 0, 0], body); put(cyl(.007, .007, .01, 16), m.rubber, [0, .026, -.026], [.35, 0, 0], body);
  const glove = M(0x3f74d8, .55), balls = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), glove, 25), bones = new T.InstancedMesh(cyl(1, 1, 1, 12), glove, 24);
  for (const o of [balls, bones]) { o.frustumCulled = false; o.visible = false; rig.add(o); }
  const s = { ray, beam, body, hand, balls, bones, src: null, touching: false }; sources.push(s);
  ray.addEventListener('connected', e => { s.src = e.data; beam.visible = true; body.visible = !e.data.hand; });
  ray.addEventListener('disconnected', () => { s.src = null; beam.visible = body.visible = balls.visible = bones.visible = false; });
  ray.addEventListener('selectstart', () => { aim(ray); if (rayc.intersectObject(hit).length) inject(s.src); });
}
const aim = o => { o.updateMatrixWorld(); tmp.identity().extractRotation(o.matrixWorld); rayc.ray.origin.setFromMatrixPosition(o.matrixWorld); rayc.ray.direction.set(0, 0, -1).applyMatrix4(tmp); };
const mtx = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3();
function updateHand(s) {
  const j = s.hand.joints, on = !!(s.src?.hand && j && j['wrist']?.visible); s.balls.visible = s.bones.visible = on; if (!on) return;
  let n = 0, k = 0;
  for (const chain of CHAINS) chain.forEach((nm, i) => {
    const a = j[nm]; if (!a) return; const r = Math.min(a.jointRadius || .008, .02) * (nm === 'wrist' ? .9 : 1);
    if (n < 25 && (i || chain === CHAINS[0])) s.balls.setMatrixAt(n++, mtx.compose(a.position, q.identity(), sc.setScalar(r)));
    if (i) { const b = j[chain[i - 1]]; va.copy(b.position); vb.copy(a.position).sub(va); const L = vb.length() || 1e-4; q.setFromUnitVectors(up, vb.normalize()); va.addScaledVector(vb, L / 2); if (k < 24) s.bones.setMatrixAt(k++, mtx.compose(va, q, sc.set(r * .95, L, r * .95))); }
  });
  s.balls.count = n; s.bones.count = k; s.balls.instanceMatrix.needsUpdate = s.bones.instanceMatrix.needsUpdate = true;
  const tip = j['index-finger-tip']; if (!tip) return;
  tip.getWorldPosition(va); const d = Math.hypot(va.x - BTN.x, va.z - BTN.z), h = va.y - (BTN.y + .011);
  if (!s.touching && d < BTN_R + .012 && h < .008 && h > -.05) { s.touching = true; inject(s.src); }
  if (s.touching && (h > .025 || d > .07)) s.touching = false;
}

// Wherever you are in your real room when VR starts, you begin in front of the calorimeter, facing it.
const head = new T.Vector3(); let settle = 0, snapped = false;
function recentre() {
  const f = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), yaw = Math.atan2(-f.x, -f.z);
  const p = camera.position.clone().setY(0).applyAxisAngle(up, -yaw); rig.rotation.y = -yaw; rig.position.set(-.05 - p.x, 0, START - p.z); rig.updateMatrixWorld(true);
}
renderer.xr.addEventListener('sessionstart', () => { settle = 8; renderer.xr.getReferenceSpace()?.addEventListener?.('reset', () => { settle = 8; }); });
renderer.xr.addEventListener('sessionend', flatView);
function sticks(dt) {                             // left stick walks, right stick turns in steps
  for (const s of sources) {
    const a = s.src?.gamepad?.axes; if (!a || a.length < 4) continue; const x = Math.abs(a[2]) > .2 ? a[2] : 0, y = Math.abs(a[3]) > .2 ? a[3] : 0;
    camera.getWorldPosition(head);
    if (s.src.handedness === 'right') { if (Math.abs(x) < .4) snapped = false; else if (Math.abs(x) > .7 && !snapped) { snapped = true; const t = -Math.sign(x) * Math.PI / 6; rig.position.sub(head).applyAxisAngle(up, t).add(head); rig.position.y = 0; rig.rotation.y += t; } }
    else if (x || y) {
      va.set(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(q)).setY(0).normalize(); vb.crossVectors(va, up); const v = 1.3 * dt;
      rig.position.x += Math.max(-2.7, Math.min(2.7, head.x + (vb.x * x - va.x * y) * v)) - head.x; rig.position.z += Math.max(-.35, Math.min(3.4, head.z + (vb.z * x - va.z * y) * v)) - head.z;
    }
  }
}
function pointing(s) { if (!s.src) return false; aim(s.ray); const h = rayc.intersectObject(hit)[0]; s.beam.scale.z = h ? Math.max(.03, h.distance) : 1.6; return !!h; }

// ---------------------------------------------------------------- laptop and phone controls
let drag = null, moved = 0; const keys = new Set(), el = renderer.domElement;
el.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; moved = 0; el.setPointerCapture(e.pointerId); });
el.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); camera.rotation.y += dx * .003; camera.rotation.x = Math.max(-1.3, Math.min(1.2, camera.rotation.x + dy * .003)); drag = [e.clientX, e.clientY]; });
el.addEventListener('pointerup', e => { if (drag && moved < 6) { rayc.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, camera); if (rayc.intersectObject(hit).length) inject(); } drag = null; });
addEventListener('keydown', e => keys.add(e.key.toLowerCase())); addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------------------------------------------------------------- loop
let last = 0, since = 1, nf = 0, t0 = 0;
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
  plaque.visible = renderer.xr.isPresenting;
  if (!renderer.xr.isPresenting) t0 = 0; else if (!t0) { t0 = now; nf = 0; } else if (++nf && now - t0 > 2500) { showSpeed(`Version ${VERSION}:  ${Math.round(nf * 1000 / (now - t0))} frames/s`); t0 = now; nf = 0; }
  if (renderer.xr.isPresenting) { if (settle && --settle === 0) recentre(); sticks(dt); sources.forEach(updateHand); mBtn.emissive.setHex(sources.map(pointing).includes(true) ? 0xb84a00 : 0x5a2200); }
  else { const f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0), r = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0), y = camera.rotation.y;
    camera.position.x = Math.max(-2.7, Math.min(2.7, camera.position.x + (r * Math.cos(y) - f * Math.sin(y)) * 1.4 * dt)); camera.position.z = Math.max(-.3, Math.min(3.4, camera.position.z + (-r * Math.sin(y) - f * Math.cos(y)) * 1.4 * dt)); }
  push = Math.max(0, push - dt * 5); button.position.y = BTN.y - .008 * Math.sin(Math.min(1, push) * Math.PI / 2);
  stir.rotation.y += dt * 9;
  const run = state.clock < state.goal; if (run) state.clock = Math.min(state.goal, state.clock + dt * state.speed);
  since += dt; if (run && (since > .08 || state.clock >= state.goal)) { since = 0; draw(); }
  renderer.render(scene, camera);
  if (!ready) { window.ready = ready = true; $('note').textContent = $('enter').hidden ? HELP : VRHELP; }
}
draw(); renderer.setAnimationLoop(frame);

// ---------------------------------------------------------------- VR
const session = { optionalFeatures: ['local-floor', 'bounded-floor', 'layers', 'hand-tracking'] };
$('enter').disabled = false;
$('enter').onclick = () => navigator.xr.requestSession('immersive-vr', session).then(s => { $('note').textContent = 'VR is running.'; s.addEventListener('end', () => { $('note').textContent = 'VR ended. Press Enter VR to go back in.'; }); return renderer.xr.setSession(s); }).catch(e => fail('VR did not start: ' + e.name + ' ' + e.message));

window.lab = { T, renderer, scene, camera, state, runs, BTN, sources };
