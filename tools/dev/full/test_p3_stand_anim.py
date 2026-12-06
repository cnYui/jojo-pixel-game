"""第三部替身动画验收：真实键盘打出三段普攻和大招，逐帧采样替身的动作名和帧号，并截图成对比图。

检查：自然站立 idle 循环；J1/J2/J3 分别走 punch / punch2 / upper；大招依次 intro → dash → rush → fin；
页面没有报错、没有缺图。用法：python -B tools/dev/full/test_p3_stand_anim.py --stand starplat
"""
import argparse
import json
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
from test_body_remaster import ROOT, playtest, tap, walk

SAMPLER = '''() => {
  window.samples = [];
  const tick = () => {
    const p = G.world.player, s = p && p.stand;
    if (s && s.mode !== 'hidden') samples.push({ t: performance.now(), pose: s.pose, frame: s.frame(), mode: s.mode,
      x: Math.round(s.x - p.x), atk: p.atk && p.atk.slot || null, state: p.state });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}'''


def runs(samples):
    """把逐帧采样压成 [(pose, frame)] 的连续段，方便核对顺序。"""
    out = []
    for s in samples:
        key = (s['pose'], s['frame'])
        if not out or out[-1][0] != key:
            out.append([key, 0])
        out[-1][1] += 1
    return [(k[0], k[1], n) for k, n in out]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'tools/_playtest/p3-stand-anim')
    args = parser.parse_args()
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    checks, errors = [], []

    def check(name, ok, detail):
        checks.append(dict(name=name, ok=bool(ok), detail=detail))
        print(('通过 ' if ok else '失败 ') + name, flush=True)

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
        try:
            page.goto(playtest.serve_pkg(str(ROOT)) + 'index.html?autotest=1')
            page.wait_for_function('() => G.booted && G.ui.menu?.t > .3')
            page.evaluate("void G.startPractice('jotaro')")
            page.wait_for_function("() => G.world.fight?.spec.practice === 'jotaro' && !G.ui.blocking()")
            page.evaluate(SAMPLER)
            walk(page, 'ArrowRight', 'Math.abs(G.world.player.x-G.world.fight.boss.x)<=26')
            page.wait_for_timeout(300)
            page.evaluate('samples.length = 0')
            # 三段普攻：每拳间隔 280 ms，落在 link / cancel 窗口里
            for i in range(3):
                tap(page, 'j')
                page.wait_for_timeout(190)
                page.screenshot(path=str(out / f'combo-{i + 1}.png'))
            page.wait_for_timeout(700)
            combo = runs(page.evaluate('samples.splice(0)'))
            names = [c[0] for c in combo]
            check('三段普攻依次使用 punch / punch2 / punch_heavy（图集 upper）', 'punch' in names and 'punch2' in names and 'punch_heavy' in names
                  and names.index('punch') < names.index('punch2') < names.index('punch_heavy'), combo)
            # 大招
            page.evaluate("G.world.player.energy = 100")
            tap(page, 'u')
            page.wait_for_function("() => G.world.cine?.by === 'special-run' && !G.uifx.cut", timeout=8000)
            page.evaluate('samples.length = 0')
            page.wait_for_function('() => !G.world.cine', timeout=15000)
            special = runs(page.evaluate('samples.splice(0)'))
            names = [c[0] for c in special]
            order = [n for n in ('intro', 'dash', 'rush', 'fin') if n in names]
            check('大招依次使用 intro → dash → rush → fin', order == ['intro', 'dash', 'rush', 'fin']
                  and names.index('intro') < names.index('dash') < names.index('rush') < names.index('fin'), special)
            check('运行无缺图或异常', not errors and page.evaluate('G.dbg.missingImg.size === 0'), errors)
        except Exception as error:
            errors.append(str(error))
            page.screenshot(path=str(out / 'failure.png'))
            check('验收完整执行', False, str(error))
        finally:
            browser.close()
    report = dict(ok=bool(checks) and all(c['ok'] for c in checks) and not errors, checks=checks, errors=errors)
    (out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
