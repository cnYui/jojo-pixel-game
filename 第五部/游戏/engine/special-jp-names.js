// 共用切入原有斜条，名字显示不参与战斗时钟和伤害结算。
'use strict';
(() => {
  const G = window.G, U = G.uifx;
  const clamp = v => Math.max(0, Math.min(1, v));
  const oldCut = U.drawCutUI, oldEnemy = U.drawEnemyCut, oldDraw = U.draw, oldClear = U.clear;
  U.drawSpecialName = function (g, c, compact = false) {
    const text = c.o.skillText, t = c.t;
    if (!text || t < .12 || t >= c.dur) return;
    const font = G.jpFx.font(G.f16, text), word = font.bake(text, '#fff2cb', { outline: '#25132c' });
    // 战斗实时播报改画在顶部血条下方的窄横条，避免挡住血条或下方交战角色；暂停切入保留原满幅演出。
    const scale = compact ? Math.min(1, 360 / word.width) : Math.min(2, 608 / word.width);
    const cy = compact ? 92 : 304;
    g.save(); g.globalAlpha = clamp((c.dur - t) / .12) * (compact ? .86 : 1);
    if (compact) {
      const boxW = Math.min(560, Math.round(word.width * scale) + 28);
      const x0 = Math.round(320 - boxW / 2);
      g.fillStyle = 'rgba(8,4,18,0.72)';
      g.fillRect(x0, cy - 10, boxW, 20);
      g.fillStyle = c.edge || '#fff';
      g.fillRect(x0, cy - 10, boxW, 1);
      g.fillRect(x0, cy + 9, boxW, 1);
    } else {
      g.fillStyle = 'rgba(8,4,18,0.82)';
      g.beginPath(); g.moveTo(0, cy - 30); g.lineTo(640, cy - 44);
      g.lineTo(640, cy + 22); g.lineTo(0, cy + 36); g.fill();
      g.fillStyle = c.edge || '#fff';
      for (let x = 0; x < 640; x += 2) {
        g.fillRect(x, Math.round(cy - 30 - x * 14 / 640) - 2, 2, 2);
        g.fillRect(x, Math.round(cy + 36 - x * 14 / 640), 2, 2);
      }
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
  G.jpFx.castName = (actor, key, dur = .85) => {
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
    if (!this.cut && !this.ecut) this.drawSpecialName(g, c, true);
  };
  U.clear = function () { this.specialName = null; return oldClear.call(this); };
})();
