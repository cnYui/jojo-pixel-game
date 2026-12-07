"""验收清单、实际内嵌 PNG、绘制分支、镜像与跨战斗的异步取消。"""
import argparse
import base64
import json
from pathlib import Path
import tempfile

from playwright.sync_api import sync_playwright

from build_pixel_cutins import GAME, build, validate


def assets_check():
    manifest = json.loads((GAME / 'assets/pixel-cutins/manifest.json').read_text('utf-8'))['5']
    pack = GAME / 'data/img_pixel_cutins.js'
    before = pack.read_bytes()
    build()
    assert pack.read_bytes() == before, '重复打包改变了输出'
    text = before.decode('utf-8')
    images = json.loads(text.split('Object.assign(D.img,', 1)[1].split(');D.packKeys', 1)[0])
    for cid, base in manifest.items():
        for suffix in ('', '@vs128'):
            path = GAME / 'assets/pixel-cutins' / (base + suffix + '.png')
            validate(path, bool(suffix))
            assert base64.b64decode(images['pixel-cutins/' + base + suffix].split(',', 1)[1]) == path.read_bytes(), cid
    assert len(images) == 2 * len(set(manifest.values())), '共用基名重复嵌入'
    # 用同一份实际 PNG 验证任意角色、共用基名、未来形态和不完整输入的事务性。
    if manifest:
        with tempfile.TemporaryDirectory(dir=GAME / 'tools/_out') as temp:
            dest = Path(temp)
            (dest / 'data').mkdir()
            source = dest / 'source'
            (source / 'p5').mkdir(parents=True)
            base = next(iter(manifest.values()))
            for suffix in ('', '@vs128'):
                (source / 'p5' / ('fixture' + suffix + '.png')).write_bytes((GAME / 'assets/pixel-cutins' / (base + suffix + '.png')).read_bytes())
            source_manifest = source / 'manifest.json'
            source_manifest.write_text(json.dumps({'5': {'actor-a': 'fixture', 'actor-b': 'fixture', 'actor-a-form': 'fixture'}}))
            build(source_manifest, dest)
            built = (dest / 'data/img_pixel_cutins.js').read_bytes()
            source_manifest.write_text('{"5":{"actor-c":"missing"}}')
            try:
                build(source_manifest, dest)
            except FileNotFoundError:
                pass
            else:
                raise AssertionError('不完整清单未被拒绝')
            assert (dest / 'data/img_pixel_cutins.js').read_bytes() == built
    return manifest


