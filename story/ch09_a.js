// 第9章　尼罗河 / 刀、磁铁与影子（规划 §6.8；原著 193–210 话，游戏内第 32–35 天）
//   2026-10-20 按游玩脚本 ch9_尼罗河.md 整章重写（实施文档 06_第9章.md）。初版的机关全部沿用，写法照第5章：
//   记招（memory + moves_ch06_09.js 的 onHitBy）、射出剑身、卡恩加速、夹刀（AN_THRUST_P.onParried）、
//   磁化 / 相吸 / 废铁 / 插座 / 火车 / 合击、躲猫猫 + 伏击（KIDPOL_AMBUSH）、S.setPlayer 换小孩 + finally 还原。
//   这一版补：自由走动（神殿 / 河岸 / 卢克索）、象形文字问答、打水漂、理发摊、扔刀进河、碎片小孩、
//   两段场地（街道 → 铁路）、躲猫猫的家具框 / 帽子尖 / 影子、求饶选项、结尾恢复五人 + 花京院灰；
//   所有写死的 x 都改成背景锚点（bgA），背景挪了位置剧情跟着走。
//
//   流程：篇章卡 → 航线（第 32 天）→ 科翁坡神殿（自由走动 + 问答）→ 恰卡（第 18 战段 1）→ 扔刀进河 → 航线（第 33 天）
//   → 河岸（自由走动 + 打水漂）→ 理发摊（第 18 战段 2）→ 被附身的波鲁纳雷夫（段 3）→ 碎片小孩 / 伊奇 → 航线（第 34 天）
//   → 卢克索（自由走动）→ 插座 → 第 19 战（街道 → 铁路）→ 夹扁 → 影子（第 20 战段 1 躲猫猫）→ 小学生承太郎（段 2）
//   → 了、了不起哟 → 航线（第 35 天）→ TBC
//
//   台词照脚本逐字（脚本里的「（说出正确答案）」由代码填正确答案）；克制处理照脚本：斧头只砍家具、砍到人只白闪 +「咚」+ 哭声，
//   碎片小孩被绊倒只演喜剧，夹刀只扣血不画伤口，恰卡 / 卡恩 / 玛丽亚 / 阿莱西被打只演倒地或飞出画面。
// ch09.js 按顺序拆成 4 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch09 || (window.JOJO_PARTS.ch09 = { links: [] });
  // 后面几份里的名字，最后一份装完时接上。
  let skipStones;
  P.links.push(() => ({
    skipStones,
  } = P));

  const G = window.G, M = G.MID, T = G.TPL, W = G.world, I = G.input, J = G.J25, px = G.px, F = () => G.flags, X = G.EXTRA;
  // 关卡工厂登记表由各章各自初始化；trial_stages.js 只按 id 引用，避免加载顺序问题
  G.TRIAL_SRC = G.TRIAL_SRC || {};
  // 剧情路径的 o：wrap 是恒等函数，trial 为假；抽配置时用它区分「要不要夹带剧情演出」
  const STORY = { trial: false, wrap: s => s };
  const crew = ['jotaro', 'joseph', 'avdol', 'polnareff', 'iggy'];
  const lines = async (S, rows) => { for (const [who, text, expr] of rows) await S.say(who, text, expr ? { expr } : {}); };
  const pick = (key, arr) => arr[(T.count(key) - 1) % arr.length];
  const sayBy = (S, p, map) => S.say(p.cid, T.by(p, map));
  // 音效：名字照素材总表；本章新合成的还没进数据包时用现成的顶上（直接播不存在的名字会记 missingSfx）
  const hasSnd = n => !!(G.audio && G.audio.has && G.audio.has(n));
  const snd = (name, alt, o = {}) => { if (hasSnd(name)) G.audio.sfx(name, o); else if (alt) G.audio.sfx(alt, o); };
  const amb = (S, name, alt, vol) => { if (hasSnd(name)) S.ambient(name, vol); else if (alt) S.ambient(alt, vol * .6); };
  const calmStands = () => { for (const a of (G.party && G.party.members) || []) if (a.stand && a.stand.visible && a.stand.mode !== 'recall') a.stand.recall({ sfx: false }); };
  const follow = () => { if (G.party && G.party.rebuildFollow) G.party.rebuildFollow(); };
  // 放水（脚本“受伤 ×0.6”）：引擎的 assist 已经乘了 CFG.assistMul（0.7），这里把剩下的一档折算进 dmgScale
  const assistScale = (c, want = .6) => { if (c && c.assist) c.spec.dmgScale = want / G.combat.CFG.assistMul; };
  // 输了的台词（脚本给了具体的话）：引擎的通用失败（HP 0）不带文字，这里把无参的 c.fail 补上这一句
  function failLine(c, text) { if (!c || c.data.failLine) return; const f0 = c.fail.bind(c); c.data.failLine = text; c.fail = t => f0(t || text); }

  // ---------------------------------------------------------------- 背景锚点（没有就用素材总表里的默认值）
  const bgA = (bg, k, d) => { const b = G.D && G.D.bg && G.D.bg[bg]; const v = b && b.anchors ? b.anchors[k] : null; return v != null ? v : d; };
  const TPd = { arrive: [40, 164], guide: [96, 160], colonnade: [180, 120], hieroglyph: [250, 150], tourists: [320, 162], sword_rack: [410, 152],
    statue: [500, 140], statue_base: [506, 162], sanctum: [585, 156], nile_view: [612, 128], exit: [626, 162],
    gods: { anubis: [251, 81], horus: [271, 81], sobek: [291, 81] } };
  const NBd = { arrive: [40, 164], fisher: [130, 162], river: [220, 140], skip_spot: [190, 166], boat: [200, 150], nets: [262, 150],
    barber_chair: [330, 158], barber: [356, 160], mirror: [330, 112], tea: [470, 156], reeds: [560, 160], felucca: [520, 120], exit: [626, 162],
    skip_line: [[220, 140], [238, 140], [256, 140], [274, 140], [292, 140], [310, 140], [328, 140]], water_y: 84, embankment: 144 };
  const LTd = { arrive: [40, 164], socket: [210, 140], socket_stand: [212, 162], mariah: [260, 160], cafe: [400, 152], cafe_owner: [420, 158],
    scaffold: [560, 120], washer: [560, 162], alley: [700, 156], station_road: [930, 162], house_door: [640, 146], sugar: [434, 152], sun_dir: -1 };
  const ERd = { platform: [90, 156], tracks: [320, 168], rail_band: [0, 164, 640, 172], signal: [580, 140], bench: [60, 152], platform_edge: 158 };
  const LHd = { arrive: [40, 166], door: [320, 156], lamp: [300, 96], floor_back: 146,
    hide_curtain: [58, 156], hide_curtain_box: [42, 40, 76, 146], hide_wardrobe: [155, 156], hide_wardrobe_box: [136, 76, 174, 146],
    hide_aquarium: [249, 156], hide_aquarium_box: [224, 82, 274, 146], hide_bed: [418, 160], hide_bed_box: [388, 104, 450, 146],
    hide_crate: [506, 160], hide_crate_box: [490, 116, 524, 146], hide_cupboard: [570, 156], hide_cupboard_box: [552, 86, 590, 146] };
  const TP = k => bgA('egypt_temple', k, TPd[k]);
  const NB = k => bgA('nile_bank', k, NBd[k]);
  const LT = k => bgA('luxor_town', k, LTd[k]);
  const RP = k => bgA('egypt_rail', k, ERd[k]);
  const LH = k => bgA('luxor_house', k, LHd[k]);
  const footY = (id, y) => { const st = G.STAGES[id]; return G.clamp(y, st.yMin + 2, st.yMax - 2); };
  // 战斗里画的像素层（影子 / 铁轨闪红）：重试会再跑一次 init，M.pixel 的 _midFight 是同一个 id、clean() 不会收掉，
  //   不先去重就会一层层叠上去（而且旧那层的闭包还指着上一场战斗对象）。同 id 的先摘掉再挂。
  const pixelOnce = (id, draw) => {
    const st = G.world.stage;
    st.props = (st.props || []).filter(p => p.id !== id);
    return M.pixel(id, draw);
  };

  function place(S, cid, x, y = 164, facing = 1) {
    const a = S.actor(cid); if (!a) return null;
    a.visible = true; a.follow = null; a.x = x; a.y = y; a.facing = facing; a.alpha = 1; a.scale = 1; a.z = 0; S.unpose(a);
    delete a.mem.partyHidden;
    return a;
  }
  function party(S, leader = 'jotaro') { S.party(crew, { leader }); for (const a of G.party.members) { a.scale = 1; a.alpha = 1; a.hold = false; a.visible = true; a.speed = kidSafeSpeed(a); delete a.mem.partyHidden; } }
  // 换小孩期间把大人的移动速度留在 kit 里（重试 / 换回大人时不至于变成 0）
  const kidSafeSpeed = a => (a.kit && a.kit.speed) || a.speed || 60;
  // 自由走动：过场里写旗标，这里等它（自由走动必须在 S.run 外面跑，S.run 里 S.busy 一直为真会挡住 E / U）
  async function explore(S, flag, hint, dur, goal) {
    S.free(true);
    if (goal) T.goal(S, Object.assign({ done: () => !!F()[flag] }, goal));
    S.hint(hint, dur == null ? 10 : dur);
    await S.until(() => !!F()[flag] && !S.busy);
    S.free(false);
  }
  // 伊奇不说话：只有「汪」和动作描写
  const iggySay = async (S, text) => { S.sfx('dog_bark'); await S.say(null, text); };

  // ---------------------------------------------------------------- 纪念品（story\extras.js；找到的存在 jojo-extras）
  X.souvenir({ id: 'ch9_scarab', chapter: 'ch9', name: '圣甲虫护身符',
    desc: '科翁坡神殿雕像底座里找到的。古埃及人相信，它能推着太阳升起来。', hint: '科翁坡神殿，残缺雕像的底座' });
  // 扁石的说明要写“最好的一次跳了几下”（脚本纪念品表），登记时还不知道成绩，用 getter 现读旗标
  X.souvenir({ id: 'ch9_flat_stone', chapter: 'ch9', name: '尼罗河的扁石',
    get desc() { return '打水漂用的扁石头。最好的一次，跳了 ' + (F().ch9Skip || 0) + ' 下。'; },
    hint: '河岸打水漂，跳到 5 下以上' });
  X.souvenir({ id: 'ch9_sugar', chapter: 'ch9', name: '卢克索咖啡馆的方糖',
    desc: '伊奇从桌子底下叼出来的。……它没吃，大概是想留着。', hint: '卢克索的咖啡馆（要鼻子灵的）' });

  // ================================================================ 象形文字问答（9-02，阿布德尔讲解，不挡主线）
  //   三题各三个选项、每次随机排序；测试器读 dbg.ev('quiz', { id, answer })，answer = 正确选项在（洗过牌的）选项里的序号
  const QUIZ = [
    { id: 'ch9_q1', text: '哪一个是死者的守护神？', right: '豺狼头的神', options: ['豺狼头的神', '鹰头的神', '鳄鱼头的神'] },
    { id: 'ch9_q2', text: '这座神殿祭祀的是哪两位神？', right: '索贝克和荷鲁斯', options: ['索贝克和荷鲁斯', '阿努比斯和托特', '拉和奥西里斯'] },
    { id: 'ch9_q3', text: '阿努比斯在审判死者时做什么？', right: '用天平称死者的心脏', options: ['用天平称死者的心脏', '在尼罗河上划船', '守着金字塔的大门'] },
  ];
  async function quiz(S) {
    const av = S.actor('avdol');
    const say = t => S.say('avdol', t, av ? { actor: av } : {});
    if (!F().ch9QuizSeen) {
      F().ch9QuizSeen = true;
      await say('豺狼头的是阿努比斯，守护死者的神。鹰头的是荷鲁斯，鳄鱼头的是索贝克——这座神殿祭祀的就是他们两个。阿努比斯还会在审判的时候，用天平称量死者的心脏。');
    }
    await say('……我来考考你们？');
    const go = await S.choice(['好', '下次吧'], '象形文字');
    if (go !== 0) { await say('随时可以。'); return; }
    let all = true;
    for (const q of QUIZ) {
      const opts = q.options.slice();
      // 洗牌（每次随机；测试器按 dbg.ev 里的 answer 选对的）
      for (let i = opts.length - 1; i > 0; i--) {
        const j = Math.floor(G.rand(0, i + .999));
        const t = opts[i]; opts[i] = opts[j]; opts[j] = t;
      }
      const answer = opts.indexOf(q.right);
      if (G.dbg && G.dbg.ev) G.dbg.ev('quiz', { id: q.id, answer });
      const i = await S.choice(opts, q.text);
      if (i === answer) {
        const h = TP('hieroglyph');
        S.fx('sparkles', { x: h[0], y: h[1] - 12, n: 5, radius: 10 }, { life: .3 });
        snd('sparkle', 'ding', { vol: .5 });
        await say('没错。');
      } else {
        all = false;
        // 脚本写的是「不对。是——（说出正确答案）。」：括号是舞台指示，这里填正确答案
        await say('不对。是——' + q.right + '。');
      }
    }
    if (all) {
      F().ch9Quiz = true;
      await say('全对！……记住这个名字，阿努比斯。说不定马上就会用上。');
      if (S.player.cid === 'polnareff') await S.say('polnareff', '哼哼，我的记性可是很好的！');
    } else await say('……再来一次也可以。');
  }

  // ================================================================ 9-02 科翁坡神殿（temple_ch9，egypt_temple 640 宽）
  const GUIDE_LINES = ['这里是科翁坡神殿，祭祀鳄鱼神索贝克和鹰神荷鲁斯。', '请不要碰后面的旧刀架。', '以前这里住着一位刀匠……后来，就没人见过他了。'];
  const TOURIST_LINES = ['壁画里的神，手里拿着什么？', '拍照要给小费吗？'];
  function setupTemple(st) {
    const [gx, gy] = TP('guide'), [tx, ty] = TP('tourists');
    st.state = Object.assign({}, st.state);
    st.npcs = [
      T.npc('npc_merchant', 'c9_guide', gx, footY('temple_ch9', gy), { facing: 1, label: '导游', name: '导游', talk: async S => {
        const a = S.actor('c9_guide');
        if (S.player.cid === 'iggy') { S.sfx('dog_bark'); await S.say('npc_merchant', '小狗不能进神殿！……算了，别乱咬东西。', { name: '导游', actor: a }); return; }
        await S.say('npc_merchant', pick('c9guide', GUIDE_LINES), { name: '导游', actor: a });
      } }),
      T.npc('npc_hk_passer_b', 'c9_tourist_a', tx, footY('temple_ch9', ty), { facing: -1, label: '游客', name: '游客', talk: async S => {
        await S.say('npc_hk_passer_b', pick('c9tour', TOURIST_LINES), { name: '游客', actor: S.actor('c9_tourist_a') });
      } }),
      T.npc('npc_townsfolk', 'c9_tourist_b', tx + 22, footY('temple_ch9', ty + 2), { facing: -1, label: '游客', name: '游客', talk: async S => {
        await S.say('npc_townsfolk', pick('c9tour', TOURIST_LINES), { name: '游客', actor: S.actor('c9_tourist_b') });
      } }),
    ];
    const H = (id, k, label, tags, use, look, o = {}) => { const v = TP(k); return J.hot(id, v[0], footY('temple_ch9', v[1]), label, tags, use, look, Object.assign({ ly: v[1] - 26, r: 22 }, o)); };
    st.hotspots = [
      H('c9_colonnade', 'colonnade', '柱廊', [], async (S, h, p) => sayBy(S, p, {
        polnareff: '这么粗的柱子……要几个人才抱得过来？', _: '一排刻满花纹的石柱，顶上是纸莎草形状的柱头。' })),
      H('c9_hieroglyph', 'hieroglyph', '象形文字墙', ['life'],
        async (S, h, p) => {
          const av = G.party.get('avdol');
          if (av && !av.mem.away) { await quiz(S); return; }
          await S.say(p.cid, '墙上刻着豺狼头、鹰头和鳄鱼头的神。');
        },
        async (S, h, p) => { if (p.cid === 'avdol') await S.say('avdol', '……墙后面没有生命。只是很古老的石头。'); }, { r: 26 }),
      H('c9_sword_rack', 'sword_rack', '刀匠的旧刀架', ['nensha', 'scent'],
        async (S, h, p) => sayBy(S, p, { jotaro: '……刀架上少了一把。', _: '木头刀架，上面挂着几把锈刀。' }),
        async (S, h, p) => {
          if (p.cid === 'joseph') {
            await S.photo({ frames: [0, 1, 2], hold: 1.2 });
            await S.say('joseph', '照片里……一个刀匠的背影。他手里拿着一把弯刀。');
          } else if (p.cid === 'iggy') await iggySay(S, '（伊奇对着神殿深处低吼。）');
        }),
      H('c9_statue', 'statue', '残缺的雕像', [], async S => S.say(null, '一尊缺了头的神像。'), null, { ly: TP('statue')[1] - 20 }),
      H('c9_sanctum', 'sanctum', '内殿', ['life'], async S => { F().ch9Sanctum = true; },
        async (S, h, p) => { if (p.cid === 'avdol') await S.say('avdol', '里面……有一个很淡的生命。'); }),
      // 纪念品：雕像底座的缝里卡着圣甲虫护身符（E）
      X.hot('ch9_scarab', TP('statue_base')[0], footY('temple_ch9', TP('statue_base')[1]),
        { label: '雕像的底座', found: S => S.say(null, '雕像底座的缝里，卡着一个小东西') }),
    ];
    st.onLook = async (S, p) => { if (p.cid === 'iggy') await iggySay(S, '（伊奇嗅了嗅，打了个喷嚏。石头的味道。）'); else await S.say(p.cid, '……很安静。'); };
  }
  async function templeIntro(S) {
    calmStands(); party(S);
    await M.scene(S, 'temple_ch9', setupTemple, TP('arrive')[0] + 30, 'jotaro');
    amb(S, 'wind_loop', 'wind', .08);
    S.location('kom_ombo');
    await S.wait(.5);
    await lines(S, [['avdol', '科翁坡神殿。两千多年前，这里同时祭祀着两位神明。'],
      ['polnareff', '观光是不错……可九荣神还剩六个，不知道下一个会从哪里冒出来。'],
      ['joseph', '所以——谁都不许一个人乱跑！听见没有，波鲁纳雷夫？'],
      ['polnareff', '为什么只点我的名？！']]);
    T.memberTalk({
      joseph: async s => s.say('joseph', pick('c9tpJo', ['荷莉在等我们，参观就到这里吧。', '这么热的天，石头里倒是凉快。'])),
      avdol: async s => s.say('avdol', pick('c9tpAv', ['埃及的神明，大多是人身兽头。', '九荣神……是借了神的名字。'])),
      polnareff: async s => s.say('polnareff', pick('c9tpPo', ['这里有厕所吗？', '我就去看一眼，马上回来。'])),
      iggy: async s => {
        const t = pick('c9tpIg', ['（伊奇在柱子的阴影里趴着。）', '……汪。']);
        if (t === '……汪。') await iggySay(s, t); else await s.say(null, t);
      },
      jotaro: async s => s.say('jotaro', pick('c9tpJt', ['……', '……别走散了。'])),
    });
    follow();
  }
  async function templeExplore(S) {
    const sn = TP('sanctum');
    await explore(S, 'ch9Sanctum', '神殿：E 调查、搭话；阿布德尔能讲解墙上的象形文字。', 10,
      { x: sn[0], y: footY('temple_ch9', sn[1] + 4), h: 52, label: '内殿', delay: 60, every: 25, text: '神殿深处还没看过。' });
  }

  // ================================================================ 记招（三段阿努比斯共用，跨段保留）
  //   memory 是整章一个数组：类型名 J1 / J2 / J3 / 连打 / U / 格挡反击（和 prop:anubis_icons 的帧号一一对应）
  const memory = [];
  const MEM_FRAME = { J1: 0, J2: 1, J3: 2, '连打': 3, 'U': 4, '格挡反击': 5 };
  // HUD：3 个 22×22 的格子（画在 UI 层，和 Boss 条同一比例），被挡开的那一格 0.3 s 变金色
  //   位置在右上角（Boss 条 170–470 的右边、y 4–26）：下面 y 44 起的三行说明文字右对齐到 630，
  //   格子放在上面才不会被长句盖住；本章两场阿努比斯战都不开计时 / 环境槽，那一块是空的
  function memoryHUD(S, c, rows, y) {
    const at = G.atlas('prop:anubis_icons');
    M.ui(S, g => {
      for (let i = 0; i < 3; i++) {
        const x = 630 - (3 - i) * 24 + 2, yy = 4;
        const hot = c.data.flashI === i && c.t < c.data.flashUntil;
        g.fillStyle = '#0c0a14'; g.fillRect(x, yy, 22, 22);
        g.fillStyle = hot ? '#e8c440' : '#3a3348'; g.fillRect(x + 2, yy + 2, 18, 18);
        const type = (c.data.memory || [])[i];
        // 图标是 9×9 的小图，×2 放大后脚点贴在格子底边往上两像素
        if (type && MEM_FRAME[type] != null && at) at.draw(g, 'idle', MEM_FRAME[type], x + 11, yy + 20, { scale: 2 });
      }
      M.hud(g, rows(), y == null ? 44 : y);
    });
  }
  // 被挡开那一格闪一下：类型 = 玩家刚被挡的那一招（格挡反击 / 连打 / 招式槽）
  function flashSlot(c, type) {
    const i = (c.data.memory || []).indexOf(type);
    if (i >= 0) { c.data.flashI = i; c.data.flashUntil = c.t + .3; }
  }
  // 记招的三段共用一套：kit 的 onHitBy 挡开时自己补的那一拳是 att = 妖刀、t = 玩家，
  //   所以从这一条反推被挡的是哪一招（格挡反击 / 连打 / 招式槽），给图标格闪金
  function memoryWatch(S, c, e) {
    c.on('parry', h => { if (h.who === c.player) c.player.mem.anubisCounterUntil = c.t + 1; });
    c.on('hit', h => {
      if (h.att !== e || h.t !== c.player || !(h.dmg > 0)) return;
      const p = c.player;
      const type = p.mem.anubisCounterUntil >= c.t ? '格挡反击' : p.atk && p.atk.slot === 'rush' ? '连打'
        : p.atk && p.atk.slot === 'special' ? 'U' : p.atk && p.atk.slot ? p.atk.slot : null;
      if (type) flashSlot(c, type);
    });
    // 放水：记招只记 2 种（脚本 §9-04），引擎的 kit 只记 3 种，这里从外面裁掉最早的
    c.data.trim = () => { if (c.assist && c.data.memory.length > 2) c.data.memory.splice(0, c.data.memory.length - 2); };
  }

  // ================================================================ 9-03 / 9-04 恰卡（b18a_anubis）
  async function polWanders(S) {
    calmStands();
    const rack = TP('sword_rack'), guide = TP('guide');
    // 队长强制换成波鲁纳雷夫，在 @sword_rack−60、朝右；其他人留在 @guide 附近，隐身
    S.setLeader('polnareff', { force: true, silent: true });
    const po = place(S, 'polnareff', rack[0] - 60, footY('temple_ch9', rack[1] + 4), 1);
    for (const [cid, dx] of [['jotaro', 0], ['joseph', 18], ['avdol', -18], ['iggy', -34]]) {
      const a = S.actor(cid);
      if (!a || a === po) continue;
      a.x = guide[0] + dx; a.y = footY('temple_ch9', guide[1] + 2); a.visible = false; a.follow = null; a.hold = false;
    }
    await lines(S, [['polnareff', '……那个，我去去就来！神殿里总该有厕所吧！'], ['joseph', '喂！说了不许一个人——']]);
    // 恰卡背对着他站在刀架前，手里握着一把弯刀
    const chaka = S.spawn('chaka', rack[0], footY('temple_ch9', rack[1] + 2), { id: 'c9_chaka', team: 'npc', name: '恰卡' });
    chaka.facing = -1; chaka.standReact = false; chaka.talk = null;
    const sword = T.prop(S, 'anubis_sword', rack[0] - 12, footY('temple_ch9', rack[1] + 2) - 18, { id: 'c9_chaka_sword', z: 18 });
    S.camera('polnareff');
    await S.wait(.4);
    await S.say('polnareff', '喂，小子。这里是禁止触摸的地方哦。');
    S.sfx('menacing', .5);
    chaka.facing = 1; chaka.tint = { color: '#b568f2', k: .35 };
    await S.say('chaka', '这把刀……在对我说话。', { actor: chaka });
    await S.say('chaka', '它说……砍了你。', { actor: chaka });
    await S.say('polnareff', '……把刀放下。那可不是玩具。');
    S.nameCard('chaka');
    await S.title('god_anubis');
    // 妖刀（名字显示「妖刀」，没有头像——图集里没有 anubis 这个角色，用无名牌的对白框 + name）
    await S.say(null, '我是阿努比斯。……我砍过的东西，我全都记得。', { name: '妖刀' });
    if (sword) sword.remove = true;
    S.mark('b18a_anubis');
  }
  async function fightChaka(S, o = STORY) {
    const rack = TP('sword_rack'), ar = TP('arrive');
    const spec = J.base('b18a_anubis', 'polnareff', [0, 640], {
      vs: 'anubis', music: 'battle_egypt', par: 90, dmgScale: .5, energy: { start: F().ch9Quiz ? 100 : 0 }, bench: 'hide',
      // 复用 9-03 摆在场上的恰卡（actor 复用：重试时身份不变，也不会同时站着两个恰卡）
      // 节奏（2026-10-20 实测校准）：引擎的记招（onHitBy）对同一类型第 2 次起一律挡开，而且它是按“每一段”
      //   判定的——连打和 U 的 6 段围刺只有第 1 段算数，玩家裸输出只有 ~5 dmg/s，110 血压根磨不完 900。
      //   所以这里给玩家加输出（dmgOut）、给对手减伤（dmgScale），并在玩家掉到半血时开放收尾窗口，
      //   保证两次重试以内一定能打出「射出剑身」的收尾演出，而不是被记招机制卡死。
      waves: [[{ actor: 'c9_chaka', cid: 'chaka', boss: true, hp: 900, poiseMax: 60, x: rack[0], y: footY('temple_ch9', rack[1] + 2) }]],
      kitOverride: { polnareff: { special: J.special(0, '用它没见过的招！U 射出剑身',
        c => !!(c.boss && (c.boss.hp <= c.boss.maxHp * .15 || (c.player.hp <= c.player.maxHp * .5 && c.boss.hp <= c.boss.maxHp * .55))),
        async (s, p, c) => {
          const e = c.boss; if (!e || !J.valid(c)) return;
          S.sfx('stab'); S.fx('slash_arc', { x: e.x, y: e.y - 24, size: 30 });
          // 不算进记招（unseen），必定破防命中
          G.combat.hit(p, e, { dmg: 120, slot: 'special', unseen: true, guard: 'none', reach: [0, 999], push: 12 });
          await S.wait(.5);
          if (J.valid(c)) c.end();
        }, 2) } },
      onWave(S2, i, es, a, c) {
        const e = es[0];
        c.data.memory = memory;
        Object.assign(c.data, { flashI: -1, flashUntil: 0 });
        assistScale(c);
        failLine(c, '……这把刀……越砍越快……');
        e.mem.counterAt = 0;
        c.player.x = ar[0] + 70; c.player.y = footY('temple_ch9', ar[1]); c.player.facing = 1;
        c.player.dmgOut = 3.5;   // 见上：记招把多段招砍成 1 段，靠输出倍率把战斗拉回可打的长度
        memoryWatch(S2, c, e);
        memoryHUD(S2, c, () => {
          const rows = ['刀记住的招', '同一种招第二次会被挡开反击——换着用'];
          if (F().ch9Quiz && c.t < 4) rows.push('记住了这把刀的名字：能量满');
          return rows;
        });
        S2.hint('白光能挡，紫光只能闪（K）。', 6);
      },
      tick(c) { if (c.data.trim) c.data.trim(); },
      after: async (s, es) => {
        if (o.trial) return;    // 试炼里只结算胜负，剑身飞出的过场与旗标都不演
        const b = es[0];
        s.insertUI(null);
        if (b && !b.dead && !b.remove) {
          // 剑身射穿刀光：弯刀从恰卡手里飞出，插在地上
          s.sfx('slash1', .8);
          const sw = T.prop(s, 'anubis_sword', b.x + 6, b.y - 32, { id: 'c9_flying_sword', z: 30 });
          if (sw) {
            await s.animate(.5, k => { sw.x = b.x + 6 + 34 * k; sw.z = 30 * (1 - k) + 14 * Math.sin(Math.PI * k); });
            sw.z = 0; sw.rot = Math.PI * .5;
          }
          s.pose(b, 'down');
          s.sfx('stab', .7);
        }
        await s.title('saiki');
        F().ch9Anubis = 1;
        const po = G.party.get('polnareff'); if (po) po.dmgOut = 1;
      },
      testHint: c => ({ memory: (c.data.memory || []).slice(), projectile: !!(c.boss && c.boss.hp <= c.boss.maxHp * .15), bossHp: c.boss && c.boss.hp }),
    });
    await S.fight(o.wrap(spec));
  }

  // ================================================================ 9-05 扔进尼罗河
  async function throwNile(S) {
    calmStands();
    const ar = TP('arrive'), ex = TP('exit'), nv = TP('nile_view'), rack = TP('sword_rack');
    const chaka = S.actor('c9_chaka');
    const sword = S.actor('c9_flying_sword');
    if (chaka && !chaka.remove) {
      S.pose(chaka, 'down'); chaka.tint = null;
      await S.say('chaka', '……我、我刚才在做什么？', { actor: chaka });
      // 爬起来往左跑出画面，移除
      S.unpose(chaka);
      S.walk(chaka, -40, footY('temple_ch9', ar[1]), { speed: 120, anim: 'walk' }).catch(G.cancelIgnore);
    }
    // 众人从左边跑过来：乔瑟夫、阿布德尔、伊奇，承太郎走在最后
    //   阿布德尔的图集没有 run（只有 walk），照抄 run 会一路滑过去
    for (const [cid, dx] of [['joseph', 0], ['avdol', -30], ['iggy', -56], ['jotaro', 26]]) {
      const a = place(S, cid, Math.max(10, ar[0] + dx), footY('temple_ch9', ar[1] + 2), 1);
      if (a) S.walk(a, ar[0] + 130 + dx, footY('temple_ch9', ar[1] + 2), { speed: 150, anim: cid === 'avdol' ? 'walk' : 'run' }).catch(G.cancelIgnore);
    }
    await S.wait(.9);
    S.camera('polnareff');
    await lines(S, [['joseph', '波鲁纳雷夫！又一个人乱跑！'], ['polnareff', '我、我只是去找厕所……结果找到了这个。']]);
    const po = S.actor('polnareff');
    if (po) {
      await S.walk(po, ex[0] - 20, footY('temple_ch9', ex[1]), { speed: 90 });
      po.facing = 1;
    }
    if (sword) sword.remove = true;
    // 弯刀被扔出去：弧线飞向 @nile_view（越飞越小）
    const fly = T.prop(S, 'anubis_sword', ex[0] - 22, footY('temple_ch9', ex[1]) - 18, { id: 'c9_thrown_sword', z: 16 });
    await S.say('polnareff', '再也不会有人碰它了。');
    if (fly) {
      const x0 = fly.x, y0 = fly.y;
      await S.animate(.8, k => {
        fly.x = G.lerp(x0, nv[0], k); fly.y = G.lerp(y0, nv[1], k);
        fly.z = 16 * (1 - k) + 26 * Math.sin(Math.PI * k);
        fly.scale = G.lerp(1, .3, k); fly.rot = k * 6;
      });
      fly.remove = true;
    }
    await S.wait(.2); S.sfx('splash', .4); await S.wait(.4);
    await lines(S, [['avdol', '……妖刀阿努比斯。被刀附身的人，会变成另一个人。'], ['jotaro', '……沉下去就好。']]);
    S.camera(null);
    if (chaka) chaka.remove = true;
  }

  // ================================================================ 9-06 河岸（nile_ch9，nile_bank 640 宽）
  const FISH_LINES = ['刚从河里捞起一把很漂亮的刀，卖给理发师了。', '尼罗河里什么都有。……昨天还捞到一只鞋。'];
  const KHAN_LINES = ['客人，要不要修修鬓角？', '我的剃刀，是新买的。……很快哦。'];
  const SPL = [];   // 打水漂的水花圈（世界坐标 + 出生时刻）
  function setupNile(st) {
    st.state = Object.assign({}, st.state, { chair_cut: 0 });   // 重来 / 再进图时椅子恢复完整
    const [fx0, fy0] = NB('fisher'), [bx, by] = NB('barber'), [cx, cy] = NB('barber_chair');
    st.npcs = [
      T.npc('npc_sailor', 'c9_fisher', fx0, footY('nile_ch9', fy0), { facing: -1, label: '渔夫', name: '渔夫', talk: async S => {
        const a = S.actor('c9_fisher');
        if (S.player.cid === 'iggy') { S.sfx('dog_bark'); await S.say('npc_sailor', '狗？别偷我的鱼。', { name: '渔夫', actor: a }); return; }
        await S.say('npc_sailor', pick('c9fish', FISH_LINES), { name: '渔夫', actor: a });
      } }),
      T.npc('khan', 'c9_khan', bx, footY('nile_ch9', by), { facing: -1, label: '理发师卡恩', name: '理发师', talk: async S => {
        const a = S.actor('c9_khan');
        if (S.player.cid === 'iggy') { S.sfx('dog_bark'); await S.say('khan', '狗的毛，我可不剪。', { name: '理发师', actor: a }); return; }
        await S.say('khan', pick('c9khan', KHAN_LINES), { name: '理发师', actor: a });
      } }),
    ];
    const H = (id, k, label, tags, use, look, o = {}) => { const v = NB(k); return J.hot(id, v[0], footY('nile_ch9', v[1]), label, tags, use, look, Object.assign({ ly: v[1] - 26, r: 24 }, o)); };
    st.hotspots = [
      H('c9_river', 'river', '尼罗河', ['nensha'],
        async (S, h, p) => sayBy(S, p, { polnareff: '……我扔下去的刀，应该沉到底了吧。', avdol: '尼罗河是埃及的命。没有它，就没有这片土地。', _: '宽阔的河面，缓缓往北流。' }),
        async (S, h, p) => { if (p.cid === 'joseph') { await S.photo({ frames: [0, 1, 2], hold: 1.2 }); await S.say('joseph', '……念写出来的是河底。可是……刀不在那里。'); } },
        { ly: NB('river')[1] - 20 }),
      H('c9_boat', 'boat', '渔夫的小船', [], async S => S.say(null, '一条小木船，船底积着一点水。'), null, { ly: NB('boat')[1] - 18 }),
      H('c9_nets', 'nets', '晒着的渔网', [], async (S, h, p) => sayBy(S, p, { polnareff: '渔网里缠着水草……还有一只鞋。', _: '木架上晒着渔网。' })),
      // 打水漂：河边，任何队长（伊奇叼石头跑掉，不开小游戏）
      J.hot('c9_skip', NB('skip_spot')[0], footY('nile_ch9', NB('skip_spot')[1]), '河边', [], async S => skipStones(S, S.player), null,
        { ly: NB('skip_spot')[1] - 20, r: 26 }),
      H('c9_mirror', 'mirror', '理发摊的镜子', ['detail'],
        async S => S.say(null, '一面挂在木架上的圆镜。'),
        async (S, h, p) => { if (p.cid === 'jotaro') { F().ch9Mirror = true; await S.say('jotaro', '……镜子里，剃刀的反光是紫色的。'); } },
        { ly: NB('mirror')[1] - 16, y: footY('nile_ch9', NB('mirror')[1] + 44) }),
      H('c9_tea', 'tea', '小茶摊', [], async (S, h, p) => sayBy(S, p, { joseph: '来四杯薄荷茶！……这次不会有毒吧？', _: '小茶摊上冒着热气。' })),
      H('c9_reeds', 'reeds', '芦苇丛', ['hole'],
        async S => S.say(null, '芦苇比人还高，风一吹沙沙响。'),
        async (S, h, p) => { if (p.cid === 'iggy') { S.sfx('dog_bark'); await S.say(null, '（伊奇钻进芦苇丛，叼出一只鞋。）'); await S.say(null, '……又是一只鞋。'); } }),
    ];
    // 理发椅（出口）：队长不是承太郎时，队长先劝一句，强制换承太郎
    const chair = NB('barber_chair');
    st.hotspots.push(J.hot('c9_chair', chair[0], footY('nile_ch9', chair[1]), '理发椅', [], async S => {
      const p = S.player;
      if (p.cid !== 'jotaro') {
        await S.say(p.cid, '承太郎，坐上去吧。');
        S.setLeader('jotaro', { force: true, silent: true });
      }
      F().ch9Barber = true;
    }, null, { ly: chair[1] - 14, r: 26 }));
    st.onLook = async (S, p) => { if (p.cid === 'iggy') await iggySay(S, '（伊奇对着河面嗅了嗅，耳朵竖了起来。）'); else await S.say(p.cid, '……河风很舒服。'); };
  }

  Object.assign(P, {
    G, M, T, W, I, J, px, F, X, STORY, crew, lines, pick, sayBy, snd, amb, calmStands, follow,
    assistScale, failLine, TP, NB, LT, RP, LH, footY, pixelOnce, place, party, kidSafeSpeed, explore,
    iggySay, templeIntro, templeExplore, memory, memoryHUD, memoryWatch, polWanders, fightChaka,
    throwNile, SPL, setupNile,
  });
})();
