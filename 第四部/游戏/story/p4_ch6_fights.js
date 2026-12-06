// p4_ch6_fights.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch6_fights || (window.JOJO_PARTS.p4_ch6_fights = { links: [] });
  const {
    G, T, P4, R, F, W, player, clk, text, OKU, cine, partnerOf, u, bugsTick, bugsClear, RF, roofInit,
  } = P;

  function roofTick(S, c, dt) {
    const d = c.data, p = player();
    if (!d.init) roofInit(S, c);
    if (d.drunk) { roofDrunk(S, c, dt); return; }
    bugsTick(S, c, dt, { x0: 336, x1: 440, every: 3.0, max: 4, can: (pl) => pl.x < 446 });
    // 水管上：人锁在 y 148
    if (p.x > RF.pipe[0] - 16 && p.x < RF.pipe[1] + 4) p.y = p.x > RF.pipe[0] ? RF.pipeY : G.lerp(p.y, RF.pipeY, Math.min(1, dt * 10));
    for (let i = 0; i < 4; i++) {
      const s = RF.segs[i];
      if (!d.cut[i] && p.x > s[0] - 26 && (i === 0 || d.fixed[i - 1])) {
        d.cut[i] = true;
        S.state('brk' + (i + 1), 1);
        S.sfx('metal_crunch', 0.7);
        S.sfxText('咔嚓', { wx: (s[0] + s[1]) / 2, wy: RF.pipeY, wz: 6 }, { dur: 0.6 });
        if (i === 0) S.hint('丰收把前面那段水管咬断了！仗助：按 I 修好', 6);
      }
      if (d.cut[i] && !d.fixed[i] && p.x > s[0] - 3) p.x = s[0] - 3;
    }
    const pressed = G.input.hit('technique');
    const i = d.cut.findIndex((v, k) => v && !d.fixed[k]);
    if (i >= 0 && Math.abs(p.x - (RF.segs[i][0] - 3)) <= 22) {
      if (p.cid !== 'josuke') {
        if (d.okuTold !== i) { d.okuTold = i; S.emote(p, '……我修不了，换仗助！', 1.6); S.hint('亿泰只会削，不会修：Q 换成仗助', 5); }
      } else if (pressed) {
        d.fixed[i] = true;
        S.state('brk' + (i + 1), 0);
        S.standAct(p, 'reach', { dx: 16, z: 4, dur: 0.5 });
        P4().fixGlow(S, (RF.segs[i][0] + RF.segs[i][1]) / 2, RF.pipeY - 6);
        if (!F().ch6PipeFixed) { F().ch6PipeFixed = true; S.mark('b09_pipe_fixed'); }
      }
    }
    if (p.x >= RF.goal && !d.drunk) {
      d.drunk = true;
      cine(c, async () => {
        const sg = S.actor('shigechi_roof'), pt = partnerOf(p);
        if (pt) Object.assign(pt, { x: p.x - 22, y: p.y + 6, facing: 1 });
        const hs = [];
        for (let k = 0; k < 8; k++) {
          const h = S.spawn('harvest', p.x + 40 + k * 4, p.y - 6 + (k % 3) * 6, { id: 'hvd' + k, facing: -1, shadow: false });
          h.hold = true; h.play('walk'); hs.push(h);
          S.walk(h, p.x - 10 + (k % 4) * 8, p.y - 4 + (k % 3) * 5, { speed: 90 }).catch(G.cancelIgnore);
        }
        S.sfx('doll_scurry', 0.9);
        await S.say('shigechi', '丰收！把酒精“送”进他们身体里！', { actor: sg, expr: 'rage' });
        S.sfx('drip', 0.7);
        await S.wait(0.4);
        for (const h of hs) h.remove = true;
        S.mark('b09_drunk');
        await S.say('josuke', '……呜、头……好晕……', { expr: 'shock' });
        d.drunkT = 0;
        p.controlReverseUntil = clk().world + 6;
        S.filter('vignette', 0.5, { colour: '#7a3a10', inner: 0.45 });
        S.hint('醉了！方向键反过来了……撑住', 6);
      });
    }
  }
  function roofDrunk(S, c, dt) {
    const d = c.data, p = player();
    if (d.drunkT == null) return;
    d.drunkT += dt;
    d.swayT = (d.swayT || 0) + dt;
    if (d.swayT > 0.5) { d.swayT = 0; S.shake(1, 0.35); }
    if (p.x < RF.goal - 40) p.x = RF.goal - 40;
    if (d.drunkT >= 6 && !d.drunkDone) {
      d.drunkDone = 'pending';
      cine(c, async () => {
        const pt = partnerOf(p);
        for (const a of [p, pt]) if (a) { a.state = 'down'; a.play('down'); }
        S.sfx('thud', 0.7);
        S.shake(2, 0.3);
        await S.wait(0.6);
        d.drunkDone = true;
      });
    }
  }
  R.harvestRoof = async function (S) {
    S.party(['josuke', OKU()], { leader: 'josuke' });
    await S.setStage('roof_ch6', { x: 350, y: 156, facing: 1, music: 'battle', fade: false });
    for (let i = 1; i <= 4; i++) S.state('brk' + i, 0);
    const sg = S.spawn('shigechi', RF.sg[0], RF.sg[1], { id: 'shigechi_roof', facing: -1, name: '重清' });
    sg.hold = true;
    const ok = S.actor(OKU());
    if (ok) Object.assign(ok, { x: 372, y: 164, facing: 1, follow: null });
    await S.fadeIn(0.4);
    S.mark('b09b_start');
    await S.say('shigechi', '这边只有水管能走哦。丰收会一段一段把它咬断！', { actor: sg, expr: 'smile' });
    await S.fight({
      id: 'b09b_roof', arena: RF.arena, lead: 'josuke', swap: true, allies: [OKU()], music: 'battle', after: null, dmgScale: 1, energy: { start: 0 },
      steps: { n: 1, label: '走水管追上重清' },
      testHint: (ctx) => ({ x: Math.round(player().x), cut: (ctx.data.cut || []).join(','), fixed: (ctx.data.fixed || []).join(','), drunk: !!ctx.data.drunk }),
      tick: (c, dt) => roofTick(S, c, dt),
      endWhen: (c) => c.data.drunkDone === true,
      onRetry: async (S2, at, c) => { bugsClear(c.data); S2.filter('vignette', null); },
    });
    for (const a of W().stage.actors) if (a.id && /^h(b|vd)\d/.test(a.id)) a.remove = true;
    const p = S.player;
    p.controlReverseUntil = 0;
    S.filter('vignette', 0.35, { colour: '#7a3a10', inner: 0.5 });
    const pt = partnerOf(p);
    for (const a of [p, pt]) if (a) { a.state = 'down'; a.play('down'); a.hold = true; }
    // 丰收围上来
    const ring = [];
    for (let k = 0; k < 10; k++) {
      const h = S.spawn('harvest', p.x - 30 + k * 7, p.y + ((k % 2) ? 10 : -6), { id: 'hvr' + k, facing: k < 5 ? 1 : -1, shadow: false });
      h.hold = true; h.play('idle'); ring.push(h);
    }
    await S.walk(sg, p.x + 34, p.y, { speed: 40 });
    S.face(sg, -1);
    await S.say('shigechi', '嘿嘿，动不了了吧？……道歉的话，我就考虑放过你们。', { actor: sg, expr: 'smile' });
    const pick = await S.choice(['假装道歉，说钱都给他', '真心道歉'], '要怎么说？');
    S.mark('b09_apology');
    if (pick === 0) {
      await S.say('josuke', '……对不起。钱全都给你，行了吧？', { expr: 'shock' });
      await S.say(OKU(), '（仗助这家伙，说谎眼睛都不眨……）', { expr: 'shock' });
      await S.say('shigechi', '真的？全都给我？嘿嘿嘿……', { actor: sg, expr: 'smile' });
    } else {
      await S.say('josuke', '……说好三个人分，是我们先吵起来的。对不起。', { expr: 'normal' });
      await S.say('shigechi', '……诶？你、你真的道歉了？', { actor: sg, expr: 'shock' });
    }
    const ck = T().prop(S, 'check', sg.x - 6, sg.y + 0.5, { id: 'check_roof', frame: 0, z: 20 });
    await S.say('shigechi', '那、那我就把汇票收好——', { actor: sg, expr: 'smile' });
    // 放松的那一刻：亿泰削空间，汇票自己飞过来
    for (let tries = 0; tries < 3; tries++) {
      const r = await S.press({ key: 'attack', window: 0.8, label: 'J：轰炸空间——削！' });
      if (r === 'perfect' || r === 'ok') break;
      if (tries < 2) await S.say(OKU(), '……手软了。再来！', { expr: 'rage' });
    }
    const okA = S.actor(OKU());
    if (okA) { okA.state = 'idle'; okA.play('idle'); }
    await S.summon(okA, { dur: 0.12, rise: 4 });
    S.standAct(okA, 'erase', { dx: 18, z: 4, dur: 0.6 });
    S.sfx('whoosh', 0.9);
    S.sfxText('削！', okA, { dur: 0.8 });
    if (ck) await S.arc(ck, okA.x + 10, okA.y + 0.5, 14, 0.35);
    S.recall(okA);
    await S.say(OKU(), '空间削掉一块，东西就自己过来了。……我脑子不好使，这招倒是好使。', { expr: 'smile' });
    await S.say('shigechi', '还、还给我！', { actor: sg, expr: 'shock' });
    if (ck) ck.remove = true;
    for (const a of [p, pt]) if (a) { a.hold = false; a.state = 'idle'; a.play('idle'); }
    S.filter('vignette', null);
    await S.say('josuke', '……重清。看好了。', { expr: 'rage' });
    for (let tries = 0; tries < 3; tries++) {
      const r = await S.press({ key: 'ok', window: 0.8, label: 'E：撕碎！' });
      if (r === 'perfect' || r === 'ok') break;
    }
    for (const h of ring) h.remove = true;
    G.world.focus = null;
  };

  // =====================================================================================================================
  // 第 10 战 杀手皇后（b10_kq）：重清只能爬（×0.3），从操场爬到走廊窗边（520）。吉良在后面 14 px/s 地走。
  //   J：派丰收扑上去抱住吉良的腿（拖住 1.5 s，冷却 3 s）。吉良追上：杀手皇后一挥把重清推开（不扣血），吉良退 50 px。目标段，不会输
  // =====================================================================================================================
  const KQ = { arena: [10, 630], sg: 150, kira: 70, window: 520, kiraSpeed: 14 };
  function crawlPlay(a, map) {
    if (a._p6play) return;
    const orig = a.play;
    a._p6play = orig;
    a.play = function (n, o) { return orig.call(this, map[n] || n, o); };
  }
  function crawlRestore(a) { if (a && a._p6play) { a.play = a._p6play; delete a._p6play; } }
  function kqInit(S, c) {
    const d = c.data, p = player(), kr = S.actor('kira');
    d.init = true; d.cd = 0; d.holdT = 0; d.lastJ = G.input.lastPress('attack');
    p.x = KQ.sg; p.y = 160; p.facing = 1; p.speed = 20; p.noGuard = true; p.dodgeCd = 999;
    if (kr) { kr.x = KQ.kira; kr.y = 158; kr.facing = 1; kr.hold = true; kr.play('walk'); kr.team = 'npc'; }
    if (d.h) d.h.close();
    d.h = P4().overlay((g) => {
      const w = W(), pl = player();
      if (w.fight !== c || !pl) return;
      const s = u(pl.x, pl.y, 0);
      const k = d.cd > 0 ? 1 - d.cd / 3 : 1;
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(Math.round(s.x) - 17, Math.round(s.y) - 68, 34, 6);
      g.fillStyle = k >= 1 ? '#ffd83c' : '#a89a60'; g.fillRect(Math.round(s.x) - 16, Math.round(s.y) - 67, Math.round(32 * k), 4);
      text(g, '到窗边 ' + Math.max(0, Math.round(KQ.window - pl.x)) + ' px', 620, 14, '#fff4d6', 12, 'right', '#000000');
    }, { z: 2 });
    S.hint('往右爬到走廊窗边（→）。J：派丰收抱住吉良的腿', 7);
  }
  function kqTick(S, c, dt) {
    const d = c.data, p = player(), kr = S.actor('kira');
    if (!d.init) kqInit(S, c);
    if (!kr) return;
    p.dodgeCd = 999;
    d.cd = Math.max(0, d.cd - dt);
    const lp = G.input.lastPress('attack'), pressed = lp !== d.lastJ;
    d.lastJ = lp;
    if (pressed && d.cd <= 0) {
      d.cd = 3;
      const h = S.spawn('harvest', p.x - 4, p.y - 2, { id: 'hvk' + Math.floor(c.t * 10), facing: -1, shadow: false });
      h.hold = true; h.play('walk');
      S.sfx('doll_scurry', 0.6);
      S.arc(h, kr.x + 6, kr.y + 1, 16, 0.35).then(() => {
        d.holdT = 1.5; S.emote(kr, '……！', 0.8); S.sfx('thud', 0.5);
        G.defer(1.5, () => { h.remove = true; });
      }, G.cancelIgnore);
    }
    if (d.holdT > 0) { d.holdT -= dt; kr.play('hurt'); }
    else if (!d.swat) {
      kr.play('walk');
      kr.facing = p.x > kr.x ? 1 : -1;
      kr.x += kr.facing * KQ.kiraSpeed * dt;
    }
    if (!d.swat && Math.abs(kr.x - p.x) < 14) {
      d.swat = true;
      cine(c, async () => {
        S.summon(kr, { dur: 0.1, rise: 4 });
        S.standAct(kr, 'punch', { dx: 18, z: 6, dur: 0.5 });
        S.sfx('punch_heavy', 0.8); S.shake(3, 0.3);
        S.sfxText('啪', p, { dur: 0.5 });
        await S.animate(0.35, (k) => { p.x += 1.2; });
        p.x = Math.min(p.x, KQ.window - 4);
        kr.x = Math.max(KQ.arena[0] + 4, kr.x - 50);
        S.recall(kr);
        if (!d.swatTold) { d.swatTold = true; S.hint('被追上了也别停！J 让丰收拖住他', 5); }
        d.swat = false;
      });
    }
  }
  // 纽扣段（b10c_button）：最后一只丰收拖着纽扣从走廊（520）往左跑到操场的仗助（70）。
  //   学生的脚、扫帚碰到就从这一小段开头重来（检查点 520 / 390 / 228）。同一段重来 3 次以后，学生们就让开了
  const BT = { arena: [40, 630], start: 520, cps: [520, 390, 228], goal: 120 };
  const WALKERS = [
    { cid: 'kid', x0: 420, x1: 510, y: 160, sp: 34 }, { cid: 'fan_a', x0: 400, x1: 500, y: 170, sp: 26 },
    { cid: 'fan_b', x0: 250, x1: 370, y: 152, sp: 30 }, { cid: 'kid', x0: 130, x1: 220, y: 166, sp: 36 },
  ];
  const BROOM = { x0: 280, x1: 340, every: 3.2, on: 1.0 };
  function btInit(S, c) {
    const d = c.data, p = player();
    d.init = true; d.cp = 0; d.fails = [0, 0, 0]; d.broomT = 0;
    p.x = BT.start; p.y = 162; p.facing = -1; p.speed = 52; p.noGuard = true; p.dodgeCd = 999;
    for (const a of W().stage.actors) if (a.id && /^st6_/.test(a.id)) a.remove = true;
    d.walkers = WALKERS.map((q, i) => {
      const a = S.spawn(q.cid, G.lerp(q.x0, q.x1, Math.random()), q.y, { id: 'st6_' + i, facing: 1 });
      a.hold = true; a.play('walk');
      return Object.assign({ a, dir: Math.random() < 0.5 ? -1 : 1, off: false }, q);
    });
    d.btn = S.actor('btn6') || T().prop(S, 'button', p.x, p.y + 0.5, { id: 'btn6', z: 12 });
    if (d.h) d.h.close();
    d.h = P4().overlay((g) => {
      const w = W();
      if (w.fight !== c) return;
      const on = d.broomT % BROOM.every < BROOM.on;
      const warn = !on && BROOM.every - (d.broomT % BROOM.every) < 0.8;
      if (on || warn) {
        const a = u(BROOM.x0, 172), b = u(BROOM.x1, 142);
        g.save(); g.globalAlpha = on ? 0.5 : 0.25 + 0.2 * Math.sin(clk().ui * 20);
        g.fillStyle = on ? '#c89a62' : '#ffe070';
        g.fillRect(Math.round(a.x), Math.round(b.y), Math.round(b.x - a.x), Math.round(a.y - b.y));
        g.restore();
        if (on) text(g, '扫帚！', Math.round((a.x + b.x) / 2), Math.round(b.y) - 18, '#fff4d6', 12, 'center', '#000000');
      }
      const pl = player();
      if (pl) text(g, '到仗助那里 ' + Math.max(0, Math.round(pl.x - BT.goal)) + ' px', 620, 14, '#fff4d6', 12, 'right', '#000000');
    }, { z: 2 });
    S.hint('把纽扣交给仗助！往左跑（←），躲开学生的脚和扫帚（上下走能绕开）', 8);
  }
  function btTick(S, c, dt) {
    const d = c.data, p = player();
    if (!d.init) btInit(S, c);
    p.dodgeCd = 999;
    d.broomT += dt;
    if (d.btn) { d.btn.x = p.x + p.facing * 2; d.btn.y = p.y + 0.5; d.btn.z = 12; }
    // 检查点
    for (let i = BT.cps.length - 1; i > d.cp; i--) if (p.x <= BT.cps[i]) { d.cp = i; S.sfx('blip', 0.4); break; }
    const easy = d.fails[d.cp] >= 3;
    let hitBy = null;
    for (const q of d.walkers) {
      const a = q.a;
      a.x += q.dir * q.sp * dt;
      if (a.x < q.x0) { a.x = q.x0; q.dir = 1; }
      if (a.x > q.x1) { a.x = q.x1; q.dir = -1; }
      a.facing = q.dir;
      if (easy) { a.y = G.lerp(a.y, 145, Math.min(1, dt * 3)); continue; }
      if (Math.abs(a.x - p.x) < 9 && Math.abs(a.y - p.y) < 6) hitBy = 'foot';
    }
    const broomOn = d.broomT % BROOM.every < BROOM.on;
    if (!easy && broomOn && p.x > BROOM.x0 && p.x < BROOM.x1) hitBy = 'broom';
    if (hitBy && !d.reset) {
      d.reset = true;
      d.fails[d.cp]++;
      cine(c, async () => {
        S.sfx(hitBy === 'broom' ? 'whoosh' : 'thud', 0.6);
        S.sfxText(hitBy === 'broom' ? '唰' : '咚', p, { dur: 0.5 });
        p.flash = 1;
        await S.animate(0.3, (k) => { p.alpha = 1 - 0.7 * k; });
        p.x = BT.cps[d.cp]; p.y = 162; p.facing = -1; p.alpha = 1;
        if (d.fails[d.cp] === 3) S.hint('学生们好像察觉到了什么，让开了路', 5);
        d.reset = false;
      });
    }
  }
  R.killerQueen = async function (S) {
    // ---- 1 放学路上（过场）：吉良、杀手皇后、硬币炸弹
    S.party(['shigechi'], { leader: 'shigechi' });
    await S.setStage('jhs_ch6', { x: 200, y: 160, facing: -1, music: null, fade: false });
    S.state('pm', 0.9);
    const sg = S.player;
    const kr = S.spawn('kira', -20, 158, { id: 'kira', facing: 1, name: '西装男人' });
    if (kr.setStand && !kr.stand) kr.setStand('killerqueen');
    G.world.focus = { x: 140 }; G.world.snapCamera();
    await S.fadeIn(0.6);
    S.mark('b10_start');
    await S.say('shigechi', '得赶快告诉仗助……那个纸袋里的东西……', { expr: 'shock' });
    await S.walk(kr, 110, 158, { speed: 40 });
    await S.say('kira', '……同学。你拿错了我的纸袋。', { actor: kr, name: '西装男人' });
    await S.say('shigechi', '……！你、你就是那个纸袋的主人？', { expr: 'shock' });
    S.sfx('menacing', 0.7);
    S.nameCard('kira', { y: 100 });
    await S.say('kira', '看见了，就没办法了。我只想安安静静地生活。', { actor: kr, name: '吉良', expr: 'rage' });
    await S.summon(kr, { dur: 0.3, rise: 6, card: true });
    await S.say('shigechi', '替、替身！丰收——！', { expr: 'rage' });
    // 丰收扑上去，从他口袋里扯出一枚 100 日元
    const hs = [];
    for (let k = 0; k < 6; k++) {
      const h = S.spawn('harvest', sg.x - 6, sg.y - 2 + (k % 3) * 4, { id: 'hvs' + k, facing: -1, shadow: false });
      h.hold = true; h.play('walk'); hs.push(h);
      S.walk(h, kr.x + 8 + (k % 3) * 4, kr.y + (k % 2) * 4, { speed: 120 }).catch(G.cancelIgnore);
    }
    S.sfx('doll_scurry', 0.9);
    await S.wait(0.6);
    const coin = T().prop(S, 'coin100', kr.x + 8, kr.y + 0.5, { id: 'kq_coin', z: 14 });
    await S.say('shigechi', '嘿嘿，一百日元！钱我最喜欢了！', { expr: 'smile' });
    if (coin) await S.arc(coin, sg.x - 8, sg.y + 0.5, 18, 0.5);
    await S.say('kira', '……那枚硬币，杀手皇后已经碰过了。', { actor: kr, name: '吉良', expr: 'smile' });
    // 硬币炸开：只有白光。丰收挡在重清前面
    for (const [k, h] of hs.entries()) { h.x = sg.x - 12 + k * 2; h.y = sg.y + 1; }
    S.sfx('explosion', 0.9);
    S.flash(0.5, 1, '#ffffff');
    S.shake(4, 0.5);
    S.mark('b10_coin_bomb');
    if (coin) coin.remove = true;
    for (const h of hs) h.remove = true;
    sg.state = 'down'; sg.play('down');
    await S.wait(0.8);
    await S.say('shigechi', '……丰、丰收挡住了……', { expr: 'shock' });
    await S.say('kira', '你的朋友……叫什么名字？', { actor: kr, name: '吉良' });
    await S.say('shigechi', '仗……仗助和亿泰……你这个杀人犯，他们会揍扁你的！', { expr: 'rage' });
    S.recall(kr);
    await S.vs({ key: 'killerqueen', hero: 'shigechi', enemy: { cid: 'kira', anim: 'idle' } });
    G.uifx.vsTag('killerqueen');
    // ---- 2 爬回学校
    crawlPlay(sg, { walk: 'crawl', idle: 'crawl', guard: 'crawl', dodge: 'crawl' });
    sg.state = 'idle';
    G.world.focus = null;
    S.mark('b10_crawl');
    let h2 = null;
    await S.fight({
      id: 'b10_kq', arena: KQ.arena, lead: 'shigechi', swap: false, music: 'battle', after: null, playerMinHp: 1, losable: false,
      energy: { start: 0 }, steps: { n: 1, label: '爬到走廊窗边' },
      testHint: (ctx) => { const k = S.actor('kira'); return { x: Math.round(player().x), kira: k ? Math.round(k.x) : null, cd: ctx.data.cd }; },
      tick: (c, dt) => { kqTick(S, c, dt); h2 = c.data.h; },
      endWhen: (c) => !!c.data.init && player().x >= KQ.window,
      onRetry: async () => { if (h2) h2.close(); },
    });
    if (h2) h2.close();
    for (const a of W().stage.actors) if (a.id && /^hvk/.test(a.id)) a.remove = true;
    // 窗边：喊不出来的“仗助”。白光、剪影，丰收一只只消失；最后一只扯下了吉良袖口的纽扣
    crawlRestore(sg);
    sg.state = 'idle'; sg.play('cry');
    kr.hold = true; kr.play('walk');
    S.mark('b10_window');
    await S.say('shigechi', '仗助——！亿泰——！我、我在这儿……', { expr: 'shock' });
    await S.walk(kr, sg.x - 18, kr.y, { speed: 30 });
    S.face(kr, 1);
    const last = S.spawn('harvest', kr.x + 4, kr.y, { id: 'hv_btn', facing: 1, shadow: false });
    last.hold = true; last.play('idle');
    await S.say('kira', '安静点。窗户那边，听不见的。', { actor: kr, name: '吉良' });
    await S.summon(kr, { dur: 0.2, rise: 4 });
    S.standAct(kr, 'punch', { dx: 14, z: 6, dur: 0.6 });
    S.sfx('heartbeat', 0.8);
    S.flash(0.6, 1, '#ffffff');
    sg.tint = { color: '#000000', k: 1 };
    await S.wait(0.8);
    await S.animate(1.2, (k) => { sg.alpha = 1 - k; });
    sg.visible = false; sg.alpha = 1; sg.tint = null;
    S.recall(kr);
    await S.narrate('重清的声音，没能传到窗户那边。', { pos: 'top' });
    S.music('sad', 1.5);
    await S.say('kira', '……袖口的纽扣，掉了一颗？', { actor: kr, name: '吉良', expr: 'shock' });
    await S.walk(kr, 700, kr.y, { speed: 40 });
    kr.visible = false;
    last.remove = true;
    // ---- 3 纽扣：最后一只丰收
    S.party(['harvest'], { leader: 'harvest' });
    await S.setStage('jhs_ch6', { x: BT.start, y: 162, facing: -1, music: 'tension', fade: false });
    S.state('pm', 1);
    const hv = S.player;
    crawlPlay(hv, { walk: 'carry', idle: 'carry' });
    S.mark('b10c_start');
    await S.say(null, '一只丰收，拖着一颗纽扣，往操场跑去。');
    let h3 = null;
    await S.fight({
      id: 'b10c_button', arena: BT.arena, lead: 'harvest', swap: false, music: 'tension', after: null, playerMinHp: 1, losable: false,
      energy: { start: 0 }, steps: { n: 1, label: '把纽扣交给仗助' },
      testHint: (ctx) => ({ x: Math.round(player().x), y: Math.round(player().y), cp: ctx.data.cp, fails: (ctx.data.fails || []).join(',') }),
      tick: (c, dt) => { btTick(S, c, dt); h3 = c.data.h; },
      endWhen: (c) => !!c.data.init && player().x <= BT.goal,
      onRetry: async () => { if (h3) h3.close(); },
    });
    if (h3) h3.close();
    crawlRestore(hv);
    for (const a of W().stage.actors) if (a.id && (/^st6_/.test(a.id) || a.id === 'btn6')) a.remove = true;
    await S.fadeOut(0.6);
    kr.remove = true;
  };

  // =====================================================================================================================
  // 线索小卡：画面中间一张牛皮纸卡片 + 快门声
  // =====================================================================================================================
  R.clueCard = async function (S, what) {
    S.sfx('camera_shutter', 0.8);
    const h = P4().overlay((g, t) => {
      const k = Math.min(1, t / 0.25), x = 320, y = 150;
      g.save();
      g.globalAlpha = k;
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0, 640, 360);
      g.fillStyle = '#3a2a18'; g.fillRect(x - 112, y - 54, 224, 108);
      g.fillStyle = '#e8d4a8'; g.fillRect(x - 108, y - 50, 216, 100);
      g.fillStyle = '#c8b080'; g.fillRect(x - 108, y + 16, 216, 2);
      text(g, '线索', x - 94, y - 42, '#8a3a2a', 12, 'left', null);
      text(g, what, x, y - 18, '#2a1a0a', 16, 'center', null);
      text(g, '西装外套的纽扣', x, y + 24, '#5a4028', 12, 'center', null);
      // 纽扣
      g.fillStyle = '#4c3a74'; g.fillRect(x - 10, y - 2, 20, 14);
      g.fillStyle = '#7a64a6'; g.fillRect(x - 8, y, 16, 10);
      g.fillStyle = '#f4ecd8'; g.fillRect(x - 4, y + 3, 3, 3); g.fillRect(x + 2, y + 3, 3, 3);
      g.restore();
    }, { z: 6 });
    await S.wait(2.2);
    h.close();
  };
})();
