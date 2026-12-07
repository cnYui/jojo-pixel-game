// 第 10 章 喷上裕也：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const M = G.MOVES;

  //   J 公路之星连踢（伤害低）；U 吸养分（能量 100）由战斗自己处理：自己和仗助回血、紧张槽 −40
  const HS = '#ff70a0';
  M.HS_J1 = Object.assign({}, M.SP_J1, { accent: HS, dmg: 6, word: null });
  M.HS_J2 = Object.assign({}, G.starplatLegacy.SP_J2, { accent: HS, dmg: 6 });
  M.HS_J3 = Object.assign({}, M.SP_J3, { accent: HS, dmg: 11, word: '咚！' });
  M.HS_FIN = Object.assign({}, G.starplatLegacy.SP_FIN, { accent: HS, dmg: 10, word: '咚!!' });
})();
