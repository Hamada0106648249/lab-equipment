# Tests for the drug journey

They drive an emulated Quest 3 (IWER 2.11.0): aim, pull the trigger, squeeze the grip, push the sticks.
They read the page's state to judge the result and never call the page's own methods.

    npm i iwer@2.11.0 && pip install playwright
    python3 serve.py <folder that contains lab-equipment/drug> 8123 &
    IWER=node_modules/iwer/build/iwer.min.js python3 run.py     # the interaction shell, /drug/
    IWER=node_modules/iwer/build/iwer.min.js python3 run2.py    # the binding pocket, /drug/pocket/
    python3 run.py --fault silent        # the browser never announces the controllers
    python3 run.py --fault mute          # trigger and grip events never arrive
    python3 run.py --mutate shadow-at    # a fault put in on purpose: the run must fail
    python3 reentry.py                   # start without controllers, leave VR, return
    python3 run_r1.py --layers                           # the receptor test, /drug/receptor/
    python3 run_r1.py --layers --start 0.5,1.65,0.4,0.9  # the same, for a person who does not stand at the centre
    python3 run_r1.py --shell                            # the Milestone 1 checks, on the receptor page
    python3 run_r1.py --mutate old-eye                   # the fault of build M2.4 put back: the run must fail
    python3 run_r1.py --pocket --url http://localhost:8123/lab-equipment/drug/pocket/   # the same picture checks on M2.4: it fails
    python3 run_r2.py --layers                           # carazolol by hand, /drug/dock/. It takes --start and --fault too
    python3 run_r2.py --layers --mutate old-eye          # three old faults put back, one at a time: each run must fail
    python3 run_r2.py --layers --mutate resize           # two hands resize carazolol (build M2.4)
    python3 run_r2.py --layers --mutate deep-laser       # the laser ends up to 46 mm inside the surface (builds M2.4 and R1.0)
    python3 run_r3.py --layers                           # the live readout, /drug/score/. It takes --start and --fault too
    python3 run_r3.py --layers --mutate every-frame      # the old station's fault put back: the panel is drawn on every frame
    python3 run_r3.py --layers --mutate in-the-way       # the readout may stand between a hand and the pocket
    python3 run_r3.py --layers --mutate wrong-oxygen     # the distance goes to Asp138 OD1, not OD2. The three faults of R2 work here too
    python3 run_r3.py --layers --mutate old-eye --start 0.5,1.65,0.4,0.9   # this one shows only away from the centre: from 0,0 the first checks pass
    python3 run_r4.py --layers                           # the membrane, /drug/membrane/. It takes --start and --fault too
    python3 run_r4.py --layers --mutate thin             # a sheet 2 angstrom too thin
    python3 run_r4.py --layers --mutate off-place        # a lipid comes home 3 mm beside its place
    python3 run_r4.py --layers --mutate no-gap           # the lipid is in the hand and still in the sheet
    python3 run_r4.py --layers --mutate back-first       # the hidden atoms are drawn first, so the chip can skip nothing
    python3 run_r4.py --layers --mutate into-sheet       # the stick carries the visitor into the lipids
    python3 run_r4.py --layers --mutate far-counts       # box 8 ticks in the middle of the room. The faults of R2 and R3 work here too
    python3 run_r5.py --layers                           # the change of scale, /drug/arrive/. It takes --start and --fault too
    python3 run_r5.py --layers --mutate jump-cut         # a silent rescale
    python3 run_r5.py --layers --mutate too-slow         # a move of four seconds
    python3 run_r5.py --layers --mutate not-quite        # it ends a thousandth too small
    python3 run_r5.py --layers --mutate turns-him        # he is turned a little while the scale changes
    python3 run_r5.py --layers --mutate no-tunnel        # the edges of the view stay open
    python3 run_r5.py --layers --mutate fixed-number     # the number on the wrist does not come from his height
    python3 run_r5.py --layers --mutate keeps-hold       # the hand takes what it holds along to the other size
    python3 run_r5.py --layers --mutate panel-stays      # no panel is placed again after a move
    python3 run_r5.py --layers --mutate four-texts       # four texts at once
    python3 run_r5.py --layers --mutate no-warmth        # the first move has to wait for the shaders
    python3 run_r5.py --layers --mutate old-eye-move     # the fault of M2.4 in the new part: only on the way, only away from the middle. The faults of R2 to R4 work here too
    python3 cost.py                                      # the drawing work of /score/ and /membrane/ at the same places. python3 cost.py membrane arrive compares the last two
    python3 lipid.py                                     # builds the lipid shapes again and rewrites data/lipid.json

