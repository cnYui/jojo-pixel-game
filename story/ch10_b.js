// ch10.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch10 || (window.JOJO_PARTS.ch10 = { links: [] });
  const {
    G, W, L, T, M, X, F, crew, pick, snd, amb, CA, CD, SW, footY, place, sit, act, soul, poker,
    pokerReveal, petshopSpec,
  } = P;
  // 后面几份里的名字，最后一份装完时接上。
  let sewerEnter;
  P.links.push(() => ({
    sewerEnter,
  } = P));

  async function birdFight(S, stage, hp, first, o = { trial: false, wrap: s => s }) {
    await S.setStage(stage, { x: first ? 380 : SW('arrive')[0] + 20, y: first ? 160 : footY('sewer_ch10', SW('arrive')[1]) });
    const seg = { remaining: 0 };
    await S.fight(o.wrap(petshopSpec(S, first, hp, o, seg)));
    F()[first ? 'ch10PetshopStreet' : 'ch10PetshopSewer'] = true;   // 章末自检：两段各打完一次
    return seg.remaining;
  }
  // 星尘试炼：街道 1500 → 磨到 750 切下水道（剩余血继承）。剧情里两段之间的下水道过场（钻栅栏 / 提示）
  //   不带进试炼，只保留换图和战斗；每次进关先把霜冻复位，免得上一轮冻掉的平台留到下一轮。
  const PetShopSrc = {
    chapter: 'ch10', pack: '_ch10',
    setup: async S => {
      await M.ensureBg('_ch10');
      S.state('frost', 0);
    },
    run: async (S, o) => {
      await PetShopSrc.setup(S);
      const remain = await birdFight(S, 'cairo_day_ch10', 1500, true, o);
      // 剧情里钻排水口的过场（走过去 / 淡出 / 提示）保留；试炼只换图，不带过场
      if (!o.trial) await sewerEnter(S);
      await birdFight(S, 'sewer_ch10', remain > 0 ? remain : 750, false, o);
    },
  };

  // ================================================================ 10-01 篇章卡与航线（过场）
  async function opening(S) {
    await S.chapterCard('ch10');
    S.party(crew, { leader: 'polnareff' });
    await S.setStage('map_ch10', { x: 100, y: 160, music: 'travel' });
    await S.route(['卢克索', '开罗郊外'], { vehicle: 'car', day: 36, left: 15,
      history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西', '卡拉奇', '阿拉伯沙漠', '红海', '卢克索'] });
  }

  // ================================================================ 10-02 郊外的咖啡馆（过场）
  async function cafeArrive(S) {
    const st = G.STAGES.cafe_ch10;
    st.props = []; st.npcs = []; st.hotspots = []; st.triggers = []; st.onLook = null;
    const door = CA('door'), seat = CA('seat_right');
    S.party(crew, { leader: 'polnareff' });
    await S.setStage('cafe_ch10', { x: door[0] + 60, y: footY('cafe_ch10', door[1]), music: 'tension' });
    amb(S, 'fan_loop', 'wind_loop', .08);
    S.state('bar', 1);   // 老板站在吧台后：吧台前沿画到人前面
    for (const [cid, dx] of [['polnareff', 60], ['joseph', 40], ['jotaro', 20], ['avdol', 80], ['iggy', 94]])
      place(S, cid, door[0] + dx, footY('cafe_ch10', door[1]), 1);
    // 达比坐在右侧椅子上朝左（他的 sit 帧自带一截小桌面，朝左才和主牌桌连上）
    const darby = S.spawn('darby', seat[0], footY('cafe_ch10', seat[1]), { id: 'darby', name: '丹尼尔·J·达比', team: 'npc', facing: -1 });
    if (darby) S.pose(darby, 'sit', { freeze: 0 });
    // 发牌小哥站在牌桌后面（y 127）：前景牌桌按 fgDepth 148 盖住他下半身，只露头和肩
    S.spawn('npc_dealer', CA('dealer')[0], CA('dealer')[1], { id: 'dealer', name: '发牌小哥', team: 'npc', facing: 1 });
    S.spawn('npc_cat', CA('cat')[0], CA('cat')[1], { id: 'bet_cat', name: '猫', team: 'npc', facing: 1 });
    S.spawn('npc_townsfolk', CA('bar')[0], CA('bar')[1], { id: 'boss', name: '老板', team: 'npc', facing: -1 });
    // 桌上的筹码 / 牌：depth ≥ 149，不然会被前景牌桌（地图 fgDepth 148）整个盖住
    const chipsAt = CA('chips');
    for (let i = 0; i < 3; i++) S.prop({ type: 'sprite', sprite: 'chip', x: chipsAt[0] + i - 1, y: chipsAt[1] + 8 - i, frame: i % 2, depth: 149 });
    S.prop({ type: 'sprite', sprite: 'card', x: chipsAt[0] - 16, y: chipsAt[1] + 12, frame: 0, depth: 149 });
    S.prop({ type: 'sprite', sprite: 'card', x: chipsAt[0] + 22, y: chipsAt[1] + 13, frame: 0, depth: 149 });
    S.location('cairo_outskirts');
    await S.narrate('第三十六天，开罗郊外。听说这家咖啡馆里，有个人知道那栋馆在哪里。');
    // 名牌放左上（后面紧跟底部对话框，默认 y 264 会被对话框盖住）；先等地点卡收走，两张卡不叠在同一个角
    await S.until(() => !G.uifx.cards.some(k => k.kind === 'loc'));
    S.nameCard('darby', { y: 24 });
    await S.say('darby', '欢迎。我是丹尼尔·J·达比。……你们在找一栋房子，对吧？');
    S.mark('ch10_darby');
  }

  // 咖啡馆的自由走动（10-02 与 10-06 共用；after = 赌局之后）
  function setupCafe(S, after) {
    const st = G.STAGES.cafe_ch10;
    st.props = []; st.npcs = []; st.hotspots = []; st.triggers = [];
    const chips = CA('chips'), seat = CA('seat_right'), window = CA('window'), painting = CA('painting');
    const boss = S.actor('boss');
    const bossTalk = async s => s.say('npc_townsfolk', pick('c10boss', ['……要喝什么？', '那个人在这里坐了一个星期了。每天都在等人。']),
      { name: '老板', actor: boss });
    // 老板是第一段过场里 spawn 出来的，自由走动不再重建地图（不重新 setStage），
    //   所以搭话要直接挂在现有角色上；只写进 st.npcs 的话，得等下次换图才会生成带 talk 的 NPC
    if (boss) { boss.talk = bossTalk; boss.label = '老板'; boss.name = '老板'; }
    st.npcs = boss ? [T.npc('npc_townsfolk', 'boss', boss.x, boss.y, { facing: -1, label: '老板', name: '老板', talk: bossTalk })] : [];
    const H = (id, x, label, tags, use, look, y = 160) => ({ id, x, y, label, tags, r: 24, ry: 90, use, look });
    st.hotspots = [
      H('cafe_window', window[0], '窗户', [], async (S, h, p) => S.say(p.cid, '窗外是沙漠，再远一点，就是开罗。')),
      H('cafe_painting', painting[0], '墙上的画', ['life', 'detail'],
        async (S, h, p) => S.say(p.cid, T.by(p, {
          avdol: '……画的是天平和羽毛。奥西里斯的审判。', _: '一幅褪色的画：一架天平，一边放着心脏，一边放着羽毛。' })),
        async (S, h, p) => S.say(p.cid, '阿布德尔：画的是天平和羽毛。奥西里斯的审判。')),
      H('cafe_cat', CA('cat')[0], '猫的窝', [], async (S, h, p) => {
        if (p.cid === 'joseph') return S.say('joseph', '这猫看起来比我们都悠闲。');
        if (p.cid === 'iggy') return S.say(null, '（伊奇和猫对视了三秒，各自转开了头。）');
        return S.say(p.cid, '一只花猫蜷在篮子里。');
      }),
      after ? H('cafe_darby', seat[0] - 30, '达比', [], async (S, h, p) => S.say('darby', '……啊……啊……'))
        : H('cafe_darby', seat[0] - 30, '坐下（达比）', ['life'], async S => { F().ch10Bet = true; },
          async S => S.say('avdol', '……他身边的筹码，每一枚都有一点点生命的气息。')),
    ];
    if (!after) {
      st.hotspots.push(H('cafe_dealer', CA('dealer_talk')[0], '发牌小哥', [], async (S, h, p) => {
        if (p.cid === 'iggy') { await S.say(null, '（小哥往后缩了一下。）'); return S.say('npc_dealer', '……狗不能上桌。'); }
        return S.say('npc_dealer', pick('c10dealer', ['……请坐。', '……']));
      }));
      st.hotspots.push(H('cafe_chips', chips[0], '桌上的筹码', ['nensha', 'detail'],
        async S => S.say(null, '桌上摞着一叠筹码，每一枚都磨得发亮。'),
        async S => { await S.say('joseph', '……照片里的筹码上，隐约有人脸？'); }));
    } else {
      // 赌局之后：发牌小哥已经跑了
      const dl = S.actor('dealer'); if (dl) dl.remove = true;
      // 赌局之后：筹码变成纪念品点（要会念写的人 U 才看得见）
      st.hotspots.push(X.hot('ch10_empty_chip', chips[0], footY('cafe_ch10', 160), { look: ['nensha'],
        found: async S => S.say('joseph', '……照片里，这枚筹码已经空了。') }));
      st.hotspots.push(H('cafe_door', CA('door')[0], '门（去开罗）', null,
        async S => { F().ch10Cairo = true; }));
    }
    st.onLook = async (S, p) => S.say(p.cid, T.by(p, {
      iggy: '（伊奇嗅了嗅，皱起鼻子：烟草和咖啡的味道。）', _: '……很安静。' }));
  }

  async function cafeExplore(S, after) {
    setupCafe(S, after);
    // setupCafe 改的是地图定义（G.STAGES），而活地图是 setStage 时拷贝出来的：把调查点搬到活地图上，
    // 不然自由走动时一个 E 点也没有（坐不到达比对面 = 卡死）
    if (W.stage && W.stage.id === 'cafe_ch10') {
      const def = G.STAGES.cafe_ch10;
      W.stage.hotspots = (def.hotspots || []).map(h => Object.assign({}, h));
      W.stage.onLook = def.onLook;
    }
    if (!after) {
      place(S, 'polnareff', CA('door')[0] + 60, footY('cafe_ch10', CA('door')[1]), 1);
      place(S, 'jotaro', CA('door')[0] + 20, footY('cafe_ch10', CA('door')[1]), 1);
      place(S, 'joseph', CA('door')[0] + 40, footY('cafe_ch10', CA('door')[1]), 1);
      place(S, 'avdol', CA('door')[0] + 80, footY('cafe_ch10', CA('door')[1]), 1);
      place(S, 'iggy', CA('door')[0] + 94, footY('cafe_ch10', CA('door')[1]), 1);
      T.memberTalk({
        joseph: async s => s.say('joseph', pick('c10tj', ['赌徒……我年轻的时候也赌过几把。', '别被他牵着鼻子走。'])),
        avdol: async s => s.say('avdol', pick('c10ta', ['这个人身上……有替身的气息。', '小心他说的每一句话。'])),
        polnareff: async s => s.say('polnareff', pick('c10tp', ['赌就赌！我可没那么容易输！', '他知道馆在哪里，那就赢下来！'])),
        iggy: s => s.say(null, '（伊奇趴在门口，不肯进来。）'),
        jotaro: async s => s.say('jotaro', pick('c10tt', ['……', '……他在笑。'])),
      });
      S.free(true);
      S.hint('咖啡馆：E 调查、搭话；准备好了就坐到达比对面。', 8);
      T.goal(S, { x: CA('seat_right')[0] - 30, y: footY('cafe_ch10', CA('seat_right')[1]) - 44, label: '达比', delay: 40, every: 25,
        done: () => !!F().ch10Bet, text: '那个赌徒在等你们坐下。' });
      await S.until(() => !!F().ch10Bet && !S.busy);
    } else {
      place(S, 'jotaro', CA('door')[0] + 40, footY('cafe_ch10', CA('door')[1]), 1);
      place(S, 'joseph', CA('door')[0] + 20, footY('cafe_ch10', CA('door')[1]), 1);
      place(S, 'avdol', CA('door')[0] + 60, footY('cafe_ch10', CA('door')[1]), 1);
      place(S, 'polnareff', CA('door')[0] + 80, footY('cafe_ch10', CA('door')[1]), 1);
      place(S, 'iggy', CA('door')[0] + 96, footY('cafe_ch10', CA('door')[1]), 1);
      T.memberTalk({});
      S.free(true);
      S.hint('出门去开罗。', 6);
      T.goal(S, { x: CA('door')[0], y: footY('cafe_ch10', CA('door')[1]) - 44, label: '门', delay: 20, every: 20,
        done: () => !!F().ch10Cairo, text: '出门去开罗。' });
      await S.until(() => !!F().ch10Cairo && !S.busy);
    }
    S.free(false);
  }

  // ================================================================ 10-03 回合 1：猫先吃哪块肉（必输）
  async function catBet(S) {
    S.mark('ch10_cat_bet');
    const seat = CA('seat_left'), meat = CA('meat');
    let eaten = -1;   // 被吃掉的那块肉：画的时候跳过它
    const pol = sit(S, 'polnareff', seat[0], seat[1], 1);
    for (const [cid, dx] of [['joseph', -20], ['jotaro', 0], ['avdol', 18], ['iggy', 36]])
      place(S, cid, seat[0] + dx, footY('cafe_ch10', 168), 1);
    // 三块肉（剧情画的小肉块）；吃完就撤掉，不然一直到赌局结束都摆在桌上
    const meatPx = L.pixel(P => {
      for (let n = 0; n < meat.length; n++) {
        if (n === eaten) continue;
        G.px.rect(P, meat[n][0] - G.cam.x, meat[n][1] - 4, 7, 4, '#bd795b');
      }
    });
    // 猫被老板抱到中间那块肉前面
    const cat = S.actor('bet_cat');
    if (cat) { cat.visible = true; cat.hold = false; cat.facing = -1; cat.x = meat[1][0] - 30; cat.y = footY('cafe_ch10', meat[1][1]); }
    await S.say('joseph', '你是九荣神的人吧。');
    await S.say('darby', '我只是个赌徒。想知道那栋房子在哪里——就跟我赌一把。赌注嘛……灵魂。');
    await S.say('polnareff', '灵魂？哈，有意思！那就赌——那只猫，先吃哪块肉！');
    await S.say('darby', '好啊。你先选。');
    const i = await S.choice(['左边的肉', '中间的肉', '右边的肉'], '猫会先吃哪块？');
    // 猫绕过他选的那块，吃了另一块
    const other = (i + 1) % 3;
    eaten = other;
    if (cat) {
      await S.walk(cat, meat[other][0], footY('cafe_ch10', meat[other][1]), { speed: 42, anim: 'walk' });
      cat.play('eat', { restart: true });
    }
    snd('cat_meow', null, { vol: .4 });   // cat_meow 已在音效包里，不需要备胎名
    S.mark('ch10_cat');
    await S.wait(.8);
    if (cat) cat.remove = true;
    if (meatPx) meatPx.remove = true;   // 肉收走：后面两回合桌上不该还摆着肉
    await S.say('darby', '你的选择，我早就知道了。');
    await S.say('polnareff', '这、这不可能——');
    await soul(S, 'polnareff', 0);
    S.mark('ch10_soul_pol');
    // 波鲁纳雷夫伏在桌上不动：队伍条里他的头像灰掉（筹码图标用灰头像代替，交付记录里写明）
    if (pol) S.pose(pol, 'down', { freeze: 0 });
    S.leave('polnareff', { look: 'gray' });
    await S.say('avdol', '波鲁纳雷夫！');
    await S.say('darby', '下一位？');
  }

  // ================================================================ 10-04 回合 2：揭穿出千（必输）
  async function cheatBet(S) {
    S.mark('ch10_joseph_cheat');
    S.setLeader('joseph', { force: true });
    sit(S, 'joseph', CA('seat_left')[0], CA('seat_left')[1], 1);
    await S.say('joseph', '……你出千了。这一把，我一定会揭穿你。');
    await S.say('darby', '请便。被识破的出千才叫出千。');
    // 达比洗牌、发牌小哥发牌：两人的手各动 2 s
    const dealer = S.actor('dealer'), darby = S.actor('darby');
    await S.animate(2, k => {
      if (dealer) dealer.x = CA('dealer')[0] + Math.sin(k * 22) * 6;
      if (darby) darby.frame = Math.floor(k * 12) % 2;
    });
    if (dealer) dealer.x = CA('dealer')[0];
    const i = await S.choice(['发牌小哥', '袖口藏牌', '洗牌手法'], '揭穿一次出千');
    F().darbyCheatFound = i === 0;
    if (i === 0) {
      await S.say('joseph', '是你！发牌的那个小鬼！');
      if (dealer) act(dealer, 'shock', 700);
      await S.say('darby', '……猜对了一半。');
    } else if (i === 1) {
      await S.say(null, '（达比抖了抖袖子：什么都没有。）');
      await S.say('darby', '袖口？请看。');
    } else {
      await S.say('darby', '我洗牌的时候，你一直盯着。……看到什么了吗？');
    }
    await S.say('darby', '可惜——我在你看不到的地方，又出了一次千。');
    await S.say('joseph', 'OH MY GOD……承太郎……这家伙……！');
    await soul(S, 'joseph', 1);
    S.mark('ch10_soul_jo');
    S.leave('joseph', { look: 'gray' });
  }

  // ================================================================ 10-05 / 10-06 扑克与开牌
  async function pokerScene(S) {
    S.mark('ch10_poker');
    S.setLeader('jotaro', { force: true });
    // 脚本 10-05 的顺序：先把“我来 / 赌什么 / 两个灵魂”说完，再放神名卡和 VS 卡
    await S.say('jotaro', '……我来。');
    await S.say('darby', '你？好啊。这次赌什么？');
    await S.say('jotaro', '两个灵魂。……再加上我的。');
    await S.title('god_osiris');
    // 直接放的 VS 卡退场时会自动挂左上角小标签（S.fight 结束时才摘）；赌局有自己的顶栏，放完就摘掉
    await S.vs({ key: 'osiris', hero: 'jotaro', enemy: { cid: 'darby', anim: 'sit', scale: 2 } }); G.uifx.vsTag(null);
    await poker(S);
    await S.say('jotaro', '开牌啊。你不是赌上了一切吗？');
    await S.say('darby', '啊……啊……', { expr: 'sweat' });
    await pokerReveal(S);
    S.mark('ch10_reveal');
    // 灵魂回来：队伍恢复
    S.party(crew, { leader: 'jotaro' });
    await S.say('joseph', '……承太郎！你的牌……一对都没有啊！');
    await S.say('jotaro', '……他输给了他自己。');
    await S.say('polnareff', 'Mon dieu……我还以为要在筹码里过一辈子了。');
    await S.say('avdol', '那么——房子在哪里？');
    await S.narrate('达比抱着空筹码，不回答。');
    await S.say('joseph', '……看来，只能自己去找了。');
    const darby = S.actor('darby');
    if (darby) S.pose(darby, 'sit', { freeze: 0 });
  }

  // ================================================================ 10-07 开罗（航线 → 自由走动）
  async function cairoIntro(S) {
    // 注意：setStage 的 fade:false 会连「淡入」一起跳过。前面已经 fadeOut 到全黑时再写 fade:false，
    //   画面就永远是黑的（对白、卡片都罩在黑幕下面，玩家只看得到黑屏）。所以这里交给 setStage 自己淡入。
    await S.fadeOut(.4);
    await S.setStage('map_ch10', { x: 100, y: 160, music: 'travel' });
    await S.route(['开罗郊外', '开罗'], { vehicle: 'car', day: 40, left: 11,
      history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西', '卡拉奇', '阿拉伯沙漠', '红海', '卢克索'] });
    const ar = CD('arrive');
    S.party(crew, { leader: 'jotaro' });
    await S.setStage('cairo_day_ch10', { x: ar[0] + 20, y: footY('cairo_day_ch10', ar[1]), music: 'daily' });
    amb(S, 'bazaar_loop', null, .18);
    for (const [cid, dx] of [['jotaro', 20], ['joseph', 40], ['avdol', 60], ['polnareff', 80], ['iggy', 4]])
      place(S, cid, ar[0] + dx, footY('cairo_day_ch10', ar[1]), 1);
    // 镜子摊和油桶是街景的一部分（第 22 战用同一套位置）
    T.prop(S, 'mirror_stand', CD('mirror_stand')[0], footY('cairo_day_ch10', CD('mirror_stand')[1]), { id: 'street_mirror' });
    T.prop(S, 'oil_drum', CD('oil_drum')[0], footY('cairo_day_ch10', CD('oil_drum')[1]), { id: 'street_drum' });
    S.location('cairo');
    await S.narrate('第四十天。开罗。拿着照片问遍了整条街，没有一个人认得那栋房子。');
    await S.say('joseph', '……念写只拍得到一角。这样下去，荷莉她——');
    await S.say('avdol', '乔斯达先生，别急。线索一定就在附近。');
    S.mark('ch10_cairo_search');
  }

  function setupCairo(S) {
    const st = G.STAGES.cairo_day_ch10;
    st.props = []; st.npcs = []; st.hotspots = []; st.triggers = [];
    const H = (id, x, label, tags, use, look, y = 160) => ({ id, x, y, label, tags, r: 24, ry: 90, use, look });
    const gy = y => footY('cairo_day_ch10', y);
    st.npcs = [
      T.npc('npc_dealer', 'bakery', CD('bakery')[0], gy(CD('bakery')[1]), { facing: -1, label: '卖烤饼的', name: '卖烤饼的',
        talk: async s => s.say('npc_dealer', pick('c10bakery', ['这个屋顶？没见过。来块烤饼吗？', '刚出炉的！']), { name: '卖烤饼的' }) }),
      T.npc('npc_townsfolk', 'asker', CD('asker')[0], gy(CD('asker')[1]), { facing: -1, label: '问路的人', name: '问路的人',
        talk: async s => s.say('npc_townsfolk', pick('c10asker', ['你们也在找这栋房子？……我找了三天了，没人认得。', '奇怪，明明有人说就在开罗。']), { name: '问路的人' }) }),
      T.npc('npc_townsfolk', 'hotel', CD('hotel')[0], gy(CD('hotel')[1]), { facing: -1, label: '旅馆老板', name: '旅馆老板',
        talk: async s => s.say('npc_townsfolk', pick('c10hotel', ['这栋房子？没见过。', '你们住几晚？房间还有。']), { name: '旅馆老板' }) }),
      T.npc('npc_kid', 'kids', CD('kids')[0], gy(CD('kids')[1]), { facing: -1, label: '小孩们', name: '小孩',
        talk: async s => s.say('npc_kid', pick('c10kids', ['外国人！有口香糖吗？', '那只狗是你们的？']), { name: '小孩' }) }),
    ];
    st.hotspots = [
      // 三条线索：屋檐（鸟）、路牌（照片）、转角楼（气味）
      H('clue_bird', CD('hotel')[0] + 22, '旅馆的屋檐', ['life'], async S => S.say(null, '屋檐上停着一只鸟。'),
        async S => { F().mansionBird = true; await S.say('avdol', '这条街上……有一只鸟一直在盯着我们。不是普通的鸟。'); }, gy(CD('hotel_roof')[1])),
      // 路牌兼任推理入口：三条线索齐了、地图还没圈对时按 E 重新摊开地图（脚本 10-07 的补救入口）
      H('clue_photo', CD('road_sign')[0], '路牌', ['nensha'], async S => {
        if (F().mansionPhoto && F().mansionBird && F().mansionScent && !F().ch10North) { F().ch10QuizGo = true; return; }
        await S.say(null, '路牌上写着阿拉伯文和英文。');
      }, async S => { F().mansionPhoto = true; await S.say('joseph', '……屋顶的一角。尖顶，铁栏杆。这条线索还不够。'); }),
      H('clue_scent', CD('corner')[0], '转角楼', ['scent'], async S => S.say(null, '一栋转角的老楼。'),
        async S => { F().mansionScent = true; await S.say(null, '（气味线从伊奇鼻尖一直延伸到画面右上——城北。）'); await S.narrate('气味一直延伸到城北。'); }),
      H('cairo_mirror', CD('mirror_stand')[0], '镜子摊', [], async S => S.say(null, '卖镜子的摊子，镜子立在木架上，可以转。')),
      H('cairo_fruit', CD('fruit_stand')[0], '水果摊', [], async S => S.say(null, '西瓜、石榴、无花果。')),
      H('cairo_drum', CD('oil_drum')[0], '油桶', [], async S => S.say(null, '路边一只油桶，桶底在漏油。')),
      H('cairo_cross', CD('crossroad')[0], '路口', [], async S => S.say(null, '四条路在这里交汇。')),
      H('cairo_alley', CD('alley')[0], '窄巷', [], async S => S.say(null, '窄巷里晾着衣服。')),
      // 排水口是伏笔（不设旗标）
      H('cairo_grate', CD('sewer_grate')[0], '排水口栅栏', ['scent'], async S => S.say(null, '路边的排水口，铁栅栏锈住了。'),
        async S => { await S.say(null, '（伊奇对着栅栏嗅了嗅，背上的毛竖了起来。）'); await S.narrate('下水道里有奇怪的味道。'); }),
      H('cairo_exit', CD('exit')[0], '往城北', null,
        async S => { F().ch10North = true; }),
    ];
    st.onLook = async (S, p) => S.say(p.cid, T.by(p, {
      iggy: '（伊奇抬头嗅了嗅：香料、尘土……还有一点点，鸟的味道。）', _: '……人太多了。' }));
  }

  Object.assign(P, {
    birdFight, PetShopSrc, opening, cafeArrive, cafeExplore, catBet, cheatBet, pokerScene,
    cairoIntro, setupCairo,
  });
})();
