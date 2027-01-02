"""用实战和固定训练靶检查石之海的按键、图集、判定和换波。"""
from argparse import ArgumentParser
from pathlib import Path
from playwright.sync_api import sync_playwright
from game_server import serve
from test_enemy_ultimate import ROOT, open_game


def step(page, n):
    page.evaluate("n=>stepGame(n)", n)


def until_combat(page, boss=None):
    for _ in range(140):
        step(page, 10)
        if page.evaluate("""id=>G.world.combat && !!G.world.fight?.boss && !G.world.cine &&
             !G.ui.blocking() && (!id||G.world.fight.boss.cid===id)""", boss):
            return
        page.keyboard.press("Enter")
        page.wait_for_timeout(10)
    raise AssertionError(page.evaluate("({id:G.world.fight?.id, boss:G.world.fight?.boss?.cid, events:fightEvents.slice(-4)})"))


def key(page, name):
    page.keyboard.down(name)
    step(page, 2)
    page.keyboard.up(name)


def practice(page, hero):
    page.evaluate("hero=>{G.startPractice(hero)}", hero)
    until_combat(page)
    assert page.evaluate("G.world.player.cid") == hero
    # 检查实际传给画布的源图区域，防止恢复成固定截取左上角的 32 像素。
    assert page.evaluate("""()=>{
        const face=G.image(G.D.hudFaces[G.world.player.cid].image);
        const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
        const original=g.drawImage;
        let complete=false;
        g.drawImage=function(image,...args){
          if(image===face)complete=args.length===4 ||
              (args.length===8 && args[0]===0 && args[1]===0 && args[2]===face.width && args[3]===face.height);
          return original.call(this,image,...args);
        };
        G.hud.drawLeader(g,G.world.player,0);
        return complete && face.width>0;
    }"""),hero
    page.evaluate("""()=>{const c=G.world.fight;c.boss.x=c.player.x+32;c.boss.y=c.player.y}""")


def check_hero(page, hero, out):
    practice(page,hero)
    if hero=="jolyne":
        step(page,790)
        assert page.evaluate("G.world.fight.boss.energy===0 && G.world.hazards.length===0")
    if hero=="weather":
        # 12-18 起他的 I 是蓄力后随机出一种天气（不再是吹散子弹）；固定抽到“狂风”，结果才可重复
        page.evaluate("()=>{window.realRandom=Math.random;Math.random=()=>0}")
    if hero=="jotaro" or hero=="ff":
        page.evaluate("G.world.fight.boss.x=G.world.player.x+80")
    key(page,"i")
    step(page,11)
    page.screenshot(path=out/f"i-{hero}.png")
    if hero=="jolyne":
        assert page.evaluate("G.world.fight.boss.rootT>0")
    if hero=="anasui":
        # 12-18 起第一下 I 是潜地，再按一下破土才伤人
        assert page.evaluate("G.world.fight.data.diver?.active && G.world.player.untargetable && !G.world.fight.data.hits")
        key(page,"i")
    if hero=="ff":
        assert page.evaluate("G.world.shots.filter(s=>s.side==='player').length===3")
    if hero=="ermes":
        assert page.evaluate("!!G.world.fight.data.sticker")
        # 第二下要等技能冷却转完；冷却时长从游戏里读，平衡调整后不用再改这里
        step(page,page.evaluate("Math.ceil((G.world.player.mem.skillUntil-G.world.fight.t)*60)+2"))
        assert page.evaluate("!!G.world.fight.data.sticker"),'贴纸在冷却转完前就掉了，第二下永远合不上'
        page.evaluate("G.world.fight.boss.x=245")
        key(page,"i")
        step(page,14)
        assert page.evaluate("!G.world.fight.data.sticker && G.world.fight.data.hits===2")
    step(page,90)
    stats=page.evaluate("""()=>{const c=G.world.fight;return [c.data.hits,c.data.damage,c.player.hp,c.player.maxHp,c.boss.energy]}""")
    print(hero,stats,flush=True)
    assert stats[0]>0 and stats[1]>0 and stats[4]==0
    if hero=="weather":
        page.evaluate("()=>{Math.random=realRandom}")
        assert page.evaluate("G.world.fight.data.lastWeatherKind==='gale'") and stats[2]==stats[3]
    if hero=="anasui":
        assert stats[:2]==[1,30] and page.evaluate("!G.world.player.untargetable && G.world.player.alpha===1")


def main():
    ap=ArgumentParser()
    ap.add_argument("--out",type=Path,default=ROOT/"tools/_playtest/p6-combat")
    args=ap.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    server = serve(ROOT)
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch()
            page,errors=open_game(browser,"http://127.0.0.1:%d/"%server.server_port,"第六部")
            # 训练场不开放安波里欧；狂风暴雨要通到第 13 章才解锁，这里直接解开
            page.evaluate("G.store.set('p6-heavy-weather',true)")
            for hero in page.evaluate("Object.keys(G.P6_ROSTER).filter(id=>id!=='emporio')"):
                check_hero(page,hero,args.out)
                assert not errors,errors
            practice(page,"jolyne")
            page.evaluate("G.touch.setOn(true)")
            step(page,5)
            page.locator(".tc-i").click(timeout=2500)
            step(page,13)
            assert page.evaluate("G.world.player.atk?.slot==='technique' && G.world.fight.data.hits>0")
            page.screenshot(path=args.out/"touch-technique.png")
            page.evaluate("void G.playFrom(3)")
            until_combat(page)
            page.evaluate("""()=>{
                G.touch.setOn(true);
                const c=G.world.fight;
                c.data.catch.time=.96;c.player.x=c.data.catch.x;
            }""")
            step(page,4)
            assert page.locator(".tc-e i").inner_text()=="接球"
            # 按钮能按时一直放大缩小，Playwright 等不到它“静止”。先确认它露在最上面，再直接按
            assert page.evaluate("""()=>{const r=document.querySelector('.tc-e').getBoundingClientRect();
                return !!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.tc-e')}""")
            page.locator(".tc-e").click(timeout=2500,force=True)
            step(page,4)
            assert page.evaluate("G.world.fight.data.catch.count===1")
            assert not errors,errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__=="__main__":
    main()
