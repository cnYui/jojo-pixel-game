// 第 9 章 公路之星：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  M.HS_PUNCH = {
    slot: 'enemy', body: 'punch', stand: null, warn: { tier: 'W1', dur: 0.35 }, dur: 0.35 + f(24), active: [0.35, 0.35 + f(8)],
    melee: false, dash: { dist: 40, time: f(8), w: 8 }, dmg: 10, push: 12, guard: 'normal',
    sfx: 'whoosh', sfxHit: 'punch', fxHit: 'light', accent: '#ff9cbc', shake: [1, f(6)],
  };
  M.HS_LUNGE = Object.assign({}, M.HS_PUNCH, { warn: { tier: 'W1', dur: 0.4 }, dur: 0.4 + f(24), active: [0.4, 0.4 + f(10)], dash: { dist: 60, time: f(10), w: 8 }, dmg: 6 });
  // 抓人：红圈 0.6 s，抓中由剧情接（连按 J 挣开）；伤害只有 1，吸养分在 tick 里算
  M.HS_GRAB = {
    slot: 'enemy', body: 'reach', stand: null, warn: { tier: 'W3', dur: 0.6 }, dur: 0.6 + f(24), active: [0.6, 0.6 + f(10)],
    melee: false, dash: { dist: 44, time: f(8), w: 10 }, dmg: 1, push: 0, guard: 'normal', grab: true,
    sfx: 'whoosh', sfxHit: 'drain', fxHit: 'light', accent: '#ff9cbc',
  };
  // 高速幻影突进：放出高速粉红幻影残像向前突袭（中远程压制）
  const drawPhantomRush = (P, x, y, s) => {
    const px = G.px, d = Math.sign(s.vx) || 1;
    px.rect(P, x - 3, y - 9, 6, 14, '#ff70a0', 0.85);
    px.rect(P, x - 2, y - 12, 4, 4, '#ffd0e4', 0.9);
    px.line(P, x - d * 12, y - 4, x, y - 4, '#ff9cbc', 0.7, 2);
    px.line(P, x - d * 10, y + 2, x, y + 2, '#ffd0e4', 0.6, 1);
  };
  M.HS_PHANTOM = {
    slot: 'enemy', body: 'finger', stand: null, warn: { tier: 'W4', dur: 0.42 }, dur: 0.42 + f(22),
    active: [0.42, 0.42 + f(4)], melee: false, fireAt: [0.42], range: [52, 220], cd: 2.2,
    shot: { kind: 'bullet', speed: 235, life: 1.1, range: 210, dmg: 10, push: 12, hitR: [5, 7, 20], guard: 'normal', reflect: false,
      colour: '#ff9cbc', sfxHit: 'punch_heavy', fxHit: 'heavy', draw: drawPhantomRush },
    sfx: 'whoosh', sfxRate: 1.4, accent: '#ff9cbc',
    onStart(a) { G.combat.ghostBurst(a, 3); },
  };
})();
