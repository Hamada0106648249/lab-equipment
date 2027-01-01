#!/usr/bin/env python3
"""Draws the packing of the solid tablet: python3 drug/tests/pack.py            writes data/packing.json again, from START
                                         python3 drug/tests/pack.py --search 40 7  looks for a START: 40 tries, chance number 7 (about 15 minutes)

The packing is DRAWN. It is not a crystal structure, and no crystal structure, force field or coordinate file of another origin
was used. What goes in is data/bisoprolol.pdb and the three contact distances in HALF. Two molecules, rigid as they stand in the
file, are laid in one flat cell, and the cell and the two are moved together until they take as little room as they can without
coming closer to each other than those distances. The layers of the pattern stand straight behind each other, 0 0 d apart.

What is written down, in angstrom, x along the surface, y up, z out of the solid:
  cell       a and b in the plane of the surface, d from one layer to the next
  molecules  the two of one cell: where the middle of each lies, its turn from the way it stands in its file, as x y z w, and the
             direction in which it can leave the layer with the most room
  near       for each of the two, all neighbours that come within 10 angstrom: n which of the two, i j k how many cells away, k 1 is
             one layer deeper. hold: how many pairs of atoms touch. blocks: it lies in the way out. takes: how much of the light of
             each atom this neighbour takes, and gives: how much of the neighbour's light is taken by this one
  light      what the atoms of one molecule take from each other, and how the sum becomes a brightness
"""
import json, math, os, sys
import numpy as np
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation as Rot

HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(HERE, '..', 'data')
HALF = {'C': 1.875, 'O': 1.62, 'N': 1.72}                      # half of a contact distance: carbon to carbon 3.75, carbon to oxygen 3.50, oxygen to oxygen 3.24
VDW = {'C': 1.70, 'N': 1.55, 'O': 1.52}                         # as the page draws them
LEAN = math.radians(-13)                                        # the whole pattern is turned in its plane by this much, so that its rows do not run along the floor
START = [15.787932, -1.460994, 12.380028, 5.543992, -0.364773, -0.375394, -0.285532, -0.074431, -0.841385, 2.715477, -5.487155, 6.363203, -0.633084]

A = [(l[12:16].strip(), l[76:78].strip()[0], [float(l[a:a + 8]) for a in (30, 38, 46)]) for l in open(os.path.join(DATA, 'bisoprolol.pdb')) if l.startswith('HETATM')]
E = [a[1] for a in A]; X = np.array([a[2] for a in A]); X = X - X.mean(0); N = len(A)
assert N == 23
V = np.linalg.eigh(X.T @ X)[1]; F = V[:, ::-1].T                 # its own axes: long, middle, thin
if np.linalg.det(F) < 0: F[2] *= -1                              # turned, never mirrored
Y = X @ F.T
R = np.array([HALF[e] for e in E]); D = R[:, None] + R[None, :]
IMAGES = np.array([(i, j, k) for k in (0, 1, 2) for i in range(-3, 4) for j in range(-3, 4)])

def unpack(p):
    return np.array([p[0], 0, 0]), np.array([p[1], p[2], 0]), np.array([0, 0, p[3]]), Rot.from_rotvec(p[4:7]).as_matrix(), Rot.from_rotvec(p[7:10]).as_matrix(), p[10:13]
def overlap(p, full=False):
    a, b, c, RA, RB, t = unpack(p); P = [Y @ RA.T, Y @ RB.T + t]; L = IMAGES @ np.array([a, b, c]); s = 0; least = 9
    for m in (0, 1):
        for n in (0, 1):
            for (i, j, k), T in zip(IMAGES, L):
                if k == 0 and (m > n or (m == n and (i < 0 or (i == 0 and j <= 0)))): continue      # every pair once
                d0 = P[n].mean(0) + T - P[m].mean(0)
                if d0 @ d0 > 21.5 ** 2: continue
                d = np.sqrt(((P[m][:, None] - P[n][None] - T) ** 2).sum(-1)); q = np.maximum(0, D - d); s += (q * q).sum()
                if full: least = min(least, (d - D).min())
    return (s, least) if full else s
