// 第 5 章 老鼠（含打老鼠用的弹子招式）：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;
  // 战斗机关还在 story/p4_ch5_fights.js 里，这个文件排在它后面加载。
  const { S8 } = G.P4CH5.shared;

  const drawDart = (P, x, y, s) => {
    const px = G.px, dir = Math.sign(s.vx) || 1;
    px.line(P, x, y, x - dir * 6, y, '#d8dce8', 1, 1); px.rect(P, x + dir * 0 - 1, y - 1, 2, 2, '#8a3a6a', 1);
  };
  const DART = { kind: 'dart', speed: 230, life: 2.0, range: 420, hitR: [3, 6, 20], dmg: 16, push: 6, guard: 'normal', reflect: false, tag: 'dart', draw: drawDart };
  K.e_rat = {
    hp: 1, speed: 120, moves: [], koStyle: 'down', idle: 'idle', bodyW: 4,
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player;
      if (!p || !dt) return true;
      if (d.duel || e.hp <= 0) return true;
      m.mode = m.mode || 'hide';
      m.t = (m.t || 0) + dt;
      const spot = S8.hides[m.spot || 0];
      if (m.mode === 'run') {
        e.untargetable = false; e.alpha = 1;
        G.combat.walkTo(e, spot.x, spot.y, dt, e.speed);
        if (Math.abs(e.x - spot.x) < 3 && Math.abs(e.y - spot.y) < 2) { m.mode = 'hide'; m.t = 0; m.wait = 1.6 + Math.random() * 1.6; }
        return true;
      }
      if (m.mode === 'hide') {
        e.untargetable = true; e.alpha = 0.28; e.play('idle'); e.state = 'idle';
        if (m.t >= (m.wait || 2)) { m.mode = 'aim'; m.t = 0; e.untargetable = false; e.alpha = 1; e.facing = p.x > e.x ? 1 : -1; e.play('aim'); m.fired = false; }
        return true;
      }
      if (m.mode === 'aim') {
        // 枪从背上翻出来 0.5 s（红色细线）→ 开火 → 跑去下一个藏身处
        e.facing = p.x > e.x ? 1 : -1;
        if (!m.fired && m.t >= 0.5) {
          m.fired = true; e.play('fire');
          const ang = Math.atan2(p.y - e.y, p.x - e.x);
          G.combat.shoot(e, Object.assign({}, DART, { ang }), { x: e.x + e.facing * 8, y: e.y, z: 10 });
          G.audio.sfx('knife_throw', { vol: 0.7, rate: 1.4, x: e.x });
        }
        if (m.t >= 0.85) { let n; do { n = Math.floor(Math.random() * S8.hides.length); } while (n === (m.spot || 0)); m.spot = n; m.mode = 'run'; m.t = 0; e.play('walk'); }
        return true;
      }
      return true;
    },
  };
})();
