// 第 7 章 吉良吉影：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  K.e_kira = {
    hp: 600, speed: 52, moves: ['KQ_JAB', 'KQ_JAB2', 'KQ_AIR_BOMB'], koStyle: 'none', idle: 'idle',
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player;
      if (!p || m.hold) return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      const fast = e.hp < e.maxHp / 2 ? 0.8 : 1;
      // 冲着康一去（tick 定时把 d.kiraGoKoichi 打开）：走到康一身边，tick 负责踢
      const ko = d.koichi;
      if (d.kiraGoKoichi && ko) {
        G.combat.walkTo(e, ko.x + (ko.x < e.x ? 16 : -16), ko.y, dt, e.speed * 1.1);
        e.facing = ko.x > e.x ? 1 : -1; e.play('walk');
        return true;
      }
      e.facing = p.x > e.x ? 1 : -1;
      const dx = Math.abs(p.x - e.x);
      if (dx > 44 || Math.abs(p.y - e.y) > 6) { G.AI.approach(e, p, 36, dt); e.play('walk'); }
      else { if (e.state === 'walk') e.state = 'idle'; e.play('idle'); }
      m.gap = (m.gap == null ? 1.2 : m.gap) - dt;
      if (m.gap > 0 || Math.abs(p.y - e.y) > 10) return true;
      if (dx > 60) {
        G.AI.tele(e, 'KQ_AIR_BOMB');
        m.gap = (2.1 + Math.random() * 0.6) * fast;
        return true;
      }
      m.n = (m.n || 0) + 1;
      G.AI.tele(e, m.n % 2 ? 'KQ_JAB' : 'KQ_JAB2');
      m.gap = (1.6 + Math.random() * 0.6) * fast;
      return true;
    },
  };
})();
