// 阿布德尔的招式数值（G.MOVES）。时间写秒（f = 1/60 s），缺省字段由 combat.js 的 normMove 补。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 阿布德尔 · 红色魔术师（规划 §3.3）
  M.AV_J1 = {
    slot: 'J1', body: 'cmd', stand: 'punch', standDx: 14, dur: f(20), active: [f(6), f(10)], from: 'body',
    reach: [6, 42], depth: 8, dmg: 10, push: 6, energy: 2, poiseDmg: 10, stop: f(3), link: f(10), cancel: f(10), step: 2,
    sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light', accent: '#ff9040', shake: [1, f(6)],
    hitFx: [{ name: 'fire_burst', kw: { size: 15, dur: 0.28 }, life: 0.28 }, { name: 'fire_chunks', kw: { n: 4, speed: 42 }, life: 0.4 }],
  };
  M.AV_J2 = Object.assign({}, M.AV_J1, { slot: 'J2', sfxSeed: 1 });
  // J3 近战重拳：9 / 4 / 16，判定 6–48，伤害 18，击退 24 + 小浮空，6f 全局，ゴオッ
  M.AV_J3 = {
    slot: 'J3', body: 'cmd', stand: 'punch_heavy', standSeq: [[0, f(9)], [1, 99]], standDx: 16, dur: f(29), active: [f(9), f(13)],
    from: 'body', reach: [6, 48], depth: 10, dmg: 18, push: 24, launch: { z: 10, t: f(24) }, energy: 2, poiseDmg: 25,
    stopAll: f(6), link: f(13), cancel: f(13), step: 3, sfx: 'whoosh', sfxHit: 'punch_heavy', fxHit: 'heavy',
    accent: '#ff9040', shake: [3, f(15)], bump: 0.06, word: 'ゴオッ', flashTarget: f(2),
    hitFx: [{ name: 'fire_burst', kw: { size: 22, dur: 0.36 }, life: 0.36 }, { name: 'fire_chunks', kw: { n: 6, speed: 55 }, life: 0.48 }],
  };
  // 地火柱（供测试或关卡机关复用）
  M.AV_PILLAR = {
    slot: 'guardAttack', body: 'cmd', stand: 'cast', standDx: 8, dur: f(12), active: [f(2), f(4)], melee: false,
    link: 99, cancel: f(12), energy: 0, sfx: 'fire_burst', sfxRate: 0.8, cd: f(90),
    pillar: { r: 10, warn: f(40), dur: f(30), dmg: 20, energy: 2, stopAll: f(6), front: 64, launch: { z: 14, t: f(30) }, word: 'ゴオッ' },
  };
  // I 技能 远程火球：按一下 I 往前扔出一颗火球
  M.AV_FIREBALL = {
    slot: 'technique', body: 'cmd', stand: 'cast', standDx: 12, dur: f(22), active: [f(6), f(10)], melee: false, from: 'stand',
    fireAt: [f(6)], link: 99, cancel: f(14), shotAhead: 24, shotZ: 32, cd: 1.4, energy: 0, sfx: 'fire_burst', accent: '#ff9040',
    shot: { kind: 'fireball', speed: 230, life: 1.2, range: 175, fizzle: 'fire', r: 7, hitR: [8, 8, 22], dmg: 20, push: 18, energy: 4,
      burn: { dmg: 4, n: 2, tick: 0.5 }, cuttable: true, slot: 'technique', word: 'ゴオッ', explodeFx: 20, poiseDmg: 20,
      sfxHit: 'fire_burst', fxHit: 'heavy', accent: '#ff9040', shake: [2, f(10)] },
  };
  // 连打终结：近战爆炎重拳，去掉横向火焰条
  M.AV_FIN = {
    slot: 'fin', body: 'cmd', stand: 'punch_heavy', standSeq: [[0, f(6)], [1, 99]], standDx: 16, dur: f(34), active: [f(6), f(10)], from: 'body',
    reach: [6, 54], depth: 10, dmg: 18, push: 40, launch: { z: 20, t: f(32) }, energy: 4, poiseDmg: 25, stopAll: f(8), link: 99, cancel: f(10),
    sfx: 'whoosh', sfxHit: 'crit', fxHit: 'finisher', accent: '#ff7a30', shake: [3, f(15)], bump: 0.08,
    flashTarget: f(2), word: 'ゴオオッ',
    hitFx: [{ name: 'fire_burst', kw: { size: 26, dur: 0.42 }, life: 0.42 }, { name: 'fire_chunks', kw: { n: 8, speed: 65 }, life: 0.52 }],
  };
  // U 十字火焰风暴：追踪安卡 ≤ 40f，75 + 燃烧 5 × 4 + 周围 48 px 溅射 20，击退 50，12f 全局，invert → red
  M.AV_U_ANKH = {
    kind: 'ankh', size: 34, speed: 240, life: 40 / 60 + 0.4, homing: 3.0, hitR: [12, 10, 26], dmg: 75, push: 50,
    burn: { dmg: 5, n: 4, tick: 0.5 }, splash: { r: 48, dmg: 20 }, cuttable: false, slot: 'special', energy: 0,
    stopAll: f(12) + 0.2, poiseDmg: 999, reflect: false,
  };
})();
