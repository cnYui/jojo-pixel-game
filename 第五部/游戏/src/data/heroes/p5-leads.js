// 序章 / 第 1 章出场角色的招式组：乔鲁诺、布加拉提、康一。
'use strict';
(function () {
  const G = window.G;

  for (const [cid, hp, standId] of [['giorno', 130, 'goldexp'], ['bucciarati', 150, 'stickyfingers'], ['koichi', 100, 'echoes3']]) {
    G.KITS[cid] = { hp, speed: 66, standId };
  }
  Object.assign(G.KITS.koichi, {
    combo: ['P5_KO_J1', 'P5_KO_J2', 'P5_KO_J3'],
    rush: { tick: 4 / 60, dmg: 4, push: 0, reach: [0, 52], depth: 12,
      word: 'ACT3', hitSfx: 'punch', finisher: 'P5_KO_FIN' },
    guard: { pose: 'block' }, dodge: {}, parry: {},
  });
})();
