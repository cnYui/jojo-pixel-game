"""在正式入口穷举第三部大招切入、检查字形，并导出三倍像素验收动图。"""
import argparse
import base64
import io
import json
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools'))
import playtest

NAMES = {
    'jotaro': 'スタープラチナ', 'kakyoin': 'エメラルドスプラッシュ',
    'avdol': 'クロスファイヤーハリケーン', 'polnareff': 'シルバーチャリオッツ',
    'joseph': 'ハーミットパープル', 'iggy': 'ザ・フール',
}
PROMPTS = {
    '星之指：U': 'スターフィンガー', '抱住他跳窗：U': 'スタープラチナ',
    '念写：U → 柏油方向': 'ハーミットパープル', '汽油打火！U 挖地': 'スタープラチナ',
    '骷髅张嘴！U 反吸': 'スタープラチナ', '用它没见过的招！U 射出剑身': 'シルバーチャリオッツ',
}
STANDS = dict(NAMES, jotaro='スタープラチナ', kakyoin='ハイエロファントグリーン')
TS = 'スタープラチナ・ザ・ワールド'


def expression(source, start):
    # 跳过字符串与注释后配对括号，保留生产对象与回调，避免手抄漏掉剧情大招。
    stack, quote, escaped, i = [], None, False, start
    while i < len(source):
        ch = source[i]
        if quote:
            if escaped:
                escaped = False
            elif ch == '\\':
                escaped = True
            elif ch == quote:
                quote = None
        elif ch in "'\"`":
            quote = ch
        elif source.startswith('//', i):
            i = source.find('\n', i)
            if i < 0:
                break
            continue
        elif source.startswith('/*', i):
            i = source.index('*/', i) + 2
            continue
        elif ch in '({[':
            stack.append(ch)
        elif ch in ')}]':
            stack.pop()
            if not stack:
                return source[start:i + 1]
        i += 1
    raise AssertionError('大招表达式没有闭合')


def story_cases(baseline=False):
    rows = []
    for file in sorted((ROOT / 'story').glob('*.js')):
        source = (subprocess.check_output(['git', 'show', 'HEAD:' + file.relative_to(ROOT).as_posix()], cwd=ROOT).decode('utf-8')
                  if baseline else file.read_text(encoding='utf-8'))
        for n, match in enumerate(re.finditer(r'\bspecial\s*:\s*(\{|J\.special\()', source)):
            start = match.end() - 1
            code = expression(source, start)
            if match[1].startswith('J.'):
                code = 'J.special' + code
            cid = {'ch01.js': 'avdol', 'ch04_a.js': 'joseph',
                   'ch09_a.js': 'polnareff', 'ch11.js': 'polnareff'}.get(file.name, 'jotaro')
            actors = ['jotaro', 'joseph', 'kakyoin', 'polnareff'] if file.name == 'ch06_a.js' else [cid]
            for actor in actors:
                rows.append(dict(id=f'{file.stem}_{n}_{actor}', cid=actor, code=code,
                                 source=f'{file.relative_to(ROOT).as_posix()}:{source[:start].count(chr(10)) + 1}'))
    return rows


