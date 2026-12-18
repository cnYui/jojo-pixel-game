// 第 3 章 康一：ACT1 限定招式和 ACT2：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  //   ACT2 派生 K.koichi_act2：J 尾巴抽打（前方 10–58 px，6 / 6 / 10），声音陷阱在战斗 tick 里（按 I）
  const fizzleShot = (m) => Object.assign({}, m, { shot: Object.assign({}, m.shot, { fizzle: { name: 'sparkles', kw: { n: 3, radius: 5, colour: '#9cf0c0', period: 0.3 }, life: 0.25 } }) });
  M.EC3_J1 = fizzleShot(M.EC_J1);
  M.EC3_J2 = fizzleShot(M.EC_J2);
  M.EC3_J3 = fizzleShot(M.EC_J3);
  const tail = (slot, dmg, push, o) => Object.assign({
    slot, body: 'cmd', stand: 'punch', standDx: 10, dur: f(20), active: [f(6), f(10)], from: 'body', reach: [10, 58], depth: 9,
    dmg, push, energy: 2, link: f(10), cancel: f(10), step: 2, sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light', accent: '#d0e080', shake: [1, f(6)],
  }, o || {});
  M.EC2_T1 = tail('J1', 6, 6);
  M.EC2_T2 = tail('J2', 6, 6, { sfxRate: 1.1 });
  M.EC2_T3 = tail('J3', 10, 18, { dur: f(26), active: [f(8), f(12)], step: 3, sfxHit: 'punch_heavy', fxHit: 'heavy', word: '啪！', shake: [2, f(10)] });
  M.EC2_U = {
    slot: 'special', body: 'cmd', dur: f(20), active: [0, f(4)], from: 'body', reach: [0, 140], depth: 28,
    dmg: 45, push: 16, energy: 0, poiseDmg: 999, guard: 'none', sfxHit: 'punch_heavy', fxHit: 'heavy', accent: '#d0e080',
  };
})();
