"""第五部走路量测：脚滑、头部抖动、步频、画面里来回跳，并存下站立 / 说话 / 走路和对白头像。

用法：python tools/dev/p5/gait/measure.py --out 目录 [--ids giorno,mista] [--query gait=0]
gait=0 是重画前的样子。一次只开一个无头浏览器，28 人约一分钟。
"""
import argparse
import base64
import functools
import http.server
import io
import json
import threading
from pathlib import Path
from urllib.parse import quote

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[4]
IDS = ('giorno,bucciarati,abbacchio,mista,narancia,fugo,trish,doppio,koichi,diavolo,risotto,formaggio,illuso,prosciutto,pesci,'
       'melone,ghiaccio,squalo,tiziano,cioccolata,secco,zucchero,sale,luca,police,passer_m,passer_f,jotaro4')
STEP = 1 / 60


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def feet(alpha, ground):
    """踩在地面那一行的每一段连续像素 (左, 右)，单位是小画布列号。抬起来的脚不算。"""
    row = alpha[ground]
    edge = np.flatnonzero(np.diff(np.concatenate([[0], row.astype(int), [0]])))
    return [(a, b - 1) for a, b in zip(edge[::2], edge[1::2])]


def measure(px, log, cy):
    """px: 步数 x 高 x 宽 x 4。只统计已经走起来的部分。"""
    n0 = 30
    px, log = px[n0:], log[n0:]
    alpha = px[..., 3] > 40
    travel = abs(log[-1]['ox'] - log[0]['ox'])
    ground = max(np.flatnonzero(a.any(1))[-1] for a in alpha)
    slide = 0
    for i in range(1, len(px)):
        a = [(u + log[i - 1]['ox'], v + log[i - 1]['ox']) for u, v in feet(alpha[i - 1], ground)]
        b = [(u + log[i]['ox'], v + log[i]['ox']) for u, v in feet(alpha[i], ground)]
        # 支撑脚 = 两张之间在世界坐标里动得最少的那只
        moves = [min(abs(p[0] - q[0]), abs(p[1] - q[1])) for p in a for q in b if p[0] <= q[1] + 2 and q[0] <= p[1] + 2]
        slide += min(moves) if moves else 0
    # 头：取一个循环里不同的画面，按最佳整数位移对齐后，数来回变的像素
    top = min(np.flatnonzero(a.any(1))[0] for a in alpha)
    mid = top + round((cy - top) * 0.38)
    seen, cels = set(), []
    for im, l in zip(px, log):
        k = im.tobytes()
        if k not in seen:
            seen.add(k)
            cels.append(im)
    ref = cels[0]
    tops, body, diff = [], ref[top - 3:mid, ..., 3] > 40, np.zeros(ref[top - 3:mid].shape[:2], bool)
    for im in cels:
        best = None
        for dy in (-2, -1, 0, 1, 2):
            for dx in (-2, -1, 0, 1, 2):
                m = np.roll(im, (dy, dx), (0, 1))[top - 3:mid]
                d = (np.abs(m.astype(int) - ref[top - 3:mid]).max(-1) > 8)
                if best is None or d.sum() < best[0]:
                    best = (d.sum(), d, dy)
        diff |= best[1]
        tops.append(-best[2])
    sx = [l['sx'] for l in log]
    jumps = sum(1 for a, b, c in zip(sx, sx[1:], sx[2:]) if (b - a) * (c - b) < 0)
    # 一个循环多长：画面序列第一次整段重复
    keys = [im.tobytes() for im in px]
    change = [i for i in range(1, len(keys)) if keys[i] != keys[i - 1]]
    first = [i for i in change if keys[i] == keys[change[0]]]
    cyc = float(np.median(np.diff(first))) if len(first) > 1 else None
    dist = travel / (len(px) * STEP)
    return {'走过像素': travel, '脚滑占比': round(slide / max(1, travel), 2), '不同画面': len(cels),
            '头部像素': int(body.sum()), '来回变': int(diff.sum()), '头抖动占比': round(float(diff.sum() / max(1, body.sum())), 2),
            '上下起伏': max(tops) - min(tops), '画面里来回跳': jumps, '循环毫秒': cyc and round(cyc * STEP * 1000),
            '每秒步数': cyc and round(2 / (cyc * STEP), 1), '每步像素': cyc and round(dist * cyc * STEP / 2, 1)}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--ids', default=IDS)
    ap.add_argument('--query', default='')
    ap.add_argument('--bg', default='p5_canal_walk')
    ap.add_argument('--steps', type=int, default=200)
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    old = a.out / 'report.json'
    report = json.loads(old.read_text(encoding='utf-8'))['report'] if old.exists() else {}    # 分批量时累加
    errors = []
    try:
        with sync_playwright() as pw:
            br = pw.chromium.launch(headless=True, args=['--disable-gpu', '--renderer-process-limit=1'])
            pg = br.new_page(viewport={'width': 640, 'height': 360})
            pg.on('pageerror', lambda e: errors.append(str(e)))
            pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
            pg.goto(f'http://127.0.0.1:{srv.server_port}/{quote("第五部/游戏/index.html")}?autotest=1&{a.query}')
            pg.add_script_tag(path=str(Path(__file__).with_name('scene.js')))
            pg.evaluate('()=>P5Gait.boot()')
            (a.out / 'scenes.json').write_text(json.dumps(pg.evaluate('()=>P5Gait.scenes()'), ensure_ascii=False, indent=1), encoding='utf-8')
            w, h, cx, cy = pg.evaluate('()=>P5Gait.size')
            grab = lambda s: np.frombuffer(base64.b64decode(s), np.uint8).reshape(-1, h, w, 4)
            for cid in a.ids.split(','):
                info = pg.evaluate('([c,b])=>P5Gait.start(c,b)', [cid, a.bg])
                poses = [grab(pg.evaluate('(p)=>P5Gait.pose(p)', p))[0] for p in ('idle', 'talk')]
                r = pg.evaluate('([n,k])=>P5Gait.run(n,k)', [a.steps, 'right'])
                px = grab(r['px'])
                np.savez_compressed(a.out / f'{cid}.npz', px=px, log=json.dumps(r['log']))
                cels = [x for i, x in enumerate(px) if i > 30 and (i == 31 or (x != px[i - 1]).any())][:8]
                strip = Image.new('RGBA', (w * (len(poses) + len(cels)), h), '#5a6078')
                for i, im in enumerate([*poses, *cels]):
                    strip.alpha_composite(Image.fromarray(im.copy(), 'RGBA'), (i * w, 0))
                strip.resize((strip.width * 3, strip.height * 3), Image.NEAREST).save(a.out / f'{cid}_strip.png')
                heads = [Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA') for _, u in pg.evaluate('(c)=>P5Gait.heads(c)', cid)]
                if heads:
                    hs = Image.new('RGBA', (sum(x.width + 2 for x in heads), max(x.height for x in heads)), '#5a6078')
                    x = 0
                    for im in heads:
                        hs.alpha_composite(im, (x, 0))
                        x += im.width + 2
                    hs.resize((hs.width * 3, hs.height * 3), Image.NEAREST).save(a.out / f'{cid}_heads.png')
                report[cid] = {**measure(px, r['log'], cy), 'speed': info['speed'], 'scale': info['scale'], 'top': info['top'], 'ready': info['ready']}
                print(cid, json.dumps(report[cid], ensure_ascii=False), flush=True)
            br.close()
    finally:
        srv.shutdown()
        (a.out / 'report.json').write_text(json.dumps({'report': report, 'errors': errors}, ensure_ascii=False, indent=1), encoding='utf-8')
    print('页面错误', errors[:5])


if __name__ == '__main__':
    main()
