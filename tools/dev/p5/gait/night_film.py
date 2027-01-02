"""第五部夜景对比视频：左边原来，右边加灯光、雨和倒影。同一个人走同一段路，画面全部来自游戏实际渲染。

用法：python tools/dev/p5/gait/night_film.py 输出.mp4
"""
import base64
import functools
import http.server
import io
import subprocess
import sys
import threading
from pathlib import Path
from urllib.parse import quote

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

from measure import ROOT, Quiet

CLIPS = [('p5_canal_walk', 'narancia', 150, '威尼斯运河夜路（第 7 章）', 130), ('p5_rome', 'giorno', 40, '罗马夜街（终章结尾）', 105),
         ('p5_rome_roofs', 'giorno', 260, '罗马屋顶（终章开头）', 105)]
font = lambda n: ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', n)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
W, H = 1920, 620
ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-', '-c:v', 'libx264',
                       '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', sys.argv[1]], stdin=subprocess.PIPE)
with sync_playwright() as pw:
    br = pw.chromium.launch(headless=True, args=['--disable-gpu', '--renderer-process-limit=1'])
    pages = []
    for q in ('wet=0', 'wet=1'):
        pg = br.new_page(viewport={'width': 640, 'height': 360})
        pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/{quote("第五部/游戏/index.html")}?autotest=1&{q}')
        pg.add_script_tag(path=str(Path(__file__).with_name('scene.js')))
        pg.evaluate('()=>P5Gait.boot()')
        pages.append(pg)
    for bg, cid, x, title, n in CLIPS:
        for pg in pages:
            pg.evaluate('([c,b,x])=>P5Gait.start(c,b,x,162)', [cid, bg, x])
            pg.evaluate("()=>{G.dbg.tick(30);G.input.press('right')}")
        for _ in range(n):
            im = Image.new('RGB', (W, H), '#12101c')
            d = ImageDraw.Draw(im)
            d.text((24, 18), title, font=font(30), fill='#f4ead0')
            for i, pg in enumerate(pages):
                shot = pg.evaluate("()=>{G.dbg.tick(2);G.render();return P5Gait.screen()}")
                f = Image.open(io.BytesIO(base64.b64decode(shot.split(',')[1]))).convert('RGB').resize((954, 537), Image.NEAREST)
                im.paste(f, (i * 966, 76))
                d.text((i * 966 + 880, 30), ('原来', '这次')[i], font=font(26), fill=('#f0a080', '#8ce0a0')[i])
            ff.stdin.write(im.tobytes())
    br.close()
ff.stdin.close()
srv.shutdown()
assert ff.wait() == 0
print(sys.argv[1], Path(sys.argv[1]).stat().st_size // 1024, 'KB')