BROWSER_CHECK = r"""async () => {
  const result = {}, U = G.uifx, W = G.world, M = G.D.pixelCutins;
  G.dbg.hold = true; G.cancelRun(); G.ui.reset(); W.insert = null;
  const cid = Object.keys(M)[0];
  if (!cid) throw Error('清单为空，无法验收新画法');
  const image = await G.pixelCutins.load(cid);
  if (!image) throw Error('清单首图未解码');
  result.entries = await Promise.all(Object.keys(M).map(async id => ({id,
    cut: !!await G.pixelCutins.load(id), vs: !!await G.pixelCutins.load(id, 'vs')})));
  result.unknown = await G.pixelCutins.load('__missing__') === null;
  const owner = G.D.stands.requiem.owner;
  const previousForm=M[owner + '-requiem'];delete M[owner + '-requiem'];
  result.formFallback = G.pixelCutins.entry(owner, 'cutin', {stand:'requiem'}).key === G.pixelCutins.entry(owner, 'cutin', {stand:G.D.heroes[owner].stand}).key;
  M[owner + '-requiem'] = M[cid];
  result.formPriority = G.pixelCutins.entry(owner, 'cutin', {stand:'requiem'}).cid === owner + '-requiem';
  result.standOwner = G.pixelCutins.entry('requiem').cid === owner + '-requiem';
  delete M[owner + '-requiem'];
  if(previousForm)M[owner + '-requiem']=previousForm;
  const canvas = G.mkCanvas(320, 180, true), a = G.mkCanvas(image.w, image.h, true), b = G.mkCanvas(image.w, image.h, true);
  G.pixelCutins.draw(a.g, image, 0, 0); G.pixelCutins.draw(b.g, image, 0, 0, true);
  const ap = a.g.getImageData(0,0,image.w,image.h).data, bp = b.g.getImageData(0,0,image.w,image.h).data;
  result.mirror = true;
  for(let y=0;y<image.h;y++)for(let x=0;x<image.w;x++)for(let c=0;c<4;c++)
    if(ap[(y*image.w+x)*4+c]!==bp[(y*image.w+image.w-1-x)*4+c])result.mirror=false;
  const flush = async predicate => { for(let n=0;n<100;n++){if(predicate())return;await new Promise(r=>setTimeout(r,5));}throw Error('演出启动超时'); };
  let calls=0, flipped=false, draw=G.pixelCutins.draw;
  G.pixelCutins.draw=function(...args){calls++;flipped=args[4]===true;return draw(...args);};
  for(const enemy of [false,true]) {
    U.clear(); W.fight={}; W.insert=null;
    const task=U.cutin({cid,portrait:cid,enemy,skillText:'ムダムダ'});
    await flush(()=>!!(enemy?U.ecut:U.cut));
    const c=enemy?U.ecut:U.cut;c.t=.3;calls=0;
    if(enemy)U.drawEnemyCut(G.mkCanvas(640,360,true).g,c);else U.renderCutin(c,.3);
    result[enemy?'enemy':'hero']=!!c.pixel&&calls===1&&flipped===enemy;
    U.update(2);await task;
  }
  U.clear();W.fight={};
  let task=U.vs({hero:cid,enemy:{cid}});await flush(()=>!!U.vsCur);
  const v=U.vsCur;v.t=v.pre+.3;calls=0;U.drawVsWorld(canvas.g,v);
  result.vs=!!v.heroPixel&&!!v.enemyPixel&&calls===2;
  U.update(2);U.update(.2);await task;
  const old=M[cid];delete M[cid];
  task=U.cutin({cid,portrait:cid});await flush(()=>!!U.cut);
  calls=0;U.renderCutin(U.cut,.3);result.legacy=!!U.cut.hd&&!U.cut.pixel&&calls===0;
  U.update(2);await task;
  task=U.vs({hero:cid,enemy:{cid}});await flush(()=>!!U.vsCur);
  calls=0;U.drawVsWorld(canvas.g,U.vsCur);result.vsLegacy=!!U.vsCur.hd&&!U.vsCur.heroPixel&&!U.vsCur.enemyPixel&&calls===0;
  U.update(2);U.update(.2);await task;M[cid]=old;
  G.pixelCutins.draw=draw;
  const load=G.pixelCutins.load;result.stale=[];
  for(const kind of ['hero','enemy','vs'])for(const change of ['end','replace','run','clear']) {
    U.clear();W.insert=null;W.fight={};W.cine=null;W.free=true;
    let release;
    G.pixelCutins.load=()=>new Promise(r=>release=r);
    // VS 的第二方明确无图，只延迟一张，避免测试自身遗漏 Promise。
    if(kind==='vs')G.pixelCutins.load=(id)=>id===cid?new Promise(r=>release=r):Promise.resolve(null);
    task=kind==='vs'?U.vs({hero:cid,enemy:{cid:'__missing__'}}):U.cutin({cid,portrait:cid,enemy:kind==='enemy'});
    if(change==='end')W.fight=null;
    if(change==='replace')W.fight={};
    if(change==='run')G.cancelRun();
    if(change==='clear')U.clear();
    release(image);await task;
    result.stale.push({kind,change,ok:!U.cut&&!U.ecut&&!U.vsCur&&!W.insert&&!W.cine&&W.free});
  }
  G.pixelCutins.load=load;
  // 已经入镜后结束战斗，也不能残留插入层或继续播放。
  W.fight={};task=U.cutin({cid,portrait:cid});await flush(()=>!!U.cut);
  W.fight=null;U.update(0);await task;result.activeEnd=!U.cut&&!W.insert;
  result.errors=G.dbg.events.filter(e=>/error|unknown/.test(e.type));
  return result;
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=GAME / 'tools/_out/pixel-cutins')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    manifest = assets_check()
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, args=['--allow-file-access-from-files'])
        page = browser.new_page(viewport={'width': 640, 'height': 360})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type in ('warning', 'error') else None)
        page.goto((GAME / 'index.html').as_uri() + '?touch=0')
        page.wait_for_function('window.G?.booted')
        result = page.evaluate(BROWSER_CHECK)
        page.evaluate("void G.startPractice(G.P5.heroRows.map(row=>row[0]).find(id=>G.D.pixelCutins[id]))")
        page.wait_for_function('G.world.fight && G.world.player?.energy===100')
        result['combatLateEnd'] = page.evaluate("""async () => {
          const W=G.world,p=W.player,load=G.pixelCutins.load,image=await load(p.cid);
          let release;G.pixelCutins.load=()=>new Promise(r=>release=r);
          const special=G.combat.special(p);
          W.fight=null;W.combat=false;W.free=true;W.cine=null;
          release(image);const completed=await special;G.pixelCutins.load=load;
          return completed===false&&!W.insert&&!G.uifx.cut&&!W.cine&&W.free;
        }""")
        page.evaluate("G.store.set('p5-stand-arrow',true);void G.startPractice('requiem')")
        page.wait_for_function("G.world.fight && G.world.player?.standId==='requiem' && G.world.player.energy===100")
        page.evaluate('void G.combat.special(G.world.player)')
        page.wait_for_function('!!G.uifx.cut?.pixel')
        result['runtimeForm'] = page.evaluate("""() => {
          const p=G.world.player,form=p.cid+'-'+p.standId;
          return G.uifx.cut.pixel.cid===(G.D.pixelCutins[form]?form:p.cid);
        }""")
        browser.close()
    assert all(r['cut'] and r['vs'] for r in result['entries']), result
    assert all(result[key] for key in ['unknown','formFallback','formPriority','standOwner','mirror','hero','enemy','vs','legacy','vsLegacy','activeEnd','combatLateEnd','runtimeForm']), result
    assert all(r['ok'] for r in result['stale']) and not result['errors'] and not errors, (result, errors)
    (args.out / 'report.json').write_text(json.dumps({'ok':True,'manifest':manifest,'engine':result,'errors':errors}, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'PASS：{len(manifest)} 个角色的 PNG/内嵌数据与实际浏览器绘制；12 项迟到加载取消；像素镜像逐点一致')


if __name__ == '__main__':
    main()
