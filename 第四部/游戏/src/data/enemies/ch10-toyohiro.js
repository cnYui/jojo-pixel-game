// 第 10 章 钢田一丰大（超级飞翔）：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;
  const R = G.P4CH10;

  K.e_toyohiro = {
    hp: 800, speed: 50, moves: ['TY_KICK', 'TY_BOLTS', 'TY_BAR'], koStyle: 'none', idle: 'idle', armor: false,
    // 在铁架里：打不动，力气从铁架弹回来（打的人自己挨）
    dmgMul: (t) => (t.mem.merged ? 0 : 1),
    onHitBy(t, att, m) {
      if (!t.mem.merged || !att || att.team === 'enemy') return null;
      const now = G.clk.world;
      if (now - (t.mem.reflT || -9) < 0.3) return null;
      t.mem.reflT = now;
      const dmg = Math.min(12, Math.max(3, Math.round((m.dmg || 4) * 0.8)));
      G.defer(0.05, () => {
        if (G.world.fight && att.hp > 0) G.combat.hit(null, att, { slot: 'enemy', dmg, push: 8, guard: 'none', sfxHit: 'metal_crunch', fxHit: 'light', accent: '#8cd88c' });
      });
      G.S.sfxText('弹回来了！', att, { dur: 0.6 });
      const c = G.world.fight;
      if (c && c.data) {
        c.data.reflects = (c.data.reflects || 0) + 1;
        c.data.towerRebound = { at: c.t, x: t.x, y: t.y - 10, targetX: att.x, targetY: att.y - 14 };
      }
      return null;
    },
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player, st = G.world.stage;
      if (!p || !st || m.hold || d.phase === 'B') return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      // 钻进铁架 / 出来：段 C 待在里面更久
      const inT = d.phase === 'C' ? 4 : 3, outT = d.phase === 'C' ? 3.5 : 6 + Math.random() * 2;
      m.mt = (m.mt || 0) + dt;
      if (!m.merged && m.mt >= (m.outFor || outT)) { R.merge(e, true); m.mt = 0; m.inFor = inT; }
      else if (m.merged && m.mt >= (m.inFor || inT)) { R.merge(e, false); m.mt = 0; m.outFor = outT; }
      e.facing = p.x > e.x ? 1 : -1;
      m.gap = (m.gap == null ? 1.6 : m.gap) - dt;
      if (m.merged) {
        // 在铁架里顺着梁慢慢挪，隔一会儿扔一把螺栓
        G.combat.walkTo(e, G.clamp(p.x + (e.x < p.x ? -70 : 70), st.x0 + 6, st.x1 - 6), e.y, dt, 30);
        if (m.gap <= 0 && G.combat.tokens() < 2) { G.AI.tele(e, 'TY_BOLTS'); m.gap = 1.6; }
        return true;
      }
      const dx = Math.abs(p.x - e.x);
      if (dx > 34 || Math.abs(p.y - e.y) > 4) G.AI.approach(e, p, 28, dt);
      else { if (e.state === 'walk') e.state = 'idle'; e.play('idle'); }
      if (m.gap > 0 || G.combat.tokens() >= 2) return true;
      const pick = dx < 40 ? (Math.random() < 0.6 ? 'TY_KICK' : 'TY_BAR') : dx < 90 ? 'TY_BAR' : 'TY_BOLTS';
      G.AI.tele(e, pick);
      m.gap = 1.5 + Math.random() * 0.8;
      return true;
    },
  };
})();
