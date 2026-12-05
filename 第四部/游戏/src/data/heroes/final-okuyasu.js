// 终章 亿泰（最终战招式组）：角色招式组（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  K.fin_okuyasu = {
    hp: 140, speed: 62, standId: 'fin_thehand',
    combo: ['FIN_TH_J1', 'FIN_TH_J2', 'FIN_TH_J3'],
    rush: { tick: f(4), dmg: 4, push: 1, reach: [6, 52], depth: 10, loop: 'ora_loop', word: null, fx: 'fists', fist: 'fin_thehand',
      accent: '#c8e0f2', hitSfx: 'punch', finisher: 'FIN_TH_FIN', pose: 'box_rush' },
    guard: { pose: 'block' }, guardAttack: null, chords: {}, parry: { effect: 'reflect' }, dodge: {},
    special: { name: '削掉吧', title: 'fin_okuyasu', bg: 'radial', colours: ['#1a2a5a', '#0a1230', '#2c4a9a'], run: spOkuyasu, pose: 'cmd' },
    explore: { pose: 'punch' }, grunt: 'grunt_jotaro',
  };
  // 削掉吧：连削三次，每次把对手拉到面前再一抹
  async function spOkuyasu(p, C) {
    for (let i = 0; i < 3; i++) {
      const t = C.target(200);
      if (t) { t.x = p.x + p.facing * 30; t.y = p.y; }
      G.audio.sfx('void_eat', { vol: 0.8 });
      C.stand('punch', { dx: 22, seq: [[2, 99]] });
      const hit = C.hitArea(C.front(0, 60, 14), 'FIN_TH_U_FIN');
      if (hit.length) C.shake(4, f(12));
      await C.wait(0.3);
    }
  }
})();
