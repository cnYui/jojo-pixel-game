"""第六部走路实测：无头浏览器让每个可操控角色走一段路，量脚滑、头身抖动、步频和镜头来回跳。

用法：python tools/dev/wetpx_p6/measure.py --out 输出目录 [--ids jolyne,ermes] [--query gait=1] [--frames]
脚滑：每一步里取“动得最少的那只着地脚”移动的像素，累计后除以走过的距离。脚钉住地面时为 0。
抖动：把人物按脚下坐标对齐后，头（上 1/3）和躯干（中 1/3）里会来回变的像素占比，以及上下起伏的像素数。
"""
import argparse
import base64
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


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def png(uri):
    return Image.open(io.BytesIO(base64.b64decode(uri.split(',')[1]))).convert('RGBA')


def runs(row):
    xs = np.nonzero(row)[0]
    if not xs.size:
        return []
    cut = np.nonzero(np.diff(xs) > 1)[0]
    return [(int(a), int(b)) for a, b in zip(xs[np.r_[0, cut + 1]], xs[np.r_[cut, xs.size - 1]])]


def analyse(log, cels, ground):
    a = [np.array(c)[..., 3] > 127 for c in cels]
    rgb = [np.array(c) for c in cels]
    feet = [runs(m[ground - 2:ground + 1].any(0)) for m in a]
    slip = 0
    for p, q in zip(feet, feet[1:]):
        if p and q:
            slip += min(min(abs(u[0] - v[0]), abs(u[1] - v[1])) for u in p for v in q)
        else:
            slip += 1
    travel = log[-1]['x'] - log[0]['x']
    tops = [int(np.nonzero(m.any(1))[0][0]) for m in a]
    h = ground - min(tops) + 1
    # 头、躯干：按脚下坐标横向对齐，按头顶纵向对齐，看去掉起伏后还有多少像素在变
    def patch(i, lo, hi, follow):
        x = round(log[i]['x']); y = (tops[i] if follow else min(tops)) + lo
        return rgb[i][y:y + hi - lo, x - 14:x + 15]
    def unstable(lo, hi, follow):
        s = np.stack([patch(i, lo, hi, follow) for i in range(len(rgb))])
        solid = (s[..., 3] > 127).any(0)
        moving = (s != s[0]).any(-1).any(0)
        return round(100 * (solid & moving).sum() / max(1, solid.sum()))
    third = h // 3
    spread = [f[-1][1] - f[0][0] + 1 if f else 0 for f in feet]
    sec = len(log) / 60
    peak = max(spread); wide = [s >= peak - 1 for s in spread]
    strides = sum(1 for p, q in zip(wide, wide[1:]) if q and not p)
    sx = [v['sx'] for v in log]; follow_cam = [i for i in range(1, len(log)) if log[i]['camR'] != log[i - 1]['camR'] or 0 < log[i]['cam'] < 160]
    d = [sx[i] - sx[i - 1] for i in follow_cam]; d = [v for v in d if v]
    return {'走过像素': round(travel), '脚滑像素': int(slip), '脚滑占比%': round(100 * slip / travel), '人物高': h,
            '头顶起伏': max(tops) - min(tops), '头部变动%': unstable(0, third, False), '头部变动%(扣除起伏)': unstable(0, third, True),
            '躯干变动%': unstable(third, 2 * third, False), '最大步幅': peak, '每秒迈步': round(strides / sec, 2),
            '镜头跟随时来回跳/秒': round(sum(1 for p, q in zip(d, d[1:]) if p * q < 0) / max(1e-6, len(follow_cam) / 60), 1)}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--ids', default=','.join(IDS))
    ap.add_argument('--query', default='')
    ap.add_argument('--stage', default='p6_ch05')
    ap.add_argument('--ticks', type=int, default=300)
    ap.add_argument('--frames', action='store_true', help='同时存 320x180 画面（30 帧）')
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    page_url = f'http://127.0.0.1:{srv.server_port}/' + urllib.parse.quote('第六部/游戏/index.html') + f'?autotest=1&{a.query}'
    result, errors = {}, []
    with sync_playwright() as pw:
        br = pw.chromium.launch(headless=True)
        pg = br.new_page(viewport={'width': 1280, 'height': 720})
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
        pg.goto(page_url)
        pg.add_script_tag(path=str(Path(__file__).with_name('scene.js')))
        for cid in a.ids.split(','):
            info = pg.evaluate('(o)=>P6Walk.init(o)', {'cid': cid, 'stage': a.stage})
            pg.evaluate("()=>P6Walk.press('right')")
            pg.evaluate('()=>P6Walk.tick(1)')
            log, cels, d = [], [], a.out / cid
            for i in range(a.ticks):
                log.append(pg.evaluate('()=>P6Walk.tick(1)'))
                cels.append(png(pg.evaluate('()=>P6Walk.solo()')))
                if a.frames and i % 2 == 0:
                    d.mkdir(exist_ok=True)
                    png(pg.evaluate('()=>P6Walk.png()')).save(d / f'{i // 2:04d}.png')
            pg.evaluate("()=>P6Walk.release('right')")
            ground = max(int(np.nonzero((np.array(c)[..., 3] > 127).any(1))[0][-1]) for c in cels)
            result[cid] = {**{k: info[k] for k in ('speed', 'scale')}, **analyse(log, cels, ground)}
            x0 = [round(v['x']) for v in log]
            strip = Image.new('RGBA', (40 * 35, 40))
            for i in range(35):
                strip.paste(cels[i].crop((x0[i] - 20, ground - 36, x0[i] + 20, ground + 4)), (i * 40, 0))
            strip.save(a.out / f'{cid}_strip.png')
            print(cid, json.dumps(result[cid], ensure_ascii=False), flush=True)
        br.close()
    srv.shutdown()
    (a.out / 'result.json').write_text(json.dumps({'query': a.query, 'result': result, 'errors': errors}, ensure_ascii=False, indent=1), encoding='utf-8')
    print('errors', errors[:5])


if __name__ == '__main__':
    main()
