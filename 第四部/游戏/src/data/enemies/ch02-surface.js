// 第 2 章 表面（间田）：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;
  // 战斗机关还在 story/p4_ch2_fights.js 里，这个文件排在它后面加载。
  const { sfReady, clamp } = G.P4CH2.shared;

  const CHAIN = { SF_J1: 'SF_J2', SF_J2: 'SF_J3' };
  const evadeWord = (e) => { const t = G.clk.world; if (t - (e.mem.wordT || -9) < 0.6) return null; e.mem.wordT = t; return '哼～'; };
  K.e_surface = {
    hp: 600, speed: 60, moves: ['SF_J1', 'SF_DASH', 'SF_KICK', 'SF_SHOT'], koStyle: 'none', idle: 'idle',
    onHitBy(t, att, m) {
      const c = G.world.fight, d = c ? c.data : {};
      if (!att) return null;
      // 段 A 演抛笔、段 B 没扎到手之前：什么都打不到它（碎玻璃那一招之前，它躲得太快）
      if (d.untouchable) { t.evadeWord = evadeWord(t); return 'evade'; }
      if (m.slot === 'shot' || m.slot === 'special' || d.noDodge) return null;
      // 正面的近身拳：侧身躲开（往上或往下让 5 px），接着照样回一拳
      if (sfReady(t) && Math.sign(att.x - t.x) === (t.facing || 1)) {
        G.world.move(t, 0, t.y > att.y ? 5 : -5);
        t.evadeWord = evadeWord(t);
        if (!(t.mem.counter > 0)) t.mem.counter = 0.18;
        return 'evade';
      }
      return null;
    },
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player, st = G.world.stage;
      if (!p || !st) return true;
      if (e.atk) {
        // 冲刺时地上留一道木屑
        if (e.atkId === 'SF_DASH' && e.atkT >= e.atk.active[0] && G.clk.world - (m.chipT || -9) > 0.06 && G.fx) {
          m.chipT = G.clk.world;
          G.fx.spawn('burst', { x: e.x - e.facing * 6, y: e.y - 2, n: 3, speed: 16, colours: ['#c89a5a', '#8a5a2a'], gravity: 120, life: 0.5 }, { life: 0.6, by: e });
        }
        m.lastAtk = e.atkId;
        return true;
      }
      if (m.lastAtk) {
        // 一招出完：模仿拳接着下一拳（J1 → J2 → J3），整套打完才露破绽 0.85 s
        const nx = CHAIN[m.lastAtk];
        m.lastAtk = null;
        if (nx && !d.cut && dt !== 0 && G.combat.tokens() < 2) { G.AI.tele(e, nx); return true; }
        m.open = 0.85;
      }
      if (!dt) return true;
      if (m.hold || m.ctrl || d.penMode) { if (!m.ctrl) e.play('idle'); return true; }
      if (e.state !== 'idle') return true;
      if (m.open > 0) { m.open -= dt; e.play(d.cut ? 'hurt' : 'shock'); return true; }
      const dx = p.x - e.x, adx = Math.abs(dx), dir = Math.sign(dx) || 1;
      e.facing = dir;                                 // 一直盯着对手（视线）
      if (m.counter > 0) {
        m.counter -= dt;
        if (m.counter <= 0 && !d.cut && adx < 60) { G.AI.tele(e, 'SF_J1'); return true; }
      }
      // 保持 46 px 左右，慢慢对齐到同一行
      const keep = 46;
      let mx = 0;
      if (adx > keep + 10) mx = dir; else if (adx < keep - 12) mx = -dir;
      const my = clamp(p.y - e.y, -18 * dt, 18 * dt);
      if (mx) { G.world.move(e, mx * e.speed * dt, my); e.play('walk'); } else { if (my) G.world.move(e, 0, my); e.play('idle'); }
      e.facing = dir;
      m.gap = (m.gap == null ? 1.4 : m.gap) - dt;
      if (m.gap > 0 || G.combat.tokens() >= 2 || Math.abs(p.y - e.y) > 12) return true;
      let id;
      if (d.cut) id = adx < 44 ? 'SF_KICK' : adx > 120 ? 'SF_SHOT' : (Math.random() < 0.65 ? 'SF_DASH' : 'SF_SHOT');
      else if (adx < 60) id = Math.random() < 0.7 ? 'SF_J1' : 'SF_KICK';
      else id = adx > 130 ? 'SF_SHOT' : (Math.random() < 0.55 ? 'SF_DASH' : 'SF_SHOT');
      G.AI.tele(e, id);
      m.gap = (d.cut ? 1.3 : 1.6) + Math.random() * 0.8;
      return true;
    },
  };
})();
