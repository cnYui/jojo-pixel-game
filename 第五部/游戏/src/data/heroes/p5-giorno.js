// 第 1 章起乔鲁诺的招式组；招式数值在 src/data/moves/p5-ch01.js。
'use strict';
(function () {
  const G = window.G;

  Object.assign(G.KITS.giorno, {
    combo: ['P5_GE_J1', 'P5_GE_J2', 'P5_GE_J3'],
    rush: { tick: 4 / 60, dmg: 4, push: 0, reach: [0, 52], depth: 12, word: 'MUDA', fx: 'fists', fist: 'goldexp', accent: '#f6cf68', hitSfx: 'punch', finisher: 'P5_GE_FIN', pose: 'box_rush' },
    guard: { pose: 'block' }, dodge: {}, parry: {},
  });
})();
