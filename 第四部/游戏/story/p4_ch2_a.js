// 第2章　葡萄丘高中 / 锁与表面（开发脚本 第四部/docs/第2章_开发脚本.md；地图后缀 _ch2）。整章流程：
//   节拍 1 篇章卡 → 日历地图（「康一家」「葡萄丘高中」）→ 2 插入：电话里的声音 → 3 自行车和纸袋（锁）→ 4 拆穿骗局
//   → 5 康一家（回音孵化）→ 第 3 战「锁」→ 收尾（剪影、相信我）→ 玉美投降 → 6 第二天校门（照片）
//   → 7 学校自由走动（康一 U 听储物柜）→ 8 木偶 → 第 4 战段 A → 9 公用电话、亿泰离队、长发女生
//   → 10 商店街（康一 U 引开女学生）→ 老酒铺门口 → 第 4 战段 B → 道口（康一 U 假警报）→ 酒店门口段 C「抗拒」
//   → 11 飙车族、救护车、承太郎、电线上的小影子 → To Be Continued
//   克制（第三部 D10 + 设计文档 4.6）：纸袋里是黑墨水和布偶猫；玉美自伤嫁祸只给剪影 + 旁白（在 p4_ch2_fights.js 的收尾里）；
//   康一妈妈只挂锁、哭；仗助拿笔刺自己只给黑屏和声音；表面的手是木头；美工刀只是喜剧化的小刀片，比划不出血；
//   间田住院只用一句旁白带过。战斗和战斗里的演出在 story/p4_ch2_fights.js（G.P4CH2）。
// p4_ch2.js 按顺序拆成 3 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch2 || (window.JOJO_PARTS.p4_ch2 = { links: [] });

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const R = () => G.P4CH2;
  const F = () => G.flags;
  const now = () => (G.clk ? G.clk.world : 0);
  const NAME_TOP = 100;          // 名牌、替身卡、地点卡的 UI y：对白框在上面，卡片放在它正下方（同序章）
  const pool = (cid) => G.party._actor(cid);
  // 队伍池里的那个人摆到地图上当 NPC（以后入队还是同一个 Actor：不会出现两个康一）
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
  // 跟着某人走的道具（钱包、照片、笔、美工刀片）：换图 / 道具删掉 / o.until() 为真就停
  function stick(prop, a, dx, dz, o = {}) {
    if (!prop) return;
    T().tick(() => {
      if (!prop || prop.remove || !a || a.remove || (o.until && o.until())) return true;
      prop.x = a.x + dx * (a.facing || 1); prop.y = a.y + 0.5; prop.z = (a.z || 0) + dz;
      prop.visible = a.visible !== false;
      return false;
    });
  }
  const free = (S) => { G.world.free = true; void S; };
  // 自由走动里按过 U 的替身还浮在身边：过场开始前都收回去
  const recallAll = () => { for (const m of G.party.members) if (m.stand) m.stand.recall(); };

  // ================================================================ 地图（背景元数据里有 w、walk、anchors；这里只写墙和开关层）
  const { base, walls } = G.p4Stage;
  const ST = G.STAGES;
  // 节拍 1：日历地图（只是让世界有个地方站）
  ST.map_ch2 = base('map_ch2', 'morioh_map', 320, { yMin: 160, yMax: 170, music: null, obstacles: [] });
  // 节拍 2：酒店外景，傍晚（pm 罩色）。只闻其声
  ST.hotelphone_ch2 = base('hotelphone_ch2', 'morioh_grand_hotel', 480, { music: 'tension', state: { pm: 1.4 } });
  // 节拍 3–4：上学路，早上
  ST.road_ch2 = base('road_ch2', 'morioh_road', 960, { state: { pm: 0 } });
  // 节拍 5、第 3 战：康一家客厅（可走 x 52–312；state.door 1 = 左边的门开着）
  ST.home_ch2 = base('home_ch2', 'hirose_living', 320, { music: 'tension', state: { door: 0 }, obstacles: walls(52, 312, 320) });
  // 节拍 6：第二天的校门
  ST.gate_ch2 = base('gate_ch2', 'budou_gate', 640);
  // 节拍 7–9、第 4 战段 A：学校走廊（state.locker 1 = 间田的柜子开着）
  ST.school_ch2 = base('school_ch2', 'budogaoka_hall', 640, { state: { locker: 0 } });
  // 第 4 战段 B：商店街，傍晚（pm 罩色慢慢变浓）
  ST.arcade_ch2 = base('arcade_ch2', 'morioh_shopping_street', 960, { music: 'tension', state: { pm: 1 } });
  // 段 B 结尾、节拍 11 的电线：铁路道口（gate 栏杆 / alarm 红灯这一章都不开：「当当当当」只有声音）
  ST.crossing_ch2 = base('crossing_ch2', 'rail_crossing', 320, { music: 'tension', state: { gate: 0, alarm: 0, pm: 1 } });
  // 段 C、节拍 11：杜王大酒店门口 + 街角咖啡馆
  ST.hotel_ch2 = base('hotel_ch2', 'morioh_grand_hotel', 480, { music: 'tension', state: { pm: 1.2 } });

  // 对话框上的短名
  Object.assign(G.NAMES, {
    okuyasu: '亿泰', thehand: '轰炸空间', echoes1: '回音', tamami: '玉美', thelock: '锁', hazamada: '间田', surface: '表面',
    surface_doll: '表面', hirose_mom: '康一妈妈', ayana: '绫那', biker_a: '飙车族A', biker_b: '飙车族B', classmate: '同学',
  });

  // 日历地图：这一章的两枚图钉（序章的两枚自动变灰）。康一家在住宅区南边那条路下面的房子上（morioh_map 320×180 的坐标）
  P4().CAL.ch2 = { pins: [{ at: 'hirose_home', label: '康一家' }, { at: 'school', label: '葡萄丘高中' }], stamp: 'stamp' };
  if (G.D && G.D.bg && G.D.bg.morioh_map) {
    const an = (G.D.bg.morioh_map.anchors = G.D.bg.morioh_map.anchors || {});
    if (!an.hirose_home) an.hirose_home = [150, 150];
  }

  // ================================================================ 节拍 1 篇章卡 → 日历地图
  async function beatCalendar(S) {
    S.player.visible = false;
    await S.setStage('map_ch2', { x: 160, y: 165, music: null });
    const cal = await P4().calendar(S, 'ch2', { hold: 1.8 });
    S.mark('ch2_calendar');
    await S.fadeOut(0.45);
    if (cal) cal.close();
  }

  // ================================================================ 节拍 2 插入：电话（酒店外景，傍晚）。只闻其声，不出现说话的人
  const PHONE_WIN = [110, 32];   // 酒店高处一扇窗（远景层 k 0.5，镜头停在 0 才对得上）
  async function beatPhone(S) {
    const p = S.player;
    await S.setStage('hotelphone_ch2', { x: 160, y: 160, music: 'tension', fade: false });
    p.visible = false;
    snapTo({ x: 160 });
    await S.fadeIn(0.6);
    await S.zoom(2.2, PHONE_WIN[0], PHONE_WIN[1] + 14, 1.2);
    S.fx('glint', { x: PHONE_WIN[0], y: PHONE_WIN[1], size: 6 }, { life: 0.5 });
    // 电话铃（两下），接起来是一阵电流杂音
    S.sfx('ding', 0.6, 1.5); G.defer(0.18, () => S.sfx('ding', 0.6, 1.5));
    await S.wait(0.9);
    S.sfx('ding', 0.6, 1.5); G.defer(0.18, () => S.sfx('ding', 0.6, 1.5));
    await S.wait(0.9);
    S.sfx('card_flip', 0.5);
    for (let i = 0; i < 4; i++) G.defer(i * 0.09, () => S.sfx('blip', 0.35, 0.55 + i * 0.1));
    S.mark('ch2_phone');
    await S.say('phone_voice', '空条承太郎……离开杜王町。', { name: '电话里的声音' });
    await S.say('phone_voice', '这里没有你要找的东西。再不走，下一个就是你。', { name: '电话里的声音' });
    await S.say('jotaro4', '……你是谁？', { name: '承太郎' });
    // 杂音变大，啪的一声断线，窗里的灯闪了一下
    for (let i = 0; i < 7; i++) G.defer(i * 0.07, () => S.sfx('blip', 0.5, 0.5 + Math.random() * 0.6));
    S.shake(1, 0.4);
    await S.wait(0.55);
    S.sfx('clang', 0.6, 1.6);
    S.flash(0.12, 0.45, '#ffe9a8');
    S.fx('glint', { x: PHONE_WIN[0], y: PHONE_WIN[1], size: 10 }, { life: 0.4 });
    await S.wait(0.6);
    await S.say('jotaro4', '电线里……有什么东西。', { name: '承太郎' });
    await S.fadeOut(0.6);
    await S.zoom(1, null, null, 0);
    focus(null);
  }

  // ================================================================ 节拍 3 上学路（早上）：自行车和纸袋
  const BAG = [312, 161];
  async function beatBike(S) {
    const p = S.player;
    await S.setStage('road_ch2', { x: 940, y: 158, facing: -1, music: 'daily', fade: false });
    S.state('pm', 0);
    p.visible = false;              // 仗助节拍 4 才和亿泰一起走进来
    const bag = T().prop(S, 'paper_bag', BAG[0], BAG[1], { id: 'bag', frame: 0 });
    const bike = S.spawn('koichi_bike', 70, 160, { id: 'koichi_bike', facing: 1, name: '康一' });
    snapTo({ x: 200 });
    await S.fadeIn(0.6);
    S.location('morioh', { y: NAME_TOP });
    focus(bike);
    S.walk(bike, 228, 160, { speed: 38, anim: 'ride' }).catch(G.cancelIgnore);
    await S.narrate('上高中以后，我终于买了新自行车。', { pos: 'top' });
    S.sfx('ding', 0.5, 1.8);
    await S.narrate('……那天早上，我心情好极了。', { pos: 'top' });
    await S.until(() => !bike.script);
    // 压过路中间的纸袋：「喵——！」，纸袋底下渗出一摊黑色的液体
    await S.walk(bike, BAG[0] + 4, 160, { speed: 46, anim: 'ride' });
    if (bag) T().setFrame(bag, 1);
    S.sfx('thud', 0.7); S.sfx('sting_shock', 0.7);
    S.sfxText('喵——！', { wx: BAG[0], wy: BAG[1], wz: 18 }, { dur: 1.0 });
    S.shake(2, 0.2);
    const ink = T().prop(S, 'ink', BAG[0] + 2, BAG[1] + 0.2, { id: 'ink', frame: 0 });
    S.mark('ch2_bike');
    for (let i = 1; i < 3; i++) { await S.wait(0.25); if (ink) T().setFrame(ink, i); }
    // 康一跳下车，自行车倒在一边
    bike.remove = true;
    const parked = T().prop(S, 'bike_koichi', BAG[0] + 22, 162, { id: 'bike_parked', frame: 1 });
    void parked;
    const ko = place(S, 'koichi', BAG[0] - 12, 162, 1);
    focus({ x: 360 });
    S.sfx('crash', 0.4);
    await S.say('koichi', '诶？！纸袋里……有猫？！', { expr: 'shock' });
    // 玉美从公交站牌后面跳出来
    const tm = S.spawn('tamami', 430, 148, { id: 'tamami', facing: -1, name: '小林玉美' });
    S.sfx('whoosh', 0.7);
    await S.arc(tm, BAG[0] + 34, 159, 14, 0.4, { anim: 'run' });
    tm.play('idle');
    S.face(tm, ko);
    await S.say('tamami', '啊啊啊！我的小咪！你这家伙，把我家的猫压死了！', { expr: 'rage' });
    await S.say('tamami', '这可是名种猫。赔钱，五十万日元，一分都不能少！', { expr: 'rage' });
    await S.say('koichi', '五、五十万？！对不起，我真的没看见……', { expr: 'shock' });
    // 咔嚓：康一胸口挂上一把锁
    R().hangLock(S, ko, 'lock_s');
    S.mark('ch2_lock_koichi');
    S.pose(ko, 'bow');
    await S.wait(0.5);
    S.nameCard('tamami', { y: NAME_TOP });
    S.standCard('thelock', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(1.0);
    await S.narrate('好重……胸口像压了一块石头。我真的……做了很过分的事。', { pos: 'top' });
    await S.say('tamami', '明天放学前把钱准备好。你家住哪我可是知道的哦～', { expr: 'smile' });
  }

  // ================================================================ 节拍 4 拆穿骗局：亿泰被挂锁、布偶猫、疯狂钻石修好“断了”的胳膊
  async function beatScam(S) {
    const p = S.player, ko = S.actor('koichi'), tm = S.actor('tamami');
    // 仗助和亿泰从右边走过来
    Object.assign(p, { x: 600, y: 156, facing: -1, visible: true });
    const ok = place(S, 'okuyasu', 626, 162, -1);
    S.walk(ok, BAG[0] + 96, 162, { speed: 54 }).catch(G.cancelIgnore);
    await S.walk(p, BAG[0] + 74, 156, { speed: 54 });
    await S.until(() => !ok.script);
    S.face(ko, 1);
    await S.say('josuke', '早啊康一。……你脸色怎么这么差？');
    await S.say('okuyasu', '那个大叔是谁？看着就不像好人。');
    await S.say('koichi', '仗助君，我压死了他的猫……', { expr: 'shock' });
    await S.say('okuyasu', '什么猫，我看他是在讹人！', { expr: 'rage' });
    // 亿泰一把揪住玉美的领子 → 玉美顺势倒在地上抱着胳膊
    await S.walk(ok, tm.x + 16, tm.y + 1, { speed: 70 });
    S.face(ok, tm);
    ok.play('point');
    S.sfx('whoosh', 0.6);
    await S.wait(0.25);
    S.face(tm, ok);
    await S.arc(tm, tm.x - 10, tm.y + 2, 6, 0.3, { anim: 'hurt' });
    S.pose(tm, 'fall');
    S.sfx('thud', 0.7);
    ok.play('idle');
    await S.say('tamami', '哎哟！打人了！高中生打人了！我的胳膊断了！', { expr: 'shock' });
    S.pose(ok, 'shock');
    await S.say('okuyasu', '诶？我、我就碰了一下……', { expr: 'shock' });
    R().hangLock(S, ok, 'lock_s');
    await S.wait(0.6);
    S.unpose(ok);
    await S.say('okuyasu', '……完了，我是不是下手太重了。', { expr: 'shock' });
    // 仗助蹲下翻开纸袋：拎出一只湿漉漉的布偶猫
    await S.walk(p, BAG[0] + 10, BAG[1] + 1, { speed: 50 });
    S.face(p, -1);
    S.pose(p, 'sit');
    S.sfx('pop', 0.6);
    const cat = T().prop(S, 'toy_cat', BAG[0], BAG[1] + 0.3, { id: 'toy_cat', z: 2 });
    if (cat) await S.arc(cat, p.x - 6, p.y + 0.5, 16, 0.4, { z1: 16 });
    await S.say('josuke', '……喂。这只猫是布做的。');
    S.unpose(p);
    if (cat) stick(cat, p, -6, 16);
    S.mark('ch2_scam_broken');
    await S.say('josuke', '黑水是墨水。还有大叔，你的胳膊——');
    S.face(p, tm);
    await S.summon(p, { dur: 0.12, rise: 4 });
    S.standAct(p, 'reach', { dx: 18, z: 4, dur: 0.8 });
    P4().fixGlow(S, tm.x, tm.y - 8);
    await S.wait(0.6);
    S.recall(p);
    await S.say('josuke', '修好了。根本没断吧？', { expr: 'smile' });
    // 两把锁「咔」地松开、消失
    S.sfx('clang', 0.5, 1.4);
    await Promise.all([R().breakLock(S, ko), R().breakLock(S, ok)]);
    S.unpose(ko);
    S.unpose(tm);
    await S.say('tamami', '锁、锁怎么没了……', { expr: 'shock' });
    // 抓起掉在地上的康一的钱包就跑
    const wl = T().prop(S, 'wallet', BAG[0] - 20, 165, { id: 'wallet' });
    await S.walk(tm, BAG[0] - 18, 164, { speed: 90, anim: 'run' });
    S.sfx('pop', 0.6);
    if (wl) stick(wl, tm, 6, 14);
    await S.say('tamami', '这个就当精神损失费！', { expr: 'smile' });
    S.walk(tm, -60, 168, { speed: 130, anim: 'run' }).then(() => { tm.remove = true; if (wl) wl.remove = true; }, G.cancelIgnore);
    await S.wait(0.4);
    S.face(ko, -1);
    await S.say('koichi', '啊！我的钱包！里面有七千日元！', { expr: 'shock' });
    await S.say('josuke', '……追不上了。下次再见到他，让他连本带利吐出来。', { expr: 'rage' });
    await S.narrate('那时我以为事情就这样过去了。', { pos: 'top' });
    await S.fadeOut(0.6);
    if (cat) cat.remove = true;
    focus(null);
  }

  // ================================================================ 节拍 5 康一家（下午 4 点 07 分）：两把锁、回音孵化
  const HOME = { sofa: 164 };
  async function beatHome(S) {
    // 这一段只有康一（仗助、亿泰不在）
    S.party(['koichi'], { leader: 'koichi' });
    await S.setStage('home_ch2', { x: 30, y: 154, facing: 1, music: 'tension', fade: false });
    S.state('door', 1);
    const ko = S.player;
    ko.visible = true;
    const mom = S.spawn('hirose_mom', HOME.sofa, 150, { id: 'hirose_mom', facing: -1 });
    const tm = S.spawn('tamami', HOME.sofa + 20, 148, { id: 'tamami', facing: -1, name: '小林玉美' });
    snapTo({ x: 160 });
    await S.fadeIn(0.6);
    S.location('hirose', { y: NAME_TOP });
    tm.play('bow');
    await S.walk(ko, 74, 156, { speed: 50 });
    S.state('door', 0); S.sfx('door', 0.6);
    S.mark('ch2_home');
    await S.narrate('下午 4 点 07 分。', { pos: 'top' });
    await S.say('koichi', '我回来了——');
    await S.say('tamami', '啊，康一君回来啦。', { expr: 'smile' });
    tm.play('idle');
    await S.say('koichi', '你、你怎么会在我家？！', { expr: 'shock' });
    await S.say('tamami', '今天早上捡到你的钱包，特地送过来嘛。', { expr: 'smile' });
    await S.say('tamami', '不过啊，钱包好像被掉包了。我原来那个钱包里，可是装着五十万日元呢。', { expr: 'smile' });
    S.face(mom, ko);
    await S.say('hirose_mom', '康一，这是真的吗？你拿了人家的钱？', { expr: 'shock' });
    // 绫那从门口探出头
    S.state('door', 1); S.sfx('door', 0.5);
    const aya = S.spawn('ayana', 22, 160, { id: 'ayana', facing: 1 });
    await S.walk(aya, 46, 160, { speed: 50 });
    await S.say('ayana', '康一偷东西了？！', { expr: 'shock' });
    // 咔嚓、咔嚓：妈妈和姐姐胸口都挂上锁，比康一早上那把还大
    R().hangLock(S, mom, 'lock_m', { dz: 2 });
    await S.wait(0.35);
    R().hangLock(S, aya, 'lock_m');
    mom.play('cry'); aya.play('cry');
    await S.wait(0.6);
    ko.play('cmd');
    await S.say('koichi', '别……别把她们扯进来！', { expr: 'rage' });
    // 康一把妈妈和姐姐推出门外，关上门
    await S.walk(mom, 58, 152, { speed: 60 });
    S.face(ko, -1);
    S.walk(aya, 8, 162, { speed: 60 }).catch(G.cancelIgnore);
    await S.walk(mom, 10, 152, { speed: 60 });
    mom.remove = true; aya.remove = true;
    S.state('door', 0); S.sfx('door', 0.9);
    S.shake(1, 0.15);
    await S.walk(ko, 112, 160, { speed: 50 });
    S.face(ko, 1); S.face(tm, ko);
    await S.say('tamami', '哎呀，这下你家的人都要被罪恶感压垮了哦。', { expr: 'smile' });
    await S.narrate('我从来没有这么生气过。', { pos: 'top' });
    // 书包里那颗蛋发出声音，裂开一道缝 → 绿色的小东西钻出来，尾巴上挂着一个「咚！」字
    S.music(null);
    S.sfx('heartbeat', 0.8);
    const egg = T().prop(S, 'echoes_egg', ko.x - 6, ko.y + 0.5, { id: 'egg', frame: 0, z: 14 });
    if (egg) await S.arc(egg, ko.x + 18, ko.y + 0.5, 10, 0.4, { z1: 0 });
    for (let i = 1; i <= 3; i++) {
      await S.wait(0.4);
      if (egg) T().setFrame(egg, i);
      S.sfx('glass_break', 0.35, 1.6 + i * 0.1); S.shake(1, 0.12);
    }
    await S.summon(ko, { dur: 0.1, rise: 2 });
    S.standAct(ko, 'hatch', { dx: 18, z: 0, dur: 1.1 });
    if (egg) egg.remove = true;
    S.flash(0.15, 0.5, '#d8ffb0');
    S.sfx('sparkle', 0.9);
    await S.wait(0.8);
    S.standAct(ko, 'shoot', { dx: 14, z: 12, dur: 0.6 });
    S.sfx('whoosh', 0.6, 1.4);
    await S.wait(0.2);
    S.sfx('punch', 0.8);
    S.sfxText('咚！', tm, { dur: 1.0 });
    tm.play('cover_ears');
    S.shake(2, 0.2);
    S.mark('ch2_hatch');
    S.nameCard('koichi', { y: NAME_TOP });
    S.standCard('echoes1', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(1.2);
    tm.play('idle');
    await S.say('tamami', '替、替身？！你这个小不点也有？！', { expr: 'shock' });
    S.music('battle', 0.3);
    await S.vs({ key: 'thelock', hero: 'koichi', enemy: { cid: 'tamami', anim: 'idle' } });
    G.uifx.vsTag('thelock');
  }

  // ================================================================ 第 3 战收尾以后：玉美投降
  async function beatMinion(S) {
    const ko = S.player, tm = S.actor('tamami'), mom = S.actor('hirose_mom'), aya = S.actor('ayana');
    S.music('victory', 0.6);
    if (tm) { S.face(tm, ko); S.pose(tm, 'kneel'); }
    await S.say('tamami', '我认输！我小林玉美以后就是康一大哥的小弟！', { expr: 'shock' });
    await S.say('koichi', '谁要你当小弟啊！', { expr: 'shock' });
    S.mark('ch2_minion');
    if (mom) { S.face(mom, ko); mom.play('idle'); }
    if (aya) aya.play('cheer');
    await S.say('hirose_mom', '康一……刚才是妈妈不好。', { expr: 'smile' });
    await S.fadeOut(0.7);
  }

  Object.assign(P, {
    G, T, P4, R, F, now, NAME_TOP, focus, snapTo, stick, free, recallAll, beatCalendar, beatPhone,
    beatBike, beatScam, beatHome, beatMinion,
  });
})();
