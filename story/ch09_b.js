// ch09.js 按顺序拆成 4 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch09 || (window.JOJO_PARTS.ch09 = { links: [] });
  const {
    G, M, T, W, J, px, F, X, STORY, lines, pick, sayBy, snd, amb, calmStands, follow, assistScale,
    failLine, NB, LT, footY, place, party, explore, iggySay, memory, memoryHUD, memoryWatch, SPL,
    setupNile,
  } = P;

  // 打水漂：三投，每投一段 rhythm（7 拍、间隔从 0.5 s 缩到 0.25 s）；按中几拍就跳几下
  async function skipStones(S, p) {
    if (p.cid === 'iggy') { S.sfx('dog_bark'); await S.say(null, '（伊奇叼起一块扁石头跑掉了。）'); return; }
    const intro = { jotaro: '……', joseph: '打水漂？年轻的时候我能打十下！', avdol: '……这是孩子的游戏。好吧，就一次。', polnareff: '我在塞纳河边可是冠军！' };
    await S.say(p.cid, intro[p.cid] || '……');
    const line = NB('skip_line').slice();
    const peb = T.prop(S, 'pebble', p.x + p.facing * 8, p.y - 16, { id: 'c9_pebble', z: 16 });
    const dots = M.pixel('c9_splash', P => drawSplash(P));
    let best = F().ch9Skip || 0;
    for (let r = 0; r < 3; r++) {
      const q = await S.rhythm({ label: '石子跳起来的一瞬间按 J', notes: [.5, .95, 1.35, 1.7, 2.02, 2.3, 2.55], window: .14, pass: 0 });
      const hits = q && q.hits != null ? q.hits : 0;
      await skipThrow(S, peb, hits, line);
      await S.say(null, hits + ' 下！');
      best = Math.max(best, hits);
    }
    F().ch9Skip = best;
    if (peb) peb.remove = true;
    if (dots) { dots.hidden = true; W.stage.props = W.stage.props.filter(x => x !== dots); }
    if (best >= 5) await X.give(S, 'ch9_flat_stone', { x: p.x, y: p.y - 20 });
    // 队长的评价：承太郎只在 7 下时说；波鲁纳雷夫另有冠军 / 河水两句
    if (p.cid === 'jotaro') { if (best === 7) await S.say('jotaro', '……七下。'); }
    else await S.say(p.cid, best + ' 下。');
    if (p.cid === 'polnareff') await S.say('polnareff', best >= 5 ? '看到了吧？冠军！' : '……今天的河水不对劲。');
  }
  function drawSplash(P) {
    const t = G.clk.world, cx = G.cam.x || 0, cy = G.cam.y || 0;
    for (const s of SPL) {
      const u = (t - s.t0) / .3;
      if (u < 0 || u > 1) continue;
      const r = Math.round(2 + u * 7), a = 1 - u;
      const x = Math.round(s.x - cx), y = Math.round(s.y - cy);
      px.ellipse(P, x - r, y - 1, x + r, y + 1, null, '#e8f8ff', 1, a);
    }
    if (SPL.length > 40) SPL.splice(0, SPL.length - 40);
  }
  async function skipThrow(S, peb, hits, line) {
    const p = S.player;
    const st = [p.x + p.facing * 10, p.y - 16];
    const first = line[0];
    if (peb) {
      peb.alpha = 1; peb.scale = 1; peb.rot = 0;
      await S.animate(.22, k => {
        peb.x = G.lerp(st[0], first[0], k); peb.y = G.lerp(st[1], first[1], k);
        peb.z = 10 * Math.sin(Math.PI * k);
      });
    }
    const n = Math.min(hits, line.length);
    for (let i = 0; i < n; i++) {
      const a = line[Math.min(i, line.length - 1)], b = line[Math.min(i + 1, line.length - 1)];
      if (peb) {
        await S.animate(.16, k => {
          peb.x = G.lerp(a[0], b[0], k); peb.y = G.lerp(a[1], b[1], k);
          peb.z = 8 * Math.sin(Math.PI * k);
        });
      } else await S.wait(.16);
      SPL.push({ x: b[0], y: b[1], t0: G.clk.world });
      snd('splash', 'water_splash', { vol: .2 });
    }
    // 没跳满的那一拍：石子沉下去（小水花 + 不再前进）
    const sink = line[Math.min(n, line.length - 1)];
    SPL.push({ x: sink[0], y: sink[1], t0: G.clk.world });
    snd('splash', 'water_splash', { vol: .15 });
    if (peb) {
      await S.animate(.25, k => { peb.x = sink[0]; peb.y = sink[1] + 4 * k; peb.z = 0; peb.alpha = 1 - k; });
      peb.alpha = 0;
    }
  }
  async function nileIntro(S) {
    calmStands(); party(S);
    await M.scene(S, 'nile_ch9', setupNile, NB('arrive')[0] + 20, 'jotaro');
    amb(S, 'river_loop', 'sea_loop', .16);
    S.location('nile_town');
    await S.wait(.5);
    await lines(S, [['joseph', '去卢克索的火车，下午才有。先在这里歇一会儿。'],
      ['polnareff', '那边有个露天的理发摊！承太郎，你的鬓角也该修修了。'], ['jotaro', '……不用。']]);
    T.memberTalk({
      joseph: async s => s.say('joseph', pick('c9niJo', ['到了卢克索，再坐车去开罗。', '理发？我的头发还用不着。'])),
      avdol: async s => s.say('avdol', pick('c9niAv', ['……这条河，看着我长大。', '刀沉下去就好。'])),
      polnareff: async s => s.say('polnareff', pick('c9niPo', ['承太郎！修鬓角！', '我在塞纳河边，打水漂可是冠军！'])),
      iggy: async s => {
        const t = pick('c9niIg', ['（伊奇在河边追一只水鸟。）', '……汪。']);
        if (t === '……汪。') await iggySay(s, t); else await s.say(null, t);
      },
      jotaro: async s => s.say('jotaro', pick('c9niJt', ['……不修。', '……'])),
    });
    follow();
  }
  async function nileExplore(S) {
    const chair = NB('barber_chair');
    await explore(S, 'ch9Barber', '河岸：E 调查、搭话；在河边可以打水漂。', 10,
      { x: chair[0], y: footY('nile_ch9', chair[1] + 4), h: 48, label: '理发摊', delay: 60, every: 25, text: '波鲁纳雷夫一直在劝承太郎去修鬓角。' });
  }

  // ================================================================ 9-07 / 9-08 理发摊与卡恩（b18b_anubis）
  async function barber(S) {
    calmStands();
    const chair = NB('barber_chair'), bar = NB('barber'), mir = NB('mirror'), tea = NB('tea');
    // 承太郎坐上理发椅（sit，朝右）；卡恩站在他身后，朝左；其余人在 @tea 一带
    const jt = place(S, 'jotaro', chair[0], footY('nile_ch9', chair[1]), 1);
    if (jt) S.pose(jt, 'sit', { freeze: 0 });
    const kh = S.actor('c9_khan');
    if (kh) { kh.x = bar[0]; kh.y = footY('nile_ch9', bar[1]); kh.facing = -1; kh.visible = true; kh.follow = null; }
    for (const [cid, dx] of [['joseph', -40], ['avdol', -14], ['polnareff', 12], ['iggy', 34]]) {
      const a = S.actor(cid);
      if (!a || a === jt) continue;
      a.x = tea[0] + dx; a.y = footY('nile_ch9', tea[1]); a.facing = -1; a.visible = true; a.follow = null; a.hold = false;
    }
    S.camera(chair[0] - 60);
    await S.say('khan', '客人的鬓角，我帮您修得整整齐齐。', { name: '理发师', actor: kh });
    // 卡恩举起剃刀：弯刀的刀柄从袖子里露出来；镜子里一道紫光闪过
    S.fx('glint', { x: mir[0], y: mir[1], size: 7 });
    snd('mirror_flash', 'glint', { vol: .6 });
    await S.wait(.5);
    await S.say('jotaro', F().ch9Mirror ? '……果然。' : '……你的剃刀。');
    S.sfx('menacing', .5);
    if (kh) kh.tint = { color: '#b568f2', k: .35 };
    await S.say('khan', '……上一场的招式，我都记得！', { name: '理发师', actor: kh });
    S.nameCard('khan');
    await S.wait(.3);
    S.camera(null);     // 镜头交还给队长（接下来的战斗要跟着玩家）
    S.mark('b18b_anubis');
  }
  async function fightKhan(S, o = STORY) {
    const chair = NB('barber_chair'), bar = NB('barber'), tea = NB('tea');
    // 同伴在 @tea 一带当观众（bench stay），朝左
    const benchAt = {};
    for (const [cid, dx] of [['joseph', -40], ['avdol', -14], ['polnareff', 12], ['iggy', 34]]) benchAt[cid] = [tea[0] + dx, footY('nile_ch9', tea[1])];
    const spec = J.base('b18b_anubis', 'jotaro', [0, 640], {
      vs: 'anubis', music: 'battle_egypt', par: 100, dmgScale: .75, bench: { mode: 'stay', at: benchAt },
      // 复用 9-06 站在理发摊上的卡恩（actor 复用：重试时身份不变，也不会同时站着两个卡恩）
      // 同 9-04：记招把多段招砍成 1 段，1200 血实测打不完；300 血 + 卡恩越砍越快的节奏，2 次重试内可过
      waves: [[{ actor: 'c9_khan', cid: 'khan', boss: true, hp: 320, poiseMax: 70, x: bar[0] + 40, y: footY('nile_ch9', bar[1]) }]],
      onWave(S2, i, es, a, c) {
        const e = es[0];
        // 9-07 让承太郎「坐」在理发椅上（S.pose 会把 hold 置真，战斗中会冻住玩家），开打前必须放开
        for (const m of G.party.members) { m.hold = false; m.frozen = null; }
        S2.unpose(c.player);
        // 9-07 第 6 拍：承太郎从椅子上闪开，理发椅被劈成两半（背景 pick 层 chair_cut 1 → 2，木屑）
        S2.state('chair_cut', 1);
        S2.sfx('slash1', .8);
        S2.fx('slash_arc', { x: chair[0], y: footY('nile_ch9', chair[1]) - 22, size: 26 });
        S2.fx('dust', { x: chair[0], y: footY('nile_ch9', chair[1]) - 2, n: 12, colour: '#d8b888' });
        c.data.memory = memory;
        Object.assign(c.data, { flashI: -1, flashUntil: 0 });
        assistScale(c);
        failLine(c, '……这把刀……还在学……');
        const base = e.speed; let hits = 0;
        G.combatStatus?.speedBase(c,e,base);
        e.mem.counterAt = 0;
        c.player.x = chair[0] - 40; c.player.y = footY('nile_ch9', chair[1]); c.player.facing = 1;
        // 越打越快：每被打中一次速度 +5%（放水时上限 +25%，否则 +50%）
        c.on('hit', h => {
          if (h.t !== e || !(h.dmg > 0)) return;
          const cap = c.assist ? .25 : .5;
          const pct = Math.min(cap, (hits += 1) * .05);
          e.speed = base * (1 + pct);
        });
        memoryWatch(S2, c, e);
        memoryHUD(S2, c, () => ['刀记住的招',
          '卡恩每挨一下快 5%（已 +' + Math.round((e.speed / base - 1) * 100) + '%）：速战速决']);
        S2.hint('白光能挡，紫光只能闪（K）。', 6);
      },
      tick(c) { if (c.data.trim) c.data.trim(); },
      after: async (s, es) => {
        if (o.trial) return;    // 试炼不演「再会」标题与旗标
        s.insertUI(null);
        if (es[0] && !es[0].dead && !es[0].remove) s.pose(es[0], 'down');
        await s.title('saiki');
        F().ch9Anubis = 2;
      },
      testHint: c => ({ memory: (c.data.memory || []).slice(), speed: c.boss ? Math.round((c.boss.speed || 0) * 100) / 100 : 0, bossHp: c.boss && c.boss.hp }),
    });
    await S.fight(o.wrap(spec));
  }

  // ================================================================ 9-09 / 9-10 被附身的波鲁纳雷夫（b18c_anubis）
  async function possessed(S) {
    calmStands();
    const bar = NB('barber');
    const kh = S.actor('c9_khan');
    if (kh) { kh.tint = null; S.pose(kh, 'down'); }
    const tgt = S.actor('polnareff');
    if (!tgt) return;
    tgt.facing = 1; tgt.visible = true; S.unpose(tgt);
    // 弯刀从他手里飞出，在空中转了几圈，插在波鲁纳雷夫脚边（起点 y 用理发摊锚点，不写死像素）
    const sw = T.prop(S, 'anubis_sword', bar[0], footY('nile_ch9', bar[1] - 10), { id: 'c9_sword_fall', z: 26 });
    if (sw) {
      await S.animate(.5, k => { sw.x = G.lerp(bar[0], tgt.x + 10, k); sw.z = 26 * (1 - k) + 40 * Math.sin(Math.PI * k); sw.rot = Math.PI * 4 * k; });
      sw.z = 0; sw.rot = Math.PI * .5;
      snd('stab', .7);
    }
    await S.say('polnareff', '……这把刀，我来收拾。这次我要把它——');
    await S.say('jotaro', '别碰！');
    S.sfx('sting_shock', .6); S.shake(2, .3);
    // 换成 polnareff_possessed（银色战车也召出来，手里多了一把刀）
    tgt.visible = false;
    const pol = S.spawn('polnareff_possessed', tgt.x, tgt.y, { id: 'c9_pol_possessed', team: 'npc', name: '波鲁纳雷夫？', stand: 'chariot' });
    pol.facing = -1; pol.standReact = false; pol.talk = null;
    if (pol.stand) pol.stand.summon({ instant: true });
    S.menacing({ x: pol.x, y: pol.y - 30, dur: 1.2 });
    await S.wait(.4);
    await S.say('jotaro', '……已经晚了。');
    await S.say('polnareff_possessed', '承太郎……我要砍的，是你。', { name: '波鲁纳雷夫？', actor: pol });
    // 卡恩倒地这一幕演完就撤掉（他留在场上会跟着后面的自由走动一起出现）
    if (kh) kh.remove = true;
    S.mark('b18c_anubis');
  }
  // 夹刀：精准格挡紫色突刺（引擎 AN_THRUST_P.onParried 的同一套演出：扣 25 血 → 连按 J → shatter → c.end）。
  //   招式表保持字符串 id：测试器和引擎都按 id 读（e.tele.move / moveCd 的键），塞对象进去就读不到了。
  //   放水的“对拼更容易”交给引擎自己的 clashFails 放宽（失败一次 push ×1.3）。
  async function fightPossessed(S, o = STORY) {
    const ar = NB('arrive');
    const spec = J.base('b18c_anubis', 'jotaro', [0, 640], {
      vs: 'anubis', music: 'battle_egypt', par: 100, dmgScale: .7,
      // 用 9-09 已经摆在场上的那个“被附身的波鲁纳雷夫”（actor 复用：重试时身份不变，也不会同时出现两个）
      waves: [[{ actor: 'c9_pol_possessed', cid: 'polnareff_possessed', boss: true, hp: 1400, minHp: 280, poiseMax: 80,
        x: ar[0] + 390, y: footY('nile_ch9', ar[1] - 4) }]],
      onWave(S2, i, es, a, c) {
        const e = es[0];
        // 9-09 的剧情里有 S.pose 把承太郎的 hold 置成真（战斗中会冻住玩家）：真实路线开打时玩家一动不动，
        //   90 s 内谁也打不到谁（2026-10-20 用 autowin 直达 b18c 抓到 hold:true）。开打前必须放开，写法同 fightKhan。
        for (const m of G.party.members) { m.hold = false; m.frozen = null; }
        S2.unpose(c.player);
        c.data.memory = memory;
        Object.assign(c.data, { flashI: -1, flashUntil: 0, bladeBusy: false });
        assistScale(c);
        e.mem.counterAt = 0;
        // 他是同伴，打不倒（minHp 280 = 20%）；夹刀才是结局
        c.player.x = ar[0] + 70; c.player.y = footY('nile_ch9', ar[1]); c.player.facing = 1;
        memoryWatch(S2, c, e);
        memoryHUD(S2, c, () => ['刀记住的招', '他是同伴，打不倒：等紫色突刺', '刺到的那一刻按 L 用身体夹住刀，再连按 J']);
        S2.hint('紫色突刺只能精准格挡（L）：夹住刀再连按 J。', 8);
      },
      tick(c) { if (c.data.trim) c.data.trim(); },
      after: async (s, es) => {
        if (o.trial) return;    // 试炼不演倒地 / 插刀回收，胜负由战斗直接结算
        s.insertUI(null);
        // 刀在夹刀演出里被 shatter 打碎了，地上那截插着的模型也撤掉（T.prop 生成的是 actor，用 S.remove 收）
        s.remove('c9_sword_fall');
        if (es[0] && !es[0].dead && !es[0].remove) s.pose(es[0], 'down');
        await s.title('saiki');
        F().ch9Anubis = 3;
      },
      testHint: c => ({ memory: (c.data.memory || []).slice(), bladeBusy: !!c.data.bladeBusy, bossHp: c.boss && c.boss.hp }),
    });
    await S.fight(o.wrap(spec));
  }

  // ================================================================ 9-11 碎片、小孩和伊奇
  async function kidTrip(S) {
    calmStands();
    const ar = NB('arrive'), river = NB('river');
    const possessed = S.actor('c9_pol_possessed');
    const po = S.actor('polnareff');
    if (possessed) possessed.remove = true;
    if (po) {
      po.visible = true; po.x = possessed ? possessed.x : ar[0] + 300; po.y = footY('nile_ch9', 162); po.facing = 1;
      po.tint = null; S.pose(po, 'kneel', { freeze: 0 });
      await S.say('polnareff', '……我……刚才……');
      S.unpose(po);
      await S.say('jotaro', '……没事了。');
    } else await lines(S, [['polnareff', '……我……刚才……'], ['jotaro', '……没事了。']]);
    // 承太郎转身背对河岸
    const jt = S.actor('jotaro');
    if (jt) { jt.facing = -1; jt.follow = null; }
    // 刀的碎片里最大的一片落在一个小孩脚边；小孩捡起来，眼睛发紫光，从承太郎背后一步步走近
    const kidX = (jt ? jt.x : ar[0] + 40) + 60;
    const kid = S.spawn('npc_kid', kidX, footY('nile_ch9', 164), { id: 'c9_kid', team: 'npc' });
    kid.facing = -1; kid.standReact = false; kid.talk = null;
    const shard = T.prop(S, 'anubis_sword', kidX - 8, footY('nile_ch9', 164) - 4, { id: 'c9_shard', z: 2, scale: .5 });
    await S.wait(.4);
    S.sfx('heartbeat', .4);
    if (shard) { shard.x = kid.x - 6; shard.y = kid.y - 10; shard.z = 10; }
    kid.tint = { color: '#b568f2', k: .4 };
    if (jt) {
      const step = (jt.x - kid.x) / 4;
      for (let i = 0; i < 4; i++) await S.walk(kid, kid.x + step, kid.y, { speed: 26 });
    }
    // 伊奇从左边追着一只水鸟冲过来，从小孩脚边穿过：140 px/s
    const ig = S.actor('iggy');
    if (ig) {
      S.sfx('dog_bark');
      ig.visible = true; ig.follow = null;
      const y = footY('nile_ch9', 166);
      ig.x = Math.max(8, kid.x - 200); ig.y = y;
      S.walk(ig, kid.x, y, { speed: 140, anim: 'run' }).catch(G.cancelIgnore);
      await S.wait(.45);
    }
    // 小孩被绊倒：down；碎片飞出去，弧线落进河里
    S.pose(kid, 'down'); kid.tint = null;
    if (shard) {
      const x0 = shard.x, y0 = shard.y;
      S.animate(.5, k => {
        shard.x = G.lerp(x0, river[0], k); shard.y = G.lerp(y0, river[1], k);
        shard.z = 16 * Math.sin(Math.PI * k); shard.rot = k * 5;
      }).catch(G.cancelIgnore);
    }
    await S.wait(.5);
    S.sfx('splash', .5);
    if (shard) shard.remove = true;
    await S.wait(.3);
    S.unpose(kid);
    S.sfx('kid_cry', .4);
    S.walk(kid, kid.x + 80, kid.y, { speed: 90, anim: 'run' }).catch(G.cancelIgnore);
    await S.wait(.5);
    kid.remove = true;
    await S.say('jotaro', '……？');
    // 伊奇叼着水鸟的一根羽毛，若无其事地走开了
    if (ig) S.walk(ig, ig.x - 120, ig.y + 4, { speed: 45 }).catch(G.cancelIgnore);
    await S.say(null, '（伊奇叼着水鸟的一根羽毛，若无其事地走开了。）');
    await lines(S, [['polnareff', '……我又一个人行动了，对吧。'], ['joseph', '对。'], ['avdol', '对。'], ['polnareff', '…………']]);
    for (const a of G.party.members) a.tint = null;
  }

  // ================================================================ 9-12 卢克索（luxor_ch9，luxor_town 960 宽）
  const MARIAH_LINES = ['试试这只插座？很特别哦。', '碰一下就知道了……嘻嘻。'];
  const OWNER_LINES = ['咖啡要加几块糖？', '水烟？一口一个故事。'];
  const WASHER_LINES = ['小孩子……咳，今天天气真好。', '我最喜欢……小孩子了。'];
  function setupLuxor(st) {
    st.state = Object.assign({}, st.state);
    const [mx, my] = LT('mariah'), [wx, wy] = LT('washer'), [ox, oy] = LT('cafe_owner');
    st.npcs = [
      T.npc('mariah', 'c9_mariah', mx, footY('luxor_ch9', my), { facing: -1, label: '卖插座的女人', name: '卖插座的女人', talk: async S => {
        const a = S.actor('c9_mariah');
        if (S.player.cid === 'iggy') { S.sfx('dog_bark'); await S.say('mariah', '好可爱的小狗～……别咬我的裙子。', { name: '卖插座的女人', actor: a }); return; }
        await S.say('mariah', pick('c9mariah', MARIAH_LINES), { name: '卖插座的女人', actor: a });
      } }),
      T.npc('alessi', 'c9_washer', wx, footY('luxor_ch9', wy), { facing: -1, label: '擦窗工人', name: '擦窗工人', talk: async S => {
        await S.say('alessi', pick('c9washer', WASHER_LINES), { name: '擦窗工人', actor: S.actor('c9_washer') });
      } }),
      T.npc('npc_townsfolk', 'c9_owner', ox, footY('luxor_ch9', oy), { facing: -1, label: '咖啡馆老板', name: '咖啡馆老板', talk: async S => {
        const a = S.actor('c9_owner');
        if (S.player.cid === 'iggy') { S.sfx('dog_bark'); await S.say('npc_townsfolk', '你要方糖？……就一块。', { name: '咖啡馆老板', actor: a }); return; }
        await S.say('npc_townsfolk', pick('c9owner', OWNER_LINES), { name: '咖啡馆老板', actor: a });
      } }),
    ];
    const H = (id, k, label, tags, use, look, o = {}) => { const v = LT(k); return J.hot(id, v[0], footY('luxor_ch9', v[1]), label, tags, use, look, Object.assign({ ly: v[1] - 26, r: 24 }, o)); };
    // 墙上的插座 = 出口：任何队长先看一眼，乔瑟夫自动走过来
    //   标签写「墙上插座」：第9章自动测试在 luxor_ch9 用这个字符串找出口（'墙上插座' / '插座'），
    //   写成「墙上的插座」会让它找不到热点、卡在自由走动里直到超时。
    const sock = LT('socket_stand'), sockY = LT('socket')[1];
    st.hotspots = [
      J.hot('c9_socket', sock[0], footY('luxor_ch9', sock[1]), '墙上插座', ['detail'],
        async S => {
          const p = S.player;
          await S.say(p.cid, '位置很低、很新的插座。');
          const jo = S.actor('joseph');
          if (jo && jo !== p) { jo.follow = null; await S.walk(jo, sock[0] - 14, footY('luxor_ch9', sock[1]), { speed: 120 }); }
          await S.say('joseph', '哦？这里有插座！我的剃须刀正好没电了——');
          F().ch9Socket = true;
        },
        async (S, h, p) => { if (p.cid === 'jotaro') await S.say('jotaro', '……这面墙是旧的，插座是新的。'); },
        { ly: sockY - 8, r: 26 }),
      H('c9_cafe', 'cafe', '咖啡馆', [], async (S, h, p) => sayBy(S, p, { joseph: '土耳其咖啡！……伊奇，这个你不能喝。', _: '露天咖啡馆，几个老人抽着水烟。' })),
      // 方糖（纪念品）：伊奇的鼻子才找得到
      X.hot('ch9_sugar', LT('sugar')[0], footY('luxor_ch9', LT('sugar')[1]), { look: ['scent'],
        found: S => S.say(null, '（伊奇从桌底下叼出一块方糖。）') }),
      H('c9_scaffold', 'scaffold', '脚手架', ['detail'],
        async S => S.say(null, '脚手架上挂着水桶和抹布。'),
        async (S, h, p) => { if (p.cid === 'jotaro') { F().ch9Shadow = true; await S.say('jotaro', '擦窗的家伙……影子比他本人长得多。'); } },
        { ly: LT('scaffold')[1] - 10, y: footY('luxor_ch9', LT('washer')[1]) }),
      H('c9_alley', 'alley', '小巷', ['hole'],
        async S => S.say(null, '窄巷里晾着衣服。'),
        async (S, h, p) => { if (p.cid === 'iggy') { S.sfx('dog_bark'); await S.say(null, '（伊奇钻进巷子，又钻了出来，嘴里叼着一块饼。）'); } }),
      H('c9_station', 'station_road', '去车站的路', [], async S => S.say(null, '去火车站的路。……还不能走，乔瑟夫在找什么东西。')),
    ];
    st.onLook = async (S, p) => { if (p.cid === 'iggy') await iggySay(S, '（伊奇对着脚手架低吼。）'); else await S.say(p.cid, '……街上很热闹。'); };
  }
  async function luxorIntro(S) {
    calmStands(); party(S);
    await M.scene(S, 'luxor_ch9', setupLuxor, LT('arrive')[0] + 20, 'jotaro');
    amb(S, 'bazaar_loop', 'crowd_loop', .14);
    S.location('luxor');
    await S.wait(.5);
    await lines(S, [['joseph', '卢克索！离开罗只剩一段路了。'], ['avdol', '九荣神……已经倒下四个了。']]);
    T.memberTalk({
      joseph: async s => s.say('joseph', pick('c9lxJo', ['我的剃须刀没电了……这一路上胡子长得好快。', '开罗就在前面！'])),
      avdol: async s => s.say('avdol', pick('c9lxAv', ['卢克索有很多神殿。……可惜没时间看。', '小心，人多的地方最容易下手。'])),
      polnareff: async s => s.say('polnareff', pick('c9lxPo', ['那个擦窗的大叔，一直在看我们。', '别再让我一个人行动了……我是说真的！'])),
      iggy: async s => {
        const t = pick('c9lxIg', ['（伊奇在咖啡馆的桌子底下打瞌睡。）', '……汪。']);
        if (t === '……汪。') await iggySay(s, t); else await s.say(null, t);
      },
      jotaro: async s => s.say('jotaro', pick('c9lxJt', ['……', '……那个女人在笑什么。'])),
    });
    follow();
  }
  async function luxorExplore(S) {
    const sock = LT('socket_stand');
    await explore(S, 'ch9Socket', '卢克索：E 调查、搭话。', 8,
      { x: sock[0], y: footY('luxor_ch9', sock[1] + 2), h: 50, label: '插座？', delay: 60, every: 25, text: '墙上有个奇怪的插座。' });
  }
  // 出过场以后把用掉的人物 / 出口从地图定义里摘掉（再进图不会重新长出来）
  function luxorPrune(S, ids) {
    const st = G.STAGES.luxor_ch9;
    if (ids.npcs && ids.npcs.length) st.npcs = (st.npcs || []).filter(n => ids.npcs.indexOf(n.id) < 0);
    if (ids.hotspots && ids.hotspots.length) st.hotspots = (st.hotspots || []).filter(h => ids.hotspots.indexOf(h.id) < 0);
  }

  Object.assign(P, {
    skipStones, nileIntro, nileExplore, barber, fightKhan, possessed, fightPossessed, kidTrip,
    luxorIntro, luxorExplore, luxorPrune,
  });
})();
