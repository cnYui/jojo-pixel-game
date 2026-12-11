// 第 1 章：乔鲁诺的拳和敌方布加拉提的招式数值。
'use strict';
(function () {
  const G = window.G;

  for (const [slot, pose] of [['J1','box_jab'], ['J2','box_cross'], ['J3','box_upper'], ['FIN','box_finish']]) G.MOVES['P5_GE_' + slot] = G.boxing.move({ ...G.starplatLegacy['SP_' + slot],
    word: slot === 'J3' || slot === 'FIN' ? 'MUDA!' : null, accent: '#edc862', push: slot === 'FIN' ? 12 : 3, launch: null,
  }, pose);
  G.MOVES.P5_GE_U_FIN = { ...G.MOVES.SP_U_FIN, accent: '#edc862', word: 'ムダムダッ！' };
  G.MOVES.P5_SF_J = { slot: 'enemy', body: 'attack', stand: 'box_rush', standDx: 12,
    standSeq: [[0,.08],[1,.125],[2,.16],[3,.18],[4,.24],[5,.32],[0,.36],[1,.42],[2,.52],[0,99]],
    dur: .72, active: [.08, .48], every: .18, hits: 3, reach: [0, 48], depth: 12,
    dmg: 7, push: 2, guard: 'normal', sfx: 'whoosh', sfxHit: 'punch', warn: { tier: 'W1', dur: .35 } };
})();
