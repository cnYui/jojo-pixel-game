// 虹村亿泰的角色招式组和大招；招式数值在 src/data/moves/okuyasu.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;
  const { seam, pullTo, eraseStep } = G.moveHelpers;

  K.okuyasu = {
    hp: 140, speed: 62, standId: 'thehand',
    combo: ['TH_J1', 'TH_J2', 'TH_J3'],
    rush: {
      tick: f(4), dmg: 4, push: 1, reach: [6, 52], depth: 10, loop: 'ora_loop', word: null,
      fx: 'fists', fist: 'thehand', accent: '#a8c8ff', hitSfx: 'punch', finisher: 'TH_FIN',
    },
    guard: { pose: 'block' }, technique: { name: '拉近', move: 'TH_PULL' }, parry: { effect: 'reflect' },
    dodge: { dist: 64, dur: f(5), iframe: f(10), cd: f(30), onStart: eraseStep },
    special: { name: '轰炸空间', title: 'okuyasu', bg: 'radial', colours: ['#1c3a8a', '#0a1430', '#3462d0'], run: spOkuyasu, pose: 'cmd' },
    explore: { pose: 'erase' }, grunt: 'grunt_jotaro',
  };
  // 连削三次：拉近 0.1 s → 削（判定在身前 0–60 px）→ 停一下；第三下削掉脚下的地面，对手摔出去
  async function spOkuyasu(p, C) {
    for (let i = 0; i < 3; i++) {
      const t = C.target(220), last = i === 2;
      if (!t) break;
      C.aim(t);
      C.stand('pull', { dx: 18 });
      C.sfx('whoosh', { rate: 0.55 });
      await pullTo(p, t, 26, 0.1);
      if (!C.valid()) return;
      C.stand('erase', { dx: 22, seq: [[1, f(6)], [2, 99]] });
      C.sfx('whoosh', { rate: 0.7 });
      seam(p.x + p.facing * 30, p.y, p, { h: 36 });
      const hit = C.hitArea(C.front(0, 64, 14), last ? 'TH_U_FIN' : 'TH_U_CUT');
      if (hit.length) {
        if (last) {
          G.combat.fxAt('crack', { x: hit[0].x, y: hit[0].y, size: 16 }, p, 1.5);     // crack 默认不会自己消失
          C.impact(['invert', 'blue'], f(2), f(12));
          C.stopAll(f(12) + 0.2);
          C.shake(6, f(30));
        } else { C.impact('invert', f(2)); C.shake(3, f(12)); }
      }
      await C.wait(last ? 0.5 : 0.3);
    }
  }
})();
