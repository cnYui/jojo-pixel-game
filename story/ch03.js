// ch03.js 按顺序拆成 3 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch03 || (window.JOJO_PARTS.ch03 = { links: [] });
  const {
    G, T, J, F, crew, lines, follow, snd, amb, calmStands, place, addLive, dropLive, hasAnim, SS, HD,
    CC, sayAnne, sayFake, sayRS, anneAt, anneFollow, removeBody, armorOn, clueN, hasClue, clue,
    memberTalkArrival, memberTalkMorning, setupArrival, arrivalIntro, checkIn, setupHotel,
    hotelIntro, devoAppear, devoAfter, followFakeHot, setupMorning,
  } = P;

  async function morningIntro(S) {
    calmStands();
    const [hx, hy] = SS('hotel_door');
    const pos = [['jotaro', -20, 6], ['joseph', -40, 2], ['avdol', -58, 8], ['polnareff', 4, 10]];
    for (const [cid, ox, oy] of pos) place(S, cid, hx + ox, hy + oy, 1);
    anneAt(S, hx - 76, hy + 10, { facing: 1 });
    const fk = place(S, 'kakyoin', hx + 120, hy + 8, -1);
    if (fk) { await S.walk(fk, hx + 30, hy + 8, { speed: 60 }); fk.facing = -1; }
    await sayFake(S, '……早。');
    await lines(S, [['polnareff', '花京院！樱桃呢？不是一大早去买了吗？']]);
    await sayFake(S, '……吃完了。');
    await lines(S, [['polnareff', '一个人全吃了！？', 'shock'], ['joseph', '我和阿布德尔去火车站买票，波鲁纳雷夫去 SPW 那边拿钱。中午火车站见。']]);
    await sayAnne(S, '我想坐缆车！昨天在山上看见的那个！');
    await sayFake(S, '……我带她去。承太郎，你也一起。');
    const jo = S.actor('jotaro'); if (jo) S.emote(jo, '……', 1.2);
    await lines(S, [['jotaro', '……'], ['joseph', '缆车站在这条街的尽头。一起走过去，到了再分头。']]);
  }
  async function cableIntro(S) {
    calmStands(); S.hint(null);
    const [cx, cy] = SS('cable_station');
    await lines(S, [['joseph', '那我们去买票了。中午火车站见。'], ['polnareff', '花京院，别把人家小姑娘弄哭了。']]);
    await sayFake(S, '……少啰嗦。');
    for (const cid of ['joseph', 'avdol', 'polnareff']) { const a = S.actor(cid); if (a) { a.follow = null; S.walk(a, a.x - 160, a.y, { speed: 90 }).catch(G.cancelIgnore); } }
    await S.wait(1.2);
    await S.fadeOut(.5);
    // 外景：缆车离开山上的车站，挂在海面上
    await S.setStage('cableview_ch3', { x: 160, y: 160, fade: false, music: 'tension' });
    for (const a of G.world.stage.actors) a.visible = false;
    amb(S, 'cable_loop', 'wind_loop', .35);
    await S.fadeIn(.5);
    S.sfx('wind', { vol: .4 });
    await S.wait(1.8);
    await S.fadeOut(.4);
  }
  async function cableReveal(S) {
    S.party(['jotaro'], { leader: 'jotaro' });
    await S.setStage('cable_ch3', { x: 150, y: 160, fade: false, music: 'tension' });
    amb(S, 'cable_loop', 'wind_loop', .3);
    const [lx, ly] = CC('win_l'), [rx, ry] = CC('win_r');
    const jo = place(S, 'jotaro', 150, 160, 1);
    const anne = anneAt(S, lx + 6, ly + 6, { facing: -1 });
    const fk = S.spawn('kakyoin', rx - 40, 158, { id: 'fakeK', team: 'npc', name: '花京院' });
    fk.facing = -1; fk.standReact = false; fk.talk = null;
    if (hasAnim('kakyoin', 'fake_idle')) fk.skin = 'fake';
    await S.fadeIn(.5);
    await sayAnne(S, '好高！海是绿色的！');
    await sayFake(S, '……小鬼，别趴在窗户上。掉下去我可不管。');
    await sayAnne(S, '你凶什么！昨天你还给我讲笑话呢。……你今天好奇怪。');
    S.emote(fk, '……', 1);
    await sayFake(S, '……');
    if (jo) { jo.facing = 1; S.emote(jo, '……', 1); }
    for (;;) {
      const n = await S.choice(['指认他', '……再看看'], '承太郎要怎么做？');
      if (n === 0) break;
      await sayFake(S, '……看什么看。');
    }
    await lines(S, [['jotaro', '……你不是花京院。']]);
    const TELL = { cherry: '花京院吃樱桃，不会连核一起嚼碎咽下去。', trash: '路边的垃圾桶，被一滩黄色的东西吞掉了。', vendor: '卖樱桃的说，你连樱桃是什么都要问。',
      cat: '安妮说，你在后巷踢了一只猫。', life: '阿布德尔说，你的生命之火有两层。', shadow: '你的影子，边缘一直在动。', photo: '老头子念写出来的照片上，你的脸是一团黄色的东西。' };
    const got = Object.keys(F().c3Clues || {}).filter(k => TELL[k]).slice(0, 2);
    for (const k of got) await S.say('jotaro', TELL[k]);
    await lines(S, [['jotaro', '……还有。花京院叫我，从来不会用那种语气。']]);
    await sayFake(S, '……哈。');
    await sayFake(S, '哈哈哈哈哈！');
    // 脸像融化的蜡一样剥落 → 拉巴索
    S.music('tension');
    snd('slime', 'drain', { vol: .9 }, { rate: .6 }); S.shake(2, .6);
    S.fx('tendrils', { pts: [[[fk.x - 6, fk.y - 6], [fk.x - 30, fk.y - 50]], [[fk.x, fk.y - 4], [fk.x + 18, fk.y - 56]], [[fk.x + 6, fk.y - 6], [fk.x + 30, fk.y - 20]]], colour: '#ffee40', wiggle: 2 });
    const rs = S.spawn('rubbersoul', fk.x, fk.y, { id: 'rs_cut', team: 'npc', name: '拉巴索' });
    rs.facing = -1; rs.alpha = 0; rs.standReact = false; rs.talk = null; armorOn(rs);
    await S.animate(1.0, k => { fk.alpha = 1 - k; rs.alpha = k; if (Math.floor(k * 12) % 3 === 0) S.fx('burst', { x: fk.x, y: fk.y - 24, n: 3, speed: 30, colours: ['#ffe040', '#c8a018'] }); });
    fk.remove = true;
    if (!hasAnim('rubbersoul', 'armor_idle')) { rs.outline = null; }
    await sayRS(S, '被看穿了啊。……没错，我是拉巴索。真正的花京院，这会儿正在酒店的储物间里睡大觉呢。');
    if (anne) { S.emote(anne, '！！', .8); S.sfx('sting_shock', { vol: .6 }); await S.walk(anne, CC('anne_corner')[0], CC('anne_corner')[1], { speed: 130, anim: 'run' }); anne.facing = -1; }
    armorOn(rs);
    await sayRS(S, '我的「黄色节制」，可以变成任何人，也可以吃掉任何东西。');
    await sayRS(S, '你的拳头……只会被我吃掉！');
    await lines(S, [['jotaro', '……废话真多。']]);
    S.nameCard('rubbersoul');
    await S.wait(1.2);
    S.standCard('yellowtemperance');
    await S.wait(1.0);
    rs.remove = true;
    if (anne) anne.remove = true;
  }

  // ---------------------------------------------------------------- 水里的人：水线以上照常画，以下只画淡影（第2章同一个画法）
  function swimmer(id, cid, o) {
    return Object.assign({ type: 'custom', id, x: 0, y: 0, depth: 150, anim: 'idle', frame: 0, flip: false, wl: 20, under: 0.28, alpha: 1, hidden: false, foam: 9,
      draw(g, sx, sy, t) {
        if (this.hidden || !G.atlas) return;
        const A = G.atlas(cid);
        if (!A || !A.draw) return;
        const bob = Math.round(Math.sin((t || 0) * 3 + this.x * 0.05));
        const x = sx, y = sy + bob, wly = y - Math.round(this.wl);
        const ga = g.globalAlpha;
        g.save(); g.beginPath(); g.rect(x - 70, wly, 140, 80); g.clip();
        g.globalAlpha = ga * this.alpha * this.under;
        A.draw(g, this.anim, this.frame, x, y, { flip: this.flip });
        g.restore();
        g.save(); g.beginPath(); g.rect(x - 70, wly - 90, 140, 90); g.clip();
        g.globalAlpha = ga * this.alpha;
        A.draw(g, this.anim, this.frame, x, y, { flip: this.flip });
        g.restore();
        g.globalAlpha = ga * this.alpha * 0.9;
        g.fillStyle = '#e6f4ff';
        const half = this.foam, ft = Math.floor((t || 0) * 6);
        for (let i = -half; i <= half; i++) if ((i + ft) % 3) g.fillRect(x + i, wly + (Math.abs(i) > half - 3 ? 1 : 0), 1, 1);
        g.globalAlpha = ga;
      } }, o);
  }
  // 海面（surface_ch3，sea_day）：拉巴索求饶，供出荷尔·荷斯和 J·凯尔 → 饶 / 不饶都挨一拳
  async function surfaceScene(S) {
    calmStands();
    await S.fadeOut(.4);
    S.party(['jotaro'], { leader: 'jotaro' });
    await S.setStage('surface_ch3', { x: 210, y: 170, fade: false, music: null });
    amb(S, 'sea_loop', 'wind_loop', .3);
    const jo = place(S, 'jotaro', 210, 170, -1);
    if (jo) S.pose(jo, 'float');
    const rs = swimmer('rs_swim', 'rubbersoul', { x: 120, y: 172, wl: 15, under: .14, anim: hasAnim('rubbersoul', 'beg') ? 'beg' : 'hurt', depth: 168, flip: false });
    addLive(rs);
    await S.fadeIn(.5);
    await S.say('rubbersoul', '等、等一下！我投降！我什么都说！', { name: '拉巴索' });
    await lines(S, [['jotaro', '……先把你知道的说出来。']]);
    await S.say('rubbersoul', '接下来来找你们的，是荷尔·荷斯，还有 J·凯尔！', { name: '拉巴索' });
    await S.say('rubbersoul', 'J·凯尔那家伙……两只手，都是右手！', { name: '拉巴索' });
    await lines(S, [['jotaro', '……两只右手。']]);
    await S.say('rubbersoul', '我全说了！饶了我吧！我再也不敢了！', { name: '拉巴索' });
    const n = await S.choice(['饶他', '不饶'], '拉巴索在水里求饶');
    if (n === 0) {
      await lines(S, [['jotaro', '……好。']]);
      await S.say('rubbersoul', '真、真的？', { name: '拉巴索' });
      await lines(S, [['jotaro', '——这一拳，就当是饶过你了。']]);
    } else {
      await lines(S, [['jotaro', '你吞了路边的垃圾桶，踢了猫，把花京院关进储物间，还装成他的样子吓唬一个小姑娘。'], ['jotaro', '……我不打算饶你。']]);
    }
    // 欧拉欧拉：一拳把他打出水面
    if (jo) { S.summon(jo, { dur: .12, rise: 4 }); S.standAct(jo, 'rush', { dx: -24, dur: .9 }); }
    S.sfx('ora_rush', { vol: .8 }); S.sfxText('オラオラ', { x: 300, y: 200 });
    for (let i = 0; i < 6; i++) { S.fx('hit_spark', { x: rs.x + 4 + (i % 3) * 3, y: 140 - (i % 2) * 8, size: 12 }); S.shake(2, .1); await S.wait(.12); }
    S.impact(['invert', 'purple']); S.sfx('punch_heavy'); S.sfxText('ORA!!!', { x: Math.round(rs.x * 2), y: 240 });
    await S.animate(.7, k => { rs.x = 120 - k * 70; rs.wl = 15 + Math.sin(k * Math.PI) * 50; rs.under = .14 + .8 * Math.sin(k * Math.PI); });
    rs.hidden = true;
    S.sfx('splash'); S.fx('water_splash', { x: 40, y: 150, size: .9 });
    if (jo) S.recall(jo);
    await S.title('saiki');
    await lines(S, [['jotaro', '……呀嘞呀嘞daze。']]);
    S.sfxText('呀嘞呀嘞daze', jo || 'player');
    await S.narrate('SPW 的快艇把承太郎捞了上来。真正的花京院，在酒店的储物间里被找到了。', { pos: 'center' });
    await S.fadeOut(.5);
    dropLive('rs_swim');
    if (jo) S.unpose(jo);
  }
  // 去印度的火车（train_ch3）：两只右手 → 真花京院 rerorero → TBC
  async function trainScene(S) {
    S.party(crew, { leader: 'jotaro' });
    await S.setStage('train_ch3', { x: 120, y: 166, fade: false, music: 'travel' });
    amb(S, 'train_loop', 'wind_loop', .3);
    const pos = [['joseph', 52, 166, 1], ['avdol', 84, 160, 1], ['jotaro', 122, 168, 1], ['polnareff', 176, 164, -1], ['kakyoin', 246, 162, -1]];
    for (const [cid, x, y, f] of pos) place(S, cid, x, y, f);
    anneAt(S, 214, 170, { facing: -1 });
    await S.fadeIn(.6);
    await S.narrate('当天中午，一行人登上了北上去印度的火车。', { pos: 'center' });
    await lines(S, [['joseph', '花京院，伤怎么样？'], ['kakyoin', '一大早出门买樱桃，被人从背后打晕……醒过来就在酒店的储物间里了。'],
      ['kakyoin', '……幸亏你们认出了他。'], ['polnareff', '承太郎，那个满身黏液的家伙都说了什么？']]);
    await lines(S, [['jotaro', '下一个是荷尔·荷斯。还有一个，叫 J·凯尔。'], ['jotaro', '……J·凯尔的两只手，都是右手。']]);
    const pol = S.actor('polnareff');
    S.sfx('sting_shock');
    await T.closeup4(S, { cid: 'polnareff', expr: 'shock', dur: 1.2 });
    await lines(S, [['polnareff', '……两只右手？', 'shock'], ['polnareff', '……是他。杀了雪莉的，就是那个两只右手的男人。']]);
    if (pol) { pol.facing = 1; S.emote(pol, '……', 1.4); }
    await lines(S, [['avdol', '波鲁纳雷夫……'], ['polnareff', '……没什么。我去窗边吹吹风。']]);
    await S.wait(.4);
    await lines(S, [['joseph', '对了，安妮。SPW 联系上你爸爸了。他人在外地，一时回不来。'], ['joseph', '到了印度，我们送你上回家的飞机。']]);
    await sayAnne(S, '……哼。那我就再陪你们一段。');
    await S.wait(.5);
    const kak = S.actor('kakyoin');
    if (kak) S.pose(kak, 'cherry');
    S.sfx('rero');
    await lines(S, [['kakyoin', 'rerorero……']]);
    S.sfx('rero', { rate: 1.1 });
    await lines(S, [['polnareff', '……你能不能别这样吃樱桃。'], ['kakyoin', '这是我的自由。']]);
    await sayAnne(S, '……噗。');
    await lines(S, [['jotaro', '……呀嘞呀嘞daze。']]);
    if (kak) S.unpose(kak);
    await S.narrate('火车一路向北。下一站——印度。', { pos: 'center' });
    await J.end(S, 'ch3_tbc');
  }

  // ================================================================ 章节流程
  G.STORY.ch3 = async S => {
    T.resetCounters();
    for (const k of ['sgHotel', 'hotelClues', 'fridgeKnock', 'c3Morning', 'c3Clues', 'toCable', 'yellowClues', 'yellowCaught']) delete F()[k];
    // 安妮从第2章跟过来（从“选择章节”直接进第3章也一样）
    Object.assign(F(), { anneJoined: true, anneNamed: true, anneLeft: false });
    S.party(crew, { leader: 'jotaro' });
    await S.chapterCard('ch3');
    // 到达：骑楼街（下午）
    setupArrival();
    await S.setStage('sg_street_ch3', { x: SS('arrive')[0] + 30, y: 164, music: 'daily' });
    S.state('morning', 0);
    amb(S, 'city_loop', 'crowd_loop', .3);
    await S.run(arrivalIntro);
    follow(); anneFollow(S);
    memberTalkArrival();
    S.hint('往右走，去白色的酒店（路上可以 E 搭话、调查）。', 10);
    T.goal(S, { x: SS('hotel_door')[0], y: SS('hotel_door')[1], h: 60, label: '酒店', delay: 45, every: 25, done: () => !!F().sgHotel, text: '白色的那栋就是酒店。' });
    await S.until(() => F().sgHotel && !S.busy);
    await S.run(checkIn);
    // 夜里：单人间，只有波鲁纳雷夫
    setupHotel();
    S.party(['polnareff'], { leader: 'polnareff' });
    await S.setStage('sg_hotel_ch3', { x: HD('door')[0] + 20, y: 164, fade: false, music: 'ominous' });
    amb(S, 'fan_loop', 'wind_loop', .25);
    await S.fadeIn(.5);
    await S.run(hotelIntro);
    S.hint('睡前把房间检查一遍（E 调查，U 剑尖挑开看）。', 10);
    T.goal(S, { x: HD('fridge')[0], y: HD('fridge')[1], h: 46, label: '冰箱', delay: 45, every: 25, when: () => Object.keys(F().hotelClues || {}).length >= 2, done: () => !!F().fridgeKnock, text: '那台冰箱……好像有点不对劲。' });
    const t0 = G.clk.world;
    await S.until(() => !S.busy && G.world.free && (Object.keys(F().hotelClues || {}).length >= 3 || F().fridgeKnock || G.clk.world - t0 > 80));
    await S.run(async s => {
      await devoAppear(s);
      await s.fight(G.BOSS25.devo({ trial: false }));
      await devoAfter(s);
    });
    // 第 6 天早上：骑楼街（晨光），“花京院”很怪
    F().c3Morning = true;
    setupMorning();
    S.party(crew, { leader: 'jotaro' });
    G.party.setLeadable('kakyoin', false, { look: 'gray', msg: '……我今天不想走在前面。' });
    await S.setStage('sg_street_ch3', { x: SS('hotel_door')[0] - 20, y: 164, fade: false, music: 'daily' });
    S.state('morning', 1);
    amb(S, 'city_loop', 'crowd_loop', .25);
    { const k = S.actor('kakyoin'); if (k && hasAnim('kakyoin', 'fake_idle')) k.skin = 'fake'; }
    await S.fadeIn(.5);
    await S.narrate('第六天，早上。', { pos: 'center' });
    await S.run(morningIntro);
    follow(); anneFollow(S); followFakeHot();
    memberTalkMorning();
    S.hint('“花京院”很怪：找出两处破绽（樱桃摊、路边、安妮……也可以换人用 U 看他）。', 14);
    T.goal(S, { x: SS('cherry_stall')[0], y: SS('cherry_stall')[1], h: 50, label: '樱桃摊', delay: 35, every: 25, done: () => hasClue('cherry'), text: '花京院最爱吃樱桃。……去樱桃摊看看他怎么吃。' });
    T.goal(S, { x: SS('cable_station')[0], y: SS('cable_station')[1], h: 60, label: '缆车站', delay: 5, every: 25, when: () => clueN() >= 2, done: () => !!F().toCable, text: '破绽够了。去缆车站。' });
    const t1 = G.clk.world;
    let helped = false;
    await S.until(() => {
      if (F().toCable && !S.busy) return true;
      // 卡住太久（100 s）：替玩家看出两处破绽——换阿布德尔看他的生命之火、换承太郎看他的影子
      if (!helped && !S.busy && G.world.free && G.clk.world - t1 > 100 && clueN() < 2) {
        helped = true;
        S.run(async s => {
          const fk = s.actor('kakyoin');
          for (const [cid, k, text] of [['avdol', 'life', '他的生命之火……是两层的。外面裹着的那一层，不是他的。'], ['jotaro', 'shadow', '……他的影子，边缘在蠕动。']]) {
            if (hasClue(k) || clueN() >= 2) continue;
            s.setLeader(cid, { force: true });
            if (fk) await G.LOOK[cid].run(s, s.player, { x: fk.x, y: fk.y - 30 });
            await s.say(cid, text); clue(s, k);
          }
        }).catch(G.cancelIgnore);
      }
      return false;
    });
    await S.run(async s => {
      await cableIntro(s);
      await cableReveal(s);
      await s.fight(G.BOSS25.yellow({ trial: false }));
      await surfaceScene(s);
      G.party.setLeadable('kakyoin', true);
      await trainScene(s);
    });
  };

  // 开发调参入口（只给 tools\dev\full\dev_fight.py 用，正常游戏不调用）：直接开打这一章的某一战，战斗配置和正式剧情是同一份。
  //   验收一律跑整章（test_mid_early.py），这个入口的结果不当通关证据
  G.DEV = G.DEV || {};
  // 布景和战斗配置都走 G.TRIAL_SRC（和星尘试炼共用同一份）
  G.DEV.ch3Devo = async S => {
    S.party(['polnareff'], { leader: 'polnareff' });
    await G.TRIAL_SRC['b05_devo'].setup(S);
    await S.setStage('sg_hotel_ch3', { x: 145, y: 164, music: 'tension' });
    await S.run(async s => { await s.fight(G.TRIAL_SRC['b05_devo'].spec({ trial: false })); });
  };
  G.DEV.ch3Yellow = async S => {
    S.party(['jotaro'], { leader: 'jotaro' });
    await G.TRIAL_SRC['b06_yellowtemperance'].setup(S);
    await S.setStage('cable_ch3', { x: 125, y: 160, music: 'tension' });
    await S.run(async s => { await s.fight(G.TRIAL_SRC['b06_yellowtemperance'].spec({ trial: false })); });
  };

  // 星尘试炼的关卡工厂（剧情入口 G.DEV.ch3Xxx 和试炼共用下面的布景 / 配置）
  G.TRIAL_SRC = G.TRIAL_SRC || {};
  // 黑檀木恶魔：酒店单人间的镜子碎片、冰箱 / 房间狼藉状态都是这一战判读的，进关按“睡前”复位
  G.TRIAL_SRC['b05_devo'] = {
    chapter: 'ch3', pack: '_ch3',
    setup: async (S, o) => {
      await G.MID.ensureBg('_ch3');
      setupHotel();
      if (o && o.trial) await S.setStage('sg_hotel_ch3', { x: 145, y: 164, music: 'tension' });
      const st = G.world.stage;
      if (st) st.state = Object.assign({}, st.state, { fridge: 0, mess: 0 });
      removeBody();   // 上一轮留下的迪波尸体（玩偶段躺在地上的那个）
      G.world.snapCamera && G.world.snapCamera();
    },
    spec: o => G.BOSS25.devo(o),
  };
  // 黄色节制：缆车车厢。窗户状态 win_l / win_r 写在 G.STAGES.cable_ch3.state 上，进图时被复制进现场，
  //   战斗只在撞窗时把它设成 1、从来不复位——不手动清的话第二轮的窗户一开场就是破的
  G.TRIAL_SRC['b06_yellowtemperance'] = {
    chapter: 'ch3', pack: '_ch3',
    setup: async (S, o) => {
      await G.MID.ensureBg('_ch3');
      if (G.STAGES.cable_ch3) G.STAGES.cable_ch3.state = Object.assign({}, G.STAGES.cable_ch3.state, { win_l: 0, win_r: 0 });
      if (o && o.trial) await S.setStage('cable_ch3', { x: 125, y: 160, music: 'tension' });
      const st = G.world.stage;
      if (st) st.state = Object.assign({}, st.state, { win_l: 0, win_r: 0 });
      G.world.snapCamera && G.world.snapCamera();
    },
    spec: o => G.BOSS25.yellow(o),
  };
  for (const link of P.links) link();
})();
