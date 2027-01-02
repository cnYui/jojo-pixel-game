"""浏览器回归：实战的敌方蓄力、恩雅抓摔和两种时停。"""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import quote

from playwright.sync_api import TimeoutError as PageTimeout, sync_playwright

from game_server import serve

ROOT = Path(__file__).resolve().parents[3]


BOOT = """() => {
    const channel = new MessageChannel();
    const frame = () => new Promise(done => {
      channel.port1.onmessage = done;
      channel.port2.postMessage(0);
    });
    window.stepGame = async (n, mode) => {
      G.dbg.hold = true;
      for (let j = 0; j < n; j++) {
        const c = G.world.fight;
        if (c && mode === 'fog' && !c.data.justiceGrab && !G.time.active) {
          const [lo, hi] = c.spec.arena;
          c.player.x = lo + (hi - lo) * (.33 + Math.sin(c.t * .65) * .17);
          c.player.y = 160 + Math.sin(c.t * .48) * 8;
        }
        G.dbg.tick(1);
        await frame();
      }
    };
    window.fightEvents = [];
    const record = G.dbg.ev;
    G.dbg.ev = function(key, data) {
      if (['justice_lift','justice_slam','dio_stop_strike','timestop','loop_error','startup_error'].includes(key)) {
        fightEvents.push({key,data});
      }
      return record.apply(this, arguments);
    };
}"""


def open_game(browser, url, part=""):
    page = browser.new_page(viewport={"width": 960, "height": 540})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # 少加载一个脚本，页面可能照样能开但缺东西，也可能永远停在加载画面；两种都要当场报出来
    page.on("requestfailed", lambda r: errors.append(f"没加载到 {r.url}：{r.failure}") if "ERR_CONNECTION" in (r.failure or "") else None)
    page.goto(url + (quote(part + "/游戏/") if part else "") + "index.html?autotest=1", wait_until="load")
    assert not any(e.startswith("没加载到") for e in errors), errors
    try:
        page.wait_for_function("() => Boolean(window.G?.booted && G?.enemyUltimate && G?.S?.fight && G?.dbg?.tick)", timeout=35000)
    except PageTimeout:
        stuck = page.evaluate("() => document.getElementById('loading')?.textContent || '加载画面已经消失'")
        raise AssertionError(f"{part or '第三部'}没有启动完。画面停在：{stuck}；页面报错：{errors or '无'}") from None
    page.evaluate(BOOT)
    page.evaluate("G.dbg.hold = true")
    return page, errors


def start_challenge(page, chapter, handler):
    page.evaluate("""([chapter, handler]) => {
      G.playChallenge({chapter, id:'enemy_skills_'+handler, title:'VS', run:G.DEV[handler]});
    }""", [chapter, handler])
    for _ in range(120):
        page.evaluate("stepGame(12)")
        if page.evaluate("G.world.combat && !!G.world.fight?.boss && !G.world.cine"):
            return
        page.keyboard.press("Enter")
        page.wait_for_timeout(12)
    raise AssertionError(page.evaluate("({id:G.world.fight?.id,scene:G.curChapter,fade:G.fadeA})"))


def check_hud(page):
    hud = page.evaluate("""() => {
      const scene = G.world, boss = scene.fight.boss;
      const canvas = document.createElement('canvas');
      canvas.width = G.UW;
      canvas.height = G.UH;
      const g = canvas.getContext('2d');
      const boxes = [], bars = [];
      const box = G.ui.box, fill = g.fillRect;
      G.ui.box = function(ctx, ...args) {
        if (ctx === g) boxes.push(args.slice(0, 4));
        return box.call(this, ctx, ...args);
      };
      g.fillRect = function(...args) {
        if (['#2a1018','#ff5050'].includes(this.fillStyle)) bars.push([this.fillStyle, ...args]);
        return fill.apply(this, args);
      };
      try {
        G.hud.draw(g);
        // 只统计实际敌人的头顶条；场景里仍可另外显示可破坏物的血量。
        const mobBars = scene.enemies().filter(a => a !== boss && a.hp > 0 && a.maxHp && a.visible !== false)
          .map(a => {
            const p = G.cam.w2u(a.x, a.headY(), 0);
            return [Math.round(p.x - 16), Math.round(p.y - 10)];
          });
        G.hud.drawMarks(g);
        return { boxes, bars, mobBars };
      } finally {
        G.ui.box = box;
      }
    }""")
    assert hud["boxes"][0] == [8, 8, 204, 38], hud
    assert not any(x == 8 and right == 204 and y != 8 for x, y, right, _ in hud["boxes"]), hud
    assert [bar for bar in hud["bars"] if bar[0] == "#2a1018"] == [["#2a1018", 218, 26, 204, 7]], hud
    for x, y in hud["mobBars"]:
        assert any(bar[0] == "#ff5050" and bar[1:3] == [x, y] and bar[4] == 3 for bar in hud["bars"]), hud


