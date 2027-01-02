"""Wet Pixels 试用：无头浏览器逐步推进走路，存 320x180 原始帧和每步坐标。

用法：python tools/dev/wetpx/capture.py --out 输出目录 [--query wet=1] [--frames 180] [--opts '{"x":90}']
"""
import argparse
import base64
import functools
import http.server
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--query', default='')
    ap.add_argument('--opts', default='{}')
    ap.add_argument('--frames', type=int, default=180)
    ap.add_argument('--every', type=int, default=2, help='每几个逻辑步存一帧（2 = 30fps）')
    ap.add_argument('--hold', default='right')
    ap.add_argument('--idle', type=int, default=0, help='先站立多少步')
    ap.add_argument('--script', default='', help='开始前执行的页面脚本')
    ap.add_argument('--no-images', action='store_true')
    ap.add_argument('--mash', type=int, default=0, help='每隔多少步按一次攻击')
    ap.add_argument('--bench', action='store_true', help='结束后测每帧渲染耗时')
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    errors = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(headless=True)
        pg = br.new_page(viewport={'width': 1280, 'height': 720})
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html?autotest=1&{a.query}')
        pg.add_script_tag(path=str(Path(__file__).with_name('scene.js')))
        info = pg.evaluate('(o)=>WetTrial.init(o)', json.loads(a.opts))
        print(json.dumps(info, ensure_ascii=False))
        if a.script:
            pg.evaluate(a.script)
        log = []
        n = 0
        for i in range(a.idle + a.frames):
            if i == a.idle and a.hold:
                pg.evaluate('(k)=>WetTrial.press(k)', a.hold)
            if a.mash and i >= a.idle and i % a.mash == 0:
                pg.evaluate("()=>{G.input.inject('attack')}")
            log.append(pg.evaluate('()=>WetTrial.tick(1)'))
            if not a.no_images and i % a.every == 0:
                b = pg.evaluate('()=>WetTrial.png()').split(',')[1]
                (a.out / f'{n:04d}.png').write_bytes(base64.b64decode(b))
                n += 1
        if a.bench:
            print('每帧毫秒', pg.evaluate('()=>WetTrial.bench()'))
        (a.out / 'log.json').write_text(json.dumps({'info': info, 'log': log, 'errors': errors}))
        br.close()
    srv.shutdown()
    print('frames', n, 'errors', errors[:5])


if __name__ == '__main__':
    main()
