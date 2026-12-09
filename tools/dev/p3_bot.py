"""第三部路线桥接：沿用成熟走法，只替换时钟和输入传输，禁止自动放水。"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
import sys
import traceback
from types import SimpleNamespace

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'tools'), str(ROOT / 'tools/dev/full')]
import playtest
import test_prologue
import test_ch1
import test_mid_early
import playtest_mid
import test_late_routes
import ra_common

EXPECTED = {
    'prologue': ['pro_pinky', 'pro_stand_title', 'pro_photo', 'pro_birthmark', 'pro_stairs_landed',
                 'pro_knee_slit', 'pro_fleshbud_peek', 'pro_hg_final', 'pro_ora_finish', 'pro_pluck',
                 'pro_holly_down', 'pro_fly', 'pro_50days', 'pro_egypt', 'pro_tbc'],
    'ch1': ['ch1_tbc'], 'ch2': ['ch2_tbc'], 'ch3': ['ch3_tbc'],
    'ch4': ['ch4_tbc'], 'ch5': ['ch5_tbc'],
    'ch6': ['ch6_camel', 'b12_sun', 'b13a_death13', 'b13b_death13', 'ch6_complete'],
    'ch7': ['ch7_wishes', 'b14a_judgement', 'b14b_judgement', 'b15a_highpriestess', 'b15b_highpriestess', 'ch7_complete'],
    'ch8': ['b16a_geb', 'b16b_geb', 'b17_prophecy1', 'b17_prophecy2', 'b17_prophecy3', 'ch8_complete'],
    'ch9': ['b18a_anubis', 'b18b_anubis', 'b18c_anubis', 'b19_bast', 'b20a_seth', 'b20b_seth', 'ch9_complete'],
    'ch10': ['ch10_darby', 'ch10_cat_bet', 'ch10_cat', 'ch10_soul_pol', 'ch10_joseph_cheat',
             'ch10_soul_jo', 'ch10_poker', 'ch10_reveal', 'ch10_cairo_search', 'ch10_rooftop',
             'ch10_gray_frame', 'ch10_holhorse_down', 'ch10_falcon', 'ch10_sewer_frost', 'ch10_mansion'],
    'ch11': ['ch11_race', 'ch11_baseball', 'ch11_labyrinth', 'ch11_cream_hidden', 'ch11_cream_sun', 'ch11_coffin', 'ch11_end'],
    'final': ['fin_stairs', 'fin_truck_crash', 'fin_holly', 'fin_airport', 'fin_farewell', 'fin_credits'],
}


class SteppedPage:
    def __init__(self, page, keyboard):
        self.raw = page
        self.clock = page.evaluate('() => G.clk.ui')
        self.keyboard = page.keyboard if keyboard else FastKeys(page)

    def __getattr__(self, name):
        return getattr(self.raw, name)

    def wait_for_timeout(self, ms):
        self.clock = self.raw.evaluate('(n) => window.__p3step(n)', max(1, math.ceil(ms * 60 / 1000)))


class FastKeys:
    def __init__(self, page):
        self.page = page

    def send(self, key, down):
        # 复用正式输入队列，保留按下沿、缓冲和释放语义。
        self.page.evaluate('''({key, down}) => {
          const code = key.length === 1 ? (/^[0-9]$/.test(key) ? 'Digit' + key : 'Key' + key.toUpperCase()) : key;
          const action = G.input.KEYMAP[code];
          if (!action) throw new Error('测试器未映射按键：' + key);
          G.input[down ? 'press' : 'release'](action, 'p3bot:' + code);
          window.__p3.inputs++;
        }''', {'key': key, 'down': down})

    def down(self, key):
        self.send(key, True)

    def up(self, key):
        self.send(key, False)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--ws', required=True)
    p.add_argument('--chapter', required=True)
    p.add_argument('--out', type=Path, required=True)
    p.add_argument('--max-min', type=float, default=45)
    p.add_argument('--keyboard', action='store_true')
    p.add_argument('--no-shots', action='store_true')
    cfg = p.parse_args()
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.connect_over_cdp(cfg.ws)
        page = SteppedPage(browser.contexts[0].pages[0], cfg.keyboard)
        # 仅替换路线模块的时间引用，不影响 Playwright 自身的网络超时。
        clock = SimpleNamespace(monotonic=lambda: page.clock)
        for module in (playtest, test_prologue, test_ch1, test_mid_early, playtest_mid, test_late_routes, ra_common):
            module.time = clock
        base = (test_prologue.ProTester if cfg.chapter == 'prologue' else test_ch1.Ch1Tester if cfg.chapter == 'ch1'
                else test_mid_early.EarlyTester if cfg.chapter in ('ch2', 'ch3') else
                test_late_routes.LateTester if cfg.chapter in ('ch10', 'ch11', 'final') else playtest_mid.MidTester)

        class Route(base):
            def __init__(self, *a):
                super().__init__(*a)
                self.unmeasured = []

            def check(self, ok, kind, **data):
                if kind.startswith('fps_'):
                    # 固定帧推进不采真实墙钟 FPS；不把该指标伪装为实时性能验收。
                    self.unmeasured.append({'kind': kind, 'reason': '固定60Hz快进，真实帧率未测'})
                    return
                if kind in ('missingImg', 'missingHead'):
                    return
                return super().check(ok, kind, **data)

            def st(self):
                s = super().st()
                # 独立钩子抓到的全部标记也供既有章节专用验证使用。
                got = {m[1] for m in self.marks}
                for m in self.page.evaluate('() => window.__p3.marks'):
                    if m['id'] not in got:
                        self.marks.append([round(m['t'], 2), m['id'], 'story'])
                        got.add(m['id'])
                return s

            def loss_menu(self, s):
                fid = s.get('fightId') or self.last_fight
                if fid not in self.fights or '再来一次' not in (s.get('menuItems') or []):
                    return False
                self.hold()
                self.loses[fid] = self.loses.get(fid, 0) + 1
                self.shot(fid + '_失败_' + str(self.loses[fid]))
                self.note('normal_retry', fight=fid, attempt=self.loses[fid])
                if self.loses[fid] >= 3:
                    raise RuntimeError('连续三次正常失败，停止定位，禁止放水：' + fid)
                self.menu('再来一次')
                self.next_attack = page.clock + .2
                return True

            def advance(self, s):
                if s.get('video'):
                    # 视频用媒体墙钟播放；使用游戏自带的确认跳过，避免快进时把等视频误判卡死。
                    self.hold()
                    self.pulse('Enter')
                    return True
                return super().advance(s)

            def teach(self, s):
                if (s.get('fightHint') or {}).get('step') == 5:
                    obj = next((o for o in s.get('objects') or [] if o[0] == 'pipe'), None)
                    if obj:
                        # 转向也会走一小步；进入实际出拳范围后连续攻击，避免在单个目标点左右振荡。
                        nearby = 6 <= s['px'] - obj[1] <= 44 and abs(s['py'] - obj[2]) <= 8
                        if s.get('playerAtk') or s.get('playerRush') or nearby or self.move(s, obj[1] + 28, obj[2], 4):
                            if s.get('pfacing') != -1:
                                self.hold()
                                self.pulse('ArrowLeft', 1 / 60)
                                s = self.st()
                            self.attack(s)
                        return
                return super().teach(s)

            def t_b13a_death13(self, s):
                h = s.get('fightHint') or {}
                mem = self.mechanic.setdefault('dream_boxes', {'checked': []})
                if h.get('knife'):
                    if not mem.get('found'):
                        mem['found'] = True
                        self.note('dream_knife_found', fightT=s.get('fightT'), checked=mem['checked'])
                    self.hold()
                    if not self.pressed_recently('engrave', 1.0):
                        self.pulse('e')
                    return
                if self.scythe_guard(s):
                    return
                # 逐个检查画面里的箱子，不读取随机小刀位置，也不靠超时自动刻字过关。
                boxes = self.page.evaluate('() => G.world.stage.hotspots.map(h => ({id:h.id,x:h.x,y:h.y||160}))')
                box = next((b for b in boxes if b['id'] not in mem['checked']), None)
                if box is None:
                    raise RuntimeError('三个玩具箱都查过却没有拿到小刀')
                if self.move(s, box['x'], box['y'], 8):
                    self.hold()
                    self.pulse('e')
                    mem['checked'].append(box['id'])

            def chariot(self, s):
                # 开场先实际闪避一次，避免只靠纵向走位通关却漏掉 K 键验收。
                if (not (s.get('counts') or {}).get('dodge') and not s.get('dodgeCd')
                        and not s.get('playerAtk') and not s.get('playerRush')
                        and s.get('pstate') in ('idle', 'walk', 'guard')):
                    # 真实键盘跨过多个逻辑帧，避免按下与释放都落在游戏采样之间。
                    self.hold()
                    self.pulse('k', .06)
                    return
                h = s.get('fightHint') or {}
                if h.get('phase') == 2 and not h.get('statueUsed'):
                    b = next((e for e in s.get('enemies') or [] if e[13]), None)
                    if b:
                        mem = self.mechanic.setdefault('b02_chariot', {})
                        # 正面防守会被连续推回右墙；先闪过敌人再去金色箭头，不让读招分支抢走诱饵走位。
                        if b[1] <= 44:
                            mem['statueLureRight'] = True
                        if b[1] >= 95:
                            mem['statueLureRight'] = False
                        target = 240 if mem.get('statueLureRight') else 34
                        if self.move(s, target, 152, 3):
                            return
                        direction = 1 if target > s['px'] else -1
                        if 0 < (b[1] - s['px']) * direction < 72 and not s.get('dodgeCd'):
                            self.hold(['ArrowRight' if direction > 0 else 'ArrowLeft'])
                            self.pulse('k')
                        return
                return super().chariot(s)

        route_args = playtest.parser().parse_args([cfg.chapter, '--out', str(cfg.out), '--timeout', str(cfg.max_min * 60)] + (['--shots-off'] if cfg.no_shots else []))
        tester = Route(page, route_args, cfg.out)
        try:
            tester.run()
        except Exception as e:
            tester.errors.append({'kind': 'tester_error', 'text': str(e), 'traceback': traceback.format_exc()})
            tester.st()
            tester.shot('异常现场')
        evidence = page.evaluate('() => window.__p3')
        seen = {m['id'] for m in evidence['marks']}
        missing = sorted(set(EXPECTED.get(cfg.chapter, [])) - seen)
        if missing:
            tester.errors.append({'kind': 'missing_marks', 'items': missing})
        if cfg.chapter == 'ch6' and not any(n['kind'] == 'dream_knife_found' and n['fightT'] < 40 for n in tester.notes):
            tester.errors.append({'kind': 'dream_knife_not_found_before_timeout'})
        bad = [e for e in evidence['events'] if e['type'] in ('loop_error', 'script_error', 'api_missing', 'fx_unknown', 'fx_error', 'tpl_px_error', 'startup_error', 'look_missing', 'video_missing')]
        if bad:
            tester.errors.append({'kind': 'game_events', 'items': bad})
        report = tester.report()
        report.update({'missingMarks': missing, 'unmeasured': tester.unmeasured,
                       'input_boundary': '真实键盘事件' if cfg.keyboard else '正式输入队列；固定60Hz；无自动判胜、血量或旗标写入'})
        (cfg.out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        (cfg.out / 'dialog_seen.txt').write_text('\n\n'.join(tester.lines), encoding='utf-8')
        print(json.dumps({'chapter': cfg.chapter, 'gameSeconds': report['seconds'], 'errors': tester.errors}, ensure_ascii=False), flush=True)
        return int(bool(tester.errors))


if __name__ == '__main__':
    raise SystemExit(main())
