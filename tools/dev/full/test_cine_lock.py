"""机关演出和 Boss 收尾重叠时，演出锁最后必须放开，否则战斗计时停住、玩家卡死。

覆盖第三部第 5 章「恋人」的真实顺序：街头机关还没结束就打倒真身，收尾演出比机关晚结束；再加上相反的顺序。
"""
import sys

sys.dont_write_bytecode = True
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright
from test_enemy_ultimate import ROOT, QuietHandler, open_game

RUN = """async () => {
  const w = G.world, J = G.J25, c = { data: {}, enemies: () => [] }, out = {};
  w.fight = c;
  const by = () => w.cine ? w.cine.by : null;
  const clear = () => { w.cine = null; if (w._cines) w._cines.length = 0; c.data = {}; };
  clear();
  let fin;
  await J.qte(c, async () => { fin = G.enterCine(w, { by: 'finish' }); });
  out.qteThenFinish = [by()]; G.leaveCine(w, fin); out.qteThenFinish.push(by());
  clear();
  await J.qte(c, async () => { fin = G.enterCine(w, { by: 'finish' }); G.leaveCine(w, fin); out.inside = [by()]; });
  out.inside.push(by());
  clear();
  const outer = G.enterCine(w, { by: 'fight-event' });
  await J.qte(c, async () => {});
  out.nested = [by()]; G.leaveCine(w, outer); out.nested.push(by());
  w.fight = null;
  return out;
}"""

WANT = {'qteThenFinish': ['finish', None], 'inside': ['mechanic-qte', None], 'nested': ['fight-event', None]}


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for part in ('', '第四部', '第五部', '第六部'):
                page, errors = open_game(browser, f'http://127.0.0.1:{server.server_port}/', part)
                got = page.evaluate(RUN)
                assert got == WANT and not errors, (part or '第三部', got, errors)
                print('通过', part or '第三部', flush=True)
                page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
