// ch10.js 按顺序拆成 3 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch10 || (window.JOJO_PARTS.ch10 = { links: [] });
  const {
    G, L, T, M, X, F, crew, snd, CD, SW, MH, ME, CM, footY, place, catchCheat, poker, holhorseSpec,
    prophecy, birdFight, PetShopSrc, opening, cafeArrive, cafeExplore, catBet, cheatBet, pokerScene,
    cairoIntro, setupCairo,
  } = P;

  // 找馆推理：三题选项顺序随机，全对才圈城北；答错红圈画到别处，可以回来看
  async function mapQuiz(S) {
    const st = { circle: null, cardLit: 0 };
    const ins = await T.showScene(S, { bg: 'cairo_map', draw(g) {
      const names = [['north', '城北'], ['south', '城南'], ['old_town', '老城'], ['west_bank', '西岸']];
      for (const [k, label] of names) { const p = CM(k); M.text(g, label, p[0] - 8, p[1] - 5, '#3b2a1e'); }
      // 右边三张线索卡（照片 / 羽毛 / 鼻子），在纸外的桌面上
      const cards = CM('cards');
      ['照片', '羽毛', '鼻子'].forEach((t, i) => {
        g.fillStyle = i < st.cardLit ? '#f3e6c4' : '#cbb891'; g.fillRect(cards[i][0] - 18, cards[i][1] - 16, 36, 32);
        g.strokeStyle = '#6b543a'; g.lineWidth = 1; g.strokeRect(cards[i][0] - 18, cards[i][1] - 16, 36, 32);
        M.text(g, t, cards[i][0] - 12, cards[i][1] - 6, '#3b2a1e');
      });
      if (st.circle) {
        const p = CM(st.circle);
        g.strokeStyle = '#d8343e'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(p[0], p[1], 26, 16, 0, 0, Math.PI * 2); g.stroke();
      }
    } });
    try {
      await S.say('joseph', '三条线索都有了。……来，摊开地图。');
      st.cardLit = 3;
      const qs = [
        { id: 'roof', q: '照片里的屋顶是什么样的？', opts: ['尖顶', '平顶', '圆顶'], right: 0 },
        { id: 'bird', q: '那只鸟是从哪边飞来的？', opts: ['北边', '南边', '河边'], right: 0 },
        { id: 'scent', q: '伊奇闻到的气味指向哪里？', opts: ['城北', '城南', '西岸'], right: 0 },
      ];
      let all = true;
      for (const q of qs) {
        const order = [0, 1, 2].sort(() => Math.random() - .5);
        const i = await S.choice(order.map(n => q.opts[n]), q.q);
        const answer = order[i];
        G.dbg.ev('quiz', { id: q.id, answer });
        if (answer !== q.right) all = false;
      }
      S.mark('ch10_map_quiz');
      if (all) {
        st.circle = 'north';
        await S.say('joseph', '城北！……就在这一带！');
        await X.give(S, 'ch10_circled_map');
        return true;
      }
      // 答错：红圈画到别处，之后可以回来看
      st.circle = ['south', 'west_bank', 'old_town'][Math.floor(Math.random() * 3)];
      await S.say('joseph', '……不对，再想想。');
      return false;
    } finally { ins.close(); }
  }

  async function cairoExplore(S) {
    setupCairo(S);
    const ar = CD('arrive');
    // NPC 是地图数据（st.npcs）里的：setupCairo 设完要重换一次地图才会生成带 talk 的 NPC（同第 8 章海岸）
    await S.setStage('cairo_day_ch10', { x: ar[0] + 20, y: footY('cairo_day_ch10', ar[1]), music: 'daily' });
    // 镜子摊、油桶是街景的一部分（第 22 战用同一套位置；换图后要重新摆，不然街上就空了）
    T.prop(S, 'mirror_stand', CD('mirror_stand')[0], footY('cairo_day_ch10', CD('mirror_stand')[1]), { id: 'street_mirror' });
    T.prop(S, 'oil_drum', CD('oil_drum')[0], footY('cairo_day_ch10', CD('oil_drum')[1]), { id: 'street_drum' });
    place(S, 'jotaro', ar[0] + 20, footY('cairo_day_ch10', ar[1]), 1);
    place(S, 'joseph', ar[0] + 40, footY('cairo_day_ch10', ar[1]), 1);
    place(S, 'avdol', ar[0] + 60, footY('cairo_day_ch10', ar[1]), 1);
    place(S, 'polnareff', ar[0] + 80, footY('cairo_day_ch10', ar[1]), 1);
    place(S, 'iggy', ar[0] + 4, footY('cairo_day_ch10', ar[1]), 1);
    T.memberTalk({});
    S.free(true);
    S.hint('开罗：换队长用替身找线索（照片、鸟、气味）。', 10);
    // 目标箭头：还没拿全三条线索时指向第一个没拿的，拿全后指 @exit
    let goal = null;
    const clueSpots = [['mansionPhoto', 'road_sign'], ['mansionBird', 'hotel'], ['mansionScent', 'corner']];
    const aim = () => {
      if (goal) goal.stop();
      const miss = clueSpots.find(([flag]) => !F()[flag]);
      const k = miss ? miss[1] : 'exit';
      goal = T.goal(S, { x: CD(k)[0], y: footY('cairo_day_ch10', CD(k)[1]) - 44,
        label: miss ? '线索' : '往城北', delay: 60, every: 30, done: () => !!F().ch10North,
        text: miss ? '还没找齐：照片、鸟、气味。' : '去城北。' });
    };
    aim();
    try {
      while (!F().ch10North) {
        // 三条线索齐了自动摊开地图；答错之后不再自动弹，要回 @road_sign 按 E 才会重开（脚本 10-07）
        const all = () => !!(F().mansionPhoto && F().mansionBird && F().mansionScent);
        await S.until(() => F().ch10North || (!S.busy && (F().ch10QuizGo || (!F().ch10QuizDone && all()))));
        if (F().ch10North) break;
        F().ch10QuizGo = false; F().ch10QuizDone = true;
        S.free(false);
        await mapQuiz(S);
        S.free(true);
        aim();
      }
    } finally { if (goal) goal.stop(); S.free(false); }
  }

  // ================================================================ 10-08 屋顶上的两个人 → 回忆
  async function rooftop(S) {
    const roof = CD('rooftop');
    S.camera(roof[0] - 300);   // 镜头移到屋顶那一带
    const hh = S.spawn('holhorse', roof[0] - 22, roof[1], { id: 'hol_roof', team: 'npc', hold: true, facing: 1 });
    const bo = S.spawn('boingo', roof[0] + 8, roof[1], { id: 'boingo_roof', team: 'npc', hold: true, facing: -1 });
    if (hh) S.pose(hh, 'down', { freeze: 0 });
    if (bo) S.pose(bo, 'scared', { freeze: 0 });   // boingo 没有 down / run，只有 idle / scared / portrait
    await S.say('joseph', '分头找。我和承太郎、阿布德尔去城南问问。波鲁纳雷夫、伊奇——你们去城北看看。');
    await S.say('polnareff', '又让我和这只狗一组？！');
    await S.say(null, '（伊奇打了个哈欠。）');
    S.mark('ch10_rooftop');
    await S.say('holhorse', '……喂，小鬼。你哥哥的仇，你想报吧？');
    await S.say('boingo', '我、我只是……漫画上画的，一定会应验……');
    await S.say('holhorse', '那就好。这次有你的预言，加上我的皇帝……');
    await S.say('holhorse', '……我可不想再站到那个人背后了。');
  }

  async function flashback(S) {
    await S.fadeOut(.4);
    // mansion_hall 的图在第 11 章的背景包里（packs.json）：从选章直接进第 10 章时页面里只有 bg_ch10，
    //   不先补载，回忆整段会是一片黑（章末 10-14 的馆外远景同理）
    await G.res.loadPack('bg_ch11');
    await S.setStage('flashback_ch10', { x: MH('stairs_up')[0] - 100, y: 160, music: 'ominous' });
    S.filter('sepia', 1);   // 回忆：全屏 sepia
    const seat = MH('dio_seat'), up = MH('stairs_up');
    const dio = S.spawn('dio', seat[0], seat[1], { id: 'dio_mem', team: 'npc', hold: true, facing: -1 });
    if (dio) S.pose(dio, 'sit_back', { freeze: 0 });
    const hh = S.spawn('holhorse', up[0] - 60, footY('flashback_ch10', up[1]), { id: 'hol_mem', team: 'npc', facing: 1 });
    if (hh) S.pose(hh, 'shoot', { freeze: 0 });
    await S.wait(.5);
    await S.say('holhorse', '……只要在背后开一枪……');
    S.nameCard('dio');
    await S.say('dio', '你的呼吸很平稳，荷尔·荷斯。……想开枪的话，就开吧。');
    S.sfx('gunshot');
    // 灰一帧：DIO 的座位空了，子弹嵌在台阶上，他站在荷尔·荷斯身后（不点破时停）
    // 只用 0.1 s 的灰度滤镜：冲击帧是黑白高反差闪，看起来像“被打中”，不像“时间停了一下”
    S.filter('gray', 1);
    await S.wait(.1);
    S.filter('gray', null);
    if (dio) {
      S.unpose(dio);
      if (hh) { dio.x = hh.x - 20; dio.y = hh.y; }
      dio.facing = 1; dio.play('idle', { restart: true });
    }
    // 子弹嵌在台阶上：位置从 @stairs_up 读（台阶的 y 就是站立线，往上 8 px 画在踏面上）
    L.pixel(P => G.px.rect(P, MH('stairs_up')[0] - 40 - G.cam.x, MH('stairs_up')[1] - 8, 3, 3, '#d8c088'));
    S.mark('ch10_gray_frame');
    await S.say('dio', '……再给你一次机会。要不要，站到我这边来？');
    if (hh) S.pose(hh, 'down', { freeze: 0 });
    await S.say('holhorse', '……是、是……DIO 大人。我发誓，永远效忠您。');
    await S.fadeOut(.4);
    S.filter('sepia', null);
    await S.setStage('cairo_day_ch10', { x: CD('crossroad')[0] - 120, y: footY('cairo_day_ch10', CD('crossroad')[1]), music: 'ominous' });
    await S.say('holhorse', '……那个人，比怪物还可怕。所以——我要先把你们收拾掉！');
  }

  async function prophecies(S) {
    S.party(['iggy', 'polnareff'], { leader: 'iggy' });
    // 开场站位：路口左边 280 px（三个预言的机关都在路口那一带，从这里出发才看得全）
    await S.setStage('cairo_day_ch10', { x: CD('crossroad')[0] - 280, y: 160 });
    const hh = holhorseSpec();
    for (let n = 0; n < 3; n++) await prophecy(S, n, hh);
    if (hh._obj) hh._obj.play('down');
  }

  // ================================================================ 10-10 当 No.2 果然最好
  async function holhorseRetire(S) {
    S.mark('ch10_holhorse_down');
    await S.say('holhorse', '……再低一厘米……');
    await S.say('holhorse', '……当 No.2……果然最好……');
    const bo = S.spawn('boingo', CD('rooftop')[0], CD('rooftop')[1], { id: 'boingo_peek', team: 'npc', hold: true, facing: -1 });
    await S.say('boingo', '预、预言怎么全落到我们身上了？！');
    S.sfx('dog_bark');
    if (bo) { bo.y = footY('cairo_day_ch10', 162); S.walk(bo, CD('exit')[0] + 80, footY('cairo_day_ch10', 162), { speed: 180, anim: 'scared' }).catch(G.cancelIgnore); }
    await S.wait(.8);
    if (bo) bo.remove = true;
    await S.narrate('波因哥抱着漫画跑了。');
    await S.say('polnareff', '……喂，荷尔·荷斯？……还活着吧？');
    await S.say('holhorse', '……我什么都没听见。我已经退休了。');
    await S.narrate('从那天起，荷尔·荷斯再也没有出现在他们面前。');
  }

  // ================================================================ 10-11 第 47 天：伊奇溜出去
  async function falconIntro(S) {
    S.party(['iggy'], { leader: 'iggy' });
    const hotel = CD('hotel'), sign = CD('road_sign');
    await S.setStage('cairo_day_ch10', { x: hotel[0] - 30, y: footY('cairo_day_ch10', hotel[1]), music: 'daily' });
    await S.narrate('第四十七天。一个星期过去了，还是没有找到那栋馆。');
    const ig = S.player;
    if (ig) {
      await S.walk(ig, sign[0] - 30, footY('cairo_day_ch10', sign[1]), { speed: 34, anim: 'walk' });
      ig.facing = 1;
    }
    // 路牌顶上停着一只隼（@road_sign_top = 路牌红圆顶）
    const pet = S.spawn('petshop', CD('road_sign_top')[0], CD('road_sign_top')[1], { id: 'petshop', team: 'npc', hold: true, facing: -1 });
    if (pet) S.pose(pet, 'perch', { freeze: 0 });
    snd('bird_screech', null, { vol: .4 });
    await S.wait(.5);
    // 伊奇抬头（没有专门的抬头动作，保持 idle 不硬套 hurt / shock）
    // 伊奇抬头，口香糖从嘴里掉出来（脚本 10-11 第 4 步）：落地后留在脚边，不进背包、不弹提示
    const gy = ig ? ig.y : footY('cairo_day_ch10', sign[1]);
    const gx = (ig ? ig.x : sign[0] - 30) + 8;
    const gum = S.spawn('prop:gum', gx, gy - 16, { id: 'c10_gum', team: 'object', untouchable: true, shadow: false });
    if (gum) { const y0 = gy - 16; await S.animate(.32, k => { gum.y = G.lerp(y0, gy, k); gum.x = gx + k * 5; }); }
    S.mark('ch10_falcon');
    await S.wait(.4);
    S.nameCard('petshop');
    await S.title('god_horus');
    await S.vs({ key: 'horus', hero: 'iggy', enemy: { cid: 'petshop', anim: 'perch', scale: 1.6 } });
    G.uifx.vsTag(null);
  }

  // 街道 → 下水道：伊奇被冰矛逼到排水口，钻进栅栏
  async function sewerEnter(S) {
    const ig = S.player;
    if (ig) {
      await S.walk(ig, CD('sewer_grate')[0], footY('cairo_day_ch10', CD('sewer_grate')[1]), { speed: 150, anim: 'run' });
      S.sfx('metal_scrape', .4);
      await S.animate(.4, k => { ig.y = footY('cairo_day_ch10', CD('sewer_grate')[1]) + k * 10; ig.alpha = 1 - k; });
    }
    await S.fadeOut(.35);
    await S.setStage('sewer_ch10', { x: SW('arrive')[0] + 20, y: footY('sewer_ch10', SW('arrive')[1]), music: 'battle_egypt' });
    S.state('frost', 0);
    S.hint('白霜出现一秒后平台冻结；水面会冻住脚步', 6);
  }

  // ================================================================ 10-13 伊奇记住了那栋馆
  async function iggyRemembers(S) {
    await S.title('saiki');
    await S.narrate('（佩特夏普掉进水里，再也没有飞起来）');    // 只画水面的一根羽毛（不画尸体）
    // 羽毛落在水面的缺口里（缺口 x 从 @gaps 读，不写死坐标）
    const gaps = SW('gaps') || [], gap = gaps[1] || gaps[0] || [300, 330];
    const fx = Math.round((gap[0] + gap[1]) / 2), wy = SW('water_y');
    L.pixel(P => { G.px.rect(P, fx - G.cam.x, wy - 2, 7, 2, '#f2f6ff'); G.px.rect(P, fx + 3 - G.cam.x, wy - 4, 3, 2, '#dfe8f5'); });
    S.mark('ch10_sewer_frost');
    const ladder = SW('ladder'), grate = SW('exit_grate');
    const ig = S.player;
    if (ig) {
      ig.x = ladder[0] - 40; ig.y = footY('sewer_ch10', SW('arrive')[1]);
      S.pose(ig, 'limp_walk', { freeze: 0 });
      await S.walk(ig, ladder[0], footY('sewer_ch10', ladder[1]), { speed: 26, anim: 'limp_walk' });
      // 沿梯子爬出去：@exit_grate 的 y 是 40（可走带外），只能当高度用 z 抬，不能改成站位
      await S.animate(1.2, k => { ig.z = (ladder[1] - grate[1]) * k; if (k > .85) ig.alpha = 1 - (k - .85) / .15; });
      ig.remove = true;
    }
    // 插入：暮色里的大宅剪影（第 11 章的远景，压暗）
    const h = await T.showScene(S, { bg: 'mansion_exterior', letterbox: 16, draw(g) {
      g.fillStyle = 'rgba(12,10,22,.55)'; g.fillRect(0, 0, 640, 360);
    } });
    S.music('ominous');
    try { await S.wait(1.8); } finally { h.close(); S.letterbox(false); }
    S.mark('ch10_mansion_glimpse');
    await S.narrate('……尖顶。铁栏杆。');
    // 尼罗河边：一个孩子蹲下来给伊奇包前腿（白绷带像素）
    const b = await T.showScene(S, { bg: 'cairo_day', letterbox: 16, parts: [
      { kind: 'sprite', cid: 'iggy', anim: 'down', x: 190, y: 168, scale: 2 },
      { kind: 'sprite', cid: 'npc_kid', anim: 'idle', x: 150, y: 166, scale: 2, flip: true }], draw(g) {
      g.fillStyle = '#eef2f8'; g.fillRect(200, 158, 10, 4);
    } });
    try {
      await S.wait(.6);
      await S.say('npc_kid', '……你受伤了？别怕，我帮你包好。', { name: '孩子' });
      await X.give(S, 'ch10_bandage');
      await S.narrate('伊奇记住了那栋馆的位置。');
    } finally { b.close(); S.letterbox(false); }
  }

  // ================================================================ 10-14 第 48 天：DIO 的馆
  async function mansion(S) {
    S.party(crew, { leader: 'iggy' });
    // 馆外背景在第 11 章的背景包里（packs.json），从选章直接进第 10 章时还没插进页面：先加载再换图（同第 1 章结尾预载第 2 章）
    await G.res.loadPack('bg_ch11');
    const arr = ME('arrive'), gate = ME('gate');
    await S.setStage('mansion_ext_ch11', { x: arr[0] + 30, y: footY('mansion_ext_ch11', arr[1]), music: 'ominous' });
    const ig = S.player;
    // 伊奇一瘸一拐走到铁门前（@gate）停下
    if (ig) { ig.x = arr[0]; ig.facing = 1; await S.walk(ig, gate[0] - 12, footY('mansion_ext_ch11', arr[1]), { speed: 26, anim: 'limp_walk' }); }
    for (const [cid, dx] of [['jotaro', 40], ['joseph', 20], ['avdol', 60], ['polnareff', 80]])
      place(S, cid, gate[0] - 12 - dx, footY('mansion_ext_ch11', arr[1]), 1);
    await S.narrate('第四十八天。伊奇带着众人，找到了 DIO 的馆。');
    await S.say('joseph', '……就是这里。念写里的屋顶。');
    await S.say('avdol', '伊奇……你是怎么找到的？');
    await S.say(null, '（伊奇别过头，嚼起了口香糖。）');
    await S.say('jotaro', '……明天。太阳最高的时候，进去。');
    S.mark('ch10_mansion');
    await M.end(S, 'ch10_complete');
  }

  // ================================================================ 本章入口
  G.STORY.ch10 = async S => {
    T.resetCounters();
    for (const k of ['ch10Bet', 'ch10Cairo', 'ch10North', 'ch10QuizDone', 'ch10QuizGo', 'mansionPhoto', 'mansionBird',
      'mansionScent', 'darbySweat', 'darbyCheatFound', 'ch10End', 'ch10Prophecy1', 'ch10Prophecy2', 'ch10Prophecy3',
      'ch10PetshopStreet', 'ch10PetshopSewer', 'ch10CatPick']) delete F()[k];
    await S.run(async s => {
      await opening(s);                                          // 10-01 篇章卡 + 航线
      await cafeArrive(s); });                                   // 10-02 咖啡馆
    await cafeExplore(S, false);
    await S.run(async s => { await catBet(s); await cheatBet(s); await pokerScene(s); });   // 10-03 ~ 10-06
    await cafeExplore(S, true);
    await S.run(async s => { await cairoIntro(s); });          // 10-07
    await cairoExplore(S);
    await S.run(async s => {
      await rooftop(s); await flashback(s); await prophecies(s);   // 10-08 ~ 10-10
      await holhorseRetire(s); await falconIntro(s);               // 10-11
      await birdFight(s, 'cairo_day_ch10', 1500, true);
      await sewerEnter(s);
      await birdFight(s, 'sewer_ch10', 750, false);                // 10-12
      await iggyRemembers(s); await mansion(s);                    // 10-13 ~ 10-14
    });
  };

  // ================================================================ 单战入口（开发调参 G.DEV / 标题「挑战」）
  G.DEV = G.DEV || {};
  G.DEV.ch10Prophecy = async S => {
    S.party(['iggy', 'polnareff'], { leader: 'iggy' });
    await S.setStage('cairo_day_ch10', { x: CD('crossroad')[0] - 280, y: 160, music: 'battle_egypt' });
    await S.run(async s => { await prophecies(s); });
  };
  G.DEV.ch10Horus = async S => {
    S.party(['iggy'], { leader: 'iggy' });
    await PetShopSrc.setup(S);
    await S.setStage('cairo_day_ch10', { x: CD('crossroad')[0] - 260, y: 160, music: 'battle_egypt' });
    await S.run(async s => { await PetShopSrc.run(s, { trial: false, wrap: q => q }); });
  };
  // 扑克不做挑战（选项赌局、不评价）
  X.challenge({ id: 'b22_prophecy1', chapter: 'ch10', title: 'VS 皇帝 + 托特神（伊奇 / 波鲁纳雷夫）', par: 90, run: S => G.DEV.ch10Prophecy(S) });
  X.challenge({ id: 'b23a_petshop', chapter: 'ch10', title: 'VS 荷鲁斯神（伊奇）', par: 90, run: S => G.DEV.ch10Horus(S) });
  // 星尘试炼第 15 关（两段连打；试炼自己设队伍，工厂里不碰 S.party）
  G.TRIAL_SRC['b23a_petshop'] = PetShopSrc;
  // 战斗录屏工具（tools\dev\full\rb_dev_late.py 的 birds / prophecy 入口）和后面章节借用的小游戏函数：
  //   这里必须导出，脚本重写时别删（rb_dev_late 直接调 G.LATE.ch10.birdFight / .prophecy）
  G.LATE.ch10 = { catchCheat, poker, prophecy, birdFight };

  Object.assign(P, {
    sewerEnter,
  });
  for (const link of P.links) link();
})();
