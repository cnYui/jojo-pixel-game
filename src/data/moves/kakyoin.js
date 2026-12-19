// 花京院的招式数值（G.MOVES）。时间写秒（f = 1/60 s），缺省字段由 combat.js 的 normMove 补。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 花京院 · 绿色法皇（规划 §3.3）
  // J1 / J2 / J3 绿宝石·直线点射：少发、小范围、纯直线不散射；触须束缚拆给 I 技能
  M.KAK_J1 = {
    slot: 'J1', body: 'cmd', stand: 'cast', standDx: 4, standZ: 10, standDepth: 'back', dur: f(16), active: [f(6), f(8)], melee: false, from: 'stand',
    fireAt: [f(6)], link: f(8), cancel: f(8), shotAhead: 12, shotZ: 30,
    shot: { kind: 'gem', n: 1, spread: 0, speed: 320, life: 0.45, range: 112, fizzle: 'gem', hitR: [4, 7, 22], dmg: 8, push: 2, energy: 2,
      stop: f(1), colour: '#50ff9a', slot: 'shot', reflect: true, accent: '#70ffb0', pathTail: [] },
    sfx: 'emerald_shot', energy: 0, accent: '#70ffb0',
  };
  M.KAK_J2 = Object.assign({}, M.KAK_J1, {
    slot: 'J2',
    shot: Object.assign({}, M.KAK_J1.shot, { speed: 340, range: 118, dmg: 9, push: 3 }),
  });
  M.KAK_J3 = {
    slot: 'J3', body: 'cmd', stand: 'cast', standDx: 6, standZ: 10, standDepth: 'back', dur: f(24), active: [f(6), f(13)], melee: false, from: 'stand',
    fireAt: [f(6), f(10)], link: f(13), cancel: f(13), shotAhead: 12, shotZ: 30,
    shot: { kind: 'gem', n: 1, spread: 0, speed: 350, life: 0.45, range: 124, fizzle: 'gem', hitR: [4, 7, 22], dmg: 7, push: 8, energy: 2,
      stop: f(2), stopAllFirst: f(4), colour: '#50ff9a', slot: 'J3', reflect: true, accent: '#70ffb0', pathTail: [] },
    sfx: 'emerald', energy: 0, accent: '#70ffb0',
  };
  // J3 触须网（保留给第 1 章灰塔剧情 kitOverride 用）：前方 16–80 px 铺丝
  M.KAK_NET = {
    slot: 'J3', body: 'cmd', stand: 'punch_heavy', standDx: 6, standZ: 10, standDepth: 'back', dur: f(25), active: [f(9), f(13)], melee: false, from: 'body',
    link: f(13), cancel: f(13), energy: 2, sfx: 'hiero_tentacle', accent: '#50e890',
    net: { x0: 16, x1: 80, h: 10, dur: f(90), dmg: 6, root: f(30), rootBoss: f(20), rootImmune: f(60), max: 0, alpha: 1, hidden: false },
  };
  // 灰塔段 B 的“藏起来的触须网”：存在 360f、同时最多 3 张、半透明 .3、hidden（规划 §5.2.2 kitOverride）
  M.KAK_NET_HIDDEN = Object.assign({}, M.KAK_NET, {
    net: { x0: 16, x1: 80, h: 12, dur: f(360), dmg: 6, root: f(45), rootBoss: f(45), rootImmune: f(60), max: 3, alpha: 0.3, hidden: true },
  });
  // I 技能 绿蔓束缚：伸出绿色藤蔓捆住前方最近敌人，使其无法行动
  M.KH_BARRIER = {
    slot: 'technique', body: 'cmd', stand: 'punch_heavy', standDx: 8, standZ: 10, standDepth: 'back',
    dur: f(24), active: [f(6), f(12)], from: 'body', reach: [0, 150], depth: 18,
    noObjects: true, single: true,
    dmg: 12, push: 0, root: 2.0, rootBoss: 1.6, rootImmune: 2.2,
    energy: 5, poiseDmg: 18, guard: 'pierce', cd: 2.6, stop: f(4), link: 99, cancel: f(16),
    sfx: 'hiero_tentacle', sfxHit: 'vine', fxHit: 'light', accent: '#50e890', word: 'ギュッ',
    onStart(a) {
      if (a.mem._khVineFx) { G.fx.kill(a.mem._khVineFx); a.mem._khVineFx = null; }
      const dir = a.facing || 1;
      const sc = a.scale || 1;
      const az = a.z || 0;
      const stage = G.world && G.world.stage;
      const list = (stage && stage.actors) || [];
      const isFoe = a.team === 'enemy'
        ? t => (t === stage.player || t.team === 'ally' || t.vip)
        : t => t.team === 'enemy';
      let tgt = null, bestScore = Infinity, bestDx = 0, bestBw = 0;
      for (const t of list) {
        if (!t || t === a || t.remove || t.dead || t.hp <= 0 || t.untargetable || t.visible === false) continue;
        if (!isFoe(t)) continue;
        if (Math.abs((t.z || 0) - az) > 26) continue;
        const bw = (t.bodyW || 6) * (t.scale || 1);
        const dx = (t.x - a.x) * dir;
        const dy = Math.abs(t.y - a.y);
        if (dx < -14 - bw || dx > 150 * sc + bw) continue;
        if (dy > 24 * Math.max(sc, t.scale || 1)) continue;
        const score = Math.hypot(Math.max(0, dx), dy * 1.4);
        if (score < bestScore) { bestScore = score; tgt = t; bestDx = dx; bestBw = bw; }
      }
      if (a.atk) {
        a.atk._lockTarget = tgt;
        if (tgt) {
          a.atk.depth = Math.max(a.atk.depth || 18, 24);
          if (bestDx < 0) a.atk.reach = [Math.min(0, bestDx - bestBw - 4), 150];
        }
      }
      if (tgt) {
        a.mem._khVineFx = G.combat.fxAt(
          'vines',
          { t1: 0.1, colour: 'green', strands: 3, bend: -8, wiggle: 2 },
          a,
          0.52,
          { follow: a, dx: 12, dy: -26, follow1: tgt, dy1: -20 }
        );
      } else {
        const y1 = a.y - az - 22;
        a.mem._khVineFx = G.combat.fxAt(
          'vines',
          { t1: 0.08, x1: a.x + dir * 72, y1, colour: 'green', strands: 3, bend: -10, wiggle: 2 },
          a,
          0.24,
          { follow: a, dx: 12, dy: -26 }
        );
      }
    },
    onHit(a, t) {
      if (!t) return;
      const dur = Math.max(0.8, t.rootT || 1.6);
      const h = Math.max(30, Math.round((t.topPx ? t.topPx() : 34) * (t.scale || 1) * 0.95));
      const v = a.mem._khVineFx;
      if (v && !v.dead && v.follow1 === t) {
        v.life = Math.max(v.life, (G.clk.flow - v.t0) + Math.min(0.45, dur));
      } else {
        if (v) G.fx.kill(v);
        a.mem._khVineFx = G.combat.fxAt(
          'vines',
          { t1: 0.06, colour: 'green', strands: 3, bend: -8, wiggle: 2 },
          a,
          Math.min(0.55, dur),
          { follow: a, dx: 12, dy: -26, follow1: t, dy1: -20 }
        );
      }
      G.combat.fxAt('wrap', { h, w: 16, n: 5, kind: 'vine', colour: 'green', grow: 0.14 }, a, dur, { follow: t, killWithFollow: true });
      G.combat.fxAt('sparkles', { x: t.x, y: G.combat.midY(t), n: 6, radius: 12, colour: '#70ffb0', period: 0.3 }, a, 0.35);
    },
  };
  // 连打终结：紧束直线 3 颗 × 5，不散射，能量 +4
  M.KAK_FIN = {
    slot: 'fin', body: 'cmd', stand: 'cast', standDx: 4, standZ: 10, standDepth: 'back', dur: f(30), active: [f(6), f(8)], melee: false, from: 'stand',
    fireAt: [f(6)], link: 99, cancel: f(10), energy: 0, sfx: 'emerald', shotAhead: 12, shotZ: 30,
    shot: { kind: 'gem', n: 3, spread: 3, speed: 380, life: 0.45, range: 140, fizzle: 'gem', hitR: [4, 6, 22], dmg: 5, push: 10, energy: 1.4,
      stop: f(1), stopAllFirst: f(8), colour: '#50ff9a', slot: 'fin', reflect: true, accent: '#70ffb0', pathTail: [] },
  };
})();
