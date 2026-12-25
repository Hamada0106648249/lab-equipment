# Source of the ITC virtual laboratory

`app.js` in the folder above is made from these files. Nothing here is loaded by the page.

- `content.js`: all teaching texts, spoken lines, questions, troubleshooting cases and equipment names
- `itc.js`: the simulated experiment, peak integration and curve fit
- `lab.js`: the steps of the experiment; `screen.js`, `guide.js`, `clinic.js`: the displays; `xray.js`: the enlarged cell
- `props.js`: everything that answers to touch (doors, drawers, cupboards, fridge, stools, taps, lamps, loose objects)
- `gfx.js`, `world.js`, `input.js`, `audio.js`, `main.js`: drawing, room, controllers and hands, sound, start
- `model/`: the room and the instruments (Blender 5.2 as a Python module), light calculation and export
- `sheets.mjs`, `snap.py`: printed labels and posters (the outlines of the logos are not included)
- `sounds.py`, `voice_list.mjs`, `voice_make.py`, `voices_mp3.py`: sounds and voices
- `build.sh`, `release.sh`: put everything together
