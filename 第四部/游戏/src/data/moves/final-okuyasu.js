// 终章 亿泰（最终战招式组）：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const M = G.MOVES;

  const HAND = '#8ab0ff', HAND2 = '#4a70d0';
  M.FIN_TH_J1 = G.boxing.move({ ...M.SP_J1, accent: HAND }, 'box_jab');
  M.FIN_TH_J2 = G.boxing.move({ ...G.starplatLegacy.SP_J2, accent: HAND }, 'box_cross');
  M.FIN_TH_J3 = Object.assign({}, M.SP_J3, { accent: HAND2, dmg: 22, guard: 'pierce', word: '削！' });
  M.FIN_TH_FIN = Object.assign({}, G.starplatLegacy.SP_FIN, { accent: HAND2, word: '削！！' });
  M.FIN_TH_U_FIN = Object.assign({}, G.starplatLegacy.SP_U_FIN, { accent: HAND2, word: '削掉！！' });
})();
