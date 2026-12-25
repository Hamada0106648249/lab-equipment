// Physics of the simulated titration: single set of identical sites, overflow cell,
// instrument response, real peak integration and a real least-squares fit.
// Units: uM, uL, s, ucal, ucal/s, kcal/mol.

export const REF = { KD: 1.0, KDerr: 0.22, dH: -10.4, dHerr: 2.5, n: 0.94, nerr: 0.15 };   // ABRF-MIRG'02, 14 laboratories, 25 C, PBS
export const EPS = 50070;                    // bovine CA II, 280 nm, 1/(M cm)
export const V0 = 200;                       // cell volume
const R = 1.98720425864e-3;                  // kcal/(mol K)

export const DEFAULTS = { M0: 30, X0: 300, KD: 1.0, dH: -10.4, n: 1, active: .95, T: 25, spacing: 150, stir: 750, delay: 60, ref: 10,
  bubbles: 0, mismatch: 0, dirty: 0, needle: 0, airSyringe: 0, spin: 0, noref: 0, wipe: 0, noLigand: 0, seed: 11 };

const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Heat content of the cell and the fraction of sites filled, after the cumulative injected volume dV
export function content(M0, X0, dV, KD, dH, n) {
  const f = dV / (2 * V0), M = M0 * (1 - f) / (1 + f), X = X0 * (dV / V0) / (1 + f);
  const a = X / (n * M), b = 1 + a + KD / (n * M), th = (b - Math.sqrt(Math.max(0, b * b - 4 * a))) / 2;
  return { Q: n * M * V0 * dH * th / 1000, th, x: X / M, M, X };
}
// Ideal heat of each injection
export function heats(vol, M0, X0, KD, dH, n, pre = 0) {
  let dV = pre, last = content(M0, X0, pre, KD, dH, n).Q;
  return vol.map(v => { dV += v; const c = content(M0, X0, dV, KD, dH, n), q = c.Q + (v / V0) * (c.Q + last) / 2 - last; last = c.Q; return { q, th: c.th, x: c.x }; });
}

export function simulate(options = {}) {
  const o = { ...DEFAULTS, ...options }, r = rng(o.seed * 7919), g = () => (r() + r() + r() + r() - 2) * .9;    // ~unit normal
  const vol = [0.4, ...Array(18).fill(2)];
  const M = o.M0 * o.active * (o.dirty ? .9 : 1), X = o.noLigand ? 0.0001 : o.X0;
  const eff = vol.map((v, i) => o.airSyringe ? v * ([.05, .12, .35, .62, .8][i] ?? .86 + r() * .2) : v);
  const pre = o.wipe ? 1.1 : 0, H = heats(eff, M, X, o.KD, o.dH, o.n, pre);
  const inj = vol.map((v, i) => {
    let q = H[i].q - .055 * eff[i] * (X / 300) + g() * .035;                       // binding + normal dilution + scatter
    if (i === 0) q *= .62;                                                       // titrant lost by diffusion during equilibration
    q += o.mismatch * -3.6 * eff[i] * (1 - i * .004) * (1 + g() * .012);
    return { i, vol: v, t: o.delay + i * o.spacing, q, th: H[i].th, x: H[i].x, dur: Math.max(.8, v * 2) };
  });
  const t1 = 2.6, t2 = 8.5 + Math.max(0, 750 - o.stir) / 750 * 46;
  const two = (t, b) => 1 - (b * Math.exp(-t / b) - t1 * Math.exp(-t / t1)) / (b - t1), Hh = t => t <= 0 ? 0 : .8 * two(t, t2) + .2 * two(t, t2 * 2.9);     // integrated response: fast part and a slow tail
  const end = o.delay + vol.length * o.spacing, dt = 2, N = Math.floor(end / dt) + 1;
  const base = o.noref ? 6.3 : o.ref - .06, nz = .0021 * (1 + 2.2 * o.spin + 2.4 * o.dirty + 4 * o.noref + .8 * o.needle);
  const spikes = []; if (o.bubbles) for (let k = 0; k < 9; k++) spikes.push({ t: 90 + r() * (end - 160), a: (r() < .62 ? 1 : -1) * (.14 + r() * .5), s: 3 + r() * 9 });
  const steps = o.bubbles ? [{ t: end * (.28 + r() * .1), a: .11 }, { t: end * (.62 + r() * .1), a: -.08 }] : [];
  const bumps = o.spin ? Array.from({ length: 16 }, () => ({ t: r() * end, a: g() * .022, s: 10 + r() * 22 })) : [];
  const y = new Float32Array(N); let slow = 0;
  for (let k = 0; k < N; k++) {
    const t = k * dt; slow = slow * .985 + g() * .0006;
    let p = base + slow + g() * nz + .012 * t / end;
    if (o.dirty) p += -.55 * Math.pow(t / end, .8) + .035 * Math.sin(t / 170);
    if (o.needle) p += .05 * Math.sin(2 * Math.PI * t / 46) + .017 * Math.sin(2 * Math.PI * t / 19);
    if (o.wipe) p -= .1 * Math.exp(-t / 45);
    for (const j of inj) { const s = t - j.t; if (s > 0 && s < 900) p += j.q * (Hh(s) - Hh(s - j.dur)) / j.dur; }
    for (const s of spikes) if (t >= s.t) p += s.a * Math.exp(-(t - s.t) / s.s);
    for (const s of steps) if (t >= s.t) p += s.a;
    for (const s of bumps) p += s.a * Math.exp(-(((t - s.t) / s.s) ** 2));
    y[k] = p;
  }
  return { o, inj, y, dt, end, base };
}

