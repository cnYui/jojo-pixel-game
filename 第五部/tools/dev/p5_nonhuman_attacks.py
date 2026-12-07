"""从黄金之风的续玩入口核对非人形替身确实进入 Canvas 绘制。"""
from pathlib import Path
import sys
from urllib.parse import quote

from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools'))
import playtest

WATCH = """() => {
  const layers = window.standAttackFrames = new Set();
  const original = G.Atlas.prototype.draw;
  G.Atlas.prototype.draw = function (g, action, frame, x, y, options) {
    if (this.ready()) {
      const fight = G.world.fight;
      if (this.id === 'clash' && action === 'attack' && fight?.id === 'b_p5_ch7_2') {
        const active = G.world.hazards.find(h => h.owner === fight.boss && h.p5Clash && h.phase === 'active');
        if (active) layers.add('clash:' + active.p5Clash.move);
      }
      if (this.id === 'blacksabbath' && action === 'punch' &&
          fight?.data.shadow?.hazard.phase === 'active') layers.add('shadow:attack');
      if (this.id === 'talkinghead' && action === 'attack') layers.add('head:approach');
      if (this.id === 'talkinghead' && action === 'pose' &&
          fight?.player.controlReverseUntil > G.clk.world) layers.add('head:attached');
      if (this.id === 'notoriousbig' && action === 'cast' && options.scale > 1.03) layers.add('big:lunge');
    }
    return original.apply(this, arguments);
  };
  const fx = G.P5.nonhumanAttacks;
  for (const name of ['drawFishingLine', 'drawAging', 'drawMetallica', 'drawBabyCube', 'drawBabyAttack']) {
    const draw = fx[name];
    fx[name] = function (target, c, info) {
      draw.call(this, target, c, info);
      if (name === 'drawFishingLine' && info.hazard?.phase === 'active') layers.add('line:active');
      if (name === 'drawAging' && c.data.age > 5) layers.add('mist:aging');
      if (name === 'drawMetallica' && c.data.grab && c.data.bladeVisual && G.ui.qte?.t > .25) layers.add('blade:assembled');
      if (name === 'drawBabyCube' && info?.until - c.t < 5.4) layers.add('cube:formed');
      if (name === 'drawBabyAttack' && info.phase === 'active') layers.add('cube:' + info.p5BabyFace);
    };
  }
}"""


def run_scene(page, url, scene, expected):
    page.clock.install()
    page.goto(url)
    page.wait_for_function('() => G.booted && G.ui.menu?.t > .2')
    page.evaluate("(scene) => G.P5.checkpoint.save(scene.split('_')[0], scene)", scene)
    page.reload()
    page.wait_for_function("() => G.booted && G.ui.menu?.t > .2 && G.ui.menu.options[G.ui.menu.idx] === '继续游戏'")
    page.evaluate(WATCH)
    page.keyboard.press('Enter')
    for _ in range(100):
        active = page.evaluate("""scene => G.world.stage?.id === scene && (
          scene === 'ch7_5' ? !!G.world.stage.find('campaign_apparition') :
          G.world.combat && !!G.world.fight?.boss && !G.world.cine)""", scene)
        if active:
            break
        if page.evaluate('() => !!(G.ui.dlg || G.ui.narr || G.ui.noticeBox)'):
            page.keyboard.press('Enter')
        page.clock.run_for(240)
    else:
        raise AssertionError(f'{scene} 未进入目标场景')

    page.clock.pause_at(page.evaluate('Date.now() + 65'))
    if scene == 'ch2_2':
        # 用原章节构造第二阶段的影子袭击，冻结其他出招以便逐帧取样。
        page.evaluate("""() => {
          const c = G.world.fight;
          c.boss.phaseI = 1;
          c.boss.brain = () => true;
          c.data.nextMechanism = c.t + .1;
        }""")
    if scene == 'ch7_2':
        # 隔离三招的危险区，避免同时两招时一只鲨鱼被要求取两套姿势。
        page.evaluate("""() => {
          const c = G.world.fight;
          c.boss.brain = () => true;
          c.data.next = Infinity;
          G.world.hazards.length = 0;
        }""")
    if scene == 'ch7_3':
        # 保留反话计时，避免无关的普通子弹影响静止取帧。
        page.evaluate('() => { G.world.fight.boss.brain = () => true; }')
    seen = set()
    for index in range(420):
        if scene == 'ch7_2' and index in (82, 158, 237):
            move = {82: 'jab', 158: 'blink', 237: 'dash'}[index]
            assert page.evaluate('(move) => G.P5.boss.cast(G.world.fight, move)', move), move
        page.clock.run_for(35)
        seen = set(page.evaluate('() => [...standAttackFrames]'))
        if expected <= seen:
            break
    assert expected <= seen, (scene, expected, seen)
    print(scene, ', '.join(sorted(seen)), flush=True)


def main():
    cases = {
        'ch2_2': {'shadow:attack'}, 'ch5_2': {'mist:aging'}, 'ch5_3': {'line:active'},
        'ch6_2': {'cube:formed', 'cube:zones', 'cube:blink', 'cube:jab'},
        'ch7_2': {'clash:jab', 'clash:blink', 'clash:dash'},
        'ch7_3': {'head:approach', 'head:attached'}, 'ch7_5': {'big:lunge'},
        'ch8_2': {'blade:assembled'},
    }
    url = playtest.serve_pkg(str(ROOT)) + quote('第五部/游戏/') + 'index.html?autotest=1'
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for scene, expected in cases.items():
            page = browser.new_page(viewport={'width': 1280, 'height': 720})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            run_scene(page, url, scene, expected)
            assert not errors, (scene, errors)
            page.close()
        browser.close()


if __name__ == '__main__':
    main()
