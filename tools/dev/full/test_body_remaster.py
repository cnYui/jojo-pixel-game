"""复测踢沙取帧与伊奇咬击脚点，避免换本体后退回指令或走路姿势。"""
import argparse
import base64
import io
import json
from pathlib import Path
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools'))
import playtest


def tap(page, key):
    page.keyboard.down(key)
    page.wait_for_timeout(35)
    page.keyboard.up(key)


def walk(page, key, condition):
    page.keyboard.down(key)
    try:
        page.wait_for_function('() => (' + condition + ')', timeout=6000, polling=16)
    finally:
        page.keyboard.up(key)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'tools/_playtest/wrapup1205/body-regression')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    checks, errors = [], []

    def check(name, ok, detail):
        checks.append(dict(name=name, ok=bool(ok), detail=detail))
        print(('通过 ' if ok else '失败 ') + name, flush=True)

    data = json.loads((ROOT / 'data/body-combat-poses.js').read_text(encoding='utf-8').split('=', 1)[1].strip().removesuffix(';'))
    atlas = Image.open(io.BytesIO(base64.b64decode(data['images']['iggy'].split(',', 1)[1]))).convert('RGBA')
    cells = [atlas.crop((n % 8 * 80, n // 8 * 64, n % 8 * 80 + 80, n // 8 * 64 + 64)) for n in data['poses']['punch']]
    feet = [cell.crop((0, 52, 80, 64)).tobytes() for cell in cells]
    check('伊奇咬击四帧的四爪保持同一脚点', len(set(feet)) == 1, [cell.getbbox() for cell in cells])
    check('伊奇咬击有独立的伸头和咬合帧', len({cell.tobytes() for cell in cells}) >= 3, data['poses']['punch'])

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda error: errors.append(str(error)))
        url = playtest.serve_pkg(str(ROOT)) + 'index.html?autotest=1'
        for cid, index, key, pose in [('polnareff', 1, 'i', 'kick'), ('iggy', 5, 'j', 'punch')]:
            page.goto(url)
            page.wait_for_function('() => G.booted && G.ui.menu?.horizontal && G.ui.menu.t>.3')
            for button in ('ArrowRight', 'ArrowRight', 'Enter'):
                tap(page, button)
                page.wait_for_timeout(90)
            page.wait_for_function("() => document.body.classList.contains('practice-selection')")
            for _ in range(index):
                tap(page, 'ArrowRight')
            tap(page, 'Enter')
            page.wait_for_function(f"() => G.world.fight?.spec.practice==='{cid}' && !G.ui.blocking()")
            page.wait_for_function('(id)=>JOJO_BODY_PREVIEW.ready(id)', arg=cid)
            for side in ('right', 'left'):
                if side == 'left':
                    page.evaluate('window.previousBodyFight=G.world.fight')
                    tap(page, 'r')
                    page.wait_for_function('() => G.world.fight && G.world.fight!==window.previousBodyFight && !G.ui.blocking()')
                    walk(page, 'ArrowDown', 'G.world.player.y>=173')
                    walk(page, 'ArrowRight', 'G.world.player.x>G.world.fight.boss.x+24')
                    walk(page, 'ArrowUp', 'G.world.player.y<=156.5')
                walk(page, 'ArrowLeft' if side == 'left' else 'ArrowRight',
                     'Math.abs(G.world.player.x-G.world.fight.boss.x)<=18')
                page.keyboard.down(key)
                page.wait_for_function('(id)=>G.world.player.atk && JOJO_BODY_PREVIEW.calls()[id]', arg=cid + ':' + pose, polling=16)
                observed = page.evaluate('(id)=>({call:JOJO_BODY_PREVIEW.calls()[id],move:G.world.player.atkId,facing:G.world.player.facing})', cid + ':' + pose)
                page.screenshot(path=str(args.out / (cid + '-' + side + '.png')))
                page.keyboard.up(key)
                check(cid + ' ' + side + ' 出招取帧和镜像',
                      observed['call']['index'] in data['poses'][pose]
                      and observed['call']['flip'] == (side == 'left')
                      and observed['facing'] == (-1 if side == 'left' else 1), observed)
                page.wait_for_timeout(550)
                state = page.evaluate('({hits:G.world.fight.data.hits,damage:G.world.fight.data.damage})')
                check(cid + ' ' + side + ' 命中语义',
                      state['hits'] == (1 if cid == 'iggy' else 0)
                      and state['damage'] == (8 if cid == 'iggy' else 0), state)
        browser.close()
    check('浏览器运行无异常', not errors, errors)
    report = dict(ok=all(c['ok'] for c in checks), checks=checks, errors=errors)
    (args.out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
