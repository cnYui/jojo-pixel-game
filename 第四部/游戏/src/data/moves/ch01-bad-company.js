// 第 1 章 恶劣连队与形兆：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;
  // 战斗机关还在 story/p4_ch1_fights.js 里，这个文件排在它后面加载。
  const { player } = G.P4CH1.shared;

  const shotAt = (a, tg, speed) => {
    const t = tg || player();
    const ang = t ? Math.atan2((t.y - a.y), (t.x - a.x)) : (a.facing < 0 ? Math.PI : 0);
    return { ang, speed };
  };
  // 子弹 / 炮弹 / 导弹自己画（px 层）：小、亮、看得清方向
  const drawBullet = (P, x, y, s) => { const px = G.px; px.rect(P, x - 1, y - 1, 2, 2, '#fff0a0', 1); px.line(P, x, y, x - s.vx * 0.03, y - s.vy * 0.03, '#ffb040', 0.7, 1); };
  const drawShell = (P, x, y, s) => { const px = G.px; px.rect(P, x - 2, y - 2, 4, 4, '#3a3a30', 1); px.rect(P, x - 1, y - 1, 2, 2, '#e0c060', 1); px.line(P, x, y, x - s.vx * 0.05, y - s.vy * 0.05, '#c0b090', 0.5, 2); };
  const drawMissile = (P, x, y, s) => {
    const px = G.px, sp = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / sp, uy = s.vy / sp;
    px.line(P, x - ux * 5, y - uy * 5, x + ux * 2, y + uy * 2, '#d8dccc', 1, 2);
    px.rect(P, Math.round(x + ux * 2) - 1, Math.round(y + uy * 2) - 1, 2, 2, '#e04030', 1);
    for (let i = 1; i <= 3; i++) px.rect(P, Math.round(x - ux * (5 + i * 3)), Math.round(y - uy * (5 + i * 3)), 2, 2, i === 1 ? '#ffb040' : '#a0a098', 0.8 - i * 0.2);
  };
  const BULLET = { kind: 'bc', r: 1, dmg: 2, push: 2, speed: 170, life: 3, hitR: [4, 5, 22], guard: 'normal', sfxHit: 'punch', fxHit: 'light', accent: '#ffe080', draw: drawBullet };
  M.BC_VOLLEY = {
    slot: 'enemy', body: 'aim', stand: null, warn: { tier: 'W3', dur: 0.5 }, dur: 0.6, active: [0, f(2)], melee: false,
    fireAt: [0.02], shot: BULLET, shotMod: (a) => shotAt(a, a.mem.tgt, 170), fireSfx: { name: 'gunshot', vol: 0.25, rate: 1.6 },
  };
  // 贴地扫射（段 2 ①）：贴着地面飞（z 低，按住 L 照样挡得住；跳不过去，只能 K 或挡）
  M.BC_SWEEP = Object.assign({}, M.BC_VOLLEY, { shotMod: (a) => ({ ang: a.facing < 0 ? Math.PI : 0, speed: 150 }) });
  M.BC_SHELL = {
    slot: 'enemy', body: 'aim', stand: null, warn: { tier: 'W3', dur: 0.6 }, dur: 0.8, active: [0, f(2)], melee: false,
    fireAt: [0.02], shot: { kind: 'bc', r: 2, dmg: 10, push: 16, speed: 130, life: 4, hitR: [5, 6, 24], guard: 'normal', sfxHit: 'explosion', fxHit: 'heavy',
      explodeFx: 0.6, accent: '#ffb040', draw: drawShell },
    shotMod: (a) => shotAt(a, a.mem.tgt, 130), fireSfx: { name: 'explosion', vol: 0.35, rate: 1.4 },
  };
  M.BC_MISSILE = {
    slot: 'enemy', body: 'aim', stand: null, warn: { tier: 'W3', dur: 0.5 }, dur: 0.7, active: [0, f(2)], melee: false,
    fireAt: [0.02], shot: { kind: 'bc', tag: 'missile', r: 2, dmg: 14, push: 18, speed: 62, homing: 1.1, life: 5, hitR: [5, 6, 26], guard: 'normal',
      sfxHit: 'explosion', fxHit: 'heavy', explodeFx: 0.7, accent: '#ff8040', draw: drawMissile, reflect: false },
    shotMod: (a) => shotAt(a, a.mem.tgt, 62), fireSfx: { name: 'whoosh', vol: 0.5, rate: 0.7 },
  };
  // 直升机点射（段 2 ②）：快、准，打中手臂 → J 伤害 −30% 5 s
  M.BC_SNIPE = {
    slot: 'enemy', body: 'aim', stand: null, warn: { tier: 'W3', dur: 0.45 }, dur: 0.6, active: [0, f(2)], melee: false,
    fireAt: [0.02], shot: Object.assign({}, BULLET, { dmg: 5, speed: 220, tag: 'snipe' }), shotMod: (a) => shotAt(a, player(), 220),
    fireSfx: { name: 'gunshot', vol: 0.35, rate: 1.3 },
  };
})();
