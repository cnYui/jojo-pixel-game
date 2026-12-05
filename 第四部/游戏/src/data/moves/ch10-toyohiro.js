// 第 10 章 钢田一丰大（超级飞翔）：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ---- 丰大的招
  M.TY_KICK = { slot: 'enemy', body: 'cmd', stand: null, warn: { tier: 'W1', dur: 0.45 }, dur: 0.45 + f(26), active: [0.45, 0.45 + f(6)],
    melee: true, from: 'body', reach: [0, 40], depth: 8, dmg: 10, push: 16, guard: 'normal', sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light', accent: '#8cd88c' };
  M.TY_BOLTS = { slot: 'enemy', body: 'cmd', stand: null, warn: { tier: 'W4', dur: 0.5 }, dur: 0.9, active: [0.5, 0.53], melee: false, fireAt: [0.5],
    shot: { kind: 'bullet', n: 3, spread: 10, speed: 140, dmg: 7, life: 1.8, hitR: [3, 5, 18], colour: '#c8ccd8' }, sfx: 'metal_crunch', sfxVol: 0.5 };
  // 铁架里伸出钢条横扫：W2 预警 0.6 s，够得远（90 px）
  M.TY_BAR = { slot: 'enemy', body: 'idle', stand: null, warn: { tier: 'W2', dur: 0.6 }, dur: 0.6 + f(30), active: [0.6, 0.6 + f(8)],
    melee: true, from: 'body', reach: [0, 90], depth: 10, dmg: 12, push: 22, guard: 'normal', sfx: 'metal_crunch', sfxHit: 'punch_heavy', fxHit: 'heavy',
    accent: '#c8ccd8', shake: [2, f(10)], word: '锵！' };
})();
