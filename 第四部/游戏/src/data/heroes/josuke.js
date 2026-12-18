// 东方仗助的角色招式组和大招；走速 66（承太郎 64）。亿泰、康一第一次能操作是第2章，后面各章都要用。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  K.josuke = {
    hp: 130, speed: 66, standId: 'crazyd',
    combo: ['CD_J1', 'CD_J2', 'CD_J3'],
    // 喊声（ora_voice）是承太郎的声音，仗助不配；连打的拳声循环照用
    rush: {
      tick: f(4), dmg: 4, push: 1, reach: [6, 52], depth: 10, loop: 'ora_loop', word: 'DORA',
      fx: 'fists', fist: 'crazyd', accent: '#ffc8e4', hitSfx: 'punch', finisher: 'CD_FIN',
    },
    guard: { pose: 'block' }, technique: { name: '碎岩爆破', move: 'CR_FIX_BURST' }, guardAttack: null, chords: {}, parry: { effect: 'reflect' }, dodge: {},
    special: { name: '多拉拉拉拉', title: 'josuke', bg: 'radial', colours: ['#6a1a4a', '#3a0a28', '#a8306e'], run: spJosuke, pose: 'cmd' },
    explore: { pose: 'punch' }, grunt: 'grunt_jotaro',
  };
  function spJosuke(p, C) {
    return G.runPunchUltimate(C, {
      intro: 'u_intro', dash: 'u_dash', rush: 'u_punch_rush', fin: 'u_punch_fin',
      fist: 'crazyd', word: 'DORA', hitMove: 'CD_U_FIN', colour: '#ffd0e8', impact: 'red',
    });
  }
})();
