// p4_ch2.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch2 || (window.JOJO_PARTS.p4_ch2 = { links: [] });
  const {
    G, T, F, now, NAME_TOP, focus, snapTo, recallAll,
  } = P;

  // ================================================================ 节拍 6 第二天（校门）：玉美当跟班、间田的照片
  async function beatGate(S) {
    S.party(['josuke', 'okuyasu', 'koichi'], { leader: 'josuke' });
    await S.setStage('gate_ch2', { x: 300, y: 156, facing: -1, music: 'daily', fade: false });
    const p = S.player, ok = S.actor('okuyasu'), ko = S.actor('koichi');
    Object.assign(ok, { x: 326, y: 162, facing: -1, follow: null });
    Object.assign(ko, { x: -10, y: 160, facing: 1, follow: null });
    const tm = S.spawn('tamami', -34, 156, { id: 'tamami', facing: 1, name: '玉美' });
    snapTo({ x: 240 });
    await S.narrate('第二天。', { onBlack: true, auto: 1.4 });
    await S.fadeIn(0.6);
    S.walk(tm, 222, 156, { speed: 44 }).catch(G.cancelIgnore);
    await S.walk(ko, 246, 160, { speed: 44 });
    await S.until(() => !tm.script);
    S.mark('ch2_gate');
    tm.play('bow');
    await S.say('tamami', '康一大哥，书包我来拿！', { expr: 'smile' });
    tm.play('idle');
    await S.say('josuke', '……昨天发生了什么？', { expr: 'shock' });
    await S.say('okuyasu', '那个讹人的大叔怎么变成跟班了？', { expr: 'shock' });
    await S.say('koichi', '说来话长……');
    await S.say('tamami', '对了大哥，给你一个情报。');
    // 掏出一张照片：一个瘦瘦的三年级生
    const ph = T().prop(S, 'photo_hz', tm.x + 6, tm.y + 0.5, { id: 'photo_hz', z: 14 });
    if (ph) {
      S.sfx('card_flip', 0.6);
      await S.arc(ph, tm.x + 8, tm.y + 0.5, 6, 0.3, { z1: 24 });
      await S.zoom(3.2, ph.x, ph.y - 26, 0.3);
    }
    S.mark('ch2_photo');
    await S.say('tamami', '三年级的间田敏和，也是替身使者。我亲眼见过他的木偶自己会动。');
    await S.zoom(1, null, null, 0.25);
    if (ph) ph.remove = true;
    await S.say('josuke', '木偶？');
    await S.say('tamami', '他跟谁都合不来，最近好像在打听你们的事。小心点。');
    await S.narrate('替身使者……原来这个小镇上，还有这么多吗？', { pos: 'top' });
    await S.fadeOut(0.5);
    focus(null);
  }

  // ================================================================ 节拍 7 学校自由走动：康一 U 听储物柜（Q 换队长）
  const HALL = { lockers: 133, hzLocker: 147, board: 271, hydrant: 314, window: 468, seat: [507, 116], stairs: 628, phone: [338, 145] };
  function checked(id) {
    const c = (F().checked = F().checked || {});
    if (!c[id]) { c[id] = true; F().checks = (F().checks || 0) + 1; }
  }
  async function useBoard(S) {
    checked('board');
    await S.say(null, '新生欢迎会、漫画社招新……还有一张“寻找走失的猫”。');
    await S.say('koichi', '……猫的事就别提了。', { expr: 'shock' });
  }
  async function useWindow(S) {
    checked('window');
    await S.say(null, '3-A 的教室。靠窗那张桌子空着。');
    await S.say('classmate', '间田？他好几天没来上课了。', { name: '3-A 的学长' });
  }
  async function useLockers(S) {
    checked('lockers');
    await S.say(null, '一排储物柜。……都锁着。');
    if (!F().listened) S.hint('按 Q 换成康一，对着储物柜按 U：听听里面', 5);
  }
  async function lookLockers(S, h, p) {
    if (p.cid === 'okuyasu') {
      checked('erase');
      await S.say('okuyasu', '我削开不就完了？');
      await S.say('koichi', '不行！那是学校的柜子！', { expr: 'shock' });
      return;
    }
    if (F().listened) { await S.say('koichi', '……左数第七个。还在动。'); return; }
    // 回音的尾巴贴到柜门上：「……咔哒、咔哒。」
    checked('lockers');
    S.sfxText('咔哒', { wx: HALL.hzLocker, wy: 146, wz: 22 }, { dur: 0.8 });
    S.sfx('doll_scurry', 0.6);
    await S.wait(0.5);
    S.sfxText('咔哒', { wx: HALL.hzLocker + 4, wy: 146, wz: 26 }, { dur: 0.8 });
    S.sfx('doll_scurry', 0.5);
    await S.wait(0.4);
    await S.say(null, '……咔哒、咔哒。');
    await S.say('koichi', '左数第七个柜子里……有东西在动。', { expr: 'shock' });
    F().listened = true;
    S.mark('ch2_listen');
    S.fx('glint', { x: HALL.hzLocker, y: 118, size: 8 }, { life: 0.6 });
  }
  async function useHzLocker(S) {
    checked('hz_locker');
    if (!F().listened) { await S.say(null, '左数第七个柜子。……锁着。'); return; }
    F().lockerOpen = true;
  }
  async function lookHydrant(S) {
    checked('hydrant');
    await S.say('josuke', '……这个本来就是好的。');
  }
  async function talkTamamiSchool(S, me) {
    checked('tamami');
    if (F().listened) { await T().say(S, me, '大哥，就是那个柜子！我在这儿给您望风！', { expr: 'smile' }); return; }
    await T().say(S, me, '大哥，间田的柜子在左边那排，左数第七个。', { expr: 'smile' });
  }
  async function talkClassA(S, me) {
    checked('cls_a');
    await T().say(S, me, '仗助君，那个总跟着康一的大叔是谁？');
  }
  async function talkClassB(S, me) {
    checked('cls_b');
    await T().say(S, me, '三年级的间田学长？听说他总是一个人在教室里玩木偶。');
  }
  function setupSchool(S) {
    const st = G.world.stage;
    S.spawn('tamami', 214, 162, { id: 'tamami', facing: -1, name: '玉美', label: '玉美', talk: talkTamamiSchool });
    S.spawn('fan_a', 410, 150, { id: 'cls_a', facing: -1, name: '同学', label: '同学', talk: talkClassA });
    S.spawn('fan_b', 432, 162, { id: 'cls_b', facing: -1, name: '同学', label: '同学', talk: talkClassB });
    st.hotspots.push(
      { id: 'board', x: HALL.board, y: 150, r: 18, label: '告示板', use: useBoard },
      { id: 'window', x: HALL.window, y: 150, r: 22, label: '3-A 的窗', use: useWindow },
      { id: 'lockers', x: HALL.lockers - 12, y: 150, r: 14, label: '储物柜', use: useLockers },
      { id: 'lockers_look', x: HALL.lockers, y: 150, r: 22, lx: HALL.lockers, ly: 110, label: '储物柜', tags: ['listen', 'erase', 'pull'], look: lookLockers },
      { id: 'hz_locker', x: HALL.hzLocker, y: 150, r: 10, label: '左数第七个柜子', use: useHzLocker },
      { id: 'hydrant', x: HALL.hydrant, y: 150, r: 16, label: '消火栓', tags: ['fix'], fx: HALL.hydrant, fy: 124, look: lookHydrant,
        use: async (S2) => { checked('hydrant'); await S2.say(null, '红色的消火栓箱。'); } },
    );
    T().memberTalk({
      koichi: async (S2) => { await S2.say('koichi', '间田学长……为什么要打听我们？'); },
      okuyasu: async (S2) => { await S2.say('okuyasu', '学校的走廊真长啊。我老是走错教室。'); },
    });
    const t0 = now();
    // 调查过 3 处或者 60 s 以后，箭头指向储物柜；听过以后指向间田的柜子
    T().goal(S, { x: HALL.lockers, y: 150, label: '储物柜', when: () => (F().checks || 0) >= 3 || now() - t0 > 60, done: () => !!F().listened,
      every: 15, text: '储物柜那边好像有声音：按 Q 换成康一，走过去按 U' });
    T().goal(S, { x: HALL.hzLocker, y: 150, label: '间田的柜子', when: () => !!F().listened, done: () => !!F().lockerOpen,
      every: 15, text: '间田的柜子（左数第七个）：走过去按 E' });
  }
  async function schoolIn(S) {
    await S.setStage('school_ch2', { x: 44, y: 158, facing: 1, music: 'daily' });
    S.state('locker', 0);
    S.mark('ch2_school');
    S.hint('按 Q 换队长：康一的 U 能听见墙后的声音　E 调查', 8);
  }

  // ================================================================ 节拍 8 储物柜里的木偶 → 第 4 战段 A
  async function beatDoll(S) {
    T().memberTalk({});
    S.hint(null);
    recallAll();
    if (S.player.cid !== 'josuke') G.party.setLeader('josuke', { force: true, silent: true });
    const p = S.player, ko = S.actor('koichi'), ok = S.actor('okuyasu'), tm = S.actor('tamami');
    for (const a of [ko, ok]) if (a) { a.follow = null; a.hold = false; a.script = null; }
    if (tm) tm.talk = null;
    focus({ x: 230 });
    S.walk(ok, 118, 160, { speed: 70 }).catch(G.cancelIgnore);
    S.walk(ko, 150, 162, { speed: 70 }).catch(G.cancelIgnore);
    await S.walk(p, 172, 156, { speed: 70 });
    await S.until(() => !ok.script && !ko.script);
    S.face(p, -1); S.face(ko, 1); S.face(ok, 1);
    // 柜门弹开，一只木偶扑出来扒在仗助脸上
    S.state('locker', 1);
    S.sfx('door', 0.8); S.sfx('creak', 0.6);
    const doll = S.spawn('surface_doll', HALL.hzLocker, 147, { id: 'surface_doll', facing: 1, name: '表面' });
    doll.z = 34;
    S.sfx('doll_scurry', 0.8);
    await S.arc(doll, p.x - 3, p.y + 0.5, 10, 0.35, { anim: 'jump', z1: 26 });
    doll.hold = true; doll.z = 26;
    S.mark('ch2_doll');
    S.pose(p, 'shock');
    S.shake(2, 0.2);
    await S.say('josuke', '什么东西——', { expr: 'shock' });
    // 仗助把它甩开，它落在右边 → 一碰到仗助就变形：木头的纹路褪掉，变成第二个仗助
    S.sfx('whoosh', 0.8);
    await S.arc(doll, 252, 158, 22, 0.45, { anim: 'jump', z1: 0 });
    S.unpose(p);
    S.face(p, 1);
    S.sfx('doll_voice', 0.7);
    S.fx('burst', { x: 252, y: 140, n: 12, speed: 34, colours: ['#c89a5a', '#8a5a2a', '#e8c890'], gravity: 120, life: 0.7 });
    S.flash(0.12, 0.5, '#e8c890');
    const sf = S.spawn('surface', 252, 158, { id: 'surface', facing: -1, name: '表面' });
    doll.remove = true;
    await S.wait(0.3);
    S.standCard('surface', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(0.9);
    sf.play('pose');
    await S.say('surface', 'Great～我也是东方仗助哦。', { expr: 'smile' });
    sf.play('idle');
    // 间田从走廊尽头走出来
    if (tm) S.walk(tm, 700, 164, { speed: 110, anim: 'run' }).then(() => { tm.remove = true; }, G.cancelIgnore);
    const hz = S.spawn('hazamada', 660, 146, { id: 'hazamada', facing: -1, name: '间田敏和' });
    focus({ x: 330 });
    await S.walk(hz, 452, 143, { speed: 46 });
    hz.play('smirk');
    await S.say('hazamada', '表面碰到谁，就能变成谁。', { expr: 'smile' });
    S.nameCard('hazamada', { y: NAME_TOP });
    await S.wait(0.6);
    await S.say('hazamada', '而且它面对着你的时候，你就只能照它的样子动。', { expr: 'smile' });
    // 示范：表面挥手，仗助也照着挥手——一胳膊把旁边的康一扫倒
    S.face(sf, p);
    sf.play('point');
    p.hold = true; p.play('point');
    S.face(p, -1);
    S.sfx('punch', 0.8); S.shake(2, 0.2);
    S.sfxText('咚', ko, { dur: 0.6 });
    ko.flash = 1;
    await S.arc(ko, 112, 162, 8, 0.35, { anim: 'hurt' });
    S.pose(ko, 'down');
    S.sfx('thud', 0.7);
    await S.wait(0.3);
    sf.play('idle'); p.hold = false; p.play('idle');
    S.face(p, ko);
    await S.say('josuke', '（身体……自己动了？！）康一！', { expr: 'shock' });
    S.face(ok, sf);
    await S.say('okuyasu', '装神弄鬼的，我来——', { expr: 'rage' });
    await S.say('hazamada', '轮不到你。', { expr: 'smile' });
    // 亿泰被同学们围住问东问西，挤不进来
    const ca = S.actor('cls_a'), cb = S.actor('cls_b');
    if (ca) { ca.talk = null; S.walk(ca, 96, 156, { speed: 120 }).catch(G.cancelIgnore); }
    if (cb) { cb.talk = null; S.walk(cb, 70, 166, { speed: 120 }).catch(G.cancelIgnore); }
    await S.walk(ok, 80, 160, { speed: 80 });
    if (ca) await S.until(() => !ca.script);
    if (ca) { S.face(ca, ok); ca.play('cheer'); S.emote(ca, '亿泰君！那是什么魔术？', 1.8); }
    if (cb) { S.face(cb, ok); S.emote(cb, '再变一个！', 1.8); }
    S.pose(ok, 'shock');
    await S.say('okuyasu', '让、让开！我不是变魔术的！', { expr: 'shock' });
    // 站到开打的位置：仗助在走廊中间，表面在他右边
    S.walk(sf, 384, 158, { speed: 60 }).catch(G.cancelIgnore);
    await S.walk(p, 300, 158, { speed: 60 });
    await S.until(() => !sf.script);
    S.face(p, 1); S.face(sf, -1);
    S.music('battle', 0.3);
    await S.vs({ key: 'surface', hero: 'josuke', enemy: { cid: 'hazamada', anim: 'smirk' } });
    G.uifx.vsTag('surface');
  }

  // ================================================================ 段 A 以后：间田带着表面走掉 → 节拍 9 公用电话、亿泰离队、长发女生
  async function afterSegA(S) {
    const pen = S.actor('ch2_pen');
    if (pen) pen.remove = true;
    G.party.setLeader('josuke', { force: true, silent: true });
    recallAll();
    const p = S.player, ko = S.actor('koichi'), ok = S.actor('okuyasu'), sf = S.actor('surface'), hz = S.actor('hazamada');
    S.unpose(p);
    if (ko) { S.unpose(ko); ko.follow = null; }
    if (sf) { sf.team = 'npc'; sf.brain = null; sf.atk = null; sf.tele = null; sf.state = 'idle'; sf.hold = false; sf.play('idle'); }
    if (hz) { hz.play('smirk'); S.face(hz, p); }
    S.music('tension', 0.6);
    await S.say('hazamada', '承太郎那家伙，就交给‘仗助’去收拾吧。', { expr: 'smile' });
    if (hz) S.walk(hz, 700, 146, { speed: 70 }).then(() => { hz.remove = true; }, G.cancelIgnore);
    if (sf) { S.face(sf, 1); await S.walk(sf, 700, 152, { speed: 70 }); sf.remove = true; }
    if (hz) await S.until(() => hz.remove || !hz.script);
    // 亿泰挤出来，同学们散开
    for (const id of ['cls_a', 'cls_b']) { const c = S.actor(id); if (c) S.walk(c, id === 'cls_a' ? 40 : 20, 150, { speed: 70 }).then(() => { c.remove = true; }, G.cancelIgnore); }
    if (ok) { S.unpose(ok); S.walk(ok, 250, 162, { speed: 80 }).catch(G.cancelIgnore); }
    if (ko) await S.walk(ko, 270, 162, { speed: 60 });
    S.face(ko, 1);
    await S.say('koichi', '他要带着假仗助去找承太郎先生！', { expr: 'shock' });
    // 走廊的公用电话
    const phone = T().prop(S, 'payphone', HALL.phone[0], HALL.phone[1], { id: 'payphone' });
    void phone;
    focus({ x: 320 });
    await S.walk(p, HALL.phone[0] - 10, 152, { speed: 70 });
    S.face(p, 1);
    p.hold = true; p.play('point');
    S.sfx('coin', 0.6);
    await S.wait(0.3);
    for (let i = 0; i < 3; i++) G.defer(i * 0.12, () => S.sfx('blip', 0.4, 1.2));
    await S.wait(0.5);
    S.mark('ch2_call');
    await S.say('josuke', '……喂，杜王大酒店吗？我找空条承太郎。');
    await S.say('hotel_front', '空条先生刚出门了。说是东方仗助先生约他在附近的咖啡馆见面。', { name: '酒店前台' });
    p.hold = false; p.play('idle');
    S.face(p, -1);
    await S.say('josuke', '我才没约！', { expr: 'rage' });
    if (ok) { await S.until(() => !ok.script); S.face(ok, 1); }
    await S.say('okuyasu', '我去车站那边堵！你们追上去！', { expr: 'rage' });
    // 亿泰退出队伍（这一章不再回来）
    S.leave('okuyasu', { drop: true, stay: true });
    if (ok) await S.walk(ok, -40, 160, { speed: 120, anim: 'run' });
    if (ok) ok.remove = true;
    // 出校门的路上：一个长发女生站在走廊拐角，看着康一的背影（第3章由花子的伏笔：不出名牌，只停 1 s）
    const yk = S.spawn('yukako_sil', 612, 144, { id: 'yukako', facing: -1, name: '？？？', alpha: 0 });
    yk.alpha = 0;
    S.walk(ko, 700, 160, { speed: 90 }).catch(G.cancelIgnore);
    focus({ x: 520 });
    await S.animate(0.4, (k) => { yk.alpha = k; });
    await S.walk(p, 700, 156, { speed: 90 });
    await S.until(() => !ko.script);
    S.emote(yk, '……', 1.2, '#ff9ab8');
    S.mark('ch2_yukako');
    await S.wait(1.0);
    await S.animate(0.4, (k) => { yk.alpha = 1 - k; });
    yk.remove = true;
    await S.fadeOut(0.5);
    focus(null);
  }

  // ================================================================ 段 B 前：商店街（康一 U 把女学生引去理发店）→ 老酒铺门口
  const ARC = { girls: [[336, 148], [348, 164], [360, 156]], barber: 300, liquor: 400, hz: [430, 146], sf: [410, 156], bikeA: [486, 147], bikeB: [528, 145],
    bkA: [470, 152], bkB: [508, 162] };
  P.girlWall = null;
  async function talkGirl(S, me) {
    const lines = ['仗助君！放学一起走吧～', '仗助君，刚才你是不是从这边跑过去了？', '今天的发型也好帅！'];
    await T().say(S, me, lines[['girl1', 'girl2', 'girl3'].indexOf(me.id)] || lines[0], { expr: 'smile' });
  }
  async function girlsBlock(S) {
    F().girlsSeen = true;
    for (const id of ['girl1', 'girl2', 'girl3']) { const g = S.actor(id); if (g) { g.play('cheer'); S.face(g, S.player); } }
    await S.say('fan_a', '仗助君！放学一起走吧～', { name: '女学生', expr: 'smile' });
    await S.say('fan_b', '诶？可是仗助君刚才不是往前面去了吗？', { name: '女学生' });
    await S.say('josuke', '（那是假的我……）让一下，我赶时间！', { expr: 'shock' });
    for (const id of ['girl1', 'girl2', 'girl3']) { const g = S.actor(id); if (g) g.play('idle'); }
    S.hint('女学生把路堵住了：按 Q 换康一，对着理发店按 U', 8);
  }
  async function lookBarber(S) {
    if (F().girlsGone) { await S.say('koichi', '……她们还在里面找呢。'); return; }
    // 回音往理发店门口贴一句「仗助君在这边～」
    S.sfx('blip', 0.5, 1.3);
    S.sfxText('仗助君在这边～', { wx: ARC.barber, wy: 146, wz: 44 }, { dur: 1.8 });
    await S.wait(0.6);
    const gs = ['girl1', 'girl2', 'girl3'].map((id) => S.actor(id)).filter(Boolean);
    for (const g of gs) { g.play('cheer'); S.face(g, -1); }
    await S.say('fan_a', '诶？仗助君在理发店？！', { name: '女学生', expr: 'shock' });
    await S.say('fan_b', '他要换发型了吗？！快去看！', { name: '女学生', expr: 'smile' });
    S.mark('b04b_girls');
    await Promise.all(gs.map((g, i) => S.walk(g, ARC.barber - 6 + i * 6, 143, { speed: 100 }).then(() => S.animate(0.3, (k) => { g.alpha = 1 - k; })).then(() => { g.remove = true; }, G.cancelIgnore)));
    const st = G.world.stage;
    if (P.girlWall) st.obstacles = st.obstacles.filter((o) => o !== P.girlWall);
    P.girlWall = null;
    F().girlsGone = true;
    await S.say('koichi', '（……对不起了，大家。）', { expr: 'shock' });
    S.hint('路通了：往前走，追上间田！', 5);
  }
  function setupArcade(S) {
    const st = G.world.stage;
    ARC.girls.forEach(([x, y], i) => {
      S.spawn(i === 1 ? 'fan_b' : 'fan_a', x, y, { id: 'girl' + (i + 1), facing: -1, name: '女学生', label: '女学生', talk: talkGirl });
    });
    // 女学生围在前面：走不过去（她们走了才拆）
    P.girlWall = { x0: 322, x1: 372, y0: 0, y1: 240 };
    st.obstacles.push(P.girlWall);
    // 间田和表面在老酒铺门口，旁边是两个飙车族和他们的摩托
    T().prop(S, 'motorbike_a', ARC.bikeA[0], ARC.bikeA[1], { id: 'moto_a', frame: 0 });
    T().prop(S, 'motorbike_b', ARC.bikeB[0], ARC.bikeB[1], { id: 'moto_b', frame: 0 });
    S.spawn('biker_a', ARC.bkA[0], ARC.bkA[1], { id: 'biker_a', facing: -1, name: '飙车族A' });
    S.spawn('biker_b', ARC.bkB[0], ARC.bkB[1], { id: 'biker_b', facing: -1, name: '飙车族B' });
    S.spawn('hazamada', ARC.hz[0], ARC.hz[1], { id: 'hazamada', facing: 1, name: '间田' });
    S.spawn('surface', ARC.sf[0], ARC.sf[1], { id: 'surface', facing: 1, name: '表面' });
    st.hotspots.push(
      { id: 'barber', x: ARC.barber, y: 150, r: 26, lx: ARC.barber, ly: 104, label: '理发店', tags: ['sound'], look: lookBarber,
        use: async (S2) => { await S2.say(null, '理发店。门口的转灯一圈一圈地转。'); } },
    );
    st.triggers.push(
      { x0: 270, x1: 330, run: girlsBlock },
      { x0: 362, x1: 960, cond: () => !!F().girlsGone, run: async () => { F().liquor = true; } },
    );
    T().memberTalk({ koichi: async (S2) => { await S2.say('koichi', '回音能把声音贴在东西上……对了，贴到她们想去的地方！'); } });
    T().goal(S, { x: ARC.barber, y: 150, label: '理发店', h: 52, when: () => !!F().girlsSeen, done: () => !!F().girlsGone, every: 15,
      text: '按 Q 换康一，对着理发店按 U：让回音贴一句“仗助君在这边～”' });
    T().goal(S, { x: ARC.liquor, y: 156, label: '老酒铺', when: () => !!F().girlsGone, done: () => !!F().liquor, every: 15, text: '往前走，追上间田！' });
  }

  Object.assign(P, {
    beatGate, setupSchool, schoolIn, beatDoll, afterSegA, ARC, setupArcade,
  });
})();
