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
  const drawFinAirBomb = (P, x, y) => {
    const px = G.px;
    px.ellipse(P, x - 6, y - 6, x + 6, y + 6, '#bfe8ff', '#ffffff', 1, 0.75);
    px.rect(P, x - 3, y - 4, 2, 2, '#ffffff', 0.9);
  };
  M.KQ_FIN_AIR_BOMB = M.KQ_AIR_BOMB || {
    slot: 'enemy', body: 'throw', stand: 'pose', standDx: 14,
    warn: { tier: 'W4', dur: 0.45 }, dur: 0.45 + f(24), active: [0.45, 0.45 + f(4)],
    melee: false, fireAt: [0.45], range: [64, 240], cd: 2.4,
    shot: { kind: 'bullet', speed: 155, life: 1.8, range: 240, dmg: 14, push: 18, explodeFx: 18, hitR: [6, 8, 22], guard: 'normal', reflect: true,
      colour: '#bfe8ff', sfxHit: 'explosion', fxHit: 'heavy', draw: drawFinAirBomb },
    sfx: 'whoosh', accent: '#f4b8cc',
  };
})();
