// 第4章　杜王港 / 辣妹与透明宝宝（G.STORY.ch4，地图 id 后缀 _ch4）。开发脚本 第四部/docs/第4章_开发脚本.md，规矩见 第四部/docs/分章开发约定.md。
//   节拍 1 篇章卡 → 日历 → 2 东方家夜里（自由走动，电视里伸出发光的手）→ 3 杜王大酒店 → 4 远离电线的空地（偷听）→ 第 6 战段 A
//   → 5 亿泰被拖进电缆、修好 → 6 杜王港（自由走动 → 音石明、小指）→ 段 B → 7 → 段 C（船上）→ 8 乔瑟夫下船 → 9 箭交给 SPW
//   → 10 几天后（父子散步，自由走动 + 解谜透明宝宝 1–3 步）→ 公园池塘（第 4 步）→ 11 静、To Be Continued
//   克制（第三部 D10）：亿泰被拖进电缆只用剪影和电光；音石明只是再起不能；乔瑟夫咬破手指只画动作，水里只是一圈淡红。
//   三段战斗在 story/p4_ch4_fights.js（G.P4CH4）。亿泰、康一的招式组和替身调查是第2章写的公共的（engine/p4_moves.js、story/p4_common.js）。
// p4_ch4.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch4 || (window.JOJO_PARTS.p4_ch4 = { links: [] });

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const CH = () => G.P4CH4;
  const F = () => G.flags;
  const now = () => (G.clk ? G.clk.world : 0);
  const { base, walls } = G.p4Stage;
  const NAME_TOP = 100;
  const OKU = () => CH().OKU();

  Object.assign(G.NAMES, {
    okuyasu: '亿泰', thehand: '轰炸空间', joseph_old: '乔瑟夫', hermit: '隐者之紫',
    otoishi: '音石明', rhcp: '辣妹', shizuka: '静', spw_a: 'SPW', crew_a: '船员', crew_b: '船员', crew_c: '船员', crew_oto: '船员',
    captain: '船长', fisher: '渔民',
  });

  // ================================================================ 地图
  const ST = G.STAGES;
  ST.map_ch4 = base('map_ch4', 'morioh_map', 320, { yMin: 160, yMax: 170, music: null, obstacles: [] });
  ST.living_ch4 = base('living_ch4', 'higashikata_tvnight', 480, { music: 'daily', state: { snow: 0, lamp: 0 }, obstacles: walls(10, 470, 480) });
  ST.hotel_ch4 = base('hotel_ch4', 'morioh_grand_hotel', 480, { music: 'tension', state: { pm: 0 } });
  ST.field_ch4 = base('field_ch4', 'open_field', 640, { music: 'tension', state: { cable: 0 } });
  ST.harbor_ch4 = base('harbor_ch4', 'morioh_harbor', 960, { music: 'tension', state: { tyre: 0, forklift: 0, ship: 0 } });
  ST.ship_ch4 = base('ship_ch4', 'spw_ship', 640, { music: 'battle', state: { gen: 0 } });
  ST.street_ch4 = base('street_ch4', 'morioh_road', 960, { music: 'daily', state: { pm: 0 } });
  ST.pond_ch4 = base('pond_ch4', 'park_pond', 480, { music: 'daily', state: { ring: 0, red: 0 } });

  // 日历地图：东方家、杜王港
  P4().CAL.ch4 = { pins: [{ at: 'home', label: '东方家' }, { at: 'sea', label: '杜王港' }], stamp: 'stamp' };

  // 康一的“听”（U）：第2章有回音以后用正式的；这里没有才补一份
  G.LOOK.koichi = G.LOOK.koichi || {
    tags: ['listen'], cd: 1, miss: '……什么也没听到。',
    run: async (S, p) => { S.emote(p, '……', 0.8); S.sfx('blip', 0.4); await S.wait(0.5); },
  };
  // 乔瑟夫（79 岁）的念写：照第三部的乔瑟夫（藤蔓砸电视 → 拍立得）
  if (!G.LOOK.joseph_old && G.LOOK.joseph) G.LOOK.joseph_old = Object.assign({}, G.LOOK.joseph);

  // ================================================================ 小工具
  const pool = (cid) => G.party._actor(cid);
  function place(S, cid, x, y, facing, o = {}) {
    const a = pool(cid), W = G.world;
    Object.assign(a, { x, y, z: 0, facing: facing || 1, follow: null, hold: false, script: null, state: 'idle', remove: false, rot: 0, alpha: 1 });
    a.visible = o.visible !== false;
    if (W.player !== a) a.team = 'npc';
    a.play(a.idleAnim || 'idle');
    W.stage.add(a);
    return a;
  }
  const focus = (o) => { G.world.focus = o; };
  const snapTo = (o) => { G.world.focus = o; G.world.snapCamera(); };
  const zap = (S, x0, y0, x1, y1, life) => CH().zap(S, x0, y0, x1, y1, life);
  function stick(prop, a, dx, dz, o = {}) {
    T().tick(() => {
      if (!prop || prop.remove || !a || a.remove) return true;
      prop.x = a.x + dx * (a.facing || 1); prop.y = a.y + (o.dy || 0.5); prop.z = (a.z || 0) + dz;
      return false;
    });
  }

  // ================================================================ 节拍 1 篇章卡 → 日历地图
  async function beatCalendar(S) {
    S.player.visible = false;
    await S.setStage('map_ch4', { x: 160, y: 165, music: null });
    const cal = await P4().calendar(S, 'ch4', { hold: 1.8 });
    S.mark('ch4_calendar');
    await S.fadeOut(0.45);
    if (cal) cal.close();
  }

  // ================================================================ 节拍 2 东方家，夜里（自由走动）
  async function livingIn(S) {
    const p = S.player;
    p.visible = true;
    await S.setStage('living_ch4', { x: 300, y: 156, facing: 1, music: 'daily', fade: false });
    const tm = S.spawn('tomoko', 420, 150, { id: 'tomoko', facing: -1, label: '妈妈', talk: talkTomoko });
    void tm;
    S.sfx('tv_game', 0.5);
    G.world.snapCamera();
    await S.fadeIn(0.5);
    await S.title('night_tv', { y: 110 });
    S.location('higashikata', { y: NAME_TOP });
    await S.say('tomoko', '都几点了还打游戏！明天还要上学！', { expr: 'rage' });
    await S.say('josuke', '就最后一关嘛……');
    S.hint('自由走动：E 调查。电视好像有点不对劲', 6);
  }
  async function talkTomoko(S, me) {
    await T().say(S, me, F().tvHand ? '真是的，大半夜的吓我一跳。' : '打完这一关就去睡！听见没有？', { expr: F().tvHand ? 'normal' : 'rage' });
  }
  function setupLiving() {
    Object.assign(ST.living_ch4, {
      npcs: [], triggers: [],
      hotspots: [
        { id: 'console', x: 296, y: 156, r: 16, label: '游戏机', use: async (S) => { await S.say('josuke', '存档还没存……'); } },
        { id: 'switch', x: 146, y: 150, r: 16, label: '灯开关', use: async (S) => {
          const on = !(G.world.stage.state && G.world.stage.state.lamp);
          S.state('lamp', on ? 1 : 0); S.sfx('blip', 0.6);
          await S.say(null, on ? '开了灯。' : '关了灯。电视的光照在墙上。');
        } },
        { id: 'window', x: 98, y: 150, r: 18, label: '窗', use: async (S) => { await S.say(null, '外面的电线在风里嗡嗡响。'); } },
        { id: 'tv', x: 322, y: 150, r: 18, label: '电视', use: async () => { F().tvGo = true; } },
      ],
    });
  }
  async function beatTvHand(S) {
    const p = S.player, tm = S.actor('tomoko');
    T().memberTalk({});
    S.hint(null);
    if (Math.abs(p.x - 322) > 6) await S.walk(p, 312, 156, { speed: 60 });
    S.face(p, 1);
    await S.say('josuke', '换个台吧……');
    S.sfx('blip', 0.6);
    S.state('lamp', 0);
    S.state('snow', 1);
    S.sfx('rumble', 0.4);
    await S.wait(0.6);
    // 屏幕里伸出一只发光的手
    const hand = S.spawn('rhcp', 325, 150, { id: 'tv_hand', facing: -1, alpha: 0 });
    hand.z = 24; hand.shadow = false;
    S.pose(hand, 'hand');
    S.sfx('sting_shock', 0.8);
    zap(S, 323, 122, 314, 128, 0.4);
    await S.animate(0.3, (k) => { hand.alpha = k; hand.x = 325 - 8 * k; });
    S.mark('ch4_tv_hand');
    const r = await S.press({ key: 'attack', window: 0.7, label: '按 J！' });
    if (r !== 'miss') {
      await S.summon(p, { dur: 0.08, rise: 4 });
      S.standAct(p, 'punch', { dx: 18, z: 20, dur: 0.4 });
      S.sfx('punch', 0.8);
      S.sfxText('DORA!', hand, { dur: 0.6 });
      await S.wait(0.12);
      S.sfx('clang', 0.8);
      S.fx('hit_spark', { x: 314, y: 126, size: 12, accent: '#ffe060' });
      await S.say('josuke', '弹开了？！好快……', { expr: 'shock' });
    }
    // 被打飞，撞到沙发（喜剧）
    S.sfx('punch_heavy', 0.9);
    S.shake(4, 0.3);
    S.recall(p);
    await S.arc(p, 236, 152, 18, 0.45, { anim: 'hurt' });
    S.sfx('thud', 0.8);
    S.fx('smoke', { x: 236, y: 150, n: 5, rise: 8, life: 0.5 }, { life: 0.6 });
    S.pose(p, 'down');
    // 发光的小东西钻出半个身子 → 钻进插座
    S.unpose(hand); hand.hold = true; hand.play('idle');
    await S.animate(0.3, (k) => { hand.z = 24 - 8 * k; });
    await S.say('rhcp', '嘿嘿……比你的替身快吧？', { expr: 'smile' });
    S.sfx('whoosh', 0.7);
    await S.animate(0.3, (k) => { hand.x = 317 - 28 * k; hand.z = 16 - 3 * k; hand.scale = 1 - 0.7 * k; });
    zap(S, 289, 128, 289, 134, 0.3);
    hand.remove = true;
    S.mark('ch4_socket');
    for (let i = 0; i < 2; i++) { S.state('lamp', 1); S.sfx('blip', 0.5); await S.wait(0.12); S.state('lamp', 0); await S.wait(0.12); }
    S.state('snow', 0);
    S.unpose(p);
    if (tm) { await S.walk(tm, 280, 150, { speed: 90 }); S.face(tm, p); }
    await S.say('tomoko', '怎么了？！停电了？', { expr: 'shock' });
    S.face(p, 1);
    await S.say('josuke', '……没事。电视坏了，我修好了。');
    F().tvHand = true;
    await S.say('josuke', '（电线里有东西。……它在找我们。）', { expr: 'rage' });
    await S.fadeOut(0.6);
  }

  // ================================================================ 节拍 3 杜王大酒店
  async function beatHotel(S) {
    const p = S.player;
    await S.setStage('hotel_ch4', { x: 200, y: 158, facing: 1, music: 'tension', fade: false });
    const jt = place(S, 'jotaro4', 250, 154, -1);
    snapTo({ x: 240 });
    await S.fadeIn(0.5);
    S.mark('ch4_hotel');
    await S.say('jotaro4', '……电视里出来的手？', { actor: jt });
    await S.say('josuke', '一下子就钻进插座了。比疯狂钻石还快。');
    await S.say('jotaro4', '应该就是抢走形兆那支箭的替身。它能在电线里跑。', { actor: jt });
    const sp = S.spawn('spw_a', 470, 152, { id: 'spw_a', facing: -1, name: 'SPW 的工作人员' });
    await S.walk(sp, 300, 152, { speed: 60 });
    await S.say('spw_a', '空条先生，乔斯达先生的船明天下午到杜王港。', { name: 'SPW 的工作人员', actor: sp });
    await S.say('jotaro4', '……老头子要来了。', { actor: jt });
    await S.say('josuke', '乔、乔瑟夫·乔斯达？我那个……老爸？', { expr: 'shock' });
    await S.say('jotaro4', '找个静一点的地方商量。离电线远一点的。', { actor: jt });
    void p;
    await S.fadeOut(0.5);
    focus(null);
  }

  // ================================================================ 节拍 4 远离电线的空地
  P.bikeProp = null;
  async function beatField(S) {
    await S.setStage('field_ch4', { x: 206, y: 160, facing: 1, music: 'tension', fade: false });
    const p = S.player;
    const ko = place(S, 'koichi', 186, 150, 1);
    const ok = place(S, OKU(), 244, 162, -1);
    const jt = place(S, 'jotaro4', 262, 148, -1);
    P.bikeProp = T().prop(S, 'ebike', 300, 150.5, { id: 'ebike_f', frame: 0 });
    snapTo({ x: 240 });
    await S.fadeIn(0.5);
    S.location('field', { y: NAME_TOP });
    S.mark('ch4_field');
    await S.say('jotaro4', '辣妹靠电活动。电线、插座、电池，它都能钻。', { actor: jt });
    await S.say('koichi', '那这里应该安全吧？四周一根电线都没有。', { actor: ko });
    await S.say(OKU(), '它要是敢来，我就用轰炸空间把它削了。……虽然我脑子不好使。', { actor: ok });
    await S.say('jotaro4', '明天老头子到港。他的念写能找到辣妹的本体，对方一定会先对他下手。', { actor: jt });
    // 摩托的电瓶闪了一下
    T().setFrame(P.bikeProp, 1);
    S.sfx('blip', 0.7);
    zap(S, 300, 142, 304, 132, 0.3);
    await S.wait(0.3);
    await S.say('rhcp', '嘿嘿，听到了听到了。乔瑟夫·乔斯达，明天下午，杜王港！', { expr: 'smile', name: '？？？' });
    S.mark('ch4_eavesdrop');
    S.face(p, 1); S.face(ko, 1); S.face(ok, 1); S.face(jt, 1);
    const rh = S.spawn('rhcp', 300, 150, { id: 'rhcp_show', facing: -1, alpha: 0 });
    rh.z = 8;
    zap(S, 300, 146, 300, 126, 0.4);
    await S.animate(0.3, (k) => { rh.alpha = k; });
    S.standCard('rhcp', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(1.2);
    await S.say(OKU(), '站住！', { expr: 'rage', actor: ok });
    rh.remove = true;
    P.bikeProp.remove = true; P.bikeProp = null;
    // 段 A：亿泰一个人追
    S.party([OKU()], { leader: OKU() });
    place(S, 'josuke', 150, 156, 1);
    place(S, 'koichi', 126, 150, 1);
    place(S, 'jotaro4', 104, 148, 1);
    S.music('battle', 0.3);
  }
  // ================================================================ 节拍 5 段 A 收尾：亿泰被拖进电缆 → 修好
  async function beatCable(S) {
    const ok = S.player, st = G.world.stage;
    focus({ x: 430 });
    await S.say('rhcp', '电力满格！', { expr: 'smile', name: '辣妹（电缆里）' });
    // 亿泰伸手去抓 → 被一起拖进去（剪影 + 白光 + 电弧）
    await S.walk(ok, 430, 160, { speed: 80, anim: 'run' });
    S.face(ok, 1);
    ok.tint = { color: '#04020a', k: 1 };
    S.sfx('thunder', 1);
    for (let i = 0; i < 4; i++) zap(S, 450, 160, 430 + (i % 2 ? 8 : -6), 130 + i * 4, 0.2);
    S.flash(0.8, 1, '#ffffff');
    await S.animate(0.8, (k) => { ok.y = 160 + 2 * k; ok.alpha = 1 - 0.5 * k; });
    await S.fadeOut(0.2);
    await S.wait(0.4, 'ui');
    // 下一镜：仗助已经在电缆沟边修
    ok.tint = null; ok.alpha = 1;
    S.party(['josuke'], { leader: 'josuke' });
    const p = S.player;
    Object.assign(p, { x: 404, y: 160, facing: 1, visible: true });
    const okn = place(S, OKU(), 430, 162, -1);
    S.pose(okn, 'down');
    const ko = place(S, 'koichi', 370, 150, 1);
    const jt = place(S, 'jotaro4', 340, 148, 1);
    void st; void ko;
    snapTo({ x: 420 });
    await S.fadeIn(0.3);
    await S.summon(p, { dur: 0.12, rise: 4 });
    S.standAct(p, 'reach', { dx: 18, z: 2, dur: 1.2 });
    P4().fixGlow(S, 430, 150, { n: 9, r: 16 });
    await S.wait(0.9);
    S.recall(p);
    S.unpose(okn);
    S.mark('ch4_okuyasu_fixed');
    await S.say(OKU(), '我……我刚才是不是被吸进去了？', { expr: 'shock', actor: okn });
    await S.say('josuke', '被吸进去一半。剩下那一半我给你修回去了。');
    await S.say('rhcp', '明天下午见啦——', { expr: 'smile', name: '辣妹（越来越远）' });
    S.state('cable', 0);
    await S.say('jotaro4', '……它要先去港口。明天我们分头守。', { actor: jt });
    await S.fadeOut(0.6);
    focus(null);
  }

  // ================================================================ 节拍 6 杜王港（自由走动 → 音石明）
  function setupHarbor() {
    Object.assign(ST.harbor_ch4, {
      npcs: [
        T().npc('spw_a', 'spw_h', 250, 152, { facing: 1, label: 'SPW 的工作人员', talk: async (S, me) => { await T().say(S, me, '船三点靠岸。承太郎先生他们已经坐快艇过去了。', { name: 'SPW 的工作人员' }); } }),
        T().npc('fisher', 'fisher', 770, 156, { facing: -1, label: '渔民', talk: async (S, me) => { await T().say(S, me, '岬那边最近夜里有怪声，像有人在弹吉他。'); } }),
      ],
      hotspots: [
        { id: 'lamp2', x: 411, y: 150, r: 18, label: '路灯', tags: ['listen'], use: async (S) => { await S.say(null, '路灯的灯头在白天也嗡嗡地响。'); },
          look: async (S, h, p) => { if (p.cid !== 'koichi') return; await S.say('koichi', '嗡——电线里的声音……在往船那边跑！', { expr: 'shock' }); F().otoGo = true; } },
        { id: 'lamp1', x: 151, y: 150, r: 18, label: '路灯', tags: ['listen'], use: async (S) => { await S.say(null, '路灯。电线从地下接上来。'); },
          look: async (S) => { await S.say('koichi', '这一根……没什么声音。'); } },
        { id: 'forklift', x: 628, y: 152, r: 20, label: '叉车', use: async (S) => { await S.say(null, '一台电瓶叉车。钥匙还插着。'); } },
        { id: 'fishbox', x: 770, y: 150, r: 14, label: '鱼箱', use: async (S) => { await S.say('josuke', '……好腥。'); } },
      ],
      triggers: [{ x0: 560, x1: 980, run: async () => { F().otoGo = true; } }],
    });
  }
  async function harborIn(S) {
    S.party(['josuke', 'koichi'], { leader: 'josuke' });
    await S.setStage('harbor_ch4', { x: 120, y: 160, facing: 1, music: 'tension', fade: false });
    G.world.snapCamera();
    await S.fadeIn(0.5);
    S.location('harbor', { y: NAME_TOP });
    S.mark('ch4_harbor');
    await S.say('koichi', '承太郎先生和亿泰君坐快艇去接船了。我们守在码头……', { expr: 'normal' });
    await S.say('josuke', '辣妹一定会来。到处看看。');
    S.hint('Q 换成康一，对着路灯按 U：康一的耳朵好，能听电线里的声音', 8);
  }
  async function talkKoichiHarbor(S) { await S.say('koichi', '仗助君，路灯那边……好像一直在嗡嗡响。'); }
  async function talkJosukeHarbor(S) { await S.say('josuke', '康一，你耳朵灵，听听那些电线。'); }
  async function beatOtoishi(S) {
    T().memberTalk({});
    S.hint(null);
    if (S.player.cid !== 'josuke') S.setLeader('josuke', { force: true, silent: true });
    const p = S.player, ko = S.actor('koichi');
    if (ko) { ko.follow = null; }
    const ot = S.spawn('otoishi', Math.max(40, p.x - 150), 154, { id: 'otoishi', facing: 1, name: '音石明' });
    const gt = T().prop(S, 'guitar', ot.x - 4, ot.y + 0.5, { id: 'guitar', z: 12 });
    stick(gt, ot, -4, 12);
    S.face(p, -1);
    if (ko) { await S.walk(ko, p.x + 24, 150, { speed: 70 }); S.face(ko, -1); }
    focus({ x: p.x - 70 });
    await S.walk(ot, p.x - 60, 156, { speed: 50 });
    S.music('tension', 0.4);
    await S.say('otoishi', '哟，就是你们俩啊。东方仗助，广濑康一。', { expr: 'smile' });
    S.nameCard('otoishi', { y: NAME_TOP });
    S.mark('ch4_otoishi');
    await S.wait(0.8);
    await S.say('otoishi', '我是辣妹的本体。你的手啊，我用一根小指头就能废掉。', { expr: 'smile' });
    S.music('battle', 0.3);
    await S.vs({ key: 'rhcp', hero: 'josuke', enemy: { cid: 'otoishi', anim: 'guitar' } });
    G.uifx.vsTag('rhcp');
    // QTE：一拳打断他伸出来的小指（喜剧）
    await S.press({ key: 'attack', window: 0.8, label: '按 J！' });
    await S.summon(p, { dur: 0.08, rise: 4 });
    S.standAct(p, 'punch', { dx: 22, z: 4, dur: 0.5 });
    S.sfx('punch', 0.9);
    S.sfxText('咔', ot, { dur: 0.8 });
    S.recall(p);
    ot.play('hurt');
    await S.say('otoishi', '我的小指——！', { expr: 'shock' });
    S.mark('ch4_pinky');
    // 掏出吉他弹一段 solo，小指“咔”地复位
    S.pose(ot, 'guitar');
    S.sfx('sax_melody', 0.5, 1.6);
    S.fx('sparkles', { x: ot.x, y: ot.y - 24, n: 6, radius: 14, colour: '#ffe060', period: 0.4, size: 2 }, { life: 1.2 });
    await S.wait(1.2);
    S.sfxText('咔', ot, { dur: 0.6 });
    await S.say('otoishi', '……开玩笑的。', { expr: 'smile' });
    await S.say('otoishi', '替身能在电线里跑，本体当然也得会点特技。去吧，辣妹！', { expr: 'smile' });
    S.unpose(ot);
    // 他转身跑进仓库
    S.walk(ot, -40, 148, { speed: 110, anim: 'run' }).then(() => { ot.remove = true; gt.remove = true; }, G.cancelIgnore);
    await S.wait(0.6);
    G.uifx.vsTag(null);
    focus(null);
    // 段 B：仗助；康一在旁边喊方位（不参战）
    S.party(['josuke'], { leader: 'josuke' });
    place(S, 'koichi', p.x - 60, 146, 1);
  }
  // ================================================================ 节拍 7 段 B 收尾 → 船上
  async function beatAfterHarbor(S) {
    const p = S.player, ko = S.actor('koichi');
    await S.wait(0.4);
    if (ko) { S.walk(ko, p.x - 30, 150, { speed: 70 }).catch(G.cancelIgnore); }
    await S.say('koichi', '……音石明呢？刚才还在仓库那边！', { expr: 'shock' });
    const boat = T().prop(S, 'boat', 870, 112, { id: 'boat', z: 0 });
    focus({ x: 800 });
    await S.wait(0.8);
    await S.say('koichi', '他要是混上了那艘船……', { expr: 'shock' });
    await S.say('josuke', '承太郎先生和亿泰在船上。……亿泰，看你的了。');
    boat.remove = true;
    await S.fadeOut(0.5);
    focus(null);
  }
  async function shipIn(S) {
    S.party([OKU()], { leader: OKU() });
    await S.setStage('ship_ch4', { x: 120, y: 156, facing: 1, music: 'battle', fade: false });
    place(S, 'jotaro4', 610, 148, -1);
    place(S, 'joseph_old', 588, 150, -1);
    G.world.snapCamera();
    await S.fadeIn(0.4);
    S.location('ship', { y: NAME_TOP });
    await S.say('jotaro4', '亿泰。辣妹在这条船上，本体也是。……老头子交给你了。');
    await S.say(OKU(), '交、交给我？！……好！', { expr: 'shock' });
  }

  Object.assign(P, {
    G, T, P4, CH, F, now, NAME_TOP, OKU, ST, place, snapTo, beatCalendar, livingIn, setupLiving,
    beatTvHand, beatHotel, beatField, beatCable, setupHarbor, harborIn, talkKoichiHarbor,
    talkJosukeHarbor, beatOtoishi, beatAfterHarbor, shipIn,
  });
})();
