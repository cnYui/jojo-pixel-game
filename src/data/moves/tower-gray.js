// 第 1 战 灰塔：敌方招式数值。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 第 1 战 灰塔（规划 §5.2.2）
  // 针刺：W1 20f（嘴里 glint）→ 冲刺 64 px（10f）；伤 8（段 A）/ 10（段 B）
  M.TG_NEEDLE = {
    slot: 'enemy', body: 'idle', stand: null, warn: { tier: 'W1', dur: f(20) }, dur: f(20 + 10 + 14), active: [f(20), f(30)],
    melee: false, dash: { dist: 64, time: f(10), w: 7 }, claw: 'towergray', dmg: 8, push: 8, guard: 'normal', sfxHit: 'stab', fxHit: 'light',
    accent: '#e0e8f8', sfx: 'whoosh', sfxRate: 1.6, cd: f(90),
    cond(e, t) { return Math.abs(t.x - e.x) <= 64 && Math.abs(t.y - e.y) < 16; },
  };
  // 段 B 的针只刺花京院（规划 §5.2.2 表）：目标由 brain 显式给玩家，乘客另有保护，避免冲刺误伤座位上的人
  M.TG_NEEDLE_B = Object.assign({}, M.TG_NEEDLE, { dmg: 10, cond(e) { const p = G.world.player; return !!p && Math.hypot(p.x - e.x, p.y - e.y) <= 48; } });
  // 扑向乘客：W4 66f（贝塞尔红线到乘客头部 + insect_buzz 升调），沿线 300 px/s 俯冲；乘客倒下；被精准格挡 → 晕 30f（不算缠住）
  //   规划写 36f；真人从看到红线到走上去连按三下 J 要 1 s 左右，36f 来不及，放宽到 66f（偏离规划 §5.2.2 的数值）
  M.TG_DIVE = {
    slot: 'enemy', body: 'idle', stand: null, warn: { tier: 'W4', dur: f(66), path: (e, ctx) => e.mem.divePath }, dur: f(66) + 3,
    active: [f(66), f(66) + 3], melee: false, diveAlongPath: 300, claw: 'towergray', dmg: 30, push: 0, guard: 'normal', sfxHit: 'stab',
    fxHit: 'light', accent: '#e0e8f8', sfx: 'whoosh', sfxRate: 1.4,
    onParried(att, def, ctx) {
      att.state = 'hurt'; att.stateT = 0; att.stunT = f(30); att.atk = null; att.tele = null;
      att.mem.dash = null; att.mem.stunnedFly = true;
      G.uifx.sfx('キィン！', def, { jitter: 2 });
      return true;
    },
  };
  // 开场第一次扑击：红线 2 s，给玩家一次从容的“走上红线铺网”（规划 §5.2.2 时间线建议）
  M.TG_DIVE_FIRST = Object.assign({}, M.TG_DIVE, { warn: Object.assign({}, M.TG_DIVE.warn, { dur: f(120) }), dur: f(120) + 3, active: [f(120), f(120) + 3] });
})();
