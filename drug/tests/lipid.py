#!/usr/bin/env python3
"""Builds the lipid shapes of the membrane, from standard bond lengths and angles. python3 drug/tests/lipid.py

Nothing here is read from a simulation or a coordinate file. One lipid is grown bond by bond, and its turnable bonds are
searched until it fits the measured bilayer in data/pocket.json: the phosphate at half the head to head distance, every
carbon of the two tails inside the belt and every other atom outside it, the tail ends at the middle. The result is written to data/lipid.json:
twelve shapes of one phosphatidylcholine, 1-palmitoyl-2-oleoyl, 52 atoms without hydrogen. It is a drawing, not a simulated membrane.
"""
import json, math, os, random, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(HERE, '..', 'data')
MEASURED = json.load(open(os.path.join(DATA, 'pocket.json')))['membrane']
HEAD, BELT = MEASURED['headToHead'] / 2, MEASURED['belt'] / 2
SHAPES, STEPS, SEED = 12, 9000, 7
D = math.radians

# name, element, group, then: bonded to, angle atom, torsion atom, length, angle, torsion. A torsion is a number (fixed), or a kind:
#   t  turns as a chain bond does: straight on, or a kink to either side      f  turns freely      +120/-120  beside the atom before
ATOMS = [
    ('P', 'P', 'phosphate', None, None, None, 0, 0, None),
    ('OG', 'O', 'phosphate', 'P', None, None, 1.60, 0, None),               # towards the glycerol
    ('OC', 'O', 'phosphate', 'P', 'OG', None, 1.60, 103, None),             # towards the choline
    ('O1P', 'O', 'phosphate', 'P', 'OG', 'OC', 1.48, 109, 116),
    ('O2P', 'O', 'phosphate', 'P', 'OG', 'OC', 1.48, 109, -116),
    ('CA', 'C', 'choline', 'OC', 'P', 'OG', 1.43, 120, 't'),
    ('CB', 'C', 'choline', 'CA', 'OC', 'P', 1.53, 110, 't'),
    ('N', 'N', 'choline', 'CB', 'CA', 'OC', 1.50, 116, 'g'),
    ('CN1', 'C', 'choline', 'N', 'CB', 'CA', 1.50, 109.5, 180),
    ('CN2', 'C', 'choline', 'N', 'CB', 'CA', 1.50, 109.5, 60),
    ('CN3', 'C', 'choline', 'N', 'CB', 'CA', 1.50, 109.5, -60),
    ('G3', 'C', 'link', 'OG', 'P', 'OC', 1.43, 120, 't'),
    ('G2', 'C', 'link', 'G3', 'OG', 'P', 1.53, 110, 't'),
    ('G1', 'C', 'link', 'G2', 'G3', 'OG', 1.53, 111, 't'),
    ('O2', 'O', 'link', 'G2', 'G3', 'G1', 1.43, 109, 121),                   # one hand only, as in nature
    ('B1', 'C', 'link', 'O2', 'G2', 'G3', 1.34, 117, 'e'),
    ('OB', 'O', 'link', 'B1', 'O2', 'G2', 1.22, 124, 0),
    ('O1', 'O', 'link', 'G1', 'G2', 'G3', 1.43, 109, 't'),
    ('A1', 'C', 'link', 'O1', 'G1', 'G2', 1.34, 117, 'e'),
    ('OA', 'O', 'link', 'A1', 'O1', 'G1', 1.22, 124, 0),
]
def tail(letter, first, n, double=0):
    before = [first, letter + '1']                                             # the ester oxygen and the carbonyl carbon
    top = {'O1': 'G1', 'O2': 'G2'}[first]
    chain = [top] + before
    for i in range(2, n + 1):
        name = f'{letter}{i}'; p, q, r = chain[-1], chain[-2], chain[-3]
        length, angle, kind = (1.51 if i == 2 else 1.53), (111 if i == 2 else 112.5), 't'
        if i == 2: kind = 180                                                  # the ester is flat
        if double and i == double + 1: length, angle, kind = 1.34, 125, 's'
        elif double and i == double + 2: length, angle, kind = 1.50, 125, 0    # the double bond: both arms to the same side
        elif double and i == double + 3: kind = 's'
        ATOMS.append((name, 'C', 'tail', p, q, r, length, angle, kind)); chain.append(name)
