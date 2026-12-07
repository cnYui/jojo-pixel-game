"""从第6章梦一和梦二正式入口进入战斗，逐帧核对镰刀与原横扫。"""
import argparse
import base64
import io
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools'))
import playtest

OUT = ROOT / 'tools/_playtest/scythe'

SETUP = """(baseBrain) => {
  G.dbg.hold = true;
  const w = G.world, c = w.fight, e = c.boss, p = c.player;
  window.scytheBoss = e;
  window.chapterBrain = window.chapterBrain || e.brain;
  G.combat.resetActor(e); G.combat.resetActor(p);
  e.brain = baseBrain ? G.KITS.death13.brain : chapterBrain;
  e.ownT = 0; e.animT = 0; e.facing = -1;
  e.play('float'); p.x = 70; p.y = 160; p.z = 0; p.hp = p.maxHp;
  // 难度加伤另有独立回归；这里隔离倍率，实际扣血必须等于这道危险区的原始18伤。
  G.combat.CFG.bossDmgMul = 1; c.spec.dmgScale = 1; c.assist = false;
  c.data.tRoom = 0; w.fightT = 0; w.hazards = []; G.fx.clear(); G.post.clear();
  G.hitStopAll_t = 0; G.slowAllT = 0; G.slowAllK = 1;
  window.scytheEvents = [];
  const hazard = c.hazard;
  if (!window.scytheHazardHook) {
    window.scytheHazardHook = true;
    c.hazard = options => {
      const h = hazard(options);
      if (h.fxActive === 'scythe_sweep') scytheEvents.push({
        frame: Math.round(e.ownT * 60), dmg: h.dmg, guard: h.guard, warn: h.warn,
        dur: h.dur, x0: h.x0, x1: h.x1, y0: h.y0, y1: h.y1, once: h.once, parry: h.parry });
      return h;
    };
  }
  G.render();
}"""

SNAP = """() => {
  const e = scytheBoss, p = G.world.player;
  return { worldFrame: Math.round(e.ownT * 60), n: e.mem.n || 0,
    pose: G.scythe.inspect(e), hp: p.hp, hitstop: G.hitStopAll_t,
    anim: e.anim, x: e.x, y: e.y, z: e.z,
    hazards: G.world.hazards.map(h => ({phase:h.phase,dmg:h.dmg,fx:h.fxActive})),
    image: G.wv.toDataURL('image/png') };
}"""


def original_schedule(need=4):
    """独立重放原先的双计时器，不能用新增状态机自己给出的时间表当期望值。"""
    beat, after, n, beats = 0.0, 0.0, 0, []
    for frame in range(1, 300):
        beat += 1 / 60
        if beat >= .3556 and n < need:
            beat -= .3556
            n += 1
            beats.append(frame)
        if n == need:
            after += 1 / 60
            if after >= .2:
                return beats, frame
    raise AssertionError('原节拍没有产生横扫')


