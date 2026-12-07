// 仗助·疯狂钻石的招式数值。数值照搬第三部承太郎（开发脚本 §0），只换粉色和 DORA 字。
'use strict';
(function () {
  const G = window.G;
  const M = G.MOVES;

  const CD = '#ffb0d8', CD2 = '#ff70c0';
  // ======================================================================= 东方仗助 · 疯狂钻石
  M.CD_J1 = Object.assign({}, M.SP_J1, { accent: CD });
  M.CD_J2 = Object.assign({}, G.starplatLegacy.SP_J2, { accent: CD });
  M.CD_J3 = Object.assign({}, M.SP_J3, { accent: CD, word: 'DORA!' });
  M.CD_FIN = Object.assign({}, G.starplatLegacy.SP_FIN, { accent: CD2, word: 'DORA!!' });
  M.CD_U_FIN = Object.assign({}, G.starplatLegacy.SP_U_FIN, { accent: CD2, word: 'DORA!!!' });
})();
