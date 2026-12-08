// 自定义必杀只增加名字，不等待切入，不改原有预警、动作和判定时长。
'use strict';
(() => {
  const G = window.G, P = G.P5, B = P.boss;
  const oldCast = B.cast, oldTick = B.tick, oldCopy = P.copiedSpecial, oldMista = P.mistaMove;
  B.cast = (c, ...args) => {
    const result = oldCast(c, ...args);
    if (result) G.jpFx.castName(c.boss);
    return result;
  };
  B.tick = (c, dt) => {
    const d = c.data, before = [d.erasing, d.skate, d.hidden, d.reverseAt, d.hooks?.length, d.cubes?.length,
      d.grab, d.counterWarn, d.shadow];
    const result = oldTick(c, dt);
    // 这些专属演出绕过普通招式入口，进入效果的第一帧也用同一斜条。
    if (c.boss && ((d.erasing && !before[0]) || (d.skate && !before[1]) || (d.hidden && !before[2]) ||
      (d.reverseAt && !before[3]) || d.hooks?.length > before[4] || d.cubes?.length > before[5] ||
      (d.grab && !before[6]) || (d.counterWarn && !before[7]) || (d.shadow && d.shadow !== before[8]))) {
      G.jpFx.castName(c.boss, d.counterWarn && !before[7] ? 'p5_doppio' : undefined);
    }
    return result;
  };
  P.mistaMove = (c, p, e, key) => {
    const result = oldMista(c, p, e, key);
    if (key === 'U' && result) G.jpFx.castName(p, 'p5_mista');
    return result;
  };
  P.copiedSpecial = c => {
    const used = c?.data.tech?.copy?.usedU, result = oldCopy(c);
    if (result && !used && c.data.tech.copy?.usedU) G.jpFx.castName(c.boss);
    return result;
  };
  const oldClash = P.finalClash;
  P.finalClash = c => {
    if (!c.boss.p5ClashWon && !c.data.clashRunning) G.jpFx.castName(c.player, 'p5_requiem');
    return oldClash(c);
  };
})();
