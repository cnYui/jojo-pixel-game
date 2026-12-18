// 第 1 章 恶劣连队与形兆：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;
  // 战斗机关还在 story/p4_ch1_fights.js 里，这个文件排在它后面加载。
  const { player } = G.P4CH1.shared;

  // 一个兵的 brain：走到自己的位置（mem.home），开火由战斗 tick 统一下令（mem.order = 招式 id）
  const unitBrain = (e, dt) => {
    const m = e.mem, p = player();
    if (!p) return true;
    if (e.state !== 'idle' && e.state !== 'walk') return true;
    if (e.fly) e.z = e.fly.z + Math.round(Math.sin(G.clk.world * 3 + e.uid) * 2);
    const h = m.home;
    if (h && Math.hypot(h[0] - e.x, h[1] - e.y) > 2) G.combat.walkTo(e, h[0], h[1], dt, e.speed);
    else { if (e.state === 'walk') e.state = 'idle'; e.play('idle'); }
    const tg = m.tgt || p;
    e.facing = tg.x > e.x ? 1 : -1;
    if (m.order) { const id = m.order; m.order = null; G.AI.tele(e, id, { target: tg }); }
    return true;
  };
  K.e_bc_soldier = { hp: 6, speed: 34, moves: [], koStyle: 'fly', idle: 'idle', brain: unitBrain };
  K.e_bc_tank = { hp: 40, speed: 22, moves: [], koStyle: 'fly', idle: 'idle', armor: true, brain: unitBrain };
  K.e_bc_heli = { hp: 30, speed: 30, moves: [], koStyle: 'fly', idle: 'idle', fly: { z: 22 }, brain: unitBrain };
  K.e_keicho = { hp: 500, speed: 0, moves: [], koStyle: 'none', idle: 'point', enemyUltimate: 'keicho', brain: (e) => { const p = player(); if (p) e.facing = p.x > e.x ? 1 : -1; return true; } };
})();
