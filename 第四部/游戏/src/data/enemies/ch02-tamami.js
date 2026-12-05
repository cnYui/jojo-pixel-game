// 第 2 章 小林玉美：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;
  // 战斗机关还在 story/p4_ch2_fights.js 里，这个文件排在它后面加载。
  const { HM, clamp } = G.P4CH2.shared;

  // 玉美：不攻击。在康一身边转悠，停下来时有时背过身去（耳边贴字的机会）；时不时往左边的门跑（战斗 tick 定时叫他跑）
  K.e_tamami = {
    hp: 999, speed: 46, moves: [], koStyle: 'none', idle: 'idle', armor: true,
    dmgMul: () => 0.02,                  // 本人不掉血（贴字只算“吵”），0.02 以上才会发 hit 事件
    brain(e, dt, ctx) {
      const m = e.mem, p = G.world.player, st = G.world.stage;
      if (!dt || !p || !st || m.hold) return true;
      if (e.state !== 'idle' && e.state !== 'walk') return true;
      const [lo, hi] = st.bounds();
      if (m.ears > 0) { m.ears -= dt; e.play('cover_ears'); return true; }
      if (m.run) {
        G.combat.walkTo(e, HM.doorX - 6, e.y, dt, 74 * (ctx && ctx.assist ? 0.85 : 1));
        e.play('run');
        if (e.x <= HM.doorX + 0.5) { m.run = false; if (ctx) ctx.data.doorReached = true; }
        return true;
      }
      if (m.pause > 0) { m.pause -= dt; e.play(m.wave ? 'wave' : 'idle'); return true; }
      if (!m.wp) {
        const side = Math.random() < 0.5 ? -1 : 1, dist = 34 + Math.random() * 40;
        let x = p.x + side * dist;
        if (x < lo + 6 || x > hi - 6) x = p.x - side * dist;
        m.wp = [clamp(x, lo + 6, hi - 6), clamp(p.y + Math.round(Math.random() * 16 - 8), st.yMin, st.yMax)];
      }
      if (Math.hypot(m.wp[0] - e.x, m.wp[1] - e.y) < 2) {
        // 站一会儿：45% 背过身去（挥着手说风凉话），不然面朝康一
        m.wp = null; m.pause = 0.7 + Math.random() * 0.8;
        const toward = Math.sign(p.x - e.x) || 1;
        m.wave = Math.random() < 0.45;
        e.facing = m.wave ? -toward : toward;
        e.play(m.wave ? 'wave' : 'idle');
        return true;
      }
      G.combat.walkTo(e, m.wp[0], m.wp[1], dt, e.speed);
      return true;
    },
  };
})();
