// ch05.js 按顺序拆成 3 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch05 || (window.JOJO_PARTS.ch05 = { links: [] });
  const {
    G, J, T, F, X, lines, pick, sayBy, amb, calmStands, follow, MR, FT, EI, KS, BR, fitStage, footY,
    roll, place, party, wheelSpec, justiceSpec, roadIntro, cliffBattle, anneFarewell, memberTalkFog,
    setupFog, memberTalkInn,
  } = P;

  function setupInn() {
    const st = G.STAGES.inn_ch5;
    st.props = []; st.triggers = [];
    // 恩雅一开始站在柜台后面（counter_behind + 前景柜台 key counter 挡住下半身），打过招呼再从柜台后面走出来
    st.state = Object.assign({}, st.state, { fog: 0, counter: 1 });
    const [gx, gy] = EI('guest'), [cx, cy] = EI('counter_behind');
    st.npcs = [
      T.npc('holhorse', 'inn_guest', gx, footY('inn_ch5', gy), { facing: 1, label: '沙发上的住客', name: '荷尔·荷斯', talk: async S => {
        await S.say('holhorse', pick('c5inHH', ['……别看我。我只是住店的。', '劝你们一句：这家店的厕所，最好别去。']), { name: '荷尔·荷斯', actor: S.actor('inn_guest') });
      } }),
      T.npc('enya', 'inn_host', cx, cy, { facing: -1, label: '恩雅婆婆', name: '恩雅婆婆', talk: async S => {
        await S.say('enya', pick('c5inEn', ['嘿嘿……客人，住几晚都行。房钱嘛，好说好说。', '楼上的房间都空着。……都空着哟。']), { name: '恩雅婆婆', actor: S.actor('inn_host') });
      } }),
    ];
    const H = (id, k, label, tags, use, look, o = {}) => { const v = EI(k); return J.hot(id, v[0], footY('inn_ch5', v[1] + 8), label, tags, use, look, Object.assign({ ly: v[1] - 28, r: 20 }, o)); };
    st.hotspots = [
      H('coat', 'coat', '衣帽架', [], async (S, h, p) => sayBy(S, p, { joseph: '挂着好几顶帽子……主人们都去哪儿了？', _: '衣帽架上挂满了旧帽子和外套。' })),
      H('stairs', 'stairs', '楼梯', [], async (S, h, p) => sayBy(S, p, { kakyoin: '楼上一点声音都没有。', _: '去二楼的楼梯。楼上黑漆漆的。' })),
      H('clock', 'clock', '落地钟', [], async (S, h, p) => sayBy(S, p, { jotaro: '……钟摆不动。可是，听得到滴答声。', _: '钟摆停着，滴答声却从钟里传出来。' }), null, { ly: EI('clock')[1] + 4 }),
      H('register', 'bell', '登记簿', ['detail'],
        async (S, h, p) => { F().ch5Register = true; await S.say(p.cid, '登记簿上的名字……一个不剩，全被划掉了。'); },
        async S => { F().ch5Register = true; await S.say('jotaro', '划掉名字的墨水……是同一支笔，同一天。'); }),
      H('keys', 'keys', '钥匙板', ['cut'],
        async (S, h, p) => S.say(p.cid, X.has('ch5_room13') ? '钥匙全都不见了。……被住进去的人带走了？' : '一排挂钩都空了，只有最上面还挂着一把 13 号房的钥匙。'),
        async (S, h, p) => {
          if (X.has('ch5_room13')) { await S.say('polnareff', '已经拿下来了。……还是别住 13 号房吧。'); return; }
          await S.say('polnareff', '挂得这么高？……银色战车，剑尖一挑——Voilà！');
          await X.give(S, 'ch5_room13', { x: h.x, y: h.y - 40 });
          await S.say('polnareff', '13 号房……听着就不吉利。这个当纪念吧。');
        }, { ly: EI('keys')[1] + 4 }),
      H('deer', 'skull', '鹿头标本', [], async (S, h, p) => sayBy(S, p, { polnareff: '它、它的眼睛刚才是不是动了？！', joseph: '这对鹿角真漂亮……就是眼神有点吓人。', _: '墙上挂着一只鹿头标本，玻璃眼珠亮亮的。' }), null, { ly: EI('skull')[1] + 24 }),
      // 厕所门：波鲁纳雷夫要去厕所（本段的出口）
      H('wc', 'wc_door', '厕所（WC）', [], async S => { F().ch5Wc = true; }),
    ];
    st.onLook = async (S, p) => S.say(p.cid, T.by(p, { kakyoin: '雾钻进来了……顺着地板，往我们脚边爬。', _: '……这屋子里的雾，越来越浓了。' }));
  }
  async function innIntro(S) {
    calmStands(); setupInn();
    await S.setStage('inn_ch5', { x: EI('door')[0] + 20, y: 164, music: 'tension' });
    amb(S, 'wind_loop', 'wind', .09);
    party(S);
    const d0 = EI('door')[0];
    for (const [cid, dx] of [['jotaro', 40], ['joseph', 20], ['kakyoin', 60], ['polnareff', 80]]) place(S, cid, d0 + dx, footY('inn_ch5', 164 + (dx % 3)), 1);
    S.nameCard('enya');
    await S.say('enya', '欢迎、欢迎！远道而来的客人，嘿嘿嘿……先在大堂歇歇脚。', { name: '恩雅婆婆', actor: S.actor('inn_host') });
    await lines(S, [['joseph', '老婆婆一个人照看这么大的旅馆？'], ['polnareff', '啊……抱歉，厕所在哪里？']]);
    // 恩雅从柜台后面绕出来（走到柜台右端再关掉前景柜台，免得她走到一半露出整个身子）
    const host = S.actor('inn_host'), cb = EI('counter_box');
    if (host) {
      await S.say('enya', '嘿嘿……就在楼梯底下，WC。客人请便～', { name: '恩雅婆婆', actor: host });
      await S.walk(host, cb[2] + 4, host.y, { speed: 50 });
      S.state('counter', 0);
      await S.walk(host, EI('counter')[0] + 14, footY('inn_ch5', EI('counter')[1]), { speed: 50 });
      host.facing = -1;
    } else S.state('counter', 0);
    memberTalkInn(); follow();
  }
  // 大堂自由走动：必须在 S.run 外面跑（S.run 里 S.busy 一直为真，E / U 调查全被挡住）
  async function innExplore(S) {
    S.free(true);
    S.hint('在大堂里看看，再陪波鲁纳雷夫去厕所（WC）。', 8);
    const wc = EI('wc_door');
    T.goal(S, { x: wc[0], y: footY('inn_ch5', wc[1] + 8), h: 50, label: 'WC', delay: 30, every: 20, done: () => !!F().ch5Wc, text: '波鲁纳雷夫快憋不住了。' });
    await S.until(() => F().ch5Wc && !S.busy);
    S.free(false);
  }
  async function innWc(S) {
    calmStands();
    const wc = EI('wc_door');
    // 厕所：只有关上的门、黑场、一声水声和「（此处省略）」（规划 §6.4 克制处理）
    const pol = S.actor('polnareff');
    if (pol) { pol.follow = null; await S.walk(pol, wc[0], footY('inn_ch5', wc[1] + 6), { speed: 90 }); pol.visible = false; }
    S.sfx('door', .6);
    await S.fadeOut(.3); S.sfx('water_gush', .5); await S.say(null, '（此处省略）'); await S.fadeIn(.3);
    if (pol) { pol.visible = true; S.pose(pol, 'shock'); }
    await lines(S, [['polnareff', '……我再也不想进这间旅馆了。'], ['polnareff', '手上什么时候划了一道口子？不痛，可是怎么也甩不掉这层雾……'],
      F().ch5PolCut ? ['kakyoin', '是刚才在牌坊那里被铁丝划的？……不对，伤口里在冒雾！'] : ['kakyoin', '伤口里……在冒雾！']]);
    if (pol) S.unpose(pol);
    const enya = S.actor('inn_host');
    if (enya) { enya.talk = null; S.pose(enya, 'cast'); }
    S.state('fog', 1);
    await S.say('enya', '我的儿子……J·凯尔！你们杀了他——就该用身上的每一个洞来还！', { name: '恩雅婆婆', actor: enya });
    await S.say('polnareff', '儿子……难道你是 J·凯尔的母亲？！');
    const sk = EI('skull');
    S.fx('tendrils', { pts: [[[sk[0] - 80, 151], [sk[0] - 40, 100]], [[sk[0] - 30, 149], [sk[0] - 50, 96]]], colour: '#bdcfc9' }, { life: 1 });
    S.standCard('justice');
    await lines(S, [['kakyoin', '她的雾钻进了伤口，所以能把人当成提线木偶。'], ['jotaro', '那就让这团雾，换个地方待着。']]);
    if (enya) enya.remove = true;
    const hh = S.actor('inn_guest'); if (hh) hh.remove = true;
    await S.fight(justiceSpec({ trial: false, wrap: s => s }));
  }
  // 雾散了：街上的“居民”一个个倒下（只写字、不画尸体）；恩雅被绑；荷尔·荷斯说出她是 J·凯尔的母亲，然后往镇外跑
  async function afterJustice(S) {
    calmStands(); party(S);
    const st = fitStage('fog_ch5'); st.npcs = []; st.hotspots = [];
    st.state = Object.assign({}, st.state, { mist: 0, night: 1 });
    const [ix] = FT('inn');
    await S.setStage('fog_ch5', { x: ix - 30, y: 164, music: 'sad' });
    S.state('mist', 0); S.state('night', 1);
    for (const [cid, dx] of [['jotaro', -30], ['joseph', -56], ['kakyoin', 10], ['polnareff', 30]]) place(S, cid, ix + dx, 164, 1);
    await S.say(null, '雾散了。街上那些一直在说“欢迎”的居民，一个接一个，静静地倒了下去。');
    const enya = S.spawn('enya', ix - 4, 166, { id: 'enya_captive', team: 'npc', name: '恩雅婆婆' }); enya.standReact = false; enya.talk = null; S.pose(enya, 'down');
    const hh = S.spawn('holhorse', ix + 60, 164, { id: 'holhorse_flees', team: 'npc', name: '荷尔·荷斯' }); hh.facing = -1; hh.standReact = false; hh.talk = null;
    await lines(S, [['holhorse', '……那位婆婆，是 J·凯尔的母亲。她从头到尾，都是冲着你们来报仇的。'],
      ['joseph', '先带她离开。我们还需要知道 DIO 的替身究竟是什么。'], ['enya', 'DIO 大人……不会输的……嘿嘿……']]);
    await S.say('holhorse', '那么，我就——先走一步啦！');
    hh.facing = 1;
    const ch = await S.choice(['放他走', '追'], '荷尔·荷斯往镇外跑');
    if (ch === 1) {
      const pol = S.actor('polnareff');
      S.walk(hh, ix + 220, 164, { speed: 170, anim: 'flee' }).catch(G.cancelIgnore);
      if (pol) await S.walk(pol, ix + 120, 164, { speed: 150, anim: 'walk' });
      await S.say('holhorse', '当 No.2……就是要跑得快！');
      await S.wait(.4);
      await S.say('polnareff', '……哈、哈……那家伙，逃跑的时候比谁都快！');
    } else {
      S.walk(hh, ix + 220, 164, { speed: 150, anim: 'flee' }).catch(G.cancelIgnore);
      await S.wait(.8);
      await S.say('polnareff', '……又让这家伙跑了。');
    }
    hh.remove = true;
    await S.say('jotaro', '……走吧。去卡拉奇。');
    await S.setStage('map_ch5', { x: 100, y: 160, music: 'travel' });
    await S.route(['瓦拉纳西', '卡拉奇'], { vehicle: 'car', day: 15, left: 36, history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西'] });
  }

  // ================================================================ 卡拉奇街市（karachi_ch5，karachi_street 640 宽）
  //   自由走动：水果摊（买芒果）、茶摊（拉茶小游戏）、手镯摊（砍价小游戏 → 纪念品）、屋檐下的女孩、排水沟、花纹巴士、停车位的吉普、
  //   被绑着的恩雅；去问路 → 斯蒂利·丹。
  function memberTalkKarachi() {
    T.memberTalk({
      joseph: async S => S.say('joseph', pick('c5kaJo', ['卡拉奇！港口城市，什么都买得到。', '芒果我请客！……别都挑最大的。'])),
      kakyoin: async S => S.say('kakyoin', pick('c5kaKa', ['恩雅还在我们手上。别以为换了城市，就没有替身使者。', '这么热闹的地方，最容易混进人。'])),
      polnareff: async S => S.say('polnareff', pick('c5kaPo', ['这里总算有人正常说话了。', '那边的巴士画得真花……比我的发型还显眼。'])),
      jotaro: async S => S.say('jotaro', pick('c5kaJt', ['……吵。', '……'])),
    });
  }
  // 拉茶：茶摊老板把热茶从高处倒进杯子；看准时机按 J（不影响剧情，只是好玩）
  //   5-12：每次 timing 时在茶摊上方画茶线——壶在 @tea 上方 34 px、杯在 @tea 上方 6 px，
  //   棕色竖线长度随 QTE 进度（q.m）从 0 拉满；成功后杯口一团白泡沫，0.6 s 消失。
  function chaiLine(S) {
    const t = KS('tea');
    return G.MID.pixel('ch5_chai_line', P => {
      const q = G.ui.qte, k = q && q.type === 'timing' ? G.clamp(q.m || 0, 0, 1) : 0;
      const x = Math.round(t[0] - (G.cam.x || 0)), y = Math.round(footY('karachi_ch5', t[1]));
      G.px.rect(P, x - 7, y - 40, 14, 9, '#c9c3b4');        // 壶身
      G.px.rect(P, x - 5, y - 37, 10, 6, '#8a5a2e');         // 壶里的茶
      G.px.rect(P, x - 5, y - 8, 11, 8, '#efe8d8');          // 杯
      G.px.rect(P, x - 5, y - 8, 11, 1, '#c8bfa8');
      if (k > 0) G.px.rect(P, x, y - 31, 1, Math.round(23 * k), '#8a5a2e');
    });
  }
  function chaiFoam(S) {
    const t = KS('tea');
    const p = G.MID.pixel('ch5_chai_foam', P => {
      const x = Math.round(t[0] - (G.cam.x || 0)), y = Math.round(footY('karachi_ch5', t[1]));
      G.px.disc(P, x - 2, y - 9, 2, '#fffef4', .9); G.px.disc(P, x + 2, y - 10, 2, '#fffef4', .9);
      G.px.disc(P, x, y - 12, 1, '#fffef4', .8);
    });
    G.defer(.6, () => S.unprop(p));
  }
  async function chaiGame(S, p) {
    const vend = S.actor('karachi_chai');
    const sayV = t => S.say('npc_merchant', t, { name: '茶摊老板', actor: vend });
    if (F().ch5ChaiDone) { await sayV(pick('c5chai2', ['再来一杯？今天的茶，特别香。', '拉得好的茶，泡沫才厚。'])); return; }
    await sayV('Chai！热奶茶！……客人，要不要自己试试“拉茶”？');
    const c = await S.choice(['试试', '直接喝一杯'], '茶摊');
    if (c !== 0) { S.sfx('splash', .3); await sayBy(S, p, { joseph: '这么热的天喝热奶茶……巴基斯坦人真了不起。', _: '甜得发腻，可是很解乏。' }); return; }
    let good = 0;
    const line = chaiLine(S);
    try {
      for (let r = 0; r < 2; r++) {
        const ok = await S.timing({ label: (r ? '再来一次：' : '') + '壶抬到最高时倒（J）', zone: [.46 - r * .02, .58 - r * .03], speed: 1.2 + r * .2 });
        S.sfx('splash', ok ? .5 : .3);
        if (ok) { good++; chaiFoam(S); }
        await sayV(ok ? '好！一滴都没洒！' : '哎呀，洒了一地……');
      }
    } finally { S.unprop(line); }
    F().ch5ChaiDone = true;
    await sayBy(S, p, good === 2
      ? { joseph: '哈哈！看到没有，这就叫手艺！', polnareff: 'Magnifique！我在巴黎也没见过这种倒法！', kakyoin: '……原来泡沫是这样拉出来的。', _: '……还行。' }
      : { joseph: '嗯……茶的味道，不受影响嘛！', polnareff: '我的衣服……全是奶茶……', _: '……下次再说。' });
  }
  // 砍价：手镯一只 50，三轮看准时机开价（每成一次 −13），砍到 24 以下成交 → 纪念品「玻璃手镯」
  async function bargain(S, p) {
    F().ch5BraceletSeen = true;
    const vend = S.actor('karachi_vendor');
    const sayV = t => S.say('npc_townsfolk', t, { name: '手镯摊老板', actor: vend });
    if (X.has('ch5_bangle')) { await sayV(pick('c5bang2', ['戴着好看吧？我这儿的玻璃，全卡拉奇最亮。', '只看不买也欢迎！'])); return; }
    await sayV('玻璃手镯！一只五十，叮当作响！');
    const c = await S.choice(['砍价', '只是看看'], '手镯摊');
    if (c !== 0) { await sayV('看看也好，看看不要钱。'); return; }
    let price = 50;
    const said = [['四十！不能再多了！', '三十！我们是远道来的！', '二十！不卖我就走了！'], ['五十就五十……不不不，四十！', '三十五！', '二十五！']];
    for (let r = 0; r < 3; r++) {
      const ok = await S.timing({ label: '老板分神的一瞬间开价（J）', zone: [.42, .58 - r * .03], speed: 1.05 + r * .25 });
      await S.say(p.cid, said[p.cid === 'joseph' ? 0 : 1][r]);
      if (ok) { price -= 13; S.sfx('coin', .5); await sayV(['……好吧好吧。', '你这个人真会讲价！', '哎呀，算我倒霉！'][r] + '　' + price + '！'); }
      else await sayV(['不行不行，' + price + '，一分都不能少。', '我的手镯可是手工的！', '你看这光泽！'][r]);
    }
    if (price > 24) { await sayV(price + '，这是底价了。'); await sayBy(S, p, { joseph: '……今天就算了。下次一定拿下！', _: '……下次再来。' }); return; }
    await sayV('成交！' + price + '，拿去吧！');
    await X.give(S, 'ch5_bangle', { x: KS('bracelet')[0], y: KS('bracelet')[1] - 10 });
    await sayBy(S, p, { joseph: '哈哈！做生意，我可是专业的！', polnareff: '送给……嗯，先替雪莉收着。', kakyoin: '……买到了。安妮要是还在就好了。', _: '……叮当响。' });
  }
  function setupKarachi() {
    const st = fitStage('karachi_ch5');
    st.props = []; st.triggers = [];
    st.state = Object.assign({}, st.state);
    const [fx, fy] = KS('fruit_vendor'), [tx, ty] = KS('tea'), [vx, vy] = KS('vendor'), [gx, gy] = KS('girl'), [dx, dy] = KS('dan'), [jx, jy] = KS('jeep');
    st.npcs = [
      T.npc('npc_merchant', 'karachi_fruit', fx, footY('karachi_ch5', fy), { facing: -1, label: '水果摊', name: '水果摊老板', talk: async S => {
        await S.say('npc_merchant', pick('c5fruit', ['芒果！石榴！刚从信德运来的！', '先喝口水吧。今天的路够热的，水果给你们挑新鲜的。']), { name: '水果摊老板', actor: S.actor('karachi_fruit') });
        if (S.player.cid === 'joseph') { S.sfx('coin', .5); await S.say('joseph', '一人一个芒果，我请客！……别都挑最大的！'); }
      } }),
      T.npc('npc_merchant', 'karachi_chai', tx + 14, footY('karachi_ch5', ty + 6), { facing: -1, label: '茶摊', name: '茶摊老板', talk: S => chaiGame(S, S.player) }),
      T.npc('npc_townsfolk', 'karachi_vendor', vx, footY('karachi_ch5', vy), { facing: -1, label: '手镯摊', name: '手镯摊老板', talk: S => bargain(S, S.player) }),
      T.npc('npc_kid', 'karachi_girl', gx, footY('karachi_ch5', gy), { facing: -1, label: '屋檐下的女孩', name: '女孩', talk: async S => {
        await S.say('npc_kid', pick('c5girl', ['我在等妈妈买完东西。……你们是外国人？', '那边那个叔叔，一直在笑。']), { name: '女孩', actor: S.actor('karachi_girl') });
      } }),
      T.npc('enya', 'karachi_enya', jx - 40, footY('karachi_ch5', jy + 4), { facing: 1, label: '被绑着的恩雅', name: '恩雅婆婆', talk: async S => {
        await S.say('enya', pick('c5enyaK', ['DIO 大人……DIO 大人会来救我的……', '嘿嘿……你们什么都不会知道的。']), { name: '恩雅婆婆', actor: S.actor('karachi_enya') });
      } }),
      T.npc('steelydan', 'karachi_guide', dx, footY('karachi_ch5', dy), { facing: -1, label: '问路', name: '热心的男人', talk: async S => {
        await S.say('steelydan', '几位从远处来？我对这一带熟得很。……连你们身边这位婆婆，我也认识。', { name: '热心的男人', actor: S.actor('karachi_guide') });
        F().ch5DanStart = true;
      } }),
    ];
    const H = (id, k, label, tags, use, look, o = {}) => { const v = KS(k); return J.hot(id, v[0], footY('karachi_ch5', v[1] + 8), label, tags, use, look, Object.assign({ ly: v[1] - 30, r: 22 }, o)); };
    st.hotspots = [
      H('fruit_stall', 'fruit', '水果摊', [], async (S, h, p) => sayBy(S, p, { kakyoin: '石榴、芒果、西瓜……樱桃倒是没有。', polnareff: '这么大的西瓜！', _: '堆成小山的芒果和石榴。' })),
      H('bracelet_stall', 'bracelet', '手镯摊', ['detail'],
        async S => { F().ch5BraceletSeen = true; await S.say(S.player.cid, '竖杆上挂满了玻璃手镯，五颜六色。老板的视线一直跟着客人的手。'); },
        async S => { F().ch5BraceletSeen = true; await S.say('jotaro', '……老板每过两秒就转一次身。'); }),
      H('drain', 'bridge', '排水沟', [], async (S, h, p) => sayBy(S, p, { joseph: '盖板缺了一块。小心别踩进去！', _: '路中间的排水沟，盖板缺了一块。' })),
      H('bus', 'bus', '花纹巴士', [], async (S, h, p) => sayBy(S, p, { polnareff: '车身画满了花和孔雀……连保险杠都挂着铃铛！', joseph: '这车顶上的行李，堆得比车还高！', _: '画满花纹的巴士，车顶堆着行李。' })),
      H('jeep', 'jeep', 'SPW 的吉普', ['nensha', 'detail'],
        async S => { F().ch5JeepSeen = true; await S.say('joseph', '钥匙当然在我这里！这一次，车总不能自己跑了吧。'); },
        async S => { F().ch5JeepSeen = true; await S.say(S.player.cid, '……油加满了，车况不错。'); }),
    ];
    st.onLook = async (S, p) => S.say(p.cid, T.by(p, { kakyoin: '人太多了……替身的气息混在人群里。', _: '……热闹得很。' }));
  }
  async function karachiIntro(S) {
    calmStands(); setupKarachi();
    await S.setStage('karachi_ch5', { x: KS('arrive')[0] + 20, y: 164, music: 'daily' });
    amb(S, 'bazaar_loop', 'crowd_loop', .16);
    party(S);
    const ar = KS('arrive');
    for (const [cid, dx] of [['jotaro', 40], ['joseph', 20], ['kakyoin', 0], ['polnareff', 60]]) place(S, cid, ar[0] + dx, 164 + (dx % 4), 1);
    T.prop(S, 'spw_jeep', KS('jeep')[0], footY('karachi_ch5', KS('jeep')[1]), { id: 'parked_jeep' });
    S.location('karachi');
    await S.wait(.6);
    await lines(S, [['joseph', '卡拉奇。先停下喝口水，谁也别离开太远。'], ['polnareff', '这里总算有人正常说话了。那边还有卖手镯的！'],
      ['kakyoin', '恩雅还在我们手里。别以为换了城市，就不会有替身使者。']]);
    memberTalkKarachi(); follow();
  }
  async function loversIntro(S) {
    calmStands();
    const dan = S.actor('karachi_guide');
    await lines(S, [['steelydan', '我叫斯蒂利·丹。DIO 大人托我，向恩雅婆婆道声谢。'], ['joseph', '你也是他的手下！退后，别碰她！']]);
    S.nameCard('steelydan');
    // 恩雅之死：剪影 + 触手的影子 + 黑场（规划 §6.4 克制处理），她到最后也没说出 DIO 的能力
    await S.say('enya', 'DIO 大人……我、我什么都没说——', { name: '恩雅婆婆', actor: S.actor('karachi_enya') });
    const h = T.show(S, { bg: 'black', parts: [{ kind: 'sprite', cid: 'enya', anim: 'hurt', x: 160, y: 160, scale: 2, alpha: .35 }] });
    S.fx('tendrils', { pts: [[[130, 65], [170, 130]], [[190, 65], [152, 150]]], colour: '#332238' }, { space: 'canvas' });
    S.sfx('heartbeat', .6);
    await S.wait(.9); h.close();
    const ey = S.actor('karachi_enya'); if (ey) ey.remove = true;
    await S.say(null, '恩雅倒下了。她到最后，也没有说出 DIO 的能力。');
    const jos = S.actor('joseph'); if (jos) { jos.follow = null; S.pose(jos, 'shock'); }
    await lines(S, [['joseph', '头……有东西在我脑子里！'], ['steelydan', '是我的“恋人”。你们打在我身上的痛，它会加倍送给乔斯达先生。'],
      ['kakyoin', '我们把替身缩小，进去找它。波鲁纳雷夫，跟着我的光点。'], ['jotaro', '……我留在外面。欠下的账，最后再算。']]);
    if (jos) S.unpose(jos);
    if (dan) dan.talk = null;
    const st = G.STAGES.karachi_ch5; st.npcs = []; st.hotspots = [];
    S.standCard('lovers');
    await S.setStage('brain_ch5', { x: BR('arrive')[0], y: 150, music: 'battle' });
    S.state('pulse', 0);
    await S.fight(G.BOSS25.lovers());
  }
  async function ending(S) {
    S.insertUI(null); calmStands(); party(S);
    const jp = KS('jeep');
    await S.setStage('karachi_ch5', { x: jp[0] - 80, y: 164, music: 'daily' });
    for (const [cid, dx] of [['jotaro', -82], ['joseph', -48], ['kakyoin', -106], ['polnareff', -126]]) place(S, cid, jp[0] + dx, 164, 1);
    const jeep = T.prop(S, 'spw_jeep', jp[0], footY('karachi_ch5', jp[1]), { id: 'stolen_jeep' });
    const hh = S.spawn('holhorse', jp[0] + 40, 164, { id: 'holhorse_driver', team: 'npc', name: '荷尔·荷斯' }); hh.facing = -1; hh.standReact = false; hh.talk = null;
    await S.walk(hh, jp[0], 160, { speed: 140, anim: 'flee' });
    await lines(S, [['holhorse', '你们忙着结账，这吉普我就先借走啦！'], ['joseph', '我、我的车！钥匙明明还在我这里！']]);
    S.sfx('car_engine');
    if (jeep) { const stopRoll = roll(jeep); S.walk(jeep, jp[0] + 160, footY('karachi_ch5', jp[1]), { speed: 150, anim: 'idle', endAnim: 'idle' }).then(stopRoll).catch(G.cancelIgnore); }
    S.walk(hh, jp[0] + 160, 150, { speed: 150, anim: 'idle' }).catch(G.cancelIgnore);
    const jos = S.actor('joseph'); if (jos) S.walk(jos, jp[0] - 10, 164, { speed: 110, anim: 'run' }).catch(G.cancelIgnore);
    await S.wait(1.0);
    if (jeep) jeep.remove = true; hh.remove = true;
    await lines(S, [['polnareff', '至少这一次，车是被偷的，不是被你撞坏的。'], ['joseph', '这种安慰，我一点都不需要！'], ['jotaro', '……走吧。天还没黑。']]);
    await J.end(S, 'ch5_tbc');
  }

  // ================================================================ 本章入口
  G.STORY.ch5 = async S => {
    T.resetCounters();
    for (const key of ['fogClues', 'justiceStart', 'ch5DanStart', 'ch5BraceletSeen', 'ch5JeepSeen', 'ch5Bill', 'ch5StreetResults', 'ch5ZombieRevives',
      'ch5Wc', 'ch5PolCut', 'ch5Register', 'ch5ChaiDone']) delete F()[key];
    Object.assign(F(), { anneJoined: true, anneNamed: true, anneLeft: false });
    await G.MID.ensureBg('_ch5'); party(S);
    await S.chapterCard('ch5');
    await S.setStage('map_ch5', { x: 100, y: 160, music: 'travel' });
    await S.run(async s => {
      await s.route(['瓦拉纳西', '卡拉奇'], { vehicle: 'car', day: 12, left: 39, cut: .6, history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西'] });
      await roadIntro(s); await cliffBattle(s); await anneFarewell(s);
      await s.setStage('map_ch5', { x: 100, y: 160, music: 'travel' });
      await s.say(null, '第十三天。巴基斯坦，边境的小镇。……雾，漫了上来。');
    });
    // 雾之镇：自由走动，至少两样不同的异常，再找旅馆门口的恩雅
    setupFog();
    await S.setStage('fog_ch5', { x: FT('arrive')[0], y: 163, music: 'tension' });
    party(S); memberTalkFog(); follow();
    S.state('mist', 1); S.state('night', 0);
    amb(S, 'wind_loop', 'wind', .1);
    S.location('fog_town');
    // 5-07 线索栏：右上两行「异常 n / 2」+ 已发现的名字（10-20 按脚本新增；进旅馆后收起）
    const CLUE_NAME = { pulse: '脉搏', shadow: '影子', lamp: '路灯', well: '井', grave: '墓地', board: '告示', photo: '照片', clock: '钟' };
    G.MID.ui(S, g => {
      if (F().justiceStart) return;
      const keys = Object.keys(F().fogClues || {}).filter(k => CLUE_NAME[k]);
      G.MID.hud(g, ['异常 ' + Math.min(keys.length, 2) + ' / 2', keys.map(k => CLUE_NAME[k]).join('、')]);
    });
    S.free(true);
    S.hint('先调查两个不同的异常，再找旅馆门口的恩雅婆婆。', 10);
    const inn = FT('inn');
    T.goal(S, { x: inn[0], y: footY('fog_ch5', inn[1]), h: 56, label: '旅馆', delay: 45, every: 20, done: () => !!F().justiceStart, text: '这里的居民不对劲，调查之后再进旅馆。' });
    await S.until(() => F().justiceStart && !S.busy);
    S.free(false);
    S.insertUI(null);   // 线索栏收起（进旅馆以后不再画）
    await S.run(async s => { await innIntro(s); });
    await innExplore(S);
    await S.run(async s => { await innWc(s); await afterJustice(s); await karachiIntro(s); });
    // 卡拉奇：自由走动，再向街上的斯蒂利·丹问路
    S.free(true);
    S.hint('逛逛卡拉奇的街市，再向街上那个热心的男人问路。', 10);
    const dan = KS('dan');
    T.goal(S, { x: dan[0], y: footY('karachi_ch5', dan[1]), h: 56, label: '问路', delay: 40, every: 20, done: () => !!F().ch5DanStart, text: '那个男人好像认识恩雅。' });
    await S.until(() => F().ch5DanStart && !S.busy);
    S.free(false);
    await S.run(async s => { await loversIntro(s); await ending(s); });
  };

  // ================================================================ 星尘试炼关卡工厂（剧情 / 挑战 / 试炼共用同一份配置）
  //   setup 只布景，不含 S.party；只有剧情路线显式传 o.trial = false（原来的位置补上队伍），
  //   试炼不传 / 传 true 都不会碰队伍
  G.TRIAL_SRC['b09b_wheeloffortune'] = {
    chapter: 'ch5', pack: '_ch5',
    setup: async (S, o = {}) => {
      await G.MID.ensureBg('_ch5');
      if (o.trial === false) party(S);
      await S.setStage('cliff_ch5', { x: MR('arrive')[0], y: 162, music: 'battle' });
      // 每次进关都复位：上一轮的汽油 / 烧黑 / 地洞不能留到下一轮
      S.state('oil', 0); S.state('scorch', 0); S.state('hole', 0);
    },
    spec: o => wheelSpec(o),
  };
  G.TRIAL_SRC['b10_justice'] = {
    chapter: 'ch5', pack: '_ch5',
    setup: async (S, o = {}) => {
      await G.MID.ensureBg('_ch5');
      if (o.trial === false) party(S);
      await S.setStage('inn_ch5', { x: 75, y: 164, music: 'battle' });
      // 雾与前景柜台：onWave 里也会设，这里负责重复进入时先复位
      S.state('fog', 1); S.state('counter', 0);
    },
    spec: o => justiceSpec(o),
  };

  // ================================================================ 单战入口（开发调参 G.DEV / 标题「挑战」，战斗配置和正式剧情是同一份）
  G.DEV = G.DEV || {};
  G.DEV.ch5WheelRoad = async S => { await G.MID.ensureBg('_ch5'); party(S); await S.setStage('road_ch5', { x: 80, y: 160, music: 'battle' }); await S.run(s => s.fight(G.BOSS25.wheelroad())); };
  G.DEV.ch5Wheel = async S => { const src = G.TRIAL_SRC['b09b_wheeloffortune']; await src.setup(S, { trial: false }); await S.run(s => s.fight(src.spec({ trial: false, wrap: x => x }))); };
  G.DEV.ch5Justice = async S => { const src = G.TRIAL_SRC['b10_justice']; await src.setup(S, { trial: false }); await S.run(s => s.fight(src.spec({ trial: false, wrap: x => x }))); };
  // 旅馆大堂的自由走动 → 正义（调剧情 / 查卡住用）
  G.DEV.ch5Inn = async S => { await G.MID.ensureBg('_ch5'); party(S); await S.run(async s => { await innIntro(s); }); await innExplore(S); await S.run(async s => { await innWc(s); }); };
  G.DEV.ch5Lovers = async S => { await G.MID.ensureBg('_ch5'); S.party(['kakyoin', 'polnareff'], { leader: 'kakyoin' }); await S.setStage('brain_ch5', { x: 80, y: 150, music: 'battle' }); await S.run(s => s.fight(G.BOSS25.lovers())); };
  X.challenge({ id: 'b09a_wheelroad', chapter: 'ch5', title: 'VS 命运之轮 · 公路追车（承太郎）', run: S => G.DEV.ch5WheelRoad(S) });
  X.challenge({ id: 'b09b_wheeloffortune', chapter: 'ch5', title: 'VS 命运之轮（承太郎）', run: S => G.DEV.ch5Wheel(S) });
  X.challenge({ id: 'b10_justice', chapter: 'ch5', title: 'VS 正义（承太郎）', run: S => G.DEV.ch5Justice(S) });
  X.challenge({ id: 'b11_lovers', chapter: 'ch5', title: 'VS 恋人（花京院 / 波鲁纳雷夫）', run: S => G.DEV.ch5Lovers(S) });
})();
