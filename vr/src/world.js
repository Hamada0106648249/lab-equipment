// Loads the baked laboratory and builds the movable objects.
import * as T from '../lib/three.min.js';
import { mat, mesh, geo, loadPack, image, imageLater, REV, canvasTexture, U, C, brand } from './gfx.js';

export class World {
  constructor(app) { this.app = app; this.M = {}; this.tools = {}; }
  async load(progress) {
    const { app } = this, tex = {}, names = ['posters', 'labels', 't_floor', 't_ceiling', 't_wood', 't_bench', 'lm_room', 'lm_furn', 'lm_inst', 'lm_mov']; let done = 0, pk = 0; const tell = () => progress((pk * .5 + done / names.length * .5));
    const [P] = await Promise.all([loadPack('data/lab.pack', n => { pk = Math.min(1, n / app.packSize); tell(); }), ...names.map(async n => { tex[n] = await image(`data/${n}.webp`); if (n[0] === 't') tex[n].wrapS = tex[n].wrapT = T.RepeatWrapping; done++; tell(); })]);
    this.tex = tex; brand.img = tex.labels.image; const { J, geom, bytes } = P; for (const [k, v] of Object.entries(J.marks)) this.M[k] = { p: new T.Vector3(v[0], v[1], v[2]), ry: v[3] || 0 };
    this.day = { ...this.surround(J, bytes), lm: J.lm, tex: Object.fromEntries(['room', 'furn', 'inst', 'mov'].map(k => [k, tex['lm_' + k]])) }; U.env.value = this.day.env; this.day.sh.forEach((c, i) => U.sh.value[i].fromArray(c));
    const [fx, fy, fz, fs] = J.frame, S = this.statics = new T.Group(); app.scene.add(S);
    this.partData = J.parts; this.frame = J.frame; this.solidGeoms = []; this.lit = []; this.cuts = [];
    for (const p of J.statics) {
      const o = { lm: p.lm ? tex['lm_' + p.lm] : null, lmScale: p.lm ? J.lm[p.lm] : 1, parts: !!p.part }; let m;
      if (p.cls === 'pack') m = mat({ ...o, pack: true }); else if (p.cls === 'posters' || p.cls === 'labels') m = mat({ ...o, map: tex[p.cls] }); else if (p.cls === 'glow') m = mat({ unlit: true, map: tex.labels, pack: true });
      else if (p.cls === 'glass') m = mat({ glass: true, vcol: false, parts: true, color: 0xdff2f4, alpha: .05, rough: .05, side: T.DoubleSide }); else if (p.cls === 'sky') m = mat({ unlit: true, map: this.sky() }); else if (p.cls === 'frostpane' || p.cls === 'frost') m = this.frost(p.cls === 'frostpane'); else m = mat({ ...o, map: tex['t_' + p.cls] });
      const G = geom(p), g = mesh(G, m, [fx, fy, fz], S); if (p.cut) this.cuts.push([G, ...p.cut, G.index.count]); if (p.lm) this.lit.push([p.lm, m]); if (p.lm && p.lm !== 'mov' && ['pack', 'floor', 'bench'].includes(p.cls)) this.solidGeoms.push(G);
      g.scale.setScalar(fs); g.frustumCulled = false; g.matrixAutoUpdate = false; g.updateMatrix(); g.renderOrder = p.cls === 'glass' ? 5 : { mov: 0, inst: 1, furn: 2, room: /floor|ceil/.test(p.cls) ? 3.5 : 3 }[p.lm] ?? 4; g.name = (p.lm || 'x') + '_' + p.cls;   // near things first, walls last: less work for the headset
    }
    this.parts = J.nodes; this.geom = geom; this.cache = {};
  }
  // reflection picture and soft light of the room
  surround(J, bytes) {
    const e = J.env, B = bytes(e.o, e.w * e.h * 4), H = new Uint16Array(e.w * e.h * 4), one = T.DataUtils.toHalfFloat(1); for (let i = 0; i < e.w * e.h; i++) { const s = 2 ** (B[i * 4 + 3] - 128) / 255; for (let c = 0; c < 3; c++) H[i * 4 + c] = T.DataUtils.toHalfFloat(Math.min(60, B[i * 4 + c] * s)); H[i * 4 + 3] = one; }
    const eq = new T.DataTexture(H, e.w, e.h, T.RGBAFormat, T.HalfFloatType); eq.mapping = T.EquirectangularReflectionMapping; eq.magFilter = T.LinearFilter; eq.minFilter = T.LinearMipmapLinearFilter; eq.generateMipmaps = true; eq.needsUpdate = true;   // the cube copies these settings: without them every surface would reflect like a mirror
    const cube = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), r = this.app.renderer, xr = r.xr.enabled; r.xr.enabled = false; const old = r.getRenderTarget(); cube.fromEquirectangularTexture(r, eq); r.setRenderTarget(old); r.xr.enabled = xr; eq.dispose(); return { env: cube.texture, sh: J.sh };
  }
  // the insides of closed drawers and the corridor behind the wall are not drawn while nobody can see them
  hide(inside, hall) { const k = hall ? 3 : inside ? 2 : 1; if (k !== this.shown) { this.shown = k; for (const c of this.cuts) c[0].setDrawRange(0, c[k]); } }
  prefetchNight() { for (const f of ['off.pack', ...['room', 'furn', 'inst', 'mov'].map(n => `lm_off_${n}.webp`)]) fetch(`data/${f}${REV}`, { priority: 'low' }).then(r => r.blob()).catch(() => { }); }
  // ceiling lamps on or off: the light of the dark room is loaded when it is needed for the first time
  async lamps(on) {
    this.want = on; if (!on && !this.night) { const names = ['room', 'furn', 'inst', 'mov']; try { const [P, ...t] = await Promise.all([loadPack('data/off.pack'), ...names.map(n => imageLater(`data/lm_off_${n}.webp`))]); for (const x of t) { this.app.renderer.initTexture(x); await new Promise(r => setTimeout(r, 30)); } this.night = { ...this.surround(P.J, P.bytes), lm: P.J.lm, tex: Object.fromEntries(names.map((n, i) => [n, t[i]])) }; } catch (e) { console.warn('lamps', e); return; } }
    const S = this.want ? this.day : this.night; if (!S) return; for (const [g, m] of this.lit) { m.uniforms.lm.value = S.tex[g]; m.uniforms.lmScale.value = S.lm[g]; } U.env.value = S.env; S.sh.forEach((c, i) => U.sh.value[i].fromArray(c)); U.lamp.value = this.want ? 1 : .05; this.expo = this.want ? 1 : 1.45;
  }
  // a fresh copy of one movable node
  node(name, tint) {
    const d = this.parts[name], g = new T.Group(); g.name = name; this.cache[name] ??= d.parts.map(p => this.geom(p));
    d.parts.forEach((p, i) => { const m = p.cls === 'solid' ? mat({ color: tint ?? 0xffffff, side: /tissue|cflid/.test(name) ? T.DoubleSide : T.FrontSide }) : p.cls === 'metal' ? mat({ metal: true }) : p.cls === 'glass' ? mat({ glass: true, vcol: false, color: name === 'goggles' ? 0xb9dcf2 : 0xe6f4f6, alpha: name === 'goggles' ? .34 : .1, rough: .04, side: T.DoubleSide }) : p.cls === 'smoke' ? mat({ glass: true, vcol: false, color: 0x5d6a70, alpha: .32, rough: .05, side: T.DoubleSide }) : p.cls === 'glow' ? mat({ unlit: true }) : mat({ map: this.tex[p.cls] }); const o = mesh(this.cache[name][i], m, d.frame.slice(0, 3), g); o.scale.setScalar(d.frame[3]); if (p.cls === 'glass' || p.cls === 'smoke') o.renderOrder = 6; });
    return g;
  }
  sky() {
    const t = canvasTexture(256, 160), x = t.ctx, g = x.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, '#a9d2f2'); g.addColorStop(.7, '#eef6fb'); x.fillStyle = g; x.fillRect(0, 0, 256, 160); x.filter = 'blur(2px)'; for (let i = 0; i < 26; i++) { const h = 24 + (i * 37 % 41); x.fillStyle = `rgba(${150 + i % 5 * 9},${166 + i % 4 * 7},${176 + i % 3 * 6},.75)`; x.fillRect(i * 11 - 6, 160 - h, 10 + i % 4 * 3, h); } t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.repeat.set(1, 1); t.flipY = false; return t;
  }
  // frosted window with people moving in the next room
  frost(people) {
    return new T.ShaderMaterial({ uniforms: { t: U.time }, vertexShader: 'attribute vec2 aUv; varying vec2 u; void main(){ u = aUv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: /* glsl */`uniform float t; varying vec2 u;
      float cap(vec2 p, vec2 a, vec2 b, float r){ vec2 h=p-a, k=b-a; float s=clamp(dot(h,k)/dot(k,k),0.,1.); return length(h-k*s)-r; }
      float man(vec2 p, float x, float s){ p.x-=x; float d=cap(p,vec2(0.,-.7),vec2(0.,-.02),.19*s); d=min(d,length(p-vec2(.015*sin(t*.9+x*7.),.3*s))-.105*s); return smoothstep(.17,-.09,d); }
      void main(){ vec2 p=vec2(u.x-1., .62-u.y); vec3 c=mix(vec3(.80,.86,.88),vec3(.92,.96,.97),(1.-u.y)/1.2); ${people ? `
        float a=man(p, -.42+.10*sin(t*.23), 1.); float b=man(p, .30+.13*sin(t*.17+2.), .95); float d=man(p, 1.35*sin(t*.061+1.)*1.5, 1.04);
        c=mix(c,vec3(.36,.45,.52),a*.62); c=mix(c,vec3(.47,.40,.44),b*.58); c=mix(c,vec3(.40,.46,.45),d*.5);` : ''}
        gl_FragColor=vec4(c,1.); #include <colorspace_fragment>
      }`.replace('#include <colorspace_fragment>\n      }', '\n#include <colorspace_fragment>\n}') });
  }
}
