// 花京院的角色招式组（G.KITS）和大招演出；招式数值在 src/data/moves/kakyoin.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  K.kakyoin = {
    hp: 100, speed: 66, standId: 'hiero',
    combo: ['KAK_J1', 'KAK_J2', 'KAK_J3'],
    rush: {
      tick: f(7), dmg: 3, push: 1, reach: [0, 130], depth: 8, loop: null, voice: null, word: null, fx: 'gems',
      accent: '#70ffb0', finisher: 'KAK_FIN', pose: 'cast', standDx: 4, standZ: 10, standDepth: 'back', jitter: 0, shotAhead: 12, shotZ: 30,
      shot: { kind: 'gem', n: 1, spread: 0, speed: 360, life: 0.45, range: 130, fizzle: 'gem', hitR: [4, 6, 22], dmg: 3, push: 1, energy: 0.6,
        stop: f(1), colour: '#50ff9a', slot: 'rush', reflect: true, accent: '#70ffb0', pathTail: [] },
      tickSfx: 'emerald', tickSfxEvery: f(18), tickSfxRate: 1.2,
    },
    guard: { pose: 'block' }, technique: { name: '绿蔓束缚', move: 'KH_BARRIER' }, parry: { effect: 'root', dur: f(30) }, dodge: {},
    special: { name: '绿宝石水花', title: 'kakyoin', bg: 'radial', colours: ['#1c6a40', '#0a3a20', '#2a8a50'], run: spKakyoin },
    explore: { pose: 'cast' }, grunt: 'grunt_kakyoin',
  };
  // 绿宝石水花（参考第五部曲线弹道 + 轨迹拖尾 + 追踪收束）：
  //   不再使用死板的单一扇形，改用「包抄弧线弹 + 大范围螺旋散射追踪」两段齐射
  async function spKakyoin(p, C) {
    const target = C.target();
    const aim = C.aim(target);
    const dir = p.facing || 1;
    C.stand('cast', { dx: 4, z: 10, depth: 'back', hold: true });
    const h0 = C.hand(12, 30);
    C.fx('glow', { x: h0.x, y: h0.y - h0.z, r: 36, colour: '#50ff9a', alpha: 0.4 }, { life: 0.6 });
    C.sfx('emerald'); C.sfx('sparkle', { vol: 0.6 });
    let first = true;
    const hitCb = () => { if (first) { first = false; C.impact(['invert', 'green'], f(2), f(6)); } };

    // 第一段：参考第五部贝塞尔曲线弹道，左右/上下多路包抄弧线飞向目标
    const ar = C.ctx?.spec?.arena || [0, 640];
    const tx = target ? target.x : G.clamp(h0.x + dir * 160, ar[0] + 12, ar[1] - 12);
    const ty = target ? target.y : h0.y;
    const tx0 = h0.x;
    for (let i = 0; i < 10; i++) {
      if (!C.valid()) return;
      const side = i % 2 === 0 ? -1 : 1;
      const lane = Math.floor(i / 2);
      const sx = G.clamp(tx0 + dir * (10 + lane * 8), ar[0] + 8, ar[1] - 8);
      const sy = h0.y + side * (4 + lane * 3);
      const cx = (sx + tx) * 0.5 + dir * (lane - 2) * 18;
      const cy = ty + side * (26 + lane * 9);
      C.shoot({
        kind: 'gem', dmg: 4, push: 1, energy: 0, stop: f(1), slot: 'special',
        colour: '#50ff9a', accent: '#b8ffd8', big: true, reflect: false, fizzle: 'gem',
        hitR: [6, 9, 24], life: 0.68, curveDur: 0.46 + lane * 0.03, pathTail: [],
        curve: [[sx, sy], [cx, cy], [tx, ty]],
        onHit: hitCb,
      }, { x: sx, y: sy, z: h0.z, bx: p.x });
      if (i % 2 === 1) await C.wait(f(3));
    }

    // 第二段：大范围扩散并带晶体拖尾的高速追踪水花
    for (let i = 0; i < 16; i++) {
      if (!C.valid()) return;
      const last = i === 15;
      const spreadDeg = (i % 2 ? 1 : -1) * (20 + (i % 5) * 15);
      const ang = aim + (spreadDeg * Math.PI) / 180;
      const hand = C.hand(12, 30);
      C.shoot({
        kind: 'gem', speed: 390, ang, life: 1.05, range: 380, fizzle: 'gem',
        homing: target ? 4.8 : 0, homingTarget: target, hitR: [5, 8, 24], dmg: 4, push: 2, energy: 0,
        stop: f(1), stopAll: last ? f(10) : 0, slot: 'special', colour: '#50ff9a',
        big: i % 3 === 0, reflect: false, accent: '#b8ffd8', pathTail: [],
        onHit: hitCb,
      }, hand);
      if (i % 4 === 3) await C.wait(f(3));
    }
    await C.wait(0.65);
  }
})();
