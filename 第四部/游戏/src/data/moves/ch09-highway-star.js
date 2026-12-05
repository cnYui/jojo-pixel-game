// 第 9 章 公路之星：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  M.HS_PUNCH = {
    slot: 'enemy', body: 'punch', stand: null, warn: { tier: 'W1', dur: 0.35 }, dur: 0.35 + f(24), active: [0.35, 0.35 + f(8)],
    melee: false, dash: { dist: 40, time: f(8), w: 8 }, dmg: 10, push: 12, guard: 'normal',
    sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light', accent: '#ff9cbc', shake: [1, f(6)],
  };
  M.HS_LUNGE = Object.assign({}, M.HS_PUNCH, { warn: { tier: 'W1', dur: 0.4 }, dur: 0.4 + f(24), active: [0.4, 0.4 + f(10)], dash: { dist: 60, time: f(10), w: 8 }, dmg: 6 });
  // 抓人：红圈 0.6 s，抓中由剧情接（连按 J 挣开）；伤害只有 1，吸养分在 tick 里算
  M.HS_GRAB = {
    slot: 'enemy', body: 'reach', stand: null, warn: { tier: 'W3', dur: 0.6 }, dur: 0.6 + f(24), active: [0.6, 0.6 + f(10)],
    melee: false, dash: { dist: 44, time: f(8), w: 10 }, dmg: 1, push: 0, guard: 'normal', grab: true,
    sfx: 'whoosh', sfxHit: 'drain', fxHit: 'light', accent: '#ff9cbc',
  };
})();
