// 承太郎的招式数值（G.MOVES）。时间写秒（f = 1/60 s），缺省字段由 combat.js 的 normMove 补。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 承太郎 · 白金之星（规划 §3.3）
  // J1 刺拳：前摇 6 / 判定 4 / 收招 10，判定 6–40 ±8，伤害 10，击退 6，能量 +2，顿帧 3f 局部
  M.SP_J1 = {
    slot: 'J1', body: 'cmd', stand: 'punch', standSeq: [[0, f(6)], [1, f(12)], [2, 99]], standDx: 14,
    dur: f(20), active: [f(6), f(10)], from: 'body', reach: [6, 40], depth: 8,
    dmg: 10, push: 6, energy: 2, poiseDmg: 10, stop: f(3), link: f(10), cancel: f(10), step: 2,
    sfx: 'whoosh', sfxHit: 'punch', sfxSeed: 0, fxHit: 'light', accent: '#ffd83c', shake: [1, f(6)],
  };
  // J2 直拳：同上，替身多冲 4 px，判定 6–42
  M.SP_J2 = Object.assign({}, M.SP_J1, {
    slot: 'J2', standDx: 18, reach: [6, 42], sfxSeed: 1, sfxRate: 1.08,
  });
  // J3 上勾拳：9 / 4 / 16，判定 6–46，伤害 18，击退 24 + 小浮空（z 10，24f），顿帧 6f 全局，ORA!
  //   替身前冲 24 px（upper 帧的拳头在替身身前 20 px：拳头 ≈ 本体前 44 px，和判定 46 对齐；以前 16，拳头只到 36）
  //   2026-10-10：upper 补成 3 帧（art_stands）：0 下蹲蓄力（0–8f）→ 1 上冲（8–17f，盖住判定 9–13f）→ 2 收势拳过头顶（17f 起）；
  //   以前 upper 只有 1 帧，前 7f 拿 punch 帧 0 垫蓄力（standPre），现在不用了
  M.SP_J3 = {
    slot: 'J3', body: 'cmd', stand: 'punch_heavy', standSeq: [[0, f(8)], [1, f(17)], [2, 99]], standDx: 24, dur: f(29), active: [f(9), f(13)], from: 'body',
    reach: [6, 46], depth: 8, dmg: 18, push: 24, launch: { z: 10, t: f(24) }, energy: 2, poiseDmg: 25,
    stopAll: f(6), link: f(13), cancel: f(13), step: 3, sfx: 'whoosh', sfxRate: 0.85, sfxHit: 'punch_heavy', sfxVol: 0.8,
    fxHit: 'heavy', accent: '#ffd83c', shake: [3, f(15)], bump: 0.06, word: 'ORA!', flashTarget: f(2),
  };
  // 连打终结：6 / 4 / 24，判定 6–54 ±10，16 / 40 / 8f 全局（CFG.fin），受击者紫色闪 2f
  //   替身前冲 24 px（punch 帧 2 的拳头在替身身前 31 px → 本体前 55 px，对齐判定 54）
  M.SP_FIN = {
    slot: 'fin', body: 'cmd', stand: 'punch', standSeq: [[2, 99]], standDx: 24, dur: f(34), active: [f(6), f(10)],
    from: 'body', reach: [6, 54], depth: 10, dmg: 16, push: 40, launch: { z: 22, t: f(36) }, energy: 4, poiseDmg: 25,
    stopAll: f(8), link: 99, cancel: f(10), step: 4, sfx: 'whoosh', sfxHit: 'crit', fxHit: 'finisher', accent: '#c080ff',
    shake: [3, f(15)], bump: 0.08, word: 'ORA!!', flashTarget: f(2),
  };
  // U 终结一拳（必杀里用）：伤害 30、击退 60、浮空 16、12f 全局 + 0.2 s 定格、invert → purple
  M.SP_U_FIN = {
    slot: 'special', body: 'cmd', stand: 'punch', dur: f(30), active: [0, f(4)], from: 'body', reach: [0, 64], depth: 14,
    dmg: 30, push: 60, launch: { z: 16, t: f(40) }, energy: 0, poiseDmg: 999, stopAll: 0, guard: 'none',
    sfxHit: 'ko_hit', fxHit: 'finisher', accent: '#c080ff', shake: [6, f(30)], bump: 0.2, word: 'ORA!!!', flashTarget: f(2),
  };
  // 其他替身只借用旧数值模板；新版动作仅交给白金之星，避免改到其余图集的行与帧序。
  G.starplatLegacy = Object.fromEntries(['J1', 'J2', 'J3', 'FIN', 'U_FIN'].map(slot => ['SP_' + slot, M['SP_' + slot]]));
  M.SP_J2 = { ...M.SP_J2, stand: 'punch2' };
  // 最远拳帧覆盖 6–10f 判定窗口，前冲距离沿用第三部的 24 px。
  M.SP_FIN = { ...M.SP_FIN, stand: 'fin', standSeq: [[0, f(5)], [1, f(14)], [2, 99]] };
  M.SP_U_FIN = { ...M.SP_U_FIN, stand: 'fin' };
  // I 流星指刺（与第六部同款）：白金之星伸出长指的中距离突刺。前摇 5f，判定 5–13f（射程 90），收指 14f，冷却 1.8 s。
  M.SP_FINGER = {
    slot: 'technique', body: 'cmd', stand: 'finger', standDx: 16, standZ: 2,
    dur: f(27), active: [f(5), f(13)], from: 'body', reach: [0, 90], depth: 10,
    dmg: 21, push: 21, energy: 5, poiseDmg: 20, cd: 1.8, stop: f(4), cancel: f(20), step: 2,
    sfx: 'whoosh', sfxRate: 1.3, sfxHit: 'stab', fxHit: 'heavy', accent: '#d8c8ff',
    shake: [2, f(10)], flashTarget: f(2), word: null,
  };
})();
