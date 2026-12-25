// Surfaces, geometry loader and small drawing helpers.
import * as T from '../lib/three.min.js';

export const U = { parts: { value: null }, lamp: { value: 1 }, env: { value: null }, sh: { value: Array.from({ length: 9 }, () => new T.Vector3()) }, expo: { value: 1 }, time: { value: 0 } };
const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 aCol; attribute vec2 aUv, aUv1;
centroid varying vec4 vCol; centroid varying vec2 vUv, vUv1; centroid varying vec3 vN; varying vec3 vW;
#ifdef PARTS
  // every vertex of a door, drawer, stool or bottle knows the number of its part; the position of the part is read from a small table
  attribute vec2 aPart; uniform highp sampler2D parts; varying float vHot;
  vec3 turn(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
#endif
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 p = vec4(transformed, 1.); vec3 n = objectNormal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  p = modelMatrix * p; vN = mat3(modelMatrix) * n; vUv = aUv; vUv1 = aUv1;
  #ifdef PARTS
    int id = int(aPart.x + .5); vec4 pq = texelFetch(parts, ivec2(0, id), 0), po = texelFetch(parts, ivec2(1, id), 0); p.xyz = turn(pq, p.xyz) + po.xyz;
    if (aPart.y > .5 && dot(pq.xyz, pq.xyz) + dot(po.xyz, po.xyz) < 1e-9) p.xyz = vec3(0., -9., 0.);   // the inside of a closed drawer: not drawn
    vN = turn(pq, vN); vHot = po.w;
  #endif
  vW = p.xyz;
  #ifdef VCOL
    vCol = vec4(aCol.rgb * aCol.rgb, aCol.a);
  #else
    vCol = vec4(1.);
  #endif
  #ifdef USE_INSTANCING_COLOR
    vCol.rgb *= instanceColor;
  #endif
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
const FRAG = /* glsl */`
uniform samplerCube env; uniform sampler2D lm, map; uniform vec3 sh[9]; uniform vec3 tint, glow; uniform float lmScale, expo, rough, alpha, occl, lamp;
#ifdef PARTS
  varying float vHot;
#endif
centroid varying vec4 vCol; centroid varying vec2 vUv, vUv1; centroid varying vec3 vN; varying vec3 vW;
vec3 irradiance(vec3 n){ return max(vec3(0.), sh[0] + sh[1]*n.y + sh[2]*n.z + sh[3]*n.x + sh[4]*n.x*n.y + sh[5]*n.y*n.z + sh[6]*(3.*n.z*n.z-1.) + sh[7]*n.x*n.z + sh[8]*(n.x*n.x-n.y*n.y)); }
void main(){
  vec4 c = vCol; c.rgb *= tint;
  #ifdef MAP
    vec4 t = texture2D(map, vUv); c.rgb *= t.rgb;
  #endif
  #ifdef UNLIT
    #ifdef PACK
      c.rgb *= mix(lamp, 1., step(.5, c.a));   // ceiling lamps can be switched off
    #endif
    gl_FragColor = vec4(c.rgb, alpha);
    #include <colorspace_fragment>
  #else
    vec3 N = normalize(vN);
    #ifdef DOUBLE_SIDED
      if (!gl_FrontFacing) N = -N;
    #endif
    vec3 V = normalize(cameraPosition - vW); float nv = clamp(dot(N, V), 0., 1.);
    // thin curved edges would sparkle in the headset: make them rougher where the direction changes quickly on screen
    #ifdef PACK
      float mt = step(.5, c.a), ra = c.a * (255. / 127.) - mt * (128. / 127.);   // metal is marked in the roughness value
    #elif defined(METAL)
      const float mt = 1.; float ra = c.a;
    #else
      const float mt = 0.; float ra = c.a;
    #endif
    vec3 dn = max(abs(dFdx(N)), abs(dFdy(N))); float r = min(1., max(ra * rough, .04) + max(max(dn.x, dn.y), dn.z)); vec3 lit = glow;
    #ifdef PARTS
      lit += vHot * vec3(.95, .42, .10);
    #endif
    #ifdef LM
      vec3 irr = texture2D(lm, vUv1).rgb * lmScale;
    #else
      vec3 irr = irradiance(N) * occl;
    #endif
    vec3 e = min(textureLod(env, reflect(-V, N), sqrt(r) * 7.2).rgb, vec3(7.)); float q = 1. - nv, q2 = q * q, f5 = q2 * q2 * q;
    #ifdef GLASS
      // thin clear wall: a reflection layer over a lightly coloured body (mixed as finished colours, because blending happens after encoding)
      float F = .045 + .955 * f5, L = max(1., max(e.r, max(e.g, e.b))), wr = clamp(F * L, 0., .92), wb = alpha * (1. - wr) * (1. + 1.6 * f5);
      gl_FragColor = vec4((e / L * .9) * expo, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 cr = gl_FragColor.rgb; gl_FragColor = vec4(irr * tint * expo + lit * .5, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor = vec4(cr * wr + gl_FragColor.rgb * wb, clamp(wr + wb, 0., 1.));
    #else
      vec3 F0 = mix(vec3(.04), c.rgb, mt), dif = c.rgb * (1. - mt);
      vec3 F = F0 + (max(vec3(1. - r), F0) - F0) * f5; float occ = clamp(dot(irr, vec3(.36)) * 1.25 + .06, 0., 1.);
      vec3 col = dif * irr + e * F * occ; col += lit * (.22 + 1.2 * q2);
      #ifdef PARTS
        col *= 1. - vHot * vec3(0., .42, .95);   // white things cannot become brighter, so they turn orange
      #endif
      gl_FragColor = vec4(col * expo, 1.);
      #ifdef FADE
        gl_FragColor.a = vUv.x;
      #endif
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    #endif
  #endif
}`;
export function mat(o = {}) {
  const d = {}; if (o.lm) d.LM = 1; if (o.map) d.MAP = 1; if (o.metal) d.METAL = 1; if (o.glass) d.GLASS = 1; if (o.unlit) d.UNLIT = 1; if (o.vcol !== false) d.VCOL = 1; if (o.fade) d.FADE = 1; if (o.pack) d.PACK = 1; if (o.parts) d.PARTS = 1;
  const m = new T.ShaderMaterial({ defines: d, vertexShader: VERT, fragmentShader: FRAG, side: o.side ?? T.FrontSide, transparent: !!(o.glass || o.transparent || o.fade), depthWrite: !(o.glass || o.transparent),
    uniforms: { parts: U.parts, lamp: U.lamp, env: U.env, sh: U.sh, expo: U.expo, lm: { value: o.lm || null }, map: { value: o.map || null }, lmScale: { value: o.lmScale || 1 }, tint: { value: new T.Color(o.color ?? 0xffffff) }, glow: { value: new T.Color(0, 0, 0) }, rough: { value: o.rough ?? 1 }, alpha: { value: o.alpha ?? (o.glass ? .1 : 1) }, occl: { value: o.occl ?? 1 } } });
  if (o.glass) { m.blending = T.CustomBlending; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.premultipliedAlpha = true; }
  return m;
}
// plain three.js geometry -> attributes used by the shader
export function geo(g, color = 0xffffff, rough = .45) {
  const n = g.attributes.position.count, c = new T.Color(color), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b), rough], i * 4);
  g.setAttribute('aCol', new T.BufferAttribute(a, 4)); if (g.attributes.uv) g.setAttribute('aUv', g.attributes.uv); return g;
}
export const mesh = (g, m, p, parent) => { const o = new T.Mesh(g, m); if (p) o.position.set(...p); parent?.add(o); return o; };

