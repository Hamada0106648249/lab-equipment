import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=b.new_page(viewport={'width':2048,'height':2048})
    for n in ('posters','labels'):
        pg.goto(f'file:///home/claude/lab3d/{n}.html'); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(400); pg.screenshot(path=f'{n}.png')
    b.close()
from PIL import Image
for n in ('posters','labels'): Image.open(f'{n}.png').convert('RGB').save(f'site/data/{n}.webp','WEBP',quality=88,method=6)