def enya(browser, url, out):
    page, errors = open_game(browser, url)
    start_challenge(page, "ch5", "ch5Justice")
    page.evaluate("""() => {
      const c=G.world.fight;
      c.player.x=28; c.player.y=132;
      c.on('hit',e=>{if(e.att===c.boss&&e.move.dmg===26) window.fogDamage=e.dmg;});
    }""")
    page.evaluate("stepGame(37)")
    assert page.evaluate("!G.world.fight.data.justiceGrab && G.world.fight.data.justiceExposure < .1")
    page.evaluate("stepGame(40,'fog')")
    page.evaluate("""() => { const c=G.world.fight; c.player.x=29; c.player.y=132; }""")
    page.evaluate("stepGame(32)")
    assert page.evaluate("G.world.fight.data.justiceExposure < .1 && !G.world.fight.data.justiceGrab")
    for _ in range(20):
        page.evaluate("stepGame(15,'fog')")
        if page.evaluate("G.world.fight.data.justiceGrab?.t >= .24"):
            break
    assert page.evaluate("G.world.fight.data.justiceGrab && G.world.player.z >= 12")
    assert page.evaluate("G.world.fight.boss.energy <= 5")
    check_hud(page)
    page.screenshot(path=out / "enya-lift.png")
    page.evaluate("stepGame(44,'fog')")
    assert page.evaluate("fightEvents.some(e=>e.key==='justice_slam') && G.world.player.z===0")
    assert page.evaluate("window.fogDamage === Math.round(26 * G.world.fight.spec.dmgScale)"), page.evaluate("window.fogDamage")
    assert not errors, errors
    assert page.evaluate("!fightEvents.some(event=>event.key.endsWith('_error'))"), page.evaluate("fightEvents")
    page.close()


def dio(browser, url, out):
    page, errors = open_game(browser, url)
    start_challenge(page, "final", "finDio1")
    page.evaluate("""() => {
      const c=G.world.fight;
      c.player.x=422; c.player.y=160;
      c.boss.x=725; c.boss.y=160;
      c.boss.brain=()=>true;
      c.on('hit', e=>{if(e.att===c.boss&&e.t===c.player&&e.move.dmg===30) window.dioDamage=e.dmg;});
    }""")
    page.evaluate("stepGame(445)")
    assert page.evaluate("G.world.fight.data.stops===1 && G.world.fight.boss.energy===0")
    assert page.evaluate("G.time.phase==='warn'")
    page.evaluate("G.world.player.x=448")
    page.evaluate("stepGame(115)")
    assert page.evaluate("fightEvents.some(e=>e.key==='dio_stop_strike'&&e.data.x===448)")
    page.screenshot(path=out / "dio-attack.png")
    page.evaluate("stepGame(100)")
    assert page.evaluate("window.dioDamage===30"), page.evaluate("window.dioDamage")
    assert not errors, errors
    assert page.evaluate("!fightEvents.some(event=>event.key.endsWith('_error'))"), page.evaluate("fightEvents")
    page.close()


