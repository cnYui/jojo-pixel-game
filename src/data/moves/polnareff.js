// 波鲁纳雷夫的招式数值（G.MOVES）。时间写秒（f = 1/60 s），缺省字段由 combat.js 的 normMove 补。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 波鲁纳雷夫 · 银色战车（规划 §3.3；M1 不在他身上打仗，给能用的组）
  //   判定 8–60（规划写 8–56）：thrust 帧 1 / 2 的剑尖在替身身前 51 px，替身前冲 14 → 剑尖到本体前 65 px，
  //   原来的 56（+ 体宽 62）比画面上的剑短一截，剑尖碰到人却不掉血；命中时剑尖 glint（规划 §3.3）
  M.PN_J1 = {
    slot: 'J1', body: 'cmd', stand: 'punch', standSeq: [[0, f(4)], [2, f(7)], [1, 99]], standDx: 14, dur: f(19),
    active: [f(6), f(9)], from: 'body', reach: [8, 60], depth: 6, dmg: 10, push: 6, energy: 2, poiseDmg: 10, stop: f(3),
    link: f(9), cancel: f(9), step: 2, sfx: null, sfxHit: 'slash0', fxHit: 'light', accent: '#9cc8ff', shake: [1, f(6)],
    preSfx: { name: 'slash0', at: f(2) }, tipGlint: true, hitFx: [{ name: 'glint', kw: { size: 7, dur: 0.18 }, life: 0.18 }],
  };
  M.PN_J2 = Object.assign({}, M.PN_J1, { slot: 'J2', sfxHit: 'slash1', preSfx: { name: 'slash1', at: f(2) } });
  M.PN_J3 = {
    slot: 'J3', body: 'cmd', stand: 'punch_heavy', standDx: 20, dur: f(29), active: [f(9), f(13)], from: 'body',
    reach: [8, 70], depth: 6, dmg: 18, push: 24, energy: 2, poiseDmg: 25, stopAll: f(6), link: f(13), cancel: f(13), step: 16,
    sfx: 'stab', sfxHit: 'slash0', fxHit: 'heavy', accent: '#9cc8ff', shake: [3, f(15)], bump: 0.06, word: 'シュッ',
    flashTarget: f(2), ghostDash: true, lines: true,
  };
  M.SC_NEEDLE = {
    slot: 'technique', body: 'cmd', stand: 'bare_thrust', standSeq: [[0, f(4)], [2, f(7)], [1, 99]], standDx: 20,
    dur: f(24), active: [f(5), f(10)], from: 'body', reach: [0, 88], depth: 10,
    dmg: 20, push: 18, energy: 4, poiseDmg: 20, guard: 'pierce', cd: 1.6,
    stop: f(4), cancel: f(16), step: 10, sfx: 'stab', sfxHit: 'slash0', fxHit: 'heavy', accent: '#c8d8ff',
    shake: [2, f(10)], flashTarget: f(2), ghostDash: true, lines: true, word: 'シュッ',
    hitFx: [{ name: 'glint', kw: { size: 9, dur: 0.2 }, life: 0.2 }],
    onStart(a) { G.combat.fxAt('slash_arc', { x: a.x + a.facing * 36, y: a.y - 26, size: 32, flip: a.facing < 0 }, a, 0.2); },
  };
  M.PN_FIN = {
    slot: 'fin', body: 'cmd', stand: 'punch', standDx: 18, dur: f(33), active: [f(6), f(9)], from: 'body',
    reach: [8, 64], depth: 8, dmg: 16, push: 40, energy: 4, poiseDmg: 25, stopAll: f(8), link: 99, cancel: f(9),
    sfxHit: 'crit', fxHit: 'finisher', accent: '#9cc8ff', shake: [3, f(15)], bump: 0.08, flashTarget: f(2),
    preSfx: { name: 'slash1', at: f(2) },
  };
  M.PN_U_HIT = {
    slot: 'special', from: 'body', reach: [-40, 40], depth: 14, dmg: 10, push: 0, energy: 0, poiseDmg: 0, stop: f(2),
    sfxHit: 'slash0', fxHit: 'light', accent: '#c8d8ff', guard: 'none',
  };
  M.PN_U_FIN = {
    slot: 'special', from: 'body', reach: [0, 70], depth: 14, dmg: 24, push: 50, launch: { z: 14, t: f(36) }, energy: 0,
    poiseDmg: 999, sfxHit: 'ko_hit', fxHit: 'finisher', accent: '#c8d8ff', guard: 'none', shake: [5, f(24)], bump: 0.15,
  };
  M.PN_U_BARE_HIT = {
    slot: 'special', from: 'body', reach: [-45, 45], depth: 14, dmg: 15, push: 0, energy: 0, poiseDmg: 0, stop: f(1),
    sfxHit: 'slash1', fxHit: 'light', accent: '#eef6ff', guard: 'none',
  };
  M.PN_U_BARE_FIN = {
    slot: 'special', from: 'body', reach: [0, 76], depth: 14, dmg: 40, push: 56, launch: { z: 18, t: f(38) }, energy: 0,
    poiseDmg: 999, sfxHit: 'ko_hit', fxHit: 'finisher', accent: '#ffffff', guard: 'none', shake: [6, f(28)], bump: 0.2, word: 'HORA',
  };
})();
