# Source of the ITC virtual laboratory

`app.js` in the folder above is made from these files. Nothing here is loaded by the page.

- `content.js`: all teaching texts, spoken lines, questions, troubleshooting cases and equipment names
- `itc.js`: the simulated experiment, peak integration and curve fit
- `lab.js`: the steps of the experiment; `screen.js`, `guide.js`, `clinic.js`: the displays; `xray.js`: the enlarged cell
- `tutor.js`, `art.js`: the tutor, its window and its moving pictures
- `i18n.js`, `ar.js`, `page.js`, `tutor_text.js`: the two languages
- `text/`: all explanations of the tutor in English and Arabic, and the Arabic texts of the lab (with vowel marks for the voice). `node make_text.mjs` writes `ar.js`, `tutor_text.js` and the lists for the voices
- `props.js`: everything that answers to touch (doors, drawers, cupboards, fridge, stools, taps, lamps, loose objects)
- `gfx.js`, `world.js`, `input.js`, `audio.js`, `main.js`: drawing, room, controllers and hands, sound, start
- `model/`: the room and the instruments (Blender 5.2 as a Python module), light calculation and export
- `sheets.mjs`, `snap.py`: printed labels and posters (the outlines of the logos are not included)
- `sounds.py`, `voice_make.py`, `voice_ar/`, `voices_mp3.py`: sounds, English voice, Arabic voice
- `build.sh`, `release.sh`: put everything together
