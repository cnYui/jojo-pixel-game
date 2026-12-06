// ch11.js 按顺序拆成 3 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch11 || (window.JOJO_PARTS.ch11 = { links: [] });
  const {
    G, W, T, L, F, X, TEAM_B, lines, snd, footY, IL, HL, TW, party, soulLight, mansionArrive, menace,
    mansionExplore, corridorWalk, trapdoor, race, baseball, gameRoomExplore, labyrinth, gaon,
    STORY_RUN, creamHiddenSpec,
  } = P;

  async function creamHidden(S, o = STORY_RUN) {
    S.mark('ch11_cream_hidden');
    await S.fight(o.wrap(creamHiddenSpec(S, o)));
  }

  // ================================================================ 11-12 阳光（b26c_sunlight）
  //   段 3 瓦尼拉是「实体」：站着挨打（不再 evade），HP 800。打到 400 以下演伊奇的牺牲（只一次），
  //   光柱开后只有两种赢法：J3 把他击退进光柱 18 px 内，或者他在光柱 40 px 内时按 U 阳光飞踢。
  //   注意别把「光柱前打不中」写成 evade —— 那样血根本掉不下来，400 永远不会到，这一段会死锁。
  async function creamSun(S, o = STORY_RUN) {
    S.mark('ch11_cream_sun');
    const bc = HL('beam_center')[0];
    // 伊奇灵魂上升是一块**整屏插入**（灵魂演出里有说明）：战斗结束后必须由我们自己收掉，
    //   否则黑底会压在战后台词上。soulH 存着那块插入，soulPending 记「伊奇死了但演出还没播」。
    const soulH = { view: null };
    let soulPending = false;
    // 试炼里波鲁纳雷夫只当队长时才给阳光飞踢（当 AI 队友不塞剧情专用 U）；剧情里他一直是队长。
    const lead = G.world && G.world.player ? G.world.player.cid : null;
    await S.fight(o.wrap({
      id: 'b26c_sunlight', lead: 'polnareff', swap: false, allies: ['iggy'], bench: 'hide',
      finish: o.trial ? 'ko' : 'none',
      arena: [12, 308], vs: 'cream', music: 'battle', losable: true, par: 80,
      // 试炼去 minHp，血打光即胜（finish 'ko'）；剧情仍靠光柱 / 阳光飞踢收尾。
      waves: [[Object.assign({ cid: 'vanilla', kit: 'e_vanilla', boss: true, hp: 800,
        x: G.clamp(bc - 66, 24, 296), y: footY('hall_ch11', HL('beam_center')[1]) }, o.trial ? {} : { minHp: 1 })]],
      kitOverride: !o.trial || lead === 'polnareff' ? { polnareff: { special: { name: '阳光飞踢', need: 0, prompt: '他靠近阳光了！按 U 飞踢！',
        window: c => !!(c.data.beam && c.boss && Math.abs(c.boss.x - bc) <= (c.assist ? 60 : 40)),
        run: async (S2, p, c) => {
          const d = c.data, e = c.boss;
          if (!e) return;
          snd('heat_beam', 'fire_burst'); S2.fx('fire_burst', { x: e.x, y: e.y - 20, n: 18 });
          e.stunT = 1.2; S2.shake(3, .3); d.sunWin = true;
          // 飞踢把他踢进光柱（不是打掉血）：位置一进 18 px 就判定胜利
          e.x = bc; c.end();
        } } } } : {},
      onWave(s, n, es, attempt, c) {
        const d = c.data;
        const gone = !!F().ch11IggyGone;   // 伊奇事件只演一次：重试时光柱直接开着
        Object.assign(d, { beam: gone ? 1 : 0, breach: gone ? 1 : 0, kicked: false, sunWin: false, j3Until: 0 });
        S.state('beam', d.beam); S.state('breach', d.breach);
        S.hint(gone ? '伊奇留下的光……把他推进去！'
          : o.trial ? '先把他打到 400 以下：阳光会照进来' : '先把他打到 400 以下：伊奇会撞开墙壁', 10);
        G.MID.ui(S, (g, t, fight) => {
          if (!fight) return;
          L.hud(g, [d.beam ? '光柱开了：J3 把他击退进光柱，或按 U 阳光飞踢' : '先逼出他的吸血鬼本性',
            d.beam ? '靠近阳光时按 U' : '他站着挨打，别停']);
        });
      },
      tick(c, dt) {
        const d = c.data, e = c.boss;
        if (!e) return;
        // HP ≤ 400：光柱打开（伊奇牺牲的演出只在剧情里放；试炼不删队友、不播灵魂上升）
        if (!d.beam && e.hp <= 400) {
          d.breach = 1; d.beam = 1; S.state('breach', 1); S.state('beam', 1);
          snd('glass_break'); S.shake(3, .3);
          S.fx('burst', { x: HL('breach')[0], y: HL('breach')[1], n: 22 });
          // 瓦尼拉被震退到光柱左边，硬直 1 s（脚本：震退到 x 238）
          e.x = Math.min(bc - 36, 238); e.stunT = 1;
          if (!o.trial) {
            if (!F().ch11IggyGone) {
              F().ch11IggyGone = true;
              // 脚本：被打断的腿会复原 → 波鲁纳雷夫先喊破他是吸血鬼，伊奇再牺牲
              S.bark('polnareff', '腿又复原了……他已经是吸血鬼！', { dur: 2 });
              const ig = G.party.get('iggy');
              if (ig) { ig.visible = true; ig.x = HL('breach')[0] - 20; ig.y = footY('hall_ch11', 160); ig.play('bite'); }
              S.bark('polnareff', '伊奇——！！', { dur: 2 });
              // 伊奇之死：灵魂上升（不画伤口）
              //   1 s 后画面可能已经因为「赢法一 / 赢法二」结束了（把瓦尼拉推进光柱只要一下），
              //   所以先看战斗还在不在：已经结束就记一笔，等 after 之后由剧情自己 await 补放，
              //   绝对不能让这块插入活到战后（否则 35_story_c11_sun_kick 那种整屏黑就是这么来的）。
              G.defer(1.0, () => { if (W.fight === c) soulLight(S, 'iggy', 1.2, soulH); else soulPending = true; });
              G.defer(2.4, () => { const a = G.party.get('iggy'); if (a) { a.visible = false; S.leave('iggy', { look: 'gray' }); } });
            } else S.bark('polnareff', '伊奇留下的光……把他推进去！', { dur: 2 });
          }
        }
        // 赢法一：他在光柱 18 px 内（被 J3 击退进去）
        if (d.beam && Math.abs(e.x - bc) < 18) c.end();
        // 赢法二：剧情里血被 minHp 卡在 1 时收尾；试炼改成打光血（finish 'ko'，不在这里提前结束）
        if (!o.trial && e.hp <= 1) c.end();
      },
      after: async (S2) => {
        S2.insertUI(null); S2.state('beam', 1);
        // 灵魂演出如果还开着，先收掉：战后要回到大厅本体，不能让黑底继续盖着
        if (soulH.view) { soulH.view.close(); soulH.view = null; soulPending = true; }
      },
      testHint: c => ({ beam: c.data.beam, breach: c.data.breach, iggyGone: !!F().ch11IggyGone,
        bossX: c.boss ? Math.round(c.boss.x) : null, j3Until: c.data.j3Until || 0, sunWin: !!c.data.sunWin }),
    }));
    // 胜利：他被推进光柱 → 化灰（shatter 染深灰 + 灰往上飘，不画血）
    const bx = HL('beam_center')[0], by = footY('hall_ch11', HL('beam_center')[1]);
    S.fx('shatter', { src: 'vanilla', logical: 'idle', x: bx, y: by - 20, pieces: 26, dur: 1.1, tint_to: '#3a3030' });
    snd('glass_break', null, { vol: .7 });
    await S.wait(.6);
    // 伊奇的灵魂上升如果在战斗里没来得及播（战斗结束得太快），在这里补放一次，播完再说话
    if (soulPending) { soulPending = false; await soulLight(S, 'iggy', 1.2); }
    if (!o.trial) await S.say('polnareff', '你那么想变成 DIO 那样的吸血鬼？……那就好好晒晒太阳吧！');
  }

  // 星尘试炼：b26b（300，探头窗口）→ b26c（800，去 minHp）两段连打。
  //   剧情里 b26b 前有阿布德尔的过场（gaon），b26c 后接两只灵魂（twoSouls）；试炼只保留两场战斗，
  //   台本和伊奇牺牲都在 spec 里按 trial 跳过。
  const CreamSrc = {
    chapter: 'ch11', pack: '_ch11',
    setup: async S => {
      await G.MID.ensureBg('_ch11');
      S.state('breach', 1); S.state('beam', 1);
    },
    run: async (S, o) => {
      // 剧情入口自己已经换过图（staged），试炼/单独进关才在这里布景
      if (!o.staged) await S.setStage('hall_ch11', { x: HL('pillar_a')[0] + 10, y: footY('hall_ch11', HL('pillar_a')[1]), music: 'battle' });
      await CreamSrc.setup(S);
      await creamHidden(S, o);
      await creamSun(S, o);
    },
  };

  // ================================================================ 11-13 两个人的灵魂
  async function twoSouls(S) {
    party(S, ['jotaro', 'joseph', 'kakyoin', 'polnareff'], 'jotaro', ['avdol', 'iggy']);
    await S.setStage('hall_ch11', { x: HL('pillar_a')[0] + 10, y: footY('hall_ch11', HL('pillar_a')[1]), music: 'sad' });
    S.state('breach', 1); S.state('beam', 1);
    // 光柱里两个人的 idle 往上飘 20 px 并渐隐
    const bx = HL('beam_center')[0], by = footY('hall_ch11', HL('beam_center')[1]);
    const av = S.spawn('avdol', bx - 8, by, { id: 'ch11_avdol_ghost', hold: true, shadow: false, standReact: false });
    const ig = S.spawn('iggy', bx + 8, by, { id: 'ch11_iggy_ghost', hold: true, shadow: false, standReact: false });
    S.animate(2.2, k => {
      if (av) { av.z = 20 * k; av.alpha = 1 - k; }
      if (ig) { ig.z = 20 * k; ig.alpha = 1 - k; }
    });
    await lines(S, [['polnareff', '阿布德尔……伊奇……'], ['jotaro', '……他们替我们开了路。']]);
    await S.wait(1.6);
    if (av) av.remove = true;
    if (ig) ig.remove = true;
    await S.say('polnareff', '我一定……会给你们一个交代。');
  }

  // ================================================================ 11-14 大厅（自由走动）
  function setupHall() {
    const st = G.STAGES.hall_ch11;
    st.props = []; st.npcs = []; st.hotspots = []; st.triggers = []; st.onLook = null;
    st.state = Object.assign({}, st.state, { breach: 1, beam: 1 });
    const beam = HL('beam_x'), stUp = HL('stairs_up'), po = HL('portrait');
    const H = (id, x, y, label, tags, use, look) => ({ id, x, y: footY('hall_ch11', y), r: 24, ry: 90, label, tags, use,
      look: look || (tags && tags.length ? use : undefined) });
    const all = ['detail', 'nensha', 'life', 'peek', 'cut', 'scent'];
    st.hotspots = [
      H('portrait', po[0], 164, '肖像画', all, async S => { await S.say(null, '画上的男人，笑得很安静。'); }),
      H('pillar_a', HL('pillar_a')[0], 164, '柱子', all, async S => { await S.say(null, '柱子上有一块被咬掉的缺口。'); }),
      H('pillar_b', HL('pillar_b')[0], 164, '柱子', all, async S => { await S.say(null, '柱子上有一块被咬掉的缺口。'); }),
      H('pillar_c', HL('pillar_c')[0], 164, '柱子', all, async S => { await S.say('polnareff', '阿布德尔就是在这里……'); }),
      H('beam', beam[0], beam[1], '光柱', all, async S => { await S.say(null, '阳光从破掉的天窗直直落下来。'); }),
      X.hot('ch11_last_gum', beam[0] - 30, footY('hall_ch11', beam[1]), {
        label: '光柱旁', r: 20, ry: 80, found: async S => S.say(null, '地上有一粒没拆开的咖啡味口香糖。') }),
      H('stairs', stUp[0] - 6, stUp[1], '楼梯（上楼）', [], async S => { F().ch11Stairs = true; }),
    ];
    st.onLook = async (S, p) => S.say(p ? p.cid : null, '……大厅里只剩下光。');
  }
  async function hallExplore(S) {
    setupHall();
    await S.setStage('hall_ch11', { x: HL('pillar_a')[0] + 10, y: footY('hall_ch11', HL('pillar_a')[1]), music: 'sad' });
    S.state('breach', 1); S.state('beam', 1);
    T.memberTalk({
      joseph: async S => S.say('joseph', '……上去吧。'),
      kakyoin: async S => S.say('kakyoin', '他们在看着我们。'),
    });
    S.free(true);
    S.hint('大厅：往右走，从楼梯上塔顶。', 9);
    T.goal(S, { x: HL('stairs_up')[0], y: footY('hall_ch11', HL('stairs_up')[1]), h: 56, label: '楼梯', delay: 40, every: 22,
      done: () => !!F().ch11Stairs, text: 'DIO 就在上面。' });
    await S.until(() => !!F().ch11Stairs && !S.busy);
    S.free(false);
    S.insertUI(null);
  }

  // ================================================================ 11-15 塔顶 · 努凯萨克
  async function towerMeet(S) {
    party(S, ['jotaro', 'joseph', 'kakyoin', 'polnareff'], 'jotaro', ['avdol', 'iggy']);
    await S.setStage('tower_ch11', { x: TW('arrive')[0], y: footY('tower_ch11', TW('arrive')[1]), music: 'ominous' });
    S.state('night', 0);
    S.location('dio_mansion');
    await lines(S, [['joseph', '……就是这里了。'], ['kakyoin', '太阳还没落。'], ['polnareff', 'DIO 在哪儿？']]);
    // 努凯萨克背对着站在楼梯平台上
    const land = TW('landing');
    const nk = S.spawn('nukesaku', land[0], footY('tower_ch11', land[1]), { id: 'ch11_nukesaku', team: 'npc' });
    if (nk) { nk.facing = -1; nk.standReact = false; S.pose(nk, 'reverse'); }
    await S.say('polnareff', '喂，那边的女人——');
    await S.wait(.4);
    await S.choice(['搭话', '动手'], '楼梯上背对着的“女人”');
    await S.say('jotaro', '你的脸和身体……是反的！');
    if (nk) { S.unpose(nk); nk.facing = 1; }
    await S.nameCard('nukesaku');
    await S.say('nukesaku', '呜哇！被、被发现了！', { name: '努凯萨克' });
  }
  // 努凯萨克：200 HP 的搞笑热身，KO 收尾。战后带路台词在 spec 外，试炼不播。
  const NukesakuSrc = {
    chapter: 'ch11', pack: '_ch11',
    setup: async S => {
      await G.MID.ensureBg('_ch11');
      await S.setStage('tower_ch11', { x: TW('arrive')[0], y: footY('tower_ch11', TW('arrive')[1]), music: 'battle' });
    },
    spec: o => ({
      id: 'b27_nukesaku', lead: o.trial ? undefined : 'jotaro', swap: false, bench: 'hide', finish: 'ko',
      // 剧情原 par 30；试炼关卡表是 40，评分按试炼表走
      par: o.trial ? 40 : 30,
      arena: [20, 300], music: 'battle', losable: true,
      waves: [[{ cid: 'nukesaku', kit: 'e_nukesaku', boss: true, hp: 200, x: 235, y: footY('tower_ch11', 160) }]],
      onWave(s, n, es, attempt, c) {
        const e = c.boss; if (e) { e.facing = -1; e.name = '努凯萨克'; }
      },
      testHint: c => c.boss ? {
        bossHp: c.boss.hp,
        // 出招时 facing 会临时转向身体方向，mem.faceDir 保存的是稳定的“脸朝向”
        faceDir: c.boss.mem && c.boss.mem.faceDir != null ? c.boss.mem.faceDir : c.boss.facing,
        bodyDir: Math.sign(c.player.x - c.boss.x) || 1,
      } : { bossHp: 0, faceDir: 0, bodyDir: 0 },
    }),
  };
  async function nukesaku(S, o = STORY_RUN) {
    const nk = S.actor('ch11_nukesaku');
    if (nk) nk.remove = true;
    await S.fight(o.wrap(NukesakuSrc.spec(o)));
    if (!o.trial) {
      const nk2 = S.spawn('nukesaku', TW('landing')[0], footY('tower_ch11', TW('landing')[1]), { id: 'ch11_nukesaku2', team: 'npc' });
      if (nk2) { nk2.facing = -1; S.pose(nk2, 'down'); }
      await S.say('nukesaku', '我带路！主人就在棺材里！', { name: '努凯萨克' });
      if (nk2) nk2.remove = true;
    }
  }

  // ================================================================ 11-16 开棺
  async function coffin(S) {
    S.mark('ch11_coffin');
    snd('door');
    // 开棺：全黑 + 拟声字 → 空镜（棺材里只有一顶帽子）
    const v = T.show(S, { bg: 'black', draw(g, t) {
      if (t > .3 && t < 1.5) T.sprite(g, 'nukesaku', 'reverse', 0, 160, 168, { scale: 2, alpha: .9 });
    } });
    S.sfxText('ゴゴゴゴ', { x: 160, y: 60 });
    await S.wait(1.2);
    v.close();
    const co = TW('coffin');
    const box = T.prop(S, 'coffin', co[0], footY('tower_ch11', co[1]), { id: 'ch11_coffin' });
    if (box) T.setFrame(box, 2);
    await S.wait(.6);
    // 空镜：棺材里只有一顶帽子
    T.prop(S, 'hat', co[0], footY('tower_ch11', co[1]) - 6, { id: 'ch11_hat' });
    await S.say(null, '棺材里，只有一顶帽子。');
    // 日落：背景换夜
    S.state('night', 1);
    S.music('ominous');
    await S.say('dio', '……醒得正好。');
    await S.say('jotaro', 'DIO……！');
    S.mark('ch11_end');
    await S.tbc();
  }

  // ================================================================ 本章入口
  G.STORY.ch11 = async S => {
    T.resetCounters();
    for (const key of ['ch11Gate', 'ch11Trap', 'ch11GameOut', 'ch11Stairs', 'ch11IggyGone', 'ch11LabAssist',
      'baseballDelegated']) delete F()[key];
    await G.MID.ensureBg('_ch11');
    await S.run(async s => { await mansionArrive(s); await menace(s); });
    await mansionExplore(S);
    await corridorWalk(S);
    await S.run(async s => { await trapdoor(s); await race(s); await baseball(s); });
    await gameRoomExplore(S);
    await S.run(async s => { await labyrinth(s); await gaon(s); await creamHidden(s); await creamSun(s); await twoSouls(s); });
    await hallExplore(S);
    await S.run(async s => { await towerMeet(s); await nukesaku(s); await coffin(s); });
  };

  // ================================================================ 单战入口（开发调参 G.DEV / 标题「挑战」）
  G.DEV = G.DEV || {};
  G.DEV.ch11Sax = async S => {
    await G.MID.ensureBg('_ch11');
    party(S, TEAM_B, 'avdol');
    await S.setStage('illusion_ch11', { x: IL('arrive')[0] + 30, y: footY('illusion_ch11', IL('arrive')[1]), music: 'battle' });
    await S.run(async s => { await labyrinth(s); });
  };
  G.DEV.ch11Cream = async S => {
    await G.MID.ensureBg('_ch11');
    party(S, ['polnareff', 'iggy'], 'polnareff');
    await S.setStage('hall_ch11', { x: HL('pillar_a')[0] + 10, y: footY('hall_ch11', HL('pillar_a')[1]), music: 'battle' });
    S.state('breach', 1); S.state('beam', 1);
    await S.run(async s => { await CreamSrc.run(s, { trial: false, wrap: q => q, staged: true }); });
  };
  G.DEV.ch11Nukesaku = async S => {
    await G.MID.ensureBg('_ch11');
    party(S, ['jotaro', 'joseph', 'kakyoin', 'polnareff'], 'jotaro', ['avdol', 'iggy']);
    await NukesakuSrc.setup(S);
    await S.run(s => nukesaku(s));
  };
  X.challenge({ id: 'b25_tenoresax', chapter: 'ch11', title: 'VS 次中音萨克斯（阿布德尔 / 伊奇）', par: 45, run: S => G.DEV.ch11Sax(S) });
  X.challenge({ id: 'b26b_cream', chapter: 'ch11', title: 'VS 瓦尼拉·艾斯 · 虚空冲刺（波鲁纳雷夫）', par: 100, run: S => G.DEV.ch11Cream(S) });
  X.challenge({ id: 'b27_nukesaku', chapter: 'ch11', title: 'VS 努凯萨克（承太郎）', par: 40, run: S => G.DEV.ch11Nukesaku(S) });
  // 星尘试炼第 16、17 关
  G.TRIAL_SRC['b26b_cream'] = CreamSrc;
  G.TRIAL_SRC['b27_nukesaku'] = NukesakuSrc;
})();
