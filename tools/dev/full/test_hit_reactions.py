
"""使用三部训练场的生产碰撞与 Actor.draw 入口，覆盖普通受击、重击倒地和挑空落地。"""
from pathlib import Path
import sys
from urllib.parse import quote

from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools'))
import playtest

GAMES = [
    ('', 'jotaro'),
    ('第四部/游戏/', 'josuke'),
    ('第五部/游戏/', 'giorno'),
]
WATCH = """() => {
  let rig;
  const observations = window.reactionDraws = [];
  Object.defineProperty(window, 'JOJO_HIT_REACTIONS', {
    set(original) {
      rig = { ...original, drawCombatActor(context, actor, ...args) {
        const drawn = original.drawCombatActor(context, actor, ...args);
        if (drawn && actor === G.world.player) {
          observations.push([actor.anim, actor.state, actor.facing, actor.z]);
        }
        return drawn;
      }};
    },
    get: () => rig,
  });
}"""
HIT = """({push, side, launch}) => {
  const { player, fight: { boss } } = G.world;
  boss.x = player.x + 92 * side;
  return G.combat.hit(boss, player, {
    dmg: 6, stun: .24, guard: 'none', push, launch: launch ? {t:.32,z:13} : undefined,
  }).dmg;
}"""


def main():
    assert (ROOT / 'engine/shared/hit-reactions.js').is_file()
    for path, _ in GAMES:
        html = (ROOT / path / 'index.html').read_text('utf-8')
        assert 'engine/shared/hit-reactions.js' in html, path
    url = playtest.serve_pkg(str(ROOT))
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for path, actor in GAMES:
            page = browser.new_page(viewport={'width': 1280, 'height': 720})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.add_init_script('(' + WATCH + ')()')
            page.clock.install()
            for push, side, launch in ((3, 1, False), (26, -1, False), (12, 1, True)):
                page.goto(url + quote(path) + 'index.html?autotest=1')
                page.wait_for_function("() => G.booted && typeof G.startPractice === 'function'")
                page.evaluate("(actor) => { void G.startPractice(actor); }", actor)
                page.wait_for_function("() => G.world.fight?.boss && G.world.player && !G.ui.blocking()")
                page.clock.run_for(550)
                assert page.evaluate(HIT, dict(push=push, side=side, launch=launch)) > 0, actor
                page.clock.run_for(1120)
                samples = page.evaluate("() => reactionDraws")
                states = {s[1] for s in samples}
                assert not errors, (actor, errors)
                assert ('down' in states) == (push >= 24 or launch), (actor, states)
                assert ('launched' if launch else 'hurt') in states, (actor, states)
                assert all(s[2] == side for s in samples), (actor, samples)
                if launch:
                    assert any(s[3] > 8 for s in samples), (actor, samples)
                assert page.evaluate("() => G.world.player.state") == 'idle', actor
                print(actor, push, launch, sorted(states), flush=True)
            page.close()
        browser.close()


if __name__ == '__main__':
    main()
