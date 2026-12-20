"""检查第四部清单、无损图集与真实 Chromium 的切入、VS、迟到图片。"""
import argparse
import ast
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import io
import json
from pathlib import Path
import re
import threading

from PIL import Image
from playwright.sync_api import sync_playwright

GAME = Path(__file__).resolve().parents[1]
ASSETS = GAME / 'assets/pixel-cutins'


def packaging_contract(out):
    root = GAME.parents[1]
    # 执行生产 233 打包器的实际收集表达式，避免复制一份白名单产生漏包假阳性。
    tree = ast.parse((root / 'tools/release/build_final_1205.py').read_text('utf-8'))
    function = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'build')
    expression = next(n.value for n in ast.walk(function) if isinstance(n, ast.Assign)
                      and any(isinstance(t, ast.Name) and t.id == 'selected' for t in n.targets))
    files = eval(compile(ast.Expression(expression), '<生产打包器收集表达式>', 'eval'), {'source': GAME})
    for shared in (root / 'engine/shared').glob('*.js'):
        files.setdefault('engine/' + shared.name, shared)
    required = ['engine/pixel-cutins.js', 'data/pixel-cutins.js'] + [p.relative_to(GAME).as_posix() for p in (GAME / 'data').glob('img_pixel_cutin_*.js')]
    assert set(required) <= files.keys()
    html = (GAME / 'index.html').read_text('utf-8')
    cutin_tag = 'src="../../engine/shared/pixel-cutins.js"' if 'src="../../engine/shared/pixel-cutins.js"' in html else 'src="engine/pixel-cutins.js"'
    cards_tag = 'src="../../engine/shared/ui_cards.js"' if 'src="../../engine/shared/ui_cards.js"' in html else 'src="engine/ui_cards.js"'
    assert html.count('src="data/pixel-cutins.js"') == html.count(cutin_tag) == 1
    assert html.index('data/pixel-cutins.js') < html.index(cutin_tag) < html.index(cards_tag)
    # 单文件先内联图集，res.loadPack 会走 packsLoaded 解码路径，不再请求外部 PNG 或 JS。
    names = ['data/pixel-cutins.js', *required[2:], 'engine/core.js', 'engine/res.js', 'engine/pixel-cutins.js']
    scripts = ['window.GAME_DATA={img:{},packs:{},packsLoaded:{},packKeys:{},heroes:{}};']
    scripts += [files[name].read_text('utf-8').replace('</script', '<\\/script') for name in names]
    probe = out / 'single-file-probe.html'
    probe.write_text('<!doctype html><meta charset="utf-8"><div id="rot"><canvas id="screen"></canvas></div>' + ''.join('<script>' + script + '</script>' for script in scripts), 'utf-8')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(probe.as_uri())
        result = page.evaluate("""async () => {
          const ids=Object.keys(G.D.pixelCutins.actors);
          for(const id of ids)for(const usage of ['cutin','vs']) {
            if(!await G.pixelCutins.load(id,usage))return false;
          }
          return ids.length>0;
        }""")
        assert result and not errors, errors
        browser.close()
    return dict(platformCollector=required, singleFile=True)


