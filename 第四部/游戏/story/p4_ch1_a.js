// 第1章　虹村家 / 弓与箭（开发脚本 第四部/docs/第1章_开发脚本.md；地图后缀 _ch1）。整章流程：
//   节拍 1 篇章卡 → 日历地图（「虹村家」）→ 2 放学路上、铁门摔上 → 3 箭射穿康一、亿泰拦路 → 第 1 战 轰炸空间
//   → 4 花盆砸晕亿泰、承太郎讲弓与箭 → 5 前院自由走动（进屋）→ 6 走廊：形兆、亿泰被打、仗助救他、康一被拉回来治好 → 第 2 战段 1
//   → 7 蛋、形兆的命令 → 第 2 战段 2（楼梯）→ 8 形兆倒下 → 9 阁楼的父亲 → 10 往事 → 11 全家福（自由走动 C）
//   → 12 辣妹、形兆被拉进电线 → 13 亿泰入队 → 14 回家路上、蛋、To Be Continued
//   克制（第三部 D10 + 设计文档 4.6）：康一中箭只画箭和一道光；形兆被拉进电线只给电光和剪影；父亲只给剪影；往事只用剪影和旁白。
//   亿泰 / 轰炸空间 / 蛋归第2章画：第2章的图还没合进来时，这里在运行时借现成的图顶上（ensureCast），合进来以后自动用正式的。
// p4_ch1.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch1 || (window.JOJO_PARTS.p4_ch1 = { links: [] });

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const CH1 = () => G.P4CH1;
  const F = () => G.flags;
  const now = () => (G.clk ? G.clk.world : 0);
  const NAME_TOP = 100;
  const KO_MSG = '康一：「我、我还动不了……」';
  const { base, walls } = G.p4Stage;

  Object.assign(G.NAMES, { okuyasu: '亿泰', keicho: '形兆', thehand: '轰炸空间', nijimura_dad: '？？？', rhcp: '电线里的声音' });

  const ST = G.STAGES;
  ST.map_ch1 = base('map_ch1', 'morioh_map', 320, { yMin: 160, yMax: 170, music: null, obstacles: [] });
  ST.yard_ch1 = base('yard_ch1', 'nijimura_yard', 640, { music: 'tension', state: { gate: 1, pots_gone: 0, figure: 0, pm: 0 }, obstacles: walls(8, 632, 640) });
  ST.hall_ch1 = base('hall_ch1', 'nijimura_hall', 640, { music: 'tension', state: { holes: 0 }, obstacles: walls(8, 632, 640) });
  ST.stairs_ch1 = base('stairs_ch1', 'nijimura_stairs', 480, { music: 'tension', state: { holes: 0 }, obstacles: walls(8, 472, 480) });
  ST.attic_ch1 = base('attic_ch1', 'nijimura_attic', 320, { music: 'tension', state: { spark: 0 }, obstacles: walls(24, 296, 320) });

  // ================================================================ 第2章的人还没画好时的替身（运行时借图，不写文件）
  function ensureCast() {
    const D = G.D;
    if (!D) return;
    const C = D.chars;
    if (!C.okuyasu && C.thug_b) {
      C.okuyasu = Object.assign({}, C.thug_b, { name: '虹村亿泰（占位）', amap: Object.assign({}, C.thug_b.amap, { cmd: 'idle', pose: 'idle', dizzy: 'hurt', sit: 'idle' }) });
      G.dbg && G.dbg.ev && G.dbg.ev('ch1_placeholder', { cid: 'okuyasu' });
    }
    if (!C.thehand && C.crazyd) C.thehand = Object.assign({}, C.crazyd, { name: '轰炸空间（占位）', amap: Object.assign({}, C.crazyd.amap, { erase: 'punch', pull: 'upper' }) });
    if (D.stands && !D.stands.thehand && D.stands.crazyd) D.stands.thehand = Object.assign({}, D.stands.crazyd, { cn: '轰炸空间', en: 'THE HAND', owner: 'okuyasu', aura: '#7a9ae8', card: '#a8c0f0' });
    if (D.heroes && !D.heroes.okuyasu) D.heroes.okuyasu = { cid: 'okuyasu', cn: '虹村亿泰', short: '亿泰', rn: 'NIJIMURA OKUYASU', stand: 'thehand',
      burst: ['#1a2a6a', '#3a4aa8', '#6a8ae0'], panel: '#0a1030', accent: '#8aa8ff', nameColor: '#4a64b0', blipHz: 360, grunt: null };
    // 康一的图集没有 down：躺着用鞠躬那一帧转 90°（和引擎的通用回退一样，只是写明了，不算缺图）
    const ka = G.atlas('koichi');
    if (ka && ka.anims && !ka.anims.down && !ka.amap.down) ka.amap.down = { a: 'bow', rot: -90, dy: -8 };
    const oa = C.okuyasu && C.okuyasu.name && C.okuyasu.name.indexOf('占位') >= 0 ? G.atlas('okuyasu') : null;
    if (oa && !oa.anims.sit && !oa.amap.sit) oa.amap.sit = 'idle';
    // 日历地图上「虹村家」的图钉位置（住宅区西边）：序章的 bg.json 不改，运行时补一个锚点
    const mm = D.bg && D.bg.morioh_map;
    if (mm) { mm.anchors = mm.anchors || {}; if (!mm.anchors.nijimura) mm.anchors.nijimura = [70, 140]; }
    if (P4().CAL && !P4().CAL.ch1) P4().CAL.ch1 = { pins: [{ at: 'nijimura', label: '虹村家' }], stamp: 'stamp' };
  }
  const hasCard = (sec, k) => !!(G.D && G.D.ui && G.D.ui[sec] && G.D.ui[sec][k]);

  const pool = (cid) => G.party._actor(cid);
  function place(S, cid, x, y, facing, o = {}) {
    const a = pool(cid), W = G.world;
    Object.assign(a, { x, y, z: 0, facing: facing || 1, follow: null, hold: false, script: null, state: 'idle', remove: false, rot: 0, alpha: 1, tint: null });
    a.visible = o.visible !== false;
    if (W.player !== a) a.team = 'npc';
    a.play(a.idleAnim || 'idle');
    W.stage.add(a);
    return a;
  }
  const focus = (o) => { G.world.focus = o; };
  const snapTo = (o) => { G.world.focus = o; G.world.snapCamera(); };
  const AN = (key) => (G.D.bg[key] && G.D.bg[key].anchors) || {};

  // 回音的蛋：第2章画 echoes_egg 之前，用像素画一颗带花纹的绿蛋顶着
  function egg(S, x, y, z) {
    if (S.exists('prop:echoes_egg')) return T().prop(S, 'echoes_egg', x, y, { id: 'ch1_egg', z: z || 0 });
    const st = G.world.stage;
    const p = { type: 'pixel', x, y, z: z || 0, id: 'ch1_egg', draw: (P, sx, sy, t) => {
      const px = G.px, yy = sy - (p.z || 0);
      px.rect(P, sx - 3, yy - 9, 6, 9, '#c8e8a0', 1); px.rect(P, sx - 2, yy - 10, 4, 1, '#c8e8a0', 1); px.rect(P, sx - 4, yy - 7, 8, 5, '#c8e8a0', 1);
      px.rect(P, sx - 3, yy - 6, 2, 2, '#5aa040', 1); px.rect(P, sx + 1, yy - 8, 2, 2, '#5aa040', 1); px.rect(P, sx, yy - 4, 2, 2, '#5aa040', 1);
      px.rect(P, sx - 2, yy - 9, 1, 2, '#ffffff', 0.8);
      if (Math.floor(t * 2) % 4 === 0) px.rect(P, sx - 4, yy - 10, 8, 10, '#e8ffd0', 0.25);
    } };
    st.props.push(p);
    return p;
  }

  // ================================================================ 节拍 1 篇章卡 → 日历地图
  async function beatCalendar(S) {
    S.player.visible = false;
    await S.setStage('map_ch1', { x: 160, y: 165, music: null });
    for (const a of G.world.stage.actors) a.visible = false;      // 日历地图上不站人（跟着的康一也藏起来）
    const cal = await P4().calendar(S, 'ch1', { hold: 1.6 });
    S.mark('ch1_calendar');
    await S.fadeOut(0.45);
    if (cal) cal.close();
  }

  // ================================================================ 节拍 2 放学路上、铁门摔上
  async function beatGate(S) {
    const p = S.player, an = AN('nijimura_yard');
    await S.setStage('yard_ch1', { x: 30, y: 158, facing: 1, music: 'daily', fade: false });
    S.state('gate', 1); S.state('figure', 0); S.state('pots_gone', 0); S.state('pm', 0);
    p.visible = true;
    const ko = place(S, 'koichi', 6, 162, 1);
    snapTo({ x: 160 });
    await S.fadeIn(0.6);
    S.location('nijimura', { y: NAME_TOP });
    S.walk(ko, 74, 162, { speed: 40 }).catch(G.cancelIgnore);
    await S.walk(p, 54, 157, { speed: 42 });
    await S.narrate('入学一个星期。我和仗助君已经是每天一起回家的朋友了。', { pos: 'top' });
    await S.until(() => !ko.script);
    S.face(ko, 1);
    await S.say('koichi', '仗助君，这栋房子好像一直没人住呢。');
    await S.say('josuke', '听说要拆了吧。……院子里的草都比你高了。');
    await S.say('koichi', '才没有那么夸张！', { expr: 'smile' });
    const gx = (an.gate || [110, 146])[0];
    await S.walk(ko, gx, 150, { speed: 40 });
    S.face(ko, 1);
    // 二楼窗帘后一个人影一闪
    S.state('figure', 1);
    focus({ x: 200 });
    S.sfx('creak', 0.5);
    await S.wait(0.8);
    S.state('figure', 0);
    // 铁门“哐”地被摔上，撞在康一脸上
    const ok = place(S, 'okuyasu', gx + 18, 138, -1);
    S.state('gate', 0);
    S.sfx('metal_crunch', 1); S.shake(4, 0.3);
    S.sfxText('哐！', { wx: gx, wy: 146, wz: 22 }, { dur: 0.8 });
    S.arc(ko, gx - 22, 158, 8, 0.35, { anim: 'hurt' }).catch(G.cancelIgnore);
    S.mark('ch1_gate');
    await S.wait(0.4);
    await S.say('koichi', '好痛！', { expr: 'shock' });
    await S.say('okuyasu', '看什么看？这里是我家。', { expr: 'rage', name: '？？？' });
    if (hasCard('namecards', 'okuyasu')) S.nameCard('okuyasu', { y: NAME_TOP });
    await S.walk(p, gx - 34, 160, { speed: 60 });
    S.face(p, 1);
    await S.say('josuke', '喂，门撞到人了，道个歉总可以吧。');
    await S.say('okuyasu', '你这发型……算了。我脑子不好使，懒得跟你吵。', { name: '亿泰' });
    void ok;
  }

  // ================================================================ 节拍 3 箭
  async function beatArrow(S) {
    const p = S.player, ko = S.actor('koichi'), ok = S.actor('okuyasu'), an = AN('nijimura_yard');
    const win = an.window || [225, 60];
    S.sfx('creak', 0.6);
    await S.wait(0.3);
    S.sfx('whoosh', 1);
    // 一道光从二楼窗口直射到康一胸口：只画箭和一道光
    const ar = T().prop(S, 'arrow', win[0], 150, { id: 'ch1_arrow', frame: 1, z: 150 - win[1] });
    if (ar) ar.facing = ko.x < win[0] ? -1 : 1;
    S.fx('light_beam', { x0: win[0], y0: win[1], x1: ko.x, y1: ko.y - 18, colour: '#fff4c0', w: 2 }, { life: 0.3 });
    if (ar) await S.animate(0.18, (k) => { ar.x = G.lerp(win[0], ko.x + 2, k); ar.y = G.lerp(150, ko.y + 0.5, k); ar.z = G.lerp(150 - win[1], 18, k); });
    S.flash(0.2, 0.9, '#ffffff');
    S.sfx('knife_hit', 1);
    S.impact('invert', 1 / 30);
    S.mark('ch1_arrow');
    await S.wait(0.4);
    S.pose(ko, 'down');
    S.sfx('thud', 0.7);
    if (ar) { ar.x = ko.x + 3; ar.y = ko.y + 1; ar.z = 4; ar.rot = -0.6; }
    await S.wait(0.6);
    await S.say('keicho', '哦？射中的是个小鬼……可惜，这小子大概撑不过去。', { name: '窗口里的声音' });
    S.music('tension', 0.4);
    await S.say('josuke', '康一！', { expr: 'rage' });
    S.walk(p, ko.x - 6, 160, { speed: 90 }).catch(G.cancelIgnore);
    // 亿泰推开铁门，站到路中间
    S.state('gate', 1);
    S.sfx('metal_scrape', 0.7);
    await S.walk(ok, ko.x + 60, 158, { speed: 70 });
    S.face(ok, -1);
    p.script = null;
    S.face(p, 1);
    await S.say('okuyasu', '哥说了，不许外人插手。', { name: '亿泰' });
    await S.say('okuyasu', '你也有替身吧？那正好。', { name: '亿泰', expr: 'smile' });
    if (ok.setStand && !ok.stand) ok.setStand('thehand');
    if (ok.stand) ok.stand.summon();
    S.sfx('stand_summon_purple', 0.7);
    if (hasCard('standcards', 'thehand')) S.standCard('thehand', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(0.6);
    await S.say('okuyasu', '我的右手抹过去的东西，会从这个世界上消失。', { name: '亿泰' });
    // 康一被拖到铁门口（不参战）
    if (ar) ar.remove = true;
    Object.assign(ko, { x: 112, y: 168 });
    S.music('battle', 0.3);
    focus(null);
    await S.vs({ key: 'thehand', hero: 'josuke', enemy: { cid: 'okuyasu', anim: 'pose' } });
    G.uifx.vsTag('thehand');
  }

  // ================================================================ 节拍 4 花盆、承太郎
  async function beatAfterHand(S) {
    const p = S.player, ok = S.actor('okuyasu');
    if (ok) {
      ok.team = 'npc'; ok.brain = null; ok.atk = null; ok.tele = null;
      if (ok.stand) ok.stand.recall({ instant: true });
      ok.play('dizzy');
      S.emote(ok, '@_@', 1.2);
      await S.animate(0.8, (k) => { ok.facing = Math.floor(k * 6) % 2 ? 1 : -1; });
      S.pose(ok, 'down');
      S.sfx('thud', 0.8);
    }
    S.mark('ch1_okuyasu_down');
    await S.wait(0.4);
    S.face(p, ok);
    await S.say('josuke', '……自己把花盆拉过来砸自己。这家伙真的脑子不好使。');
    // 黑底，承太郎的头像
    const portrait = G.loadRemasteredPortrait('jotaro4', 'closeup');
    if (portrait) await G.runPromise((res, rej) => { portrait.then(res, rej); });
    const h = T().show(S, { bg: '#05040a', parts: [{ kind: 'head', cid: 'jotaro4', x: 160, y: 88, scale: 3 }] });
    S.sfx('ding', 0.4);
    await S.say('jotaro4', '仗助，你记好。那支箭，叫弓与箭。', { name: '承太郎（之前在酒店说的话）' });
    await S.say('jotaro4', '五十年前，一个叫恩雅的老太婆用它造出了一群替身使者。');
    S.mark('ch1_jotaro_call');
    await S.say('jotaro4', 'DIO 的替身，也是从那支箭来的。……那东西必须毁掉。');
    h.close();
    // 回到前院：康一不见了
    const ko = S.actor('koichi');
    if (ko) { ko.visible = false; ko.x = -40; }
    S.music('tension', 0.6);
    S.face(p, -1);
    await S.say('josuke', '康一呢？！', { expr: 'shock' });
    await S.say(null, '铁门口只剩一道拖痕，一直通到门廊。');
  }

  // ================================================================ 节拍 5 前院自由走动 A：进屋
  function setupYardFree(S) {
    const st = G.world.stage, an = AN('nijimura_yard'), ok = S.actor('okuyasu');
    const door = an.door || [421, 146];
    if (ok) { ok.talk = async (S2) => { await S2.say(null, '亿泰仰面躺着……还在转圈。'); }; ok.label = '亿泰'; }
    st.hotspots.push(
      { id: 'plate', x: (an.gate || [110])[0] - 26, y: 150, r: 16, label: '门牌', use: async (S2) => { await S2.say(null, '门柱上的门牌写着「虹村」。'); } },
      { id: 'window', x: (an.window || [225])[0], y: 150, r: 18, label: '二楼的窗', tags: ['fix'], fx: (an.window || [225, 60])[0], fy: (an.window || [225, 60])[1],
        use: async (S2) => { await S2.say(null, '刚才射箭的窗口。窗帘又拉上了。'); },
        look: async (S2) => { await S2.say('josuke', '……那不是坏掉的东西。'); F().ch1Window = true; } },
      { id: 'grass', x: 520, y: 160, r: 30, label: '杂草', use: async (S2) => { await S2.say(null, '草比膝盖还高。……好久没人打理了。'); } },
      { id: 'trail', x: 300, y: 154, r: 20, label: '拖痕', use: async (S2) => { await S2.say(null, '拖痕一直通到门廊。'); } },
      { id: 'door', x: door[0], y: 150, r: 18, label: '正门', use: async () => { F().ch1Door = true; } },
    );
    T().goal(S, { x: door[0], y: 152, label: '正门', delay: 45, every: 15, done: () => !!F().ch1Door, text: '康一被拖进屋里了：走到正门按 E' });
  }

  // ================================================================ 节拍 6 走廊：形兆、亿泰、康一
  async function beatHall(S) {
    const p = S.player;
    T().memberTalk({});
    S.hint(null);
    await S.setStage('hall_ch1', { x: 180, y: 158, facing: 1, music: 'tension' });
    S.mark('ch1_enter');
    const kc = S.spawn('keicho', 450, 150, { id: 'keicho', facing: -1, name: '虹村形兆' });
    focus({ x: 330 });
    await S.walk(p, 300, 158, { speed: 50 });
    await S.say('keicho', '我叫虹村形兆。刚才那个冲动的家伙，是我弟弟。');
    S.nameCard('keicho', { y: NAME_TOP });
    await S.say('keicho', '那个小鬼被箭射中了。被选中的人会觉醒替身，没被选中的……就那样死掉。');
    await S.say('josuke', '把他还给我！', { expr: 'rage' });
    // 亿泰冲进来
    const ok = place(S, 'okuyasu', 130, 160, 1);
    await S.walk(ok, 250, 160, { speed: 96 });
    await S.say('okuyasu', '哥！我还没输！', { expr: 'rage', name: '亿泰' });
    // “哒哒哒”：亿泰身上冒出一排小火花，跪倒（看不见的东西在打他）
    for (let i = 0; i < 8; i++) G.defer(i * 0.07, () => { S.sfx('gunshot', 0.3); S.fx('hit_spark', { x: ok.x + (i % 3) * 3 - 3, y: ok.y - 10 - (i % 4) * 5, size: 6, accent: '#ffe080' }, { life: 0.2 }); });
    S.sfxText('哒哒哒', ok, { dur: 0.9 });
    ok.play('hurt');
    await S.wait(0.7);
    S.pose(ok, 'down');
    S.mark('ch1_okuyasu_shot');
    await S.say('keicho', '输了就是输了。没用的东西，用不着留着。');
    // 仗助挡到亿泰前面
    await S.walk(p, ok.x + 22, 160, { speed: 90 });
    S.face(p, 1);
    S.pose(p, 'guard');
    for (let i = 0; i < 5; i++) G.defer(i * 0.08, () => { S.sfx('guard', 0.4); S.fx('hit_spark', { x: p.x + 10, y: p.y - 16 - (i % 3) * 4, size: 5, accent: '#ffb0d8' }, { life: 0.2 }); });
    await S.wait(0.5);
    S.unpose(p);
    await S.say('josuke', '……你对亲弟弟也下得去手？', { expr: 'rage' });
    S.face(p, -1);
    await S.summon(p, { dur: 0.12, rise: 4 });
    S.standAct(p, 'reach', { dx: 16, z: 2, dur: 0.8 });
    P4().fixGlow(S, ok.x, ok.y - 10);
    await S.wait(0.6);
    S.recall(p);
    S.unpose(ok);
    S.face(ok, 1);
    await S.say('okuyasu', '你……为什么要救我？', { expr: 'shock', name: '亿泰' });
    await S.say('josuke', '我就是看不惯。');
    S.face(ok, -1);
    await S.say('okuyasu', '……谢了。', { name: '亿泰' });
    // 轰炸空间朝里屋一抹：康一“咻”地被拉到仗助脚边
    S.face(ok, 1);
    if (ok.setStand && !ok.stand) ok.setStand('thehand');
    if (ok.stand) { ok.stand.summon(); ok.stand.act('erase', { dx: 14, dur: 0.6 }); }
    S.sfx('void_eat', 0.9);
    const ko = place(S, 'koichi', (AN('nijimura_hall').side_door || [284])[0], 156, 1);
    S.pose(ko, 'down');
    G.combat.ghostBurst(ko, 3);
    await S.animate(0.18, (k) => { ko.x = G.lerp((AN('nijimura_hall').side_door || [284])[0], p.x + 18, k); });
    S.mark('ch1_koichi_pulled');
    if (ok.stand) ok.stand.recall();
    await S.wait(0.3);
    await S.say('josuke', '康一！……撑住，我这就修好你。', { expr: 'shock' });
    S.face(p, 1);
    await S.summon(p, { dur: 0.12, rise: 4 });
    S.standAct(p, 'reach', { dx: 16, z: 0, dur: 1.0 });
    P4().fixGlow(S, ko.x, ko.y - 6, { n: 9, r: 16 });
    await S.wait(0.9);
    S.recall(p);
    S.mark('ch1_koichi_healed');
    S.unpose(ko);
    S.face(ko, 1);
    await S.say('koichi', '……我、我怎么了？', { expr: 'shock' });
    // 康一第一次看见：满地的小兵
    const show = [];
    for (let i = 0; i < 8; i++) show.push(S.spawn('badco_soldier', 380 + (i % 4) * 14 + (i > 3 ? 7 : 0), 150 + (i > 3 ? 8 : 0), { id: 'show_' + i, facing: -1 }));
    focus({ x: 360 });
    S.sfx('footstep0', 0.5);
    await S.wait(0.6);
    await S.say('koichi', '这、这些是什么……军队？', { expr: 'shock' });
    await S.say('keicho', '看得见了？那你就是被选中的。');
    S.standCard('badcompany', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(0.8);
    await S.say('keicho', '我的坏公司：步兵六十人，坦克七辆，阿帕奇四架。');
    for (const a of show) a.remove = true;
    // 亿泰退到墙边（这一战他不参与）；形兆退进拱门
    S.walk(ok, 140, 146, { speed: 60 }).catch(G.cancelIgnore);
    await S.walk(kc, 640, 150, { speed: 60 });
    kc.remove = true;
    ok.visible = false;
    S.party(['josuke', 'koichi'], { leader: 'josuke' });
    S.leadable('koichi', false, { msg: KO_MSG });
    focus(null);
    S.music('battle', 0.3);
    await S.vs({ key: 'badcompany', hero: 'josuke', enemy: { cid: 'keicho', anim: 'point' } });
    G.uifx.vsTag('badcompany');
  }

  Object.assign(P, {
    G, T, P4, CH1, F, now, KO_MSG, ensureCast, place, focus, snapTo, AN, egg, beatCalendar, beatGate,
    beatArrow, beatAfterHand, setupYardFree, beatHall,
  });
})();
