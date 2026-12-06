// 第6章　阿拉伯 / 沙漠的太阳与梦（规划 §6.5；原著 166–173 话，第 17–21 天）
//   2026-10-18 按体验版精度重写（用户：“继续把整个 jojo 游戏做完……场景画面精细一些，玩法也多做一些”）。节拍表：docs\章节素材调研\ch6_阿拉伯_节拍表.md
//   机关沿用初版：骑骆驼（平衡）、太阳（热量 + 阴影 + 远处镜子穹顶的反光 → 弹石子）、死神13（梦 1 没有替身找小刀刻字 / 梦 2 带法皇入梦）；
//   这一版补自由走动（沙漠边、亚普林村、夜营）、过场、买飞机的砍价对话、三件纪念品，坐标都读重画后的背景 anchors。
//
//   流程：世界地图 → 沙漠边（车换骆驼；短暂自由走动）→ 骑骆驼 → 第二个太阳 → 第 12 战 → 阿拉伯·法兹「再起不能」→ 傍晚
//   → 亚普林村（自由走动：妇人托付婴儿、和商人砍价买塞斯纳）→ 机舱 → 第 13 战梦 1 → 惊醒、BABY STAND、坠机（坠毁章 3 → 4）
//   → 夜营（自由走动：没人信花京院；和三人都说过话后到篝火边带法皇入睡）→ 第 13 战梦 2 → 面具碎裂、婴儿交给 SPW → TBC
//
//   台词都是新写的（规划 §1.4）。克制处理（D10）：刻字只显示字；不做婴儿辅食“加料”；梦里被镰刀扫到只掉血。
// ch06.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch06 || (window.JOJO_PARTS.ch06 = { links: [] });

  const G = window.G, M = G.MID, T = G.TPL, W = G.world, I = G.input, px = G.px, F = () => G.flags, X = G.EXTRA;
  G.TRIAL_SRC = G.TRIAL_SRC || {};   // 各章末尾登记；试炼加载在 ch*.js 之后，这里只准备容器
  const pick = (key, arr) => arr[(T.count(key) - 1) % arr.length];
  const sayBy = (S, p, map) => S.say(p.cid, T.by(p, map));
  const lines = async (S, rows) => { for (const [who, text, expr] of rows) await S.say(who, text, expr ? { expr } : {}); };
  const hasSnd = n => !!(G.audio && G.audio.has && G.audio.has(n));
  const snd = (name, alt, o = {}) => { if (hasSnd(name)) G.audio.sfx(name, o); else if (alt) G.audio.sfx(alt, o); };
  const amb = (S, name, alt, vol) => { if (hasSnd(name)) S.ambient(name, vol); else if (alt) S.ambient(alt, vol * .6); };
  const calmStands = () => { for (const a of (G.party && G.party.members) || []) if (a.stand && a.stand.visible && a.stand.mode !== 'recall') a.stand.recall({ sfx: false }); };
  const follow = () => { if (G.party && G.party.rebuildFollow) G.party.rebuildFollow(); };
  function place(S, cid, x, y = 164, facing = 1) {
    const a = S.actor(cid); if (!a) return null;
    a.visible = true; a.follow = null; a.x = x; a.y = y; a.facing = facing; a.alpha = 1; a.scale = 1; a.z = 0; S.unpose(a);
    return a;
  }
  function party(S, leader = 'jotaro') { S.party(M.crew, { leader }); for (const a of G.party.members) a.scale = 1; }
  // 自由走动：M.explore 的提示固定 12 s，而脚本给这一章的提示是 8 / 10 s，所以照 M.explore 自己走一遍
  const roam = async (S, flag, hint, sec = 12) => { S.free(true); S.hint(hint, sec); await S.until(() => !!S.flags[flag] && !S.busy); S.free(false); };
  // 音乐：新曲没接进数据包就退回老曲（梦一要用 10-19 新加的 dream，没有就 tension）
  const hasMus = n => !!(G.D && G.D.audio && G.D.audio.music && G.D.audio.music[n]);
  const mus = (S, name, alt, fade = .5) => { if (hasMus(name)) S.music(name, fade); else if (alt) S.music(alt, fade); };

  // ---------------------------------------------------------------- 背景锚点（没有就用背景规格里的默认值）
  const bgA = (bg, k, d) => { const b = G.D && G.D.bg && G.D.bg[bg]; const v = b && b.anchors ? b.anchors[k] : null; return v != null ? v : d; };
  const DNd = { arrive: [60, 164], car: [30, 168], rocks: [[100, 166], [330, 166], [570, 166]],
    shade: [[86, 120, 140, 176], [316, 120, 370, 176], [556, 120, 610, 176]], skull: [210, 166], camels: [[250, 172], [450, 172]],
    // 10-19 新布局：第一块平沙地（法兹藏身处）在 x 160，第二块（逃过去的地方）在 x 530，骑骆驼终点在岩石 3 的影子里
    dome: [160, 147], dome2: [530, 147], ride_end: [560, 166] };
  const YVd = { arrive: [40, 164], camel_pen: [80, 156], stall: [160, 152], kids: [230, 164], mother: [292, 160], well: [350, 154], mosque: [410, 120],
    merchant: [470, 160], hangar: [500, 140], cessna: [585, 162], exit: [626, 162] };
  const CCd = { pilot: [64, 164], copilot: [96, 164], seats: [[150, 166], [196, 166], [242, 166], [288, 166]], baby: [270, 158],
    // 坐姿：脚点取椅子框的中心、y = 地板 153（sit 动作的锚点在脚下，屁股自然落在坐垫高度）
    seat_boxes: [[138, 116, 165, 153], [184, 116, 211, 153], [230, 116, 257, 153], [276, 116, 303, 153]],
    cockpit_seats: [[52, 118, 79, 153], [84, 118, 111, 153]] };
  const DCd = { arrive: [60, 160], toys: [[90, 162], [170, 162], [250, 162]], carousel: [56, 150], wheel: [98, 151], tent: [265, 134] };
  const NTd = { arrive: [60, 164], tent: [176, 156], cradle: [214, 164], campfire: [300, 162],
    // 10-19 背景验收：石凳拆成火两边两块，[3] 空着给花京院（6-14 坐下）
    seats: [[262, 166], [340, 166], [322, 174], [278, 174]], wreck: [540, 158] };
  const DN = k => bgA('desert_noon', k, DNd[k]);
  const YV = k => bgA('yaprin_village', k, YVd[k]);
  const CC = k => bgA('cessna_cabin', k, CCd[k]);
  const DC = k => bgA('dream_carnival', k, DCd[k]);
  const NT = k => bgA('desert_night', k, NTd[k]);
  const footY = (id, y) => { const st = G.STAGES[id]; return G.clamp(y, st.yMin + 2, st.yMax - 2); };
  // 背景还是旧画法（没有 shade 框）时，阴影就按“离岩石 21 px 以内”算（初版的判法）
  const shadeBoxes = () => { const b = G.D && G.D.bg && G.D.bg.desert_noon; return b && b.anchors && b.anchors.shade ? b.anchors.shade : null; };

  // ---------------------------------------------------------------- 纪念品
  X.souvenir({ id: 'ch6_desert_rose', chapter: 'ch6', name: '沙漠玫瑰', desc: '沙子和石膏结成的花瓣形结晶。沙漠里的人说，它是风开的花。', hint: '沙漠边，牛头骨旁的沙里（要眼力好的人）' });
  X.souvenir({ id: 'ch6_camel_bell', chapter: 'ch6', name: '驼铃', desc: '亚普林村骆驼栏里捡的铜铃。摇起来，声音能传很远。', hint: '亚普林村的骆驼栏' });
  X.souvenir({ id: 'ch6_altimeter', chapter: 'ch6', name: '停住的高度计', desc: '从坠毁的塞斯纳上拆下来的。指针停在 0。……乔瑟夫坠毁记录　4。', hint: '夜营，坠毁的塞斯纳旁边' });

  // ================================================================ 骑骆驼（小游戏，不会失败）
  //   骆驼每走一步身体晃一下：平衡条左右摆，在中间区按 J 稳住；偶尔一阵风（摆得更快、中间区更窄）；
  //   连续 3 次没稳住就摔下来（喜剧：thud，承太郎面无表情地爬回去），重来那一小段；走完到岩石 3 的影子里（@ride_end）。
  async function camelRide(S) {
    S.mark('ch6_camel');
    calmStands();
    // 6-04：先把队长放到 @camels[0]（自由走动时人可能停在任意位置，骑骆驼要从驼队那儿出发）
    const start = DN('camels')[0];
    const p = place(S, S.player.cid, start[0], footY('desert_ch6', start[1]), 1) || S.player;
    const others = M.crew.filter(c => c !== p.cid).map(c => S.actor(c)).filter(Boolean);
    others.forEach((a, i) => { a.x = Math.max(8, p.x - 24 - i * 22); a.y = footY('desert_ch6', start[1]); a.z = 0; a.follow = null; });
    const camel = M.prop(S, 'camel', p.x + 2, footY('desert_ch6', p.y + 1), { id: 'ride_camel' });
    const herd = others.map((a, i) => { const c2 = M.prop(S, 'camel', a.x, footY('desert_ch6', a.y + 1), { id: 'herd_camel' + i }); a.follow = null; a.z = 13; return c2; });
    p.z = 13;
    // 骆驼跟着人走（人坐在驼峰上，z 13）；每帧对齐，换图 / 结束就停
    let riding = true;
    T.tick(() => {
      if (!riding) return true;
      if (camel) { camel.x = p.x + 2; camel.y = footY('desert_ch6', p.y + 1); camel.facing = p.facing; }
      others.forEach((a, i) => { const c2 = herd[i]; if (c2) { c2.x = a.x; c2.y = footY('desert_ch6', a.y + 1); c2.facing = a.facing; } });
      return false;
    });
    await lines(S, [['joseph', '骆驼要坐稳！身体跟着它的步子晃……我也是第一次。'], ['polnareff', '你也是第一次？！']]);
    // 终点是 @ride_end（岩石 3 的影子里）；一步 62 px，从 @camels[0] 正好五步
    const goal = DN('ride_end')[0];
    let misses = 0, falls = 0, step = 0;
    while (p.x < goal) {
      const gust = step > 0 && step % 3 === 2;
      if (gust) { S.sfx('sand', .5); S.fx('dust', { x: p.x + 30, y: p.y - 8, n: 14 }); }
      // QTE 框放到画面上方（y 24），别挡住骑在骆驼上的人
      const ok = await S.timing({ label: gust ? '起风了！稳住（J）' : '跟着骆驼的步子保持平衡（J）', zone: gust ? [.40, .60] : [.36, .64], speed: gust ? 1.2 : .9, tries: 3, y: 24 });
      if (ok) {
        misses = 0; step++;
        const nx = Math.min(goal, p.x + 62);
        await Promise.all([S.walk(p, nx, p.y, { speed: 120 }), ...others.map((a, i) => S.walk(a, nx - 24 - i * 22, a.y, { speed: 120 }))]);
      } else if (++misses >= 3) {
        misses = 0; falls++;
        S.sfx('thud'); S.shake(2, .25); p.z = 0; S.pose(p, 'down');
        await S.wait(.5);
        await S.say(p.cid, T.by(p, { jotaro: '……', joseph: 'OH MY GOD！这骆驼在故意摔我！', kakyoin: '……失礼了。', polnareff: '哇啊！我的发型——！' }));
        S.unpose(p); p.z = 13;
        if (falls === 1) await S.say('polnareff', '……刚才那一小段，再来！');
      }
    }
    riding = false;
    p.z = 0; for (const a of others) a.z = 0;
    if (camel) camel.remove = true; for (const c2 of herd) if (c2) c2.remove = true;
    F().ch6CamelFalls = falls;
  }

  // ================================================================ 第 12 战：太阳（desert_ch6，desert_noon）
  //   两段（脚本 6-06）：第一段走到看得见 @dome 的地方、等反光投第一颗石子；第二段穹顶长腿跑到 @dome2，再投一颗结束。
  //   热量槽（不在阴影里每秒 +6%，阴影里 −18%；满 100 每秒掉 3 HP）；阴影 = 三块岩石的影子（背景 shade 框）、
  //   两头慢慢走的骆驼、车影、花京院撑的影；太阳每 3 s（第二段 2.5 s）射热线，每 12 s（第二段 8 s）来一次热浪；
  //   穹顶每 3 s（第二段 2 s）反光 1.2 s，反光且穹顶在画面里才能按 U 投石。
  // 放水可叠加：手工减免统一走 G.combat.assistK，第 1 档与原系数一致
  const sunHurt = (c, n) => M.damage(c, Math.round(n * G.combat.assistK(c, .6)));
  const sunHeat = (c, n) => { c.data.heat = G.clamp(c.data.heat + n * (c.assist ? .7 : 1), 0, 100); };
  function drawSun(P, d, t) {
    const cx = G.cam.x || 0, k = Math.floor(t * 12);
    // 第二个太阳（贴在天上不随镜头走），光芒 12 fps 步进
    const sx = 222, sy = 28;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + (k % 2) * .13, r0 = 14, r1 = 21 + ((i + k) % 3) * 2;
      px.line(P, sx + Math.cos(a) * r0, sy + Math.sin(a) * r0, sx + Math.cos(a) * r1, sy + Math.sin(a) * r1, '#fff1a0', .9);
    }
    px.disc(P, sx, sy, 12, '#ffcf3a'); px.disc(P, sx, sy, 8, '#fff6c8');
    // 镜子穹顶本体是道具（prop:mirror_dome，帧 0 平时 / 1 反光 / 2 裂开 / 3、4 跑），这里只画射向承太郎的细光束和第二段的白色十字
    if (d.flash > 0) {
      const dx = Math.round(d.domeX - cx), dy = DN('dome')[1];
      if (dx > -30 && dx < 350) {
        px.line(P, dx - 4, dy - 6, Math.round(d.px - cx), d.py - 30, '#fff8d0', .35);
        if (d.phase >= 2) {
          const b = Math.floor(t * 20) % 2;
          px.rect(P, dx - 1, dy - 13, 3, 9, '#ffffff', b ? .9 : .45);
          px.rect(P, dx - 5, dy - 10, 11, 3, '#ffffff', b ? .9 : .45);
        }
      }
    }
    for (const xx of d.camels) px.ellipse(P, xx - cx - 22, 156, xx - cx + 22, 175, '#493434', null, 1, .45);
    if (!d.boxes) for (const xx of [30, ...DN('rocks').map(r => r[0])]) px.ellipse(P, xx - cx - 22, 156, xx - cx + 22, 175, '#493434', null, 1, .55);
    if (d.cover > t) { const x = Math.round(d.px - cx); px.ellipse(P, x - 16, d.py - 4, x + 16, d.py + 6, '#2a5a3a', null, 1, .5); }
    for (const z of d.scorches) px.ellipse(P, z.x - cx - 12, 155, z.x - cx + 12, 176, '#5a2917', null, 1, .7);
    if (d.heat > 50 && G.FX.heat_haze) G.FX.heat_haze(P, t, 96, 150, { amp: (d.heat - 50) / 35 });
    // 热浪预警：画面四边一圈 4 px 黄光，alpha 在 .2–.5 之间按 0.5 s 一次呼吸
    if (d.waveWarn > 0) {
      const a = .2 + .3 * (.5 + .5 * Math.sin(t * Math.PI * 4));
      px.rect(P, 0, 0, P.w, 4, '#ffe08a', a); px.rect(P, 0, P.h - 4, P.w, 4, '#ffe08a', a);
      px.rect(P, 0, 0, 4, P.h, '#ffe08a', a); px.rect(P, P.w - 4, 0, 4, P.h, '#ffe08a', a);
    }
  }
  const inShade = (d, p, c) => {
    const boxes = d.boxes;
    if (boxes && boxes.some(b => p.x >= b[0] && p.x <= b[2] && p.y >= b[1] && p.y <= b[3])) return true;
    if (!boxes && [30, ...DN('rocks').map(r => r[0])].some(x => Math.abs(p.x - x) < 21)) return true;
    if (d.camels.some(x => Math.abs(p.x - x) < 18) || Math.abs(p.x - DN('car')[0]) < 22) return true;
    return d.cover > c.t;
  };
  // 投中一次：第一颗石子让镜子裂开、穹顶长腿跑到 @dome2；第二颗石子把镜子打碎（= 胜）
  async function sunHit(s, c) {
    const d = c.data, dy = DN('dome')[1];
    d.hits = (d.hits || 0) + 1;
    d.flash = 0;
    if (d.hits === 1) {
      s.fx('crack', { x: d.domeX, y: dy - 9, size: 18 }, { life: 1.6 });
      snd('glass_break', null, { vol: .6 });
      s.word('ピシッ', d.dome);
      s.bark(null, '哇啊啊啊！被、被发现了？！', { name: '？？？', dur: 2.4 });
      d.phase = 2; d.domeMoving = 1;
      let puff = -1;
      await s.animate(3.5, k => {
        if (!d.dome) return;
        d.dome.x = G.lerp(DN('dome')[0], DN('dome2')[0], k);
        d.domeX = d.dome.x;
        // 帧 3 / 4 每 0.15 s 交替（跑），一路扬尘
        const n = Math.floor(k * 3.5 / .15);
        d.dome.frozen = n % 2 ? 4 : 3;
        if (n !== puff) { puff = n; s.fx('dust', { x: d.domeX - 8, y: dy - 2, n: 3 }); }
      });
      d.domeMoving = 0; d.domeX = DN('dome2')[0];
      if (d.dome) { d.dome.x = d.domeX; d.dome.frozen = 2; }
      return;
    }
    // 第二颗石子：碎掉的镜子（帧 2 是裂开的镜子）
    s.fx('shatter', { src: 'prop:mirror_dome', logical: 'idle', frame: 2, x: d.domeX, y: dy - 9, pieces: 26 }, { life: 1.1 });
    snd('glass_break', null, { vol: .8 });
    s.shake(3, .3);
    if (d.dome) d.dome.visible = false;
    c.end();
  }
  const sunSpec = () => ({ id: 'b12_sun', lead: 'jotaro', swap: false, par: 60, coverage: false,
    arena: [0, 640], music: 'battle', vs: 'sun',
    // 6-05 站位：乔瑟夫、波鲁纳雷夫、花京院留在岩石 3 后面（不参战，只喊热）
    bench: { mode: 'stay', at: { joseph: [DN('rocks')[2][0] - 4, 166], polnareff: [DN('rocks')[2][0] + 14, 166], kakyoin: [DN('rocks')[2][0] + 30, 166] } },
    failText: '……太阳……太近了……',
    kitOverride: Object.fromEntries(M.crew.map(cid => [cid, {
      special: { need: 0, prompt: '反光！U 找准方向，J 投石', window: c => c.data.flash > 0 && c.data.domeSeen,
        async run(s, p, c) { await M.busy(c, async () => {
          const d = c.data;
          // 第二段穹顶在跑的时候准星会晃（drift 18），停下后不晃；放水时瞄准圈 +4
          const ok = await s.aim({ label: '方向键对准反光，J 投石', throw: true, time: 2.5,
            r: 12 + (c.assist ? 4 : 0), start: [36, -20], drift: d.domeMoving ? 18 : 0, jitter: 0 });
          if (ok) await sunHit(s, c);
          else { d.flash = 0; s.hint('投偏了！先躲进阴影，等下次反光。', 4); sunHurt(c, 14); }
        }); } },
    }])),
    testHint: c => ({ heat: c.data.heat, shaded: c.data.shaded, phase: c.data.phase, flash: c.data.flash,
      domeX: c.data.domeX, mirrorX: c.data.domeX, domeSeen: c.data.domeSeen, domeMoving: !!c.data.domeMoving,
      waveIn: c.data.waveIn, hits: c.data.hits }),
    tick(c, dt) {
      const d = c.data, p = c.player;
      d.px = p.x; d.py = p.y;
      if (d.flash > 0) {
        d.flash = Math.max(0, d.flash - dt);
        // 反光窗口一过就回到「平时」的帧（第二段是裂开的帧 2）
        if (d.flash === 0 && d.dome) d.dome.frozen = d.phase >= 2 ? 2 : 0;
      }
      const cam = DN('camels');
      d.camels = [cam[0][0] + Math.sin(c.t * .4) * 70, cam[1][0] + Math.cos(c.t * .45) * 70];
      d.camelActors.forEach((a, i) => { if (a) { const nx = d.camels[i]; a.facing = nx > a.x ? 1 : -1; a.x = nx; } });
      const cx = G.cam.x || 0;
      d.domeSeen = d.domeX >= cx + 10 && d.domeX <= cx + 310;
      d.shaded = inShade(d, p, c);
      d.heat = G.clamp(d.heat + (d.shaded ? -18 : 6) * dt, 0, 100);
      // 背景热浪层从开战起就开着（6-06 重试复原 heat = 1），热量到 50% 只是加强画面里的 heat_haze
      if (d.heat >= 50) G.S.state('heat', 1);
      M.every(d, 'drain', dt, 1, () => { if (d.heat >= 100) M.drain(c, 3); });
      // 热线：第一段每 3 s 一道；第二段每 2.5 s 两道（脚下 + 前方 30 px）
      M.every(d, 'ray', dt, d.phase >= 2 ? 2.5 : 3, () => {
        const beam = x => {
          c.hazard({ shape: 'rect', x0: x - 8, x1: x + 8, y0: 142, y1: 179, warn: 40 / 60, dur: .5,
            dmg: Math.round(14 * G.combat.assistK(c, .6)), once: true, guard: 'none', fxActive: 'sun_ray',
            sfx: hasSnd('heat_beam') ? 'heat_beam' : 'fire_burst' });
          d.scorches.push({ x, born: c.t + 40 / 60 });
        };
        beam(p.x);
        if (d.phase >= 2) beam(G.clamp(p.x + p.facing * 30, 8, 632));
      });
      // 热浪：到点前 2 s 预警（四边黄光 + 大字 + 预警声），到点不在阴影里就吃伤害
      M.every(d, 'waveT', dt, d.phase >= 2 ? 8 : 12, () => {
        d.waveWarn = 2;
        G.ui.hint('热浪！躲进阴影！', 2);
        snd('heat_wave', 'fire_burst', { vol: .3 });
      });
      if (d.waveWarn > 0) {
        d.waveWarn = Math.max(0, d.waveWarn - dt);
        if (d.waveWarn === 0) {
          if (inShade(d, p, c)) G.ui.hint('躲过去了。', 1.5);
          else { sunHurt(c, 18); sunHeat(c, 30); snd('heat_wave', 'fire_burst', { vol: .8 }); G.S.shake(2, .3); }
        }
      }
      d.waveIn = d.waveWarn > 0 ? d.waveWarn : Math.max(0, (d.phase >= 2 ? 8 : 12) - d.waveT);
      // 反光：穹顶换帧 1，0.5 s 内画光束（drawSun），1.2 s 内可以按 U；跑动途中不闪（帧 3/4 是腿）
      M.every(d, 'flashT', dt, d.phase >= 2 ? 2 : 3, () => {
        if (d.domeMoving) return;
        d.flash = 1.2;
        if (d.dome) d.dome.frozen = 1;
        G.S.fx('glint', { x: d.domeX, y: DN('dome')[1] - 6, size: 12 });
      });
      M.every(d, 'coverT', dt, 20, () => { d.cover = c.t + 3; G.S.word('法皇撑影！', G.party.get('kakyoin')); });
      M.every(d, 'shout', dt, 9, () => { const who = G.party.get(d.shoutI++ % 2 ? 'polnareff' : 'joseph'); if (who) G.uifx.sfx(d.shoutI % 2 ? '好热！！' : '要化了……', who); });
      d.scorches = d.scorches.filter(z => c.t - z.born < 5);
      M.every(d, 'scorchDmg', dt, 1, () => { if (d.scorches.some(z => c.t >= z.born && Math.abs(p.x - z.x) < 14)) M.drain(c, 2); });
    },
  });
  async function sunFight(S) {
    const spec = sunSpec();
    await M.objectFight(S, spec, c => {
      // 所有机关状态都在这里复原（重试从头开始：穹顶回到 @dome、第一段、热量 0、焦地清空）
      Object.assign(c.data, { phase: 1, heat: 0, flash: 0, cover: 0, camels: DN('camels').map(v => v[0]), scorches: [],
        domeX: DN('dome')[0], domeMoving: 0, hits: 0, waveWarn: 0, waveIn: 12, shaded: false, domeSeen: false,
        boxes: shadeBoxes(), shoutI: 0, px: 0, py: 0 });
      // 新背景把车和岩石画进底图（导出了 shade 框），旧背景才摆道具
      if (!c.data.boxes) {
        for (const [x, y] of DN('rocks')) c.spawn({ cid: 'prop:rock', x, y, team: 'object', hp: 9999, untargetable: true });
        c.spawn({ cid: 'prop:car', x: DN('car')[0], y: DN('car')[1], team: 'object', hp: 9999, untargetable: true });
      }
      c.data.camelActors = DN('camels').map(([x, y]) => c.spawn({ cid: 'prop:camel', x, y, team: 'object', hp: 9999, untargetable: true }));
      // 镜子穹顶：5 帧道具（0 平时 / 1 反光 / 2 裂开 / 3、4 跑）
      c.data.dome = c.spawn({ cid: 'prop:mirror_dome', x: DN('dome')[0], y: DN('dome')[1], team: 'object', hp: 9999, untargetable: true });
      if (c.data.dome) c.data.dome.frozen = 0;
      G.S.state('heat', 1);
      M.pixel('sun_sky', P => drawSun(P, c.data, c.t));
      M.ui(S, g => {
        const d = c.data;
        const line2 = d.phase >= 2
          ? (d.domeMoving ? '穹顶跑了！追上去！' : 'U 瞄准那面破镜子！')
          : (d.domeSeen ? '反光！U 瞄准！' : '找到反光的地方……');
        M.hud(g, ['热量 ' + Math.round(d.heat) + '%　' + (d.shaded ? '在阴影里' : '快找阴影！'), line2]);
      });
      S.hint('躲进阴影避开热浪；看到反光就按 U 投石。', 6);
    });
  }

  // ================================================================ 第 13 战：死神13（dream_ch6，dream_carnival）
  //   梦 1（目标段）：没有替身（J 伤 0）；3 个玩具箱里随机一个有小刀（6-11），E 刻字；40 s 内没找到也会自动刻字醒来。
  //   梦 2：带着法皇；HP 1000；每 10 s 换一次梦（棋盘陷阱 key checker / 木马冲撞）；J3 触须网缠住它 0.5 s；四拍「LA」后横扫。
  // 梦一的小刀随机放在三个玩具箱之一（6-11）；重试重抽，所以放在模块变量里、由 init 每回合重掷
  let dreamKnifeBox = 0;
  const dream1Spec = () => ({ id: 'b13a_death13', lead: 'kakyoin', swap: false, playerMinHp: 1, losable: false, coverage: false, bench: 'hide', rank: false,
    music: hasMus('dream') ? 'dream' : 'tension',
    kitOverride: { kakyoin: { combo: ['DREAM_FIST', 'DREAM_FIST', 'DREAM_FIST'], special: null, rush: null } },
    tick(c) {
      const p = c.player, h = W.stage.hotspots.find(z => Math.abs(z.x - p.x) < 25);
      // 找到小刀后在哪儿按 E 都能刻字；没找到时 E 查身边的玩具箱
      if (I.hit('ok') && !c.data.cine) {
        if (G.S.flags.dreamKnife) { I.consume('ok'); M.task(c, async () => { G.S.flags.engraved = true; snd('slash', 'metal_scrape', { vol: .7 }); await G.S.say(null, 'BABY STAND'); }); }
        else if (h) { I.consume('ok'); M.task(c, () => h.use(G.S, h, p)); }
      }
      if (G.S.flags.engraved) c.end();
      // 梦一按设计是目标段；超时刻字醒来，梦二才承担可失败的战斗。
      if (c.t >= 40 && !G.S.flags.engraved && !c.data.cine) M.task(c, async () => {
        G.S.flags.dreamKnife = true; G.S.flags.engraved = true; await G.S.say(null, 'BABY STAND'); c.end();
      });
    },
    testHint: () => ({ knife: !!G.S.flags.dreamKnife, engraved: !!G.S.flags.engraved, knifeBox: dreamKnifeBox }),
  });
  async function dreamOne(S) {
    S.party(['kakyoin'], { leader: 'kakyoin' });
    await M.scene(S, 'dream_ch6', st => {
      st.state = Object.assign({}, st.state, { checker: 0, dark: 0 });
      st.hotspots = DC('toys').map(([x], i) => M.hot('toy' + i, x, '玩具箱', ['detail', 'peek'], '只有玩具。', async s => {
        if (i === dreamKnifeBox) { s.flags.dreamKnife = true; s.sfx('metal_scrape'); await s.say('kakyoin', '一把小刀……趁醒来之前，在手臂上留下记号！（再按 E）'); }
        else await s.say('kakyoin', pick('c6toy', ['箱子里只有玩具。另找一只。', '……全是小丑的玩偶。不是这个。']));
      }));
    }, DC('arrive')[0], 'kakyoin');
    mus(S, 'dream', 'tension', .4);
    await lines(S, [['kakyoin', '这里是……游乐园？法皇……召不出来？'], ['death13', 'LALI-HO！欢迎光临！这里是我的梦！']]);
    S.mark('b13a_death13');
    await M.objectFight(S, dream1Spec(), c => {
      S.flags.dreamKnife = false; S.flags.engraved = false;
      // 梦一没有替身：有替身就收起来（重试时 resetActor 可能又建出来）
      if (c.player.stand) c.player.stand.hide();
      dreamKnifeBox = Math.floor(Math.random() * 3);
      for (const [x, y] of DC('toys')) c.spawn({ cid: 'prop:toy_box', x, y, team: 'object', hp: 9999, untargetable: true });
      c.spawn({ cid: 'death13', boss: true, hp: 9999, x: 240, y: 158, minHp: 9999 });
      M.ui(S, g => M.hud(g, [S.flags.dreamKnife ? '拿到小刀了：按 E 在手臂上刻字！' : 'E 查玩具箱，找出小刀', '四拍「LA」之后镰刀横扫：L 挡 / K 闪']));
    });
  }
  // 棋盘陷阱：读背景导出的深格矩形（@checker_dark，x1 / y1 不含；覆盖 y 135–177），
  //   只取落在可走带里的（y1 > 140，y0 夹到 140 —— 陷阱紫光也从 140 起）
  function checkerTraps(c) {
    const rects = bgA('dream_carnival', 'checker_dark', null);
    const list = Array.isArray(rects) ? rects.filter(r => r[3] > 140) : [];
    if (!list.length) {
      // 旧数据没有深格表：退回 8 个方块（机关不能整个消失）
      // 放水时这类剧情危险区没有 owner，引擎的放水倍率不会作用，所以这里手工乘
      for (let i = 0; i < 8; i++) c.hazard({ shape: 'rect', x0: i * 40, x1: i * 40 + 20, y0: 145 + (i % 2) * 15, y1: 160 + (i % 2) * 15, warn: .6, dur: .25, dmg: Math.round(6 * G.combat.assistK(c, .6)), once: true, guard: 'none' });
      return;
    }
    // 放水时这类剧情危险区没有 owner，引擎的放水倍率不会作用，所以这里手工乘
    for (const [x0, y0, x1, y1] of list) c.hazard({ shape: 'rect', x0, x1, y0: Math.max(140, y0), y1, warn: .6, dur: .25, dmg: Math.round(6 * G.combat.assistK(c, .6)), once: true, guard: 'none' });
  }
  // 木马冲撞：在花京院那一行（y ± 7）预警 0.6 s，然后木马道具从画面左边 0.5 s 冲到右边
  function carouselRush(c) {
    const y = c.player.y;
    // 放水时这类剧情危险区没有 owner，引擎的放水倍率不会作用，所以这里手工乘
    c.hazard({ shape: 'rect', x0: 0, x1: 320, y0: y - 7, y1: y + 7, warn: .6, dur: .5, dmg: Math.round(14 * G.combat.assistK(c, .6)), once: true, guard: 'none' });
    M.task(c, async () => {
      await G.wait(.6);
      const h = c.spawn({ cid: 'prop:carousel_horse', x: -18, y, team: 'object', hp: 9999, untargetable: true });
      if (!h) return;
      let puff = -1;
      await G.S.animate(.5, k => {
        if (h.remove) return;
        h.x = G.lerp(-18, 338, k);
        h.frozen = Math.min(2, Math.floor(k * 5));      // 3 帧跑动 ≈ 10 fps
        const n = Math.floor(k * 5);
        if (n !== puff) { puff = n; G.S.fx('dust', { x: h.x - 10, y: y - 2, n: 2 }); }
      });
      h.remove = true;
    });
  }
  // 梦境塌缩：两边变黑色虚空，站在 x < 68 / x > 252 里每秒 −4（背景 dark 同时亮）
  function startCollapse(c) {
    const d = c.data;
    d.collapse = true;
    G.S.state('dark', 1);
    G.S.word('梦要醒了……！', c.boss);
    G.S.shake(2, .4);
  }
  // K.death13.brain 的两处改动（塌缩后只在 100–220 之间飘、放水时四拍改五拍）按实施文档本该在引擎里做；
  //   实施方只改本章文件，所以这里照同一套节拍重写一份。规划方在引擎里改好后可以删掉这段覆盖。
  function death13Brain(e, dt, c) {
    if (!dt) return true;
    const p = c.player, d = e.mem, amp = c.data && c.data.collapse ? 60 : 104, need = c.assist ? 5 : 4;
    e.x = 160 + Math.sin(c.t * .65) * amp; e.z = 12 + Math.sin(c.t * 2) * 8;
    if (e.rootT > 0) return true;
    d.beat = (d.beat || 0) + dt;
    if (d.beat >= .3556 && (d.n || 0) < need) { d.beat -= .3556; d.n = (d.n || 0) + 1; G.S.word('LA', e); }
    if (d.n === need) {
      d.after = (d.after || 0) + dt;
      if (d.after >= .2) {
        c.hazard({ shape: 'rect', x0: 0, x1: 320, y0: p.y - 9, y1: p.y + 9, warn: 0, dur: .1, dmg: 18, once: true,
          guard: 'normal', parry: true, fxActive: 'scythe_sweep', owner: e });
        e.play('swing'); d.n = 0; d.after = 0; d.beat = -1.3;
      }
    }
    return true;
  }
  const dream2Spec = () => ({ id: 'b13b_death13', lead: 'kakyoin', swap: false, bench: 'hide', par: 90, vs: 'death13', music: 'battle',
    arena: [8, 312], failText: '……梦里……也会痛……',
    testHint: c => ({ phase: c.data.room, rooted: !!(c.boss && c.boss.rootT > 0), collapse: !!c.data.collapse,
      roomIn: Math.max(0, 10 - (c.data.tRoom || 0)) }),
    tick(c, dt) {
      const d = c.data;
      d.tRoom = (d.tRoom || 0) + dt;
      if (d.tRoom >= 10) {
        d.tRoom = 0;
        d.room = (d.room + 1) % 2;
        G.S.word(d.room ? '木马！' : '棋盘！', c.boss);
        G.S.state('checker', d.room ? 0 : 1);
        if (d.room) carouselRush(c); else checkerTraps(c);
      }
      if (!d.collapse && c.boss && !c.boss.dead && c.boss.hp <= c.boss.maxHp * .3) startCollapse(c);
      if (d.collapse) M.every(d, 'voidT', dt, 1, () => { const p = c.player; if (p.x < 68 || p.x > 252) M.drain(c, 4); });
      if (d.boss && (d.boss.dead || d.boss.hp <= 0)) c.end();
    },
  });

  Object.assign(P, {
    G, M, T, px, F, X, pick, sayBy, lines, snd, amb, calmStands, follow, place, party, roam, DN, YV,
    CC, DC, NT, footY, shadeBoxes, camelRide, sunFight, dreamOne, death13Brain, dream2Spec,
  });
})();
