"""核对敌人行为没变：同一颗随机种子，分别用旧走路（gait=0）和新走路打同一场 Boss 战，
逐步比较双方的位置、血量、出招、预警和危险区。画面换图不该影响其中任何一项。

用法：python tools/dev/p5/gait/boss_same.py [--steps 900] [--only b_p5_ch7_2]
"""
import argparse
import functools
import http.server
import json
import threading
from pathlib import Path
from urllib.parse import quote

from playwright.sync_api import sync_playwright

from measure import ROOT, Quiet

RUN = r'''async ([key, id, steps]) => {
  const G = window.G, W = G.world, P = G.P5, log = [];
  const scene = G.P5_EPISODES[key].scenes.find((s) => s.fight?.id === id), cfg = { ...scene.fight };
  const bg = scene.bg || G.P5_EPISODES[key].bg, lead = cfg.lead || 'giorno';
  const pack = Object.entries(G.D.packs || {}).find(([, v]) => v.bg?.includes(bg));
  if (pack) await G.res.preloadPack(pack[0]);
  await G.res.loadBg?.(bg);
  await window.JOJO_BODY_PREVIEW.preload([lead, cfg.enemy].filter((c) => window.JOJO_BODY_PREVIEW.ids.includes(c)));
  let seed = 20270102;
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  G.party.reset(); G.S.party([lead], { leader: lead });
  W.setStage(G.STAGES[scene.id], { player: G.party.leader?.() || W.player || G.party.get(lead), x: 96, y: 160 });
  G.uifx.vs = async () => {};                                 // 对战卡要等真实时间加载立绘，和走路无关
  let fail = null;
  P.campaignBattle(G.S, cfg, id).catch((e) => { fail = String(e); });
  const yieldNow = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  for (let i = 0; i < 2400 && !(W.fight?.boss && W.combat && !W.cine); i++) { G.dbg.tick(1); await yieldNow(); }
  if (!W.fight?.boss) return { fail: fail || `没有开打 fight=${!!W.fight} combat=${W.combat} cine=${W.cine}`, log };
  seed = 77;
  for (let i = 0; i < steps && W.fight; i++) {
    if (i % 37 === 5) G.input.inject('attack');               // 玩家也出手，受击和反击一起比
    G.dbg.tick(1); if (i % 4 === 0) G.render();
    await yieldNow();
    const c = W.fight, e = c?.boss, p = c?.player;
    if (!e) break;
    log.push([+e.x.toFixed(3), +e.y.toFixed(3), e.hp, e.state, e.anim, e.atk?.move?.id || e.atk?.id || !!e.atk, e.tele?.move || 0, +e.speed.toFixed(2), +p.x.toFixed(3), +p.hp.toFixed(2), W.shots.length, (c.hazards || W.hazards || []).length].join('|'));
  }
  return { fail, log, moved: new Set(log.map((l) => l.split('|')[0])).size };
}'''


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--steps', type=int, default=900)
    ap.add_argument('--only', default='')
    a = ap.parse_args()
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    bad = 0
    with sync_playwright() as pw:
        br = pw.chromium.launch(headless=True, args=['--disable-gpu', '--renderer-process-limit=1'])

        def one(q, key, fid):
            pg = br.new_page(viewport={'width': 640, 'height': 360})
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
            pg.goto(f'http://127.0.0.1:{srv.server_port}/{quote("第五部/游戏/index.html")}?autotest=1&{q}')
            pg.add_script_tag(path=str(Path(__file__).with_name('scene.js')))
            pg.evaluate('()=>P5Gait.boot()')
            r = pg.evaluate(RUN, [key, fid, a.steps])
            pg.close()
            return r, errs

        pg = br.new_page()
        pg.route('**/main.js', lambda r: r.fulfill(status=200, body=''))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/{quote("第五部/游戏/index.html")}?autotest=1')
        fights = pg.evaluate("()=>Object.entries(G.P5_EPISODES).flatMap(([k,e])=>e.scenes.filter(s=>s.fight).map(s=>[k,s.fight.id,s.fight.enemy]))")
        pg.close()
        for key, fid, enemy in fights:
            if a.only and fid != a.only:
                continue
            (r0, e0), (r1, e1) = one('gait=0', key, fid), one('', key, fid)
            n = next((i for i, (x, y) in enumerate(zip(r0['log'], r1['log'])) if x != y), None)
            ok = n is None and len(r0['log']) == len(r1['log']) > 60 and not e1
            bad += not ok
            print('通过' if ok else '不同', fid, enemy, f"{len(r1['log'])} 步，敌人走过 {r1.get('moved')} 个位置", '' if ok else json.dumps(
                {'第几步': n, '旧': r0['log'][n] if n is not None else r0['fail'], '新': r1['log'][n] if n is not None else r1['fail'], '错误': e1[:2]}, ensure_ascii=False), flush=True)
        br.close()
    srv.shutdown()
    print('不同的场数', bad)
    raise SystemExit(bool(bad))


if __name__ == '__main__':
    main()
