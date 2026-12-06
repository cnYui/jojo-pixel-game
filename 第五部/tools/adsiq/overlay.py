"""仅给临时副本接广告；先验证全部锚点，源码漂移时不写入半份补丁。"""
import argparse
import base64
import io
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[1] / '游戏'
sys.path.insert(0, str(HERE.parents[2] / 'tools/release'))
from runtime_parts import transform_parts

OLD_FAILED = """      const opts=['再来一次','回到标题'];if(attempt+1>=G.combat.CFG.assistAfter)opts.push('放水再来');let choice=1;try{choice=await Promise.race([G.ui.openMenu(null,opts),G.until(()=>!active()).then(()=>1)]);}catch(e){if(!G.cancelled(e))throw e;}
      if(!active()||choice===1)return false;if(choice===2)assist=true;attempt++;G.post.filter('sepia',null);W.cine=null;return true;"""
NEW_FAILED = """      const adGuard=async p=>{
        try{return await Promise.race([p,G.until(()=>!active()).then(()=>null)]);}
        finally{if(!active())G.ads.cancel();}
      };
      const supported=await adGuard(G.ads.supported());if(!active())return false;
      for(;;){
        const opts=[supported?'看广告原地复活':'原地复活','本章从头开始','回到标题'];
        let choice=2;
        try{choice=await Promise.race([G.ui.openMenu(null,opts,{escIndex:2}),G.until(()=>!active()).then(()=>2)]);}
        catch(e){if(!G.cancelled(e))throw e;}
        if(!active()||choice===2)return false;
        if(choice===1){G.playFrom(G.curChapter);return false;}
        const r=await adGuard(G.ads.watch('revive'));if(!active())return false;
        if(!r||(!r.success&&!r.technical)){
          if(r&&r.reason==='closed')await guard(G.ui.notice({text:'广告没有看完，没有复活',minT:1.2,auto:true}));
          if(!active())return false;
          continue;
        }
        if(r.technical){
          await guard(G.ui.notice({text:'广告暂时无法播放，本次免费复活',minT:1.2,auto:true}));
          if(!active())return false;
        }
        assist=true;c.assist=true;c.revived=true;attempt++;c.attempt=attempt;hurt=true;
        G.post.filter('sepia',null);W.cine=null;
        if(!c.healthFailure)return 'retry';
        // 我方恢复动作和生命，敌人及剧情机关继续使用原上下文与阶段。
        for(const a of new Set([W.player,...c.allies()].filter(a=>a===W.player||a.team==='ally'||a.vip))){
          const energy=a.energy,mem=a.mem,alpha=a.alpha;
          G.combat.resetActor(a);
          Object.assign(a,{energy,mem,alpha,iframe:2,invuln:2,z:0,_launch:null,_dodge:null,_heavyDown:false});
          if(!W.stage.actors.includes(a))W.stage.actors.push(a);
        }
        for(const shot of W.shots)shot.dead=true;
        for(const hazard of W.hazards){hazard.dead=true;hazard.phase='done';}
        W.shots=[];W.hazards=[];outcome=null;c.failText=null;W.combat=true;
        return 'resume';
      }"""
PATCHES = {
    'index.html': [('<script src="engine/core.js"></script>',
                    '<script src="engine/core.js"></script>\n<script src="engine/iq_ad.js"></script>\n<script src="engine/ads.js"></script>')],
    'engine/combat.js': [('c&&c.assist?CFG.assistMul:1', 'c&&c.assist&&!c.revived?CFG.assistMul:1')],
    'engine/fight.js': [
        ("fail(text){this.failText=text;outcome='lose';}",
         "fail(text){this.failText=text;this.healthFailure=(W.player.hp<=0||this.allies().some(a=>a.vip&&a.hp<=0))&&!(spec.failWhen&&spec.failWhen(this));outcome='lose';}"),
        ('c.attempt=attempt;c.assist=assist;c.storyU=false;', 'c.attempt=attempt;c.assist=assist;c.revived=assist;c.storyU=false;'),
        (OLD_FAILED, NEW_FAILED),
        ("          await guard(G.until(()=>outcome||(!phaseBusy&&!W.cine&&!c.enemies().some(alive))));if(!active())break;\n          if(outcome==='lose'){lost=true;break;}if(outcome==='win')break;",
         """          do{
            await guard(G.until(()=>outcome||(!phaseBusy&&!W.cine&&!c.enemies().some(alive))));if(!active())break;
            if(outcome==='lose'){if(spec.trial){lost=true;break;}const action=await failed();if(action==='resume')continue;lost=action==='retry';break;}
            break;
          }while(active());
          if(!active()||outcome==='lose')break;if(outcome==='win')break;"""),
        ("        if(!spec.waves.length){W.combat=true;await guard(G.until(()=>outcome));if(!active())break;lost=outcome==='lose';}\n        if(lost){if(spec.trial){result='failed';break;}if(await failed())continue;break;}",
         """        if(!spec.waves.length){W.combat=true;do{await guard(G.until(()=>outcome));if(!active())break;if(outcome==='lose'){if(spec.trial){lost=true;break;}const action=await failed();if(action==='resume')continue;lost=action==='retry';}break;}while(active());}
        if(!active())break;
        if(lost&&spec.trial){result='failed';break;}
        if(lost)continue;
        if(outcome==='lose')break;"""),
        ('      listeners.clear();const i=W.ticks.indexOf(tick);',
         '      G.ads.cancel();listeners.clear();const i=W.ticks.indexOf(tick);'),
    ],
}


