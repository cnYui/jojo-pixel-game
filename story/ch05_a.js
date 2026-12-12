// 第5章　巴基斯坦 / 公路、浓雾与卡拉奇（规划 §6.4；原著 150–165 话，第 12–16 天）
//   2026-10-18 按体验版精度重写（用户：“继续把整个 jojo 游戏做完……场景画面精细一些，玩法也多做一些”）。
//   10-14 的初版（压成一行一行的密写法）机关沿用：命运之轮（三车道追车 → 汽油雨 + 挖地）、正义（雾 + 伤口洞 + 反吸）、
//   恋人（脑内 / 街头交替三轮 + 账单）；这一版改回第4章的可读写法，补自由走动、过场、演出和两个可选小游戏。
//
//   流程：世界地图 → 边境公路（后车一直贴着、不超车）→ 第 9 战段 1 追车 → 悬崖路肩：车顺着岩壁爬下来、汽油雨 → 段 2 命运之轮
//   → ZZ 现形、承太郎从地底钻出来 → SPW 来接安妮（第 13 天，一个个道别）→ 地图 → 雾之镇（自由走动：至少两样不同的异常才进旅馆）
//   → 旅馆大堂（自由走动：落地钟、鹿头、登记簿、钥匙板、荷尔·荷斯装住客）→ 波鲁纳雷夫去厕所（黑场留白）→ 恩雅：「我的儿子」
//   → 第 10 战 正义 → 雾散，恩雅被绑，荷尔·荷斯逃走 → 地图（第 15 天）→ 卡拉奇街市（自由走动 + 拉茶 / 砍价小游戏）
//   → 斯蒂利·丹：恩雅之死（剪影）→ 第 11 战 恋人（脑内 ⇄ 街头三轮）→ 账单结清 → 荷尔·荷斯偷走吉普 → TBC
//
//   台词都是新写的（规划 §1.4 第 1 条）；「ギクッ」「再起不能」这类拟声 / 定型字幕沿用前几章。
//   克制处理（规划 §4.6 / §6.4）：厕所只有关上的门、黑场、水声和「（此处省略）」；雾镇居民只写“没有脉搏”“影子不动”，雾散后倒下只用旁白；
//   恩雅之死只用剪影 + 触手的影子 + 黑场；斯蒂利·丹的“屈辱”只做趴下当桥、挠背、偷手镯；ZZ、丹被打只演拳影和飞出画面。
//   背景：tools\bg_new\desert_highway.py / mountain_road.py / fog_town.py / enya_inn.py / karachi_street.py / brain_inside.py（2026-10-18 重画），
//   坐标都从背景导出的 anchors 取（bgA，带默认值 = 背景规格里的值），背景挪了位置剧情跟着走。
// ch05.js 按顺序拆成 3 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch05 || (window.JOJO_PARTS.ch05 = { links: [] });

  const G = window.G, J = G.J25, T = G.TPL, F = () => G.flags, X = G.EXTRA;
  G.TRIAL_SRC = G.TRIAL_SRC || {};   // 各章末尾登记；试炼加载在 ch*.js 之后，这里只准备容器
  const crew = ['jotaro', 'joseph', 'avdol', 'kakyoin', 'polnareff'];
  const lines = async (S, rows) => { for (const [who, text, expr] of rows) await S.say(who, text, expr ? { expr } : {}); };
  const pick = (key, arr) => arr[(T.count(key) - 1) % arr.length];
  const sayBy = (S, p, map) => S.say(p.cid, T.by(p, map));
  // 音效：本章新合成的还没进数据包时用现成的顶上（直接播不存在的名字会记 missingSfx）
  const hasSnd = n => !!(G.audio && G.audio.has && G.audio.has(n));
  const snd = (name, alt, o = {}) => { if (hasSnd(name)) G.audio.sfx(name, o); else if (alt) G.audio.sfx(alt, o); };
  const amb = (S, name, alt, vol) => { if (hasSnd(name)) S.ambient(name, vol); else if (alt) S.ambient(alt, vol * .6); };
  const calmStands = () => { for (const a of (G.party && G.party.members) || []) if (a.stand && a.stand.visible && a.stand.mode !== 'recall') a.stand.recall({ sfx: false }); };
  const follow = () => { if (G.party && G.party.rebuildFollow) G.party.rebuildFollow(); };

  // ---------------------------------------------------------------- 背景锚点（没有就用背景规格里的默认值）
  const bgA = (bg, k, d) => { const b = G.D && G.D.bg && G.D.bg[bg]; const v = b && b.anchors ? b.anchors[k] : null; return v != null ? v : d; };
  const HWd = { party_car: [80, 160], lanes: [152, 160, 168], wheel_start: [140, 160], road_vx: 360 };
  const MRd = { cliff_top: [70, 32], wheel: [96, 160], party_car: [282, 168], arrive: [196, 162], tunnel: [150, 169],
    puddles: [[128, 170], [178, 172], [228, 168]], spw_car: [140, 166], sign: [300, 138] };
  const FTd = { arrive: [40, 163], gate: [60, 150], lamp: [110, 149], resident: [150, 160], well: [222, 152], graves: [300, 150],
    resident2: [380, 162], board: [356, 150], clock: [420, 90], tree: [470, 150], guest: [500, 162], inn: [575, 160],
    inn_door: [575, 148], inn_sign: [575, 92] };
  const EId = { door: [30, 162], coat: [16, 150], stairs: [70, 150], wc_door: [104, 152], sofa: [150, 154], guest: [150, 163],
    clock: [196, 110], counter: [272, 161], counter_box: [240, 118, 316, 150], counter_behind: [272, 147], bell: [258, 124], keys: [292, 96], skull: [220, 76] };
  const KSd = { arrive: [40, 163], fruit: [86, 153], fruit_vendor: [100, 160], tea: [170, 155], dan: [232, 162], command: [232, 162],
    bracelet: [300, 155], vendor: [318, 160], girl: [356, 164], bridge: [420, 170], bridge_box: [407, 166, 433, 174], bus: [496, 150],
    jeep: [596, 161] };
  const BRd = { arrive: [80, 150], center: [160, 150], nodes: [[60, 140], [130, 160], [200, 138], [262, 166], [290, 146]] };
  const HW = k => bgA('desert_highway', k, HWd[k]);
  const MR = k => bgA('mountain_road', k, MRd[k]);
  const FT = k => bgA('fog_town', k, FTd[k]);
  const EI = k => bgA('enya_inn', k, EId[k]);
  const KS = k => bgA('karachi_street', k, KSd[k]);
  const BR = k => bgA('brain_inside', k, BRd[k]);
  // 地图宽度跟背景走：fog_town 2026-10-18 重画成 640 宽（旧画法 480），新背景接进来以前也能跑
  function fitStage(id) {
    const st = G.STAGES[id], b = G.D && G.D.bg && G.D.bg[st.bg];
    if (b && b.w && b.w !== st.x1) {
      st.x1 = b.w;
      st.obstacles = [{ x0: -40, x1: 8, y0: 0, y1: 240 }, { x0: b.w - 8, x1: b.w + 40, y0: 0, y1: 240 }];
    }
    return st;
  }
  // 站人的锚点 y 夹进可走带（背景的物件锚点有时给的是物件底，人要站在它前面）
  const footY = (id, y) => { const st = G.STAGES[id]; return G.clamp(y, st.yMin + 2, st.yMax - 2); };
  // spw_jeep 是 2 帧静态道具（帧 0 / 1 = 轮毂转半格）：开动时每 0.125 s 换一次帧，停下换回 0。
  //   返回一个 stop()，在 walk 结束后调用；道具被 remove 时 tick 自己退出。
  function roll(a) {
    if (!a) return () => {};
    let on = true;
    T.tick(() => {
      if (a.remove) return true;
      if (!on) { a.frozen = 0; return true; }
      a.frozen = Math.floor(G.clk.world * 8) % 2;
      return false;
    });
    return () => { on = false; };
  }

  function place(S, cid, x, y = 164, facing = 1) {
    const a = S.actor(cid); if (!a) return null;
    a.visible = true; a.follow = null; a.x = x; a.y = y; a.facing = facing; a.alpha = 1; a.scale = 1; S.unpose(a);
    return a;
  }
  // 阿布德尔还是“？”（第4章假死），队里能换的是承太郎 / 乔瑟夫 / 花京院 / 波鲁纳雷夫
  function party(S, leader = 'jotaro') {
    S.party(crew, { leader }); G.party.remove('avdol', { look: 'unknown' });
    for (const a of G.party.members) a.scale = 1;
  }

  // ---------------------------------------------------------------- 纪念品（story\extras.js；找到的存在 jojo-extras）
  X.souvenir({ id: 'ch5_postcard', chapter: 'ch5', name: '雾之镇的明信片', desc: '褪了色的风景照。背面的邮戳，是好多年以前的。', hint: '雾之镇的公告板脚下' });
  X.souvenir({ id: 'ch5_room13', chapter: 'ch5', name: '13 号房的钥匙', desc: '旅馆钥匙板上剩下的最后一把。……还好没住进去。', hint: '旅馆的钥匙板挂得高，要会用剑的人' });
  X.souvenir({ id: 'ch5_bangle', chapter: 'ch5', name: '玻璃手镯', desc: '卡拉奇的手镯摊，砍价砍下来的。叮当作响。', hint: '卡拉奇的手镯摊，跟老板砍砍价' });

  // ================================================================ 第 9 战 段 1：公路追车（road_ch5，desert_highway 自动卷）
  //   三车道（↑↓ 换道）、车况 100；撑 45 s 或者“并排时”J 揍中对方的车 6 下。路面往左卷 = 车往右开，后车在左边（后面）。
  //   2026-10-18 重做节奏（原来对方一直在身边，6 下 J 五秒就打完了，没有追车的味道）：对方一轮一轮地来——
  //     ① 贴在后面跟着你换道 → 车头灯连闪（预警 0.55 s）→ 冲上来撞你这条道（伤 15）：换道躲开；
  //     ② 开到旁边一条道和你并排 2.2 s（“并排了！”）：这段时间里 J 才算揍中（隔 0.45 s 一下，一次并排最多两下，第二下把它揍开）；
  //     ③ 并排完往你这条道一别（预警 0.5 s，伤 12）：换到它不在的那条道。
  //   碎石：撞上去自己车况 -3、打滑 1 s；对方撞上去 1 s 不能动（这一轮的并排会晚一点）。选了「放水再来」：受伤 ×0.6、并排时间 ×1.4。
  const LANE_N = 3;
  function roadPass(c) {
    const d = c.data, others = [0, 1, 2].filter(i => i !== d.lane);
    // 并排的那条道：挑和玩家相邻的（玩家在中间就随机一边）
    const side = d.lane === 1 ? others[Math.floor(G.rand(0, 1.99))] : 1;
    d.pass = { step: 'tail', t: 0, side, target: d.lane, hits: 0 };
  }
  G.BOSS25.wheelroad = () => J.base('b09a_wheelroad', 'jotaro', [20, 300], {
    vs: 'wheeloffortune', music: 'battle', bench: 'hide', par: 45,
    gauge: { label: '车况', max: 100, value: 100 }, timer: { label: '逃脱 ', until: 45 },
    waves: [[{ actor: 'wheel', kit: 'e_wheelroad', boss: true, hp: 900, x: 34, y: 160, bodyW: 22 }]],
    onWave: async (S, i, es, a, c) => {
      const d = c.data, lanes = HW('lanes'), p = c.player, b = es[0];
      Object.assign(d, { lanes, lane: 1, bossLane: 1, hits: 0, carHp: 100, rockAt: 3, rocks: [], inputAt: 0, skidUntil: 0, joltUntil: 0,
        shards: [], hornAt: 2, pass: null, window: false, rootUntil: 0 });
      p.x = HW('party_car')[0]; p.y = lanes[1]; p.visible = false; p.hold = true; if (p.stand) p.stand.hide();
      d.car = T.prop(S, 'car', p.x, p.y, { id: 'party_car' }); if (d.car) d.car.hold = true;
      // 对方的车由这一战自己开（kit 的 brain 停掉）：位置 / 车道 / 出招都在 tick 里按“一轮”的步骤走
      b.brain = () => true; b.x = 34; b.y = lanes[1]; b.skin = 'car';
      roadPass(c);
      // 撞车伤害自己判：玩家坐在车里是隐身的，combat 的危险区不打隐身的人（初版的冲撞 / 别车因此一下都撞不到车）。
      //   危险区只用来画红色预警（伤害 0），到点时这一条道上有车就扣车况
      // 放水可叠加：手工减免统一走 G.combat.assistK，第 1 档与原系数一致
      d.carHit = (n, sfx) => {
        n = Math.round(n * G.combat.assistK(c, .6));
        d.carHp = Math.max(0, d.carHp - n); c.gauge.value = d.carHp; d.joltUntil = c.t + .3;
        G.S.shake(2, .2); snd(sfx, 'crash', { vol: .6 }); snd('glass_break', 'crash', { vol: .45 });
        for (let k = 0; k < 6; k++) d.shards.push({ x: p.x + G.rand(-8, 8), y: p.y - 14, vx: G.rand(-60, 60), vy: G.rand(-70, -20), born: c.t });
        G.ui.hint('车况 -' + n, 1.5);
        if (d.carHp <= 0) c.fail('车已经不能动了……');
      };
      d.draw = (P, ctx) => {
        const px = G.px, cx = G.cam.x || 0, bb = ctx.boss;
        // 碎石：两块灰石头 + 一点阴影（路面在卷，石头跟着往后退）
        for (const r of d.rocks) { const x = Math.round(r.x - cx); px.ellipse(P, x - 4, r.y - 1, x + 4, r.y + 2, '#3a3028', null, 1, .5); px.rect(P, x - 3, r.y - 4, 4, 3, '#bdad92'); px.rect(P, x, r.y - 3, 3, 2, '#8c7c64'); }
        // 预警：对方车头灯连闪（冲撞 / 别车的前摇）
        if (bb && d.pass && (d.pass.step === 'ramWarn' || d.pass.step === 'swerveWarn') && Math.floor(ctx.t * 12) % 2 === 0) {
          const x = Math.round(bb.x - cx); px.rect(P, x + 18, bb.y - 12, 3, 2, '#fff6b0'); px.rect(P, x + 18, bb.y - 7, 3, 2, '#fff6b0'); px.ring(P, x + 20, bb.y - 10, 5, 1, '#ffe070');
        }
        // 并排：两车之间一道金色的“够得着”提示
        if (bb && d.window && Math.floor(ctx.t * 6) % 2 === 0) { const x = Math.round(p.x - cx); px.line(P, x, p.y - 16, Math.round(bb.x - cx), bb.y - 16, '#ffd640', .8); }
        // 撞击溅出的碎玻璃（0.6 s）
        for (const s2 of d.shards) { const u = ctx.t - s2.born; if (u > .6) continue; px.rect(P, Math.round(s2.x + s2.vx * u - cx), Math.round(s2.y + s2.vy * u + 120 * u * u), 1, 1, '#d8f4ff'); }
      };
      S.hint('↑↓ 换车道躲开冲撞和别车；对方开到旁边并排时按 J 揍它', 10);
    },
    tick(c, dt) {
      const d = c.data, p = c.player, b = c.boss, I = G.input, A = c.assist;
      if (I.hit('up')) d.lane = Math.max(0, d.lane - 1);
      if (I.hit('down')) d.lane = Math.min(LANE_N - 1, d.lane + 1);
      p.x = HW('party_car')[0]; p.y = d.lanes[d.lane];
      if (d.car) { d.car.x = p.x; d.car.y = p.y; d.car.z = Math.sin(c.t * 28) * (d.skidUntil > c.t ? 2 : .35) + (d.joltUntil > c.t ? 1 : 0); }
      // 路面卷动跟车况：撞到 / 打滑的那一下慢下来（背景 wrap 层乘 state.speed）
      G.world.stage.state.speed = d.joltUntil > c.t ? .35 : d.skidUntil > c.t ? .6 : 1;
      if (c.t >= d.hornAt) { d.hornAt = c.t + G.rand(5, 8); snd('car_horn', 'car_engine', { vol: .35 }); }
      // ---- 对方的一轮
      const q = d.pass;
      d.window = false;
      if (b && q) {
        q.t += dt;
        const rooted = d.rootUntil > c.t;
        const goX = x => { if (!rooted) b.x += G.clamp(x - b.x, -90 * dt, 90 * dt); };
        const goLane = (lane, rate = 1) => { if (rooted) return; d.bossLane = lane; const y = d.lanes[lane]; b.y += G.clamp(y - b.y, -60 * rate * dt, 60 * rate * dt); };
        if (q.step === 'tail') {
          // 贴在后面，慢一拍跟着玩家换道
          goX(34); if (q.t > .45) goLane(d.lane, .8);
          if (q.t >= 1.5 && Math.abs(b.y - d.lanes[d.bossLane]) < 1) {
            // 冲撞：它这条道亮 0.55 s 红色预警（车头灯连闪），然后冲上来
            q.step = 'ramWarn'; q.t = 0; snd('car_horn', 'car_engine', { vol: .45 });
            const ly = d.lanes[d.bossLane];
            c.hazard({ owner: b, shape: 'rect', x0: p.x - 20, x1: p.x + 20, y0: ly - 4, y1: ly + 4, warn: .55, dur: J.f(8), dmg: 0, guard: 'none', push: 0 });
            q.hitLane = d.bossLane; q.hitAt = c.t + .55; q.hitDmg = 15; q.hitSfx = 'crash';
          }
        } else if (q.step === 'ramWarn') {
          if (q.t >= .55) { q.step = 'ram'; q.t = 0; }
        } else if (q.step === 'ram') {
          b.x += 220 * dt; if (q.t >= .25) { q.step = 'back'; q.t = 0; }
        } else if (q.step === 'back') {
          // 并排的那条道按“现在”玩家在哪条道重新挑（贴车那段玩家可能换过道）：玩家在中间就靠它现在所在的那边
          goX(20); if (q.t >= .6) { q.step = 'pull'; q.t = 0; q.side = d.lane !== 1 ? 1 : (d.bossLane === 2 ? 2 : 0); }
        } else if (q.step === 'pull') {
          // 开到旁边那条道，和玩家并排
          goLane(q.side, 1.4); goX(p.x + 4);
          if ((Math.abs(b.x - (p.x + 4)) < 3 && Math.abs(b.y - d.lanes[q.side]) < 1) || q.t > 3) { q.step = 'side'; q.t = 0; G.ui.hint('并排了！J 揍它的车！', 2); }
        } else if (q.step === 'side') {
          goX(p.x + 4); goLane(q.side, 1.4);
          d.window = Math.abs(d.bossLane - d.lane) === 1 && Math.abs(b.x - p.x) < 28;
          if (q.t >= 2.2 * (A ? 1.4 : 1)) {
            q.step = 'swerveWarn'; q.t = 0; q.target = d.lane;
            const ly = d.lanes[q.target];
            c.hazard({ owner: b, shape: 'rect', x0: p.x - 18, x1: p.x + 18, y0: ly - 4, y1: ly + 4, warn: .5, dur: J.f(6), dmg: 0, guard: 'none', push: 0 });
            q.hitLane = q.target; q.hitAt = c.t + .5; q.hitDmg = 12; q.hitSfx = 'metal_crunch';
          }
        } else if (q.step === 'swerveWarn') {
          goX(p.x + 4);
          if (q.t >= .5) { q.step = 'swerve'; q.t = 0; }
        } else if (q.step === 'swerve') {
          goLane(q.target, 3); if (q.t >= .3) { q.step = 'drop'; q.t = 0; }
        } else if (q.step === 'drop') {
          goX(30); if (q.t >= .9) roadPass(c);
        }
        b.skin = 'car';
        // 冲撞 / 别车到点：那一条道上有车就撞上（换道躲开就没事）
        if (q.hitAt && c.t >= q.hitAt) { q.hitAt = 0; if (d.lane === q.hitLane) d.carHit(q.hitDmg, q.hitSfx); }
      }
      if (I.hit('attack') && b && c.t >= d.inputAt) {
        d.inputAt = c.t + .45;
        if (d.window) {
          d.hits++; G.audio.sfx('punch'); G.combat.fxAt('hit_spark', { x: b.x, y: b.y - 18 }, p, .2); G.S.shake(1, .1);
          // 一次并排最多揍中两下：第二下把它揍得歪出去、退到后面（这一轮不别车了）——6 下至少要三轮
          if (q && ++q.hits >= 2) { q.step = 'drop'; q.t = 0; b.x -= 14; G.uifx.sfx('バキィ', b); G.ui.hint('并排反击 ' + d.hits + '/6　揍开了！'); }
          else G.ui.hint('并排反击 ' + d.hits + '/6');
        }
      }
      // ---- 碎石
      if (c.t >= d.rockAt) { d.rockAt = c.t + 3; d.rocks.push({ x: 330, y: d.lanes[Math.floor(G.rand(0, 2.99))] }); }
      // 碎石跟着路面往后退：速度 = 背景路面的卷动速度 × 当前车速（不然石头看起来在路上往前滑）
      const roadV = (HW('road_vx') || 360) * (G.world.stage.state.speed == null ? 1 : G.world.stage.state.speed);
      for (const r of d.rocks) {
        r.x -= roadV * dt;
        if (!r.used && Math.abs(r.x - p.x) < 9 && r.y === p.y) { r.used = true; d.skidUntil = c.t + 1; d.carHp = Math.max(0, d.carHp - 3); G.audio.sfx('skid'); }
        if (b && !r.hitB && Math.abs(r.x - b.x) < 18 && Math.abs(r.y - b.y) < 3) { r.hitB = true; d.rootUntil = c.t + 1; G.audio.sfx('skid'); G.combat.fxAt('dust', { x: b.x, y: b.y, n: 8 }, b, .4); }
      }
      d.rocks = d.rocks.filter(r => r.x > -10);
      c.gauge.value = d.carHp;
      if (d.carHp <= 0) c.fail('车已经不能动了……');
      if (c.t >= 45 || d.hits >= 6) c.end();
    },
    after: async (S, es, a, c) => { c.player.hold = false; c.player.visible = true; if (c.data.car) c.data.car.remove = true; G.world.stage.state.speed = 1; },
    testHint: c => ({ lane: c.data.lane, hits: c.data.hits, carHp: c.data.carHp, bossLane: c.data.bossLane, window: c.data.window,
      step: c.data.pass ? c.data.pass.step : null, side: c.data.pass ? c.data.pass.side : null }),
  });

  // ================================================================ 第 9 战 段 2：命运之轮（cliff_ch5，mountain_road）
  //   900 HP、打车身 ×0.5；WF_DIVE（从岩壁冲下）、WF_CHARGE、WF_RAIN 汽油雨（背景 key oil）→ WF_SPARK 车头打火 90f：
  //   这个窗口里 U「挖地」→ 白金之星钻进地底、从车底一记上勾拳掀翻（之后 5 s 伤害 ×1.5）；第二次掀翻且 HP ≤ 30% 时挖地成功即胜。
  //   没挖 → 起火伤 40（背景 key scorch）。场地两边各收 24 px：车身半宽约 29，贴墙时整辆车出画（地图 320 宽、镜头不动）。
  // 试炼仅在车头打火的反击窗口替换当前队长的 U，其余时间保留角色原有必杀。
  const digCounter = J.special(0, '汽油打火！U 挖地', c => c.data.sparkUntil > c.t, async (S, p, c, C) => {
      const d = c.data, b = c.boss;
      d.dug = true; d.flips++; d.flippedUntil = c.t + 5; d.sparkUntil = 0;
      d.holes.push({ x: p.x, y: p.y + 2 });
      C.fx('dust', { x: p.x, y: p.y, n: 20 }); S.fx('crack', { x: p.x, y: p.y, w: 35 }, { life: 1.2 }); S.sfx('rumble', .6);
      p.alpha = .2; await C.wait(.4);
      p.x = G.clamp(b.x - 25, 50, 270); p.facing = 1; p.alpha = 1; b.rot = Math.PI;
      C.fx('dust', { x: p.x, y: p.y, n: 14 }); C.fx('hit_spark', { x: b.x, y: b.y - 20, size: 18 });
      J.fire(p, 70, 90); S.sfx('punch_heavy'); S.shake(4, .3);
      await C.rush(.5, { dmg: 3 });
      if (!c.spec.trial && d.flips >= 2 && b.hp <= b.maxHp * .3) c.end();
    }, 2);
  const wheelSpec = o => J.base('b09b_wheeloffortune', 'jotaro', [44, 276], {
    vs: 'wheeloffortune', music: 'battle', bench: 'hide', par: 75,
    waves: [[{ actor: 'wheel', kit: 'e_wheel', boss: true, hp: 900, ...(o.trial ? {} : { minHp: 1 }), poiseMax: 0, bodyW: 24, x: G.clamp(MR('wheel')[0], 70, 250), y: 160 }]],
    kitOverride: o.trial ? {} : { jotaro: { special: digCounter } },
    onWave: async (S, i, es, a, c) => {
      Object.assign(c.data, { flips: 0, dug: false, flippedUntil: 0, sparkUntil: 0, sparkAt: null, oil: false, holes: [], scorched: false });
      es[0].skin = 'car'; S.state('oil', 0); S.state('scorch', 0); S.state('hole', 0);
      // 起火没挖地：背景烧黑一片（WF_SPARK 打中玩家时 combat 会发 hurt）
      c.on('hurt', e => { if (e.move && e.move.sfx === 'wheel_ignite' && !c.data.scorched) { c.data.scorched = true; S.state('scorch', 1); } });
      c.data.draw = (P, ctx) => {
        const px = G.px, cx = G.cam.x || 0;
        for (const h of c.data.holes) { const x = Math.round(h.x - cx); px.ellipse(P, x - 11, h.y - 2, x + 11, h.y + 3, '#2a1c14'); px.ellipse(P, x - 8, h.y - 1, x + 8, h.y + 2, '#120c08'); }
        // 车头打火：火星在车头一闪一闪（90f 窗口里一直有）
        if (c.data.sparkUntil > ctx.t && ctx.boss && Math.floor(ctx.t * 14) % 2 === 0) { const b = ctx.boss, x = Math.round(b.x - cx + b.facing * 20); px.rect(P, x, b.y - 14, 2, 2, '#ffe070'); px.rect(P, x + 2, b.y - 17, 1, 1, '#ff9040'); }
      };
      S.hint('汽油雨后车头打火时按 U 挖地，从车底掀翻它', 10);
    },
    tick(c, dt) {
      if (o.trial) {
        const d = c.data, kits = c.spec.kitOverride;
        const next = d.sparkUntil > c.t && c.player ? c.player.cid : null;
        if (d.counterLead !== next) {
          if (d.counterLead) {
            if (d.oldKit) kits[d.counterLead] = d.oldKit;
            else delete kits[d.counterLead];
          }
          d.counterLead = next;
          if (next) {
            d.oldKit = kits[next];
            kits[next] = Object.assign({}, d.oldKit, { special: digCounter });
          }
        }
      }
      if (c.data.oil) { if (!G.world.stage.state.oil) G.S.state('oil', 1); if (c.boss) G.combat.fxAt('glint', { x: c.player.x, y: c.player.y - 26, size: 3, dur: .12 }, c.player, .12); }
    },
    after: async (S, es) => { const b = es[0]; b.rot = Math.PI; if (!o.trial) await S.title('saiki'); },
    testHint: c => ({ spark: c.data.sparkUntil > c.t, flips: c.data.flips, flipped: c.data.flippedUntil > c.t, oil: c.data.oil }),
  });
  G.BOSS25.wheel = () => wheelSpec({});   // 兼容旧的直调入口；剧情 / 挑战 / 试炼都走工厂

  // ================================================================ 第 10 战：正义（inn_ch5，enya_inn）
  //   雾（浓度 0.3–0.9、40 s 一个周期）、被操纵的尸体（最多 4 个，HP 30，倒下后被雾吊起来再动一次）、伤口 = 洞（≥3 个时雾拉线，K 挣脱）、
  //   恩雅躲在柜台后每 5 s 现身 40f（能打）、骷髅 15 s 张嘴（W6 切入）→ U 反吸（心跳 8 拍，过关线 0.4 + 0.4 × 恩雅剩余 HP 比）。
  //   2026-10-18 补：背景 key fog；尸体起身时雾拉起的白线；恩雅现身时柜台后一声笑；反吸成功时雾整团吸进去。
  async function skullWarning(c) {
    const d = c.data;
    if (d.warning || !J.valid(c)) return;
    d.warning = true;
    await J.qte(c, async () => {
      await G.uifx.cutin({ portrait: 'enya', title: '正义 · 吸雾', dur: .6 });
      if (J.valid(c)) { d.inhaleUntil = c.t + 1; d.inhaleHitAt = d.inhaleUntil; G.audio.sfx('wind'); G.ui.hint('骷髅张嘴！现在按 U 反吸！'); }
    });
    d.warning = false;
  }
  function justiceClaw(P, ctx, skull) {
    const px = G.px, cx = G.cam.x || 0, cy = G.cam.y || 0;
    const brush = {
      ellipse: (x0, y0, x1, y1, color, alpha) => px.ellipse(P, x0, y0, x1, y1, color, null, 1, alpha),
      stroke: (points, color, alpha) => px.lines(P, points, color, alpha, 1),
    };
    const impact = ctx.data.justiceImpact;
    const current = G.world.hazards.find(h => h.justiceClaw && h.owner === ctx.boss && !h.dead);
    const tail = impact && ctx.t - impact.at < .14;
    for (const h of new Set([current, ...(tail ? [impact.hazard] : [])])) {
      if (!h) continue;
      const active = h === impact?.hazard, age = active ? h.warn + ctx.t - impact.at : h.t - h.delay;
      // 右、左收拢是虚影，第三下才到达原先的危险区，雾针仍只结算一次。
      const beat = active ? 2 : Math.min(2, Math.floor(age / h.warn * 3));
      const phase = active ? G.clamp((age - h.warn) / .14, 0, 1) : G.clamp(age * 3 / h.warn - beat, 0, 1);
      const side = beat === 1 ? -1 : 1;
      const endX = (h.x0 + h.x1) * .5 - cx, endY = h.y0 + 9 - cy;
      const startX = skull[0] + 10 - cx + side * (14 + beat * 2), startY = skull[1] + 9 - cy;
      const reach = active ? 1 : (beat === 2 ? .88 : .50) * Math.sin(phase * Math.PI / 2);
      const x = G.lerp(startX, endX, reach), y = G.lerp(startY, endY, reach);
      const opacity = active ? .84 * (1 - phase * .55) : .28 + .30 * phase;
      window.JojoStandAttackFx.mistClaw(brush, {
        fromX: startX, fromY: startY, x, y, side, opacity, extension: Number(active),
        colors: ['#a6c4cf', '#d3e0e9', '#edf3fa'],
      });
    }
  }

  function justiceBanks(c) {
    const [lo, hi] = c.spec.arena;
    const span = hi - lo;
    return [0, 1].map(i => ({
      x: lo + span * (.33 + i * .34 + Math.sin(c.t * .65 + i * 2.5) * .17),
      y: 160 + Math.sin(c.t * .48 + i * 3) * 8, rx: 48, ry: 18,
    }));
  }

  function justiceGrab(c, dt) {
    const d = c.data, p = c.player, b = c.boss;
    const active = d.justiceGrab;
    if (active) {
      const victim = active.victim;
      if (victim !== p || p.hp <= 0 || b.hp <= 0 || b.remove) {
        victim.z = 0; d.justiceGrab = null;
        return;
      }
      if (G.time.isFrozen(p) || G.time.isFrozen(b)) return;
      p.stunT = Math.max(p.stunT || 0, .05);
      active.t += dt;
      const lift = active.t / .37;
      const drop = G.clamp((active.t - .52) / .27, 0, 1);
      p.z = Math.round(32 * Math.min(1, lift) * (1 - drop * drop));
      if (drop < 1) return;
      d.justiceGrab = null;
      p.z = 0;
      G.combat.hit(b, p, { dmg: 26, push: 0, energy: 0, slot: 'enemy', guard: 'none',
        sfxHit: 'thud', fxHit: 'heavy', stopAll: J.f(6) }, { queued: true, guardHeld: false });
      G.combat.fxAt('dust', { x: p.x, y: p.y, n: 15, size: 14 }, b, .42);
      G.shake(4, .23);
      d.justiceSlamAt = c.t;
      G.dbg.ev('justice_slam', { target: p.cid, hp: p.hp });
      return;
    }
    if (d.warning || d.inhaleUntil > c.t || G.time.active) return;
    const inFog = justiceBanks(c).some(q => Math.hypot((p.x - q.x) / q.rx, (p.y - q.y) / q.ry) <= 1);
    const before = d.justiceExposure;
    d.justiceExposure = G.clamp(before + dt * (inFog ? 1 : -1.75), 0, 1.65);
    if (inFog) G.enemyUltimate.charge(b, dt * 60);
    if (before < 1 && d.justiceExposure >= 1) G.ui.hint('雾正在缠住你，离开地上的浓雾！', 1.8);
    if (d.justiceExposure < 1.65 || !inFog || p.state === 'dodge' || p.state === 'down' ||
      p.state === 'launched' || p.iframe > 0 || p.invuln > 0 || !G.enemyUltimate.spend(b, c)) return;
    d.justiceExposure = 0;
    d.justiceGrab = { victim: p, t: 0 };
    G.combat.cancelRush(p);
    p.atk = p.tele = null;
    p.stunT = Math.max(p.stunT || 0, .81);
    p.play('hurt', { restart: true });
    G.audio.sfx('zombie_moan');
    G.dbg.ev('justice_lift', { target: p.cid });
  }

  // 试炼和剧情 / 挑战共用这一份配置：o.trial 时去掉保底 minHp 和反吸 U（试炼改成打光血条，U 由试炼统一注入）
  const justiceSpec = o => J.base('b10_justice', 'jotaro', [20, 300], {
    vs: 'justice', music: 'battle', bench: 'hide', par: 110,
    waves: [[{ actor: 'enya', kit: 'e_enya', boss: true, hp: 800, ...(o.trial ? {} : { minHp: 1 }), x: EI('counter')[0], y: footY('inn_ch5', EI('counter')[1]) }]],
    ...(o.trial ? {} : { kitOverride: { jotaro: { special: J.special(0, '骷髅张嘴！U 反吸', c => c.data.inhaleUntil > c.t, async (S, p, c, C) => {
      const d = c.data, b = c.boss, sk = EI('skull');
      d.inhaleUntil = 0; d.inhaleHitAt = 0;
      const ok = await S.rhythm({ label: '跟着心跳吸气（J）', notes: Array.from({ length: 8 }, (_, i) => .5 + i * .5), window: .16, pass: .4 + .4 * b.hp / b.maxHp });
      if (!J.valid(c)) return;
      if (ok) {
        C.fx('inhale_stream', { x: p.x, y: p.y - 28, cx: sk[0], cy: sk[1], dur: 1.2 }); S.sfx('wind', .8);
        await C.wait(1.2); S.state('fog', 0); c.end();
      } else { J.harm(c, 20); d.nextSkull = c.t + 15; G.ui.hint('反吸失败，先趁恩雅现身削弱她；下次节拍更容易。'); }
    }, 1) } } }),
    onWave: async (S, i, es, a, c) => {
      const d = c.data;
      Object.assign(d, { holes: 0, enyaOpen: 0, nextOpen: 5, nextSkull: 15, inhaleUntil: 0, inhaleHitAt: 0, zombies: [], spawnAt: 1, pullAt: 0, pullUntil: 0,
        warning: false, revives: 0, laughAt: 0, justiceExposure: 0, justiceGrab: null });
      // 前景柜台（key counter）会盖住从柜台前走过的人：战斗里一律关掉
      S.state('fog', 1); S.state('counter', 0);
      c.on('hit', e => { if (e.t === c.player && !e.guard && e.att && e.att.cid === 'zombie') d.holes++; if (e.t === c.boss) { d.enyaOpen = 0; c.boss.alpha = .12; } });
      // 雾：几团横向漂移的雾气（浓度 0.3–0.9、40 s 一个周期）；骷髅挂在天花板下（背景锚点 skull）
      d.draw = (P, ctx) => {
        const px = G.px, amount = .3 + .3 * (1 + Math.sin(ctx.t * Math.PI / 20)), sk = EI('skull');
        for (let k = 0; k < 7; k++) {
          const w = 70 + (k % 3) * 24, y = 116 + k * 8, x = ((k * 97 + ctx.t * (6 + (k % 3) * 3)) % (320 + w)) - w;
          px.ellipse(P, Math.round(x), y, Math.round(x + w), y + 10 + (k % 2) * 6, '#c4d1d5', null, 1, amount * (.2 + .05 * (k % 3)));
        }
        px.blitFrame(P, 'justice', 'skull', Math.floor(ctx.t * 2) % 2, sk[0] + 10, sk[1] + 14, { alpha: .7, scale: 1 });
        G.justiceMist?.draw(P, ctx, justiceBanks(ctx), sk);
        justiceClaw(P, ctx, sk);
        if (d.inhaleUntil > ctx.t) px.ring(P, sk[0] + 10, sk[1] + 2, 22 + Math.sin(ctx.t * 30) * 5, 2, '#f6e8ff');
        // 恩雅现身：柜台后面一团暗影 + 两点眼光
        if (d.enyaOpen > ctx.t && ctx.boss) { const b = ctx.boss, x = Math.round(b.x - (G.cam.x || 0)); px.ellipse(P, x - 14, b.y - 30, x + 14, b.y - 2, '#1a1424', null, 1, .35); }
      };
      if (!o.trial) S.hint('趁恩雅现身揍她，骷髅张嘴时按 U 反吸', 10);   // 反吸 U 试炼里没有
    },
    hazards: [{ every: 5, make: c => {
      const b = c.boss;
      return { owner: b, shape: 'rect', x0: c.player.x - 4, x1: c.player.x + 4, y0: 148, y1: 178, warn: .4, dur: J.f(4), dmg: 4, consume: true, justiceClaw: true,
        onActive: h => { c.data.justiceImpact = { at: c.t, hazard: h }; },
        onHit: (h, t, r) => { if (t === c.player && r.dmg && !r.guard) c.data.holes++; } };
    } }],
    tick(c, dt) {
      const d = c.data, p = c.player, b = c.boss;
      if (!b) return;
      if (c.t >= d.nextOpen) { d.nextOpen = c.t + 5; d.enyaOpen = c.t + J.f(40); G.audio.sfx('grunt_enemy'); if (c.t >= d.laughAt) { d.laughAt = c.t + 12; G.uifx.sfx('嘿嘿嘿……', b); } }
      b.alpha = d.enyaOpen > c.t ? 1 : .12; b.untargetable = d.enyaOpen <= c.t;
      justiceGrab(c, dt);
      if (c.t >= d.spawnAt) {
        d.spawnAt = c.t + 4;
        if (d.zombies.filter(a => !a.dead && !a.remove).length < 4) {
          const z = c.spawn({ actor: 'zombie', kit: 'e_zombie', hp: 30, x: 30 + G.rand(0, 200), y: 160 }); z.mem.lives = 2; d.zombies.push(z); G.audio.sfx('zombie_moan');
        }
      }
      for (const z of d.zombies) {
        if (z.dead && !z.mem.reviveAt && z.mem.lives > 1) z.mem.reviveAt = c.t + 1.2;
        if (z.mem.reviveAt && c.t >= z.mem.reviveAt) {
          G.combat.resetActor(z); z.mem.lives = 1; z.mem.reviveAt = 0; z.remove = false; d.revives++; G.world.stage.add(z);
          // 雾从天花板垂下两根白线，把倒下的尸体吊起来
          G.combat.fxAt('tendrils', { pts: [[[z.x - 14, z.y], [z.x + 4, z.y - 34]], [[z.x + 14, z.y], [z.x - 4, z.y - 30]]], colour: '#c7d5d0' }, z, .5);
        }
      }
      if (d.holes >= 3 && c.t >= d.pullAt) { d.pullAt = c.t + 6; d.pullUntil = c.t + 1.5; d.pullSide = p.x < 160 ? 20 : 300; G.ui.hint('雾拉住了伤口！K 挣脱。'); }
      if (d.pullUntil > c.t && !d.justiceGrab) { p.x += Math.sign(d.pullSide - p.x) * 70 * dt; if (G.input.hit('dodge')) d.pullUntil = Math.min(d.pullUntil, c.t + .75); }
      // 骷髅张嘴只在反吸 U 存在时有意义：试炼去掉反吸，连这个切入和 20 点惩罚一起跳过
      if (!o.trial && c.t >= d.nextSkull && !d.warning) { d.nextSkull = c.t + 15; skullWarning(c).catch(G.cancelIgnore); }
      if (d.inhaleHitAt && c.t >= d.inhaleHitAt) { d.inhaleHitAt = 0; d.inhaleUntil = 0; J.harm(c, 20); }
    },
    after: async (S, es, a, c) => {
      if (c.data.justiceGrab) c.data.justiceGrab.victim.z = 0;
      F().ch5ZombieRevives = c.data.revives;
      for (const z of c.data.zombies) z.remove = true;
      if (!o.trial) {
        const sk = EI('skull');
        S.fx('inhale_stream', { x: 150, y: 120, cx: sk[0] + 10, cy: sk[1] + 4, dur: 1.2 });
        await S.say('enya', 'ハッ……ハッ……我的雾……！'); await S.title('saiki');
      }
    },
    testHint: c => ({ holes: c.data.holes, open: c.data.enyaOpen > c.t, inhale: c.data.inhaleUntil > c.t, skullIn: c.data.nextSkull - c.t, revives: c.data.revives,
      zombies: c.data.zombies.map(a => ({ dead: a.dead, lives: a.mem.lives })) }),
  });
  G.BOSS25.justice = () => justiceSpec({});   // 兼容旧的直调入口；剧情 / 挑战 / 试炼都走工厂

  // ================================================================ 第 11 战：恋人（brain_ch5 ⇄ karachi_ch5）
  //   顶部乔瑟夫 HP 100（= 输赢）；线 A 脑内（人物 ×0.5，Q 换人；恋人 600 HP + 3 个假身，只有真身有光点；每 10 s 乔瑟夫 −3，被打中 −1）；
  //   线 B 街头（承太郎不能攻击，按 J = 伤害 ×2 打在乔瑟夫身上）：①「趴下当桥」按住 L 3 秒（趴在排水沟上，丹踩着走过去）、
  //   ②「挠背」←→ 交替 16 次 / 4 s、③「偷手镯」老板转身时走、看着时停，走到摊前按 E；每完成一项账单 +1，失败乔瑟夫 −10。
  //   2026-10-18 补：命令都在背景的位置上做（丹站 command、桥 = 背景的排水沟 bridge、手镯摊 bracelet / 老板 vendor），
  //   脑内背景 key pulse（乔瑟夫受伤时泛红一下）、神经节 nodes 上有光点闪。
  // 脑内场地。镜头在战斗里按 fight.spec.arena 取景（场地不到一屏就锁在场地中心），街头 / 账单结清的站位在 x 300–420，
  //   还用脑内的 [20, 300] 镜头会停在最左边，承太郎、丹、女孩全在画面外 → 去街上时先把 arena 换成整条街，回脑内再换回来。
  const BRAIN_ARENA = [20, 300];
  const streetArena = () => [0, G.STAGES.karachi_ch5.x1];
  function josephDamage(c, n) {
    const d = c.data;
    d.joHp = Math.max(0, d.joHp - n); c.gauge.value = d.joHp; d.pulseUntil = c.t + .5;
    if (G.world.stage.id === 'brain_ch5') G.S.state('pulse', 1);
    if (!d.joHp) c.fail('恋人伤到了乔瑟夫……');
  }
  function loversHUD(c) {
    G.MID.ui(G.S, g => G.MID.hud(g, [
      '账单 ' + c.data.bill + '/3　' + (c.data.phase === 'street' ? '承太郎 · 街头' : '花京院 / 波鲁纳雷夫 · 脑内'),
      c.data.phase === 'street' ? '按 J 会伤害乔瑟夫' : '光点是真身；Q 换人',
    ]));
  }
  const DAN_ORDERS = ['趴下，当我的桥。', '给我挠背，快一点。', '去偷那个手镯。敢动手，你的爷爷就完了。'];

  Object.assign(P, {
    G, J, T, F, X, lines, pick, sayBy, snd, amb, calmStands, follow, HW, MR, FT, EI, KS, BR,
    fitStage, footY, roll, place, party, wheelSpec, justiceSpec, BRAIN_ARENA, streetArena,
    josephDamage, loversHUD, DAN_ORDERS,
  });
})();