tail('A', 'O1', 16)
tail('B', 'O2', 18, 9)
NAMES = [a[0] for a in ATOMS]; AT = {n: i for i, n in enumerate(NAMES)}
FREE = [i for i, a in enumerate(ATOMS) if isinstance(a[8], str)]
TAIL = np.array([a[2] == 'tail' for a in ATOMS]); CHAIN_A = [AT[f'A{i}'] for i in range(2, 17)]; CHAIN_B = [AT[f'B{i}'] for i in range(2, 19)]
assert len(ATOMS) == 52

# pairs closer than four bonds are held by the bonds themselves
def apart():
    n = len(ATOMS); d = np.full((n, n), 99)
    for i, a in enumerate(ATOMS):
        d[i, i] = 0
        if a[3]: d[i, AT[a[3]]] = d[AT[a[3]], i] = 1
    for k in range(n): d = np.minimum(d, d[:, k:k + 1] + d[k:k + 1, :])
    return d
I, J = np.where(np.triu(apart() >= 4, 1))

def grow(t):
    p = [None] * len(ATOMS)
    for i, (name, e, g, b, c, d, length, angle, kind) in enumerate(ATOMS):
        if b is None: p[i] = (0.0, 0.0, 0.0); continue
        if c is None: p[i] = (0.0, 0.0, -length); continue
        B, C = p[AT[b]], p[AT[c]]
        if d is None:
            p[i] = (length * math.sin(D(angle)), 0.0, -length * math.cos(D(angle))); continue                          # the first three atoms: P in the middle, one below it
        A = p[AT[d]]; w = t[i] if isinstance(kind, str) else D(kind); th = D(angle)
        bx, by, bz = B[0] - C[0], B[1] - C[1], B[2] - C[2]; m = math.sqrt(bx * bx + by * by + bz * bz); bx /= m; by /= m; bz /= m
        ax, ay, az = C[0] - A[0], C[1] - A[1], C[2] - A[2]
        nx, ny, nz = ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx; m = math.sqrt(nx * nx + ny * ny + nz * nz) or 1; nx /= m; ny /= m; nz /= m
        ux, uy, uz = ny * bz - nz * by, nz * bx - nx * bz, nx * by - ny * bx
        k0, k1, k2 = -length * math.cos(th), length * math.sin(th) * math.cos(w), length * math.sin(th) * math.sin(w)
        p[i] = (B[0] + k0 * bx + k1 * ux + k2 * nx, B[1] + k0 * by + k1 * uy + k2 * ny, B[2] + k0 * bz + k1 * uz + k2 * nz)
    return np.array(p)

def turn(p, a, b, c):
    ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c)
    R = np.array([[cb * cc, sa * sb * cc - ca * sc, ca * sb * cc + sa * sc], [cb * sc, sa * sb * sc + ca * cc, ca * sb * sc - sa * cc], [-sb, sa * cb, ca * cb]])
    return p @ R.T

def strain(p, t, up):
    """How badly a shape fits. Angstrom squared, more or less."""
    z = p[:, 2]; e = 0.0
    e += 9.0 * np.sum(np.maximum(0, z[TAIL] - (BELT - 0.35)) ** 2) + 3.0 * np.sum(np.maximum(0, 0.2 - z[TAIL]) ** 2)           # the tails stay in their half of the belt
    link = [AT[k] for k in ('B1', 'A1', 'O1', 'O2', 'OA', 'OB', 'G1', 'G2', 'G3')]
    e += 9.0 * np.sum(np.maximum(0, BELT + 0.3 - z[link]) ** 2)                                                              # and nothing else goes into it
    e += 1.0 * (z[CHAIN_A[0]] - BELT + 0.6) ** 2 + 1.0 * (z[CHAIN_B[0]] - BELT + 0.6) ** 2
    e += 1.5 * (z[CHAIN_A[-1]] - 1.6) ** 2 + 1.5 * (z[CHAIN_B[-1]] - 1.4) ** 2                                               # they reach the middle
    for chain, x in ((CHAIN_A, -2.35), (CHAIN_B, 2.35)):
        q = p[chain]; e += 0.55 * np.sum(np.maximum(0, np.hypot(q[:, 0] - x, q[:, 1]) - 1.5) ** 2)                            # side by side, each round its own axis
    e += 2.0 * (z[AT['N']] - HEAD - up) ** 2 + 0.4 * np.sum(np.maximum(0, np.hypot(p[:20, 0], p[:20, 1]) - 4.0) ** 2)
    d = p[I] - p[J]; e += 6.0 * np.sum(np.maximum(0, 3.55 - np.sqrt((d * d).sum(1))) ** 2)                                   # no two atoms in one place
    for i in FREE:
        k = ATOMS[i][8]; w = t[i]
        if k == 't': e += 0.55 * (1 + math.cos(3 * w)) + 0.12 * (1 + math.cos(w))                                             # straight on is a little better than a kink
        elif k == 'g': e += 0.8 * (1 + math.cos(3 * w))
        elif k == 'e': e += 0.6 * (1 + math.cos(w)) * (1 if abs(w) < 1.4 else 0.3)
    return e

