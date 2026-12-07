// 共用切入原有斜条，名字显示不参与战斗时钟和伤害结算。
'use strict';
(() => {
  const G = window.G, U = G.uifx;
  const clamp = v => Math.max(0, Math.min(1, v));
  const oldCut = U.drawCutUI, oldEnemy = U.drawEnemyCut, oldDraw = U.draw, oldClear = U.clear;
  U.drawSpecialName = function (g, c) {
    const text = c.o.skillText, t = c.t;
    if (!text || t < .12 || t >= c.dur) return;
    const font = G.jpFx.font(G.f16, text), word = font.bake(text, '#fff2cb', { outline: '#25132c' });
    // 长名称缩到同一斜条内，镇魂曲也要完整显示，不能裁掉左右两端。
    const scale = Math.min(2, 608 / word.width), cy = 304;
    g.save(); g.globalAlpha = clamp((c.dur - t) / .12);
    g.fillStyle = 'rgba(8,4,18,0.82)';
    g.beginPath(); g.moveTo(0, cy - 30); g.lineTo(640, cy - 44);
    g.lineTo(640, cy + 22); g.lineTo(0, cy + 36); g.fill();
    g.fillStyle = c.edge || '#fff';
    for (let x = 0; x < 640; x += 2) {
      g.fillRect(x, Math.round(cy - 30 - x * 14 / 640) - 2, 2, 2);
      g.fillRect(x, Math.round(cy + 36 - x * 14 / 640), 2, 2);
    }
    g.drawImage(word, Math.round(320 - word.width * scale / 2), Math.round(cy - word.height * scale / 2),
      word.width * scale, word.height * scale);
    g.restore();
  };
  U.drawCutUI = function (g, c) {
    if (c.o.skillText) this.drawSpecialName(g, c); else oldCut.call(this, g, c);
  };
  U.drawEnemyCut = function (g, c) {
    oldEnemy.call(this, g, c.o.skillText ? { ...c, title: null } : c);
    if (c.o.skillText) this.drawSpecialName(g, c);
  };
  G.jpFx.castName = (actor, key, dur = 1.05) => {
    const text = G.jpFx.skill({ jpSkill: key }, actor);
    if (!text) return;
    U.specialName = { o: { skillText: text }, t: 0, start: G.clk.ui, dur,
      run: G.runId, fight: G.world.fight, edge: '#edc862' };
  };
  U.draw = function (g) {
    oldDraw.call(this, g);
    const c = this.specialName;
    if (!c) return;
    c.t = G.clk.ui - c.start;
    if (c.run !== G.runId || c.fight !== G.world.fight || !G.world.combat || c.t >= c.dur) {
      this.specialName = null; return;
    }
    if (!this.cut && !this.ecut) this.drawSpecialName(g, c);
  };
  U.clear = function () { this.specialName = null; return oldClear.call(this); };
})();
