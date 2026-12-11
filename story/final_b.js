// final.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).final || (window.JOJO_PARTS.final = { links: [] });
  const {
    G, W, S, L, T, party, A, footY, at, place,
  } = P;

  // ================================================================ F-06　28C 乔瑟夫：讯息
  async function message() {
    const st = 'roof_fin', bg = 'cairo_rooftops';
    const chimney = A(bg, 'chimney'), ground = footY(st, 160);
    S.setLeader('joseph', { force: true });
    place(S, 'joseph', chimney[0] - 60, ground);
    const dio = S.spawn('dio', chimney[0] + 40, ground, { id: 'fin_dio4', team: 'npc', label: 'DIO' });
    if (dio) dio.facing = -1;
    S.mark('fin_message');
    await S.say('joseph', '……花京院。');
    await S.say('joseph', '时间……是时间！承太郎，DIO 的能力是让时间停止！');
    // 藤蔓缠住 DIO、波纹顺着藤蔓过去
    S.summon('joseph', { dur: .2 });
    // 隐者之紫只有 vine 一个动作（kind:'vine'，没有 cast），pose 写 cast 会解析不到
    S.standAct('joseph', 'vine', { dur: .6 });
    S.fx('vines', { x0: chimney[0] - 50, y0: ground - 20, x1: chimney[0] + 40, y1: ground - 16 }, { life: 2.2 });
    S.sfx('hamon', .6);
    await S.say('dio', '……老头子，你想干什么？');
    // 讯息进度条：一定成功——自己数按键，按得少也按时间涨满；不出现成功 / 失败字样
    const q = { type: 'message', value: 0, presses: 0, bonus: false, touch: { buttons: ['j'], captions: { j: '传讯' } } };
    await L.game(S, q, (s, dt) => {
      if (L.hit('attack')) { s.presses++; s.value = Math.min(1, s.value + .07); }
      s.value = Math.min(1, s.value + dt / 3);
      if (s.value >= 1) s.bonus = s.presses >= 12;
      if (s.t >= 3) { s.done = true; s.win = true; }
    }, (g, s) => {
      T.drawBg(g, bg, s.t, G.cam.x);
      T.sprite(g, 'joseph', 'point', 0, chimney[0] - 60 - G.cam.x, ground, { scale: 1.4 });
      T.sprite(g, 'dio', 'idle', 0, chimney[0] + 40 - G.cam.x, ground, { scale: 1.4, flip: true });
      g.strokeStyle = '#c9a2ff'; g.lineWidth = 1;
      for (let n = 0; n < 3; n++) { g.beginPath(); g.moveTo(chimney[0] - 52 - G.cam.x, ground - 26 + n * 4); g.lineTo(chimney[0] + 36 - G.cam.x, ground - 22 + n * 3); g.stroke(); }
    }, (g, s) => {
      L.label(g, '把讯息传给承太郎', '连按 J 加快藤蔓里的讯息');
      g.fillStyle = '#3a294e'; g.fillRect(100, 302, 440, 8);
      g.fillStyle = '#d9b0f5'; g.fillRect(100, 302, 440 * s.value, 8);
    });
    if (q.bonus) await S.say('joseph', '……还有！他停时间的时候，自己也只能动几秒！');
    // 插入 0.6 s：远处骑着摩托的承太郎抬头（只看剪影和一道灯光）
    await L.view(S, { bg: '#1b1626', parts: [{ cid: 'jotaro', anim: 'idle', x: 150, y: 170, scale: 2, alpha: .55 }],
      draw(g) { g.fillStyle = '#9a86ff'; g.fillRect(150, 24, 2, 88); g.fillStyle = '#ffe9a855'; g.fillRect(120, 148, 70, 3); } }, .6);
    await S.say('dio', '啰嗦的老头。');
    await S.say('dio', '咋瓦鲁多！');
    if (dio) G.time.stop(dio, { tint: 'yellow', dur: 1.2, lines: { start: 'dio_ts', end: 'dio_resume' } });
    await S.wait(2.6, 'ui');
    S.state('chimney_broken', 1); S.sfx('crash'); S.shake(5, .4);
    S.fx('dust', { x: chimney[0], y: chimney[1], size: 18 }, { life: 1.2 });
    // 剪影：乔瑟夫从屋顶边缘落下，天空变成血红
    S.mark('fin_red_sky');
    S.state('red_sky', 1);
    const jos = S.actor('joseph');
    if (jos) {
      jos.facing = 1;
      S.walk(jos, chimney[0] + 120, ground, { speed: 60, anim: 'run' }).catch(G.cancelIgnore);
      await S.wait(.5);
      await S.animate(.7, k => { jos.y = ground + k * 40; jos.alpha = 1 - k; });
      jos.visible = false;
    }
    await S.say('joseph', '承太郎……别靠近他……');
    await S.leave('joseph');
    S.mark('fin_walk');
    await S.narrate('摩托停在楼下。屋顶上只站着 DIO 一个人的剪影。');
    await S.say('jotaro', '…………');
  }

  // ================================================================ F-07　28D 对走
  async function walkToward() {
    const st = 'street_fin', bg = 'cairo_street_night';
    const arrive = at(st, bg, 'arrive'), exit = at(st, bg, 'exit'), sign = at(st, bg, 'road_sign');
    party(['jotaro'], 'jotaro', ['avdol', 'iggy', 'kakyoin', 'joseph']);
    await S.setStage(st, { x: 300, y: footY(st, 162), music: 'boss' });
    S.state('dark', 1); S.state('crashed', 1); S.state('stand_wrecked', 1); S.state('sign_gone', 0);
    S.mark('fin_walk');
    await S.vs({ key: 'theworld', hero: 'jotaro', enemy: 'dio' });
    if (G.uifx && G.uifx.vsTag) G.uifx.vsTag(null);
    const jt = place(S, 'jotaro', arrive[0], arrive[1], 1);
    const dio = S.spawn('dio', exit[0], exit[1], { id: 'fin_dio5', team: 'npc', label: 'DIO' });
    if (dio) dio.facing = -1;
    S.camera(sign[0] - 160);
    // 两人各走 3 s，镜头在两人中间
    if (jt) S.walk(jt, sign[0] - 30, footY(st, 162), { speed: 170, anim: 'walk' }).catch(G.cancelIgnore);
    if (dio) S.walk(dio, sign[0] + 30, footY(st, 162), { speed: 170, anim: 'walk' }).catch(G.cancelIgnore);
    await S.wait(3);
    await S.say('dio', '哦？你竟然主动靠近我？');
    await S.say('jotaro', '不靠近的话，怎么揍你。');
  }

  // ================================================================ F-08~F-10　DIO 三段
  function stopDio(c, phase) {
    const d = c.data, e = c.boss, p = c.player;
    if (!G.enemyUltimate.spend(e, c)) return;
    d.stops++; d.stop = { x: p.x, y: p.y, target: null, attacked: false, knives: [], knifeBuilt: false, launched: false };
    d.growing = !c.spec.trial && phase === 1 && d.stops >= 2 && !G.flags.dioGrowth;
    d.growthStarted = false;
    e.mem.locked = true; e.atk = e.tele = null;
    if (d.stops === 1) G.uifx.enemyCutin({ cid: 'dio', portrait: 'dio', stand: 'theworld', title: 'dio_ts', dur: .38 }).catch(G.cancelIgnore);
    G.time.stop(e, { tint: 'yellow', prewarn: true, burst: .4, dur: phase === 3 ? 2.4 : 1.2, resume: .36,
      sfx: 'timestop', music: 'tape', lines: { start: 'dio_ts', end: 'dio_resume' },
      grant: G.flags.dioGrowth ? { actor: p, sec: .5 } : null,
      holdWhile: () => d.growing });
    G.dbg.ev('dio_stop_start', { phase, n: d.stops });
  }
  // 首次觉醒 QTE：时停时间轴由 holdWhile（d.growing）停住。收尾不往 W.ticks 里再塞回调——world.update 把 ticks
  // 过滤成新数组，回调执行中 push 进旧数组的会丢，QTE 成功后 growing 一直为真、时停永远不放。改由这场 fight 自己的
  // tick（stopTick → growthTick）每帧检查，成功那一帧直接放行并收掉结果牌；失败照常显示 0.7 秒结果牌后由 Promise 收尾。
  let growQ = null;
  function dropGrowth() { const q = growQ; growQ = null; if (q && G.ui.qte === q) G.ui.finishQte(q, true); }
  function grantGrowth(c) {
    const d = c.data, p = c.player, e = c.boss;
    if (!d.growing) return;
    d.growing = false; G.flags.dioGrowth = true;
    if (G.time.active && G.time.by === e) {
      G.time.o.grant = { actor: p, sec: G.time.phase === 'stopped' ? G.time.t + .5 : .5 };
      if (G.time.phase === 'stopped') G.time.immune.add(p);
    }
    S.hint('承太郎在停止的时间里能动半秒！', 3); G.dbg.ev('dio_growth');
    // 〔四格头像特写 · DIO 发现承太郎在时停里动了〕：bark 不锁操作，四格特写走 L.task，别让时停时间轴等它
    S.mark('fin_growth');
    S.bark('dio', '……什么？！你……在停止的时间里动了？！', { dur: 2.2 });
    L.task(c, async () => {
      S.mark('fin_dio_shock');
      await T.closeup4(S, { cid: 'dio', expr: 'shock', bg: 'menace', dur: .9 });
    });
  }
  function startGrowth(c) {
    const d = c.data, run = G.runId;
    d.growthStarted = true;
    const promise = S.mash({ need: 8, time: 2, decay: 0, label: '……手指动了！动起来！（连按 J）' });
    const q = growQ = G.ui.qte;
    // QTE 不占 W.cine：fight 的 tick 要继续跑 growthTick；时停中敌人和飞行道具本来就冻住。
    if (q && q.cineSet) { q.cineSet = false; if (W.cine && W.cine.by === 'qte') W.cine = null; }
    promise.then(win => {
      if (run !== G.runId || W.fight !== c || growQ !== q) return;
      growQ = null;
      if (win) grantGrowth(c); else d.growing = false;
    }).catch(G.cancelIgnore);
  }
  function growthTick(c) {
    const q = growQ;
    if (!q || G.ui.qte !== q || q.result !== true) return;
    growQ = null; grantGrowth(c); G.ui.finishQte(q);
  }
  function stopTick(c, dt, phase) {
    const d = c.data, e = c.boss, p = c.player, ts = G.time, st = d.stop;
    if (!st) return;
    if (ts.active && ts.by === e && ts.phase === 'stopped') {
      if (d.growing) { if (!d.growthStarted) startGrowth(c); else growthTick(c); return; }
      // 等冻结以后再取目标，读预警开始时的坐标会追丢走位中的玩家。
      const victim = G.enemyUltimate.target(e);
      if (!victim) return;
      if (st.target !== victim || !st.attacked && phase !== 2) {
        st.target = victim; st.x = victim.x; st.y = victim.y;
      }
      if (phase !== 2) {
        const [lo, hi] = W.stage.bounds();
        const side = Math.sign(e.x - st.x) || (st.x < (lo + hi) / 2 ? 1 : -1);
        const x = G.clamp(st.x + side * 21, lo, hi);
        e.x += G.clamp(x - e.x, -420 * dt, 420 * dt);
        e.y += G.clamp(st.y - e.y, -110 * dt, 110 * dt);
        e.facing = Math.sign(st.x - e.x) || -side;
        if (!st.attacked && Math.abs(e.x - victim.x) <= 27 && Math.abs(e.y - victim.y) <= 8) {
          // 第三段的伤害倍率由战斗配置统一处理，恢复后跟普通攻击同一条伤害链。
          st.attacked = G.enemyUltimate.timeStrike(e, victim, 30);
          if (st.attacked) G.dbg.ev('dio_stop_strike', { target: victim.cid, x: victim.x });
        }
      } else {
        if (!st.knifeBuilt) {
          st.knifeBuilt = true;
          for (let n = 0; n < 16; n++) { const a = n * Math.PI / 8; st.knives.push({ x: st.x + Math.cos(a) * 62, y: st.y + Math.sin(a) * 13, a, dead: false }); }
          S.sfx('knife_freeze');
          S.mark('fin_knife_ring');
          if (d.magazines > 0) S.mark('fin_magazine');
        }
        if (!ts.isFrozen(p) && L.hit('attack')) {
          for (const k of st.knives) if (Math.sign(k.x - p.x) === p.facing) k.dead = true;
          S.sfx('parry'); p.stand.act('rush', { dur: .2 }); G.dbg.ev('dio_knives_deflected', { count: st.knives.filter(k => k.dead).length });
        }
      }
    }
    // 完全解冻后再出刀，杂志挡刀和闪避才能走正常的弹体命中判定。
    if (phase === 2 && !ts.active && st.knives.length && !st.launched) {
      st.launched = true; S.sfx('knife_volley');
      for (const k of st.knives.filter(k => !k.dead)) {
        const angle = Math.atan2(st.y - k.y, st.x - k.x);
        c.shoot(e, { kind: 'knife', ang: angle, speed: 185, dmg: 12, life: 1, hitR: [2, 4, 20], colour: '#e2e3ec', tag: 'dio_ring' }, { x: k.x, y: k.y, z: 20 });
      }
    }
    if (!ts.active && !ts.settling) { e.mem.locked = false; d.stop = null; d.nextStop = c.t + (phase === 3 ? 7 : 8); }
  }
  // 装死的条件：玩家 HP 低于 35%，或 DIO 已经被打到 1 HP（他不会倒下，不装死这一段收不了尾）；时停中不行。
  function canPlayDead(c) {
    const d = c.data, p = c.player, e = c.boss;
    return !!(p && e && !d.playDead && !G.time.active && (p.hp / p.maxHp < .35 || e.hp <= 1));
  }
  async function playDead(c) {
    const d = c.data, p = c.player, e = c.boss;
    d.playDead = true; G.time.clear(); d.stop = null; e.mem.locked = true;
    p.play('down'); S.sfx('flatline');
    // G.ui.insertUI 存的是 { draw, t0 } 对象，S.insertUI 只收绘制函数：按对象身份原样放回，取消 / 重来时也要放回。
    const oldUI = G.ui.insertUI;
    S.insertUI(g => { L.hud(g, ['心跳停止……', '等待破绽']); g.strokeStyle = '#72e7a0'; g.beginPath(); g.moveTo(120, 308); g.lineTo(520, 308); g.stroke(); });
    const mine = G.ui.insertUI;
    let sign = null, v = null;
    try {
      await S.wait(.9, 'ui');
      // DIO 走到路牌前把它连根拔起（背景 sign_gone = 1，手里多一块路牌）
      S.mark('fin_sign');
      S.state('sign_gone', 1); sign = T.prop(S, 'road_sign', e.x + 14, e.y - 30, { id: 'late_road_sign' });
      await S.say('dio', '心跳真的停了……那就彻底结束吧。');
      await S.say('dio', '用你的头，给这场旅行画上句号。');
      S.mark('fin_pol_stab');
      v = await T.showScene(S, { bg: 'cairo_street_night', parts: [{ cid: 'chariot', anim: 'punch', x: 140, y: 167, scale: 2 }, { cid: 'dio', anim: 'hurt', x: 193, y: 162, scale: 2 }],
        draw(g) { g.fillStyle = '#fff9ba'; g.fillRect(168, 72, 3, 20); } });
      S.sfx('glint'); S.sfx('stab', .8); await S.wait(.45, 'ui'); v.close(); v = null;
      await S.say('polnareff', '赶上了！');
      await S.say('dio', '……你这只苍蝇。');
      S.sfx('punch_heavy');
      const pol = S.actor('polnareff');
      if (pol) { pol.x = e.x + 70; pol.y = e.y; pol.play('down'); }
    } finally {
      if (v) v.close();
      if (sign) sign.remove = true;
      if (G.ui.insertUI === mine) G.ui.insertUI = oldUI;
    }
    p.play('idle'); p.state = 'idle'; p.dmgOut = 2; d.counterUntil = c.t + 1.5;
    e.mem.locked = false; e.stunT = 1.5; d.nextStop = c.t + 5;
    S.hint('现在！白金之星反击——一秒半内伤害翻倍。', 3); G.dbg.ev('dio_play_dead');
  }
  async function roadroller(c) {
    const d = c.data, e = c.boss;
    d.roller = true; G.time.clear(); d.stop = null;
    S.mark('fin_roller');
    await S.title('roadroller'); S.sfx('roadroller');
    const v = await T.showScene(S, { bg: 'cairo_street_night', draw(g, t) {
      g.fillStyle = '#09060dbb'; g.fillRect(70, 145, 180, 10);
      T.sprite(g, 'prop:roadroller', 'idle', Math.min(2, Math.floor(t * 2)), 160, 72 + Math.min(60, t * 55), { scale: 2 });
      T.sprite(g, 'jotaro', 'cmd', 0, 160, 175, { scale: 2 });
    } }); await S.wait(1, 'ui');
    G.time.stop(e, { tint: 'yellow', prewarn: false, dur: 5, burst: .4, lines: { start: 'dio_ts', end: 'dio_resume' } });
    let win = false;
    for (let attempt = 0; !win; attempt++) {
      win = await S.clash({ label: '顶回去——！（连按 J）', time: 4, rate: attempt ? .14 : .2, id: 'roadroller' });
      // 输：吃 60 伤，只重来这个 QTE（第 2 次起推力 −30%）
      if (!win) { L.damage(c, 60); }
    }
    v.close();
    // 〔眼部条带特写：承太郎的眼睛 + 「ギロッ」〕
    S.word('ギロッ', { x: 320, y: 118 });
    await S.eyeStrip('jotaro', { dur: .4 });
    S.standCard('starplat_world', { y: 6 });
    S.mark('fin_sp_world');
    G.time.stop(c.player, { tint: 'blue', prewarn: false, dur: 2, burst: .4, lines: { start: 'jotaro_ts', end: 'jotaro_resume' } });
    c.player.x = e.x + 30; c.player.facing = -1; c.player.play('kick'); e.play('hurt'); S.sfx('punch_heavy'); S.shake(5, .3);
    e.hp = Math.max(e.maxHp * .18, e.hp - 350); await S.wait(2.8, 'ui'); G.flags.starWorld = true;
    d.nextStop = c.t + 7; G.dbg.ev('dio_roadroller');
  }
  async function finalClash(c) {
    const d = c.data; d.final = true; G.time.clear(); d.stop = null;
    for (let attempt = 0; ; attempt++) {
      S.mark('fin_final_clash');
      const win = await L.clash(S, { label: '欧拉——！！（连按 J）', time: 5, rate: attempt ? .14 : .2, id: 'dio_final' });
      if (win) { c.end(); return; }
      const min = c.player.minHp; c.player.minHp = 1;
      G.combat.hit(c.boss, c.player, { dmg: 60, push: 0, slot: 'enemy', guard: 'none', sfxHit: 'thud' }, { queued: true }); c.player.minHp = min;
      await S.say('jotaro', '还没结束。最后这一拳，再来！');
    }
  }
  // DIO 三段的配置：剧情（dioFight）和试炼（DioAllSrc）共用一份。
  //   trial 时只跳过开场台词；觉醒 / 装死 / 压路机 / 最终对冲这些机制演出保留（台词很短，是机制的一部分）。
  function dioSpec(o, phase) {
    const kitOverride = phase === 2 ? { jotaro: { technique: { name: '装死', run(s, p, c) {
      if (canPlayDead(c) && !c.data.holding) { c.data.holding = true; p.hold = true; }
    } } } } : phase === 3 ? { jotaro: { special: G.SPTW.storyU } } : {};

    return { id: 'b28d' + phase + '_dio', lead: 'jotaro', swap: false, bench: 'hide', arena: [400, 760], finish: 'none', music: 'boss',
      dmgScale: phase === 3 ? 1.3 : 1,
      waves: [[{ cid: 'dio', kit: 'e_dio', boss: true, minHp: o.trial ? 0 : 1, x: 690, y: footY('street_fin', 162) }]],
      kitOverride: o.trial ? {} : kitOverride,
      onWave(s, n, es, attempt, c) {
        dropGrowth();
        c.data.stops = 0; c.data.nextStop = 7; c.data.stop = null; c.data.magazines = phase === 2 ? 3 : 0; c.data.hold = 0; c.data.clashNext = 0;
        c.data.playDead = false; c.data.roller = false; c.data.final = false; c.data.growing = false; c.data.growthStarted = false;
        W.stage.props = W.stage.props.filter(p => !String(p.id || '').startsWith('late_'));
        // 重试复原：路牌回来（装死那段的 sign_gone 也复原）
        S.state('sign_gone', 0);
        // 杂志只挡时停后的刀阵（脚本：前 3 把刀不扣血）；平时的三连飞刀（TW_KNIFE）不消耗杂志
        if (phase === 2 && !o.trial) c.player.onHitBy = (t, a, m, info) => {
          if (m.tag === 'dio_ring' && c.data.magazines > 0) { c.data.magazines--; if (info.shot) info.shot.dead = true; s.sfx('guard'); G.dbg.ev('magazine_block', { left: c.data.magazines }); return 'evade'; }
          return null;
        };
        L.pixel(P => {
          const stop = c.data.stop;
          if (stop && G.time.phase === 'warn') G.px.line(P, c.boss.x - G.cam.x, c.boss.y, stop.x - G.cam.x, stop.y, '#ffe174', .75, 2);
          if (stop && G.time.active && !stop.launched) for (const k of stop.knives) if (!k.dead) G.px.line(P, k.x - G.cam.x - 3, k.y - 20, k.x - G.cam.x + 3, k.y - 20, '#f2eefc');
        });
        if (o.trial) {
          s.hint('DIO · 第 ' + phase + ' 段　留意时停预警，按住 L 格挡。', 4);
          return;
        }
        s.insertUI(g => L.hud(g, phase === 1 ? ['DIO · 第1段', '黄光一闪就按住 L——停止的时间里挨的打会少很多', '时停中精准格挡无效',
            G.flags.dioGrowth ? '停止的时间里，可以动半秒！' : null]
          : phase === 2 ? ['DIO · 第2段', '时停里能动的半秒：J 弹开一侧飞刀', '刀阵飞来时面朝 DIO 按住 L', 'HP 低于 35%：按 I 装死，等待三秒', '杂志挡刀 ' + c.data.magazines + ' / 3',
            canPlayDead(c) ? '停止心跳 ' + c.data.hold.toFixed(1) + ' / 3 秒' : null]
          : ['DIO · 第3段', '能量满按 U：白金之星·世界', '压路机和最后一拳：连按 J']));
      },
      tick(c, dt) {
        const d = c.data, e = c.boss, p = c.player;
        stopTick(c, dt, phase);
        if (!d.stop && !G.time.active && !G.time.settling && !d.busy && !d.holdLock) {
          G.enemyUltimate.charge(e, dt * (phase === 3 ? 100 / 7 : 100 / 8));
          if (c.t >= d.nextStop) G.enemyUltimate.charge(e, 100);
        }
        if (o.trial) {
          // 试炼用任意编队挑战三段 DIO，跳过依赖承太郎的剧情收尾。
          if (!d.stop && !G.time.active && !G.time.settling && c.t >= d.nextStop) stopDio(c, phase);
          return;
        }
        if (d.counterUntil && c.t >= d.counterUntil) { p.dmgOut = 1; d.counterUntil = 0; }
        if (phase === 2 && !d.playDead) {
          if (d.holding && !canPlayDead(c)) { d.holding = false; p.hold = false; }
          d.hold = d.holding ? Math.min(3, d.hold + dt) : 0;
          // 单按 I 后自动屏息，DIO 停手并走近确认。
          if (d.hold > 0) {
            if (!d.holdLock) { d.holdLock = true; e.mem.locked = true; e.tele = null; p.play('down'); G.dbg.ev('dio_play_dead_hold'); }
            if (!e.atk && !e.mem.dash) { const side = p.x >= e.x ? -1 : 1; G.combat.walkTo(e, p.x + side * 34, p.y, dt, 24); }
            if (d.hold >= 3) {
              d.holding = false; p.hold = false;
              L.task(c, () => playDead(c)); return;
            }
          } else if (d.holdLock) { d.holdLock = false; if (!G.time.active) e.mem.locked = false; if (p.anim === 'down') p.play('idle'); }
          // DIO 只会被打到 1 HP；玩家一直没掉到 35% 以下时也要能进装死（波鲁纳雷夫的一剑是这一段的收尾），提示一次。
          if (e.hp <= 1 && !d.deadHint) { d.deadHint = true; S.hint('DIO 不会就这样倒下……停止心跳引他靠近：按 I 装死', 6); }
        }
        if (phase === 3 && !d.roller && (e.hp / e.maxHp <= .7 || c.t >= 12)) { L.task(c, () => roadroller(c)); return; }
        if (phase === 3 && d.roller && !d.final && e.hp / e.maxHp <= .15) { L.task(c, () => finalClash(c)); return; }
        if (!d.stop && !G.time.active && !G.time.settling && c.t >= d.nextStop && !d.busy && !d.holdLock) stopDio(c, phase);
        if (phase === 1 && !G.time.active && c.t >= d.clashNext && e.atkId === 'TW_RUSH' && e.atk && p.rush && Math.abs(e.x - p.x) < 65) {
          d.clashNext = c.t + 6;
          L.task(c, async () => {
            e.atk = null;
            // 对冲：承太郎这边画「欧拉欧拉」，DIO 那边画「木大木大」
            S.word('欧拉欧拉', { x: 250, y: 120 }); S.word('木大木大', { x: 430, y: 120 });
            const win = await L.clash(S, { label: '欧拉欧拉欧拉！（连按 J）', time: 4 });
            if (win) e.stunT = 1; else L.damage(c, 60);
          });
        }
        // 第一段必须经历第二次时停的“手指动了”：DIO 先被打到 1 HP 时把下一次时停提前，觉醒之后才结束这一段。
        if (e.hp <= 1 && phase === 1) { if (G.flags.dioGrowth) c.end(); else if (!G.time.active && d.nextStop > c.t + 1) d.nextStop = c.t + 1; }
        if (e.hp <= 1 && phase === 2 && d.playDead && !d.busy) c.end();
      }, after(s, es, attempt, c) { dropGrowth(); s.insertUI(null); c.player.onHitBy = null; c.player.dmgOut = 1; } };
  }
  async function dioFight(S, phase, o = { trial: false, wrap: s => s }) {
    if (!o.trial) party(['jotaro', 'polnareff'], 'jotaro', ['avdol', 'iggy', 'kakyoin', 'joseph']);
    await S.setStage('street_fin', { x: 450, y: footY('street_fin', 162) }); S.mark('final_dio_' + phase);
    // 试炼没有过场，而 setStage 会把 state 清回默认：每段补回夜景（剧情由过场自己设，保持原样）
    if (o.trial) S.state('dark', 1);
    if (!o.trial) {
      // 段 2 的开场：DIO 对“半秒”的反应
      if (phase === 2) await S.say('dio', '半秒？……区区半秒，能做什么。');
      // 段 3 的开场：DIO 从屋顶落下来（落地时地面裂开）、笑声、大字 WRYYY
      if (phase === 3) {
        S.mark('fin_wryyy');
        const dio = S.spawn('dio', 690, footY('street_fin', 162), { id: 'fin_dio_open', team: 'npc', label: 'DIO' });
        if (dio) { dio.play('laugh'); S.fx('crack', { x: 690, y: footY('street_fin', 162), size: 30 }, { life: 1.4 }); }
        S.fx('dust', { x: 690, y: footY('street_fin', 162) - 4, size: 18 }, { life: 1.1 });
        S.sfx('roar', .8);
        await S.title('wryyy');
        await S.say('dio', '这具身体，终于完全属于我了。……承太郎，你的半秒，我已经不放在眼里了。');
        if (dio) dio.remove = true;
      }
    }
    // 三段用同一套 DIO（kit e_dio 的生命池 1500）；段 3 的敌人伤害 ×1.3（脚本要求的一拳 30 × 1.3 = 39）
    await S.fight(o.wrap(dioSpec(o, phase)));
  }

  // 段 2 → 段 3 之间：DIO 要血（吸血只用剪影 + 音效，不画）
  async function bloodInterlude() {
    const st = 'street_fin', bg = 'cairo_street_night';
    await S.setStage(st, { x: 520, y: footY(st, 162), music: 'boss' });
    S.state('dark', 1); S.state('crashed', 1); S.state('stand_wrecked', 1);
    place(S, 'jotaro', 480, footY(st, 162), 1);
    const dio = S.spawn('dio', 560, footY(st, 162), { id: 'fin_dio7', team: 'npc', label: 'DIO' });
    if (dio) dio.facing = 1;
    await S.say('dio', '……够了。我需要血。');
    if (dio) { dio.visible = false; dio.remove = true; }
    S.mark('fin_saikou');
    await L.view(S, { bg: '#641e37', parts: [
      { cid: 'joseph', anim: 'lie', x: 140, y: 168, scale: 2, alpha: .3 },
      { cid: 'dio', anim: 'laugh', x: 190, y: 168, scale: 2.4, alpha: .3 }] }, 1.2);
    S.sfx('drain', .7);
    await S.say('dio', '最高哒！');
  }

  Object.assign(P, {
    message, walkToward, dioFight, bloodInterlude,
  });
})();
