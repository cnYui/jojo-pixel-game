// 敌人通用招式。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 敌人通用
  // 连打上限的反冲（规划 §3.6）：W1 12f，全身冲击环 r 40，伤 12，不可挡（能闪不能挡）
  M.BOSS_BURST = {
    slot: 'enemy', body: 'cmd', stand: 'punch', warn: { tier: 'W1', dur: f(12) }, dur: f(12 + 4 + 20), active: [f(12), f(16)],
    shape: { kind: 'circle', r: 40 }, depth: 40, dmg: 12, push: 30, guard: 'none', armor: true, sfxHit: 'punch_heavy',
    fxHit: 'heavy', accent: '#ffffff', sfx: 'whoosh', shake: [3, f(12)],
    onStart(e) { G.combat.fxAt('shockwave', { x: e.x, y: e.y - e.z - 18, r_max: 40, width: 3, dur: 0.35, colour: '#ffffff' }, e, f(12)); },
  };
})();
