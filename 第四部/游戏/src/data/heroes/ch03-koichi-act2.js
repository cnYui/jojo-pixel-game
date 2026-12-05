// 第 3 章 康一：ACT1 限定招式和 ACT2：角色招式组（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  K.koichi_act2 = Object.assign({}, K.koichi, {
    standId: 'echoes2', combo: ['EC2_T1', 'EC2_T2', 'EC2_T3'], rush: null, parry: {}, special: null, explore: { pose: 'punch' },
  });
})();
