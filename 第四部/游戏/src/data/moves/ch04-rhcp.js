// 第 4 章 红热辣椒：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;
  // 战斗机关还在 story/p4_ch4_fights.js 里，这个文件排在它后面加载。
  const { zap } = G.P4CH4.shared;

  // 往后甩的小电弧（段 A）：W1 0.5 s，身前 90 px
  M.RH_ZAP = {
    slot: 'enemy', body: 'punch', stand: null, warn: { tier: 'W1', dur: 0.5 }, dur: 0.5 + 0.35, active: [0.5, 0.62], from: 'body', reach: [0, 90], depth: 14,
    dmg: 6, push: 8, guard: 'normal', sfx: 'thunder', sfxVol: 0.4, sfxHit: 'punch', fxHit: 'light', accent: '#ffe060',
    onStart: (a) => { zap(G.S, a.x, a.y - 14, a.x + a.facing * 86, a.y - 10, 0.3); },
  };
  // 钻出来直接扑（段 B）：W4 红线 0.5 s，伤害 12
  const dashPath = (e) => {
    const p = G.world.player;
    if (!p) return [[e.x, e.y], [e.x + e.facing * 120, e.y]];
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    return [[e.x, e.y], [p.x + dx / d * 24, p.y + dy / d * 14]];
  };
  M.RH_DASH = {
    slot: 'enemy', body: 'dash', warn: { tier: 'W4', dur: 0.5, path: dashPath }, dur: 0.5 + 0.45, active: [0.5, 0.8], melee: false,
    dash: { dist: 150, time: 0.3, w: 8, line: true }, dmg: 12, push: 14, guard: 'normal', sfx: 'whoosh', sfxHit: 'punch_heavy', fxHit: 'heavy', accent: '#ffd040',
  };
  M.RH_DASH_FAST = Object.assign({}, M.RH_DASH, { warn: { tier: 'W4', dur: 0.4, path: dashPath }, dur: 0.4 + 0.45, active: [0.4, 0.7] });
  // 地面上的快拳：W1 0.35 s，伤害 8
  const rhPunch = {
    slot: 'enemy', body: 'punch', warn: { tier: 'W1', dur: 0.35 }, dur: 0.35 + f(20), active: [0.35, 0.35 + f(6)], from: 'body', reach: [4, 36], depth: 10,
    dmg: 8, push: 8, guard: 'normal', sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light', accent: '#ffd040',
  };
  // 辣妹作为独立角色绘制，旧图的三帧普攻按原预警、命中和收拳取帧。
  const legacyPunch = move => {
    const [start, end] = move.active;
    return { ...move, bodySeq: [[0, start], [1, end + f(1)], [2, 99]] };
  };
  M.RH_PUNCH = legacyPunch(rhPunch);
  M.RH_PUNCH_FAST = legacyPunch({ ...rhPunch, warn: { tier: 'W1', dur: .25 }, dur: .25 + f(20), active: [.25, .25 + f(6)] });
})();
