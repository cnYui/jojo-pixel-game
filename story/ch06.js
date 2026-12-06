// ch06.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch06 || (window.JOJO_PARTS.ch06 = { links: [] });
  const {
    G, M, T, px, F, X, pick, sayBy, lines, snd, amb, calmStands, follow, place, party, roam, DN, YV,
    CC, DC, NT, footY, shadeBoxes, camelRide, sunFight, dreamOne, death13Brain, dream2Spec,
  } = P;

  // o 由工厂传：只有剧情路线显式传 o.trial = false（原来的队伍 / 台词 / 赢后演出全保留）；
  // 其余情况队伍由试炼统一设置，这里只布景 + 打这一场，不演台词
  async function death(S, o = {}) {
    const story = o.trial === false;
    if (story) S.party(['kakyoin'], { leader: 'kakyoin' });
    await M.scene(S, 'dream_ch6', st => { st.state = Object.assign({}, st.state, { checker: 0, dark: 0 }); }, DC('arrive')[0], story ? 'kakyoin' : null);
    if (story) {
      await S.summon('kakyoin');
      await lines(S, [['death13', 'LALI-HO？……那、那是什么？！'], ['kakyoin', '这次，我带着法皇进入了梦。']]);
      S.mark('b13b_death13');
    }
    let boss = null;
    await M.objectFight(S, o.wrap ? o.wrap(dream2Spec()) : dream2Spec(), c => {
      // 重试复原：换梦计时、塌缩、背景 checker / dark 全部归零
      c.data.room = 0; c.data.tRoom = 0; c.data.collapse = false;
      G.S.state('checker', 0); G.S.state('dark', 0);
      boss = c.data.boss = c.spawn({ cid: 'death13', boss: true, hp: 1000, x: 230, y: 160 });
      // 引擎 K.death13 的 brain 写死了漂移 104 px；梦境塌缩后要改成 100–220（±60）、放水时横扫前多一拍。
      //   这属于引擎改动（不在本章可改范围），这里按同一套节拍覆盖一份，规划方改进引擎后可以删掉。
      if (c.data.boss) c.data.boss.brain = death13Brain;
      // 塌缩的黑边：两边各 60 px 的黑色虚空，边缘抖 1 px
      M.pixel('dream_void', P => {
        const d = c.data;
        if (!d.collapse) return;
        const j = Math.floor(c.t * 12) % 2;
        px.rect(P, 0, 0, 60 + j, P.h, '#0a0612', .85);
        px.rect(P, P.w - 60 - j, 0, 60 + j, P.h, '#0a0612', .85);
      });
      M.ui(S, g => M.hud(g, ['J 三下第三下铺触须网，缠住它再打', c.data.collapse ? '梦在塌缩：别站到黑暗里！' : '四拍「LA」之后镰刀横扫：L 挡 / K 闪']));
      c.on('hit', info => { if (info.t === c.boss && info.move && info.move.tag === 'net') c.boss.rootT = .5; });
    });
    // 6-14 赢：触须缠满死神13 → 面具裂开 → 淡出
    //   （boss 打完会被引擎收掉 remove，但坐标还在，特效照它最后的位置放）
    if (boss && story) {
      // 法皇的丝线从花京院手上缠到死神13身上（绿色触须特效 + 音效）
      const me = S.actor('kakyoin') || boss;
      S.fx('tendrils', { pts: [[[me.x, me.y - 24], [boss.x - 10, boss.y - 30]], [[me.x, me.y - 20], [boss.x + 8, boss.y - 22]]], colour: '#50e890', grow: .3, wiggle: 1 }, { life: 1.2 });
      snd('hiero_tentacle', 'vine', { vol: .7 });
      await S.say('kakyoin', '梦里也好，现实也好——法皇之绿，捆住它！');
      S.fx('crack', { x: boss.x, y: boss.y - 30, size: 20 });
      await S.fadeOut(.4);
    }
    S.state('checker', 0); S.state('dark', 0);
  }
  // 6-14 第 1 步：篝火边召出法皇、入睡（挑战入口从梦二开始，所以单独拿出来）
  async function campSleep(S) {
    // 四个人都在场（夜营刚结束），花京院站起来走到空着的那块石凳坐下再召法皇
    party(S, 'kakyoin');
    const seats = NT('seats');
    const me = place(S, 'kakyoin', seats[3][0], footY('camp_ch6', seats[3][1]), 1);
    if (me) { me.z = 0; S.pose(me, 'sit'); }
    for (const [cid, at, f] of [['jotaro', seats[0], 1], ['joseph', seats[1], -1], ['polnareff', seats[2], -1]]) {
      const a = place(S, cid, at[0], footY('camp_ch6', at[1]), f);
      if (a) { a.z = 0; S.pose(a, 'sit'); }
    }
    await S.say('kakyoin', '法皇之绿……这一次，跟我一起睡。');
    await S.summon('kakyoin');
    await S.fadeOut(.6);
    // 淡出以后才解除坐姿：不然进梦的地图时 hold 还在，队长动不了
    if (me) S.unpose(me);
  }

  // ================================================================ 沙漠边（desert_ch6）：车换骆驼
  async function desertArrive(S) {
    party(S);
    // 新背景把车画进底图了（导出过 shade 框就算新背景），旧背景才摆车道具
    const bgCar = !!shadeBoxes();
    await M.scene(S, 'desert_ch6', st => {
      st.state = Object.assign({}, st.state, { heat: 0, dusk: 0 });
      const [kx, ky] = DN('skull'), [cx2, cy2] = DN('car'), [dx2] = DN('dome');
      // 顺序按 x 排：平沙地 160 → 牛头骨 210 → 骆驼 250（出口紧跟在旁边）→ 车 38（只是闲聊，放最后）。
      //   测试器按这个顺序挨个走过去按 E，出口前面不留长距离，免得半路「盲按」把出口记成已完成。
      st.hotspots = [
        // 平沙地（6-03 新）：太阳战的伏笔。E 是旁白，U 按队长分两句，两句都算「看见了」→ ch6DomeHint（不必须）
        Object.assign(M.hot('flat_sand', dx2, '平沙地', ['detail', 'peek'], '',
          async s => s.say(null, '地平线前的一小块平沙地。'),
          async (s, h, p) => {
            s.flags.ch6DomeHint = true;
            if (p.cid === 'kakyoin') await s.say('kakyoin', '触须伸过去之前……沙子的反光，晃了一下。');
            else await s.say('jotaro', '……这块沙地的后沿，直得像用尺子画的。');
          }), { y: footY('desert_ch6', 150) }),
        M.hot('skull', kx, '牛头骨', ['nensha'], '', async (s, h, p) => sayBy(s, p, { joseph: '……沙漠里的标志。前面的路，不好走啊。', _: '被太阳晒白的牛头骨。' }),
          async s => { await s.photo({ frames: [0, 1, 2], hold: 1 }); await s.say('joseph', '念写……照片上只有沙子。太阳太亮了，什么都看不清。'); }, footY('desert_ch6', ky)),
        X.hot('ch6_desert_rose', kx + 16, footY('desert_ch6', ky + 2), { look: ['detail'], found: async s => s.say('jotaro', '……沙里有东西。石头开成了花的样子。') }),
        // 出口不挂替身调查标签：U 在这里没用，挂了只会让人多跑几趟 U
        Object.assign(M.exit('camels', DN('camels')[0][0], '骆驼（出发）', 'ch6Ride'), { tags: [] }),
        M.hot('car', cx2 + 8, '车', [], '', async (s, h, p) => sayBy(s, p, { joseph: '车就留在这里，有人会来取。……这次一点都没撞坏！', _: '众人开来的车，停在沙漠边上。' }), null, footY('desert_ch6', cy2)),
      ];
      st.onLook = async (S2, p) => S2.say(p.cid, T.by(p, { jotaro: '……热。', _: '……太阳太亮了，看不清远处。' }));
    }, DN('arrive')[0], 'jotaro');
    S.location('arabia');
    const camels = DN('camels').map(([x, y], i) => M.prop(S, 'camel', x, footY('desert_ch6', y), { id: 'wait_camel' + i }));
    if (!bgCar) M.prop(S, 'car', DN('car')[0], footY('desert_ch6', DN('car')[1]), { id: 'parked_car' });
    await lines(S, [['joseph', '阿拉伯沙漠！车开不进去了，从这里开始换骆驼。'], ['joseph', '这回用骆驼，绝对不会坠机！'], ['polnareff', '……骆驼也会摔的吧？'], ['kakyoin', '水和地图都备好了。天黑之前，要赶到下一片绿洲。']]);
    T.memberTalk({
      joseph: async s => s.say('joseph', pick('c6deJo', ['骆驼可是沙漠之舟！', '帽子戴好，正午的太阳会把人晒晕。'])),
      kakyoin: async s => s.say('kakyoin', pick('c6deKa', ['这么大的沙漠……连一只鸟都没有。', '脚印一会儿就被风吹平了。'])),
      polnareff: async s => s.say('polnareff', pick('c6dePo', ['热死了……我的发胶要化了。', '骆驼在冲我吐口水！'])),
      jotaro: async s => s.say('jotaro', pick('c6deJt', ['……热。', '……'])),
    });
    follow();
    T.goal(S, { x: DN('camels')[0][0], y: footY('desert_ch6', DN('camels')[0][1]), h: 56, label: '骆驼', delay: 40, every: 20, done: () => !!F().ch6Ride, text: '骆驼在等着出发。' });
    await roam(S, 'ch6Ride', '沙漠边：E 调查，U 替身调查；走到骆驼旁边按 E 出发。', 8);
    for (const c2 of camels) if (c2) c2.remove = true;
  }
  async function sunScene(S) {
    calmStands();
    await S.wait(.4);
    // 6-05 站位：骆驼趴下、众人下来；队长在 @ride_end，另外三人在岩石 3 的阴影里
    const re = DN('ride_end'), r3 = DN('rocks')[2];
    place(S, S.player.cid, re[0], footY('desert_ch6', re[1]), 1);
    place(S, 'joseph', r3[0] - 4, footY('desert_ch6', r3[1]), 1);
    place(S, 'polnareff', r3[0] + 14, footY('desert_ch6', r3[1]), 1);
    place(S, 'kakyoin', r3[0] + 30, footY('desert_ch6', r3[1]), 1);
    S.sfx('sting_shock', .6);
    await lines(S, [['joseph', '……怎么回事？温度一下子升上去了！'], ['kakyoin', '太阳……没有落下。天上有两个太阳！'], ['jotaro', '附近一定有人在操纵。……看反光。']]);
    // 6-03 调查过平沙地：承太郎多一句（主线不加条件，只多一句伏笔回收）
    if (F().ch6DomeHint) await S.say('jotaro', '……还有刚才那块直得古怪的沙地。');
    S.state('heat', 1);
    S.mark('b12_sun');
    await sunFight(S);
    // 6-07 阿拉伯·法兹：碎掉的穹顶里蹲着一个人（分镜 s10 现成）——全篇最短的 Boss 战，喜剧收尾
    //   @dome2.x − 160 = 370 超出地图，所以镜头推到最右（穹顶落在屏幕 x 210）
    const dome = DN('dome2');
    S.camera(320);
    const guy = S.exists('scene:s10_sunguy') ? S.spawn('scene:s10_sunguy', dome[0], dome[1] + 5, { id: 'sunguy', team: 'npc' }) : null;
    S.sfx('glass_break'); S.shake(2, .3); await S.wait(.6);
    S.sfxText('ギクッ!', { x: 320, y: 140 });
    if (guy) S.word('！？', guy);
    S.nameCard('arabiafats');
    await S.wait(.5);
    await lines(S, [['arabiafats', '等、等一下！我只是……在这里乘凉——'], ['jotaro', '……乘凉？']]);
    // 反色冲击帧 + 法兹倒地 + 大字「saiki」（s10_sunguy 只有 2 帧待机，倒地用旋转演）
    S.sfx('punch_heavy', .7); S.impact(); S.shake(2, .25);
    if (guy) await S.animate(.3, k => { guy.rot = -1.2 * k; });
    S.title('saiki');
    S.camera(null);
    await lines(S, [['polnareff', '就这？……一个躲在镜子里的家伙？'], ['joseph', '哈哈哈哈！被两颗石子打倒的替身使者！'], ['jotaro', '……走吧。']]);
    if (guy) guy.remove = true;
    S.state('heat', 0); S.state('dusk', 1);
    await S.say(null, '傍晚。驼铃声里，四个人继续往西。');
  }

  // ================================================================ 亚普林村（village_ch6，yaprin_village 640 宽）
  //   自由走动：骆驼栏（纪念品驼铃）、杂货摊、小孩、抱婴儿的妇人（托付）、井、小清真寺、卖飞机的商人（砍价买塞斯纳）；
  //   两件事都办完，塞斯纳的停机位才出现登机点。
  async function bargainPlane(S) {
    const say = t => S.say('npc_townsfolk', t, { name: '卖飞机的商人', actor: S.actor('plane_merchant') });
    if (F().ch6PlaneBought) {
      // 买过以后：第一句看加没加油（脚本 6-09「已买」，只有一句 ⟳）
      await say(F().ch6Fuel ? '塞斯纳已经加满油了，随时能飞。' : '油泵在铁皮棚下面，油要自己加。');
      await say('飞的时候小心沙暴！');
      return;
    }
    await say('这架塞斯纳？……五千。一分都不能少。');
    let price = 5000;
    const r1 = await S.choice(['太贵了！', '五千就五千'], '跟商人谈价钱');
    if (r1 === 0) { price -= 500; await say('那……四千五？'); } else { await S.say('joseph', '……我、我还是再想想。'); price -= 200; await say('爽快！那就四千八。'); }
    const r2 = await S.choice([F().ch6Baby ? '这孩子病了，要赶去城里看医生' : '我们在赶时间，有人在等我们', '我可是房地产大亨！'], '跟商人谈价钱');
    if (r2 === 0) { price -= 1000; await say(F().ch6Baby ? '……孩子？唉，那就再便宜一千。' : '……谁不赶时间呢。好吧，便宜一千。'); }
    else { price += 1000; await say('大亨？那就……再加一千！'); await S.say('joseph', 'OH MY GOD！嘴快了！'); }
    const r3 = await S.choice(['再加上四头骆驼', '照价付清'], '跟商人谈价钱');
    if (r3 === 0) { price -= 1500; await say('四头骆驼？……好骆驼！成交！'); } else await say('爽快最好！成交！');
    S.sfx('coin', .6);
    F().ch6PlaneBought = true; F().ch6PlanePrice = price;
    await S.say('joseph', price <= 2500 ? '哈哈哈！' + price + '！做生意，我可是专业的！' : price + '……算了，反正 SPW 财团会报销。');
    await lines(S, [['joseph', '那么，飞机我来开！'], ['polnareff', '不行。'], ['kakyoin', '不行。'], ['jotaro', '……不行。'], ['joseph', '……可是除了我，没人会开啊。']]);
    await say('对了，油要自己加。泵在铁皮棚下面。');
  }
  // M.scene 进图前会清空 props / npcs / hotspots，所以这一套必须当 M.scene 的 setup 传进去
  // 加油小游戏的状态：进行中（on）、压中的拍数（画油量条用）。结果落在 F().ch6Fuel
  const fuel = { on: false, hits: 0, total: 8 };
  // 油量条：铁皮棚上方一个 18×4 的框，压中几拍填几格（1 拍 2 px）
  function fuelBar(P) {
    if (!fuel.on && !F().ch6Fuel) return;
    const x = Math.round(YV('hangar')[0] - 20 - (G.cam.x || 0)), y = 104;
    px.rect(P, x, y, 18, 4, '#1a1020', .8);
    const w = Math.round(16 * Math.min(1, fuel.hits / fuel.total));
    if (w > 0) px.rect(P, x + 1, y + 1, w, 2, '#ffd257', .95);
  }
  // 手摇泵加油（6-09 新）：跟着 8 拍压 J，压中 ≥ 6 拍算加满
  async function pumpFuel(S, p) {
    await S.say(p.cid, T.by(p, { jotaro: '……压就行了？', joseph: '手摇泵！年轻的时候我可是压过不少！',
      kakyoin: '跟着节奏压，油才不会打空。', polnareff: '交给我！我的手臂可是练过的！' }));
    fuel.on = true; fuel.hits = 0;
    // 每一拍压中都补一声油泵声：引擎的节拍 QTE 只在命中时放 pop，这里看着 notesState 另外数
    let done = false;
    T.every(.04, () => {
      const q = G.ui && G.ui.qte;
      if (!q || q.type !== 'rhythm' || !q.notesState) return;
      const n = q.notesState.filter(v => v === 1).length;
      if (n > fuel.hits) { fuel.hits = n; snd('pump', null, { vol: .4 }); }
    }, () => done);
    const r = await S.rhythm({ label: '跟着节拍压油泵（J）', notes: [0.6, 1.15, 1.7, 2.25, 2.8, 3.35, 3.9, 4.45], window: .16, pass: .6 });
    done = true;
    fuel.on = false;
    const full = !!(r && r.total && r.hits >= r.total * .6);
    if (full) fuel.hits = fuel.total;
    F().ch6Fuel = full ? 'full' : 'half';
    if (full) await S.say('joseph', '满了！这下飞到哪儿都不怕！');
    else { await S.say('joseph', '……只加了一半。算了，够飞了吧？'); await S.say('polnareff', '“够飞了吧”这几个字，我听着就害怕。'); }
  }
  function setupVillage(st) {
    const [mx, my] = YV('mother'), [kx, ky] = YV('kids'), [ex, ey] = YV('merchant'), [px2, py2] = YV('camel_pen');
    // 村民只当“画面上的人”摆着，不挂 talk：跟着队长走的伙伴也有 talk，找最近可搭话对象时
    //   （world.findNear）伙伴会抢在村民前面，E 就变成跟伙伴闲聊、买飞机/托付婴儿的旗标永远设不上。
    //   所以三个村民的 E 交互放在下面的调查点上（坐标和名字都与村民一致，玩家看不出区别）。
    st.npcs = [
      T.npc('npc_villager_f', 'baby_mother', mx, footY('village_ch6', my), { facing: -1, label: '抱着婴儿的妇人', name: '妇人' }),
      T.npc('npc_kid', 'village_kid', kx, footY('village_ch6', ky), { facing: 1, label: '村里的小孩', name: '小孩' }),
      T.npc('npc_townsfolk', 'plane_merchant', ex, footY('village_ch6', ey), { facing: -1, label: '卖飞机的商人', name: '商人' }),
    ];
    const talkMother = async (S, h, p) => {
      const say = t => S.say('npc_villager_f', t, { name: '妇人', actor: S.actor('baby_mother') });
      if (F().ch6Baby) { await say('拜托你们了……城里的医生会照顾他的。'); return; }
      await say('几位要穿过沙漠？……这孩子病了，村里没有医生。求求你们，带他去城里吧。');
      const c = await S.choice(['交给我们吧', '……我们路上很危险'], '妇人抱着婴儿');
      if (c !== 0) await S.say('kakyoin', '……路上很危险。可是，也不能丢下一个生病的孩子。');
      await S.say('joseph', '交给我们吧。SPW 的人在城里，会照顾好他的。');
      F().ch6Baby = true; S.sfx('sparkle', .4);
      await say('谢谢……谢谢你们。');
    };
    const H = (id, k, label, tags, use, look, o = {}) => { const v = YV(k); return Object.assign(M.hot(id, v[0], label, tags, '', use, look, footY('village_ch6', v[1] + 8)), { ly: v[1] - 30 }, o); };
    // 调查点按 x 从小到大排（骆驼栏 80 → 登机 585）：测试器是按这个顺序挨个走过去按 E 的，
    //   每一步都在 2.5 s 内走得到，才不会在半路「盲按」把关键调查点记成已完成（那样买飞机/加油就再也按不到了）。
    st.hotspots = [
      H('camel_pen', 'camel_pen', '骆驼栏', [], async (S, h, p) => sayBy(S, p, { joseph: '骆驼们一边嚼草一边看着我们……是在嘲笑我吗？', polnareff: '离它远点，它会吐口水！', _: '木栏里趴着两头骆驼，慢吞吞地嚼着草。' })),
      X.hot('ch6_camel_bell', px2 + 20, footY('village_ch6', py2 + 8), { label: '草堆里的铜铃' }),
      H('stall', 'stall', '杂货摊', [], async (S, h, p) => sayBy(S, p, { kakyoin: '水罐、布匹、椰枣……樱桃果然没有。', _: '草席棚下摆着水罐和布匹。' })),
      // 三个村民的 E 交互（见上面 st.npcs 的注释）：位置、名字都和站着的人对齐
      M.hot('kid', kx, '村里的小孩', [], '', async (S, h, p) => S.say('npc_kid', pick('c6kid', ['那个婴儿……有时候会自己笑。我的妹妹可不会那样笑。', '你们是开飞机来的吗？……不是？那你们要开飞机走？']), { name: '小孩', actor: S.actor('village_kid') }), null, footY('village_ch6', ky)),
      Object.assign(M.hot('mother', mx, '抱着婴儿的妇人', [], '', talkMother, null, footY('village_ch6', my)), { ly: my - 26 }),
      H('well', 'well', '井', [], async (S, h, p) => { S.sfx('splash', .3); await sayBy(S, p, { joseph: '这口井是真的有水。……第5章那个镇子，我到现在还发毛。', _: '石砌的井台，木架上吊着水桶。' }); }),
      H('mosque', 'mosque', '小清真寺', [], async (S, h, p) => sayBy(S, p, { kakyoin: '土坯的宣礼塔……傍晚会有人上去唱经吧。', _: '土坯砌成的小清真寺。' }), null, { ly: YV('mosque')[1] + 10, y: footY('village_ch6', 156) }),
      M.hot('merchant', ex, '卖飞机的商人', [], '', (S, h, p) => bargainPlane(S), null, footY('village_ch6', ey)),
      // 铁皮棚：买飞机之前不出现（调查点按顺序只按一次，先亮着就会被提前按掉、加不上油）。
      //   买完以后出现：没加油 → 加油小游戏；加过 → 一句收尾
      H('hangar', 'hangar', '铁皮棚', [], async (S, h, p) => {
        if (F().ch6Fuel) { await S.say(null, '油泵上还滴着汽油。'); return; }
        await pumpFuel(S, p);
      }, null, { cond: () => !!F().ch6PlaneBought }),
      // 登机：飞机买好、加过油、婴儿托付好以后才出现（测试器和真人都按出现的顺序走）。
      //   出口不挂替身调查标签：U 调查在这里没用，挂了只会让人多跑几趟 U。
      Object.assign(M.exit('cessna', YV('cessna')[0], '塞斯纳（登机）', 'ch6Plane'), { y: footY('village_ch6', YV('cessna')[1]), tags: [],
        cond: () => !!(F().ch6PlaneBought && F().ch6Baby && F().ch6Fuel) }),
      // 婴儿：承太郎 U「刚才对我笑了一下」、花京院 U「摇篮里有一把小镰刀的玩具？」（伏笔）
      Object.assign(M.hot('baby', mx + 18, '婴儿', ['detail', 'peek'], '', async (S, h, p) => sayBy(S, p, { joseph: '小家伙睡得真香。', polnareff: '照顾小孩我很拿手！……大概。', _: '婴儿在妇人怀里睡着。' }),
        async (S, h, p) => {
          if (p.cid === 'kakyoin') { F().ch6Scythe = true; await S.say('kakyoin', '……婴儿的手里，攥着一把小镰刀的玩具？'); }
          else if (p.cid === 'jotaro') await S.say('jotaro', '……这婴儿，刚才对我笑了一下。');
          else await S.say(p.cid, '睡得很香。');
        }, footY('village_ch6', my)), { ly: my - 26 }),
    ];
    st.onLook = async (S, p) => S.say(p.cid, T.by(p, { kakyoin: '……村子很安静。这里没有替身使者的气息。', _: '……一个普通的小村子。' }));
  }
  async function village(S) {
    calmStands(); party(S);
    await M.scene(S, 'village_ch6', setupVillage, YV('arrive')[0] + 20, 'jotaro');
    S.location('yaprin');
    // 加油槽每次进村都从头显示（本章只来一次，重进也不会残留半格）
    fuel.on = false; fuel.hits = F().ch6Fuel ? fuel.total : 0;
    M.pixel('fuel_gauge', fuelBar);
    const cessna = M.prop(S, 'cessna', YV('cessna')[0], footY('village_ch6', YV('cessna')[1] - 4), { id: 'yaprin_cessna' });
    if (cessna) cessna.frozen = 0;
    await lines(S, [['joseph', '第二十天。亚普林村……从这里坐小飞机，一口气穿过沙漠！'], ['kakyoin', '先去找卖飞机的人吧。']]);
    T.memberTalk({
      joseph: async s => s.say('joseph', pick('c6viJo', ['飞机我来开！……你们那是什么眼神？', '这次的飞机，我一定好好开。'])),
      kakyoin: async s => s.say('kakyoin', pick('c6viKa', ['……那个婴儿，我总觉得在哪里见过。', '这村子的井水，很甜。'])),
      polnareff: async s => s.say('polnareff', pick('c6viPo', ['总算有屋顶了！', '要坐乔斯达先生开的飞机……我先去祈祷一下。'])),
      jotaro: async s => s.say('jotaro', pick('c6viJt', ['……', '……别让老头子开。'])),
    });
    follow();
    const [ex, ey] = YV('merchant'), [hx, hy] = YV('hangar'), [mx2, my2] = YV('mother');
    const bought = () => !!F().ch6PlaneBought;
    // 4 个箭头按脚本的顺序出现：买飞机 → 加油 → 妇人 → 登机
    T.goal(S, { x: ex, y: footY('village_ch6', ey), h: 56, label: '买飞机', delay: 50, every: 25, done: bought, text: '去找卖飞机的商人。' });
    T.goal(S, { x: hx, y: footY('village_ch6', hy), h: 56, label: '加油', when: bought, delay: 10, every: 25, done: () => !!F().ch6Fuel, text: '油泵在铁皮棚下面。' });
    T.goal(S, { x: mx2, y: footY('village_ch6', my2), h: 56, label: '妇人', when: () => bought() && !F().ch6Baby, delay: 30, every: 25, done: () => !!F().ch6Baby, text: '村里有人在找去城里的飞机。' });
    T.goal(S, { x: YV('cessna')[0], y: footY('village_ch6', YV('cessna')[1]), h: 56, label: '登机', delay: 10, every: 25,
      when: () => !!(F().ch6PlaneBought && F().ch6Fuel && F().ch6Baby), done: () => !!F().ch6Plane, text: '飞机准备好了。' });
    await roam(S, 'ch6Plane', '亚普林村：E 搭话、调查；买飞机、加满油、接上婴儿以后去塞斯纳登机。', 10);
  }

  // ================================================================ 塞斯纳机舱（cessna_ch6）
  //  6-10 / 6-12 坐姿：脚点 = 椅子框 seat_boxes / cockpit_seats 的中心、y = 地板 153、z = 0（sit 的锚点在脚下，屁股自然落在坐垫上）
  function seatCrew(S) {
    const ck = CC('cockpit_seats'), sb = CC('seat_boxes');
    const seat = (cid, box) => {
      const a = place(S, cid, Math.round((box[0] + box[2]) / 2), 153, -1);
      if (a) { a.z = 0; S.pose(a, 'sit'); }
      return a;
    };
    seat('joseph', ck[0]); seat('jotaro', ck[1]); seat('polnareff', sb[0]); seat('kakyoin', sb[1]);
    const bb = CC('baby');
    return M.prop(S, 'baby_cradle', bb[0], footY('cessna_ch6', bb[1] + 6), { id: 'cabin_cradle' });
  }
  async function cessnaTakeoff(S) {
    party(S);
    await M.scene(S, 'cessna_ch6', st => { st.state = Object.assign({}, st.state, { alarm: 0, night: 0 }); }, CC('pilot')[0], 'joseph');
    seatCrew(S);
    S.sfx('plane_engine', .6); amb(S, 'plane_engine_loop', 'wind_loop', .2);
    await lines(S, [['joseph', '安全带都系好了吗？起飞！'], ['polnareff', '婴儿也带上？……好吧，照顾小孩我很拿手！'], ['kakyoin', '……对不起，我有点困。就眯一会儿。']]);
    S.shake(1, .4);
    await S.fadeOut(.5); await S.fadeIn(.3);
  }
  async function wakeCrash(S) {
    party(S, 'kakyoin');
    await M.scene(S, 'cessna_ch6', st => { st.state = Object.assign({}, st.state, { alarm: 0, night: 0 }); }, CC('seats')[1][0], 'kakyoin');
    seatCrew(S);
    const k = S.actor('kakyoin');
    if (k) S.pose(k, 'possessed');
    S.sfx('sting_shock', .6); S.shake(2, .3);
    await S.say(null, '——花京院的手臂上，刻着一行字：「BABY STAND」。');
    await lines(S, [['kakyoin', '是……是那个婴儿！他是替身使者！'], ['polnareff', '花京院，你做噩梦了！'], ['joseph', '按住他！别让他碰到操纵杆——']]);
    // 花京院醒过来，坐回椅子上（possessed 是站姿，直接 unpose 会变成站着）
    if (k) S.pose(k, 'sit');
    S.state('alarm', 1); S.sfx('sub_alarm', .5); S.shake(4, .8);
    await S.say('joseph', 'OH MY GOD！操纵杆——！');
    S.sfx('crash'); S.shake(6, .6);
    // 坠毁记录牌和后面两句都在 UI 层，黑幕（G.fadeA）画在 UI 层之上：先 fadeOut 再放牌，
    //   玩家看到的是几秒纯黑，牌子和台词全被盖住。所以这里不淡出，牌子直接盖在机舱上。
    await S.crash(3, 4);
    await S.say('joseph', '……这次是花京院的错！我的坠毁记录可是一直干干净净的！');
    // 6-12：油只加了一半的时候，波鲁纳雷夫多损一句
    await S.say('polnareff', F().ch6Fuel === 'half' ? '哪里干净了……油也只加了一半。' : '哪里干净了……');
    // 机舱戏到此为止：坐姿是 hold（换图不会解除），不解除的话下一张图队长一步都走不动。
    for (const cid of M.crew) { const a = S.actor(cid); if (a) S.unpose(a); }
  }

  // ================================================================ 夜营（camp_ch6，desert_night 640 宽）
  //   花京院当队长：和承太郎、乔瑟夫、波鲁纳雷夫都说过话（没人信他）以后，到篝火 E：召出法皇再睡。
  // 婴儿篮 U「偷看」（6-13 新，只演一次）
  async function peekBaby(s) {
    if (s.flags.ch6Peek) { await s.say('kakyoin', '……它不会再上当了。'); return; }
    s.flags.ch6Peek = true;
    const cr = NT('cradle');
    await s.say('kakyoin', '触须碰到篮子……');
    const baby = s.exists('mannish') ? s.spawn('mannish', cr[0], footY('camp_ch6', cr[1] - 2), { id: 'peek_baby', team: 'npc', name: '婴儿' }) : null;
    if (baby) {
      baby.standReact = false; baby.talk = null; baby.facing = 1;
      snd('baby_laugh', 'sparkle', { vol: .6 });
      await s.act(baby, 'laugh', { max: .8 });
    } else await s.wait(.8);
    await s.say('kakyoin', '——大家，看！它醒着，它在笑！');
    // 三个人一起回头；婴儿已经躺回去（道具移除，篮子照旧）
    for (const cid of ['jotaro', 'joseph', 'polnareff']) { const a = s.actor(cid); if (a) a.facing = cr[0] > a.x ? 1 : -1; }
    if (baby) baby.remove = true;
    await s.wait(.3);
    await s.say('polnareff', '……睡得正香啊。花京院，你也快去睡吧。');
    await s.say('kakyoin', '…………');
  }
  async function camp(S) {
    party(S, 'kakyoin');
    await M.scene(S, 'camp_ch6', st => {
      st.state = Object.assign({}, st.state, { dawn: 0 });
      const [fx, fy] = NT('campfire'), [wx, wy] = NT('wreck'), [cx3, cy3] = NT('cradle'), [tx, ty] = NT('tent');
      st.hotspots = [
        Object.assign(M.hot('sleep', fx, '篝火', ['life'], '带着替身入睡。', async s => {
          if ((s.flags.campTalk || 0) >= 3) s.flags.ch6Sleep = true;
          else await s.say('kakyoin', '……我不能再睡着了。先把事情告诉大家。');
        }), { y: footY('camp_ch6', fy) }),
        Object.assign(M.hot('cradle', cx3, '婴儿篮', ['peek'], '', async s => { snd('baby_laugh', 'sparkle', { vol: .5 }); await s.say('kakyoin', '……它在笑。就像什么都知道一样。'); },
          s => peekBaby(s)), { y: footY('camp_ch6', cy3) }),
        Object.assign(M.hot('tent', tx, '帐篷', [], '', async s => s.say('kakyoin', '临时搭的帐篷。今晚大家轮流守夜。')), { y: footY('camp_ch6', ty + 8) }),
        Object.assign(M.hot('wreck', wx, '坠毁的塞斯纳', [], '', async s => s.say('kakyoin', '机头扎进了沙里，螺旋桨也弯了。……大家都还活着，已经是奇迹了。')), { y: footY('camp_ch6', wy + 6) }),
        X.hot('ch6_altimeter', wx - 26, footY('camp_ch6', wy + 8), { label: '掉出来的仪表' }),
      ];
    }, NT('arrive')[0] + 40, 'kakyoin');
    // 兜底：进营地时把队长身上的姿势解除（上一场是机舱坐姿，hold 会跟着人换图），
    //   否则自由走动一开始就动不了，卡死在出生点。
    S.unpose(S.player);
    const cr = NT('cradle');
    M.prop(S, 'baby_cradle', cr[0], footY('camp_ch6', cr[1]), { id: 'camp_cradle' });
    // 篝火已经画在新背景里了（10-19 背景验收），不再补像素火
    const seats = NT('seats');
    // 石凳在背景里：脚点 = @seats[i]、sit 锚点在脚下（z = 0）；[2] 波鲁纳雷夫朝左（火的右前方）、[3] 空着给花京院
    for (const [cid, at, f] of [['jotaro', seats[0], 1], ['joseph', seats[1], -1], ['polnareff', seats[2], -1]]) {
      const a = place(S, cid, at[0], footY('camp_ch6', at[1]), f);
      if (a) { a.z = 0; S.pose(a, 'sit'); }
    }
    amb(S, 'fire_loop', 'wind_loop', .14);
    await lines(S, [['joseph', '……总之，今晚就在这里过夜。'], ['kakyoin', '（必须让大家相信……那个婴儿，就是替身使者。）']]);
    T.memberTalk(Object.fromEntries(['jotaro', 'joseph', 'polnareff'].map(cid => [cid, async s => {
      const key = 'camp_' + cid;
      if (!s.flags[key]) { s.flags[key] = true; s.flags.campTalk = (s.flags.campTalk || 0) + 1; }
      await s.say(cid, cid === 'jotaro' ? '……你手臂上的字，我看见了。你留下了记号——我相信你。'
        : cid === 'joseph' ? '花京院，别逞强。坠机吓到你了吧？今晚大家轮流守夜。'
          : '你又要睡？花京院！别吓我啊！……那个婴儿？哈哈，你是真累坏了。');
    }])));
    // 三个人都说过话以后，篝火才亮箭头
    T.goal(S, { x: NT('campfire')[0], y: footY('camp_ch6', NT('campfire')[1]), h: 44, label: '篝火', delay: 5, every: 20,
      when: () => (F().campTalk || 0) >= 3, done: () => !!F().ch6Sleep, text: '带着法皇入梦。' });
    await roam(S, 'ch6Sleep', '和三位伙伴说过话后，到篝火边按 E 入睡。', 10);
  }
  async function ending(S) {
    party(S, 'kakyoin');
    await M.scene(S, 'camp_ch6', st => { st.hotspots = []; st.state = Object.assign({}, st.state, { dawn: 1 }); }, NT('cradle')[0] - 30, 'kakyoin');
    S.state('dawn', 1);
    const cr = NT('cradle');
    const cradle = M.prop(S, 'baby_cradle', cr[0], footY('camp_ch6', cr[1]), { id: 'end_cradle' });
    const baby = S.exists('mannish') ? S.spawn('mannish', cr[0] + 2, footY('camp_ch6', cr[1] + 1), { id: 'baby_end', team: 'npc', name: '婴儿' }) : null;
    if (baby) { baby.standReact = false; baby.talk = null; S.pose(baby, 'cry'); }
    snd('baby_cry', 'sting_comedy', { vol: .5 });
    await S.say(null, '死神13 的面具碎了。婴儿哇哇大哭起来。');
    const seats = NT('seats');
    // 6-15：三个人还坐在原处（和 6-13 一样的坐姿）
    for (const [cid, at, f] of [['jotaro', seats[0], 1], ['joseph', seats[1], -1], ['polnareff', seats[2], -1]]) {
      const a = place(S, cid, at[0], footY('camp_ch6', at[1]), f);
      if (a) { a.z = 0; S.pose(a, 'sit'); }
    }
    await lines(S, [['polnareff', '……花京院？你一直在说梦话，现在又醒着发呆。'], ['kakyoin', '……没什么。只是做了一个很长的梦。']]);
    if (baby) S.unpose(baby);
    await lines(S, [['kakyoin', '……这孩子，交给 SPW 吧。'], ['jotaro', '……嗯。'], ['joseph', '天快亮了。SPW 的车，应该快到了。']]);
    if (baby) baby.remove = true;
    if (cradle) cradle.remove = true;
  }

  // ================================================================ 本章入口
  G.STORY.ch6 = async S => {
    T.resetCounters();
    for (const key of ['ch6Ride', 'ch6Plane', 'ch6PlaneBought', 'ch6PlanePrice', 'ch6Baby', 'ch6Scythe', 'ch6Sleep', 'campTalk', 'camp_jotaro', 'camp_joseph', 'camp_polnareff',
      'dreamKnife', 'engraved', 'ch6CamelFalls', 'ch6Fuel', 'ch6Peek', 'ch6DomeHint']) delete F()[key];
    await M.ensureBg('_ch6');
    party(S);
    await S.chapterCard('ch6');
    await S.setStage('map_ch6', { x: 100, y: 160, music: 'travel' });
    await S.route(['卡拉奇', '阿拉伯沙漠'], { vehicle: 'car', day: 17, left: 34, history: ['东京', '香港', '新加坡', '加尔各答', '瓦拉纳西', '卡拉奇'] });
    await desertArrive(S);
    await S.run(async s => { await camelRide(s); await sunScene(s); });
    await S.run(async s => { await s.setStage('map_ch6', { x: 100, y: 160, music: 'travel' }); await s.say(null, '第二十天。沙漠边缘的小村——亚普林。'); });
    await village(S);
    await S.run(async s => { await cessnaTakeoff(s); await dreamOne(s); await wakeCrash(s); });
    await camp(S);
    await S.run(async s => { await campSleep(s); await death(s, { trial: false, wrap: x => x }); await ending(s); });
    await M.end(S, 'ch6_complete');
  };

  // ================================================================ 单战入口（开发调参 G.DEV / 标题「挑战」）
  G.DEV = G.DEV || {};
  G.DEV.ch6Sun = async S => { await M.ensureBg('_ch6'); party(S); await M.scene(S, 'desert_ch6', null, 72, 'jotaro'); await S.run(async () => sunFight(S)); };
  // ================================================================ 星尘试炼关卡工厂（剧情 / 挑战 / 试炼共用同一份配置）
  //   梦二自带布景（场景状态复位）和开场 / 赢后演出；用 run 而不是 setup + spec，
  //   因为开场的出生点写在 M.objectFight 的 init 里，不能拆出去
  G.TRIAL_SRC['b13b_death13'] = {
    chapter: 'ch6', pack: '_ch6',
    run: async (S, o) => { await M.ensureBg('_ch6'); await S.run(async () => death(S, o)); },
  };
  G.DEV.ch6Death = async S => G.TRIAL_SRC['b13b_death13'].run(S, { trial: false, wrap: s => s });
  X.challenge({ id: 'b12_sun', chapter: 'ch6', title: 'VS 太阳（承太郎）', run: S => G.DEV.ch6Sun(S) });
  X.challenge({ id: 'b13b_death13', chapter: 'ch6', title: 'VS 死神13 · 梦二（花京院）', run: S => G.DEV.ch6Death(S) });
})();
