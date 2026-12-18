// 第 2 章 表面（间田）：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  const SF_COL = '#d8a868';
  const sfMove = (o) => Object.assign({ slot: 'enemy', body: 'cmd', melee: false, guard: 'normal', sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light',
    accent: SF_COL, shake: [1, f(6)] }, o);
  // 模仿拳：照仗助的 J1–J3（8 / 8 / 14），预警 0.3 s，往前蹭一小步出拳
  M.SF_J1 = sfMove({ warn: { tier: 'W1', dur: 0.3 }, dur: 0.3 + f(20), active: [0.3, 0.3 + f(6)], dash: { dist: 30, time: f(6), w: 8 }, dmg: 8, push: 6 });
  M.SF_J2 = sfMove({ warn: { tier: 'W1', dur: 0.3 }, dur: 0.3 + f(20), active: [0.3, 0.3 + f(6)], dash: { dist: 30, time: f(6), w: 8 }, dmg: 8, push: 8, sfxRate: 1.08 });
  M.SF_J3 = sfMove({ warn: { tier: 'W1', dur: 0.3 }, dur: 0.3 + f(28), active: [0.3, 0.3 + f(8)], dash: { dist: 36, time: f(8), w: 8 }, dmg: 14, push: 24,
    sfxHit: 'punch_heavy', fxHit: 'heavy', shake: [2, f(10)], word: 'DORA!' });
  // 冲刺：0.5 s 预警（W4 地上一道线），沿线冲过去，地上留一道木屑；伤害 12
  M.SF_DASH = sfMove({ body: 'run', warn: { tier: 'W4', dur: 0.5 }, dur: 0.5 + f(30), active: [0.5, 0.8], dash: { dist: 110, time: 0.3, w: 8, line: true },
    dmg: 12, push: 14, sfx: 'skid' });
  // 踢（段 B 没了右手以后只剩冲刺和踢）：伤害 10
  M.SF_KICK = sfMove({ body: 'kick', warn: { tier: 'W1', dur: 0.35 }, dur: 0.35 + f(24), active: [0.35, 0.35 + f(8)], dash: { dist: 28, time: f(8), w: 8 },
    dmg: 10, push: 12 });
  // 木偶抛射（远程）
  M.SF_SHOT = sfMove({
    body: 'point', warn: { tier: 'W4', dur: 0.42 }, dur: 0.42 + f(22), active: [0.42, 0.42 + f(4)],
    fireAt: [0.42], range: [54, 240], cd: 2.0,
    shot: { kind: 'bullet', speed: 205, life: 1.4, range: 240, dmg: 10, push: 10, hitR: [4, 6, 20], guard: 'normal', reflect: true,
      colour: SF_COL, sfxHit: 'punch', fxHit: 'light' },
  });
})();
