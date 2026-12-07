"""通过正式战斗管线核对奶油踢踩，输出三倍逐帧动图与全部修复动作总览。"""
import argparse
import base64
import io
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw
from playwright.sync_api import sync_playwright

from test_body_remaster import ROOT, playtest

FIXES = {
    'osiris': dict(walk='idle', talk='idle', fly='hurt', block='idle', pose='idle', cmd='attack',
                   punch='box_jab', punch2='box_cross', punch_heavy='box_upper', rush='box_rush',
                   special='u_intro', cast='attack'),
    'atum': dict(talk='idle', shock='hurt'),
    'cream': dict(kick='kick', stomp='stomp', attack='box_jab', fly='void', pose='idle'),
    'hangedman': dict(talk='idle'), 'darkbluemoon': dict(fly='swim', cmd='attack'),
    'judgement': dict(talk='idle'), 'lovers': dict(cmd='split'), 'empress': dict(cmd='bite'),
}

SETUP = r'''(move) => {
  G.dbg.hold=true; G.cancelRun(); G.time.clear(); G.input.clear(); G.fx.clear();
  const W=G.world; G.hitStopAll_t=0; W.cine=null; W.slow=1; W.anims=[]; W.ticks=[]; W.insert=null;
  G.ui.menu=null; G.ui.dialog=null; G.ui.qte=null; G.ui.insertUI=null;
  G.party.reset();
  const p=new G.Actor('jotaro', 180, 150, {team:'player',hp:1000});
  const e=new G.Actor('vanilla', 150, 150, {team:'enemy',kit:'e_vanilla',hp:1000,brain:()=>true,facing:1});
  W.setStage({id:'stand-action-test',x0:0,x1:320,yMin:140,yMax:170},{player:p,music:false,ambient:false});
  W.stage.actors=[p,e]; W.player=p; W.free=false; W.combat=true;
  window.actionLog=[]; window.actionFrame=0; window.actionActors={p,e};
  W.fight={spec:{arena:[0,320],dmgScale:1},data:{},emit(type,h){
    if(type==='hit')actionLog.push({frame:actionFrame,damage:h.dmg});
  }};
  // 先完成正式召唤，避免出现抖动遮住动图首帧；攻击仍由预警和战斗管线推进。
  e.stand.summon({dur:.001,rise:0,sfx:false});e.stand.update(.001);
  G.setScene(W); p.facing=-1; G.AI.tele(e,move,{target:p});
  return {warn:e.tele.dur,move:G.MOVES[move]};
}'''

SNAP = r'''() => {
  const {p,e}=actionActors, c=G.mkCanvas(320,180), g=c.g;
  g.fillStyle='#181326';g.fillRect(0,0,320,180);
  g.fillStyle='#352d48';g.fillRect(0,151,320,29);
  p.draw(g,0,0);e.draw(g,0,0);
  if(e.stand?.visible)e.stand.draw(g,0,0);
  const pose=e.stand?.pose,r=G.atlas('cream').resolve(pose);
  return {frame:actionFrame,pose,resolved:r.name,row:r.a.row,fell:r.fell,
    atlasFrame:e.stand?.frame(),poseT:e.stand?.poseT,hp:p.hp,x:e.x,
    image:c.toDataURL('image/png').split(',')[1]};
}'''


