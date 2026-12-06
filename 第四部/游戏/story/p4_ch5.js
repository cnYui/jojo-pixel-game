// p4_ch5.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch5 || (window.JOJO_PARTS.p4_ch5 = { links: [] });
  const {
    G, T, P4, C5, F, now, NAME_TOP, ST, snapTo, beatCalendar, beatVisit, setupDoor, beatNextDay,
    beatWindow, beatAfter,
  } = P;

  function setupStudio(S) {
    const st = G.world.stage;
    st.hotspots.push(
      { id: 'hole', x: 398, y: 150, r: 22, ry: 14, label: '墙上的洞', tags: ['fix'], fx: 398, fy: 106,
        use: async (S2) => { await S2.say('josuke', '露伴撞出来的。……准确说是我打出来的。'); },
        look: async (S2) => {
          if (F().holeFixed) return;
          F().holeFixed = true;
          S2.state('hole', 0);
          S2.mark('ch5_hole_fix');
          await S2.say('josuke', '……这家伙的墙倒是我打坏的。修好就两清了。');
        } },
      { id: 'desk', x: 234, y: 150, r: 18, label: '画桌', use: async (S2) => { await S2.say(null, 'G 笔、墨水瓶、网点纸。桌角还压着一张康一的速写。'); } },
      { id: 'cabinet', x: 396, y: 150, r: 14, label: '原稿柜', use: async (S2) => { await S2.say('josuke', '原稿堆到天花板了……这人到底画了多少。'); } },
      { id: 'shelves', x: 98, y: 150, r: 18, label: '书架', use: async (S2) => { await S2.say(null, '一整排画集和解剖图鉴。蜘蛛那一本翻得最旧。'); } },
      { id: 'bust', x: 448, y: 150, r: 14, label: '石膏像', use: async (S2) => { await S2.say('josuke', '……这个石膏像的眼神，跟主人一个样。'); } },
    );
    st.triggers.push({ x0: -20, x1: 52, run: async () => { if (F().holeFixed) F().leaveStudio = true; } });
    T().goal(S, { x: 398, y: 150, label: '墙洞', delay: 20, every: 15, done: () => !!F().holeFixed, text: '墙上被打出个洞：走过去按 U 修好' });
    T().goal(S, { x: 50, y: 160, label: '出门', delay: 5, every: 15, when: () => !!F().holeFixed, done: () => !!F().leaveStudio, text: '从左边的门出去' });
  }

  // ================================================================ 节拍 7 几天后：承太郎、水渠
  async function beatJotaro(S) {
    const p = S.player;
    await S.setStage('ditch_ch5', { x: 60, y: 160, facing: 1, music: 'tension', fade: false });
    const jt = S.actor('jotaro4');
    if (jt) Object.assign(jt, { x: 150, y: 156, facing: -1, follow: null });
    snapTo({ x: 160 });
    await S.title('days_later', { y: 110 });
    await S.fadeIn(0.5);
    S.mark('ch5_jotaro');
    await S.say('jotaro4', '仗助。音石明以前用箭射过一只老鼠。');
    await S.say('josuke', '老鼠？……被箭射中的老鼠，也会有替身？', { expr: 'shock' });
    await S.say('jotaro4', '它跑了。放着不管，这个镇上迟早会出事。');
    await S.say('jotaro4', '脚印顺着水渠往上游去。……仔细看。');
    if (G.party.rebuildFollow) G.party.rebuildFollow();
    void p;
  }
  function setupDitch(S) {
    const st = G.world.stage;
    st.hotspots.push(
      { id: 'tracks', x: 300, y: 150, r: 18, ry: 12, label: '脚印', tags: ['detail'], use: async (S2) => { await S2.say('josuke', '小小的爪印……一路往右边去了。'); },
        look: async (S2) => { F().tracks = true; S2.mark('ch5_ditch'); await S2.say('jotaro4', '脚印往上游去了。步子很稳，不像是在逃。'); } },
      { id: 'trap', x: 362, y: 152, r: 14, label: '捕鼠笼', tags: ['detail'], use: async (S2) => { await S2.say('josuke', '捕鼠笼，空的。'); },
        look: async (S2) => { await S2.say('jotaro4', '笼子是新放的。有人专门在抓它。'); } },
      { id: 'camera', x: 528, y: 152, r: 14, label: '摄像机', tags: ['detail'], use: async (S2) => { await S2.say('josuke', '谁在田边架摄像机啊？'); },
        look: async (S2) => { await S2.say('jotaro4', '对着水渠拍的。……牧场那边的人放的。'); } },
      { id: 'drain', x: 474, y: 150, r: 14, label: '排水口', use: async (S2) => {
        S2.sfx('drip', 0.6);
        await S2.say('josuke', '排水口旁边那一团是……', { expr: 'shock' });
        await S2.say('josuke', '……不，还是别看了。');
      } },
      { id: 'sluice', x: 120, y: 150, r: 14, label: '水闸', use: async (S2) => { await S2.say(null, '小水闸。手轮锈住了。'); } },
    );
    st.triggers.push({ x0: 612, x1: 680, run: async () => { if (F().tracks) F().toFarm = true; else if (!F().tracksHint) { F().tracksHint = true; S.hint('先看看脚印往哪去（Q 换承太郎，对着脚印按 U）', 6); } } });
    T().goal(S, { x: 300, y: 150, label: '脚印', delay: 25, every: 15, done: () => !!F().tracks, text: 'Q 换成承太郎，对着桥边的脚印按 U' });
    T().goal(S, { x: 626, y: 160, label: '上游', delay: 4, every: 15, when: () => !!F().tracks, done: () => !!F().toFarm, text: '顺着脚印往右走' });
  }

  // ================================================================ 节拍 9 牧场外：打空罐
  const CANS = [[318, 118], [334, 118], [350, 118], [366, 118], [382, 118], [398, 118]];
  async function ballAt(S, a, cx, cy, hit) {
    S.face(a, 1);
    await S.summon(a, { dur: 0.1, rise: 4 });
    S.standAct(a, 'punch', { dx: 14, z: 6, dur: 0.4 });
    S.sfx('ricochet', 0.6, 1.4);
    await S.wait(0.12);
    if (hit) { S.sfx('clang', 0.8); S.fx('hit_spark', { x: cx, y: cy - 6, size: 8, accent: '#ffffff' }); S.sfxText('叮', { wx: cx, wy: 150, wz: 150 - cy + 8 }, { dur: 0.5 }); }
    else { S.fx('dust', { x: cx, y: cy + 10, n: 3 }, { life: 0.5 }); }
    await S.wait(0.25);
    S.recall(a);
  }
  async function beatCans(S) {
    const p = S.player;
    await S.setStage('farm_out_ch5', { x: 40, y: 160, facing: 1, music: 'tension' });
    S.location('farm', { y: NAME_TOP });
    const jt = S.actor('jotaro4');
    if (jt) { jt.follow = null; await S.walk(jt, 270, 152, { speed: 50 }); S.face(jt, 1); }
    await S.walk(p, 240, 160, { speed: 50 });
    S.face(p, 1);
    await S.say('jotaro4', '老鼠又小又快。拳头够不着它，得会打远的。');
    await S.say('jotaro4', '看好了。', {});
    await ballAt(S, jt, CANS[0][0], CANS[0][1], true);
    await S.say('josuke', '弹钢珠……？疯狂钻石也能这么干？', { expr: 'shock' });
    S.hint('按 J：疯狂钻石弹钢珠，打篱笆上的空罐', 6);
    const outs = [];
    for (let i = 1; i <= 3; i++) {
      const r = await S.press({ key: 'attack', window: 1.4, label: '按 J 弹钢珠！' });
      const hit = r !== 'miss' && i !== 3;
      outs.push(hit);
      await ballAt(S, p, CANS[i][0], CANS[i][1], hit);
    }
    S.hint(null);
    await S.say('jotaro4', '……偏了一点。');
    await S.say('josuke', '两发里中了两发，不算差吧！', { expr: 'smile' });
    // 承太郎把剩下的一口气打穿
    await S.summon(jt, { dur: 0.1, rise: 4 });
    S.standAct(jt, 'punch', { dx: 14, z: 6, dur: 0.6 });
    for (let i = 0; i < 3; i++) { S.sfx('ricochet', 0.5, 1.5); S.sfx('clang', 0.6); await S.wait(0.1); }
    S.state('cans', 1);
    S.recall(jt);
    S.mark('ch5_cans');
    await S.say('jotaro4', '它可不会站着等你打。');
    void outs;
  }
  function setupFarmOut(S) {
    const st = G.world.stage;
    st.hotspots.push(
      { id: 'doghouse', x: 239, y: 150, r: 16, label: '狗屋', use: async (S2) => { S2.sfx('metal_scrape', 0.3); await S2.say('josuke', '链子还拴着，狗不见了。碗是空的。'); } },
      { id: 'laundry', x: 252, y: 150, r: 12, label: '晾着的衣服', use: async (S2) => { F().laundry = true; await S2.say('josuke', '衣服晾了好几天了吧……都没人收。'); } },
      { id: 'milk', x: 204, y: 150, r: 12, label: '牛奶桶', use: async (S2) => { await S2.say(null, '牛奶桶是满的，已经馊了。'); } },
      { id: 'barn', x: 393, y: 150, r: 16, label: '谷仓', use: async (S2) => { S2.sfx('cow_moo', 0.4); await S2.say(null, '谷仓里只有牛在叫。'); } },
      { id: 'door', x: 103, y: 150, r: 16, label: '屋门', use: async () => { F().enterHouse = true; } },
    );
    T().goal(S, { x: 103, y: 150, label: '屋门', delay: 30, every: 15, done: () => !!F().enterHouse, text: '进屋看看：走到门口按 E' });
  }
  async function beatFarmIn(S) {
    const p = S.player, jt = S.actor('jotaro4');
    S.hint(null);
    if (jt) { jt.follow = null; await S.walk(jt, p.x + 30, p.y - 4, { speed: 60 }); S.face(jt, p); }
    await S.say('jotaro4', '一点人声都没有。这家的主人，大概已经……');
    await S.say('josuke', '……别说了。分头找吧。');
    await S.say('jotaro4', '我去谷仓。屋里交给你。');
    if (jt) { S.walk(jt, 520, 152, { speed: 60 }).catch(G.cancelIgnore); }
    S.mark('ch5_farm');
    S.sfx('creak', 0.7);
    S.party(['josuke'], { leader: 'josuke' });
    await S.setStage('farm_ch5', { x: 80, y: 160, facing: 1, music: 'tension' });
    await S.wait(0.4);
    S.sfx('doll_scurry', 0.6);
    await S.say('josuke', '……桌子底下有东西在动。', { expr: 'shock' });
    S.music('battle', 0.3);
    await S.vs({ key: 'ratt', hero: 'josuke', enemy: { cid: 'rat_a', anim: 'aim' } });
    G.uifx.vsTag('ratt');
    S.standCard('ratt', { y: NAME_TOP });
  }

  // ================================================================ 节拍 11 冰箱、手套、虫食、两发子弹
  async function beatFarmAfter(S) {
    const p = S.player;
    S.stopMusic(0.5);
    await S.wait(0.6);
    await S.say('josuke', '……打中了。');
    await S.walk(p, 258, 156, { speed: 50 });
    S.face(p, 1);
    await S.say('josuke', '冰箱门开着一条缝。');
    S.sfx('creak', 0.8);
    await S.fadeOut(0.12);
    S.sfx('fridge', 0.8);
    await S.wait(1.2);
    S.sfx('heartbeat', 0.4);
    await S.narrate('……', { pos: 'top' });
    S.sfx('thud', 0.8);
    S.mark('ch5_fridge');
    await S.fadeIn(0.4);
    S.face(p, -1);
    await S.say('josuke', '……原来主人早就……', { expr: 'shock' });
    // 承太郎进来：右手手套在冒烟
    const jt = S.spawn('jotaro4', 20, 152, { id: 'jotaro4_in', facing: 1, name: '空条承太郎' });
    await S.walk(jt, p.x - 34, p.y - 2, { speed: 50 });
    let smoking = true;
    const smoke = async () => { while (smoking) { S.fx('smoke', { x: jt.x + 8, y: jt.y - 18, n: 2, rise: 10, life: 0.5, colour: '#e0a0d0' }, { life: 0.6 }); await S.wait(0.35); } };
    smoke().catch(G.cancelIgnore);
    await S.say('jotaro4', '谷仓里还有一只。……被它的飞镖擦到了手。');
    S.face(p, jt);
    await S.say('josuke', '别动，我来。', {});
    await S.summon(p, { dur: 0.12, rise: 4 });
    S.standAct(p, 'reach', { dx: -18, z: 2, dur: 0.8 });
    smoking = false;
    P4().fixGlow(S, jt.x + 8, jt.y - 18);
    await S.wait(0.6);
    S.recall(p);
    S.mark('ch5_glove');
    await S.say('jotaro4', '……多谢。另一只跑了。');
    // SPW 来电
    for (let i = 0; i < 2; i++) { S.sfx('ding', 0.6); await S.wait(0.35); }
    await S.say('spw_phone', '承太郎先生，查清楚了：音石明射过的老鼠是两只。', { portrait: false, name: 'SPW 财团' });
    await S.say('jotaro4', '这一带的下水道已经全堵上了。它出不了这片山。');
    await S.narrate('牧场的摄像机里，一只耳朵缺了一块的老鼠，从镜头前跑了过去。', { pos: 'top' });
    await S.say('jotaro4', '耳朵上有缺口的那只……就叫它“虫食”。');
    S.mark('ch5_mushikui');
    S.sfx('clang', 0.4, 1.6);
    await S.say('jotaro4', '拿着。步枪子弹，你用疯狂钻石弹出去。');
    await S.say('jotaro4', '只有两发。');
    S.mark('ch5_bullets');
    await S.say('josuke', '……两发。', { expr: 'shock' });
  }

  // ================================================================ 节拍 12 池塘、捕鼠夹、时停
  async function beatPond(S) {
    const p = S.player;
    await S.setStage('hill_ch5', { x: 60, y: 160, facing: 1, music: 'tension' });
    const jt = S.spawn('jotaro4', 30, 154, { id: 'jotaro4', facing: 1, name: '空条承太郎' });
    S.walk(jt, 220, 154, { speed: 48 }).catch(G.cancelIgnore);
    await S.walk(p, 262, 160, { speed: 48 });
    await S.say('josuke', '脚印……到池塘边就没了。');
    S.sfx('splash', 0.7);
    S.fx('water_splash', { x: 250, y: 146, size: 0.8 });
    p.play('hurt');
    await S.wait(0.4);
    p.play('idle');
    S.mark('ch5_pond');
    await S.say('josuke', '哇！鞋……掉水里了！', { expr: 'shock' });
    S.face(jt, 1);
    await S.say('jotaro4', '……它是故意把脚印留到这里的。');
    await S.say('jotaro4', '它绕回来了。被盯上的是我们。');
    // 捕鼠夹 → 飞镖 → 时停
    await S.walk(p, 300, 162, { speed: 40 });
    S.sfx('clang', 0.9);
    S.shake(2, 0.2);
    await S.say('josuke', '捕鼠夹？！谁在草里放这种——', { expr: 'shock' });
    S.sfx('knife_hit', 0.9);
    p.play('hurt');
    S.fx('smoke', { x: p.x + 2, y: p.y - 30, n: 3, rise: 8, life: 0.5, colour: '#e0a0d0' }, { life: 0.6 });
    await S.wait(0.2);
    S.sfx('timestop', 0.9);
    S.filter('gray', 1);
    await S.wait(0.4, 'ui');
    jt.x = p.x - 24; jt.y = p.y - 2; S.face(jt, 1);
    await S.summon(jt, { dur: 0.08, rise: 4 });
    S.standAct(jt, 'punch', { dx: 18, z: 10, dur: 0.5 });
    S.sfx('whoosh', 0.7);
    S.fx('glint', { x: p.x + 2, y: p.y - 30, size: 6 }, { life: 0.3 });
    await S.wait(0.4, 'ui');
    S.filter('gray', null);
    S.sfx('time_resume', 0.8);
    S.recall(jt);
    p.play('idle');
    await S.say('josuke', '……飞镖呢？我脖子上刚才……', { expr: 'shock' });
    await S.say('jotaro4', '弹掉了。连同被它化掉的那一小块。');
    await S.say('jotaro4', '它在坡上。我往上走，它会对我开枪。');
    await S.say('jotaro4', '飞镖从哪儿来，你就往哪儿打。');
    S.spawn('mushikui', 778, 145, { id: 'mushikui', facing: -1, name: '虫食' });
  }
  async function beatEnd(S) {
    const p = S.player, jt = S.actor('jotaro4');
    S.stopMusic(0.5);
    await S.wait(0.8);
    if (jt) { await S.walk(jt, p.x + 30, p.y - 4, { speed: 44 }); S.face(jt, p); }
    S.face(p, 1);
    await S.wait(0.6);
    await S.say('jotaro4', '……干得好。');
    S.mark('ch5_praise');
    await S.wait(0.4);
    await S.say('josuke', '……诶？刚才那是在夸我？', { expr: 'shock' });
    S.music('victory', 0.8);
    await S.say('josuke', '喂，承太郎先生！再说一遍嘛！', { expr: 'smile' });
    if (jt) S.walk(jt, 40, 154, { speed: 40 }).catch(G.cancelIgnore);
    await S.wait(1.2);
    S.stopMusic(0.6);
    await S.tbc({ hold: 2.0 });
    S.mark('ch5_tbc');
  }

  // ================================================================ 第5章主流程
  G.STORY.ch5 = async function (S) {
    if (T().resetCounters) T().resetCounters();
    P4().clearOverlays();
    await S.chapterCard('ch5');
    // 节拍 1–2（康一的视角）
    S.party(['koichi'], { leader: 'koichi' });
    await S.run(async (S2) => {
      await beatCalendar(S2);
      await beatVisit(S2);
    }, { keepLocked: true });
    // 节拍 3 第二天：门外自由走动（找到没锁的窗）
    S.party(['josuke'], { leader: 'josuke' });
    await S.run(async (S2) => {
      await beatNextDay(S2);
      setupDoor(S2);
      S2.hint('门口转转：E 和人说话、调查', 6);
    });
    await S.until(() => !!F().window && !S.busy);
    // 节拍 4 → 第 7 战 → 节拍 6
    await S.run(async (S2) => {
      await beatWindow(S2);
      await C5().fightHeavensDoor(S2);
      await beatAfter(S2);
    }, { keepLocked: true });
    // 工作室自由走动：U 修墙 → 出门
    setupStudio(S);
    await S.run(async (S2) => { S2.hint('U：疯狂钻石的修复　E 调查', 6); });
    await S.until(() => !!F().leaveStudio && !S.busy);
    Object.assign(ST.rohan_in_ch5, { hotspots: [], triggers: [] });
    // 节拍 7 几天后 → 节拍 8 水渠自由走动（Q 换承太郎）
    S.party(['josuke', 'jotaro4'], { leader: 'josuke' });
    await S.run(async (S2) => {
      await beatJotaro(S2);
      setupDitch(S2);
      S2.hint('Q 换成承太郎：U 是白金之星的眼睛，看得清细节', 7);
    });
    await S.until(() => !!F().toFarm && !S.busy);
    Object.assign(ST.ditch_ch5, { hotspots: [], triggers: [] });
    // 节拍 9 牧场外：打空罐 → 自由走动
    await S.run(async (S2) => {
      if (G.world.player && G.world.player.cid !== 'josuke') G.party.setLeader('josuke', { force: true, silent: true });
      await beatCans(S2);
      setupFarmOut(S2);
    });
    await S.until(() => !!F().enterHouse && !S.busy);
    Object.assign(ST.farm_out_ch5, { hotspots: [], triggers: [] });
    // 第 8 战段 1 → 节拍 11 → 节拍 12 → 段 2 → 节拍 13
    await S.run(async (S2) => {
      await beatFarmIn(S2);
      await C5().fightRattA(S2);
      await beatFarmAfter(S2);
      await beatPond(S2);
      await C5().fightHill(S2);
      await beatEnd(S2);
    }, { keepLocked: true });
  };
  // 整章测试（tools/dev/p4_play.js）对照的剧情标记
  G.STORY.ch5.marks = ['ch5_calendar', 'ch5_visit', 'ch5_book', 'ch5_write', 'ch5_next_day', 'ch5_window', 'b07_start', 'b07_taunt', 'ch5_hair4',
    'b07_win', 'ch5_hair_story', 'ch5_hole_fix', 'ch5_jotaro', 'ch5_ditch', 'ch5_cans', 'ch5_farm', 'b08a_start', 'b08a_pan', 'b08a_duel',
    'b08a_rat_down', 'ch5_fridge', 'ch5_glove', 'ch5_mushikui', 'ch5_bullets', 'ch5_pond', 'b08b_start', 'b08b_shot1', 'b08b_reveal', 'b08b_kill',
    'ch5_praise', 'ch5_tbc'];
  void now;
})();
