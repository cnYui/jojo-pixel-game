// 第 4 章 红热辣椒：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;
  // 战斗机关还在 story/p4_ch4_fights.js 里，这个文件排在它后面加载。
  const { FA, zap, HB } = G.P4CH4.shared;

  K.e_rhcp_bike = {
    hp: 120, speed: 30, moves: ['RH_ZAP'], koStyle: 'none', idle: 'idle', armor: true,
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player;
      if (!p || m.hold) return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      e.play('idle');
      if (d.bikeDown) return true;
      if (d.pulls >= 3) { e.facing = p.x > e.x ? 1 : -1; return true; }     // 没电了：停着不动
      // 往右逃（到 600 停下挑衅）
      if (e.x < FA.stop) { G.combat.walkTo(e, FA.stop, e.y, dt, 30); e.play('idle'); }
      e.facing = -1;
      m.gap = (m.gap == null ? 2.2 : m.gap) - dt;
      if (m.gap <= 0 && Math.abs(p.x - e.x) < 100 && Math.abs(p.y - e.y) < 14) { G.AI.tele(e, 'RH_ZAP'); m.gap = 3; }
      if (e.x >= FA.stop - 1 && !m.taunted) { m.taunted = true; G.S.emote(e, '来追我呀～', 1.4, '#ffe070'); }
      return true;
    },
  };
  K.e_rhcp = {
    hp: 900, speed: 70, moves: [], koStyle: 'none', idle: 'idle',
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player;
      if (!p || m.hold || d.final) return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      const hi = (d.charge || 0) >= 70;
      m.ph = m.ph || 'under';
      m.t = (m.t == null ? 1.6 : m.t) - dt;
      if (m.ph === 'under') {
        if (!e.hidden) G.AI.hide(e, true, { alpha: 0 });
        if (m.t <= 0) { pickEmerge(e, d, p); m.ph = 'call'; m.t = 0.5; }
        return true;
      }
      if (m.ph === 'call') {
        if (m.t <= 0) {
          G.AI.hide(e, false);
          e.x = m.at[0]; e.y = m.at[1]; e.z = 0; e.alpha = 1;
          G.S.sfx('crash', 0.5);
          G.S.fx('burst', { x: e.x, y: e.y - 4, n: 8, speed: 30, colours: ['#8a8e96', '#ffe060'], gravity: 140, life: 0.5 });
          zap(G.S, e.x, e.y, e.x, e.y - 28, 0.3);
          if (m.lamp) zap(G.S, e.x, 48, e.x, e.y - 20, 0.4);
          m.ph = 'ground'; m.t = 3; m.n = 0; m.gap = 0.1;
          if (stuckAt(d, e.x, e.y)) {
            m.stuck = 2; e.dmgIn = 1.5; d.stuckN = (d.stuckN || 0) + 1;
            G.S.emote(e, '卡住了！', 1.6, '#ffe070'); G.S.sfx('slime', 0.8);
            G.S.mark('b06b_sticky');
            return true;
          }
          e.facing = p.x > e.x ? 1 : -1;
          G.AI.tele(e, hi ? 'RH_DASH_FAST' : 'RH_DASH');
        }
        return true;
      }
      // ground：卡住时不动；否则两拳，然后钻回地下
      if (m.stuck > 0) { m.stuck -= dt; e.play('hurt'); if (m.stuck <= 0) e.dmgIn = 1; return true; }
      e.play('idle');
      e.facing = p.x > e.x ? 1 : -1;
      const dx = Math.abs(p.x - e.x);
      if (dx > 30 || Math.abs(p.y - e.y) > 6) G.combat.walkTo(e, p.x - e.facing * 26, p.y, dt, e.speed * (hi ? 1.3 : 1));
      m.gap -= dt;
      if (m.gap <= 0 && m.n < 2 && dx < 44 && Math.abs(p.y - e.y) < 10) { G.AI.tele(e, hi ? 'RH_PUNCH_FAST' : 'RH_PUNCH'); m.n++; m.gap = 0.9; }
      if (m.t <= 0) {
        // 钻回最近的格栅
        G.S.fx('burst', { x: e.x, y: e.y - 4, n: 6, speed: 26, colours: ['#ffe060'], gravity: 80, life: 0.4 });
        G.AI.hide(e, true, { alpha: 0 });
        m.ph = 'under'; m.t = 1.4 + Math.random() * 0.8;
      }
      return true;
    },
  };
  function stuckAt(d, x, y) {
    return (d.stickies || []).some((s) => s.t > 0 && Math.abs(s.x - x) < 34 && Math.abs(s.y - y) < 16);
  }
  // 挑钻出来的地方：多半是离仗助最近的格栅；有时是路灯；喊方位
  function pickEmerge(e, d, p) {
    const m = e.mem;
    let at, lamp = false;
    const near = HB.grates.slice().sort((a, b) => Math.abs(a[0] - p.x) - Math.abs(b[0] - p.x));
    // 有黏地的格栅：它不知道，照样会从那里出来（离仗助最近的那个优先）
    if (Math.random() < 0.25) {
      const l = HB.lamps.slice().sort((a, b) => Math.abs(a[0] - p.x) - Math.abs(b[0] - p.x))[0];
      at = [l[0], G.clamp(p.y, 146, 174)]; lamp = true;
    } else at = Math.random() < 0.8 ? near[0] : near[1];
    if (Math.abs(at[0] - p.x) < 10 && !lamp) at = [at[0], at[1]];
    m.at = at; m.lamp = lamp;
    const ko = G.S.actor('koichi');
    const word = lamp ? '上面！' : Math.abs(at[0] - p.x) < 24 ? '脚下！' : at[0] < p.x ? '左边！' : '右边！';
    if (ko) G.S.emote(ko, word, 0.8, '#bfe8ff');
    d.call = { x: at[0], y: at[1], word, t0: G.clk.ui, lamp };
    G.S.sfx('blip', 0.5);
  }
})();
