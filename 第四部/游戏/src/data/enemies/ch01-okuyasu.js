// 第 1 章 敌方亿泰：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;
  // 战斗机关还在 story/p4_ch1_fights.js 里，这个文件排在它后面加载。
  const { player, LOW, aligned } = G.P4CH1.shared;

  K.e_okuyasu = {
    hp: 700, speed: 54, standId: 'thehand', moves: ['OK_ERASE', 'OK_PULL', 'OK_BRICK', 'OK_THROW'], koStyle: 'none', idle: 'idle', poiseMax: 60,
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, p = player();
      if (!p || d.won) return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      e.facing = p.x > e.x ? 1 : -1;
      if (m.chain) { const id = m.chain; m.chain = null; G.AI.tele(e, id, { target: p }); return true; }
      const dx = Math.abs(p.x - e.x), low = e.hp <= e.maxHp * LOW;
      // 保持 40 px 左右：近了削得到，远了用拉近和扔砖
      if (dx > 46 || Math.abs(p.y - e.y) > 6) G.AI.approach(e, p, 38, dt);
      else { if (e.state === 'walk') e.state = 'idle'; e.play('idle'); }
      m.gap = (m.gap == null ? 1.4 : m.gap) - dt;
      if (m.gap > 0 || G.combat.tokens() >= 1) return true;
      const al = aligned(e, p, d);
      let id;
      if (low) id = 'OK_PULL';                                  // 开发脚本：低血时只用拉近
      else if (al && Math.random() < 0.7) id = 'OK_PULL';       // 脑子不好使：看见人站在前面就想拉
      else if (dx < 56) { const r = Math.random(); id = r < 0.62 ? 'OK_ERASE' : r < 0.82 ? 'OK_PULL' : 'OK_BRICK'; }
      else { const r = Math.random(); id = r < 0.4 ? 'OK_PULL' : r < 0.7 ? 'OK_BRICK' : 'OK_THROW'; }
      G.AI.tele(e, id, { target: p });
      m.gap = (low ? 1.6 : 1.5) + Math.random() * 0.8;
      return true;
    },
  };
})();
