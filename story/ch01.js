// ch01.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch01 || (window.JOJO_PARTS.ch01 = { links: [] });
  const {
    G, T, F, crew, lines, linesTop, hot, sayBy, goalArrow, setupPlane, planeTalks, tower, crash,
  } = P;

  function setupHongkong(returning = false) {
    const st = G.STAGES[returning ? 'hk_street_ch1b' : 'hk_street_ch1'];
    // 桌子、电视、风筝要被剧情改帧 / 挪动，换图后由 placeHongkongProps 生成道具角色；这里只放去向箭头
    st.props = [goalArrow(st.id, () => (returning ? (F().ch1Exit ? null : { x: 944, y: 160 }) : F().garden ? null : F().dinnerDone ? { x: 944, y: 160 } : { x: 590, y: 158 }))];
    st.npcs = [
      T.npc('npc_hk_passer_a', 'passer', 150, 160, { talk: async S => {
        if (returning && S.player.cid === 'polnareff') await lines(S, [['polnareff', '是我。要再看一次吗？'], ['npc_hk_passer_a', '不、不用了！']]);
        else await S.say('npc_hk_passer_a', returning ? '那个变戏法的法国佬跟你们走了？' : T.count('passer') % 2 ? '刚才有个法国佬在街上用硬币变戏法，一剑串五个！厉害得很！' : '你们是游客？晚上别往码头那边乱走哦。');
      } }),
      T.npc('npc_hk_granny', 'granny', 300, 158, { talk: async S => {
        if (returning && S.player.cid === 'polnareff') await lines(S, [['polnareff', 'Madame，您年轻时一定是位大美人！'], ['npc_hk_granny', '死鬼佬，嘴巴真甜。……粥算你便宜点。']]);
        else await S.say('npc_hk_granny', returning ? '刚才那边又是火又是剑的，拍电影吗？' : T.count('granny') % 2 ? '后生仔，饮碗粥暖暖胃啦。' : '那个帽子仔，脸好臭。');
      } }),
      T.npc('npc_hk_owner', 'owner', 590, 158, { talk: async S => {
        if (!returning) { F().dinner = true; await dinner(S); }
        else await S.say('npc_hk_owner', S.player.cid === 'joseph' ? 'SPW 的人刚才来赔了一张新的，比原来的还好！' : '桌子……我的桌子……');
      } }),
      T.npc('npc_fortune', 'fortune', 760, 158, { talk: async S => {
        if (S.player.cid === 'avdol') await lines(S, [['avdol', returning ? '借你的牌看看。' : '同行啊。……你这副塔罗牌，少了一张『战车』。'], ['npc_fortune', returning ? '请便。……咦，“战车”那张又回来了？' : '咦？刚才被一个高个子法国人抽走了！']]);
        else await S.say('npc_fortune', returning ? '今晚的客人都好奇怪。' : '看相、算命、看风水～');
      } }),
      T.npc('npc_hk_passer_b', 'woman', 860, 158, { talk: async S => { await S.say('npc_hk_passer_b', F().kite ? '谢谢你们帮孩子取下风筝。' : '孩子的风筝挂到霓虹招牌上了……'); } }),
    ];
    st.hotspots = [
      hot('neon', 400, 60, '街边招牌', [], async (S, h, p) => S.say(p.cid, '转角上方挂着一排旧招牌。'), async (S, h, p) => S.say(p.cid, '漆掉了一些，还看得出是手写的字。')),
      hot('shopwindow', 230, 120, '橱窗倒影', ['detail'], async S => S.say(S.player.cid, '对面的店招映在玻璃上。'), async (S, h, p) => {
        F().polSeen = true;
        const view = await T.showScene(S, { bg: 'hongkong_night', parts: [{ cid: 'polnareff', anim: 'idle', frame: 0, x: 180, y: 168, alpha: .45 }] });
        await S.say(p.cid, '……橱窗里，有个白头发的家伙一直跟着我们。'); view.close();
      }),
      hot('menu', 520, 120, '菜单板', [], async (S, h, p) => S.say(p.cid, '全是汉字。……我也只认得一半。'), async (S, h, p) => S.say(p.cid, '找老板点菜吧。')),
      hot('newsstand', 660, 150, '报摊电视', ['nensha'], async S => S.say(S.player.cid, '电视在放新闻：今日一架客机在香港外海迫降……'), async S => {
        await lines(S, [['joseph', '……剑？'], ['npc_hk_owner', '喂！我的电视！'], ['joseph', '……记在 SPW 财团的账上。']]);
      }, { cameraAt: { x: 660, y: 150 }, photo: { cid: 'chariot', anim: 'thrust', hold: 1.2 } }),
      hot('kite', 860, 70, '招牌上的风筝', ['reach'], async S => S.say(S.player.cid, '……够不着。这种事交给花京院。'), async S => {
        F().kite = true; const k = S.actor('kite_prop'); if (k) await S.arc(k, 860, 158, 8, .6);
        await S.say('npc_hk_passer_b', '咦，风筝自己掉下来了？谢谢！');
      }),
      hot('harbor', 940, 158, returning ? '往码头的路口' : '街道出口', [], async S => {
        if (returning) F().ch1Exit = true;
        else if (F().dinnerDone) F().garden = true;
        else await S.say(S.player.cid, '码头在那边。船要明天才开。先去大排档。');
      }, async S => S.say(S.player.cid, '沿着街道往右走。')),
    ];
    // 出口触发只在“会推进剧情”时生效：原来 once:false 且无条件，站在出口里每帧都重新触发，S.busy 一直为真，
    //   剧情的 until(flag && !busy) 永远等不到（真人停在右端就卡住，要走出去才继续）
    st.triggers = [
      { id: 'exit', x0: 936, x1: 960, y0: 140, y1: 180, once: false, cond: () => (returning ? !F().ch1Exit : !!F().dinnerDone && !F().garden),
        run: async () => { if (returning) F().ch1Exit = true; else F().garden = true; } },
      { id: 'exit_wait', x0: 930, x1: 960, y0: 140, y1: 180, once: true, cond: () => !returning && !F().dinnerDone,
        run: async S => { await S.say(S.player.cid, '码头在那边，船要明天才开。……先去大排档吃点东西。'); } },
    ];
    st.onLook = async (S, p) => sayBy(S, p, { jotaro: '……人太多，看不过来。', avdol: '这条街上的生命太多了……但有一个，冷冰冰地盯着我们。', joseph: '报摊那台电视看起来很好砸。', kakyoin: '上面好像挂着什么东西。', polnareff: '这里适合看剑的反光。' });
  }
  // 地图道具没有 type 时画不出来、也找不到角色：大排档两张桌（第二张会被烧成火焰时钟）、报摊电视、挂在招牌上的风筝
  function placeHongkongProps(S, returning) {
    T.prop(S, 'hk_table', 500, 164, { id: 'hk_table_a', frame: 0 });
    T.prop(S, 'hk_table', 548, 164, { id: 'hk_table_b', frame: 0 });
    T.prop(S, 'tv', 660, 152, { id: 'tv', frame: 0 });
    if (!F().kite) T.prop(S, 'kite', 860, 150, { id: 'kite_prop', z: 80, frame: 0 });
  }
  async function dinner(S) {
    if (F().dinnerDone) return;
    S.hint(null);
    // 众人围着两张大排档桌子（桌子 y 164 画在人前面，看起来像坐着）；波鲁纳雷夫从右边走到第二张桌旁。
    //   桌面、菜、烧成时钟的桌子都在画面下方，这一整段对话框放到上面，不然全被底部对话框挡住（名牌也在左下）
    const top = async rows => { for (const [who, text, expr] of rows) await S.say(who, text, Object.assign({ pos: 'top' }, expr ? { expr } : {})); };
    const seatsAt = { joseph: [492, 157, 1], kakyoin: [514, 155, 1], avdol: [538, 156, 1], jotaro: [470, 158, 1] };
    const owner = S.actor('owner');
    await Promise.all([
      ...Object.entries(seatsAt).map(([cid, [x, y]]) => { const a = S.actor(cid); if (!a) return null; a.follow = null; return S.walk(a, x, y, { speed: 120 }); }),
      owner ? S.walk(owner, 626, 158, { speed: 90 }) : null,
    ]);
    for (const [cid, [, , f]] of Object.entries(seatsAt)) { const a = S.actor(cid); if (a) a.facing = f; }
    if (owner) owner.facing = -1;
    await top([['npc_hk_owner', '几位？外面坐，凉快！今晚的叉烧刚出炉！'], ['joseph', '飞机是坐不了了。DIO 的刺客会连累一整架的乘客。'], ['avdol', '走海路？要多花好几天。'], ['joseph', '就像《八十天环游地球》！船和火车，一路往西！'], ['kakyoin', '五十天的期限，赶得上吗？'], ['joseph', '赶得上！……好，点菜就交给我！汉字嘛，看着长得差不多就行！']]);
    const choice = await S.choice(['指着第一行点', '挑最贵的点', '挑笔画最多的点', '全交给老板'], '乔瑟夫盯着菜单……');
    await top([['joseph', ['这行字看着很香！', '贵的一定好吃！', '笔画越多，菜越高级！', '老板，招牌菜全上！'][choice]]]);
    const pol = S.spawn('polnareff', 700, 158, { id: 'pol_intro' }); await S.walk(pol, 588, 158, { speed: 65 }); pol.facing = -1;
    await top([['polnareff', 'Excusez-moi～能帮我看看菜单吗？我一个字都看不懂。'], ['joseph', '哈哈！我也看不懂！一起点吧！']]);
    // 菜摆在第一张桌子的桌面上：纵深排在桌子前面（y 164.5），z 14 抬到桌面高度
    for (let i = 0; i < 3; i++) { T.prop(S, 'dish', 489 + i * 11, 164.5, { id: 'dish' + i, frame: i, z: 14 }); S.sfx('pop'); await S.wait(.15); }
    await top([['kakyoin', '……这是，青蛙？'], ['joseph', 'OH MY GOD!', 'shock'], ['polnareff', '哈哈哈！很有冒险精神嘛！作为谢礼——给各位看个小把戏。']]);
    const coins = [];
    for (let i = 0; i < 5; i++) { const a = T.prop(S, 'coin', 584, 158, { id: 'coin' + i, z: 30 }); coins.push(a); S.sfx('coin', { rate: 1 + i * .1 }); if (a) S.arc(a, 572 - i * 5, 158, 75, 1.4).catch(G.cancelIgnore); await S.wait(.227); }
    // 替身卡放到上方对话框下面（默认 y 40 正好被这一段放在上面的对话框盖住）
    await S.summon(pol, { card: { y: 100 } }); S.standAct(pol, 'thrust', { dx: -20, dur: .8 }); S.impact(['invert', 'blue']);
    coins.forEach((a, i) => { if (a) { a.x = 566 - i * 5; a.z = 38; a.script = null; } });
    await S.wait(.6); S.nameCard('polnareff');
    await top([['polnareff', '我的银色战车，剑术天下第一！'], ['avdol', '……你的剑尖，从刚才起就一直对着我。'], ['polnareff', '占卜师果然敏锐。DIO 大人说过，先收拾会喷火的那个。']]);
    coins.forEach(a => { if (a) a.remove = true; });
    // 火团画在两人中间（剑把火劈到桌上的位置）：原来 x 552 正好盖住阿布德尔的上半身
    await S.summon('avdol'); S.standAct('avdol', 'punch', { dur: .5 }); S.fx('fire_burst', { x: 566, y: 146, size: 20 });
    S.sfx('fire_burst'); S.sfx('slash', { seed: 0 }); S.sfxText('シュバッ', { x: 360, y: 210 });
    const table = S.actor('hk_table_b'); if (table) table.frozen = 1;
    await top([['polnareff', '瞧，火焰时钟。指针走到十二点之前——你会死在自己的火里。'], ['polnareff', '这里人太多了。去虎豹别墅吧，那里宽敞，适合决斗。']]);
    await S.walk(pol, 760, 158, { speed: 100 }); pol.remove = true;
    await top([['npc_hk_owner', '我、我的桌子！！'], ['joseph', '……记在 SPW 财团的账上。']]);
    if (G.party.rebuildFollow) G.party.rebuildFollow();
    F().dinnerDone = true; S.hint('往右走，去虎豹别墅。', 8);
  }
  // 雕刻时切换虎像所在背景区域，再在原底座显示红色魔术师石像。
  const garden = { carved: false };
  const tigerPatch = { type: 'image', id: 'tiger_patch', image: 'bg/hk_garden_night/tiger_carved',
    x: 7, y: 76, depth: 132, cond: () => garden.carved };
  function placeGardenStatue(S) {
    const statue = T.prop(S, 'mr_statue', 44, 133, { id: 'mr_statue', frame: 0, z: 34 });
    if (statue) statue.visible = false;
  }
  // 银色战车战的两样读招提示（地图像素层，只在 b02_chariot 里画）：
  //   ① 架剑光弧：他架剑时，替身身前一道银色竖弧、一点白光沿弧来回扫（剑在身前飞快地转）——“正面挡火”看得见；他出招 / 挨打时弧消失
  //   ② 石像诱饵（阶段 2、石像还没用过）：石像左边的站位处一个金色箭头 + 地上一排金点
  const SILVER = '#c8d8ff', GOLD = '#ffd83c', INK = '#2a1a00';
  function drawChariotView(P, ox, oy, t) {
    const W = G.world, fight = W.fight, px = G.px, K = G.KITS.e_polnareff;
    if (!fight || fight.id !== 'b02_chariot' || !px || !W.combat) return;
    const b = fight.boss;
    if (b && !b.remove && b.visible !== false && K && K.stanceUp && K.stanceUp(b)) {
      const s = b.stand, fc = b.facing || 1, sx = s && s.visible ? s.x : b.x;
      const cx = Math.round(sx + fc * 15 + ox), cy = Math.round(b.y - (s ? s.z : 0) - 28 + oy);
      const sweep = Math.sin(t * 9) * 1.15;
      for (let a = -1.3; a <= 1.3; a += 0.05) {
        const x = cx + Math.round(Math.cos(a) * 7 * fc), y = cy + Math.round(Math.sin(a) * 23), hot = Math.abs(a - sweep) < 0.24;
        px.plot(P, x, y, hot ? '#ffffff' : SILVER, hot ? 1 : 0.62);
        px.plot(P, x + fc, y, SILVER, hot ? 0.75 : 0.22);
      }
    }
    if (b && (b.phaseI || 0) === 1 && !b.mem.statueUsed && garden.carved) {
      const bob = Math.round(Math.sin(t * 6) * 2), ax = Math.round(34 + ox), ay = Math.round(100 + oy) + bob;
      px.poly(P, [[ax - 6, ay - 1], [ax + 6, ay - 1], [ax, ay + 7]], INK);
      px.poly(P, [[ax - 4, ay], [ax + 4, ay], [ax, ay + 5]], GOLD);
      const p = W.player, gy = Math.round((p ? p.y : 160) + 4 + oy);
      for (let x = 26; x <= 42; x += 2) px.plot(P, Math.round(x + ox), gy, GOLD, 0.35 + 0.3 * Math.max(0, Math.sin(t * 8 - x * 0.6)));
    }
  }
  function setupGarden() {
    const st = G.STAGES.hk_garden_ch1;
    garden.carved = false;
    st.props = [goalArrow('hk_garden_ch1', () => (F().duel ? null : { x: 200, y: 150 })), tigerPatch,
      { type: 'pixel', id: 'chariot_view', x: 0, y: 0, draw: drawChariotView }];
    st.npcs = [T.npc('polnareff', 'pol_garden', 200, 150, { standId: 'chariot', talk: async () => { F().duel = true; } })];
    st.hotspots = [['tiger', 44, 101, '虎像', '彩绘石虎伏在矮墙上。'],
      ['waves', 132, 120, '波纹矮墙', '蓝绿的波浪沿着石地铺开。'],
      ['grotto', 205, 110, '兽口石洞', '红色石阶通进张开的兽口。']]
      .map(([id, x, y, label, text]) => hot(id, x, y, label, [], async S => S.say(S.player.cid, text), async S => S.say(S.player.cid, text)));
    st.onLook = async (S, p) => S.say(p.cid, p.cid === 'avdol' ? '这里只有我们和他。……没有埋伏。' : '这里是一对一决斗的地方。');
  }
  // ---------------------------------------------------------------- 第 2 战的布景 / 配置（剧情和星尘试炼共用同一份）
  // 对峙站位：波鲁纳雷夫留在原地（开战前一直看得见），阿布德尔走到他对面，其余三人退到右边石阶前观战（和战斗的 bench 位置一致）。
  const chariotBench = { kakyoin: [276, 147], jotaro: [292, 142], joseph: [306, 151] };
  async function chariotSetup(S) {
    const bench = chariotBench, spots = Object.assign({ avdol: [120, 152] }, bench);
    await Promise.all(Object.entries(spots).map(([cid, [x, y]]) => { const a = S.actor(cid); if (!a) return null; a.follow = null; return S.walk(a, x, y, { speed: 120 }); }));
    const av = S.actor('avdol'); if (av) av.facing = 1;
    ['jotaro', 'joseph', 'kakyoin'].forEach(cid => { const a = S.actor(cid); if (a) a.facing = -1; });
  }
  // 读招提示按队长发给玩家：试炼里队长不一定是阿布德尔，所以走 s.hint
  const chariotTipTexts = tips => ({
    onWave: async (s, wi, es, attempt, ctx) => {
      s.hint(attempt ? tips[(attempt - 1) % tips.length] : '他“架剑”（银边、剑竖在身前）时，正面的火会被劈开。按 I：从他脚下冒出地火！', 8);
      // 剑之结界以后他打不死，只剩攒能量放 Special：地火命中额外 +8 能量（规划“地火柱照样有效，用来攒能量”；原来一发只有 2，要 25 发）
      ctx.on('hit', ({ att, move }) => { if (att === ctx.player && move && move.fromGround && ctx.boss && ctx.boss.phaseI >= 3) G.combat.gainEnergy(att, 8, 'pillar'); });
      // 第一次弹开他的剑：告诉玩家这就是追击的时机（他会空 0.7 s 不举剑）
      ctx.on('parry', ({ who }) => { if (who === ctx.player && !ctx.data.punishTold && !(ctx.boss && ctx.boss.phaseI >= 3)) { ctx.data.punishTold = true; s.hint('弹开了！他僵住、剑也放下了——连按 J 打到第三下，继续按 J 接连打！', 5); } });
    },
    // 读招提示只各说一次：火第一次被劈开 / 拳第一次被弹开 / 血量第一次掉到 35% 以下
    tick: ctx => {
      const s = G.S, b = ctx.boss, p = ctx.player, d = ctx.data;
      if (!b || !p) return;
      const ph = b.phaseI || 0;
      if ((b.mem.cuts || 0) >= 1 && !d.cutTold && ph < 3) { d.cutTold = true; s.hint('火被劈开了！他架剑时别从正面放火：按 I 放地火，或者等他出招（头上冒「！」）时再打。', 8); }
      else if ((b.mem.parries || 0) >= 1 && !d.parryTold && ph < 3) { d.parryTold = true; s.hint('拳头被弹开了！架剑时正面打不进去。等他往后拉剑（「！」）时打断他，或者挡住三连刺再还手。', 8); }
      else if (p.hp <= p.maxHp * .35 && !d.lowTold) { d.lowTold = true; s.hint('撑住！三连刺按住 L 只漏一点血；看到红线就上下让开（K），他冲过头时转身打他。', 7); }
    },
  });
  const chariotTips = ['银边 + 剑竖在身前 = 架剑：正面的火会被劈开、拳会被弹开。按 I：地火从他脚下冒出来，架剑也挡不住。',
    '他头上冒「！」、往后拉剑的时候没在架剑：这时打他能打断。三连刺按 L 弹开任意一刺，他会僵住——连按 J 追击！',
    '突进刺会先拉红线：上下让开（K），他冲过头收不住剑，转身连按 J 打他。按住 L 挡三连刺只漏一点血。'];
  // o.trial：星尘试炼里不再靠阿布德尔的 U 收尾——去掉 minHp 保底、去掉 avdol 的 kitOverride，HP 打光即胜（4 段阶段保留），台词全跳过
  function chariotSpec(o) {
    const trial = !!(o && o.trial);
    const spec = Object.assign({ id: 'b02_chariot', lead: 'avdol', swap: false, energy: { start: 0 }, arena: [14, 262], music: 'battle', vs: 'chariot', dmgScale: .8, finish: 'none', losable: true },   // 规划 .9：三连刺一套 21 伤太疼，.8
      chariotTipTexts(chariotTips), {
      // 剑之结界（阶段 4）以后、能量满了才亮「按 U！」：之前按 U 放的是普通的十字火焰风暴（窗口外 combat 自动用本来的必杀）
      bench: { mode: 'stay', at: chariotBench },
      // HP 规划写 900。旧版挨打马上又举剑、追击打不出来，按真人节奏要打 3 分钟以上，降到过 600；
      //   2026-10-09 晚改成“挨打 / 被弹开后空 0.7 s 再举剑”，追击一套能打 40–60，600 太快（测试打法 1 分钟），定 750（偏离规划 §5.2.3 的数值）
      waves: [[Object.assign({ kit: 'e_polnareff', actor: 'polnareff', id: 'polnareff', x: 200, y: 150, hp: 750, poiseMax: 70, speed: 70, idle: 'fight', stand: 'chariot', boss: true, minHp: trial ? 0 : 1, koStyle: trial ? 'ko' : 'none', phases: [
        { at: .6, run: async (s, e, ctx) => {
          // 阶段回调的第一个参数 s 就是剧情接口：工厂化以后这个函数在闭包外，直接写 S 会抛 ReferenceError，石像雕刻整段过场（和后面的碎裂）丢掉
          const statue = s.actor('mr_statue');
          // 不把石像角色交给 combat：它会按“击倒”把石像打飞淡出；碎掉只换成帧 2
          ctx.data.statue = { x: 44, y: 152, onBreak: () => { if (statue) statue.frozen = 2; s.sfx('glass_break'); s.fx('burst', { x: 44, y: 84, n: 14, speed: 90, gravity: 200, colours: ['#c8a070', '#8a6a48', '#e0c8a0'] }); } };
          s.fx('fire_burst', { x: 44, y: 88, size: 18 }); s.sfx('fire_burst');
          // 试炼里队长不是阿布德尔，他就不会放火雕石像：这段过场不演，石像直接是雕好的（突进刺照样会先刺进石像）
          if (!trial) for (let i = 0; i < 6; i++) { s.fx('slash_arc', { x: 36 + (i % 3) * 8, y: 81 + (i % 2) * 12, size: 18 }); s.sfx('slash', { seed: i % 2 }); await s.wait(.18); }
          s.fx('dust', { x: 44, y: 99 }); s.sfxText('シュバババ', { x: 110, y: 170 });
          garden.carved = true; if (statue) { statue.frozen = 1; statue.visible = true; }
          if (!trial) await lines(s, [['polnareff', '瞧，你的替身像。'], ['avdol', '……雕得不错。']]);
          s.hint('站到石像左边（金色箭头处）：他的突进刺会先刺进石像，卡住的时候尽情打！', 8);
        } },
        { at: .4, run: async (s, e) => { s.sfx('armor_off'); s.fx('burst', { x: e.x, y: e.y - 30, n: 18, speed: 100, gravity: 160 }); if (!trial) await s.say('polnareff', '我的银色战车最快的样子，你还没见过！'); s.hint('他快了一倍，还多了两个残像：残像打不疼，脚下有影子的才是真身。', 7); } },
        { at: .2, set: trial ? null : { minHp: 1 }, run: async (s, e, ctx) => {
          s.fx('slash_arc', { x: e.x, y: e.y - 28, size: 28 }, { life: 2 });
          if (!trial) await lines(s, [['polnareff', '你的火，一丝也进不来！'], ['avdol', '……那就不从正面进去。']]);
          s.hint(trial ? '他的剑之结界：正面的招都会被挡开，用破防的招和大招打。' : '他再也不会倒下：用地火（按 I）攒满能量，按 U——十字火焰风暴·Special 从地底下烧他！', 10);
        } },
      ] }, trial ? { actor: undefined, id: 'polnareff_e', cid: 'polnareff' } : {})]],
      onRetry: async () => {
        garden.carved = false; const statue = G.S.actor('mr_statue'); if (statue) { statue.frozen = 0; statue.visible = false; statue.remove = false; }
        // 脱甲后的两个残影不归战斗管理，重来时不会被收走：上一次输在阶段 3 时，下一次一开场就是三个波鲁纳雷夫一起出招
        for (const a of G.world.stage.actors) if (a._cloneOf) a.remove = true;
      },
      testHint: ctx => {
        const b = ctx.boss, K = G.KITS.e_polnareff;
        return { phase: b ? b.phaseI + 1 : 1, stance: !!(b && K.stanceUp(b)), open: !!(b && G.clk.world - (b.mem.openAt == null ? -99 : b.mem.openAt) < K.openT),
          statueUsed: !!(b && b.mem.statueUsed), cuts: (b && b.mem.cuts) || 0, parries: (b && b.mem.parries) || 0 };
      },
    });
    // targetPick：地火、安卡认真身（原来按 x 找最近的敌人，脱甲后左右两个残像离得更近，地火总烧在残像脚下）
    // 阿布德尔的 Special 是剧情里的收尾手段：只有阿布德尔当队长才有，试炼里队伍由试炼统一决定，不装
    if (!trial) spec.kitOverride = { avdol: { targetPick: (a, c) => (c && c.boss) || null,
      special: { need: 100, prompt: '按 U！十字火焰风暴·Special', get title() { const f = G.world.fight; return f && f.boss && f.boss.phaseI >= 3 ? 'avdol_sp' : 'avdol'; },
      window: c => !!(c.boss && c.boss.phaseI >= 3 && c.player && c.player.energy >= 100),
      run: async (s, p, ctx, C) => {
        if (ctx.boss.phaseI >= 3) { await G.KITS.avdol.crossfireSp(p, C); ctx.end(); }
        else await G.KITS.avdol.special.run(p, C);
      } } } };
    return spec;
  }
  async function chariot(S) {
    S.hint(null);
    // 观战的人站在场地（x ≤ 262）外面、前后错开：原来站在场地里（x 282–302），被逼到右边打的时候三个观众和三个波鲁纳雷夫挤成一团
    const intro = S.actor('pol_garden');
    if (intro) intro.facing = -1;
    await chariotSetup(S);
    await lines(S, [['polnareff', '来吧，占卜师。我们一对一。'], ['avdol', '乔斯达先生，请别插手。这是火与剑的较量。'], ['joseph', '……小心点。']]);
    await S.summon('avdol', { card: true });
    if (intro) intro.remove = true;   // 战斗里的波鲁纳雷夫在同一位置生成（VS 卡盖住替换）
    await S.fight(chariotSpec({ trial: false }));
    S.impact(['invert', 'red']); S.flash(.16, .7); S.shake(6, .5);
    // 焦黑的波鲁纳雷夫出现在他被烧到的位置（原来写死 x 196，和爆炸的位置对不上）；之后跪地、站起来，全程都在画面里
    const pol = S.actor('polnareff');
    const px0 = pol ? G.clamp(pol.x, 40, 280) : 196, py0 = pol ? pol.y : 152, pf = pol ? pol.facing || -1 : -1;
    if (pol) { pol.visible = false; if (pol.stand && pol.stand.hide) pol.stand.hide(); }
    const char = T.prop(S, 'scene:s07_pol_char', px0, py0, { facing: pf });
    await S.wait(.5); if (char) S.pose(char, 'idle');
    // 战后这一段人都在画面下半（焦黑倒地、单膝跪地），对白一律放上面
    await linesTop(S, [['polnareff', '……从……地底下……？']]);
    // 僵住、晃两下、直挺挺倒下（分镜 s07 9.956–10.456 的喜剧停顿）
    if (char) {
      await S.animate(.5, k => { char.rot = Math.sin(k * Math.PI * 3) * .12 * k; });
      S.sfx('zoom'); await S.animate(.3, k => { char.rot = -pf * k * k * Math.PI / 2; });
      S.sfx('thud'); S.shake(3, .25); S.fx('dust', { x: px0 - pf * 20, y: py0 });
    }
    await linesTop(S, [['avdol', '十字火焰风暴·Special。你的剑再快，也切不到脚底下的火。'], ['polnareff', '你……一开始就算好了？']]);
    S.sfx('sting_comedy');
    await T.fullbody3(S, { cid: 'avdol', anim: 'yes', bg: 'radial', colours: ['#b85018', '#ffb044'], dur: 1.4 });
    S.sfxText('チッチッ', { x: 200, y: 140 });
    // 撑起上身：换成单膝跪地（scene:s07_pol_kneel），拔肉芽和雪莉的回忆都跪着说
    if (char) char.remove = true;
    const kneel = T.prop(S, 'scene:s07_pol_kneel', px0, py0, { facing: pf });
    if (!kneel && pol) { pol.visible = true; S.pose(pol, 'kneel'); }
    await linesTop(S, [['avdol', 'YES I AM!'], ['polnareff', '……我输了。输给这样的火，不丢人。'], ['avdol', '你的剑很干净。正因为这样，我才觉得奇怪。'], ['jotaro', '额头上。……又是那东西。']]);
    while (!await S.mash({ need: 6, time: 1.5, decay: 0, label: '这次简单多了——连按 J', y: 16 })) await linesTop(S, [['jotaro', '……稳住，再来。']]);
    S.impact('purple'); S.sfx('punch', { seed: 0 }); S.sfxText('ORA!', { x: 320, y: 150 }); await S.title('draw');
    S.music('sad'); S.sfx('heartbeat');
    // 回忆小窗放在左边、对话框下面（y 100），不和上方对话框重叠
    const memory = S.memory({ cid: 'jgeil', y: 100 });
    try { await linesTop(S, [['polnareff', '我妹妹雪莉，在下雨的回家路上……被一个男人害死了。'], ['polnareff', '唯一看见的人说，那个男人……两只手都是右手。'], ['polnareff', '我在找一个有两只右手的男人……他杀了我妹妹。'], ['polnareff', '后来我遇到了 DIO。他说他知道那个人在哪。……再后来，我就什么都不记得了。'], ['joseph', '跟我们走吧。DIO 身边，一定有那家伙的线索。'], ['jotaro', '……要来就来。']]); } finally { memory.close(); }
    // 站起来（战斗里架剑留下的银色描边一并去掉）
    if (kneel) kneel.remove = true;
    if (pol) { pol.visible = true; S.unpose(pol); pol.outline = null; pol.tint = null; pol.alpha = 1; pol.x = px0; pol.y = py0; pol.facing = pf; pol.play(pol.idleAnim || 'idle'); }
    await linesTop(S, [['polnareff', '……Merci。这把剑，借给你们。']]);
    if (pol) pol.remove = true;
    await S.join('polnareff', { notice: true }); S.music('travel');
  }
  G.STORY.ch1 = async S => {
    T.resetCounters(); S.party(crew, { leader: 'jotaro' });
    await S.chapterCard('ch1');
    await S.setStage('map_ch1', { x: 100, y: 160, music: 'travel' });
    await S.run(async s => { await s.route(['东京', '香港'], { vehicle: 'plane', day: 1, left: 50, cut: .6, view: { k: 1.9, x: 264, y: 66 } }); });
    setupPlane(); await S.setStage('plane_ch1', { x: 250, y: 160 }); planeTalks(S);
    await S.until(() => !S.busy && ((F().planeTalk || 0) >= 3 || S.player.x >= 560));
    await S.run(async s => { await tower(s); await crash(s); });
    setupHongkong(); await S.setStage('hk_street_ch1', { x: 80, y: 160 }); placeHongkongProps(S, false); S.location('hongkong');
    T.memberTalk({ joseph: s => s.say('joseph', '飞机是坐不得了。先吃饭，吃饱了再想办法！'), avdol: s => s.say('avdol', '香港的气很乱……人太多了。'), kakyoin: s => s.say('kakyoin', '要是来观光的就好了。') });
    S.hint('找大排档老板吃饭，然后沿街向右走。', 8);
    await S.until(() => F().garden && !S.busy);
    setupGarden(); await S.setStage('hk_garden_ch1', { x: 100, y: 160 });
    placeGardenStatue(S);
    S.hint('与波鲁纳雷夫交谈，开始一对一决斗。', 8);
    await S.until(() => F().duel && !S.busy); await S.run(chariot);
    S.party(crew.concat('polnareff'), { leader: 'polnareff' });
    setupHongkong(true); await S.setStage('hk_street_ch1b', { x: 80, y: 160 }); placeHongkongProps(S, true);
    T.memberTalk({ polnareff: s => s.say('polnareff', '明天坐船？好啊，船上的女孩子……咳，我是说，船很好。') });
    S.hint('五名队长都可自由切换。向右走到码头。', 8);
    await S.until(() => F().ch1Exit && !S.busy);
    await S.run(async s => {
      // 五人并肩走进霓虹街：排成一行（间距 24 px）从画面中间往右走，边走边出旁白（原来五人挤在 x 870–918 的屏幕右缘叠成一团）
      const actors = crew.concat('polnareff').map(cid => s.actor(cid)).filter(Boolean);
      actors.forEach((a, i) => { a.follow = null; a.x = 700 + i * 24; a.y = 166 + (i % 2) * 6; a.facing = 1; });   // 走在前排（y ≥ 166），不被街边 NPC 挡住
      G.world.stage.camTarget = 660;
      const walking = Promise.all(actors.map(a => s.walk(a, a.x + 110, a.y, { speed: 30 })));
      await s.narrate('第二天，一行人登上了 SPW 财团安排的船，驶向新加坡。');
      await walking;
      await s.tbc(); s.mark('ch1_tbc');
    });
  };
  // 开发调参入口（只给 tools\dev\full\dev_chariot.py 用，正常游戏不调用、不在章节表里）：直接在虎豹别墅开打银色战车，
  //   战斗本身走和正式剧情同一个 chariot()；验收一律跑整章（test_ch1.py），这个入口的结果不当通关证据
  G.DEV = G.DEV || {};
  G.DEV.ch1Chariot = async S => {
    T.resetCounters(); S.party(crew, { leader: 'avdol' });
    setupGarden(); await S.setStage('hk_garden_ch1', { x: 100, y: 160, music: 'tension' });
    placeGardenStatue(S);
    await S.run(chariot);
  };

  // 星尘试炼的关卡工厂：布景只做“开打前该有的样子”，站位交给试炼的 bench；剧情路径走 chariot()，和这里共用 chariotSpec
  G.TRIAL_SRC = G.TRIAL_SRC || {};
  G.TRIAL_SRC['b02_chariot'] = {
    chapter: 'ch1', pack: '_ch1',
    setup: async (S, o) => {
      setupGarden();
      garden.carved = false;
      // 试炼里没有前一段剧情替它进图（G.DEV.ch1Chariot 是自己 setStage 的）；setStage 也把上一轮的石像、残影一起清掉
      if (o && o.trial) await S.setStage('hk_garden_ch1', { x: 100, y: 160, music: 'battle' });
      const st = G.world.stage;
      if (st) st.actors = st.actors.filter(a => a.id !== 'mr_statue');
      placeGardenStatue(S);
      G.world.snapCamera && G.world.snapCamera();
    },
    spec: o => chariotSpec(o),
  };
})();
