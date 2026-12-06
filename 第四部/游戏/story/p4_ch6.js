// p4_ch6.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch6 || (window.JOJO_PARTS.p4_ch6 = { links: [] });
  const {
    G, T, P4, F6, F, now, NAME_TOP, OKU, JOS, ROHAN, place, focus, snapTo, ghost, beatCalendar, AL,
    beatAlley, setupAlleyFree, beatPromise, afterAlley, beatKiraPov, beatDaysLater, setupRoadFree,
    beatShigechi, beatLottery, beatBank, setupBankFree,
  } = P;

  async function beatCheck(S) {
    const p = S.player, tl = S.actor('teller'), sg = S.actor('shigechi');
    if (tl) await S.walk(tl, 243, 139, { speed: 40 });
    await S.say('clerk', '……咦？名字是“矢安宫重清”呢。是我看错了。', { actor: tl, name: '柜员', expr: 'shock' });
    await S.say('clerk', '好的，矢安宫先生。这是五百万日元的汇票。', { actor: tl, name: '柜员', expr: 'smile' });
    T().prop(S, 'check', 236, 150, { id: 'check', frame: 0, z: 28 });
    S.sfx('ding', 0.8);
    S.mark('ch6_check');
    const ck = S.actor('check');
    if (sg) {
      await S.walk(sg, 226, 160, { speed: 60 });
      if (ck) ck.remove = true;
      await S.say('shigechi', '汇、汇票！五百万！', { actor: sg, expr: 'smile' });
    }
    await S.fadeOut(0.4);
  }

  // ================================================================ 节拍 7 银行门口：吵翻 → 第 9 战
  async function beatQuarrel(S) {
    await S.setStage('bank_ch6', { x: 70, y: 160, facing: -1, music: 'tension', fade: false });
    const p = S.player, ok = S.actor(OKU());
    const sg = place(S, 'shigechi', 34, 160, 1);
    sg.team = 'npc'; sg.name = '重清';
    if (ok) Object.assign(ok, { x: 96, y: 166, facing: -1, follow: null });
    S.face(p, sg);
    snapTo({ x: 80 });
    await S.fadeIn(0.4);
    await S.say('shigechi', '这张汇票我先收着了。你们两个……一人两万日元，够了吧？', { actor: sg, expr: 'smile' });
    await S.say('josuke', '……哈？说好的三个人分呢？', { expr: 'rage' });
    await S.say('shigechi', '彩票是我捡的！丰收也是我的！你们什么都没干！', { actor: sg, expr: 'rage' });
    await S.say(OKU(), '你这家伙——拿来！', { expr: 'rage' });
    // 亿泰一拳把汇票抢回来；丰收从他耳朵边偷走，一路扛上外墙
    S.sfx('whoosh', 0.8);
    await S.walk(ok, sg.x + 18, sg.y, { speed: 120 });
    S.sfx('punch_heavy', 0.8); S.shake(2, 0.2);
    S.sfxText('啪', sg, { dur: 0.6 });
    S.mark('ch6_quarrel');
    await S.say(OKU(), '抢回来了！……诶？', { expr: 'smile' });
    const hs = [];
    for (let i = 0; i < 6; i++) { const h = S.spawn('harvest', ok.x + 6, ok.y - 1, { id: 'hvq' + i, shadow: false }); h.z = 30; h.play('carry'); hs.push(h); }
    S.sfx('doll_scurry', 0.9);
    for (const [i, h] of hs.entries()) S.arc(h, -20 - i * 10, 150, 30, 0.7).catch(G.cancelIgnore);
    await S.wait(0.7);
    for (const h of hs) h.remove = true;
    await S.say(OKU(), '耳朵边一痒……汇票没了！', { expr: 'shock' });
    S.walk(sg, -30, 158, { speed: 90 }).catch(G.cancelIgnore);
    await S.say('shigechi', '嘿嘿，追得上就来呀！', { expr: 'smile', actor: sg });
    await S.say('josuke', '……重清。你这样，可就不是朋友了。', { expr: 'rage' });
    sg.remove = true;
    await S.vs({ key: 'harvest', hero: 'josuke', enemy: { cid: 'shigechi', anim: 'idle' } });
    G.uifx.vsTag('harvest');
  }

  // ================================================================ 节拍 8 和好
  async function beatMakeup(S) {
    const p = S.player, ok = S.actor(OKU());
    const sg = S.actor('shigechi_roof') || S.spawn('shigechi', p.x + 30, 156, { id: 'shigechi_roof', facing: -1, name: '重清' });
    const ck = T().prop(S, 'check', p.x + 8, p.y + 0.5, { id: 'check2', frame: 0, z: 22 });
    S.sfx('glass_break', 0.4); S.sfx('card_flip', 0.9);
    T().setFrame(ck, 1);
    S.sfxText('嘶啦', ck, { dur: 0.8 });
    S.mark('b09_tear');
    await S.say('shigechi', '啊啊啊！五百万！你、你撕了它？！', { actor: sg, expr: 'shock' });
    // 丰收一只只散去
    for (const a of G.world.stage.actors) if (a.cid === 'harvest' && !a.remove) S.animate(0.6, (k) => { a.alpha = 1 - k; }).then(() => { a.remove = true; }, G.cancelIgnore);
    await S.wait(0.6);
    await S.say('josuke', '钱是三个人一起赢的。少了谁，这张纸都到不了银行。', { expr: 'rage' });
    await S.say('josuke', '一人三分之一。你答应，我就把它修好。', { expr: 'normal' });
    await S.say('shigechi', '……呜……我……对不起……', { actor: sg, expr: 'shock' });
    await S.summon(p, { dur: 0.12, rise: 4 });
    S.standAct(p, 'reach', { dx: 16, z: 4, dur: 0.7 });
    P4().fixGlow(S, ck.x, ck.y - 22);
    T().setFrame(ck, 0);
    await S.wait(0.6);
    S.recall(p);
    S.mark('ch6_makeup');
    await S.say(OKU(), '……我脑子不好使，可刚才那一下，挺帅的。', { expr: 'smile' });
    ck.remove = true;
    await S.fadeOut(0.5);
    // 三天后分钱：重清又想多要一份（喜剧）
    await S.setStage('bank_ch6', { x: 110, y: 160, facing: 1, music: 'daily', fade: false });
    const sg2 = place(S, 'shigechi', 150, 160, -1);
    sg2.team = 'npc'; sg2.name = '重清';
    if (ok) Object.assign(ok, { x: 176, y: 164, facing: -1, follow: null });
    snapTo({ x: 150 });
    await S.fadeIn(0.4);
    await S.title('three_days', { y: 110 });
    await S.say('shigechi', '一人一百六十六万……那、那个零头，能不能归我？', { actor: sg2, expr: 'smile' });
    await S.say(OKU(), '按住他！', { expr: 'rage' });
    S.sfx('sting_comedy', 0.8);
    S.shake(2, 0.3);
    await S.say('shigechi', '开玩笑的！开玩笑的啦！', { actor: sg2, expr: 'shock' });
    await S.fadeOut(0.5);
  }

  // ================================================================ 节拍 9 某个中午：拿错纸袋
  const BENCH = [336, 150];
  async function beatBags(S) {
    S.party(['josuke'], { leader: 'josuke' });
    await S.setStage('deli_ch6', { x: 20, y: 160, facing: 1, music: 'daily', fade: false });
    S.player.visible = false;
    const sg = S.spawn('shigechi', BENCH[0] - 14, 150, { id: 'shigechi', facing: 1, name: '重清' });
    const b1 = T().prop(S, 'paperbag', BENCH[0] - 2, 150, { id: 'bag_s', z: 8 });
    snapTo({ x: 320 });
    await S.fadeIn(0.5);
    await S.title('one_noon', { y: 110 });
    await S.say('shigechi', '三明治买好了！给仗助和亿泰也带了一份。', { actor: sg, expr: 'smile' });
    // 西装男人坐到长椅另一头，放下一只一模一样的纸袋
    const kr = S.spawn('kira', 500, 154, { id: 'kira', facing: -1, name: '西装男人' });
    await S.walk(kr, BENCH[0] + 22, 150, { speed: 36 });
    const b2 = T().prop(S, 'paperbag', BENCH[0] + 8, 150, { id: 'bag_k', z: 8 });
    S.face(kr, -1);
    S.sfx('menacing', 0.4);
    await S.wait(0.6);
    S.mark('ch6_bags');
    await S.say('shigechi', '啊，要迟到了！', { actor: sg, expr: 'shock' });
    // 重清顺手拿起的，是右边那只（男人的）
    b2.remove = true;
    S.walk(sg, -30, 160, { speed: 60 }).then(() => { sg.remove = true; }, G.cancelIgnore);
    await S.wait(1.0);
    S.face(kr, -1);
    await S.say('kira', '……', { actor: kr, name: '西装男人' });
    await S.say(null, '男人拿起剩下的那只纸袋，往里看了一眼。');
    await S.say('kira', '……三明治？', { actor: kr, name: '西装男人', expr: 'shock' });
    S.sfx('heartbeat', 0.6);
    await S.say('kira', '刚才那个小鬼……穿的是葡萄丘中学的校服。', { actor: kr, name: '西装男人', expr: 'rage' });
    if (b1) b1.remove = true;
    await S.fadeOut(0.6);
    kr.remove = true;
  }

  // ================================================================ 节拍 10 体育仓库
  const JH = { sit: [322, 150], hanger: [374, 106], shedDoor: 232, window: 528 };
  async function beatShed(S) {
    S.party(['josuke', OKU()], { leader: 'josuke' });
    await S.setStage('jhs_ch6', { x: 300, y: 158, facing: 1, music: 'daily', fade: false });
    S.state('pm', 0.6);
    const p = S.player, ok = S.actor(OKU());
    if (ok) Object.assign(ok, { x: 280, y: 164, facing: 1, follow: null });
    const sg = S.spawn('shigechi', 340, 156, { id: 'shigechi', facing: -1, name: '重清' });
    const bag = T().prop(S, 'paperbag', 352, 156, { id: 'bag', z: 0 });
    snapTo({ x: 320 });
    await S.fadeIn(0.5);
    S.location('jhs', { y: NAME_TOP });
    S.mark('ch6_shed');
    await S.say('shigechi', '这是我的秘密基地！来，三明治，一人一个！', { actor: sg, expr: 'smile' });
    await S.say('josuke', '谢了，重清。不过我和亿泰下午还有课，得回去了。', { expr: 'smile' });
    await S.say(OKU(), '留着你自己吃吧。下次请我们吃烤肉！', { expr: 'smile' });
    S.walk(ok, -40, 164, { speed: 60 }).catch(G.cancelIgnore);
    await S.walk(p, -40, 160, { speed: 60 });
    p.visible = false;
    await S.say('shigechi', '嘿嘿，那我就不客气啦。', { actor: sg, expr: 'smile' });
    S.face(sg, 1);
    await S.say(null, '重清打开纸袋——');
    S.sfx('sting_shock', 0.8);
    S.flash(0.1, 0.3);
    await S.say('shigechi', '……这、这是什么？！', { actor: sg, expr: 'shock' });
    await S.say('shigechi', '不是我的三明治……得、得去告诉仗助！', { actor: sg, expr: 'shock' });
    await S.walk(sg, 200, 156, { speed: 70 });
    sg.visible = false;
    if (bag) bag.remove = true;
    T().prop(S, 'paperbag', 330, 150, { id: 'bag2', z: 0 });
    // 吉良视角：男人溜进仓库，用墙上的铁丝衣架把纸袋钩走
    S.filter('vignette', 0.55, { colour: '#3a1a4a', inner: 0.5 });
    await S.title('kira_pov', { y: 60 });
    const kr = S.spawn('kira', 620, 156, { id: 'kira', facing: -1, name: '西装男人' });
    focus({ x: 380 });
    await S.walk(kr, JH.hanger[0] + 4, 150, { speed: 50 });
    S.face(kr, -1);
    S.sfx('metal_scrape', 0.6);
    const b2 = S.actor('bag2');
    if (b2) { await S.arc(b2, kr.x - 4, kr.y + 0.5, 20, 0.5); b2.z = 20; }
    S.mark('ch6_hanger');
    await S.say('kira', '……找到了。', { actor: kr, name: '西装男人', expr: 'smile' });
    S.filter('vignette', null);
    // 一只丰收在门口看见了
    const hv = S.spawn('harvest', 240, 164, { id: 'hv_watch', facing: 1, shadow: false });
    S.sfx('doll_scurry', 0.6);
    S.emote(hv, '！', 1.0);
    await S.wait(0.8);
    if (b2) b2.remove = true;
    await S.fadeOut(0.5);
    hv.remove = true; kr.remove = true;
    focus(null);
  }

  // ================================================================ 节拍 11 纽扣交到仗助手心
  async function beatButton(S) {
    S.party(['josuke', OKU()], { leader: 'josuke' });
    await S.setStage('jhs_ch6', { x: 70, y: 158, facing: 1, music: null, fade: false });
    S.state('pm', 1);
    const p = S.player, ok = S.actor(OKU());
    if (ok) Object.assign(ok, { x: 46, y: 164, facing: 1, follow: null });
    const hv = S.spawn('harvest', 130, 162, { id: 'hv_last', facing: -1, shadow: false });
    hv.play('carry');
    const bt = T().prop(S, 'button', 130, 162, { id: 'btn', z: 16 });
    snapTo({ x: 100 });
    await S.fadeIn(0.6);
    await S.walk(hv, p.x + 10, p.y + 1, { speed: 26, anim: 'carry' });
    S.face(p, 1);
    await S.say('josuke', '……丰收？就你一只？', { expr: 'shock' });
    S.sfx('pop', 0.6);
    await S.arc(bt, p.x + 6, p.y + 0.5, 10, 0.4);
    bt.z = 24;
    await S.animate(1.0, (k) => { hv.alpha = 1 - k; });
    hv.remove = true;
    S.music('sad', 1.4);
    S.mark('ch6_button');
    await S.say('josuke', '一颗……纽扣？', { expr: 'shock' });
    await S.say(OKU(), '重清的丰收……怎么不见了？', { expr: 'shock' });
    await S.say('josuke', '……重清？', { expr: 'shock' });
    await S.narrate('那天下午，重清没有回家。', { pos: 'top' });
    bt.remove = true;
    await S.fadeOut(0.8);
  }

  // ================================================================ 节拍 12 幽灵小路：承太郎、乔瑟夫、线索板
  async function beatAlleyAgain(S) {
    S.party(['josuke', OKU(), 'koichi', ROHAN], { leader: 'josuke' });
    await S.setStage('alley_ch6', { x: 230, y: 156, facing: 1, music: 'sad', fade: false });
    S.state('dark', 0.35);
    const p = S.player;
    const ms = { [OKU()]: [206, 164], koichi: [184, 160], [ROHAN]: [254, 150] };
    for (const [cid, xy] of Object.entries(ms)) { const a = S.actor(cid); if (a) Object.assign(a, { x: xy[0], y: xy[1], facing: 1, follow: null }); }
    const rm = ghost(S.spawn('reimi', 300, 152, { id: 'reimi', facing: -1, name: '铃美' }));
    const ar = ghost(S.spawn('arnold', 320, 158, { id: 'arnold', facing: -1, name: '阿诺德' }));
    snapTo({ x: 260 });
    await S.fadeIn(0.8);
    await T().say(S, 'reimi', '……那个男孩，已经不在了。');
    await T().say(S, 'reimi', '他最后看见的，就是那个人。和十五年前一样的人。');
    S.mark('ch6_reimi_again');
    await S.say(OKU(), '……可恶！', { expr: 'rage' });
    // 承太郎、乔瑟夫赶到
    const jt = S.spawn('jotaro4', -20, 156, { id: 'jotaro4', facing: 1, name: '空条承太郎' });
    const js = S.spawn(JOS(), -44, 162, { id: 'joseph', facing: 1, name: '乔瑟夫' });
    S.walk(js, 120, 162, { speed: 26 }).catch(G.cancelIgnore);
    await S.walk(jt, 150, 156, { speed: 44 });
    await S.say('jotaro4', '……听说了。重清的事。', { actor: jt });
    await S.say(JOS(), '哈？什么？这巷子里还有个女孩子？', { actor: js, name: '乔瑟夫', expr: 'shock' });
    await S.say('koichi', '乔、乔斯达先生，您看得见？', { expr: 'shock' });
    await S.say(JOS(), '看不见。……可我知道她在。年纪大了，就是会知道。', { actor: js, name: '乔瑟夫' });
    await S.say('josuke', '重清的丰收，最后把这个交给了我。', { expr: 'normal' });
    await F6().clueCard(S, '纽扣');
    S.mark('ch6_clue_button');
    await S.say('jotaro4', '西装外套上的纽扣。凶手的衣服，现在少了一颗。', { actor: jt });
    await S.say(ROHAN, '一个穿西装的男人。镇上有几千个。', { expr: 'rage' });
    await S.say('josuke', '那就一个一个看。……外公守的镇子，我不会让他躲下去。', { expr: 'rage' });
    await S.say(OKU(), '我脑子不好使……可我知道该揍谁。', { expr: 'rage' });
    await T().say(S, 'reimi', '……拜托你们了。', { expr: 'smile' });
    await S.fadeOut(0.8);
    for (const a of [rm, ar, jt, js]) if (a) a.remove = true;
  }

  // ================================================================ 节拍 13 擦肩而过 → To Be Continued
  async function beatPassBy(S) {
    S.party(['josuke', 'koichi'], { leader: 'josuke' });
    await S.setStage('road_ch6', { x: 300, y: 158, facing: 1, music: null, fade: false });
    S.state('pm', 1);
    const p = S.player, ko = S.actor('koichi');
    if (ko) Object.assign(ko, { x: 274, y: 164, facing: 1, follow: null });
    const kr = S.spawn('kira', 700, 154, { id: 'kira', facing: -1, name: '西装男人' });
    snapTo({ x: 420 });
    await S.fadeIn(0.8);
    S.walk(ko, 520, 164, { speed: 36 }).catch(G.cancelIgnore);
    S.walk(p, 546, 158, { speed: 36 }).catch(G.cancelIgnore);
    await S.say('koichi', '仗助君，你说那个人……现在会在做什么？');
    await S.say('josuke', '大概在吃饭、上班、睡觉吧。和我们一样。');
    await S.walk(kr, 420, 152, { speed: 34 });
    S.mark('ch6_passby');
    focus({ x: 420 });
    S.walk(p, 640, 158, { speed: 36 }).catch(G.cancelIgnore);
    S.walk(ko, 614, 164, { speed: 36 }).catch(G.cancelIgnore);
    await S.walk(kr, 300, 152, { speed: 34 });
    // 男人停了一下
    S.sfx('heartbeat', 0.6);
    await S.wait(0.9);
    S.menacing({ x: 300, y: 120 });
    await S.say('kira', '……东方仗助。', { actor: kr, name: '西装男人' });
    S.nameCard('kira', { y: NAME_TOP });
    await S.wait(1.4);
    await S.walk(kr, 200, 152, { speed: 34 });
    await S.tbc({ hold: 2.0 });
    S.mark('ch6_tbc');
  }

  // ================================================================ 第6章主流程
  G.STORY.ch6 = async function (S) {
    if (T().resetCounters) T().resetCounters();
    P4().clearOverlays();
    for (const k of Object.keys(F())) if (/^ch6/.test(k)) delete F()[k];
    await S.chapterCard('ch6');
    S.party(['josuke'], { leader: 'josuke' });
    await S.run(async (S2) => { await beatCalendar(S2); await beatAlley(S2); }, { keepLocked: true });
    // 自由走动：铃美（40 s 后剧情自己往下走）
    setupAlleyFree(S);
    await S.run(async () => {});
    T().goal(S, { x: AL.reimi[0], y: 156, label: '铃美', delay: 20, every: 15, done: () => !!F().ch6TalkReimi, text: '去和铃美说话（E）' });
    const t2 = now();
    await S.until(() => (F().ch6TalkReimi || now() - t2 > 40) && !S.busy);
    if (!F().ch6TalkReimi) S.mark('ch6_reimi');
    if (!F().ch6ReadGhost) S.mark('ch6_read_ghost');
    G.world.stage.hotspots.length = 0;
    await S.run(beatPromise, { keepLocked: true });
    // 探索「不能回头」
    await F6().exAlley(S);
    await S.run(async (S2) => {
      await afterAlley(S2);
      await beatKiraPov(S2);
      await beatDaysLater(S2);
    }, { keepLocked: true });
    // 自由走动：售货机（40 s 后自己往下走）
    setupRoadFree(S);
    await S.run(async () => {});
    const t4 = now();
    await S.until(() => (F().ch6Vending || now() - t4 > 40) && !S.busy);
    if (!F().ch6Vending) S.mark('ch6_vending');
    G.world.stage.hotspots.length = 0;
    await S.run(async (S2) => {
      await beatShigechi(S2);
      await F6().coins(S2);
      await beatLottery(S2);
      await beatBank(S2);
    }, { keepLocked: true });
    // 自由走动：银行里修彩票（75 s 后柜员自己“看错”）
    setupBankFree(S);
    await S.run(async () => {});
    const t6 = now();
    await S.until(() => (F().ch6Fixed || now() - t6 > 75) && !S.busy);
    if (!F().ch6Fixed) { S.mark('ch6_fix_ticket'); F().ch6Fixed = true; }
    G.world.stage.hotspots.length = 0;
    await S.run(async (S2) => {
      await beatCheck(S2);
      await beatQuarrel(S2);
      await F6().harvestWall(S2);
      await F6().harvestRoof(S2);
      await beatMakeup(S2);
      await beatBags(S2);
      await beatShed(S2);
      await F6().killerQueen(S2);
      await beatButton(S2);
      await beatAlleyAgain(S2);
      await beatPassBy(S2);
    }, { keepLocked: true });
  };
  G.STORY.ch6.marks = ['ch6_calendar', 'ch6_alley', 'ch6_reimi', 'ch6_read_ghost', 'ch6_promise', 'ex_alley_start', 'ch6_dragged', 'ch6_alley_out',
    'ch6_kira_pov', 'ch6_days_later', 'ch6_vending', 'ch6_shigechi', 'mg_coins_start', 'ch6_lottery', 'ch6_bank', 'ch6_fix_ticket', 'ch6_check',
    'ch6_quarrel', 'b09a_start', 'b09b_start', 'b09_pipe_fixed', 'b09_drunk', 'b09_apology', 'b09_tear', 'ch6_makeup', 'ch6_bags', 'ch6_shed',
    'ch6_hanger', 'b10_start', 'b10_coin_bomb', 'b10_crawl', 'b10_window', 'b10c_start', 'ch6_button', 'ch6_reimi_again', 'ch6_clue_button',
    'ch6_passby', 'ch6_tbc'];
})();