def cost(p, lam):                                               # the room it takes, and a price for coming too close, for a long axis that leaves the layer and for two heights
    tilt = sum(Rot.from_rotvec(p[i:i + 3]).as_matrix()[2, 0] ** 2 for i in (4, 7)); flat = sum(1 - abs(Rot.from_rotvec(p[i:i + 3]).as_matrix()[2, 2]) for i in (4, 7))
    return p[0] * p[2] * p[3] / 2 + lam * overlap(p) + 60 * tilt + 4 * flat + 2 * p[12] ** 2
def slope(p, lam):
    f = cost(p, lam); g = np.zeros(13)
    for i in range(13): q = p.copy(); q[i] += 1e-5; g[i] = (cost(q, lam) - f) / 1e-5
    return f, g
BOUNDS = [(12, 26), (-14, 14), (9, 26), (4.8, 14)] + [(-4, 4)] * 6 + [(-14, 14), (-14, 14), (-3, 3)]
def press(p, lams=(3, 15, 80, 500)):
    for lam in lams: p = minimize(slope, p, args=(lam,), jac=True, method='L-BFGS-B', bounds=BOUNDS, options=dict(maxiter=90)).x
    return p
def search(tries, seed):
    rng = np.random.default_rng(seed); best = None
    for n in range(tries):
        flip = [[0, 0, np.pi], [0, np.pi, 0], [np.pi, 0, 0]][n % 3]
        p = np.concatenate([[17 + rng.uniform(-1, 2), rng.uniform(-8, 8), 13 + rng.uniform(-1, 3), 6 + rng.uniform(0, 1.2)], rng.normal(0, 0.25, 3),
                            (Rot.from_rotvec(flip) * Rot.from_rotvec(rng.normal(0, 0.25, 3))).as_rotvec(), [rng.uniform(-8, 8), 6.5 + rng.uniform(-1, 1), rng.uniform(-.5, .5)]])
        p = press(p); s, least = overlap(p, True); room = p[0] * p[2] * p[3] / 2
        if least > -0.1 and room > 480 and (best is None or room < best[0]): best = (room, p); print(n + 1, f'{room:.1f} cubic angstrom for one molecule, {least:+.3f} from contact', np.round(p, 5).tolist(), flush=True)
    return best[1]

