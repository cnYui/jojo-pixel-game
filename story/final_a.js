// 终章　DIO 的世界 / 直到黎明（照游玩脚本 `fin_终章.md` + 实施文档 `09_终章.md` 整章重写）
//   初版的机关写法沿用：楼梯（台阶读 @steps）、卡车逃亡（L.runner 的骨架改成三条车道 + 绿宝石）、
//   布网 / 钟面瞄准、传讯息、时停（stopDio / stopTick）、手指动了（startGrowth / growthTick）、
//   装死（canPlayDead / playDead）、压路机（roadroller）、最终对冲（finalClash）、DIO 三段（dioFight）。
//   这一版按脚本补齐：出馆分头、黎明自由走动、荷莉、机场自由走动、告别与片尾；台词逐字照脚本。
//   过场一律在场景里演（不再用黑底 L.view 插画），坐标全部从背景导出的 anchors 取（缺了才用默认值）。
//
//   流程：篇章卡 → 大楼梯（F-02）→ 出馆分头（F-03）→ 卡车逃亡（F-04）→ 屋顶布网（F-05）
//   → 传讯息（F-06）→ 对走（F-07）→ DIO 段 1/2/3（F-08~F-10）→ 终结（F-11）
//   → 黎明过场 + 自由走动（F-12）→ 荷莉（F-13）→ 机场过场 + 自由走动（F-14）→ 告别（F-15）→ 片尾
// final.js 按顺序拆成 3 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).final || (window.JOJO_PARTS.final = { links: [] });

  const G = window.G, W = G.world, S = G.S, L = G.LATE, T = G.TPL, M = G.MID, X = G.EXTRA;
  G.TRIAL_SRC = G.TRIAL_SRC || {};   // 星尘试炼的关卡工厂（本文件末尾登记）
  const F = () => G.flags, I = G.input;
  const fallen = ['avdol', 'iggy'];
  function party(active, leader, lost = fallen) { S.party([...active, ...lost], { leader }); lost.forEach(cid => S.leave(cid)); }
  // 新合成的音效还没进数据包时用现成的顶上（直接播不存在的名字会记 missingSfx）
  const hasSnd = n => !!(G.audio && G.audio.has && G.audio.has(n));
  const snd = (n, alt, o = {}) => { if (hasSnd(n)) G.audio.sfx(n, o); else if (alt) G.audio.sfx(alt, o); };

  // ---------------------------------------------------------------- 背景锚点（没有就用实施文档里的默认值）
  const DEF = {
    mansion_stairs: { steps: [[40, 160], [52, 154], [64, 148], [76, 142], [88, 136], [100, 130], [112, 124], [124, 118],
      [136, 112], [148, 106], [160, 100], [172, 94], [184, 88], [196, 82], [208, 76]],
    bottom: [18, 166], top: [266, 76], landing: [214, 76], moon_window: [236, 40], wall_break: [300, 140], exit: [267, 76] },
    cairo_street_night: { arrive: [40, 164], hotel_windows: [[265, 99], [287, 99], [309, 99], [331, 99]], truck_lot: [120, 164],
      senator_stop: [760, 162], lanes: [154, 163, 172], road_sign: [580, 150], alley: [700, 152], corner: [860, 150],
      crossroad: [640, 162], fruit_stand: [470, 160], exit: [940, 162], lane_back: 146, curb: 153, truck_crash: [862, 146] },
    cairo_street_dawn: { arrive: [40, 164], hotel_windows: [[265, 99], [287, 99], [309, 99], [331, 99]], truck_lot: [120, 164],
      senator_stop: [760, 162], lanes: [154, 163, 172], road_sign: [580, 150], alley: [700, 152], corner: [860, 150],
      crossroad: [640, 162], fruit_stand: [470, 160], exit: [940, 162], lane_back: 146, curb: 153, clock_tower: [300, 40] },
    cairo_rooftops: { arrive: [40, 160], nodes: [[58, 117], [118, 92], [204, 111], [262, 88], [334, 133], [380, 116], [452, 120], [560, 100]],
      clock: [155, 105], clock_face: [155, 105, 7], chimney: [380, 118], tank: [492, 146], edge: [620, 150], dio_air: [320, 90] },
    kujo_bedroom_morning: { bed: [193, 153], window: [209, 74], door: [30, 156], arrive: [60, 164] },
    airport: { arrive: [40, 164], board: [96, 84], benches: [[140, 162], [200, 162]], window: [180, 80], plane_door: [238, 112],
      gate: [276, 156], gate_paris: [24, 156] },
  };
  const A = (bg, k) => {
    const b = G.D && G.D.bg && G.D.bg[bg];
    const v = b && b.anchors ? b.anchors[k] : null;
    return v != null ? v : (DEF[bg] || {})[k];
  };
  // 背景里的物件锚点有时给的是物件底（比可走带高 / 低），站人前先夹进可走带
  const footY = (stage, y) => { const st = G.STAGES[stage]; return G.clamp(y, st.yMin + 2, st.yMax - 2); };
  const at = (stage, bg, k) => { const v = A(bg, k); return [v[0], footY(stage, v[1])]; };

  function place(S, cid, x, y = 164, facing = 1) {
    const a = S.actor(cid); if (!a) return null;
    a.visible = true; a.follow = null; a.x = x; a.y = y; a.facing = facing; a.alpha = 1; a.scale = 1; S.unpose(a);
    return a;
  }
  function act(a, anim, ms) {
    if (!a) return;
    a.hold = true; a.frozen = null; a.play(anim, { restart: true });
    G.defer((ms || 600) / 1000, () => { if (a && !a.remove) { a.hold = false; a.play(a.idleAnim || 'idle'); } }, 'world');
  }

  // ---------------------------------------------------------------- 纪念品（story\extras.js）
  X.souvenir({ id: 'fin_clock_hand', chapter: 'final', name: '钟楼的指针', desc: '花京院最后打碎的那面钟上的指针。它停在了时间被看穿的那一刻。', hint: '剧情获得' });
  X.souvenir({ id: 'fin_road_sign_bolt', chapter: 'final', name: '路牌上的螺丝', desc: '那块路牌被拔走以后，留在坑边的一颗螺丝。', hint: '黎明的开罗街，路牌原来的地方' });
  X.souvenir({ id: 'fin_boarding_pass', chapter: 'final', name: '飞往东京的登机牌', desc: '开罗 → 东京。……五十天的旅程，到这里结束。', hint: '开罗机场的长椅（要眼力好的人）' });

  // ================================================================ F-02　28A 大楼梯
  async function stairs() {
    const st = 'stairs_fin', bg = 'mansion_stairs';
    const steps = A(bg, 'steps'), bottom = A(bg, 'bottom'), landing = A(bg, 'landing'), wall = A(bg, 'wall_break');
    party(['jotaro', 'joseph', 'kakyoin', 'polnareff'], 'polnareff');
    await S.setStage(st, { x: bottom[0], y: footY(st, bottom[1]), music: 'ominous' });
    S.state('wall_broken', 0);
    // DIO 站在平台上、逆光剪影：alpha .7，背后大窗里是一轮满月（背景画好了）。
    //   @landing 的 y（76）在可走带（146–174）上方：这里不能走 footY，夹进可走带他就站到楼下的地板上了（玩家反馈“DIO 在最下面”）
    const dio = S.spawn('dio', landing[0], landing[1], { id: 'fin_dio', team: 'npc', label: 'DIO' });
    if (dio) { dio.alpha = .7; dio.facing = -1; dio.hold = true; dio.play('idle'); }
    S.mark('fin_stairs');
    await S.say('polnareff', '……DIO！你终于肯露面了！');
    await S.say('dio', '波鲁纳雷夫……再上一步，就到我这边来了。');

    const barks = ['你妹妹的仇，你已经报了。……那么，你现在为了什么而战？', '站在我这边，你就再也不用失去任何人。',
      '累了吧？……在我身边，可以安心地休息。', '来吧。只要再上一级。'];
    const q = { type: 'stairs', step: 0, resets: 0, flash: 0, acc: 0, touch: { buttons: ['pad'], captions: {} } };
    const me = W.player; if (me) me.visible = false;
    try {
      await L.game(S, q, (s, dt) => {
        s.flash = Math.max(0, s.flash - dt);
        if (I.isDown('right') || I.isDown('up')) s.acc += dt; else s.acc = 0;
        if (s.acc >= .18) {
          s.acc = 0; s.step++; S.sfx('footstep0');
          // 第 2 / 4 / 6 / 8 级各一句：用 bark，不停下玩家的操作
          if (s.step % 2 === 0 && s.step <= 8) S.bark('dio', barks[s.step / 2 - 1], { dur: 1.6 });
        }
        if (s.step >= 10) {
          // 第 10 级：咋瓦鲁多不预警——只去色一眨眼、很轻的一声，人已经回到楼下
          s.resets++; s.step = 0; s.flash = .1;
          S.filter('gray', 1); G.defer(.12, () => S.filter('gray', null), 'world');
          snd('timestop_hum', null, { vol: .25 });
          G.dbg.ev('fin_stairs_stop', { n: s.resets });
          if (s.resets === 1) S.bark('dio', '……怎么了？你不是在上楼吗？', { dur: 1.6 });
          if (s.resets >= 2) { s.done = true; s.win = true; }
        }
      }, (g, s) => {
        T.drawBg(g, bg, s.t);
        const p = steps[Math.min(s.step, steps.length - 1)];
        T.sprite(g, 'polnareff', 'walk', Math.floor(s.t * 8) % 4, p[0], p[1], { bodyTime: s.t });
        T.sprite(g, 'dio', 'idle', 0, landing[0], landing[1], { alpha: .7, flip: true, bodyTime: s.t });
        if (s.flash > 0) { g.fillStyle = '#9a9ca4aa'; g.fillRect(0, 0, 320, 180); }
      }, (g, s) => L.label(g, '爬上楼梯　' + s.step + ' / 15', '按住 → 或 ↑ 往上爬'));
    } finally {
      if (me) { me.visible = true; me.x = bottom[0]; me.y = footY(st, bottom[1]); me.play('idle'); }
    }

    S.mark('fin_pol_shock');
    await T.closeup4(S, { cid: 'polnareff', expr: 'shock', bg: 'menace' });
    await S.say('polnareff', '我刚才明明在上楼梯，回过神来却在下楼……');
    await S.say('polnareff', '催眠术？超高速？……不对，那种东西根本不是这个层次……');
    await S.say('dio', '再给你一次机会。上来吧，波鲁纳雷夫。');
    await S.summon('polnareff', { dur: .2 });
    await S.say('polnareff', '我的剑……不会对着我的伙伴！');

    // 破墙：三人从洞口冲进来。@wall_break 的 y（140）在可走带外，落点取可走带顶（150）
    S.mark('fin_wall_break');
    S.state('wall_broken', 1); S.sfx('crash'); S.shake(4, .4);
    S.fx('crack', { x: wall[0], y: wall[1] }, { life: 1.4 });
    for (let n = 0; n < 24; n++) S.fx('dust', { x: wall[0] - 4 + (n % 6) * 3, y: wall[1] + (n % 4) * 4, size: 5 }, { life: .8 });
    const inY = footY(st, 150);
    for (const [cid, dx] of [['jotaro', 0], ['joseph', 14], ['kakyoin', 28]]) place(S, cid, wall[0] - 20 + dx, inY, -1);
    await S.say('jotaro', '……波鲁纳雷夫。');
    await S.say('joseph', 'DIO！');
    await S.say('dio', '……人都到齐了。也好。');
    if (dio) await S.animate(1, k => { dio.alpha = .7 * (1 - k); });
    if (dio) { dio.visible = false; dio.remove = true; }
    await S.say('kakyoin', '……他去外面了。窗户！');
  }

  // ================================================================ F-03　出馆 · 分头
  async function escape() {
    const st = 'chase_fin', bg = 'cairo_street_night';
    const win = A(bg, 'hotel_windows'), lot = A(bg, 'truck_lot'), stop = A(bg, 'senator_stop');
    // 这一段镜头跟着承太郎走（楼梯那边队长是波鲁纳雷夫）
    party(['jotaro', 'joseph', 'kakyoin', 'polnareff'], 'jotaro');
    await S.setStage(st, { x: lot[0] + 60, y: footY(st, 164), music: 'tension' });
    S.state('crashed', 0); S.state('stand_wrecked', 0); S.state('scroll', 0);
    const ground = footY(st, 164);
    // 四人从旅馆二楼的四扇窗翻下来（窗脚 y 99 → 街面 y 164，0.5 s），落地后走到卡车一带站定
    const crew = [['jotaro', 0, 80], ['joseph', 1, 40], ['kakyoin', 2, 60], ['polnareff', 3, 100]];
    for (const [cid, i, dx] of crew) {
      const a = place(S, cid, win[i][0], footY(st, win[i][1]), 1);
      if (a) S.arc(a, lot[0] + dx, ground, 6, .5, { anim: 'walk' }).catch(G.cancelIgnore);
    }
    await S.wait(.6);
    for (const [cid, i, dx] of crew) {
      const a = S.actor(cid); if (a) S.walk(a, lot[0] + dx, ground, { speed: 110, anim: 'walk' }).catch(G.cancelIgnore);
    }
    await S.wait(1);
    await S.say('polnareff', '我先追上去！他跑不远！');
    await S.say('joseph', '等等，一个人——');
    await S.say('jotaro', '……两路一起追也好。');
    const pol = S.actor('polnareff');
    // 波鲁纳雷夫图集没有 run，只有 walk：写 run 会走「run→walk」兜底并记一条 fallback（验收算素材问题）
    if (pol) { pol.facing = 1; S.walk(pol, 980, ground, { speed: 190, anim: 'walk' }).catch(G.cancelIgnore); }
    await S.wait(.5);
    if (pol) pol.visible = false;

    // 卖卡车的人 + 卡车（pivot 底中，就像停在路边）
    S.mark('fin_truck_buy');
    const seller = S.spawn('npc_townsfolk', lot[0] + 14, ground, { id: 'fin_seller', team: 'npc', label: '卖卡车的人' });
    T.prop(S, 'truck', lot[0], ground, { id: 'fin_truck' });
    await S.say('joseph', '这些够不够？不够记在 SPW 财团的账上！');
    await S.say('npc_townsfolk', '……够、够了！钥匙给你！', { name: '卖卡车的人', actor: seller });
    await S.say('kakyoin', '乔斯达先生，我坐副驾。');
    // 摩托：帧 0 停 / 帧 1 发动
    S.mark('fin_bike');
    const bike = T.prop(S, 'motorbike', lot[0] + 150, ground, { id: 'fin_bike', frame: 0 });
    const jt = S.actor('jotaro');
    if (jt) { jt.x = lot[0] + 150; jt.y = ground; }
    await S.summon('jotaro', { dur: .2 });
    S.standAct('jotaro', 'punch', { dx: 12, dur: .4 });
    S.sfx('car_engine', .7);
    if (bike) bike.frozen = 1;
    S.shake(1, .2);
    await S.say('jotaro', '……我从另一边绕过去。');
    if (bike) S.walk(bike, 980, ground, { speed: 190, anim: 'idle' }).catch(G.cancelIgnore);
    if (jt) S.walk(jt, 980, ground, { speed: 190, anim: 'run' }).catch(G.cancelIgnore);
    await S.wait(.6);
    if (jt) jt.visible = false;
    if (bike) bike.remove = true;

    // 上议员的车：DIO 站在车头前，然后坐进去
    S.mark('fin_senator');
    S.camera(stop[0] - 160);
    const car = T.prop(S, 'senator_car', stop[0], footY(st, stop[1]), { id: 'fin_car' });
    const dio = S.spawn('dio', stop[0] - 34, footY(st, stop[1]), { id: 'fin_dio2', team: 'npc', label: 'DIO' });
    if (dio) dio.facing = 1;
    await S.wait(.4);
    S.nameCard('wilson');
    await S.say('wilson', '你、你是什么人？！我可是美国的上议员——');
    await S.say('dio', '威尔逊·菲利普斯。开车，追上那辆卡车。');
    await S.say('wilson', '是、是……');
    if (dio) { dio.visible = false; dio.remove = true; }
    if (car) car.frozen = 1;
    S.camera(null);
    S.fx('smoke', { x: stop[0] - 20, y: footY(st, stop[1]) - 8, size: 10 });
    S.sfx('car_engine', .5);
  }

  // ================================================================ F-04　卡车逃亡（小游戏，不会 Game Over）
  async function truckChase() {
    const st = 'chase_fin', bg = 'cairo_street_night';
    const lanes = A(bg, 'lanes'), back = A(bg, 'lane_back'), curb = A(bg, 'curb');
    await S.setStage(st, { x: 300, y: footY(st, 164), music: 'battle' });
    // 三层卷动：往右开（背景交付前没有这个 state 也不报错）
    S.state('scroll', 1);
    S.mark('fin_chase');
    const q = { type: 'chase', lane: 1, hp: 100, left: 60, ramIn: 8, ramLane: 2, obstacleLane: 0,
      nextObs: 2.5, warn: 0, warnLane: -1, ramWarn: 0, slowT: 0, cool: 0, hits: 0, ramHits: 0,
      touch: { buttons: ['pad', 'j'], captions: { j: '绿宝石' } } };
    for (let attempt = 0; ; attempt++) {
      q.lane = 1; q.hp = 100; q.left = 60; q.ramIn = 8; q.nextObs = 2.5; q.warn = 0; q.ramWarn = 0; q.slowT = 0; q.cool = 0;
      const r = await L.game(S, q, (s, dt) => {
        s.left -= dt; s.cool = Math.max(0, s.cool - dt); s.slowT = Math.max(0, s.slowT - dt);
        const lo = L.hit('left') || L.hit('up'), hi = L.hit('right') || L.hit('down');
        if (lo) s.lane = Math.max(0, s.lane - 1);
        if (hi) s.lane = Math.min(lanes.length - 1, s.lane + 1);
        // 路障每 2.5 s 一个：先亮 0.6 s 黄光，再从右往左来
        s.nextObs -= dt;
        if (s.nextObs <= 0) { s.nextObs = 2.5; s.warnLane = (s.obstacleLane + 1) % lanes.length; s.warn = .6; s.obstacleLane = s.warnLane; }
        if (s.warn > 0) { s.warn -= dt; if (s.warn <= 0 && s.lane === s.obstacleLane) { s.hp -= 10; s.hits++; S.sfx('thud'); S.shake(2, .15); G.dbg.ev('fin_obstacle_hit', { lane: s.lane, hp: s.hp }); } }
        // 上议员的车每 8 s 从后面撞一次：红色直线预警 0.6 s
        s.ramIn -= dt;
        if (s.ramIn <= .6 && s.ramIn > 0) s.ramWarn = 1;
        if (s.ramIn <= 0) {
          s.ramIn = 8; s.ramWarn = 0;
          if (s.lane === s.ramLane && s.slowT <= 0) { s.hp -= 15; s.ramHits++; S.shake(3, .25); S.sfx('thud'); G.dbg.ev('fin_ram_hit', { lane: s.lane, hp: s.hp }); }
          s.ramLane = (s.ramLane + 1) % lanes.length;
        }
        // 花京院的绿宝石：每 0.5 s 一发；射中车头 → 那辆车减速 2 s（这 2 s 里不会撞）
        if (L.hit('attack') && s.cool <= 0) { s.cool = .5; S.sfx('emerald_shot'); S.fx('gem', { x: 190, y: 152 }); s.slowT = 2; G.dbg.ev('fin_emerald', { lane: s.lane }); }
        if (s.hp <= 0) { s.done = true; s.win = false; }
        if (s.left <= 0) { s.done = true; s.win = true; }
      }, (g, s) => {
        T.drawBg(g, bg, s.t, 0);
        // 路面：从 @lane_back 到画面底；车道中线按 @lanes 的上沿取（三条车道的行距就是透视间距）
        g.fillStyle = '#15111d'; g.fillRect(0, back, 320, 180 - back);
        g.fillStyle = '#2a2433'; g.fillRect(0, back, 320, 1);
        for (let i = 1; i < lanes.length; i++) {
          g.fillStyle = '#4a4256';
          for (let x = -((s.t * 90) % 24); x < 320; x += 24) g.fillRect(x, Math.round((lanes[i - 1] + lanes[i]) / 2), 10, 1);
        }
        const ly = i => lanes[G.clamp(i, 0, lanes.length - 1)];
        // 路障：先亮那条车道的黄光（0.6 s），同时从右边迎面过来
        if (s.warn > 0) {
          g.fillStyle = '#ffde7377'; g.fillRect(0, ly(s.obstacleLane) - 9, 320, 4);
          T.sprite(g, 'prop:trash_can', 'idle', 0, 340 - (1 - G.clamp(s.warn / .6, 0, 1)) * 260, ly(s.obstacleLane), { scale: .8 });
        }
        // 上议员的黑车跟在后面（画面左边）+ 车顶的 DIO；撞之前那条车道亮红色直线
        T.sprite(g, 'prop:senator_car', 'idle', 0, 62, ly(s.ramLane), { scale: .9 });
        if (s.ramWarn) { g.fillStyle = '#ff574999'; g.fillRect(0, ly(s.ramLane) - 9, 320, 2); }
        T.sprite(g, 'dio', 'idle', 0, 66, ly(s.ramLane) - 8, { scale: .55 });
        // 卡车固定在画面 x 200：乔瑟夫开车、花京院坐在后面往左射
        T.sprite(g, 'prop:truck', 'idle', 0, 200, ly(s.lane), { scale: 1.1 });
        T.sprite(g, 'joseph', 'sit', 0, 194, ly(s.lane) - 4, { scale: .5 });
        T.sprite(g, 'kakyoin', 'cast', 0, 214, ly(s.lane) - 6, { scale: .5, flip: true });
      }, (g, s) => {
        L.label(g, '车况 ' + Math.max(0, Math.round(s.hp)) + '　逃 ' + Math.max(0, Math.ceil(s.left)) + ' 秒',
          '↑↓ 换车道；J 往后射绿宝石，能让他们减速');
        if (s.slowT > 0) L.text(g, '上议员的黑车被甩远了！', 320, 300, '#9fe9ff', 'center');
      });
      if (r && r.win) break;
      // 车况 0：急刹 + 画面一歪 → 这一段从头再来
      S.sfx('skid'); S.shake(4, .5); S.bump(.12, .3);
      await S.say('joseph', '险些失控……');
    }

    // 结尾过场：DIO 跳上卡车 → 一拳 → 后窗黑影 → 卡车撞楼
    S.mark('fin_rear_window');
    await S.say('dio', '……逃得了吗？');
    S.sfx('punch_heavy');
    await S.say('joseph', '花京院！');
    S.sfx('glass_break'); S.sfx('crash', .6);
    await S.narrate('……上议员没能逃出来。');
    S.mark('fin_truck_crash');
    S.state('crashed', 1); S.state('stand_wrecked', 1);
    S.sfx('crash'); S.shake(6, .6);
    for (let n = 0; n < 6; n++) S.fx('dust', { x: 560 + n * 8, y: 152, size: 12 }, { life: 1.2 });
    await S.crash(5, 6);
    G.flags.crash = 6;   // 章末检查读“坠毁记录 6”
    await S.say('joseph', '……这一次，可以不算吗？');
    await S.say('kakyoin', '……不算。这次是 DIO 的错。');
    await S.say('joseph', '他上了屋顶。……花京院，还能动吗？');
    await S.say('kakyoin', '当然。');
  }

  // ================================================================ F-05　28B 屋顶：半径 20 米
  async function roofWeb() {
    const st = 'roof_fin', bg = 'cairo_rooftops';
    const arrive = at(st, bg, 'arrive'), nodes = A(bg, 'nodes'), air = A(bg, 'dio_air'), tank = at(st, bg, 'tank');
    party(['joseph', 'kakyoin'], 'kakyoin', fallen);
    await S.setStage(st, { x: arrive[0], y: arrive[1], music: 'boss' });
    S.state('red_sky', 0); S.state('clock_broken', 0); S.state('tank_burst', 0); S.state('chimney_broken', 0);
    place(S, 'kakyoin', arrive[0], arrive[1]);
    place(S, 'joseph', arrive[0] - 20, arrive[1]);
    const dio = S.spawn('dio', air[0], air[1], { id: 'fin_dio3', team: 'npc', label: 'DIO' });
    if (dio) { dio.facing = -1; dio.alpha = .85; }
    await S.say('dio', '花京院典明。……你的替身，能逃到哪里去？');
    await S.say('kakyoin', '我不逃。……这一次，换我来设陷阱。');

    for (let attempt = 0; ; attempt++) {
      S.mark('fin_web');
      const q = { type: 'web', nodes: nodes.map(p => ({ x: p[0], y: p[1], set: false })), warn: 0, kind: 'knife',
        next: 5, cuts: 0, targetX: 0, evaded: false, touch: { buttons: ['pad', 'j', 'k'], captions: { j: '布网', k: '闪避' } } };
      const r = await L.game(S, q, (s, dt) => {
        L.move(W.player, dt, 95);
        if (L.hit('attack')) {
          const n = s.nodes.find(n => !n.set && Math.abs(n.x - W.player.x) < 22);
          if (n) { n.set = true; S.sfx('hiero_tentacle'); G.dbg.ev('fin_web_node', { n: s.nodes.filter(v => v.set).length }); }
        }
        // DIO 每 5 s 二选一：甩一把飞刀（24f 红线，伤 12）或俯冲切一根已经布好的丝（40f）
        if (s.t >= s.next && s.warn <= 0) {
          s.kind = s.cuts % 2 ? 'knife' : 'cut'; s.warn = (s.kind === 'knife' ? 24 : 40) / 60;
          s.targetX = W.player.x; s.next += 5; s.evaded = false;
        }
        if (s.warn > 0) {
          s.warn -= dt;
          if (L.hit('dodge')) { W.player.x = G.clamp(W.player.x + (I.isDown('left') ? -1 : 1) * 44, 15, 615); s.evaded = true; }
          if (s.warn <= 0) {
            if (s.kind === 'knife') {
              if (!s.evaded && Math.abs(W.player.x - s.targetX) < 24) { L.damage({ player: W.player }, 12); S.sfx('knife_volley'); G.dbg.ev('fin_web_hit', { kind: 'knife' }); }
            } else {
              const n = s.nodes.find(n => n.set);
              if (n) { n.set = false; s.cuts++; S.sfx('hiero_tentacle'); G.dbg.ev('fin_web_hit', { kind: 'cut' }); }
            }
            s.warn = 0;
          }
        }
        if (s.nodes.every(n => n.set)) { s.done = true; s.win = true; }
        if (s.t >= 30 && !s.done) { s.done = true; s.win = false; }
      }, (g, s) => {
        T.drawBg(g, bg, s.t, G.cam.x);
        // 节点：屋顶边缘 / 天线 / 水塔 / 钟楼脚下（背景给的 8 个点）
        for (const n of s.nodes) {
          const x = n.x - G.cam.x;
          g.fillStyle = n.set ? '#50ff99' : '#bfd6c566'; g.fillRect(x - 2, n.y, 4, 10);
          if (n.set) { g.strokeStyle = '#4ebc77'; g.beginPath(); g.moveTo(x, n.y + 4); g.lineTo(air[0] - G.cam.x, air[1]); g.stroke(); }
        }
        T.sprite(g, 'kakyoin', 'walk', Math.floor(s.t * 7) % 4, W.player.x - G.cam.x, W.player.y);
        T.sprite(g, 'joseph', 'idle', 0, arrive[0] - 20 - G.cam.x, arrive[1]);
        T.sprite(g, 'dio', s.warn > 0 ? 'punch' : 'idle', 0, air[0] - G.cam.x, air[1], { alpha: .85 });
        if (s.warn > 0) { g.fillStyle = s.kind === 'knife' ? '#ff5749' : '#ffde73'; g.fillRect(s.targetX - G.cam.x - 16, 158, 32, 2); }
      }, (g, s) => {
        L.label(g, '半径二十米 · 触须网', '走到节点 20 px 内按 J 布网；红线出现时 K 闪离');
        L.text(g, '触须网 ' + s.nodes.filter(n => n.set).length + ' / 8', 22, 314, '#86ffb9');
        L.text(g, '剩 ' + Math.ceil(Math.max(0, 30 - s.t)) + ' 秒', 610, 314, '#ffe174', 'right');
      });
      if (r && r.win) break;
      await S.say('kakyoin', '还差一点……重新布下这张网。');
      W.player.x = arrive[0];
    }

    // 网满：全方位绿宝石 → 咋瓦鲁多（黄）→ 剪丝 → 一拳（反色 → 黑白 ×2 + ドン!!）→ 水塔
    S.mark('fin_radius20');
    await S.say('kakyoin', '半径 20 米——绿宝石水花！');
    S.fx('emerald_splash', { x0: air[0] - 40, y0: air[1] + 40, x1: air[0], y1: air[1] }, { life: .9 });
    S.sfx('emerald_shot');
    const dio2 = S.actor('fin_dio3') || dio;
    if (dio2) { G.time.stop(dio2, { tint: 'yellow', burst: .4, dur: 1.2, lines: { start: 'dio_ts', end: 'dio_resume' } }); }
    await S.wait(2.6, 'ui');
    S.mark('fin_cut');
    S.sfx('slash0', .6);
    await S.wait(.3);
    S.impact('invert', 2 / 60); S.filter('gray', 1); S.shake(5, .3);
    S.word('ドン!!', { x: 320, y: 150 });
    await S.wait(.5, 'ui');
    S.filter('gray', null);
    S.mark('fin_tank');
    S.state('tank_burst', 1); S.sfx('water_gush', .7);
    S.fx('water_gush', { x: tank[0], y: tank[1] - 20 }, { life: 2.4 });
    place(S, 'kakyoin', tank[0] - 16, tank[1]);
    if (W.player) W.player.play('down');
    await S.wait(.6);
    // 钟楼“跳一格”：背景只画了表盘 + 时针，分针由剧情在 @clock_face 上画
    const face = A(bg, 'clock_face');
    S.mark('fin_clock_jump');
    snd('clock_tick', 'clock_tick', { vol: .9 });
    const hand = L.pixel(P => {
      const a = -Math.PI / 2 + (Math.floor(G.clk.world * 2) % 2) * (Math.PI / 6);
      G.px.line(P, face[0] - G.cam.x, face[1], face[0] - G.cam.x + Math.cos(a) * (face[2] + 5), face[1] + Math.sin(a) * (face[2] + 5), '#2a2030', 1, 2);
    });
    await S.say('kakyoin', '……钟……刚才……跳了？', { expr: 'weak' });

    // 最后一发：打偏只重来这一下（布网不重来）
    for (let attempt = 0; ; attempt++) {
      S.mark('fin_aim');
      const win = await S.aim({ label: '方向键把准星移到钟面，J 射出最后的绿宝石', throw: true, time: 4, r: 7,
        start: [30, 20], drift: 0, jitter: 2 });
      if (win) { S.sfx('emerald_shot'); break; }
      await S.narrate('准星晃开了。只重试最后一发。');
    }
    S.mark('fin_clock_break');
    S.state('clock_broken', 1); S.word('パリン!', { x: 320, y: 130 }); S.sfx('glass_break');
    if (hand) { hand.hidden = true; W.stage.props = W.stage.props.filter(p => p !== hand); }
    S.mark('fin_kak_rest');
    await S.say('kakyoin', '乔斯达先生……他的替身的秘密……是「时间」……');
    await L.view(S, { bg: 'black', parts: [{ cid: 'scene:s15_kak_rest', x: 160, y: 178, scale: 2 }] }, 1.2);
    await S.leave('kakyoin');
    S.music('sad');
    await S.fadeOut(1.5); await S.fadeIn(.5);
  }

  Object.assign(P, {
    G, W, S, L, T, M, X, F, party, A, footY, at, place, act, stairs, escape, truckChase, roofWeb,
  });
})();
