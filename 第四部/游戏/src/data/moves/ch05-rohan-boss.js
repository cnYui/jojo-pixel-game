// 第 5 章 敌方露伴：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // 露伴的招：笔尖突刺（笔帽“咔”一声 0.4 s → 冲过来刺，12）、天堂之门（翻页声从一个方向逼近 0.6 s → 小人扑上来，碰到就“半本书”3 s）
  M.RH_PEN = {
    slot: 'enemy', body: 'point', stand: null, warn: { tier: 'W1', dur: 0.4 }, dur: 0.4 + f(24), active: [0.4, 0.4 + f(10)],
    melee: false, dash: { dist: 64, time: f(9), w: 8 }, dmg: 12, push: 10, guard: 'normal',
    sfx: 'whoosh', sfxHit: 'stab', fxHit: 'light', accent: '#c8b0ff',
  };
  const drawDoor = (P, x, y, s) => {
    // 黑暗里看不见：画是为了睁眼那一下和测试截图
    const px = G.px; px.rect(P, x - 3, y - 5, 6, 8, '#fff4dc', 0.8); px.rect(P, x - 4, y - 7, 8, 2, '#f0c860', 0.8);
  };
  M.RH_DOOR = {
    slot: 'enemy', body: 'point', stand: 'punch', standDx: 16, warn: { tier: 'W2', dur: 0.6 }, dur: 0.6 + f(20), active: [0.6, 0.6 + f(4)],
    melee: false, from: 'body', fireAt: [0.6], shotAhead: 14, shotZ: 18,
    shot: { kind: 'door', speed: 150, life: 2.6, range: 380, hitR: [6, 8, 26], dmg: 4, push: 2, guard: 'none', reflect: false, tag: 'door', draw: drawDoor },
    sfx: 'card_flip',
  };
})();
