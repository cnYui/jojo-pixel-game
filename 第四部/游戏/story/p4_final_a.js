// 终章　杜王町 / 钻石是不会碎的（G.STORY.final，地图 id 后缀 _fin；开发脚本 第四部/docs/终章_开发脚本.md）。整章流程：
//   节拍 1 篇章卡 → 日历地图（图钉「住宅区」+ 红章 7月16日）→ 2 8:29 的街口（早人、吉良说出名字、露伴还活着）→ 段 A
//   → 3 亿泰倒下、早人身上的炸弹、修好两个人 → 4 空房子：段 B（烟灰）、段 C（碎片与电话）→ 5 走出空房子：段 D（亿泰归来、梦）
//   → 6 救护车旁：段 E（3 FREEZE、白金之星·世界）→ 7 冷色的小路（吉良的最后）→ 8 天亮的小路（铃美和阿诺德）
//   → 9 傍晚（等人回家的人）→ 10 1999 年夏末（红章 + 五张小卡）→ 11 杜王港（钱包）→「完」→ 职员表。
//   克制：亿泰被打中、早人身上的炸弹只有白光和剪影；吉良之死 = 救护车倒车 → 黑屏 + 刹车声；被拖进小路只画手的影子。
//   第 19 战五段的战斗部分在 story/p4_final_fights.js（G.P4FIN）。人物用 R.cast()：正式版进了 G.D.chars 就用正式版，没有就用 fin_ 暂代版。
// p4_final.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_final || (window.JOJO_PARTS.p4_final = { links: [] });

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const R = () => G.P4FIN;
  const F = () => G.flags;
  const now = () => (G.clk ? G.clk.world : 0);
  const uiNow = () => (G.clk ? G.clk.ui : 0);
  const NAME_TOP = 100;
  const C = (k) => R().cast(k);
  const HAYATO_MSG = '早人：「我、我不行……我只是个小学生。」';

  // 对话框名字（各章共用的 G.NAMES 只往上加，不改别章的）
  Object.assign(G.NAMES, {
    fin_kira: '吉良', kira: '吉良', fin_kq: '杀手皇后', killerqueen: '杀手皇后', fin_okuyasu: '亿泰', okuyasu: '亿泰',
    fin_hayato: '早人', hayato: '早人', fin_rohan: '露伴', rohan: '露伴', fin_reimi: '铃美', reimi: '铃美', fin_keicho: '形兆', keicho: '形兆',
    fin_shinobu: '忍', shinobu: '忍', paramedic: '急救员', fin_arnold: '阿诺德', arnold: '阿诺德', fin_joseph: '乔瑟夫', joseph4: '乔瑟夫',
    yoshihiro: '吉广', neighbor: '邻居',
  });

  // ================================================================ 地图
  const { base, walls } = G.p4Stage;
  const ST = G.STAGES;
  ST.map_fin = base('map_fin', 'morioh_map', 320, { yMin: 160, yMax: 170, music: null, obstacles: [] });
  ST.corner_fin = base('corner_fin', 'morning_corner_rain', 640, { music: 'tension', state: { clock: 509 } });
  ST.emptyhouse_fin = base('emptyhouse_fin', 'empty_house', 480, { music: 'battle', state: { ash: 0, vase: 0, glass: 0, ring: 0 }, obstacles: walls(10, 470, 480) });
  ST.street_fin = base('street_fin', 'residential_street', 960, { music: 'battle', state: { ambulance: 0, siren: 0, pm: 0 } });
  ST.dream_fin = base('dream_fin', 'afterlife_dream', 320, { music: null, state: { fade: 0 } });
  ST.alley_fin = base('alley_fin', 'ghost_alley_cold', 640, { music: 'sad' });
  ST.harbor_fin = base('harbor_fin', 'morioh_harbor_late', 960, { music: 'title', state: { ship: 1 } });
  // 日历地图：本章一枚图钉（住宅区），红章换成本章的「1999年7月16日」；尾声再盖一次「1999年夏末」
  P4().CAL.final = { pins: [{ at: 'fin_home', label: '杜王町·住宅区' }] };
  P4().CAL.final_late = { pins: [] };
  async function calendar(S, key, stamp) {
    const bgm = G.D.bg.morioh_map;
    if (bgm && bgm.anchors && !bgm.anchors.fin_home) bgm.anchors.fin_home = [140, 104];
    const m = G.D.ui.map || {}, old = m.stamp;
    if (m[stamp]) m.stamp = m[stamp];
    try {
      const h = await P4().calendar(S, key, { hold: 1.8 });
      return { close() { if (h) h.close(); m.stamp = old; } };
    } catch (e) { m.stamp = old; throw e; }
  }

  // ================================================================ 小工具
  const pool = (cid) => G.party._actor(cid);
  function place(S, cid, x, y, facing, o = {}) {
    const a = pool(cid), W = G.world;
    Object.assign(a, { x, y, z: 0, facing: facing || 1, follow: null, hold: false, script: null, state: 'idle', remove: false, rot: 0, alpha: 1, frozen: null });
    a.visible = o.visible !== false;
    if (W.player !== a) a.team = 'npc';
    a.play(a.idleAnim || 'idle');
    if (W.stage.actors.indexOf(a) < 0) W.stage.add(a);
    return a;
  }
  const focus = (o) => { G.world.focus = o; };
  const snapTo = (o) => { G.world.focus = o; G.world.snapCamera(); };
  function spawnKira(S, x, y, facing) {
    const k = S.spawn(C('kira'), x, y, { id: 'kira', name: '吉良吉影', facing: facing || 1, stand: C('kq') });
    if (!k.stand && k.setStand) k.setStand(C('kq'));
    return k;
  }
  // 白光 + 剪影（亿泰被打中、早人身上的炸弹：只演光，不演伤）
  async function whiteBurst(S, a, o = {}) {
    // 触爆在过场中直接发生，只补名称，不延长白光或位移动画。
    G.jpFx.showSkill({title:'p4_killerqueen'}, S.actor('kira'));
    S.sfx('explosion', o.vol || 0.9);
    S.flash(o.dur || 0.6, 1, '#ffffff');
    S.shake(4, 0.4);
    if (a) { a.flash = 1; S.fx('glint', { x: a.x, y: a.y - 24, size: 16 }, { life: 0.5 }); }
    await S.wait(0.5);
  }
  // 黑底小卡（一句话）：T().show 画黑底，旁白放中间
  async function blackCard(S, text, o = {}) {
    const h = T().show(S, { bg: '#08060c', parts: o.parts || [] });
    await S.narrate(text, { pos: o.pos || 'top' });
    if (o.hold) await S.wait(o.hold);
    h.close();
  }

  // ================================================================ 节拍 1 篇章卡 → 日历地图
  async function beatCalendar(S) {
    S.player.visible = false;
    await S.setStage('map_fin', { x: 160, y: 165, music: null });
    const cal = await calendar(S, 'final', 'stamp_0716');
    S.mark('fin_calendar');
    await S.fadeOut(0.45);
    cal.close();
  }

  // ================================================================ 节拍 2 8:29 的街口（下雨）
  const CORNER = { hayato: [330, 160], kira: [250, 158], josukeIn: [636, 158] };
  async function beatCorner(S) {
    const p = S.player, hc = C('hayato'), oc = C('okuyasu');
    await S.setStage('corner_fin', { x: CORNER.josukeIn[0], y: CORNER.josukeIn[1], facing: -1, music: null, fade: false });
    S.ambient('rain_loop', 0.35);
    p.visible = false;
    const hy = place(S, hc, CORNER.hayato[0], CORNER.hayato[1], -1);
    const kira = spawnKira(S, CORNER.kira[0], CORNER.kira[1], 1);
    snapTo({ x: 300 });
    await S.fadeIn(0.6);
    S.mark('fin_corner');
    await S.narrate('7 月 16 日，早上 8 点 29 分。下着雨的街口。', { pos: 'top' });
    S.emote(hy, '……', 1.2);
    await S.say(C('kira'), '早人，回家吧。你一个小孩子，能做什么呢。', { expr: 'smile', actor: kira });
    S.music('tension', 0.6);
    // 仗助从右边跑进来
    p.visible = true; p.x = 640; p.y = 158; p.facing = -1;
    await S.walk(p, 392, 158, { speed: 96 });
    await S.say('josuke', '……喂，大叔。');
    await S.say('josuke', '这孩子刚才喊住我，说你是杀人魔。……你刚才说，你叫什么？');
    S.mark('fin_name');
    S.sfx('heartbeat_loop', 0.5);
    await S.say(C('kira'), '（……听到了？就因为我自己说出了名字？）', { expr: 'shock', actor: kira });
    const oku = place(S, oc, 640, 160, -1);
    await S.walk(oku, 420, 162, { speed: 100 });
    await S.say(oc, '仗助！我也听见了。“吉良吉影”。', { expr: 'rage' });
    await S.say(C('kira'), '败者食尘……只要早人身上还挂着它，我就会被拉进去。……收回来。', { expr: 'normal', actor: kira });
    S.sfx('glint', 0.6);
    S.fx('sparkles', { x: hy.x, y: hy.y - 20, n: 6, radius: 10, colour: '#ffb0d8', period: 0.5, size: 2 }, { life: 0.8 });
    await S.wait(0.6);
    // 小卡：露伴家门口
    const rh = T().show(S, { bg: '#3a4a5a', parts: [{ kind: 'sprite', cid: C('rohan'), anim: 'idle', x: 160, y: 150, scale: 2 }] });
    await S.say(C('rohan'), '……今天早上，总觉得哪里不对劲。');
    await S.narrate('那天早上，露伴老师好好地活着。', { pos: 'top' });
    rh.close();
    S.mark('fin_rohan_alive');
    // 早人躲到仗助身后
    S.walk(hy, 470, 158, { speed: 80 }).catch(G.cancelIgnore);
    S.face(kira, 1);
    S.nameCard(R().card('namecards', 'kira'), { y: NAME_TOP });
    S.standCard(R().card('standcards', 'kq'), { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(1.0);
    S.music('battle', 0.3);
    await S.vs({ key: 'kq_final', hero: 'josuke', enemy: { cid: C('kira'), anim: 'point' } });
    G.uifx.vsTag('kq_final');
    // 段 A：仗助 + 亿泰（AI），早人跟着（灰）
    S.party(['josuke', oc, hc], { leader: 'josuke' });
    S.leadable(oc, false, { msg: '亿泰在帮你牵制他！' });
    S.leadable(hc, false, { msg: HAYATO_MSG });
    Object.assign(hy, { x: 520, y: 150 });
    focus(null);
    S.mark('b19a_start');
  }

  // ================================================================ 节拍 3 段 A 之后：亿泰倒下、早人身上的炸弹
  async function beatAfterA(S) {
    const p = S.player, oc = C('okuyasu'), hc = C('hayato');
    const kira = S.actor('kira'), oku = S.actor(oc), hy = S.actor(hc);
    S.hint(null);
    S.stopMusic(0.6);
    if (kira) { kira.team = 'npc'; kira.hold = true; kira.state = 'idle'; kira.play('idle'); }
    // 亿泰冲上去，看不见的泡泡贴到他胸口 → 白光
    if (oku) {
      oku.follow = null;
      await S.walk(oku, (kira ? kira.x : 300) + 44, kira ? kira.y : 158, { speed: 110 });
      await S.say(oc, '你这家伙——', { expr: 'rage' });
      await whiteBurst(S, oku);
      S.pose(oku, 'down');
      S.sfx('thud', 0.8);
    }
    S.mark('b19a_okuyasu_down');
    await S.say('josuke', '亿泰！！', { expr: 'rage' });
    // 吉良躲进雨里
    if (kira) { S.walk(kira, -30, 150, { speed: 70 }).then(() => { kira.remove = true; }, G.cancelIgnore); }
    S.leave(oc, { drop: true, stay: true });
    if (oku) { oku.remove = false; oku.visible = true; }
    S.leadable(hc, false, { msg: HAYATO_MSG });
    if (hy) { hy.follow = null; }
  }
  async function beatHayatoBomb(S) {
    const p = S.player, oc = C('okuyasu'), hc = C('hayato');
    const oku = S.actor(oc), hy = S.actor(hc);
    S.hint(null);
    focus({ x: oku.x + 20 });
    S.walk(hy, oku.x + 40, oku.y, { speed: 70 }).catch(G.cancelIgnore);
    await S.say('josuke', '……等等，他身上有东西。', { expr: 'shock' });
    await S.say(hc, '别碰他！他身上……被装了炸弹。', { expr: 'shock' });
    await S.say(hc, '那家伙一次只能留一个炸弹。……我碰了它，它就会在我身上响。');
    await S.say('josuke', '你说什么——', { expr: 'shock' });
    await S.walk(hy, oku.x + 10, oku.y, { speed: 90 });
    S.mark('fin_hayato_bomb');
    await whiteBurst(S, hy, { vol: 1 });
    S.pose(hy, 'down');
    // 仗助冲过去，疯狂钻石一抹，两个人一起修好
    await S.walk(p, oku.x + 30, oku.y, { speed: 120 });
    S.face(p, -1);
    await S.summon(p, { dur: 0.1, rise: 4 });
    G.jpFx.showSkill({title:'josuke'}, p);
    S.standAct(p, 'reach', { dx: 18, z: 2, dur: 1.0 });
    P4().fixGlow(S, hy.x, hy.y - 10, { n: 9, r: 14 });
    G.defer(0.3, () => P4().fixGlow(S, oku.x, oku.y - 8, { n: 7 }));
    await S.wait(0.9);
    S.recall(p);
    S.unpose(hy);
    S.mark('fin_heal');
    await S.say(hc, '……我还活着？', { expr: 'shock' });
    await S.say('josuke', '我在旁边，谁都别想死。');
    await S.say('josuke', '……亿泰？喂，亿泰！', { expr: 'shock' });
    await S.wait(0.6);
    await S.say('josuke', '早人，跟紧我。先找个地方躲一下。');
    S.ambient(null);
    await S.fadeOut(0.6);
  }

  // ================================================================ 节拍 4 空房子 → 段 B、段 C
  async function beatHouse(S) {
    const p = S.player, oc = C('okuyasu'), hc = C('hayato');
    await S.setStage('emptyhouse_fin', { x: 40, y: 152, facing: 1, music: null, fade: false });
    const oku = place(S, oc, 237, 148, 1);
    S.pose(oku, 'down');
    const hy = S.actor(hc) || place(S, hc, 30, 158, 1);
    Object.assign(hy, { x: 26, y: 158, follow: null });
    Object.assign(p, { x: 210, y: 154, facing: 1 });
    snapTo({ x: 200 });
    await S.fadeIn(0.5);
    S.mark('fin_house');
    S.sfx('thud', 0.5);
    S.sfxText('砰', { wx: 26, wy: 150, wz: 30 }, { dur: 0.6 });
    await S.walk(hy, 170, 158, { speed: 60 });
    S.face(p, -1);
    await S.say(hc, '他在外面……看不见的炸弹会追过来吗？', { expr: 'shock' });
    await S.say('josuke', '会。泡泡是看不见的……可它总得在什么东西上留下痕迹。');
    S.face(p, -1);
    await S.walk(p, 150, 152, { speed: 60 });
    focus(null);
  }
  async function afterB(S) {
    await S.say('josuke', '（他在外面看着。窗外……那家伙就在外面。）');
    const hy = S.actor(C('hayato'));
    if (hy) Object.assign(hy, { x: 180, y: 158 });
  }

  // ================================================================ 节拍 5 走出空房子（雨停）→ 段 D
  async function beatStreet(S) {
    const p = S.player, hc = C('hayato');
    await S.setStage('street_fin', { x: 304, y: 152, facing: 1, music: null, fade: false });
    const hy = S.actor(hc);
    if (hy) Object.assign(hy, { x: 296, y: 146, follow: null, facing: 1 });
    const kira = spawnKira(S, 520, 156, -1);
    snapTo({ x: 420 });
    await S.fadeIn(0.6);
    S.mark('fin_street');
    await S.walk(p, 420, 156, { speed: 60 });
    S.fx('smoke', { x: kira.x, y: kira.y - 26, n: 4, rise: 12, life: 1.0, colour: '#5a5460' }, { life: 1.2 });
    await S.say(C('kira'), '……你一定要把我逼到这一步吗。', { expr: 'rage', actor: kira });
    await S.say('josuke', '你在这个镇上杀了多少人，自己记得清吗？', { expr: 'rage' });
    focus(null);
    S.mark('b19d_start');
  }
  // 亿泰的梦（段 D 中途，R.okuyasuBack 调）：一片白，远处有光，形兆背对着光
  R().dream = async function (S) {
    const kc = C('keicho'), oc = C('okuyasu');
    await S.loadBg('afterlife_dream');
    S.sfx('sparkle', 0.6);
    S.flash(0.5, 1, '#ffffff');
    const parts = [
      { kind: 'sprite', cid: kc, anim: 'idle', x: 204, y: 150, flip: true, alpha: 1 },
      { kind: 'sprite', cid: oc, anim: 'idle', x: 120, y: 158, alpha: 1 },
    ];
    const hudWas = G.hud.on;
    G.hud.on = false;
    const h = T().show(S, { bg: 'afterlife_dream', parts });
    S.mark('fin_dream');
    await S.wait(0.6);
    await S.say(oc, '哥……？你在这里啊。我是不是……也要过去了？', { expr: 'shock' });
    await S.say(kc, '你想去哪里？');
    await S.say(oc, '我脑子不好使，你说去哪我就去哪。');
    await S.say(kc, '……这次你自己决定。');
    await S.say(oc, '……那我要回杜王町。', { expr: 'normal' });
    await S.animate(0.8, (k) => { parts[0].alpha = 1 - k; });
    S.flash(0.6, 1, '#ffffff');
    await S.wait(0.4);
    h.close();
    G.hud.on = hudWas;
  };
  // 段 D 赢：吉良跪在地上，承太郎、康一、露伴从岔路赶来
  async function beatSurround(S) {
    const p = S.player, kira = S.actor('kira');
    S.hint(null);
    if (p.cid !== 'josuke') S.setLeader('josuke', { force: true, silent: true });
    const j = S.player;
    if (kira) { kira.team = 'npc'; kira.hold = true; S.pose(kira, 'hurt', { freeze: 0 }); }
    S.mark('b19d_done');
    S.music('tension', 0.8);
    const kx = kira ? kira.x : 600, ky = kira ? kira.y : 156;
    const jt = place(S, 'jotaro4', 560, 146, 1);
    const ko = place(S, 'koichi', 548, 150, 1);
    const rh = S.spawn(C('rohan'), 572, 148, { id: 'rohan', name: '岸边露伴', facing: 1 });
    S.walk(ko, kx - 40, ky + 6, { speed: 80 }).catch(G.cancelIgnore);
    S.walk(rh, kx + 44, ky - 6, { speed: 80 }).catch(G.cancelIgnore);
    await S.walk(jt, kx + 30, ky + 4, { speed: 70 });
    S.face(jt, kira); S.face(ko, kira); S.face(rh, kira); S.face(j, kira);
    S.mark('fin_surround');
    await S.say('jotaro4', '……吉良吉影。到此为止了。');
    S.nameCard(R().card('namecards', 'rohan'), { y: NAME_TOP });
    await S.say(C('rohan'), '你知道我为了找你，在这个镇上走了多少条小路吗。', { expr: 'rage' });
    S.face(ko, j);
    await S.say('koichi', '仗助君！亿泰君！你们没事吧！', { expr: 'shock' });
  }

  // ================================================================ 节拍 6 救护车旁 → 段 E
  async function beatAmbulance(S) {
    const kira = S.actor('kira'), hc = C('hayato'), hy = S.actor(hc);
    await S.say('neighbor', '出什么事了？', { name: '邻居' });
    await S.say('neighbor', '快叫救护车！', { name: '邻居' });
    S.sfx('car_engine', 0.6);
    focus({ x: Math.min(700, (kira ? kira.x : 600) + 90) });
    await S.wait(0.8);
    S.state('ambulance', 1); S.state('siren', 1);
    S.sfx('skid', 0.4);
    S.mark('fin_ambulance');
    await S.wait(0.6);
    const pm = S.spawn('paramedic', 730, 150, { id: 'paramedic', name: '女急救员', facing: -1 });
    await S.walk(pm, (kira ? kira.x : 640) + 22, kira ? kira.y : 156, { speed: 90 });
    S.face(pm, kira);
    S.nameCard('paramedic', { y: NAME_TOP });
    await S.say('paramedic', '请问您叫什么名字？能听见我说话吗？', { name: '女急救员' });
    S.mark('fin_name_paramedic');
    await S.say(C('kira'), '……我叫，吉良吉影。', { expr: 'normal', actor: kira });
    if (hy) { hy.follow = null; S.walk(hy, (kira ? kira.x : 600) - 70, 156, { speed: 90 }).catch(G.cancelIgnore); }
    await S.say(hc, '不对！他要把那个姐姐变成新的炸弹！败者食尘……他想再来一次！', { expr: 'shock' });
    await S.say('jotaro4', '……太远了。');
  }

  Object.assign(P, {
    G, T, P4, R, now, uiNow, NAME_TOP, C, calendar, place, focus, snapTo, spawnKira, blackCard,
    beatCalendar, beatCorner, beatAfterA, beatHayatoBomb, beatHouse, afterB, beatStreet,
    beatSurround, beatAmbulance,
  });
})();