def knives(browser, url, out):
    page, errors = open_game(browser, url)
    start_challenge(page, "final", "finDio2")
    page.evaluate("""() => {
      const c=G.world.fight;
      c.player.x=483; c.player.y=c.boss.y;
      c.boss.brain=()=>true;
      c.on('hit', e=>{if(e.move.tag==='dio_ring'&&e.t===c.player) window.knifeDamage=e.dmg;});
    }""")
    for _ in range(100):
        page.evaluate("stepGame(7)")
        if page.evaluate("G.time.phase==='stopped' && G.world.fight.data.stop?.knifeBuilt"):
            break
    assert page.evaluate("G.world.fight.data.stops === 1 && G.world.fight.data.magazines === 3"), page.evaluate("({t:G.world.fight.t,phase:G.time.phase,stops:G.world.fight.data.stops,magazines:G.world.fight.data.magazines})")
    page.evaluate("stepGame(170)")
    assert page.evaluate("G.world.fight.data.magazines === 0 && window.knifeDamage > 0"), page.evaluate("({magazines:G.world.fight.data.magazines,damage:window.knifeDamage})")
    page.screenshot(path=out / "dio-knives.png")
    assert not errors, errors
    assert page.evaluate("!fightEvents.some(event=>event.key.endsWith('_error'))"), page.evaluate("fightEvents")
    page.close()


def match(page, stage, hero, enemy):
    page.evaluate("""([stage,hero,enemy]) => { G.CHAPTERS[0].run = async () => {
      G.world.cine = null;
      G.fadeA = 0;
      window.progressMatch='scene';
      await G.res.loadPack('core');
      window.progressMatch='party';
      G.S.party([hero], {leader:hero});
      window.progressMatch='stage';
      await G.S.setStage(stage, {x:102, y:148, music:false, fade:0});
      window.progressMatch='fight';
      const p=G.world.player;
      const real=G.KITS[enemy]||{}, kit={...real,brain:()=>true};
      const [lo,hi]=G.world.stage.bounds();
      const y=(G.world.stage.yMin+G.world.stage.yMax)/2;
      void G.S.fight({id:'ultimate_browser_test',lead:hero, arena:[lo,hi],
        energy:{start:100}, music:null, waves:[[{cid:enemy,hp:500,kit,boss:true,x:lo+170,y}]],
        onWave(_s,_n,_actors,_tries,c) {
          p.x=lo+115; p.y=y; p.facing=-1;
          c.on('enemyUltimate', ({who})=>window.castBy=who.cid);
          c.on('hit', e=>{ if(e.t===p && e.move.tag==='enemy_ultimate') window.ultimateDmg=e.dmg; });
        }}).catch(error=>{if(!G.cancelled(error)) throw error;});
    }; G.playFrom(0).catch(e=>window.matchError=String(e)); }""", [stage,hero,enemy])
    for _ in range(120):
        page.evaluate("stepGame(8)")
        if page.evaluate("G.world.combat && !!G.world.fight?.boss"):
            return
        if page.evaluate("window.matchError"):
            break
    raise AssertionError(page.evaluate("({error:window.matchError, fight:G.world.fight?.id, progress:window.progressMatch, stage:G.world.stage?.id, scene:G.scene?.name, chapter:G.curChapter, events:window.fightEvents})"))


def blue(browser, url, out):
    page, errors = open_game(browser, url, "第四部")
    stage = page.evaluate("Object.keys(G.STAGES).find(k=>k.endsWith('_pro')) || Object.keys(G.STAGES)[0]")
    match(page, stage, "jotaro4", "thug_a")
    page.evaluate("stepGame(52)")
    page.keyboard.down("u")
    page.evaluate("stepGame(4)")
    page.keyboard.up("u")
    for _ in range(29):
        page.evaluate("stepGame(6)")
        if page.evaluate("G.time.phase==='stopped' && !G.world.cine"):
            break
    assert page.evaluate("G.time.by===G.world.player && G.time.phase==='stopped' && !G.world.cine"), page.evaluate("({cid:G.world.player.cid,energy:G.world.player.energy,state:G.world.player.state,time:G.time.phase,cine:G.world.cine&&String(G.world.cine.by),special:G.combat.kitOf(G.world.player).special?.title,events:window.fightEvents})")
    page.keyboard.down("j")
    page.evaluate("stepGame(3)")
    page.keyboard.up("j")
    page.evaluate("stepGame(10)")
    assert page.evaluate("G.time.queue.has(G.world.fight.boss) && G.world.fight.boss.hp===500")
    assert page.evaluate("G.world.player.facing===1")
    check_hud(page)
    page.screenshot(path=out / "jotaro-queued-hit.png")
    # 第四部承太郎时停已调至 2s（含 0.36s 恢复共 2.36s ≈ 142 帧），步进覆盖完整解冻结算。
    page.evaluate("stepGame(145)")
    assert page.evaluate("G.world.fight.boss.hp<500 && !G.time.active && !G.time.settling")
    assert not errors, errors
    assert page.evaluate("!fightEvents.some(event=>event.key.endsWith('_error'))"), page.evaluate("fightEvents")
    page.close()


