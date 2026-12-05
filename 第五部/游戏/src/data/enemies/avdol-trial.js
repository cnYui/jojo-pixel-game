// 序1 阿布德尔的试探：敌人配置和 AI；招式数值在 src/data/moves/avdol-trial.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  K.e_avdol_test = {
    hp: 999, speed: 0, standId: 'magred', moves: ['MR_FIREBALL', 'MR_FLAME_JET', 'MR_RED_BIND'], untargetable: true,
    koStyle: 'none', idle: 'idle',
    // brain avdol_test：按 ctx.data.step 出招（1 不出、2 每 70f 火球、3 一次火柱（失败重来）、4 红色束缚、5 每 120f 火球、6 停手）
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {};
      const m = e.mem;
      e.facing = -1;
      if (e.state !== 'idle' && e.state !== 'walk') return true;   // 出招中交给默认的招式更新
      const step = d.step || 1;
      if (m.lastStep !== step) { m.lastStep = step; m.gap = step === 2 ? 0.8 : step === 5 ? 1.2 : 0.6; }
      m.gap = (m.gap || 0) - dt;
      const p = G.world.player;
      if (!p || p.state === 'down' || m.gap > 0) return true;
      if (step === 2) { G.AI.tele(e, 'MR_FIREBALL'); m.gap = f(70); }
      else if (step === 3) {
        if (!d.jetActive) { G.AI.tele(e, 'MR_FLAME_JET'); m.gap = 1.6; }
      } else if (step === 4) { G.AI.tele(e, 'MR_RED_BIND'); m.gap = 1.6; }
      else if (step === 5) { G.AI.tele(e, 'MR_FIREBALL'); m.gap = f(120); }
      return true;
    },
  };
})();
