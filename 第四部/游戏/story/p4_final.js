// p4_final.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_final || (window.JOJO_PARTS.p4_final = { links: [] });
  const {
    G, T, P4, R, now, uiNow, NAME_TOP, C, calendar, place, focus, snapTo, spawnKira, blackCard,
    beatCalendar, beatCorner, beatAfterA, beatHayatoBomb, beatHouse, afterB, beatStreet,
    beatSurround, beatAmbulance,
  } = P;

  // 段 E：康一（ACT3 FREEZE）→ 承太郎（白金之星·世界）。目标段，不会输
  async function segE(S) {
    const kira = S.actor('kira'), ko = S.actor('koichi'), jt = S.actor('jotaro4'), pm = S.actor('paramedic');
    S.stopMusic(0.6);
    S.ambient('heartbeat_loop', 0.4);
    focus({ x: kira.x });
    // 1. 吉良的手慢慢抬起：身边一圈红圈在缩
    let ringT0 = uiNow(), ringDur = 3, ringOn = true;
    const rh = P4().overlay((g) => {
      if (!ringOn || !kira || kira.remove) return;
      const u = Math.min(1, (uiNow() - ringT0) / ringDur), at = G.cam.w2u(kira.x, kira.y - 18, 0), r = 60 * (1 - u) + 10;
      g.save(); g.fillStyle = '#ff3040';
      for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; g.fillRect(Math.round(at.x + Math.cos(a) * r) - 1, Math.round(at.y + Math.sin(a) * r * 0.8) - 1, 3, 3); }
      g.restore();
    }, { z: 2 });
    S.face(ko, kira);
    await S.say('koichi', '（他的手……在往“开关”那边抬！）', { expr: 'shock' });
    for (let tries = 0; ; tries++) {
      ringT0 = uiNow();
      const r = await S.press({ key: 'special', window: ringDur, label: '按 U：回音 ACT3！' });
      if (r !== 'miss' || tries >= 3) break;
      ringDur = 4.5;
      await S.say('koichi', '（还来得及……再来！）', { expr: 'shock' });
    }
    ringOn = false; rh.close();
    if (ko.setStand) ko.setStand(C('echoes3'));
    // QTE 直接召唤 ACT3，不经过 combat.special，沿用既有名条补齐名称。
    G.jpFx.showSkill({title:'koichi_act3'}, ko);
    await S.summon(ko, { dur: 0.15, rise: 6 });
    S.standCard(R().card('standcards', 'echoes3'), { y: NAME_TOP });
    S.standAct(ko, 'punch', { dx: 30, z: 6, dur: 0.8 });
    S.sfx('punch_heavy', 1); S.sfx('thud', 0.9);
    S.sfxText('3 FREEZE！', kira, { dur: 1.2 });
    S.shake(4, 0.4);
    S.fx('sparkles', { x: kira.x, y: kira.y - 4, n: 10, radius: 18, colour: '#ffd040', period: 0.4, size: 3 }, { life: 1.0 });
    S.pose(kira, 'down');
    S.mark('b19e_freeze');
    await S.say(C('kira'), '……放开！这点重量——', { expr: 'rage', actor: kira });
    // 2. 维持重量：连按 J 6 s（按得慢不会输，只是多演两句）
    const ok = await S.mash({ need: 30, time: 6, label: '连按 J：维持重量！' });
    if (!ok) { S.unpose(kira); await S.say(C('kira'), '（手……抬起来了……）', { expr: 'smile', actor: kira }); S.pose(kira, 'down'); S.sfx('thud', 0.8); }
    await S.say('koichi', '承太郎先生！！', { expr: 'rage' });
    // 3. 承太郎：时停
    for (let tries = 0; ; tries++) {
      const r = await S.press({ key: 'special', window: 2.5, label: '按 U：白金之星·世界！' });
      if (r !== 'miss' || tries >= 3) break;
    }
    const ts = S.timestop(jt, { tint: 'blue', sfx: 'timestop_sp', burst: 0.4, dur: 2.4, resume: 0.36, words: false, lines: { start: 'jotaro_ts', end: 'jotaro_resume' } });
    await S.until(() => !G.time.active || G.time.phase === 'stopped');
    S.mark('b19e_timestop');
    jt.x = kira.x + 22; jt.y = kira.y; jt.facing = -1;
    S.standAct(jt, 'rush', { dx: 18, z: 4, hold: true, jitter: 1 });
    const t0 = uiNow();
    const tk = setInterval(() => { if (uiNow() - t0 > 2) clearInterval(tk); else S.sfx('punch', 0.4); }, 90);
    await S.mash({ need: 14, time: 1.6, label: '连按 J：欧拉欧拉！' });
    clearInterval(tk);
    S.standAct(jt, 'punch', { dx: 22, z: 4, dur: 0.5 });
    S.sfx('punch_heavy', 1);
    await ts;
    S.sfxText('ORA!', kira, { dur: 0.9 });
    S.shake(5, 0.4);
    S.unpose(kira);
    if (pm) S.walk(pm, pm.x + 40, pm.y, { speed: 120 }).catch(G.cancelIgnore);
    await S.arc(kira, 682, 150, 30, 0.6, { anim: 'hurt' });
    S.pose(kira, 'down');
    S.sfx('thud', 1);
    await S.wait(0.4);
    // 救护车倒车 → 黑屏 + 刹车声（克制：不演）
    S.state('ambulance', 2);
    S.sfx('car_engine', 0.8);
    await S.wait(0.7);
    S.ambient(null);
    await S.fadeOut(0.15);
    S.sfx('skid', 1);
    await S.wait(1.4);
  }

  // ================================================================ 节拍 7 冷色的小路：吉良的最后
  async function beatAlleyCold(S) {
    const p = S.player;
    S.leave(C('hayato'), { drop: true });
    await S.setStage('alley_fin', { x: 30, y: 150, facing: 1, music: null, fade: false });
    p.visible = false;
    for (const m of G.party.members) if (m !== p) m.visible = false;
    const kira = spawnKira(S, 200, 152, 1);
    const rm = S.spawn(C('reimi'), 300, 152, { id: 'reimi', name: '杉本铃美', facing: 1 });
    const ar = S.spawn(C('arnold'), 318, 156, { id: 'arnold', name: '阿诺德', facing: 1 });
    S.pose(ar, 'sit');
    snapTo({ x: 250 });
    S.flash(0.8, 1, '#ffffff');
    await S.fadeIn(0.4);
    S.ambient('clock_tick', 0.3);
    S.mark('fin_alley');
    await S.say(C('kira'), '……成功了。时间倒回去了。', { expr: 'smile', actor: kira });
    S.emote(kira, '……？', 1.2);
    await S.narrate('他看了看手表。秒针一动不动。', { pos: 'top' });
    S.ambient(null);
    S.music('sad', 1.0);
    S.nameCard(R().card('namecards', 'reimi'), { y: NAME_TOP });
    await S.say(C('reimi'), '你已经死了，吉良吉影。', { actor: rm });
    await S.say(C('kira'), '……什么？', { expr: 'shock', actor: kira });
    // 回忆：剪影三格（黑底）
    const ghost = (cid, anim, x, y, flip) => ({ kind: 'sprite', cid, anim, x, y, flip, alpha: 0.55 });
    const fl = T().show(S, { bg: '#16141c', parts: [ghost(C('kira'), 'down', 150, 150), ghost(C('echoes3'), 'punch', 176, 132, true)] });
    S.sfx('thud', 0.6);
    await S.wait(0.9);
    fl.parts.length = 0; fl.parts.push(ghost('jotaro4', 'pose', 190, 150, true), ghost(C('kira'), 'hurt', 130, 146));
    S.sfx('punch_heavy', 0.6);
    await S.wait(0.9);
    fl.parts.length = 0;
    S.sfx('car_engine', 0.5);
    await S.wait(0.6);
    S.sfx('skid', 0.7);
    await S.wait(0.6);
    fl.close();
    await S.say(C('reimi'), '急救员只知道你的名字。她没有看见你的脸。', { actor: rm });
    await S.say(C('kira'), '那又怎样……我只是想过安静的日子。你回头看看我。', { expr: 'rage', actor: kira });
    await S.walk(kira, 284, 152, { speed: 50 });
    // 阿诺德咬住他的袖子一甩
    S.unpose(ar);
    S.pose(ar, 'bite');
    S.sfx('dog_bark', 0.9);
    S.sfxText('汪！', ar, { dur: 0.8 });
    S.face(kira, -1);
    await S.wait(0.5);
    S.mark('fin_hands');
    // 小路深处的一群手的影子
    const t0 = uiNow();
    const hands = P4().overlay((g) => {
      const u = Math.min(1, (uiNow() - t0) / 1.6), at = G.cam.w2u(kira.x, kira.y, 0);
      g.save(); g.fillStyle = 'rgba(8,4,16,0.85)';
      for (let i = 0; i < 9; i++) {
        const y = at.y - 120 + i * 16, len = 40 + 300 * u * (0.6 + 0.4 * Math.sin(i * 1.7));
        const x0 = Math.max(0, at.x - len);
        g.fillRect(x0, y, len, 7);
        g.fillRect(x0 + len - 4, y - 4, 10, 14);
        for (let k = 0; k < 4; k++) g.fillRect(x0 + len + 4, y - 4 + k * 4, 8, 2);
      }
      g.restore();
    }, { z: 2 });
    await S.say(C('kira'), '等等——我——', { expr: 'shock', actor: kira });
    await S.walk(kira, -20, 152, { speed: 140, backward: true });
    kira.remove = true;
    await S.fadeOut(0.6);
    hands.close();
    rm.remove = true; ar.remove = true;
  }

  // ================================================================ 节拍 8 天亮的小路：铃美和阿诺德
  async function beatAlleyDawn(S) {
    const p = S.player, oc = C('okuyasu');
    await S.setStage('alley_fin', { bg: 'ghost_alley_dawn', x: 150, y: 154, facing: 1, music: 'sad', fade: false });
    p.visible = true;
    Object.assign(p, { x: 150, y: 156, facing: 1 });
    const ko = place(S, 'koichi', 190, 158, 1);
    const jt = place(S, 'jotaro4', 100, 150, 1);
    const ok = place(S, oc, 124, 162, 1);
    const rh = S.spawn(C('rohan'), 170, 148, { id: 'rohan', facing: 1 });
    const rm = S.spawn(C('reimi'), 300, 152, { id: 'reimi', facing: -1 });
    const ar = S.spawn(C('arnold'), 318, 156, { id: 'arnold', facing: -1 });
    snapTo({ x: 220 });
    await S.fadeIn(0.8);
    await S.say(C('reimi'), '谢谢你们。十五年了，我终于可以走了。', { expr: 'smile', actor: rm });
    await S.say('koichi', '铃美小姐……');
    await S.say(C('reimi'), '康一君，你一开始就相信我的话。', { expr: 'smile', actor: rm });
    await S.say(C('rohan'), '……那时候我没能救你。这次总算还上了。', { actor: rh });
    await S.say('josuke', '替我们跟良平爷爷问个好。');
    await S.say(oc, '要是在那边看到我哥，跟他说我过得挺好。', { expr: 'smile' });
    S.pose(jt, 'pose');
    await S.say('jotaro4', '……一路走好。');
    S.unpose(jt);
    // 化成光升上天
    S.sfx('sparkle', 1);
    S.fx('sparkles', { x: 308, y: 130, n: 14, radius: 24, colour: '#fff4c0', period: 0.5, size: 3 }, { life: 2.4 });
    if (ar) S.pose(ar, 'idle');
    await S.animate(2.0, (k) => { for (const a of [rm, ar]) if (a) { a.z = 80 * k * k; a.alpha = 1 - k; } });
    S.flash(0.5, 0.8, '#ffffff');
    rm.remove = true; ar.remove = true;
    S.mark('fin_farewell');
    void ko; void ok;
    await S.wait(0.8);
    await S.fadeOut(0.8);
  }

  // ================================================================ 节拍 9 傍晚：等人回家的人
  async function beatDusk(S) {
    const p = S.player;
    await S.setStage('street_fin', { x: 100, y: 156, facing: 1, music: 'sad', fade: false });
    p.visible = false;
    for (const m of G.party.members) if (m !== p) m.visible = false;
    S.state('pm', 1); S.state('ambulance', 0); S.state('siren', 0);
    const hy = S.spawn(C('hayato'), 640, 156, { id: 'hayato_d', facing: 1 });
    const sh = S.spawn(C('shinobu'), 686, 147, { id: 'shinobu', facing: -1 });
    snapTo({ x: 660 });
    await S.fadeIn(0.8);
    S.emote(hy, '……', 2);
    await S.say(C('shinobu'), '早人，爸爸今天又晚了呢。', { actor: sh });
    S.mark('fin_dusk');
    await S.narrate('这个镇上，还有很多人在等一个不会回来的人。', { pos: 'top' });
    await S.narrate('早人什么都没有说。他把那件事，一个人扛下来了。', { pos: 'top' });
    await S.fadeOut(0.8);
  }

  // ================================================================ 节拍 10 1999 年夏末
  async function beatEpilogue(S) {
    await S.setStage('map_fin', { x: 160, y: 165, music: null, fade: false });
    S.player.visible = false;
    S.music('victory', 1.0);
    await S.fadeIn(0.5);
    const cal = await calendar(S, 'final_late', 'stamp_late');
    await S.fadeOut(0.4);
    cal.close();
    S.mark('fin_epilogue');
    await S.fadeIn(0.2);
    const lines = [
      '乔瑟夫收养了静。「……这孩子总有一天会长成一个了不起的人。」',
      '承太郎写完了杜王町海边那只海星的论文，拿到了博士学位。',
      '康一和由花子在海边约会，被由花子拽着走。',
      '东尼欧的店门口排起了队。',
      '安杰罗岩还在老地方，有人在旁边放了一束花。',
    ];
    for (let i = 0; i < lines.length; i++) {
      if (i === 3) S.music('daily', 1.0);
      await blackCard(S, lines[i]);
    }
    await S.fadeOut(0.4);
  }

  // ================================================================ 节拍 11 杜王港：钱包 → 完 → 职员表
  async function beatHarbor(S) {
    const p = S.player, oc = C('okuyasu');
    await S.setStage('harbor_fin', { x: 520, y: 156, facing: 1, music: 'title', fade: false });
    for (const m of G.party.members) if (m !== p) m.visible = false;
    p.visible = true;
    const jt = place(S, 'jotaro4', 742, 150, -1);
    const jo = S.spawn(C('joseph'), 764, 156, { id: 'joseph', name: '乔瑟夫', facing: -1 });
    Object.assign(p, { x: 420, y: 156, facing: 1 });
    snapTo({ x: 640 });
    await S.fadeIn(0.8);
    S.mark('fin_harbor');
    await S.walk(p, 712, 156, { speed: 100 });
    await S.say('josuke', '承太郎先生！老爷子！', { expr: 'smile' });
    await S.say('josuke', '……保重。');
    await S.say('jotaro4', '你也是，仗助。');
    await S.say(C('joseph'), '仗助，有空到纽约来——嗯？我的钱包呢？', { expr: 'shock', actor: jo });
    // 仗助挥着钱包往回跑
    const wl = T().prop(S, 'fin_wallet', p.x, p.y + 0.5, { id: 'wallet', frame: 0, z: 26 });
    T().tick(() => { if (!wl || wl.remove) return true; wl.x = p.x + p.facing * 6; wl.y = p.y + 0.5; wl.z = 26 + Math.round(Math.abs(Math.sin(now() * 10)) * 4); return false; });
    S.mark('fin_wallet');
    S.walk(p, 560, 156, { speed: 130 }).catch(G.cancelIgnore);
    await S.say('josuke', 'Great～ 当作零花钱啦！', { expr: 'smile' });
    await S.say(C('joseph'), '喂！还给我！', { expr: 'rage', actor: jo });
    S.pose(jt, 'pose');
    await S.say('jotaro4', '……呀嘞呀嘞。');
    await S.until(() => !p.script);
    if (wl) wl.remove = true;
    // 三个人走在港口的路上
    const ok = place(S, oc, 520, 160, -1);
    const ko = place(S, 'koichi', 540, 164, -1);
    S.walk(ok, 300, 160, { speed: 40 }).catch(G.cancelIgnore);
    S.walk(ko, 320, 164, { speed: 40 }).catch(G.cancelIgnore);
    focus(p);
    await S.walk(p, 340, 156, { speed: 40 });
    S.face(p, 1);
    S.pose(p, 'pose');
    S.sfx('glint', 0.8);
    S.fx('glint', { x: p.x, y: p.y - 40, size: 9 }, { life: 0.5 });
    await S.wait(1.2);
    await S.fadeOut(0.6);
    S.unpose(p);
    // 地图拉远到整个杜王町
    await S.setStage('map_fin', { x: 160, y: 165, music: undefined, fade: false });
    S.player.visible = false;
    S.zoom(2.6, 140, 104, 0);
    await S.fadeIn(0.5);
    await S.zoom(1, null, null, 2.4);
    await S.title('fin_end', { dur: 2.4 });
    S.mark('fin_end');
    await credits(S);
  }
  // 职员表：黑底往上滚
  async function credits(S) {
    const rows = [
      ['JoJo 的奇妙冒险 第四部', 16], ['不灭钻石', 16], ['', 12],
      ['原作　荒木飞吕彦', 12], ['', 12],
      ['剧情 · 关卡 · 像素美术 · 程序', 12], ['Claude', 12], ['', 12],
      ['出品　LQM', 12], ['', 12],
      ['本作为同人游戏，与原作版权方无关', 12], ['', 12], ['谢谢游玩', 16],
    ];
    const t0 = uiNow(), dur = 9;
    const h = P4().overlay((g) => {
      const t = uiNow() - t0;
      g.save(); g.fillStyle = '#08060c'; g.fillRect(0, 0, 640, 360);
      let y = 380 - (t / dur) * 520;
      for (const [s, size] of rows) { if (s && y > -20 && y < 380) P4().text(g, s, 320, Math.round(y), '#fff4d6', size, 'center'); y += size === 16 ? 30 : 22; }
      g.restore();
    }, { z: 6 });
    await S.wait(dur + 0.6, 'ui');
    h.close();
  }

  // ================================================================ 段 A 之后的自由走动（10 s 以内）：走近亿泰会被提示
  async function roamOkuyasu(S) {
    const oku = S.actor(C('okuyasu')), p = S.player;
    S.hint('亿泰倒在雨里……走过去看看', 6);
    const t0 = now();
    await S.until(() => !S.busy && ((oku && Math.abs(p.x - oku.x) < 48) || now() - t0 > 10));
  }

  // ================================================================ 终章主流程
  G.STORY.final = async function (S) {
    if (T().resetCounters) T().resetCounters();
    P4().clearOverlays();
    R().okuBack = false; R().kiraHp = null; R().catSeen = false;
    await S.chapterCard('final');
    S.party(['josuke'], { leader: 'josuke' });
    // 节拍 1–2 → 段 A → 节拍 3
    await S.run(async (S2) => {
      await beatCalendar(S2);
      await beatCorner(S2);
      await R().fightA(S2, S2.actor('kira'));
      await beatAfterA(S2);
    }, { keepLocked: false });
    await roamOkuyasu(S);
    // 节拍 3 → 节拍 4 → 段 B → 段 C → 节拍 5 → 段 D → 节拍 6 → 段 E → 节拍 7–11
    await S.run(async (S2) => {
      await beatHayatoBomb(S2);
      await beatHouse(S2);
      await R().fightB(S2);
      await afterB(S2);
      await R().fightC(S2);
      await S2.fadeOut(0.6);
      await beatStreet(S2);
      await R().fightD(S2, S2.actor('kira'));
      await beatSurround(S2);
      await beatAmbulance(S2);
      await segE(S2);
      await beatAlleyCold(S2);
      await beatAlleyDawn(S2);
      await beatDusk(S2);
      await beatEpilogue(S2);
      await beatHarbor(S2);
    }, { keepLocked: true });
    P4().clearOverlays();
  };
  // 整章测试（tools/dev/p4_play.js）对照的剧情标记
  G.STORY.final.marks = ['fin_calendar', 'fin_corner', 'fin_name', 'fin_rohan_alive', 'b19a_start', 'b19a_cat', 'b19a_okuyasu_down',
    'fin_hayato_bomb', 'fin_heal', 'fin_house', 'b19b_ash', 'b19b_done', 'b19c_vase', 'b19c_shard_hit', 'b19c_lighter', 'b19c_phone',
    'b19c_photo_boom', 'fin_street', 'b19d_start', 'b19d_okuyasu_back', 'fin_dream', 'b19d_pull', 'b19d_done', 'fin_surround',
    'fin_ambulance', 'fin_name_paramedic', 'b19e_freeze', 'b19e_timestop', 'fin_alley', 'fin_hands', 'fin_farewell', 'fin_dusk',
    'fin_epilogue', 'fin_harbor', 'fin_wallet', 'fin_end'];
})();
