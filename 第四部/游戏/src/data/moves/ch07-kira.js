// 第 7 章 吉良吉影：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // 吉良吉影：杀手皇后刺拳二连；第一炸弹（硬币）和“去踢康一”由段 C 的 tick 来做（要放道具和危险区）
  const kqJab = (warn, dmg) => ({
    slot: 'enemy', body: 'punch', stand: 'punch', standSeq: [[1, f(3)], [2, 99]], standDx: 18,
    warn: { tier: 'W1', dur: warn }, dur: warn + f(24), active: [warn, warn + f(8)],
    melee: false, dash: { dist: 40, time: f(8), w: 8 }, dmg, push: 14, guard: 'normal',
    sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light', accent: '#f0a8d8', shake: [1, f(6)],
  });
  M.KQ_JAB = G.boxing.move(kqJab(0.4, 8), 'box_jab');
  M.KQ_JAB2 = G.boxing.move(kqJab(0.3, 10), 'box_cross');
})();
