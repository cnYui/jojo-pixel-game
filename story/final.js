// final.js 按顺序拆成 3 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).final || (window.JOJO_PARTS.final = { links: [] });
  const {
    G, W, S, L, T, M, X, F, party, A, footY, at, place, act, stairs, escape, truckChase, roofWeb,
    message, walkToward, dioFight, bloodInterlude,
  } = P;

  // 星尘试炼末关：三段 DIO 连战，沿用本轮仍存活的编队。
  //   剧情路径由 interlude 决定要不要在段 2 → 段 3 之间演“DIO 要血”（挑战入口不演，和原来一致）。
  const DIO_RUN = { trial: false, wrap: s => s };
  const DioAllSrc = {
    chapter: 'final', pack: '_fin',
    setup: async S => {
      await M.ensureBg('_fin');
      // 每轮进关从头开始：觉醒（dioGrowth）和时停半秒（starWorld）不能从上一轮带进来
      delete G.flags.dioGrowth; delete G.flags.starWorld;
      S.state('dark', 1);
    },
    run: async (S, o) => {
      await DioAllSrc.setup(S);
      for (let phase = 1; phase <= 3; phase++) {
        await S.run(async () => { await dioFight(S, phase, o); });
        if (phase === 2 && !o.trial && o.interlude) await S.run(bloodInterlude);
      }
      if (!o.trial && G.EXTRA && G.EXTRA.markWon) G.EXTRA.markWon('b28d_all', 'final');
    },
  };

  // ================================================================ F-11　终结（在 street_fin 里演）
  async function finish() {
    const st = 'street_fin', bg = 'cairo_street_night';
    await S.setStage(st, { x: 520, y: footY(st, 162), music: 'boss' });
    S.state('dark', 1); S.state('crashed', 1); S.state('stand_wrecked', 1);
    const jt = place(S, 'jotaro', 500, footY(st, 162), 1);
    // dio 不是主角表里的角色，数据包 heroes 里没有他的 stand 映射，
    // 不显式给 stand:'theworld' 的话 S.summon(dio) 会走 stand 缺失兜底（验收算 api_missing）
    const dio = S.spawn('dio', 570, footY(st, 162), { id: 'fin_dio6', team: 'npc', label: 'DIO', stand: 'theworld' });
    if (dio) dio.facing = -1;
    S.camera(520);
    await S.summon('jotaro', { dur: .2 });
    if (dio) S.summon(dio, { dur: .2 });
    S.standAct('jotaro', 'rush', { dx: 24, dur: .8 });
    if (dio) S.standAct(dio, 'punch', { dx: -24, dur: .8 });
    // 1. 紫色定格 0.5 s：两人最后一击撞在一起
    S.mark('fin_crack');
    // insert 会整屏替掉世界渲染（world.js 看到 insert 就直接 return），所以先把两人这一帧画回来再罩紫色，
    // 否则「定格」只剩一块纯紫色。画布是世界层 320×180，不是 UI 层的 640×360。
    S.insert(g => { L.underWorld(g); g.fillStyle = '#4a1a5ecc'; g.fillRect(0, 0, 320, 180); });
    await S.wait(.5); S.insert(null);
    // 2. 世界的腿先碎、整个替身开裂碎裂
    S.fx('shatter', { src: 'theworld', logical: 'idle', x: 570, y: 130, pieces: 40, dur: .9 }, { life: 1.2 });
    S.fx('crack', { x: 570, y: 120, size: 26 }, { life: 1.2 });
    S.sfx('glass_break', .7);
    // 3. DIO 的身体裂开、透出光（画几道发光的裂缝，不画血）
    const cracks = L.pixel(P => {
      if (!dio || dio.remove) return;
      const x = dio.x - G.cam.x, y = dio.y;
      for (const [ax, ay, bx, by, c] of [[-5, -44, 3, -20, '#fff8d0'], [3, -20, -2, 2, '#ffe9a8'], [-2, 2, 5, 20, '#fff8d0'], [-7, -10, -1, -30, '#ffe9a8']])
        G.px.line(P, x + ax, y + ay, x + bx, y + by, c, .9, 1);
    });
    S.fx('glint', { x: 570, y: 120, size: 12 });
    await S.wait(.5);
    await S.say('dio', '怎么可能……我是……DIO……');
    // 4. 光散开，DIO 倒下
    S.flash(.35, .8, '#ffe9b0');
    if (dio) { dio.play('down'); }
    await S.animate(.7, k => { if (dio) dio.alpha = 1 - k; });
    if (cracks) { cracks.hidden = true; W.stage.props = W.stage.props.filter(p => p !== cracks); }
    if (dio) dio.visible = false;
    S.sfx('thud', .6);
    // 5. 承太郎背影 + 台词
    S.mark('fin_back');
    await L.view(S, { bg: 'black', parts: [{ cid: 'scene:s18_final2_jotaro_back', x: 160, y: 178, scale: 2 }] }, .8);
    if (jt) { jt.facing = 1; jt.play('idle'); }
    await S.say('jotaro', '你的失败只有一个原因……就是你惹我生气了。');
    await S.fadeOut(.6);
  }

  // ================================================================ F-12　黎明（过场 + 自由走动）
  async function dawnIntro() {
    const st = 'dawn_fin', bg = 'cairo_street_dawn';
    const sign = at(st, bg, 'road_sign'), cross = at(st, bg, 'crossroad'), corner = at(st, bg, 'corner'), alley = at(st, bg, 'alley');
    party(['jotaro'], 'jotaro', ['avdol', 'iggy', 'kakyoin', 'joseph', 'polnareff']);
    await S.setStage(st, { x: sign[0] - 40, y: footY(st, 162), music: 'sad' });
    S.state('rise', 0);
    await S.animate(2, k => S.state('rise', k));
    S.mark('fin_dawn');
    place(S, 'jotaro', sign[0] - 40, footY(st, 162), 1);
    // 两辆 SPW 的车停在十字路口
    T.prop(S, 'spw_jeep', cross[0] - 30, footY(st, 162), { id: 'fin_jeep1' });
    T.prop(S, 'spw_jeep', cross[0] + 30, footY(st, 164), { id: 'fin_jeep2' });
    const med = S.spawn('npc_spw', cross[0] + 10, footY(st, 164), { id: 'fin_medic', team: 'npc', label: 'SPW 医护' });
    const jos = S.spawn('joseph', cross[0] + 30, footY(st, 164), { id: 'fin_joseph', team: 'npc', label: '乔瑟夫' });
    if (jos) { jos.play('lie'); jos.hold = true; }
    await S.narrate('天亮了。');
    // 阳光照到 @corner：布下的轮廓化成灰，往上飘散（远景）
    S.mark('fin_ash');
    S.fx('shatter', { src: 'prop:blanket', logical: 'idle', x: corner[0], y: corner[1] - 6, pieces: 48, dur: 1.4, tint_to: '#c9bda6' }, { life: 2.2 });
    S.fx('dust', { x: corner[0], y: corner[1] - 10, size: 16 }, { life: 2 });
    await S.wait(1.4);
    await S.say('npc_spw', '乔斯达先生没有心跳了！……但是，血还来得及。', { name: 'SPW 医护', actor: med });
    await S.say('jotaro', '……白金之星。');
    await S.summon('jotaro', { dur: .2 });
    S.standAct('jotaro', 'punch', { dx: 18, dur: .5 });
    S.sfx('heartbeat', .7);
    await S.narrate('心跳，再次响起。');
    S.mark('fin_joke');
    if (jos) { jos.play('idle'); jos.hold = false; }
    S.nameCard('joseph');
    await S.say('joseph', '你以为是乔瑟夫吗？是我 DIO 哒！', { expr: 'evil_tall' });
    await S.say('jotaro', '……再开这种玩笑，我真的会揍你。');
    await S.say('joseph', '哈、哈哈……开、开玩笑的嘛……');
    // 乔瑟夫回到队伍（黎明复活后不再战斗）；倒下时的 NPC 演员换成交给队伍的真实演员，别留下两个乔瑟夫
    const jx = jos ? jos.x : cross[0] + 30, jy = jos ? jos.y : footY(st, 164);
    if (jos) jos.remove = true;
    await S.join('joseph');
    place(S, 'joseph', jx, jy, 1);
    // 波鲁纳雷夫一瘸一拐走过来
    const pol = S.spawn('polnareff', alley[0], footY(st, 160), { id: 'fin_polnareff', team: 'npc', label: '波鲁纳雷夫' });
    if (pol) {
      pol.play('walk'); S.walk(pol, sign[0] - 70, footY(st, 162), { speed: 40, anim: 'walk' }).catch(G.cancelIgnore);
      // 自由走动时站在原地能搭话（⟳ 轮换两句）
      pol.talk = async s => s.say('polnareff', T.count('fin_pol') % 2
        ? '我的头被他打得好痛……不过，活着就好。'
        : '……阿布德尔、伊奇、花京院。我们，赢了。');
    }
    await S.wait(1.2);
    await S.say('polnareff', '……喂。你们两个，都还活着吧。');
    await S.say('jotaro', '……嗯。');
    // SPW 工作人员把钟楼指针交给承太郎（纪念品）
    const staff = S.spawn('npc_spw', sign[0] - 100, footY(st, 162), { id: 'fin_staff', team: 'npc', label: 'SPW 工作人员' });
    await S.say('npc_spw', '承太郎先生，这是从钟楼上找到的指针。……花京院先生最后打碎的那面钟。', { name: 'SPW 工作人员', actor: staff });
    await X.give(S, 'fin_clock_hand', { x: sign[0] - 100, y: footY(st, 162) - 20 });
  }

  // 自由走动：L.explore 会先 setStage（换图会清掉上一张图的演员），所以黎明 / 机场的 NPC 和道具
  //   必须在 setStage 之后才摆。这里照 L.explore 的流程重写一遍，多一个 place(S) 回调。
  async function exploreAt(S, stage, o = {}) {
    const st = G.STAGES[stage], flag = 'exit_' + stage; G.flags[flag] = false;
    st.hotspots = o.hotspots || []; st.npcs = [];
    st.onLook = o.onLook || (async (s, p) => s.say(p.cid, '……这里什么都没有。'));
    st.triggers = [{ x0: o.exitX != null ? o.exitX : st.x1 - 24, x1: st.x1 + 16, y0: 0, y1: 180,
      once: true, run: async () => { G.flags[flag] = true; } }];
    await S.setStage(stage, { x: o.x != null ? o.x : 48, y: 160 });
    if (o.place) await o.place(S);
    if (o.location) S.location(o.location, { y: 50 });
    T.memberTalk(o.talk || {});
    S.free(true); S.hint(o.hint || 'Q 切换队长，E 搭话，U 调查；沿路向右。', 8);
    await S.until(() => G.flags[flag] && !S.busy); S.free(false);
  }

  async function dawnExplore() {
    const st = 'dawn_fin', bg = 'cairo_street_dawn';
    const sign = at(st, bg, 'road_sign'), cross = at(st, bg, 'crossroad'), corner = at(st, bg, 'corner'), alley = at(st, bg, 'alley'), tower = A(bg, 'clock_tower');
    // 只有承太郎当队长；乔瑟夫 / 波鲁纳雷夫站着能搭话（不跟随、不再战斗）
    S.leadable('joseph', false, { look: 'gray', msg: '乔瑟夫站着休息。' });
    await exploreAt(S, st, {
      exitX: A(bg, 'exit')[0], x: sign[0] - 40, location: 'cairo',
      place: async () => {
        // 标记放在换图之后：放在 setStage 之前的话，截图/记录落在上一场（夜街）的收尾黑幕里
        S.mark('fin_explore');
        place(S, 'joseph', cross[0] + 30, footY(st, 164), -1);
        const pol = S.spawn('polnareff', sign[0] - 70, footY(st, 162), { id: 'fin_polnareff2', team: 'npc', label: '波鲁纳雷夫' });
        if (pol) pol.talk = async s => s.say('polnareff', T.count('fin_pol2') % 2
          ? '我的头被他打得好痛……不过，活着就好。'
          : '……阿布德尔、伊奇、花京院。我们，赢了。');
        T.prop(S, 'spw_jeep', cross[0] - 30, footY(st, 162), { id: 'fin_jeep3' });
        T.prop(S, 'spw_jeep', cross[0] + 30, footY(st, 164), { id: 'fin_jeep4' });
        const medic = S.spawn('npc_spw', cross[0] + 10, footY(st, 164), { id: 'fin_medic2', team: 'npc', label: 'SPW 医护' });
        if (medic) medic.talk = async s => s.say('npc_spw', '血已经输进去了。……他命真硬。', { name: 'SPW 医护', actor: medic });
      },
      talk: {
        joseph: s => s.say('joseph', T.count('fin_jos') % 2 ? '……我们，赢了啊。' : '荷莉……荷莉怎么样了？！快打电话！'),
      },
      onLook: async (s, p) => s.say(p.cid, '……太阳出来了。'),
      hotspots: [
        L.hot('sign_hole', sign[0], '路牌被拔走的地方', [], async s => s.narrate('路牌被拔走的地方，只剩一个坑。')),
        X.hot('fin_road_sign_bolt', sign[0] + 12, footY(st, 156), { label: '坑边掉着一颗螺丝', r: 16 }),
        L.hot('truck_wreck', corner[0] - 40, '撞进楼里的卡车', [], async s => s.narrate('卡车的车头整个扎进了墙里。')),
        L.hot('clock_tower', tower[0], '远处的钟楼', ['detail'],
          async s => s.narrate('钟面碎了。指针，停在那一刻。'),
          async s => s.say('jotaro', '……花京院。')),
      ],
      hint: '……该回家了。按住方向键走到右边，SPW 的车在那里。',
    });
  }

  // ================================================================ F-13　日本 · 第 50 天
  async function holly() {
    const st = 'bedroom_fin', bg = 'kujo_bedroom_morning';
    const bed = at(st, bg, 'bed'), win = A(bg, 'window');
    await S.setStage(st, { x: bed[0] - 40, y: footY(st, 164), music: 'ending' });
    S.location('kujo_day50');
    const hol = S.spawn('holly', bed[0], bed[1], { id: 'fin_holly', team: 'npc', label: '荷莉' });
    if (hol) S.pose(hol, 'bed', { freeze: 0 });
    S.mark('fin_holly');
    await S.wait(1.2);
    // 背上的荆棘化作光点从窗口散去
    for (let n = 0; n < 14; n++) S.fx('sparkles', { x: bed[0] - 8 + (n % 5) * 4, y: bed[1] - 30 - n * 3, size: 5 }, { life: 1.4 });
    S.sfx('sparkle', .5);
    await S.animate(1.2, k => { if (hol) hol.alpha = 1; });
    if (hol) { S.unpose(hol); hol.play('idle'); }
    await S.wait(.4);
    await S.say('holly', '承太郎……');
  }

  // ================================================================ F-14　开罗机场（最后一次自由走动）
  async function airportIntro() {
    const st = 'airport_fin', bg = 'airport';
    const arrive = at(st, bg, 'arrive'), bench = A(bg, 'benches'), win = at(st, bg, 'window');
    party(['jotaro', 'joseph', 'polnareff'], 'jotaro', ['avdol', 'iggy', 'kakyoin']);
    await S.setStage(st, { x: arrive[0], y: arrive[1], music: 'daily' });
    S.location('cairo_airport');
    place(S, 'jotaro', arrive[0], arrive[1], 1);
    place(S, 'joseph', bench[0][0], footY(st, bench[0][1]), -1);
    place(S, 'polnareff', win[0], footY(st, win[1]), 1);
    S.mark('fin_airport');
    await S.say('joseph', '荷莉已经醒了！刚才 SPW 打来电话——她醒了！我们回家！');
    await S.say('polnareff', '……太好了。');
  }

  async function airportExplore() {
    const st = 'airport_fin', bg = 'airport';
    const bench = A(bg, 'benches'), board = A(bg, 'board'), win = A(bg, 'window'), gate = A(bg, 'gate'), paris = A(bg, 'gate_paris');
    S.leadable('joseph', false, { look: 'gray', msg: '乔瑟夫在长椅上等。' });
    S.leadable('polnareff', false, { look: 'gray', msg: '波鲁纳雷夫在看停机坪。' });
    S.mark('fin_airport_free');
    await exploreAt(S, st, {
      exitX: gate[0], x: A(bg, 'arrive')[0], location: 'cairo_airport',
      // 三人站位照脚本：承太郎在门口、乔瑟夫坐 @benches[0]、波鲁纳雷夫在 @window 下面
      place: async () => {
        place(S, 'jotaro', A(bg, 'arrive')[0], footY(st, 164), 1);
        place(S, 'joseph', bench[0][0], footY(st, bench[0][1]), -1);
        place(S, 'polnareff', win[0], footY(st, win[1]), 1);
      },
      talk: {
        joseph: s => s.say('joseph', T.count('fin_air_j') % 3 === 1 ? '回到日本，第一件事——吃荷莉做的饭！'
          : T.count('fin_air_j2') % 2 ? '荷莉已经醒了！我们回家！' : '……五十天。说长也长，说短也短啊。'),
        polnareff: s => s.say('polnareff', T.count('fin_air_p') % 3 === 1 ? '阿布德尔、伊奇、花京院……这五十天，我一辈子都不会忘。'
          : T.count('fin_air_p2') % 2 ? '我回法国了。……先去看看雪莉，告诉她，哥哥做到了。' : '承太郎，你可别忘了我啊！'),
      },
      onLook: async (s, p) => s.say(p.cid, '……五十天。说长也长，说短也短啊。'),
      hotspots: [
        L.hot('board', board[0], '航班显示板', ['detail'],
          async s => { S.sfx('card_flip'); await s.narrate('东京、巴黎。两个方向，同一次告别。'); },
          async s => s.say('jotaro', '飞往东京的航班，开始登机了。')),
        X.hot('fin_boarding_pass', bench[1][0], footY(st, bench[1][1]), { look: ['detail'], label: '长椅上的登机牌',
          found: async s => s.say('jotaro', '……是我的。') }),
        L.hot('apron', win[0], '停机坪', ['detail'],
          async s => s.narrate('跑道另一端，飞机缓缓转向。'),
          async s => s.say('jotaro', '太阳升起来了。')),
        L.hot('gate_paris', paris[0], '往巴黎的登机口', [], async s => s.narrate('飞往巴黎的登机口。')),
      ],
      hint: '按 E 搭话，U 用替身调查；向右走到登机口（东京）。',
    });
  }

  // ================================================================ F-15　告别 + 片尾
  async function farewell() {
    const st = 'airport_fin', bg = 'airport';
    const gate = at(st, bg, 'gate'), paris = A(bg, 'gate_paris');
    await S.setStage(st, { x: gate[0] - 40, y: footY(st, 160), music: 'ending' });
    S.mark('fin_farewell');
    place(S, 'jotaro', gate[0] - 40, footY(st, 160), 1);
    place(S, 'joseph', gate[0] - 20, footY(st, 162), 1);
    place(S, 'polnareff', gate[0] - 60, footY(st, 162), 1);
    await S.say('polnareff', '那么——Au revoir！');
    await S.say('joseph', '波鲁纳雷夫，有空来纽约！……不，来日本也行！');
    await L.view(S, { bg: 'black', parts: [{ cid: 'scene:s20_hand', x: 160, y: 176, scale: 2 }] }, .9);
    await S.say('polnareff', '……谢谢你们。真的。');
    const pol = S.actor('polnareff');
    if (pol) {
      S.walk(pol, paris[0], footY(st, 162), { speed: 60, anim: 'walk' }).catch(G.cancelIgnore);
      await S.wait(1.2);
      pol.facing = 1; act(pol, 'idle', 800);
    }
    await L.view(S, { bg: 'black', parts: [{ cid: 'scene:s20_joseph_wave', x: 160, y: 176, scale: 2 }] }, .8);
    await S.say('joseph', '保重——！');
    await L.view(S, { bg: 'black', parts: [{ cid: 'scene:s20_jotaro_smile', x: 160, y: 176, scale: 2 }] }, .8);
    await S.say('jotaro', '……呀嘞呀嘞。');
    // 片尾：素材包没有独立的 ending.webm，结局由录制器录这一段，这里直接进制作名单 + 同人声明
    S.mark('fin_credits');
    await S.notice({ text: '星尘斗士的旅途，到此结束。\n原作：荒木飞吕彦《JOJO的奇妙冒险》\n同人游戏，仅供交流。角色、故事与音乐版权归原权利人。\n制作：悠一 × AI 协作。', minT: 3, auto: false });
    G.flags.completed = true;
    G.progress.finish();
    await S.tbc();
  }

  // ================================================================ 本章入口
  G.STORY.final = async function () {
    T.resetCounters();
    for (const key of ['dioGrowth', 'starWorld', 'completed']) delete F()[key];
    await M.ensureBg('_fin');
    S.party(['jotaro', 'joseph', 'kakyoin', 'polnareff', 'avdol', 'iggy'], { leader: 'jotaro' });
    await S.chapterCard('final');
    await S.run(async () => { await S.narrate('第四十九天，夜。'); });
    await S.run(stairs);
    await S.run(escape);
    await S.run(truckChase);
    await S.run(roofWeb);
    await S.run(message);
    await S.run(walkToward);
    // 三段连战走和试炼同一个工厂；剧情仍按每段一次 S.run，段 2 → 段 3 之间演“DIO 要血”
    await DioAllSrc.run(S, { trial: false, wrap: s => s, interlude: true });
    await S.run(finish);
    await S.run(dawnIntro);
    await dawnExplore();
    await S.run(holly);
    await S.run(airportIntro);
    await airportExplore();
    await S.run(farewell);
  };

  // ================================================================ 单战入口（G.DEV / 标题「挑战」）
  G.DEV = G.DEV || {};
  const devFight = phase => async S => {
    await M.ensureBg('_fin');
    S.party(['jotaro', 'polnareff', 'avdol', 'iggy'], { leader: 'jotaro' });
    await S.run(async () => { await dioFight(S, phase, DIO_RUN); });
  };
  G.DEV.finDio1 = devFight(1);
  G.DEV.finDio2 = devFight(2);
  G.DEV.finDio3 = devFight(3);
  G.DEV.finDioAll = async S => {
    await M.ensureBg('_fin');
    S.party(['jotaro', 'polnareff', 'avdol', 'iggy'], { leader: 'jotaro' });
    await DioAllSrc.run(S, DIO_RUN);
  };
  X.challenge({ id: 'b28d1_dio', chapter: 'final', title: 'VS DIO · 段 1（承太郎）', par: 150, run: S => G.DEV.finDio1(S) });
  X.challenge({ id: 'b28d2_dio', chapter: 'final', title: 'VS DIO · 段 2（承太郎）', par: 150, run: S => G.DEV.finDio2(S) });
  X.challenge({ id: 'b28d3_dio', chapter: 'final', title: 'VS DIO · 段 3（承太郎）', par: 180, run: S => G.DEV.finDio3(S) });
  // 通关后才出现的「DIO 连战」：extras 的 unlocked() 还不认 needClear，本轮只允许改本章文件，
  // 所以在这里给 unlocked 包一层（其它挑战照旧走原逻辑）。
  const unlocked0 = X.unlocked.bind(X);
  X.unlocked = def => (def && def.needClear ? !!(G.progress && G.progress.clear) : unlocked0(def));
  X.challenge({ id: 'b28d_all', chapter: 'final', title: 'DIO 连战', par: 420, needClear: true, run: S => G.DEV.finDioAll(S) });
  // 星尘试炼第 18 关（三段连战；队伍的 solo / 无队友由试炼的 wrap 处理）
  G.TRIAL_SRC['b28d_all'] = DioAllSrc;
})();
