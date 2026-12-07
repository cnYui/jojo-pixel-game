// 旁路剧情只补同款名条，不等待切入，不改变动作、预警或战斗时钟。
'use strict';
(() => {
  const G = window.G, fx = G.jpFx, ui = G.uifx;
  fx.showSkill = (special, actor, dur = .92) => {
    const skillText = fx.skill(special, actor);
    if (!skillText) return;
    if (ui.cut?.o.skillText === skillText || fx.nameStrip && fx.nameStrip.actor === actor &&
      fx.nameStrip.o.skillText === skillText && fx.nameStrip.t < fx.nameStrip.dur) return;
    fx.nameStrip = {o:{skillText}, actor, t:.12, dur:dur + .12, edge:'#fff2cb',
      run:G.runId, fight:G.world.fight};
  };
  const update = ui.update, draw = ui.draw, clear = ui.clear;
  ui.update = function(dt) {
    update.call(this,dt);
    const strip = fx.nameStrip;
    if (!strip) return;
    strip.t += dt;
    // 同章结束战斗也必须收条，避免后续剧情或新战斗继承旧能力名称。
    if (strip.run !== G.runId || strip.fight !== G.world.fight || strip.t >= strip.dur) fx.nameStrip = null;
  };
  ui.draw = function(g) {
    draw.call(this,g);
    if (fx.nameStrip && !this.cut && !this.ecut) this.drawCutUI(g,fx.nameStrip);
  };
  ui.clear = function(...args) { fx.nameStrip = null; return clear.apply(this,args); };
  const enemyCutin = ui.enemyCutin, drawEnemyCut = ui.drawEnemyCut;
  ui.enemyCutin = function(o) {
    return enemyCutin.call(this,{...o,skillText:o.skillText || fx.skill(o,{cid:o.cid || o.portrait})});
  };
  ui.drawEnemyCut = function(g,e) {
    // 已有日文名条时隐藏旧标题图，避免同一招式在相邻两层重复显示。
    drawEnemyCut.call(this,g,e.o.skillText ? {...e,title:null} : e);
    if (e.o.skillText) this.drawCutUI(g,{...e,edge:e.cols[0]});
  };
  const stop = G.time.stop;
  G.time.stop = function(actor,...args) {
    if (actor?.standId === 'starplat' || /^jotaro/.test(actor?.cid || '')) fx.showSkill({title:'jotaro_ts'},actor);
    return stop.call(this,actor,...args);
  };
  const sfxText = G.S.sfxText, standCard = G.S.standCard, sfx = G.S.sfx;
  G.S.sfxText = function(word,at,...args) {
    // 这些剧情直接画能力字；同时给出完整名称，不改它们的原拟声和对象。
    if (word === '天堂之门') fx.showSkill({title:'rohan'},this.actor('c11_rohan') || this.player);
    return sfxText.call(this,word,at,...args);
  };
  G.S.standCard = function(id,...args) {
    if (id === 'btd') fx.showSkill({title:'p4_bites_dust'},this.actor('c11_kosaku'));
    return standCard.call(this,id,...args);
  };
  G.S.sfx = function(id,...args) {
    // 第十一章的白光抹除固定使用此音效，消失动画不经过大招管线。
    if (id === 'void_eat' && G.world.stage?.id === 'corner_ch11') {
      fx.showSkill({title:'p4_bites_dust'},this.actor('c11_kosaku'));
    }
    return sfx.call(this,id,...args);
  };
})();
