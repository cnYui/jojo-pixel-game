"""从本地标题用按键打完试玩关。额外检查真实胜负、重试、手机触控和音乐起播。"""
import base64
import json
import subprocess
from argparse import ArgumentParser
from pathlib import Path

from playwright.sync_api import sync_playwright
from test_enemy_ultimate import ROOT, BOOT

TRIALS = [('第一部', 1, 'jonathan'), ('第二部', 2, 'joseph'), ('第七部', 7, 'johnny')]


def check(browser, title, part, music, out, touch, video, check_music):
    options = dict(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True) if touch else dict(viewport={'width':960,'height':540})
    page = browser.new_page(**options)
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda e: errors.append(e.text[:240]) if e.type=='error' else None)
    page.on('requestfailed',lambda r: errors.append(r.url[:180]))
    url = (ROOT/title/'游戏/index.html').as_uri()
    page.goto(url+'?autotest=1'+('&themes='+music+',continued' if check_music else ''))
    page.wait_for_function('window.G?.booted',timeout=15000)
    ev = page.evaluate
    ev(BOOT)
    ev("""()=>{
      window.tracks=[];window.coda=[];window.supers=0;window.casts=[];
      const play=Audio.prototype.play;
      Audio.prototype.play=function(){tracks.push(this);return play.call(this)};
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.buffer?.duration>10&&this.buffer.duration<12)coda.push(this.loop);
        return start.apply(this,args);
      };
    }""")
    recording = False

    def step(n):
        if video and recording:
            frames=ev("""async n=>{
              const out=[];
              for(let i=0;i<n;i++){
                await stepGame(1);
                if((window.captureIndex=(window.captureIndex||0)+1)%2===0)
                    out.push(G.screen.toDataURL('image/png').split(',')[1]);
              }
              return out;
            }""",n)
            for frame in frames:
                video.stdin.write(base64.b64decode(frame))
        else:
            ev('n=>stepGame(n)',n)

    def key(k,n=2):
        page.keyboard.down(k)
        step(n)
        page.keyboard.up(k)

    def shot(name):
        page.screenshot(path=out/f'p{part}-{name}.png')

    def state():
        return ev("""()=>{
          const w=G.world,c=w.fight,p=w.player,b=c?.boss;
          return {on:w.combat,hp:p.hp,energy:p.energy,dir:p.facing,move:p.state,
            dx:b?.x-p.x,dy:b?.y-p.y,bhp:b?.hp,reads:c?.data.reads,ult:!!w.cine};
        }""")

    step(12)
    if not touch:
        shot('title')
    if part==7:
        # 第七部首项是多段赛季，旧的海岸对决仍可直接从标题进入。
        assert ev("G.ui.menu.options[1]")== '海岸对决'
        key('ArrowRight')
    key('Enter')
    for _ in range(90):
        step(12)
        if ev("G.world.combat && !!G.world.fight?.boss && !G.world.cine && !G.ui.blocking()"):
            break
        page.keyboard.press('Enter')
        page.wait_for_timeout(12)
    assert ev('G.world.combat && !!G.world.fight?.spec.skills') and not errors,errors
    assert ev('G.world.player.stand==null && !!G.world.fight.spec.skills')
    if check_music:
        assert ev("G.audio.name")=='theme_'+music
        page.wait_for_function("tracks.some(a=>!a.paused && a.currentTime>.05)",timeout=6000)
    ev("""()=>{const c=G.world.fight;
      c.on('enemyUltimate',({name})=>casts.push(name));
      c.on('special',()=>supers++);
    }""")
    if touch:
        ev("G.touch.setOn(true)")
        step(5)
        if part==2:
            for _ in range(60):
                if ev('!!G.world.fight.boss.tele'):
                    break
                step(3)
        page.locator('.tc-i').tap(timeout=3000)
        step(3)
        assert ev("G.world.player.atk?.slot==='technique'")
        if part==1:
            assert state()['energy']>36
        if part==2:
            assert state()['reads']==1
        shot('touch')
        step(31)
        page.locator('.tc-k').tap(timeout=3000)
        step(2)
        assert state()['move']=='dodge'
        assert not errors and not ev('fightEvents.length'),errors
        page.close()
        return {'touch':True}

    shot('fight')
    recording=True
    maxhp=state()['bhp']
    if part==1:
        key('i',82)
        assert state()['energy']==100
    elif part==2:
        for _ in range(65):
            if ev("!!G.world.fight.boss.tele"):
                break
            step(3)
        key('i',11)
        key('j',10)
        assert state()['reads']==1 and state()['bhp']<maxhp
    else:
        key('i',24)
        assert ev("G.world.shots.some(s=>s.owner===G.world.player)")
    shot('skill')
    for i in range(200):
        s=state()
        if not s['on'] or not s['bhp'] or not s['hp']:
            break
        if s['ult']:
            step(10)
        elif abs(s['dy'])>=5:
            key('s' if s['dy']>0 else 'w',5)
        elif s['energy']>=100 and not ev('supers'):
            key('u')
            step(10)
            if state()['ult']:
                shot('cutin')
                step(85)
                shot('ultimate')
        elif abs(s['dx'])>(90 if part==7 else 26) or s['dir']*s['dx']<0:
            key('d' if s['dx']>0 else 'a',7)
        else:
            key('j',3)
            step(5)
    won=state()
    assert won['bhp']==0 and won['hp']>0 and ev('supers')==1,(won,errors)
    for _ in range(55):
        step(12)
        if ev("G.battleScore.endingRun===G.runId && (!G.battleScore.themes.theme_continued || G.audio.name==='theme_continued')"):
            break
    step(24)
    shot('ending')
    recording=False
    if check_music:
        page.wait_for_function('coda.length>0',timeout=5000)
        assert ev('coda')==[False]
    assert not errors and not ev('fightEvents.length'),errors

    # 第二次进场保留正常对手和伤害，不注入血量或强制触发大招。
    ev("void G.playFrom(0)")
    for _ in range(95):
        step(10)
        if ev('G.world.combat && !!G.world.fight?.boss && !G.world.cine && !G.ui.blocking()'):
            break
        page.keyboard.press('Enter')
        page.wait_for_timeout(12)
    ev("void G.world.fight.on('enemyUltimate',({name})=>casts.push(name))")
    key('p')
    step(12)
    assert ev("G.ui.menu?.options[0]==='继续'")
    key("Enter")
    step(12)
    key('l',6)
    assert state()['move']=='guard'
    key('w',14)
    assert state()['dy']>0
    key('s',14)
    # 抵挡开场数次普通攻击，保留足够生命值观察完整的敌方蓄力。
    key('l',146)
    captured=False
    for _ in range(105):
        step(25)
        if not captured and ev('casts.length'):
            shot('enemy')
            captured=True
        if ev("G.ui.menu?.options?.length"):
            break
    assert captured and state()['hp']==0 and ev("G.ui.menu.options[0]==='再来一次'"),(state(),errors,ev("[casts,G.ui.menu?.options, G.world.fight?.boss?.energy]"))
    step(21)
    key('Enter')
    for _ in range(35):
        step(9)
        if ev("G.world.combat && G.world.player.hp>0 && !G.ui.blocking()"):
            break
    result=state()
    assert result['hp']==130 and result['bhp']==maxhp and ev('G.world.fight.attempt')==1
    assert not errors and not ev('fightEvents.length'),errors
    info={'part':part,'heroHP':won['hp'],'bossHP':won['bhp'],'enemySpecial':ev('casts'),'retry':True,
          'special':ev('supers'),'music':music if check_music else None,'ending':ev('coda')}
    page.close()
    return info


def main():
    parser=ArgumentParser()
    parser.add_argument('--out',type=Path,default=ROOT/'tools/_playtest/episodes-final')
    parser.add_argument('--video',action='store_true')
    parser.add_argument('--music',action='store_true')
    args=parser.parse_args()
    out=args.out
    out.mkdir(exist_ok=True,parents=True)
    report=[]
    video=None
    if args.video:
        video=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate','30','-c:v','png',
            '-i','pipe:0','-vf','scale=1280:720:flags=neighbor','-c:v','libx264','-threads','3','-crf','15',
            '-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'duels.mp4')],stdin=subprocess.PIPE)
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch()
            for game in TRIALS:
                stats=check(browser,*game,out,False,video,args.music)
                stats.update(check(browser,*game,out,True,None,args.music))
                report.append(stats)
                print(stats,flush=True)
            browser.close()
    finally:
        if video:
            video.stdin.close()
            assert video.wait()==0
    (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')


if __name__=='__main__':
    main()
