"""第六部走路实测：无头浏览器让每个可操控角色走一段路，量脚滑、头身抖动、步频和镜头来回跳。

用法：python tools/dev/wetpx_p6/measure.py --out 输出目录 [--ids jolyne,ermes] [--query gait=0]
脚滑：和 tools/dev/wetpx/measure.py 同一算法，看鞋底那一行，同一只脚前后两张整体移了多少像素，累计后除以走过的距离。
头的样子张数：走一路下来头有几种画法，1 就是始终同一张脸。网址加 gait=0 量原来的走路。
"""
import argparse
import base64
import contextlib
import functools
import http.server
import io
import json
import threading
import urllib.parse
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
IDS = ['jolyne', 'ermes', 'ff', 'weather', 'anasui', 'emporio', 'jotaro']
FOES = ['p6_' + v for v in ('gwess', 'johngalli', 'mcqueen', 'miraschon', 'lang', 'sports-maxx', 'ff', 'westwood', 'kenzo', 'dg-yo-yo-ma',
                            'miu-miu', 'rikiel', 'versus', 'bohemian-shadow', 'green-baby', 'whitesnake', 'pucci-whitesnake', 'pucci-cmoon',
                            'pucci-heaven', 'pucci-heaven-sea')]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def png(uri):
    return Image.open(io.BytesIO(base64.b64decode(uri.split(',')[1]))).convert('RGBA')


def round_js(v):
    return int(np.floor(v + .5))


def runs(row):
    xs = np.nonzero(row)[0]
    if not xs.size:
        return []
    cut = np.nonzero(np.diff(xs) > 1)[0]
    return [(int(a), int(b)) for a, b in zip(xs[np.r_[0, cut + 1]], xs[np.r_[cut, xs.size - 1]])]


def analyse(log, cels):
    img = [np.array(c) for c in cels]
    solid = [c[..., 3] > 127 for c in img]
    ground = max(int(np.nonzero(m.any(1))[0][-1]) for m in solid)
    wx = [round_js(v['x']) - 32 for v in log]
    feet = [[(a + x, b + x) for a, b in runs(m[ground])] for m, x in zip(solid, wx)]
    slip = 0
    for p, q in zip(feet, feet[1:]):            # 同一只脚：前后两张的鞋底段两端同时往一个方向移，就是在滑
        worst = 0
        for a in p:
            for b in q:
                d0, d1 = b[0] - a[0], b[1] - a[1]
                if abs(d0) < 6 and abs(d1) < 6 and d0 * d1 > 0:
                    worst = max(worst, min(abs(d0), abs(d1)))
        slip += worst
    travel = abs(wx[-1] - wx[0])
    tops = [int(np.nonzero(m.any(1))[0][0]) for m in solid]
    h = ground - min(tops) + 1
    heads = {c[t:t + round(h * .3)].tobytes() for c, t in zip(img, tops)}
    d = [b['sx'] - a['sx'] for a, b in zip(log, log[1:]) if a['camR'] != b['camR']]
    d = [v for v in d if v]                     # 镜头起步、追上人物时往一个方向挪是正常的，来回变向才是抖
    spread = [f[-1][1] - f[0][0] + 1 if f else 0 for f in feet]
    gears = sorted({v['gear'] for v in log if v['gear']})
    return {'步态': gears, '走过像素': travel, '脚滑像素': slip, '脚滑占比%': round(100 * slip / max(1, travel)), '人物高': h,
            '头顶起伏': max(tops) - min(tops), '头的样子张数': len(heads), '着地最大跨度': max(spread),
            '每秒步数': round(2 * travel / (len(log) / 60) / log[-1]['travel'], 1) if log[-1]['travel'] else None,
            '镜头跟随时来回跳': sum(1 for p, q in zip(d, d[1:]) if p * q < 0)}


@contextlib.contextmanager
def open_page(query, errors=None):
    """无头浏览器打开第六部页面，停掉主程序，装好走路夹具。用完自动关。"""
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    log = errors if errors is not None else []
    with sync_playwright() as pw:
        br = pw.chromium.launch(headless=True)
        pg = br.new_page(viewport={'width': 1280, 'height': 720})
        pg.on('pageerror', lambda e: log.append(str(e)))
        pg.on('console', lambda m: log.append(m.text) if m.type == 'error' else None)
        pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/' + urllib.parse.quote('第六部/游戏/index.html') + f'?autotest=1&{query}')
        pg.add_script_tag(path=str(Path(__file__).with_name('scene.js')))
        try:
            yield pg
        finally:
            br.close()
            srv.shutdown()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--ids', default=','.join(IDS), help='角色 id，逗号隔开；foes = 全部敌人，all = 全部')
    ap.add_argument('--query', default='')
    ap.add_argument('--stage', default='p6_ch05')
    ap.add_argument('--ticks', type=int, default=300)
    ap.add_argument('--speed', type=float, default=0, help='改用这个移动速度量（看慢走和飞奔）')
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    result, errors = {}, []
    with open_page(a.query, errors) as pg:
        for cid in ({'foes': FOES, 'all': IDS + FOES}.get(a.ids) or a.ids.split(',')):
            info = pg.evaluate('(o)=>P6Walk.init(o)', {'cid': cid, 'stage': a.stage, 'speed': a.speed})
            pg.evaluate("()=>{P6Walk.press('right');P6Walk.tick(1)}")
            got = pg.evaluate('(n)=>P6Walk.run(n)', a.ticks)
            pg.evaluate("()=>P6Walk.release('right')")
            cels = [png(u) for u in got['cels']]
            result[cid] = {'速度': info['speed'], **analyse(got['log'], cels)}
            strip = Image.new('RGBA', (64 * 40, 64))
            for i in range(40):
                strip.paste(cels[i * 2], (i * 64, 0))
            strip.save(a.out / f'{cid}_strip.png')
            print(cid, json.dumps(result[cid], ensure_ascii=False), flush=True)
    (a.out / 'result.json').write_text(json.dumps({'query': a.query, 'result': result, 'errors': errors}, ensure_ascii=False, indent=1), encoding='utf-8')
    print('errors', errors[:5])


if __name__ == '__main__':
    main()
