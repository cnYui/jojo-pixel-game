// 第 5 章 露伴·天堂之门（可操作）：角色招式组（G.KITS）。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;
  const R = G.P4CH5;
  // 战斗机关还在 story/p4_ch5_fights.js 里，这个文件排在它后面加载。
  const { clk, cine, bookOn } = G.P4CH5.shared;

  // 单按 I 后选择命令，每场每条一次；无书页目标或试炼/对练模式走实战突击。
  async function hdWrite(S, p, ctx) {
    const now = clk().world;
    if (now < (p._techniqueNext || 0)) return;
    const modalAllowed = ctx && !ctx.spec?.trial && !ctx.spec?.practice;
    const t = modalAllowed ? ctx.enemies().filter((e) => e.mem && e.mem.bookUntil > now && Math.abs(e.x - p.x) < 70 && Math.abs(e.y - p.y) < 14)[0] : null;
    const used = (ctx && (ctx.data.hdWritten = ctx.data.hdWritten || {})) || {};
    const choices = t ? [['up','不能攻击岸边露伴'], ['fwd','往后飞'], ['down','睡觉']].filter(([key]) => !used[key]) : [];
    if (!modalAllowed || !t || !choices.length) {
      p._techniqueNext = now + 1.6;
      p._attackStart = now;
      p._rushRequest = false;
      G.combat.startMove(p, 'HD_WRITE_STRIKE');
      return;
    }
    const pick = await cine(ctx, () => G.ui.openMenu('天堂之门', [...choices.map(([, line]) => line), '取消'],
      { escIndex: choices.length }));
    if (!choices[pick] || G.world.fight !== ctx || t.hp <= 0) return;
    const [k, line] = choices[pick];
    used[k] = true;
    p.play('write');
    if (p.stand) p.stand.act('write', { dx: 12, dur: 0.5 });
    S.sfx('card_flip', 0.8);
    S.emote(t, '「' + line + '」', 1.2, '#f0d070');
    if (k === 'up') { t.mem.noAtkUntil = now + 6; t.atk = null; t.tele = null; }
    else if (k === 'down') { t.stunT = Math.max(t.stunT || 0, 2); t.atk = null; t.tele = null; bookOn(t, 2); }
    else G.combat.hit(p, t, { slot: 'special', dmg: 12, push: 90, guard: 'none', sfxHit: 'wall_slam', fxHit: 'heavy' });
  }
  async function spRohan(p, C) {
    // 切入后：露伴在空中画出天堂之门 → 60 伤爆发，全场敌人变成书 3 s，期间受到的伤害 ×1.5
    const ctx = C.ctx;
    C.stand('write', { dx: 10, dur: 1.0 });
    C.sfx('card_flip', { vol: 1 });
    C.fx('sparkles', { x: p.x + p.facing * 20, y: p.y - 40, n: 12, radius: 26, colour: '#ffe8a0', period: 0.5, size: 3 });
    await C.wait(0.5);
    const now = clk().world;
    let hitAny = false;
    for (const e of ctx ? ctx.enemies() : []) {
      if (e.hp <= 0) continue;
      G.combat.hit(p, e, 'HD_U_BURST');
      hitAny = true;
      if (e.hp <= 0 || e.dead) continue;
      e.rootT = Math.max(e.rootT || 0, 3); e.atk = null; e.tele = null;
      (e.mem || (e.mem = {})).hdMulUntil = now + 3;
      bookOn(e, 3);
    }
    if (hitAny) { C.impact(['invert', 'yellow'], f(2), f(6)); C.shake(4, f(16)); }
    R.ensureBooks();
    C.flash('#fff4c8', 0.3);
    await C.wait(0.4);
  }
  K.rohan = {
    hp: 110, speed: 62, standId: 'heavensdoor',
    combo: ['HD_J1', 'HD_J2', 'HD_J3'],
    rush: {
      tick: f(5), dmg: 3, push: 1, reach: [6, 50], depth: 10, loop: null, word: '唰', fx: 'fists', fist: 'heavensdoor',
      accent: '#ffe8a0', hitSfx: 'card_flip', finisher: 'HD_FIN',
    },
    guard: { pose: 'block' }, technique: { name: '写命令', run: hdWrite }, parry: { effect: 'reflect' }, dodge: {},
    special: { name: '天堂之门', title: 'rohan', bg: 'radial', colours: ['#1e4a2a', '#0c2010', '#3a7a44'], run: spRohan, pose: 'point' },
    explore: { pose: 'point' }, grunt: null,
  };
})();
