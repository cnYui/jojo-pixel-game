// p4_ch2.js 按顺序拆成 3 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch2 || (window.JOJO_PARTS.p4_ch2 = { links: [] });
  const {
    G, T, P4, R, F, now, NAME_TOP, focus, snapTo, stick, free, recallAll, beatCalendar, beatPhone,
    beatBike, beatScam, beatHome, beatMinion, beatGate, setupSchool, schoolIn, beatDoll, afterSegA,
    ARC, setupArcade,
  } = P;

  async function arcadeIn(S) {
    S.party(['josuke', 'koichi'], { leader: 'josuke' });
    await S.setStage('arcade_ch2', { x: 24, y: 158, facing: 1, music: 'tension' });
    S.state('pm', 1);
    S.location('shopping', { y: NAME_TOP });
    S.hint('追上间田和假仗助！', 5);
    // 天色慢慢暗下来（pm 罩色 1 → 1.7）
    T().tick((dt) => { const st = G.world.stage; st.state.pm = Math.min(1.7, (st.state.pm || 1) + dt * 0.006); return false; });
  }
  // 老酒铺门口：间田把汽水洒在摩托上 → 表面打倒飙车族 → 美工刀（喜剧化的小刀片，只比划）
  async function beatLiquor(S) {
    const p = S.player, ko = S.actor('koichi'), hz = S.actor('hazamada'), sf = S.actor('surface');
    const ba = S.actor('biker_a'), bb = S.actor('biker_b'), moto = S.actor('moto_a');
    S.hint(null);
    T().memberTalk({});
    if (p.cid !== 'josuke') G.party.setLeader('josuke', { force: true, silent: true });
    recallAll();
    const jo = S.player;
    if (ko) { ko.follow = null; S.walk(ko, 300, 162, { speed: 70 }).catch(G.cancelIgnore); }
    await S.walk(jo, 330, 156, { speed: 70 });
    S.face(jo, 1);
    focus({ x: 440 });
    // 汽水
    const soda = T().prop(S, 'bottle', hz.x + 6, hz.y + 0.5, { id: 'soda', z: 14 });
    hz.play('point');
    await S.wait(0.3);
    if (soda) { soda.rot = 1.6; await S.arc(soda, ARC.bikeA[0] - 6, ARC.bikeA[1], 6, 0.3, { z1: 18 }); }
    S.sfx('splash', 0.6);
    if (moto) T().setFrame(moto, 1);
    await S.say('hazamada', '这摩托真碍事。', { expr: 'smile' });
    if (soda) soda.remove = true;
    S.face(ba, hz); S.face(bb, hz);
    ba.play('point');
    await S.say('biker_a', '喂！你小子往我车上倒什么？！', { expr: 'rage' });
    await S.say('hazamada', '……表面。');
    // 表面一拳打倒飙车族A，按住飙车族B
    await S.walk(sf, ba.x - 16, ba.y, { speed: 90 });
    S.face(sf, 1);
    sf.play('kick');
    S.sfx('punch_heavy', 0.8); S.shake(3, 0.25);
    S.sfxText('DORA!', ba, { dur: 0.7 });
    await S.arc(ba, 572, 154, 14, 0.4, { anim: 'hurt' });
    S.pose(ba, 'down');
    S.sfx('thud', 0.8);
    sf.play('idle');
    await S.walk(sf, bb.x - 14, bb.y, { speed: 90 });
    S.pose(bb, 'hurt');
    // 美工刀：小小的刀片，只是比划
    const cut = T().prop(S, 'cutter', hz.x + 7, hz.y + 0.5, { id: 'cutter', z: 18 });
    if (cut) stick(cut, hz, 7, 18);
    hz.play('point');
    S.sfx('razor', 0.5, 1.4);
    S.sfxText('咔咔', { wx: hz.x + 8, wy: hz.y, wz: 30 }, { dur: 0.6 });
    await S.say('hazamada', '谁让你们挡路。', { expr: 'rage' });
    await S.say('biker_b', '那、那刀片也太短了吧……', { expr: 'normal' });
    await S.say('hazamada', '闭嘴！', { expr: 'rage' });
    sf.play('kick');
    S.sfx('punch', 0.8);
    await S.arc(bb, 600, 162, 10, 0.4, { anim: 'hurt' });
    S.pose(bb, 'down');
    S.sfx('thud', 0.7);
    if (cut) cut.remove = true;
    hz.play('idle');
    S.face(hz, -1); S.face(sf, -1);
    await S.say('josuke', '间田！', { expr: 'rage' });
    await S.say('hazamada', '……追来了啊。表面，交给你了。', { expr: 'smile' });
    S.walk(hz, 456, 144, { speed: 60 }).catch(G.cancelIgnore);
    await S.walk(sf, 470, 156, { speed: 60 });
    S.face(sf, jo);
    focus(null);
  }
  async function afterSegB(S) {
    const p = S.player, ko = S.actor('koichi');
    if (p.cid !== 'josuke') G.party.setLeader('josuke', { force: true, silent: true });
    recallAll();
    if (ko) { ko.follow = null; S.walk(ko, S.player.x - 26, 162, { speed: 70 }).catch(G.cancelIgnore); }
    S.music('tension', 0.6);
    await S.say('koichi', '他们往道口那边跑了！', { expr: 'shock' });
    await S.say('josuke', '走小巷，抄近路！');
    await S.fadeOut(0.5);
  }

  // ================================================================ 段 B 结尾：道口（康一 U 对着警报灯贴「当当当当」，只有声音）
  const CROSS = { lampL: [112, 84], lampR: [208, 84] };
  async function lookLamp(S, h) {
    if (F().alarm) { await S.say('koichi', '……他们已经走了。'); return; }
    F().alarm = true;
    const at = { wx: h.lx, wy: 150, wz: 150 - h.ly + 6 };
    S.sfxText('当当当当', at, { dur: 2.2 });
    for (let i = 0; i < 8; i++) G.defer(i * 0.3, () => S.sfx('ding', 0.55, i % 2 ? 0.92 : 0.86));
    await S.wait(0.8);
    S.mark('b04b_crossing');
    const hz = S.actor('hazamada'), sf = S.actor('surface');
    if (hz) { hz.play('shock'); S.face(hz, 1); }
    await S.say('hazamada', '火车来了？！……等不了了，绕路！', { expr: 'shock' });
    if (sf) S.walk(sf, -40, 158, { speed: 110, anim: 'run' }).then(() => { sf.remove = true; }, G.cancelIgnore);
    if (hz) await S.walk(hz, -40, 152, { speed: 110, anim: 'run' });
    if (hz) hz.remove = true;
    await S.say('koichi', '（……成功了！他们去绕远路了。）', { expr: 'smile' });
    await S.say('josuke', '干得好，康一！趁现在，我们先去酒店！', { expr: 'smile' });
    F().crossDone = true;
  }
  async function crossingIn(S) {
    await S.setStage('crossing_ch2', { x: 296, y: 158, facing: -1, music: 'tension' });
    S.state('pm', 1.3);
    const p = S.player;
    // 间田和表面从左边跑过来，在道口前面喘气
    const hz = S.spawn('hazamada', -30, 150, { id: 'hazamada', facing: 1, name: '间田' });
    const sf = S.spawn('surface_cut', -46, 158, { id: 'surface', facing: 1, name: '表面' });
    S.walk(sf, 66, 158, { speed: 50, anim: 'run' }).catch(G.cancelIgnore);
    await S.walk(hz, 84, 150, { speed: 50, anim: 'run' });
    await S.until(() => !sf.script);
    hz.play('idle');
    await S.say('hazamada', '呼……呼……过了道口，就是酒店了。', { expr: 'normal' });
    S.face(p, -1);
    await S.say('josuke', '（追上了……可是这样冲过去，表面又会操纵我。）', { expr: 'shock' });
    // 换成康一
    S.setLeader('koichi');
    await S.wait(0.4);
    S.hint('康一的 U：对着警报灯贴字', 8);
    const st = G.world.stage;
    st.hotspots.push(
      { id: 'lamp_r', x: CROSS.lampR[0], y: 150, r: 26, ry: 30, lx: CROSS.lampR[0], ly: CROSS.lampR[1], label: '警报灯', tags: ['sound'], look: lookLamp,
        use: async (S2) => { await S2.say(null, '道口的警报灯。现在没亮。'); } },
      { id: 'lamp_l', x: CROSS.lampL[0], y: 150, r: 26, ry: 30, lx: CROSS.lampL[0], ly: CROSS.lampL[1], label: '警报灯', tags: ['sound'], look: lookLamp },
    );
    T().memberTalk({ josuke: async (S2) => { await S2.say('josuke', '康一，用回音想想办法！'); } });
    T().goal(S, { x: CROSS.lampR[0], y: 150, label: '警报灯', h: 74, delay: 8, every: 15, done: () => !!F().alarm, text: '康一的 U：对着警报灯贴字' });
    // 15 s 没贴：玉美·画外
    const t0 = now();
    T().tick(() => {
      if (F().alarm) return true;
      if (now() - t0 < 15 || S.busy || !G.world.free) return false;
      S.run(async (S2) => { await S2.say('tamami', '大哥，用你的声音骗他！', { name: '玉美（画外）', expr: 'smile' }); }).catch(G.cancelIgnore);
      return true;
    });
  }

  // ================================================================ 段 C：酒店门口（被隔着橱窗操纵，连按 J 抗拒）
  const HOTEL = { jt: [344, 150], sf: [414, 154], hz: [446, 146], jo: 274, ko: [196, 162], endX: 318 };
  async function hotelIn(S) {
    T().memberTalk({});
    if (S.player.cid !== 'josuke') G.party.setLeader('josuke', { force: true, silent: true });
    recallAll();
    await S.setStage('hotel_ch2', { x: 150, y: 156, facing: 1, music: 'tension', fade: false });
    S.state('pm', 1.3);
    const p = S.player, ko = S.actor('koichi');
    if (ko) Object.assign(ko, { x: 120, y: 162, facing: 1, follow: null });
    const jt = S.spawn('jotaro4', HOTEL.jt[0], HOTEL.jt[1], { id: 'jotaro4', facing: 1, name: '空条承太郎' });
    const sf = S.spawn('surface_cut', HOTEL.sf[0], HOTEL.sf[1], { id: 'surface', facing: -1, name: '表面' });
    const hz = S.spawn('hazamada', HOTEL.hz[0], HOTEL.hz[1], { id: 'hazamada', facing: -1, name: '间田' });
    // 镜头钉在地图右半边（左缘 160）：表面和间田站在咖啡店门口（414 / 446），钉在 240 时他俩正好出了画面，
    //   玩家抗拒的时候看不到是谁在操纵仗助。仗助和康一从画面左边走进来
    snapTo({ x: 320 });
    await S.fadeIn(0.6);
    S.location('grand_hotel', { y: NAME_TOP });
    hz.play('smirk');
    S.walk(ko, HOTEL.ko[0], HOTEL.ko[1], { speed: 60 }).catch(G.cancelIgnore);
    await S.walk(p, 240, 156, { speed: 60 });
    await S.say('koichi', '承太郎先生在那里！……可是，间田学长他们怎么已经到了？！', { expr: 'shock' });
    await S.say('surface', '绕远路也比你们快一步哦～', { expr: 'smile' });
    await S.say('surface', '来吧，‘仗助’。走到他背后去。', { expr: 'smile' });
    // 隔着橱窗操纵：仗助手里多了一支笔
    sf.play('point');
    p.hold = true; p.play('point');
    const pen = T().prop(S, 'pen', p.x + 7, p.y + 0.5, { id: 'ch2_pen_c', z: 21 });
    if (pen) stick(pen, p, 7, 21);
    S.sfx('heartbeat', 0.8);
    await S.walk(p, HOTEL.jo, 156, { speed: 30 });
    S.face(p, 1);
    await S.say('josuke', '（又来了……身体自己在动！）', { expr: 'shock' });
    S.face(jt, 1);
    S.mark('b04c_start');
    S.hint('连按 J：抗拒！别让手靠近承太郎！', 6);
    const r = await R().resistRun(S, {
      dur: 6, endX: HOTEL.endX, speed: 8,
      lines: [
        { at: 0.8, run: () => S.emote(ko, '仗助君！别过去！', 2.2) },
        { at: 3.4, run: () => S.emote(ko, '他在橱窗里！', 2.2) },
      ],
    });
    S.hint(null);
    p.hold = true; p.play('point');
    if (!r.held) {
      // 撑不住：承太郎压了压帽檐，按住仗助的手腕
      S.face(jt, p);
      S.pose(jt, 'pose');
      await S.summon(jt, { dur: 0.1, rise: 4 });
      S.standAct(jt, 'block', { dx: -14, z: 4, dur: 1.0 });
      S.sfx('guard', 0.8);
      await S.say('jotaro4', '……', { expr: 'normal' });
      S.recall(jt);
      S.unpose(jt);
    }
    return { pen };
  }

  // ================================================================ 节拍 11 收尾：飙车族、救护车、承太郎、电线上的小影子
  async function beatEnding(S, o) {
    const p = S.player, ko = S.actor('koichi'), jt = S.actor('jotaro4'), sf = S.actor('surface'), hz = S.actor('hazamada');
    // 两个飙车族冲进来：一个把间田撞翻，一个扯住他的领子
    const ba = S.spawn('biker_a', 530, 152, { id: 'biker_a', facing: -1, name: '飙车族A' });
    const bb = S.spawn('biker_b', 556, 160, { id: 'biker_b', facing: -1, name: '飙车族B' });
    S.sfx('skid', 0.7);
    focus({ x: 360 });
    S.walk(bb, hz.x + 22, hz.y + 4, { speed: 120, anim: 'run' }).catch(G.cancelIgnore);
    await S.walk(ba, hz.x + 12, hz.y, { speed: 130, anim: 'run' });
    S.mark('ch2_bikers');
    S.sfx('punch_heavy', 0.8); S.shake(3, 0.25);
    S.pose(hz, 'knocked');
    S.sfxText('砰', hz, { dur: 0.6 });
    await S.say('biker_a', '就是这小子！弄脏我们摩托的家伙！', { expr: 'rage' });
    bb.play('point');
    await S.say('biker_b', '还拿美工刀吓唬人？跟我们走一趟！', { expr: 'rage' });
    await S.say('hazamada', '等、等一下！表面——', { expr: 'shock' });
    // 表面变回木偶，啪嗒倒在地上；仗助的手松开了，笔掉在地上
    S.flash(0.12, 0.4, '#e8c890');
    S.sfx('doll_voice', 0.5); S.sfx('thud', 0.6);
    const doll = S.spawn('surface_doll', sf.x, sf.y, { id: 'surface_doll2', facing: -1, name: '表面' });
    sf.remove = true;
    S.pose(doll, 'fall');
    if (o && o.pen) { o.pen.remove = true; }
    const pen2 = T().prop(S, 'pen', p.x + 7, p.y + 0.5, { id: 'pen_drop', z: 21 });
    if (pen2) S.arc(pen2, p.x + 12, p.y + 2, 4, 0.3, { z1: 0, spin: 2 }).catch(G.cancelIgnore);
    p.hold = false; p.play('idle');
    S.unpose(p);
    // 画面外一阵乱响 → 救护车开过画面
    S.unpose(hz);
    S.walk(ba, 560, 150, { speed: 90 }).catch(G.cancelIgnore);
    S.walk(hz, 560, 148, { speed: 90 }).catch(G.cancelIgnore);
    await S.walk(bb, 570, 158, { speed: 90 });
    for (const a of [ba, bb, hz]) a.remove = true;
    for (let i = 0; i < 5; i++) G.defer(0.2 + i * 0.16, () => { S.sfx(i % 2 ? 'punch' : 'thud', 0.5); S.shake(1, 0.12); });
    await S.wait(1.2);
    const amb = T().prop(S, 'ambulance', -40, 174, { id: 'ambulance' });
    if (amb) { amb.frozen = null; amb.hold = false; }
    S.sfx('sub_alarm', 0.5, 1.2); S.sfx('car_engine', 0.6);
    focus({ x: 240 });
    if (amb) await S.animate(2.2, (k) => { amb.x = G.lerp(-40, 540, k); });
    else await S.wait(1.2);
    if (amb) amb.remove = true;
    S.mark('ch2_ambulance');
    await S.narrate('间田学长被送进了医院。听说要住一个月。', { pos: 'top' });
    // 承太郎
    S.music('victory', 0.8);
    S.face(jt, p); S.face(p, jt);
    if (ko) { await S.walk(ko, p.x - 30, 162, { speed: 60 }); S.face(ko, 1); }
    await S.say('jotaro4', '……原来是这么回事。');
    await S.say('josuke', '承太郎先生，你差点就被我……被那个假的我捅了。', { expr: 'shock' });
    await S.say('jotaro4', '你握着笔走过来的时候，手在抖。');
    await S.say('jotaro4', '真想害我的人，手是不会抖的。');
    await S.say('koichi', '玉美、间田学长……为什么替身使者一个接一个地冒出来？');
    await S.say('jotaro4', '替身使者和替身使者，迟早会碰到一起。');
    S.pose(jt, 'pose');
    await S.say('jotaro4', '就像有什么东西在把他们拉向彼此。');
    S.unpose(jt);
    if (pen2) pen2.remove = true;
    if (doll) doll.remove = true;
    await S.fadeOut(0.7);
    focus(null);
    // 镜头摇到画面外：远处道口那边的电线上，蹲着一个发光的小影子，眨了一下就钻进了电线
    await S.setStage('crossing_ch2', { x: 160, y: 160, music: null, fade: false });
    S.state('pm', 1.6);
    p.visible = false;
    for (const m of G.party.members) m.visible = false;
    snapTo({ x: 160 });
    const W0 = [150, 72];
    const glow = T().prop(S, 'wire_glow', W0[0], 150, { id: 'wire_glow', z: 150 - W0[1] });
    if (glow) { glow.frozen = null; glow.hold = false; }
    await S.fadeIn(0.8);
    S.sfx('wind', 0.3);
    await S.zoom(2.6, W0[0], W0[1] - 4, 0.8);
    await S.wait(0.6);
    if (glow) {
      // 眨一下
      glow.alpha = 0.2; await S.wait(0.12); glow.alpha = 1; await S.wait(0.5);
      S.mark('ch2_wire');
      S.sfx('blip', 0.5, 1.6);
      const z0 = glow.z;
      await S.animate(0.5, (k) => { glow.x = W0[0] + 18 * k; glow.z = z0 + 2 * k; glow.alpha = 1 - k; glow.scale = 1 - 0.5 * k; });
      glow.remove = true;
    } else S.mark('ch2_wire');
    await S.wait(0.6);
    await S.zoom(1, null, null, 0.3);
    S.stopMusic(0.6);
    await S.tbc({ hold: 2.0 });
    S.mark('ch2_tbc');
  }

  // ================================================================ 第2章主流程
  G.STORY.ch2 = async function (S) {
    if (T().resetCounters) T().resetCounters();
    P4().clearOverlays();
    R().dropLocks();
    P.girlWall = null;
    await S.chapterCard('ch2');
    S.party(['josuke'], { leader: 'josuke' });
    // 节拍 1–5（过场）→ 第 3 战 → 收尾 → 玉美投降 → 节拍 6
    await S.run(async (S2) => {
      await beatCalendar(S2);
      await beatPhone(S2);
      await beatBike(S2);
      await beatScam(S2);
      await beatHome(S2);
      S2.mark('b03_start');
      await R().fightTamami(S2);
      await R().tamamiFinale(S2);
      await beatMinion(S2);
      R().dropLocks();
      await beatGate(S2);
    }, { keepLocked: true });
    // 节拍 7 学校自由走动：康一 U 听储物柜 → E 打开间田的柜子
    await S.run(async (S2) => { await schoolIn(S2); setupSchool(S2); });
    free(S);
    await S.until(() => !!F().lockerOpen && !S.busy);
    // 节拍 8 → 第 4 战段 A → 节拍 9
    await S.run(async (S2) => {
      await beatDoll(S2);
      S2.mark('b04a_start');
      await R().fightSurfaceA(S2);
      await afterSegA(S2);
    }, { keepLocked: true });
    // 段 B：商店街自由走动（康一 U 引开女学生）→ 老酒铺门口
    await S.run(async (S2) => { await arcadeIn(S2); setupArcade(S2); });
    free(S);
    await S.until(() => !!F().liquor && !S.busy);
    await S.run(async (S2) => {
      await beatLiquor(S2);
      await R().fightSurfaceB(S2);
      await afterSegB(S2);
    }, { keepLocked: true });
    // 道口：康一 U 对着警报灯贴字
    await S.run(crossingIn);
    free(S);
    await S.until(() => !!F().crossDone && !S.busy);
    // 段 C → 节拍 11 → To Be Continued
    await S.run(async (S2) => {
      await S2.fadeOut(0.5);
      const o = await hotelIn(S2);
      await beatEnding(S2, o);
    }, { keepLocked: true });
  };
  // 整章测试（tools/dev/p4_play.js）对照的剧情标记：打一遍下来这些都要出现，缺了就算没通过
  G.STORY.ch2.marks = ['ch2_calendar', 'ch2_phone', 'ch2_bike', 'ch2_lock_koichi', 'ch2_scam_broken', 'ch2_home', 'ch2_hatch', 'b03_start',
    'b03_trust', 'ch2_minion', 'ch2_gate', 'ch2_photo', 'ch2_school', 'ch2_listen', 'ch2_doll', 'b04a_start', 'b04a_pen', 'ch2_call',
    'ch2_yukako', 'b04b_girls', 'b04b_bottle', 'b04b_crossing', 'b04c_start', 'ch2_bikers', 'ch2_ambulance', 'ch2_wire', 'ch2_tbc'];
})();
