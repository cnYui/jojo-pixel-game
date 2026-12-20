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
    technique: { name: '流星指刺', move: 'SP_FINGER' },
    guard: { pose: 'block' }, parry: { effect: 'reflect' }, dodge: {},
    special: { name: '欧拉欧拉', title: 'jotaro', bg: 'radial', colours: ['#5a2aa0', '#34146a', '#46208a'], run: spJotaro, pose: 'cmd' },
    explore: { pose: 'punch' }, grunt: 'grunt_jotaro',
  };
  // 三部的拳系大招工程独立打包，共用同一时序；角色只指定动作映射和配色。
  G.runPunchUltimate = async function (C, {
    intro = 'intro', dash = 'dash', rush = 'rush', fin = 'fin',
    fist, word, hitMove, colour, impact,
  }) {
    const t = C.target(180);
    C.aim(t);
    C.stand(intro, { dx: 8, hold: true, seq: [[0, f(8)], [1, f(20)], [2, 99]] });
    await C.wait(0.5);
    C.stand(dash, { dx: 14, hold: true, seq: [[0, f(4)], [1, 99]] });
    if (t) await C.dash(t.x - C.p.facing * 30, t.y, f(8));
    C.stand(rush, { dx: 16, jitter: 1 });
    await C.rush(1, { pose: rush, fx: 'fists', fist, dmg: 15, tick: f(12), push: 1,
      reach: [6, 56], depth: 12, word, wordInterval: .32, sfxHit: 'punch', accent: colour,
      visual: { reach: 42, spread: 34, rate: 45, scale: 1.35, big: .3 } });
    C.stand(fin, { dx: 20, seq: [[0, f(2)], [1, f(30)], [2, 99]] });
    const hit = C.hitArea(C.front(0, 64, 14), hitMove);
    if (hit.length) {
      C.fx('shockwave', { x: hit[0].x, y: hit[0].y - 24, r_max: 64, dur: .4, colour });
      C.impact(['invert', impact], f(2), f(12));
      C.stopAll(f(12) + .2);
      C.shake(6, f(30));
    }
    await C.wait(.45);
  };
  function spJotaro(p, C) {
    // 训练场第一格固定为欧拉；觉醒格自带独立大招。场外仍沿用通关后的时停。
    if (G.world?.fight?.spec?.practice !== 'jotaro' && G.progress?.clear && G.SPTW?.kitSpecial) return G.SPTW.kitSpecial.run(p, C);
    return G.runPunchUltimate(C, {
      fist: 'starplat', word: 'ORA', hitMove: 'SP_U_FIN', colour: '#d8c8ff', impact: 'purple',
    });
  }
})();
