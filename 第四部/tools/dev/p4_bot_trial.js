// 试炼路线只观察对手、预警及编队界面；不改阵容、血量或闯关记录。
'use strict';
(() => {
  const B = window.__bot;
  if (!B?.cfg.trial) return;
  const { G, W, P, hold, tap, after, go, face, note, toHit, attackRhythm } = B.api;
  let selectStep = 0;
  B.trialStep = () => {
    if (G.scene?.name === 'title' && document.body.classList.contains('p4-mode-select')) {
      const keys = ['right', 'right', 'right', 'right', 'ok', 'right', 'right', 'right', 'right', 'ok'];
      // 在默认仗助、亿泰之外选入承太郎，再移到出战按钮。
      if (keys[selectStep]) after('squadKey', 0.18, () => tap(keys[selectStep++]));
      return true;
    }
    if (G.ui.noticeBox?.title === '钻石试炼　完成' && !B.finished) {
      note('trial_clear'); B.finished = true;
    }
    const ctx = W().fight;
    if (!ctx?.spec.trial) return false;
    B.fights[ctx.id] = fight;
    return false;
  };
  function fight(ctx) {
    const hero = P(), boss = ctx.boss, plan = B.fight;
    if (!hero || !boss || boss.hp <= 0) return hold([]);
    const gap = Math.abs(boss.x - hero.x), dir = Math.sign(boss.x - hero.x) || 1;
    const warn = W().hazards.find(h => !h.dead && h.side === 'enemy' && h.x != null && h.y != null &&
      Math.abs(h.x - hero.x) < (h.rx || 20) + 5 && Math.abs(h.y - hero.y) < (h.ry || 10) + 3);
    if (warn) {
      if (hero.atk || hero.rush) { hold(['guard']); return; }
      const away = hero.x >= warn.x ? 1 : -1;
      const [left, right] = ctx.spec.arena;
      let x = warn.x + away * ((warn.rx || 20) + 16);
      if (x < left || x > right) x = warn.x - away * ((warn.rx || 20) + 16);
      if (plan.evaded !== warn && hero.dodgeCd <= 0) {
        plan.evaded = warn; hold([x > hero.x ? 'right' : 'left']); tap('dodge'); return;
      }
      go(x, hero.y, 4);
      return;
    }
    // 预警期间先收招，命中前举防弹反；继续连打会错过可取消窗口。
    if ((boss.tele || boss.atk) && gap < 95 && toHit(boss) < 0.45) {
      hold(toHit(boss) <= 0.15 || boss.atk ? ['guard', dir > 0 ? 'right' : 'left'] : []);
      return;
    }
    const shot = W().shots.find(s => !s.dead && s.side === 'enemy' && Math.abs(s.x - hero.x) < 45 && Math.abs(s.y - hero.y) < 10);
    if (shot) {
      hold(['guard', shot.x > hero.x ? 'right' : 'left']); return;
    }
    if (boss.cid === 'sha' && gap < 64 && hero.energy < 100) {
      const [left, right] = ctx.spec.arena;
      const x = hero.x - dir * 85;
      if (x >= left && x <= right) { go(x, hero.y, 6); return; }
    }
    if (!hero.atk && !hero.rush && (gap > 31 || gap < 9 || Math.abs(boss.y - hero.y) > 4)) {
      const [left, right] = ctx.spec.arena;
      const x = boss.x - dir * 24;
      go(x < left || x > right ? boss.x + dir * 24 : x, boss.y, 4); return;
    }
    if (!hero.atk && !hero.rush && !face(dir)) return;
    hold([]);
    if (hero.energy >= (hero.energyMax || 100) && !hero.atk && !hero.rush) {
      after('trialU', 0.05, () => tap('special'));
      return;
    }
    attackRhythm((plan.taps || 0) % 14 < 3 ? 0.22 : 0.10);
  }
})();
