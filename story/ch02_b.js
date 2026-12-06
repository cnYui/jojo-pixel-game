// ch02.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch02 || (window.JOJO_PARTS.ch02 = { links: [] });
  const {
    G, T, F, crew, lines, linesTop, pick, follow, snd, seaAmbient, gullsOn, calmStands, place, Y, Sf,
    sayCap, sayAnne, saySailor, anneAt, anneFollow, swimmer, LIFEBOAT_SEATS, seat, addLive, dropLive,
    clueN, hasClue, setupYacht,
  } = P;

  async function captainTalk(S) {
    if (!F().anneJoined) {
      await sayCap(S, pick('c2capA', ['SPW 的人审核过我，放心吧。到新加坡三天，你们只管休息。', '小鬼头别在甲板上乱跑。', '我还有事，别跟着我。']));
      return;
    }
    if (!F().captainLied && hasClue('cigarette')) {
      F().captainLied = true;
      await lines(S, [['jotaro', '……甲板上禁止吸烟。你自己说的。']]);
      await sayCap(S, '当然。我在海上跑了二十年，从来不抽烟。');
      await lines(S, [['jotaro', '……是吗。']]);
      if (clueN() < 2) return;
    }
    if (clueN() < 2) {
      await sayCap(S, pick('c2capB', ['别在船上乱查。小鬼们，回船舱休息去。', '那个偷渡的丫头，看好了。……别让她再给我添麻烦。']));
      return;
    }
    await confront(S);
  }

  // ---------------------------------------------------------------- 开场（甲板上）
  async function boatIntro(S) {
    calmStands();
    const [cx, cy] = Y('captain');
    const cap = S.actor('captain');
    crew.forEach((cid, i) => place(S, cid, 120 + i * 26, 152 + (i % 2) * 8, 1));
    await lines(S, [['polnareff', '海风！阳光！这才叫旅行嘛～'],
      ['joseph', '飞机太危险，会连累别的乘客。坐船就安心多了——这艘船是 SPW 安排的，船长也是他们审核过的。']]);
    if (cap) { cap.facing = -1; await S.walk(cap, 268, 156, { speed: 70 }); cap.facing = -1; }
    await sayCap(S, '我是船长坦尼尔。到新加坡大约三天。船上的规矩只有一条——');
    const jo = S.actor('jotaro');
    if (jo) S.emote(jo, '…', .8);
    await sayCap(S, '甲板上禁止吸烟。……把烟掐了，小鬼。');
    S.sfx('whoosh', { vol: .4, rate: 1.4 });
    await lines(S, [['jotaro', '……呀嘞呀嘞。'], ['polnareff', '哇哦，这船长真凶。']]);
    if (cap) { await S.walk(cap, cx, cy, { speed: 60 }); cap.facing = -1; }
    follow();
  }

  // ---------------------------------------------------------------- 发现偷渡者 → 跳海 → 鲨鱼
  async function anneReveal(S) {
    calmStands();
    S.hint(null);
    const [lx, ly] = Y('lifeboat'), [ox, oy] = Y('overboard');
    const p = S.player;
    for (const cid of crew) { const a = S.actor(cid); if (a) a.follow = null; }
    S.state('tarp', 1); S.sfx('whoosh', { vol: .7, rate: .8 });
    const anne = S.spawn('anne', lx + 4, ly - 2, { id: 'anne', team: 'npc', label: '偷渡者', name: '偷渡者', shadow: false, z: 18 });
    anne.facing = p.x > lx ? 1 : -1;
    await S.arc(anne, lx + 16, ly + 6, 12, .35);
    anne.z = 0; anne.shadow = true;
    S.emote(anne, '！', .8);
    const sb = S.actor('sailor_b');
    if (sb) { sb.talk = null; await S.walk(sb, lx + 40, ly + 6, { speed: 130 }); sb.facing = -1; }
    await sayAnne(S, '别碰我！');
    if (sb) { S.sfx('punch', { vol: .4, rate: 1.6 }); S.shake(1, .15); S.act(sb, 'hurt'); }
    await saySailor(S, 'sailor_b', '痛——！这小子咬人！');
    await lines(S, [['polnareff', '哈哈哈，好凶的小鬼。']]);
    await sayAnne(S, '我有钱！……到了新加坡，我会付船票的！');
    await lines(S, [['joseph', '小家伙，你一个人跑到海上来做什么？']]);
    await sayAnne(S, '关你什么事！谁要被你们关起来！');
    anne.facing = ox > anne.x ? 1 : -1;
    await S.walk(anne, ox, oy + 4, { speed: 130, anim: 'run' });
    S.sfx('whoosh');
    await S.arc(anne, ox + 6, oy - 6, 26, .32);
    anne.visible = false;
    S.sfx('splash'); S.fx('water_splash', { x: ox + 8, y: oy - 14, size: .9 });
    S.sfxText('扑通——！！', { x: 320, y: 120 });
    await lines(S, [['joseph', 'OH MY GOD! 跳下去了！', 'shock']]);
    await saySailor(S, 'sailor_a', '这片海有鲨鱼——！');
    const jo = S.actor('jotaro');
    await lines(S, [['jotaro', '……呀嘞呀嘞daze。']]);
    S.sfxText('呀嘞呀嘞daze', jo || 'player');
    if (jo) { await S.walk(jo, ox, oy + 4, { speed: 140, anim: 'run' }); S.sfx('whoosh'); await S.arc(jo, ox + 6, oy - 6, 26, .32); jo.visible = false; S.sfx('splash'); S.fx('water_splash', { x: ox + 8, y: oy - 14, size: 1 }); }
    await S.wait(.3);
    await sharkScene(S);
  }
  async function sharkScene(S) {
    // sea_ch2（sea_day，320 单屏，海平线 y 100）：安妮在左边扑腾，承太郎从右边游过来，鲨鱼从右后方冲过来
    await S.setStage('sea_ch2', { x: 236, y: 170, fade: true, music: 'tension' });
    seaAmbient(S, .35);
    for (const cid of crew) { const a = S.actor(cid); if (a) { a.follow = null; a.visible = cid === 'jotaro'; } }
    const jo = S.actor('jotaro');
    if (jo) { jo.visible = true; jo.x = 236; jo.y = 170; jo.facing = -1; S.pose(jo, 'float'); }
    const anneSw = swimmer('anne_swim', 'anne', { x: 112, y: 158, wl: 26, anim: 'shock', depth: 158 });
    const shark = swimmer('shark_swim', 'prop:shark', { x: 330, y: 160, wl: 6, depth: 160, under: .45, foam: 12, flip: false });
    addLive(anneSw, shark);
    await linesTop(S, [['anne', '咕噜……救、救命——！']]);
    S.sfx('water_gush', { vol: .5 });
    await S.animate(1.2, k => { shark.x = 330 - k * 120; shark.y = 160 + Math.sin(k * 9) * 1.5; });
    await linesTop(S, [['jotaro', '……']]);
    const r = await S.press({ key: 'attack', window: .67, failOk: true, label: '鲨鱼冲过来了！按 J', y: 16 });
    if (jo) S.summon(jo, { dur: .12, rise: 4 });
    if (r === 'miss') {
      S.sfx('punch', { vol: .6 }); S.shake(3, .3); if (jo) jo.hp = Math.max(1, jo.hp - 8);
      S.fx('water_splash', { x: shark.x - 20, y: 156, size: .8 });
      await linesTop(S, [['jotaro', '……啧。']]);
    }
    if (jo) S.standAct(jo, 'punch', { dx: -22, z: 0, dur: .3 });
    S.impact('blue'); S.sfx('punch', { seed: 2 }); S.shake(4, .35);
    S.fx('hit_spark', { x: shark.x + 6, y: 150, size: 18 }); S.fx('water_splash', { x: shark.x, y: 154, size: 1.1 });
    S.sfxText('ドゴォ', { x: Math.round(shark.x * 2), y: 250 });
    await S.animate(.6, k => { shark.x += 4; shark.y = 160 - Math.sin(k * Math.PI) * 60; shark.under = .45 + .55 * Math.sin(k * Math.PI); shark.wl = 6 + Math.sin(k * Math.PI) * 30; });
    shark.hidden = true;
    S.sfx('splash'); S.fx('water_splash', { x: 300, y: 150, size: .7 });
    if (jo) S.recall(jo);
    await linesTop(S, [['jotaro', '……抓紧。']]);
    await S.fadeOut(.4);
    dropLive('anne_swim', 'shark_swim');
    if (jo) S.unpose(jo);
  }
  async function anneJoins(S) {
    // 回到甲板：安妮湿淋淋地站在承太郎旁边
    setupYacht();
    const [ox] = Y('overboard');
    await S.setStage('boat_ch2', { x: ox + 10, y: 160, fade: false, music: 'daily' });
    calmStands();
    seaAmbient(S, .3); gullsOn();
    S.state('tarp', 1);
    crew.forEach((cid, i) => { if (cid !== 'jotaro') place(S, cid, ox - 90 + i * 22, 152 + (i % 2) * 8, 1); });
    place(S, 'jotaro', ox + 10, 160, 1);
    const anne = anneAt(S, ox + 36, 158, { facing: -1 });
    await S.fadeIn(.4);
    await lines(S, [['polnareff', '这小子……喂，等等。你该不会是——女孩子？！', 'shock']]);
    S.pose(anne, 'angry');
    await sayAnne(S, '看什么看！色狼！', { expr: 'angry' });
    await lines(S, [['polnareff', '色、色狼？！', 'shock']]);
    S.unpose(anne);
    await sayAnne(S, '……谁要你们救。我要去新加坡，找我爸爸。');
    await lines(S, [['joseph', '一个人偷渡去找爸爸？……好吧。到新加坡之前，你跟着我们。'],
      ['avdol', '到了新加坡，SPW 的人会帮她联系家人。']]);
    F().anneNamed = true;
    anne.name = '安妮'; anne.label = '安妮';
    await sayAnne(S, '……安妮。我叫安妮。');
    await sayAnne(S, '喂，戴帽子的。……谢、谢谢你。');
    await lines(S, [['jotaro', '……吵死了。']]);
    // 船长过来看了一眼，点了根烟，抽两口又掐灭在甲板上（烟头 = 线索 1）
    const cap = S.actor('captain');
    const [cx, cy] = Y('captain');
    if (cap) {
      await S.walk(cap, ox + 70, 156, { speed: 80 }); cap.facing = -1;
      await sayCap(S, '又出什么事了？……偷渡的？关进船舱！');
      await lines(S, [['joseph', '这孩子我们来照顾。船长，不用你操心。']]);
      await sayCap(S, '……哼。随便你们。');
      await S.walk(cap, cx, cy, { speed: 70 }); cap.facing = -1;
      S.emote(cap, '…', 1.2); snd('lighter', 'fire', { vol: .6 }, { vol: .12, rate: 2.2 });
      await S.wait(1.0);
      F().cigDropped = true;
      S.sfx('footstep0', { vol: .5 });
    }
    F().anneJoined = true;
    await lines(S, [['kakyoin', '承太郎，你也觉得那个船长有点怪？'], ['jotaro', '……他说甲板上禁止吸烟。']]);
    follow();
    anneFollow(S);
  }

  // ---------------------------------------------------------------- 对质：选那句谎话
  async function confront(S) {
    calmStands();
    const cap = S.actor('captain');
    if (S.player.cid !== 'jotaro') await S.say(S.player.cid, '承太郎，交给你了。');
    await lines(S, [['jotaro', '你真的是坦尼尔船长？']]);
    await sayCap(S, '当然。SPW 审核过的，你们的乔斯达先生也看过我的证件。');
    for (;;) {
      const n = await S.choice(['抽烟的人一说谎，鼻子上的血管就会浮起来。', '你身上有一股海水的腥味。', '你的帽子戴反了。'], '承太郎要说哪一句？');
      if (n === 0) break;
      if (n === 1) { await sayCap(S, '我在海上跑了二十年，身上当然有海水味。小鬼，别乱说。'); continue; }
      if (cap) S.emote(cap, '？', .8);
      await sayCap(S, '……（摸了摸帽檐）没有反。别耍我，小鬼。');
      await lines(S, [['polnareff', '噗。']]);
    }
    await lines(S, [['jotaro', '抽烟的人一说谎，鼻子上的血管就会浮起来。']]);
    S.sfx('heartbeat');
    // 〔特写·头像×4〕大家下意识去摸鼻子——船长也摸了
    await T.closeup4(S, { heads: [{ cid: 'polnareff', expr: 'shock' }, { cid: 'joseph', expr: 'shock' }], dur: 1.0 });
    await lines(S, [['polnareff', '（摸鼻子）我、我又不抽烟！'], ['joseph', '……我也不抽。']]);
    await T.closeup4(S, { heads: [{ cid: 'fake_tennille', expr: 'normal' }], dur: 1.3, sfx: 'sting_reveal' });
    await lines(S, [['jotaro', '……骗你的。不过——你摸了鼻子。'], ['jotaro', '“我是坦尼尔船长”。刚才那句，是谎话。']]);
    F().captainCaught = true;
    if (cap) { cap.name = '冒牌坦尼尔船长'; S.pose(cap, 'reveal'); }
    await sayCap(S, '……哼。哈哈哈！小鬼，眼睛倒是挺尖。', { expr: 'reveal' });
    await lines(S, [['avdol', '真正的坦尼尔船长在哪里？']]);
    await sayCap(S, '谁知道呢？也许正绑在香港的哪个仓库里睡大觉吧。', { expr: 'reveal' });
    await sayCap(S, 'DIO 大人早就算到你们会坐船——这片海，就是你们的坟墓！', { expr: 'reveal' });
    await hostage(S);
  }
  async function hostage(S) {
    const cap = S.actor('captain'), anne = S.actor('anne');
    S.music('tension');
    if (cap && anne) {
      // 船长扑到安妮身边抓住她：安妮跟队时可能在地图边上（船长原来只往她右边 18 px 走，碰到地图边界就停在半路，
      //   人质那段两人隔着六十多像素——2026-10-10 整章自动测试的截图）。先让安妮站进来一点，船长从他那一侧扑过去
      anne.follow = null; S.unpose(cap);
      const ax = G.clamp(anne.x, 90, 540);
      if (Math.abs(ax - anne.x) > 1) await S.walk(anne, ax, anne.y, { speed: 100 });
      const side = cap.x >= anne.x ? 1 : -1;
      await S.walk(cap, anne.x + side * 18, anne.y + 1, { speed: 170 });
      cap.x = anne.x + side * 18; cap.y = anne.y + 1;
      cap.facing = -side; anne.facing = side;
      S.pose(cap, 'grab'); S.pose(anne, 'shock');
      S.sfx('whoosh'); S.shake(1, .2);
      // 抓住以后拖着她退到人群外面一块空甲板上（原来就地抓：安妮跟在队尾，船长被前排的波鲁纳雷夫整个挡住），大家转过来面对他
      const xs = crew.map(cid => S.actor(cid)).filter(Boolean).map(a => a.x);
      const lo = Math.min(...xs), hi = Math.max(...xs);
      const spot = lo - 70 >= 70 ? lo - 56 : Math.min(570, hi + 56), dir = spot < lo ? -1 : 1;
      S.camera(anne);
      await S.wait(.3);
      S.unpose(cap); S.unpose(anne);
      await Promise.all([S.walk(cap, spot + dir * 12, anne.y, { speed: 110 }), S.walk(anne, spot - dir * 4, anne.y, { speed: 110, anim: 'shock' })]);
      cap.facing = -dir; anne.facing = -dir;
      S.pose(cap, 'grab'); S.pose(anne, 'shock');
      for (const cid of crew) { const a = S.actor(cid); if (a) { a.follow = null; a.facing = dir; } }
    }
    await sayAnne(S, '放开我——！');
    await sayCap(S, '别过来！再往前一步，这丫头就去喂鲨鱼！', { expr: 'reveal' });
    for (;;) {
      if (await S.mash({ need: 8, time: 1.6, decay: 0, label: '白金之星！夺回安妮——连按 J', y: 16 })) break;
      await lines(S, [['jotaro', '……放开她。']]);
    }
    const jo = S.actor('jotaro');
    if (jo) { S.summon(jo, { dur: .12, rise: 4 }); S.standAct(jo, 'punch', { dx: 20, dur: .3 }); }
    S.sfx('punch'); S.impact('purple'); S.sfxText('ORA!', cap || 'player');
    if (cap) { S.unpose(cap); S.act(cap, 'hurt'); }
    if (anne) {
      S.unpose(anne);
      const ka = S.actor('kakyoin');
      const tx = ka ? ka.x + 16 : anne.x - 60;
      S.fx('tendrils', { pts: [[ka ? ka.x : tx, (ka ? ka.y : 156) - 20], [(tx + anne.x) / 2, anne.y - 40], [anne.x, anne.y - 24]], colour: '#50e890', grow: .25, wiggle: 1 }, { life: .9 });
      S.sfx('hiero_tentacle');
      await S.arc(anne, tx, 158, 26, .5);
    }
    await lines(S, [['kakyoin', '我接住她了！']]);
    if (jo) S.recall(jo);
    // 冒牌船长翻过栏杆跳进海里；海里伸出一只蓝色的手，抓住承太郎的脚踝
    const [ox, oy] = Y('overboard');
    if (cap) {
      cap.talk = null;
      await sayCap(S, '……在水里，没有人赢得了我的『暗蓝之月』！', { expr: 'reveal' });
      S.unpose(cap); S.camera(cap);
      await S.walk(cap, ox, oy + 4, { speed: 150 });
      await S.arc(cap, ox + 6, oy - 6, 24, .3); cap.visible = false;
      S.sfx('splash'); S.fx('water_splash', { x: ox + 8, y: oy - 14, size: .8 });
    }
    if (jo) {
      jo.follow = null; S.camera(jo);
      await S.walk(jo, ox - 6, oy + 6, { speed: 110 });
      jo.facing = 1;
      S.sfx('water_gush'); S.shake(3, .3);
      S.fx('water_splash', { x: ox + 6, y: oy - 10, size: .6 });
      await lines(S, [['jotaro', '……！？']]);
      S.sfxText('ガシッ', jo);
      await S.arc(jo, ox + 6, oy - 6, 16, .35); jo.visible = false;
      S.sfx('splash'); S.fx('water_splash', { x: ox + 8, y: oy - 14, size: 1 });
    }
    await lines(S, [['joseph', '承太郎被拖下去了！', 'shock'], ['avdol', '水里是对方的地盘……我们的替身够不着！']]);
    S.camera(null);
  }

  // ---------------------------------------------------------------- 打完暗蓝之月：炸弹、救生艇、爆炸
  async function afterDarkMoon(S) {
    calmStands();
    setupYacht();
    const [ox] = Y('overboard');
    await S.setStage('boat_ch2', { x: ox - 10, y: 158, fade: true, music: null });
    seaAmbient(S, .3);
    S.state('tarp', 1);
    crew.forEach((cid, i) => place(S, cid, ox - 130 + i * 24, 152 + (i % 2) * 8, 1));
    const jo = place(S, 'jotaro', ox - 14, 160, 1);
    anneAt(S, ox - 160, 160, { facing: 1 });
    const cap = S.spawn('fake_tennille', ox + 24, 160, { id: 'captain_down', team: 'npc', name: '冒牌坦尼尔船长' });
    S.pose(cap, 'down');
    await lines(S, [['kakyoin', '承太郎！……法皇把你们俩一起捞上来了。'], ['polnareff', '这家伙还在喘气。']]);
    S.unpose(cap); cap.facing = -1;
    await sayCap(S, '可、可恶……我的暗蓝之月……', { expr: 'reveal' });
    if (jo) { S.summon(jo, { dur: .12, rise: 4 }); S.standAct(jo, 'punch', { dx: 20, dur: .3 }); }
    S.impact('purple'); S.sfx('punch', { seed: 1 }); S.shake(3, .3); S.sfxText('ORA!', cap);
    await S.arc(cap, cap.x + 26, 160, 10, .35); S.pose(cap, 'down');
    if (jo) S.recall(jo);
    S.nameCard('fake_tennille');
    await S.wait(1.6);
    await S.title('saiki');
    // 舱底的滴答声越来越快
    for (let i = 0; i < 6; i++) { S.sfx('clock_tick', { rate: 1 + i * .25, vol: .8 }); await S.wait(.32 - i * .04); }
    await lines(S, [['kakyoin', '舱底的箱子……滴答声越来越快了！'], ['joseph', '是炸弹！所有人，上救生艇！', 'shock']]);
    S.sfx('blip'); await S.wait(.15); S.sfx('blip', { rate: 1.3 }); await S.wait(.12); S.sfx('blip', { rate: 1.6 });
    await S.fadeOut(.5);
    // 远景：救生艇划开一段距离，回头看见那艘船炸开（sea_day + 远处小船道具）
    await S.setStage('sea_ch2', { x: 160, y: 168, fade: false, music: null });
    seaAmbient(S, .35);
    for (const cid of crew) { const a = S.actor(cid); if (a) a.visible = false; }
    const yacht = T.prop(S, 'boat', 236, 118, { id: 'far_yacht' });
    seat(S, 116, 178, LIFEBOAT_SEATS);
    T.prop(S, 'lifeboat', 116, 178, { id: 'lifeboat_near' });
    await S.fadeIn(.4);
    await S.wait(.4);
    S.impact(['invert', 'red']); S.sfx('explosion'); S.shake(5, .6);
    S.fx('explosion', { x: 236, y: 110, size: 64 }); S.fx('smoke', { x: 236, y: 106, n: 18, colour: '#605860', life: 2.5, rise: 30 });
    S.sfxText('ドドド', { x: 470, y: 200 });
    if (yacht) yacht.remove = true;
    await S.wait(.8);
    await linesTop(S, [['joseph', 'OH MY GOD……船，没了。', 'shock'], ['polnareff', '乔斯达先生，你坐什么，什么就出事啊。'],
      ['joseph', '这次可不算我的！是那个冒牌船长装的炸弹！'], ['avdol', '冒牌船长绑在船员那条救生艇上了。……到了陆地，交给 SPW。']]);
  }

  // ---------------------------------------------------------------- 雾里漂流一夜 → 货轮出现
  async function drift(S) {
    calmStands();
    await S.setStage('dinghy_ch2', { x: 120, y: 166, fade: true, music: 'sad' });
    seaAmbient(S, .22);
    S.state('ship', 0); S.state('night', 1);
    const [bx, by] = Sf('boat');
    seat(S, bx, by + 16, LIFEBOAT_SEATS);
    T.prop(S, 'lifeboat', bx, by + 16, { id: 'drift_boat' });
    await linesTop(S, [['joseph', 'SPW 已经收到求救信号了。最晚明天，就会有船来接我们。'],
      ['polnareff', '饿死了……有没有人带吃的？']]);
    await S.say('anne', '……我有饼干。（从口袋里掏出一包压扁的饼干）……从厨房拿的。', { name: '安妮', pos: 'top' });
    await linesTop(S, [['polnareff', '原来啃面包的老鼠是你！'], ['polnareff', '你这小鬼，差点害大家喂鲨鱼。']]);
    await S.say('anne', '要你管！你才像只猩猩！', { name: '安妮', pos: 'top' });
    await linesTop(S, [['polnareff', '猩、猩猩？！'], ['kakyoin', '……雾越来越大了。']]);
    await S.say('anne', '喂。……戴帽子的，你叫什么名字？', { name: '安妮', pos: 'top' });
    await linesTop(S, [['jotaro', '……空条承太郎。']]);
    await S.say('anne', '承太郎……我爸爸在新加坡。我已经三年没见过他了。', { name: '安妮', pos: 'top' });
    await linesTop(S, [['jotaro', '……睡吧。']]);
    await S.fadeOut(.8);
    await S.narrate('漫长的一夜过去了。', { pos: 'center', onBlack: true, auto: 1.4 });
    S.state('night', .35);
    S.music('tension');
    await S.fadeIn(.8);
    snd('ship_horn', 'train_horn', { vol: .7 }, { rate: .45, vol: .7 });
    await S.animate(1.2, k => S.state('ship', k < .5 ? 0 : .5));
    await linesTop(S, [['avdol', '……汽笛声？'], ['polnareff', '船！是船！我们得救了！']]);
    S.state('ship', 1); snd('ship_horn', 'train_horn', { vol: 1 }, { rate: .4, vol: .9 }); S.shake(1, .4);
    await linesTop(S, [['joseph', 'SPW 的船？……不对，没听说会派这么大的货轮来。'],
      ['avdol', '舷梯是放下来的。……像是在等我们。'], ['jotaro', '……上去看看。']]);
    await S.fadeOut(.5);
  }

  Object.assign(P, {
    captainTalk, boatIntro, anneReveal, anneJoins, afterDarkMoon, drift,
  });
})();
