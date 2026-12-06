// prologue.js 按顺序拆成 5 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).prologue || (window.JOJO_PARTS.prologue = { links: [] });
  const {
    G, T, F, cnt, by, NAME_TOP, talkHolly6,
  } = P;
  // 后面几份里的名字，最后一份装完时接上。
  let talkNurse;
  P.links.push(() => ({
    talkNurse,
  } = P));

  function setupKujo6(S) {
    const st = G.STAGES.kujo_pro;
    st.props = [];
    st.npcs = [T().npc('holly', 'holly', 170, 160, { name: '荷莉', label: '荷莉', talk: talkHolly6 })];
    st.hotspots = [
      {
        id: 'tokonoma', x: 90, y: 150, ly: 100, r: 18, ry: 7, label: '壁龛挂轴',
        use: async (S, h, L) => S.say(L.cid, by(L, { jotaro: '……老妈挑的。', joseph: '富士山。Holly 的品味随她妈妈。', avdol: '好画。山的气很稳。' })),
      },
      {
        id: 'furin', x: 214, y: 152, ly: 40, r: 16, label: '风铃', tags: ['life'],
        use: async (S, h, L) => S.say(L.cid, by(L, { jotaro: '叮叮响。', joseph: '日本的夏天声音。', _: '……风铃。' })),
        look: async (S, h, L) => S.say('avdol', '风铃后面……躲着一只壁虎。生命探测不会说谎。'),
      },
      {
        id: 'garden', x: 270, y: 152, ly: 120, r: 18, label: '庭院池塘', tags: ['detail'],
        use: async (S, h, L) => S.say(L.cid, by(L, { joseph: '锦鲤！真想钓一条。', avdol: '水很静。', _: '……池塘。' })),
        look: async (S) => S.say('jotaro', '池子里第三条锦鲤，尾巴缺了一块。……没事干的时候我会数。'),
      },
      {
        id: 'teatable', x: 90, y: 174, ly: 156, r: 18, ry: 7, label: '矮桌茶具',
        use: async (S, h, L) => S.say(L.cid, by(L, { jotaro: '凉了。', joseph: '日本茶……苦，但我喜欢。', avdol: '乔斯达先生喝了三杯。' })),
      },
      {
        id: 'camera', x: 90, y: 162, ly: 146, r: 18, ry: 6, label: '拍立得相机', tags: ['nensha'], lookOnly: true,
        cameraAt: { x: 64, y: 150, z: 8 },
        use: async (S, h, L) => {
          if (L.cid === 'joseph') { F().p7 = true; return; }
          if (L.cid === 'avdol') { await S.say('avdol', '乔斯达先生的相机。……不，那是用来砸的。'); return; }
          await S.say('jotaro', '外公带来的拍立得。');
          S.hint('换成乔瑟夫试试（Q）', 4);
        },
        look: async () => { F().p7 = true; },
      },
    ];
    st.onLook = async (S, L) => {
      if (L.cid === 'joseph') { await S.say('joseph', '念写？好啊——'); F().p7 = true; return; }
      if (L.cid === 'avdol') { await S.say('avdol', '这座房子里有四个……不，五个生命。还有一只壁虎。'); return; }
      await S.say(L.cid, by(L, { jotaro: '……这家里只有老妈的东西。', _: '……' }));
    };
    st.triggers = [];
  }

  // ================================================================ 序-7 念写（照分镜 s03 0–10.33）
  async function nensha(S) {
    const jo = S.actor('joseph'), jt = S.actor('jotaro'), av = S.actor('avdol');
    S.hint(null);
    S.setLeader('jotaro', { force: true, silent: true });
    S.music('ominous', 0.6);
    // 站位：乔瑟夫在矮桌旁，承太郎、阿布德尔在右边
    await Promise.all([
      S.walk(jo, 104, 160, { speed: 80 }),
      S.walk(jt, 190, 164, { speed: 80 }),
      av ? S.walk(av, 244, 158, { speed: 80 }) : Promise.resolve(),
    ]);
    S.face(jo, -1); S.face(jt, jo); if (av) S.face(av, jo);
    S.pose(jo, 'camera');
    S.emote(jt, '？', 1.2);
    S.sfx('pop', 0.6);
    await S.say('joseph', '看好了！');
    // 1.71–1.77 六根紫色藤蔓从手臂爆出；隐者之紫替身卡；手刀劈相机
    S.face(jo, -1);
    for (let i = 0; i < 6; i++) {
      G.defer(i * 0.012, () => S.fx('vines', { x0: jo.x - 6, y0: jo.y - 28, x1: jo.x - 14 - i * 5, y1: jo.y - 46 - (i % 3) * 8, t1: 0.3, colour: 'purple', strands: 1, seed: i }, { life: 1.2 }));
    }
    S.sfx('vine', 0.9);
    S.standCard('hermit', { side: 'right' });
    S.cue('sting_reveal');
    await S.wait(0.5);
    S.fx('crack', { x: 64, y: 140, size: 18 });
    S.fx('hit_spark', { x: 64, y: 140, size: 14, accent: '#d0a0ff' });
    S.fx('shockwave', { x: 64, y: 142, r_max: 30, width: 2 });
    S.impact('invert');
    S.sfxText('バキッ!!', { wx: 64, wy: 150, wz: 30 }, { dur: 0.9, jitter: 2 });
    S.sfx('crash', 0.8); S.sfx('punch', { seed: 0, vol: 0.8 });
    const cam = (G.world.stage.actors || []).find((a) => a.cid === 'prop:camera');
    if (cam) cam.remove = true;
    S.mark('pro_camera_chop');
    await S.wait(0.35);
    S.sfx('camera_shutter');
    // 空白相片飞向镜头
    T().floater(S, 'scene:s03_photo_blank', 64, 150, { z: 12, rise: 40, dur: 0.6, dx: 60 });
    S.sfx('zoom', 0.8);
    await S.wait(0.6);
    S.unpose(jo);
    // 3.58–6.42 menace 底上相片显影：DIO 背影、回头的红眼、颈后星形胎记
    //   照片 16×20、中心锚点：×5 放在 y 68，整张都在底部对话框（世界 y 136 起）上面
    const ph = T().insert(S, {
      bg: 'menace', colours: ['#3a1040', '#12061a'],
      parts: [{ kind: 'sprite', cid: 'prop:photo', anim: 'idle', frame: 0, x: 160, y: 68, scale: 5 }],
    });
    S.mark('pro_photo');
    await S.say('joseph', '我的替身能把远处的景象“写”进照片里。这叫念写。');
    S.sfx('heartbeat', 0.8);
    ph.parts[0].frame = 1;
    await S.wait(0.8);
    S.sfx('heartbeat', 0.9);
    ph.parts[0].frame = 2;
    S.cue('sting_shock');
    S.fx('glint', { x: 167, y: 54, size: 10 }, { space: 'canvas', tag: 'insert' });
    await S.wait(0.6);
    await S.say('jotaro', '……这家伙是谁。');
    await S.say('joseph', 'DIO夺走了我祖父乔纳森的身体！', { expr: 'grave' });
    await S.say('joseph', '将近一百年前，他和我祖父一起沉进了大海。四年前，他的棺材被人从大西洋里捞了上来。', { expr: 'grave' });
    ph.close();
    await S.say('avdol', '他的头，接在乔纳森的身体上。所以乔斯达家的人，都被他牵着醒了过来。', { expr: 'grave' });
    await S.say('joseph', '承太郎，你脖子后面，是不是有一颗星形的胎记？');
    // 6.42–10.33 承太郎脸部特写转愤怒 → 背影回头，颈后胎记闪光，ゴゴゴ ×4
    const cu = await T().closeup4(S, { cid: 'jotaro', expr: 'normal', bg: 'menace', colours: ['#2a1a50', '#0a0418'], hold: true, impact: false });
    await S.wait(0.5);
    cu.parts[0].expr = 'angry';
    S.shake(1, 0.2);
    await S.wait(0.6);
    cu.close();
    const back = T().insert(S, { bg: 'menace', colours: ['#2a1a50', '#0a0418'], parts: [{ kind: 'sprite', cid: 'scene:s03_jotaro_back', anim: 'idle', frame: 0, x: 160, y: 178, scale: 3 }] });
    const mm = S.menacing({ x: 520, y: 140, n: 4, seed: 4 });
    S.sfx('menacing4', 0.8);
    G.defer(0.4, () => { back.parts[0].frame = 1; S.fx('glint', { x: 150, y: 62, size: 9 }, { space: 'canvas', tag: 'insert' }); });
    G.defer(0.9, () => { back.parts[0].frame = 2; S.fx('glint', { x: 150, y: 62, size: 9 }, { space: 'canvas', tag: 'insert' }); });
    S.mark('pro_birthmark');
    await S.say('jotaro', '……乔斯达家的宿命吗。');
    mm.stop();
    back.close();
    await S.say('jotaro', '……相机碎了。');
    await S.say('joseph', '念写一次就得砸一台，相机钱可不便宜……回头记在 SPW 财团的账上！');
    // 夜：同一张地图换夜景 2 s → 黑场中央一双发光的眼睛 → 第二天早上
    await S.setStage('kujo_pro', { bg: 'kujo_house_night', x: 190, y: 164, music: null });
    S.stopMusic(1.0);
    await S.wait(2.0);
    await S.fadeOut(0.6);
    const eyes = T().show(S, { bg: 'black', parts: [{ kind: 'sprite', cid: 'scene:s11_eyes', anim: 'idle', frame: 0, x: 160, y: 92, scale: 2 }] });
    G.fadeA = 0;
    G.defer(1.2, () => { eyes.parts[0].frame = 1; G.defer(0.12, () => { eyes.parts[0].frame = 0; }); });
    S.sfx('heartbeat', 0.5);
    await S.narrate('那天夜里，远在某处，有一双眼睛睁开了。', { pos: 'bottom' });
    eyes.close();
    G.fadeA = 1;
    await S.narrate('第二天早上', { pos: 'center', onBlack: true, auto: 1.5 });
  }

  // ================================================================ 序-8 上学路（自由，只有承太郎）：坡顶小路 → 长石阶 → 序-8b → 校门
  //   用户 2026-10-09 晚：“对话里说是有楼梯，但这里并没有真正做一个下楼梯的场景……在动漫里确实是在一个下楼梯的场景触发的”。
  //   新地图 stairs_pro（背景 school_stairs，640 宽）：坡顶小路 x < 184，20 级石阶往右下走到 x 404 的人行道。
  //   纵深带固定 y 150–160，人站在台阶上的高度 = z（坡顶 80，每级低 4 px，人行道 0），背景 anchors.stairs 是同一组数。
  //   走到第 8 级（anchors.trip_x）→ 序-8b 绊倒、滚下去；之后往右走到头（x ≥ 600）去学校 → school_pro（校门）→ 走进校门 → 序-9
  const STAIRS = { x0: 184, run: 11, rise: 4, n: 20, top: 80 };
  const stairsGeo = () => {
    const st = G.world.stage, a = st && st.id === 'stairs_pro' && st.anchors && st.anchors.stairs;
    return a || (G.D && G.D.bg && G.D.bg.school_stairs && G.D.bg.school_stairs.anchors.stairs) || STAIRS;
  };
  const stairsAnchor = (k, dflt) => (G.D && G.D.bg && G.D.bg.school_stairs && G.D.bg.school_stairs.anchors[k]) || dflt;
  // 台阶面离人行道多高（= 人的 z）：和 tools\bg_new\school_stairs.py 的 height() 一个算法
  function stairZ(x) {
    const s = stairsGeo();
    if (x < s.x0) return s.top;
    const i = Math.floor((x - s.x0) / s.run);
    return i >= s.n ? 0 : s.top - s.rise * (i + 1);
  }
  const isWalker = (a) => typeof a.cid === 'string' && !/^(prop|scene):/.test(a.cid);
  // 每帧按 x 给台阶上的人（承太郎、两个女生、花京院）设高度；影子不用引擎的（引擎把影子画在纵深线上，人在坡顶时会落到石垣上），
  //   改由下面的 stairShadows 画在脚下那一级台阶上。剧情自己摆高度时（滚下台阶）给人设 mem.stairManual
  function stairsTick() {
    T().tick(() => {
      const st = G.world.stage;
      if (!st || st.id !== 'stairs_pro') return true;
      for (const a of st.actors) {
        if (a.remove || !isWalker(a) || a.mem.stairManual) continue;
        a.z = stairZ(a.x);
        a.shadow = false;
      }
      return false;
    });
  }
  const stairShadows = {
    type: 'custom', id: 'stair_shadows', x: 0, y: 0, depth: -1,
    draw(g, ox, oy) {
      const st = G.world.stage;
      if (!st || st.id !== 'stairs_pro') return;
      g.fillStyle = 'rgba(28,22,40,0.30)';
      for (const a of st.actors) {
        if (a.remove || !a.visible || a.alpha <= 0.3 || !isWalker(a)) continue;
        const x = Math.round(a.x + ox), y = Math.round(a.y - stairZ(a.x) + oy);
        g.fillRect(x - 6, y - 1, 13, 2); g.fillRect(x - 4, y - 2, 9, 1); g.fillRect(x - 4, y + 1, 9, 1);
      }
    },
  };
  function setupStairs(S) {
    const st = G.STAGES.stairs_pro;
    st.props = [stairShadows];
    st.npcs = [
      T().npc(S.cid('npc_student_f_a', 'scene:s09_woman'), 'girlA', 34, 154, { facing: 1, name: '女生A', label: '女生A', talk: talkGirlA }),
      T().npc(S.cid('npc_student_f_b', 'scene:s09_woman'), 'girlB', 22, 158, { facing: 1, name: '女生B', label: '女生B', talk: talkGirlB }),
    ];
    // 调查点的 y 在纵深带里（选中范围按脚底算），ly = 标签画在东西上面（坡顶的东西要减掉台阶高度 80）
    st.hotspots = [
      { id: 'sakura', x: 92, y: 155, ly: 22, r: 16, label: '樱花树', use: async (S2) => S2.say('jotaro', '……春天了。') },
      {
        id: 'view', x: 166, y: 155, ly: 44, r: 16, label: '远处的学校', tags: ['detail'],
        use: async (S2) => S2.say('jotaro', '学校就在下面。……这段石阶，一天走两趟。'),
        look: async (S2) => S2.say('jotaro', '……石阶下面，有个人一直站着往这边看。'),
      },
      { id: 'mirror', x: 432, y: 155, ly: 92, r: 14, label: '转角镜', use: async (S2) => S2.say('jotaro', '镜子里映着整条石阶。') },
    ];
    st.onLook = async (S2) => S2.say('jotaro', '……樱花。全是普通人。');
    st.triggers = [
      { id: 'trip', x0: stairsAnchor('trip_x', 265), x1: 404, run: async (S2) => { await stairsFall(S2); } },
      { id: 'to_school', x0: 600, x1: 999, cond: () => !!F().p8b, run: async () => { F().p8c = true; } },
    ];
  }
  // 校门（序-8 后半）：从石阶那边走过来，走进校门（门口那一段往上走）= 去保健室
  function setupSchool(S) {
    const st = G.STAGES.school_pro;
    st.props = [];
    const boyCid = S.cid('npc_student_m', 'npc_student_f_b', 'scene:s09_man');
    st.npcs = [
      T().npc(boyCid, 'boy', 300, 152, { facing: -1, name: '男生', label: '男生', talk: talkBoy }),
    ];
    st.hotspots = [
      { id: 'gate_plaque', x: 200, y: 146, ly: 120, r: 16, label: '校名牌', use: async (S) => S.say('jotaro', '门牌被樱花挡住了。……无所谓。') },
      { id: 'sakura', x: 150, y: 146, ly: 100, r: 16, label: '樱花树', use: async (S) => S.say('jotaro', '……春天了。') },
      { id: 'gate', x: 282, y: 146, ly: 128, r: 12, label: '铁门', use: async (S) => S.say('jotaro', '迟到也无所谓。') },
    ];
    st.onLook = async (S) => S.say('jotaro', '……樱花。全是普通人。');
    // 校门开着的那一段（门柱 x 206–262，右边半扇铁门关着）：走到门口再往上走（y ≤ 145）就进去了
    st.triggers = [
      { id: 'to_infirmary', x0: 212, x1: 258, y0: 0, y1: 145, cond: () => !!F().p8b, run: async () => { F().p9go = true; } },
    ];
  }
  async function talkGirlA(S, me) {
    const n = cnt('girlA');
    if (n % 2 === 1) {
      await T().say(S, me, 'JoJo！今天也好帅！');
      await S.say('jotaro', '……吵死了。');
      T().floater(S, 'scene:s02_heart', me.x, me.y + 0.5, { z: 44, rise: 14, dur: 1.2 });
      await T().say(S, me, '被他骂了～');
    } else {
      await T().say(S, me, 'JoJo，书包我帮你拿吧？');
      await S.say('jotaro', '不用。');
    }
  }
  async function talkGirlB(S, me) {
    const n = cnt('girlB');
    if (n % 2 === 1) await T().say(S, me, '听说昨天转来一个新同学，好像叫……花京院？');
    else await T().say(S, me, '他一直站在石阶下面往这边看，有点吓人呢。');
  }
  async function talkBoy(S, me) {
    const n = cnt('boy');
    if (n % 2 === 1) {
      if (me.atlas && me.atlas.has && me.atlas.has('bow')) S.act(me, 'bow');
      await T().say(S, me, '空、空条同学早！');
      await S.say('jotaro', '……嗯。');
    } else await T().say(S, me, '今天第一节是体育……啊，你肯定不上。');
  }
  // 序-8b 石阶上的“意外”（用户 2026-10-09：动漫里是在下楼梯时出的事）：再往下迈一级，脚边一根细细的绿线闪一下（法皇的触须，
  //   只亮 4 帧）→ 一脚踩空，顺着石阶一路磕下去（空中“受击”、落在台阶上趴一下，每下“咚”一声扬灰）→ 摔在人行道上
  //   → 镜头推近：左膝的裤子划开一道口子（不画血）→ 花京院从学校那边走过来递纸巾。两个女生留在台阶上面尖叫
  //   原著（Wiki 核过）：下楼梯时被绊倒、左膝划破、花京院递纸巾
  async function stairsFall(S) {
    const p = S.player, s = stairsGeo();
    S.hint(null);
    const girls = ['girlA', 'girlB'].map((id) => S.actor(id)).filter(Boolean);
    for (const g of girls) { g.follow = null; g.paused = false; g.state = 'idle'; g.play(g.idleAnim || 'idle'); }
    // 再往下迈一级（站到那一级踏面的中间）
    const i0 = G.clamp(Math.floor((p.x - s.x0) / s.run), 0, s.n - 1);
    const xStep = s.x0 + Math.min(s.n - 1, i0 + 1) * s.run + Math.floor(s.run / 2);
    if (Math.abs(p.x - xStep) > 1) await S.walk(p, xStep, p.y, { speed: 40 });
    S.face(p, 1);
    const zy = p.y - stairZ(p.x);
    S.fx('tendrils', { pts: [[p.x - 12, zy - 1], [p.x + 2, zy - 2], [p.x + 14, zy - 1]], colour: '#50e890', wiggle: 0.5 }, { life: 4 / 60 + 0.02 });
    await S.wait(0.07);
    // 踩空：往前栽，一路磕到人行道（每下滚过 3 级左右）
    p.mem.stairManual = true;
    S.sfx('whoosh', { vol: 0.5, rate: 1.5 });
    const land = stairsAnchor('bottom', [418, 156]);
    const xs = [xStep + 30, xStep + 64, xStep + 100, land[0]].map((x) => Math.min(x, land[0]));
    let x0 = p.x;
    for (let k = 0; k < xs.length; k++) {
      const x1 = xs[k], last = k === xs.length - 1;
      if (x1 <= x0) continue;
      p.rot = 0.35;
      S.pose(p, 'hurt');
      if (k === 1) S.mark('pro_stairs_tumble');
      await S.arc(p, x1, p.y, last ? 7 : 10, last ? 0.24 : 0.22, { z1: stairZ(x1), spin: 0.5, anim: 'hurt' });
      p.rot = 0;
      S.pose(p, 'down');
      p.z = stairZ(x1);
      S.sfx('thud', last ? 0.95 : 0.7);
      S.fx('dust', { x: x1, y: p.y - p.z, n: last ? 10 : 6, speed: last ? 60 : 40 });
      S.shake(last ? 2.5 : 1.2, last ? 0.25 : 0.12);
      if (!last) await S.wait(0.06);
      x0 = x1;
    }
    p.mem.stairManual = false;
    S.mark('pro_stairs_landed');
    // 台阶上面的两个女生（在镜头外）尖叫
    for (const g of girls) S.emote(g, '！', 1.0);
    if (girls[0]) await T().say(S, girls[0], 'JoJo——！');
    await S.wait(0.3);
    S.unpose(p);
    S.face(p, 1);
    // 镜头推近：左膝的裤子划开一道口子（不画血）——膝盖上画一道浅色的口子，只在这一段
    const st = G.world.stage;
    const slit = { type: 'custom', id: 'knee_slit', x: 0, y: 0, depth: p.y + 0.6, draw(g, ox, oy) {
      const pl = G.world.player; if (!pl) return;
      const f = pl.facing < 0 ? -1 : 1, x = Math.round(pl.x + 4 * f + ox), y = Math.round(pl.y - pl.z - 9 + oy);
      g.fillStyle = '#141830'; g.fillRect(x - 2, y - 1, 5, 1); g.fillRect(x - 2, y + 1, 5, 1);
      g.fillStyle = '#f0c4a0'; g.fillRect(x - 1, y, 3, 1);
    } };
    if (st) st.props.push(slit);
    await S.zoom(2.4, p.x + 3, p.y - 14, 0.3);
    S.mark('pro_knee_slit');
    await S.say(null, '左膝的裤子被划开了一道口子。');
    await S.zoom(1, null, null, 0.3);
    if (st) st.props = st.props.filter((q) => q !== slit);
    // 花京院从学校那边（右边）走过来
    const kak = S.spawn('kakyoin', 620, 155, { id: 'kakyoin_s', facing: -1 });
    await S.walk(kak, land[0] + 28, 155, { speed: 55 });
    S.nameCard('kakyoin', { y: NAME_TOP });
    await S.say('kakyoin', '你没事吧？膝盖划破了。……用这个擦一下吧。', { actor: kak });
    const tissue = T().prop(S, 'tissue', kak.x - 6, 155.5, { id: 'tissue_hand', z: 26 });
    if (tissue) { S.mark('pro_stairs_tissue'); await S.arc(tissue, p.x + 4, 155.5, 6, 0.35, { z1: 26 }); tissue.remove = true; }
    S.sfx('pop', 0.5);
    await S.say('jotaro', '……你是谁。');
    await S.say('kakyoin', '花京院典明。昨天刚转来。', { actor: kak });
    await S.walk(kak, 640, 155, { speed: 45 });
    kak.remove = true;
    await S.say('jotaro', '……刚才那一下，不是我自己绊倒的。');
    F().p8b = true;
    T().goal(S, { x: 612, y: 155, label: '学校', every: 15, done: () => !!F().p8c, text: '去保健室包扎一下（往右走，去学校）' });
  }
  // 跟着承太郎走的 NPC：承太郎转身朝她们走过去（56 px 内）就站住，好让人搭话；走开 80 px 以上再跟上
  function followersPause(S, list, stop) {
    T().tick(() => {
      if (stop()) return true;
      const p = S.player;
      if (!p) return false;
      for (const [id, slot] of list) {
        const g = S.actor(id);
        if (!g || g.remove) continue;
        const dx = g.x - p.x, d = Math.abs(dx) + Math.abs(g.y - p.y) * 0.5;
        if (g.follow && d < 56 && Math.sign(dx) === p.facing) {
          g.follow = null; g.paused = true; g.state = 'idle'; g.play(g.idleAnim || 'idle'); g.facing = dx > 0 ? -1 : 1;
        } else if (!g.follow && g.paused && d > 80 && !S.busy) {
          g.paused = false; S.follow(g, 'player'); g.followSlot = slot;
        }
      }
      return false;
    });
  }

  // ================================================================ 序-9 保健室（自由 → 纸巾字条 → 校医被操纵 → QTE）
  function setupInfirmary(S) {
    const st = G.STAGES.infirmary_pro;
    st.props = [];
    st.npcs = [
      T().npc(S.cid('npc_nurse', 'npc_student_f_b', 'scene:s09_woman'), 'nurse', 230, 156, { facing: -1, name: '校医', label: '校医', talk: talkNurse,
        onStand: async (S2, me) => { S2.emote(me, '……', 1.4); await T().say(S2, me, '……'); } }),
      T().npc(S.cid('npc_student_f_a', 'scene:s09_woman'), 'girlC', 90, 150, { facing: 1, name: '女生C', label: '女生C', talk: talkGirlC }),
    ];
    st.hotspots = [
      { id: 'cabinet', x: 263, y: 152, ly: 90, r: 16, label: '药柜', use: async (S) => S.say('jotaro', '消毒水、绷带……一切正常。') },
      { id: 'door', x: 299, y: 154, ly: 92, r: 12, label: '门', use: async (S) => S.say('jotaro', '……包扎完再走。') },
      {
        id: 'window', x: 180, y: 152, ly: 64, r: 16, label: '窗', tags: ['detail'],
        use: async (S) => S.say('jotaro', '窗外是樱花。'),
        look: async (S) => S.say('jotaro', '窗外的树上……有一根绿色的线，一直连到楼上。'),
      },
      { id: 'curtain', x: 48, y: 152, ly: 110, r: 14, label: '布帘', use: async (S) => S.say('jotaro', '白色的布帘。') },
      {
        // 纸巾是承太郎身上的调查点：坐到床边以后才出现（E / U 都行）
        id: 'tissue', x: 130, y: 156, r: 22, ry: 14, label: '纸巾', tags: ['detail'], cond: () => !!F().sat && !F().noteRead,
        use: async (S) => { F().noteRead = true; },
        look: async (S) => { F().noteRead = true; },
      },
    ];
    st.onLook = async (S) => S.say('jotaro', '……老师的影子，有一点绿。');
    st.triggers = [];
  }
  async function talkGirlC(S, me) {
    const n = cnt('girlC');
    if (n % 2 === 1) await T().say(S, me, 'JoJo 也来保健室？……今天运气真好～');
    else await T().say(S, me, '老师今天好像怪怪的，一直不说话。');
  }

  Object.assign(P, {
    setupKujo6, nensha, STAIRS, stairZ, stairsTick, setupStairs, setupSchool, followersPause,
    setupInfirmary,
  });
})();