def ai(browser, url, out, part, enemy):
    page, errors = open_game(browser, url, part)
    if part == "第五部":
        page.evaluate("""() => {
          const scene=G.P5_EPISODES.ch5.scenes.find(s=>s.fight?.enemy==='prosciutto');
          G.P5.resume={chapter:'ch5',scene:scene.id,games:{}};
          G.playFrom(G.CHAPTERS.findIndex(c=>c.key==='ch5'));
        }""")
        expected = "b_p5_ch5_2"
    else:
        page.evaluate("() => { void G.playFrom(G.CHAPTERS.findIndex(c=>c.key==='p6_ch14')); }")
        expected = "p6_boss_14"
    for _ in range(125):
        page.evaluate("stepGame(10)")
        if page.evaluate("G.world.combat && G.world.fight?.id === "+repr(expected)+" && !G.world.cine"):
            break
        page.keyboard.press("Enter")
        page.wait_for_timeout(8)
    assert page.evaluate("G.world.combat && G.world.fight?.id === "+repr(expected)), page.evaluate("({fight:G.world.fight?.id,chapter:G.curChapter,events:fightEvents})")
    page.evaluate("""() => {
      const c=G.world.fight;
      c.spec.playerMinHp=1;
      c.spec.losable=false;
      c.player.minHp=1;
      // 不让队友在敌人首轮攒满能量前打赢；敌方沿真实章节 AI 出招。
      for(const ally of c.allies()) if(ally!==c.player){
        ally.script=()=>{};
        ally.team='npc';
      }
      c.on('enemyUltimate', ({who})=>window.castBy=who.cid);
      c.on('hit', e=>{ if(e.t===c.player && e.move.tag==='enemy_ultimate') window.ultimateDmg=e.dmg; });
    }""")
    page.evaluate("stepGame(190)")
    assert page.evaluate("G.world.fight.boss.energy > 20 && !window.castBy")
    for _ in range(80):
        page.evaluate("stepGame(10)")
        if page.evaluate("window.castBy"):
            break
    assert page.evaluate("window.castBy && window.castBy === G.world.fight?.boss?.cid"), page.evaluate("({cast:window.castBy,boss:G.world.fight?.boss?.cid,hp:G.world.player?.hp,time:G.world.fight?.t,energy:G.world.fight?.boss?.energy,events:fightEvents})")
    assert page.evaluate("G.world.fight.boss.energy < 7")
    page.evaluate('G.world.player.hp = G.world.player.maxHp')
    check_hud(page)
    page.screenshot(path=out / f"{enemy}-warning.png")
    page.evaluate("""() => {
      const c=G.world.fight, zone=c.data.enemyUltimateFx.zones[0];
      c.player.x=zone.x; c.player.y=zone.y;
      c.player.atk=null; c.player.iframe=0; c.player.invuln=0; c.player.state='idle';
    }""")
    page.evaluate("stepGame(86)")
    assert page.evaluate("window.ultimateDmg > 0"), page.evaluate("({damage:window.ultimateDmg,events:fightEvents})")
    assert not errors, errors
    assert page.evaluate("!fightEvents.some(event=>event.key.endsWith('_error'))"), page.evaluate("fightEvents")
    page.close()


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--case", action="append", choices=["enya", "dio", "knives", "blue", "fifth", "sixth"])
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    assert (ROOT / "engine/shared/enemy-ultimate.js").is_file()
    for part in ("第四部", "第五部"):
        assert "engine/shared/enemy-ultimate.js" in (ROOT / part / "游戏/index.html").read_text("utf-8"), part
    server = serve(ROOT)
    url = f"http://127.0.0.1:{server.server_port}/"
    cases = {"enya":enya, "dio":dio, "knives":knives, "blue":blue,
             "fifth":lambda b,u,o:ai(b,u,o,"第五部","prosciutto"),
             "sixth":lambda b,u,o:ai(b,u,o,"第六部","p6_pucci-cmoon")}
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            for key in args.case or cases:
                cases[key](browser, url, args.out)
                print(f"PASS {key}", flush=True)
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
