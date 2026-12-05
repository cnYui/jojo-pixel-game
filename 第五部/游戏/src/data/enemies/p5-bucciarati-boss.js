// 第 1 章敌方布加拉提的配置和 AI。
'use strict';
(function () {
  const G = window.G;

  G.KITS.p5_bucciarati = { hp: 140, speed: 54, standId: 'stickyfingers', koStyle: 'none', moves: [],
    brain(e, dt, c) {
      if (!dt || !c) return true;
      const p = c.player, d = c.data;
      if (d.hidden > 0 || d.action > 0) return true;
      e.facing = p.x >= e.x ? 1 : -1;
      // 停靠距离和拳的有效距离均按当前人物大小核对，保持近身三连能命中。
      G.AI.approach(e, p, 20, dt);
      d.jab = (d.jab || 0) - dt;
      if (d.jab <= 0 && Math.abs(e.x - p.x) < 30 && Math.abs(e.y - p.y) < 10) {
        G.AI.tele(e, 'P5_SF_J'); d.jab = 1.5; d.jabs = (d.jabs || 0) + 1;
        G.S.mark('p5_ch1_jabs');
      }
      return true;
    } };
})();
