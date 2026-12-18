// 第 9 章 公路之星：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  // 隧道里的脚印形态：一直贴着追，偶尔扑一下；被打散时（m.scatter）不动
  K.e_highway_feet = {
    hp: 999, speed: 56, moves: ['HS_LUNGE'], koStyle: 'none', idle: 'idle', armor: true,
    brain(e, dt, ctx) {
      const m = e.mem, p = G.world.player;
      if (!p || m.scatter > 0 || m.hold) return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      const dx = p.x - e.x;
      if (Math.abs(dx) > 12 || Math.abs(p.y - e.y) > 4) G.combat.walkTo(e, p.x - Math.sign(dx || 1) * 8, p.y, dt, e.speed * (ctx && ctx.assist ? 0.85 : 1));
      e.facing = dx > 0 ? 1 : -1;
      m.gap = (m.gap == null ? 3 : m.gap) - dt;
      if (m.gap <= 0 && Math.abs(dx) < 70 && Math.abs(dx) > 24 && Math.abs(p.y - e.y) < 8) { G.AI.tele(e, 'HS_LUNGE'); m.gap = 3 + Math.random() * 2; }
      return true;
    },
  };
  K.e_highway = {
    hp: 420, speed: 48, moves: ['HS_PUNCH', 'HS_GRAB', 'HS_PHANTOM'], koStyle: 'none', idle: 'idle',
    brain(e, dt, ctx) {
      const m = e.mem, p = G.world.player;
      if (!p || m.hold || (m.stun || 0) > 0) { m.stun = Math.max(0, (m.stun || 0) - dt); return true; }
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      const dx = p.x - e.x;
      e.facing = dx > 0 ? 1 : -1;
      if (Math.abs(dx) > 34 || Math.abs(p.y - e.y) > 5) G.AI.approach(e, p, 28, dt);
      else { if (e.state === 'walk') e.state = 'idle'; e.play('idle'); }
      m.gap = (m.gap == null ? 1.6 : m.gap) - dt;
      if (m.gap > 0 || Math.abs(p.y - e.y) > 10) return true;
      if (Math.abs(dx) > 56) {
        G.AI.tele(e, 'HS_PHANTOM');
        m.gap = (ctx && ctx.assist ? 2.6 : 2.1) + Math.random() * 0.6;
        return true;
      }
      m.n = (m.n || 0) + 1;
      G.AI.tele(e, m.n % 3 === 0 ? 'HS_GRAB' : 'HS_PUNCH');
      m.gap = (ctx && ctx.assist ? 2.4 : 1.8) + Math.random() * 0.6;
      return true;
    },
  };
})();
