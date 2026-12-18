// 第 7 章 康一·回音 ACT3：角色招式组（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  async function spKoichiAct3(p, C) {
    const e = C.target(180);
    if (e) {
      C.aim(e);
      if (Math.abs(e.x - p.x) > 40) await C.dash(e.x - p.facing * 26, e.y, f(8));
    }
    C.stand('punch', { dx: 18 });
    C.sfx('punch_heavy', { vol: 0.9 });
    await C.wait(0.15);
    const hit = C.hitArea(C.front(-20, 90, 20), 'E3_U');
    for (const t of hit) {
      if (!t || t.dead) continue;
      t.atk = null; t.tele = null; t._push = null;
      (t.mem || (t.mem = {})).gravityUntil = Math.max(t.mem.gravityUntil || 0, G.clk.world + 2.5);
      t.play('hurt');
      C.fx('shockwave', { x: t.x, y: t.y - 4, r_max: 48, dur: 0.45, colour: '#7af0b8' });
      C.word('咚——！', t);
    }
    if (hit.length) {
      C.sfx('wall_slam');
      C.impact(['invert', 'green'], f(2), f(10));
      C.stopAll(f(10));
      C.shake(5, f(20));
    }
    await C.wait(0.5);
  }

  // 照分章约定从 ACT2（第3章）/ ACT1（第2章）派生：闪避、格挡、替身调查沿用，补齐连打、I 技与 U 大招
  K.koichi_act3 = Object.assign({}, K.koichi_act2 || K.koichi || {}, {
    hp: 110, speed: 68, standId: 'echoes3', combo: ['E3_J1', 'E3_J2', 'E3_J3'],
    rush: {
      tick: f(4), dmg: 3, push: 1, reach: [6, 52], depth: 10, loop: 'ora_loop', word: 'S-H-I-T',
      fx: 'fists', fist: 'echoes3', accent: '#7af0b8', hitSfx: 'punch', finisher: 'E3_FIN', pose: 'box_rush',
    },
    technique: { name: '回音重压', move: 'ECHO_PRESS' },
    special: { name: '3 FREEZE', title: 'koichi_act3', bg: 'radial', colours: ['#0e5a3a', '#06241a', '#1ec080'], run: spKoichiAct3, pose: 'cmd' },
    guardAttack: null, chords: {}, grunt: null,
  });
})();
