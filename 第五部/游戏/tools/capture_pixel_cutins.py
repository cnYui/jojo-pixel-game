"""用正式 Chromium 页面触发生产切入与 VS，按世界像素 1× 保存证据。"""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

from build_pixel_cutins import GAME


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    errors, report = [], {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, args=['--allow-file-access-from-files'])
        page = browser.new_page(viewport={'width':320,'height':180}, device_scale_factor=1)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type in ('warning','error') else None)
        page.goto((GAME / 'index.html').as_uri() + '?touch=0')
        page.wait_for_function('window.G?.booted')
        report['actors'] = page.evaluate("""() => {
          const ids=Object.keys(G.D.pixelCutins).filter(id=>G.D.chars[id]);
          const hero=G.P5.heroRows.map(row=>row[0]).find(id=>ids.includes(id))||ids[0];
          const rivals=Object.values(G.P5_EPISODES).flatMap(ep=>ep.scenes).map(s=>s.fight?.enemy);
          const enemy=rivals.filter(id=>ids.includes(id)&&id!==hero).at(-1)||ids.find(id=>id!==hero)||hero;
          if(!hero)throw Error('尚无可截图的清单角色');
          window.__cutinActors={hero,enemy};G.dbg.hold=true;
          G.startPractice(hero);return {hero,enemy,mirrorFixture:enemy===hero};
        }""")
        page.wait_for_function('G.world.fight && G.world.player?.energy===100')
        # 训练开场的 U 提示自然退场后再按键，避免把初次进场提示误认成切入内容。
        page.evaluate('G.dbg.tick(90)')
        # 我方从真实 U 输入进入 combat.special，而非手工拼图。
        page.keyboard.press('u')
        page.evaluate('G.dbg.tick(1)')
        page.wait_for_function('!!G.uifx.cut?.pixel')
        page.evaluate('G.world.fight.spec.practice=null;G.hud.on=false;G.hud.stripA=0;G.ui.hints=[];G.uifx.cut.t=.3;G.fadeA=0;G.flashA=0;G.render()')
        page.locator('#screen').screenshot(path=str(args.out / 'cutin-hero.png'))
        page.evaluate("""() => {
          G.uifx.update(2);const cid=__cutinActors.enemy;
          G.uifx.cutin({enemy:true,cid,portrait:cid,stand:G.D.heroes[cid]?.stand,
            skillText:G.P5.roster[cid]?.[3]}).catch(G.cancelIgnore);
        }""")
        page.wait_for_function('!!G.uifx.ecut?.pixel')
        page.evaluate('G.uifx.ecut.t=.3;G.flashA=0;G.render()')
        page.locator('#screen').screenshot(path=str(args.out / 'cutin-enemy.png'))
        page.evaluate("""() => {
          G.uifx.update(2);const {hero,enemy}=__cutinActors;
          G.uifx.vs({hero,enemy:{cid:enemy,name:G.D.heroes[enemy]?.cn||G.D.chars[enemy].name}}).catch(G.cancelIgnore);
        }""")
        page.wait_for_function('!!G.uifx.vsCur?.heroPixel && !!G.uifx.vsCur?.enemyPixel')
        page.evaluate('G.uifx.update(G.uifx.vsCur.pre+.3);G.flashA=0;G.render()')
        page.locator('#screen').screenshot(path=str(args.out / 'vs.png'))
        page.evaluate("G.store.set('p5-stand-arrow',true);void G.startPractice('requiem')")
        page.wait_for_function("G.world.fight && G.world.player?.standId==='requiem' && G.world.player.energy===100")
        page.evaluate('G.dbg.tick(90)')
        page.keyboard.press('u')
        page.evaluate('G.dbg.tick(1)')
        page.wait_for_function('!!G.uifx.cut?.pixel')
        report['requiem'] = page.evaluate("""() => {
          G.world.fight.spec.practice=null;G.hud.on=false;G.ui.hints=[];
          G.uifx.cut.t=.3;G.flashA=0;G.render();
          return {cid:G.world.player.cid,stand:G.world.player.standId,image:G.uifx.cut.pixel.cid};
        }""")
        page.locator('#screen').screenshot(path=str(args.out / 'cutin-requiem.png'))
        report['state'] = page.evaluate("""() => ({
          missing:[...G.dbg.missingImg],errors:G.dbg.events.filter(e=>/error|unknown/.test(e.type)),
          size:[G.screen.getBoundingClientRect().width,G.screen.getBoundingClientRect().height]
        })""")
        browser.close()
    report['errors']=errors
    (args.out / 'capture.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    assert not errors and not report['state']['missing'] and not report['state']['errors'], report
    print('PASS：生产 U 切入、敌方切入、VS、镇魂曲；四张 320×180、DPR 1 截图')


if __name__ == '__main__':
    main()
