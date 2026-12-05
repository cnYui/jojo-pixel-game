// 第 5 章 老鼠（含打老鼠用的弹子招式）：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // 钢珠：疯狂钻石弹出去（远程，有一点散布）
  const drawBall = (P, x, y) => { const px = G.px; px.rect(P, x - 1, y - 1, 3, 3, '#c8d0e0', 1); px.rect(P, x - 1, y - 1, 1, 1, '#ffffff', 1); };
  M.CD_BALL = {
    slot: 'J1', body: 'cmd', stand: 'finger', standDx: 12, standZ: 4, dur: f(18), active: [f(6), f(8)], melee: false, from: 'stand',
    fireAt: [f(6)], link: f(12), cancel: f(12), shotAhead: 12, shotZ: 22,
    shot: { kind: 'ball', speed: 340, life: 1.2, range: 360, hitR: [3, 7, 22], dmg: 8, push: 2, energy: 2, slot: 'shot', reflect: false, tag: 'ball', draw: drawBall },
    shotMod: (a) => ({ ang: (a.facing < 0 ? Math.PI : 0) + (Math.random() - 0.5) * 0.07 }),
    sfx: 'ricochet', sfxVol: 0.4, sfxRate: 1.6, energy: 0, accent: '#ffc8e4',
  };
  M.RAT_AIM = {
    slot: 'enemy', body: 'aim', stand: null, warn: { tier: 'W4', dur: 0.5, path: (e) => { const p = G.world.player; return [[e.x, e.y], [p ? p.x : e.x + e.facing * 160, p ? p.y : e.y]]; } },
    dur: 0.5 + 0.3, active: [0.5, 0.52], melee: false, sfx: null,
  };
})();
