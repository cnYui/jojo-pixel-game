// 虹村亿泰·轰炸空间的招式，含黑缝画法。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;

  // ======================================================================= 削过的黑缝（轰炸空间的招都留这一道）
  //   竖着的一道黑色裂口、两边一圈淡蓝的光：先“唰”地拉开（前 12%），70% 以后变细淡出。y 是脚底，往上画 h px
  if (G.FX && G.FX._SIG) {
    G.FX.erase_seam = function (P, x, y, t, t0, kw) {
      kw = kw || {};
      const dur = kw.dur == null ? 1 : kw.dur, u = (t - t0) / dur;
      if (u < 0 || u >= 1) return;
      const px = G.px, h = kw.h || 30, open = Math.min(1, u / 0.12), w = u < 0.7 ? 2 : 1, a = u < 0.7 ? 1 : (1 - u) / 0.3;
      const X = Math.round(x), top = Math.round(y - h * open), bot = Math.round(y);
      for (let yy = top; yy <= bot; yy++) {
        const j = ((yy * 7) & 3) === 0 ? 1 : 0;           // 边上一点锯齿
        px.rect(P, X - w - 1 + j, yy, 1, 1, '#b8d4ff', a * 0.9);
        px.rect(P, X - w + j, yy, w * 2, 1, '#06060c', a);
        px.rect(P, X + w + j, yy, 1, 1, '#b8d4ff', a * 0.9);
      }
    };
    G.FX._SIG.erase_seam = ['x', 'y', 't', 't0'];
  }
  const seam = (x, y, by, o = {}) => {
    if (G.fx) G.fx.spawn('erase_seam', { x, y, h: o.h || 30, dur: o.dur || 1 }, { life: o.dur || 1, by });
  };

  // ======================================================================= 虹村亿泰 · 轰炸空间（设计文档 3.3「亿泰 · 轰炸空间」）
  //   HP 140、走速 62（第2章开发脚本 §0）。J1 / J2 右手横扫、反手（和白金之星 J1 / J2 同档）；
  //   J3「削」：右手掌一抹，伤害 22、无视格挡，削过的地方留一道黑缝 1 s；J3 后连按：左拳连打，终结是一次削；
  //   按住 L 按 J「拉近」：削掉中间的空间，把面前 120 px 内最近的敌人（或者挂了 pullable 的道具）拉到跟前、硬直 18f，接 J3 是固定连段；
  //   K「削步」：削掉面前的空间瞬移 64 px，代替普通闪避，无敌帧一样；U：切入 → 连削三次，每次先拉近再削，最后一下削掉它脚下的地面让它摔倒。
  //   各章的情境招（削地面露出电缆、削掉空气炸弹、把猫草拉开……）写在各章自己的战斗文件里（kitOverride / 道具的 onPulled）
  const TH = '#8cb6ff', TH2 = '#3462d0';
  M.TH_J1 = Object.assign({}, M.SP_J1, { accent: TH });
  M.TH_J2 = Object.assign({}, G.starplatLegacy.SP_J2, { accent: TH });
  const SEAM_FX = (dx, h) => [{ name: 'erase_seam', dx, kw: { h, dur: 1 }, life: 1 }];
  M.TH_J3 = {
    slot: 'J3', body: 'cmd', stand: 'erase', standSeq: [[0, f(8)], [1, f(16)], [2, 99]], standDx: 22, dur: f(30), active: [f(9), f(13)],
    from: 'body', reach: [6, 48], depth: 9, dmg: 22, push: 4, guard: 'none', energy: 3, poiseDmg: 30, stopAll: f(6), link: f(13), cancel: f(13),
    step: 2, sfx: 'whoosh', sfxRate: 0.7, sfxHit: 'punch_heavy', sfxVol: 0.8, fxHit: 'heavy', accent: TH, shake: [3, f(12)], bump: 0.06,
    activeFx: SEAM_FX(14, 30),
  };
  // 连打终结：一次削（6 / 4 / 24，无视格挡）
  M.TH_FIN = {
    slot: 'fin', body: 'cmd', stand: 'erase', standSeq: [[1, f(10)], [2, 99]], standDx: 24, dur: f(34), active: [f(6), f(10)],
    from: 'body', reach: [6, 54], depth: 10, dmg: 18, push: 12, guard: 'none', energy: 4, poiseDmg: 25, stopAll: f(8), link: 99, cancel: f(10),
    step: 4, sfx: 'whoosh', sfxRate: 0.65, sfxHit: 'crit', fxHit: 'finisher', accent: TH2, shake: [3, f(15)], bump: 0.08, flashTarget: f(2),
    activeFx: SEAM_FX(16, 34),
  };
  // 拉近：判定不靠近战框，onStart 里自己找人
  function pullPick(a, range) {
    const st = G.world && G.world.stage, dir = a.facing || 1;
    if (!st) return null;
    const foe = a.team === 'enemy';
    let best = null, bd = Infinity;
    for (const t of st.actors) {
      if (!t || t === a || t.remove || t.dead || t.hp <= 0 || t.untargetable || t.visible === false) continue;
      const ok = foe ? (t === G.world.player || t.team === 'ally') : (t.team === 'enemy' || (t.team === 'object' && t.pullable));
      if (!ok) continue;
      const dx = (t.x - a.x) * dir, dy = Math.abs(t.y - a.y);
      if (dx < 8 || dx > range || dy > 16) continue;
      const d = dx + dy * 2;
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  function pullTo(a, t, gap = 24, dur = 0.12) {
    const st = G.world.stage, dir = a.facing || 1;
    let x = a.x + dir * gap, y = a.y;
    if (st && st.bounds) { const [lo, hi] = st.bounds(); x = G.clamp(x, lo, hi); y = G.clamp(y, st.yMin, st.yMax); }
    seam(t.x, t.y, a, { h: 32 });
    if (G.combat.ghostBurst) G.combat.ghostBurst(t, 2);
    t.stunT = Math.max(t.stunT || 0, f(18));
    if (t.onPulled) t.onPulled(a);
    return G.combat.tweenTo(t, x, y, dur);
  }
  M.TH_PULL = {
    slot: 'technique', body: 'cmd', stand: 'pull', standDx: 18, dur: f(20), active: [f(5), f(7)], melee: false, dmg: 10, cd: 1.4, energy: 0,
    sfx: 'whoosh', sfxRate: 0.55, accent: TH,
    onStart(a) {
      const t = pullPick(a, 120);
      if (t) {
        pullTo(a, t);
        if (t.team === 'enemy' && !t.onPulled) {
          G.combat.hit(a, t, { slot: 'technique', dmg: 10, push: 0, energy: 3, poiseDmg: 10, guard: 'normal', sfxHit: 'void_eat', fxHit: 'light', accent: TH });
        }
      }
      else seam(a.x + (a.facing || 1) * 40, a.y, a, { h: 26, dur: 0.6 });
    },
  };
  // 削步：起点、落点各一道黑缝，不拖残影（像是空间被削掉、人直接到了那边）
  function eraseStep(a, d) {
    seam(a.x, a.y, a, { h: 30, dur: 0.6 });
    seam(a.x + d.x, a.y + d.y, a, { h: 30, dur: 0.6 });
    a.ghostOn = false;
  }
  M.TH_U_CUT = {
    slot: 'special', body: 'cmd', stand: 'erase', dur: f(20), active: [0, f(4)], from: 'body', reach: [0, 60], depth: 14,
    dmg: 25, push: 2, energy: 0, poiseDmg: 40, stopAll: 0, guard: 'none', sfxHit: 'punch_heavy', fxHit: 'heavy', accent: TH, shake: [3, f(12)],
  };
  M.TH_U_FIN = Object.assign({}, M.TH_U_CUT, {
    dmg: 40, push: 30, launch: { z: 10, t: f(36) }, poiseDmg: 999, sfxHit: 'ko_hit', fxHit: 'finisher', accent: TH2, bump: 0.2, flashTarget: f(2),
  });

  // 大招演出在角色文件里，通过这里取招式辅助函数。
  Object.assign(G.moveHelpers || (G.moveHelpers = {}), { seam, pullTo, eraseStep });
})();
