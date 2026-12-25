#!/bin/bash
# Makes the folder that goes online: one program file, data, sounds, fonts, readable source and credits.
set -e
cd /home/claude/lab3d; ./build.sh >/dev/null; O=out/lab-equipment/vr; rm -rf out; mkdir -p $O/lib $O/src/model
(cd site && NODE_PATH=/home/claude/vr/node_modules /home/claude/vr/node_modules/.bin/esbuild js/main.js --bundle --minify --format=esm --legal-comments=inline --target=es2022 --outfile=../$O/app.js) 2>&1 | grep -iE "kb|error|warn" || true
sed 's#js/main.js?v=#app.js?v=#' site/index.html > $O/index.html; cp site/lib/*.woff2 site/lib/logo.webp site/lib/icon.png $O/lib/; cp -r site/data site/snd $O/
cp src/*.js $O/src/; cp entry.js build.sh release.sh sheets.mjs snap.py poses.mjs voices_mp3.py sounds.py $O/src/ 2>/dev/null || true; cp bl/{geo,scene,tex,common,bake,env,export}.py $O/src/model/; cp bakeall.sh $O/src/; cp /home/claude/voice/make.py $O/src/voice_make.py; mkdir -p $O/src/text $O/src/voice_ar; cp text/*.mjs $O/src/text/; cp /home/claude/ar/{record,record2,lib,pausal}.py $O/src/voice_ar/; cp CREDITS.md LICENSES.txt $O/; cp SOURCE.md $O/src/README.md
rm -f $O/src/index.html; du -sh $O | cut -f1; find $O -type f | wc -l