def asset_contract(manifest):
    actors = json.loads(manifest.read_text('utf-8-sig'))['4']
    assert actors, '清单未包含第四部角色，不能宣称美术验收完成'
    local = json.loads((ASSETS / 'manifest.json').read_text('utf-8'))['4']
    assert actors == local, '外部清单与本地导入快照不一致，需要重新打包'
    registry = (GAME / 'data/pixel-cutins.js').read_text('utf-8')
    data = json.JSONDecoder().raw_decode(registry.split('D.pixelCutins=', 1)[1])[0]
    assert data['actors'] == actors
    folder = manifest.parent / 'p4' if manifest.resolve() != (ASSETS / 'manifest.json').resolve() else ASSETS
    results = []
    for cid, base in actors.items():
        pack = GAME / ('data/img_pixel_cutin_' + base + '.js')
        text = pack.read_text('utf-8')
        encoded = re.findall(r'data:image/png;base64,([A-Za-z0-9+/=]+)', text)
        assert len(encoded) == 1, f'{cid}: 每个基名只能嵌入一张图集'
        atlas = Image.open(io.BytesIO(base64.b64decode(encoded[0]))).convert('RGBA')
        for usage, suffix in [('cutin', '.png'), ('vs', '@vs128.png')]:
            path = folder / (base + suffix)
            assert path.is_file(), f'{cid}: 缺少 {path}'
            assert path.read_bytes() == (ASSETS / path.name).read_bytes(), f'{cid}: 副本不一致'
            image = Image.open(path)
            assert image.mode == 'RGBA', f'{cid}: 需要 RGBA'
            w, h = image.size
            assert (140 <= h <= 164 and 1 <= w <= 200) if usage == 'cutin' else (h == 128 and 1 <= w <= 160), f'{cid}: 尺寸 {image.size}'
            extrema = image.getchannel('A').getextrema()
            assert extrema[0] == 0 and extrema[1] > 0, f'{cid}: 必须同时包含透明与可见像素'
            green = sum(1 for r, g, b, a in image.getdata() if a and g >= 220 and r <= 70 and b <= 70)
            assert green == 0, f'{cid}: 存在 {green} 个荧光绿像素'
            spec = data['files'][base][usage]
            assert (spec['w'], spec['h']) == image.size
            restored = atlas.crop((spec['x'], spec['y'], spec['x'] + w, spec['y'] + h))
            assert restored.tobytes() == image.tobytes(), f'{cid}: 图集改变了像素'
            results.append(dict(cid=cid, usage=usage, size=[w, h], transparent=True, green=green))
    return results


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def browser_contract(evidence):
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(GAME)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    errors, checks = [], []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page(viewport={'width': 640, 'height': 360}, device_scale_factor=1)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type in ('warning', 'error') else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/index.html?autotest=1&touch=0')
            page.wait_for_function('window.G?.booted')
            stand_fallbacks = page.evaluate("""() => {
              let count=0;
              for(const [id,stand] of Object.entries(G.D.stands)){
                const base=G.D.pixelCutins.actors[stand.owner];
                if(!base)continue;
                if(G.pixelCutins.resolve(id)?.base!==base)throw Error('替身归属回退失败：'+id);
                count++;
              }
              return count;
            }""")
            cid = page.evaluate("() => Object.keys(G.D.pixelCutins.actors).find(id => G.KITS[id]?.special && G.D.chars[id])")
            assert cid, '需要清单中至少一位可训练角色来触发实际大招'
            opponent = page.evaluate("""cid => {
              const ids=Object.keys(G.D.pixelCutins.actors);
              const stand=id=>G.D.heroes[id]?.stand||G.KITS[id]?.standId;
              const enemy=ids.find(id=>id!==cid&&G.KITS[id]?.special&&G.D.ui.vs[stand(id)])||cid;
              return {cid:enemy,key:G.D.ui.vs[stand(enemy)]?stand(enemy):Object.keys(G.D.ui.vs).find(k=>k!=='mark')};
            }""", cid)
            page.evaluate('(cid) => { void G.startPractice(cid); }', cid)
            page.wait_for_function('G.world.fight?.boss && G.world.combat && !G.world.cine && !G.ui.blocking()')
            page.evaluate("""() => {
              G.dbg.hold = true;
              window.pixelDraws = [];
              const original = G.pixelCutins.draw;
              G.pixelCutins.draw = function(g, image, x, y, flip, scale) {
                pixelDraws.push({flip:!!flip, w:image.w, h:image.h, x:Math.round(x), y:Math.round(y)});
                return original.apply(this, arguments);
              };
            }""")

            def step(frames):
                page.evaluate("""async n => {
                  for (let i=0;i<n;i++) {
                    G.dbg.tick(1);
                    await new Promise(r => setTimeout(r, 0));
                  }
                }""", frames)

            def wait(condition):
                for _ in range(90):
                    if page.evaluate(condition):
                        return
                    step(1)
                raise AssertionError('等待演出超时：' + condition)

            def capture(name):
                page.evaluate('G.render()')
                data = page.evaluate('G.screen.toDataURL()')
                (evidence / name).write_bytes(base64.b64decode(data.split(',', 1)[1]))
                assert Image.open(evidence / name).size == (640, 360)

            def check_pixels(enemy=False):
                result = page.evaluate("""enemy => {
                  const c=enemy?G.uifx.ecut:G.uifx.cut, p=c.pixel;
                  const draw=pixelDraws.filter(d=>d.flip===enemy&&d.h===p.h).at(-1);
                  const screen=G.mkCanvas(640,360,true), source=G.mkCanvas(p.w,p.h,true);
                  screen.g.drawImage(G.screen,0,0);
                  source.g.drawImage(p.image,p.x,p.y,p.w,p.h,0,0,p.w,p.h);
                  const a=source.g.getImageData(0,0,p.w,p.h).data, b=screen.g.getImageData(0,0,640,360).data;
                  let checked=0,mismatch=0;
                  for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){
                    const i=(y*p.w+x)*4;
                    if(a[i+3]!==255)continue;
                    const sx=(draw.x+(enemy?p.w-1-x:x))*2, sy=(draw.y+y)*2;
                    if(sy<0||sy+1>=273||sx<0||sx+1>=640)continue;
                    for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
                      const j=((sy+dy)*640+sx+dx)*4;
                      checked++;
                      if(a[i]!==b[j]||a[i+1]!==b[j+1]||a[i+2]!==b[j+2])mismatch++;
                    }
                  }
                  return {checked,mismatch,top:draw.y};
                }""", enemy)
                assert result['checked'] > 1000 and result['mismatch'] == 0 and result['top'] > 0, result

            # 我方必须经真实键盘和 combat.special，保证调用方的锁定与收尾也被覆盖。
            page.keyboard.press('u')
            step(1)
            wait('!!G.uifx.cut?.pixel')
            step(20)
            assert page.evaluate('G.uifx.cut.t > .12 && G.uifx.cut.t < .8')
            capture('cutin-hero.png')
            check_pixels()
            assert page.evaluate('pixelDraws.some(d => !d.flip && d.h >= 140)')
            checks.append('真实键盘我方大招与单张合成立绘')
            step(180)
            wait('!G.world.cine && !G.uifx.cut')

            # 使用生产 W6 预警入口；只改测试页的招式，不改游戏的敌人配置。
            page.evaluate("""cid => {
              G.MOVES.__pixelTest = { name:'pixel-test', dmg:0, range:[0,100], active:[.6,.7], recovery:.2,
                warn:{tier:'W6',dur:.6,portrait:cid,title:G.KITS[cid].special.title} };
              pixelDraws.length=0;
              G.AI.tele(G.world.fight.boss, '__pixelTest');
            }""", opponent['cid'])
            wait('!!G.uifx.ecut?.pixel')
            step(15)
            capture('cutin-enemy.png')
            check_pixels(True)
            assert page.evaluate('pixelDraws.some(d => d.flip && d.h >= 140)')
            checks.append('生产 W6 敌方切入与水平镜像')
            step(55)

            page.evaluate("""({hero,enemy,key}) => {
              pixelDraws.length=0;
              void G.uifx.vs({key,hero,enemy});
            }""", dict(hero=cid, enemy=opponent['cid'], key=opponent['key']))
            wait('!!G.uifx.vsCur?.heroPixel && !!G.uifx.vsCur?.enemyPixel')
            step(36)
            capture('vs.png')
            assert page.evaluate('pixelDraws.some(d => !d.flip && d.h===128) && pixelDraws.some(d => d.flip && d.h===128)')
            checks.append('生产 VS 进场、双侧立绘与敌方镜像')
            step(100)

            fallback = page.evaluate("""async cid => {
              const saved=G.D.pixelCutins.actors;
              G.D.pixelCutins.actors={};
              void G.uifx.cutin({cid,stand:G.KITS[cid].standId});
              for(let i=0;i<60&&!G.uifx.cut;i++) await new Promise(r=>setTimeout(r,10));
              const c=G.uifx.cut;
              const ok=!!c&&!c.pixel&&!!c.hd;
              if(c){c.t=.3;G.render();G.uifx.finishCut(c);}
              G.D.pixelCutins.actors=saved;
              return ok;
            }""", cid)
            assert fallback, '缺图没有回退原头像'
            checks.append('真实浏览器缺图回退')

            late = page.evaluate("""async cid => {
              const original=G.pixelCutins.load, fight=G.world.fight;
              let release;
              G.pixelCutins.load=()=>new Promise(r=>release=r);
              const pending=G.uifx.cutin({cid});
              G.world.fight=null;
              const lock=G.world.cine={by:'后续剧情'};
              release(await original(cid,'cutin'));
              await pending;
              const ok=!G.uifx.cut&&!G.world.insert&&G.world.cine===lock;
              G.pixelCutins.load=original;G.world.fight=fight;G.world.cine=null;
              return ok;
            }""", cid)
            assert late, '迟到图片重新进入了画面或覆盖了世界锁'
            checks.append('真实浏览器迟到图片失效与世界锁保持')
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    return dict(hero=cid, opponent=opponent, standFallbacks=stand_fallbacks, checks=checks, errors=errors)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', type=Path, default=ASSETS / 'manifest.json')
    parser.add_argument('--evidence', type=Path, default=GAME / 'tools/_playtest/pixel-cutins')
    args = parser.parse_args()
    args.evidence = args.evidence.resolve()
    args.evidence.mkdir(parents=True, exist_ok=True)
    assets = asset_contract(args.manifest)
    report = dict(ok=True, manifest=str(args.manifest.resolve()), assets=assets,
                  packaging=packaging_contract(args.evidence), browser=browser_contract(args.evidence))
    (args.evidence / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), 'utf-8')
    print(f'像素立绘资源合同 {len(assets)} 项及真实浏览器验收全部通过')
