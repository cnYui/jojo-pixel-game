// 第 10 章 宫本辉之辅：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const M = G.MOVES;

  M.TE_SHURIKEN = { slot: 'enemy', body: 'point', stand: null, warn: { tier: 'W4', dur: 0.45 }, dur: 0.8, active: [0.45, 0.48], melee: false, fireAt: [0.45],
    shot: { kind: 'bullet', n: 3, spread: 12, speed: 170, dmg: 6, life: 1.6, hitR: [3, 5, 18], colour: '#fbf8ef' }, sfx: 'whoosh' };
  // 陷阱纸：打开往前一扔，纸上画的东西冒出来（火往前滚、纸蝎子爬、地上一道电光）
  const trap = (kind, shot) => ({ slot: 'enemy', body: 'point', stand: null, warn: { tier: 'W4', dur: 0.6 }, dur: 1.0, active: [0.6, 0.63], melee: false,
    fireAt: [0.6], shot, sfx: 'card_flip', trap: kind });
  M.TE_FIRE = trap(0, { kind: 'bullet', n: 1, speed: 90, dmg: 9, life: 2.2, hitR: [6, 6, 20], colour: '#ff9a2a' });
  M.TE_SCORP = trap(1, { kind: 'bullet', n: 3, spread: 18, speed: 60, dmg: 5, life: 3, hitR: [4, 4, 8], colour: '#5a3020' });
  M.TE_SPARK = trap(2, { kind: 'bullet', n: 1, speed: 200, dmg: 8, life: 1.4, hitR: [4, 8, 10], colour: '#fff6a0' });
})();
