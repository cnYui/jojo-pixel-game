// 第 4 章 音石明：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;
  // 战斗机关还在 story/p4_ch4_fights.js 里，这个文件排在它后面加载。
  const { zap } = G.P4CH4.shared;

  // 音石明：吉他抡砸（W1 0.45 s，10）、余电电击（W4 0.5 s，8，身前 140 px 一条线）
  M.OT_GUITAR = {
    slot: 'enemy', body: 'guitar', warn: { tier: 'W1', dur: 0.45 }, dur: 0.45 + f(22), active: [0.45, 0.45 + f(6)], from: 'body', reach: [4, 40], depth: 10,
    dmg: 10, push: 14, guard: 'normal', sfx: 'whoosh', sfxHit: 'baseball_hit', fxHit: 'heavy', accent: '#ffffff',
  };
  M.OT_SHOCK = {
    slot: 'enemy', body: 'guitar', warn: { tier: 'W4', dur: 0.5 }, dur: 0.5 + 0.35, active: [0.5, 0.65], from: 'body', reach: [0, 140], depth: 9,
    dmg: 8, push: 10, guard: 'normal', sfx: 'thunder', sfxVol: 0.5, sfxHit: 'punch', fxHit: 'light', accent: '#ffe060',
    onStart: (a) => { zap(G.S, a.x + a.facing * 6, a.y - 16, a.x + a.facing * 140, a.y - 4, 0.35); },
  };
})();
