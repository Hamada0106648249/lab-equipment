// One colour scheme for the whole journey, so a student can read a scene without a legend.
// The drug keeps its turquoise everywhere, from the stomach to the receptor: it is the one thing
// always worth finding, and turquoise is the colour that stays visible against acid, blood and membrane alike.
import * as T from '../lib/three.min.js';

export const C = {
  drug: 0x2fe3cf, drugDeep: 0x14a89a, drugGlow: 0x7ffff0,
  albumin: 0xf4a8c2, receptor: 0xa87df8, gprotein: 0xf2604a, enzyme: 0xe0a62c,
  membrane: 0xe8a33d, membraneTail: 0xc77a21, water: 0x2f6f9e,
  acid: 0xd4573a, mucosa: 0xe8705f, blood: 0xb32437, cell: 0xd9a0b4,
  camp: 0xffd34d, atp: 0xff8a3d, calcium: 0x9effa0,
  chains: [0x2bbd9c, 0x8f5cf0, 0xf06040, 0x3d8ae8, 0xe0a62c, 0xdc5c9c, 0x7ac43a, 0x44a8c8]
};

// Backgrounds: deep, cool and unlit, so the coloured molecules carry the picture.
export const BG = { body: 0x0d1b2a, blood: 0x2a0d16, cell: 0x101b26, membrane: 0x12202e, lumen: 0x241207 };

// Vivid element colours for ligands and small molecules. Carbon takes the colour of whatever the
// molecule IS, so it is passed in; the rest stay constant, as a chemist expects them.
export const ELEM = { N: 0x3d7dff, O: 0xff4d4d, S: 0xffd21e, P: 0xff8a2b, F: 0x6fe36f, Cl: 0x4fd94f, Br: 0xc1663a, I: 0xa050d0, H: 0xf2f6ff, FE: 0xe07a35, ZN: 0x8fa8c8, MG: 0x5fd08a, NA: 0x7b8cff, CA: 0x8ee87f, DEFAULT: 0xc0c8d4 };
export const elemColour = (e, carbon) => (e === 'C' ? carbon : (ELEM[e] ?? ELEM.DEFAULT));

// Colour a protein by chain, so a dimer or a receptor-G protein complex reads as its parts.
export function byChain(order = C.chains) {
  const seen = new Map();
  return a => { if (!seen.has(a.chain)) seen.set(a.chain, order[seen.size % order.length]); return seen.get(a.chain); };
}

// Colour by how water-shy each residue is. On a membrane protein this draws the greasy belt
// that sits in the lipid, which is the thing worth seeing and not a decoration.
const PHOB = { ILE: 1, VAL: .97, LEU: .94, PHE: .92, CYS: .84, MET: .82, ALA: .8, TRP: .64, GLY: .56, THR: .48, SER: .44, TYR: .43, PRO: .4, HIS: .33, ASN: .24, GLN: .22, ASP: .1, GLU: .08, LYS: .06, ARG: 0 };
export function byPhobic(wet = 0x4d8fd6, dry = 0xf0b441) {
  const a2 = new T.Color(wet), b2 = new T.Color(dry), out = new T.Color();
  return a => out.copy(a2).lerp(b2, PHOB[a.resn] ?? .4).getHex();
}

// A soft vertical wash behind everything: a flat black background makes even good colour look cheap.
export function sky(scene, top, bottom, radius = 900) {
  const g = new T.SphereGeometry(radius, 24, 16);
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new T.Color(top) }, uBot: { value: new T.Color(bottom) } },
    vertexShader: 'varying float h; varying vec3 vDir; void main(){ vDir = normalize(position); h = vDir.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uTop, uBot; varying float h; varying vec3 vDir;
      void main(){
        vec3 c = mix(uBot, uTop, smoothstep(-0.9, 0.55, h));
        c += uTop * smoothstep(0.75, -0.1, abs(h)) * 0.35;
        float s = max(dot(normalize(vDir), normalize(vec3(-0.42, 0.74, 0.52))), 0.0);
        c += uTop * pow(s, 6.0) * 0.55;
        gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment> }` });
  const s = new T.Mesh(g, m); s.frustumCulled = false; s.renderOrder = -1; scene.add(s); return s;
}
