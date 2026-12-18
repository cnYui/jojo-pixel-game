// 花京院的角色招式组（G.KITS）和大招演出；招式数值在 src/data/moves/kakyoin.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  K.kakyoin = {
    hp: 100, speed: 66, standId: 'hiero',
    combo: ['KAK_J1', 'KAK_J2', 'KAK_NET'],
    rush: {
      tick: f(6), dmg: 2, push: 1, reach: [0, 180], depth: 10, loop: null, voice: null, word: null, fx: 'gems',
      accent: '#70ffb0', finisher: 'KAK_FIN', pose: 'cast', standDx: 4, standZ: 10, standDepth: 'back', jitter: 0, shotAhead: 12, shotZ: 30,
      shot: { kind: 'gem', n: 4, spread: 10, speed: 380, life: 0.7, range: 180, fizzle: 'gem', hitR: [4, 4, 22], dmg: 2, push: 1, energy: 0.5,
        stop: f(1), colour: '#50ff9a', slot: 'rush', reflect: true, accent: '#70ffb0' },
      tickSfx: 'emerald', tickSfxEvery: f(18), tickSfxRate: 1.2,
    },
    guard: { pose: 'block' }, technique: { name: '绿宝石结界', move: 'KH_BARRIER' }, parry: { effect: 'root', dur: f(30) }, dodge: {},
    special: { name: '绿宝石水花', title: 'kakyoin', bg: 'radial', colours: ['#1c6a40', '#0a3a20', '#2a8a50'], run: spKakyoin },
    explore: { pose: 'cast' }, grunt: 'grunt_kakyoin',
  };
  // 绿宝石水花：发射 24f，24 颗 × 4 = 96，全屏追踪 1.5 rad/s，每颗 1f 局部，最后一颗 10f 全局
  //   宝石从法皇双手（C.hand：替身身前 12 px、离替身脚底 30 px）迸出，不再从花京院身上出；
  //   追踪 1.5 rad/s 时扇形 ±34° 的宝石大半从目标身边擦过、绕着飞 1.6 s，改 3.2 rad/s 收束到目标，飞满 420 px 碎成光点
  async function spKakyoin(p, C) {
    const target = C.target();
    const aim = C.aim(target);
    C.stand('cast', { dx: 4, z: 10, depth: 'back', hold: true });
    const h0 = C.hand(12, 30);
    C.fx('glow', { x: h0.x, y: h0.y - h0.z, r: 32, colour: '#50ff9a', alpha: 0.35 }, { life: 0.5 });
    C.sfx('emerald'); C.sfx('sparkle', { vol: 0.6 });
    let first = true;
    for (let i = 0; i < 24; i++) {
      const last = i === 23;
      // 扇形围绕敌人方向展开，追踪负责收束而非把反向弹体掉头。
      const ang = aim + (G.hrange(-34, 34, 77, i) * Math.PI) / 180;
      C.shoot({
        kind: 'gem', speed: 380, ang, life: 1.2, range: 420, fizzle: 'gem', homing: 3.2, homingTarget: target, hitR: [5, 7, 22], dmg: 4, push: 2, energy: 0, stop: f(1),
        stopAll: last ? f(10) : 0, slot: 'special', colour: '#50ff9a', big: true, reflect: false, accent: '#70ffb0',
        onHit: () => { if (first) { first = false; C.impact(['invert', 'green'], f(2), f(6)); } },
      }, C.hand(12, 30));
      if (i % 3 === 0) await C.wait(f(3)); // 24 颗在 24f 内射完
    }
    await C.wait(0.7);
  }
})();
