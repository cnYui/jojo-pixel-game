// 终章 吉良吉影：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  //   冲拳：杀手皇后往前一扑（预警 0.45 s）。触爆：杀手皇后摸一下地面，那里亮一圈粉光，2 s 后炸（ctx.data.addBomb 由各段的 tick 管）
  M.KQ_PUNCH = G.boxing.move({
    slot: 'enemy', body: 'point', stand: 'punch', standSeq: [[1, f(3)], [2, 99]], standDx: 18,
    warn: { tier: 'W1', dur: 0.45 }, dur: 0.45 + f(26), active: [0.45, 0.45 + f(10)],
    melee: false, dash: { dist: 56, time: f(9), w: 8 }, dmg: 14, push: 14, guard: 'normal',
    sfx: 'whoosh', sfxHit: 'punch_heavy', fxHit: 'light', accent: '#f4b8cc', shake: [1, f(6)],
  }, 'box_jab');
  M.KQ_TOUCH = {
    slot: 'enemy', body: 'point', stand: 'punch', standSeq: [[2, 99]], standDx: 14,
    warn: { tier: 'W1', dur: 0.35 }, dur: 0.35 + f(30), active: [0.35, 0.35 + f(4)], melee: false, dmg: 0, guard: 'normal',
    sfx: 'whoosh', accent: '#f4b8cc',
    onStart(e, ctx) {
      if (ctx && ctx.data.addBomb) ctx.data.addBomb(e.x + e.facing * 30, e.y);
    },
  };
})();
