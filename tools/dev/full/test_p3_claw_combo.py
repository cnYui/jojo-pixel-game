"""正式战斗状态机验收漂浮替身三爪、原判定语义与QTE演出，并输出三倍像素GIF。"""
import argparse
import base64
import io
import json
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

from test_body_remaster import ROOT, playtest

sys.dont_write_bytecode = True
CASES = [
    ('towergray', 'TG_NEEDLE', 8, 20, 90),
    ('towergray', 'TG_NEEDLE_B', 10, 20, 90),
    ('towergray', 'TG_DIVE', 30, 66, 0),
    ('towergray', 'TG_DIVE_FIRST', 30, 120, 0),
    ('lovers', 'LV_DASH', 8, 16, 84),
    ('highpriestess', 'PRIESTESS_POUNCE', 12, 20, 78),
    ('horus', 'PS_DIVE', 18, 40, 0),
]
SETUP = r'''({id, move, mode='normal', facing=1, far=false}) => {
  const W=G.world, C=G.combat;
  G.dbg.hold=true; G.cancelRun(); G.time.clear(); G.input.clear(); G.fx.clear();
  G.hitStopAll_t=0; W.cine=null; W.slow=1; W.anims=[]; W.ticks=[]; W.insert=null;
  G.ui.menu=null; G.ui.dialog=null; G.ui.qte=null; G.ui.insertUI=null;
  G.party.reset();
  const p=new G.Actor('jotaro', facing>0?170:150, 150, {team:'player',hp:1000});
  const e=new G.Actor(id==='horus'?'petshop':id, p.x-facing*26, 150,
    {team:'enemy',hp:1000,brain:()=>true,facing,pivot:id==='lovers'||id==='towergray'?'center':'foot'});
  W.setStage({id:'claw-test',x0:0,x1:320,yMin:140,yMax:170},{player:p,music:false,ambient:false});
  W.stage.actors=[p,e]; W.player=p; W.free=false; W.combat=true;
  window.clawLog=[]; window.clawFrame=0; window.clawStops=[]; window.clawShakes=[]; window.clawSample={e,p};
  W.fight={spec:{arena:[0,320],dmgScale:1},data:{},emit(type,h){
    if(type==='hit') clawLog.push({type,time:G.clk.world,frame:clawFrame,damage:h.dmg,guard:h.guard,index:h.move.clawIndex,push:h.move.push});
    if(type==='clawSwing') clawLog.push({type,time:G.clk.world,frame:clawFrame,hand:h.hand,index:h.index});
    if(type==='parry') clawLog.push({type,time:G.clk.world});
  }};
  e.mem.divePath=[[e.x,e.y],[p.x,p.y],[p.x+facing*60,p.y]];
  p.facing=-facing;
  if(mode==='guard'){p.state='guard';p.parryUntil=-Infinity;G.input.press('guard','claw');}
  if(far) p.y=169;
  G.setScene(W);
  G.AI.tele(e,move,{target:p});
  clawLog.push({type:'warn',time:G.clk.world,tier:e.tele.tier,dur:e.tele.dur});
  return {warn:e.tele.dur,cd:e.moveCd[move],damage:G.MOVES[move].claw.damage,windows:G.MOVES[move].claw.windows,
    row:G.MOVES[move].claw.row,guard:G.MOVES[move].guard||'normal',dur:G.MOVES[move].dur};
}'''
STEP = r'''({n=1, mode='normal'}={}) => {
  const {p,e}=clawSample;
  for(let i=0;i<n;i++){
    if(mode==='parry')p.parryUntil=Infinity;
    if(mode==='iframe')p.iframe=1;
    if(mode==='invuln')p.invuln=1;
    clawFrame++;G.dbg.tick(1,1/60);
  }
  return {log:clawLog,hp:p.hp,atk:!!e.atk,tele:!!e.tele,t:e.atkT,
    stop:G.hitStopAll_t,stops:clawStops,shakes:clawShakes,errors:G.dbg.events.filter(v=>/error/.test(v.type))};
}'''
FRAME = r'''() => {
  const c=G.mkCanvas(320,180),g=c.g,{p,e}=clawSample;
  g.fillStyle='#151022';g.fillRect(0,0,320,180);
  g.fillStyle='#332b45';g.fillRect(0,151,320,29);
  p.draw(g,0,0);e.draw(g,0,0);
  if(e.tele){g.fillStyle='#ffb080';g.fillRect(15,15,Math.ceil(80*(1-e.tele.t/e.tele.dur)),3);}
  return c.toDataURL('image/png').split(',')[1];
}'''


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=Path(r'D:\CodeWorkSpace\jojo-stands-port-1207\out\claw'))
    out = parser.parse_args().out
    out.mkdir(parents=True, exist_ok=True)
    checks, errors, rows = [], [], []

    def check(name, ok, detail):
        checks.append(dict(name=name, ok=bool(ok), detail=detail))
        print(('通过 ' if ok else '失败 ') + name, flush=True)

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 960, 'height': 540})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        # 在正式脚本接管前留副本，保护未授权招式的函数与数据，而不是与接管后的自己比较。
        before = '''window.clawJSON=v=>JSON.stringify(v,(k,x)=>typeof x==='function'?x.toString():x);
          window.clawOriginal=Object.fromEntries(Object.entries(G.MOVES).map(([k,v])=>[k,clawJSON(v)]));\n'''
        page.route('**/engine/stand-claw.js', lambda route: route.fulfill(
            status=200, content_type='application/javascript', body=before + (ROOT / 'engine/stand-claw.js').read_text(encoding='utf-8')))
        page.goto(playtest.serve_pkg(str(ROOT)) + 'index.html?autotest=1')
        page.wait_for_function('() => G.booted && G.ui.menu?.t>.3')
        page.evaluate('async()=>{await G.preloadStandRemaster();await G.res.preloadPack("core");}')
        protected = page.evaluate('''()=>Object.entries(G.MOVES).filter(([k,v])=>clawJSON(v)!==clawOriginal[k]).map(([k])=>k).sort()''')
        check('仅七个接触招式改变，其余含皇后、人偶、死神及人形全部保留', protected == sorted(c[1] for c in CASES), protected)
        page.evaluate('''()=>{const stop=G.hitStopAll,shake=G.shake;
          G.hitStopAll=s=>{clawStops.push(s);return stop(s);};
          G.shake=(a,d,...o)=>{clawShakes.push([a,d]);return shake(a,d,...o);};}''')
        for stand, move, damage, warn, cd in CASES:
            meta = page.evaluate(SETUP, dict(id=stand, move=move))
            capture = move in ('TG_NEEDLE_B', 'LV_DASH', 'PRIESTESS_POUNCE', 'PS_DIVE')
            frames = []
            result = None
            for i in range(int((meta['dur'] + meta['warn'] + .3) * 60)):
                result = page.evaluate(STEP, {})
                # 每个60Hz逻辑帧都保存，再用约12fps慢放，短招最后两帧也不会被抽样丢掉。
                if capture:
                    raw = base64.b64decode(page.evaluate(FRAME))
                    frames.append(Image.open(io.BytesIO(raw)).convert('RGB').resize((960, 540), Image.Resampling.NEAREST))
                if i > 2 and not result['atk'] and not result['tele']:
                    break
            log = result['log']
            hits = [e for e in log if e['type'] == 'hit']
            swings = [e for e in log if e['type'] == 'clawSwing']
            check(move + ' 三次真实命中及右左右顺序', len(hits) == 3 and [e['index'] for e in hits] == [1, 2, 3]
                  and [e['hand'] for e in swings] == ['right', 'left', 'right'], log)
            check(move + ' 整数总伤害及重爪击退', sum(e['damage'] for e in hits) == damage
                  and result['hp'] == 1000 - damage and len(hits) == 3 and hits[2]['push'] > hits[0]['push'], hits)
            check(move + ' 原预警冷却及窗口', abs(meta['warn'] * 60 - warn) < 1e-6 and abs(meta['cd'] * 60 - cd) < 1e-6
                  and swings and swings[0]['frame'] >= warn
                  and all(0 <= a < b <= meta['dur'] for a, b in meta['windows']), meta)
            check(move + ' 第三爪顿帧2帧及轻震屏', result['stops'] == [2 / 60] and any(2 <= a <= 3 for a, _ in result['shakes']), result['stops'])
            rows.append(dict(id=stand, move=move, meta=meta, log=log))
            if frames:
                frames[0].save(out / (stand + '.gif'), save_all=True, append_images=frames[1:], duration=83, loop=0, disposal=2)
            # 每段仍进统一防御入口；持续无敌不能被工厂清除，弹反必须取消后续爪。
            for mode in ('guard', 'parry', 'iframe', 'invuln'):
                page.evaluate(SETUP, dict(id=stand, move=move, mode=mode, facing=-1))
                guarded = page.evaluate(STEP, dict(n=int((meta['dur'] + meta['warn'] + 1) * 60), mode=mode))
                events = guarded['log']
                if mode == 'guard':
                    gh = [e for e in events if e['type'] == 'hit']
                    ok = len(gh) == 3 and all(e['guard'] for e in gh)
                elif mode == 'parry':
                    ok = sum(e['type'] == 'parry' for e in events) == 1 and not any(e['type'] == 'hit' for e in events)
                else:
                    ok = guarded['hp'] == 1000 and not any(e['type'] == 'hit' for e in events)
                check(move + ' ' + mode, ok, events)
            page.evaluate(SETUP, dict(id=stand, move=move, far=True))
            miss = page.evaluate(STEP, dict(n=int((meta['dur'] + meta['warn'] + 1) * 60)))
            check(move + ' 原路径/纵深外不命中', miss['hp'] == 1000, miss['log'])
            page.evaluate(SETUP, dict(id=stand, move=move))
            page.evaluate(STEP, dict(n=warn + 1))
            old_hp = page.evaluate('clawSample.p.hp')
            page.evaluate('G.cancelRun()')
            cancelled = page.evaluate(STEP, dict(n=300))
            check(move + ' 换运行编号取消旧攻击', cancelled['hp'] == old_hp and not cancelled['atk'], cancelled['log'])

        # 正义只在剧情出手，保存明确标注为无普攻的漂浮待机，不伪造战斗事件。
        justice_frames = []
        for i in range(18):
            raw = page.evaluate('''i=>{const c=G.mkCanvas(320,180);c.g.fillStyle='#151022';c.g.fillRect(0,0,320,180);
              G.atlas('justice').draw(c.g,'idle',G.atlas('justice').frameAt('idle',i/12),160,105+Math.sin(i/3)*3);
              return c.toDataURL('image/png').split(',')[1];}''', i)
            justice_frames.append(Image.open(io.BytesIO(base64.b64decode(raw))).convert('RGB').resize((960, 540), Image.Resampling.NEAREST))
        justice_frames[0].save(out / 'justice.gif', save_all=True, append_images=justice_frames[1:], duration=83, loop=0)
        check('正义没有普攻且不新增招式', page.evaluate("!Object.values(G.MOVES).some(m=>m.claw?.id==='justice')"), 'justice.gif为待机证据')
        page.evaluate(SETUP, dict(id='horus', move='PS_DIVE'))
        qte = page.evaluate('''async()=>{
          const old=G.S.clash, at=G.atlas('horus'), pix=at.pix, seen=[], hp=clawSample.p.hp;
          at.pix=function(row,...args){seen.push(row);return pix.call(this,row,...args);};
          G.S.clash=async()=>{for(let i=0;i<90;i++){
            G.clk.ui+=1/60;G.world.draw(G.wg);
          }return true;};
          try{return {win:await G.LATE.clash(G.S,{a:'fool',b:'horus',time:4}),seen,hp:clawSample.p.hp===hp,
            errors:G.dbg.events.filter(v=>/error/.test(v.type))};}
          finally{G.S.clash=old;at.pix=pix;}
        }''')
        check('荷鲁斯连按J对抗用自身攻击行且不附加伤害', qte['win'] and qte['hp'] and 'attack' in qte['seen'] and not qte['errors'], qte)
        check('页面及生产循环无错误', not errors and not result['errors'], dict(page=errors, loop=result['errors']))
        browser.close()
    report = dict(ok=all(c['ok'] for c in checks), checks=checks, errors=errors, rows=rows)
    (out / 'test_p3_claw_combo.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f"{sum(c['ok'] for c in checks)}/{len(checks)} 通过", flush=True)
    return not report['ok']


if __name__ == '__main__':
    sys.exit(main())
