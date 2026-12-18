// 第 2 战 银色战车：敌方招式数值。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 第 2 战 银色战车（规划 §5.2.3）
  // 三连刺：距离 ≤ 64、冷却 70f、权重 4；W1 24f；每刺 6 / 3 / 4 共 3 刺；从本体 8–56 ±6；每刺 8；刺穿；每刺单独判弹反
  //   真人试玩调整（偏离规划 §5.2.3 的数值）：触发距离 ≤ 64 → ≤ 56（判定 8–56 加身宽本来就够到 62，站在中距离一直被戳）、
  //   第三刺后多收招 18f → 30f（收招就是打他的空档：规划“收招时不架剑”，18f 真人看到第三刺结束再按 J 已经来不及）、冷却 70f → 90f、
  //   预警 24f → 30f（看到剑尖闪光到第一刺 0.6 s，真人来得及闪 / 挡）、权重 4 → 3（原来十招里六招是三连刺）
  //   被弹反（任意一刺）：他硬直 30f，之后再空 0.7 s 不举剑（openAt），给弹反的人一套 J1–J3 + 连打的追击
  const chariotParried = (att) => { if (att && att.mem) att.mem.openAt = G.clk.world + f(30); };
  M.SC_TRIPLE = {
    slot: 'enemy', body: 'cmd', stand: 'punch', standDx: 14, warn: { tier: 'W1', dur: f(30), glintTip: true },
    dur: f(30 + 39 + 30), active: [f(36), f(65)], windows: [[f(36), f(39)], [f(49), f(52)], [f(62), f(65)]],
    standSeqs: [[f(30), [[0, f(34)], [2, f(36)], [1, f(43)]]], [f(43), [[0, f(47)], [2, f(49)], [1, f(56)]]], [f(56), [[0, f(60)], [2, f(62)], [1, 99]]]],
    from: 'body', reach: [8, 56], depth: 6, dmg: 8, push: 8, guard: 'pierce', parryBreak: true, range: [0, 56], cd: f(90), weight: 3,
    sfx: null, sfxEach: ['slash0', 'slash1', 'slash0'], sfxHit: 'punch', fxHit: 'light', accent: '#9cc8ff',
    onParried: chariotParried,
  };
  // 突进刺：距离 64–160、冷却 150f、权重 2；W4 36f 直线；36 / 10（冲 96 px）/ 20；冲刺路径 ±6；16、击退 30；刺穿
  //   收招 20f → 40f（冲过头收不住剑：横向让开红线以后，转身就能打他一套；原来 20f 真人反应不过来）
  M.SC_LUNGE = {
    slot: 'enemy', body: 'cmd', stand: 'punch', standDx: 20, warn: { tier: 'W4', dur: f(36) }, dur: f(36 + 10 + 40),
    // 距离下限 64 → 56：三连刺改成 ≤ 56 触发后，56–64 之间两招都够不上，站在那里他会一直发呆
    active: [f(36), f(46)], melee: false, dash: { dist: 96, time: f(10), w: 6, line: true }, dmg: 16, push: 30, guard: 'pierce',
    range: [56, 160], cd: f(150), weight: 2, sfx: 'stab', sfxHit: 'slash0', fxHit: 'heavy', accent: '#9cc8ff', ghostDash: true,
    onParried: chariotParried,
  };
  // 横斩：距离 ≤ 48、冷却 90f、权重 2；W1 24f；24 / 4 / 14 → 24（同三连刺：收招留出还手的空档）；6–48 ±10；12
  M.SC_SLASH = {
    slot: 'enemy', body: 'cmd', stand: 'slash', standDx: 12, warn: { tier: 'W1', dur: f(24), glintTip: true }, dur: f(24 + 4 + 24),
    active: [f(24), f(28)], from: 'body', reach: [6, 48], depth: 10, dmg: 12, push: 12, guard: 'normal', range: [0, 48],
    cd: f(90), weight: 2, sfx: 'slash1', sfxHit: 'punch', fxHit: 'light', accent: '#9cc8ff', slashArc: 15,
    onParried: chariotParried,
  };
  const drawChariotWave = (P, x, y, s) => {
    const px = G.px, d = Math.sign(s.vx) || 1;
    px.line(P, x - d * 2, y - 8, x + d * 3, y, '#9cc8ff', 1, 2);
    px.line(P, x + d * 3, y, x - d * 2, y + 8, '#9cc8ff', 1, 2);
    px.line(P, x, y - 6, x + d * 4, y, '#ffffff', 0.9, 1);
    px.line(P, x + d * 4, y, x, y + 6, '#ffffff', 0.9, 1);
  };
  M.SC_WAVE = {
    slot: 'enemy', body: 'cmd', stand: 'slash', standDx: 12, warn: { tier: 'W4', dur: f(28), glintTip: true }, dur: f(28 + 24),
    active: [f(28), f(30)], melee: false, fireAt: [f(28)], range: [40, 190], cd: f(135), weight: 2,
    sfx: 'slash1', accent: '#c8d8ff',
    shot: { kind: 'bullet', speed: 220, life: 1.1, range: 190, dmg: 10, push: 10, hitR: [5, 7, 20], guard: 'normal', reflect: true,
      colour: '#c8d8ff', sfxHit: 'slash0', fxHit: 'light', draw: drawChariotWave },
    onParried: chariotParried,
  };
})();
