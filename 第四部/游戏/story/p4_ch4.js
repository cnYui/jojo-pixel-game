// p4_ch4.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch4 || (window.JOJO_PARTS.p4_ch4 = { links: [] });
  const {
    G, T, P4, CH, F, now, NAME_TOP, OKU, ST, place, snapTo, beatCalendar, livingIn, setupLiving,
    beatTvHand, beatHotel, beatField, beatCable, setupHarbor, harborIn, talkKoichiHarbor,
    talkJosukeHarbor, beatOtoishi, beatAfterHarbor, shipIn,
  } = P;

  // ================================================================ 节拍 8 乔瑟夫下船 → 节拍 9 箭交给 SPW
  async function beatJoseph(S) {
    await S.setStage('harbor_ch4', { x: 690, y: 160, facing: 1, music: null, fade: false });
    S.party(['josuke'], { leader: 'josuke' });
    S.stopMusic(0.4);
    S.state('ship', 1);
    const p = S.player;
    Object.assign(p, { x: 700, y: 160, facing: 1 });
    const ko = place(S, 'koichi', 660, 150, 1);
    const ok = place(S, OKU(), 640, 164, 1);
    const jt = place(S, 'jotaro4', 820, 148, -1, { visible: false });
    const sp = S.spawn('spw_a', 840, 150, { id: 'spw_b', facing: -1, name: 'SPW 的工作人员', visible: false });
    const ot = S.spawn('otoishi', 860, 152, { id: 'oto_tied', facing: -1, visible: false });
    snapTo({ x: 760 });
    await S.fadeIn(0.6);
    S.sfx('ship_horn', 0.6);
    await S.wait(0.8);
    // SPW 押着音石明下船（只是垂着头）
    sp.visible = true; ot.visible = true;
    S.pose(ot, 'hurt');
    sp.x = 780; sp.y = 150; ot.x = 796; ot.y = 152;
    await S.walk(sp, 860, 146, { speed: 40 });
    sp.visible = false; ot.visible = false;
    // 乔瑟夫拄着拐杖，一步一顿走下舷梯
    const jo = place(S, 'joseph_old', 800, 140, -1);
    for (let i = 0; i < 4; i++) { await S.walk(jo, 800 - (i + 1) * 9, 140 + (i + 1) * 2.5, { speed: 18 }); await S.wait(0.25); }
    S.nameCard('joseph_old', { y: NAME_TOP });
    S.mark('ch4_joseph');
    await S.wait(0.6);
    jt.visible = true; jt.x = 800; jt.y = 146;
    await S.say('joseph_old', '哦哦，这就是日本的港口啊。……嗯？', { expr: 'smile', actor: jo });
    S.face(jo, ko);
    await S.say('joseph_old', '承太郎，你什么时候缩得这么小了？', { expr: 'smile', actor: jo });
    await S.say('koichi', '诶？我、我是广濑康一……', { expr: 'shock' });
    await S.say('jotaro4', '……老头子，你认错人了。我在你后面。', { actor: jt });
    await S.say('joseph_old', '哈？你说什么？', { actor: jo });
    // 仗助站在舷梯下一动不动 → 乔瑟夫脚下一滑 → 一言不发地扶住
    await S.wait(0.8);
    S.sfx('whoosh', 0.6);
    jo.play('hurt');
    await S.animate(0.25, (k) => { jo.rot = -0.4 * k; });
    await S.walk(p, jo.x - 14, jo.y + 4, { speed: 120, anim: 'run' });
    S.face(p, 1);
    jo.rot = 0; jo.play('idle');
    S.mark('ch4_support');
    await S.wait(1.0);
    await S.say('joseph_old', '……谢谢你，小伙子。', { actor: jo });
    await S.say('josuke', '……走路看着点脚下。');
    S.walk(p, 690, 162, { speed: 50 }).catch(G.cancelIgnore);
    await S.wait(1.5);
    S.music('sad', 1.0);
    await S.narrate('那天仗助君一句话也没多说。', { pos: 'top' });
    // 节拍 9：箭交给 SPW
    await S.say('jotaro4', '从音石明那里拿回来的箭，交给 SPW 保管。', { actor: jt });
    const sp2 = S.spawn('spw_a', 860, 150, { id: 'spw_c', facing: -1, name: 'SPW 的工作人员' });
    await S.walk(sp2, jt.x + 22, 150, { speed: 60 });
    const box = T().prop(S, 'arrowcase', jt.x + 8, jt.y + 0.5, { id: 'arrowcase', z: 14 });
    await S.animate(0.4, (k) => { box.x = jt.x + 8 + 12 * k; });
    S.sfx('pop', 0.6);
    await S.notice({ title: '弓与箭的下落', text: '第一支箭 → SPW 财团保管' });
    S.mark('ch4_arrow_spw');
    box.remove = true;
    void ok;
    await S.fadeOut(0.8);
  }

  // ================================================================ 节拍 10 几天后（自由走动 + 解谜透明宝宝）
  const BOX = [470, 152], CLERK = [600, 152];
  let baby = null;
  async function streetIn(S) {
    S.party(['josuke', 'joseph_old'], { leader: 'josuke' });
    await S.setStage('street_ch4', { x: 120, y: 160, facing: 1, music: 'daily', fade: false });
    const jo = S.actor('joseph_old');
    if (jo) { Object.assign(jo, { x: 90, y: 156, facing: 1 }); }
    T().prop(S, 'box', BOX[0], BOX[1] + 0.5, { id: 'box', frame: 1 });
    T().prop(S, 'tv', 252, 146, { id: 'tv_shop', z: 18 });
    G.world.snapCamera();
    await S.fadeIn(0.6);
    await S.title('days_later', { y: 110 });
    S.mark('ch4_walk');
    await S.say('joseph_old', '仗助君，你……今年几岁了？');
    await S.say('josuke', '十六。');
    await S.say('joseph_old', '哈？你说什么？');
    await S.say('josuke', '……十六！');
    await S.say('joseph_old', '我给你买点什么吧。想要什么？', { expr: 'smile' });
    await S.say('josuke', '真的？……不、不用了。', { expr: 'smile' });
    S.hint('Q 换成乔瑟夫：按 U 念写（对着电视）', 7);
    trailWatch();
  }
  async function talkJosephStreet(S) { await S.say('joseph_old', F().photo ? '得往她身上抹点什么，才能看见。' : '仗助君，走慢一点……老头子跟不上啦。'); }
  async function talkJosukeStreet(S) { await S.say('josuke', '老爷子，别走丢了。'); }
  async function useBox(S) {
    const p = S.player;
    if (!F().boxSeen) {
      F().boxSeen = true;
      await S.say('josuke', '哭声就在这里……可箱子是空的？', { expr: 'shock' });
      S.hint('Q 换成乔瑟夫，对着纸箱按 U：念写', 8);
      return;
    }
    if (!F().photo) { await S.say(p.cid, '……空的纸箱。哭声却是从里面出来的。'); return; }
    if (!F().compact) { await S.say('joseph_old', '得往她身上抹点什么……药妆店应该有粉底。'); S.hint('往右走：找药妆店的店员', 5); return; }
    if (F().makeup) { await S.say(null, '纸箱空了。'); return; }
    // 往宝宝脸上抹粉底 → 显形一半
    F().makeup = true;
    S.sfx('sparkle', 0.6);
    S.fx('smoke', { x: BOX[0], y: BOX[1] - 10, colour: '#f4d4b4', n: 6, rise: 6, life: 0.6 }, { life: 0.8 });
    baby = S.spawn('shizuka', BOX[0], BOX[1] + 1, { id: 'shizuka', facing: -1, alpha: 0 });
    baby.z = 6;
    await S.animate(0.6, (k) => { baby.alpha = 0.55 * k; });
    S.mark('pz_baby_makeup');
    await S.say('joseph_old', '是个女孩子。', { expr: 'smile' });
    await S.say('josuke', '……真的有个婴儿。', { expr: 'shock' });
    // 打了个喷嚏，粉底蹭掉，又不见了 → 手印往右
    S.sfxText('啊嚏！', baby, { dur: 0.8 });
    S.sfx('pop', 0.7);
    await S.animate(0.3, (k) => { baby.alpha = 0.55 * (1 - k); });
    baby.remove = true; baby = null;
    await S.say('josuke', '又不见了！……地上有小手印！', { expr: 'shock' });
    F().trail = 0;
    trailNext(S);
    S.hint('跟着地上的小手印往右走', 6);
  }
  // 地上的手印：走到一个，下一个在前方 70 px 出现；到地图右端换到公园
  const TRAIL = [520, 590, 660, 730, 800, 870];
  function trailNext(S) {
    const i = F().trail;
    if (i >= TRAIL.length) return;
    T().prop(S, 'shizuka_hand', TRAIL[i], 156 + (i % 2 ? 6 : -2), { id: 'hand' + i, frame: 0 });
    if (i === 0) S.mark('pz_baby_trail');
  }
  function setupStreet() {
    Object.assign(ST.street_ch4, {
      npcs: [
        T().npc('clerk', 'clerk_d', CLERK[0], CLERK[1], { facing: -1, label: '药妆店的店员', talk: talkClerk }),
      ],
      hotspots: [
        { id: 'tv_shop', x: 252, y: 152, r: 18, label: '电器店的电视', tags: ['nensha'], photo: { image: 'props/photo_starfish' },
          use: async (S) => { await S.say(null, '电器店橱窗里摆着一台电视。'); },
          look: async (S) => { await S.say('joseph_old', '……是海星。承太郎这孩子，又跑去海边了。'); await S.say('josuke', '念写……就是这么用的？', { expr: 'shock' }); } },
        { id: 'box', x: BOX[0], y: BOX[1], r: 18, label: '纸箱', tags: ['nensha'], photo: { image: 'props/photo_baby' }, cameraAt: { x: BOX[0] + 14, y: BOX[1], z: 0 },
          cond: () => !F().makeup, use: useBox, look: lookBox },
        { id: 'vending', x: 531, y: 152, r: 14, label: '自动售货机', use: async (S) => { await S.say(null, '自动售货机。'); } },
      ],
      triggers: [
        { x0: 420, x1: 470, run: async (S) => { if (F().cry) return; F().cry = true; S.sfxText('哇——', { wx: BOX[0], wy: BOX[1], wz: 20 }, { dur: 1.2 }); await S.say('josuke', '……婴儿的哭声？', { expr: 'shock' }); } },
        { x0: 920, x1: 1000, cond: () => F().trail >= TRAIL.length, run: async () => { F().toPond = true; } },
      ],
    });
  }
  function trailWatch() {
    // 手印：走到一个，就出下一个
    T().tick(() => {
      const p = G.world.player;
      if (F().toPond) return true;
      const i = F().trail;
      if (i == null || i >= TRAIL.length || !p) return false;
      if (p.x >= TRAIL[i] - 12) { F().trail = i + 1; if (i + 1 < TRAIL.length) trailNext(G.S); }
      return false;
    });
  }
  async function lookBox(S, h, p) {
    if (p.cid !== 'joseph_old') return;
    F().photo = true;
    S.mark('pz_baby_photo');
    await S.say('joseph_old', 'OH MY GOD！是个看不见的婴儿！', { expr: 'shock' });
    await S.say('joseph_old', '得往她身上抹点什么，才能看见。');
    S.hint('往右走：药妆店的店员那里能买到粉底', 6);
  }
  async function talkClerk(S, me) {
    if (!F().photo) { await T().say(S, me, '欢迎光临～'); return; }
    if (F().compact) { await T().say(S, me, '谢谢惠顾～'); return; }
    await S.say('josuke', '那个……请给我一盒粉底。');
    await T().say(S, me, '好的，这一款三千日元。', { expr: 'smile' });
    await S.say('josuke', '三千日元？！', { expr: 'shock' });
    await S.say('joseph_old', '哈哈，这个我来！', { expr: 'smile' });
    S.sfx('coin', 0.8);
    T().floater(S, 'prop:compact', S.player.x, S.player.y + 0.5, { z: 40, rise: 10, dur: 0.9 });
    await S.say(null, '乔瑟夫掏出一张一万日元的大钞。');
    F().compact = true;
    S.hint('拿到粉底：回到纸箱那里按 E', 6);
  }

  // ================================================================ 透明宝宝第 4 步：公园池塘
  async function pondIn(S) {
    await S.setStage('pond_ch4', { x: 24, y: 160, facing: 1, music: 'daily', fade: true });
    const jo = S.actor('joseph_old');
    if (jo) Object.assign(jo, { x: 8, y: 154, facing: 1 });
    S.location('park', { y: NAME_TOP });
    const marks = [[60, 160, 0], [150, 164, 1], [220, 158, 0], [270, 166, 0], [330, 170, 1]];
    marks.forEach(([x, y, fr], i) => T().prop(S, 'shizuka_hand', x, y, { id: 'phand' + i, frame: fr }));
    await S.say('josuke', '手印压在落叶和水洼上……一路通到池塘！');
  }
  function setupPond() {
    Object.assign(ST.pond_ch4, {
      npcs: [], triggers: [{ x0: 280, x1: 500, run: async () => { F().pondGo = true; } }],
      hotspots: [
        { id: 'pond_edge', x: 320, y: 148, r: 22, label: '池边', tags: ['nensha'], lookOnly: true, cond: () => !!F().splash && !F().blood,
          use: async (S) => { await S.say(null, '水面上一圈一圈的涟漪。'); }, look: bite },
        { id: 'splash', x: 322, y: 148, r: 20, label: '水花', cond: () => !!F().blood && !F().saved, use: rescue },
        { id: 'bench', x: 82, y: 150, r: 16, label: '长椅', use: async (S) => { await S.say(null, '公园的长椅。'); } },
        { id: 'sign', x: 177, y: 150, r: 14, label: '牌子', use: async (S) => { await S.say(null, '「池塘危险　禁止游泳」'); } },
      ],
    });
  }
  let pondTimer = null;
  async function pondSplash(S) {
    F().splash = true;
    S.sfx('splash', 1);
    S.sfxText('扑通', { wx: 322, wy: 124, wz: 0 }, { dur: 1.0 });
    S.state('ring', 1);
    S.mark('pz_baby_pond');
    await S.say('josuke', '掉进池塘里了！', { expr: 'shock' });
    await S.say('joseph_old', '看不见她在哪儿……得想个办法！', { expr: 'shock' });
    S.hint('Q 换成乔瑟夫，走到池边按 U', 10);
    const t0 = now();
    if (pondTimer) pondTimer.close();
    pondTimer = P4().overlay((g) => {
      if (F().saved || !G.world || G.world.insert) return;
      const left = Math.max(0, 30 - (now() - t0));
      const x0 = 220, y0 = 14, w = 200;
      g.fillStyle = '#1a1020'; g.fillRect(x0 - 2, y0 - 2, w + 4, 12);
      g.fillStyle = '#2a4a6a'; g.fillRect(x0, y0, w, 8);
      g.fillStyle = left < 10 ? '#ff6050' : '#7ad0ff'; g.fillRect(x0, y0, Math.round(w * left / 30), 8);
      P4().text(g, '静在水里　' + Math.ceil(left) + ' s', 320, y0 + 12, '#e0f6ff', 12, 'center');
    }, { z: 2 });
    F().pondT0 = t0;
  }
  async function bite(S, h, p) {
    if (p.cid !== 'joseph_old' || F().blood) return;
    await doBite(S, p);
  }
  async function doBite(S, jo) {
    F().blood = true;
    S.pose(jo, 'point');
    S.sfx('teeth_crunch', 0.5);
    await S.say('joseph_old', '……用这个。', { expr: 'rage' });
    S.sfx('drip', 0.8);
    S.fx('glint', { x: 322, y: 124, size: 6 }, { life: 0.4 });
    S.state('red', 1);
    S.mark('pz_baby_blood');
    S.unpose(jo);
    await S.say('joseph_old', '一滴血，就能勾出她的轮廓！仗助君，就在那里！', { expr: 'shock' });
    if (S.player.cid !== 'josuke') S.setLeader('josuke', { force: true, silent: true });
    S.hint('走到水花那里按 E：把她捞起来', 8);
  }
  async function rescue(S) {
    if (!F().blood || F().saved) return;
    const p = S.player;
    if (p.cid !== 'josuke') S.setLeader('josuke', { force: true, silent: true });
    F().saved = true;
    S.hint(null);
    S.sfx('splash', 0.9);
    S.fx('water_splash', { x: 322, y: 130, size: 1.0 }, { life: 0.6 });
    S.state('ring', 0);
    S.state('red', 0);
    S.mark('pz_baby_saved');
    if (pondTimer) { pondTimer.close(); pondTimer = null; }
  }

  // ================================================================ 节拍 10 结尾 → 节拍 11
  async function beatShizuka(S) {
    const p = S.player;
    T().memberTalk({});
    const jo = S.actor('joseph_old');
    if (jo) { jo.follow = null; await S.walk(jo, p.x - 24, p.y - 2, { speed: 50 }); S.face(jo, p); }
    S.face(p, jo);
    await S.say('josuke', '捞上来了！……抱着是软软的，可什么也看不见。', { expr: 'smile' });
    if (jo) S.pose(jo, 'hold');
    await S.say('joseph_old', '这孩子的父母，大概是被她的替身吓坏了吧。……没人来找她。');
    await S.say('joseph_old', '我来养她。名字嘛……她哭够了，就安安静静的。叫“静”吧。', { expr: 'smile' });
    await S.say('joseph_old', '静·乔斯达。', { expr: 'smile' });
    S.nameCard('shizuka', { y: NAME_TOP });
    S.standCard('achtung', { y: NAME_TOP });
    S.cue('sting_reveal');
    S.mark('ch4_shizuka');
    await S.wait(1.6);
    S.music('victory', 1.0);
    await S.say('joseph_old', '仗助君，我这个老头子，没为你做过什么。', { expr: 'smile' });
    await S.say('joseph_old', '以后……能让我偶尔来看看你吗？');
    await S.wait(1.0);
    await S.say('josuke', '……老爷子，先把手上的伤修好吧。', { expr: 'smile' });
    await S.summon(p, { dur: 0.12, rise: 4 });
    S.standAct(p, 'reach', { dx: 16, z: 2, dur: 0.8 });
    if (jo) P4().fixGlow(S, jo.x + 6, jo.y - 18);
    await S.wait(0.7);
    S.recall(p);
    S.mark('ch4_smile');
    await S.narrate('那是我第一次看见，仗助君对他的父亲笑。', { pos: 'top' });
    S.stopMusic(0.6);
    await S.tbc({ hold: 2.0 });
    S.mark('ch4_tbc');
  }

  // ================================================================ 第4章主流程
  G.STORY.ch4 = async function (S) {
    if (T().resetCounters) T().resetCounters();
    P4().clearOverlays();
    baby = null; pondTimer = null; P.bikeProp = null;
    await S.chapterCard('ch4');
    S.party(['josuke'], { leader: 'josuke' });
    setupLiving();
    await S.run(async (S2) => { await beatCalendar(S2); await livingIn(S2); }, { keepLocked: true });
    // 节拍 2 自由走动：电视 E，或 40 s 后自动
    await S.run(async () => {});
    const t2 = now();
    await S.until(() => (F().tvGo || now() - t2 > 40) && !S.busy);
    await S.run(async (S2) => {
      await beatTvHand(S2);
      await beatHotel(S2);
      await beatField(S2);
      await CH().fightA(S2);
      await beatCable(S2);
    }, { keepLocked: true });
    // 节拍 6 杜王港自由走动：康一 U 听路灯 / 往右走到 560 / 45 s
    setupHarbor();
    await S.run(harborIn);
    T().memberTalk({ koichi: talkKoichiHarbor, josuke: talkJosukeHarbor });
    T().goal(S, { x: 411, y: 150, label: '路灯', delay: 20, every: 15, done: () => !!F().otoGo, text: 'Q 换成康一，走到路灯下按 U' });
    const t6 = now();
    await S.until(() => (F().otoGo || now() - t6 > 45) && !S.busy);
    Object.assign(ST.harbor_ch4, { npcs: [], hotspots: [], triggers: [] });
    for (const id of ['spw_h', 'fisher']) { const a = S.actor(id); if (a) a.remove = true; }
    await S.run(async (S2) => {
      await beatOtoishi(S2);
      await CH().fightB(S2);
      await beatAfterHarbor(S2);
      await shipIn(S2);
      await CH().fightC(S2);
      S2.mark('b06c_ko');
      await beatJoseph(S2);
    }, { keepLocked: true });
    // 节拍 10 几天后：父子散步 + 透明宝宝 1–3 步
    setupStreet();
    await S.run(streetIn);
    T().memberTalk({ joseph_old: talkJosephStreet, josuke: talkJosukeStreet });
    T().goal(S, { x: BOX[0], y: BOX[1], label: '纸箱', delay: 25, every: 20, done: () => !!F().boxSeen, text: '往右走：好像有婴儿的哭声' });
    T().goal(S, { x: CLERK[0], y: CLERK[1], label: '店员', delay: 15, every: 20, when: () => !!F().photo, done: () => !!F().compact, text: '药妆店的店员（右边）能买到粉底' });
    T().goal(S, { x: BOX[0], y: BOX[1], label: '纸箱', delay: 8, every: 20, when: () => !!F().compact, done: () => !!F().makeup, text: '回到纸箱那里，按 E 给她抹粉底' });
    T().goal(S, { x: 940, y: 158, label: '手印', delay: 15, every: 20, when: () => !!F().makeup, done: () => !!F().toPond, text: '跟着地上的小手印往右走' });
    await S.until(() => !!F().toPond && !S.busy);
    // 第 4 步：池塘
    setupPond();
    await S.run(async (S2) => { await pondIn(S2); }, { keepLocked: true });
    await S.run(async () => {});
    T().memberTalk({ joseph_old: async (S2) => { await S2.say('joseph_old', F().splash ? '池边……让我到池边去！' : '手印往池塘那边去了！'); } });
    await S.until(() => !!F().pondGo && !S.busy);
    await S.run(pondSplash);
    T().goal(S, { x: 320, y: 150, label: '池边', delay: 10, every: 15, done: () => !!F().blood, text: 'Q 换成乔瑟夫，走到池边按 U' });
    // 30 s 到了还没做：乔瑟夫自己扑到池边做完前半
    await S.until(() => (F().blood || now() - (F().pondT0 || now()) > 30) && !S.busy);
    if (!F().blood) {
      await S.run(async (S2) => {
        const jo = S2.actor('joseph_old');
        if (jo) { jo.follow = null; await S2.walk(jo, 320, 148, { speed: 70 }); S2.face(jo, 1); }
        await S2.say('joseph_old', '来不及了！让开！', { expr: 'rage' });
        await doBite(S2, jo || S2.player);
      });
    }
    T().goal(S, { x: 322, y: 150, label: '水花', delay: 6, every: 15, done: () => !!F().saved, text: '走到水花那里按 E' });
    await S.until(() => !!F().saved && !S.busy);
    await S.run(beatShizuka, { keepLocked: true });
  };
  G.STORY.ch4.marks = ['ch4_calendar', 'ch4_tv_hand', 'ch4_socket', 'ch4_hotel', 'ch4_field', 'ch4_eavesdrop', 'b06a_start', 'b06a_pull3',
    'b06a_bike_down', 'b06a_cable', 'ch4_okuyasu_fixed', 'ch4_harbor', 'ch4_otoishi', 'ch4_pinky', 'b06b_start', 'b06b_sticky', 'b06b_flash',
    'b06b_tyre', 'b06b_sea', 'b06c_start', 'b06c_save_joseph', 'b06c_found', 'b06c_ko', 'ch4_joseph', 'ch4_support', 'ch4_arrow_spw',
    'ch4_walk', 'pz_baby_photo', 'pz_baby_makeup', 'pz_baby_trail', 'pz_baby_pond', 'pz_baby_blood', 'pz_baby_saved', 'ch4_shizuka',
    'ch4_smile', 'ch4_tbc'];
})();
