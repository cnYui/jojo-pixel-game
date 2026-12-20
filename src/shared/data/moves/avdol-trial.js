// 序1 阿布德尔的试探：敌方招式数值。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 序1 阿布德尔的试探（规划 §5.1.2）
  // 火球：W1 30f（红色魔术师 cast 帧 0 + 手上 glow + charge），30 / 弹道 / 20，从牢房右缘 (240, 承太郎的 y) 横飞，
  //   r 6、速度 160（放宽 −30%），伤 8；精准格挡 = 火球在白金之星手里捏灭（onParried 返回 true，不打回去）
  M.MR_FIREBALL = {
    slot: 'enemy', body: 'cmd', stand: 'cast', standDx: 0, warn: { tier: 'W1', dur: f(30), glow: '#ff8a30' },
    dur: f(50), active: [f(30), f(31)], melee: false, fireAt: [f(30)], sfx: 'charge', sfxVol: 0.5,
    shot: { kind: 'fireball', speed: 160, life: 3.0, r: 6, hitR: [7, 6, 18], dmg: 8, push: 8, guard: 'normal', reflect: false },
    shotFrom(e, ctx, t) { const W = G.world; const p = W.player; return { x: (ctx && ctx.data.fireX) || 240, y: p ? p.y : e.y, z: 18, dir: -1 }; },
    shotMod(e, ctx, s) { if (ctx && ctx.data.relax) s.speed *= 0.7; },
    fireSfx: { name: 'fire_burst', rate: 1.3, vol: 0.7 },
    onParried(att, def, ctx, info) {
      const s = info && info.shot;
      if (s) G.combat.fxAt('smoke', { x: s.x, y: s.y - s.z, n: 6, colour: '#8a8a98', life: 0.9, rise: 20 }, def);
      G.audio.sfx('fire_burst', { rate: 0.6, vol: 0.4 });
      return true;
    },
  };
  // 火柱：W2 45f（阿布德尔 aura_flame + ゴオオッ），45 / 90 / 30；覆盖整个场地（ctx.data.jetBox；序1 是铁栏外的走廊），每 10f 4（挡住 ×0.2）
  //   once: false 才会每 10f 判一次（hazard 默认 once，一道火柱只打一下，教学“挡住火柱”要挡满 5 道才过）；
  //   火焰画面在 onActive 里画：地面两排错开的火舌铺满场地 + 一道从红色魔术师手上喷出的胸口高火焰洪流
  //   （原来的 fxActive: 'fire_jet' 只拿到 x / y、没有 x0 / x1，一直画不出来）
  M.MR_FLAME_JET = {
    slot: 'enemy', body: 'cmd', stand: 'cast', warn: { tier: 'W2', dur: f(45), word: 'ゴオオッ' }, dur: f(45 + 90 + 30),
    active: [f(45), f(135)], melee: false, sfx: null,
    hazardAt: f(45),
    hazard(e, ctx, mv) {
      const d = (ctx && ctx.data) || {};
      const box = d.jetBox || [96, 240, 116, 142];
      const dur = d.relax || (d.jetCount || 0) >= 2 ? f(60) : f(90);
      return {
        shape: 'rect', x0: box[0], x1: box[1], y0: box[2], y1: box[3], warn: 0, dur, tick: f(10), once: false, dmg: 4, push: 4,
        guard: 'normal', fxWarn: null, sfx: 'fire', tag: 'flame_jet',
        onActive(h) {
          if (G.flash) G.flash(f(5), 0.5, '#ffc060');
          const fx = (n, kw) => G.combat.fxAt(n, kw, e, h.dur);
          for (let r = 0; r < 2; r++) {
            const y = r ? h.y1 - 7 : h.y0 + 9;
            for (let x = h.x0 + 12 + r * 11, i = 0; x <= h.x1 - 10; x += 22, i++) fx('fire', { x, y, w: 18, h: 16, seed: r * 13 + i });
          }
          fx('fire_jet', { x0: h.x1 + 8, x1: h.x0 + 4, y: (h.y0 + h.y1) / 2 - 22, thick: 0.9, seed: 3 });
        },
      };
    },
  };
  // 红色束缚：W3 40f（脚下红圈每 10f 脉冲），40 / 8 / 20；以承太郎为中心 r 20，6 + 缠住 60f，只能精准格挡
  M.MR_RED_BIND = {
    slot: 'enemy', body: 'cmd', stand: 'cast', warn: { tier: 'W3', dur: f(40) }, dur: f(40 + 8 + 20), active: [f(40), f(48)],
    melee: false, sfx: null, hazardAt: 0,
    hazard(e, ctx, mv) {
      const p = G.world.player;
      return {
        shape: 'ellipse', x: p ? p.x : e.x, y: p ? p.y : e.y, rx: 20, ry: 9, follow: p, followWarn: true,
        warn: G.combat.warnDur(mv, ctx), dur: f(8), dmg: 6, root: f(60), rootFx: 'firerope', guard: 'parryOnly', parry: true,
        fxWarn: 'zone_warn', warnColour: '#ff6020', sfx: 'fire', sfx2: 'vine', tag: 'red_bind', once: true,
      };
    },
  };
})();
