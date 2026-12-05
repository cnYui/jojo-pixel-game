"""序章路线回归：贴边搭话与确认输入未生效时，不能误记完成或绕过覆盖断言。"""
import time
import unittest
from unittest.mock import Mock

from playwright.sync_api import sync_playwright

from test_prologue import GAME, ProTester


class FollowerRouteTests(unittest.TestCase):
    def make_tester(self):
        tester = object.__new__(ProTester)
        tester.done_steps = {'s_girlA'}
        tester.goal_seen = set()
        tester.free_at = {}
        tester.step_t0 = {}
        tester.hold = Mock()
        tester.pulse = Mock()
        tester.move = Mock(return_value=False)
        return tester

    def state(self, **overrides):
        return dict(stage='stairs_pro', x0=0, x1=640, px=40, py=156,
                    npcs=[['女生A', 24, 156], ['女生B', 20, 156]],
                    flags={'girlA': 1}, near='女生A', **overrides)

    def test_left_edge_uses_reachable_outer_side(self):
        tester = self.make_tester()
        tester.explore(self.state())
        self.assertEqual(tester.move.call_args.args[1:3], (8, 156))

    def test_stage_bounds_are_not_fixed_coordinates(self):
        tester = self.make_tester()
        state = self.state()
        state.update(x0=700, x1=1340, px=740,
                     npcs=[['女生A', 724, 156], ['女生B', 720, 156]])
        tester.explore(state)
        self.assertEqual(tester.move.call_args.args[1:3], (708, 156))

    def test_right_edge_uses_reachable_outer_side(self):
        tester = self.make_tester()
        state = self.state()
        state.update(px=600, npcs=[['女生A', 624, 156], ['女生B', 628, 156]])
        tester.explore(state)
        self.assertEqual(tester.move.call_args.args[1:3], (632, 156))

    def test_recorded_stalled_route_approaches_b_from_left(self):
        tester = self.make_tester()
        state = self.state()
        # 旧路线逐帧复现：女生已站住，玩家在 19..26 来回走，near 始终为女生A。
        state.update(px=25, py=153, npcs=[['女生A', 17, 159], ['女生B', 13, 150]])
        tester.explore(state)
        self.assertEqual(tester.move.call_args.args[1:3], (8, 150))

    def test_keypress_alone_does_not_complete_talk(self):
        tester = self.make_tester()
        state = self.state()
        state['near'] = '女生B'
        tester.explore(state)
        tester.pulse.assert_called_once_with('e')
        self.assertNotIn('s_girlB', tester.done_steps)
        # 下一帧标志仍未出现，必须允许再次按键。
        tester.explore(state)
        self.assertEqual(tester.pulse.call_count, 2)

    def test_confirm_lock_waits_without_completing_talk(self):
        tester = self.make_tester()
        state = self.state(okLocked=True)
        state['near'] = '女生B'
        tester.explore(state)
        tester.pulse.assert_not_called()
        self.assertNotIn('s_girlB', tester.done_steps)

    def test_only_observed_talk_flag_completes_step(self):
        tester = self.make_tester()
        state = self.state()
        state['flags']['girlB'] = 1
        tester.explore(state)
        self.assertIn('s_girlB', tester.done_steps)
        tester.pulse.assert_not_called()

    def test_timeout_remains_a_failure(self):
        tester = self.make_tester()
        tester.step_t0['s_girlB'] = time.monotonic() - 31
        with self.assertRaises(TimeoutError):
            tester.explore(self.state())
        self.assertNotIn('s_girlB', tester.done_steps)

    def test_edge_approach_selects_requested_npc_in_production_engine(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            page = browser.new_page()
            try:
                page.goto((GAME / 'index.html').as_uri() + '?autotest=1')
                page.wait_for_function('() => window.G?.world?.findNear')
                for npcs in ([['女生A', 24, 156], ['女生B', 20, 156]],
                             [['女生A', 624, 156], ['女生B', 628, 156]]):
                    with self.subTest(npcs=npcs):
                        tester = self.make_tester()
                        state = self.state()
                        state['npcs'] = npcs
                        tester.explore(state)
                        x, y = tester.move.call_args.args[1:3]
                        # 用独立临时对象调用生产选中逻辑，既核对实际目标，也不改写正在运行的游戏。
                        selected = page.evaluate('''({npcs, x, y}) => G.world.findNear.call({
                          player: {x, y}, stage: {hotspots: [], actors: npcs.map(([label, x, y]) =>
                            ({label, x, y, talk() {}, visible: true, team: 'npc', talkRy: 12, headY() {return 0;}}))}
                        })?.label''', dict(npcs=npcs, x=x, y=y))
                        self.assertEqual(selected, '女生B')
            finally:
                browser.close()


if __name__ == '__main__':
    unittest.main()
