"""核对第三部替身图集的逐帧像素、正式入口键盘战斗和双方切入。

2026-12-06 起白金之星、世界等替身换成骨骼烘焙的新图集，这里的“旧”字样是历史命名，
检查本身（图集逐像素一致、行号、切入、无缺图）对新图集同样适用；肖像仅允许清单核准条目。
本轮仅允许明确核准的 19 只接管绘制，白金之星、世界与其余替身继续保护 main 的原图集。"""
import argparse
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from test_body_remaster import ROOT, playtest, tap, walk

sys.path.insert(0, str(ROOT / 'tools/dev'))
from stands_check import APPROVED, IMAGE_ONLY, MODULE_ACTIONS, BODY_REF, SIZE_SCALE, expected_aliases
from p3_stand_remaster_check import DRAW


PIXELS = '''({bodyRef, scales}) => {
  const results = [];
  for (const [id, meta] of Object.entries(G.D.chars)) {
    if (meta.kind !== 'stand') continue;
    const atlas = G.atlas(id), image = G.image(meta.image);
    let count = 0, visible = 0;
    const failures = [];
    for (const [name, anim] of Object.entries(meta.animations)) {
      for (let frame = 0; frame < anim.frames; frame++) for (const flip of [false, true]) {
        // 银色战车脱甲仍走原图集；其余动作逐像素对照各自已登记图集。
        const oldId = window.JOJO_STAND_PREVIEW?.legacy(id, name);
        const source = oldId ? G.D.chars[oldId] : meta;
        const [cw, ch] = meta.cell, [sw, sh] = source.cell, [px, py] = source.pivot;
        const art = window.JOJO_STAND_REMASTER?.aliases[id];
        const ratio = oldId || !art ? 1 : (JOJO_STAND_REMASTER.stands[art].fixedRatio ?? bodyRef * scales[art] / 57);
        // 放大图集要完整落在画布内，不能用被裁掉的两张空图证明像素一致。
        const pad = Math.ceil(Math.max(cw, ch) * Math.max(1, ratio));
        const actual = G.mkCanvas(pad * 3, pad * 3), expected = G.mkCanvas(pad * 3, pad * 3);
        atlas.draw(actual.g, name, frame, pad, pad, { flip });
        expected.g.translate(pad, pad); expected.g.scale((flip ? -1 : 1) * ratio, ratio);
        expected.g.drawImage(G.image(source.image), frame * sw, source.animations[name].row * sh, sw, sh, -px, -py, sw, sh);
        const a = actual.g.getImageData(0, 0, actual.width, actual.height).data;
        const b = expected.g.getImageData(0, 0, expected.width, expected.height).data;
        if (!a.every((v, i) => v === b[i])) failures.push({ name, frame, flip });
        if (a.some((v, i) => i % 4 === 3 && v)) visible++;
        count++;
      }
    }
    results.push({ id, count, visible, failures });
  }
  return results;
}'''

ARMOR = '''() => {
  const atlas = G.atlas('rubbersoul'), meta = G.D.chars.rubbersoul, results = [];
  const image = G.image(meta.image), [cw, ch] = meta.cell, [px, py] = meta.pivot;
  for (const name of Object.keys(meta.amap)) for (const skin of [null, 'armor']) {
    const resolved = atlas.resolve(name, skin);
    if (!/^(armor|slime)_/.test(resolved.name)) continue;
    for (let frame = 0; frame < resolved.a.frames; frame++) for (const flip of [false, true]) {
      const actual = G.mkCanvas(cw * 3, ch * 3), expected = G.mkCanvas(cw * 3, ch * 3);
      atlas.draw(actual.g, name, frame, cw, ch, { skin, flip });
      expected.g.translate(cw, ch); expected.g.scale(flip ? -1 : 1, 1);
      expected.g.drawImage(image, frame * cw, resolved.a.row * ch, cw, ch, -px, -py, cw, ch);
      const a = actual.g.getImageData(0, 0, actual.width, actual.height).data;
      const b = expected.g.getImageData(0, 0, expected.width, expected.height).data;
      results.push({ name, skin, frame, flip, ok: a.every((v, i) => v === b[i]) });
    }
  }
  return results;
}'''

