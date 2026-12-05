// 第 3 章 山岸由花子：招式数值（G.MOVES）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;
  // 战斗机关还在 story/p4_ch3_fights.js 里，这个文件排在它后面加载。
  const { trapFire, clamp } = G.P4CH3.shared;

  //   头发鞭：竖起 0.4 s（W1）→ 往前横扫 60 px，12；头发抓：脚下冒发丝 0.6 s（W3 地面圈）→ 踩中拉到她面前撞一下，16
  M.YK_WHIP = {
    slot: 'enemy', body: 'cmd', warn: { tier: 'W1', dur: 0.4 }, dur: 0.4 + 0.4, active: [0.4, 0.52], reach: [0, 60], depth: 12,
    dmg: 12, push: 14, guard: 'normal', sfx: 'whoosh', sfxHit: 'slash', fxHit: 'light', accent: '#5a3a8a', shake: [2, f(8)],
    onStart: (a) => { if (G.fx) G.fx.spawn('slash_arc', { x: a.x + a.facing * 26, y: a.y - 18, size: 22 }, { by: a, life: 0.25 }); },
  };
  M.YK_GRAB = {
    slot: 'enemy', body: 'cmd', warn: { tier: 'W3', dur: 0.6 }, dur: 0.6 + 0.4, active: [0.6, 0.75], melee: false, hazardAt: 0,
    hazard: (a) => {
      const p = G.world.player;
      if (!p) return null;
      return {
        shape: 'ellipse', x: p.x, y: p.y, rx: 13, ry: 7, warn: 0.6, dur: 0.15, dmg: 16, push: 0, guard: 'normal', sfx: 'slime', sfxHit: 'thud',
        onActive: (h) => grabActive(h, a), onHit: (h, t) => grabPull(a, t),
      };
    },
  };
  function grabActive(h, a) {
    const d = (G.world.fight && G.world.fight.data) || {}, p = G.world.player;
    // 康一站在自己贴的「啪嘤」上：抓空，她反被弹开
    const tr = p && (d.traps || []).find((q) => q.kind === 2 && Math.abs(q.x - p.x) < 14 && Math.abs(q.y - p.y) < 8);
    if (tr) { h.x = -9999; trapFire(tr, a, true); }
  }
  function grabPull(a, t) {
    if (!t || t !== G.world.player) return;
    const tx = clamp(a.x + a.facing * 16, G.world.stage.x0 + 8, G.world.stage.x1 - 8);
    G.combat.tweenTo(t, tx, a.y, 0.2);
    if (G.uifx) G.uifx.sfx('咚', t);
    if (G.fx) G.fx.spawn('wrap', { x: t.x, y: t.y, h: 22, w: 10, n: 3, kind: 'tendril', colour: '#2a1838' }, { by: a, life: 0.5, follow: t });
  }
})();
