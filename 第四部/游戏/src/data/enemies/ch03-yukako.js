// 第 3 章 山岸由花子：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  K.e_yukako = {
    hp: 900, speed: 52, moves: ['YK_WHIP', 'YK_GRAB', 'YK_HAIR_NEEDLE'], koStyle: 'none', idle: 'idle', poiseMax: 60,
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player;
      if (!p) return true;
      if (m.hold) return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      e.facing = p.x > e.x ? 1 : -1;
      const dx = Math.abs(p.x - e.x);
      if (dx > 54 || Math.abs(p.y - e.y) > 6) G.AI.approach(e, p, 46, dt);
      else { if (e.state === 'walk') e.state = 'idle'; e.play('idle'); }
      m.gap = (m.gap == null ? 1.4 : m.gap) - dt;
      if (m.gap > 0 || G.combat.tokens() >= 1) return true;
      const near = dx <= 66 && Math.abs(p.y - e.y) <= 10;
      if ((d.yrelease || 0) > 0 || (near && Math.random() < 0.6)) G.AI.tele(e, 'YK_WHIP');
      else if (dx > 60 && Math.random() < 0.5) G.AI.tele(e, 'YK_HAIR_NEEDLE');
      else G.AI.tele(e, 'YK_GRAB');
      m.gap = (ctx && ctx.assist ? 2.2 : 1.6) + Math.random() * 0.8;
      return true;
    },
  };
})();