// ---- data file ---------------------------------------------------------------------------------------------
export const REV = '?v=5';                                       // new data files are never mixed with old ones
export async function loadPack(url, onBytes) {
  const r = await fetch(url + REV); if (!r.ok) throw new Error('could not load ' + url);
  const rd = r.body.getReader(), parts = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes?.(n); }
  const buf = await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const L = new DataView(buf).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, L))), base = 4 + L + (4 - (4 + L) % 4) % 4;
  const u8 = (o, k) => new Uint8Array(buf, base + o, k);
  const un16 = (d, comp) => { const k = d.n * comp, hi = u8(d.o, k), lo = u8(d.o + k, k), out = new Uint16Array(k); for (let c = 0; c < comp; c++) { let v = 0; for (let i = 0; i < d.n; i++) { const s = c * d.n + i; v = v + (hi[s] << 8 | lo[s]) & 65535; out[i * comp + c] = v; } } return out; };
  const geom = p => {
    const g = new T.BufferGeometry(), P = un16(p.pos, 3), Q = new Uint16Array(p.pos.n * 4); for (let i = 0; i < p.pos.n; i++) { Q[i * 4] = P[i * 3]; Q[i * 4 + 1] = P[i * 3 + 1]; Q[i * 4 + 2] = P[i * 3 + 2]; }
    g.setAttribute('position', new T.BufferAttribute(Q, 4, true)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(buf, base + p.nor.o, p.nor.n * 4), 4, true)); g.setAttribute('aCol', new T.BufferAttribute(u8(p.col.o, p.col.n * 4), 4, true));
    if (p.uv1) g.setAttribute('aUv1', new T.BufferAttribute(un16(p.uv1, 2), 2, true)); if (p.uvn) g.setAttribute('aUv', new T.BufferAttribute(un16(p.uvn, 2), 2, true)); if (p.part) { const I = un16(p.part, 1), A = new Uint16Array(I.length * 2); for (let i = 0; i < I.length; i++) { A[i * 2] = I[i] & 32767; A[i * 2 + 1] = I[i] >> 15; } g.setAttribute('aPart', new T.BufferAttribute(A, 2)); } if (p.uv) g.setAttribute('aUv', new T.BufferAttribute(new Float32Array(buf.slice(base + p.uv.o, base + p.uv.o + p.uv.n * 8)), 2));
    const I = p.idx, hi = u8(I.o + 0, I.n), md = u8(I.o + I.n, I.n), lo = u8(I.o + 2 * I.n, I.n), ix = p.pos.n < 65536 ? new Uint16Array(I.n) : new Uint32Array(I.n); let v = 0; for (let i = 0; i < I.n; i++) { let d = hi[i] << 16 | md[i] << 8 | lo[i]; d = d & 1 ? -(d + 1 >> 1) : d >> 1; v += d; ix[i] = v; }
    g.setIndex(new T.BufferAttribute(ix, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(.5, .5, .5), .9); return g;
  };
  return { J, geom, bytes: (o, k) => u8(o, k) };
}
export const image = (url, srgb = true, mip = true) => new Promise((ok, no) => new T.TextureLoader().load(url + REV, t => { t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; ok(t); }, undefined, () => no(new Error('could not load ' + url))));