def main():
    if '--search' in sys.argv: i = sys.argv.index('--search'); p = search(int(sys.argv[i + 1]), int(sys.argv[i + 2]))
    else: p = press(np.array(START), (500, 4000))
    a, b, c, RA, RB, t = unpack(p); s, least = overlap(p, True); d = c[2]; G = Rot.from_euler('z', LEAN).as_matrix()
    mid = np.array([t[0] / 2, t[1] / 2, t[2] / 2]); a, b = G @ a, G @ b
    M = [dict(at=G @ (-mid), R=G @ RA @ F), dict(at=G @ (t - mid), R=G @ RB @ F)]
    for m in M: m['P'] = X @ m['R'].T + m['at']; assert abs(np.linalg.det(m['R']) - 1) < 1e-9
    r = np.array([VDW[e] for e in E]); shift = lambda i, j, k: i * a + j * b - k * np.array([0, 0, d])
    # ---- neighbours
    near = [[], []]
    for m in (0, 1):
        for n in (0, 1):
            for i in range(-4, 5):
                for j in range(-4, 5):
                    for k in (-2, -1, 0, 1, 2):
                        if (i, j, k, n) == (0, 0, 0, m): continue
                        Q = M[n]['P'] + shift(i, j, k); dist = np.sqrt(((M[m]['P'][:, None] - Q[None]) ** 2).sum(-1))
                        if dist.min() > 10: continue
                        takes = lambda dd, rr: ((rr[None] ** 2) / np.maximum(dd, rr[None] + 1) ** 2 * np.maximum(0, 1 - dd / 10)).sum(1)      # as occlusion() in r2/mol.js
                        near[m].append(dict(n=n, i=i, j=j, k=k, hold=int((dist < D + 0.55).sum()), Q=Q, takes=takes(dist, r), gives=takes(dist.T, r)))
    # ---- the way out of each: straight on, or leaned a little, whichever leaves the most room to the ones that are still there
    for m in (0, 1):
        stay = np.concatenate([e['Q'] for e in near[m] if e['k'] >= 0]); best = (-9, None)
        for lean in np.radians([0, 6, 12, 18, 24, 30, 36]):
            for turn in np.radians(np.arange(0, 360, 20)) if lean else [0]:
                u = np.array([math.sin(lean) * math.cos(turn), math.sin(lean) * math.sin(turn), math.cos(lean)])
                room = min(np.sqrt((((M[m]['P'] + u * w)[:, None] - stay[None]) ** 2).sum(-1)).min() for w in np.arange(0.4, 9, 0.4)) - 0.25 * lean
                if room > best[0] + 1e-6: best = (room, u)
        M[m]['out'] = best[1]; M[m]['room'] = best[0]
        for e in near[m]: e['blocks'] = bool(e['k'] < 0 and min(np.sqrt((((M[m]['P'] + best[1] * w)[:, None] - e['Q'][None]) ** 2).sum(-1)).min() for w in np.arange(0, 9, 0.4)) < 2.7)
    # ---- the light: the sums of an open layer and of a covered one set the scale
    own = []
    for m in (0, 1):
        dist = np.sqrt(((M[m]['P'][:, None] - M[m]['P'][None]) ** 2).sum(-1)); q = (r[None] ** 2) / np.maximum(dist, r[None] + 1) ** 2 * np.maximum(0, 1 - dist / 10); np.fill_diagonal(q, 0); own.append(q.sum(1))
    open_ = np.concatenate([own[m] + sum(e['takes'] for e in near[m] if e['k'] >= 0) for m in (0, 1)]); shut = np.concatenate([own[m] + sum(e['takes'] for e in near[m]) for m in (0, 1)])
    lo, hi = np.quantile(open_, 0.05), np.quantile(shut, 0.9)
    f = lambda v, k=4: [round(float(x), k) for x in v]
    out = dict(about='A drawn packing of bisoprolol, made by tests/pack.py from data/bisoprolol.pdb and three contact distances. It is not a crystal structure.',
               cell=dict(a=f(a[:2], 6), b=f(b[:2], 6), d=round(float(d), 6)),
               molecules=[dict(at=f(m['at'], 6), q=f(Rot.from_matrix(m['R']).as_quat(), 9), out=f(m['out'], 5)) for m in M],
               light=dict(lo=round(float(lo), 4), hi=round(float(hi), 4), floor=0.27, power=0.85, self=[f(o, 3) for o in own]),
               near=[[dict(n=e['n'], i=e['i'], j=e['j'], k=e['k'], hold=e['hold'], blocks=e['blocks'], takes=f(e['takes'], 3), gives=f(e['gives'], 3)) for e in sorted(near[m], key=lambda e: (e['k'], e['i'], e['j'], e['n']))] for m in (0, 1)])
    # ---- what was made, measured from what is written down
    Z = [X @ Rot.from_quat(m['q']).as_matrix().T + np.array(m['at']) for m in out['molecules']]; A2, B2 = np.array(out['cell']['a'] + [0]), np.array(out['cell']['b'] + [0]); close = 99; touch = 99
    for m in (0, 1):
        for n in (0, 1):
            for i in range(-3, 4):
                for j in range(-3, 4):
                    for k in (0, 1, 2):
                        if (i, j, k) == (0, 0, 0) and m == n: continue
                        q = np.sqrt(((Z[m][:, None] - (Z[n] + i * A2 + j * B2 - np.array([0, 0, k * d]))[None]) ** 2).sum(-1)); close = min(close, q.min()); touch = min(touch, (q - r[:, None] - r[None]).min())
    json.dump(out, open(os.path.join(DATA, 'packing.json'), 'w'), separators=(',', ':'))
    print('START =', np.round(p, 6).tolist())
    print(f"{p[0] * p[2] * p[3] / 2:.1f} cubic angstrom for one molecule, layers {d:.3f} apart, {abs(a[0] * b[1] - a[1] * b[0]) / 2:.1f} square angstrom of surface for each")
    print(f"the closest two atoms of different molecules are {close:.3f} angstrom apart; no two spheres meet: the smallest gap is {touch:+.3f}")
    print('neighbours', [len(n) for n in near], 'touching pairs', [sum(e['hold'] for e in n) for n in near], 'that block the way out', [sum(e['blocks'] for e in n) for n in near], 'room on the way out', [round(float(m['room']), 2) for m in M], [f(m['out'], 2) for m in M], os.path.getsize(os.path.join(DATA, 'packing.json')), 'bytes')
if __name__ == '__main__': main()
