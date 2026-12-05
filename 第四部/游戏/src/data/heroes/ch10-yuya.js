// 第 10 章 喷上裕也：角色招式组（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  const yuKit = (stand) => ({ hp: 100, speed: 70, standId: stand, combo: ['HS_J1', 'HS_J2', 'HS_J3'],
    rush: { tick: f(5), dmg: 2, push: 1, reach: [6, 50], depth: 10, loop: 'ora_loop', word: '咚', fx: 'fists', fist: stand, accent: '#ffc0d8', hitSfx: 'punch', finisher: 'HS_FIN' },
    guard: { pose: 'block' }, guardAttack: null, chords: {}, parry: { effect: 'reflect' }, dodge: {}, special: null, explore: { pose: 'point' }, grunt: null });
  K.yuya = K.yuya || yuKit('highway');
  K.yuya_tmp = yuKit('highway_tmp');
})();
