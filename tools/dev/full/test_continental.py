"""横贯大陆从标题到纽约港。只通过键盘和触摸输入，不改写赛季状态。"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from test_enemy_ultimate import ROOT, BOOT

def run(browser, out):
    page=browser.new_page(viewport={'width':960,'height':540},has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text[:200]) if e.type=='error' else None)
    page.on('requestfailed',lambda r:errors.append(r.url[-80:]) if not r.url.startswith('blob:') else None)
    ev=page.evaluate
    def shot(name): page.screenshot(path=out/(name+'.png'))
    def step(n): ev('n=>stepGame(n)',n)
    def key(k,n=3):
        page.keyboard.down(k)
        step(n)
        page.keyboard.up(k)
        page.wait_for_timeout(46)
    def view(v):
        try: page.wait_for_function('v=>document.querySelector("#continental")?.dataset.view===v',arg=v,timeout=4000)
        except Exception:
            shot('error')
            print(errors,ev('[G.scene.name,G.ui.menu?.options,document.querySelector("#continental")?.dataset.view]'))
            raise
        page.wait_for_timeout(40)
    def tap(x,y):
        a,b=ev("""([x,y])=>{let r=document.querySelector('#continental').getBoundingClientRect();
            return G.rot?[r.right-y*r.width/360,r.top+x*r.height/640]:[r.left+x*r.width/640,r.top+y*r.height/360]}""",[x,y])
        page.touchscreen.tap(a,b)
        page.wait_for_timeout(65)
    def state(): return ev("SBRRoad.restore(G.store.get('continental-v1',[]))")
    def load(mode):
        page.goto((ROOT/'第七部/游戏/index.html').as_uri()+'?autotest=1')
        page.wait_for_function('window.G?.booted',timeout=20000)
        ev(BOOT)
        step(20)
        shot('title')
        opts=ev('G.ui.menu.options')
        print(opts,flush=True)
        for _ in range(opts.index('横贯大陆')): key('ArrowRight')
        key('Enter')
        for _ in range(80):
            step(6)
            if ev("!!document.querySelector('#continental')"): break
        view(mode)
    def duel(stage):
        tap(362,326)
        view('train')
        key('Enter')
        for _ in range(150):
            step(10)
            if ev('G.world.combat && !!G.world.fight?.boss && !G.world.cine && !G.ui.blocking()'):break
            page.keyboard.press('Enter')
        assert ev('!!G.world.fight?.boss'), errors
        shot('duel-'+str(stage))
        if stage==3:page.keyboard.down('l')
        for _ in range(360):
            d=ev("""()=>{const w=G.world,b=w.fight?.boss,p=w.player;
              return {done:!w.combat||!b||b.hp<=0,hp:p.hp,energy:p.energy,dir:p.facing,
              dx:b?.x-p.x,dy:b?.y-p.y,casting:!!w.cine}}""")
            if d['done']:break
            assert d['hp']>0,d
            if stage==3:step(15)
            elif d['casting']:step(10)
            elif abs(d['dy'])>=5:key('s' if d['dy']>0 else 'w',5)
            elif d['energy']>=100:key('u');step(8)
            elif abs(d['dx'])>90 or d['dir']*d['dx']<0:key('d' if d['dx']>0 else 'a',7)
            else:key('j',3);step(5)
        if stage==3:page.keyboard.up('l')
        for _ in range(100):
            step(12)
            if ev("!!document.querySelector('#continental')"):break
        view('camp')
        assert state()['training'] is not None
    load('intro')
    shot('intro')
    key('Enter')
    view('camp')
    shot('camp')
    tap(453,327)
    view('album')
    tap(468,62)
    for stage in range(10):
        for position in range(2): tap(274,62)
        shot('album-left-'+str(stage))
        for position in range(4):
            tap(370,62)
            if position==1:shot('album-mid-'+str(stage))
        shot('album-right-'+str(stage))
        tap(146,62)
    tap(580,63)
    view('camp')
    tap(86,325)
    view('shop')
    tap(520,125)
    assert state()['water']==4
    shot('shop')
    tap(280,324)
    view('camp')
    for i in range(9):
        if i in [1,3,6]:duel(i)
        if i==3:
            page.set_viewport_size({'width':390,'height':844})
            step(15)
            page.wait_for_function('G.rot')
            page.wait_for_timeout(180)
        if i==4:
            page.set_viewport_size({'width':960,'height':540})
            step(15)
            page.wait_for_function('!G.rot')
            page.wait_for_timeout(180)
        shot('station'+str(i))
        if i==0:key('Enter')
        else:tap(525 if i in [2,5,7] else 313,233)
        view('ready')
        before=state()
        if not i:
            key('Escape')
            step(25)
            load('ready')
            assert state()==before
        tap(310,315)
        view('race')
        if not i:
            key('Escape')
            view('pause')
            tap(150,246)
            view('race')
        if i==3:page.wait_for_timeout(2500)
        if i==8:page.wait_for_timeout(3900)
        for k in range(3):
            page.wait_for_timeout(700)
            if i==0 and k==0:
                key('i')
                assert state()['run']['sprint']
            if k==0:shot('race'+str(i))
            if i%2:tap(303,315)
            else:key('j')
        view('result')
        shot('result'+str(i))
        print(i,state()['history'][-1]['place'],errors,flush=True)
        if i==0:
            tap(356,321)
            view('rank')
            shot('rank')
            tap(186,322)
        tap(156,325)
        view('port' if i==8 else 'camp')
    tap(139,311)
    view('end')
    shot('end')
    assert len(state()['history'])==9
    assert not ev("G.store.get('tour-v1',null)")
    assert not errors,errors
    print(ev("SBRRoad.ending(SBRRoad.restore(G.store.get('continental-v1',[])))"))
    tap(291,324)
    view('reset')
    tap(414,253)
    view('intro')
    assert state()['stage']==0
    page.close()

if __name__=='__main__':
    out=ROOT/'tools/_playtest/continental-all'
    out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        run(browser,out)
        browser.close()
