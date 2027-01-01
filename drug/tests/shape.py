"""Makes data/active_invented.json: the active shape of the receptor on the page drug/signal/. It is INVENTED.
No structure of an active receptor was read for it, nothing was simulated, and no number here is a measurement.

  the rule   helix 6 turns about one hinge, residue 335, until its inner end, the CA of residue 316, stands OUT angstrom further
             out, measured along the membrane. The end of helix 5 is bonded to it in this construct, so it goes along.
  the relief residues on the way give way a little, each as one rigid piece, so that no atom ends inside another one
  the pocket nothing above LEVEL moves at all. Every residue that touches the ligand stays exactly where the crystal has it,
             because the docked pose and the three numbers of the readout are measured there.
The file holds shifts from the crystal places, in thousandths of an angstrom, and only for the atoms that move.
    python3 drug/tests/shape.py            writes the file
    python3 drug/tests/shape.py check      reads it back and measures it
"""
import json, math, os, sys
import numpy as np
from scipy.spatial import cKDTree
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); FILE = os.path.join(DATA, 'active_invented.json')
OUT, LEVEL = 14.0, -1.6                                            # angstrom: how far out; the height under which things may move. The lowest pocket atom is at -1.5
HINGE6, TIP6, HINGE5, TIP5, JOIN = 335, 316, 238, 256, 253
ASIDE, BESIDE, WITH5 = -33.0, -50.0, 8.0                          # degrees from straight out, towards helix 5: of helix 6 and of helix 5; how far helix 5 goes
lines = [l for l in open(os.path.join(DATA, 'b1ar.pdb')) if l.startswith('ATOM')]; meta = json.load(open(os.path.join(DATA, 'pocket.json')))
X = np.array([[float(l[a:a + 8]) for a in (30, 38, 46)] for l in lines]); res = np.array([int(l[22:26]) - meta['offset'] for l in lines]); name = [l[12:16].strip() for l in lines]; polar = np.array([l[76:78].strip() in ('N', 'O') for l in lines])
CA = {r: X[i] for i, (r, n) in enumerate(zip(res, name)) if n == 'CA'}; pocket = {r['resi'] for r in meta['pocket']['residues']}
ends = [min((r for r in CA if h['a'] <= r <= h['b']), key=lambda r: CA[r][2]) for h in meta['helices']]; MIDDLE = np.mean([CA[r] for r in ends], axis=0) * [1, 1, 0]
order = np.where(res >= 315, res - 54, res)                        # 260 and 315 are bonded in this construct: the chain runs on there
out = lambda r: (CA[r] * [1, 1, 0] - MIDDLE) / np.linalg.norm(CA[r] * [1, 1, 0] - MIDDLE)
soft = lambda t: (lambda u: u * u * (3 - 2 * u))(min(1.0, max(0.0, t)))

def spin(v, deg): c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); return np.array([v[0] * c - v[1] * s, v[0] * s + v[1] * c, 0.0])
def turn(P, at, axis, a): axis = axis / np.linalg.norm(axis); v = P - at; return at + v * math.cos(a) + np.cross(axis, v) * math.sin(a) + np.outer(v @ axis, axis) * (1 - math.cos(a))
def swing(hinge, tip, way, amount):                                # the turn about a level axis that takes the tip `amount` further along `way`
    axis = np.cross([0, 0, 1.0], way); v = CA[tip] - CA[hinge]
    if turn(np.array([CA[tip]]), CA[hinge], axis, 0.1)[0] @ way < CA[tip] @ way: axis = -axis
    lo, hi = 0.0, 1.2
    for _ in range(60):
        a = (lo + hi) / 2
        if (turn(np.array([CA[tip]]), CA[hinge], axis, a)[0] - CA[tip]) @ way < amount: lo = a
        else: hi = a
    return axis, a

low = {r: X[res == r][:, 2].max() < LEVEL for r in CA}              # the whole residue stands under the level
def rule():
    toward5 = 1 if np.cross(out(TIP6), CA[TIP5] - CA[TIP6])[2] > 0 else -1     # which way round helix 5 is
    w6, w5 = spin(out(TIP6), -ASIDE * toward5), spin(out(TIP6), -BESIDE * toward5)
    (x6, a6), (x5, a5) = swing(HINGE6, TIP6, w6, OUT), swing(HINGE5, TIP5, w5, WITH5); Y = X.copy()
    for r in range(TIP6 - 1, HINGE6):
        if not low[r]: continue                                    # a residue that reaches above the level stays
        m = res == r; Y[m] = turn(X[m], CA[HINGE6], x6, a6 * soft((HINGE6 - r) / 6))
    for r in range(HINGE5 + 1, 261):
        if not low[r]: continue
        m = res == r; w = soft((r - JOIN) / (261 - JOIN)); Y[m] = turn(X[m], CA[HINGE5], x5, a5 * soft((r - HINGE5) / 6)) * (1 - w) + turn(X[m], CA[HINGE6], x6, a6) * w
    return Y, w6, (math.degrees(a6), math.degrees(a5))

