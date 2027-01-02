"""第五部夜景抓图：同一位置分别抓原来、只开灯光、灯光加雨，并测每帧耗时。

用法：python tools/dev/p5/gait/night.py 输出目录 [背景:人物:x ...] [slow=6]
"""
import base64
import functools
import http.server
import io
import sys
import threading
from pathlib import Path
from urllib.parse import quote

from PIL import Image
from playwright.sync_api import sync_playwright

from measure import ROOT, Quiet

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
slow = next((int(s[5:]) for s in sys.argv if s.startswith('slow=')), 0)          # slow=6：把处理器放慢 6 倍，估低端手机
shots = [s.split(':') for s in sys.argv[2:] if ':' in s] or [['p5_canal_walk', 'giorno', '120'], ['p5_canal_walk', 'bucciarati', '390'], ['p5_rome', 'giorno', '150'],
                                                 ['p5_rome_roofs', 'giorno', '300'], ['p5_rome_roofs', 'giorno', '560']]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
errors, sheet = [], Image.new('RGB', (3 * 648, len(shots) * 368))
with sync_playwright() as pw:
    br = pw.chromium.launch(headless=True, args=['--disable-gpu', '--renderer-process-limit=1'])
    for col, q in enumerate(('wet=0', 'wet=1&rain=0', 'wet=1')):
        pg = br.new_page(viewport={'width': 640, 'height': 360})
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/{quote("第五部/游戏/index.html")}?autotest=1&{q}')
        pg.add_script_tag(path=str(Path(__file__).with_name('scene.js')))
        pg.evaluate('()=>P5Gait.boot()')
        if slow:
            pg.context.new_cdp_session(pg).send('Emulation.setCPUThrottlingRate', {'rate': slow})
        for row, (bg, cid, x) in enumerate(shots):
            pg.evaluate('([c,b,x])=>P5Gait.start(c,b,x,162)', [cid, bg, int(x)])
            pg.evaluate("()=>{G.dbg.tick(40);G.render()}")
            im = Image.open(io.BytesIO(base64.b64decode(pg.evaluate('()=>P5Gait.screen()').split(',')[1]))).convert('RGB')
            sheet.paste(im.resize((640, 360), Image.NEAREST), (col * 648, row * 368))
            ms = pg.evaluate('''()=>{const t=[];for(let i=0;i<90;i++){G.dbg.tick(1);const a=performance.now();G.render();G.sctx.getImageData(0,0,1,1);t.push(performance.now()-a);}
              t.sort((a,b)=>a-b);return [t[45].toFixed(1),t[85].toFixed(1)]}''')
            print(q, bg, x, '每帧毫秒 中位/95%', ms, flush=True)
        pg.close()
    br.close()
srv.shutdown()
sheet.save(out / 'night.png')
print('页面错误', errors[:5])
