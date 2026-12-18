// 伊奇的角色招式组（G.KITS）和大招演出；招式数值在 src/data/moves/iggy.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  K.iggy = {
    hp: 105, speed: 84, standId: 'fool',
    combo: ['IG_J1', 'IG_J2', 'IG_J3'],
    // 连打 沙暴连抓：愚者每一跳重新抓一下（claw 帧 0 → 1，relash），每抓一下扬沙；L 沙盾 = 愚者的 wall 帧（规划 §3.3）
    rush: { tick: f(4), dmg: 4, push: 1, reach: [6, 52], depth: 12, loop: null, voice: null, word: null, fx: 'sand',
      accent: '#e8c070', hitSfx: 'punch', finisher: 'IG_FIN', tickSfx: 'sand', tickSfxEvery: f(12),
      pose: 'claw', standDx: 18, relash: true, lashSeq: [[0, f(2)], [1, 99]] },
    technique: { name: '沙潜突袭', move: 'IG_DIVE' },
    guard: { pose: 'wall', dx: 22 }, parry: { effect: 'sink', dur: f(30) }, dodge: { dist: 52 },
    special: { name: '愚者·沙之巨像', title: 'iggy', bg: 'radial', colours: ['#9a5420', '#6e3614', '#c08040'], run: spIggy },
    explore: { pose: 'idle' }, grunt: null,
  };
  async function spIggy(p, C) {
    // 沙之巨像（2026-10-10）：先人立、举起大沙拳从沙里升起（slam 帧 0，0.2 s），再一拳砸地（帧 1）——扬沙、冲击环、判定都在砸下那一刻；
    //   以前 slam 只有一张和 claw 帧 0 一样的举爪图，一出来就判定
    C.fx('stand_summon', { cid: 'fool', logical: 'slam', frame: 0, scale: 3, rise: 46, dur: 0.2,
      aura_colour: '#e8c070', flip: p.facing < 0 }, { follow: p, dx: 12, life: 0.24 });
    await C.wait(0.22);
    C.fx('stand_summon', { cid: 'fool', logical: 'slam', frame: 1, scale: 3, rise: 0, dur: 0.01,
      aura_colour: '#e8c070', flip: p.facing < 0 }, { follow: p, dx: 12, life: 0.63 });
    C.fx('burst', { x: p.x, y: p.y, n: 60, speed: 220, life: 0.9, colours: ['#e8c070', '#c89a50', '#fbe0a0'], gravity: 300, size: 2 });
    C.fx('shockwave', { x: p.x, y: p.y, r_max: 96, squash: 0.3, colour: '#e8c070', dur: 0.5 });
    C.word('ドドド', { wx: p.x, wy: p.y, wz: 50 });
    const hit = C.hitMove('IG_U');
    if (hit.length) { C.impact(['invert', 'purple'], f(2), f(2)); C.stopAll(f(12)); }
    await C.wait(0.6);
  }
})();
