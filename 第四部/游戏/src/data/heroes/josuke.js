// 东方仗助的角色招式组和大招；走速 66（承太郎 64）。亿泰、康一第一次能操作是第2章，后面各章都要用。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  K.josuke = {
    hp: 130, speed: 66, standId: 'crazyd',
    combo: ['CD_J1', 'CD_J2', 'CD_J3'],
    // 喊声（ora_voice）是承太郎的声音，仗助不配；连打的拳声循环照用
    rush: {
      tick: f(4), dmg: 4, push: 1, reach: [6, 52], depth: 10, loop: 'ora_loop', word: 'DORA',
      fx: 'fists', fist: 'crazyd', accent: '#ffc8e4', hitSfx: 'punch', finisher: 'CD_FIN',
    },
    guard: { pose: 'block' }, guardAttack: null, chords: {}, parry: { effect: 'reflect' }, dodge: {},
    special: { name: '多拉拉拉拉', title: 'josuke', bg: 'radial', colours: ['#6a1a4a', '#3a0a28', '#a8306e'], run: spJosuke, pose: 'cmd' },
    explore: { pose: 'punch' }, grunt: 'grunt_jotaro',
  };
  // 多拉拉拉拉：切入 0.92 s（combat 放）→ 冲刺 8f → 连打 60f → 终结一拳（和第三部欧拉欧拉同一节奏）
  async function spJosuke(p, C) {
    const t = C.target(180);
    C.aim(t);
    if (t) await C.dash(t.x - p.facing * 30, t.y, f(8));
    C.stand('rush', { dx: 16, jitter: 1 });
    await C.rush(f(60), { dmg: 15, tick: f(12), reach: [6, 56], depth: 12, word: 'DORA', wordEvery: f(14),
      visual: { reach: 42, spread: 34, rate: 45, scale: 1.35, big: 0.3 } });
    C.stand('punch', { dx: 20, seq: [[2, 99]] });
    const hit = C.hitArea(C.front(0, 64, 14), 'CD_U_FIN');
    if (hit.length) {
      C.fx('shockwave', { x: hit[0].x, y: hit[0].y - 24, r_max: 64, dur: 0.4, colour: '#ffd0e8' });
      C.impact(['invert', 'red'], f(2), f(12));
      C.stopAll(f(12) + 0.2);
      C.shake(6, f(30));
    }
    await C.wait(0.45);
  }
})();
