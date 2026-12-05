"""在第三至第五部的实际页面验证编队、单人上场、换人和全队败北。"""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
PARTS = {
    3: ('index.html', 'G.TRIAL', 'squadPage()', ['jotaro', 'polnareff', 'joseph'],
        [(303, 104), (510, 104), (115, 215)], (320, 306)),
    4: ('第四部/游戏/index.html', 'G.P4.modes', 'select(true)', ['josuke', 'okuyasu', 'koichi'],
        [(250, 105), (400, 105), (550, 105)], (535, 317)),
    5: ('第五部/游戏/index.html', 'G.P5.trial', 'select()', ['giorno', 'bucciarati', 'abbacchio'],
        [(250, 105), (400, 105), (550, 105)], (535, 317)),
}
BATTLE = 'G.world.combat && !G.world.cine && G.world.fight?.boss'
STATE = """() => {
    const {player, stage} = G.world;
    return { actor: player.cid, hp: player.hp, energy: player.energy,
        roster: G.party.members.map(a => a.cid),
        staged: G.party.members.filter(a => stage.actors.includes(a) && !a.remove).map(a => a.cid),
        allies: G.world.allies().length };
}"""


def run(browser, part, out):
    game, mode, selector, squad, cards, start = PARTS[part]
    context = browser.new_context(viewport={'width': 960, 'height': 540}, has_touch=True, is_mobile=True)
    try:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto((ROOT / game).as_uri() + '?autotest=1&touch=1')
        page.wait_for_function('() => G.booted && G.ui.menu', timeout=60000)
        page.evaluate("""part => {
            if (part === 3) {
                G.store.set('progress',{v:1,max:12,last:12,clear:true,done:[12]});
                G.store.reload();
            } else G.progress.finish();
            G.ads = {supported: async () => false};
        }""", part)

        def tap(x, y):
            box = page.evaluate('() => G.screen.getBoundingClientRect().toJSON()')
            page.touchscreen.tap(box['x'] + x * box['width'] / 640, box['y'] + y * box['height'] / 360)
            page.wait_for_timeout(130)

        page.evaluate(f'() => {{ {mode}.{selector}.then(squad => {{ window.selected = squad; }}); }}')
        page.wait_for_timeout(350)
        tap(95, 105)   # 取消预选主角
        for x, y in cards[1:]:
            tap(x, y)
        tap(*start)
        selected = page.evaluate('() => window.selected')
        assert selected and len(selected) == 3 and squad[0] not in selected and selected[:2] == squad[1:], selected

        page.evaluate('squad => { G.playTrial(squad); }', squad)
        page.wait_for_function(f'() => {BATTLE}', timeout=60000)
        page.evaluate("""() => {
            const W = G.world;
            W.fight.boss.brain = () => true;
            Object.assign(W.player, {hp: 71, energy: 67, dodgeCd: 30, iframe: 9});
        }""")
        initial = page.evaluate(STATE)
        assert initial['roster'] == squad and initial['staged'] == squad[:1] and initial['allies'] == 0, initial
        page.keyboard.press('q')
        page.wait_for_function("cid => G.world.player.cid === cid", arg=squad[1])
        page.evaluate("cid => G.combat.gainEnergy(G.party.get(cid), 25, '换人前的飞行道具')", squad[0])
        page.wait_for_timeout(1120)
        page.locator('#tc-swap').tap()
        page.wait_for_function("cid => G.world.player.cid === cid", arg=squad[2])
        page.wait_for_timeout(1120)
        page.keyboard.press('q')
        page.wait_for_function("cid => G.world.player.cid === cid", arg=squad[0])
        restored = page.evaluate(STATE)
        assert restored['hp'] == 71 and restored['energy'] == 67 and restored['staged'] == squad[:1], restored
        assert page.evaluate('() => G.world.player.dodgeCd >= 29.8'), '候补的个人计时在场外暂停'
        page.screenshot(path=str(out / f'p{part}-rotation.png'))

        for index in (1, 2):
            page.evaluate('() => { G.world.player.hp = 0; }')
            page.wait_for_function(f'cid => {BATTLE} && G.world.player.cid === cid', arg=squad[index])
            status = page.evaluate(STATE)
            assert status['roster'] == squad[index:] and status['staged'] == [squad[index]], status
        page.evaluate('() => { G.world.player.hp = 0; }')
        page.wait_for_function(f'() => {mode}.run?.alive.length === 0 && !G.world.combat')
        assert not errors, errors
        print(f'第{part}部：触屏任意编队、单人上场、键盘与触屏换人、状态回读、逐人倒下通过。', flush=True)
    finally:
        context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'tools/_playtest/trial_rotation')
    parser.add_argument('--part', type=int, choices=[3,4,5], action='append')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            for part in args.part or PARTS:
                run(browser, part, args.out)
        finally:
            browser.close()
