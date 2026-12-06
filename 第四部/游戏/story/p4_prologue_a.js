// 序章　杜王町 / 仗助登场（开发脚本 第四部/docs/序章_开发脚本.md；地图后缀 _pro）。整章流程：
//   节拍 1 篇章卡 → 日历地图（两枚图钉 + 红章）→ 2 上学路（康一旁白、白衣男人问路）→ 3 公交站（学长、发型记录 1、疯狂钻石）
//   → 4 上学路自由走动（U 修复教学）→ 5 校门（承太郎、遗产、发型记录 2、误会 VS）→ 6 序1 承太郎的试探（六步教学）
//   → 7 时停躲开、念写照片 → 8 下午（朋子过肩摔、良平）→ 9 超市（清单、劫匪、发型记录 3、水槽里的脸）
//   → 10 傍晚送奶工 → 11 那天夜里（剪影、警帽）→ 12 三天后的雨（自由走动、承太郎看水洼）→ 客厅水汽
//   → 13 序2 段 1 水中项链 / 段 2 雨中追本体 → 14 招供、弓与箭、小学生、安杰罗岩 → 15 雨停、To Be Continued
//   克制（第三部 D10）：不见血、不画伤口；良平的死只用剪影 + 落下的警帽 + 留白；安杰罗岩只是一块隐约有张脸的岩石；劫匪的刀是喜剧刀柄。
//   三场战斗在 story/p4_pro_fights.js（G.P4PRO）。
// p4_prologue.js 按顺序拆成 3 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_prologue || (window.JOJO_PARTS.p4_prologue = { links: [] });

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const PRO = () => G.P4PRO;
  const F = () => G.flags;
  const now = () => (G.clk ? G.clk.world : 0);
  const f = (n) => n / 60;
  const NAME_TOP = 100;          // 名牌、替身卡、地点卡的 UI y：对白框在上面（y 12–92），卡片放在它正下方，不互相压
  const KO_MSG = '康一：「诶？我？我不行啦……」';
  // 队伍池里的那个人（以后入队还是同一个 Actor：不会出现两个康一）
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
  // 镜头直接对准（换图后黑幕还没掀开时用：不让观众看到镜头横扫）
  const snapTo = (o) => { G.world.focus = o; G.world.snapCamera(); };
  // 跟着某人走的道具（警车、牛奶瓶、伞、刀柄）：换图 / 道具删掉就停
  function stick(prop, a, dx, dz, o = {}) {
    T().tick(() => {
      if (!prop || prop.remove || !a || a.remove) return true;
      prop.x = a.x + (o.flip === false ? dx : dx * (a.facing || 1)); prop.y = a.y + (o.dy || 0.5); prop.z = (a.z || 0) + dz;
      if (o.face) prop.facing = a.facing;
      return false;
    });
  }

  // ================================================================ 节拍 1 篇章卡 → 日历地图
  async function beatCalendar(S) {
    S.player.visible = false;
    await S.setStage('map_pro', { x: 160, y: 165, music: null });
    const cal = await P4().calendar(S, 'prologue', { hold: 1.8 });
    S.mark('pro_calendar');
    await S.fadeOut(0.45);
    if (cal) cal.close();
  }

  // ================================================================ 节拍 2 上学路（早上，樱花）：康一的旁白、白衣男人
  const ROAD = { thugA: [412, 158], thugB: [424, 149], crouch: [396, 147], josukeIn: [548, 157] };
  async function beatRoadMorning(S) {
    const p = S.player;
    await S.setStage('road_pro', { x: ROAD.josukeIn[0], y: ROAD.josukeIn[1], facing: -1, music: 'daily', fade: false });
    p.visible = false;           // 仗助先藏在公交站那边，节拍 3 才走出来
    const ko = place(S, 'koichi', 64, 160, 1);
    S.spawn('thug_a', ROAD.thugA[0], ROAD.thugA[1], { id: 'thug_a', facing: -1, name: '学长A' });
    S.spawn('thug_b', ROAD.thugB[0], ROAD.thugB[1], { id: 'thug_b', facing: -1, name: '学长B' });
    snapTo(ko);
    await S.fadeIn(0.6);
    S.location('morioh', { y: NAME_TOP });
    S.walk(ko, 186, 160, { speed: 30 }).catch(G.cancelIgnore);
    await S.narrate('1999 年 4 月。我叫广濑康一，今天是我上高中的第一天。', { pos: 'top' });
    await S.narrate('我住的小镇叫杜王町。平平凡凡，什么事也不会发生——那时我是这么想的。', { pos: 'top' });
    await S.until(() => !ko.script);
    // 白衣男人从右边走进画面
    const jt = S.spawn('jotaro4', 372, 156, { id: 'jotaro4_road', facing: -1, name: '空条承太郎' });
    await S.walk(jt, 226, 157, { speed: 42 });
    S.face(ko, 1);
    S.mark('pro_road_jotaro');
    await S.say('jotaro4', '……你是葡萄丘高中的学生？', { actor: jt });
    await S.say('koichi', '是、是的！我是今天刚入学的新生……', { expr: 'shock' });
    await S.narrate('白色的大衣，白色的帽子。……好高。', { pos: 'top' });
    await S.say('jotaro4', '我在找一个叫东方仗助的人。', { actor: jt });
    await S.say('koichi', '对不起，我谁都还不认识……');
    await S.say('jotaro4', '……是吗。打扰了。', { actor: jt });
    // 从康一身后那条道走出画面
    await S.walk(jt, 200, 148, { speed: 44 });
    S.face(ko, -1);
    await S.walk(jt, -30, 148, { speed: 44 });
    jt.remove = true;
    await S.narrate('那个人走过去的时候，带着一点海水的味道。', { pos: 'top' });
  }

  // ================================================================ 节拍 3 公交站：学长、发型记录 1、疯狂钻石
  async function punchThug(S, p, ta) {
    S.face(p, ta);
    await S.summon(p, { dur: 0.1, rise: 4 });
    S.standAct(p, 'punch', { dx: 20, z: 4, dur: 0.5 });
    S.sfx('whoosh', 0.7);
    await S.wait(0.08);
    S.sfx('punch_heavy', 1);
    S.sfxText('DORA!', ta, { dur: 0.9 });
    S.impact('invert', f(2));
    S.shake(4, 0.3);
    S.fx('hit_spark', { x: ta.x + 4, y: ta.y - 22, size: 16, accent: '#ffb0d8' });
    await S.arc(ta, ta.x - 38, ta.y, 14, 0.42, { anim: 'hurt' });
    S.pose(ta, 'down');
    S.sfx('thud', 0.8);
    S.fx('smoke', { x: ta.x, y: ta.y, n: 6, rise: 8, life: 0.6 }, { life: 0.8 });
    await S.wait(0.35);
    S.recall(p);
  }
  async function beatBusStop(S) {
    const p = S.player, ko = S.actor('koichi'), ta = S.actor('thug_a'), tb = S.actor('thug_b');
    S.face(ko, 1);
    await S.walk(ko, 372, 160, { speed: 40 });
    focus({ x: 430 });
    await S.say('thug_a', '喂，小个子。书包拿来，学长帮你检查检查。', { expr: 'rage' });
    await S.say('koichi', '诶？为、为什么……', { expr: 'shock' });
    // 仗助从公交站那边走过来
    p.x = 560; p.y = 158; p.facing = -1;
    await S.walk(p, 470, 159, { speed: 50 });
    S.mark('pro_josuke_enter');
    await S.say('josuke', '学长，大清早的，别为难人家。');
    S.face(ta, 1); S.face(tb, 1);
    await S.say('thug_b', '哈？又一个乱改校服的新生。', { expr: 'rage' });
    await S.walk(ta, 446, 159, { speed: 50 });
    await S.say('thug_a', '顶着这么个过时的鸡冠头，还以为自己很帅？', { expr: 'smile' });
    await P4().hair.show(S, 1);
    S.mark('pro_hair1');
    await S.say('josuke', '……你刚才说，我的头发怎么样？', { expr: 'rage' });
    await punchThug(S, p, ta);
    S.nameCard('josuke', { y: NAME_TOP });
    S.standCard('crazyd', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(0.8);
    await S.say('josuke', '啊……打过头了。');
    // 疯狂钻石一抹：鼻子回到原处——可整张脸比原来更歪了一点
    await S.walk(p, ta.x + 30, ta.y, { speed: 50 });
    S.face(p, -1);
    await S.summon(p, { dur: 0.12, rise: 4 });
    S.standAct(p, 'reach', { dx: 18, z: 2, dur: 0.8 });
    P4().fixGlow(S, ta.x, ta.y - 8);
    await S.wait(0.7);
    S.recall(p);
    S.unpose(ta);
    S.face(ta, 1);
    S.mark('pro_nose_fixed');
    await S.say('thug_a', '鼻子好了？……可怎么觉得哪里不对劲？', { expr: 'shock' });
    await S.say('thug_b', '走、走了走了！', { expr: 'shock' });
    S.walk(tb, 720, 149, { speed: 96 }).then(() => { tb.remove = true; }, G.cancelIgnore);
    await S.walk(ta, ROAD.crouch[0], ROAD.crouch[1], { speed: 70 });
    S.pose(ta, 'guard');                // 蹲在路边
    S.face(ta, 1);
    await S.say('koichi', '（学长的鼻子……刚才是自己变回去的？）', { expr: 'shock' });
    await S.walk(p, 400, 160, { speed: 50 });
    S.face(p, -1); S.face(ko, 1);
    await S.say('josuke', '没事吧？我叫东方仗助，也是一年级。', { expr: 'smile' });
    S.nameCard('koichi', { y: NAME_TOP });
    await S.say('koichi', '我、我叫广濑康一。谢谢你！', { expr: 'smile' });
    await S.say('josuke', '走吧，第一天就迟到可不行。', { expr: 'smile' });
    // 康一入队，但他是普通人：灰着，Q 换不过去
    S.party(['josuke', 'koichi'], { leader: 'josuke' });
    S.leadable('koichi', false, { msg: KO_MSG });
    focus(null);
  }

  // ================================================================ 节拍 4 上学路自由走动：疯狂钻石的修复（U）
  async function usePot(S) {
    if (F().potFixed) { await S.say(null, '窗台上的花盆，花开得正好。'); return; }
    await S.say(null, '窗台下摔碎了一个花盆。……要是能修好就好了。');
    if (!F().potHinted) { F().potHinted = true; S.hint('按 U：让疯狂钻石修好它', 5); }
  }
  async function fixPot(S) {
    if (F().potFixed) { await S.say('josuke', '……已经修好了。'); return; }
    F().potFixed = true;
    const pot = S.actor('pot');
    T().setFrame(pot, 0);
    S.sfx('whoosh', 0.6);
    // 碎片飞回窗台（窗台比路面高 44 px）
    if (pot) await S.animate(0.45, (k) => { pot.z = Math.round(33 * (1 - (1 - k) * (1 - k))); });   // 窗台按新比例在 y ≈ 117
    P4().fixGlow(S, 332, 112);
    S.mark('pro_pot');
    G.p4Ach.unlock('flowerpot');
    await S.say('granny', '哎呀，谢谢你啊。', { name: '窗里的老奶奶' });
    await S.say('josuke', 'Great～', { expr: 'smile' });
  }
  async function fixThugAgain(S) {
    const ta = S.actor('thug_a');
    if (F().thugFix) { await S.say('josuke', '……还是别再修了。'); return; }
    F().thugFix = true;
    await S.say('josuke', '再修一次……');
    if (ta) P4().fixGlow(S, ta.x, ta.y - 18, { n: 5 });
    await S.wait(0.5);
    await S.say('thug_a', '……', { expr: 'shock' });
    await S.say('josuke', '……修好了，大概。');
  }
  async function talkThug(S, me) {
    await T().say(S, me, F().thugFix ? '……别、别再碰我的脸了！' : '别、别过来！', { expr: 'shock' });
  }
  async function useVending(S) {
    if (!F().coin) {
      F().coin = true;
      S.sfx('coin', 0.8);
      G.p4Ach.unlock('vending');
      await S.say(null, '找零口里……有 10 日元！');
      await S.say('josuke', '今天运气不错。', { expr: 'smile' });
      return;
    }
    await S.say(null, '自动售货机。找零口已经空了。');
  }
  async function talkFans(S, me) {
    if (F().fans) { await T().say(S, me, me.id === 'fan_a' ? '仗助君，放学见～' : '今天也要加油哦！'); return; }
    F().fans = true;
    const a = S.actor('fan_a'), b = S.actor('fan_b');
    if (a) a.play('cheer');
    if (b) b.play('cheer');
    await T().say(S, 'fan_a', '仗助君～早上好！');
    await T().say(S, 'fan_b', '今天的发型也好帅！');
    await S.say('josuke', '……这句我爱听。', { expr: 'smile' });
    if (a) a.play('idle');
    if (b) b.play('idle');
  }
  function setupRoadFree(S) {
    const st = G.world.stage, ta = S.actor('thug_a');
    T().prop(S, 'pot', 332, 150, { id: 'pot', frame: 1 });
    S.spawn('fan_a', 594, 151, { id: 'fan_a', facing: -1, label: '女生', talk: talkFans });
    S.spawn('fan_b', 614, 157, { id: 'fan_b', facing: -1, label: '女生', talk: talkFans });
    if (ta) { ta.talk = talkThug; ta.label = '学长A'; }
    const tx = ta ? ta.x : ROAD.crouch[0], ty = ta ? ta.y : ROAD.crouch[1];
    st.hotspots.push(
      { id: 'pot', x: 332, y: 152, r: 20, ry: 16, label: '花盆', tags: ['fix'], fx: 332, fy: 144, use: usePot, look: fixPot },
      { id: 'thug', x: tx, y: ty, r: 20, ry: 16, label: '学长A', tags: ['fix'], fx: tx, fy: ty - 20, look: fixThugAgain },
      { id: 'vending', x: 531, y: 150, r: 18, label: '自动售货机', use: useVending },
      { id: 'busstop', x: 452, y: 150, r: 14, label: '公交站牌', use: async (S2) => { await S2.say(null, '去住宅区的车，二十分钟一班。'); } },
      { id: 'sakura', x: 808, y: 150, r: 26, label: '樱花树', use: async (S2) => { await S2.say('josuke', '今年开得真早啊。'); } },
    );
    st.triggers.push({ x0: 920, x1: 1000, run: async () => { F().toGate = true; } });
    // 45 s 后出箭头：指到画面右端（校门那边）
    T().goal(S, { x: 930, y: 158, label: '学校', delay: 45, every: 15, done: () => !!F().toGate, text: '往右走，去葡萄丘高中' });
  }

  // ================================================================ 节拍 5 校门：承太郎、遗产、发型记录 2、误会
  async function beatGate(S) {
    const p = S.player;
    T().memberTalk({});
    await S.setStage('gate_pro', { x: 30, y: 160, facing: 1, music: 'daily' });
    const ko = S.actor('koichi');
    const jt = S.spawn('jotaro4', 262, 150, { id: 'jotaro4', facing: -1, name: '空条承太郎' });
    const fan = S.spawn('fan_a', 430, 156, { id: 'fan_a', facing: -1 });
    S.location('budou', { y: NAME_TOP });
    if (ko) { ko.follow = null; S.walk(ko, 190, 162, { speed: 62 }).catch(G.cancelIgnore); }
    await S.walk(p, 214, 158, { speed: 62 });
    S.face(p, 1);
    if (ko) S.face(ko, 1);
    S.mark('pro_gate');
    await S.say('jotaro4', '东方仗助。');
    await S.say('josuke', '我是。……大叔，你哪位？');
    await S.say('jotaro4', '空条承太郎。按辈分算，我是你的外甥。');
    S.nameCard('jotaro4', { y: NAME_TOP });
    await S.say('josuke', '外甥？你看起来比我大了一轮啊！', { expr: 'shock' });
    await S.say('jotaro4', '你的父亲叫乔瑟夫·乔斯达，住在纽约，今年 79 岁。');
    await S.say('jotaro4', '律师整理他的遗产时查到了你。将来乔斯达家的遗产，有三分之一归你。');
    await S.say('koichi', '（三、三分之一……？）', { expr: 'shock' });
    await S.say('josuke', '……我不要。我和妈妈两个人过得挺好。');
    await S.say('josuke', '帮我跟那位老人家说一声：别担心我们，他自己多保重。');
    S.pose(jt, 'pose');              // 压帽檐
    await S.say('jotaro4', '……');
    await S.say('jotaro4', '……知道了。');
    S.unpose(jt);
    await S.walk(fan, 296, 160, { speed: 74 });
    await S.say('fan_a', '仗助君！这个大叔是谁呀？');
    S.face(jt, p);
    await S.say('jotaro4', '……那样的头发，在镇上找起来倒是方便。');
    await P4().hair.show(S, 2);
    S.mark('pro_hair2');
    await S.say('josuke', '……喂。你刚才说我的头发怎么了？', { expr: 'rage' });
    await S.say('jotaro4', '……？');
    await S.say('koichi', '（他说的是“方便”吧……？）', { expr: 'shock' });
    // 让开场地：女生躲到右边，康一退到左边
    S.walk(fan, 540, 150, { speed: 100 }).catch(G.cancelIgnore);
    if (ko) S.walk(ko, 112, 150, { speed: 90 }).catch(G.cancelIgnore);
    await S.walk(jt, 300, 158, { speed: 50 });
    S.face(jt, p);
    S.music('battle', 0.3);
    await S.vs({ key: 'misunderstand', hero: 'josuke', enemy: { cid: 'jotaro4', anim: 'pose' } });
    G.uifx.vsTag('misunderstand');
  }

  // ================================================================ 节拍 7 时停躲开 → 念写照片
  async function beatPhoto(S) {
    const p = S.player, jt = S.actor('jotaro4'), ko = S.actor('koichi');
    await S.say('jotaro4', '……冷静下来了？');
    S.face(p, jt);
    await S.say('josuke', '诶？！你什么时候跑到我后面的？', { expr: 'shock' });
    await S.say('josuke', '……抱歉。一说到头发，我就收不住手。');
    if (ko) { ko.follow = null; await S.walk(ko, Math.min(p.x, jt.x) - 34, 160, { speed: 80 }); }
    S.music('tension', 0.8);
    await S.say('jotaro4', '我来杜王町，还有一件事。');
    await S.say('jotaro4', '片桐安十郎，外号安杰罗。杀过人，也教唆别人杀人。');
    await S.say('jotaro4', '他被判了绞刑，吊了二十分钟却没死。两个星期前，他越狱了。');
    await S.say('jotaro4', '这张照片是那位老人家用替身“念写”的。看他身边。');
    // 特写：照片里安杰罗身边有一团水，水里隐约有一张脸（红箭头指着那团水）
    await S.photo({ hold: 2.2, arrow: { x: 39, y: 20, angle: 180 } });
    S.mark('pro_photo');
    await S.say('josuke', '水……做的替身？');
    await S.say('jotaro4', '他就在这个镇上。你自己小心。');
    await S.narrate('替身。那天我第一次听到这个词。……虽然完全听不懂。', { pos: 'top' });
    await S.fadeOut(0.5);
  }

  // ================================================================ 节拍 8 下午的上学路：朋子过肩摔、良平
  async function beatRoadPm(S) {
    const p = S.player;
    S.leave('koichi', { drop: true });
    await S.setStage('road_pro', { x: 940, y: 156, facing: -1, music: 'daily', fade: false });
    p.visible = false;
    S.state('pm', 1);
    const tm = S.spawn('tomoko', 520, 158, { id: 'tomoko', facing: 1 });
    const fl = S.spawn('flirt', 556, 158, { id: 'flirt', facing: -1 });
    snapTo({ x: 556 });
    await S.fadeIn(0.5);
    await S.say('flirt', '小姐，一个人？一起喝杯茶吧。', { expr: 'smile' });
    await S.say('tomoko', '没空。', { expr: 'rage' });
    // 过肩摔：抓住 → 甩过头顶 → 背后着地（白光、「砰」）
    tm.play('wave');
    S.sfx('whoosh', 0.9);
    await S.arc(fl, 488, 160, 34, 0.42, { spin: -Math.PI, anim: 'hurt' });
    fl.rot = 0;
    S.pose(fl, 'down');
    S.flash(0.12, 0.8);
    S.sfx('thud', 1); S.sfx('punch_heavy', 0.6);
    S.sfxText('砰', { wx: 488, wy: 160, wz: 18 }, { dur: 0.8 });
    S.shake(4, 0.3);
    S.face(tm, -1);
    tm.play('idle');
    S.mark('pro_tomoko_throw');
    S.nameCard('tomoko', { y: NAME_TOP });
    await S.wait(0.9);
    S.unpose(fl);
    await S.say('flirt', '警、警察先生！这个女人打人！', { expr: 'shock' });
    const ry = S.spawn('ryohei', 400, 160, { id: 'ryohei', facing: 1 });
    focus({ x: 500 });
    await S.walk(ry, 456, 162, { speed: 46 });
    await S.say('ryohei', '哦？……那是我女儿。', { expr: 'smile' });
    S.nameCard('ryohei', { y: NAME_TOP });
    await S.say('flirt', '……打扰了！', { expr: 'shock' });
    S.walk(fl, 760, 166, { speed: 110 }).then(() => { fl.remove = true; }, G.cancelIgnore);
    await S.walk(tm, 480, 158, { speed: 50 });
    S.face(tm, -1);
    await S.say('tomoko', '爸，下班了？今晚来家里吃饭吧。', { expr: 'smile' });
    await S.say('ryohei', '改天。最近镇上不太平，我想多巡一圈。');
    await S.say('ryohei', '仗助四岁那年发高烧，大雪天车子陷在路上。');
    await S.say('ryohei', '帮忙推车的，是个不认识的高中生。');
    await S.say('tomoko', '仗助那个发型，就是照着那个人梳的。', { expr: 'smile' });
    await S.say('tomoko', '对了，今天让仗助去超市买东西了。那孩子别又光买零食……');
    await S.fadeOut(0.5);
    focus(null);
  }

  // ================================================================ 节拍 9 超市：清单、劫匪、发型记录 3、水槽里的脸
  P.shop = null;
  async function takeItem(S, name, icon, line) {
    if (!P.shop) return;
    if (!P.shop.check(name)) { await S.say(null, '清单上的' + name + '已经拿过了。'); return; }
    const p = S.player;
    S.sfx('pop', 0.7);
    T().floater(S, 'prop:' + icon, p.x, p.y + 0.5, { z: 40, rise: 10, dur: 0.9 });
    await S.say(null, line);
    if (P.shop.all()) S.hint('清单上的东西都齐了', 4);
  }
  async function takeSnack(S) {
    if (P.shop && P.shop.extra) { await S.say('josuke', '……一包就够了。'); return; }
    const p = S.player;
    S.sfx('pop', 0.7);
    T().floater(S, 'prop:item_snack', p.x, p.y + 0.5, { z: 40, rise: 10, dur: 0.9 });
    await S.say('josuke', '……就一包，妈不会发现的。', { expr: 'smile' });
    if (P.shop) P.shop.extra = '零食（妈会发现）';
  }
  function setupMarket() {
    Object.assign(G.STAGES.market_pro, {
      npcs: [
        T().npc('clerk', 'clerk', 606, 152, { facing: -1, label: '店员', talk: async (S, me) => { await T().say(S, me, '欢迎光临～', { expr: 'smile' }); } }),
        T().npc('robber', 'robber', 566, 162, { facing: -1, label: '戴帽子的男人', talk: async (S, me) => { await T().say(S, me, '……看什么看。'); } }),
      ],
      hotspots: [
        { id: 'soy', x: 130, y: 152, r: 18, label: '酱油', use: (S) => takeItem(S, '酱油', 'item_soy', '拿了一瓶酱油。') },
        { id: 'snack', x: 288, y: 152, r: 18, label: '零食货架', use: takeSnack },
        { id: 'soap', x: 394, y: 152, r: 18, label: '洗洁精', use: (S) => takeItem(S, '洗洁精', 'item_soap', '拿了一瓶洗洁精。') },
        { id: 'tofu', x: 474, y: 152, r: 18, label: '冷柜·豆腐', use: (S) => takeItem(S, '豆腐', 'item_tofu', '拿了一盒豆腐。') },
        { id: 'sink', x: 535, y: 150, r: 14, label: '水槽', use: async (S) => { S.sfx('drip', 0.7); await S.say(null, '水龙头在滴水。'); } },
      ],
      triggers: [],
    });
  }
  async function marketIn(S) {
    const p = S.player;
    p.visible = true;
    await S.setStage('market_pro', { x: 34, y: 160, facing: 1, music: 'daily' });
    S.location('market', { y: NAME_TOP });
    P.shop = P4().shopList(['酱油', '豆腐', '洗洁精']);
    S.hint('把妈妈清单上的东西拿齐（走到货架前按 E）', 7);
  }

  Object.assign(P, {
    G, T, P4, PRO, F, now, f, NAME_TOP, KO_MSG, place, focus, snapTo, stick, beatCalendar,
    beatRoadMorning, beatBusStop, setupRoadFree, beatGate, beatPhoto, beatRoadPm, setupMarket,
    marketIn,
  });
})();
