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
    python3 run_r6.py --layers                           # the second molecule, /drug/second/. It takes --start and --fault too
    python3 run_r6.py --layers --stop --mutate only-one  # a fault put in on purpose. --stop ends the run at the first check that fails
    python3 run_r6.py --layers --stop --mutate one-home  # every molecule goes back to the stand of the first one
    python3 run_r6.py --layers --stop --mutate drags-other     # letting go of one moves the other
    python3 run_r6.py --layers --stop --mutate drifts    # it creeps in the hand, a thousandth of a millimetre in each frame
    python3 run_r6.py --layers --stop --mutate false-rmsd      # an RMSD for the molecule that has no crystal pose
    python3 run_r6.py --layers --stop --mutate wrong-atom      # the distance of bisoprolol from the carbon beside its nitrogen
    python3 run_r6.py --layers --stop --mutate late-name       # the readout keeps the name of the molecule before for some frames
    python3 run_r6.py --layers --stop --mutate first-wins      # the readout is about the first molecule taken, not the last
    python3 run_r6.py --layers --stop --mutate snaps           # bisoprolol does not stay quite where it is let go
    python3 run_r6.py --layers --stop --mutate same-colour     # both molecules in one colour
    python3 run_r6.py --layers --stop --mutate ghost-goal      # the white model of carazolol stands there while bisoprolol is placed
    python3 run_r6.py --layers --stop --mutate old-eye-second --start 0.5,1.65,0.4,0.9   # the fault of M2.4 in the new module. The faults of R2 to R5 work here too
    python3 run_r7.py --layers                           # the results board, /drug/board/, 87 checks. It takes --start, --fault, --stop and --mutate too
    python3 run_r8.py --layers                           # the tablet and its surface, /drug/tablet/, 48 checks. It takes --start and --fault too
    python3 run_r8.py --board --layers                   # the 87 checks of R7.0, unchanged, on the page they were written for
    python3 run_r8.py --list                             # the names of its checks, and of the 35 faults that can be put back
    python3 run_r8.py --layers --stop --mutate takes-solid     # one of them: a molecule that is still in the solid can be taken. Every such run must fail
    python3 run_r9.py --layers                           # the signal, /drug/signal/, 113 checks: the 87 of R7.0 and 26 of its own. It takes --start and --fault too
    python3 run_r9.py --list                             # the names of its checks, and of the 78 faults that can be put back, each with the checks that have to notice it
    python3 run_r9.py --layers --stop --mutate too-soon  # one of them: the receptor begins to change before adrenaline has bound. Every such run must fail
    python3 run_r10.py --layers                          # the wall of the gut, /drug/absorb/, 59 checks: the 48 of R8.0 and 11 of its own. It takes --start and --fault too
    python3 run_r10.py --tablet --layers                 # the 48 checks of R8.0, unchanged, on the page they were written for
    python3 run_r10.py --list                            # the names of its checks, and of the 58 faults that can be put back. old-eye needs --start 0.5,1.65,0.4,0.9 to be seen
    python3 run_r10.py --layers --stop --mutate gap      # one of them: a hand carries a molecule round the cut and not through the sheet. Every such run must fail
    python3 shape.py                                     # the active shape, which is INVENTED: writes data/active_invented.json again, from data/b1ar.pdb and one rule. python3 shape.py check measures it
    python3 pack.py                                      # the drawn packing of the solid: writes data/packing.json again, from data/bisoprolol.pdb and three contact distances
    python3 cost.py                                      # the drawing work of /score/ and /membrane/ at the same places. python3 cost.py arrive second compares the last two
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

`run_r6.py` keeps every check of `run_r5.py` and adds the two molecules. Both files are read again by the test: 22 atoms, 23 atoms and
the bonds that `data/bisoprolol.pdb` writes down. `oneEach` holds one in each hand for ten seconds, with trembling hands that cross, both
ways round, and measures on every frame which hand has which molecule and how far it has slipped. `placePair` compares what is sent to the
graphics chip for each eye with the place that the files give, on the stands, in the pocket and at 12 moments of the move. `seenPair` looks
for the colour of every visible carbon atom in the picture of each eye. `numbersSecond` works out the numbers of bisoprolol from the two
files. Over all frames of the run the test keeps its own account of whose numbers have to stand on the readout, and that bisoprolol never
has an RMSD. Each of the eight boxes of the device check is judged by a check of its own: `names` for the name and the note of bisoprolol,
`whose` for carazolol in the pocket, `stays` for bisoprolol in the pocket, `oneEach` for one in each hand and back on their own stands,
`move` for the stick and the turn, `frames` for the ten seconds. At the end of a run the runner prints which of the eight have ticked.