// the same, but unpacked in the background, for pictures that are loaded while the headset is running
export const imageLater = async url => { const r = await fetch(url + REV); if (!r.ok) throw new Error('could not load ' + url); const b = await createImageBitmap(await r.blob(), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new T.Texture(b); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };

// ---- text and canvas helpers ----------------------------------------------------------------------------------
export const FONT = 'Inter, system-ui, Roboto, sans-serif';
export const C = { ink: '#16323f', text: '#17242e', soft: '#50636d', line: '#cfdadf', paper: '#fbfcfb', teal: '#0f7f86', tealL: '#e3f1f1', orange: '#c9540a', orangeL: '#fdeee2', blue: '#1c62b8', red: '#b3261e', redL: '#fbe6e4', green: '#1b7a43', greenL: '#e1f3e8', plum: '#8a2d6b' };
export const canvasTexture = (w, h, mip = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.ctx = c.getContext('2d'); return t; };
export function wrapText(x, text, X, Y, W, LH, max = 99) { let line = '', y = Y, n = 0; for (const word of String(text).split(' ')) { const t = line ? line + ' ' + word : word; if (x.measureText(t).width > W && line) { if (++n >= max) { x.fillText(line + '...', X, y); return y + LH; } x.fillText(line, X, y); line = word; y += LH; } else line = t; } if (line) { x.fillText(line, X, y); y += LH; } return y; }
export const lines = (x, text, W) => { let n = 1, l = ''; for (const w of String(text).split(' ')) { const t = l ? l + ' ' + w : w; if (x.measureText(t).width > W && l) { n++; l = w; } else l = t; } return n; };
export const rr = (x, a, b, w, h, r, fill, stroke, lw = 2) => { x.beginPath(); x.roundRect(a, b, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); } };
// the Bioinformatika logos, taken from the label sheet: 'wide' with the name, 'icon' only the head
export const brand = { img: null };
const CROP = { wide: [20, 1009, 860, 332], icon: [17, 840, 126, 140] };
export const logo = (x, kind, X, Y, W) => { const [a, b, w, h] = CROP[kind]; if (brand.img) { x.globalCompositeOperation = 'multiply'; x.drawImage(brand.img, a, b, w, h, X, Y, W, W * h / w); x.globalCompositeOperation = 'source-over'; } return W * h / w; };
export const badge = (x, X, Y, r) => { x.beginPath(); x.arc(X, Y, r, 0, 7); x.fillStyle = '#fff'; x.fill(); const w = r * 1.22; logo(x, 'icon', X - w / 2 - r * .04, Y - w * .555, w); };   // round white badge for dark title bars
export const plate = (x, X, Y, W, p = 14) => { const h = W * 332 / 860; rr(x, X, Y, W + 2 * p, h + 1.4 * p, 16, '#fff'); logo(x, 'wide', X + p, Y + .7 * p, W); };
export const font = (x, size, weight = 500) => { x.font = `${weight} ${size}px ${FONT}`; };

