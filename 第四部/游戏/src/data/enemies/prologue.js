// 序章三个对手（承太郎的试探、水中项链、逃跑的安杰罗）的配置和 AI。
//   敌方的大段剧情机关（水汽、钻嘴、手套、障碍物）写在 story/p4_prologue.js 的战斗 tick 里，这里只管“它自己怎么动、怎么出招”。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  K.e_jotaro4_test = {
    hp: 9999, speed: 46, standId: 'starplat', moves: ['JT_LUNGE', 'JT_LUNGE_SLOW', 'JT_ORA'], koStyle: 'none', idle: 'idle', armor: true,
    dmgMul: () => 0.02,
    // 仗助的拳全被白金之星架住：替身摆一下 block（自己在出招时不摆，免得把出拳动作打断）
    onHitBy(t) {
      if (t.stand && !t.atk && !t.tele && G.clk.world - (t.mem.blockT || -9) > 0.2) { t.mem.blockT = G.clk.world; t.stand.act('block', { dur: 0.25 }); }
      return null;
    },
    // brain：按 ctx.data.step 出招（1–2 站着让仗助打；3 冲拳；4 先一串慢速欧拉再冲拳；5 慢冲拳；6 停手等 U）
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player;
      if (!p) return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      e.facing = p.x > e.x ? 1 : -1;
      const step = d.step || 1;
      if (m.lastStep !== step) { m.lastStep = step; m.gap = 1.1; m.n = 0; }
      if (step <= 2 || step >= 6 || d.demoHold) { if (e.state === 'walk') { e.state = 'idle'; } e.play('idle'); return true; }
      // 保持 40 px 左右的距离（冲拳 58 px 够得着；离太近仗助来不及看预警）
      const dx = Math.abs(p.x - e.x);
      if (dx > 52 || Math.abs(p.y - e.y) > 6) G.AI.approach(e, p, 40, dt);
      else if (dx < 26) G.combat.walkTo(e, p.x + (e.x < p.x ? -40 : 40), e.y, dt, e.speed);
      else { if (e.state === 'walk') e.state = 'idle'; e.play('idle'); }
      m.gap -= dt;
      if (m.gap > 0 || dx > 64 || Math.abs(p.y - e.y) > 10) return true;
      if (step === 3) { G.AI.tele(e, 'JT_LUNGE'); m.gap = 2.0; }
      else if (step === 4) { G.AI.tele(e, m.n++ % 2 === 0 ? 'JT_ORA' : 'JT_LUNGE'); m.gap = 2.2; }
      else if (step === 5) { G.AI.tele(e, 'JT_LUNGE_SLOW'); m.gap = 2.3; }
      return true;
    },
  };
  K.e_aqua = {
    hp: 400, speed: 60, moves: ['AQ_RUSH'], koStyle: 'none', idle: 'idle', armor: true, fly: { z: 14 },
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player, st = G.world.stage;
      if (!p || !st) return true;
      // 浮在半空（头的高度）上下飘
      e.z = 12 + Math.round(Math.sin(G.clk.world * 2.4 + e.uid) * 3);
      // 剧情在演（钻嘴 / 被打散重组）、或者仗助张着嘴把它引过去（m.bait，战斗 tick 在拉它）：自己不动
      if (m.hold || (m.scatter || 0) > 0 || m.bait) return true;
      const k = 1 + (d.vapor || 0) / 100;
      e.speed = 60 * k;
      e.mem.startupMinus = Math.min(0.12, ((d.vapor || 0) / 100) * 0.12);
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      // 绕着队长飘：在他左边或右边 50 px，偶尔换边
      const side = m.side || (m.side = e.x < p.x ? -1 : 1);
      const tx = G.clamp(p.x + side * 50, st.x0 + 12, st.x1 - 12);
      const ty = G.clamp(p.y + Math.round(Math.sin(G.clk.world * 1.3) * 8), st.yMin, st.yMax);
      G.combat.walkTo(e, tx, ty, dt, e.speed * 0.8);
      e.facing = p.x > e.x ? 1 : -1;
      m.gap = (m.gap == null ? 2.2 : m.gap) - dt * k;
      m.rainCd = (m.rainCd == null ? 4 : m.rainCd) - dt;
      if (m.gap > 0 || G.combat.tokens() >= 2) return true;
      // 墙开着：先钻进墙洞外的雨里，从洞口扑出来（brain 不管洞在哪：剧情把位置写进 ctx.data.hole）
      if (d.wallOpen && d.hole && m.rainCd <= 0) {
        m.rainCd = 7;
        G.AI.blink(e, d.hole[0], G.clamp(d.hole[1], st.yMin, st.yMax), { word: null });
        if (G.fx) G.fx.spawn('water_splash', { x: d.hole[0], y: d.hole[1], size: 0.8 }, { by: e });
        G.AI.tele(e, 'AQ_RUSH_FAST');
      } else G.AI.tele(e, 'AQ_RUSH');
      m.gap = 2.4 + Math.random() * 1.2;
      if (Math.random() < 0.35) m.side = -side;
      return true;
    },
  };

  // ======================================================================= 序2 段 2 逃跑的安杰罗（不能打：untargetable，只能追上去抓）
  //   往右跑，速度比仗助慢一点；仗助追近了就踢翻路边的东西（剧情 tick 负责障碍物），跑到岩石那里没路了就缩在原地
  K.e_angelo_run = {
    hp: 999, speed: 52, moves: [], koStyle: 'none', idle: 'idle',
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem;
      if (m.hold) return true;
      const end = d.endX || 1040;
      if (e.state !== 'idle' && e.state !== 'walk' && e.state !== 'run') return true;
      if (e.x >= end - 2) { e.facing = -1; e.play('hurt'); e.state = 'idle'; return true; }   // 走投无路，缩着
      const sp = (m.boost > 0 ? 1.6 : 1) * (d.angeloSpeed || e.speed);
      m.boost = Math.max(0, (m.boost || 0) - dt);
      const ty = d.angeloY != null ? d.angeloY : e.y;
      G.combat.walkTo(e, end, ty, dt, sp);
      return true;
    },
  };
})();