`run_r8.py` is for a page without a receptor, so the checks of R7.0 cannot run on it. They go on running on `/drug/board/`, with `--board`.
Those that mean something here are in `suite_r8.js` too, under the names they had: `human`, `down`, `wristSmall`, `wristBig`, `place`, `placeMove`,
`metres`, `places`, `holding`, `hands`, `aside`, `three` and so on. New are the ones about the molecules. `atoms` compares every atom that is drawn,
in the solid and of the molecules that have come off, with `data/bisoprolol.pdb`, to the micrometre, and looks for mirror images. `geometry` and `seenJoin`
ask whether the picture of the surface begins exactly where the drawn molecules end. `handover` looks at the frame in which a molecule leaves the
solid: it has to start where it stood, in the same light, and its place has to be empty in the same frame. `take`, `twoHands` and `oneEach` take
molecules while they drift, from afar and near by, and measure every frame for a jump; `stuck` tries to take what is still in the solid. `longrun`
stays at the surface for twenty minutes of the test's clock, with the list of what can be taken, the number in flight and the speed of each molecule
watched on every frame. `wording` reads every text that was ever written on a screen of the page. `cost` counts the drawing work with twelve molecules
in flight; the first pass of `r8/look.js`, which writes no colour, is counted with the tunnel. Where a check needs no picture, the emulator does not
copy the empty ones either (`DARK` in the runner), which makes a run ten times as fast. A run with `--mutate` makes only the checks that have to notice.

`run_r9.py` keeps every check of `run_r7.py`. `suite_r6.js` and `suite_r7.js` are served as they are, with the changes that `SUITE6` and `SUITE7` list, each
with its reason: the panel of this page has other boxes, and the drawn things under the membrane can stand between a hand and what a check points at.
The new checks put the drawing together by themselves, the way the shader does: both places of every atom, and the one number that says how far the
drawing has gone between them. `drawnPose` compares adrenaline with `data/adrenaline_docked.pdb`, atom for atom and bond for bond, and watches on its way
in that it passes through no atom. `distances` measures the nine distances of the docked pose from what is drawn, before the change of shape and after it,
and the two serines that are far. `starts` has every frame of a run on a tape: the receptor may not begin before adrenaline has bound. `changes` measures
how far the inner end of helix 6 goes, that no residue of the pocket moves, and that the places of the atoms went to the graphics chip once. `follows`
points at atoms while they move: the laser has to end on the atom where it is in that very frame, and the name has to be right. `cascade` reads the order
of the steps from the drawn bodies, and the heartbeat from the drawn beat. `blocked` puts carazolol once and bisoprolol twice into the pocket and then
lets adrenaline in: on every frame the number that moves the atoms has to be 0 and every body of the cascade at its place, while the heart beats on.
`placeBefore`, `placeDuring` and `placeAfter` look at the place of everything in both eyes, `costRun` at the drawing work at the same three moments.
`runFrames` is box 8: only real seconds at 72 frames in which the receptor changes its shape may count. `wording` reads every text that was ever written
on the page or on a screen: the active shape has to be called an illustration, the cascade drawn, and no energy, time, rate or concentration may stand
there, nor the docking score of adrenaline. Beside the scores of the two blockers it would read as "adrenaline binds worst", which is false.

`run_r10.py` builds on R8.0, not on R9.0. All 48 checks of `run_r8.py` are in `suite_r10.js` under the names they had, turned from the tablet to the wall
of the gut: `takeTablet`, for example, asks here that nothing at human size can be taken. The wall is the sheet of `r4/bilayer.js`, which is not changed.
What this page adds to it is in `r10/wall.js`, and it is done while the page runs: the sheet stands upright, a picture tells the shader how far each lipid
stands aside, the atoms nearest to his eyes are drawn first from whichever side he looks, and close to a face the heads are drawn atom by atom. `bilayer`
compares every ball in every mesh, in every order, with `data/lipid.json` and the net, and measures the distance between the phosphates, the greasy belt
and the area of a lipid against `data/pocket.json`. `geometry` asks from nine places that every lipid is drawn once. `molecules` compares each molecule
with its file in all seven states it can be in, also in a hand in the middle of the wall. `path` follows three crossings on every frame: headgroups, tails,
headgroups, no jump, no standstill, and behind the cut all the way. `push` takes molecules through by hand and lets go on both sides, `inside` lets go at
eight depths, and `gaps` tries to get one round the cut: by hand, with a jump of the hand, walking, turning, jumping, with both hands, and by throwing. On
every frame of every run the test also keeps its own account (`watchLoose`): before the cut, where the wall goes on although it is not drawn, no middle of a
molecule may ever be between the two faces. `boxes` asks that boxes 5 and 6 do not tick for something that only looks like it. `flight` and `longrun` count
the molecules in flight, `costCrossing` the drawing work with as many of them in the wall as there can be. The limits of the cost checks are the highest
numbers of the pages before, which ran at 70 to 72 fps on the headset.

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
