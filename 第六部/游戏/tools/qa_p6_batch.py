"""运行石之海指定章节，保存引擎接入批次截图和控制台证据。"""

from __future__ import annotations

import argparse
import json
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT.parents[1]
DEFAULT_OUT = ROOT / "docs" / "verification" / "batch-1"


def serve(root: Path) -> ThreadingHTTPServer:
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(root), **kwargs)

        def log_message(self, _format: str, *_args) -> None:
            return

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def parse_chapters(value: str) -> list[int]:
    chapters: list[int] = []
    for part in value.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            start, end = (int(item) for item in part.split("-", maxsplit=1))
            chapters.extend(range(start, end + 1))
        else:
            chapters.append(int(part))
    if not chapters or any(chapter < 1 or chapter > 15 for chapter in chapters):
        raise ValueError("章节范围必须在 1 至 15 之间")
    return list(dict.fromkeys(chapters))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--chapters", default="1", help="章节编号或范围，例如 1-5,7")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()
    chapters = parse_chapters(args.chapters)
    args.out.mkdir(parents=True, exist_ok=True)
    server = serve(REPO_ROOT)
    errors: list[str] = []
    failed_requests: list[str] = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.on("requestfailed", lambda request: failed_requests.append(f"{request.failure} {request.url}"))
        page.on("response", lambda response: failed_requests.append(f"HTTP {response.status} {response.url}") if response.status >= 400 else None)
        try:
            page.goto(f"http://127.0.0.1:{server.server_port}/第六部/游戏/index.html", wait_until="networkidle", timeout=60000)
            try:
                page.wait_for_function("window.G?.booted === true", timeout=60000)
            except Exception:
                page.screenshot(path=str(args.out / "boot-error.png"), full_page=True)
                failure = {
                    "url": page.url,
                    "loading": page.locator("#loading").inner_text() if page.locator("#loading").count() else None,
                    "consoleErrors": errors,
                    "failedRequests": failed_requests,
                }
                (args.out / "boot-error.json").write_text(json.dumps(failure, ensure_ascii=False, indent=2), encoding="utf-8")
                raise
            page.wait_for_timeout(400)
            title = page.evaluate("({ part6: !!window.JOJO_PART6, chapterCount: G.CHAPTERS.length, names: G.CHAPTERS.map(c => c.title), bosses: P6_CHAPTERS.map(c => ({ chapter: c.id, boss: c.boss.id, hp: c.boss.hp, moves: c.boss.moves.map(m => m.kind), phases: c.boss.phases?.length || 0 })), loaded: G.D.packKeys.core.filter(k => k.startsWith('p6/')).length, p6fighterData: !!window.P6_FIGHTERS, stageCount: Object.keys(G.STAGES).filter(k => k.startsWith('p6_')).length })")
            (args.out / "title-state.json").write_text(json.dumps({"state": title, "consoleErrors": errors, "failedRequests": failed_requests}, ensure_ascii=False, indent=2), encoding="utf-8")
            page.screenshot(path=str(args.out / "title.png"), full_page=True)
            battles = []
            for chapter in chapters:
                # 走游戏内的清场和选章流程，整页刷新会销毁正在播放的音频和上一场的状态。
                page.evaluate("G.goTitle()")
                page.wait_for_function("G.curChapter===null && !G.world.stage && !G.world.fight && !!G.ui.menu")
                suffix = f"{chapter:02d}"
                stage_id = f"p6_ch{suffix}"
                fight_id = f"p6_boss_{suffix}"
                page.evaluate(f"void G.playFrom({chapter - 1})")
                page.wait_for_function(f"G.world.stage?.id === '{stage_id}'", timeout=30000)
                # 章节卡与对白仍由共用剧情脚本驱动，逐行确认后进入共用战斗上下文。
                for _ in range(40):
                    if page.evaluate(f"G.world.fight?.spec?.id === '{fight_id}'"):
                        break
                    page.keyboard.press("Enter")
                    page.wait_for_timeout(140)
                page.wait_for_function(f"G.world.fight?.spec?.id === '{fight_id}'", timeout=30000)
                # 共用引擎会先显示对阵卡。等双方实际上场、退出过场后再读图集和测试按键。
                page.wait_for_function("G.world.combat && !!G.world.fight?.boss && !G.world.cine && !G.ui.blocking()", timeout=30000)
                page.wait_for_function("G.world.fight.boss.atlas.ready() && G.ready(G.image(G.D.hudFaces[G.world.player.cid]?.image))", timeout=15000)
                page.evaluate("""() => {
                  const fight = G.world.fight;
                  G.world.hazards = [];
                  G.world.shots = [];
                  for (const enemy of fight.enemies()) {
                    enemy.atk = null;
                    enemy.tele = null;
                    enemy.brain = () => true;
                    enemy.cool = 1000;
                    enemy.hp = enemy.maxHp;
                    Object.assign(enemy, {state: 'idle', stateT: 0, stunT: 0, iframe: 0, invuln: 0, stopT: 0});
                  }
                  for (const ally of fight.allies()) {
                    if (ally === G.world.player) continue;
                    ally.atk = null;
                    ally.cool = 1000;
                  }
                  const player = G.world.player;
                  player.hp = player.maxHp;
                  Object.assign(player, {state: 'idle', stateT: 0, atk: null, atkT: 0, stunT: 0, iframe: 0, invuln: 0, stopT: 0, guardRelT: 0, dodgeCd: 0});
                }""")
                page.wait_for_function("G.world.fight.theme && G.audio.name===G.world.fight.theme", timeout=5000)
                before = page.evaluate("""() => ({
                  theme: G.world.fight.theme,
                  playerX: G.world.player.x,
                  playerHp: G.world.player.hp,
                  bossHp: G.world.fight.boss?.hp,
                  boss: G.world.fight.boss?.cid,
                  allies: G.world.fight.allies().filter(actor => actor.team === 'ally').map(actor => actor.cid),
                  roster: G.party.members.map(actor => actor.cid),
                  waveCount: G.world.fight.spec.waves.length,
                  sharedCombat: ['hit', 'updatePlayer', 'updateAlly', 'updateEnemy'].every(key => typeof G.combat[key] === 'function'),
                  hudPortraitReady: G.ready(G.image(G.D.hudFaces?.[G.world.player.cid]?.image)),
                  enemyPortraitReady: G.ready(G.image(G.D.hudFaces?.[G.world.fight.boss?.cid]?.image)),
                  p6ArtReady: G.world.fight.boss?.atlas.ready(),
                  p6Assets: G.D.packKeys.core.filter(key => key.startsWith('p6/')).length,
                  expectedWaveCount: 1 + (P6_CHAPTERS.find(row => row.id === G.world.fight.spec.id.match(/(\\d+)$/)?.[1] * 1)?.encounters?.length || 0),
                  expectedFinalBossPhaseCount: P6_CHAPTERS.find(row => row.id === G.world.fight.spec.id.match(/(\\d+)$/)?.[1] * 1)?.boss.phases?.length || 0,
                  kit: G.combat.kitOf(G.world.player),
                })""")
                page.keyboard.down("ArrowRight")
                page.wait_for_timeout(350)
                page.keyboard.up("ArrowRight")
                movement = page.evaluate("G.world.player.x") > before["playerX"] + 5
                page.evaluate("""() => {
                  const player = G.world.player;
                  Object.assign(player, {state: 'idle', stateT: 0, atk: null, atkT: 0, stunT: 0, iframe: 0, invuln: 0, stopT: 0, guardRelT: 0});
                }""")
                page.keyboard.down("l")
                page.wait_for_timeout(180)
                guarded = page.evaluate("G.world.player.state === 'guard'")
                page.keyboard.up("l")
                page.evaluate("""() => {
                  const player = G.world.player;
                  Object.assign(player, {state: 'idle', stateT: 0, atk: null, atkT: 0, stunT: 0, invuln: 0, stopT: 0, guardRelT: 0, dodgeCd: 0});
                }""")
                page.keyboard.press("k")
                page.wait_for_timeout(80)
                dodged = page.evaluate("G.world.player.dodgeCd > 0")
                page.evaluate("""() => {
                  const player = G.world.player;
                  Object.assign(player, {state: 'idle', stateT: 0, atk: null, atkT: 0, stunT: 0, iframe: 0, invuln: 0, stopT: 0, guardRelT: 0});
                }""")
                player_hp_before_hit = page.evaluate("G.world.player.hp")
                player_x_before_hit = page.evaluate("G.world.player.x")
                hit_result = page.evaluate("""() => {
                  const enemy = G.world.fight.boss;
                  enemy.atk = null; enemy.tele = null; enemy.cool = 100; enemy.state = 'idle'; enemy.stateT = 0;
                  enemy.x = G.world.player.x + 50; enemy.y = G.world.player.y;
                  const result = G.combat.hit(enemy, G.world.player, G.MOVES[enemy.moves[0]]);
                  return {dmg: result.dmg, guard: result.guard, evade: result.evade, invuln: result.invuln};
                }""")
                reaction = page.evaluate("""() => ({
                  hp: G.world.player.hp,
                  state: G.world.player.state,
                  stun: G.world.player.stunT,
                  push: !!G.world.player._push,
                  x: G.world.player.x,
                })""")
                page.wait_for_timeout(140)
                knockback_x = page.evaluate("G.world.player.x")
                page.evaluate("G.world.player.x = G.world.fight.boss.x - 28")
                hp_before_attack = page.evaluate("G.world.fight.boss.hp")
                for _ in range(6):
                    page.keyboard.press("j")
                    page.wait_for_timeout(125)
                page.wait_for_timeout(350)
                snapshot = page.evaluate("""() => ({
                  mode: G.world.combat ? 'battle' : G.world.free ? 'free' : G.scene?.name,
                  stage: G.world.stage?.id,
                  player: G.world.player && { cid: G.world.player.cid, x: G.world.player.x, hp: G.world.player.hp, energy: G.world.player.energy, state: G.world.player.state, action: G.world.player.anim },
                  stand: G.world.player?.standId,
                  boss: G.world.fight?.boss && { id: G.world.fight.boss.cid, hp: G.world.fight.boss.hp, maxHp: G.world.fight.boss.maxHp },
                  actors: G.world.stage.actors.filter(actor => actor.team === 'enemy' || actor.team === 'ally').map(actor => ({ id: actor.cid, team: actor.team, x: actor.x, y: actor.y, visible: actor.visible, image: G.D.chars[actor.cid]?.image, atlasReady: actor.atlas.ready() })),
                  roster: G.party.members.map(actor => actor.cid),
                })""")
                snapshot.update({
                    "chapter": chapter,
                    "waveCount": before["waveCount"],
                    "expectedWaveCount": before["expectedWaveCount"],
                    "sharedCombat": before["sharedCombat"],
                    "p6Assets": before["p6Assets"],
                    "hudPortraitReady": before["hudPortraitReady"],
                    "enemyPortraitReady": before["enemyPortraitReady"],
                    "theme": before["theme"],
                    "p6ArtReady": before["p6ArtReady"],
                    "movement": movement,
                    "guard": guarded,
                    "dodge": dodged,
                    "enemyHitResponse": reaction,
                    "enemyHitDamage": hit_result.get("dmg", 0),
                    "enemyKnockbackDistance": round(abs(knockback_x - player_x_before_hit), 2),
                    "enemyHit": hit_result,
                    "enemyKnockback": abs(knockback_x - player_x_before_hit) > 0.1,
                    "allyCount": len(before["allies"]),
                    "expectedAllyCount": max(0, len(before["roster"]) - 1),
                    "initialBossHp": hp_before_attack,
                })
                image_name = f"chapter-{suffix}-combat.png"
                page.screenshot(path=str(args.out / image_name), full_page=True)
                if snapshot["stage"] != stage_id or snapshot["mode"] != "battle":
                    raise RuntimeError(f"Chapter {chapter} did not remain in the shared battle: {snapshot}")
                if not snapshot["sharedCombat"] or not snapshot["p6ArtReady"] or not snapshot["hudPortraitReady"] or not snapshot["enemyPortraitReady"]:
                    raise RuntimeError(f"Shared engine or Part 6 assets were not ready in Chapter {chapter}: {snapshot}")
                if snapshot["waveCount"] != snapshot["expectedWaveCount"]:
                    raise RuntimeError(f"Chapter {chapter} did not preserve its additional encounter waves: {snapshot}")
                if not snapshot["movement"] or not snapshot["guard"] or not snapshot["dodge"]:
                    raise RuntimeError(f"Movement, guard, or dodge failed in Chapter {chapter}: {snapshot}")
                if hit_result.get("dmg", 0) <= 0 or reaction["hp"] >= before["playerHp"] or reaction["state"] not in ["hurt", "down"]:
                    raise RuntimeError(f"Shared enemy hit did not cause damage and hit-stun in Chapter {chapter}: {snapshot}")
                if not snapshot["enemyKnockback"]:
                    raise RuntimeError(f"Shared engine did not apply enemy hit knockback in Chapter {chapter}: {snapshot}")
                if snapshot["boss"]["hp"] >= hp_before_attack:
                    raise RuntimeError(f"J attacks did not damage the Chapter {chapter} enemy: {snapshot}")
                if snapshot["allyCount"] != snapshot["expectedAllyCount"]:
                    raise RuntimeError(f"Chapter {chapter} did not spawn its assigned teammates: {snapshot}")
                wave_rows = [{
                    "wave": 0,
                    "id": snapshot["boss"]["id"],
                    "spriteReady": snapshot["p6ArtReady"],
                    "hudPortraitReady": snapshot["hudPortraitReady"],
                }]
                while page.evaluate("G.world.fight.wave + 1 < G.world.fight.spec.waves.length"):
                    current_wave = page.evaluate("G.world.fight.wave")
                    page.screenshot(path=str(args.out / f"chapter-{suffix}-encounter-{current_wave + 1:02d}.png"), full_page=True)
                    page.evaluate("""() => {
                      for (const enemy of G.world.fight.enemies()) {
                        enemy.hp = 0;
                        enemy.dead = true;
                        enemy.remove = true;
                      }
                    }""")
                    page.wait_for_function(f"G.world.fight?.wave > {current_wave}", timeout=30000)
                    page.wait_for_timeout(400)
                    wave = page.evaluate("""() => ({
                      wave: G.world.fight.wave,
                      id: G.world.fight.boss?.cid,
                      spriteReady: G.world.fight.boss?.atlas.ready(),
                      portraitReady: G.ready(G.image(G.D.hudFaces?.[G.world.fight.boss?.cid]?.image)),
                    })""")
                    if not wave["id"] or not wave["spriteReady"] or not wave["portraitReady"]:
                        raise RuntimeError(f"Chapter {chapter} encounter wave {wave['wave'] + 1} did not load its Part 6 assets: {wave}")
                    wave_rows.append(wave)
                snapshot["waves"] = wave_rows
                snapshot["finalBossId"] = snapshot["boss"]["id"] if len(wave_rows) == 1 else wave_rows[-1]["id"]
                if len(wave_rows) > 1:
                    page.wait_for_function(f"G.world.fight?.boss?.cid === '{wave_rows[-1]['id']}'", timeout=15000)
                if chapter == 15:
                    page.wait_for_function("G.world.player.cid==='emporio' && G.world.stage.bg.depth.key==='p6_bg_15b' && G.audio.name==='theme_emporio'")
                final_boss_hp = page.evaluate("G.world.fight.boss.hp")
                final_phase_count = page.evaluate("G.world.fight.boss.phases?.length || 0")
                page.evaluate("""() => {
                  const player = G.world.player;
                  const boss = G.world.fight.boss;
                  player.x = boss.x - 28;
                  player.y = boss.y;
                  Object.assign(player, {state: 'idle', stateT: 0, atk: null, atkT: 0, stunT: 0, iframe: 0, invuln: 0, stopT: 0, guardRelT: 0});
                }""")
                for _ in range(4):
                    page.keyboard.press("j")
                    page.wait_for_timeout(125)
                page.wait_for_timeout(300)
                final_boss_hp_after_attack = page.evaluate("G.world.fight.boss.hp")
                snapshot["finalBossHpBeforeAttack"] = final_boss_hp
                snapshot["finalBossHpAfterAttack"] = final_boss_hp_after_attack
                page.screenshot(path=str(args.out / f"chapter-{suffix}-combat.png"), full_page=True)
                if len(wave_rows) > 1 and final_boss_hp_after_attack >= final_boss_hp:
                    raise RuntimeError(f"Chapter {chapter} final Boss did not take shared-engine damage: {snapshot}")
                if final_phase_count:
                    phase_at = page.evaluate("G.world.fight.boss.phases[0].at")
                    page.evaluate("threshold => { G.world.fight.boss.hp = Math.floor(G.world.fight.boss.maxHp * threshold); }", phase_at)
                    page.wait_for_function("G.world.fight?.boss?.phaseI >= 1", timeout=15000)
                snapshot["finalBossPhaseCount"] = final_phase_count
                snapshot["expectedFinalBossPhaseCount"] = before["expectedFinalBossPhaseCount"]
                snapshot["firstBossPhaseTriggered"] = final_phase_count == 0 or page.evaluate("G.world.fight.boss.phaseI >= 1")
                if final_phase_count != before["expectedFinalBossPhaseCount"] or not snapshot["firstBossPhaseTriggered"]:
                    raise RuntimeError(f"Chapter {chapter} did not retain and run its original Boss phases: {snapshot}")
                page.wait_for_timeout(250)
                page.screenshot(path=str(args.out / f"chapter-{suffix}-combat.png"), full_page=True)
                battles.append(snapshot)
            report = {"batch": {"chapters": chapters, "result": "fail" if errors or failed_requests else "pass"}, "title": title, "battles": battles, "consoleErrors": errors, "failedRequests": failed_requests}
            (args.out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
            if errors or failed_requests:
                return 1
            print(json.dumps(report, ensure_ascii=False, indent=2))
            return 0
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    raise SystemExit(main())
