// 第 7 章 康一·回音 ACT3：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const M = G.MOVES;

  // 回音 ACT3（康一）：近身拳三连，伤害偏低；没有连打（设计文档 3.3）。U「3 FREEZE」由段 B 用 kitOverride 按重量条开窗
  // 爆炸的击退都压在 24 以下：引擎里 push ≥ 24 会打出倒地（down），康一的图没有倒地动作
  const E3 = '#7af0b8';
  //   出拳的是 ACT3，康一本人站着指挥（body 'idle'：康一的图只有 idle / walk / bow，没有出拳的身体动作）
  M.E3_J1 = G.boxing.move({ ...M.SP_J1, body: 'idle', dmg: 7, accent: E3, poiseDmg: 10 }, 'box_jab');
  M.E3_J2 = G.boxing.move({ ...G.starplatLegacy.SP_J2, body: 'idle', dmg: 7, accent: E3, poiseDmg: 10 }, 'box_cross');
  M.E3_J3 = Object.assign({}, M.SP_J3, { body: 'idle', dmg: 12, accent: E3, word: null, launch: null, push: 16, poiseDmg: 20 });
  M.E3_FIN = G.boxing.move({ ...G.starplatLegacy.SP_FIN, body: 'cmd', dmg: 14, push: 18, launch: null, accent: E3, word: '3 FREEZE!!' }, 'box_finish');
  M.E3_U = {
    slot: 'special', from: 'body', reach: [-20, 90], depth: 20, dmg: 90, push: 6, energy: 0, poiseDmg: 999,
    guard: 'none', sfxHit: 'wall_slam', fxHit: 'finisher', accent: E3, shake: [5, 0.35],
  };
})();
