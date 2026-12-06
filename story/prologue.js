// prologue.js 按顺序拆成 5 份，这是第 5 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).prologue || (window.JOJO_PARTS.prologue = { links: [] });
  const {
    G, T, F, now, cnt, by, LOC_BELOW_STRIP, jailIntro, jailHelp, setupJail, watchGrab, jailVisitors,
    fightAvdolTest, breakout, standName, memberTalk6, setupKujo6, nensha, STAIRS, stairZ, stairsTick,
    setupStairs, setupSchool, followersPause, setupInfirmary, infirmaryQte, kakSetup, kakSpec,
    fightKakyoin, oraFinish, budScene,
  } = P;

  // ================================================================ 序-14 荷莉病倒（照分镜 s05 0–2.35）
  async function hollyFaints(S) {
    const p = S.player;
    S.music('daily', 0.3);
    const holly = S.spawn('holly', 170, 160, { id: 'holly', facing: -1 });
    for (const id of ['joseph', 'avdol', 'kakyoin']) { const a = S.actor(id); if (a) a.visible = false; }
    p.x = 330; p.y = 164; p.visible = true;
    await S.fadeIn(0.6);
    S.pose(holly, 'wave');
    // 哼着歌挥手，音符跟着 daily 的拍子飘出、ding ×6
    for (let i = 0; i < 6; i++) {
      G.defer(i * 0.1667, () => {
        if (F().hollyDown) return;
        T().floater(S, 'scene:s05_note0' + (i % 3), holly.x + 8, holly.y + 0.5, { z: 44, rise: 16, dur: 1.0, wave: 2 });
        S.sfx('ding', { vol: 0.35, rate: 1 + i * 0.05 });
      });
    }
    await S.wait(1.0);
    // 1.00「ドクン」停住 → 1.40 音乐抽空 → 1.55「ドサッ」倒地
    F().hollyDown = true;
    S.unpose(holly);
    S.sfxText('ドクン', holly, { dur: 0.6 });
    S.sfx('heartbeat', 0.9);
    S.pose(holly, 'faint');
    await S.wait(0.4);
    S.stopMusic(0.1);
    await S.wait(0.15);
    holly.visible = false;
    const down = T().prop(S, 'scene:s05_holly_down', holly.x, holly.y, { id: 'holly_down' });
    S.sfxText('ドサッ', { wx: holly.x, wy: holly.y, wz: 16 }, { dur: 0.7 });
    S.sfx('thud', 0.9);
    S.cue('sting_shock');
    S.impact('invert');
    S.music('sad', 0.5);
    S.fx('vines', { x0: holly.x - 4, y0: holly.y - 10, x1: holly.x + 16, y1: holly.y - 30, t1: 0.8, colour: ['#1a1030', '#3aa860', '#a8f090', '#8a44d8'], thorns: true, strands: 3 }, { life: 3.0 });
    S.mark('pro_holly_down');
    await S.wait(0.6);
    await S.walk(p, holly.x + 30, holly.y + 2, { anim: 'run', speed: 110 });
    S.face(p, -1);
    S.pose(p, 'shock');
    await S.say('jotaro', '……老妈！？');
    S.unpose(p);
    await S.fadeOut(0.6);
    if (down) down.remove = true;
    holly.remove = true;
  }

  // ================================================================ 序-15 卧室（照分镜 s05 2.35–6.65）→ 序-16 找 DIO（自由 / 解谜）
  function setupBedroom(S) {
    const st = G.STAGES.bedroom_pro;
    const medicCid = S.cid('scene:s19_medic');
    st.props = [];
    st.npcs = [
      T().npc('holly', 'holly', 150, 166, { name: '荷莉', label: '荷莉', anim: 'bed', facing: 1, noTurn: true, talk: talkHollyBed }),
      T().npc(medicCid, 'medic', 60, 158, { name: 'SPW 财团的医生', label: 'SPW 医生', facing: 1, talk: talkMedic }),
    ];
    st.hotspots = [
      {
        id: 'photo', x: 250, y: 170, r: 16, ry: 10, label: '念写的照片', tags: ['detail', 'nensha'],
        photo: { frames: [2, 2, 2] },
        use: async (S, h, L) => {
          if (L.cid === 'jotaro') { await S.say('jotaro', 'DIO 的背影。……背景太暗。'); return; }
          if (L.cid === 'joseph') { await S.say('joseph', '再念写一次？……相机的钱算我的。'); return; }
          if (L.cid === 'avdol') {
            if (F().flyFound) { F().p17 = true; return; }
            await S.say('avdol', '我总觉得照片里有什么……承太郎，你的眼睛比较尖。');
            return;
          }
          await S.say(L.cid, '……照片。');
        },
        look: async (S, h, L) => {
          if (L.cid === 'jotaro') { await findFly(S); return; }
          if (L.cid === 'joseph') { await S.say('joseph', '拍出来一样。线索一定就在这张照片里。'); return; }
          await S.say(L.cid, '……');
        },
      },
      {
        id: 'window', x: 210, y: 152, ly: 74, r: 16, label: '障子窗', tags: ['life'],
        use: async (S, h, L) => S.say(L.cid, by(L, { jotaro: '天黑了。', joseph: '东京的黄昏。……很久没看了。', _: '……' })),
        look: async (S) => S.say('avdol', '窗外没有敌人的气息。至少今晚没有。'),
      },
    ];
    st.onLook = async (S, L) => S.say(L.cid, by(L, {
      jotaro: '……老妈的呼吸很浅。', joseph: '这里没有相机……照片就在桌上。', avdol: '这间屋子里，Holly 女士的生命之火……在一点点变小。', _: '……',
    }));
    st.triggers = [];
  }
  async function talkHollyBed(S, me, L) {
    const lead = S.player;
    if (lead.cid === 'joseph') { await S.say('holly', '爸爸，对不起，让你担心了……', { expr: 'sick', actor: me }); return; }
    if (lead.cid === 'avdol') { await S.say('holly', '阿布德尔先生……纳豆，下次一定请您吃……', { expr: 'sick', actor: me }); return; }
    await S.say('holly', '大家……怎么都这个表情。妈妈没事的哦……', { expr: 'sick', actor: me });
    await S.say('jotaro', '……睡吧。');
  }
  async function talkMedic(S, me) { await T().say(S, me, '退烧药没有用。这不是普通的病。'); }
  async function talkKakyoin16(S) {
    const n = cnt('kak16');
    if (n % 2 === 1) await S.say('kakyoin', '被肉芽控制的那段时间，脑子里只有 DIO 的声音。');
    else await S.say('kakyoin', '你妈妈……是个好人。');
  }
  // 星之眼：〔POV〕照片放大 z 3，右下角的小黑点放大成一只苍蝇
  async function findFly(S, automatic = false) {
    S.hint(null);
    const ph = T().insert(S, { bg: '#1a1410', parts: [{ kind: 'sprite', cid: 'prop:photo', anim: 'idle', frame: 2, x: 160, y: 158, scale: 7 }] });
    await S.wait(0.4);
    S.fx('glint', { x: 196, y: 140, size: 8 }, { space: 'canvas', tag: 'insert' });
    S.sfx('glint', 0.8);
    await S.zoom(3, 196 + (G.cam ? G.cam.x : 0), 140 + (G.cam ? G.cam.y : 0), 0.3);
    S.mark('pro_fly');
    if (automatic) await S.narrate('承太郎：照片角落……有一只苍蝇。', { auto: 2 });
    else await S.say('jotaro', '照片角落……有一只苍蝇。');
    await S.zoom(1, null, null, 0.2);
    ph.close();
    F().flyFound = true;
    F().flyT = G.clk.world;
  }
  async function bedroomScene(S) {
    const p = S.player;
    await S.join('kakyoin');
    S.leadable('kakyoin', false, { msg: '……让我先看看你妈妈的情况。', look: 'gray' });
    const jo = S.actor('joseph'), av = S.actor('avdol'), kak = S.actor('kakyoin');
    for (const a of [jo, av]) if (a) a.visible = false;
    const jk = T().prop(S, 'scene:s05_joseph_kneel', 120, 158, { id: 'jo_kneel', facing: 1 });
    const ak = T().prop(S, 'scene:s05_avdol_kneel', 200, 158, { id: 'av_kneel', facing: -1 });
    p.x = 240; p.y = 170; p.facing = -1;   // y 170：站在榻榻米上托盘的前面（原来 158 正好踩在托盘上）
    if (kak) { kak.x = 270; kak.y = 158; kak.facing = -1; kak.visible = true; kak.follow = null; }
    S.music('sad', 0.5);
    await S.fadeIn(0.6);
    await S.say('avdol', '她的替身正在反噬她的身体……', { expr: 'grave', actor: ak || undefined });
    if (jk) { jk.visible = false; }
    const reach = T().prop(S, 'scene:s05_joseph_reach', 120, 158, { id: 'jo_reach', facing: 1 });
    await S.say('joseph', 'Holly 的身体撑不住替身。她一直忍着，什么都没跟我们说……', { expr: 'grave' });
    await S.say('joseph', '这样下去，她撑不过五十天！', { expr: 'grave' });
    // 〔特写〕荷莉病容 ×4 + 红色大字「50」「天」随心跳砸出
    const cu = await T().closeup4(S, { cid: 'holly', expr: 'sick', bg: 'menace', colours: ['#4a0a18', '#140006'], hold: true, impact: true });
    S.sfx('heartbeat', 0.9);
    S.sfx('punch_heavy', { vol: 0.8, rate: 0.6 });
    S.title('day50', { x: 290, y: 180, pop: 0.18, dur: 1.4 });
    await S.wait(0.8);
    S.sfx('heartbeat', 0.9);
    S.sfx('punch_heavy', { vol: 0.8, rate: 0.6 });
    S.mark('pro_50days');
    await S.title('day_unit', { x: 380, y: 196, pop: 0.18, dur: 1.0 });
    cu.close();
    await T().say(S, 'medic', 'SPW 财团会派医疗团队二十四小时守着她。……各位，请去做该做的事。');
    await S.say('joseph', '打倒 DIO，Holly 的替身就会停下来。可那家伙……到底在哪？');
    // 回到自由走动：跪着的两人站起来（换回队员本体）
    if (reach) reach.remove = true;
    if (jk) jk.remove = true;
    if (ak) ak.remove = true;
    if (jo) { jo.visible = true; jo.x = 120; jo.y = 160; }
    if (av) { av.visible = true; av.x = 200; av.y = 160; }
    T().prop(S, 'photo', 250, 170, { id: 'photo_prop', frame: 2, z: 2 });
    T().memberTalk({ kakyoin: talkKakyoin16 });
    S.hint('念写的照片放在矮桌上。换着人，按 U 看看。', 7);
    T().goal(S, { x: 250, y: 170, h: 24, label: '照片', delay: 7.5, every: 16, done: () => !!F().flyFound,
      text: '走到矮桌的照片前，换着人（Q）按 U 看看——谁的眼睛最尖？' });
    T().goal(S, { x: 250, y: 170, h: 24, label: '照片', every: 12, done: () => !!F().p17, when: () => !!F().flyFound && !S.busy,
      text: '照片角落有一只苍蝇——换成阿布德尔（Q），让他看看照片（按 E）' });
  }
  // 卡住保护（规划 §1.3 第 2 条）：40 s 提示 → 70 s 替玩家做完；找到苍蝇 20 s 后还没换阿布德尔 → 自动换人走过去
  async function autoFly(S) {
    S.setLeader('jotaro', { force: true });
    await S.walk(S.player, 236, 170, { speed: 70 });
    S.face(S.player, 1);
    const h = G.world.stage.hotspots.find((x) => x.id === 'photo');
    if (G.LOOK && G.LOOK.jotaro) await G.LOOK.jotaro.run(S, S.player, h);
    await findFly(S, true);
  }
  async function autoAvdol(S) {
    S.setLeader('avdol', { force: true });
    await S.walk(S.player, 236, 170, { speed: 70 });
    S.face(S.player, 1);
    F().p17 = true;
  }
  async function bedroomFree(S) {
    const t0 = now();
    let hinted = false, auto1 = false, auto2 = false;
    await S.until(() => {
      if (F().p17) return true;
      if (S.busy) return false;
      const el = now() - t0;
      if (!F().flyFound) {
        if (el > 40 && !hinted) { hinted = true; S.hint('阿布德尔：用替身的眼睛看看照片。（按 U）', 8); }
        else if (el > 60 && !auto1) {
          auto1 = true;
          S.run(async S2 => { await autoFly(S2); await autoAvdol(S2); }).catch(G.cancelIgnore);
        }
      } else if (now() - (F().flyT || 0) > 20 && !auto2) { auto2 = true; S.run(autoAvdol).catch(G.cancelIgnore); }
      return false;
    });
  }

  // ================================================================ 序-17 决心（照分镜 s05 6.65–10.55）
  async function resolveScene(S) {
    const kak = S.actor('kakyoin');
    S.setLeader('jotaro', { force: true, silent: true });
    const p = S.player;
    if (p.x > 230) await S.walk(p, 220, 166, { speed: 60 });
    await S.say('avdol', '这种苍蝇，只在埃及阿斯旺一带的尼罗河边才有。');
    await S.say('avdol', 'DIO……在埃及。');
    await S.say('joseph', '明天一早就有飞往开罗的飞机。');
    // 〔局部 insert〕承太郎的手：张开、发抖 → 攥紧「ギュッ」；身后白金之星升起、ゴゴゴ
    const fist = T().insert(S, {
      bg: 'menace', colours: ['#2a1a50', '#0a0418'],
      parts: [
        { kind: 'sprite', cid: 'starplat', anim: 'portrait', frame: 0, x: 220, y: 230, scale: 3, alpha: 0.7 },
        { kind: 'sprite', cid: 'scene:s05_fist', anim: 'idle', frame: 0, x: 140, y: 150, scale: 4, jitter: 1 },
      ],
    });
    S.animate(1.4, (k) => { fist.parts[0].y = 230 - 70 * k; });
    await S.wait(0.6);
    fist.parts[1].frame = 1; fist.parts[1].jitter = 0;
    S.sfxText('ギュッ', { x: 280, y: 200 }, { dur: 0.7 });
    S.fx('shockwave', { x: 140, y: 120, r_max: 40, width: 2 }, { space: 'canvas', tag: 'insert' });
    S.sfx('punch_heavy', { vol: 0.5 });
    const mm = S.menacing({ x: 470, y: 120, n: 4 });
    S.sfx('menacing', 0.6);
    await S.wait(0.8);
    await S.say('jotaro', '……我去把DIO揍扁。', { expr: 'glare' });
    mm.stop();
    fist.close();
    if (kak) { kak.visible = true; kak.x = 300; kak.y = 166; await S.walk(kak, 262, 164, { speed: 50 }); S.face(kak, p); }
    await S.say('kakyoin', '我也一起去。');
    await S.say('jotaro', '……为什么。');
    await S.say('kakyoin', '……谁知道呢。');
    await S.say('kakyoin', '开玩笑的。你救了我的命——这就够了。');
    S.leadable('kakyoin', true);
    S.sfx('power_up');
    await S.notice({ who: 'kakyoin', title: '', text: '—— 花京院典明 加入了队伍！——' });
  }

  // ================================================================ 序-18 出发（照分镜 s05 10.55–12.90）
  async function departure(S) {
    S.party(['jotaro', 'joseph', 'avdol', 'kakyoin'], { leader: 'jotaro' });
    await S.setStage('gate_pro', { x: 120, y: 152, facing: 1, music: null });
    S.camera(0);
    const ids = ['jotaro', 'joseph', 'avdol', 'kakyoin'];
    const acts = ids.map((id) => S.actor(id)).filter(Boolean);
    acts.forEach((a, i) => { a.follow = null; a.x = 120 - i * 18; a.y = 150 + (i % 2) * 4; a.facing = 1; a.tint = { color: '#0a0610', k: 0.9 }; a.outline = '#ffb060'; });
    S.sfx('wind', 0.6);
    S.camera(60);
    const walks = acts.map((a, i) => G.wait(i * 0.35).then(() => S.walk(a, 330 - i * 20, a.y, { speed: 34 })));
    let k = 0;
    T().every(0.33, () => { k++; S.sfx('footstep', { vol: 0.3, seed: k % 4 }); }, () => k >= 14);
    await S.wait(1.0);
    S.music('travel', 0.8);
    S.cue('sting_reveal');
    S.sfx('dododo', 0.7);
    S.sfxText('ドドド', { x: 120, y: 260 }, { dur: 1.4, jitter: 2 });
    S.sfxText('ドドド', { x: 520, y: 260 }, { dur: 1.4, jitter: 2 });
    S.mark('pro_egypt');
    await S.title('egypt', { y: 150, dur: 1.8 });
    await Promise.all(walks);
    acts.forEach((a) => { a.tint = null; a.outline = null; });
    await S.tbc({ hold: 2.0 });
    S.mark('pro_tbc');
  }

  // ================================================================ 序章主流程
  G.STORY.prologue = async function (S) {
    // 序章开头：片头 op → 序幕 coffin → 黑场 0.3 s → 篇章卡
    await S.video('op');
    await S.video('coffin');
    G.fadeA = 1;
    await S.wait(0.3, 'ui');
    G.fadeA = 0;
    await S.chapterCard('prologue');
    // 序-1 / 序-2 牢房（只有承太郎；不教 Q）
    S.party(['jotaro'], { leader: 'jotaro' });
    setupJail(S);
    G.fadeA = 1;
    await S.setStage('jail_pro', { x: 148, y: 124, facing: 1, music: 'daily' });
    await S.run(jailIntro);
    // 自由探索：调查够了去床上躺下 / 调查满 JAIL_AUTO 样听见脚步声，才进荷莉来接的剧情（没有倒计时）
    watchGrab(S);
    jailHelp(S);
    await S.until(() => !!F().jailReady && !S.busy);
    // 序-3 → 序-3b（掰铁栏出来）→ 序-4（走廊教学战）→ 序-5
    await S.run(async (S2) => {
      await jailVisitors(S2);
      await breakout(S2);
      await fightAvdolTest(S2);
      await standName(S2);
    }, { keepLocked: true });
    // 序-6 空条家（白天）
    S.party(['jotaro', 'joseph', 'avdol'], { leader: 'jotaro' });
    setupKujo6(S);
    await S.setStage('kujo_pro', { bg: 'kujo_house_day', x: 200, y: 164, facing: -1, music: 'daily' });
    T().prop(S, 'camera', 64, 150, { id: 'camera_prop', z: 8 });
    T().memberTalk(memberTalk6);
    await S.run(async (S2) => {
      S2.location('kujo', { y: LOC_BELOW_STRIP });
      S2.hint('Q 换队长。每个人按 U 调查的方式都不一样。', 7);
    });
    // 先让人自己逛一会儿；12 s 后指一下相机（乔瑟夫当队长在相机前按 U = 念写）
    T().goal(S, { x: 64, y: 150, h: 18, label: '拍立得', delay: 12, every: 16, done: () => !!F().p7,
      text: '外公的拍立得在左边矮桌上——按 Q 换成乔瑟夫，走到相机前按 U' });
    const t6 = now();
    await S.until(() => F().p7 || now() - t6 > 60);
    // 序-7 念写 → 夜 → 第二天早上
    await S.run(nensha, { keepLocked: true });
    // 序-8 上学路（外公和阿布德尔留在家里）：坡顶小路 → 走下长石阶（序-8b 在半路出事）→ 往右走到校门 → 走进校门
    S.leave('joseph'); S.leave('avdol');
    T().memberTalk({});     // 空条家给队员挂的搭话清掉（不然承太郎自己也算一个能搭话的“NPC”）
    setupStairs(S);
    await S.setStage('stairs_pro', { x: 56, y: 155, facing: 1, music: 'daily' });
    stairsTick();
    await S.run(async (S2) => {
      S2.location('school', { y: LOC_BELOW_STRIP });
      for (const [id, slot] of [['girlA', 2], ['girlB', 3]]) { const g = S2.actor(id); if (g) { S2.follow(g, 'player'); g.followSlot = slot; } }
      followersPause(S2, [['girlA', 2], ['girlB', 3]], () => F().p8b);
      S2.hint('外公和阿布德尔留在家里。', 4);
      // 爱心从女生头顶冒出来：她们站在台阶上时头顶也跟着高（z 加上脚下那一级的高度）
      T().every(3.1, () => { const g = S2.actor(Math.random() < 0.5 ? 'girlA' : 'girlB'); if (g && g.follow) T().floater(S2, 'scene:s02_heart', g.x, g.y + 0.5, { z: 44 + stairZ(g.x), rise: 12, dur: 1.0 }); }, () => F().p8b);
    });
    T().goal(S, { x: STAIRS.x0 + 8, y: 155, h: 44 + STAIRS.top, label: '石阶', delay: 4.5, every: 15, done: () => !!F().p8b,
      text: '上学去——往右走，走下石阶' });
    await S.until(() => F().p8c);
    // 离开石阶：人的高度、影子交还给引擎
    for (const a of (G.party && G.party.members) || []) { a.z = 0; a.shadow = true; a.mem.stairManual = false; }
    setupSchool(S);
    await S.setStage('school_pro', { x: 24, y: 160, facing: 1, music: 'daily' });
    T().goal(S, { x: 236, y: 146, label: '校门', delay: 0.5, every: 15, done: () => !!F().p9go,
      text: '去保健室包扎一下（走到校门口，往上走进去）' });
    await S.until(() => F().p9go);
    // 序-9 保健室
    setupInfirmary(S);
    await S.run(async (S2) => {
      // 从门口进来（门开着），走进屋里再把门拉上
      await S2.setStage('infirmary_pro', { x: 299, y: 152, facing: -1, music: 'tension' });
      if (G.audio && G.audio.duck) G.audio.duck(0.6, 30);
      await S2.walk(S2.player, 280, 160, { speed: 55 });
      S2.state('door', 0); S2.sfx('door', 0.6);
    });
    T().goal(S, { x: 230, y: 156, label: '校医', every: 15, done: () => !!F().sat, text: '找校医包扎一下（走到她跟前按 E）' });
    await S.until(() => F().noteRead);
    // 9b → QTE → 序-10 序2 → 序-11（校门上上午的人都散了：清掉 NPC 和触发区）
    Object.assign(G.STAGES.school_pro, { npcs: [], hotspots: [], triggers: [], onLook: null });
    await S.run(async (S2) => {
      await infirmaryQte(S2);
      await S2.setStage('school_pro', { x: 150, y: 150, facing: 1, music: 'battle' });
      await fightKakyoin(S2);
      await oraFinish(S2);
    }, { keepLocked: true });
    // 序-12 / 序-13 空条家·肉芽（下午）
    await S.join('joseph'); await S.join('avdol');
    G.STAGES.kujo_pro.npcs = []; G.STAGES.kujo_pro.hotspots = []; G.STAGES.kujo_pro.onLook = null;
    await S.run(async (S2) => {
      await S2.setStage('kujo_pro', { bg: 'kujo_house_day', x: 20, y: 164, facing: 1, music: 'tension', fade: false });
      await budScene(S2);
      // 序-14 荷莉病倒（早上）
      await S2.setStage('kujo_pro', { bg: 'kujo_house_morning', x: 330, y: 164, facing: -1, music: null, fade: false });
      await hollyFaints(S2);
    }, { keepLocked: true });
    // 序-15 卧室 → 序-16 找 DIO
    setupBedroom(S);
    await S.run(async (S2) => {
      await S2.setStage('bedroom_pro', { x: 240, y: 170, facing: -1, music: 'sad', fade: false });
      await bedroomScene(S2);
    });
    await bedroomFree(S);
    // 序-17 决心 → 序-18 出发 → TBC
    await S.run(async (S2) => {
      await resolveScene(S2);
      await departure(S2);
    }, { keepLocked: true });
  };

  // 星尘试炼的关卡工厂（序章没有挑战登记，登记在文件末尾）：剧情里的 fightKakyoin 和试炼共用下面同一份布景 / 配置
  G.TRIAL_SRC = G.TRIAL_SRC || {};
  G.TRIAL_SRC['b01_kakyoin'] = {
    chapter: 'prologue', pack: '_pro',
    setup: async S => {
      // 试炼第 1 关进来时还没有地图（剧情是 1865 行先 setStage 再开打），所以这里自己进图；
      //   setStage 同时把上一轮试炼留在这张图上的花京院、门的状态都清回开打前的样子
      await S.setStage('school_pro', { x: 150, y: 150, facing: 1, music: 'battle' });
      const st = G.world.stage;
      if (st) { st.npcs = []; st.hotspots = []; st.triggers = []; st.onLook = null; }
      await kakSetup(S, { trial: true });
    },
    spec: o => {
      const s = kakSpec(o);
      if (!o.trial) return s;
      // 门口的花京院只是布景，战斗里那个是它开打时替换掉的；试炼里没有这段过场，先收掉免得站着两个花京院
      //   剧情版 onWave 的第一步是 unpose（kakSetup 把 Boss 摆成了「被附身」姿势，hold 为真，动画播完不会回到待机）：试炼换了 onWave 就把它丢了，补回来
      s.onWave = async (S2, wi, spawned) => { const door = S2.actor('kakyoin_e'); if (door && door !== spawned[0]) door.remove = true; S2.unpose(spawned[0]); };
      return s;
    },
  };
  for (const link of P.links) link();
})();