// Baseline from the quiet end of each window, then the area of every peak. Works on the simulated signal only.
export function integrate(run) {
  const { y, dt, inj, o, end } = run, at = t => Math.max(0, Math.min(y.length - 1, Math.round(t / dt)));
  const mean = (a, b) => { a = at(a); b = Math.max(a + 1, at(b)); let s = 0; for (let k = a; k < b; k++) s += y[k]; return s / (b - a); };
  const w = Math.max(6, Math.min(24, o.spacing * .16)), nodes = [[o.delay - w / 2, mean(Math.max(0, o.delay - w), o.delay)]];
  for (const j of inj) { const e = Math.min(end, j.t + o.spacing); nodes.push([e - w / 2, mean(e - w, e)]); }
  const line = t => { let i = 0; while (i < nodes.length - 2 && t > nodes[i + 1][0]) i++; const [a, b] = [nodes[i], nodes[i + 1]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); };
  let dV = 0;
  const points = inj.map(j => {
    let q = 0; for (let k = at(j.t); k < at(Math.min(end, j.t + o.spacing)); k++) q += (y[k] - line(k * dt)) * dt;
    dV += j.vol; const c = content(o.M0, o.X0, dV, 1, -1, 1);
    return { q, x: c.x, h: q / (j.vol * o.X0) * 1000, vol: j.vol };
  });
  return { points, line };
}

// Heat of dilution measured in the control titration (ligand into matched buffer)
export const controlHeat = o => -.055 * 2 * (o.X0 / 300);
export function subtract(points, o) { const c = controlHeat(o) / 2; return points.map(p => ({ ...p, h: (p.q - c * p.vol) / (p.vol * o.X0) * 1000 })); }

// Levenberg-Marquardt fit of n, KD and dH to the normalised heats (first point excluded)
export function fit(points, o) {
  const vol = points.map(p => p.vol), use = points.map((_, i) => i).filter(i => i > 0), yv = use.map(i => points[i].h);
  const model = p => { const H = heats(vol, o.M0, o.X0, Math.exp(p[1]), p[2], Math.max(.02, p[0])); return use.map(i => H[i].q / (vol[i] * o.X0) * 1000); };
  const sse = p => { const m = model(p); let s = 0; for (let i = 0; i < m.length; i++) s += (m[i] - yv[i]) ** 2; return s; };
  const lo = [.05, Math.log(1e-4), -80], hi = [6, Math.log(1e3), 60], clamp = p => p.map((v, k) => Math.min(hi[k], Math.max(lo[k], v)));
  const first = (yv[0] + yv[1]) / 2, mid = use.find((i, k) => Math.abs(yv[k]) < Math.abs(first) / 2);
  let best = null;
  for (const k0 of [.02, .3, 1, 8, 60]) for (const n0 of [mid ? points[mid].x : 1, 1]) {
    let p = clamp([n0, Math.log(k0), first || -1]), s = sse(p), lam = 1e-2;
    for (let it = 0; it < 80; it++) {
      const m = model(p), J = p.map((v, k) => { const h = k === 0 ? 1e-4 : k === 1 ? 1e-4 : 1e-3, q = [...p]; q[k] += h; const mm = model(q); return mm.map((z, i) => (z - m[i]) / h); });
      const A = [0, 1, 2].map(a => [0, 1, 2].map(b => J[a].reduce((t, z, i) => t + z * J[b][i], 0))), gv = [0, 1, 2].map(a => J[a].reduce((t, z, i) => t + z * (yv[i] - m[i]), 0));
      let moved = false;
      for (let tr = 0; tr < 8; tr++) {
        const B = A.map((row, a) => row.map((v, b) => a === b ? v * (1 + lam) + 1e-12 : v)), d = solve3(B, gv); if (!d) { lam *= 10; continue; }
        const q = clamp(p.map((v, k) => v + d[k])), sq = sse(q);
        if (sq < s) { const gain = (s - sq) / s; p = q; s = sq; lam = Math.max(1e-9, lam / 6); moved = gain > 1e-9; break; } lam *= 8;
      }
      if (!moved) break;
    }
    if (!best || s < best.s) best = { p, s };
  }
  const { p, s } = best, m = model(p), J = p.map((v, k) => { const q = [...p], h = 1e-4; q[k] += h; return model(q).map((z, i) => (z - m[i]) / h); });
  const C = inv3([0, 1, 2].map(a => [0, 1, 2].map(b => J[a].reduce((t, z, i) => t + z * J[b][i], 0)))), s2 = s / (yv.length - 3), se = [0, 1, 2].map(k => C ? Math.sqrt(Math.max(0, C[k][k] * s2)) : Infinity);
  const n = p[0], KD = Math.exp(p[1]), dH = p[2], RT = R * (o.T + 273.15), dG = RT * Math.log(KD * 1e-6), curve = [];
  for (let v = .2; v <= 36.6; v += .2) { const a = content(o.M0, o.X0, v, KD, dH, n), b = content(o.M0, o.X0, v + .05, KD, dH, n), q = b.Q - a.Q + (.05 / V0) * (a.Q + b.Q) / 2; curve.push([a.x, q / (.05 * o.X0) * 1000]); }
  return { n, KD, dH, dG, mTdS: dG - dH, se: { n: se[0], KD: KD * Math.min(9.99, se[1]), dH: se[2] }, rmsd: Math.sqrt(s / yv.length), c: n * o.M0 / KD, curve };
}
function solve3(A, b) { const M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < 3; i++) { let p = i; for (let j = i + 1; j < 3; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; if (Math.abs(M[p][i]) < 1e-14) return null; [M[i], M[p]] = [M[p], M[i]]; for (let j = 0; j < 3; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k < 4; k++) M[j][k] -= f * M[i][k]; } } return [0, 1, 2].map(i => M[i][3] / M[i][i]); }
function inv3(A) { const c = [0, 1, 2].map(k => solve3(A, [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0])); return c.includes(null) ? null : [0, 1, 2].map(i => [0, 1, 2].map(j => c[j][i])); }

