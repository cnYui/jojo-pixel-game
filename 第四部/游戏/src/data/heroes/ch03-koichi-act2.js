// 第 3 章 康一：ACT1 限定招式和 ACT2：角色招式组（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;
  const noisy = G.moveHelpers?.noisy;

  async function spKoichiAct2(p, C) {
    C.stand('cast', { dx: 10, z: 10 });
    C.sfx('whoosh', { rate: 0.7 });
    C.fx('shockwave', { x: p.x, y: p.y - 16, r_max: 140, dur: 0.45, colour: '#d0e080' });
    const hit = C.hitArea({ x0: p.x - 140, x1: p.x + 140, y0: p.y - 28, y1: p.y + 28 }, 'EC2_U');
    for (const t of hit) {
      if (!t || t.dead) continue;
      t.stunT = Math.max(t.stunT || 0, t.boss ? 0.8 : 1.5);
      if (noisy) noisy(t, 3);
      C.word('咚！', t);
    }
    if (hit.length) C.shake(3, f(16));
    await C.wait(0.5);
  }
  K.koichi_act2 = Object.assign({}, K.koichi, {
    standId: 'echoes2', combo: ['EC2_T1', 'EC2_T2', 'EC2_T3'], rush: null, parry: {},
    technique: { name: '回音重压', move: 'ECHO_PRESS' },
    special: { name: '回音爆破', title: 'koichi', bg: 'radial', colours: ['#2c5a20', '#102408', '#508a30'], run: spKoichiAct2, pose: 'cmd' },
    explore: { pose: 'punch' },
  });
})();