SETUP = r'''async () => {
  G.dbg.hold=true; G.cancelRun(); G.ui.reset(); G.world.insert=null;
  await Specials.init(); await G.preloadStandRemaster();
  G.setScene({name:'world', update(dt,advancing,wdt){G.ui.update(dt);if(advancing)G.world.update(wdt);},
    drawWorld:g=>G.world.draw(g),drawUI:g=>G.ui.draw(g),drawTop:g=>G.ui.drawTop(g),
    hasPixel:()=>G.world.hasPixel(),drawPixel:(p,l)=>G.world.drawPixel(p,l),
    hasOver:()=>G.world.hasOver(),drawOver:g=>G.world.drawOver(g)});
  window.nameDraws=[];
  const bake=G.Font.prototype.bake;
  G.Font.prototype.bake=function(text,...args){nameDraws.push(String(text));return bake.call(this,text,...args);};
}'''
RESET = r'''async row => {
  G.ui.reset();G.world.insert=null;nameDraws.length=0;
  Specials.reset(row.cid,{dx:80});G.world.player.energy=100;G.hud.on=true;
  const p=G.world.player,c=G.world.fight;c.player=p;c.boss={phaseI:row.phase||0};
  window.nameActor=p;window.namePending=null;
  let special=p.kit.special;
  if(row.kind==='story'){
    const G=window.G,J=G.J25,M=G.MID,cid=row.cid,finaleOra=window.nameFinaleOra;
    special=eval('('+row.code+')');
    // 剧情窗口的机关由各章路线验收；这里只开窗后测试生产 combat.special 切入。
    special={...special,window:()=>true};
    c.spec.kitOverride={[p.cid]:{special}};
  }
  if(row.kind==='sptw'||row.kind==='sptw_ally')special=G.SPTW.kitSpecial;
  if(row.kind==='sptw_story'){
    special=G.SPTW.storyU;c.spec.kitOverride={[p.cid]:{special}};
  }
  if(row.kind==='sptw'||row.kind==='sptw_ally')p.kit={...p.kit,special};
  window.nameSpecial=special;
  if(row.kind==='ally'||row.kind==='sptw_ally')p.team='ally';
  return {title:special?.title||null,name:special?.name||null,prompt:special?.prompt||null,
    label:G.jpFx.skill(special,p)};
}'''
GLYPHS = r'''input => {
  const {text,square=false}=typeof input==='string'?{text:input}:input;
  const problems=[];
  for(const size of [12,16]){
    const font=G.jpFx.font(size===12?G.f12:G.f16,text),meta=font.meta;
    const c=G.mkCanvas(font.img.naturalWidth,font.img.naturalHeight,true);
    c.g.drawImage(font.img,0,0);
    if(square){
      const gl=meta.glyphs[text[0]];
      c.g.clearRect(gl[0],gl[1],gl[2],meta.lh);
      c.g.fillStyle='#fff';
      c.g.fillRect(gl[0]+1,gl[1]+1,gl[2]-2,1);c.g.fillRect(gl[0]+1,gl[1]+meta.lh-2,gl[2]-2,1);
      c.g.fillRect(gl[0]+1,gl[1]+1,1,meta.lh-2);c.g.fillRect(gl[0]+gl[2]-2,gl[1]+1,1,meta.lh-2);
    }
    for(const ch of new Set(text)){
      const gl=meta.glyphs[ch];
      if(!gl){problems.push(size+':fallback:'+ch);continue;}
      if(!ch.trim())continue;
      const pixels=c.g.getImageData(gl[0],gl[1],gl[2],meta.lh).data;
      let count=0,inside=0,minX=gl[2],minY=meta.lh,maxX=-1,maxY=-1;
      for(let y=0;y<meta.lh;y++)for(let x=0;x<gl[2];x++)if(pixels[(y*gl[2]+x)*4+3]){
        count++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      }
      for(let y=minY+1;y<maxY;y++)for(let x=minX+1;x<maxX;x++)if(pixels[(y*gl[2]+x)*4+3])inside++;
      if(!count||(!inside&&maxX-minX>3&&maxY-minY>3))problems.push(size+':empty-or-square:'+ch);
    }
  }
  return problems;
}'''


