// 广濑康一的角色招式组和大招；招式数值在 src/data/moves/koichi.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;
  const { noisy } = G.moveHelpers;

  K.koichi = {
    hp: 110, speed: 68, standId: 'echoes1',
    combo: ['EC_J1', 'EC_J2', 'EC_J3'],
    rush: null,
    guard: { pose: 'block' }, technique: { name: '回音重压', move: 'ECHO_PRESS' }, guardAttack: null, chords: {}, parry: { effect: 'root', dur: f(24) }, dodge: {},
    special: { name: '回音', title: 'koichi', bg: 'radial', colours: ['#1c6a40', '#0a3a20', '#2a8a50'], run: spKoichi, pose: 'cmd' },
    explore: { pose: 'shoot' }, grunt: null,
    noisy,      // 各章的情境招也要“吵得顿一下”时用：G.KITS.koichi.noisy(敌人, 秒数)
  };
  async function spKoichi(p, C) {
    C.stand('shoot', { dx: 8, z: 14 });
    C.sfx('whoosh', { rate: 0.5 });
    C.fx('shockwave', { x: p.x, y: p.y - 20, r_max: 160, dur: 0.5, colour: '#9cf0c0' });
    const hit = C.hitArea({ x0: p.x - 160, x1: p.x + 160, y0: p.y - 30, y1: p.y + 30 }, 'EC_U');
    for (const t of hit) {
      if (!t || t.dead) continue;
      t.stunT = Math.max(t.stunT || 0, t.boss ? 0.8 : 1.5);
      noisy(t, 3);
      C.word('咚！', t);
    }
    if (hit.length) C.shake(3, f(18));
    await C.wait(0.6);
  }
})();
