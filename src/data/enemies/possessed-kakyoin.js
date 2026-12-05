// 序2 被操纵的花京院：敌人配置和 AI；招式数值在 src/data/moves/possessed-kakyoin.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;
  const K = G.KITS;

  K.e_kakyoin = {
    hp: 600, poiseMax: 50, speed: 66, standId: 'hiero', idle: 'possessed', standPos: { dx: 20, z: 10, link: 'tendril' },
    moves: ['HG_SPLASH', 'HG_WHIP', 'HG_TRAP'], koStyle: 'none',
    // brain kakyoin_kite：保持 90–140 px；56 px 内以 70 px/s 后撤 40f；每 180f（阶段 2：120f）换站位；同时只出一招；阶段 3 交给剧情
    brain(e, dt, ctx) {
      const m = e.mem, p = G.world.player;
      if (!p) return true;
      const ph = e.phaseI || 0;
      if (ph >= 2 && !(ctx && ctx.data.kakFight)) {           // 阶段 3：站定，等剧情放 W6
        if (e.state === 'idle' || e.state === 'walk') { e.play(e.idleAnim); e.facing = p.x > e.x ? 1 : -1; }
        return e.state === 'idle' || e.state === 'walk';
      }
      if (e.state === 'x_back') {
        G.world.move(e, m.backDir * 70 * dt, 0);
        e.play('walk');
        if (e.stateT >= f(40)) { e.state = 'idle'; m.repos = Math.max(m.repos || 0, 0.6); }
        return true;
      }
      if (e.state === 'x_grabbed') return true;
      if (e.state !== 'idle' && e.state !== 'walk') return false;
      m.reposT = (m.reposT == null ? f(180) : m.reposT) - dt;
      m.splash2 = m.splash2 || 0;
      if (m.splash2 > 0) { m.splash2 -= dt; if (m.splash2 <= 0 && G.combat.tokens() < 2) { G.AI.use(e, 'HG_SPLASH', { skipWarn: false }); return true; } }
      const dx = p.x - e.x, adx = Math.abs(dx);
      e.facing = dx > 0 ? 1 : -1;
      if (adx < 56 && Math.abs(p.y - e.y) < 20 && (m.backCd || 0) <= 0) {   // HG_BACKSTEP
        e.state = 'x_back'; e.stateT = 0; m.backDir = dx > 0 ? -1 : 1; m.backCd = 1.2;
        G.audio.sfx('whoosh', { vol: 0.6 });
        G.combat.ghostBurst(e, 3);
        return true;
      }
      m.backCd = (m.backCd || 0) - dt;
      if (m.reposT <= 0) {                                      // 换站位：走到场地另一侧的随机点
        m.reposT = ph >= 1 ? f(120) : f(180);
        const ar = ctx ? ctx.spec.arena : [0, 320];
        const left = p.x > (ar[0] + ar[1]) / 2;
        m.goal = [left ? G.rand(ar[0] + 20, ar[0] + 100) : G.rand(ar[1] - 100, ar[1] - 20), G.rand(G.world.stage.yMin + 2, G.world.stage.yMax - 2)];
      }
      let gx, gy;
      if (m.goal) { gx = m.goal[0]; gy = m.goal[1]; if (Math.hypot(gx - e.x, gy - e.y) < 4) m.goal = null; }
      else {
        const want = adx < 90 ? e.x - Math.sign(dx || 1) * 30 : adx > 140 ? e.x + Math.sign(dx) * 30 : e.x;
        gx = want; gy = p.y;
      }
      G.combat.walkTo(e, gx, gy, dt, e.speed);
      if (G.combat.tokens() < 1 && e.cool <= 0) {
        const id = G.AI.pickMove(e, ctx);
        if (id) {
          G.AI.tele(e, id);
          e.cool = G.rand(0.5, 0.9);
          if (id === 'HG_SPLASH' && ph >= 1) m.splash2 = M.HG_SPLASH.dur + f(20);   // 阶段 2：连放两次（间隔 20f）
        }
      }
      return true;
    },
  };
})();
