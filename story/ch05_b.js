// ch05.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch05 || (window.JOJO_PARTS.ch05 = { links: [] });
  const {
    G, J, T, F, X, lines, pick, sayBy, snd, amb, calmStands, HW, MR, FT, KS, BR, fitStage, footY,
    roll, place, party, wheelSpec, BRAIN_ARENA, streetArena, josephDamage, loversHUD, DAN_ORDERS,
  } = P;

  async function streetTask(c, index) {
    const d = c.data;
    if (d.transition || !J.valid(c)) return;
    d.transition = true; d.phase = 'street'; d.command = index; c.swap = false;
    await J.qte(c, async () => {
      const S = G.S, cmdA = KS('command'), br = KS('bridge'), bra = KS('bracelet'), ven = KS('vendor');
      // 每项命令在街上不同的位置做：桥在排水沟、挠背在丹站的地方、偷手镯从摊子左边 184 px 处走过去
      const startX = index === 0 ? br[0] - 26 : index === 1 ? cmdA[0] - 24 : bra[0] - 186;
      S.party(['jotaro'], { leader: 'jotaro' });
      c.spec.arena = streetArena();
      await J.transfer(c, 'karachi_ch5', startX, null);
      if (!J.valid(c)) return;
      loversHUD(c);
      for (const e of c.enemies()) e.visible = false;
      // 承太郎开打时被 bench:'hide' 藏起来了：换他上场要重新显示
      const pl = G.world.player; pl.visible = true; pl.alpha = 1; pl.scale = 1; pl.x = startX; pl.y = 164;
      G.world.snapCamera();
      const dan = S.spawn('steelydan', index === 0 ? br[0] - 60 : cmdA[0], 162, { id: 'dan_command', team: 'npc' });
      dan.facing = index === 0 ? 1 : -1; dan.standReact = false; dan.talk = null;
      let ok = false;
      await S.say('steelydan', DAN_ORDERS[index], { pos: 'bottom' });
      d.streetAttack = () => {
        if (G.input.hit('attack')) {
          G.input.consume('attack'); G.input.take('attack');
          josephDamage(c, (G.MOVES.SP_J1.dmg || 10) * 2); G.ui.hint('打他 = 伤害 ×2 打到乔瑟夫身上！');
        }
      };
      if (index === 0) {
        // 趴在排水沟上当桥：按住 L 三秒；松手就从头算。丹在第 1.5 秒起踩着走过去
        let held = 0, last = G.clk.ui, walked = false;
        pl.x = br[0]; pl.y = Math.min(br[1], 172); pl.facing = 1;
        G.ui.hint('按住 L 三秒趴下当桥；按 J 会伤到乔瑟夫', 12);
        ok = await J.inputTask(c, { time: 8, tick: ctx => {
          d.streetAttack();
          const now = G.clk.ui, down = G.input.isDown('guard');
          held = down ? held + now - last : 0; last = now;
          ctx.player.play(down ? 'down' : 'idle');
          // 丹走过“桥”：用 steelydan.walk（4 帧 6 fps），走完自动回 idle
          if (held >= 1.5 && !walked) { walked = true; S.walk(dan, br[0] + 40, 162, { speed: 40, anim: 'walk', endAnim: 'idle' }).catch(G.cancelIgnore); }
          d.commandProgress = held / 3;
          return held >= 3;
        } });
        if (ok) await S.say('steelydan', '嗯～这座桥踩着真舒服。', { pos: 'bottom' });
      } else if (index === 1) {
        let count = 0, lastKey = 'right';
        pl.x = dan.x - 14; pl.facing = 1; dan.facing = -1;
        G.ui.hint('四秒内 ←→ 交替 16 次给他挠背', 8);
        ok = await J.inputTask(c, { time: 4, tick: ctx => {
          d.streetAttack();
          for (const key of ['left', 'right']) if (G.input.hit(key) && key !== lastKey) { lastKey = key; count++; ctx.player.play('point', { restart: true }); }
          ctx.player.facing = 1;
          d.commandProgress = count / 16;
          return count >= 16;
        } });
        if (ok) await S.say('steelydan', '左边一点……对对对，就是那里。', { pos: 'bottom' });
      } else {
        // 偷手镯：老板 2 秒看着你、2 秒背过身；看着你的时候还在走 = 被发现，这一项立刻算失败（不用干等 60 秒）
        let x = startX, last = G.clk.ui;
        const vendor = S.spawn('npc_townsfolk', ven[0], footY('karachi_ch5', ven[1] + 2), { id: 'bracelet_vendor', team: 'npc' });
        vendor.standReact = false; vendor.talk = null;
        G.ui.hint('老板转过来就停，背过身再走，到柜台按 E', 15);
        ok = await J.inputTask(c, { time: 60, fail: () => d.caught, tick: (ctx, t) => {
          d.streetAttack();
          const now = G.clk.ui, dt = now - last; last = now;
          const watching = t % 4 < 2;
          d.vendorWatching = watching; d.vendorTurnIn = 2 - t % 2; vendor.facing = watching ? -1 : 1;
          const moving = G.input.isDown('right') || G.input.isDown('left');
          if (watching && moving) { d.caught = true; G.uifx.sfx('！？', vendor); return false; }
          if (d.caught) return false;
          if (moving) { x = G.clamp(x + (G.input.isDown('right') ? 1 : -1) * 55 * dt, startX - 20, startX + 192); ctx.player.facing = G.input.isDown('right') ? 1 : -1; }
          ctx.player.x = x; ctx.player.play(moving ? 'walk' : 'idle');
          d.commandProgress = (x - startX) / 184;
          return x >= startX + 178 && G.input.okHit();
        } });
        vendor.remove = true;
        if (d.caught) G.ui.hint('被老板发现了！', 3);
      }
      if (!J.valid(c)) return;
      d.streetResults.push(ok);
      if (ok) { d.bill++; snd('invoice_stamp', 'ding', { vol: .6 }); G.ui.hint('账单 +1（共 ' + d.bill + ' 笔）'); }
      else { josephDamage(c, 10); G.ui.hint('命令失败，乔瑟夫 -10。'); }
      dan.remove = true; d.round = index + 1; d.streetAttack = null; d.caught = false;
      S.party(['kakyoin', 'polnareff'], { leader: 'kakyoin' });
      c.spec.arena = BRAIN_ARENA.slice();
      await J.transfer(c, 'brain_ch5', BR('arrive')[0], null);
      for (const e of c.enemies()) e.visible = true;
      for (const a of G.party.members) a.scale = .5;
      d.phase = 'brain'; d.nextStreet = c.t + 35; d.nextDrain = c.t + 10; d.spentSince = null; c.swap = true; loversHUD(c);
      if (d.round >= 3 && c.boss) {
        c.boss.minHp = 0;
        // 血条早就打空（一直卡在最低 1 HP）：三项命令做完就直接收尾，不让玩家再补一下才能出来
        if (c.boss.hp <= 1) { c.boss.hp = 0; G.combat.ko(c.boss, G.world.player); }
      }
    });
    d.transition = false;
  }
  G.BOSS25.lovers = () => J.base('b11_lovers', 'kakyoin', BRAIN_ARENA.slice(), {
    // 规划：输 = 乔瑟夫 HP 0（不是脑内操作角色倒下）。操作角色最低 1 HP，脑内每被打中一下乔瑟夫 -1
    vs: 'lovers', music: 'battle', swap: true, allies: ['polnareff'], bench: 'hide', playerMinHp: 1, losable: true, par: 150,
    gauge: { label: '乔瑟夫生命', max: 100, value: 100 },
    waves: [[{ actor: 'lovers', kit: 'e_lovers', boss: true, hp: 600, minHp: 1, x: BR('center')[0] + 50, y: BR('center')[1], pivot: 'center', fly: { z: 6, bob: 2 } }]],
    onWave: async (S, i, es, a, c) => {
      // 重试可能从街头阶段失败回来：spec 上的 arena 还是街的，先换回脑内再传送
      c.spec.arena = BRAIN_ARENA.slice();
      if (G.world.stage.id !== 'brain_ch5') await J.transfer(c, 'brain_ch5', BR('arrive')[0], BR('center')[0] + 50);
      const d = c.data;
      Object.assign(d, { joHp: 100, bill: 0, round: 0, phase: 'brain', nextStreet: 35, nextDrain: 10, transition: false, commandProgress: 0, streetResults: [], pulseUntil: 0, spentSince: null });
      // 重试：上一轮的假身不归战斗管理，先清掉
      for (const o of G.world.stage.actors) if (o._cloneOf) o.remove = true;
      S.party(['kakyoin', 'polnareff'], { leader: 'kakyoin' });
      for (const m of G.party.members) m.scale = .5;
      // onWave 时还没开打（W.combat 假），party.set 会把波鲁纳雷夫设成 npc：Q 换人只认 player / ally，这里改回 ally
      const pol = G.party.get('polnareff'); if (pol) { pol.team = 'ally'; pol.visible = true; }
      const b = es[0];
      d.clones = G.AI.clones(b, 3, { word: '是假身！' }); d.trueLover = b;
      // 假身只负责混淆（绕着真身转、挨打时“是假身！”），不出招：AI.clones 默认的 brain 返回 false 会走通用 AI，四只一起放孢子
      for (const e of d.clones) { e.alpha = 1; e.brain = () => true; }
      d.draw = (P, ctx) => {
        if (d.phase !== 'brain') return;
        const px = G.px, cx = G.cam.x || 0;
        // 神经节：电信号走到那里时亮一下（背景 nodes）
        for (const [k, n] of BR('nodes').entries()) { const on = (ctx.t * 1.3 + k * .37) % 1 < .18; if (on) px.ring(P, n[0] - cx, n[1] - 10, 4, 1, '#fff2a8'); }
        if (ctx.boss) { const e = ctx.boss; G.FX.glint(P, e.x - cx, e.y - e.z - 4, ctx.t % 1, 0, { size: 4, dur: 1 }); }
      };
      S.hint('只打带光点的真身，Q 换人；被打中乔瑟夫也会痛', 12);
      loversHUD(c);
      c.on('hurt', e => { if (d.phase === 'brain' && e.dmg) josephDamage(c, 1); });
    },
    tick(c, dt) {
      const d = c.data;
      if (d.pulseUntil && c.t >= d.pulseUntil) { d.pulseUntil = 0; if (G.world.stage.id === 'brain_ch5') G.S.state('pulse', 0); }
      if (d.phase !== 'brain' || d.transition) return;
      if (d.round >= 3 && (!d.trueLover || d.trueLover.dead || d.trueLover.remove)) { for (const e of d.clones) e.remove = true; c.end(); return; }
      for (const [i, e] of d.clones.entries()) if (c.boss) { e.x = c.boss.x + Math.sin(c.t * 1.4 + i * 2.1) * 26; e.y = c.boss.y + Math.cos(c.t + i * 2) * 12; }
      if (c.t >= d.nextDrain) { d.nextDrain = c.t + 10; josephDamage(c, 3); }
      // 前三轮真身最低 1 HP（打不死）。血条打空了还干等 35 s 计时，玩家会以为卡在乔瑟夫脑子里：见底 1.5 s 后直接开下一项命令
      const b = c.boss, spent = !!b && b.hp <= (b.minHp || 0) + 1;
      if (!spent) d.spentSince = null; else if (d.spentSince == null) d.spentSince = c.t;
      if (d.round < 3 && (c.t >= d.nextStreet || spent && c.t - d.spentSince >= 1.5)) streetTask(c, d.round).catch(G.cancelIgnore);
    },
    after: async (S, es, a, c) => {
      F().ch5Bill = c.data.bill; F().ch5StreetResults = c.data.streetResults.slice();
      for (const e of c.data.clones) e.remove = true;
      // after 里 W.combat 还开着，镜头仍按脑内场地取景：账单结清的站位在街上 x 246–392，要先换成整条街的场地
      c.spec.arena = streetArena();
      S.insertUI(null); G.hud.reset(); G.uifx.vsTag(null);
      await billSettled(S, c.data.bill);
    },
    failWhen: c => c.data.joHp <= 0,
    testHint: c => ({ phase: c.data.phase, round: c.data.round, joHp: c.data.joHp, bill: c.data.bill, streetIn: c.data.nextStreet - c.t, command: c.data.command,
      progress: c.data.commandProgress, vendorWatching: c.data.vendorWatching, vendorTurnIn: c.data.vendorTurnIn, trueX: c.boss && c.boss.x }),
  });

  // 恋人被逐出 → 想钻女孩的耳朵、被法皇的触须捆住 → 丹让它钻承太郎的耳朵 → L 捏住 → 丹求饶 → 账单一笔一笔演欧拉 → 账单结清
  async function billSettled(S, bill) {
    party(S);
    // 开打时 bench:'hide' 把承太郎 / 乔瑟夫藏了，而 after 在战斗收尾恢复现场之前就跑：转场淡入这段先让所有人显示，不然要等下面 place 才冒出来
    for (const a of G.party.members) { a.visible = true; a.alpha = 1; }
    await S.setStage('karachi_ch5', { x: KS('girl')[0] - 40, y: 164, music: 'battle' });
    const gx = KS('girl')[0];
    for (const [cid, dx] of [['jotaro', -40], ['joseph', -110], ['kakyoin', -78], ['polnareff', -60]]) place(S, cid, gx + dx, 164, 1);
    const jos = S.actor('joseph'); if (jos) S.pose(jos, 'lie');
    const girl = S.spawn('npc_kid', gx, footY('karachi_ch5', KS('girl')[1]), { id: 'c5_girl_end', team: 'npc', name: '女孩' }); girl.facing = -1; girl.standReact = false; girl.talk = null;
    const dan = S.spawn('steelydan', gx + 36, 162, { id: 'dan_finish', team: 'npc' }); dan.facing = -1; dan.standReact = false; dan.talk = null;
    if (jos) S.unpose(jos);
    await lines(S, [['joseph', '……呼。脑袋里那只虫子，被赶出来了！'], ['kakyoin', '它想钻进旁边那个女孩的耳朵！法皇之绿——抓住它！']]);
    S.fx('tendrils', { pts: [[[gx - 60, 150], [gx - 6, 128]], [[gx - 60, 156], [gx - 2, 132]]], colour: '#40d060' }, { life: 1.2 });
    S.sfx('hiero_tentacle', .7); await S.wait(.5);
    await lines(S, [['steelydan', '啧……那就钻进承太郎的耳朵！'], ['joseph', '承太郎，小心！']]);
    const press = await S.press({ key: 'guard', window: .5, failOk: true, label: 'L 捏住恋人' });
    S.sfx('punch', .5);
    await S.say('jotaro', press === 'miss' ? '……早就看见了。' : '白金之星。捏住它。');
    await lines(S, [['steelydan', '好、好啦好啦……刚才都是玩笑。我请你们吃饭，怎么样？'], ['jotaro', '你的账单……我来结。']]);
    // 账单：每完成一项命令一笔，一笔 30 拳（规划）；同伴 AI 不出手，只演拳数
    const hits = Math.max(1, bill) * 30;
    await S.title('invoice');
    const C = G.combat.createC(S.player);
    await C.rush(Math.max(.6, hits / 60), { dmg: false });
    S.pose(dan, 'down'); S.fx('burst', { x: dan.x, y: 130, n: 32 }); snd('invoice_stamp', 'punch_heavy');
    S.arc(dan, dan.x + 220, 160, 70, .8).catch(G.cancelIgnore);
    await S.wait(.4);
    await S.say(null, '账单结清（' + bill + ' 笔，' + hits + ' 拳）');
    dan.remove = true; girl.remove = true;
    await S.title('saiki');
  }

  // ================================================================ 公路（road_ch5）
  async function roadIntro(S) {
    calmStands();
    await S.setStage('road_ch5', { x: HW('party_car')[0], y: 160, music: 'travel' });
    amb(S, 'wind_loop', 'wind', .16);
    for (const a of G.party.members) a.visible = false;
    const car = T.prop(S, 'car', HW('party_car')[0], HW('lanes')[1], { id: 'intro_car' });
    const chase = S.spawn('wheel', HW('wheel_start')[0] + 40, HW('lanes')[1], { id: 'chase_car', team: 'npc' });
    chase.skin = 'car'; chase.standReact = false; chase.talk = null; chase.alpha = 0;
    T.tick(() => { if (car && !car.remove) car.z = Math.sin(G.clk.world * 26) * .4; return !car || car.remove; });
    await lines(S, [['joseph', '再往西，就是巴基斯坦。安妮，后座坐稳一点。'], ['anne', '我又不是小孩子。……倒是后面那辆车，怎么一直贴着我们？']]);
    await S.animate(.8, k => { chase.alpha = k; chase.x = HW('wheel_start')[0] + 40 - k * 40; });
    await lines(S, [['polnareff', '喂——！要超车就超过去啊！'], ['polnareff', '……它就是不超。']]);
    snd('car_horn', 'car_engine', { vol: .5 }); S.shake(1, .2);
    await lines(S, [['kakyoin', '刚才已经是第二次了。驾驶座的玻璃太脏，看不清是谁在开。'], ['jotaro', '……老头子，看路。我来盯住它。']]);
    chase.remove = true; if (car) car.remove = true;
    await S.fight(G.BOSS25.wheelroad());
  }

  // ================================================================ 悬崖路肩（cliff_ch5）：车顺着岩壁爬下来 → 第 9 战段 2 → ZZ → 安妮道别
  async function cliffBattle(S) {
    calmStands(); party(S);
    await S.setStage('cliff_ch5', { x: MR('arrive')[0], y: 162, music: 'tension' });
    amb(S, 'wind_loop', 'wind', .1);
    S.state('oil', 0); S.state('hole', 0); S.state('scorch', 0);
    const pc = MR('party_car'), ar = MR('arrive');
    const car = T.prop(S, 'car', pc[0], pc[1], { id: 'stopped_car' });
    for (const [cid, dx, dy] of [['jotaro', -10, 0], ['joseph', 30, 4], ['kakyoin', 12, -6], ['polnareff', -30, 6]]) place(S, cid, ar[0] + dx, footY('cliff_ch5', ar[1] + dy), -1);
    const anne = S.actor('anne') || S.spawn('anne', pc[0] - 24, footY('cliff_ch5', pc[1] + 2), { id: 'anne', team: 'npc', name: '安妮' });
    anne.follow = null; anne.x = pc[0] - 24; anne.y = footY('cliff_ch5', pc[1] + 2); anne.facing = -1; anne.visible = true;
    await lines(S, [['joseph', '可恶……被它逼到悬崖边上来了。'], ['anne', '那、那辆车呢？刚才明明在后面……']]);
    // 车从崖顶顺着岩壁爬下来（世界 y 留在落地点、用 z 当高度：影子和前后遮挡都按落地点算）
    const top = MR('cliff_top'), land = MR('wheel');
    const wheel = S.spawn('wheel', top[0], land[1], { id: 'wheel_climb', team: 'npc', shadow: false });
    wheel.standReact = false; wheel.talk = null; wheel.z = land[1] - top[1]; S.pose(wheel, 'climb');
    snd('car_engine', null, { vol: .6 }); S.sfx('rumble', .5);
    await S.animate(2.2, k => { wheel.x = top[0] + (land[0] - top[0]) * k; wheel.z = (land[1] - top[1]) * (1 - k); if (Math.random() < .2) S.fx('dust', { x: wheel.x, y: wheel.y - wheel.z, n: 2 }); });
    wheel.z = 0; S.unpose(wheel); wheel.skin = 'car'; S.shake(3, .3); S.fx('dust', { x: land[0], y: land[1], n: 14 });
    await lines(S, [['polnareff', '这不是普通汽车！它竟然沿着岩壁爬下来了！']]);
    S.standCard('wheeloffortune');
    await S.wait(1.2);
    S.pose(wheel, 'spray'); snd('gas_rain', 'drip', { vol: .6 }); S.state('oil', 1);
    await lines(S, [['anne', '下、下雨了？'], ['jotaro', '……不对。这不是雨。'], ['jotaro', '是汽油。'], ['kakyoin', '它想把火引到你身上——别让车头对着你！']]);
    S.unpose(wheel); wheel.remove = true;
    anne.visible = false;
    await S.fight(wheelSpec({ trial: false, wrap: s => s }));
    await zzReveal(S, car);
  }
  // ZZ 现形：车门打开，爬出一个小个子、两条手臂粗得吓人的男人 → 地面裂开，承太郎从坑里爬出来 → ZZ 求饶被一拳打飞
  async function zzReveal(S, car) {
    party(S);
    const land = MR('wheel'), tn = MR('tunnel');
    const ar = MR('arrive');
    for (const [cid, dx] of [['joseph', 60], ['kakyoin', 40], ['polnareff', 20]]) place(S, cid, ar[0] + dx, footY('cliff_ch5', ar[1]), -1);
    const jt = S.actor('jotaro'); if (jt) { jt.visible = false; jt.follow = null; }
    for (const a of G.world.stage.actors) if (a.cid === 'wheel') a.remove = true;
    const flipped = S.spawn('wheel', land[0], land[1], { id: 'wheel_flipped', team: 'npc' }); flipped.skin = 'car'; flipped.rot = Math.PI; flipped.standReact = false; flipped.talk = null;
    const zz = S.spawn('zz', land[0] + 26, footY('cliff_ch5', land[1] + 4), { id: 'zz_reveal', team: 'npc', name: 'ZZ' }); zz.facing = 1; zz.standReact = false; zz.talk = null; zz.alpha = 0;
    S.sfx('door', .7);
    await S.animate(.5, k => { zz.alpha = k; });
    S.nameCard('zz');
    await lines(S, [['zz', '嘿嘿嘿……烧成灰了吧？命运之轮的车轮下面，可从来没有活人！'], ['polnareff', '……承太郎呢？刚才明明还在火里——']]);
    // 地面裂开：背景 key hole（在锚点 tunnel）；旧背景没画坑就用裂纹顶上
    S.state('hole', 1); S.fx('crack', { x: tn[0], y: tn[1], w: 30 }, { life: 2 }); S.sfx('rumble', .8); S.shake(3, .5);
    await S.wait(.5);
    if (jt) { jt.visible = true; jt.x = tn[0]; jt.y = footY('cliff_ch5', tn[1] - 2); jt.facing = -1; jt.z = -10; jt.alpha = 1; }
    S.fx('dust', { x: tn[0], y: tn[1], n: 18 });
    if (jt) await S.animate(.5, k => { jt.z = -10 + 10 * k; });
    S.sfxText('ギクッ!', { x: 220, y: 150 });
    await lines(S, [['zz', '你、你不是已经被烧掉了吗？！'], ['jotaro', '火往上烧。……地底下，它追不上来。']]);
    await T.fullbody3(S, { cid: 'jotaro', anim: 'pose', cap: true, dur: 1.2 });
    await lines(S, [['zz', '饶、饶命！我只是收钱开车的！车、车坏了我也要赔钱的啊！'], ['jotaro', '……']]);
    S.impact('invert'); S.sfx('punch_heavy'); S.sfxText('ORA!', { x: 300, y: 140 });
    S.pose(zz, 'down'); S.arc(zz, zz.x - 160, zz.y, 60, .7).catch(G.cancelIgnore);
    await S.wait(.8); zz.remove = true;
    await lines(S, [['joseph', '……轮胎都朝天了。这辆车，以后是没法再追我们了。']]);
    flipped.remove = true;
  }
  // SPW 的车来接安妮（第 13 天）：一个个道别
  async function anneFarewell(S) {
    calmStands(); party(S);
    S.state('oil', 0);
    const sp = MR('spw_car'), ar = MR('arrive');
    const bx = Math.max(ar[0], sp[0] + 76);   // 众人站在 SPW 的车右边，中间留给安妮走过去
    // 2026-10-20：四人往左收 14–36 px（原来是 0/26/48/70，波鲁纳雷夫正好压在车身 x 263–301 上）
    for (const [cid, dx] of [['jotaro', -14], ['joseph', 4], ['kakyoin', 20], ['polnareff', 36]]) place(S, cid, bx + dx, footY('cliff_ch5', ar[1] + 2), -1);
    await S.say(null, '第十三天。SPW 财团的车，顺着山路开了过来。');
    const spwCar = T.prop(S, 'spw_jeep', -40, footY('cliff_ch5', sp[1]), { id: 'spw_car' });
    if (spwCar) { const stopRoll = roll(spwCar); await S.walk(spwCar, sp[0], footY('cliff_ch5', sp[1]), { speed: 120, anim: 'idle', endAnim: 'idle' }); stopRoll(); }
    const staff = S.spawn('npc_spw', sp[0] + 22, footY('cliff_ch5', sp[1] - 2), { id: 'spw_staff', team: 'npc', name: 'SPW 财团' }); staff.facing = 1; staff.standReact = false; staff.talk = null;
    const anne = S.actor('anne') || S.spawn('anne', ar[0] - 40, footY('cliff_ch5', ar[1]), { id: 'anne', team: 'npc', name: '安妮' });
    anne.follow = null; anne.visible = true; anne.alpha = 1; anne.x = bx - 26; anne.y = footY('cliff_ch5', ar[1] + 4); anne.facing = 1;
    await S.say('npc_spw', '乔斯达先生，这位小姐由我们送去机场。家里人已经联系上了。', { name: 'SPW 财团', actor: staff });
    await lines(S, [['joseph', '这次是真的回家了。别再躲进别人的船里，听见没有？'], ['anne', '知道啦……别用那种哄小孩的口气。']]);
    const bye = async (cid, mine, theirs) => {
      const m = S.actor(cid); if (m) anne.facing = m.x > anne.x ? 1 : -1;
      await S.say('anne', mine, { name: '安妮', actor: anne }); await S.say(cid, theirs);
    };
    await bye('joseph', '老爷爷，以后别再开车撞东西了。……飞机也少坐。', '哈哈哈！这、这个嘛……我尽量！');
    await bye('polnareff', '你的头发，下次见面还会竖得这么高吗？', '当然！这可是我的骄傲！');
    await bye('kakyoin', '樱桃……别再在别人面前那样舔了，好恶心。', '……我会注意的。');
    await bye('jotaro', '空条……承太郎。我念对了吧？', '……嗯。');
    S.pose(anne, 'wave');
    await S.say('anne', '你们要活着回来哦。我长大以后，会变成大美女的！', { name: '安妮', actor: anne });
    await S.say('jotaro', '……呀嘞呀嘞。');
    S.unpose(anne);
    await S.walk(anne, sp[0] + 4, footY('cliff_ch5', sp[1]), { speed: 70 });
    anne.remove = true; staff.remove = true; F().anneLeft = true;
    if (spwCar) { const stopRoll = roll(spwCar); await S.walk(spwCar, -60, footY('cliff_ch5', sp[1]), { speed: 110, anim: 'idle', endAnim: 'idle' }); stopRoll(); }
    if (spwCar) spwCar.remove = true;
    await lines(S, [['polnareff', '……突然安静下来了。'], ['joseph', '走吧。车还能开——这次我会小心的。']]);
  }

  // ================================================================ 雾之镇（fog_ch5，fog_town 640 宽）
  //   至少两样不同的异常才能找恩雅进旅馆。线索：花京院 U 触须碰居民手腕“没有脉搏”、承太郎 U“影子不会动”、乔瑟夫 U 念写公告板
  //   “整个镇子罩在骷髅形状的雾里”、墓地新坟、停住的钟、公告板寻人启事、井里没有水声、路灯四周没有虫子。
  //   波鲁纳雷夫 U 剑挑牌坊上生锈的铁丝：手背划了一道小口子（第一个“洞”，伏笔，不挡推进）。
  function memberTalkFog() {
    T.memberTalk({
      joseph: async S => S.say('joseph', pick('c5foJo', ['这雾……连三步外的人都看不清。', '镇上的人一直在笑。……笑得我后背发凉。'])),
      kakyoin: async S => S.say('kakyoin', pick('c5foKa', ['太安静了。连狗叫都没有。', '这么大的雾，地面却是干的。'])),
      polnareff: async S => S.say('polnareff', pick('c5foPo', ['我先说好，今晚我要一个人睡一间！', '……啊，好想上厕所。'])),
      jotaro: async S => S.say('jotaro', pick('c5foJt', ['……', '……这镇子，不对劲。'])),
    });
  }
  function clue(S, key, who, text) {
    return (async () => {
      const n = J.unique('fogClues', key);
      await S.say(who, text);
      S.hint('发现异常 ' + Math.min(n, 2) + '/2' + (n >= 2 ? '，去旅馆找恩雅婆婆。' : '，再调查一处不同的异常。'), 7);
    })();
  }
  function setupFog() {
    const st = fitStage('fog_ch5');
    st.props = []; st.triggers = [];
    st.state = Object.assign({}, st.state, { mist: 1, night: 0 });
    const [rx, ry] = FT('resident'), [r2x, r2y] = FT('resident2'), [gx, gy] = FT('guest'), [ix, iy] = FT('inn');
    const say = (S, cid, text, name, id) => S.say(cid, text, { name, actor: S.actor(id) });
    st.npcs = [
      T.npc('npc_townsfolk', 'fog_resident', rx, footY('fog_ch5', ry), { facing: 1, label: '居民', name: '居民', talk: S => say(S, 'npc_townsfolk', pick('c5res', ['欢迎……欢迎……', '欢迎来到……我们的镇子……']), '居民', 'fog_resident') }),
      T.npc('npc_villager_f', 'fog_resident2', r2x, footY('fog_ch5', r2y), { facing: -1, label: '居民', name: '居民', talk: S => say(S, 'npc_villager_f', pick('c5res2', ['旅馆……在那边……欢迎……', '……欢迎。']), '居民', 'fog_resident2') }),
      T.npc('holhorse', 'guest_holhorse', gx, footY('fog_ch5', gy), { facing: -1, label: '抽烟的男人', name: '荷尔·荷斯', talk: S => say(S, 'holhorse', pick('c5hh', ['别看我。我只是路过，找个地方躲雾。', '……当 No.2 的诀窍？就是别站在最前面。']), '荷尔·荷斯', 'guest_holhorse') }),
      T.npc('enya', 'enya_inn', ix, footY('fog_ch5', iy), { facing: -1, label: '旅馆的老婆婆', name: '恩雅婆婆', talk: async S => {
        if (Object.keys(F().fogClues || {}).length < 2) { await say(S, 'enya', pick('c5enya', ['嘿嘿……旅馆就在这儿。别在雾里站着，进来歇歇。', '客人们，雾大，别乱走哟。']), '恩雅婆婆', 'enya_inn'); return; }
        await lines(S, [['jotaro', '没有脉搏，影子也不会动。你这个镇上的人……住得太久了。']]);
        await say(S, 'enya', '……嘿嘿嘿。想知道？那就进来看看。', '恩雅婆婆', 'enya_inn');
        F().justiceStart = true;
      } }),
    ];
    const H = (id, k, label, tags, use, look, o = {}) => { const v = FT(k); return J.hot(id, v[0], footY('fog_ch5', v[1] + 10), label, tags, use, look, Object.assign({ ly: v[1] - 30, r: 22 }, o)); };
    st.hotspots = [
      // 居民（测试器按这个标签找人：花京院 U 摸脉搏、承太郎 U 看影子）
      J.hot('townsfolk', rx, footY('fog_ch5', ry), '居民', ['peek', 'detail'],
        S => clue(S, 'shadow', S.player.cid, '他一直在说欢迎，可脚下的影子一点都不动。'),
        (S, h, p) => p.cid === 'kakyoin' ? clue(S, 'pulse', 'kakyoin', '触须碰到他的手腕……没有脉搏。') : clue(S, 'shadow', p.cid, '雾在流动，他的影子却一点都不动。'),
        { r: 20 }),
      H('gate', 'gate', '镇口的牌坊', ['cut'],
        async (S, h, p) => sayBy(S, p, { joseph: '牌坊上的字被雾遮了一半……「……镇」。连镇名都看不清。', _: '生锈的铁牌坊，牌子歪歪地挂着。' }),
        async S => {
          F().ch5PolCut = true;
          await S.say('polnareff', '牌子快掉下来了，我帮它——嘶。……被铁丝划了一下。');
          await S.say('polnareff', '小口子而已，不痛。……奇怪，怎么连一滴血都没流？');
        }),
      H('lamp', 'lamp', '路灯', [], async (S, h, p) => clue(S, 'lamp', p.cid, '灯亮着，四周却连一只虫子都没有，也听不到一点风声。')),
      H('well', 'well', '井', [], async (S, h, p) => {
        S.sfx('whoosh', .2);   // 只有丢出去的风声——井里没有落水声，才是这条线索
        await clue(S, 'well', p.cid, T.by(p, { joseph: '丢颗石子下去……听不到落水声。这口井，是干的？', _: '石子丢下去，听不到落水的声音。' }));
      }),
      H('graves', 'graves', '墓地', [], async (S, h, p) => clue(S, 'graves', p.cid, '土还是新翻的。这么小的镇子，怎么会有这么多新坟？')),
      H('board', 'board', '公告板', ['nensha'],
        async (S, h, p) => clue(S, 'board', p.cid, '贴满了寻人启事。……一张、两张……全是来旅游的外地人。'),
        async S => {
          await S.photo({ frames: [0, 1, 2], hold: 1.2 });
          await clue(S, 'photo', 'joseph', '念写出来的照片上……整个镇子，罩在一团骷髅形状的雾里！');
        }),
      H('clock', 'clock', '钟楼', [], async (S, h, p) => clue(S, 'clock', p.cid, '钟停在三点十分。……停了很久了，可钟摆还在晃。'), null, { ly: FT('clock')[1] + 10 }),
      H('tree', 'tree', '枯树', [], async (S, h, p) => sayBy(S, p, { kakyoin: '树干上全是抓痕……像是有人被吊在这里过。', polnareff: '这棵树怎么看都不吉利，我们绕过去吧。', _: '一棵枯死的老树，枝杈伸进雾里。' })),
      H('inn_sign', 'inn_sign', '旅馆招牌', [], async (S, h, p) => sayBy(S, p, { joseph: 'HOTEL……这么小的镇子，旅馆倒是挺气派。', _: 'HOTEL。招牌下的门缝里，也全是雾。' }), null, { ly: FT('inn_sign')[1] + 10 }),
      // 纪念品：公告板脚下掉着一张旧明信片（E）
      X.hot('ch5_postcard', FT('board')[0] + 18, footY('fog_ch5', FT('board')[1] + 12), { label: '掉在地上的明信片' }),
    ];
    st.onLook = async (S, p) => S.say(p.cid, T.by(p, { kakyoin: '雾里有东西……但离得太远了。', jotaro: '……没什么特别的。', _: '雾太浓了，看不清。' }));
  }

  // ================================================================ 旅馆大堂（inn_ch5，enya_inn）
  function memberTalkInn() {
    T.memberTalk({
      joseph: async S => S.say('joseph', pick('c5inJo', ['这么偏的镇子，旅馆倒是收拾得很干净。', '老婆婆一个人开旅馆？……不容易啊。'])),
      kakyoin: async S => S.say('kakyoin', pick('c5inKa', ['登记簿上的名字，全被划掉了。', '外面的雾……从门缝里钻进来了。'])),
      polnareff: async S => S.say('polnareff', pick('c5inPo', ['我、我先去一下厕所！马上回来！', '那个鹿头……是不是在看我？'])),
      jotaro: async S => S.say('jotaro', pick('c5inJt', ['……', '……别离开大家太远。'])),
    });
  }

  Object.assign(P, {
    roadIntro, cliffBattle, anneFarewell, memberTalkFog, setupFog, memberTalkInn,
  });
})();
