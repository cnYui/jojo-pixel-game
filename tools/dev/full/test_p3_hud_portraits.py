"""用真实键盘逐一选择训练角色，核对通用队长 HUD 的常态和低血头像。"""
import argparse
import base64
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

from test_body_remaster import ROOT, playtest, tap


HEROES = ('jotaro', 'polnareff', 'joseph', 'kakyoin', 'avdol', 'iggy')
# 训练场有自己的 HUD，因此借它选出角色，在独立画布调用剧情 HUD；不写回角色或画面。
OBSERVE = '''() => {
  const actor = G.world.player;
  const expected = G.qPortrait(actor.cid, 'dialogue0');
  const draw = low => {
    const canvas = G.mkCanvas(275, 64), ctx = canvas.g;
    const original = ctx.drawImage;
    let approved = false;
    ctx.drawImage = function (image, ...args) {
      if (image === expected && args.length === 8 && args[6] === 32 && args[7] === 32) approved = true;
      return original.call(this, image, ...args);
    };
    const copy = Object.assign(Object.create(Object.getPrototypeOf(actor)), actor,
                               { hp: (low ? .1 : 1) * actor.maxHp });
    G.hud.drawLeader(ctx, copy, 0);
    return { approved, png: canvas.toDataURL('image/png').split(',')[1] };
  };
  return { normal: draw(false), low: draw(true) };
}'''


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'tools/_playtest/p3-hud-portraits')
    out = parser.parse_args().out
    out.mkdir(parents=True, exist_ok=True)
    results, errors = {}, []

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
        url = playtest.serve_pkg(str(ROOT)) + 'index.html?autotest=1'
        for index, cid in enumerate(HEROES):
            page.goto(url)
            page.wait_for_function('() => G.booted && G.ui.menu?.horizontal && G.ui.menu.t > .3')
            ready = page.evaluate('() => Object.fromEntries(Object.keys(G.D.heroes).map(id => '
                                  '[id, G.ready(G.qPortrait(id, "dialogue0"))]))')
            for key in ('ArrowRight', 'ArrowRight', 'Enter'):
                tap(page, key)
                page.wait_for_timeout(90)
            page.wait_for_function("() => document.body.classList.contains('practice-selection')")
            for _ in range(index):
                tap(page, 'ArrowRight')
            tap(page, 'Enter')
            page.wait_for_function('(id) => G.world.fight?.spec.practice === id && !G.ui.blocking()',
                                   arg=cid, timeout=8000)
            observed = page.evaluate(OBSERVE)
            screenshot = out / f'{cid}.png'
            page.screenshot(path=str(screenshot))
            for mode, result in observed.items():
                evidence = out / f'{cid}-hud-{mode}.png'
                evidence.write_bytes(base64.b64decode(result.pop('png')))
                result['evidence'] = evidence.name
            passed = all(ready.get(id) for id in HEROES) and all(item['approved'] for item in observed.values())
            results[cid] = dict(ok=passed, ready=ready, observed=observed, screenshot=screenshot.name)
            status = '通过' if passed else '失败'
            print(f'{cid}: {status}', flush=True)
        browser.close()

    ok = all(result['ok'] for result in results.values()) and not errors
    (out / 'report.json').write_text(json.dumps(dict(ok=ok, results=results, errors=errors),
                                                ensure_ascii=False, indent=2), encoding='utf-8')
    return 0 if ok else 1


if __name__ == '__main__':
    raise SystemExit(main())
