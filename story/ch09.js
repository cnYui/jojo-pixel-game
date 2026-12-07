// ch09.js 按顺序拆成 4 份，这是第 4 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch09 || (window.JOJO_PARTS.ch09 = { links: [] });
  const {
    G, M, T, W, I, J, px, F, X, STORY, crew, lines, snd, calmStands, follow, assistScale, failLine,
    TP, NB, LT, LH, footY, pixelOnce, place, party, kidSafeSpeed, templeIntro, templeExplore, memory,
    polWanders, fightChaka, throwNile, setupNile, nileIntro, nileExplore, barber, fightKhan,
    possessed, fightPossessed, kidTrip, luxorIntro, luxorExplore, luxorPrune, socketScare, fightBast,
    shadowScare, hides,
  } = P;

  // 9-17 段 1：小孩波鲁纳雷夫的躲猫猫（b20a_seth）
  async function fightKidPol(S) {
    const HS = hides();
    // 进民宅：这一段在家里打
    await M.scene(S, 'house_ch9', null, LH('arrive')[0], 'jotaro');
    const kid = S.setPlayer('polnareff_kid', { hp: 100, speed: 70, x: LH('hide_aquarium')[0] + 60, y: footY('house_ch9', 160), kit: 'polnareff_kid' });
    kid.facing = 1;
    try {
      await M.objectFight(S, {
        id: 'b20a_seth', swap: false, bench: 'hide', arena: [0, 640], coverage: false, music: 'tension', par: 90, dmgScale: 1,
        testHint: c => ({ hides: HS.map(h => [h.key, h.x]), hidden: c.data.hidden || null, ambush: c.data.ambush,
          age: Math.round((c.data.age || 0) * 10) / 10, search: c.data.search, backTurned: !!c.data.backTurned }),
        tick(c, dt) { sethTick(S, c, dt, HS); },
        after: async (s, es) => { s.insertUI(null); if (es[0]) es[0].remove = true; F().ch9Ambush = 2; },
      }, c => {
        const p = c.player;
        Object.assign(c.data, {
          hidden: null, ambush: 0, age: 9, i: 0, search: 0, backTurned: false,
          phase: 'walk', until: 0, warnUntil: 0, searchBox: null, aqTip: false, speeds: 70,
        });
        for (const h of HS) S.state('axe_' + h.key, 0);   // 重来时家具复原
        failLine(c, '呜……');
        p.x = LH('hide_aquarium')[0] + 60; p.y = footY('house_ch9', 160); p.alpha = 1; p.speed = 70;
        // 阿莱西：这一段只按顺序搜藏身点（brain 停掉，走位 / 举斧 / 砍都在 tick 里）
        const e = c.spawn({ cid: 'alessi', boss: true, hp: 1300, minHp: 1000, armor: true, brain: () => true,
          x: LH('hide_cupboard')[0] + 40, y: footY('house_ch9', 160) });
        e.facing = -1;
        pixelOnce('c9_house', P => drawHouse(P, c, HS));
        M.ui(S, g => M.hud(g, ['年龄 ' + Math.ceil(c.data.age) + ' 岁　伏击 ' + c.data.ambush + '/2',
          c.data.hidden ? '躲好了：等他背对你走近，按 I 偷袭！' : 'E 躲进藏身处（鱼缸最好），避开他的斧头'], 44));
        S.hint('E 躲进藏身处（鱼缸最好）；他砍过来之前先躲好。', 8);
      });
    } finally {
      const adult = G.party.get('jotaro');
      for (const a of G.world.stage.actors) if (a.cid === 'polnareff_kid' || a.cid === 'jotaro_kid') a.remove = true;
      for (const a of G.world.stage.actors) if (a.cid === 'alessi' && a.team === 'enemy') a.remove = true;
      if (adult) { W.player = adult; adult.team = 'player'; adult.follow = null; adult.visible = false; adult.hold = false; }
    }
  }
  function drawHouse(P, c, HS) {
    const d = c.data, e = c.boss, cx = G.cam.x || 0, cy = G.cam.y || 0;
    // 影子：从天花板吊灯 @lamp 的方向往外拉长（40–90 px，随他离灯的距离变）
    if (e && !e.remove) {
      const lamp = LH('lamp');
      const len = G.clamp(40 + Math.abs(e.x - lamp[0]) * .45, 40, 90);
      const dir = e.x >= lamp[0] ? 1 : -1;
      const x = Math.round(e.x - cx), y = Math.round(e.y - cy);
      if (!G.drawSethShadow?.(P, x, y, dir, c.t, c.data.phase === 'warn' ? 'cast' : 'idle')) px.poly(P, [[x - 5, y], [x + 5, y], [x + dir * (len + 6), y + 4], [x + dir * len, y - 1]], '#120e1c', .55);
    }
    // 举斧预警：家具框闪红
    if (d.searchBox && c.t < d.warnUntil) {
      const box = d.searchBox, x0 = box[0] - cx, x1 = box[2] - cx, y0 = box[1] - cy, y1 = box[3] - cy;
      const col = Math.floor(c.t * 15) % 2 ? '#ff5040' : '#a81c18';
      px.line(P, x0, y0, x1, y0, col, .9); px.line(P, x1, y0, x1, y1, col, .9);
      px.line(P, x0, y1, x1, y1, col, .9); px.line(P, x0, y0, x0, y1, col, .9);
    }
    // 躲着时家具框里露出两三个像素的帽子尖（波鲁纳雷夫小孩的发色）
    if (d.hidden) {
      const h = HS.find(z => z.key === d.hidden);
      if (h) {
        const box = LH('hide_' + h.key + '_box');
        const x = Math.round((box[0] + box[2]) / 2 - cx), y = Math.round(box[3] - 2 - cy);
        px.rect(P, x - 1, y - 2, 3, 2, '#e8e8f2');
        px.rect(P, x - 1, y, 3, 1, '#c8c8dc');
      }
    }
  }
  function sethTick(S, c, dt, HS) {
    const d = c.data, p = c.player, e = c.boss;
    if (!e || e.remove) return;
    const walkSpd = 38;
    // ---- 躲藏：26 px 内按 E 进去 / 再按 E 出来
    if (I.okHit()) {
      I.consumeOk();
      if (d.hidden) d.hidden = null;
      else {
        const near = HS.find(h => Math.abs(h.x - p.x) < 26);
        if (near) {
          d.hidden = near.key;
          p.x = near.x; p.y = footY('house_ch9', 160);
          if (near.key === 'aquarium' && !d.aqTip) { d.aqTip = true; S.hint('他背对鱼缸走近时，按 I 偷袭！', 6); }
        }
      }
    }
    p.alpha = d.hidden ? .25 : 1;
    p.speed = d.hidden ? 0 : d.speeds;
    // ---- 年龄：站进影子里每秒 −5 岁（放水 −3），到 4 岁失败
    //   只在“站着不动”时才变老：跑动 / 出招 / 闪避 / 挨打中的那一下不算（真人也是站定了才被影子吃到）。
    //   照原来“只要在影子里就掉”的写法，去鱼缸的路上路过阿莱西脚边 1 s 就直接变成婴儿，
    //   躲猫猫根本来不及躲（2026-10-20 路线实测）。
    const lamp = LH('lamp');
    const len = G.clamp(40 + Math.abs(e.x - lamp[0]) * .45, 40, 90);
    const dir = e.x >= lamp[0] ? 1 : -1;
    const inShadow = !d.hidden && (p.x - e.x) * dir > 0 && Math.abs(p.x - e.x) <= len && Math.abs(p.y - e.y) <= 12;
    const busy = !!p.atk || p.state === 'walk' || p.state === 'dodge' || p.state === 'hurt' || p.state === 'special';
    d.stillT = inShadow && !busy ? (d.stillT || 0) + dt : 0;
    if (d.stillT > .35) d.age = Math.max(0, d.age - dt * (c.assist ? 3 : 5));
    if (d.age <= 4) { c.fail('变成小婴儿了……'); return; }
    // ---- 阿莱西按顺序一处处搜：走到藏身点前 38 px/s → 举斧预警 45f（放水 70f）→ 砍 → 3.5 s 后下一处
    d.search = d.i || 0;
    const H = HS[d.search];
    d.searchBox = LH('hide_' + H.key + '_box');
    if (d.phase === 'walk') {
      const dx = H.x - e.x;
      if (Math.abs(dx) > 8) { W.move(e, G.clamp(dx, -walkSpd * dt, walkSpd * dt), 0); e.facing = dx > 0 ? 1 : -1; e.play('walk'); }
      else {
        e.facing = dx >= 0 ? 1 : -1;
        d.phase = 'warn';
        d.warnUntil = c.t + (c.assist ? 70 / 60 : 45 / 60);
        e.play('axe');
        c.hazard({ owner: e, shape: 'rect', x0: H.x - 26, x1: H.x + 26, y0: 145, y1: 178,
          warn: c.assist ? 70 / 60 : 45 / 60, dur: .12, dmg: 16, once: true, guard: 'none', sfx: 'axe_chop',
          onActive: () => { S.state('axe_' + H.key, 1); },
          onHit: (h, t2, r) => {
            if (t2 !== p || !r.dmg) return;
            S.flash(2 / 60, 1, '#ffffff'); S.sfx('thud', .8); S.sfx('kid_cry', .4); S.word('咚', p);
            if (d.hidden) d.hidden = null;
          } });
      }
    } else if (d.phase === 'warn') {
      if (c.t >= d.warnUntil) { d.phase = 'wait'; d.until = c.t + 3.5; d.warnUntil = 0; e.play('idle'); }
    } else if (c.t >= d.until) {
      d.i = (d.search + 1) % HS.length;
      d.phase = 'walk';
    }
    // ---- 背对鱼缸：伏击条件（KIDPOL_AMBUSH 自己判定，这里只给测试器读）
    const aqX = LH('hide_aquarium')[0];
    d.backTurned = (aqX - e.x) * e.facing < 0 && Math.abs(aqX - e.x) <= 90;
    if (d.ambush >= 2) c.end();
  }

  // ================================================================ 9-18 小学生承太郎（b20b_seth）
  async function kidJotaro(S) {
    calmStands();
    const door = LH('door'), aq = LH('hide_aquarium');
    // 阿莱西捂着鼻子退到门口
    const al = S.spawn('alessi', door[0] + 30, footY('house_ch9', 158), { id: 'c9_alessi_door', team: 'npc', name: '阿莱西' });
    al.facing = 1; al.standReact = false; al.talk = null;
    al.tint = { color: '#b568f2', k: .3 };
    await S.say('alessi', '好、好痛……！小鬼，竟敢——', { actor: al });
    // 门被一脚踢开：小学生承太郎站在门口，背着书包
    S.sfx('door', .7); S.shake(2, .2);
    const kid = S.setPlayer('jotaro_kid', { hp: 130, speed: 64, x: door[0], y: footY('house_ch9', 160), kit: 'jotaro_kid' });
    kid.facing = 1; kid.z = 0;
    // 小孩波鲁纳雷夫躲在鱼缸后面
    const pol = S.spawn('polnareff_kid', aq[0] + 6, footY('house_ch9', 158), { id: 'c9_kid_hide', team: 'npc', name: '波鲁纳雷夫' });
    pol.facing = 1; pol.standReact = false; pol.talk = null;
    S.pose(pol, 'hide', { freeze: 0 });
    await S.say('jotaro_kid', '……你就是把大人变成小孩的家伙？', { name: '小学生承太郎', actor: kid });
    await S.say('alessi', '了、了不起哟……没有替身的小学生，能拿我怎么样？', { actor: al });
    await S.say('jotaro_kid', '……试试看。', { name: '小学生承太郎', actor: kid });
    al.remove = true;
    S.mark('b20b_seth');
  }
  async function fightKidJotaro(S) {
    // 段 2 直接用 kidJotaro 里换好的小学生（开发入口没有那一步，这里补一次）
    if (!W.player || W.player.cid !== 'jotaro_kid') S.setPlayer('jotaro_kid', { hp: 130, speed: 64, x: LH('door')[0], y: footY('house_ch9', 160), kit: 'jotaro_kid' });
    W.player.facing = 1;
    try {
      await M.objectFight(S, {
        id: 'b20b_seth', swap: false, bench: 'hide', arena: [0, 640], coverage: false, music: 'battle_egypt', par: 70, dmgScale: 1,
        testHint: c => ({ age: Math.round((c.data.age || 0) * 10) / 10, begged: !!c.data.begged, hp: c.boss ? c.boss.hp : 0 }),
        tick(c, dt) { sethTick2(S, c, dt); },
        after: async (s, es) => { s.insertUI(null); if (es[0]) es[0].remove = true; },
      }, c => {
        const p = c.player;
        Object.assign(c.data, { age: 9, begged: false });
        assistScale(c);
        failLine(c, '……还……没完……');
        p.x = LH('door')[0] - 10; p.y = footY('house_ch9', 160); p.alpha = 1;
        const e = c.spawn({ cid: 'alessi', boss: true, hp: 1000, minHp: 390, x: LH('door')[0] + 60, y: footY('house_ch9', 160) });
        e.facing = -1;
        pixelOnce('c9_house2', P => drawHouse2(P, c));
        M.ui(S, g => M.hud(g, ['年龄 ' + Math.ceil(c.data.age) + ' 岁', '小学生承太郎：没有替身也照样揍人', 'J 三连，K 闪开斧头；别站进他的影子'], 44));
        S.hint('J 三连，K 闪开斧头；别站进他的影子。', 8);
      });
    } finally {
      const adult = G.party.get('jotaro');
      for (const a of G.world.stage.actors) if (a.cid === 'polnareff_kid' || a.cid === 'jotaro_kid') a.remove = true;
      for (const a of G.world.stage.actors) if (a.cid === 'alessi' && a.team === 'enemy') a.remove = true;
      if (adult) { W.player = adult; adult.team = 'player'; adult.follow = null; adult.visible = false; adult.hold = false; }
    }
  }
  function drawHouse2(P, c) {
    const e = c.boss, cx = G.cam.x || 0, cy = G.cam.y || 0;
    if (e && !e.remove) {
      const lamp = LH('lamp');
      const len = G.clamp(40 + Math.abs(e.x - lamp[0]) * .45, 40, 90);
      const dir = e.x >= lamp[0] ? 1 : -1;
      const x = Math.round(e.x - cx), y = Math.round(e.y - cy);
      if (!G.drawSethShadow?.(P, x, y, dir, c.t, c.data.phase === 'warn' ? 'cast' : 'idle')) px.poly(P, [[x - 5, y], [x + 5, y], [x + dir * (len + 6), y + 4], [x + dir * len, y - 1]], '#120e1c', .55);
    }
  }
  function sethTick2(S, c, dt) {
    const d = c.data, p = c.player, e = c.boss;
    if (!e || e.remove) return;
    // 影子：同段 1（年龄 9 → 4 失败）
    const lamp = LH('lamp');
    const len = G.clamp(40 + Math.abs(e.x - lamp[0]) * .45, 40, 90);
    const dir = e.x >= lamp[0] ? 1 : -1;
    d.inShadow = (p.x - e.x) * dir > 0 && Math.abs(p.x - e.x) <= len && Math.abs(p.y - e.y) <= 12;
    // 同段 1：只在站着不动时才变老（出招 / 走位 / 闪避 / 挨打的那一下不算）
    const busy = !!p.atk || p.state === 'walk' || p.state === 'dodge' || p.state === 'hurt' || p.state === 'special';
    d.stillT = d.inShadow && !busy ? (d.stillT || 0) + dt : 0;
    if (d.stillT > .35) d.age = Math.max(0, d.age - dt * (c.assist ? 3 : 5));
    if (d.age <= 4) { c.fail('变成小婴儿了……'); return; }
    // 求饶（只一次）：HP ≤ 700
    if (e.hp <= 700 && !d.begged) {
      d.begged = true;
      M.task(c, async () => {
        e.atk = null; e.tele = null; e.play('beg');
        S.sfx('metal_drop', .5);
        await S.say('alessi', '饶了我……我不会再做坏事了！', { actor: e, pos: 'bottom' });
        const pick2 = await S.choice(['不信', '相信他'], '阿莱西跪下了');
        if (pick2 === 0) await S.say(null, '小承太郎握紧了拳头。', { pos: 'bottom' });
        else {
          S.flash(.2, .7, '#ffffff');
          snd('knife_hit', 'stab', { vol: .6 });
          M.drain(c, 16);
          await S.say(null, '……他根本没打算悔改。', { pos: 'bottom' });
        }
        if (J.valid(c)) { e.play('idle'); e.cool = .8; }
      });
    }
    if (e.hp <= 390) c.end();
  }

  // ================================================================ 9-19 了、了不起哟
  async function finale(S) {
    calmStands();
    const door = LT('house_door');
    luxorPrune(S, { npcs: ['c9_washer'] });
    await S.setStage('luxor_ch9', { x: door[0] - 60, y: footY('luxor_ch9', 162), music: 'tension' });
    // 阿莱西跌坐在街上
    const al = S.spawn('alessi', door[0] + 20, footY('luxor_ch9', 164), { id: 'c9_alessi_down', team: 'npc', name: '阿莱西' });
    al.facing = 1; al.standReact = false; al.talk = null;
    S.pose(al, 'down');
    // 影子缩回去：倒卷的音效再放一次（时间正过来）
    snd('rewind', 'time_resume', { vol: .7 }); S.shake(2, .3);
    // 承太郎、波鲁纳雷夫恢复原样
    for (const a of G.world.stage.actors) if (a.cid === 'jotaro_kid' || a.cid === 'polnareff_kid') a.remove = true;
    S.party(crew, { leader: 'jotaro' });
    for (const a of G.party.members) { a.visible = true; a.alpha = 1; a.scale = 1; a.hold = false; a.follow = null; a.speed = kidSafeSpeed(a); S.unpose(a); }
    place(S, 'jotaro', door[0] - 40, footY('luxor_ch9', 162), 1);
    place(S, 'polnareff', door[0] - 16, footY('luxor_ch9', 164), 1);
    await S.wait(.4);
    await S.say('polnareff', '恢复了！承太郎！');
    await S.say('alessi', '等、等一下！我们好好商量——', { actor: al });
    await S.say('jotaro', '欧拉。');
    // 白金之星欧拉连打 + 银色战车千本刺（自动演出 1 s）
    S.sfx('ora_rush'); S.sfx('slash1', .7);
    S.fx('rush', { x: al.x - 20, y: al.y - 20, fist: 'starplat', dur: 1 });
    S.shake(3, .6);
    await S.wait(.5);
    S.pose(al, 'hurt');
    S.arc(al, al.x + 220, al.y - 10, 60, .7).catch(G.cancelIgnore);
    await S.wait(.8);
    al.remove = true;
    await S.say('alessi', '了、了不起哟……！');
    await S.title('saiki');
    // 乔瑟夫、阿布德尔从左边走过来，身上还挂着几只罐头；伊奇跟在后面
    for (const [cid, dx] of [['joseph', -150], ['avdol', -118], ['iggy', -96]]) {
      const a = S.actor(cid);
      if (!a) continue;
      a.visible = true; a.follow = null; a.speed = kidSafeSpeed(a);
      a.x = door[0] + dx; a.y = footY('luxor_ch9', 164);
      S.walk(a, door[0] + dx + 90, footY('luxor_ch9', 164), { speed: 70 }).catch(G.cancelIgnore);
    }
    await S.wait(.9);
    // 身上还挂着几只罐头
    for (const cid of ['joseph', 'avdol']) {
      const a = S.actor(cid); if (!a) continue;
      for (let i = 0; i < 2; i++) T.prop(S, 'metal_junk', a.x - 4 + i * 6, a.y - 16 - i * 4, { id: 'c9_endcan', z: 12, frame: i });
    }
    await lines(S, [['joseph', '你们那边也打完了？……波鲁纳雷夫，你怎么一身木屑？'], ['polnareff', '……别问。']]);
    // 队伍恢复五人 + 花京院灰
    S.party([...crew, 'kakyoin'], { leader: 'jotaro' });
    const ky = G.party.get('kakyoin');
    if (ky) { ky.mem.bandage = true; ky.talk = null; }
    G.party.remove('kakyoin', { look: 'gray' });
    follow();
    await S.setStage('map_ch9', { x: 100, y: 160, music: 'travel' });
    await S.route(['卢克索', '开罗'], { vehicle: 'car', day: 35, left: 16,
      history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西', '卡拉奇', '红海', '阿斯旺', '卢克索'] });
  }

  // ================================================================ 本章入口
  G.STORY.ch9 = async S => {
    T.resetCounters();
    for (const key of ['ch9Quiz', 'ch9QuizSeen', 'ch9Sanctum', 'ch9Barber', 'ch9Mirror', 'ch9Socket', 'ch9Shadow', 'ch9Skip',
      'ch9Anubis', 'ch9Clap', 'ch9Ambush']) delete F()[key];
    memory.length = 0;
    await M.ensureBg('_ch9');
    party(S, 'jotaro');
    // 篇章卡 → 航线（阿斯旺 → 科翁坡，第 32 天）
    await S.run(async s => {
      await s.chapterCard('ch9');
      await s.setStage('map_ch9', { x: 100, y: 160, music: 'travel' });
      await s.route(['阿斯旺', [46, 78]], { vehicle: 'car', day: 32, left: 19,
        history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西', '卡拉奇', '红海'] });
      await templeIntro(s);
    });
    await templeExplore(S);
    await S.run(async s => {
      await polWanders(s);
      await fightChaka(s);
      await throwNile(s);
      // 科翁坡 → 下一个镇（第 33 天）
      await s.setStage('map_ch9', { x: 100, y: 160, music: 'travel' });
      await s.route([[46, 78], [47, 74]], { vehicle: 'car', day: 33, left: 18,
        history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西', '卡拉奇', '红海', '阿斯旺'] });
      await nileIntro(s);
    });
    await nileExplore(S);
    await S.run(async s => {
      await barber(s);
      await fightKhan(s);
      await possessed(s);
      await fightPossessed(s);
      await kidTrip(s);
      // 下一个镇 → 卢克索（第 34 天）
      await s.setStage('map_ch9', { x: 100, y: 160, music: 'travel' });
      await s.route([[47, 74], '卢克索'], { vehicle: 'car', day: 34, left: 17,
        history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西', '卡拉奇', '红海', '阿斯旺'] });
      await luxorIntro(s);
    });
    await luxorExplore(S);
    await S.run(async s => {
      await socketScare(s);
      await fightBast(s);
      await shadowScare(s);
      await fightKidPol(s);
      await kidJotaro(s);
      await fightKidJotaro(s);
      await finale(s);
    });
    await M.end(S, 'ch9_complete');
  };

  // ================================================================ 单战入口（开发调参 G.DEV / 标题「挑战」）
  G.DEV = G.DEV || {};
  G.DEV.ch9Anubis = async S => {
    await M.ensureBg('_ch9');
    party(S, 'polnareff');
    // 试炼的挑战入口与工厂共用同一条三段流程（布景、换图、Actor 复用都在工厂里）
    await G.TRIAL_SRC['b18a_anubis'].run(S, STORY);
  };
  // 只开第三段（被附身的波鲁纳雷夫）：调测试器打法时不必每次先打完前两段（那要十分钟）；记招从空开始，所以不是通关证据
  G.DEV.ch9Possessed = async S => {
    await M.ensureBg('_ch9');
    memory.length = 0;
    party(S, 'jotaro');
    await S.run(async s => {
      // 和真实流程一样用 setupNile 摆这张图（渔夫等探索阶段的 NPC 都在场），否则复现不了“NPC 挡在开场玩家旁边”
      await M.scene(S, 'nile_ch9', setupNile, NB('arrive')[0] + 70, 'jotaro');
      const pol = S.spawn('polnareff_possessed', NB('arrive')[0] + 390, footY('nile_ch9', 162), { id: 'c9_pol_possessed', team: 'npc', name: '波鲁纳雷夫？', stand: 'chariot' });
      pol.facing = -1; pol.standReact = false; pol.talk = null;
      await fightPossessed(s);
      if (pol) pol.remove = true;
    });
  };
  G.DEV.ch9Bast = async S => {
    await M.ensureBg('_ch9');
    S.party(['joseph', 'avdol'], { leader: 'joseph' });
    await S.setStage('luxor_ch9', { x: LT('socket_stand')[0] - 40, y: footY('luxor_ch9', 162), music: 'battle' });
    await G.TRIAL_SRC['b19_bast'].run(S, STORY);
  };
  G.DEV.ch9Seth = async S => {
    await M.ensureBg('_ch9');
    party(S, 'jotaro');
    await S.run(async s => {
      await fightKidPol(s);
      await kidJotaro(s);
      await fightKidJotaro(s);
    });
  };
  // ================================================================ 星尘试炼关卡工厂（挑战入口与剧情路径共用）
  G.TRIAL_SRC['b18a_anubis'] = {
    chapter: 'ch9', pack: '_ch9',
    run: async (S, o) => {
      await M.ensureBg('_ch9');
      memory.length = 0;    // 记招数组三段共享：每次进关都从空开始，否则上一轮的招会带进来
      await S.run(async s => {
        await s.setStage('temple_ch9', { x: TP('arrive')[0] + 70, y: footY('temple_ch9', 164), music: 'battle' });
        if (!o.trial) S.setLeader('polnareff', { force: true, silent: true });
        await fightChaka(s, o);
        await s.setStage('nile_ch9', { x: NB('barber_chair')[0] - 40, y: footY('nile_ch9', 162), music: 'battle' });
        S.state('chair_cut', 1);
        await fightKhan(s, o);
        // 被附身的是独立的 NPC Actor：试炼队伍里可能本来就有 polnareff，不能拿队伍成员当 Boss
        const pol = S.spawn('polnareff_possessed', NB('arrive')[0] + 390, footY('nile_ch9', 162), { id: 'c9_pol_possessed', team: 'npc', name: '波鲁纳雷夫？', stand: 'chariot' });
        pol.facing = -1; pol.standReact = false; pol.talk = null;
        await fightPossessed(s, o);
        if (pol) pol.remove = true;
      });
    },
  };
  G.TRIAL_SRC['b19_bast'] = {
    chapter: 'ch9', pack: '_ch9',
    run: async (S, o) => {
      await M.ensureBg('_ch9');
      // 剧情 / 挑战路径的布景由调用方负责；试炼自己从卢克索街道的插座前开打
      if (o.trial) await S.setStage('luxor_ch9', { x: LT('socket_stand')[0] - 40, y: footY('luxor_ch9', 162), music: 'battle' });
      await S.run(async s => { await fightBast(s, o); });
    },
  };
  X.challenge({ id: 'b18a_anubis', chapter: 'ch9', title: 'VS 阿努比斯神（三段）', par: 90, run: S => G.DEV.ch9Anubis(S) });
  X.challenge({ id: 'b19_bast', chapter: 'ch9', title: 'VS 巴斯特女神（乔瑟夫 / 阿布德尔）', par: 120, run: S => G.DEV.ch9Bast(S) });
  X.challenge({ id: 'b20a_seth', chapter: 'ch9', title: 'VS 塞特神（小孩波鲁纳雷夫 → 小学生承太郎）', par: 90, run: S => G.DEV.ch9Seth(S) });
  for (const link of P.links) link();
})();
