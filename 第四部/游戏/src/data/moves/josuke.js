// 仗助·疯狂钻石的招式数值。数值照搬第三部承太郎（开发脚本 §0），只换粉色和 DORA 字。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  const CD = '#ffb0d8', CD2 = '#ff70c0';
  // ======================================================================= 东方仗助 · 疯狂钻石
  M.CD_J1 = Object.assign({}, M.SP_J1, { accent: CD });
  M.CD_J2 = Object.assign({}, G.starplatLegacy.SP_J2, { accent: CD });
  M.CD_J3 = Object.assign({}, M.SP_J3, { accent: CD, word: 'DORA!' });
  M.CD_FIN = Object.assign({}, G.starplatLegacy.SP_FIN, { accent: CD2, word: 'DORA!!' });
  M.CD_U_FIN = Object.assign({}, G.starplatLegacy.SP_U_FIN, { accent: CD2, word: 'DORA!!!' });
  M.CR_FIX_BURST = G.boxing.move({
    slot: 'technique', body: 'cmd', dur: f(26), active: [f(6), f(12)], from: 'body', reach: [0, 74], depth: 14,
    dmg: 20, push: 24, launch: { z: 10, t: f(24) }, energy: 5, poiseDmg: 25, cd: 1.6, stopAll: f(5), cancel: f(16),
    step: 4, sfx: 'wall_slam', sfxHit: 'punch_heavy', fxHit: 'heavy', accent: CD2, shake: [3, f(12)],
    flashTarget: f(2), word: 'DORA!!', standDx: 18,
    activeFx: [
      { name: 'shockwave', dx: 24, kw: { r_max: 44, squash: 0.35, colour: CD, dur: 0.32, width: 2 }, life: 0.32 },
      { name: 'burst', dx: 24, kw: { n: 16, speed: 120, life: 0.45, colours: [CD, CD2, '#e8e0d0'], gravity: 280, angle: 90, spread: 140, size: 2 }, life: 0.45 },
      { name: 'crack', dx: 24, kw: { size: 16 }, life: 0.6 },
    ],
  }, 'box_upper');
})();
