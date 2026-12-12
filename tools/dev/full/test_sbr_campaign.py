"""从第七部标题实测买补给、选路、五拍竞速、三段战斗、存档恢复及结局。"""
from argparse import ArgumentParser
from pathlib import Path
import json

from playwright.sync_api import sync_playwright
from test_enemy_ultimate import BOOT, ROOT


def check(browser, out):
    page = browser.new_page(viewport={'width': 960, 'height': 540}, has_touch=True)
    errors = []
    navigation_aborts = []
    navigating = False
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda e: errors.append(e.text[:240]) if e.type == 'error' else None)
    def failed(request):
        # 主动刷新时上一页的音频流会被浏览器撤销，需与素材解码或正常游戏中的加载失败区分。
        detail=[request.url[:165],request.failure]
        if navigating and request.url.startswith('blob:') and request.failure=='net::ERR_ABORTED':
            navigation_aborts.append(detail)
        else:
            errors.append(detail)
    page.on('requestfailed', failed)
    ev = page.evaluate

    def step(n):
        ev('n=>stepGame(n)', n)

    def key(name, n=2):
        page.keyboard.down(name)
        step(n)
        page.keyboard.up(name)

    def state():
        return ev("G.store.get('tour-v1',null)")

    def healthy():
        assert not errors, errors
        assert not ev('fightEvents.length'), ev('fightEvents')

    def shot(name):
        page.screenshot(path=out/(name+'.png'))

    local_music = all((ROOT / '第七部/游戏/data/themes' / f'{key}.js').is_file()
                      for key in ('johnny', 'continued'))

    def load():
        nonlocal navigating
        navigating=True
        page.goto((ROOT/'第七部/游戏/index.html').as_uri()+'?autotest=1'+('&themes=johnny,continued' if local_music else ''))
        navigating=False
        page.wait_for_function('window.G?.booted', timeout=18000)
        ev(BOOT)
        step(15)
        healthy()
        assert ev('G.ui.menu.options[1]')=='海岸对决'

    def view(mode):
        page.wait_for_function("v=>document.querySelector('#sbr-tour')?.dataset.view===v",arg=mode,timeout=4500)
        page.wait_for_timeout(55)
        healthy()
        assert ev("getComputedStyle(document.getElementById('tc')).display==='none'")

    def enter(mode):
        key('Enter')
        for _ in range(50):
            step(5)
            if ev('!!document.querySelector("#sbr-tour")'):
                break
            page.wait_for_timeout(16)
        view(mode)

    def tap(x, y):
        pos=ev("""([x,y])=>{
           const box=document.getElementById('sbr-tour').getBoundingClientRect();
           return G.rot ? [box.right-y*box.width/360,box.top+x*box.height/640] :
                          [box.left+x*box.width/640,box.top+y*box.height/360];
        }""",[x,y])
        page.touchscreen.tap(*pos)
        page.wait_for_timeout(32)

    def race(leg):
        view('race')
        for beat,centre in enumerate((.57,.67,.49,.62,.54)):
            page.wait_for_function("i=>Number(document.querySelector('#sbr-tour').dataset.beat)===i",
                                   arg=beat,timeout=4000)
            page.wait_for_timeout(round(1450*centre)-30)
            if beat%2:
                page.keyboard.press('j')
            else:
                tap(303,281)
            if beat==1:
                shot(f'race-{leg}')
        page.wait_for_function("Number.isInteger(G.store.get('tour-v1',null)?.pending?.beats)",timeout=3500)
        shot(f'race-{leg}-finish')
        run=state()
        assert run['pending']['beats']==5,run
        return run

    def wait_battle():
        for _ in range(110):
            step(10)
            if ev('G.world.combat && !!G.world.fight?.boss && !G.world.cine && !G.ui.blocking()'):
                break
            page.keyboard.press('Enter')
            page.wait_for_timeout(10)
        healthy()
        assert ev('G.world.combat && !!G.world.fight?.boss')
        assert ev('G.audio.name') == ('theme_johnny' if local_music else 'battle'), ev('G.audio.name')

    def fight(leg):
        wait_battle()
        assert not ev("document.getElementById('rot').classList.contains('sbr-active')")
        shot(f'fight-{leg}')
        assert not ev("G.uifx.misc.some(x=>x.kind==='tbc')"),'上段的章末箭头未收回'
        assert ev('G.world.fight.id')==['p7_ch01_duel','sbr_desert_duel','sbr_coast_duel'][leg]
        # 全程只向页面发送正常输入。第二段专心防守，按生存时间判胜。
        if leg==1:
            page.keyboard.down('l')
        for _ in range(330):
            data=ev("""()=>{
              const w=G.world,b=w.fight?.boss,p=w.player;
              return {done:!w.combat||!b||b.hp<=0,hp:p.hp,energy:p.energy,dir:p.facing,
                      dx:b?.x-p.x,dy:b?.y-p.y,casting:!!w.cine,move:p.state};
            }""")
            if data['done']:
                break
            assert data['hp']>0, data
            if leg==1:
                step(15)
            elif data['casting']:
                step(10)
            elif abs(data['dy'])>=5:
                key('s' if data['dy']>0 else 'w',5)
            elif data['energy']>=100:
                key('u')
                step(8)
            elif abs(data['dx'])>90 or data['dir']*data['dx']<0:
                key('d' if data['dx']>0 else 'a',7)
            else:
                key('j',3)
                step(5)
        else:
            raise AssertionError(data)
        if leg==1:
            page.keyboard.up('l')
        print('combat',leg,data,flush=True)
        ending=False
        for _ in range(130):
            step(12)
            if not ending and ev("G.uifx.misc.some(m=>m.kind==='tbc' && m.frozen)"):
                if local_music:
                    assert ev("G.audio.name==='theme_continued'")
                ending=True
                shot(f'tbc-{leg}')
            if ev("!!document.getElementById('sbr-tour')"):
                break
            healthy()
        assert ending
        view('end' if leg==2 else 'result')
        shot(f'result-{leg}')
        saved=state()
        assert saved['stage']==leg+1 and saved['pending'] is None
        assert saved['history'][leg]['hp']==data['hp'],(data,saved['history'][leg])
        assert saved['history'][leg]['beats']==5
        assert saved['rivals'][0]['time']>0 and saved['history'][leg]['reward']>0
        assert ev("SBRTour.valid(G.store.get('tour-v1',null))")
        return saved

    load()
    assert ev('G.ui.menu.options[0]')=='赛马赛季'
    enter('board')
    shot('board-0')
    tap(500,103)
    purchased=state()
    assert purchased['water']==3 and purchased['money']==28,purchased
    tap(70,310)
    step(22)
    assert ev("G.scene.name==='title'")
    load()
    enter('board')
    assert state()==purchased
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Enter')
    page.keyboard.press('Enter')
    checkpoint=race(0)
    assert checkpoint['pending']['id']=='reef' and checkpoint['money']==20
    # 刷新后直接进入对应战斗，不能再扣票钱，也不能丢失已经完成的节奏奖励。
    load()
    assert ev('G.ui.menu.options[0]')=='继续赛马'
    key('Enter')
    first=fight(0)
    assert first['money']==20+first['history'][0]['reward']
    tap(480,319)
    view('board')
    for y in (143,181,220):
        tap(503,y)
    shot('board-1')
    tap(90,159)
    tap(515,315)
    second=race(1)
    assert second['pending']['id']=='dune'
    tap(320,320)
    fight(1)
    page.keyboard.press('Enter')
    view('board')
    tap(495,103)
    tap(498,143)
    tap(498,220)
    shot('board-2')
    tap(94,110)
    tap(500,310)
    race(2)
    page.keyboard.press('Enter')
    final=fight(2)
    ending=ev("SBRTour.ending(G.store.get('tour-v1',null))")
    assert ending['id'] in {'champion','bond','backer','finish'},ending
    assert (ending['id']=='champion')==(final['history'][-1]['rank']==1)
    assert len(final['history'])==3
    assert final['time']==sum(row['seconds'] for row in final['history'])
    tap(130,322)
    step(20)
    load()
    assert ev('G.ui.menu.options[0]')=='赛季结局'
    enter('end')
    assert state()==final
    tap(490,320)
    view('board')
    assert state()==ev('SBRTour.create()')
    page.set_viewport_size({'width':390,'height':844})
    step(15)
    page.wait_for_function('G.rot')
    page.wait_for_timeout(140)
    shot('portrait')
    tap(495,102)
    assert state()['water']==3
    tap(90,215)
    tap(480,314)
    view('race')
    assert state()['pending']['id']=='pier'
    page.keyboard.press('Escape')
    step(25)
    assert ev("G.scene.name==='title'")
    healthy()
    page.close()
    return {'save':final,'ending':ending,'errors':errors,'navigationAborts':navigation_aborts}


if __name__=='__main__':
    ap=ArgumentParser()
    ap.add_argument('--out',type=Path,default=ROOT/'tools/_playtest/sbr-season')
    out=ap.parse_args().out
    out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        report=check(browser,out)
        browser.close()
    (out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    print(report['ending'],flush=True)