Why build M2.4 passed here and failed on the headset: `m2/mol.js` called `getWorldPosition()` on the eye camera while
drawing. That rebuilds the eye's matrix without the visitor's own movement, so everything drawn after the receptor
(membrane, panels, controllers, lasers) landed 1.1 m or more from its place. The page's state was correct, so every
check on the state passed. `run_r1.py` therefore also checks the picture: `place` compares the matrix each thing was
drawn with against the true one, and `pixels` looks for both cursors in a screenshot of both eyes.

`--layers` draws through a projection layer, as the headset does. IWER 2.11 replaces its own polyfill after installing
it, so the flag in `run.py` has no effect; `run_r1.py` keeps the polyfill in place.

`run_r2.py` judges the pose from the coordinate files (`data/b1ar.pdb`, `data/carazolol.pdb`), not from the page's own numbers.

`run_r3.py` works out the three numbers itself, from `data/b1ar.pdb` and `data/carazolol.pdb`, and compares them with the
words written on the panel's canvas. It also watches every frame of the whole run: is the readout in view while carazolol
is in a hand, is it ever between a hand and the pocket or in the path of a ray, how often is it drawn, how many texts are
there. The test drives the clock, so a frame rate or a late frame in its report says nothing about the headset.

`run_r4.py` keeps every check of `run_r3.py`. It works out where each atom of the first three rows of lipids has to be, from
`data/lipid.json` and `data/pocket.json`, and compares that with what is sent to the graphics chip, with where the laser ends
and with the name that appears. `picture` takes one lipid out of sight and looks at the picture: a gap must appear exactly
there, and the picture must be the same as before when the lipid is home again.

`run_r5.py` keeps every check of `run_r4.py`, at protein size. The visit starts at human size, so it goes down first, with the
button. What it says about the scale is measured from what is drawn: the distance of two atoms in the room, against their
distance in `data/b1ar.pdb`. From that and from the height of the emulated headset it works out what the wrist bar has to say,
and it reads the bar letter by letter from what is sent to the graphics chip. Every frame of every move is on a tape: the time
it took, whether he was turned or lifted, whether the line was there. `metres` measures what belongs to his body at both sizes:
walking, reach, the ring for a jump, the panel, the near and far planes. `places` goes down from five places in the room, `holding`
with full hands. In `down`, the first move, every frame is drawn, and no shader may have to be built on the way.

`cost.js` counts how often the shaders run for one frame of both eyes, with the page's own shapes, order and depth test, at
the size of the headset's picture. The flat squares of R1.0 to R3.0 compute their own depth, so each of them costs its whole
square, hidden or not. The domes of R4.0 (`r4/domes.js`) are plain geometry, so hidden parts are skipped. The count compares
two pages. It is not a frame rate and does not prove one.

`lipid.py` grows twelve shapes of one phosphatidylcholine from standard bond lengths and angles, until they fit the measured
bilayer in `data/pocket.json`. It reads no other coordinates, so nothing in `data/lipid.json` comes from a simulation or from
a file with a licence of its own.

A pass here is only the condition for asking for a test on the real headset. It does not replace it.

`geom.py` measures the receptor again from `data/b1ar.pdb` and rewrites `data/pocket.json`:
the seven transmembrane helices, the membrane slab, the pocket lining and the salt bridge.

Before publishing: `python3 manifest.py <folder>`, then open `check.html` on the live site.
