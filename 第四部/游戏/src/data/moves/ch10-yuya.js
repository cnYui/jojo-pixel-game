// 第 10 章 喷上裕也：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  //   J 公路之星连踢（伤害低）；U 吸养分（能量 100）由战斗自己处理：自己和仗助回血、紧张槽 −40
  const HS = '#ff70a0';
  M.HS_J1 = Object.assign({}, M.SP_J1, { accent: HS, dmg: 8, word: null });
  M.HS_J2 = Object.assign({}, G.starplatLegacy.SP_J2, { accent: HS, dmg: 8 });
  M.HS_J3 = Object.assign({}, M.SP_J3, { accent: HS, dmg: 14, word: '咚！' });
  M.HS_FIN = Object.assign({}, G.starplatLegacy.SP_FIN, { accent: HS, dmg: 14, word: '咚!!' });
  M.HW_PURSUIT = {
    slot: 'technique', body: 'cmd', stand: 'reach', standDx: 18, dur: f(22), active: [f(4), f(14)], melee: false,
    dash: { dist: 76, time: f(10), w: 12 }, dmg: 16, push: 16, energy: 4, poiseDmg: 20, guard: 'pierce', cd: 1.5,
    stop: f(4), cancel: f(16), ghostDash: true, lines: true, sfx: 'whoosh', sfxHit: 'punch_heavy', fxHit: 'heavy',
    accent: HS, word: '追击！', shake: [2, f(10)], flashTarget: f(2),
  };
  M.HW_U_FIN = {
    slot: 'special', from: 'body', reach: [-10, 76], depth: 16, dmg: 85, push: 36, energy: 0, poiseDmg: 999,
    guard: 'none', sfxHit: 'ko_hit', fxHit: 'finisher', accent: HS, shake: [5, f(20)], word: '吸干！',
  };
})();
