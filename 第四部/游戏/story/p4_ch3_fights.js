// p4_ch3_fights.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch3_fights || (window.JOJO_PARTS.p4_ch3_fights = { links: [] });
  const {
    G, T, K, C3, player, S0, clamp, cine, fightOverlay, w2u, txt, TRAPS, TRAP_COL, placeTrap,
    trapFire, burnTether, seal, ldSetup,
  } = P;

  function drawLD(g, c) {
    const d = c.data, S = S0(), p = player(), yk = S.actor('yukako');
    // 字陷阱：地上一块小牌子，快过期时闪
    for (const q of d.traps || []) {
      const left = 8 - (c.t - q.t);
      if (left < 2 && Math.floor(c.t * 8) % 2) continue;
      const u = w2u(q.x, q.y + 2, 0), w = q.kind === 2 ? 34 : 20;
      g.fillStyle = 'rgba(20,24,10,0.85)'; g.fillRect(Math.round(u.x - w / 2), Math.round(u.y - 9), w, 16);
      g.fillStyle = TRAP_COL[q.kind]; g.fillRect(Math.round(u.x - w / 2), Math.round(u.y + 6), w, 2);
      txt(g, TRAPS[q.kind], Math.round(u.x), Math.round(u.y - 8), TRAP_COL[q.kind], 12, 'center');
    }
    // 头皮里的发丝：由花子头上到康一头上，一根会抖的黑线
    if (d.tether && p && yk && !G.world.cine) {
      const a = w2u(yk.x, yk.y - 22, yk.z || 0), b = w2u(p.x, p.y - 18, p.z || 0);
      const n = 18, slack = (d.yrelease || 0) > 0 ? 18 : 6;
      g.fillStyle = '#1a1024';
      for (let i = 0; i <= n; i++) {
        const k = i / n, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * slack + Math.sin(c.t * 9 + k * 7) * 1.5;
        g.fillRect(Math.round(x), Math.round(y), 3, 2);
      }
    }
  }
  function ldTick(S, c, dt) {
    const d = c.data, p = player(), yk = S.actor('yukako');
    if (!p || !yk) return;
    d.yrelease = Math.max(0, (d.yrelease || 0) - dt);
    // 白发：HP ≤ 66% 灰、≤ 40% 白
    const k = yk.hp / yk.maxHp;
    const skin = k <= 0.4 ? 'white' : k <= 0.66 ? 'grey' : null;
    if (yk.skin !== skin) {
      yk.skin = skin;
      S.sfx('sting_shock', 0.5);
      S.emote(yk, skin === 'white' ? '……！' : '……', 1);
      if (skin === 'white' && !d.white) { d.white = true; S.mark('b05b_white'); S.hint('她的头发全白了……再加把劲！', 4); }
    }
    // 发丝连着：K 闪不了；每 6 s 扯一下（拉近 30 px）
    if (d.tether) {
      p.dodgeCd = Math.max(p.dodgeCd || 0, 0.2);
      if (G.input.hit('dodge') && !d.kTold) { d.kTold = true; S.emote(p, '被头发扯着，闪不开！', 1.2, '#d8ffb0'); }
      d.pullT += dt;
      if (d.pullT >= 6 && !(d.yrelease > 0) && p.state !== 'hurt') {
        d.pullT = 0;
        const dir = yk.x > p.x ? 1 : -1, st = G.world.stage;
        G.combat.tweenTo(p, clamp(p.x + dir * 30, st.x0 + 6, st.x1 - 6), p.y, 0.18);
        S.sfx('whoosh', 0.7);
        S.sfxText('扯！', p, { dur: 0.5 });
      }
    }
    // 按 I：贴字陷阱
    const lp = G.input.lastPress('technique');
    if (lp !== d.lastAtk) {
      d.lastAtk = lp;
      placeTrap(S, c);
    }
    // 陷阱过期 / 被踩
    d.traps = (d.traps || []).filter((q) => c.t - q.t < 8);
    if (!yk.hidden && yk.state !== 'hurt') {
      const tr = d.traps.find((q) => Math.abs(q.x - yk.x) < 12 && Math.abs(q.y - yk.y) < 8);
      if (tr) trapFire(tr, yk, false);
    }
    // 包屋：每 15 s 一处出口被头发封住（窗 → 楼梯 → 门），场地两边各缩 40 px（最多两次）
    d.sealT += dt;
    if (d.sealT >= 15 && d.seals < 3) { d.sealT = 0; seal(S, c, ++d.seals); }
    // 卡住：60 s 没打掉 10%
    if (yk.hp < d.hpMark - yk.maxHp * 0.1) { d.hpMark = yk.hp; d.markT = c.t; }
    else if (c.t - d.markT > 60 && !d.stuckTold) {
      d.stuckTold = true;
      cine(c, async () => { await S.narrate('……她踩到陷阱就躲不开。先贴字，再把她引过来！', { pos: 'top' }); });
    }
  }
  C3.loveDeluxe = async function (S) {
    S.hint(null);
    const yk = S.actor('yukako');
    return S.fight({
      id: 'b05_lovedeluxe', arena: [24, 600], lead: 'koichi', swap: false, music: 'battle', after: null, dmgScale: 0.7, losable: true,
      energy: { start: 0 },
      kitOverride: { koichi: Object.assign({}, K.koichi_act2, {
        special: { need: 0, title: 'p4_koichi_act2', window: (c) => !!c.data.tether && !c.data.uUsed, prompt: '按 U！烧断发丝', colours: ['#3a4a1a', '#1a2408', '#6a8a2a'], bg: 'radial', run: burnTether },
      }) },
      waves: [[{ kit: 'e_yukako', actor: yk || 'yukako', cid: 'yukako', id: 'yukako', name: '山岸由花子', x: 96, y: 156, boss: true, hp: 900, minHp: 225 }]],
      onWave: async (S2, wi, spawned, attempt, c) => { ldSetup(S2, c); },
      tick: (c, dt) => ldTick(S, c, dt),
      testHint: (c) => { const y = S.actor('yukako'); return { hp: y ? y.hp : null, tether: !!c.data.tether, traps: (c.data.traps || []).length, seals: c.data.seals || 0, skin: y ? y.skin : null }; },
      endWhen: (c) => { const y = S.actor('yukako'); return !!y && y.hp <= y.maxHp * 0.25 + 0.5; },
    });
  };

  // =====================================================================================================================
  // 第5战段 3　海岬（b05_cape）：切尾巴 → 选字（←→ 选、J 贴，2 s）→ 悬崖塌了 → U 1 s。不会输，错了只重来那一步
  // =====================================================================================================================
  const CP = { edge: [236, 160], koichi: [120, 160], yukako: [196, 158] };
  async function capeIntro(S, c) {
    const d = c.data, p = player(), yk = S.actor('yukako');
    S.face(p, 1); if (yk) S.face(yk, -1);
    C3.koichiGear(p, 2);
    await S.summon(p, { dur: 0.15, rise: 4 });
    p.stand.x = p.x + 30;
    await S.say('yukako', '康一君……你的替身，我收下了。', { expr: 'rage' });
    if (yk) { yk.play('cmd'); S.sfx('slime', 0.8); }
    S.fx('wrap', { x: p.x + 30, y: p.y, h: 26, w: 12, n: 4, kind: 'tendril', colour: '#d8d8e0' }, { life: 0.8 });
    await S.wait(0.6);
    S.sfx('slash', 0.9); S.flash(0.1, 0.5);
    S.sfxText('咔嚓', { wx: p.x + 34, wy: p.y - 20, wz: 0 }, { dur: 0.7 });
    const tip = T().prop(S, 'tail_tip', p.x + 34, p.y + 1, { id: 'cp_tip', z: 20 });
    await S.arc(tip, CP.edge[0], CP.edge[1], 26, 0.7, { spin: 8 });
    if (tip) tip.rot = 0;
    S.mark('b05c_tail');
    S.stand && p.stand.act('hurt', { dur: 0.6 });
    await S.say('koichi', '尾巴尖被切掉了……！', { expr: 'shock' });
    await S.say('koichi', '（可是那截尾巴还在崖边。……还能贴字！）');
    if (yk) yk.play('idle');
    choose(S, c);
  }
  function choose(S, c) {
    const d = c.data;
    d.phase = 'choose'; d.sel = 0; d.chooseT = c.t; d.limit = c.data.wrong ? 3 : 2;
    player().hold = true;
    S.hint('断尾上贴哪个字？←→ 选，J 贴', d.limit + 1);
  }
  async function chosen(S, c, ok) {
    const d = c.data, p = player(), yk = S.actor('yukako');
    if (!ok) {
      d.wrong = (d.wrong || 0) + 1;
      await S.narrate('……不对。', { pos: 'top' });
      choose(S, c);
      return;
    }
    S.sfx('pop', 0.9);
    S.sfxText('啪嘤', { wx: CP.edge[0], wy: CP.edge[1] - 6, wz: 0 }, { dur: 0.9 });
    S.mark('b05c_pop');
    await S.wait(0.4);
    S.sfx('rumble', 0.8); S.shake(2, 0.6);
    await S.say('koichi', '（脚下……地在裂开的声音！）', { expr: 'shock' });
    await fall(S, c);
  }
  async function fall(S, c) {
    const d = c.data, yk = S.actor('yukako'), p = player();
    if (!yk) return;
    // 崖边塌下去：只给剪影（压暗 + 往下掉出画面）
    S.sfx('crash', 0.9); S.shake(5, 0.6);
    S.fx('burst', { x: CP.edge[0] - 6, y: CP.edge[1], n: 16, speed: 40, colours: ['#7a6a5a', '#4a3a2a'], gravity: 160, life: 0.9 }, { life: 1 });
    yk.tint = { color: '#0a0610', k: 0.85 };
    yk.atk = null; yk.tele = null;
    S.pose(yk, 'hurt');
    await S.say('yukako', '啊——', { expr: 'wshock' });
    const r = await S.press({ key: 'special', window: 1.0, label: '按 U！' });
    if (r === 'miss') {
      await S.narrate('……不对，还来得及！', { pos: 'top' });
      yk.tint = null; S.unpose(yk);
      return fall(S, c);
    }
    await S.arc(yk, CP.edge[0] - 4, CP.edge[1] + 30, 10, 0.3, { anim: 'hurt' });
    S.sfx('pop', 1); S.sfx('whoosh', 0.8);
    S.sfxText('啪嘤！！', { wx: CP.edge[0], wy: CP.edge[1] - 10, wz: 0 }, { dur: 1.0 });
    yk.tint = null;
    await S.arc(yk, CP.yukako[0] - 20, CP.yukako[1], 40, 0.6, { anim: 'hurt' });
    S.pose(yk, 'down');
    S.sfx('thud', 0.8);
    S.mark('b05c_saved');
    await S.wait(0.6);
    d.done = true;
  }
  function capeTick(S, c) {
    const d = c.data, I = G.input, p = player();
    if (!d.init) { d.init = true; cine(c, () => capeIntro(S, c)); return; }
    if (d.phase !== 'choose') return;
    p.hold = true;
    if (I.hit('left')) { d.sel = (d.sel + 2) % 3; S.sfx('menu_move', 0.4); }
    if (I.hit('right')) { d.sel = (d.sel + 1) % 3; S.sfx('menu_move', 0.4); }
    if (I.hit('attack') || I.hit('ok')) { d.phase = 'act'; p.hold = false; S.hint(null); cine(c, () => chosen(S, c, d.sel === 2)); return; }
    if (c.t - d.chooseT > d.limit) { d.phase = 'act'; S.hint(null); cine(c, () => chosen(S, c, false)); }
  }
  function drawCape(g, c) {
    const d = c.data;
    if (d.phase !== 'choose' || G.world.cine) return;
    const left = Math.max(0, d.limit - (c.t - d.chooseT));
    for (let i = 0; i < 3; i++) {
      const x = 200 + i * 90, y = 120, sel = i === d.sel;
      G.ui.box(g, x, y - (sel ? 6 : 0), x + 70, y + 70 - (sel ? 6 : 0), { fill: sel ? 'rgba(60,80,20,0.96)' : 'rgba(20,24,10,0.9)' });
      txt(g, TRAPS[i], x + 35, y + 26 - (sel ? 6 : 0), TRAP_COL[i], 16, 'center');
    }
    g.fillStyle = '#d8ffb0'; g.fillRect(200, 206, Math.round(250 * left / d.limit), 4);
    txt(g, '←→ 选　J 贴', 320, 216, '#fff4d6', 12, 'center');
  }
  C3.cape = async function (S) {
    S.hint(null);
    return S.fight({
      id: 'b05_cape', arena: [8, 234], lead: 'koichi', swap: false, music: 'tension', after: null, losable: false, playerMinHp: 1,
      energy: { start: 0 }, waves: [],
      kitOverride: { koichi: Object.assign({}, K.koichi_act2) },
      tick: (c) => { if (!c.data.ov) c.data.ov = fightOverlay(c, (g) => drawCape(g, c), 3); capeTick(S, c); },
      testHint: (c) => ({ phase: c.data.phase || null, sel: c.data.sel, wrong: c.data.wrong || 0 }),
      endWhen: (c) => !!c.data.done,
    });
  };

  // =====================================================================================================================
  // 小游戏　东尼欧的晚餐（mg_tonio）：后厨，每轮一场。先洗手（水槽 E，←→ 交替 8 次 / 3 s），趁东尼欧背对着溜过去，看一眼目标（E）
  // =====================================================================================================================
  const KT = { door: 24, sink: 80, stove: 296, patrol: [200, 370], view: 150 };
  const TARGETS = [{ id: 'pot', x: 281, label: '汤锅' }, { id: 'oven', x: 375, label: '烤箱' }, { id: 'board', x: 148, label: '操作台' }, { id: 'fridge', x: 454, label: '冰箱' }];
  C3.TARGETS = TARGETS;
  C3.KT = KT;
  const LOOKS = [
    ['josuke', '汤锅里炖着番茄……就是普通的番茄。'],
    ['josuke', '烤箱里是一盘烤好的……布丁？他做菜还挺讲究。'],
    ['josuke', '操作台上的面条，有什么东西在动……是错觉吧。'],
  ];
  // 巡逻：200–370 来回走，两头停 1.6 s 转身；每走过一次灶台（296）停下来做菜 5 s——背对客人，这时候看不见（溜过去的机会）
  function tonioPatrol(S, c, dt) {
    const d = c.data, t = S.actor('tonio_k');
    if (!t) return;
    if (d.cook > 0) {
      d.cook -= dt; t.play('cmd');
      if (Math.floor(d.cook * 2) !== Math.floor((d.cook + dt) * 2)) S.fx('smoke', { x: KT.stove, y: 110, n: 3, rise: 14, colour: '#f0f0f4', life: 0.8 }, { life: 1 });
      if (d.cook <= 0) t.play('walk');
      return;
    }
    if (d.wait > 0) { d.wait -= dt; t.play('idle'); return; }   // 开场 / 被送回去以后：先在左边尝一会儿酱汁（朝右），给客人洗手的工夫
    if (d.pause > 0) { d.pause -= dt; t.play('idle'); if (d.pause <= 0) { t.facing = -t.facing; d.cooked = false; } return; }
    const to = t.facing > 0 ? KT.patrol[1] : KT.patrol[0];
    const step = 34 * dt;
    if (!d.cooked && Math.abs(t.x - KT.stove) <= step) { t.x = KT.stove; d.cooked = true; d.cook = 5; S.emote(t, '哼～', 4.6, '#ffe9a8'); return; }
    if (Math.abs(to - t.x) <= step) { t.x = to; d.pause = 1.6; t.play('idle'); return; }
    t.x += Math.sign(to - t.x) * step; t.play('walk');
  }
  function seenBy(c) {
    const d = c.data, t = S0().actor('tonio_k'), p = player();
    if (!t || !p) return false;
    const dx = p.x - t.x, view = d.view || KT.view;
    if (d.cook > 0) return false;
    return Math.sign(dx) === t.facing && Math.abs(dx) <= view;
  }
  async function sentBack(S, c, why) {
    const d = c.data, p = player(), t = S.actor('tonio_k');
    d.washed = false; d.seen = 0; d.wash = null; p.hold = false;
    d.catches = (d.catches || 0) + 1;
    if (d.catches >= 2 && !d.relaxed) { d.relaxed = true; d.view = 110; }
    if (t) { S.face(t, p); t.play(why === 'hands' ? 'rage' : 'shock'); }
    if (why === 'hands') {
      S.sfx('sting_shock', 0.8); S.shake(3, 0.3);
      await S.say('tonio', '先洗手！！厨房里不洗手是最不能原谅的！', { expr: 'rage' });
    } else {
      S.sfx('ding', 0.6);
      await S.say('tonio', '这位客人，后厨不对外开放。请回座位。', { expr: 'smile' });
    }
    await S.fadeOut(0.3);
    Object.assign(p, { x: KT.door + 10, y: 158, facing: 1 });
    if (t) { t.play('idle'); t.x = KT.patrol[0]; t.facing = 1; d.pause = 0; d.wait = 3; d.cook = 0; d.cooked = false; }
    G.world.snapCamera();
    await S.fadeIn(0.3);
    S.hint(why === 'hands' ? '先去水槽（门边）按 E 洗手！' : '脸朝的那边（黄色的带子）是他的视线。等他在灶台前做菜再过去', 6);
  }
  function drawTonio(g, c) {
    const d = c.data, S = S0(), t = S.actor('tonio_k'), p = player();
    if (!t || G.world.cine) return;
    if (d.cook > 0) { const u = w2u(t.x, t.y - 44, 0); txt(g, '做菜中（背对着）', Math.round(u.x), Math.round(u.y) - 16, '#ffe9a8', 12, 'center'); }
    else {
    // 视线扇形：脸朝的那一边 150 px，画成地面上的一条淡黄带子
    const view = d.view || KT.view, x0 = t.facing > 0 ? t.x : t.x - view, x1 = t.facing > 0 ? t.x + view : t.x;
    const a = w2u(x0, t.y + 4, 0), b = w2u(x1, t.y + 4, 0);
    g.fillStyle = d.seen > 0 ? 'rgba(255,120,90,0.28)' : 'rgba(255,240,150,0.18)';
    g.fillRect(Math.round(a.x), Math.round(a.y) - 10, Math.round(b.x - a.x), 20);
    }
    // 洗手
    if (d.wash) {
      const left = Math.max(0, 3 - (c.t - d.wash.t0));
      G.ui.box(g, 220, 110, 420, 170, { fill: 'rgba(16,28,40,0.94)' });
      txt(g, '洗手：←→ 交替按', 320, 118, '#bfe8ff', 12, 'center');
      txt(g, d.wash.n + ' / 8', 320, 136, '#ffffff', 16, 'center');
      g.fillStyle = '#bfe8ff'; g.fillRect(236, 160, Math.round(168 * left / 3), 4);
    }
    // 洗过手：手上一个小水滴图标
    txt(g, d.washed ? '手：洗干净了' : '手：还没洗', 14, 300, d.washed ? '#bfe8ff' : '#ffb8a0', 12, 'left');
    txt(g, '目标：' + TARGETS[d.round].label, 14, 316, '#ffe9a8', 12, 'left');
    if (d.seen > 0) { const u = w2u(t.x, t.y - 44, 0); txt(g, d.seen > 0.5 ? '！' : '？', Math.round(u.x), Math.round(u.y), '#ff6a4a', 16, 'center'); }
  }
  function tonioTick(S, c, dt) {
    const d = c.data, p = player(), I = G.input;
    if (!p) return;
    if (!d.init) {
      d.init = true;
      const tk = S.actor('tonio_k'); if (tk) { tk.x = KT.patrol[0]; tk.facing = 1; d.wait = 3; }
      d.ov = fightOverlay(c, (g) => drawTonio(g, c), 1);
      if (!C3.F.kitchenTold) { C3.F.kitchenTold = true; S.hint('先在水槽按 E 洗手。东尼欧在灶台前做菜（背对着）时溜过去，看一眼' + TARGETS[d.round].label + '（E）', 9); }
    }
    tonioPatrol(S, c, dt);
    // 洗手小游戏
    if (d.wash) {
      p.hold = true;
      const dir = I.hit('left') ? 'L' : I.hit('right') ? 'R' : null;
      if (dir && dir !== d.wash.last) { d.wash.last = dir; d.wash.n++; S.sfx('splash', 0.35, 1 + d.wash.n * 0.03); }
      if (d.wash.n >= 8) { d.wash = null; d.washed = true; p.hold = false; S.sfx('sparkle', 0.6); S.hint('手洗干净了！', 2); }
      else if (c.t - d.wash.t0 > 3) { d.wash = null; p.hold = false; S.hint('没洗完：再按一次 E', 3); }
      return;
    }
    // 视线
    if (d.round < 3 || !d.reached) {
      if (seenBy(c)) {
        d.seen += dt;
        if (d.seen >= 1) { d.seen = 0; cine(c, () => sentBack(S, c, 'seen')); return; }
      } else d.seen = Math.max(0, d.seen - dt * 2);
    }
    if (I.hit('ok')) {
      if (Math.abs(p.x - KT.sink) <= 22) { if (!d.washed) { d.wash = { n: 0, last: null, t0: c.t }; S.sfx('water_gush', 0.4); } else S.hint('手已经洗过了', 2); return; }
      const tg = TARGETS[d.round];
      if (Math.abs(p.x - tg.x) <= 24) {
        if (!d.washed) { cine(c, () => sentBack(S, c, 'hands')); return; }
        if (d.round === 3) { d.reached = true; d.done = true; return; }
        cine(c, async () => {
          const ln = LOOKS[d.round];
          await S.say(ln[0], ln[1]);
          S.mark('mg_round' + (d.round + 1));
          d.done = true;
        });
      }
    }
  }
  C3.tonio = async function (S, round) {
    S.hint(null);
    return S.fight({
      id: 'mg_tonio', arena: [12, 470], lead: 'josuke', swap: false, music: 'daily', after: null, losable: false, playerMinHp: 1,
      energy: { start: 0 }, waves: [],
      onRetry: null,
      tick: (c, dt) => { if (c.data.round == null) { c.data.round = round; c.data.seen = 0; c.data.view = KT.view; } tonioTick(S, c, dt); },
      testHint: (c) => ({ round: c.data.round, washed: !!c.data.washed, catches: c.data.catches || 0, wash: c.data.wash ? c.data.wash.n : null }),
      endWhen: (c) => !!c.data.done && !G.world.cine,
    });
  };

  // 本章 src/data/ 里的招式、角色和敌人要用的机关和常量。
  C3.shared = { trapFire, clamp };

  Object.assign(P, {
    drawLD,
  });
  for (const link of P.links) link();
})();
