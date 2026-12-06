// 第3章　新加坡 / 新加坡的恶意（规划 §6.2；原著 133–139 话，第 5–6 天）
//   2026-10-11 按序章 / 第1章体验版、第2章重做版的精度重做（用户：“第二章做完之后再做第三章”）：剧情、自由走动、过场全部重写，
//   两场战斗的招式沿用 engine\moves_ch02_05.js（e_devo / e_doll / e_yellow），机关、提示、演出和手感重做。
//
//   流程：新加坡骑楼街（自由：到达，警察、樱桃摊、鱼尾狮海报 → 酒店门口）→ 入住（波鲁纳雷夫要单人间）→ 夜里的单人间
//   （只有波鲁纳雷夫，自由：查房间）→ 冰箱门自己开了，诅咒的迪波 → 第 5 战 黑檀木恶魔（迪波本人 → 玩偶，镜子碎片找玩偶）
//   → 大家冲进来，房间一片狼藉 → 第 6 天早上（自由：“花京院”很怪，收集破绽 ≥ 2）→ 缆车站分头 → 缆车外景 → 车厢里指认他
//   → 拉巴索 / 黄色节制 → 第 6 战（车厢：黏液吸收伤害，把他打到窗边撞出去 → 外景：两人掉进海里 → 水下限时）
//   → 海面：拉巴索求饶，供出荷尔·荷斯和 J·凯尔（两只右手）→ 选“饶 / 不饶”都挨一拳 → 去印度的火车：
//   波鲁纳雷夫听到“两只右手”、真花京院回来了，rerorero → TBC（第4章的地图从新加坡坐火车到加尔各答，第 9 天）
//
//   台词都是新写的（规划 §1.4 第 1 条：不冒充原句）。“rerorero”、“这是我的自由”沿用旧版本章的写法。
//   克制处理（规划 §6.2）：迪波的死只交代“再也没醒来”；黄色节制吃东西（原著吃狗）不画，改成“黏液吞掉了路边的垃圾桶”；
//   真花京院“一大早出门买樱桃，被人从背后打晕，关在酒店的储物间里”，火车上本人一句带过。
//   安妮（规划 §6.1：跟到第5章送上飞机）：火车上乔瑟夫说 SPW 联系上她爸爸了，人在外地回不来，到了印度送她上回家的飞机。
//   背景：tools\bg_new\singapore_street.py / singapore_hotel.py / cable_car.py / cable_view.py（2026-10-11 重画），
//   坐标都从背景导出的 anchors 取（bgA），背景挪了位置剧情跟着走。
//   注意：进图时 Stage 会把定义里的 props / hotspots 各复制一份（world.js Stage 构造），进图以后再改 G.STAGES 的定义不影响现场——
//   所以地图的定义都在 setStage 之前写好，显示与否、说什么都读 G.flags；要跟着人走的调查点改现场那一份（G.world.stage.hotspots）。
// ch03.js 按顺序拆成 3 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch03 || (window.JOJO_PARTS.ch03 = { links: [] });
  // 后面几份里的名字，最后一份装完时接上。
  let clue;
  P.links.push(() => ({
    clue,
  } = P));

  const G = window.G, T = G.TPL, J = G.J25, F = () => G.flags;
  const crew = ['jotaro', 'joseph', 'avdol', 'kakyoin', 'polnareff'];
  const lines = async (S, rows) => { for (const [who, text, expr] of rows) await S.say(who, text, expr ? { expr } : {}); };
  const hot = (id, x, y, label, tags, use, look, o = {}) => Object.assign({ id, x, y, label, tags, r: 22, ry: 120, use, look }, o);
  const sayBy = (S, p, map) => S.say(p.cid, T.by(p, map));
  const pick = (key, arr) => arr[(T.count(key) - 1) % arr.length];
  const follow = () => { if (G.party && G.party.rebuildFollow) G.party.rebuildFollow(); };
  // 第3章专用音效（tools\game_sfx.py 2026-10-11 新合成：razor / doll_voice / doll_scurry / fridge / slime / slime_absorb /
  //   fan_loop / city_loop / cable_loop / train_loop）：还没进数据包时用现成的顶上（直接播不存在的名字会记 missingSfx）
  const hasSnd = n => !!(G.audio && G.audio.has && G.audio.has(n));
  const snd = (name, alt, o = {}, ao = o) => { if (hasSnd(name)) G.audio.sfx(name, o); else if (alt) G.audio.sfx(alt, ao); };
  const amb = (S, name, alt, vol) => { if (hasSnd(name)) S.ambient(name, vol); else if (alt) S.ambient(alt, vol * .6); };
  // 过场开始前把亮着的替身都收回去（第2章同样的问题：自由走动时亮出来的替身，剧情一跑起来不会自己收）
  const calmStands = () => { for (const a of (G.party && G.party.members) || []) if (a.stand && a.stand.visible && a.stand.mode !== 'recall') a.stand.recall({ sfx: false }); };
  const place = (S, cid, x, y, facing = 1) => { const a = S.actor(cid); if (a) { a.visible = true; a.follow = null; a.x = x; a.y = y; a.facing = facing; a.alpha = 1; S.unpose(a); } return a; };
  const addLive = (...ps) => { const st = G.world.stage; const ids = new Set(ps.map(p => p.id)); st.props = st.props.filter(p => !ids.has(p.id)).concat(ps); };
  const dropLive = (...ids) => { const st = G.world.stage; st.props = st.props.filter(p => !ids.includes(p.id)); };
  // 图集里有没有这个动作（皮肤动作 armor_idle / fake_idle 由 tools\art 新烘焙；没有就退回旧画法）
  const hasAnim = (cid, name) => { if (!(G.D && G.D.chars && G.D.chars[cid])) return false; const A = G.atlas && G.atlas(cid); return !!(A && !A.missing && A._try && A._try(name)); };
  // 道具图（G.D.props）画在 (sx, sy) 脚底居中；没有图返回 false，调用方自己画兜底
  function drawProp(g, id, sx, sy, frame = 0, alpha = 1) {
    const pm = G.D && G.D.props && G.D.props[id], im = pm && G.image ? G.image(pm.image) : null;
    if (!im || !(G.ready && G.ready(im))) return false;
    const w = pm.size ? pm.size[0] : im.width, h = pm.size ? pm.size[1] : im.height, n = pm.frames || 1, f = Math.max(0, Math.min(n - 1, frame | 0));
    const ga = g.globalAlpha; g.globalAlpha = ga * alpha;
    g.drawImage(im, f * w, 0, w, h, Math.round(sx - w / 2), Math.round(sy - h), w, h);
    g.globalAlpha = ga;
    return true;
  }

  // ---------------------------------------------------------------- 背景锚点（没有就用默认值）
  const bgA = (bg, k, d) => { const b = G.D && G.D.bg && G.D.bg[bg]; const v = b && b.anchors ? b.anchors[k] : null; return v != null ? v : d; };
  const SSd = { arrive: [70, 164], police: [150, 164], merlion_poster: [280, 150], trash: [336, 152], cherry_stall: [420, 160], vendor: [440, 152],
    hotel_door: [612, 152], doorman: [660, 156], trishaw: [490, 150], tourist: [780, 164], cable_station: [890, 152] };
  const HDd = { door: [22, 156], bed: [100, 152], hide_bed: [100, 170], mirror: [176, 152], hide_cabinet: [175, 168], luggage: [222, 160],
    fridge: [263, 152], hide_fridge: [263, 170], window: [294, 152] };
  const CCd = { win_l: [60, 152], win_r: [260, 152], door: [160, 152], seat_l: [100, 150], seat_r: [220, 150], anne_corner: [268, 160] };
  const CVd = { car: [170, 70], car_win: [191, 63], splash: [191, 150] };
  const SS = k => bgA('singapore_street', k, SSd[k]);
  const HD = k => bgA('singapore_hotel', k, HDd[k]);
  const CC = k => bgA('cable_car', k, CCd[k]);
  const CV = k => bgA('cable_view', k, CVd[k]);

  // ---------------------------------------------------------------- 说话的人
  const sayAnne = (S, text, o = {}) => S.say('anne', text, Object.assign({ name: '安妮', actor: S.actor('anne') }, o));
  const sayDevo = (S, text, o = {}) => S.say('devo', text, Object.assign({ name: '被诅咒的迪波', actor: S.actor('devo_cut') || S.actor('devo_body') }, o));
  // 假花京院：头像、名字都是花京院（玩家还不知道），说话粗声粗气
  const sayFake = (S, text, o = {}) => S.say('kakyoin', text, Object.assign({ name: '花京院', actor: S.actor('fakeK') || S.actor('kakyoin') }, o));
  const sayRS = (S, text, o = {}) => S.say('rubbersoul', text, Object.assign({ name: '拉巴索', actor: S.actor('rs_cut') }, o));

  // ---------------------------------------------------------------- 安妮（不是队员：换图不会被带过去，每张图自己放）
  function anneAt(S, x, y, o = {}) {
    let a = S.actor('anne');
    if (!a) a = S.spawn('anne', x, y, { id: 'anne', team: 'npc', label: '安妮', name: '安妮' });
    a.visible = true; a.alpha = 1; a.follow = null; a.x = x; a.y = y; a.facing = o.facing || 1;
    S.unpose(a);
    return a;
  }
  // 跟队：排在最后（跟随槽 6），不能当队长；搭话按队长、按时段不同；第二天早上第一次搭话说出“踢猫”（破绽之一）
  function anneFollow(S) {
    if (!F().anneJoined || F().anneLeft) return null;
    const a = anneAt(S, S.player.x - 34, S.player.y, { facing: S.player.facing });
    S.follow(a, S.player); a.followSlot = 6; a.leadable = false;
    a.talk = async (S2, me, p) => {
      const L = p && p.cid;
      if (F().c3Morning && !(F().c3Clues || {}).cat) {
        await S2.say('anne', '……喂。那个红头发的哥哥，刚才在后巷踢了一只猫！', { name: '安妮', actor: a });
        await S2.say('anne', '他以前不是这样的。他昨天还把樱桃分给我吃呢。', { name: '安妮', actor: a });
        clue(S2, 'cat');
        return;
      }
      const t = F().c3Morning
        ? (L === 'jotaro' ? pick('c3anJoM', ['……你也觉得他怪怪的吧？', '缆车！我要坐靠窗的位子！'])
          : L === 'polnareff' ? pick('c3anPolM', ['你的头发今天也立得好高。', '……你昨晚一个人在房间里大喊大叫，吵死了。'])
            : L === 'joseph' ? pick('c3anJosM', ['老爷爷，SPW 找到我爸爸了吗？', '我不要一个人回家。……我是说，现在还不要。'])
              : pick('c3anAvM', ['今天的花京院哥哥，眼睛好吓人。', '算命的，你今天抽到什么牌了？']))
        : (L === 'jotaro' ? pick('c3anJo', ['……新加坡好热。你的衣服不热吗？', '我爸爸……应该就在这座城市的某个地方。'])
          : L === 'polnareff' ? pick('c3anPol', ['别看那些阿姨了，色狼。', '你要单人间？……你是怕晚上被人听见说梦话吧。'])
            : L === 'joseph' ? pick('c3anJos', ['老爷爷，你说 SPW 能帮我找到爸爸？说话算话哦。', '那个警察一直在看我……'])
              : L === 'avdol' ? pick('c3anAv', ['那个狮子头鱼身子的东西是什么？', '你身上有香料的味道。'])
                : L === 'kakyoin' ? pick('c3anKak', ['那边有卖樱桃的。……你是不是一直在看？', '你说话总是好客气。'])
                  : '……');
      await S2.say('anne', t, { name: '安妮', actor: a });
    };
    return a;
  }

  // ================================================================ 第 5 战：黑檀木恶魔（酒店单人间）
  //   段 1 迪波本人：故意挨打，恨意槽满 100 → 倒地狂笑 → 段 2 玩偶（强度 = 1 + 段 1 打掉的血 / 600，最多 ×1.5）。
  //   段 2 玩偶：每 4 s 钻进家具底下看不见（e_doll 的 brain），出招时露出来；看不见的时候只有两样东西指路——
  //   ① 三块镜子碎片：玩偶在碎片左右 70 px 以内时，碎片里映出它从家具底下探头（peek）、碎片闪一下；② 它脚下冒灰 + 沙沙声。
  //   J3 贯穿突刺 / U 千本刺打到藏着的它 → 逼出来（e_doll 的 onHitBy）。
  const SHARDS = [[100, 170, 0], [175, 128, 1], [292, 112, 1]];   // [x, y, 挂在柜门 / 窗玻璃上=1（不落地，画在墙上）]
  let shardProp = null;
  function makeShards() {
    shardProp = { type: 'custom', id: 'mirror_shards', x: 0, y: 0, depth: 150, draw(g, ox, oy, t) {
      const c = G.world.fight;
      if (!c || c.id !== 'b05_devo' || c.wave !== 1) return;
      const doll = c.boss;
      for (const [x, y] of SHARDS) {
        const sx = Math.round(x + ox), sy = Math.round(y + oy);
        const near = doll && doll.mem && doll.mem.hidden && Math.abs(doll.x - x) < 70;
        const glint = near ? (Math.floor(t * 6) % 2) : (Math.floor(t * .7 + x) % 5 === 0 ? 1 : 0);
        if (!drawProp(g, 'mirror_piece', sx, sy, glint)) {
          g.fillStyle = '#5578a6'; g.beginPath(); g.moveTo(sx - 6, sy); g.lineTo(sx + 2, sy - 13); g.lineTo(sx + 6, sy - 2); g.closePath(); g.fill();
          g.fillStyle = glint ? '#ffffff' : '#d0f8ff'; g.fillRect(sx - 2, sy - 7, 3, 1);
        }
        if (near && G.atlas) {
          // 倒影：玩偶从家具底下探出半个脑袋（只在碎片的镜面里），离得越近越清楚
          const A = G.atlas('devo_doll'), k = 1 - Math.abs(doll.x - x) / 70;
          const anim = hasAnim('devo_doll', 'peek') ? 'peek' : 'idle';
          g.save(); g.beginPath(); g.rect(sx - 5, sy - 13, 11, 12); g.clip();
          if (A && A.draw) A.draw(g, anim, Math.floor(t * 4) % 2, sx + G.clamp((doll.x - x) * .05, -3, 3), sy - 1, { scale: .5, alpha: .45 + .5 * k, flip: doll.x < x });
          g.restore();
        }
      }
    } };
    return shardProp;
  }
  // 迪波的身体（段 2 一直躺在地上）
  const removeBody = () => { const b = G.S && G.S.actor('devo_body'); if (b) b.remove = true; };
  const DEVO_TAUNT = ['嘿嘿……再用力点……', '好痛……好恨啊……', '对……就是这样……再恨我一点……', '嘿嘿嘿……'];
  const DOLL_TAUNT = ['你这只法国公鸡！', '剃刀先生想你啦～', '嘻嘻嘻！在这儿哦！', '抓不到～抓不到～', '头发立那么高，是天线吗？'];
  // o.trial：星尘试炼里不播波 2 开场那句（迪波倒地狂笑），玩偶照常从床底下钻出来
  G.BOSS25.devo = o => J.base('b05_devo', 'polnareff', [30, 290], {
    vs: 'devo', music: 'battle', gauge: { label: '恨意', max: 100, value: 0 }, bench: 'hide',
    waves: [[{ actor: 'devo', kit: 'e_devo', boss: true, hp: 300, minHp: 1, x: 236, y: 164 }],
      [{ actor: 'devo_doll', kit: 'e_doll', boss: true, hp: 400, x: HD('hide_bed')[0], y: 166 }]],
    onWave: async (S, i, es, a, c) => {
      const d = c.data, b = es[0];
      if (i === 0) {
        removeBody();
        Object.assign(d, { devo: b, strength: 1, devoX: 236, tauntAt: 0, dollTaunt: 6, scurry: 0, dust: 0 });
        G.world.stage.state.fridge = 1; G.world.stage.state.mess = 0;
        c.on('hit', e => {
          if (e.t !== d.devo || e.guard) return;
          c.gauge.add(20); d.strength = Math.min(1.5, 1 + (300 - e.t.hp) / 600);
          if (c.t >= d.tauntAt) { d.tauntAt = c.t + 2.2; S.emote(d.devo, DEVO_TAUNT[Math.floor(Math.random() * DEVO_TAUNT.length)], 1.1, '#ff8aa0'); }
        });
        S.hint(a > 0 ? '恨意满了玩偶就会出来——打得越狠，玩偶越凶。'
          : '他在故意挨打！恨意满了玩偶就会动——打得越狠，玩偶越凶。', 12);
        return;
      }
      // 段 2：迪波倒在地上狂笑，玩偶从床底下钻出来
      const body = S.spawn('devo', d.devoX, 166, { id: 'devo_body', team: 'npc', name: '被诅咒的迪波' });
      body.facing = -1; S.pose(body, 'down'); body.talk = null; body.standReact = false;
      if (!(o && o.trial)) await S.say('devo', '嘿嘿嘿……恨够了……去吧，我的恶魔……', { name: '被诅咒的迪波', actor: body });
      b.dmgOut = d.strength;
      c.gauge.label = '玩偶强度'; c.gauge.max = 1.5; c.gauge.value = d.strength;
      snd('doll_scurry', 'whoosh', { vol: .8 }, { vol: .4, rate: 2 }); snd('doll_voice', 'sting_comedy', { vol: .8 }, { vol: .5, rate: 1.6 });
      S.emote(b, '嘻嘻嘻嘻！', 1.4, '#ff8aa0');
      S.hint(a > 0 ? '碎片在闪 = 玩偶在附近，冒灰 = 它就在那儿。J3 / U 逼出来。'
        : '玩偶藏起来了！碎片闪 = 在附近，冒灰 = 就在那儿。J3 / U 逼出来！', 14);
    },
    tick(c, dt) {
      const d = c.data, b = c.boss;
      if (c.wave === 0) {
        c.gauge.add(2 * dt);
        if (c.gauge.value >= 100 && b && !b.remove) { d.devoX = b.x; b.remove = true; G.audio.sfx('sting_reveal'); }
        return;
      }
      if (!b) return;
      // 藏着：脚下冒灰 + 沙沙声；露出来：隔一阵骂一句
      if (b.mem.hidden) {
        d.dust -= dt; d.scurry -= dt;
        if (d.dust <= 0) { d.dust = .55; G.combat.fxAt('dust', { x: b.x, y: b.y, n: 3, life: .25 }, b, .25); }
        if (d.scurry <= 0) { d.scurry = 1.3; snd('doll_scurry', null, { vol: .55 }); }
      } else if (c.t >= d.dollTaunt) {
        d.dollTaunt = c.t + 6 + Math.random() * 3;
        G.S.emote(b, DOLL_TAUNT[Math.floor(Math.random() * DOLL_TAUNT.length)], 1.4, '#ff8aa0');
        snd('doll_voice', null, { vol: .7 });
      }
    },
    after: async (s, es, a, c) => {
      const b = es[0], x = b ? b.x : 160;
      // 千本刺把玩偶剁成棉絮
      s.fx('burst', { x, y: 150, n: 40, colours: ['#ffffff', '#e0dcff', '#c8b8a0'], speed: 100 });
      s.sfx('slash'); s.shake(2, .3);
      T.prop(s, 'doll_razor', x + 6, 168, { id: 'doll_razor' });
      G.world.stage.state.mess = 1;
    },
    testHint: c => ({ phase: c.wave, hate: c.gauge.value, strength: c.data.strength, hidden: !!(c.boss && c.boss.mem && c.boss.mem.hidden), shards: SHARDS.map(s => [s[0], s[1]]) }),
  });

  // ================================================================ 第 6 战：黄色节制（缆车车厢 → 海里）
  //   车厢：黏液把伤害吸收到 ×0.1（kit e_yellow 的 dmgMul），但吸收不了冲力——每一下都把他往后推（J3 推得最远）。
  //   把他推到端窗 28 px 以内：J3 / 连打打中 → 撞破窗户；或者贴近按 U「抱住他跳窗」。→ 外景：两人掉进海里 → 水下：
  //   黏液维持不住，伤害 ×1.5、他只会乱抓；限时 24 s，没打完他爬回车厢（窗户已经碎了，再推一次）。
  //   身上的黏液：碰到他、被他打中 +1 层（最多 5），每层每秒 −0.5 HP，K 闪避甩掉 1 层；地上的黏液水洼走速 ×0.6。
  //   2026-10-11：原来每层每秒 −1、推不动他，整章自动测试在车厢里连输 4 次（站在窗边干等他过来）
  const nearWin = c => {
    const b = c.boss;
    if (!b || c.data.water) return null;
    if (Math.abs(b.x - CC('win_l')[0]) <= 28) return 'l';
    if (Math.abs(b.x - CC('win_r')[0]) <= 28) return 'r';
    return null;
  };
  async function intoWater(c, side) {
    const d = c.data, S = G.S, b = c.boss;
    if (!b || d.water || d.shifting || d.falling) return;
    d.falling = true;
    side = side || nearWin(c) || (b.x < 160 ? 'l' : 'r');
    const key = 'win_' + side;
    G.world.stage.state[key] = 1; if (G.STAGES.cable_ch3) G.STAGES.cable_ch3.state[key] = 1;
    G.audio.sfx('glass_break'); G.audio.sfx('punch_heavy', { vol: .7 }); G.shake(5, .5);
    G.combat.fxAt('burst', { x: CC(key)[0], y: 100, n: 24, speed: 120, colours: ['#d8f4ff', '#ffffff', '#ffe040'] }, c.player, .5);
    const old = G.world.cine;
    G.world.cine = { by: 'battle-transition' };
    try {
      // 外景（cable_view，窗碎了）：承太郎抱着拉巴索从车厢里掉出去，掉进海里
      const [cx, cy] = CV('car_win'), [sx, sy] = CV('splash');
      const parts = [{ kind: 'sprite', cid: 'jotaro', anim: 'hurt', x: cx, y: cy + 10, scale: .5 },
        { kind: 'sprite', cid: 'rubbersoul', anim: 'hurt', x: cx + 7, y: cy + 10, scale: .5 }];
      let splashOn = false, splashT0 = null;
      const h = await T.showScene(S, { bg: 'cable_view', bgState: { win: 1 }, parts, draw: (wg, t) => {
        if (!splashOn) return;
        if (splashT0 == null) splashT0 = t;
        const k = Math.min(1, (t - splashT0) / .5), hgt = Math.round(26 * Math.sin(k * Math.PI));
        wg.fillStyle = '#e6f4ff';
        for (let i = -6; i <= 6; i++) wg.fillRect(sx + i * 2, sy - Math.round(hgt * (1 - Math.abs(i) / 7)), 2, Math.max(1, Math.round(hgt * (1 - Math.abs(i) / 7))));
      } });
      if (d.falls) { await S.wait(.15); } else await S.wait(.35);
      await S.animate(d.falls ? .7 : 1.0, k => { parts[0].x = cx + k * 8; parts[1].x = cx + 7 + k * 10; parts[0].y = parts[1].y = cy + 10 + k * k * (sy - cy - 10); });
      parts[0].hidden = parts[1].hidden = true;
      splashOn = true;
      G.audio.sfx('splash'); G.audio.sfx('water_splash', { vol: .7 });
      await S.wait(.55);
      h.close();
    } finally { if (J.valid(c)) G.world.cine = old; }
    if (!J.valid(c)) return;
    d.falls = (d.falls || 0) + 1;
    d.falling = false; d.water = true; d.slime = 0; d.waterUntil = c.t + 24; c.spec.arena = [30, 290]; G.world.hazards = [];
    b.skin = null; b.outline = null;
    await J.transfer(c, 'sea_ch3', 120, 205);
    if (J.valid(c)) G.ui.hint(d.falls > 1 ? '又掉进海里了！趁黏液撑不住——J 三连接着连按，欧拉连打！' : '海水里黏液撑不住了！伤害 ×1.5——J 三连接着连按，欧拉连打！（限时）', 4);
  }
  const armorOn = b => { if (!b) return; if (hasAnim('rubbersoul', 'armor_idle')) { b.skin = 'armor'; b.outline = null; } else b.outline = '#ffe040'; };
  // 战斗配置（剧情和星尘试炼共用；配置里的台词按 trial 跳过）
  const YELLOW = trial => J.base('b06_yellowtemperance', 'jotaro', [40, 280], {
    vs: 'yellowtemperance', bench: 'hide', music: 'battle', gauge: { label: '身上的黏液', max: 5, value: 0 },
    // HP 600 → 500（几乎所有伤害都在海里打：24 s 内打完 600 太难；420 时测试器一次落水就打完了，500 大概要逼他下水两次；2026-10-11 规划 §6.2 同步改）
    waves: [[{ actor: 'rubbersoul', kit: 'e_yellow', boss: true, hp: 500, x: 200, y: 160, poiseMax: 0,
      phases: [{ at: .5, run: async (S, e, c) => {
        if (c.attempt > 0) return;
        if (trial) return;   // 试炼里不播台词，掉下海照常
        await S.say('rubbersoul', '咕……咳咳！海水……我的黏液……！', { name: '拉巴索' });
        await S.say('jotaro', '……在水里，你什么都吃不下。');
      } }] }]],
    onWave: async (S, i, es, a, c) => {
      if (G.world.stage.id !== 'cable_ch3') await J.transfer(c, 'cable_ch3', 120, 220);
      c.spec.arena = [40, 280]; G.world.stage.x0 = 40; G.world.stage.x1 = 280;
      const d = c.data, b = es[0];
      Object.assign(d, { slime: 0, water: false, falling: false, falls: 0, carry: 0, contactAt: 0, absorbAt: 0, glintAt: 0, winHint: false, drip: 0, baseSpeed: c.player.speed });
      armorOn(b);
      d.engulf = () => {
        if (d.qteBusy) return;
        d.slime = Math.min(5, d.slime + 3);
        J.qte(c, async () => {
          snd('slime', 'drain', { vol: .9 }, { rate: .6 });
          const ok = await S.mash({ need: 12, time: 2.4, decay: 0, label: '黏液包住全身！连按 J 挣脱' });
          if (!ok && J.valid(c)) J.harm(c, 10);
          return ok;
        }).catch(G.cancelIgnore);
      };
      c.on('hit', e => {
        const p = c.player;
        if (e.att === c.boss && e.t === p && !e.guard && !d.water) d.slime = Math.min(5, d.slime + 1);
        if (e.t !== c.boss || d.water || d.falling) return;
        // 被吸收了，但冲力还在：往后推（J3 最远）
        const push = e.slot === 'J3' ? 30 : e.slot === 'rush' ? 4 : e.slot === 'special' ? 0 : 7;
        if (push) c.boss.x = G.clamp(c.boss.x + Math.sign(c.boss.x - p.x || p.facing) * push, 44, 276);
        if (c.t >= d.absorbAt) { d.absorbAt = c.t + .35; snd('slime_absorb', 'drain', { vol: .7 }, { vol: .5, rate: 1.4 }); G.S.emote(c.boss, '吸收了！', .6, '#ffe040'); }
        if ((e.slot === 'J3' || e.slot === 'rush') && nearWin(c)) { intoWater(c).catch(G.cancelIgnore); return; }
        if (c.t >= d.contactAt) { d.contactAt = c.t + .5; d.slime = Math.min(5, d.slime + 1); }
      });
      const [ax, ay] = CC('anne_corner');
      const anne = S.spawn('anne', ax, ay, { id: 'anne_battle', team: 'npc', name: '安妮' }); anne.facing = -1; S.pose(anne, 'idle'); anne.standReact = false;
      S.hint(a > 0 ? '用 J3 把他推到窗边，再撞出去 / 贴近按 U。K 甩掉黏液。'
        : '打不痛他，但打得退：J3 把他推到窗边撞出去，或贴近按 U。K 甩黏液。', 14);
    },
    tick(c, dt) {
      const d = c.data, p = c.player, b = c.boss;
      if (!b) return;
      if (d.water) {
        c.gauge.label = '海里剩余（秒）'; c.gauge.max = 24; c.gauge.value = Math.max(0, d.waterUntil - c.t); p.speed = d.baseSpeed;
        if (c.t >= d.waterUntil && !d.shifting) {
          d.water = false; d.slime = 0; c.spec.arena = [40, 280]; armorOn(b);
          J.transfer(c, 'cable_ch3', 120, 220).then(() => { if (J.valid(c)) { G.world.stage.x0 = 40; G.world.stage.x1 = 280; } }).catch(G.cancelIgnore);
          G.ui.hint('他爬回车厢了！窗户已经碎了——再把他推过去。', 4);
        }
        return;
      }
      if (d.falling) return;
      if (G.input.hit('dodge') && d.slime) { d.slime = Math.max(0, d.slime - 1); G.combat.fxAt('burst', { x: p.x, y: p.y - 18, n: 8, speed: 60, colours: ['#ffe040', '#c8a018'] }, p, .3); snd('slime', null, { vol: .4, rate: 1.3 }); }
      c.gauge.label = '身上的黏液'; c.gauge.max = 5; c.gauge.value = d.slime;
      if (Math.abs(p.x - b.x) < 15 && Math.abs(p.y - b.y) < 9 && c.t >= d.contactAt) { d.contactAt = c.t + .65; d.slime = Math.min(5, d.slime + 1); }
      d.carry += d.slime * .5 * dt;
      while (d.carry >= 1) { d.carry--; J.harm(c, 1); }
      // 身上的黏液往下滴
      if (d.slime) { d.drip -= dt; if (d.drip <= 0) { d.drip = .5; G.combat.fxAt('burst', { x: p.x, y: p.y - 22, n: d.slime, speed: 18, colours: ['#ffe040', '#c8a018'] }, p, .3); } }
      const slow = G.world.hazards.some(h => !h.dead && h.phase === 'active' && h.tag === 'slime' && p.x >= h.x0 && p.x <= h.x1 && p.y >= h.y0 && p.y <= h.y1);
      p.speed = d.baseSpeed * (slow ? .6 : 1);
      // 他被逼到窗边：窗户闪光 + 第一次提示
      const w = nearWin(c);
      if (w && c.t >= d.glintAt) {
        d.glintAt = c.t + .6;
        G.combat.fxAt('glint', { x: CC('win_' + w)[0], y: 96, size: 12 }, p, .3);
        if (!d.winHint) { d.winHint = true; G.ui.hint(trial ? '他被逼到窗边了！J3 把他撞出去。' : '他被逼到窗边了！J3 把他撞出去，或者贴近按 U！', 4); }
      }
    },
    after: async (s, es, a, c) => { const b = es[0]; if (b) { b.skin = null; b.outline = null; } },
    testHint: c => ({ water: c.data.water, slime: c.data.slime, waterLeft: c.data.waterUntil - c.t, window: !!nearWin(c), falling: !!c.data.falling,
      bossX: c.boss && c.boss.x, winL: CC('win_l')[0], winR: CC('win_r')[0] }),
  });

  Object.assign(P, {
    G, T, J, F, crew, lines, hot, sayBy, pick, follow, snd, amb, calmStands, place, addLive,
    dropLive, hasAnim, drawProp, SS, HD, CC, sayAnne, sayDevo, sayFake, sayRS, anneAt, anneFollow,
    makeShards, removeBody, nearWin, intoWater, armorOn, YELLOW,
  });
})();