HOOK = '''() => {
  window.legacyDraws = [];
  const blit = G.Atlas.prototype._blitSheet;
  G.Atlas.prototype._blitSheet = function (g, image, row, frame, ...args) {
    legacyDraws.push({ id: this.id, key: this.key, row, frame });
    if (legacyDraws.length > 2000) legacyDraws.splice(0, 1000);
    return blit.call(this, g, image, row, frame, ...args);
  };
}'''


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'tools/_playtest/p3-legacy-stands/runtime')
    out = parser.parse_args().out
    out.mkdir(parents=True, exist_ok=True)
    checks, errors, requests = [], [], []

    def check(name, ok, detail):
        checks.append(dict(name=name, ok=bool(ok), detail=detail))
        print(('通过 ' if ok else '失败 ') + name, flush=True)

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
        page.on('request', lambda req: requests.append(req.url))
        try:
            page.goto(playtest.serve_pkg(str(ROOT)) + 'index.html?autotest=1')
            page.wait_for_function('() => G.booted && G.ui.menu?.t > .3')
            page.evaluate(HOOK)
            page.evaluate('G.render()')
            title = page.evaluate('legacyDraws.splice(0)')
            page.screenshot(path=str(out / '01-title.png'))
            check('标题显示旧白金之星和新承太郎',
                  any(x['key'] == 'chars/starplat' and x['row'] == 4 for x in title)
                  and any(x['key'] == 'body-combat/jotaro' for x in title), title)

            frames = page.evaluate(PIXELS, dict(bodyRef=BODY_REF, scales=SIZE_SCALE))
            check('全部替身动作及左右朝向逐像素匹配登记图集，脱甲仍用原帧',
                  len(frames) >= 23 and all(x['count'] and not x['failures'] and x['visible'] for x in frames), frames)
            armor = page.evaluate(ARMOR)
            check('黄色节制皮肤与动作别名逐像素匹配旧图',
                  bool(armor) and all(x['ok'] for x in armor), armor)
            # 直接对照构建包，避免运行时篡改未获准替身后再与自己比较而误通过。
            baseline = json.loads((ROOT / 'data/data_meta.js').read_text(encoding='utf-8').split('=', 1)[1].strip().removesuffix(';'))
            remaster = page.evaluate(DRAW, dict(bodyRef=BODY_REF, scales=SIZE_SCALE, imageOnly=sorted(IMAGE_ONLY),
                                              moduleActions=MODULE_ACTIONS, original=baseline['chars']))
            check('19只按模式保护原动作和模组，倍率只改显示且特效锚点与最近邻取样一致',
                  len(remaster) == 19 and all(not r['missing'] and not r['failures'] and r['drawn'] for r in remaster), remaster)
            original_stands = {cid: meta for cid, meta in baseline['chars'].items() if meta['kind'] == 'stand'}
            guards = page.evaluate('''async ({ approved, aliases, original }) => {
              const ids = Object.keys(G.D.chars).filter(id => G.D.chars[id].kind === 'stand');
              const packsAbsent = ids.every(id => G.D.hudFaces[id]?.qPortrait || !G.D.packs['portrait_' + id]);
              // 死神13不在本轮头像清单内；仍要阻止旧缓存绕过核准入口。
              G.D.packs.portrait_death13 = { file: 'data/img_portrait_death13.js' };
              G.D.img['ui/q_portraits/death13/cutin'] = G.D.img['chars/death13'];
              await G.loadQPortrait('death13');
              const blocked = !G.qPortrait('death13', 'cutin') && !G.D.packsLoaded.portrait_death13;
              delete G.D.packs.portrait_death13;
              delete G.D.img['ui/q_portraits/death13/cutin'];
              return { packsAbsent, blocked, remasterAbsent: !window.JOJO_STARPLAT_REMASTER,
                heads: ['starplat', 'theworld'].every(id => G.D.hudFaces[id]?.qPortrait || G.head(id)[0] === G.image(G.D.chars[id].heads.normal[0])),
                upgradedBodies: JOJO_BODY_PREVIEW.ids.length,
                approvedOnly: Object.keys(JOJO_STAND_REMASTER.stands).length === approved.length &&
                  approved.every(id => JOJO_STAND_REMASTER.stands[id]) &&
                  JSON.stringify(JOJO_STAND_REMASTER.aliases) === JSON.stringify(aliases) &&
                  Object.entries(aliases).every(([id, art]) => G.D.chars[id].image === 'stand-remaster/' + art) &&
                  Object.keys(G.D.img).filter(k => k.startsWith('stand-remaster/')).length === approved.length &&
                  Object.keys(G.D.img).filter(k => k.startsWith('stand-remaster/')).every(k =>
                    approved.includes(k.slice('stand-remaster/'.length)) &&
                    JOJO_STAND_REMASTER.stands[k.slice('stand-remaster/'.length)].image === G.D.img[k]),
                protectedAtlases: Object.entries(original).every(([id, meta]) => aliases[id] ||
                  JSON.stringify(G.D.chars[id]) === JSON.stringify(meta)),
                protectedHeads: Object.entries(original).every(([id, meta]) =>
                  JSON.stringify(G.D.chars[id].heads) === JSON.stringify(meta.heads)),
                newStandKeys: Object.keys(G.D.img).filter(k => k.startsWith('stand-remaster/') ||
                  ids.some(id => k.startsWith('ui/q_portraits/' + id + '/'))) };
            }''', dict(approved=APPROVED, aliases=expected_aliases(), original=original_stands))
            check('仅核准19只接管，白金之星、世界、其余图集与全部旧头像保留',
                  all(guards[k] for k in ('packsAbsent', 'blocked', 'remasterAbsent', 'heads',
                                         'approvedOnly', 'protectedAtlases', 'protectedHeads'))
                  and all(k.startswith(('stand-remaster/', 'ui/q_portraits/')) for k in guards['newStandKeys'])
                  and guards['upgradedBodies'] > 0, guards)

            for key in ('ArrowRight', 'ArrowRight', 'Enter'):
                tap(page, key)
                page.wait_for_timeout(90)
            page.wait_for_function("() => document.body.classList.contains('practice-selection')")
            tap(page, 'Enter')
            page.wait_for_function("() => G.world.fight?.spec.practice === 'jotaro' && !G.ui.blocking()")
            walk(page, 'ArrowRight', 'Math.abs(G.world.player.x-G.world.fight.boss.x)<=18')
            page.evaluate('legacyDraws.length = 0')
            page.keyboard.down('j')
            page.wait_for_function("() => legacyDraws.some(x => x.key === 'chars/starplat' && x.row === 1)")
            page.screenshot(path=str(out / '02-keyboard-attack.png'))
            page.keyboard.up('j')
            attack = page.evaluate('legacyDraws.splice(0)')
            check('真实键盘攻击使用旧替身并保留新本体',
                  any(x['key'] == 'chars/starplat' and x['row'] == 1 for x in attack)
                  and any(x['key'].startswith('body-combat/jotaro') for x in attack), attack)
            page.wait_for_timeout(800)
            tap(page, 'u')
            page.wait_for_function('() => !!G.uifx.cut')
            page.wait_for_function('() => G.uifx.cut?.t >= .25')
            page.screenshot(path=str(out / '03-player-cutin.png'))
            cutin = page.evaluate('''() => ({ stand: G.uifx.cut.A.key,
              body: G.uifx.cut.hd.imgs[0] === G.qPortrait('jotaro', 'cutin') })''')
            check('玩家大招切入显示旧白金之星和新人物头像', cutin == {'stand': 'chars/starplat', 'body': True}, cutin)
            page.evaluate('legacyDraws.length = 0')
            page.wait_for_function("() => G.world.cine?.by === 'special-run' && !G.uifx.cut && legacyDraws.some(x => x.key === 'chars/starplat' && x.row === 2)")
            page.screenshot(path=str(out / '04-keyboard-special.png'))
            check('真实键盘大招连打使用旧图', True, page.evaluate('legacyDraws.splice(0)'))
            page.wait_for_function('() => !G.world.cine && !G.uifx.cut', timeout=15000)

            # 敌方切入是独立 UI 场景，复用正式终章调用参数，不改战斗伤害或剧情状态。
            # 核准头像可能尚未加载；先取得实际入口要用的图片，再安装绘制观测钩子。
            page.evaluate('''async () => {
              if (G.D.hudFaces.theworld?.qPortrait) await G.loadQPortrait('theworld');
            }''')
            page.wait_for_function("() => !G.D.hudFaces.theworld?.qPortrait || G.ready(G.qPortrait('theworld','dialogue0'))")
            page.evaluate('''() => {
              window.practiceDrawUI = G.scene.drawUI;
              G.scene.drawUI = g => G.ui.draw(g);
              window.oldEnemyHeadSeen = false;
              const expected = G.head('theworld')[0], original = CanvasRenderingContext2D.prototype.drawImage;
              CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
                if (image === expected) window.oldEnemyHeadSeen = true;
                return original.call(this, image, ...args);
              };
              window.restoreHeadDraw = () => { CanvasRenderingContext2D.prototype.drawImage = original; };
            }''')
            page.evaluate("void G.uifx.enemyCutin({cid:'dio',portrait:'dio',stand:'theworld',title:'dio_ts',dur:2}).catch(G.cancelIgnore)")
            page.wait_for_function('() => !!G.uifx.ecut')
            page.wait_for_timeout(150)
            enemy = page.evaluate('''() => ({ oldStand: G.uifx.ecut.standHd.imgs[0] === G.head('theworld')[0],
              newBody: G.uifx.ecut.hd.imgs[0] === G.qPortrait('dio', 'cutin'), drawn: oldEnemyHeadSeen })''')
            page.screenshot(path=str(out / '05-enemy-cutin.png'))
            check('敌方切入显示已登记世界头像和新DIO头像', all(enemy.values()), enemy)
            page.wait_for_function('() => !G.uifx.ecut')
            page.evaluate("G.uifx.standCard('starplat_world', {y:6})")
            page.wait_for_timeout(250)
            page.screenshot(path=str(out / '06-starplat-world-card.png'))
            check('白金之星世界卡片沿用旧资源', page.evaluate("G.uifx.cards.some(c => c.m?.image === G.D.ui.standcards.starplat_world.image)"),
                  page.evaluate('G.D.ui.standcards.starplat_world.image'))
            page.evaluate('() => { restoreHeadDraw(); G.scene.drawUI = practiceDrawUI; }')
            # 在独立测试存档中开放觉醒训练；释放大招仍使用真实键盘。
            page.evaluate("() => { G.progress.finish(); void G.startPractice('jotaro_sptw'); }")
            page.wait_for_function("() => G.world.fight?.spec.practice === 'jotaro_sptw' && !G.ui.blocking()")
            page.evaluate('legacyDraws.length = 0')
            tap(page, 'u')
            page.wait_for_function("() => G.time.phase === 'stopped' && legacyDraws.some(x => x.key === 'chars/starplat')")
            page.screenshot(path=str(out / '08-starplat-world-special.png'))
            check('白金之星世界时停使用旧替身图', True, page.evaluate('legacyDraws.splice(0)'))
            page.wait_for_function('() => !G.time.active', timeout=10000)
            page.wait_for_function("() => JOJO_BODY_PREVIEW.ready('rubbersoul')")
            # 用正式 Actor 绘制两种形态，核对特殊替身皮肤不会连带回退裸本体。
            forms = page.evaluate('''() => {
              const canvas = G.mkCanvas(320, 180);
              canvas.g.fillStyle = '#18132b'; canvas.g.fillRect(0, 0, 320, 180);
              const body = new G.Actor('rubbersoul', 100, 150, { scale: 2, shadow: false });
              const stand = new G.Actor('rubbersoul', 220, 150, { scale: 2, skin: 'armor', shadow: false });
              legacyDraws.length = 0;
              body.draw(canvas.g, 0, 0); stand.draw(canvas.g, 0, 0);
              const draws = legacyDraws.splice(0);
              const screen = document.createElement('canvas');
              screen.width = 1280; screen.height = 720;
              screen.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999';
              const ctx = screen.getContext('2d'); ctx.imageSmoothingEnabled = false;
              ctx.drawImage(canvas, 0, 0, 1280, 720);
              document.body.appendChild(screen);
              return draws;
            }''')
            page.screenshot(path=str(out / '07-yellow-temperance-and-body.png'))
            check('黄色节制用旧铠甲而拉巴索本体保留新图',
                  any(x['key'] == 'chars/rubbersoul' and x['row'] == 7 for x in forms)
                  and any(x['key'] == 'body-remaster/rubbersoul' for x in forms), forms)
            check('运行无缺图或异常', not errors and page.evaluate('G.dbg.missingImg.size === 0'), errors)
            new_requests = [url for url in requests if 'starplat-remaster' in url]
            check('正式入口未请求未核准的替身战斗数据包', not new_requests, new_requests)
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
