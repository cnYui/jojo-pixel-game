"""一次查完 data/gait.js 里所有会迈步的角色：在真实引擎里走一段，量脚滑、步频、身高，并拼一张改前改后的总图。

用法：python tools/dev/wetpx/check_cast.py --out 目录 [--page 第四部/游戏/index.html] [--ids a,b] [--sheet]
脚滑按游戏实际画的那一张、鞋底那一行在地面上的落点算；任何角色脚滑超过 2% 或身高变了就退出码 1。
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

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
WALK = '''async ([id, frames, sheet]) => {
  const [cid, skin] = id.split('@'), out = { steps: [], old: [], new: [] };
  if (G.res.preloadKeys) { const k = 'chars/' + cid; if (G.D.img[k]) await G.res.preloadKeys([k]).catch(() => {}); }
  const kit = G.KITS[cid] || {};
  const a = new G.Actor(cid, 60, 165, { team: 'npc', kit });
  if (skin) a.skin = skin;
  a.speed = kit.speed || a.speed || 60;
  for (let i = 0; i < 100 && !(G.gait.sheet(id)?.atlas.ready() && a.atlas.ready()); i++) await new Promise((r) => setTimeout(r, 30));
  const s = G.gait.sheet(id);
  if (!s) return null;
  const draw = s.atlas.draw; let last = null;
  s.atlas.draw = function (g, c, f, x, y, o) { last = [c, f, Math.round(x), o.scale]; return draw.apply(this, arguments); };
  const cv = G.mkCanvas(64, 48), g = cv.g || cv.getContext('2d');
  const shot = (list) => { g.clearRect(0, 0, 64, 48); a.draw(g, a.x - 32, a.y - 42, { ghosts: false }); list.push(cv.toDataURL()); };
  const v = Math.min(a.speed, 64);
  a.play('idle'); a.draw(g, a.x - 32, a.y - 42, {}); out.stand = last;
  if (sheet) shot(out.new);
  a.play('walk');
  for (let i = 0; i < frames; i++) {
    a.x += v / 60; a.animT += 1 / 60; a.ownT = (a.ownT || 0) + 1 / 60;
    G.gait.advance(a, 1 / 60); last = null; a.draw(g, a.x - 32, a.y - 42, { ghosts: false });
    out.steps.push([Math.round(a.x), last && last[0], last && last[1]]);
    if (sheet && i > 30 && i % 6 === 0 && out.new.length < 9) shot(out.new);
  }
  s.atlas.draw = draw;
  if (sheet) {                                            // 改前：同一个角色不给新图，走原来的画法
    const keep = G.gait.draw; G.gait.draw = () => false; a.animT = 0; a.play('idle', { restart: true });
    for (let i = 0; i < 60; i++) {                        // 原图是用到时才解码的，等它真的画出来
      g.clearRect(0, 0, 64, 48); a.draw(g, a.x - 32, a.y - 42, { ghosts: false });
      if (g.getImageData(0, 0, 64, 48).data.some((v) => v)) break;
      await new Promise((r) => setTimeout(r, 30));
    }
    shot(out.old); a.play('walk', { restart: true });
    for (let i = 0; i < 8; i++) { a.animT = i * 0.07 + 0.01; shot(out.old); }
    G.gait.draw = keep;
  }
  out.speed = v; out.top = a.topPx() * G.actorScale(a); out.scale = last ? last[3] : out.stand[3];
  return out;
}'''


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def runs(im, row):
    a, res = im.getchannel('A').load(), []
    for x in range(im.width):
        if a[x, row]:
            if res and x == res[-1][1] + 1:
                res[-1][1] = x
            else:
                res.append([x, x])
    return res


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--page', default='index.html')
    ap.add_argument('--ids', default='')
    ap.add_argument('--sheet', action='store_true', help='拼改前改后总图')
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    errors, bad, rows = [], [], []
    with sync_playwright() as pw:
        br = pw.chromium.launch(headless=True)
        pg = br.new_page(viewport={'width': 1280, 'height': 720})
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/{a.page}?autotest=1')
        pg.evaluate("()=>G.res.preloadPack('core')")
        specs = pg.evaluate('()=>window.JOJO_GAIT')
        for cid in (a.ids.split(',') if a.ids else specs):
            spec = specs[cid]
            if spec.get('float'):
                continue
            r = pg.evaluate(WALK, [cid, 180, a.sheet])
            sheet = Image.open(io.BytesIO(base64.b64decode(spec['image'].split(',')[1]))).convert('RGBA')
            w, h = spec['cell']
            cel = lambda c, f: sheet.crop((f * w, spec['clips'][c]['row'] * h, f * w + w, spec['clips'][c]['row'] * h + h))
            slide = dist = 0
            for (xa, ca, fa), (xb, cb, fb) in zip(r['steps'], r['steps'][1:]):
                dist += abs(xb - xa)
                worst = 0
                for p, q in runs(cel(ca, fa), spec['pivot'][1] - 1):
                    for u, v in runs(cel(cb, fb), spec['pivot'][1] - 1):
                        d0, d1 = u + xb - p - xa, v + xb - q - xa
                        if abs(d0) < 4 and abs(d1) < 4 and d0 * d1 > 0:
                            worst = max(worst, min(abs(d0), abs(d1)))
                slide += worst
            gear = r['steps'][-1][1]
            box = cel('stand', 0).getbbox()
            tall = box[3] - box[1]
            rate = 2 * r['speed'] / spec['clips'][gear]['frames']
            line = {'角色': cid, '速度': r['speed'], '步态': gear, '每秒步数': round(rate, 2), '脚滑': round(slide / max(1, dist), 3),
                    '身高': tall, '原身高': round(r['top'], 1), '缩放': round(r['scale'], 3)}
            print(json.dumps(line, ensure_ascii=False))
            if slide / max(1, dist) > 0.02 or abs(tall - r['top']) > 1 or abs(r['scale'] - 1) > 0.01 or rate > max(6, spec.get('steps', 0)):
                bad.append(cid)
            if a.sheet:
                rows.append((cid, r['old'], r['new']))
        br.close()
    srv.shutdown()
    if rows:
        k, per = 3, 2
        H = 48 * k * 2 + 10
        big = Image.new('RGB', (per * (9 * 46 * k + 20), (len(rows) + per - 1) // per * H), (78, 88, 100))
        d = ImageDraw.Draw(big)
        for n, (cid, old, new) in enumerate(rows):
            X, Y = (n % per) * (9 * 46 * k + 20), n // per * H
            for j, seq in enumerate((old, new)):
                for i, u in enumerate(seq[:9]):
                    c = Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA').crop((9, 0, 55, 48)).resize((46 * k, 48 * k), 0)
                    big.paste(c, (X + i * 46 * k, Y + j * 48 * k), c)
            d.text((X + 4, Y + 2), cid + '  (up: before, down: after)', fill=(255, 255, 255))
        big.save(a.out / 'cast.png')
    print('页面报错', errors[:5], '不合格', bad)
    return 1 if bad or errors else 0


if __name__ == '__main__':
    sys.exit(main())