def decode(raw):
    return Image.open(io.BytesIO(base64.b64decode(raw))).convert('RGB')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    out = parser.parse_args().out
    out.mkdir(parents=True, exist_ok=True)
    errors, checks, runs = [], [], {}

    def check(name, ok, detail=None):
        checks.append(dict(name=name, ok=bool(ok), detail=detail))
        print(('通过 ' if ok else '失败 ') + name, flush=True)

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type in ('warning', 'error') else None)
        try:
            page.goto(playtest.serve_pkg(str(ROOT)) + 'index.html?autotest=1')
            page.wait_for_function('() => G.booted && G.ui.menu?.t>.3')
            page.evaluate('async()=>{await G.preloadStandRemaster();await G.res.preloadPack("core");}')
            for move, pose, target, damage, warn, reach in (
                    ('VA_KICK', 'kick', 'kick', 16, 16, 44),
                    ('VA_STOMP', 'stomp', 'stomp', 22, 30, 55)):
                meta = page.evaluate(SETUP, move)
                data = meta['move']
                check(move + '原伤害预警距离和时序', data['dmg'] == damage and data['reach'] == [0, reach]
                      and data['active'] == [warn/60, (warn+5)/60] and data['dur'] == (warn+28)/60
                      and meta['warn'] == warn/60, data)
                frames, timeline = [], []
                folder = out / 'frames' / pose
                folder.mkdir(parents=True, exist_ok=True)
                for frame in range(warn + int(data['dur']*60) + 12):
                    page.evaluate('() => {actionFrame++;G.dbg.tick(1,1/60);}')
                    sample = page.evaluate(SNAP)
                    im = decode(sample.pop('image')).resize((960, 540), Image.Resampling.NEAREST)
                    im.save(folder / f'{frame:03d}.png')
                    frames.append(im); timeline.append(sample)
                used = [s for s in timeline if s['pose'] == pose]
                check(move + '正式出招解析到指定模组且未回退', used and
                      all(s['resolved'] == target and not s['fell'] for s in used), used)
                contract = page.evaluate('''(pose)=>{
                  const a=G.atlas('cream'),r=a.resolve(pose);
                  const old=a.resolve(pose==='kick'?'box_cross':'box_finish');
                  return {row:r.a.row,frames:r.a.frames,fps:r.a.fps,kind:r.a.kind,
                    oldFrames:old.a.frames,oldFps:old.a.fps,oldKind:old.a.kind};
                }''', pose)
                check(move + '独立行四帧及原12fps时钟', contract == dict(
                    row=11 if pose == 'kick' else 12, frames=4, fps=12, kind='oneshot',
                    oldFrames=4, oldFps=12, oldKind='oneshot') and
                    {s['atlasFrame'] for s in used} == {0, 1, 2, 3} and all(
                        s['row'] == contract['row'] and s['atlasFrame'] ==
                        min(3, int(s['poseT'] * 12 + 1e-6)) for s in used), contract)
                log = page.evaluate('actionLog')
                check(move + '真实命中保持原伤害', sum(s['damage'] for s in log) == damage, log)
                # 每个动作帧取正式引擎第一次实际绘制的画面；共同裁框保留位移，只留6px边缘。
                chosen = [frames[next(i for i, s in enumerate(timeline) if s['pose'] == pose and
                                 s['atlasFrame'] == index)] for index in range(4)]
                background = Image.new('RGB', (960, 540), '#181326')
                ImageDraw.Draw(background).rectangle((0, 453, 959, 539), fill='#352d48')
                boxes = [ImageChops.difference(im, background).getbbox() for im in chosen]
                crop = (max(0, min(b[0] for b in boxes)-18), max(0, min(b[1] for b in boxes)-18),
                        min(960, max(b[2] for b in boxes)+18), min(540, max(b[3] for b in boxes)+18))
                chosen = [im.crop(crop) for im in chosen]
                chosen[0].save(out / ('cream-' + pose + '.gif'), save_all=True, append_images=chosen[1:],
                               duration=80, loop=0, disposal=2)
                runs[move] = dict(timeline=timeline, log=log)
            tiles = []
            for stand, actions in FIXES.items():
                for action, target in actions.items():
                    raw = page.evaluate('''({stand,action,target})=>{
                      const a=G.atlas(stand),r=a.resolve(action),c=G.mkCanvas(120,100);
                      if(r.fell||r.name!==target)throw Error(stand+':'+action+' -> '+r.name);
                      c.g.fillStyle='#20192f';c.g.fillRect(0,0,120,100);
                      a.draw(c.g,action,Math.min(r.a.frames-1,1),60,80);
                      return c.toDataURL('image/png').split(',')[1];
                    }''', dict(stand=stand, action=action, target=target))
                    tile = decode(raw).resize((360, 300), Image.Resampling.NEAREST)
                    draw = ImageDraw.Draw(tile)
                    draw.text((8, 8), stand + ' / ' + action, fill='white')
                    draw.text((8, 280), '-> ' + target, fill='#ffda87')
                    tile.save(out / f'{stand}-{action}.png')
                    tiles.append(tile)
            overview = Image.new('RGB', (360*5, 300*((len(tiles)+4)//5)), '#151022')
            for i, tile in enumerate(tiles):
                overview.paste(tile, (i % 5*360, i//5*300))
            overview.save(out / 'stand-action-overview.png')
            check('全部修复动作逐项解析并输出总览', len(tiles) == sum(map(len, FIXES.values())), len(tiles))
            check('控制台与页面无异常或缺图', not errors and page.evaluate('G.dbg.missingImg.size===0'), errors)
        except Exception as error:
            errors.append(str(error)); check('完整执行', False, str(error))
        finally:
            browser.close()
    report = dict(ok=bool(checks) and all(c['ok'] for c in checks) and not errors,
                  checks=checks, errors=errors, runs=runs)
    (out / 'action-visuals.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
