// 承太郎的角色招式组（G.KITS）和大招演出；招式数值在 src/data/moves/jotaro.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  K.jotaro = {
    hp: 130, speed: 64, standId: 'starplat',
    combo: ['SP_J1', 'SP_J2', 'SP_J3'],
    rush: {
      tick: f(4), dmg: 4, push: 1, reach: [6, 52], depth: 10, loop: 'ora_loop', voice: 'ora_voice', word: 'ORA',
      fx: 'fists', fist: 'starplat', accent: '#d8c8ff', hitSfx: 'punch', finisher: 'SP_FIN',
    },
    guard: { pose: 'block' }, parry: { effect: 'reflect' }, dodge: {},
    special: { name: '欧拉欧拉', title: 'jotaro', bg: 'radial', colours: ['#5a2aa0', '#34146a', '#46208a'], run: spJotaro, pose: 'cmd' },
    explore: { pose: 'punch' }, grunt: 'grunt_jotaro',
  };
  // 欧拉欧拉：切入 0.92 s（combat 放）→ 起势 0.5 s → 冲刺 8f → 交替连打 60f（15 × 5）→ 终结拳 30（共约 105）
  //   2026-12-06：替身按石之自由同款大招分四段动作：intro 起势、dash 前冲、rush 交替连拳、fin 终结直拳
  async function spJotaro(p, C) {
    const t = C.target(180);
    C.aim(t);
    C.stand('intro', { dx: 8, hold: true, seq: [[0, f(8)], [1, f(20)], [2, 99]] });
    await C.wait(0.5);
    C.stand('dash', { dx: 14, hold: true, seq: [[0, f(4)], [1, 99]] });
    if (t) await C.dash(t.x - p.facing * 30, t.y, f(8));
    C.stand('rush', { dx: 16, jitter: 1 });
    await C.rush(f(60), { dmg: 15, tick: f(12), reach: [6, 56], depth: 12, word: 'ORA', wordEvery: f(14),
      visual: { reach: 42, spread: 34, rate: 45, scale: 1.35, big: 0.3 } });
    C.stand('fin', { dx: 20, seq: [[0, f(2)], [1, f(30)], [2, 99]] });
    const hit = C.hitArea(C.front(0, 64, 14), 'SP_U_FIN');
    if (hit.length) {
      C.fx('shockwave', { x: hit[0].x, y: hit[0].y - 24, r_max: 64, dur: 0.4, colour: '#d8c8ff' });
      C.impact(['invert', 'purple'], f(2), f(12));
      C.stopAll(f(12) + 0.2);
      C.shake(6, f(30));
    }
    await C.wait(0.45);
  }
})();
