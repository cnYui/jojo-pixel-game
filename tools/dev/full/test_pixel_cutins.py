"""校验 manifest 全部立绘和实际浏览器新旧画法、镜像、迟到图片；可导出 1× 演出截图。"""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools'))
from build_pixel_cutins import describe, image_contract, read_manifest, REL


def importer_checks(out):
    import build_pixel_cutins as packer
    from PIL import Image
    fixture = out.resolve() / 'import-fixture'
    assert ROOT in fixture.parents, '测试夹具必须位于当前克隆'
    source = fixture / 'input/p3'
    source.mkdir(parents=True, exist_ok=True)
    for suffix, height in [('', 152), ('@vs128', 128)]:
        im = Image.new('RGBA', (129, height))
        im.paste((80, 50, 130, 255), (10, 10, 110, height - 1))
        im.save(source / ('sample' + suffix + '.png'))
    manifest = source.parent / 'manifest.json'
    manifest.write_text(json.dumps({'p3': {'alias-a': 'sample', 'alias-b': 'sample'}}), encoding='utf-8')
    before = {p.name: p.read_bytes() for p in source.glob('*.png')}
    old_root, old_argv = packer.ROOT, sys.argv
    try:
        packer.ROOT = fixture / 'clone'
        sys.argv = ['build_pixel_cutins.py', '--manifest', str(manifest)]
        packer.main()
        destination = packer.ROOT / 'assets' / REL
        first = {p.name: p.read_bytes() for p in destination.iterdir()}
        packer.main()
        assert first == {p.name: p.read_bytes() for p in destination.iterdir()}, '重复导入改变输出'
        meta = describe(packer.ROOT / 'assets')
        assert len(meta['characters']) == 2 and len(meta['images']) == 1
        assert len(list(destination.glob('*.png'))) == 2, '共享基名被重复复制'
        assert before == {p.name: p.read_bytes() for p in source.glob('*.png')}, '修改了只读输入'
    finally:
        packer.ROOT, sys.argv = old_root, old_argv
    cases = [Image.new('RGBA', (129, 127)), Image.new('RGBA', (129, 152), (20, 20, 20, 255)),
             Image.new('RGB', (129, 152)), Image.new('RGBA', (129, 152))]
    green = Image.new('RGBA', (129, 152)); green.putpixel((5, 5), (0, 255, 0, 255)); cases.append(green)
    for i, im in enumerate(cases):
        path = fixture / f'bad-{i}.png'; im.save(path)
        try:
            image_contract(path)
        except ValueError:
            continue
        raise AssertionError('未拒绝损坏的图片合同：' + str(path))
    return [{'ok': True, 'name': '清单别名去重、重复导入、原图只读及坏图合同拒绝'}]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out', type=Path, default=ROOT / 'tools/_playtest/cutin-p3/pixel')
    ap.add_argument('--source-manifest', type=Path, help='同时核对外部清单与本地导入内容完全一致')
    ap.add_argument('--evidence', type=Path, help='保存要求的三张 320×180 截图')
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    checks = importer_checks(args.out)
    meta = describe(ROOT / 'assets')
    local = ROOT / 'assets' / REL
    if args.source_manifest:
        assert read_manifest(args.source_manifest) == meta['characters'], '本地清单和外部第三部清单不同'
    assets = []
    for cid, base in meta['characters'].items():
        for suffix in ('', '@vs128'):
            file = local / (base + suffix + '.png')
            size = image_contract(file, bool(suffix))
            digest = hashlib.sha256(file.read_bytes()).hexdigest()
            if args.source_manifest:
                source = args.source_manifest.parent / 'p3' / file.name
                assert source.read_bytes() == file.read_bytes(), '导入时改变了原图：' + file.name
            assets.append({'cid': cid, 'file': file.name, 'size': size, 'sha256': digest})
    errors = []
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, args=['--autoplay-policy=no-user-gesture-required'])
        page = browser.new_page(viewport={'width': 640, 'height': 360}, device_scale_factor=1)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type in ('warning', 'error') else None)
        page.goto((ROOT / 'index.html').as_uri() + '?autotest=1&touch=0')
        page.wait_for_function('G.booted', timeout=60000)
        page.evaluate('G.dbg.hold = true; G.cancelRun(); G.ui.reset(); G.world.insert = null')
        page.add_script_tag(path=str(ROOT / 'tools/dev/p5/specials.js'))
        page.evaluate('Specials.init()')
        page.evaluate("Specials.reset('jotaro')")
        page.add_script_tag(path=str(Path(__file__).with_name('pixel_cutins_test.js')))
        checks += page.evaluate('PixelCutinTests.run()')
        if args.evidence:
            assert meta['characters'], '尚无已导入立绘，不能生成新美术的验收截图'
            args.evidence.mkdir(parents=True, exist_ok=True)
            page.evaluate("""G.setScene({name:'world',
              update(dt,advancing,wdt){G.ui.update(dt);if(advancing)G.world.update(wdt);},
              drawWorld:g=>G.world.draw(g),drawUI:g=>G.ui.draw(g),drawTop:g=>G.ui.drawTop(g),
              hasPixel:()=>G.world.hasPixel(),drawPixel:(P,l)=>G.world.drawPixel(P,l),
              hasOver:()=>G.world.hasOver(),drawOver:g=>G.world.drawOver(g)});
              window.preparePixelShot=()=>{G.ui.reset();Specials.reset('jotaro');G.hud.on=false;G.world.player.energy=100;};""")
            page.evaluate('preparePixelShot()')
            page.keyboard.press('u')
            page.evaluate('Specials.step(1)')
            page.wait_for_function('G.uifx.cut && G.uifx.cut.pixel')
            save_shot(page, args.evidence / 'cutin-hero.png', 'G.uifx.cut')
            page.evaluate("""preparePixelShot();
              const e=new G.Actor('kakyoin',400,150,{team:'enemy',kit:G.KITS.e_kakyoin,stand:'hiero'});
              G.world.stage.actors.push(e);e.stand.summon({instant:true});
              G.AI.tele(e,'HG_SPLASH_W6');""")
            page.wait_for_function('G.uifx.ecut && G.uifx.ecut.pixel')
            save_shot(page, args.evidence / 'cutin-enemy.png', 'G.uifx.ecut')
            enemy = page.evaluate("""()=>{
              const ids=Object.keys(G.D.pixelCutins.characters);
              for(const cid of ids){const key=G.D.ui.vs[cid]?.name?cid:G.D.heroes[cid]?.stand;
                if(G.D.ui.vs[key]?.name)return {cid,key};}
              return {cid:ids[0],key:Object.keys(G.D.ui.vs).find(k=>G.D.ui.vs[k]?.name)};
            }""")
            page.evaluate("""e=>{preparePixelShot();
              G.S.fight({id:'pixel-proof-vs',lead:'jotaro',vs:e.key,music:null,
                waves:[[{cid:e.cid,hp:100}]],coverage:false}).catch(G.cancelIgnore);
            }""", enemy)
            page.wait_for_function('G.uifx.vsCur && G.uifx.vsCur.heroPixel && G.uifx.vsCur.enemyPixel')
            save_shot(page, args.evidence / 'vs.png', 'G.uifx.vsCur', vs=True)
        browser.close()
    report = {'ok': not errors and all(c['ok'] for c in checks), 'assets': assets, 'checks': checks, 'errors': errors}
    (args.out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'ok': report['ok'], 'characters': len(meta['characters']), 'checks': len(checks), 'errors': errors}, ensure_ascii=False))
    return 0 if report['ok'] else 1


def save_shot(page, path, item, vs=False):
    # 从真实渲染结果导出世界 1×；UI 先合成到可读画布，避免浏览器缩放影响像素验收。
    data = page.evaluate("""({item,vs})=>{
      const v=vs?G.uifx.vsCur:item==='G.uifx.cut'?G.uifx.cut:G.uifx.ecut;
      if(vs){G.uifx.updateVs(v.pre+.4);v.t=v.pre+.4;}else v.t=.4;
      G.cam.shakeAmp=0;G.cam.bumpDur=0;G.flashA=0;G.render();
      const cv=G.mkCanvas(320,180,true);cv.g.imageSmoothingEnabled=false;
      cv.g.drawImage(G.screen,0,0,640,360,0,0,320,180);
      return cv.toDataURL('image/png').split(',')[1];
    }""", {'item': item, 'vs': vs})
    path.write_bytes(base64.b64decode(data))


if __name__ == '__main__':
    sys.exit(main())
