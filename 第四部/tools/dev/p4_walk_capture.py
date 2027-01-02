"""第四部走路实测：一个无头浏览器里让每个人走一段，量脚滑、步频、头部有没有变样，并存下画面给对比视频用。

python -B 第四部/tools/dev/p4_walk_capture.py --out 目录 [--ids id,id] [--old]
--old 关掉新走路（gait=0），拍原来的样子。画面每人一张长图（每格 80x60，人在正中），只开一个浏览器，用完就关。
"""
import argparse
import base64
import functools
import http.server
import io
import json
import sys
import threading
from pathlib import Path
from urllib.parse import quote

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / '第四部' / 'tools' / 'art' / 'gait'))
from critters import CRITTERS  # noqa: E402
from people import P  # noqa: E402

P = {**P, **CRITTERS}

CW, CH, COLS = 80, 60, 20
RUN = """async ([who, speed, idle, frames, bg, stage]) => {
  const [cid, skin] = who.split('@'), info = await WetTrial.init({ cid, speed, bg, stage, x: 60, y: 165 });
  if (skin) WetTrial.hero.skin = skin;
  const G = window.G, rows = Math.ceil((idle + frames) / %d), c = G.mkCanvas(%d, rows * %d), g = c.g || c.getContext('2d'), log = [];
  for (let i = 0; i < 12; i++) { WetTrial.tick(1); await new Promise((r) => setTimeout(r, 4)); }
  for (let i = 0; i < idle + frames; i++) {
    if (i === idle) WetTrial.press('right');
    const s = WetTrial.tick(1), h = WetTrial.hero;
    log.push({ x: s.x, sx: s.sx, cam: s.camR, anim: s.anim, gear: h._gear || null, d: h.gaitD });
    g.drawImage(G.wv, Math.max(0, Math.min(G.W - %d, s.sx - %d)), 165 - 48, %d, %d, (i %% %d) * %d, Math.floor(i / %d) * %d, %d, %d);
    if (i %% 60 === 59) await new Promise((r) => setTimeout(r, 0));
  }
  WetTrial.release('right');
  return { info, log, png: c.toDataURL('image/png') };
}""" % (COLS, CW * COLS, CH, CW, CW // 2, CW, CH, COLS, CW, COLS, CH, CW, CH)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def soles(im, link=False):
    """鞋底那一行（画面第 47 行，即脚底中心上一行）的墨点段，坐标相对人物中线。履带整行都是实的，按深色链节分段。"""
    runs = []
    for x in range(im.width):
        c = im.getpixel((x, 33))
        if c[3] and (not link or sum(c[:3]) < 110):
            if runs and runs[-1][1] == x - 1:
                runs[-1][1] = x
            else:
                runs.append([x, x])
    return [(a - 24, b - 24) for a, b in runs]


def measure(spec, log, head=7, link=False):
    """从图集和每步坐标算脚滑：上一步着地的每个落点，这一步在原地找得到就没滑；挪了不超过人走的距离算滑，再远就是抬起来了。"""
    sheet = Image.open(io.BytesIO(base64.b64decode(spec['image'].split(',')[1]))).convert('RGBA')
    cels, heads = {}, set()
    for name, c in spec['clips'].items():
        for i in range(c['frames']):
            im = sheet.crop((i * 48, c['row'] * 40, i * 48 + 48, c['row'] * 40 + 40))
            cels[name, i] = soles(im, link)
            top = im.getbbox()[1]
            heads.add(im.crop((0, top, 48, top + head)).tobytes())   # 矮的人头只有 7 行，再往下是肩膀
    steps = [s for s in log if s['gear']]
    dist = slide = 0
    shifts = []
    for a, b in zip(steps, steps[1:]):
        fa, fb = (cels[s['gear'], int(s['d'] // 1) % spec['clips'][s['gear']]['frames']] for s in (a, b))
        xa, xb = a['sx'] + a['cam'], b['sx'] + b['cam']
        dist += abs(xb - xa)
        if a['cam'] != b['cam'] and a['sx'] != b['sx']:       # 镜头跟随时人物在屏幕上挪了一格；来回挪才是抖，单向挪是镜头在追
            shifts.append(b['sx'] - a['sx'])
        worst = 0
        for p, q in fa:
            best = 99
            for r, s in fb:
                d0, d1 = r + xb - p - xa, s + xb - q - xa
                best = min(best, min(abs(d0), abs(d1)) if d0 * d1 > 0 else 0 if abs(d0) < 6 and abs(d1) < 6 else 99)
            if best <= abs(xb - xa):
                worst = max(worst, best)
        slide += worst
    if head == 0 and not link:                # 老鼠这类爪子挨得太近，分不清哪只落地；改查图集：人走 1 像素，着地的点必须后退 1 像素
        slide = 0
        for name, c in spec['clips'].items():
            if name == 'stand':
                continue
            for i in range(c['frames']):
                a, b = ({x for p, q in cels[name, k % c['frames']] for x in range(p, q + 1)} for k in (i, i + 1))
                slide += sum(x in a and x + 1 not in a for x in b)
    half = spec['clips'][steps[-1]['gear']]['frames'] / 2
    return dict(走过=dist, 脚滑=slide, 每秒步数=round(dist / (len(steps) / 60) / half, 2), 步态=steps[-1]['gear'], 头部样子=len(heads), 左右跳=sum(p * q < 0 for p, q in zip(shifts, shifts[1:])), 镜头追赶=len(shifts))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--ids', default='')
    ap.add_argument('--old', action='store_true')
    ap.add_argument('--idle', type=int, default=30)
    ap.add_argument('--frames', type=int, default=210)
    ap.add_argument('--bg', default='morioh_road')
    ap.add_argument('--stage', default='road_pro')
    ap.add_argument('--query', default='')
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    ids = a.ids.split(',') if a.ids else list(P)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    text = (ROOT / '第四部' / '游戏' / 'data' / 'gait.js').read_text(encoding='utf-8')
    specs = json.loads(text[text.index('{'):text.rindex('}') + 1])
    errors, bad = [], 0
    with sync_playwright() as pw:
        br = pw.chromium.launch(headless=True)
        pg = br.new_page(viewport={'width': 640, 'height': 360})
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/{quote("第四部/游戏")}/index.html?autotest=1{"&gait=0" if a.old else ""}{a.query}')
        pg.add_script_tag(path=str(ROOT / 'tools' / 'dev' / 'wetpx' / 'scene.js'))
        for cid in ids:
            r = pg.evaluate(RUN, [cid, P[cid].get('speed'), a.idle, a.frames, a.bg, a.stage])
            (a.out / f'{cid}.png').write_bytes(base64.b64decode(r['png'].split(',')[1]))
            if a.old:
                print(cid, r['info'].get('speed'), '原版已拍')
                continue
            who = P[cid]
            m = measure(specs[cid], r['log'], who.get('head', 7), who.get('link', False))
            bad += m['脚滑'] > 0 or m['左右跳'] > 0 or (who.get('head', 7) > 0 and m['头部样子'] != 1)
            print(cid, json.dumps(m, ensure_ascii=False), flush=True)
        br.close()
    srv.shutdown()
    print('页面报错', errors[:5], '不合格', bad)
    sys.exit(bool(errors or bad))


if __name__ == '__main__':
    main()
