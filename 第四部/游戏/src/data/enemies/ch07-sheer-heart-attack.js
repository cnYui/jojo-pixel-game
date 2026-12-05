// 第 7 章 枯萎穿心攻击：敌人配置和 AI（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const K = G.KITS;

  // 枯萎穿心攻击：打不坏（伤害倍率 0、最低血量锁死），挨打只被推开；怎么追由 ctx.data.shaTarget 决定（各段 tick 每帧算好）
  K.e_sha = {
    hp: 9999, speed: 36, moves: [], koStyle: 'none', idle: 'idle', armor: true, dmgMul: () => 0.02,   // 0 会被引擎当成“免疫”直接返回、不发 hit 事件（engine/combat.js hit）；0.02 = 每下 1 点，挨打时再补满
    brain(e, dt, ctx) {
      const d = ctx ? ctx.data : {}, m = e.mem, st = G.world.stage;
      if (!st) return true;
      if (m.hold || m.armed > 0 || d.frozen) { if (e.state === 'walk') e.state = 'idle'; return true; }
      const t = d.shaTarget;
      if (!t) { e.play('idle'); return true; }
      const sp = (d.shaSpeed || e.speed) * (m.cool > 0 ? 0.5 : 1);
      // 刚炸完往回退一点（cool），不然贴着人连炸
      if (m.cool > 0 && m.back) { G.combat.walkTo(e, m.back[0], m.back[1], dt, sp); e.play('walk'); return true; }
      G.combat.walkTo(e, t.x, G.clamp(t.y, st.yMin, st.yMax), dt, sp);
      e.facing = t.x > e.x ? 1 : -1;
      e.play('walk');
      return true;
    },
  };
})();