// Flat screen or board with buttons. Coordinates are pixels of its canvas.
export class Panel {
  constructor(wm, hm, pxw, opt = {}) {
    this.wm = wm; this.hm = hm; this.w = pxw; this.h = Math.round(pxw * hm / wm); this.tex = canvasTexture(this.w, this.h); this.x = this.tex.ctx; this.btn = []; this.hot = null; this.down = null;
    this.mesh = new T.Mesh(new T.PlaneGeometry(wm, hm), new T.MeshBasicMaterial({ map: this.tex, toneMapped: false, side: opt.back ? T.DoubleSide : T.FrontSide, transparent: !!opt.alpha })); this.mesh.userData.panel = this; this.paint = () => { }; this.live = true;
  }
  draw() { this.btn = []; this.x.setTransform(1, 0, 0, 1, 0, 0); this.x.textAlign = 'left'; this.x.textBaseline = 'alphabetic'; this.paint(this.x, this.w, this.h); this.tex.needsUpdate = true; }
  button(id, text, X, Y, W, H, on, o = {}) {
    const x = this.x, hot = this.hot === id && !o.off, dn = this.down === id, k = o.kind || 'plain', off = o.off;
    const [bg, fg, st] = { main: [hot ? '#e0670f' : C.orange, '#fff', null], plain: [hot ? '#dcebec' : '#fff', C.ink, '#9fb4bc'], teal: [hot ? '#12959d' : C.teal, '#fff', null], pick: [hot ? '#dcebec' : '#f2f7f7', C.ink, C.teal], good: [C.greenL, C.green, C.green], bad: [C.redL, C.red, C.red], dark: [hot ? '#2a4d5d' : '#203f4d', '#e9f3f5', null] }[k];
    x.globalAlpha = off ? .38 : 1; rr(x, X, Y + (dn ? 2 : 0), W, H, o.r ?? 12, bg, st, hot ? 4 : 2.5); x.fillStyle = fg; font(x, o.size || 30, o.weight || 650); x.textBaseline = 'middle';
    const lines = Array.isArray(text) ? text : [text]; x.textAlign = o.align || 'center'; const tx = o.align === 'left' ? X + 22 : X + W / 2; lines.forEach((t, i) => x.fillText(t, tx, Y + H / 2 + 2 + (i - (lines.length - 1) / 2) * (o.size || 30) * 1.18, W - 24)); x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.globalAlpha = 1;
    if (!off && on) this.btn.push({ id, X, Y, W, H, on });
  }
  at(u, v) { const X = u * this.w, Y = (1 - v) * this.h; return this.btn.find(b => X >= b.X - 6 && X <= b.X + b.W + 6 && Y >= b.Y - 6 && Y <= b.Y + b.H + 6); }
  hover(id) { if (this.hot !== id) { this.hot = id; this.draw(); return true; } }
  press(b) { this.down = b.id; this.draw(); setTimeout(() => { this.down = null; this.draw(); }, 130); b.on(); }
}
// Floating name plate that always faces the viewer
export class Tag {
  constructor() { this.tex = canvasTexture(640, 200); this.m = new T.Mesh(new T.PlaneGeometry(1, 200 / 640), new T.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, depthTest: false })); this.m.renderOrder = 20; this.m.visible = false; this.key = ''; }
  set(text, sub, kind = 'dark') {
    const key = text + '|' + sub + kind; if (key === this.key) return; this.key = key; const x = this.tex.ctx; x.clearRect(0, 0, 640, 200); let fs = 44; font(x, fs, 700); while (x.measureText(text).width > 584 && fs > 30) font(x, --fs, 700); let w = x.measureText(text).width; let lines = [];
    if (sub) { font(x, 29, 500); let l = ''; for (const s of sub.split(' ')) { const t = l ? l + ' ' + s : s; if (x.measureText(t).width > 560 && l) { lines.push(l); l = s; } else l = t; } lines.push(l); lines = lines.slice(0, 2); w = Math.max(w, ...lines.map(t => x.measureText(t).width)); }
    w = Math.min(632, w + 48); const h = sub ? 78 + lines.length * 36 : 74, X = (640 - w) / 2, Y = 100 - h / 2; rr(x, X, Y, w, h, 18, kind === 'go' ? C.orange : kind === 'light' ? '#ffffffee' : '#12262ff0'); x.fillStyle = kind === 'light' ? C.ink : '#fff'; x.textAlign = 'center'; font(x, fs, 700); x.fillText(text, 320, Y + 52 - (44 - fs) * .3, 600); font(x, 29, 500); x.fillStyle = kind === 'light' ? C.soft : '#cfe3e6'; lines.forEach((t, i) => x.fillText(t, 320, Y + 90 + i * 36)); this.tex.needsUpdate = true;
  }
}
// Axes with data, shared by the monitor, the clinic and the report
export function plot(x, X, Y, W, H, o) {
  const [x0, x1] = o.xr, [y0, y1] = o.yr, px = v => X + (v - x0) / (x1 - x0) * W, py = v => Y + H - (v - y0) / (y1 - y0) * H, fs = o.fs || 23;
  x.lineWidth = 1.5; x.strokeStyle = '#e2eaed'; font(x, fs, 500); x.fillStyle = C.soft;
  x.textAlign = 'center'; for (const v of o.xt) { x.beginPath(); x.moveTo(px(v), Y); x.lineTo(px(v), Y + H); x.stroke(); x.fillText(v, px(v), Y + H + fs + 4); }
  x.textAlign = 'right'; for (const v of o.yt) { x.beginPath(); x.moveTo(X, py(v)); x.lineTo(X + W, py(v)); x.stroke(); x.fillText(o.yf ? o.yf(v) : v, X - 9, py(v) + fs * .34); }
  x.strokeStyle = '#5c727d'; x.lineWidth = 2; x.strokeRect(X, Y, W, H); x.fillStyle = C.text; font(x, fs, 650); x.textAlign = 'left'; if (o.yl) x.fillText(o.yl, X, Y - 10); x.textAlign = 'right'; if (o.xl) x.fillText(o.xl, X + W, Y - 10); x.textAlign = 'left'; return [px, py];
}
