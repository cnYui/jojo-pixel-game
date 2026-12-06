// 序章　东京 / 替身之名（规划 §5.1；地图后缀 _pro）。整章流程：
//   序-0 篇章卡 → 序-1 牢房（过场）→ 序-2 牢房（自由：调查、J 亮替身、U 星之眼）→ 序-3 荷莉来接、乔瑟夫、阿布德尔
//   → 序-3b 掰铁栏、走出牢房 → 序-4 序1「阿布德尔的试探」（教学战 b00_avdol_test，6 步，在铁栏外的走廊打）→ 序-5「替身」大标题、压帽
//   → 序-6 空条家白天（自由：Q 换队长、每人的 U）→ 序-7 念写（DIO 的照片）→ 夜里的眼睛 → 第二天早上
//   → 序-8 上学路（自由，只有承太郎：坡顶小路 → 走下长石阶 stairs_pro）→ 序-8b 下石阶时被绊倒滚下去、花京院递纸巾
//   → 走到校门（school_pro）走进去 → 序-9 保健室（推门进去；纸巾字条、校医被操纵、两次按 L 的 QTE）
//   → 序-10 序2「被操纵的花京院」（b01_kakyoin，VS 卡）→ 序-11 欧拉终结、「胜负已分」、扛回家
//   → 序-12 空条家·肉芽 → 序-13 拔肉芽（QTE pluck）+ 乔瑟夫的波纹 → 序-14 荷莉病倒 → 序-15 卧室「50 天」
//   → 序-16 找 DIO 在哪（自由 / 解谜：承太郎 U 找到苍蝇；卡住保护 40 s 提示 / 70 s 替玩家做完）→ 序-17 决心、花京院入队
//   → 序-18 黄昏出发「目标——埃及！」→ To Be Continued
//   台词照规划 §5.1.1 的台词表（新写的大意，标了“分镜原句”的照用）；死亡、伤口按 D10 克制处理。
// prologue.js 按顺序拆成 5 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).prologue || (window.JOJO_PARTS.prologue = { links: [] });
  // 后面几份里的名字，最后一份装完时接上。
  let pipeBurst;
  P.links.push(() => ({
    pipeBurst,
  } = P));

  const G = window.G;
  const T = () => G.TPL;
  const F = () => G.flags;
  const now = () => (G.clk ? G.clk.world : 0);
  const cnt = (k) => (G.flags[k] = (G.flags[k] || 0) + 1);
  const by = (leader, map) => G.TPL.by(leader, map);
  const NAME_TOP = 24;          // 名牌放左上（UI y）：后面紧跟底部对话框时用
  const CARD_BELOW_HUD = 100;   // 开战前一刻放的左侧替身卡：放在战斗 HUD 队长面板（UI y 8–94）下面
  const LOC_BELOW_STRIP = 50;   // 多人自由走动的地图：地点卡放在左上队伍头像条（UI y 8–40）下面
  // 序1 在铁栏外的走廊打（用户 2026-10-09：开打时承太郎要从铁栏里出来）：场地、走廊纵深、阿布德尔 / 水管的位置
  const CORRIDOR = { arena: [88, 256], y: [150, 176] };
  const AVDOL_AT = [278, 164];
  const PIPE = [112, 151];

  // ================================================================ 序-1 / 序-2 牢房
  function jailNotes(S) {
    // 收音机按 daily 的拍子（0.4535 s）吐音符，一直到牢房这一段结束
    let k = 0;
    T().every(0.4535, () => { k++; T().floater(S, 'scene:s02_note', 224, 104.5, { z: 4, rise: 16, dur: 1.4, frame: k % 2, wave: 2 }); }, () => F().jailOut);
  }
  async function jailIntro(S) {
    const p = S.player;
    p.facing = 1;
    T().prop(S, 'scene:s02_stool', 137, 123.5, { id: 'stool' });
    S.pose(p, 'sit');
    jailNotes(S);
    S.zoom(1.14, 160, 100, 2.6);
    S.location('tokyo');
    S.sfx('footstep', { vol: 0.25, seed: 1 });
    G.defer(0.6, () => S.sfx('footstep', { vol: 0.2, seed: 2 }));
    await S.narrate('不良少年空条承太郎，赖在牢里不肯出来。', { pos: 'top' });
    await S.narrate('他说，自己被“恶灵”附身了。', { pos: 'top' });
    S.nameCard('jotaro');
    await S.zoom(1, null, null, 0.5);
    S.unpose(p);
    // 人物名牌（左下，2.6 s）和地点卡（左上）还在的时候先不出提示条：电脑上提示条在下面会压住名牌，手机上提示条在上面会压住地点卡
    G.defer(2.3, () => {
      const st = G.world.stage;
      if (st && st.id === 'jail_pro' && !F().jailReady && !Object.keys(jailSeen()).length)
        S.hint(`随便看看牢房（0 / ${JAIL_KEYS.length}）　E 调查　U 恶灵的眼睛　J 恶灵伸手`, 12);
    }, 'ui');
  }
  // ---------------------------------------------------------------- 序-2 牢房探索（用户 2026-10-09：别那么快进荷莉来接的剧情，让玩家在牢房里好好探索）
  //   能调查的 10 样东西，每样都有 E 调查 / U 用“恶灵”的眼睛看 / J 让“恶灵”伸手 的反应（灯泡只有 U / J）；
  //   调查满 JAIL_BED 样以后，去床上躺下（E）= 等人来；调查满 JAIL_AUTO 样会自己听见脚步声。
  //   不再有“2 样或 25 秒就进剧情”的倒计时；40 s 没有新发现给提示，满 JAIL_BED 样后给床的目标箭头。
  const JAIL_NAMES = { police: '狱警', pipe: '水管', tally: '「正」字', magazines: '杂志堆', bulb: '灯泡', poster: '海报',
    bars: '铁栏', window: '高窗', radio: '收音机', cans: '空罐子' };
  const JAIL_KEYS = Object.keys(JAIL_NAMES);
  const JAIL_BED = 4, JAIL_AUTO = 8;
  const BUNK = [150, 124];
  const jailSeen = () => F().jailSeen || (F().jailSeen = {});
  const jailN = () => Object.keys(jailSeen()).length;
  function discover(S, key) {
    const seen = jailSeen();
    if (!JAIL_NAMES[key] || seen[key]) return;
    seen[key] = 1;
    cnt('jailN');
    const n = jailN(), all = JAIL_KEYS.length;
    if (n >= JAIL_AUTO) { F().jailReady = true; F().jailAuto = true; return; }
    S.hint(`牢房 ${n} / ${all}` + (n >= JAIL_BED ? '　想等人来，就去床上躺下（E）' : '　E 调查　U 恶灵的眼睛　J 恶灵伸手'), 5);
  }
  // “恶灵”伸手去碰画面上 (x, sy) 处的东西（世界坐标；sy = 东西在画面上的高度，不是脚底线）。
  //   白金之星 reach 帧的手在锚点前方约 40 px、上方约 37 px：倒推替身站哪儿（dx 可以是负数 = 浮在承太郎身后，越过头顶去够）
  async function reachTo(S, x, sy) {
    const p = S.player, dir = x < p.x ? -1 : 1;
    S.face(p, dir);
    const dx = G.clamp(Math.abs(x - p.x) - 40, -46, 58), z = Math.round(G.clamp(p.y - 37 - sy, -42, 72));
    S.standAct(p, 'reach', { dx, z, hold: true });
    S.sfx('whoosh', { vol: 0.6, rate: 1.1 });
    await S.wait(0.32);
  }
  async function standBack(S) { await S.recall(S.player); }
  // 床：调查够了才躺得下（= 等人来）
  async function useBunk(S) {
    const n = jailN(), all = JAIL_KEYS.length;
    if (n < JAIL_BED) {
      await S.say('jotaro', '……还不困。');
      const left = JAIL_KEYS.filter((k) => !jailSeen()[k]).slice(0, 3).map((k) => JAIL_NAMES[k]);
      S.hint(`牢里还有东西可以看看（${n} / ${all}）：${left.join('、')}`, 6);
      return;
    }
    const p = S.player;
    await S.walk(p, BUNK[0], BUNK[1], { speed: 60 });
    S.face(p, 1);
    S.pose(p, 'sit');
    await S.say('jotaro', '……睡一会儿。');
    F().jailReady = true;
  }
  // 40 s 没有新发现：点两三样还没看过的；调查够了以后给床的目标箭头
  function jailHelp(S) {
    let lastN = jailN(), lastT = now(), goal = null;
    T().tick(() => {
      if (F().jailReady) { if (goal) goal.stop(); return true; }
      const n = jailN(), W = G.world;
      if (n !== lastN) { lastN = n; lastT = now(); }
      if (n >= JAIL_BED && !goal) {
        goal = T().goal(S, { x: BUNK[0], y: BUNK[1] - 26, h: 0, label: '床', delay: 15, every: 25, done: () => !!F().jailReady,
          text: '看够了的话，去床上躺一会儿（E）——外面好像有人要来' });
      }
      if (W.free && !S.busy && now() - lastT > 40) {
        lastT = now();
        const left = JAIL_KEYS.filter((k) => !jailSeen()[k]).slice(0, 3).map((k) => JAIL_NAMES[k]);
        if (left.length) S.hint('还能看看：' + left.join('、') + '　（E / U / J 都试试）', 7);
      }
      return false;
    });
  }
  // ---- 各样东西的“恶灵伸手”（J）反应
  const standTouch = {
    pipe: async (S) => {
      await reachTo(S, PIPE[0], PIPE[1] - 30);
      S.sfx('thud', 0.7); S.sfxText('咚', { wx: PIPE[0] + 4, wy: PIPE[1], wz: 30 });
      await S.say('jotaro', '……水管在抖。再用力一点，就要喷水了。');
      await standBack(S);
    },
    tally: async (S) => {
      await reachTo(S, 88, 48);
      S.sfx('slash', { vol: 0.35, rate: 1.6 });
      await S.say('jotaro', '……“它”又在墙上划了一道。');
      await standBack(S);
    },
    magazines: async (S) => {
      await reachTo(S, 88, 108);
      S.sfx('whoosh', { vol: 0.3, rate: 2 });
      await S.say('jotaro', '“它”一页一页地翻。……比我看得还快。');
      await standBack(S);
    },
    bulb: async (S) => {
      await reachTo(S, 160, 42);
      S.sfx('glass_break', { vol: 0.25, rate: 2.2 });
      S.flash(0.08, 0.35, '#000000');
      G.defer(0.16, () => S.flash(0.06, 0.25, '#000000'));
      S.shake(0.6, 0.15);
      await S.say('jotaro', '……灯泡晃了一下。再碰就碎了。');
      await standBack(S);
    },
    poster: async (S) => {
      await reachTo(S, 182, 54);
      await S.say('jotaro', '……算了。别人的东西，别碰。');
      await standBack(S);
    },
    bars: async (S) => {
      const p = S.player;
      S.face(p, 1);
      S.standAct(p, 'block', { dx: 14, z: 6, hold: true });
      S.sfx('rumble', 0.45);
      S.shake(1, 0.3, { dir: 'x' });
      S.sfxText('ギギ…', { wx: p.x + 12, wy: 138, wz: 30 }, { dur: 0.6, jitter: 1 });
      await S.wait(0.5);
      await S.say('jotaro', '……栏杆在响。——不行。出去的话，“它”会伤到人。');
      await standBack(S);
    },
    window: async (S) => {
      await reachTo(S, 222, 48);
      S.fx('burst', { x: 222, y: 48, n: 8, speed: 30, colours: ['#a08060', '#d8c0a0'], gravity: -10, life: 0.8 }, { space: 'world' });
      S.sfx('whoosh', { vol: 0.4, rate: 1.8 });
      await S.say('jotaro', '……麻雀飞走了。');
      await standBack(S);
    },
    radio: async (S) => {
      await reachTo(S, 224, 104);
      S.sfx('pop', 0.5);
      if (G.audio && G.audio.duck) G.audio.duck(1.7, 2.6);
      const guard = S.actor('police');
      if (guard) { S.emote(guard, '！', 0.8); await T().say(S, 'police', '喂、喂！收音机小声点！……咦，你根本没碰它啊？'); }
      await S.say('jotaro', '……');
      await standBack(S);
    },
    cans: async (S) => {
      await reachTo(S, 248, 126);
      const guard = S.actor('police');
      const can = T().prop(S, 'disguise_metal_cup', 236, 132, { id: 'can_fly', z: 6 });
      S.sfx('clang', { vol: 0.5, rate: 1.4 });
      if (can) { await S.arc(can, 64, 170, 18, 0.7); S.sfx('clang', { vol: 0.4, rate: 1.1 }); }
      if (guard) { S.pose(guard, 'shock'); S.emote(guard, '！？', 1.0); await T().say(S, 'police', '罐、罐子自己滚出来了……！'); S.pose(guard, 'read'); }
      if (can) can.remove = true;
      await standBack(S);
    },
  };
  // 白金之星把手臂伸出铁栏，把狱警手里的漫画拿回牢房（狱警 onStand、铁栏的 U 共用；只演一次）
  async function grabMagazine(S) {
    if (F().grabbed) return;
    F().grabbed = true;
    discover(S, 'police');
    const p = S.player, guard = S.actor('police');
    // 走到铁栏左前（牢里纵深最靠前），替身压低、手从栏杆缝里伸到狱警手上的漫画（reach 帧的手在锚点前 40、上 37 px）
    if (Math.abs(p.x - 110) > 3 || Math.abs(p.y - 138) > 3) await S.walk(p, 110, 138, { speed: 70 });
    S.face(p, -1);
    await S.summon(p, { dur: 0.2, rise: 0 });
    const mx = guard ? guard.x + 8 : 48, my = (guard ? guard.y : 168) - 20;
    S.standAct(p, 'reach', { dx: G.clamp(p.x - mx - 40, -40, 58), z: Math.round(G.clamp(p.y - 37 - my, -42, 40)), hold: true });
    S.sfx('whoosh', { vol: 0.8, rate: 0.9 });
    await S.wait(0.3);
    const mag = T().prop(S, 'magazine', guard ? guard.x + 8 : 48, guard ? guard.y - 1 : 166, { id: 'mag_fly', z: 18, alt: 'prop:manga' });
    if (guard) S.pose(guard, 'idle');
    if (mag) await S.arc(mag, 124, 136, 30, 0.4);
    S.sfx('pop', 0.7);
    if (guard) { S.pose(guard, 'shock'); S.emote(guard, '！？', 1.0); }
    if (S.player.stand) S.player.stand.idle();
    await T().say(S, 'police', '又、又来了！漫画自己飞起来了！');
    await S.say('jotaro', '……我说过，别管我。');
    await S.recall(p);
    if (guard) S.pose(guard, 'idle');
  }
  async function talkPolice(S) {
    discover(S, 'police');
    const n = cnt('policeN');
    if (n === 1) {
      await T().say(S, 'police', '空条，你妈妈打电话来了，今天就来接你。拜托你，赶紧出去吧。');
      await S.say('jotaro', '不出去。');
    } else if (n === 2) {
      await T().say(S, 'police', '被你打的那四个混混，到现在还在发抖……你到底对他们做了什么？');
      await S.say('jotaro', '……没做什么。是“它”做的。');
    } else if (F().grabbed && !F().policeBeg) {
      F().policeBeg = true;
      await T().say(S, 'police', '求你了，别再让它拿我的东西了！');
    } else {
      await T().say(S, 'police', '……我什么都没看见。什么都没看见。');
    }
  }
  // 调查点：E = use（e 句）、U = look（u 句）、J = standTouch[key]；三种都记一次“已调查”（key = JAIL_NAMES 的键）
  function jailHot(id, key, x, y, ly, label, e, u, o = {}) {
    const h = {
      id, x, y, ly, r: 12, ry: 7, label, tags: ['detail'],
      use: e == null ? null : async (S) => { discover(S, key); await S.say('jotaro', e); },
      look: async (S) => { discover(S, key); await S.say('jotaro', u); },
      onStand: standTouch[key] ? async (S) => { discover(S, key); await standTouch[key](S); } : null,
    };
    return Object.assign(h, o);
  }
  function setupJail(S) {
    const st = G.STAGES.jail_pro;
    st.state = { bend: 0 };
    st.props = [
      // 走廊左边铁栏前的水管：序-2 隔着铁栏是调查点，序1（教学战在走廊打）第 5 步是可破坏物（连打第 8 击起才掉血，J 三连只“咚咚”响）
      {
        type: 'breakable', id: 'pipe', sprite: 'jail_pipe', frames: [0, 1], anim: 'idle', x: PIPE[0], y: PIPE[1], z: 0, w: 16, h: 48, hp: 30,
        only: ['rush'], minRushHits: 8, free: false,
        onHit: async (S2, h, info) => {
          if (info && (info.slot === 'J1' || info.slot === 'J2' || info.slot === 'J3')) {
            G.S.sfx('thud', 0.8); G.S.sfxText('咚', { wx: PIPE[0] + 4, wy: PIPE[1], wz: 30 });
            const ctx = G.world.fight; if (ctx) ctx.data.pipeTaps = (ctx.data.pipeTaps || 0) + 1;
          }
        },
        onBreak: async () => pipeBurst(G.S),
      },
    ];
    st.npcs = [
      {
        cid: S.cid('npc_police', 'scene:s09_man'), id: 'police', name: '狱警', x: 40, y: 168, facing: 1, anim: 'read',
        standReact: true, onStand: async (S2) => { if (!F().grabbed && S2.player.x <= 116) await grabMagazine(S2); },
      },
    ];
    // 牢里可走 x 96–236、y 122–138：调查点按 x 和纵深错开，相邻两样走两步就能分开选（E 选中范围 r 12 × ry 7）
    st.hotspots = [
      // 狱警隔着铁栏搭话（他坐在走廊左边，人走不到跟前：调查点放在牢里左边的栏杆前）；J = 伸手抢他的漫画
      {
        id: 'police_talk', x: 100, y: 136, r: 12, ry: 7, ly: 150, label: '狱警', tags: ['detail'], use: talkPolice,
        look: async (S) => {
          discover(S, 'police');
          await S.say('jotaro', F().grabbed ? '……他在发抖。漫画被拿走了，现在假装在看天花板。' : '他在看这周的漫画周刊。……看得正起劲。');
          if (!F().grabbed) S.hint('站在铁栏左边、面朝他按 J：让“恶灵”伸手', 5);
        },
        onStand: async (S) => {
          if (!F().grabbed) { await grabMagazine(S); return; }
          discover(S, 'police');
          const guard = S.actor('police');
          await reachTo(S, 48, 140);
          if (guard) { S.pose(guard, 'shock'); S.emote(guard, '！！', 1.0); await T().say(S, 'police', '别、别过来！漫画已经给你了！'); S.pose(guard, 'idle'); }
          await standBack(S);
        },
      },
      jailHot('pipe_look', 'pipe', 114, 137, 112, '栏杆外的水管', '栏杆外头的水管。……滴答滴答，吵死了。', '阀门锈住了。用力打一下就会喷水。'),
      jailHot('tally', 'tally', 104, 123, 52, '墙上的「正」字', '前面住过的人划的。……我懒得数。', '三个半『正』字。那人住了十七天。', { lx: 90 }),
      jailHot('magazines', 'magazines', 122, 128, 100, '杂志堆', '……“它”拿进来的。我自己可没出过这道门。', '最上面那本是这周刚出的。……值班室少了一本，就在这儿。', { lx: 96 }),
      { id: 'bunk', x: BUNK[0], y: BUNK[1], r: 12, ry: 7, ly: 96, label: '床（躺下等人来）', use: useBunk },
      jailHot('bulb', 'bulb', 164, 126, 38, '灯泡', null, '钨丝快断了。……“它”的眼睛连这个都看得清清楚楚。'),
      jailHot('poster', 'poster', 184, 123, 52, '摇滚海报', '……不是我贴的。', '海报角上有一个拳印。……这个是我。'),
      jailHot('bars', 'bars', 182, 137, 120, '铁栏', '我不出去。……我身上有东西，会伤到人。', '栏杆很结实。……对“它”来说不算什么。', {
        tags: ['detail', 'grab'],
        look: async (S) => {
          discover(S, 'bars');
          await S.say('jotaro', '栏杆很结实。……对“它”来说不算什么。');
          if (!F().grabbed) {
            await S.say(null, '铁栏外，狱警手里拿着一本漫画周刊。');
            await grabMagazine(S);
          }
        },
      }),
      jailHot('window', 'window', 212, 123, 47, '高窗', '天气不错。……跟我没关系。', '窗外有只麻雀。……它也在看我。'),
      jailHot('radio', 'radio', 226, 129, 104, '收音机', '……这首还行。', '电池快没电了。指示灯一秒闪一次。', {
        use: async (S) => { discover(S, 'radio'); if (G.audio && G.audio.duck) G.audio.duck(1.3, 2.0); await S.say('jotaro', '……这首还行。'); },
      }),
      jailHot('cans', 'cans', 234, 136, 124, '空罐子', '狱警的。“它”顺手拿的。……我没碰。', '罐子底下压着一张纸条：『求你别再拿了』。'),
    ];
    st.onLook = async (S2, leader) => { await S2.say('jotaro', '……没什么特别的。'); };
    st.triggers = [];
  }
  // 自由走动时 J 亮替身、面朝狱警（x ≤ 112、朝左）：不靠 onStand 的范围也能触发
  function watchGrab(S) {
    let last = G.input && G.input.lastPress ? G.input.lastPress('attack') : 0;
    T().tick(() => {
      if (F().grabbed || F().jailReady) return true;
      const lp = G.input && G.input.lastPress ? G.input.lastPress('attack') : 0;
      if (lp !== last) {
        last = lp;
        const p = S.player, W = G.world;
        if (W.free && !S.busy && p && p.x <= 116 && p.facing < 0) S.run(grabMagazine).catch(G.cancelIgnore);
      }
      return false;
    });
  }

  // 〔特写·局部 insert〕乔瑟夫把左手（义手）伸到铁栏前；半透明的白金之星从牢里伸手穿过栏杆，一捏——小指“啪”地掉下来
  //   （原著：恶灵扯掉义手的小指）。用户 2026-10-09 嫌旧版奇怪（3 倍精灵被画面切掉、名牌压在上面、看不出捏了什么）：
  //   改成 2 倍、人都在画面里；画的顺序 = 替身（牢里）→ 铁栏 → 乔瑟夫（铁栏外）→ 小指；两只手在两根栏杆的空当里碰上
  async function pinkyInsert(S) {
    if (G.uifx && G.uifx.cards) G.uifx.cards = G.uifx.cards.filter((c) => c.kind !== 'name');
    const BAR_X = [44, 72, 100, 128, 156, 184, 212, 240, 268, 296];
    const HAND = [204, 122];           // 乔瑟夫 point 帧（翻转）的指尖 ≈ 白金之星 reach 帧的手（2 倍；插入画面不吃推镜，见 G.cam.box）
    const sp = { kind: 'sprite', cid: 'starplat', anim: 'reach', frame: 0, x: 58, y: 196, scale: 2, alpha: 0 };
    const jo = { kind: 'sprite', cid: 'joseph', anim: 'point', frame: 0, x: 234, y: 178, scale: 2, flip: true };
    const pk = { kind: 'sprite', cid: 'prop:pinky', anim: 'idle', frame: 0, x: HAND[0], y: HAND[1] + 4, scale: 3, hidden: true, o: { rot: 0 } };
    const ins = T().insert(S, {
      bg: 'menace', colours: ['#2a2048', '#0e0820'], lines: true, inner: 56,
      parts: [sp],
      draw: (wg, t) => {
        wg.fillStyle = '#4a505e'; for (const x of BAR_X) wg.fillRect(x - 3, 0, 7, 180);
        wg.fillStyle = '#9aa0b0'; for (const x of BAR_X) wg.fillRect(x - 2, 0, 2, 180);
        wg.fillStyle = '#4a505e'; wg.fillRect(0, 152, 320, 7);
        wg.fillStyle = '#9aa0b0'; wg.fillRect(0, 152, 320, 2);
        T().part(wg, jo, t);
        T().part(wg, pk, t);
      },
    });
    if (G.world.insert) G.world.insert.tag = 'pinky';      // 自动测试认这个插入画面
    S.mark('pro_pinky');
    S.sfx('whoosh', { vol: 0.7, rate: 0.8 });
    await S.animate(0.42, (k) => { const e = 1 - Math.pow(1 - k, 3); sp.x = 58 + 60 * e; sp.alpha = 0.62 * Math.min(1, k * 1.6); });
    await S.wait(0.12);
    // 捏：火花 + 小指脱落，乔瑟夫吓一跳
    S.sfx('pop', 0.9);
    S.shake(2, 0.2);
    S.fx('hit_spark', { x: HAND[0], y: HAND[1], size: 9, accent: '#c8a8ff' }, { space: 'canvas', tag: 'insert' });
    S.sfxText('ポロッ', { x: HAND[0] * 2 - 44, y: HAND[1] * 2 + 26 }, { dur: 0.9 });     // UI 坐标 = 画布 ×2
    jo.anim = 'shock';
    pk.hidden = false;
    await S.animate(0.6, (k) => {
      pk.x = HAND[0] - 30 * k;
      pk.y = HAND[1] + 4 + 54 * k * k - 16 * Math.sin(Math.PI * k);
      pk.o.rot = k * Math.PI * 3;
      sp.alpha = 0.62 - 0.25 * k;
    });
    S.sfx('pop', { vol: 0.45, rate: 1.5 });
    await S.wait(0.45);
    ins.close();
  }

  Object.assign(P, {
    G, T, F, now, cnt, by, NAME_TOP, CARD_BELOW_HUD, LOC_BELOW_STRIP, CORRIDOR, AVDOL_AT, PIPE,
    jailIntro, jailHelp, setupJail, watchGrab, pinkyInsert,
  });
})();
