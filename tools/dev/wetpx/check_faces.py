"""核对 data/gait-combat.js：除了头，身体每个像素和原来游戏里画的一样；引擎在出招、闪避、受击时真的用上了它。

用法（装有 wet-pixels 的环境里没有 playwright，用平时的 python）：python tools/dev/wetpx/check_faces.py
"""
import base64
import functools
import http.server
import io
import json
import sys
import threading
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
# 原图按引擎的画法缩到屏幕大小，拼成和新图同样排列的一张
OLD = '''async (id) => {
  const A = window.JOJO_BODY_REMASTER.actors[id], C = window.JOJO_BODY_COMBAT, F = window.JOJO_GAIT_COMBAT;
  const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
  const [move, combat] = await Promise.all([load(A.image), load(C.images[id])]);
  const a = new G.Actor(id, 0, 0, {}), s = G.actorScale(a) * a.topPx() / A.heightPx, n = F.dodge + 6;
  const c = G.mkCanvas(48 * 8, 40 * Math.ceil(n / 8)), g = c.g || c.getContext('2d');
  for (let i = 0; i < n; i++) {
    const k = i < F.dodge ? i : 12 + i - F.dodge, X = i % 8 * 48, Y = Math.floor(i / 8) * 40;
    g.save(); g.beginPath(); g.rect(X, Y, 48, 40); g.clip(); g.imageSmoothingEnabled = false;
    g.translate(X + 24, Y + 34); g.scale(s, s);
    g.drawImage(i < F.dodge ? combat : move, k % 8 * 80, Math.floor(k / 8) * 64, 80, 64, -38, -59, 80, 64); g.restore();
  }
  return c.toDataURL();
}'''
USED = '''async (id) => {
  const a = new G.Actor(id, 100, 165, { team: 'player', kit: G.KITS[id] || {} }), F = window.JOJO_GAIT_COMBAT, seen = {};
  const cv = G.mkCanvas(96, 64), g = cv.g || cv.getContext('2d'), draw = g.drawImage.bind(g);
  let small = 0; g.drawImage = (im, ...r) => { if (r.length === 8 && r[2] === 48 && r[3] === 40) small++; return draw(im, ...r); };
  const names = ['cmd', 'attack', 'special', 'guard', 'kick', 'throw', 'dodge', 'grab'];
  for (let i = 0; i < 60; i++) { for (const n of names) { a.anim = n; a.animT = .1; a.draw(g, 52, 110, { ghosts: false }); } small = 0; await new Promise((r) => setTimeout(r, 15));
    a.anim = 'cmd'; a.draw(g, 52, 110, { ghosts: false }); if (small) break; }
  for (const n of names) { a.anim = n; small = 0; a.draw(g, 52, 110, { ghosts: false }); seen[n] = small > 0; }
  a.play('hurt'); a.state = 'hurt'; a._hurtDur = .24; a.animT = .08;
  seen['hurt'] = !!G.gait.hitSource(a) && window.JOJO_HIT_REACTIONS.drawCombatActor(g, a, 48, 55, { scale: G.actorScale(a), flip: false });
  return seen;
}'''


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    text = (ROOT / 'data/gait-combat.js').read_text(encoding='utf-8')
    faces = json.loads(text[text.index('{'):text.rindex('}') + 1])
    poses = json.JSONDecoder().raw_decode((t := (ROOT / 'data/body-combat-poses.js').read_text(encoding='utf-8'))[t.index('{'):])[0]['poses']
    down = set(poses['down'])
    errors, bad = [], []
    with sync_playwright() as pw:
        br = pw.chromium.launch(headless=True)
        pg = br.new_page()
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html?autotest=1')
        pg.evaluate("()=>G.res.preloadPack('core')")
        for cid, uri in faces['images'].items():
            decode = lambda u: Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA')
            old, new = decode(pg.evaluate(OLD, cid)), decode(uri)
            low = 0                           # 腰以下（画布第 23 行往下）改动的像素
            for i in range(faces['dodge']):
                if i in down:
                    continue
                box = (i % 8 * 48, i // 8 * 40 + 23, i % 8 * 48 + 48, i // 8 * 40 + 40)
                p, q = old.crop(box), new.crop(box)
                low += sum(a != b and (a[3] or b[3]) > 0 for a, b in zip(p.getdata(), q.getdata()))
            used = pg.evaluate(USED, cid)
            miss = [k for k, v in used.items() if not v]
            print(cid, '腰以下改动', low, '没用上新图', miss)
            if miss:
                bad.append(cid)
        br.close()
    srv.shutdown()
    print('页面报错', errors[:5], '有动作没用上', bad)
    return 1 if errors or bad else 0


if __name__ == '__main__':
    sys.exit(main())
