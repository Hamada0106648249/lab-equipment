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

A pass here is only the condition for asking for a test on the real headset. It does not replace it.

`geom.py` measures the receptor again from `data/b1ar.pdb` and rewrites `data/pocket.json`:
the seven transmembrane helices, the membrane slab, the pocket lining and the salt bridge.

Before publishing: `python3 manifest.py <folder>`, then open `check.html` on the live site.
