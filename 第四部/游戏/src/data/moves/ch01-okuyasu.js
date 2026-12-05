// 第 1 章 敌方亿泰：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;
  // 战斗机关还在 story/p4_ch1_fights.js 里，这个文件排在它后面加载。
  const { pullStart, brickStart } = G.P4CH1.shared;

  // 削：右手举过头 0.5 s（地上一道白色竖裂），往前一抹。不能格挡
  const erase = (warn) => ({
    slot: 'enemy', body: 'cmd', stand: 'erase', standDx: 14, warn: { tier: 'W1', dur: warn }, dur: warn + f(22), active: [warn, warn + f(8)],
    reach: [0, 76], depth: 12, dmg: 18, push: 14, guard: 'none', sfx: 'whoosh', sfxHit: 'void_eat', fxHit: 'heavy', accent: '#9ab0ff',
    shake: [3, f(10)], word: null,
  });
  M.OK_ERASE = erase(0.5);
  M.OK_ERASE_FAST = erase(0.35);
  // 拉近：两人之间地上一道黑缝 0.4 s；判定那一刻仗助不在闪避里，就被拉到亿泰面前（onStart 处理），接一次快的削
  M.OK_PULL = {
    slot: 'enemy', body: 'cmd', stand: 'pull', standDx: 14, warn: { tier: 'W3', dur: 0.4 }, dur: f(20), active: [0, f(2)], melee: false, dmg: 0,
    sfx: 'void_eat', onStart: (a) => pullStart(a),
  };
  // 扔砖：削掉墙角，砖头从墙角飞向亿泰（tick 里飞）
  M.OK_BRICK = {
    slot: 'enemy', body: 'cmd', stand: 'erase', standDx: 14, warn: { tier: 'W3', dur: 0.5 }, dur: f(24), active: [0, f(2)], melee: false, dmg: 0,
    sfx: 'void_eat', onStart: (a) => brickStart(a),
  };
})();
