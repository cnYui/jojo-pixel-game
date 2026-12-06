// 第10章　开罗 / 赌局与看门鸟（原著 211–226 话，游戏内第 36–48 天）
//   2026-10-20 照游玩脚本 ch10 整章重写（规划方出脚本与素材，实施方只写代码）。
//   初版（10 月初，15 KB）能跑的机关沿用改造：soul()（改成“头像缩成光吸进筹码”的新演出）、
//   catchCheat()（抓发牌小哥多抽一张牌）、poker() 的冷汗循环（选项顺序照脚本）、
//   holhorseSpec()（三个预言共用一个打不死的荷尔·荷斯）、prophecy()、birdFight()（反咬 + 冻平台）、
//   章末 G.res.loadPack('bg_ch11')。
//   这一版补上：咖啡馆 / 开罗的自由走动、找馆三条线索 + 推理小游戏、屋顶与 DIO 的回忆（灰一帧不点破时停）、
//   伊奇钻进下水道、尼罗河边孩子包扎，台词逐字照脚本，坐标全部取背景导出的 anchors（bgA 带默认值）。
//
//   流程：篇章卡 → 航线（卢克索 → 开罗郊外，第36天）→ 咖啡馆（三回合赌局：猫 · 出千 · 扑克）→ 空筹码
//   → 开罗（三条线索 → 推理圈城北）→ 屋顶 / 回忆 → 第 22 战三个托特预言 → 荷尔·荷斯退休
//   → 第 47 天伊奇溜出去 → 第 23 战荷鲁斯神（街道 → 下水道）→ 伊奇记住那栋馆 → 第 48 天馆外，TBC。
//
//   克制处理（脚本“克制处理”）：灵魂只画头像吸进筹码；子弹擦过帽子不见血；DIO 不露脸、时停只灰一帧；
//   佩特夏普只交代“再也没飞起来”+ 水面一根羽毛；伊奇的伤只画绷带、走路一瘸。
// ch10.js 按顺序拆成 3 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch10 || (window.JOJO_PARTS.ch10 = { links: [] });

  const G = window.G, W = G.world, L = G.LATE, T = G.TPL, M = G.MID, X = G.EXTRA;
  G.TRIAL_SRC = G.TRIAL_SRC || {};   // 星尘试炼的关卡工厂（本文件末尾登记）
  const F = () => G.flags;
  const crew = ['jotaro', 'joseph', 'avdol', 'polnareff', 'iggy'];
  const pick = (key, arr) => arr[(T.count(key) - 1) % arr.length];
  // 音效：新合成的音效还没进数据包时用现成的顶上（直接播不存在的名字会记 missingSfx）
  const hasSnd = n => !!(G.audio && G.audio.has && G.audio.has(n));
  const snd = (name, alt, o = {}) => { if (hasSnd(name)) G.audio.sfx(name, o); else if (alt) G.audio.sfx(alt, o); };
  const amb = (S, name, alt, vol) => { if (hasSnd(name)) S.ambient(name, vol); else if (alt) S.ambient(alt, vol * .6); };

  // ---------------------------------------------------------------- 背景锚点（没有就用背景规格里的默认值）
  const bgA = (bg, k, d) => { const b = G.D && G.D.bg && G.D.bg[bg]; const v = b && b.anchors ? b.anchors[k] : null; return v != null ? v : d; };
  const Cd = {
    table: [104, 118, 216, 132], cafe_table: [160, 132], seat_left: [82, 150], seat_right: [238, 150], dealer: [160, 127],
    cat: [36, 164], bar: [280, 146], window: [60, 70], chips: [160, 124], painting: [124, 74], door: [12, 160],
    meat: [[132, 168], [160, 168], [188, 168]], dealer_talk: [160, 152],
  };
  const CDd = {
    arrive: [40, 164], bakery: [150, 152], asker: [230, 160], hotel: [290, 150], hotel_roof: [300, 64], kids: [360, 164],
    mirror_stand: [410, 160], fruit_stand: [470, 160], oil_drum: [520, 162], road_sign: [580, 150], crossroad: [640, 162],
    alley: [700, 152], sewer_grate: [760, 170], corner: [860, 150], exit: [940, 162], rooftop: [860, 70], road_sign_top: [580, 123],
  };
  const SWd = {
    arrive: [40, 160], platforms: [[0, 150, 140], [170, 152, 300], [330, 150, 470], [500, 152, 640]],
    grates: [[120, 20], [400, 20]], exit_grate: [610, 40], ladder: [610, 148], water_y: 170,
    gaps: [[140, 170], [300, 330], [470, 500]],
  };
  const MHd = { dio_seat: [306, 143], stairs_up: [300, 160], pillar_shaft: [27, 142], beam_x: [250, 166] };
  const PKd = {
    j_cards: [[128, 126], [144, 126], [160, 126], [176, 126], [192, 126]],
    d_cards: [[128, 56], [144, 56], [160, 56], [176, 56], [192, 56]],
    pot: [160, 96], face: [287, 39], face_foot: [287, 55], sweat: [262, 26],
    sweat_list: [[262, 26], [260, 34], [262, 42]],
  };
  const CMd = { north: [176, 34], south: [176, 148], old_town: [190, 96], west_bank: [52, 96], cards: [[282, 36], [282, 88], [282, 140]] };
  // 章末借第 11 章的馆外远景（mansion_exterior）：铁门与来路的锚点
  const MEd = { arrive: [60, 164], gate: [160, 160], door: [160, 138], steps: [200, 162], tree: [262, 160], crow: [240, 60] };
  const CA = k => bgA('cafe_interior', k, Cd[k]);
  const CD = k => bgA('cairo_day', k, CDd[k]);
  const SW = k => bgA('cairo_sewer', k, SWd[k]);
  const MH = k => bgA('mansion_hall', k, MHd[k]);
  const ME = k => bgA('mansion_exterior', k, MEd[k]);
  const PK = k => bgA('poker_table', k, PKd[k]);
  const CM = k => bgA('cairo_map', k, CMd[k]);
  // 世界地图上本章要用的“开罗郊外”（CITIES 里只有大城市，这里补一个坐标给航线用，同第 8 章的“埃及东部沙漠”）
  if (!T.CITIES['开罗郊外']) T.CITIES['开罗郊外'] = [46, 66];
  // 站人的锚点 y 夹进可走带（物件锚点给的是物件底，人要站在它前面）
  const footY = (id, y) => { const st = G.STAGES[id]; return G.clamp(y, st.yMin + 2, st.yMax - 2); };

  function place(S, cid, x, y, facing = 1) {
    const a = S.actor(cid); if (!a) return null;
    a.visible = true; a.follow = null; a.x = x; a.y = footY(W.stage.id, y); a.facing = facing; a.alpha = 1; a.scale = 1; S.unpose(a);
    return a;
  }
  function sit(S, cid, x, y, facing = 1) {
    const a = place(S, cid, x, y, facing);
    if (a) S.pose(a, 'sit', { freeze: 0 });
    return a;
  }
  // 角色原地播一段动作（不挡剧情）
  function act(a, anim, ms) {
    if (!a) return;
    a.hold = true; a.frozen = null; a.play(anim, { restart: true });
    G.defer((ms || 600) / 1000, () => { if (a && !a.remove) { a.hold = false; a.play(a.idleAnim || 'idle'); } }, 'world');
  }
  // 道具图集直接画（图集还没载入时安静跳过，不报错）
  const propAt = (g, id, frame, x, y, o = {}) => {
    const A = G.propAtlas(id);
    if (A && A.ready && A.ready()) A.draw(g, 'idle', frame, x, y, o);
  };
  // 第 8 章样式的漫画格：帧 6/7、8/9、10/11，第三格 12 = 大问号
  const comicCell = (g, frame, x, y) => propAt(g, 'comic_panel', frame, x + 34, y + 56, { scale: 1 });

  // ---------------------------------------------------------------- 纪念品（story\extras.js）
  X.souvenir({ id: 'ch10_empty_chip', chapter: 'ch10', name: '达比的空筹码', desc: '曾经装过一个灵魂的筹码。现在，它只是一枚普通的筹码了。', hint: '咖啡馆的牌桌（赌局之后，要会念写的人）' });
  X.souvenir({ id: 'ch10_circled_map', chapter: 'ch10', name: '画了圈的开罗地图', desc: '乔瑟夫用红笔圈出城北的那张地图。', hint: '开罗，三条线索都找到以后的推理' });
  X.souvenir({ id: 'ch10_bandage', chapter: 'ch10', name: '伊奇的绷带', desc: '尼罗河边一个孩子给伊奇包的。伊奇一直没让人拆。', hint: '剧情获得' });

  // ================================================================ 灵魂吸进筹码（新演出）
  // 克制：不画灵魂离体的过程，只画头像被拉成一道光、收进一枚筹码；筹码上浮出一张小小的脸。
  async function soul(S, cid, frame = 0) {
    snd('soul_drain', 'drain', { vol: .7 });
    const h = T.show(S, { bg: '#0b0a12', draw(g, t) {
      const k = G.clamp(t / 1.0, 0, 1);
      if (t < 1.0) {
        // 头像 ×4 在中间 → 1.0 s 内缩成一道光（alpha 降、往筹码的位置收）
        T.part(g, { kind: 'head', cid, scale: 4 + k * 1.6, x: 160, y: G.lerp(92, 116, k), alpha: 1 - k * .9, jitter: 1.4 });
        g.fillStyle = 'rgba(255,238,170,' + (.8 * k).toFixed(3) + ')';
        g.fillRect(160 - Math.round(30 * (1 - k)), G.lerp(96, 112, k), Math.max(1, Math.round(60 * (1 - k))), 3);
      } else {
        // 筹码在画面中间（scale 4）浮起来，脸上带着一点点表情
        const up = G.clamp((t - 1.0) / .5, 0, 1);
        propAt(g, 'soul_chip', frame, 160, G.lerp(134, 116, up), { scale: 4 });
      }
    } });
    try { await S.wait(1.6); } finally { h.close(); }
  }
  G.LATE.soul = soul;

  // ================================================================ 抓出千（沿用初版：1.05–1.26 s 多抽一张牌，那一瞬按 J）
  async function catchCheat(S, sweat, round) {
    const q = { type: 'dealer', caught: false, tooEarly: false, sweat, round,
      touch: { buttons: ['j'], captions: { j: '抓出千' } } };
    await L.game(S, q, s => {
      s.extra = s.t >= 1.05 && s.t <= 1.26;
      if (L.hit('attack')) { if (s.extra && !s.tooEarly) { s.caught = true; S.sfx('card_flip'); } else s.tooEarly = true; }
      if (s.t >= 2) { s.done = true; s.win = s.caught; }
    }, (g, s) => {
      g.fillStyle = '#154538'; g.fillRect(0, 0, 320, 180);
      T.sprite(g, 'darby', 'sit', 0, 259, 170, { scale: 2 });
      for (let n = 0; n < 4; n++) { g.fillStyle = '#eadbb6'; g.fillRect(48 + n * 27, 100, 20, 29); }
      g.fillStyle = '#dba57e'; g.fillRect(112 + Math.sin(s.t * 5) * 15, 81, 34, 13);
      if (s.extra) { g.fillStyle = '#ffdc63'; g.fillRect(146, 92, 20, 28); }
    }, (g, s) => {
      L.label(g, '盯住发牌的手', '多抽一张牌的瞬间按 J；提前动手会打草惊蛇');
      const drops = Math.min(3, Math.floor(s.sweat / 25)); L.text(g, '汗滴 ' + '●'.repeat(drops), 450, 278, '#8ccaff');
      if (s.caught) L.text(g, '抓到了！', 320, 315, '#ffe174', 'center');
    }); return q.caught;
  }

  // ================================================================ 牌桌插画（poker_table + 锚点）
  function drawPoker(g, st) {
    const jc = PK('j_cards'), dc = PK('d_cards'), pot = PK('pot'), face = PK('face');
    // 承太郎的 5 张一直扣着，开牌时才翻（帧 0 = 背面，1 = 正面）
    jc.forEach(p => propAt(g, 'card', st.reveal ? 1 : 0, p[0], p[1], { scale: 1 }));
    // 达比的 5 张
    dc.forEach(p => propAt(g, 'card', st.reveal ? 1 : 0, p[0], p[1], { scale: 1 }));
    // 底池：每押一次多叠一枚（每三枚里有一枚是装灵魂的筹码）
    for (let n = 0; n < st.pot; n++) {
      const x = pot[0] - 9 + (n % 3) * 9, y = pot[1] - Math.floor(n / 3) * 4;
      propAt(g, n % 3 === 2 ? 'soul_chip' : 'chip', n % 2, x, y, { scale: 1 });
    }
    // 右上达比的头像（冷汗 ≥ 70 换 sweat 表情）+ 汗滴 0–3 颗
    T.part(g, { kind: 'head', cid: 'darby', expr: st.sweat >= 70 ? 'sweat' : null, x: face[0], y: face[1] });
    const drops = Math.min(3, Math.floor(st.sweat / 25)), list = PK('sweat_list');
    for (let n = 0; n < drops; n++) { g.fillStyle = '#8ccaff'; g.fillRect(list[n][0], list[n][1], 2, 3); }
    // 开牌后：筹码裂开，两道光飞回左右两边（波鲁纳雷夫 / 乔瑟夫）
    if (st.reveal) {
      const k = st.glow || 0;
      g.fillStyle = 'rgba(255,240,180,' + (.65 * (1 - k)).toFixed(3) + ')';
      for (const side of [-1, 1]) {
        const x0 = pot[0], y0 = pot[1];
        g.fillRect(side < 0 ? x0 - k * 110 : x0, y0 - k * 34, k * 110, 2);
      }
    }
  }

  // ================================================================ 回合 3：扑克（冷汗 0–100，连看两手判负重来这一手）
  async function poker(S) {
    const st = { sweat: 0, looks: 0, bluff: false, pot: 0, hand: 0, reveal: false, glow: 0 };
    const ins = await T.showScene(S, { bg: 'poker_table', draw(g) { drawPoker(g, st); } });
    S.insertUI(g => L.hud(g, ['赌局 · 扑克　第 ' + (st.hand + 1) + ' 手', '冷汗 ' + st.sweat]));
    try {
      for (;;) {
        // 选项顺序照脚本：第一个“不看牌，直接加注”是推进剧情的那个
        const opts = ['不看牌，直接加注', '押同伴的灵魂', '押母亲的灵魂'];
        if (!st.bluff) opts.push('「我已经换过牌了。你要看吗？」');
        opts.push('看牌');
        const i = await S.choice(opts, '承太郎的下注');
        const what = opts[i];
        if (what === '看牌') { st.looks++; st.sweat = Math.max(0, st.sweat - 10); }
        else {
          st.looks = 0;
          st.sweat += what === '不看牌，直接加注' ? 20 : what === '押同伴的灵魂' ? 25 : what === '押母亲的灵魂' ? 40 : 50;
          if (what.charAt(0) === '「') st.bluff = true;
          st.pot = Math.min(12, st.pot + 1);
        }
        G.dbg.ev('poker', { sweat: st.sweat, looks: st.looks, bluffUsed: st.bluff, hand: st.hand });
        if (st.looks >= 2) {
          // 连看两手：这一手判负，冷汗清零重来（必败段不伪装成玩家失败）
          await S.say('darby', '看牌了？……那我就加注到底！');
          st.pot = 12;
          await S.say('jotaro', '……');
          await S.narrate('看牌反而暴露了想法。重来这一手。');
          st.sweat = 0; st.looks = 0; st.pot = 0;
          continue;
        }
        if (st.sweat >= 100) break;
        // 每一手选完（冷汗还不到 100）抓一次出千：抓到 +15
        if (await catchCheat(S, st.sweat, st.hand)) st.sweat += 15;
        await S.say('darby', st.sweat >= 70 ? '这……这不可能。他到底换了什么牌？！'
          : st.sweat >= 40 ? '……你在虚张声势。我看得出来。' : '你连牌都不看……到底有什么把握？');
        st.hand++;
        G.dbg.ev('poker', { sweat: st.sweat, looks: st.looks, bluffUsed: st.bluff, hand: st.hand });
      }
    } finally { ins.close(); S.insertUI(null); }
    F().darbySweat = Math.min(100, st.sweat);
    return st;
  }

  // 开牌：5 张散牌翻开、筹码裂开、两道光飞回
  async function pokerReveal(S) {
    const st = { sweat: 100, pot: 0, reveal: true, glow: 0 };
    const ins = await T.showScene(S, { bg: 'poker_table', draw(g) { drawPoker(g, st); } });
    try {
      S.sfx('card_flip', .8);
      await S.wait(.6);
      await S.animate(.7, k => { st.glow = k; });
      S.sfx('sparkle', .6);
      await S.wait(.5);
    } finally { ins.close(); }
  }

  // ================================================================ 第 22 战：三个托特预言
  // 三个预言在同一张地图上连着打：荷尔·荷斯打不死、每场用 c.end() 收尾，敌人不会被移走。
  // 每场新建一份敌人写法会留下上一场的荷尔·荷斯（第 3 个预言时场上三个人一起开枪），
  // 所以同一章里三场共用一份写法 → fight.spawn 按 e._obj 复用同一个角色。
  const holhorseSpec = () => ({ cid: 'holhorse', kit: 'e_holhorse_late', boss: true, hp: 99999, x: 620, y: 160 });

  // 预言 3 的荷尔·荷斯：追着伊奇走 40 px/s，但停在伊奇右边 65 px。
  //   kit 的 brain 是“保持 65 px”，按当前所在的那一侧停——玩家从左边跑过去以后他会停在玩家左边（离路口 638 很远）；
  //   脚本要的是“把荷尔·荷斯引到发光的路口”，所以固定停在他右边：玩家站 578 时他正好停在 643（路口 638 ± 35 内）。
  function holhorseChase() {
    return function (e, dt, c) {
      if (!dt) return true;
      const p = c.player;
      e.facing = p.x >= e.x ? 1 : -1;
      const wantX = G.clamp(p.x + 65, c.spec.arena[0] + 20, c.spec.arena[1] - 20);
      e.x += G.clamp(wantX - e.x, -40 * dt, 40 * dt);
      e.y += G.clamp(p.y - e.y, -40 * dt, 40 * dt);
      e.mem.fire = (e.mem.fire || 0) + dt;
      const every = c.assist ? 2.2 : 1.5;   // 放水：子弹 2.2 s 一发
      if (e.mem.fire >= every) { e.mem.fire %= every; G.combat.shoot(e, G.MOVES.HH_LATE_BULLET.shot); G.S.sfx('gunshot'); }
      return true;
    };
  }

  async function comicPanel(S, index) {
    const frames = [[6, 7], [8, 9], [10, 11]][index];
    const h = T.show(S, { bg: 'black', letterbox: 16, draw(g) {
      comicCell(g, frames[0], 40, 60);
      comicCell(g, frames[1], 150, 60);
      comicCell(g, 12, 260, 60);   // 第三格：大问号
    } });
    try { await S.wait(1.5); } finally { h.close(); S.letterbox(false); }
  }

  async function prophecy(S, index, hh = holhorseSpec()) {
    const xMirror = CD('mirror_stand')[0], xDrum = CD('oil_drum')[0], target = CD('crossroad')[0];
    S.mark('ch10_prophecy_' + (index + 1));
    await comicPanel(S, index);
    await S.say('boingo', ['十五秒后，镜子前面……子弹会打中头！', '十五秒后，油桶旁边，有人滑倒、被子弹打中！',
      '十五秒后，路口正中间，有人被子弹打中！'][index]);
    await S.fight({ id: 'b22_prophecy' + (index + 1), lead: 'iggy', swap: true, arena: [300, 700], vs: index === 0 ? 'emperor_thoth' : null,
      allies: ['polnareff'], bench: 'hide', finish: 'none', music: 'battle_egypt', par: 30, waves: [[hh]],
      steps: { label: '让预言落到荷尔·荷斯身上', n: 3, total: 3, done: index },
      timer: { label: '预言', until: 15 },
      testHint: c => ({ phase: index + 1, targetX: index === 0 ? xMirror : index === 1 ? c.data.drumX : target,
        rotated: c.data.rotated, drumX: c.data.drumX, oil: c.data.oil, hhX: c.boss ? c.boss.x : null, left: Math.max(0, (c.data.limit || 15) - c.t) }),
      onWave(s, n, es, attempt, c) {
        W.stage.props = W.stage.props.filter(p => !String(p.id || '').startsWith('late_'));
        // 街景里的镜子 / 油桶（id street_*）在这一战由 late_* 顶替：留着会和可转、可推的那两个重叠，
        //   转镜子、推油桶时就只动一份，另一份停在原地
        W.stage.actors = W.stage.actors.filter(a => !a.lateProp && !/^street_/.test(String(a.id || '')));
        c.player.x = 360; c.player.y = 160; c.data.rotated = false; c.data.drumX = xDrum; c.data.oil = false;
        // 倒计时：脚本 15 s；放水（assist）每个预言 20 s
        c.data.limit = c.assist ? 20 : 15;
        if (G.hud && G.hud.timer) G.hud.timer.until = c.data.limit;
        if (index === 2 && c.boss) c.boss.brain = holhorseChase();
        const mirror = T.prop(s, 'mirror_stand', xMirror, footY('cairo_day_ch10', CD('mirror_stand')[1]), { id: 'late_mirror' });
        const drum = T.prop(s, 'oil_drum', xDrum, footY('cairo_day_ch10', CD('oil_drum')[1]), { id: 'late_drum' });
        c.data.mirror = mirror; c.data.drum = drum;
        if (mirror) mirror.lateProp = true;
        if (drum) drum.lateProp = true;
        s.insertUI(g => L.hud(g, ['托特神 · 第' + (index + 1) + '个预言　' + Math.ceil(Math.max(0, (c.data.limit || 15) - c.t)) + ' 秒',
          ['靠近镜子按 E 转向，反射他的子弹', '靠近油桶按 E，把它推到路中央',
            '把荷尔·荷斯引到发光的路口（伊奇在前面跑，他会追）'][index]]));
        // 路口发黄光（半透明 30×25 黄框）
        L.pixel(P => G.px.rect(P, target - 15 - G.cam.x, 148, 30, 25, '#eecf68', .33));
        if (index === 1) L.pixel(P => { if (c.data.oil) G.px.rect(P, c.data.drumX - 8 - G.cam.x, 168, 46, 4, '#2c2620', .9); });
      },
      tick(c, dt) {
        if (L.hit('ok')) {
          if (index === 0 && Math.abs(c.player.x - xMirror) < 30) { c.data.rotated = true; if (c.data.mirror) c.data.mirror.facing = -1; S.sfx('clang'); }
          if (index === 1 && Math.abs(c.player.x - c.data.drumX) < 35) {
            c.data.drumX += 30; if (c.data.drum) c.data.drum.x = c.data.drumX;
            c.data.oil = c.data.drumX >= target - 40; S.sfx('thud');
          }
        }
        // 预言 3 的追击在 onWave 里换了 brain（holhorseChase）：固定在伊奇右边 65 px，见那个函数的说明
        if (c.t >= (c.data.limit || 15)) {
          const win = index === 0 ? c.data.rotated : index === 1 ? c.data.oil : Math.abs(c.boss.x - target) <= 35;
          if (win) { c.boss.play('hurt'); S.sfx('gunshot'); S.impact('invert', 2 / 60); c.step(index + 1); c.end(); }
          else {
            // 子弹擦过操作角色的头：白闪 + 帽子 / 头发弹起来（不见血）
            L.damage(c, 40); S.flash(.16, .7);
            const hat = c.spawn({ cid: 'prop:hat', x: c.player.x, y: c.player.y - 26, team: 'object', untouchable: true, id: 'c10_hat' });
            if (hat) { hat.vy = -70; hat.vx = 26; hat.fly = true; }
            c.fail('预言落到了自己身上……只重来当前预言。');
          }
        }
      }, after(s) { s.insertUI(null); },
      onRetry(s) { s.hint('这个预言重新开始；前面的兑现结果保留。', 4); },
    });
    F()['ch10Prophecy' + (index + 1)] = true;   // 章末自检：三个预言各兑现一次
  }

  // ================================================================ 第 23 战：荷鲁斯神（街道 → 下水道）
  // 荷鲁斯神两段共用一份战斗配置：剧情（birdFight）和试炼（下面的 run）都从这里取，不复制。
  //   trial 时 lead / swap / allies / bench / vs 由试炼的 wrap 覆盖；伊奇的反咬格挡只在伊奇当队长时给，
  //   其他角色当队长也能靠 L.clash 反咬（那是战斗里写死的，不依赖伊奇）。
  function petshopSpec(S, first, hp, o, seg) {
    const lead = G.world && G.world.player ? G.world.player.cid : null;
    return { id: first ? 'b23a_petshop' : 'b23b_petshop', lead: o.trial ? undefined : 'iggy',
      swap: false, vs: first ? 'horus' : null,
      arena: first ? [300, 700] : [20, 610], bench: 'hide', finish: 'none', music: 'battle_egypt', par: 90,
      kitOverride: !o.trial || lead === 'iggy' ? { iggy: { parryWin: 8 / 60 } } : {},
      waves: [[{ cid: 'petshop', kit: 'e_petshop', hp, boss: true, x: first ? 590 : 430, y: 160 }]],
      testHint: c => ({ phase: first ? 1 : 2, bossHp: c.data.bossHp, perch: c.boss && c.boss.mem && c.boss.mem.perch,
        // frozen 给的是冻掉平台的左端 x（测试器按 x 判断“这块站不得”），不是下标
        frozen: c.data.frozen ? c.data.frozen.slice() : [], warningX: c.data.warningX,
        walls: c.data.walls ? c.data.walls.length : 0 }),
      onWave(s, n, es, attempt, c) {
        W.stage.props = W.stage.props.filter(p => !String(p.id || '').startsWith('late_'));
        W.stage.obstacles = W.stage.obstacles.filter(o => !o.lateIce);
        s.mark(first ? 'ch10_bird_street' : 'ch10_bird_sewer');
        c.data.bites = 0; c.data.walls = []; c.data.frozen = []; c.data.freezeT = 0; c.data.warningX = null;
        // 重试当前段时平台要复原：背景按 state('frost') 换贴图，不写回 0 会带着上一把冻裂的水面重开
        if (!first) s.state('frost', 0);
        s.insertUI(g => L.hud(g, [first ? '荷鲁斯神 · 街道' : '荷鲁斯神 · 下水道', '俯冲咬来的瞬间按 L，再连按 J 反咬；高处打不到',
          first ? null : '白霜出现一秒后平台冻结；水面会冻住脚步']));
        c.on('birdBite', ({ e }) => L.task(c, async () => {
          e.mem.locked = true;
          const win = await L.clash(s, { label: '咬住不放！（连按 J）', time: 4, a: 'fool', b: 'horus' });
          if (win) { e.hp = Math.max(1, e.hp - 300); c.data.bites++; s.sfx('punch_heavy'); G.dbg.ev('petshop_bite', { hp: e.hp }); }
          else L.damage(c, 18);
          e.mem.locked = false; e.cool = .8; e.mem.perch = false;
          c.data.bossHp = e.hp;
          if (e.hp <= 1 || first && e.hp <= 750) { seg.remaining = e.hp <= 1 ? 0 : e.hp; c.end(); }
        }));
        c.on('iceWall', () => {
          if (c.data.walls.filter(a => !a.dead && !a.remove).length >= 2) return;
          const x = G.clamp(c.player.x + 45, c.spec.arena[0] + 25, c.spec.arena[1] - 25);
          const wall = c.spawn({ cid: 'prop:ice_wall', id: 'ice_' + c.t, team: 'object', x, y: 160, hp: 2, bodyW: 12,
            dmgMul: (t, a, m) => m.dmg ? 1 / m.dmg : 0, onHitBy(t, a, m, info) { return ['J1', 'J2', 'J3', 'rush'].includes(info.slot) ? null : 'evade'; } });
          wall.breakable = { anim: 'broken', onBreak() { s.sfx('ice'); const i = W.stage.obstacles.indexOf(wall.mem.ob); if (i >= 0) W.stage.obstacles.splice(i, 1); } };
          wall.mem.ob = { x0: x - 10, x1: x + 10, y0: 147, y1: 174, lateIce: true }; W.stage.obstacles.push(wall.mem.ob); c.data.walls.push(wall);
        });
        if (!first) {
          // 白霜条对齐平台：平台从 @platforms 读（x0、y、x1）；c.data.frozen 存冻掉平台的 x0，
          //   数量写进背景 state('frost')（0–3，背景按这个值换冻裂的水面 / 平台贴图）
          const plats = SW('platforms');
          const platAt = x => plats.find(p => p[0] === x);
          L.pixel(P => {
            for (const x of c.data.frozen) {
              const pl = platAt(x); if (!pl) continue;
              G.px.rect(P, pl[0] - G.cam.x, pl[1] - 3, pl[2] - pl[0], 3, '#c9f1ff');
            }
            if (c.data.warningX != null) G.px.rect(P, c.data.warningX - G.cam.x, 151, 45, 3, Math.floor(G.clk.ui * 12) % 2 ? '#8bcbdf' : '#edf9ff');
          });
        }
      },
      tick(c, dt) {
        if (!c.boss) return;
        // 每帧把 Boss 血量写进 c.data.bossHp：HUD 和自动测试都读这一份（段 2 也要有）
        c.data.bossHp = c.boss.hp;
        // 段 1 的血线：反咬之外，普通攻击 / 大招也掉血；磨到 750 就进过场
        if (first) {
          if (!c.data.segDone && c.boss.hp <= 750) { c.data.segDone = true; seg.remaining = Math.max(1, c.boss.hp); c.end(); }
          return;
        }
        c.data.freezeT += dt;
        // 平台定时冻掉一块：1 s 前白霜闪烁预警；放水时 14 s 一块（脚本 10-12「放水」），最多 3 块
        const every = c.assist ? 14 : 10;
        if (c.data.freezeT >= every - 1 && c.data.warningX == null) {
          const pl = SW('platforms').find(p => c.data.frozen.indexOf(p[0]) < 0);
          if (pl) c.data.warningX = pl[0] + 10;
        }
        if (c.data.freezeT >= every) {
          c.data.freezeT %= every;
          if (c.data.warningX != null) {
            const pl = SW('platforms').find(p => p[0] + 10 === c.data.warningX);
            if (pl && c.data.frozen.length < 3) { c.data.frozen.push(pl[0]); S.state('frost', c.data.frozen.length); }
          }
          c.data.warningX = null; S.sfx('ice');
        }
        const plats = SW('platforms');
        const onFrozen = c.data.frozen.some(x => { const pl = plats.find(p => p[0] === x); return pl && c.player.x >= pl[0] && c.player.x <= pl[2]; });
        const water = c.player.y >= SW('water_y') || onFrozen;
        // 水面 / 冻平台上站久了脚被冻住：每 2.2 s 最多一次
        if (water && c.t >= (c.data.rootNext || 0)) { c.player.rootT = 1; c.data.rootNext = c.t + 2.2; }
      }, after(s) { s.insertUI(null); },
    };
  }

  Object.assign(P, {
    G, W, L, T, M, X, F, crew, pick, snd, amb, CA, CD, SW, MH, ME, CM, footY, place, sit, act, soul,
    catchCheat, poker, pokerReveal, holhorseSpec, prophecy, petshopSpec,
  });
})();
