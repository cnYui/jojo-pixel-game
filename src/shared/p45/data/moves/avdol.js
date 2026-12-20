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
    sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light', accent: '#ff9040', shake: [1, f(6)], fire: true, cuttable: true,
    hitFx: [{ name: 'fire', kw: { w: 8, h: 10 }, life: 0.2 }], hitSfx2: { name: 'fire_burst', vol: 0.35 },
  };
  M.AV_J2 = Object.assign({}, M.AV_J1, { slot: 'J2', sfxSeed: 1 });
  // J3 火球：9 / — / 16，速度 200、半径 6，18 + 燃烧 2 × 4，击退 24，6f 全局，ゴオッ
  //   2026-10-09 晚（用户截图：火从替身拳头出来，火球却从地上冒出来）：火球从红色魔术师 cast 帧的手上出
  //   （替身身前 22 px = 本体前约 34 px、离替身脚底 34 px），朝面向飞 130 px 后化成一团烟和火星熄灭 = 射程约 165 px（从阿布德尔身前算，
  //   规划 §3.3 阿布德尔）；射程内照常碰撞、爆炸、顿帧。以前出手点是阿布德尔脚底（z 0）：火球贴地飞，|z − 20| > 18 永远打不到站着的人，
  //   燃烧也被角色自己的 burn 字段盖掉（combat.shotOrigin）
  //   2026-10-10：替身改摆自己的重拳帧 magred.heavy（0 蓄火 0–9f → 1 直拳，火球在第 9f 从拳头上飞出）；重拳的拳头在替身身前 27 px、
  //   离替身脚底 34 px，出手点跟着拳头挪到 27，射程 130 → 125，从阿布德尔身前算仍是约 165 px（12 + 27 + 125 = 164）
  M.AV_J3 = {
    slot: 'J3', body: 'cmd', stand: 'punch_heavy', standSeq: [[0, f(9)], [1, 99]], standDx: 12, dur: f(29), active: [f(9), f(13)], melee: false, from: 'stand',
    fireAt: [f(9)], link: f(13), cancel: f(13), energy: 0, sfx: 'fire_burst', shotAhead: 27, shotZ: 34,
    shot: { kind: 'fireball', speed: 200, life: 1.2, range: 125, fizzle: 'fire', r: 6, hitR: [7, 6, 22], dmg: 18, push: 24, energy: 2, stopAll: f(6),
      burn: { dmg: 4, n: 2, tick: 0.5 }, cuttable: true, slot: 'J3', word: 'ゴオッ', explodeFx: 18, poiseDmg: 25,
      sfxHit: 'fire_burst', fxHit: 'heavy', accent: '#ff9040', shake: [3, f(15)] },
  };
  // 地火柱（guardAttack，按住 L 再按 J）：施法 12f；目标脚下冒火星 40f → 火柱 30f，伤 20，6f 全局，冷却 90f，fromGround
  //   替身照旧摆 cast（双手前推放火；punch_heavy 2026-10-10 起指向重拳帧，这里写明 cast，画面和以前一样）
  M.AV_PILLAR = {
    slot: 'guardAttack', body: 'cmd', stand: 'cast', standDx: 8, dur: f(12), active: [f(2), f(4)], melee: false,
    link: 99, cancel: f(12), energy: 0, sfx: 'fire_burst', sfxRate: 0.8, cd: f(90),
    pillar: { r: 10, warn: f(40), dur: f(30), dmg: 20, energy: 2, stopAll: f(6), front: 64, launch: { z: 14, t: f(30) }, word: 'ゴオッ' },
  };
  // 连打 火焰洪流：每 6f 一击 4，判定 8–96 ±10，每击可被斩火
  //   爆炎：替身重拳（0 蓄火 0–6f → 1 直拳出火球，盖住判定 6–10f）
  M.AV_FIN = {
    slot: 'fin', body: 'cmd', stand: 'punch_heavy', standSeq: [[0, f(6)], [1, 99]], standDx: 12, dur: f(34), active: [f(6), f(10)], from: 'body',
    reach: [8, 96], depth: 12, dmg: 16, push: 40, energy: 4, poiseDmg: 25, stopAll: f(8), link: 99, cancel: f(10),
    sfx: null, sfxHit: 'explosion', sfxVol: 0.6, fxHit: 'finisher', accent: '#ff7a30', shake: [3, f(15)], bump: 0.08,
    flashTarget: f(2), fire: true, cuttable: true, hitFx: [{ name: 'explosion', kw: { size: 28 } }],
  };
  // U 十字火焰风暴：追踪安卡 ≤ 40f，60 + 燃烧 4 × 4 + 周围 48 px 溅射 20，击退 50，12f 全局，invert → red
  M.AV_U_ANKH = {
    kind: 'ankh', size: 34, speed: 240, life: 40 / 60 + 0.4, homing: 3.0, hitR: [12, 10, 26], dmg: 60, push: 50,
    burn: { dmg: 4, n: 4, tick: 0.5 }, splash: { r: 48, dmg: 20 }, cuttable: true, slot: 'special', energy: 0,
    stopAll: f(12) + 0.2, poiseDmg: 999, reflect: false,
  };
})();
