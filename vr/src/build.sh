#!/bin/bash
# copies sources and data into the folder that goes online
cd /home/claude/lab3d; mkdir -p site/js site/lib site/data site/snd/v
cat > entry.js <<'E'
export * from 'three';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
E
[ -s site/lib/three.min.js ] || NODE_PATH=/home/claude/vr/node_modules /home/claude/vr/node_modules/.bin/esbuild entry.js --bundle --minify --format=esm --legal-comments=inline --outfile=site/lib/three.min.js 2>&1 | grep -iE "kb|error"
cp src/*.js site/js/; cp src/index.html site/index.html
F=node_modules/@fontsource-variable/inter/files; cp $F/inter-latin-wght-normal.woff2 site/lib/inter-latin.woff2; cp $F/inter-greek-wght-normal.woff2 site/lib/inter-greek.woff2; cp brand/arabic-500.woff2 brand/arabic-700.woff2 site/lib/; cp brand/logo.webp site/lib/logo.webp; cp brand/icon96.png site/lib/icon.png
[ -s site/data/lab.pack ] && sed -i "s/window.PACK_SIZE || 3e6/window.PACK_SIZE || $(stat -c %s site/data/lab.pack)/" site/js/main.js
rm -rf www/lab-equipment; mkdir -p www/lab-equipment; cp -r site www/lab-equipment/vr; du -sh site | cut -f1
