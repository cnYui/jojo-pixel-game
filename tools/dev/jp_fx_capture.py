"""本机无头浏览器逐角色截图；原始 PNG 和逐帧证据写到仓库外。"""
import argparse
import functools
import http.server
import json
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PARTS = {3:('', ['jotaro','kakyoin','avdol','polnareff','joseph','iggy','polnareff_kid','jotaro_kid']),
         4:('第四部/游戏/', ['josuke','jotaro4','okuyasu','fin_okuyasu','koichi','koichi_act2','koichi_act3','rohan','joseph_old','mikitaka','yuya','shigechi','harvest','hayato']),
         5:('第五部/游戏/', ['giorno'])}


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--part',type=int,choices=[3,4,5],required=True)
    parser.add_argument('--out',type=Path,default=Path('D:/CodeWorkSpace/jojo-fx-jp-20261205/shots'))
    parser.add_argument('--actors',help='只复拍指定角色，逗号分隔；保留同目录其他角色报告')
    args=parser.parse_args(argv)
    folder,roster=PARTS[args.part]
    out=args.out / f'第{args.part}部'
    out.mkdir(parents=True,exist_ok=True)
    if args.actors:
        selected=args.actors.split(',')
        if any(cid not in roster for cid in selected):
            raise ValueError('指定角色不在本部截图名单中')
        roster=selected
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(QuietHandler,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    report={'part':args.part,'errors':[],'actors':{},'warnings':{}}
    if args.actors and (out/'report.json').exists():
        report=json.loads((out/'report.json').read_text(encoding='utf-8'))
        report['errors']=[]
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=True,args=['--autoplay-policy=no-user-gesture-required'])
            page=browser.new_page(viewport={'width':1280,'height':720})
            page.on('pageerror',lambda e:report['errors'].append(str(e)))
            page.on('console',lambda m:report['errors'].append(m.text) if m.type=='error' else None)
            # 保留生产入口的全部脚本和加载顺序，只隔离标题和剧情的自动启动。
            page.route('**/main.js',lambda route:route.fulfill(status=200,body=''))
            page.goto(f'http://127.0.0.1:{server.server_port}/{folder}index.html?autotest=1')
            page.add_script_tag(path=str(ROOT/'tools/dev/jp_fx_scene.js'))
            if args.part==4:
                # 只在夹具页面导出训练场原有配装函数，客串角色的 U 直接使用生产实现。
                modes=(ROOT/'第四部/游戏/story/p4_modes.js').read_text(encoding='utf-8')
                page.add_script_tag(content=modes.replace('function setKit(a, act) {','window.__jpActorKit=actorKit; function setKit(a, act) {'))
                sounds=(ROOT/'第四部/游戏/story/p4_ch5_fights.js').read_text(encoding='utf-8')
                page.add_script_tag(content=sounds.replace('R.ripple = ripple;', 'R.ripple = ripple;window.__jpDarkLayer=darkLayer;'))
            report['setup']=page.evaluate('(p)=>JPFxTest.init(p)',args.part)
            def step(n=1):page.evaluate('(n)=>JPFxTest.step(n)',n)
            def snap(name):
                state=page.evaluate('()=>{G.render();return JPFxTest.snapshot();}')
                page.screenshot(path=str(out/(name+'.png')))
                return state
            for cid in roster:
                row={}
                report['actors'][cid]=row
                row['kit']=page.evaluate('(c)=>JPFxTest.reset(c)',cid)
                page.evaluate('JPFxTest.attack()')
                for _ in range(90):
                    step()
                    if page.evaluate('JPFxTest.snapshot().damage>0'):break
                step(3);row['j']=snap(cid+'_01_J命中')
                page.evaluate('(c)=>JPFxTest.reset(c)',cid)
                row['rushEntered']=page.evaluate('JPFxTest.holdStart()')
                step(5);row['hold']=snap(cid+'_02_按住J')
                page.evaluate("G.input.release('attack')")
                if not row['kit']['special'] and args.part!=5:
                    row['specialSkipped']='原角色没有通用 U；剧情专用操作不新增伤害或演出'
                    print(cid,'J',row['j']['damage'],'连打',row['rushEntered'],'无通用U',flush=True)
                    continue
                page.evaluate('(c)=>JPFxTest.reset(c)',cid)
                page.evaluate('JPFxTest.special()')
                for _ in range(90):
                    step()
                    if page.evaluate('!!G.uifx.cut && G.uifx.cut.t>.30'):break
                row['cutin']=snap(cid+'_03_U切入')
                page.evaluate("G.input.release('special')")
                for _ in range(120):
                    step()
                    if page.evaluate('!G.uifx.cut'):break
                middle_frames={'avdol':8,'kakyoin':12,'polnareff':8,'joseph':8,'joseph_old':8,'iggy':6,'koichi':5,'okuyasu':12,'fin_okuyasu':8}.get(cid,30)
                step(middle_frames);row['middle']=snap(cid+'_04_U中段')
                for _ in range(180):
                    step()
                    if cid in ['jotaro','josuke','giorno']:
                        finished=page.evaluate("JPFxTest.snapshot().hits.some(h=>h.fx==='finisher'||['ko_hit','punch_heavy'].includes(h.sfx))")
                    else:
                        finished=page.evaluate("JPFxTest.snapshot().hits.some(h=>h.dmg>=16)")
                    if finished:break
                row['finish']=snap(cid+'_05_U终结')
                step(280);row['end']=page.evaluate('JPFxTest.snapshot()')
                print(cid,'J',row['j']['damage'],'连打',row['rushEntered'],'U',row['end']['damage'],flush=True)
            report['warnings']={}
            warning_keys=[] if args.part==5 else ['OK_ERASE','RH_DOOR','KQ_PUNCH'] if args.part==4 else ['MR_FLAME_JET','HG_SPLASH','HG_SPLASH_W6']
            for key in warning_keys:
                if not page.evaluate('(k)=>!!G.MOVES[k]',key):continue
                page.evaluate('(c)=>JPFxTest.reset(c)',roster[0])
                page.evaluate('(k)=>JPFxTest.warn(k)',key);step(15)
                report['warnings'][key]=snap('敌人_'+key)
            report['checks']=[]
            for cid,row in report['actors'].items():
                states=[v for v in row.values() if isinstance(v,dict) and 'missingImg' in v]
                checks={
                    '普通攻击命中或原角色无攻击':row['j']['damage']>0 or not row['kit']['attack'],
                    '原有连打可以进入':not row['kit']['rush'] or row['rushEntered'],
                    '原有U显示切入字条':not row['kit']['special'] or bool(row.get('cutin',{}).get('cut') and row.get('cutin',{}).get('skill')),
                    '无缺图、缺字、拳击动作回退或循环异常':all(not(s['missingImg'] or s['missingGlyph'] or s['boxingFallbacks'] or s['events']) for s in states),
                }
                if cid=='fin_okuyasu':
                    sounds={w['word'] for w in row['hold']['wordLog']}
                    checks['终章亿泰连打使用拳击拟声']='バキィ' in sounds and not any(w.startswith('オラ') for w in sounds)
                report['checks'].extend({'actor':cid,'name':k,'ok':v} for k,v in checks.items())
            report['checks'].append({'name':'敌人预警无缺图、缺字或拳击动作回退','ok':all(not(s['missingImg'] or s['missingGlyph'] or s['boxingFallbacks']) for s in report['warnings'].values())})
            if args.part in [3,4]:
                labels=page.evaluate('''()=>{
                    const labels=[],font=G.f16,draw=font.draw;
                    G.ui.startQte({type:'mash',label:'连按 J！DORARARA！',time:1});
                    font.draw=function(g,text,...rest){labels.push(text);return draw.call(this,g,text,...rest);};
                    G.render();font.draw=draw;G.ui.finishQte(G.ui.qte,true);
                    return {labels,missing:[...G.dbg.missingGlyph]};
                }''')
                report['qte']=labels
                report['checks'].append({'name':'按键教学保留中文而喊字显示日文','ok':any('连按 J' in t and 'ドラララ' in t for t in labels['labels']) and not labels['missing']})
            browser.close()
    finally:
        server.shutdown()
        (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(out,'控制台错误',len(report['errors']),flush=True)
    return 1 if report['errors'] or any(not c['ok'] for c in report.get('checks',[])) else 0


if __name__=='__main__':
    raise SystemExit(main())