def image_from(snapshot):
    raw = base64.b64decode(snapshot.pop('image').split(',', 1)[1])
    im = Image.open(io.BytesIO(raw)).convert('RGB')
    return im.resize((im.width * 3, im.height * 3), Image.Resampling.NEAREST)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=OUT)
    out = parser.parse_args().out
    (out / 'frames').mkdir(parents=True, exist_ok=True)
    checks, errors, runs = [], [], {}

    def check(name, ok, detail=None):
        checks.append(dict(name=name, ok=bool(ok), detail=detail))
        print(('通过 ' if ok else '失败 ') + name, flush=True)

    # 除显式节拍通知外，逐字保护整个原 brain，含 hazard 调用、位移和所有计时表达式。
    source = (ROOT / 'src/data/enemies/ch06-09.js').read_text(encoding='utf-8')
    baseline = subprocess.check_output(['git', 'show', 'HEAD:src/data/enemies/ch06-09.js'], cwd=ROOT).decode('utf-8')
    check('brain仅新增节拍通知', source.replace(' G.scythe?.beat(e, d.n);', '').replace('\r\n', '\n')
          == baseline.replace(' G.scythe?.beat(e, d.n);', '').replace('\r\n', '\n'))

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 960, 'height': 540})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type in ('warning', 'error') else None)
        try:
            for label, fight_id in (('dream1', 'b13a_death13'), ('dream2', 'b13b_death13')):
                page.goto(playtest.serve_pkg(str(ROOT)) + 'index.html?autotest=1')
                page.wait_for_function('() => G.booted && G.ui.menu?.t > .3')
                # 梦一未登记挑战卡，复用 playChallenge 的装载流程调用主线原函数，不另造战斗。
                if label == 'dream1':
                    page.evaluate("void G.playChallenge({id:'b13a_death13',chapter:'ch6',run:S=>JOJO_PARTS.ch06.dreamOne(S)})")
                else:
                    page.evaluate("void G.playChallenge(G.EXTRA.CHALLENGES.find(d => d.id === 'b13b_death13'))")
                for _ in range(240):
                    if page.evaluate("G.world.fight?.boss?.cid === 'death13' && !G.ui.blocking()"):
                        break
                    page.keyboard.press('Enter')
                    page.wait_for_timeout(35)
                page.wait_for_function("() => G.world.fight?.boss?.cid === 'death13' && !G.ui.blocking()")
                check(label + '正式主线战斗入口', page.evaluate('(id)=>G.world.fight.id===id', fight_id))
                check(label + '使用该场正式brain', page.evaluate("() => String(G.world.fight.boss.brain) === String(" +
                      ('G.KITS.death13.brain' if label == 'dream1' else 'JOJO_PARTS.ch06.death13Brain') + ")"))
                move = page.evaluate("({warn:G.MOVES.DEATH_SCYTHE.warn,dmg:G.MOVES.DEATH_SCYTHE.dmg,guard:G.MOVES.DEATH_SCYTHE.guard})")
                check(label + '招式W2预警98帧伤18及guard保持原值', move == dict(warn=dict(tier='W2', dur=98/60), dmg=18, guard='normal'), move)
                page.screenshot(path=str(out / (label + '-entry.png')))
                page.evaluate(SETUP, False)
                # 冻结入口后仍走实际覆盖的 brain；隔离其他机关，仅核对这道横扫的原伤害。
                (out / 'frames' / label).mkdir(parents=True, exist_ok=True)
                start_hp = page.evaluate('G.world.player.hp')
                timeline, seen, beats, images = [], 0, [], []
                for frame in range(145):
                    if frame:
                        page.evaluate('G.dbg.tick(1, 1/60)')
                    shot = page.evaluate(SNAP)
                    im = image_from(shot)
                    if shot['n'] > seen:
                        beats.append(dict(n=shot['n'], frame=shot['worldFrame'], phase=shot['pose']['phase'], step=shot['pose']['step']))
                    seen = shot['n']
                    timeline.append(shot)
                    im.save(out / 'frames' / label / f'{frame:03d}.png')
                    images.append(im)
                    name = {'folded': ('01-folded', 5), 'extend': ('02a-extend', 16),
                            'unfold': ('02-unfold', 10), 'lock': ('02b-lock', 0),
                            'swing': ('03-swing', 2), 'recover': ('04-recover', 9)}.get(shot['pose']['phase'])
                    if name and shot['pose']['frame'] == name[1]:
                        im.save(out / (label + '-phase-' + name[0] + '.png'))
                events = page.evaluate('scytheEvents')
                schedule, strike = original_schedule()
                check(label + '四拍逐一触发待机伸柄展刃锁刃',
                      beats[:4] == [dict(n=i+1, frame=f, phase=p, step=i)
                                    for i, (f, p) in enumerate(zip(schedule, ['folded','extend','unfold','lock']))], beats)
                expected_hazard = dict(frame=strike, dmg=18, guard='normal', warn=0, dur=.1,
                                       x0=0, x1=320, y0=151, y1=169, once=True, parry=True)
                check(label + '横扫创建时刻及全部判定参数与原逻辑一致', events == [expected_hazard], events)
                hit = [s for s in timeline if s['hp'] < start_hp]
                check(label + '真实命中扣血18且首帧顿帧2', hit and start_hp-hit[-1]['hp'] == 18
                      and hit[0]['worldFrame'] == strike and abs(hit[0]['hitstop']-2/60) < 1e-8,
                      dict(damage=start_hp-timeline[-1]['hp'], first=hit[0] if hit else None))
                check(label + '完整挥砍十帧及二十帧收势后返回浮动',
                      {s['pose']['frame'] for s in timeline if s['pose']['phase']=='swing'} == set(range(10))
                      and {s['pose']['frame'] for s in timeline if s['pose']['phase']=='recover'} == set(range(20))
                      and timeline[-1]['anim']=='float', timeline[-1])
                runs[label] = dict(beats=beats, hazards=events, timeline=timeline)
                # 原始145张逐帧PNG完整保留；GIF每5帧取一张，以80/90ms交错近似12fps。
                gif = images[::5]
                gif[0].save(out / (label + '-death13.gif'), save_all=True, append_images=gif[1:],
                            duration=[80 if i % 3 else 90 for i in range(len(gif))], loop=0, disposal=2)

            # 空挥与格挡必须走真实危险区结算，不能把“没调用 hitStop”当成未命中的证据。
            for mode in ('miss', 'guard'):
                page.evaluate(SETUP, True)
                page.evaluate("(mode) => { const p=G.world.player; if(mode==='miss')p.untargetable=true; else G.input.press('guard','scythe-test'); }", mode)
                samples = []
                for _ in range(100):
                    page.evaluate('G.dbg.tick(1, 1/60)')
                    samples.append(page.evaluate('({stop:G.hitStopAll_t,hp:G.world.player.hp})'))
                page.evaluate("G.input.release('guard','scythe-test'); G.world.player.untargetable=false")
                check(mode + '不增加命中顿帧', all(s['stop']==0 for s in samples), samples[-1])

            page.evaluate(SETUP, True)
            geometry = page.evaluate("""() => {
              const e = scytheBoss, saved = {x:e.x,y:e.y,z:e.z,facing:e.facing};
              const render = (cx=0,cy=0) => {
                const c=G.mkCanvas(320,220,true); e.draw(c.g,cx,cy,{ghosts:false});
                return new Uint32Array(c.g.getImageData(0,0,320,220).data.buffer);
              };
              e.x=140;e.y=160;e.z=12;e.facing=1;const a=render();
              e.facing=-1;const b=render(); let mirror=0, visible=0;
              for(let y=0;y<220;y++)for(let x=0;x<280;x++){
                const v=a[y*320+x];if(v>>>24)visible++;
                if(v!==b[y*320+279-x])mirror++;
              }
              e.facing=1;e.x+=7;e.y+=3;e.z+=5;const shifted=render(2,4);let drift=0;
              for(let y=6;y<220;y++)for(let x=0;x<315;x++)if(a[y*320+x]!==shifted[(y-6)*320+x+5])drift++;
              Object.assign(e,saved);return {mirror,drift,visible};
            }""")
            check('身体及前后镰刀层完整镜像且随位置高度和相机同移',
                  geometry['mirror']==0 and geometry['drift']==0 and geometry['visible']>100, geometry)

            events = page.evaluate("G.dbg.events.filter(e => /error|missing|unknown/.test(e.type))")
            check('页面与引擎事件无报错且无缺图', not errors and not events
                  and page.evaluate('G.dbg.missingImg.size === 0'), dict(errors=errors, events=events))
        except Exception as error:
            errors.append(str(error))
            page.screenshot(path=str(out / 'failure.png'))
            check('完整执行', False, str(error))
        finally:
            browser.close()
    report = dict(ok=bool(checks) and all(c['ok'] for c in checks) and not errors,
                  checks=checks, errors=errors, runs=runs)
    (out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
