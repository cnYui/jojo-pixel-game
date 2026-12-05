// 第 10 章 支仓未起隆：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const M = G.MOVES;

  //   不能出拳（J 只是比划一下，伤害 1）；U 由战斗自己处理（变磁铁 / 变电线），kit 里不挂必杀，免得走切入
  M.MK_POKE = Object.assign({}, M.SP_J1, { slot: 'J1', stand: null, standSeq: null, dmg: 1, push: 2, energy: 0, accent: '#a0e0e0', reach: [4, 26],
    sfxHit: 'blip', word: null });
})();
