// 序2 被操纵的花京院：敌方招式数值。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 序2 被操纵的花京院（规划 §5.1.3）
  // 绿宝石水花：冷却 150f、权重 3；W2 45f；45 / 弹道 / 30；12 颗扇形 ±25°，速度 300，半径 3，每颗 4；精准格挡 = 宝石碎掉
  M.HG_SPLASH = {
    slot: 'enemy', body: 'cmd', stand: 'cast', standDx: 4, warn: { tier: 'W2', dur: f(45), glow: '#70ffb0', word: '绿宝石水花！' },
    dur: f(45 + 30), active: [f(45), f(46)], melee: false, from: 'stand', fireAt: [f(45)], cd: f(150), weight: 3, sfx: null,
    shot: { kind: 'gem', n: 12, spread: 25, speed: 300, life: 1.6, hitR: [3, 4, 18], dmg: 4, push: 4, guard: 'normal',
      reflect: false, colour: '#50ff9a', guardPush: 16 },
    fireSfx: { name: 'emerald' },
  };
  // 全力水花（阶段 3，剧情 phases[2].run 里用 G.AI.tele(e, 'HG_SPLASH_W6') 放）：W6 60f + 26 颗 ±24° 速度 320
  M.HG_SPLASH_W6 = Object.assign({}, M.HG_SPLASH, {
    warn: { tier: 'W6', dur: f(60), title: 'w6_hg_splash', portrait: 's04_kak_evil', colours: ['#1c6a40', '#0a3a20'] },
    dur: f(60 + 40), active: [f(60), f(61)], fireAt: [f(60)], cd: 0, weight: 0,
    shot: Object.assign({}, M.HG_SPLASH.shot, { n: 26, spread: 24, speed: 320, dmg: 4 }),
  });
  // 触须鞭：离法皇 ≤ 64、冷却 60f、权重 4；W1 24f；24 / 6 / 18；从法皇算 8–56 ±8；10 伤、击退 16；精准格挡 → 抓触须 QTE
  M.HG_WHIP = {
    slot: 'enemy', body: 'cmd', stand: 'punch', standDx: 6, warn: { tier: 'W1', dur: f(24) }, dur: f(48), active: [f(24), f(30)],
    from: 'stand', reach: [8, 56], depth: 8, dmg: 10, push: 16, cd: f(60), weight: 4, guard: 'normal',
    sfx: 'hiero_tentacle', sfxHit: 'punch', fxHit: 'light', accent: '#70ffb0', whip: true,
    cond(e, t) { const o = e.stand ? e.stand.origin() : e; return Math.abs(t.x - o.x) <= 64 && Math.abs(t.y - o.y) <= 14; },
    onParried(att, def, ctx) { grabTentacle(att, def, ctx); return true; },
  };
  // 触须陷阱：冷却 300f、权重 2、场上最多 1 组（阶段 2 起 2 组）；W3 60f；3 段 40 px 地面线，4 + 缠住 40f，不可挡
  M.HG_TRAP = {
    slot: 'enemy', body: 'cmd', stand: 'cast', warn: { tier: 'W3', dur: f(60) }, dur: f(60 + 10), active: [f(60), f(61)],
    melee: false, cd: f(300), weight: 2, sfx: null, hazardAt: 0,
    cond(e, t, ctx) {
      const n = G.world.hazards.filter((h) => h.tag === 'hg_trap' && h.owner === e && h.phase !== 'done').length / 3;
      return n < ((e.phaseI || 0) >= 1 ? 2 : 1);
    },
    hazard(e, ctx, mv) {
      const p = G.world.player;
      const x = p ? p.x : e.x, y = p ? p.y : e.y;
      const warn = G.combat.warnDur(mv, ctx);
      const segs = [[x - 20, y], [x - 56, y - 7], [x + 16, y + 7]];
      return segs.map(([sx, sy], i) => ({
        shape: 'rect', x0: sx, x1: sx + 40, y0: sy - 2, y1: sy + 2, warn, dur: f(240), dmg: 4, root: f(40), guard: 'none',
        once: true, consume: true, tag: 'hg_trap', fxWarn: 'tendrils_faint', fxActive: 'tendrils_line', sfx: i === 0 ? 'vine' : null,
        sfxRate: 1.2, colour: '#50e890',
      }));
    },
  };
  M.HG_BACKSTEP = { slot: 'enemy', body: 'walk', dur: f(40), active: [99, 99], melee: false, sfx: 'whoosh' };
  // 抓触须 QTE：成功 = 法皇和花京院 0.13 s 被拽到承太郎身前 30 px、晕 120f、韧性清零、受伤 ×1.5；失败 = 挣脱、换位
  async function grabTentacle(e, p, ctx) {
    const S = G.S;
    if (!S || !p) return;
    G.uifx.sfx('ガシッ', p, { jitter: 2 });
    G.audio.sfx('hiero_tentacle', { vol: 0.9 });
    e.state = 'x_grabbed'; e.stateT = 0; e.atk = null; e.tele = null;
    let ok = false;
    try {
      const q = S.timing ? S.timing({ label: '扯回来！（J）', speed: 1.0, zone: [0.36, 0.64], tries: 2 })
        : G.ui.startQte({ type: 'timing', label: '扯回来！（J）', speed: 1.0, zone: [0.36, 0.64], tries: 2 });
      ok = !!(await q);
    } catch (err) { ok = false; }
    if (ctx && ctx.emit) ctx.emit('qte', { type: 'timing', result: ok });
    G.dbg.ev('qte', { type: 'timing', result: ok });
    if (!G.world.fight || e.dead) return;
    if (ok) {
      const tx = p.x + p.facing * 30;
      G.audio.sfx('whoosh', { rate: 0.8 });
      G.shake(2, 0.2);
      G.combat.fxAt('speedlines', { cx: 160, cy: 90, style: 'horizontal', n: 30, inner: 8, alpha: 0.7 }, p, 0.15, { space: 'canvas' });
      await G.combat.tweenTo(e, tx, p.y, 0.13);
      e.facing = -p.facing;
      e.poise = 0;
      e.state = 'broken'; e.stateT = 0; e.breakT = f(120); e.mem.breakMul = 1.5;
      G.uifx.sfx('破绽！', e, { jitter: 2 });
    } else {
      e.state = 'idle';
      G.AI.blink(e, G.clamp(p.x + (p.x < 200 ? 120 : -120), (ctx && ctx.spec.arena[0] + 20) || 20, (ctx && ctx.spec.arena[1] - 20) || 300), e.y, { word: null });
    }
  }
})();
