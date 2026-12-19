"""浏览器按键通关正篇。读取公开状态来决定按键，不写入剧情进度和战斗属性。"""
import sys
from playwright.sync_api import sync_playwright
from test_enemy_ultimate import ROOT, BOOT

def run(browser,part,start=1):
    out=ROOT/'tools/_playtest'/'journeys'
    out.mkdir(exist_ok=True,parents=True)
    page=browser.new_page(viewport={'width':960,'height':540},has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text[:200]) if e.type=='error' else None)
    ev=page.evaluate
    def shot(name):page.screenshot(path=out/f'{part}-{name}.png')
    def step(n):ev('n=>stepGame(n)',n)
    def key(k,n=2):
        page.keyboard.down(k)
        step(n)
        page.keyboard.up(k)
    def view(v):
        page.wait_for_function('v=>document.querySelector("#continental")?.dataset.view===v',arg=v,timeout=6500)
        page.wait_for_timeout(80)
    def tap(x,y):
        a,b=ev("""([x,y])=>{let r=document.querySelector('#continental').getBoundingClientRect();
            return [r.left+x*r.width/640,r.top+y*r.height/360]}""",[x,y])
        page.touchscreen.tap(a,b)
        page.wait_for_timeout(90)
    def book():return ev("SBRRoad.restore(G.store.get('continental-story-v1',[]))")
    def load():
        page.goto((ROOT/f'第{part}部/游戏/index.html').as_uri()+'?autotest=1')
        page.wait_for_function('window.G?.booted',timeout=25000)
        ev(BOOT)
        step(18)
        shot('title')
        if start==1:key('Enter')
        else:ev("n=>{void G.playFrom(n)}",start-1)
        if part=='七' and start==1:
            for _ in range(90):
                step(8)
                if ev("!!document.querySelector('#continental')"):break
    def state():
        return ev("""()=>{let w=G.world,c=w.fight,b=c?.boss,p=w.player;
          return {on:w.combat,alive:b?.hp>0,hp:p?.hp,e:p?.energy,x:p?.x,bx:b?.x,dy:b?.y-p?.y,bhp:b?.hp,
           coin:c?.data.coin?.x,dir:p?.facing,cap:b?.maxHp,cid:p?.cid,cin:!!w.cine,t:c?.t,step:c?.data.step,broken:c?.data.broken,
           menu:G.ui.menu?.options,view:document.querySelector('#continental')?.dataset.view}}""")
    def health():
        assert not errors and not ev('fightEvents.length'),(errors,ev('fightEvents.slice(0,3)'))
    def fight(num,replay=False):
        for i in range(120):
            step(14)
            if i==5:shot(str(num)+'-card')
            if i==16:shot(str(num)+'-intro')
            if ev("G.world.combat && !!G.world.fight?.boss && !G.world.cine && !G.ui.blocking()"):break
            health()
            page.keyboard.press('Enter')
        health()
        assert ev('G.world.combat'),state()
        rule=ev("G.world.fight.id.split('_').pop()")
        goals={'rescue':[285],'escape':[173,269,393],'prism':[177,273,371],'train':[184,350],'light':[170,255,350]}.get(rule,[])
        shot(str(num)+'-play')
        if num==1 and start==1 and not replay:
            log=book()['log'] if part=='七' else None
            for _ in range(100):
                step(35)
                if state().get('menu'):break
            assert state()['menu'][0]=='再来一次',state()
            shot('retry')
            step(16);key('Enter')
            for _ in range(60):
                step(10)
                if ev('G.world.combat && !!G.world.fight?.boss && !G.world.cine'):break
            assert state()['hp']==130 and ev('G.world.fight.attempt')==1
            if part=='七':assert book()['log']==log
        swapped=False
        for i in range(520):
            s=state()
            if i%20==0:health()
            if s.get('menu') or s.get('view') or not ev('!!G.world.fight'):break
            if s['cin'] or not s.get('alive') or not s['on'] or not s.get('hp'):
                step(20)
                continue
            if i==23:shot(str(num)+'-live')
            x,bx=s['x'],s['bx']
            dx=bx-x
            if rule=='relay' and not swapped and s['t']>1:
                key('q',4);step(18)
                swapped=state()['cid']!=s['cid']
            elif rule=='trade' and s.get('coin') is not None:
                # 先走到金标拾回硬币；不改血量、胜负或赛季账本。
                key('d' if x<s['coin'] else 'a',7)
            elif s['step']<len(goals):
                key('d' if x<goals[s['step']] else 'a',10)
            elif rule in ['rescue','relay']:
                key('l',28)
            elif rule=='sun' or rule=='volcano' and s['bhp']<=s['cap']/2:
                dest=208 if rule=='sun' else 291
                if abs(bx-dest)<31:key('l',12)
                else:key('d' if bx<dest else 'a',9)
            elif s['e']>=100 and not (rule in ['box','flank']):
                key('u',4);step(8)
            elif rule in ['breath','chain','rise'] and not s['broken']:
                key('i',35)
            elif abs(s['dy'])>=5:key('s' if s['dy']>0 else 'w',5)
            elif abs(dx)>(108 if part=='七' else 25) or s['dir']*dx<0:key('d' if dx>0 else 'a',6)
            elif part=='七' and i%12==1:key('i',7)
            else:key('j',3);step(5)
        health()
        assert not ev('!!G.world.fight'),(num,rule,state())
        if rule=='relay':assert swapped
        for j in range(120):
            step(18)
            s=state()
            if s.get('menu') or s.get('view'):break
            page.keyboard.press('Enter')
        print(part,num,rule,s.get('hp'),s.get('menu'),s.get('view'),flush=True)
        health()
        shot(str(num)+'-over')
        if replay:
            assert '返回标题' in (s.get('menu') or []),s
        elif part!='七' or start>1:
            assert '返回标题' in (s.get('menu') or []),s
            if num<len(ev("G.CHAPTERS.map(c=>c.key)")):
                key('Enter')
                if part=='七' and start>1:
                    step(15);ev("n=>{void G.playFrom(n)}",num)
    try:
        load()
        if part=='七' and start==1:
            view('intro');key('Enter');view('camp')
            for n in range(1,10):
                tap(525,232);view('ready')
                before=book()
                tap(300,310);fight(n);view('ready')
                after=book()
                assert after['money']==before['money'] and after['log'][:-1]==before['log'] and after['log'][-1][0]=='battle'
                if n==1:
                    key('Escape');step(15);load();view('ready')
                    assert book()==after
                tap(300,310);view('race')
                if n==4:page.wait_for_timeout(2500)
                if n==9:page.wait_for_timeout(3900)
                for k in range(3):
                    page.wait_for_timeout(700);page.keyboard.press('j')
                view('result');assert len(book()['history'])==n
                tap(155,323);view('port' if n==9 else 'camp')
            tap(140,312);view('end');shot('end')
            assert ev('G.progress.clear && G.progress.max===8')
        else:
            for n in range(start,10 if part=='七' else 11):fight(n)
            if part!='七':assert ev('G.progress.clear && G.progress.max===9')
        assert not ev("G.dbg.missingImg.size"),ev("Array.from(G.dbg.missingImg)")
        if start==1:
            if part=='七':
                tap(509,325);step(18)
            else:
                key('Enter');step(18)
            page.reload()
            page.wait_for_function('window.G?.booted')
            ev(BOOT);step(18)
            assert ev('G.progress.clear && G.progress.max===G.CHAPTERS.length-1')
            assert ev('G.ui.menu.options[0]')==('正篇结局' if part=='七' else '继续')
            before=book() if part=='七' else None
            for _ in range(ev('G.ui.menu.options').index('选择章节')):key('ArrowRight')
            key('Enter');step(18)
            assert '第1章' in ev('G.ui.menu.options[0]')
            key('Enter')
            fight(1,True)
            if before:assert book()==before
            assert ev('G.progress.clear && G.progress.max===G.CHAPTERS.length-1')
        health()
        assert not ev("G.dbg.missingImg.size"),ev("Array.from(G.dbg.missingImg)")
        print('完成',part,ev("Array.from(G.dbg.missingImg||[])")[:25],flush=True)
    except Exception:
        shot('error')
        print('错误',part,state(),errors[:3],ev('fightEvents?.slice(0,3)'),flush=True)
        raise
    finally:page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        for part in sys.argv[1] if len(sys.argv)>1 else '一二七':
            run(b,part,int(sys.argv[2]) if len(sys.argv)>2 else 1)
        b.close()
