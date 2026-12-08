"""独立核对第三部清单接入、未选中对象保护和真实引擎的四种肖像入口。"""
import argparse
import base64
import hashlib
import io
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT/'tools'))
import playtest
from missing_art import read_meta, validate


def parse(text):
    return json.JSONDecoder().raw_decode(text.split('=', 1)[1].lstrip())[0]


def baseline(path):
    return parse(subprocess.check_output(['git', 'show', '4cdcd24:'+path], cwd=ROOT).decode('utf-8'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--ids', nargs='+', help='仅限制本次 UI 抽测对象；全清单合同仍全部检查')
    parser.add_argument('--static-only', action='store_true', help='只跑本地资源合同，跳过 Playwright')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    missing = validate(3, read_meta(ROOT).get('missingArt', {}))
    manifest = json.loads((ROOT/'art/p3-approved-1207.json').read_text('utf-8'))
    items = manifest['items']
    bodies = {item['id'] for item in items if any(f['stage'] == 'pixel' for f in item['files'])}
    fronts = [item['id'] for item in items if any(f['stage'] == 'front' for f in item['files'])]
    for item in items:
        for file in item['files']:
            for path in file['targets']:
                if not (ROOT/path).is_file():
                    registered = [e for e in missing.values() if e['oldPath'] == path]
                    assert registered and all(e['sha256'] == file['sha256'] for e in registered), path
                else:
                    assert hashlib.sha256((ROOT/path).read_bytes()).hexdigest() == file['sha256'], path
    for path, field in [('data/body-remaster.js', 'actors'), ('data/body-combat-poses.js', 'images')]:
        old, new = baseline(path), parse((ROOT/path).read_text('utf-8'))
        assert old.keys() == new.keys()
        assert {k: v for k, v in old[field].items() if k not in bodies} == {k: v for k, v in new[field].items() if k not in bodies}
        if field == 'actors':
            for cid in bodies:
                assert {k: v for k, v in old[field][cid].items() if k != 'image'} == {k: v for k, v in new[field][cid].items() if k != 'image'}
        else:
            assert old['poses'] == new['poses']
    assert (ROOT/'data/stand-remaster.js').read_bytes().replace(b'\r\n', b'\n') == subprocess.check_output(['git', 'show', '4cdcd24:data/stand-remaster.js'], cwd=ROOT).replace(b'\r\n', b'\n')
    assert (ROOT/'engine/stand-remaster.js').read_bytes().replace(b'\r\n', b'\n') == subprocess.check_output(['git', 'show', '4cdcd24:engine/stand-remaster.js'], cwd=ROOT).replace(b'\r\n', b'\n')
    for cid in bodies:
        directory = ROOT/'art/characters_gen'/('p3-'+cid)
        for prefix in ['movement', 'combat']:
            right = Image.open(directory/(prefix+'-atlas.png')).convert('RGBA')
            left = Image.open(directory/(prefix+'-atlas-left.png')).convert('RGBA')
            assert right.size == left.size and set(right.getchannel('A').getdata()) <= {0, 255}
            for y in range(0, right.height, 64):
                for x in range(0, right.width, 80):
                    box = (x, y, x+80, y+64)
                    assert left.crop(box).tobytes() == right.crop(box).transpose(Image.Transpose.FLIP_LEFT_RIGHT).tobytes()
    def image_pack(text):
        return json.JSONDecoder().raw_decode(text.split('Object.assign(D.img,', 1)[1].lstrip())[0]
    old_core = image_pack(subprocess.check_output(['git','show','4cdcd24:data/img_core.js'],cwd=ROOT).decode('utf-8'))
    core = image_pack((ROOT/'data/img_core.js').read_text('utf-8'))
    keep = lambda k: k != 'scene/s12_fake_jotaro' and k not in missing
    assert {k:v for k,v in old_core.items() if keep(k)} == {k:v for k,v in core.items() if keep(k)}
    old_hud = subprocess.check_output(['git','show','4cdcd24:data/hud_faces.js'],cwd=ROOT).decode('utf-8')
    hud = (ROOT/'data/hud_faces.js').read_text('utf-8')
    old_records = json.JSONDecoder().raw_decode(old_hud.split('D.hudFaces=',1)[1].lstrip())[0]
    records = json.JSONDecoder().raw_decode(hud.split('D.hudFaces=',1)[1].lstrip())[0]
    keep_hud = lambda k: k not in fronts and 'ui/hud_front/' + k not in missing
    assert {k:v for k,v in old_records.items() if keep_hud(k)} == {k:v for k,v in records.items() if keep_hud(k)}
    if args.static_only:
        print('PASS 核准美术静态合同、原键保护与缺图白名单；未运行浏览器')
        return
    from playwright.sync_api import sync_playwright
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
        page.goto(playtest.serve_pkg(str(ROOT))+'index.html?autotest=1')
        page.wait_for_function('() => G.booted && G.ui.menu?.t > .3')
        result = page.evaluate('''async ids => {
          const rows = [];
          for (const cid of ids) {
            await G.loadQPortrait(cid);
            const pictures = ['cutin','dialogue0','dialogue1','versus'].map(pose => G.qPortrait(cid,pose));
            await Promise.all(pictures.map(im => im.decode()));
            const hud = G.hud.portrait(cid), head = G.head(cid);
            rows.push({cid, pictures: pictures.map(im=>[im.naturalWidth,im.naturalHeight]),
              hud: !!hud && hud.naturalWidth===32 && hud.naturalHeight===32,
              head: head?.[0]===pictures[1] && head?.[1]===pictures[2],
              size: JSON.stringify(G.headSize(cid))==='[80,80]'});
          }
          return rows;
        }''', fronts)
        assert all(row['hud'] and row['head'] and row['size'] and row['pictures'] == [[128,128],[80,80],[80,80],[120,128]] for row in result), result
        page.evaluate('''() => {
          window.approvedUIStates = {};
          for (const name of ['vsCur','ecut']) {
            let current = G.uifx[name];
            // 在正式组件登记状态时保留引用，避免并发检查负载使短演出在断言前结束。
            Object.defineProperty(G.uifx,name,{configurable:true,get(){return current;},set(value){
              current=value;if(value)approvedUIStates[name]=value;
            }});
          }
        }''')
        # 通过正式 UI 状态对象确认对阵和切入实际选择核准图片，不能仅检查包里有键。
        ui = []
        for cid in [cid for cid in fronts if not args.ids or cid in args.ids]:
            page.evaluate('''cid => {
              G.scene.drawUI = g => G.ui.draw(g);
              void G.uifx.vs({hero:cid,enemy:cid}).catch(G.cancelIgnore);
            }''', cid)
            page.wait_for_function('cid => approvedUIStates.vsCur?.hero===cid', arg=cid)
            assert page.evaluate('cid => approvedUIStates.vsCur.hd.imgs[0]===G.qPortrait(cid,"versus") && approvedUIStates.vsCur.enemyHd.imgs[0]===G.qPortrait(cid,"versus")', cid), cid
            page.wait_for_function('() => !G.uifx.vsCur', timeout=10000)
            page.evaluate('cid => { void G.uifx.enemyCutin({cid,portrait:cid,stand:cid,title:"dio_ts",dur:2}).catch(G.cancelIgnore); }', cid)
            page.wait_for_function('cid => approvedUIStates.ecut?.o.cid===cid', arg=cid)
            assert page.evaluate('cid => approvedUIStates.ecut.hd.imgs[0]===G.qPortrait(cid,"cutin") && approvedUIStates.ecut.standHd.imgs[0]===G.qPortrait(cid,"dialogue0")', cid), cid
            page.screenshot(path=str(args.out/(cid+'-cutin.png')))
            page.wait_for_function('() => !G.uifx.ecut')
            ui.append(cid)
        browser.close()
    assert not errors, errors
    report = {'ok': True, 'items': len(items), 'bodies': sorted(bodies), 'fronts': result, 'ui': ui, 'errors': errors}
    (args.out/'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', 'utf-8')
    print(f'通过：{len(items)}项哈希、{len(bodies)}人双朝向图集、{len(fronts)}套HUD/对白/切入/对阵；未选中本体与替身数据保持基线。')


if __name__ == '__main__':
    main()