def search(rng):
    up = 4.5 * math.sin(D(rng.uniform(8, 40)))                                  # the nitrogen lies a little above the phosphate, as it does in a real bilayer
    t = {i: math.pi if ATOMS[i][8] in 'ts' else rng.uniform(-math.pi, math.pi) for i in FREE}
    for i in FREE:
        if ATOMS[i][8] == 'g': t[i] = rng.choice((1.1, -1.1))
    r = [rng.uniform(-math.pi, math.pi) for _ in range(3)]; s = [0.0, 0.0]
    def place(t, r, s):
        p = turn(grow(t), *r); p = p - p[0]; return p + np.array([s[0], s[1], HEAD])
    p = place(t, r, s); e = strain(p, t, up); best = (e, p)
    for n in range(STEPS):
        T = 12.0 * (1 - n / STEPS) ** 2 + 0.15; T_, r_, s_ = dict(t), list(r), list(s); m = rng.random()
        if m < 0.62:
            i = rng.choice(FREE); k = ATOMS[i][8]
            T_[i] = rng.choice((math.pi, D(66), D(-66))) + rng.gauss(0, 0.16) if k in 'tg' and rng.random() < 0.4 else t[i] + rng.gauss(0, 0.25)
        elif m < 0.86: r_ = [a + rng.gauss(0, 0.12) for a in r]
        else: s_ = [a + rng.gauss(0, 0.5) for a in s]
        q = place(T_, r_, s_); f = strain(q, T_, up)
        if f < e or rng.random() < math.exp((e - f) / T): t, r, s, p, e = T_, r_, s_, q, f
        if e < best[0]: best = (e, p)
    return best

def main():
    made = []
    for k in range(SHAPES):
        fits = lambda p: p[TAIL, 2].max() <= BELT - 0.005 and p[~TAIL, 2].min() >= BELT + 0.005
        tries = []
        for a in range(40):                                                    # at least three that keep to the belt exactly, and the best of them
            e, p = search(random.Random(SEED * 1000 + k * 50 + a))
            if fits(p): tries.append((e, p))
            if len(tries) == 3: break
        e, p = min(tries, key=lambda x: x[0]); p = p - np.array([p[TAIL, 0].mean(), p[TAIL, 1].mean(), 0]); made.append(p)
        print(f'shape {k + 1}: strain {e:.1f}, tail top {p[TAIL, 2].max():.2f}, the rest from {p[~TAIL, 2].min():.2f}, tail ends {p[CHAIN_A[-1], 2]:.2f} and {p[CHAIN_B[-1], 2]:.2f}, nitrogen {p[AT["N"], 2] - HEAD:+.2f} above the phosphate', flush=True)
    out = {'what': '1-palmitoyl-2-oleoyl-phosphatidylcholine, built by tests/lipid.py from standard bond lengths and angles, to the measured bilayer in pocket.json. Not simulated and not taken from any coordinate file.',
           'atoms': [[a[0], a[1], a[2]] for a in ATOMS], 'bonds': [[AT[a[3]], i] for i, a in enumerate(ATOMS) if a[3]],
           'shapes': [[round(float(v), 2) for v in p.reshape(-1)] for p in made]}
    json.dump(out, open(os.path.join(DATA, 'lipid.json'), 'w'), separators=(',', ':'))
    print('written', os.path.getsize(os.path.join(DATA, 'lipid.json')), 'bytes')

if __name__ == '__main__': main()
