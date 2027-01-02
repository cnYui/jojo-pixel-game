"""受击、击飞、倒地的改前改后对照图：同一个人、同一时刻，上一行原来，下一行这次（只换脸和上色，姿势由公共骨架定）。

用法：python tools/dev/p5/gait/hit_sheet.py 输出.png [--ids giorno,mista]
"""
import argparse
import base64
import functools
import http.server
import threading
from pathlib import Path
from urllib.parse import quote

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

from measure import IDS, ROOT, Quiet

SHOT = '''async ([id, on]) => {
  G.gait.hitArt = on;
  const a = new G.Actor(id, 60, 165, { team: 'npc', kit: G.KITS[id] || { hp: 100, speed: 48 } }), out = [];
  for (let i = 0; i < 100 && !(a.atlas.ready() && (!G.gait.sheet(id) || G.gait.sheet(id).atlas.ready())); i++) await new Promise((r) => setTimeout(r, 20));
  await JOJO_BODY_PREVIEW.preload([id]);
  const c = G.mkCanvas(64, 48), g = c.g || c.getContext('2d');
  for (const [state, t] of [['hurt', .05], ['hurt', .15], ['hurt', .25], ['launched', .1], ['launched', .3], ['down', .1], ['down', .6]]) {
    a.state = state; a.stateT = t; a.anim = state === 'hurt' ? 'hurt' : 'down'; a.animT = t; a.flash = 0;
    a.launchT = t; a.downT = t; a.hurtT = t;
    g.clearRect(0, 0, 64, 48);
    a.draw(g, a.x - 32, a.y - 40, { ghosts: false });
    out.push(Array.from(g.getImageData(0, 0, 64, 48).data));
  }
  return out;
}'''
ap = argparse.ArgumentParser(description=__doc__)
ap.add_argument('out')
ap.add_argument('--ids', default=IDS)
a = ap.parse_args()
ids = a.ids.split(',')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
errors, sheet, area = [], Image.new('RGBA', (7 * 64 * 3, len(ids) * 2 * 48 * 3), '#5a6078'), {}
with sync_playwright() as pw:
    br = pw.chromium.launch(headless=True, args=['--disable-gpu', '--renderer-process-limit=1'])
    pg = br.new_page(viewport={'width': 640, 'height': 360})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
    pg.goto(f'http://127.0.0.1:{srv.server_port}/{quote("第五部/游戏/index.html")}?autotest=1')
    pg.add_script_tag(path=str(Path(__file__).with_name('scene.js')))
    pg.evaluate('()=>P5Gait.boot()')
    for j, cid in enumerate(ids):
        pair = []
        for k, on in enumerate((False, True)):
            cells = np.array(pg.evaluate(SHOT, [cid, on]), np.uint8).reshape(-1, 48, 64, 4)
            pair.append(cells)
            for i, c in enumerate(cells):
                sheet.alpha_composite(Image.fromarray(c.copy(), 'RGBA').resize((192, 144), Image.NEAREST), (i * 192, (j * 2 + k) * 144))
        area[cid] = [int((p[..., 3] > 40).sum()) for p in pair]
    br.close()
srv.shutdown()
sheet.convert('RGB').save(a.out)
print('轮廓面积 原来/这次', area)
print('页面错误', errors[:3])
