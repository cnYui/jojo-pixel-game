// 第 4 章 音石明：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  K.e_otoishi = {
    hp: 300, speed: 52, moves: [], koStyle: 'ko', idle: 'idle',
    brain(e, dt, ctx) {
      const m = e.mem, p = G.world.player;
      if (!p || m.hold) return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      e.facing = p.x > e.x ? 1 : -1;
      const dx = Math.abs(p.x - e.x);
      if (dx > 34 || Math.abs(p.y - e.y) > 6) G.AI.approach(e, p, 32, dt); else e.play('idle');
      m.gap = (m.gap == null ? 1.2 : m.gap) - dt;
      m.shock = (m.shock == null ? 3 : m.shock) - dt;
      if (G.combat.tokens() >= 1) return true;
      if (m.shock <= 0 && dx < 150 && Math.abs(p.y - e.y) < 10) { G.AI.tele(e, 'OT_SHOCK'); m.shock = 5; m.gap = 1.2; return true; }
      if (m.gap <= 0 && dx < 46 && Math.abs(p.y - e.y) < 10) { G.AI.tele(e, 'OT_GUITAR'); m.gap = 1.6; }
      return true;
    },
  };
})();
