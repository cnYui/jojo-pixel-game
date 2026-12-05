// 第 10 章 宫本辉之辅：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const M = G.MOVES;
  const K = G.KITS;
  // 战斗机关还在 story/p4_ch10_fights.js 里，这个文件排在它后面加载。
  const { T, player } = G.P4CH10.shared;

  const TRAP_WORD = ['火！', '蝎子！', '电！'];
  K.e_terunosuke = {
    hp: 800, speed: 56, moves: ['TE_SHURIKEN', 'TE_FIRE', 'TE_SCORP', 'TE_SPARK'], koStyle: 'none', idle: 'idle',
    // 平时是“纸做的”：挨打只掉 20%；闭上一只眼（害怕）的时候掉全血（段 3 一直在怕）
    dmgMul: (t) => (t.mem.fear || t.mem.terrified ? 1 : 0.2),
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = G.world.player, st = G.world.stage;
      if (!p || !st || m.hold) return true;
      // 恐惧的小动作：每 5–7 s 闭一次眼（2 s）；前 1 s 让裕也的鼻子先闻到
      if (!m.terrified) {
        m.fearIn = (m.fearIn == null ? 4 : m.fearIn) - dt;
        if (!m.fear && m.fearIn <= 1 && !m.sniffed) { m.sniffed = true; d.sniffT = G.clk.world; }
        if (!m.fear && m.fearIn <= 0) { m.fear = true; m.fearLeft = 2.5; e.emote = { text: '（闭上一只眼）', t: 2, color: '#ffe0f0' }; }
        if (m.fear) { m.fearLeft -= dt; if (m.fearLeft <= 0) { m.fear = false; m.sniffed = false; m.fearIn = 4 + Math.random() * 2; } }
      }
      if (m.hopT) m.hopT = Math.max(0, m.hopT - dt) || 0;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      e.facing = p.x > e.x ? 1 : -1;
      // 闭眼的那 2.5 s 他僵在原地（怕得动不了）：这就是打他的机会
      if (m.fear && !m.terrified) { if (e.state === 'walk') e.state = 'idle'; e.play('idle'); return true; }
      // 拉开 80 px：离太近就往后跳
      const dx = Math.abs(p.x - e.x);
      const keep = m.terrified ? 50 : 80;
      if (dx < keep - 20 || dx > keep + 30 || Math.abs(p.y - e.y) > 6) {
        // 不往墙角里缩：靠墙了就从玩家头顶跳到另一边去（免得被堵在角落里谁都动不了）
        let tx = p.x + (e.x < p.x ? -keep : keep);
        if ((tx < st.x0 + 30 || tx > st.x1 - 30) && !m.hopT) { m.hopT = 2.5; G.S.fx('burst', { x: e.x, y: e.y - 16, n: 8, speed: 30, colours: ['#fbf8ef', '#ddd6c4'], life: 0.5 }); tx = p.x + (e.x < p.x ? keep : -keep); e.x = G.clamp(tx, st.x0 + 30, st.x1 - 30); G.S.sfx('whoosh', 0.5); }
        G.combat.walkTo(e, G.clamp(tx, st.x0 + 30, st.x1 - 30), p.y, dt, e.speed);
      }
      else { if (e.state === 'walk') e.state = 'idle'; e.play('idle'); }
      m.gap = (m.gap == null ? 1.6 : m.gap) - dt;
      if (m.gap > 0 || G.combat.tokens() >= 2 || m.fear) return true;
      const r = Math.random();
      const id = r < 0.35 ? 'TE_SHURIKEN' : r < 0.6 ? 'TE_FIRE' : r < 0.8 ? 'TE_SCORP' : 'TE_SPARK';
      G.AI.tele(e, id);
      const mv = M[id];
      if (mv.trap != null) {
        // 陷阱纸打开的那一下：纸上画的东西冒出来（道具一闪），紧张 +12
        G.defer(0.55, () => {
          if (!G.world.fight) return;
          const pr = T().prop(G.S, 'paper_trap', e.x + e.facing * 14, e.y + 0.5, { id: 'te_trap', frame: mv.trap, z: 6 });
          G.S.sfxText(TRAP_WORD[mv.trap], pr, { dur: 0.6 });
          G.defer(0.6, () => { pr.remove = true; });
          const c = G.world.fight;
          if (c && c.gauge && player() && player().cid === 'josuke' && c.data.part === 1) c.gauge.add(12);
        });
      }
      m.gap = m.terrified ? 2.4 : 1.8 + Math.random() * 0.8;
      return true;
    },
  };
})();