def read_meta(path):
    text = path.read_text(encoding='utf-8')
    return json.loads(text[text.index('=') + 1:text.rindex(';')])


def ensure_font(game):
    """只在副本里扩充点阵图集；原字形坐标保持不变，避免重排已有 UI。"""
    from PIL import Image, ImageDraw, ImageFont
    meta_path = game / 'data/data_meta.js'
    meta = read_meta(meta_path)
    chars = set('看广告原地复活本章从头开始回到标题广告没有看完，没有复活广告暂时无法播放，本次免费复活')
    missing = {size: sorted(chars - set(cfg['glyphs'])) for size, cfg in meta['font'].items()}
    if not any(missing.values()):
        return
    sys.path.insert(0, str(HERE.parent))
    import p5_font
    # 字体缓存也写副本，不让首次下载污染源码树。
    p5_font.P5 = game
    font_file = p5_font.font_path()
    pack_path = game / 'data/img_core.js'
    text = pack_path.read_text(encoding='utf-8')
    start = text.index('Object.assign(D.img,') + len('Object.assign(D.img,')
    end = text.index(');D.packKeys', start)
    pack = json.loads(text[start:end])
    for size, cfg in meta['font'].items():
        if not missing[size]:
            continue
        n = int(size); cell = n + 1; lh = cfg['lh']
        key = cfg['image']
        old = Image.open(io.BytesIO(base64.b64decode(pack[key].split(',', 1)[1]))).convert('RGBA')
        cols = old.width // cell
        atlas = Image.new('RGBA', (old.width, old.height + ((len(missing[size]) + cols - 1) // cols) * lh))
        atlas.paste(old, (0, 0))
        font = ImageFont.truetype(str(font_file), n, index=1)
        for i, ch in enumerate(missing[size]):
            x, y = (i % cols) * cell, old.height + (i // cols) * lh
            mask = Image.new('L', (cell, lh)); draw = ImageDraw.Draw(mask); draw.fontmode = '1'
            draw.text((0, cfg['asc']), ch, font=font, fill=255, anchor='ls')
            if not mask.getbbox():
                raise ValueError('新增点阵字为空：' + ch)
            atlas.paste(Image.new('RGBA', (cell, lh), 'white'), (x, y), mask)
            cfg['glyphs'][ch] = [x, y, min(cell, max(n, round(font.getlength(ch))))]
        output = io.BytesIO(); atlas.save(output, 'PNG')
        pack[key] = 'data:image/png;base64,' + base64.b64encode(output.getvalue()).decode('ascii')
    pack_path.write_text(text[:start] + json.dumps(pack, ensure_ascii=False, separators=(',', ':')) + text[end:], encoding='utf-8')
    meta_path.write_text('window.GAME_DATA = ' + json.dumps(meta, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    print('副本补齐点阵字：' + str(missing), flush=True)


def apply(game_dir):
    game = Path(game_dir).resolve()
    if game == SOURCE.resolve() or SOURCE.resolve() in game.parents:
        raise ValueError('禁止修改游戏源码，请传临时副本')
    for name in ('ads.js', 'iq_ad.js'):
        if (game / 'engine' / name).exists():
            raise ValueError('广告层已存在，禁止重复应用')
    files = {'index.html': (game / 'index.html').read_bytes()}
    for rel in PATCHES:
        path = game / rel
        files[rel] = path.read_bytes()
        if path.suffix == '.js':
            files.update({p.relative_to(game).as_posix(): p.read_bytes()
                          for p in path.parent.glob(path.stem + '_[a-h].js')})
    changes = {}
    for rel, pairs in PATCHES.items():
        def patch(text):
            nl = '\r\n' if '\r\n' in text else '\n'
            for old, new in pairs:
                old, new = old.replace('\n', nl), new.replace('\n', nl)
                if text.count(old) != 1:
                    raise ValueError(f'{rel} 锚点命中 {text.count(old)} 次，必须恰好一次：{old[:70]}')
                text = text.replace(old, new)
            return text
        if rel.endswith('.js'):
            changes.update(transform_parts(files, rel, patch))
        else:
            changes[rel] = patch(files[rel].decode('utf-8')).encode('utf-8')
    for rel, value in changes.items():
        (game / rel).write_bytes(value)
    for name in ('ads.js', 'iq_ad.js'):
        (game / 'engine' / name).write_bytes((HERE / name).read_bytes())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('game_dir', type=Path)
    args = parser.parse_args()
    apply(args.game_dir)
    ensure_font(args.game_dir)
