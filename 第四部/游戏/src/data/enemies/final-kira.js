// 终章 吉良吉影：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  K.e_fin_kira = {
    hp: 1500, speed: 44, moves: ['KQ_PUNCH', 'KQ_TOUCH', 'KQ_FIN_AIR_BOMB'], koStyle: 'none', idle: 'idle',
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player, st = G.world.stage;
      if (!p || !st || m.hold || d.kiraHold) return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      e.facing = p.x > e.x ? 1 : -1;
      const dx = Math.abs(p.x - e.x), keep = d.kiraKeep || 46;
      if (dx > keep + 10 || Math.abs(p.y - e.y) > 6) G.AI.approach(e, p, keep, dt);
      else if (dx < 24) G.combat.walkTo(e, G.clamp(p.x + (e.x < p.x ? -keep : keep), st.x0 + 10, st.x1 - 10), e.y, dt, e.speed);
      else { if (e.state === 'walk') e.state = 'idle'; e.play('idle'); }
      m.gap = (m.gap == null ? 1.4 : m.gap) - dt;
      if (m.gap > 0 || G.combat.tokens() >= 2) return true;
      if (d.addBomb && (d.bombs || []).length < (d.maxBombs || 1) && Math.random() < 0.35) { G.AI.tele(e, 'KQ_TOUCH'); m.gap = 2.4; }
      else if (dx > 72 && Math.abs(p.y - e.y) <= 14) { G.AI.tele(e, 'KQ_FIN_AIR_BOMB'); m.gap = 2.4; }
      else if (dx <= 72 && Math.abs(p.y - e.y) <= 10) { G.AI.tele(e, 'KQ_PUNCH'); m.gap = d.kiraGap || 1.9; }
      return true;
    },
  };
})();