def frame(page):
    raw = page.evaluate("G.render();G.screen.toDataURL('image/png').split(',')[1]")
    im = Image.open(io.BytesIO(base64.b64decode(raw))).convert('RGB')
    return im.resize((960, 540), Image.Resampling.NEAREST)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--audit', action='store_true')
    parser.add_argument('--gifs', action='store_true')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    rows = [dict(id=cid, cid=cid, kind='kit', expected=name) for cid, name in NAMES.items()]
    rows += [dict(id='ally_' + cid, cid=cid, kind='ally', expected=name) for cid, name in NAMES.items()]
    rows += [dict(id=kind, cid='jotaro', kind=kind, expected=TS) for kind in ['sptw', 'sptw_ally', 'sptw_story']]
    for row in story_cases(args.audit):
        row['kind'] = 'story'
        if row['source'].startswith('story/ch01.js'):
            rows.append(dict(row, id=row['id'] + '_phase0', phase=0, expected=NAMES['avdol']))
            row.update(phase=3, expected='クロスファイヤーハリケーン・スペシャル')
        elif '反光！' in row['code']:
            row['expected'] = STANDS[row['cid']]
        elif "name: '阳光飞踢'" in row['code']:
            row['expected'] = NAMES['polnareff']
        else:
            row['expected'] = next((v for k, v in PROMPTS.items() if k in row['code']), NAMES[row['cid']])
        rows.append(row)
    rows += [dict(id='jail_bars', cid='jotaro', kind='cut', expected=NAMES['jotaro'], title='jail_bars'),
             dict(id='justice_inhale', cid='jotaro', kind='cut', expected='スタープラチナ', title='正义 · 吸雾'),
             dict(id='w6_hg_splash', cid='kakyoin', kind='enemy', expected=NAMES['kakyoin'], title='w6_hg_splash'),
             dict(id='dio_ts', cid='jotaro', kind='enemy', expected='ザ・ワールド', title='dio_ts', portrait='dio'),
             dict(id='time_dio', cid='jotaro', kind='time', expected='ザ・ワールド', title='dio_ts'),
             dict(id='time_jotaro', cid='jotaro', kind='time', expected=TS, title='jotaro_ts'),
             dict(id='roadroller', cid='jotaro', kind='title', expected='ロードローラーだッ！', title='roadroller')]
    results, errors, overview = [], [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 960, 'height': 540})
        # 只导出教学回调以读取原对象，不替换原有动作实现。
        tutorial = (ROOT / 'story/prologue_b.js').read_text(encoding='utf-8').replace(
            '  Object.assign(P, {', '  window.nameFinaleOra=finaleOra;\n  Object.assign(P, {')
        page.route('**/story/prologue_b.js', lambda route: route.fulfill(
            status=200, content_type='application/javascript', body=tutorial))
        if args.audit:
            # 基线从提交内容读取，保证修复后仍可复现修复前的实际切入。
            for relative in ['data/jp_words.js', 'engine/shared/jp_battle_fx.js', 'engine/shared/ui_cards.js',
                             'engine/shared/timestop.js', 'story/ch06_a.js']:
                original = subprocess.check_output(['git', 'show', 'HEAD:' + relative], cwd=ROOT)
                page.route('**/' + relative, lambda route, request, body=original: route.fulfill(
                    status=200, content_type='application/javascript', body=body))
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.type + ': ' + m.text) if m.type in ('warning', 'error') else None)
        page.goto((ROOT / 'index.html').as_uri() + '?autotest=1&touch=0')
        page.wait_for_function('window.G && G.booted')
        page.add_script_tag(path=str(ROOT / 'tools/dev/p5/specials.js'))
        page.evaluate(SETUP)
        for row in rows:
            info = page.evaluate(RESET, row)
            kind = row['kind']
            if kind in ['cut', 'enemy', 'time', 'title']:
                info = dict(title=row['title'], name=None, prompt=None)
            if kind in ['cut', 'enemy']:
                page.evaluate('''row=>{G.uifx.cutin({cid:row.cid,portrait:row.portrait||row.cid,
                  title:row.title,enemy:row.kind==='enemy'}).catch(G.cancelIgnore);}''', row)
            elif kind == 'time':
                page.evaluate("row=>{G.time.stop(G.world.player,{prewarn:false,lines:{start:row.title}}).catch(G.cancelIgnore);}", row)
            elif kind == 'title':
                page.evaluate('row=>{G.uifx.title(row.title).catch(G.cancelIgnore);}', row)
            elif kind in ['ally', 'sptw_ally']:
                page.evaluate('() => {namePending=G.combat.special(nameActor).catch(G.cancelIgnore);}')
            else:
                page.keyboard.press('u')
            for _ in range(30):
                page.evaluate('Specials.step(1)')
                if page.evaluate('!!(G.uifx.cut||G.uifx.ecut||G.jpFx.currentSkill)'):
                    break
            frames, samples, timeline, screenshot = [], [], [], None
            if args.gifs and kind in ['kit', 'sptw']:
                frames.append(frame(page))
            stride = 1 if kind == 'story' else 5
            for n in range(0, 56 if kind == 'story' else 360, stride):
                page.evaluate('(n)=>Specials.step(n)', stride)
                sample = page.evaluate('''()=>{
                  const c=G.uifx.cut||G.uifx.ecut||G.jpFx.currentSkill;
                  return {text:c?.o?.skillText||null,t:c?.t||0,dur:c?.dur||0,
                    phase:G.world.cine?.by==='special-run'?'release':c?'cut':'recovery',cutActive:!!G.uifx.cut,
                    pose:nameActor.stand?.pose,state:nameActor.state,
                    legacyTitles:[...(G.uifx.ecut?.t>.08?[G.uifx.ecut.title]:[]),
                      ...G.uifx.titles.filter(v=>v.t>.12&&v.t<v.total).map(v=>v.key)],
                    drawn:nameDraws.splice(0)};
                }''')
                stage = {k: sample[k] for k in ['phase', 'pose', 'state']}
                if not timeline or any(timeline[-1][k] != stage[k] for k in stage):
                    timeline.append(dict(frame=n, **stage))
                visible = sample['text'] and sample['t'] >= .12 and sample['t'] < sample['dur']
                if (visible or (args.audit and n >= 15)) and screenshot is None:
                    screenshot = frame(page)
                    screenshot.save(args.out / (row['id'] + '.png'))
                    if kind in ['kit', 'sptw']:
                        overview.append((row['id'], screenshot.copy()))
                if n % 5 == 0 and args.gifs and kind in ['kit', 'sptw'] and sample['cutActive']:
                    frames.append(frame(page))
                if sample['drawn'] or sample['text'] or sample['legacyTitles']:
                    samples.append(dict(frame=n, **sample))
                # 剧情切入完成前取消，避免夹具替代真实章节机关；动作另由整章路线回归。
                if kind == 'story' and sample['t'] >= sample['dur'] - .04:
                    break
            texts = sorted({s['text'] for s in samples if s['text']})
            drawn = any(row['expected'] in s['drawn'] for s in samples)
            glyphs = page.evaluate(GLYPHS, row['expected']) if not args.audit else []
            missing = page.evaluate('[...G.dbg.missingGlyph]')
            events = page.evaluate("G.dbg.events.filter(e=>/error|unknown/.test(e.type))")
            kana = bool(re.search(r'[\u3040-\u30ff]', row['expected']))
            # 名称必须伴随正式四段欧拉流程出现，普通与队友大招也须完成收招。
            poses = {s['pose'] for s in timeline if s['phase'] == 'release'}
            ora = row['id'] not in ['jotaro', 'ally_jotaro'] or {'intro', 'dash', 'rush', 'fin'} <= poses
            complete = kind not in ['kit', 'ally', 'sptw', 'sptw_ally', 'sptw_story'] or page.evaluate(
                "nameActor.state==='idle'&&!G.world.cine&&!G.uifx.cut")
            ok = kana and texts == [row['expected']] and drawn and bool(screenshot) and not glyphs and not events and not missing and ora and complete
            results.append(dict(row={k: v for k, v in row.items() if k != 'code'}, before=info,
                                texts=texts, kana=kana, drawn=drawn, glyphs=glyphs, missing=missing, events=events,
                                samples=samples, timeline=timeline, ora=ora, complete=complete, ok=ok))
            (args.out / 'partial.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
            if frames:
                frames[0].save(args.out / (row['id'] + '.gif'), save_all=True, append_images=frames[1:],
                               duration=83, loop=0, disposal=2)
            print(row['id'], json.dumps(texts, ensure_ascii=False), '通过' if ok else '缺失/不符', flush=True)
        # 负向探针确保测试能识别缺字回退和方框，而非只相信字符串存在。
        fallback_detected = bool(page.evaluate(GLYPHS, 'スタープラチナ\ufffd'))
        square_detected = bool(page.evaluate(GLYPHS, dict(text='スタープラチナ', square=True)))
        cancelled = page.evaluate('''()=>{
          const fx=G.jpFx;
          if(!fx.showSkill)return true;
          fx.showSkill({title:'dio_ts'},G.world.player);G.uifx.clear();
          const cleared=!fx.currentSkill;
          fx.showSkill({title:'dio_ts'},G.world.player);G.world.fight=null;G.render();
          const ended=!fx.currentSkill;
          fx.showSkill({title:'dio_ts'},G.world.player);G.cancelRun();G.render();
          return cleared&&ended&&!fx.currentSkill;
        }''')
        browser.close()
    if overview:
        sheet = Image.new('RGB', (960 * 2, 570 * ((len(overview) + 1) // 2)), '#15101f')
        draw = ImageDraw.Draw(sheet)
        for i, (label, im) in enumerate(overview):
            x, y = i % 2 * 960, i // 2 * 570
            sheet.paste(im, (x, y + 30))
            draw.text((x + 12, y + 8), label, fill='white')
        sheet.save(args.out.parent / 'overview-p3.png')
    report = dict(ok=all(r['ok'] for r in results) and not errors and fallback_detected and square_detected and cancelled,
                  results=results, errors=errors, fallback_detected=fallback_detected,
                  square_detected=square_detected, cancelled=cancelled)
    (args.out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f"{sum(r['ok'] for r in results)}/{len(results)}；页面 warning/error {len(errors)}", flush=True)
    return 0 if args.audit or report['ok'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
