// 第 5 章 敌方露伴：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;
  // 战斗机关还在 story/p4_ch5_fights.js 里，这个文件排在它后面加载。
  const { S7, ripple, clk } = G.P4CH5.shared;

  K.e_rohan = {
    hp: 500, speed: 44, standId: 'heavensdoor', moves: ['RH_PEN', 'RH_DOOR'], koStyle: 'none', idle: 'idle', armor: false,
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player;
      if (!p || !dt) return true;
      if (d.raceOn) { e.play('pose'); return true; }
      if (e.rootT > 0) return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      // 走动：和仗助保持 70–120 px；每 0.42 s 一步，木地板吱呀一声（声源 = 波纹位置）
      const dx = p.x - e.x, adx = Math.abs(dx);
      e.facing = dx > 0 ? 1 : -1;
      m.side = m.side || (Math.random() < 0.5 ? -1 : 1);
      m.re = (m.re == null ? 3 : m.re) - dt;
      if (m.re <= 0) { m.re = 3 + Math.random() * 2; m.side = -m.side; m.ty = G.clamp(p.y + (Math.random() * 24 - 12), 146, 174); }
      const want = d.heard ? 40 : 90;
      const tx = G.clamp(p.x - Math.sign(dx || 1) * want, S7.arena[0] + 10, S7.arena[1] - 10), ty = m.ty || p.y;
      const moving = Math.abs(e.x - tx) > 6 || Math.abs(e.y - ty) > 3;
      if (moving) G.combat.walkTo(e, tx, ty, dt, e.speed * (d.heard ? 1.6 : 1));
      else { if (e.state === 'walk') e.state = 'idle'; e.play('idle'); }
      if (moving) {
        m.step = (m.step || 0) - dt;
        if (m.step <= 0) { m.step = 0.42; G.audio.sfx(Math.random() < 0.35 ? 'creak' : 'footstep' + (Math.floor(Math.random() * 4)), { vol: 0.5, x: e.x }); ripple(e.x, e.y, '#b0b8d0', { r: 16, dur: 0.7, rings: 1 }); }
      }
      if (m.noAtkUntil > clk().world) return true;
      m.gap = (m.gap == null ? 2.2 : m.gap) - dt;
      if (m.gap > 0 || G.combat.tokens() >= 1) return true;
      // 听见纸响：马上冲过去刺
      if (d.heard && adx < 80) { d.heard = false; G.AI.tele(e, 'RH_PEN'); m.gap = 1.2; return true; }
      if (adx < 70 && Math.abs(p.y - e.y) < 10) { G.AI.tele(e, 'RH_PEN'); m.gap = 1.8 + Math.random(); }
      else if (Math.abs(p.y - e.y) < 18) { G.AI.tele(e, 'RH_DOOR'); m.gap = 2.6 + Math.random(); }
      return true;
    },
    // 预警开始的那一刻发出声音：笔帽“咔”/ 翻页“哗啦”
    onWarnTick(e, u) {
      if (!e.tele || e.tele._snd) return;
      e.tele._snd = true;
      if (e.tele.move === 'RH_PEN') { G.audio.sfx('clang', { vol: 0.5, rate: 1.8, x: e.x }); ripple(e.x, e.y, '#ffb050', { r: 22, dur: 0.6, label: '咔', rings: 3 }); }
      else { G.audio.sfx('card_flip', { vol: 0.9, x: e.x }); ripple(e.x, e.y, '#ffe8a0', { r: 26, dur: 0.8, label: '哗啦', rings: 3 }); }
    },
  };
})();
