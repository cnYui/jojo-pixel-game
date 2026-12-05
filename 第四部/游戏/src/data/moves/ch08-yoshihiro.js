// 第 8 章 吉良吉廣：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // 探身挥一道白光：近身 8 伤（伤害系数 ×1.1 另外乘）。往前扑 36 px
  M.YH_SLASH = {
    slot: 'enemy', body: 'throw', stand: null, warn: { tier: 'W1', dur: 0.6 }, dur: 0.6 + f(24), active: [0.6, 0.6 + f(8)],
    melee: false, dash: { dist: 36, time: f(8), w: 10 }, dmg: 8, push: 10, guard: 'normal',
    sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light', accent: '#f4ecd8', shake: [1, f(6)],
  };
  // 远了就扔茶杯：横着飞，L 挡得住，精准格挡打回去
  M.YH_CUP = {
    slot: 'enemy', body: 'throw', stand: null, warn: { tier: 'W1', dur: 0.55 }, dur: 0.55 + f(20), active: [0.55, 0.56], melee: false,
    fireAt: [0.55], sfx: 'whoosh', sfxVol: 0.5,
    shot: { kind: 'img', image: 'props/teacup', speed: 170, life: 2.4, r: 4, hitR: [6, 6, 18], dmg: 6, push: 6, guard: 'normal', reflect: true },
    shotFrom(e) { const p = G.world.player; return { x: e.x + e.facing * 8, y: p ? p.y : e.y, z: 16 }; },
  };
})();
