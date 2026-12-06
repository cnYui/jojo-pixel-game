// p4_ch1.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch1 || (window.JOJO_PARTS.p4_ch1 = { links: [] });
  const {
    G, T, P4, CH1, F, now, KO_MSG, ensureCast, place, focus, snapTo, AN, egg, beatCalendar, beatGate,
    beatArrow, beatAfterHand, setupYardFree, beatHall,
  } = P;

  // ================================================================ 节拍 7 蛋、形兆的命令
  async function beatEgg(S) {
    const p = S.player, ko = S.actor('koichi');
    S.state('holes', 1);
    focus(null);
    await S.say('keicho', '哼。走廊挡不住你……那就换个地方。', { name: '形兆（拱门里）' });
    await S.say('keicho', '让我看看，那个小鬼会觉醒成什么。', { name: '形兆（拱门里）' });
    // 康一身上一亮，胸口冒出一颗带花纹的蛋
    S.face(ko, 1);
    S.flash(0.15, 0.5, '#e8ffd0');
    S.sfx('sparkle', 0.9);
    const e = egg(S, ko.x + 6, ko.y + 1, 22);
    S.mark('ch1_egg');
    if (e) await S.animate(0.5, (k) => { e.z = 22 - 22 * k * k; });
    await S.say('koichi', '这是……什么？', { expr: 'shock' });
    // 仗助一脚把蛋踢开，站到康一前面
    await S.walk(p, ko.x + 16, ko.y, { speed: 70 });
    S.face(p, -1);
    p.play('kick');
    S.sfx('whoosh', 0.7);
    if (e) await S.animate(0.5, (k) => { e.x = G.lerp(ko.x + 6, ko.x - 40, k); e.z = 18 * Math.sin(Math.PI * k); });
    await S.say('josuke', '别碰它。不管那是什么，等这边打完再说。');
    S.face(p, 1);
    await S.say('josuke', '康一，躲到我后面。');
    await S.fadeOut(0.5);
    if (e) { if (e.remove !== undefined && e.cid) e.remove = true; else S.unprop(e); }
  }
  async function beatStairs(S) {
    const p = S.player;
    await S.setStage('stairs_ch1', { x: 250, y: 160, facing: 1, music: 'battle', fade: false });
    const ko = S.actor('koichi');
    if (ko) { ko.follow = null; Object.assign(ko, { x: 214, y: 162, facing: 1 }); }
    const kc = S.spawn('keicho', 400, 80, { id: 'keicho', facing: -1, name: '虹村形兆' });
    kc.shadow = false;
    snapTo({ x: 320 });
    await S.fadeIn(0.5);
    kc.play('point');
    await S.say('keicho', '先打腿，再打手，最后打头。', { expr: 'rage' });
    await S.say('keicho', '……按这个顺序，全军进攻。');
    S.mark('ch1_order');
    focus(null);
    void p;
  }

  // ================================================================ 节拍 8 形兆倒下
  async function beatKeichoDown(S) {
    const p = S.player, kc = S.actor('keicho'), ko = S.actor('koichi');
    S.state('holes', 1);
    if (kc) { kc.team = 'npc'; kc.brain = null; S.pose(kc, 'hurt'); await S.wait(0.4); S.pose(kc, 'sit'); }
    S.mark('ch1_keicho_down');
    await S.say('keicho', '……被我自己的导弹。', { expr: 'shock' });
    await S.say('josuke', '箭在哪？交出来，我把它毁掉。');
    if (ko) { S.face(ko, 1); await S.say('koichi', '仗助君，楼上……阁楼里有声音。', { expr: 'shock' }); }
    S.sfx('creak', 0.6);
    await S.fadeOut(0.5);
    void p;
  }

  // ================================================================ 节拍 9–10 阁楼的父亲、往事
  async function beatAttic(S) {
    const p = S.player, an = AN('nijimura_attic');
    const box = an.box || [219, 146];
    await S.setStage('attic_ch1', { x: 52, y: 160, facing: 1, music: null, fade: false });
    S.state('spark', 0);
    S.stopMusic(0.4);
    const ko = S.actor('koichi');
    if (ko) { ko.follow = null; Object.assign(ko, { x: 36, y: 166, facing: 1, visible: true }); }
    const dad = S.spawn('nijimura_dad', box[0] - 8, 152, { id: 'dad', facing: 1, name: '？？？' });
    T().prop(S, 'photo_torn', box[0] + 4, 150, { id: 'scraps', frame: 0 });
    snapTo({ x: 160 });
    await S.fadeIn(0.6);
    S.sfx('heartbeat', 0.4);
    await S.wait(0.6);
    await S.walk(p, 110, 158, { speed: 40 });
    S.mark('ch1_father');
    S.sfxText('呜……', dad, { dur: 1.0 });
    await S.say('koichi', '怪、怪物……！', { expr: 'shock' });
    S.music('sad', 0.8);
    const kc = place(S, 'keicho', 40, 152, 1);
    S.unpose(kc);
    await S.walk(kc, 74, 152, { speed: 40 });
    await S.say('keicho', '别碰他。……那是我爸。');
    // 往事：黑底剪影 + 形兆的旁白
    const sil = T().show(S, { bg: '#060a08', parts: [
      { kind: 'sprite', cid: 'nijimura_dad', anim: 'idle', x: 150, y: 150, scale: 3 },
    ] });
    await S.title('ch1_past', { y: 70 });
    await S.narrate('十年前，家里欠了很多债。老爸替一个叫 DIO 的人做事，换来了钱。', { pos: 'top' });
    await S.narrate('DIO 往他身体里种了一样东西。', { pos: 'top' });
    await S.narrate('后来 DIO 死了，那东西在老爸身体里失控了。他变成了这样，记不得我们，也死不了。', { pos: 'top' });
    S.mark('ch1_past');
    await S.narrate('所以我到处用箭射人，找一个替身能杀死他的人。……让他解脱。', { pos: 'top' });
    sil.close();
  }

  // ================================================================ 节拍 11 自由走动 C：全家福
  async function fixPhoto(S) {
    if (F().ch1Photo) { await S.say('josuke', '……已经拼好了。'); return; }
    F().ch1Photo = true;
    const sc = S.actor('scraps'), dad = S.actor('dad'), an = AN('nijimura_attic');
    const box = an.box || [219, 146];
    S.sfx('whoosh', 0.6);
    for (let i = 0; i < 8; i++) S.fx('sparkles', { x: box[0] - 10 + i * 3, y: 138 - (i % 3) * 4, n: 2, radius: 4, colour: '#f4ecd8', period: 0.4, size: 2 }, { life: 0.6 });
    if (sc) sc.remove = true;
    P4().fixGlow(S, box[0], 136, { n: 9, r: 14 });
    await S.wait(0.5);
    await S.photo({ image: 'props/photo_family', hold: 1.8 });
    S.mark('ch1_photo');
    if (dad) { dad.play('hug'); S.sfxText('……呜', dad, { dur: 1.0 }); }
    await S.wait(0.6);
    await S.say('josuke', '他一直想拼回来的，是这个。');
    await S.say('josuke', '与其找人杀他，不如找个能治好他的人吧。');
    await S.say('josuke', '我的替身治不好他……可总会有办法的。');
    await S.say('keicho', '……');
  }
  function setupAtticFree(S) {
    const st = G.world.stage, an = AN('nijimura_attic'), box = an.box || [219, 146];
    st.hotspots.push(
      { id: 'box', x: box[0], y: 152, r: 18, label: '木箱', tags: ['fix'], fx: box[0], fy: 136,
        use: async (S2) => { await S2.say(null, '箱子里是一堆撕碎的纸片。父亲每天都在拼它。'); if (!F().ch1BoxHint) { F().ch1BoxHint = true; S2.hint('按 U：让疯狂钻石把碎纸修好', 5); } },
        look: fixPhoto },
      { id: 'window', x: (an.window || [160])[0], y: 152, r: 16, label: '小圆窗', use: async (S2) => { await S2.say(null, '外面的天开始暗了。'); } },
      { id: 'trunk', x: (an.trunk || [138])[0], y: 152, r: 14, label: '旧皮箱', use: async (S2) => { await S2.say(null, '皮箱上落满了灰。'); } },
    );
    const dad = S.actor('dad');
    if (dad) { dad.label = '父亲'; dad.talk = async (S2) => { await S2.say(null, '他背对着我们，一直在翻那只箱子。'); }; }
    const kc = S.actor('keicho');
    if (kc) { kc.label = '形兆'; kc.talk = async (S2) => { await S2.say('keicho', '……那堆纸，他拼了十年也没拼好。'); }; }
    T().goal(S, { x: box[0], y: 152, label: '木箱', delay: 20, every: 15, done: () => !!F().ch1Photo, text: '父亲在翻的那只木箱：走过去按 U' });
  }

  // ================================================================ 节拍 12 辣妹、形兆被拉进电线
  async function beatChili(S) {
    const p = S.player, kc = S.actor('keicho'), an = AN('nijimura_attic');
    const out = an.outlet || [262, 118];
    await S.say('josuke', '箭呢？');
    const ok = place(S, 'okuyasu', 40, 150, 1);
    const bow = T().prop(S, 'bow_arrow', ok.x + 6, ok.y + 0.5, { id: 'bow', z: 12 });
    T().tick(() => { if (!bow || bow.remove || ok.remove) return true; bow.x = ok.x + ok.facing * 6; bow.y = ok.y + 0.5; return false; });
    await S.walk(ok, 150, 152, { speed: 70 });
    S.face(ok, 1);
    await S.say('okuyasu', '在、在我这儿。哥，这次就听他的吧！', { name: '亿泰', expr: 'shock' });
    S.face(kc, ok);
    await S.say('keicho', '把箭给我！', { expr: 'rage' });
    await S.say('okuyasu', '不给！老爸都那样了，你还要射多少人？！', { name: '亿泰', expr: 'rage' });
    // 插座“啪”地冒出电火花，一道黄光沿电线窜出来，一只发光的手伸向箭
    S.state('spark', 1);
    S.stopMusic(0.2);
    S.sfx('thunder', 0.6); S.sfx('crossfire', 0.4);
    S.fx('lightning', { x0: out[0], y0: out[1], x1: ok.x + 8, y1: ok.y - 14, colour: '#ffe060' }, { life: 0.5 });
    S.flash(0.1, 0.6, '#fff4a0');
    S.mark('ch1_spark');
    await S.wait(0.4);
    // 形兆推开亿泰
    await S.walk(kc, ok.x + 4, ok.y, { speed: 120 });
    S.face(kc, 1);
    await S.say('keicho', '亿泰，让开！', { expr: 'rage' });
    S.arc(ok, ok.x - 40, 158, 10, 0.35, { anim: 'hurt' }).catch(G.cancelIgnore);
    bow.remove = true;
    // 电光吞住形兆：白光、电弧、剪影被拉长、钻进插座
    kc.tint = { color: '#120a04', k: 1 };
    for (let i = 0; i < 6; i++) G.defer(i * 0.12, () => { S.fx('lightning', { x0: out[0], y0: out[1], x1: kc.x + (i % 2 ? 6 : -6), y1: kc.y - 10 - i * 3, colour: '#ffe060' }, { life: 0.25 }); S.sfx('crossfire', 0.3); });
    S.flash(0.6, 0.8, '#fffbe0');
    S.shake(3, 0.8);
    await S.wait(0.5);
    const x0 = kc.x, y0 = kc.y;
    await S.animate(0.7, (k) => { kc.x = G.lerp(x0, out[0], k * k); kc.y = G.lerp(y0, out[1] + 30, k * k); kc.z = 30 * k * k; kc.scale = 1 - 0.8 * k; kc.alpha = 1 - k * 0.6; });
    kc.remove = true;
    S.flash(0.3, 1, '#ffffff');
    S.sfx('thunder', 0.9);
    S.mark('ch1_keicho_gone');
    await S.wait(0.8);
    await S.say('rhcp', '我叫辣妹。箭我拿走了……这里也不会再有人用它了。', { name: '电线里的声音' });
    S.fx('lightning', { x0: out[0], y0: out[1], x1: out[0] - 4, y1: out[1] + 10, colour: '#ffe060' }, { life: 0.3 });
    S.sfx('crossfire', 0.4);
    await S.wait(0.4);
    S.state('spark', 0);
    await S.wait(0.6);
    // 节拍 13 亿泰入队
    S.music('sad', 1.0);
    await S.walk(ok, out[0] - 30, 156, { speed: 50 });
    S.face(ok, 1);
    S.pose(ok, 'sit');
    await S.say('okuyasu', '……哥。', { name: '亿泰' });
    await S.walk(p, ok.x - 18, 158, { speed: 40 });
    S.face(p, 1);
    await S.wait(0.6);
    await S.say('okuyasu', '我脑子不好使，不知道接下来该干什么。', { name: '亿泰' });
    await S.say('josuke', '那就先跟我们一起。把那个电线里的家伙找出来。');
    S.unpose(ok);
    S.face(ok, -1);
    await S.say('okuyasu', '……嗯。', { name: '亿泰' });
    const canLead = !!(G.KITS && G.KITS.okuyasu);
    S.party(canLead ? ['josuke', 'okuyasu', 'koichi'] : ['josuke', 'koichi', 'okuyasu'], { leader: 'josuke' });
    S.leadable('koichi', false, { msg: KO_MSG });
    if (!canLead) S.leadable('okuyasu', false, { msg: '亿泰：「……让我先静一静。」' });
    S.mark('ch1_okuyasu_join');
    await S.fadeOut(0.8);
  }

  // ================================================================ 节拍 14 回家路上
  async function beatHome(S) {
    const p = S.player;
    await S.setStage('yard_ch1', { x: 200, y: 158, facing: -1, music: 'sad', fade: false });
    S.state('pm', 1); S.state('gate', 1); S.state('pots_gone', 0);
    const ko = S.actor('koichi'), ok = S.actor('okuyasu');
    if (ko) { ko.follow = null; Object.assign(ko, { x: 160, y: 164, facing: -1, visible: true }); }
    if (ok) { ok.follow = null; Object.assign(ok, { x: 236, y: 154, facing: -1, visible: true }); }
    snapTo({ x: 160 });
    await S.fadeIn(0.8);
    await S.title('ch1_home', { y: 110 });
    await S.narrate('那天回家的路上，天已经快黑了。', { pos: 'top' });
    if (ko) {
      const e = egg(S, ko.x - 8, ko.y + 1, 3);           // 抱在胸前（蛋有 18×21，比头大）
      S.sfx('sparkle', 0.4);
      await S.say('koichi', '……我是不是也，变得和他们一样了？');
      // 蛋的特写（蛋上的花纹微微一亮）
      await S.zoom(2.6, ko.x - 8, ko.y - 14, 0.4);
      S.fx('glint', { x: ko.x - 8, y: ko.y - 16, size: 6 }, { life: 0.5 });
      S.sfx('glint', 0.6);
      await S.wait(1.2);
      await S.zoom(1, null, null, 0.3);
      void e;
    }
    S.stopMusic(0.6);
    await S.tbc({ hold: 2.0 });
    S.mark('ch1_tbc');
    void p;
  }

  // ================================================================ 第1章主流程
  G.STORY.ch1 = async function (S) {
    if (T().resetCounters) T().resetCounters();
    P4().clearOverlays();
    ensureCast();
    await S.chapterCard('ch1');
    S.party(['josuke', 'koichi'], { leader: 'josuke' });
    S.leadable('koichi', false, { msg: KO_MSG });
    await S.run(async (S2) => {
      await beatCalendar(S2);
      await beatGate(S2);
      await beatArrow(S2);
      await CH1().fightOkuyasu(S2);
      await beatAfterHand(S2);
    }, { keepLocked: true });
    // 节拍 5 前院自由走动 A（康一不在队里：被拖进屋了）
    S.leave('koichi', { drop: true });
    setupYardFree(S);
    await S.run(async (S2) => { S2.hint('E 调查　U 疯狂钻石　走到正门进屋', 6); });
    await S.until(() => !!F().ch1Door && !S.busy);
    Object.assign(G.STAGES.yard_ch1, { hotspots: [], npcs: [], triggers: [] });
    await S.run(async (S2) => {
      await beatHall(S2);
      await CH1().fightCompanyA(S2);
      await beatEgg(S2);
      await beatStairs(S2);
      await CH1().fightCompanyB(S2);
      await beatKeichoDown(S2);
      await beatAttic(S2);
    }, { keepLocked: true });
    // 节拍 11 自由走动 C：全家福
    setupAtticFree(S);
    await S.run(async (S2) => { S2.hint('父亲在翻的那只木箱……', 5); });
    const t11 = now();
    await S.until(() => (F().ch1Photo || now() - t11 > 60) && !S.busy);
    if (!F().ch1Photo) await S.run(fixPhoto, { keepLocked: true });
    Object.assign(G.STAGES.attic_ch1, { hotspots: [], npcs: [], triggers: [] });
    await S.run(async (S2) => {
      await beatChili(S2);
      await beatHome(S2);
    }, { keepLocked: true });
  };
  G.STORY.ch1.marks = ['ch1_calendar', 'ch1_gate', 'ch1_arrow', 'ch1_pot_hit', 'ch1_okuyasu_down', 'ch1_jotaro_call', 'ch1_enter', 'ch1_okuyasu_shot',
    'ch1_koichi_pulled', 'ch1_koichi_healed', 'ch1_wave_clear', 'ch1_egg', 'ch1_order', 'ch1_debris_fixed', 'ch1_keicho_down', 'ch1_father',
    'ch1_past', 'ch1_photo', 'ch1_spark', 'ch1_keicho_gone', 'ch1_okuyasu_join', 'ch1_tbc'];
})();
