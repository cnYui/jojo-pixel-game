// 第 7 章 康一·回音 ACT3：角色招式组（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  // 照分章约定从 ACT2（第3章）/ ACT1（第2章）派生：闪避、格挡、替身调查沿用，换掉招式和替身
  K.koichi_act3 = Object.assign({}, K.koichi_act2 || K.koichi || {}, {
    hp: 100, speed: 68, standId: 'echoes3', combo: ['E3_J1', 'E3_J2', 'E3_J3'], rush: null, special: null,
    guardAttack: null, chords: {}, grunt: null,
  });
})();
