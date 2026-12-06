// p4_prologue.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_prologue || (window.JOJO_PARTS.p4_prologue = { links: [] });
  const {
    G, T, P4, PRO, F, now, f, NAME_TOP, KO_MSG, place, focus, snapTo, stick, beatCalendar,
    beatRoadMorning, beatBusStop, setupRoadFree, beatGate, beatPhoto, beatRoadPm, setupMarket,
    marketIn,
  } = P;

  async function robberScene(S) {
    const p = S.player, rb = S.actor('robber'), ck = S.actor('clerk');
    S.hint(null);
    rb.talk = null; ck.talk = null;
    // 劫匪挟持店员：一把夸张的喜剧刀
    S.sfx('sting_shock', 0.7);
    S.music('tension', 0.4);
    focus({ x: 540 });
    await S.walk(rb, 588, 156, { speed: 96 });
    S.face(rb, -1); S.face(ck, -1);
    const knife = T().prop(S, 'knife', rb.x - 11, rb.y + 1, { id: 'knife', frame: 0, z: 17 });
    knife.facing = -1;
    await S.say('robber', '都别动！把收银台的钱装进来！', { expr: 'rage' });
    await S.say('clerk', '救、救命……', { expr: 'shock' });
    if (Math.abs(p.x - 536) > 160) { p.x = 380; p.y = 160; }
    await S.walk(p, 536, 158, { speed: 90 });
    S.face(p, 1);
    await S.say('josuke', '喂喂，大白天的……');
    await S.say('robber', '看什么看！顶着个怪头的小鬼，滚开！', { expr: 'rage' });
    await P4().hair.show(S, 3);
    S.mark('pro_hair3');
    await S.say('josuke', '……你说谁的头怪？', { expr: 'rage' });
    // 这一章第一次 QTE：失败也照样往下走，只是劫匪多骂一句
    const r = await S.press({ key: 'attack', window: 0.8, label: '按 J！' });
    if (r === 'miss') await S.say('robber', '哈？你一个小鬼想干嘛——', { expr: 'rage' });
    // 疯狂钻石 DORARARA：劫匪飞出去撞上店员，刀飞起来
    await S.summon(p, { dur: 0.1, rise: 4 });
    S.standAct(p, 'rush', { dx: 18, z: 4, hold: true, jitter: 1 });
    rb.play('hurt');
    for (let i = 0; i < 9; i++) G.defer(i * 0.09, () => { S.sfx('punch', 0.55); if (i % 3 === 0) S.sfxText('DORA', rb, { dur: 0.5, dx: (i % 2 ? 10 : -10) }); });
    S.shake(2, 0.8);
    await S.wait(0.85);
    S.standAct(p, 'punch', { dx: 22, z: 4, dur: 0.5 });
    S.sfx('punch_heavy', 1);
    S.sfxText('DORA!!', rb, { dur: 0.9 });
    S.impact('invert', f(2));
    S.shake(4, 0.3);
    S.arc(knife, 572, 166, 40, 0.7, { spin: 14 }).then(() => { knife.rot = 0.3; }, G.cancelIgnore);
    await S.arc(rb, 606, 158, 16, 0.4, { anim: 'hurt' });
    S.pose(rb, 'down');
    // 店员被撞倒
    ck.rot = -Math.PI / 2; ck.x = 622; ck.hold = true;
    S.sfx('thud', 0.9);
    S.recall(p);
    await S.wait(0.4);
    S.mark('pro_robber_down');
    await S.say('josuke', '啊，店员姐姐被碰到了……修一下。');
    await S.walk(p, 590, 152, { speed: 60 });
    S.face(p, 1);
    await S.summon(p, { dur: 0.1, rise: 4 });
    S.standAct(p, 'reach', { dx: 18, z: 2, dur: 0.8 });
    P4().fixGlow(S, ck.x - 6, ck.y - 8);
    await S.wait(0.45);
    ck.rot = 0; ck.x = 612; ck.hold = false; ck.play('idle');
    await S.wait(0.3);
    await S.say('josuke', '这家伙也顺便修一下吧。');
    S.standAct(p, 'reach', { dx: 14, z: 0, dur: 0.8 });
    P4().fixGlow(S, rb.x, rb.y - 10);
    // 刀柄被“修”进了劫匪的额头：像长了一只角（喜剧，不见血）
    await S.arc(knife, rb.x, rb.y + 0.5, 20, 0.35, { z1: 26 });
    T().setFrame(knife, 1);
    knife.rot = 0;
    S.recall(p);
    S.unpose(rb);
    S.face(rb, -1);
    stick(knife, rb, -3, 27, { face: true });
    S.sfx('pop', 0.8);
    S.mark('pro_knife_horn');
    await S.say('robber', '我、我的额头上……这是什么？！', { expr: 'shock' });
    // 劫匪张大嘴的一瞬间：嘴里闪过照片上那张水做的脸（0.3 s 特写）
    await T().closeup4(S, { heads: [{ cid: 'aqua' }], dur: 0.32, bg: 'menace', sfx: 'sting_shock' });
    // 「咕噜」一声，一道水顺着水槽流走
    S.sfx('bubbles', 0.9); S.sfx('drip', 0.7);
    S.sfxText('咕噜', { wx: 535, wy: 146, wz: 34 }, { dur: 0.9 });
    S.fx('water_splash', { x: 535, y: 118, size: 0.8 }, { life: 0.6 });
    S.face(p, -1);
    await S.wait(0.5);
    S.mark('pro_sink_face');
    await S.say('josuke', '……刚才那个，是照片上的……！', { expr: 'shock' });
    S.face(p, 1);
    await S.say('clerk', '谢谢你！……那个，你的头发真好看。', { expr: 'smile' });
    S.sfx('sparkle', 0.6);
    await S.say('josuke', 'Great～', { expr: 'smile' });
    if (P.shop && P.shop.h) P.shop.h.close();
    P.shop = null;
    await S.fadeOut(0.5);
    focus(null);
  }

  // ================================================================ 节拍 10 东方家门口（晴，傍晚）：送奶工
  async function beatMilkman(S) {
    const p = S.player;
    await S.setStage('house_pro', { bg: 'higashikata_eve', x: 376, y: 148, facing: 1, music: 'daily', fade: false });
    p.visible = false;
    const tm = S.spawn('tomoko', 372, 152, { id: 'tomoko', facing: 1 });
    const mk = S.spawn('angelo', 406, 155, { id: 'milkman', facing: -1, name: '送奶工' });
    const milk = T().prop(S, 'milk', 400, 155, { id: 'milk', frame: 0, z: 12 });
    snapTo({ x: 390 });
    await S.fadeIn(0.5);
    S.location('higashikata', { y: NAME_TOP });
    S.sfx('ding', 0.6);
    await S.say('angelo', '您好，送牛奶的。', { name: '送奶工' });
    await S.say('tomoko', '我们家订的不是这个牌子……而且瓶盖松了。换一瓶吧。');
    await S.say('angelo', '……真是失礼了。', { name: '送奶工' });
    // 他转身。只给玩家看的特写：嘴角咧开一下又收回去，瓶子里的牛奶晃了一下，像有东西在游
    S.face(mk, 1);
    stick(milk, mk, 6, 12);
    await T().closeup4(S, { heads: [{ cid: 'angelo', expr: 'smile' }], dur: 0.7, bg: 'menace', sfx: 'menacing' });
    T().setFrame(milk, 1);
    S.sfx('bubbles', 0.6);
    S.mark('pro_milk');
    await S.wait(0.7);
    T().setFrame(milk, 0);
    S.walk(mk, 720, 157, { speed: 46 }).then(() => { mk.remove = true; milk.remove = true; }, G.cancelIgnore);
    await S.wait(1.2);
    // 仗助从屋里出来
    p.x = 376; p.y = 149; p.facing = 1; p.visible = true;
    await S.walk(p, 352, 160, { speed: 50 });
    S.face(tm, p); S.face(p, tm);
    await S.say('josuke', '妈，刚才是谁？');
    await S.say('tomoko', '新来的送奶工吧，没见过。');
    await S.fadeOut(0.6);
  }

  // ================================================================ 节拍 11 那天夜里：剪影、警帽、留白
  async function beatRyoheiNight(S) {
    const p = S.player;
    await S.setStage('house_pro', { bg: 'higashikata_night', x: 372, y: 152, facing: 1, music: null, fade: false });
    S.stopMusic(0.3);
    const ry = S.spawn('ryohei', 600, 160, { id: 'ryohei', facing: -1 });
    const bike = T().prop(S, 'police_bike', 586, 160, { id: 'pbike' });
    stick(bike, ry, -16, 0, { face: true });
    snapTo({ x: 440 });
    await S.fadeIn(0.6);
    await S.walk(ry, 430, 160, { speed: 40 });
    await S.say('ryohei', '路过，来看看外孙。', { expr: 'smile' });
    await S.say('josuke', '外公！今晚值班？', { expr: 'smile' });
    await S.say('ryohei', '嗯。那个越狱犯可能就在镇上。你晚上别出门。');
    await S.say('josuke', '外公你才要小心，都快退休了。');
    await S.say('ryohei', '这个镇子我守了三十多年，还没守够呢。', { expr: 'smile' });
    // 良平骑车离开，画面停在空空的路口
    S.face(ry, 1);
    await S.walk(ry, 720, 160, { speed: 72 });
    ry.remove = true; bike.remove = true;
    p.visible = false;
    focus({ x: 500 });
    await S.wait(1.2);
    await S.title('night', { y: 110 });
    S.mark('pro_night');
    // 远处一声闷响
    await S.wait(0.5);
    S.sfx('thud', 0.35);
    S.shake(1, 0.2);
    await S.wait(0.9);
    // 仗助冲出门：路灯下一个人影倒下的剪影；警帽落在地上，滚了半圈，停住
    const sil = S.spawn('ryohei', 506, 150, { id: 'ry_sil', facing: -1 });
    sil.tint = { color: '#04020a', k: 1 };
    sil.shadow = false;
    const cap = T().prop(S, 'cap', 500, 150, { id: 'cap', z: 30 });
    p.x = 376; p.y = 150; p.visible = true; p.facing = 1;
    await S.walk(p, 446, 158, { speed: 96, anim: 'run' });
    S.sfx('heartbeat', 0.5);
    await S.animate(0.55, (k) => { sil.rot = (Math.PI / 2) * k * k; });
    S.sfx('thud', 0.5);
    await S.arc(cap, 486, 156, 8, 0.4, { z1: 0 });
    await S.animate(0.45, (k) => { cap.rot = Math.PI * k; cap.x = 486 - 8 * k; });
    S.mark('pro_silhouette');
    // 留白 2 s，没有音乐
    await S.wait(2.0);
    await S.say('josuke', '外公……！');
    await S.summon(p, { dur: 0.14, rise: 4 });
    S.standAct(p, 'reach', { dx: 20, z: 0, dur: 1.4 });
    P4().fixGlow(S, sil.x, sil.y - 6, { n: 5, life: 0.5, vol: 0.5 });
    await S.wait(0.6);
    await S.animate(0.6, (k) => { sil.alpha = 1 - 0.2 * k; });
    await S.wait(0.4);
    S.recall(p);
    S.music('sad', 1.2);
    await S.narrate('疯狂钻石能修好坏掉的东西。……却修不回已经离开的人。', { pos: 'top' });
    await S.walk(p, cap.x + 12, cap.y + 2, { speed: 30 });
    S.face(p, -1);
    cap.remove = true;
    await S.say('josuke', '外公守了三十年的这个镇子……以后换我来守。');
    S.mark('pro_ryohei_cap');
    await S.fadeOut(0.8);
    sil.remove = true;
    focus(null);
  }

  // ================================================================ 节拍 12 三天后，雨（自由走动）：承太郎看水洼 → 进屋
  async function lookPuddle(S, h, p) {
    if (p.cid !== 'jotaro4') return;
    S.sfx('splash', 0.4);
    await T().closeup4(S, { heads: [{ cid: 'aqua' }], dur: 0.35, bg: '#0a1a2a', sfx: 'sting_shock' });
    S.mark('pro_puddle_face');
    await S.say('jotaro4', '……它在这里。');
    F().puddle = true;
  }
  function setupHouseRain() {
    Object.assign(G.STAGES.house_pro, {
      npcs: [], triggers: [],
      hotspots: [
        { id: 'umbrella', x: 400, y: 152, r: 14, label: '伞架', use: async (S) => { await S.say(null, '良平的旧伞。'); await S.say('josuke', '……外公的伞。'); } },
        { id: 'mailbox', x: 292, y: 152, r: 14, label: '邮箱', use: async (S) => { await S.say(null, '邮箱里湿漉漉的，像有人刚打开过。'); } },
        { id: 'puddle', x: 250, y: 168, r: 18, ry: 12, label: '水洼', tags: ['detail'],
          use: async (S) => { await S.say(null, '门口积了一大片水洼。雨点打在上面，一圈一圈的。'); }, look: lookPuddle },
        { id: 'window', x: 219, y: 150, r: 16, label: '客厅的窗', use: async (S) => { await S.say(null, '窗玻璃里面起了一层白雾。'); } },
      ],
    });
  }
  async function rainVisit(S) {
    await S.setStage('house_pro', { bg: 'higashikata_rain', x: 352, y: 160, facing: -1, music: 'tension', fade: false });
    S.state('rain', 1);
    S.ambient('rain_loop', 0.35);
    const p = S.player, jt = S.actor('jotaro4'), ko = S.actor('koichi');
    if (jt) Object.assign(jt, { x: 316, y: 158, facing: 1 });
    if (ko) Object.assign(ko, { x: 290, y: 164, facing: 1 });
    G.world.snapCamera();
    await S.fadeIn(0.6);
    await S.title('rain3', { y: 110 });
    S.mark('pro_rain3');
    await S.say('koichi', '仗助君这几天没来学校，我把笔记带来了……');
    await S.say('josuke', '……谢了，康一。');
    await S.say('jotaro4', '……这雨下得不对劲。四处看看。');
    S.face(p, -1);
    S.hint('Q 换队长（承太郎）：承太郎按 U，白金之星能看清细节', 8);
  }
  async function talkKoichi12(S) { await S.say('koichi', '笔记我放在这儿了……仗助君，你还好吧？'); }
  async function talkJotaro12(S) { await S.say('jotaro4', '……别大意。'); }

  // ================================================================ 客厅：烧水、水汽、水里浮出一张脸 → 序2
  async function livingIntro(S) {
    const p = S.player, ko = S.actor('koichi');
    T().memberTalk({});
    if (p.cid !== 'josuke') S.setLeader('josuke', { force: true, silent: true });
    await S.say('josuke', '先进屋吧，我去烧水。');
    if (ko) await S.say('koichi', '那、那我把笔记放下就先回去了……');
    S.leave('koichi', { drop: true });
    S.ambient(null);
    await S.setStage('living_pro', { x: 236, y: 160, facing: 1, music: 'tension' });
    const pl = S.player, jt = S.actor('jotaro4');
    if (jt) { jt.follow = null; Object.assign(jt, { x: 200, y: 156, facing: 1 }); }
    S.state('fog', 0.04);
    await S.walk(pl, 420, 150, { speed: 64 });
    S.face(pl, 1);
    S.sfx('blip', 0.8);
    S.sfxText('嘀——', { wx: 431, wy: 112, wz: 0 }, { dur: 1.4 });
    S.fx('smoke', { x: 431, y: 116, colour: '#f4f8fc', loop: true, rise: 24, t1: 2.6, life: 1.6 }, { life: 3.2 });
    S.animate(2.6, (k) => S.state('fog', 0.04 + 0.42 * k)).catch(G.cancelIgnore);
    await S.wait(1.4);
    await S.say('jotaro4', '……仗助。别靠近水汽。');
    S.face(pl, -1);
    // 水汽里浮出一张脸，咧嘴笑
    const aq = S.spawn('aqua', 300, 154, { id: 'aqua', facing: 1, alpha: 0 });
    aq.z = 14;
    S.sfx('bubbles', 0.6);
    await S.animate(0.8, (k) => { aq.alpha = 0.85 * k; });
    S.sfx('sting_shock', 0.6);
    S.mark('pro_vapor_face');
    await S.say('angelo', '嘿嘿……你就是那个警察的外孙？', { name: '安杰罗（水汽里的声音）', expr: 'smile' });
    S.nameCard('angelo', { y: NAME_TOP });
    S.standCard('aqua', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(1.6);
    await S.vs({ key: 'aqua', hero: 'josuke', enemy: { cid: 'aqua', anim: 'idle' } });
    G.uifx.vsTag('aqua');
  }
  // 段 1 打完：项链困在手套里，拼命往本体那边挣
  async function afterTrap(S) {
    const p = S.player;
    S.hint(null);
    S.sfx('pop', 0.8);
    await S.wait(0.4);
    await S.say('josuke', '抓到了！……喂，这只手套在往外挣！', { expr: 'shock' });
    S.fx('water_splash', { x: p.x + p.facing * 10, y: p.y - 20, size: 0.6 }, { life: 0.5 });
    await S.say('jotaro4', '它想回本体那里。……跟着它。');
    await S.fadeOut(0.5);
  }
  // 段 2 开场：雨里的海边路，安杰罗回头看见仗助
  async function chaseIntro(S) {
    await S.setStage('rain_pro', { x: 70, y: 160, facing: 1, music: 'battle', fade: false });
    S.state('rain', 1);
    S.ambient('rain_loop', 0.35);
    T().prop(S, 'rock', 1068, 150, { id: 'rock', frame: 0 });
    const an = S.spawn('angelo', 250, 160, { id: 'angelo', facing: -1, name: '安杰罗' });
    G.world.snapCamera();
    await S.fadeIn(0.5);
    await S.say('angelo', '项链被抓住了？！……那个小鬼！', { expr: 'shock' });
    S.face(an, 1);
    S.unpose(an);
  }

  // ================================================================ 节拍 14 招供、弓与箭、小学生、安杰罗岩
  async function beatAngeloRock(S) {
    const p = S.player, an = S.actor('angelo'), rock = S.actor('rock');
    an.mem.hold = true;
    an.team = 'npc'; an.brain = null;
    S.pose(an, 'hurt');
    S.face(an, p);
    S.face(p, an);
    // 承太郎和康一冒雨追上来（康一回来了）
    const jt = S.actor('jotaro4') || place(S, 'jotaro4', p.x - 140, 156, 1);
    Object.assign(jt, { x: Math.max(20, p.x - 150), y: 154, visible: true, follow: null });
    const ko = place(S, 'koichi', Math.max(10, p.x - 190), 164, 1);
    S.walk(jt, p.x - 56, 154, { speed: 80 }).catch(G.cancelIgnore);
    S.walk(ko, p.x - 84, 166, { speed: 80 }).catch(G.cancelIgnore);
    focus({ x: (p.x + an.x) / 2 - 20 });
    await S.say('angelo', '等、等等！我把知道的都说！', { expr: 'shock' });
    await S.say('josuke', '……说。', { expr: 'rage' });
    await S.say('angelo', '我在牢里的时候，来过一个穿学生服的男人。');
    await S.say('angelo', '他拿着一张弓和一支箭，一箭射中了我……我就有了替身。');
    await S.say('angelo', '他说他是杜王町的人！我只知道这些！', { expr: 'shock' });
    S.mark('pro_bow_arrow');
    // 一个打着伞的小学生路过；安杰罗偷偷让水中项链从水洼溜出去，扑向他
    // 伞画在 kid_umb 的图集里（近侧手向后伸握着伞柄，伞面罩在头上）：以前是 kid + 一个悬着的伞道具，伞和手对不上
    const kid = S.spawn('kid_umb', p.x - 40, 170, { id: 'kid', facing: 1 });
    await S.walk(kid, p.x + 30, 170, { speed: 30 });
    const aq = S.spawn('aqua', an.x - 10, 172, { id: 'aqua_sneak', facing: -1, alpha: 0 });
    aq.z = 2;
    S.sfx('bubbles', 0.5);
    await S.animate(0.4, (k) => { aq.alpha = 0.85 * k; aq.z = 2 + 10 * k; });
    await S.say('angelo', '哈哈！不想这小鬼出事就——', { expr: 'smile' });
    S.walk(aq, kid.x + 14, 170, { speed: 90 }).catch(G.cancelIgnore);
    // QTE：J 0.6 s（失败：承太郎挡下，再来一次）
    for (let tries = 0; ; tries++) {
      const r = await S.press({ key: 'attack', window: 0.6, label: '按 J！' });
      if (r !== 'miss') break;
      S.summon(jt, { dur: 0.1, rise: 4 });
      S.standAct(jt, 'block', { dx: 16, z: 2, dur: 0.8 });
      S.sfx('guard', 0.8);
      aq.x = kid.x + 40; aq.script = null;
      S.fx('water_splash', { x: aq.x, y: aq.y - 12, size: 0.8 }, { life: 0.5 });
      await S.say('jotaro4', '……再来。');
      if (tries >= 3) break;
    }
    // 疯狂钻石一拳打散项链
    aq.script = null;
    await S.summon(p, { dur: 0.08, rise: 4 });
    S.standAct(p, 'punch', { dx: 20, z: 4, dur: 0.5 });
    S.sfx('punch_heavy', 0.9);
    S.sfxText('DORA!', aq, { dur: 0.8 });
    S.fx('water_splash', { x: aq.x, y: aq.y - 14, size: 1.2 }, { life: 0.7 });
    S.sfx('splash', 0.9);
    aq.remove = true;
    S.recall(p);
    S.face(p, an);
    await S.say('josuke', '……你啊。', { expr: 'rage' });
    // 一拳，然后“修”：安杰罗和旁边的大岩石合在一起
    await S.walk(p, an.x - 26, an.y, { speed: 70 });
    S.face(p, 1);
    await S.summon(p, { dur: 0.08, rise: 4 });
    S.standAct(p, 'rush', { dx: 18, z: 4, hold: true, jitter: 1 });
    for (let i = 0; i < 8; i++) G.defer(i * 0.08, () => S.sfx('punch', 0.5));
    S.sfxText('DORARARA', an, { dur: 0.8 });
    an.play('hurt');
    S.shake(3, 0.7);
    await S.wait(0.7);
    S.standAct(p, 'reach', { dx: 20, z: 4, dur: 1.0 });
    P4().fixGlow(S, an.x + 8, an.y - 12, { n: 9, r: 18 });
    S.sfx('sparkle', 0.9);
    await S.wait(0.3);
    S.flash(0.7, 1, '#ffffff');
    S.sfx('crash', 0.6);
    await S.wait(0.25);
    an.remove = true;
    if (rock) T().setFrame(rock, 1);
    S.recall(p);
    await S.wait(0.8);
    S.mark('pro_angelo_rock');
    S.face(kid, p);
    await S.say('kid', '哥哥谢谢你！', { expr: 'smile' });
    S.walk(kid, p.x + 300, 170, { speed: 70 }).then(() => { kid.remove = true; }, G.cancelIgnore);
    await S.narrate('后来，那块石头成了杜王町的名胜。大家叫它“安杰罗岩”。', { pos: 'top' });
    await S.fadeOut(0.8);
  }

  // ================================================================ 节拍 15 雨停 → To Be Continued
  async function beatAfterRain(S) {
    const p = S.player;
    S.ambient(null);
    await S.setStage('rain_pro', { bg: 'angelo_after', x: 1000, y: 160, facing: 1, music: null, fade: false });
    S.state('rain', 0);
    T().prop(S, 'rock', 1068, 150, { id: 'rock', frame: 1 });
    const jt = S.actor('jotaro4');
    if (jt) Object.assign(jt, { x: 960, y: 154, facing: 1, visible: true, follow: null });
    const ko = place(S, 'koichi', 930, 164, 1);
    Object.assign(p, { x: 1012, y: 162, facing: 1 });
    snapTo({ x: 1000 });
    await S.fadeIn(0.8);
    S.music('victory', 1.0);
    await S.say('jotaro4', '穿学生服的男人，弓和箭……');
    await S.say('jotaro4', '仗助。这个镇上的替身使者，恐怕不止他一个。');
    S.face(p, -1);
    await S.say('josuke', '……那就一个一个来。');
    await S.say('koichi', '替、替身使者？还不止一个？', { expr: 'shock' });
    S.face(ko, 1);
    S.stopMusic(0.6);
    await S.tbc({ hold: 2.0 });
    S.mark('pro_tbc');
  }

  // ================================================================ 序章主流程
  G.STORY.prologue = async function (S) {
    if (T().resetCounters) T().resetCounters();
    P4().clearOverlays();
    P.shop = null;
    await S.chapterCard('prologue');
    // 节拍 1–3（过场）
    S.party(['josuke'], { leader: 'josuke' });
    await S.run(async (S2) => {
      await beatCalendar(S2);
      await beatRoadMorning(S2);
      await beatBusStop(S2);
    }, { keepLocked: true });
    // 节拍 4 自由走动：U 修复教学（45 s 后箭头指去学校）
    setupRoadFree(S);
    await S.run(async (S2) => { S2.hint('按 U：疯狂钻石的修复（对着坏掉的东西按）　E 调查', 8); });
    await S.until(() => !!F().toGate && !S.busy);
    // 节拍 5 → 序1 → 节拍 7 → 节拍 8
    await S.run(async (S2) => {
      await beatGate(S2);
      await PRO().fightJotaro(S2);
      await beatPhoto(S2);
      await beatRoadPm(S2);
    }, { keepLocked: true });
    // 节拍 9 超市（清单拿齐、或者 60 s → 劫匪）
    setupMarket();
    await S.run(marketIn);
    const t9 = now();
    await S.until(() => ((P.shop && P.shop.all()) || now() - t9 > 60) && !S.busy);
    // 劫匪 → 节拍 10 送奶工 → 节拍 11 那天夜里
    await S.run(async (S2) => {
      await robberScene(S2);
      await beatMilkman(S2);
      await beatRyoheiNight(S2);
    }, { keepLocked: true });
    // 节拍 12 三天后的雨：仗助 / 承太郎（Q 换），康一灰着
    S.party(['josuke', 'jotaro4', 'koichi'], { leader: 'josuke' });
    S.leadable('koichi', false, { msg: KO_MSG });
    setupHouseRain();
    await S.run(rainVisit);
    T().memberTalk({ koichi: talkKoichi12, jotaro4: talkJotaro12 });
    const t12 = now();
    T().goal(S, { x: 250, y: 168, h: 30, label: '水洼', delay: 18, every: 15, done: () => !!F().puddle,
      text: '门口的水洼有点怪：按 Q 换成承太郎，走过去按 U' });
    await S.until(() => (F().puddle || now() - t12 > 40) && !S.busy);
    Object.assign(G.STAGES.house_pro, { hotspots: [], npcs: [], triggers: [] });
    // 进屋 → 序2 段 1 → 段 2 → 节拍 14 → 节拍 15
    await S.run(async (S2) => {
      await livingIntro(S2);
      await PRO().fightAqua(S2);
      await afterTrap(S2);
      await chaseIntro(S2);
      await PRO().chaseAngelo(S2);
      PRO().closeGlove();
      await beatAngeloRock(S2);
      await beatAfterRain(S2);
    }, { keepLocked: true });
  };
})();