def close(P, least=2.95):                                          # pairs of residues apart in the chain whose atoms are nearer than atoms of a crystal come
    p = cKDTree(P).query_pairs(least, output_type='ndarray'); p = p[np.abs(order[p[:, 0]] - order[p[:, 1]]) > 1]
    d = np.linalg.norm(P[p[:, 0]] - P[p[:, 1]], axis=1); was = np.linalg.norm(X[p[:, 0]] - X[p[:, 1]], axis=1); need = np.where(polar[p[:, 0]] & polar[p[:, 1]], 2.6, least)
    k = (d < need - 0.02) & (d < was - 0.05); return p[k], d[k], need[k]
def relief(Y, rounds=400):
    seq = sorted(CA, key=lambda r: r - 54 if r >= 315 else r); at = {r: i for i, r in enumerate(seq)}; idx = np.array([at[r] for r in res]); move = np.array([low[r] and r not in pocket and r != TIP6 for r in seq]); E = np.zeros((len(seq), 3))
    for _ in range(rounds):
        P = Y + E[idx]; p, d, need = close(P)
        if not len(p): break
        v = (P[p[:, 0]] - P[p[:, 1]]) / np.maximum(d, 1e-6)[:, None]; push = ((need - d) * 0.35)[:, None] * v; F = np.zeros_like(E); n = np.zeros(len(seq))
        for side, s in ((0, 1), (1, -1)): np.add.at(F, idx[p[:, side]], s * push); np.add.at(n, idx[p[:, side]], 1)
        E += F / np.maximum(n, 1)[:, None] * move[:, None]
        S = E.copy(); S[1:-1] = 0.9 * E[1:-1] + 0.05 * (E[:-2] + E[2:]); E = S * move[:, None]; L = np.linalg.norm(E, axis=1); E *= np.minimum(1, 2.2 / np.maximum(L, 1e-9))[:, None]
    return Y + E[idx], E

def measure(Y, way=None):
    d = np.linalg.norm(Y - X, axis=1); tip = [i for i in range(len(res)) if res[i] == TIP6 and name[i] == 'CA'][0]; along = Y[tip] - X[tip]; away = (along * [1, 1, 0])
    print(f'inner end of helix 6, CA {TIP6}: {np.linalg.norm(away):.3f} angstrom along the membrane, {along[2]:+.2f} up; of that {along @ out(TIP6):.2f} straight out from the middle of the seven helices')
    print(f'atoms that move: {(d > 0).sum()} of {len(d)}; of the {len(pocket)} pocket residues {sum(d[res == r].max() > 0 for r in pocket)}; above the level {(d[X[:, 2] >= LEVEL] > 0).sum()}; furthest {d.max():.1f}')
    for t in (0, .25, .5, .75, 1): p, q, _ = close(X * (1 - t) + Y * t); print(f'  {t:.0%} of the way: {len(p)} pairs of atoms nearer than in a crystal' + (f', the nearest {q.min():.2f}, {res[p[q.argmin()][0]]} {name[p[q.argmin()][0]]} and {res[p[q.argmin()][1]]} {name[p[q.argmin()][1]]}' if len(p) else ''))
    b = cKDTree(X).query_pairs(1.9, output_type='ndarray'); s = np.abs(np.linalg.norm(Y[b[:, 0]] - Y[b[:, 1]], axis=1) - np.linalg.norm(X[b[:, 0]] - X[b[:, 1]], axis=1)); k = s.argmax(); print(f'  bonds: the most stretched one changes by {s.max():.2f}, between {res[b[k][0]]} {name[b[k][0]]} and {res[b[k][1]]} {name[b[k][1]]}; {(s > 0.5).sum()} of {len(b)} by more than 0.5')

if __name__ == '__main__':
    if 'check' in sys.argv:
        J = json.load(open(FILE)); Y = X.copy(); Y[J['atoms']] += np.array(J['shift']).reshape(-1, 3) / 1000; measure(Y); sys.exit()
    Y, way, angles = rule(); print(f'helix 6 turns {angles[0]:.1f} degrees about residue {HINGE6}, helix 5 {angles[1]:.1f} about {HINGE5}'); measure(Y); Z, E = relief(Y); print('after the relief: at most', round(float(np.linalg.norm(E, axis=1).max()), 2), 'angstrom for one residue'); measure(Z)
    S = np.rint((Z - X) * 1000).astype(int); k = np.flatnonzero(np.abs(S).sum(1)); tip = int([i for i in range(len(res)) if res[i] == TIP6 and name[i] == 'CA'][0])
    json.dump({'what': 'INVENTED. An illustration of an active shape, not a structure and not a simulation. Made by drug/tests/shape.py from the inactive coordinates by one rule: helix 6 swings outwards at its inner end. Shifts from data/b1ar.pdb in thousandths of an angstrom.',
               'out': OUT, 'tip': tip, 'level': LEVEL, 'helix6': [316, 350], 'atoms': k.tolist(), 'shift': S[k].ravel().tolist()}, open(FILE, 'w'), separators=(',', ':'))
    print('written', os.path.getsize(FILE), 'bytes')