// Predicted curve for the planning screen
export function preview(M0, X0, KD = 1, dH = -10.4) {
  const vol = [0.4, ...Array(18).fill(2)], H = heats(vol, M0, X0, KD, dH, 1);
  return { c: M0 / KD, ratio: X0 / M0, pts: H.map((h, i) => [h.x, h.q / (vol[i] * X0) * 1000]), xmax: H.at(-1).x, q: H[1].q };
}
export const planProblem = (M0, X0) => M0 < 10 ? 'plan_low' : M0 > 100 ? 'plan_high' : X0 / M0 < 7.5 ? 'plan_ratio' : X0 / M0 > 25 ? 'plan_excess' : null;

// Which values can be trusted? Uses only what a student could see: the errors of the fit, and whether the curve ends at zero.
export function judge(f, points) {
  const bad = {}, end = points ? points.slice(-3).reduce((a, p) => a + p.h, 0) / 3 : 0; if (Math.abs(end) > 2) bad.end = bad.n = bad.KD = bad.dH = 1;
  if (f.rmsd > 1 || f.se.dH > 1.5 || Math.abs(f.dH) < 1.5) bad.dH = 1; if (f.c > 600 || f.c < 5 || f.se.KD > f.KD * .6 || f.rmsd > 1) bad.KD = 1; if (f.n < .8 || f.n > 1.2 || f.se.n > .12) bad.n = 1; return bad;
}
// Within the scatter between the 14 laboratories (two standard deviations for KD, one for the others)
export const agrees = f => Math.abs(f.KD - REF.KD) <= 2 * REF.KDerr && Math.abs(f.dH - REF.dH) <= REF.dHerr && Math.abs(f.n - REF.n) <= REF.nerr;

// Turns the list of mistakes made by the student into the options of the simulated experiment
export function optionsFrom(plan, flags, settings) {
  const o = { M0: plan.M0, X0: plan.X0, spacing: settings.spacing, stir: settings.stir, seed: settings.seed ?? 11 };
  if (flags.has('buf_pbs') || flags.has('buf_skip')) o.mismatch = .3; if (flags.has('buf_water')) o.mismatch = .85; if (flags.has('dmso') !== flags.has('stock')) o.mismatch = Math.max(o.mismatch || 0, 1);   // DMSO in only one of the two solutions
  if (flags.has('stock')) o.noLigand = 1; if (flags.has('a280')) o.active = .66; if (flags.has('spin')) o.spin = 1;
  if (flags.has('degas') || flags.has('burst')) o.bubbles = 1; if (flags.has('wash')) o.dirty = 1; if (flags.has('ref')) o.noref = 1;
  if (flags.has('purge')) o.airSyringe = 1; if (flags.has('wipe')) o.wipe = 1;
  return o;
}
