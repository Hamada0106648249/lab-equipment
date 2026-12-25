#!/bin/bash
# Full light computation: ceiling lamps on, then off. About two hours on two processor cores.
# OUT is the folder for the results; bl/export.py reads the same folder.
cd "$(dirname "$0")"; export OUT="${1:-$PWD/f4/}"; PY="${PY:-python3}"
$PY bl/bake.py room,furn,inst,mov,in_room,in_furn 48 on
$PY bl/env.py 96 on
$PY bl/bake.py room,furn,inst,mov,in_room,in_furn 20 off
$PY bl/env.py 48 off
