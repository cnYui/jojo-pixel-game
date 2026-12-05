r"""星尘试炼每一关能不能被打赢（2026-11-22）：试炼上线以来只用 autowin 跳过战斗测过，没有人真的打过第 1 关，
结果第 1 关（Boss 被 finish: 'none' 按在 1 点血、水花导演的 tick 被 world.update 吞掉）和第 2 关（剑之结界无条件 minHp = 1）都打不死，整个试炼过不了第 1 关。

    python -B tools\dev\full\test_trial_stages.py [--stages 1,2,3] [--must 1,2,3,5,6,7,8,9,10,11,14,17] [--url http://127.0.0.1:端口/index.html?autotest=1]

做法：把 G.TRIAL.stages 切掉前 N-1 关，让第 N 关直接成为第 1 关（不靠 autowin，不用走前面的对白）；开打后每 1 s 把所有敌人血量压到 40、
玩家血量设 9999、传送到敌人身边，用真实键盘连按 J / Enter（推对白）/ 偶尔按住 L；25 秒内 G.TRIAL.run.stage 推进 = 敌人被打死、关卡结算。
结果：advanced（推进）/ timeout（没推进，下面几关是设计如此）/ stuck_hp1（敌人卡在 1 点血打不死）/ never_started / fail:<试炼失败等>。
  第 4 关：Boss 被三只「眼睛」护着，要先用 J3 / 连打 / U 往上打碎眼睛，探针不会 → timeout
  第 12 关：女教皇不是敌人对象，靠计时 → timeout
  第 15 关：荷鲁斯神在高处打不到，只能靠「反咬」→ timeout
  第 18 关：DIO 三段，段 2 要按住 guard+dodge 装死才结束 → stuck_hp1
--must 里的关必须 advanced，否则退出码 1。--url 可以对打好的发布包（要先用 http 服务起来）跑同一套检查。
"""
import argparse
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True

GAME = Path(__file__).resolve().parents[3]
IDS = re.findall(r"id: '([a-z0-9_]+)'", (GAME / 'src' / 'data' / 'chapters' / 'trial-levels.js').read_text(encoding='utf-8'))
SNAP = """() => { const W = G.world, f = W.fight, p = W.player, U = G.ui;
  const en = f ? f.enemies().map(e => ({ cid: e.cid, hp: Math.round(e.hp), dead: !!e.dead, boss: !!e.boss, st: e.state, minHp: e.minHp })) : [];
  return { stage: G.TRIAL.run && G.TRIAL.run.stage, fid: f && f.id, fin: f && f.spec.finish, t: Math.round(W.fightT * 10) / 10, en, pHp: p ? Math.round(p.hp) : null,
    cine: W.cine ? W.cine.by : null, combat: W.combat, menu: U.menu ? U.menu.options.slice() : null,
    notice: U.noticeBox ? (U.noticeBox.title || U.noticeBox.text || '') : null }; }"""


def run_stage(pw, url, n):
    errs = []
    b = pw.chromium.launch(headless=True, args=['--autoplay-policy=no-user-gesture-required'])
    page = b.new_context(viewport={'width': 1280, 'height': 720}).new_page()
    page.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errs.append('pageerror ' + str(e)[:160]))
    page.goto(url, wait_until='load')
    page.wait_for_function('() => G.booted && G.ui && G.ui.menu', timeout=60000)
    page.evaluate("""(n) => { G.store.set('progress', { v: 1, max: 12, last: 12, clear: true, done: [0,1,2,3,4,5,6,7,8,9,10,11,12], play: 100, at: Date.now() }); G.store.reload();
      G.TRIAL.stages = G.TRIAL.stages.slice(n - 1); G.playTrial(['jotaro']).catch(() => {}); }""", n)
    started = False
    for _ in range(300):
        s = page.evaluate(SNAP)
        if s['combat'] and not s['cine'] and s['fid'] and s['t'] > 1.2:
            started = True
            break
        page.keyboard.press('Enter')
        page.wait_for_timeout(150)
        page.keyboard.press('j')
        page.wait_for_timeout(250)
    if not started:
        out = (n, IDS[n - 1], 'never_started', json.dumps(page.evaluate(SNAP), ensure_ascii=False)[:200], errs[:2])
        b.close()
        return out
    res, last = 'timeout', None
    for i in range(80):
        page.evaluate("""() => { const W = G.world, f = W.fight; if (!f) return; W.player.maxHp = 9999; W.player.hp = 9999;
          for (const x of f.enemies()) if (x.hp > 40) x.hp = 40;
          const e = f.enemies().filter(e => !e.dead)[0]; if (e && Math.abs(W.player.x - e.x) > 36) { W.player.x = e.x - 30; W.player.y = e.y; W.player.facing = 1; } }""")
        for _ in range(3):
            page.keyboard.press('j')
            page.wait_for_timeout(250)
        page.keyboard.press('Enter')
        page.wait_for_timeout(100)
        if i % 5 == 4:
            page.keyboard.down('l')
            page.wait_for_timeout(400)
            page.keyboard.up('l')
        s = page.evaluate(SNAP)
        last = s
        if s['stage'] != 1:
            res = 'advanced'
            break
        if s['menu'] or s['notice']:
            res = 'fail:' + json.dumps(s['menu'] or s['notice'], ensure_ascii=False)[:60]
            break
    if res == 'timeout' and last and last['en'] and all(e['hp'] <= 1 and not e['dead'] for e in last['en']):
        res = 'stuck_hp1'
    out = (n, IDS[n - 1], res, json.dumps(last, ensure_ascii=False)[:260] if res != 'advanced' else '', errs[:2])
    b.close()
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--stages', default=','.join(str(i + 1) for i in range(len(IDS))))
    ap.add_argument('--must', default='1,2,3,5,6,7,8,9,10,11,14,17')
    ap.add_argument('--url', default=(GAME / 'index.html').as_uri() + '?autotest=1')
    a = ap.parse_args()
    stages = [int(x) for x in a.stages.split(',') if x]
    must = {int(x) for x in a.must.split(',') if x}
    from playwright.sync_api import sync_playwright
    bad = []
    with sync_playwright() as pw:
        for n in stages:
            row = run_stage(pw, a.url, n)
            print(*row, flush=True)
            if n in must and row[2] != 'advanced':
                bad.append(n)
    print('必须推进的关里没推进的：', bad or '无')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
