// 第2章　南海 / 南海漂流（规划 §6.1；原著 127–132 话，第 2–5 天）
//   2026-10-10 晚按序章 / 第1章体验版的精度重做（用户：“重新开第二章，开始做他第二章的剧情”）：剧情、自由走动、过场全部重写，
//   两场战斗的机关沿用原来的（招式在 engine\moves_ch02_05.js），补演出和手感。
//
//   流程：世界地图 → 包船甲板（自由：找偷渡者）→ 偷渡少女跳海、鲨鱼 QTE → 甲板（自由：查船长——烟头 + 舱盖，再去和他对质，
//   选那句谎话）→ 劫持 QTE → 第 3 战 暗蓝之月（水下）→ 舱底的炸弹、救生艇、船爆炸 → 雾里漂流一夜，货轮出现 → 货轮甲板
//   （自由：空无一人的船，三处调查；吊车自己转、船员不见了；笼子里的猩猩看得见替身）→ 管道抓人、承太郎掉进货舱 → 第 4 战 力量
//   → 货轮缩回一条生锈的小破船 → 船员都找到了 → SPW 的船 → 地图：新加坡（第 5 天）→ TBC
//
//   台词都是新写的（规划 §1.4 第 1 条：不冒充原句）；分镜原句只有阿布德尔那句「这艘船……就是替身！」（分镜 s08 4.94 s）。
//   安妮的名字是游戏里起的（原著没给名字）。“抽烟的人一说谎，鼻子上的血管就会浮起来”是原著里承太郎编的那句谎。
//   克制处理（规划 §6.1）：原著里被力量害死的水手，这里是“不见了”，战后从小破船的船舱里出来、都没事；
//   真正的坦尼尔船长只说“在香港的仓库里睡大觉”；冒牌船长打晕后绑起来交给 SPW。
//   背景：tools\bg_new\yacht_deck.py / sea_fog.py / freighter_deck.py / freighter_corridor.py / underwater.py（2026-10-10 晚重画），
//   坐标都从背景导出的 anchors 取（bgA），背景挪了位置剧情跟着走。
//   注意：进图时 Stage 会把定义里的 props / hotspots 各复制一份（world.js Stage 构造），进图以后再改 G.STAGES 的定义不影响现场——
//   所以地图的定义都在 setStage 之前写好，显示与否、说什么都读 G.flags，不靠改道具对象。
// ch02.js 按顺序拆成 3 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch02 || (window.JOJO_PARTS.ch02 = { links: [] });
  // 后面几份里的名字，最后一份装完时接上。
  let captainTalk;
  P.links.push(() => ({
    captainTalk,
  } = P));

  const G = window.G, T = G.TPL, J = G.J25, F = () => G.flags;
  const crew = ['jotaro', 'joseph', 'avdol', 'kakyoin', 'polnareff'];
  const lines = async (S, rows) => { for (const [who, text, expr] of rows) await S.say(who, text, expr ? { expr } : {}); };
  // 对话框放上面：人在画面下半（水里、救生艇里、躺着）时用，免得被底部对话框挡住
  const linesTop = async (S, rows) => { for (const [who, text, expr] of rows) await S.say(who, text, Object.assign({ pos: 'top' }, expr ? { expr } : {})); };
  const hot = (id, x, y, label, tags, use, look, o = {}) => Object.assign({ id, x, y, label, tags, r: 24, ry: 120, use, look }, o);
  const sayBy = (S, p, map) => S.say(p.cid, T.by(p, map));
  const pick = (key, arr) => arr[(T.count(key) - 1) % arr.length];
  const follow = () => { if (G.party && G.party.rebuildFollow) G.party.rebuildFollow(); };
  // 第2章专用音效（tools\game_sfx.py 2026-10-10 晚新合成：ape_screech / ship_horn / whirlpool / sea_loop / gulls / creak / lighter）：
  //   还没进数据包时用现成的顶上（直接播不存在的名字会记 missingSfx）
  const hasSnd = n => !!(G.audio && G.audio.has && G.audio.has(n));
  const snd = (name, alt, o = {}, ao = o) => { if (hasSnd(name)) G.audio.sfx(name, o); else if (alt) G.audio.sfx(alt, ao); };
  const ape = (vol = .6) => snd('ape_screech', 'bird_screech', { vol }, { rate: .45, vol: vol * .85 });
  const seaAmbient = (S, vol = .3) => { if (hasSnd('sea_loop')) S.ambient('sea_loop', vol); else S.ambient('wind_loop', vol * .5); };
  // 甲板上隔一阵远处的海鸥叫；货轮上隔一阵船体吱嘎（T.every 换图自己停）
  const gullsOn = () => T.every(10, () => { if (Math.random() < .6) snd('gulls', null, { vol: .35 }); });
  const creaksOn = () => T.every(8.5, () => snd('creak', null, { vol: .3, rate: .9 + Math.random() * .3 }), () => !!F().pipesMoved);
  // 过场开始前把亮着的替身都收回去：自由走动时按 U / J 亮出来的替身，剧情一跑起来就不会自己收（auto-recall 只在 free 时计时），
  //   会一直浮在每个人身后（2026-10-10 整章自动测试的截图：发现偷渡者那段四个替身全亮着）
  const calmStands = () => { for (const a of (G.party && G.party.members) || []) if (a.stand && a.stand.visible && a.stand.mode !== 'recall') a.stand.recall({ sfx: false }); };
  const place = (S, cid, x, y, facing = 1) => { const a = S.actor(cid); if (a) { a.visible = true; a.follow = null; a.x = x; a.y = y; a.facing = facing; S.unpose(a); } return a; };

  // ---------------------------------------------------------------- 背景锚点（没有就用默认值）
  const bgA = (bg, k, d) => { const b = G.D && G.D.bg && G.D.bg[bg]; const v = b && b.anchors ? b.anchors[k] : null; return v != null ? v : d; };
  const YD = { rods: [96, 150], lifeboat: [160, 148], cabin_door: [300, 150], radio: [350, 150], captain: [420, 152], cigarette: [440, 160],
    hatch: [470, 152], bow: [590, 152], overboard: [250, 146] };
  const FD = { gangway: [30, 152], galley: [110, 150], cage: [230, 152], cage_inside: [232, 146], crane: [370, 150], hold_door: [470, 150],
    bridge: [560, 150], log: [610, 150] };
  const SD = { boat: [110, 162], ladder: [250, 150] };
  const Y = k => bgA('yacht_deck', k, YD[k]);
  const Fr = k => bgA('freighter_deck', k, FD[k]);
  const Sf = k => bgA('sea_fog', k, SD[k]);

  // ---------------------------------------------------------------- 说话的人
  const capName = () => (F().captainCaught ? '冒牌坦尼尔船长' : '坦尼尔船长');
  const anneName = () => (F().anneNamed ? '安妮' : '偷渡者');
  const sayCap = (S, text, o = {}) => S.say('fake_tennille', text, Object.assign({ name: capName(), actor: S.actor('captain') || S.actor('captain_down') }, o));
  const sayAnne = (S, text, o = {}) => S.say('anne', text, Object.assign({ name: anneName(), actor: S.actor('anne') }, o));
  const saySailor = (S, id, text, o = {}) => S.say('npc_sailor', text, Object.assign({ name: '船员', actor: S.actor(id) }, o));

  // ---------------------------------------------------------------- 安妮（不是队员：换图不会被带过去，每张图自己放）
  function anneAt(S, x, y, o = {}) {
    let a = S.actor('anne');
    if (!a) a = S.spawn('anne', x, y, { id: 'anne', team: 'npc', label: anneName(), name: anneName() });
    a.visible = true; a.alpha = 1; a.follow = null; a.x = x; a.y = y; a.facing = o.facing || 1;
    a.name = anneName(); a.label = anneName();
    S.unpose(a);
    return a;
  }
  // 跟队：排在最后（跟随槽 6），不能当队长；搭话按队长不同
  function anneFollow(S) {
    if (!F().anneJoined || F().anneLeft) return null;
    const a = anneAt(S, S.player.x - 34, S.player.y, { facing: S.player.facing });
    S.follow(a, S.player); a.followSlot = 6; a.leadable = false;
    a.talk = async (S2, me, p) => {
      const L = p && p.cid;
      const t = L === 'jotaro' ? pick('c2anJo', ['……干嘛？我又没说要跟着你。', '你的帽子……睡觉的时候也戴着吗？'])
        : L === 'polnareff' ? pick('c2anPol', ['别靠近我，色狼。', '你的头发是用胶水立起来的吗？'])
          : L === 'joseph' ? pick('c2anJos', ['老爷爷，你的手是假的吗？……好酷。', '到了新加坡，我自己去找爸爸。不用你们管。'])
            : L === 'avdol' ? pick('c2anAv', ['你是算命的？那你算算，我爸爸在不在新加坡？', '……火能变成那种形状，好厉害。'])
              : L === 'kakyoin' ? pick('c2anKak', ['你说话好客气。……跟那个戴帽子的完全不一样。', '刚才接住我的，是你吧？……谢谢。'])
                : '……';
      await S2.say('anne', t, { name: '安妮', actor: a });
      // 第一次搭话时她想起来一件事：船长半夜在舱盖那边鼓捣（指向线索 2）
      if (!F().captainCaught && T.count('c2anneHint') === 1)
        await S2.say('anne', '对了。我躲在帆布下面的时候，看见船长半夜一个人蹲在舱盖那边，鼓捣了好久。', { name: '安妮', actor: a });
    };
    return a;
  }

  // ---------------------------------------------------------------- 水里的人 / 鲨鱼：水线以上照常画，水线以下只画一层淡淡的影子 + 一圈白沫
  //   （安妮、鲨鱼没有 float 动作；五个主角落水用自己的 float 帧，水线画在帧里，不走这里）。直接放进现场的 stage.props（不经复制）
  function swimmer(id, cid, o) {
    return Object.assign({ type: 'custom', id, x: 0, y: 0, depth: 150, anim: 'idle', frame: 0, flip: false, wl: 20, under: 0.28, alpha: 1, hidden: false, foam: 9,
      draw(g, sx, sy, t) {
        if (this.hidden || !G.atlas) return;
        const A = G.atlas(cid);
        if (!A || !A.draw) return;
        const bob = Math.round(Math.sin((t || 0) * 3 + this.x * 0.05));
        const x = sx, y = sy + bob, wly = y - Math.round(this.wl);
        const ga = g.globalAlpha;
        g.save(); g.beginPath(); g.rect(x - 70, wly, 140, 80); g.clip();
        g.globalAlpha = ga * this.alpha * this.under;
        A.draw(g, this.anim, this.frame, x, y, { flip: this.flip });
        g.restore();
        g.save(); g.beginPath(); g.rect(x - 70, wly - 90, 140, 90); g.clip();
        g.globalAlpha = ga * this.alpha;
        A.draw(g, this.anim, this.frame, x, y, { flip: this.flip });
        g.restore();
        g.globalAlpha = ga * this.alpha * 0.9;
        g.fillStyle = '#e6f4ff';
        const half = this.foam, ft = Math.floor((t || 0) * 6);
        for (let i = -half; i <= half; i++) if ((i + ft) % 3) g.fillRect(x + i, wly + (Math.abs(i) > half - 3 ? 1 : 0), 1, 1);
        g.globalAlpha = ga;
      } }, o);
  }
  // 坐在船里：人画在船身道具后面（船道具的 y 最大），前排脚底 = 船 y − 3、后排 = 船 y − back（lifeboat 9、rusty_boat 8）；
  //   安妮矮，再往上 6（tools\art\art_props.py 的 lifeboat / rusty_boat 说明：人放在 pivot ±40 以内、16 px 一个）
  const LIFEBOAT_SEATS = [['anne', -40, 'b'], ['joseph', -24, 'f'], ['polnareff', -8, 'b'], ['jotaro', 8, 'f'], ['avdol', 24, 'b'], ['kakyoin', 40, 'f']];
  const RUSTY_SEATS = [['anne', -26, 'b'], ['joseph', -12, 'f'], ['polnareff', 2, 'b'], ['jotaro', 16, 'f'], ['avdol', 30, 'b'], ['kakyoin', 44, 'f']];
  function seat(S, bx, by, rows, back = 9) {
    for (const [cid, dx, r] of rows) {
      const k = (G.D && G.D.ck) || 1;   // 船道具和人物一起缩了，座位的横向间隔、前后排高度也跟着缩
      const y = by - Math.round((r === 'b' ? back : 3) * k) - Math.round((cid === 'anne' ? 6 : 0) * k);
      if (cid === 'anne') anneAt(S, bx + Math.round(dx * k), y, { facing: 1 }); else place(S, cid, bx + Math.round(dx * k), y, 1);
    }
  }
  const addLive = (...ps) => { const st = G.world.stage; const ids = new Set(ps.map(p => p.id)); st.props = st.props.filter(p => !ids.has(p.id)).concat(ps); };
  const dropLive = (...ids) => { const st = G.world.stage; st.props = st.props.filter(p => !ids.includes(p.id)); };

  // ================================================================ 第 3 战：暗蓝之月（水下）
  //   机关沿用：氧气槽、气泡柱、藤壶（L 按住刮掉）、漩涡、星之指（情境招 U）。补：半血时的一句、第一次星之指的说明。
  // o.trial：星尘试炼里去掉关卡自带的承太郎 U（星之指），换成试炼的白金之星·世界——漩涡结束后只剩下普通输出
  G.BOSS25.darkmoon = o => {
    const trial = !!(o && o.trial);
    const spec = J.base('b03_darkbluemoon', 'jotaro', [0, 640], DARKMOON(trial));
    if (!trial) spec.kitOverride = { jotaro: { dodge: { dist: 40 }, special: J.special(0, '星之指：U', c => c.data.barnacles >= 3 || c.t < c.data.openUntil, async (s, p, c, C) => {
      c.data.barnacles = 0; c.data.fingers = (c.data.fingers || 0) + 1;
      C.stand('finger', { dur: .45 }); G.audio.sfx('stab'); G.uifx.sfx('ズガッ', p);
      C.fx('glint', { x: p.x + p.facing * 80, y: p.y - 24, size: 12 }); J.fire(p, 80, 60); await C.wait(.3);
      if (c.data.fingers === 1) G.ui.hint('星之指：手指一下子伸长，连身上的藤壶一起弹掉了！', 4);
    }) } };
    return spec;
  };
  const DARKMOON = trial => ({
    vs: 'darkbluemoon', music: 'battle', gauge: { label: '氧气', max: 100, value: 100 }, bench: 'hide',
    waves: [[{ actor: 'darkbluemoon', kit: 'e_darkmoon', boss: true, hp: 700, poiseMax: 60, speed: 90, x: 430, y: 125,
      phases: [{ at: .5, run: async (S, e, c) => {
        if (trial) return;   // 星尘试炼里不播台词，但阶段照切（半血它就换打法）
        if (c.attempt > 0) { await S.say('fake_tennille', '藤壶会一直长下去！', { name: '冒牌坦尼尔船长', pos: 'top' }); return; }
        await S.say('fake_tennille', '藤壶会一直长，一直长……直到你在海底动弹不得！', { name: '冒牌坦尼尔船长', pos: 'top' });
        await S.say('jotaro', '……那就在长满之前，把你打上岸。', { pos: 'top' });
      } }] }]],
    onWave: async (s, i, es, a, c) => {
      Object.assign(c.data, { barnacles: 0, bubbleX: 0, bubbleUntil: 0, nextBubble: 6, scrape: 0, damageCarry: 0, baseSpeed: c.player.speed, fingers: 0 });
      const swim = '用方向键上下左右游，进入气泡柱补气。';
      s.hint(swim + (trial ? '' : '按住 L 刮掉藤壶，漩涡停后对准它按 U 星之指。'), 12);
    },
    // 2026-10-10 晚：氧气每秒 −4 → −3、气泡柱每 10 s → 8 s 冒一次、持续 4 → 5 s、见底每秒 −5 → −4（整章自动测试在这场输了 4 次，都是憋死的；规划 §6.1 同步改）
    // 气泡柱贯穿水层，出现在承太郎左右 30–90 px 内，让水下减速后仍能游到。
    //   站在里面每秒净补 6（原来 +6 减掉每秒 −4 只剩 +2，补不回来）
    tick(c, dt) {
      const d = c.data, p = c.player, b = c.boss;
      d.nextBubble -= dt;
      if (d.nextBubble <= 0) { d.nextBubble += 8; d.bubbleX = G.clamp(p.x + (Math.random() < .5 ? -1 : 1) * G.rand(30, 90), 40, 600); d.bubbleUntil = c.t + 5; G.combat.fxAt('bubbles', { x0: d.bubbleX - 8, y0: 16, x1: d.bubbleX + 8, y1: 178 }, p, 5); }
      const inBubble = c.t < d.bubbleUntil && Math.abs(p.x - d.bubbleX) <= 8;
      c.gauge.add((-3 + (inBubble ? 10 : 0)) * dt);
      p.speed = d.baseSpeed * .8 * Math.max(.5, 1 - d.barnacles * .1);
      if (G.input.isDown('guard')) { d.scrape += dt; if (d.scrape >= 2 && d.barnacles) { d.scrape -= 2; d.barnacles--; G.audio.sfx('glass_break', { rate: 1.8, vol: .6 }); } } else d.scrape = 0;
      d.damageCarry += (d.barnacles + (c.gauge.value <= 0 ? 4 : 0)) * dt;
      while (d.damageCarry >= 1) { d.damageCarry--; J.harm(c, 1); }
      const v = d.vortex;
      if (!v || !b || G.time?.isFrozen(b)) return;
      if (!b.atk || b.atkId !== 'DB_VORTEX' || b.dead) {
        d.vortex = null;
        return;
      }
      if (v.t === 0) snd('whirlpool', 'water_gush', { vol: .8 }, { vol: .6, rate: .7 });
      v.t += dt;
      const st = G.world.stage, centerX = 320, centerY = 120;
      if (v.t < 2) {
        // 从当前水深入弧，最后游回中心。移动和命中共用同一份坐标。
        const u = v.t / 2, wave = Math.sin(u * 2 * Math.PI);
        const [left, right] = st.bounds();
        const x = G.clamp(centerX + (v.x - centerX) * (1 - u) + 90 * wave * Math.sin(u * Math.PI), left, right);
        b.facing = Math.sign(x - b.x) || b.facing;
        b.x = x;
        b.y = G.clamp(centerY + (v.y - centerY) * (1 - u) + 26 * wave, st.yMin, st.yMax);
        b.play('swim');
        return;
      }
      b.x = centerX;
      b.y = centerY;
      const dx = centerX - p.x, dy = centerY - p.y, distance = Math.hypot(dx, dy);
      if (distance > 0) {
        const step = Math.min(distance, 60 * dt);
        G.world.move(p, dx / distance * step, dy / distance * step);
      }
      v.hitT += dt;
      if (distance <= 16 && v.hitT >= J.f(20)) {
        v.hitT = 0;
        G.combat.hit(b, p, { dmg: 6, slot: 'enemy', push: 0, guard: 'none' });
      }
    },
    testHint: c => ({ oxygen: c.gauge.value, barnacles: c.data.barnacles, vortex: !!c.data.vortex, bubbleX: c.data.bubbleX, bubbleActive: c.t < c.data.bubbleUntil, starWindow: c.t < c.data.openUntil }),
  });

  // ================================================================ 第 4 战：力量（货舱）
  //   机关沿用：三只“眼睛”（打碎前船壁护着猩猩）、管道 / 吊钩 / 扔东西、60% 起墙往里挤。
  //   补：墙面变肉按血量分四档（背景 pick flesh 0 / .33 / .66 / 1）、挤过来的隔舱壁画出来、60% / 30% 的两句。
  let shipEyes = [];
  // 船的“眼睛”是剧情自己生成的可破坏物，不归战斗管：每次开打（含重来）先收掉上一次的。原来重来一次就多一套眼睛，
  //   旧眼睛还挂着上一次的计数器——打碎了也不算数，眼睛计数永远到不了 3，猩猩一直无敌（2026-10-09 实测连输三次后卡死）
  const clearEyes = () => { shipEyes.forEach(a => { a.remove = true; }); shipEyes = []; };
  const HOLD_EYES = [['a', 'eye_porthole', [120, 70]], ['b', 'eye_searchlight', [360, 40]], ['c', 'eye_radar', [560, 60]]];
  // 挤过来的隔舱壁（左右各一道）：x / y 都是 0，draw 拿到的就是镜头偏移；画在人前面（depth 179）
  const bulkheads = { type: 'custom', id: 'squeeze_walls', x: 0, y: 0, depth: 179, draw(g, ox) {
    const W = G.world, c = W.fight;
    if (!c || c.id !== 'b04_strength' || !W.stage) return;
    const s = Math.round(c.data.squeezeShown || 0);
    if (s <= 0) return;
    const fl = W.stage.state ? W.stage.state.flesh || 0 : 0;
    const col = fl > .5 ? ['#8a3a62', '#c06888', '#4a1a3a'] : ['#56646a', '#8a9a98', '#2c3436'];   // 和 freighter_corridor 的青灰钢板 / 肉色一套
    for (const side of [-1, 1]) {
      const edge = side < 0 ? s : 640 - s, x0 = side < 0 ? 0 : edge, w = s;
      const ex = Math.round(edge + ox);
      g.fillStyle = col[0]; g.fillRect(Math.round(x0 + ox), 18, w, 162);
      g.fillStyle = col[1]; g.fillRect(side < 0 ? ex - 4 : ex, 18, 4, 162);
      g.fillStyle = col[2];
      for (let y = 28; y < 180; y += 18) g.fillRect(side < 0 ? ex - 10 : ex + 7, y, 3, 3);
    }
  } };
  // o.trial：试炼工厂传进来；写进 spec.trial，下面两个阶段的台词（c.spec.trial 为真就跳过）才真的会在试炼里跳过
  G.BOSS25.strength = o => J.base('b04_strength', 'jotaro', [0, 640], {
    trial: !!(o && o.trial), vs: 'strength', music: 'battle', bench: 'hide',
    // HP 650 → 560、眼睛 120 → 54（2026-10-10 晚：自动测试 36 次只有 1 次打碎三只眼睛；规划 §6.1 同步改）
    waves: [[{ actor: 'strength', kit: 'e_strength', boss: true, hp: 560, poiseMax: 50, speed: 80, x: 430, y: 160,
      phases: [{ at: .6, run: async (S, e, c) => {
        if (c.attempt > 0) return;
        S.sfx('metal_crunch', { rate: .6 }); S.shake(3, .4);
        // 星尘试炼里只留下震动这一下（演出），台词去掉
        if (c.spec && c.spec.trial) return;
        await S.say('jotaro', '……整艘船，都在发抖。', { pos: 'top' });
      } }, { at: .3, run: async (S, e, c) => {
        if (c.attempt > 0) return;
        S.sfx('heartbeat');
        if (c.spec && c.spec.trial) return;
        await S.say('jotaro', '墙壁……在跳。这艘船，是活的。', { pos: 'top' });
      } }] }]],
    onWave: async (s, i, es, a, c) => {
      const d = c.data;
      clearEyes();
      Object.assign(d, { eyes: 0, eyesActors: shipEyes, wallClock: 0, squeeze: 0, squeezeShown: 0 });
      // 重来时墙也要退回原位、墙面变回铁皮（挤墙改的是地图边界，战斗的重来不会自动还原）
      G.world.stage.x0 = c.spec.arena[0]; G.world.stage.x1 = c.spec.arena[1]; G.world.stage.state.flesh = 0;
      d.pipeCatch = () => { if (d.qteBusy) return; J.qte(c, async () => { const ok = await s.mash({ need: 10, time: 2, decay: 0, label: '管道缠住了！连按 J 挣脱' }); if (J.valid(c)) { c.player.rootT = 0; if (!ok) J.harm(c, 4); } return ok; }).catch(G.cancelIgnore); };
      for (const [k, an, def] of HOLD_EYES) {
        const [x, y] = bgA('freighter_corridor', an, def), idx = shipEyes.length;
        const e = s.spawn('prop:ship_eye_' + k, x, 160, { id: 'ship_eye_' + idx, team: 'object', hp: 54, z: 160 - y, shadow: false });
        e.visualY = y;
        const SL = ['J3', 'rush', 'fin', 'special'];
        e.breakable = { upward: true, slots: SL, filter: m => SL.includes(m.slot), onBreak: () => {
          d.eyes++; e.frozen = 1; G.audio.sfx('glass_break'); G.audio.sfx('punch_heavy', { vol: .6 }); ape(.7);
          G.shake(3, .3); G.combat.fxAt('hit_spark', { x, y: y + 2, size: 16 }, e, .3); G.combat.fxAt('burst', { x, y, n: 14, speed: 70, colours: ['#ffee68', '#b46488', '#ffffff'] }, e, .5);
          G.ui.hint('船的眼睛 ' + d.eyes + ' / 3' + (d.eyes >= 3 ? '——船壁护不住它了！猩猩露出来了！' : ''), 3);
        } };
        shipEyes.push(e);
      }
      s.hint(a > 0 ? '先打碎三只眼睛：站在正下方，J3、连打或 U 往上打。'
        : '船壁在保护猩猩！墙上有三只“眼睛”——站在正下方，用 J3、连打或 U 往上打碎它们。', 12);
    },
    tick(c, dt) {
      const d = c.data, b = c.boss, st = G.world.stage;
      if (!b) return;
      // 挤墙：三只眼睛全碎（猩猩露出来）以后开始，每 12 s 两边各往里推 60 px（最窄 640 − 2×160 = 320）。
      //   原来是血量 60% 后每 20 s 一次——眼睛碎了以后本体十几秒就打完，墙一次都来不及挤（2026-10-10 自动测试）
      if ((d.eyes || 0) >= 3) {
        d.wallClock += dt;
        if (d.wallClock >= 12) { d.wallClock -= 12; if (!d.squeeze) G.ui.hint('两边的墙在往里挤！别被夹在墙边。', 3); d.squeeze = Math.min(160, d.squeeze + 60); st.x0 = d.squeeze; st.x1 = 640 - d.squeeze; snd('creak', 'door', { vol: .9 }, { rate: .6 }); G.shake(2, .3); }
      }
      // 隔舱壁的画面慢慢推到新的边界（判定在上面一下子改）
      d.squeezeShown += Math.sign(d.squeeze - d.squeezeShown) * Math.min(Math.abs(d.squeeze - d.squeezeShown), 60 * dt);
      // 墙面变肉：按血量分四档，切档时心跳一下
      const r = b.hp / b.maxHp, want = r > .6 ? 0 : r > .45 ? .33 : r > .3 ? .66 : 1;
      if ((st.state.flesh || 0) !== want) { st.state.flesh = want; if (want > 0) { G.audio.sfx('heartbeat', { vol: .7 }); G.flash(.08, .25, '#ff6080'); } }
    },
    after: async (s, es, a, c) => { clearEyes(); },
    testHint: c => ({ eyes: c.data.eyes, squeeze: c.data.squeeze }),
  });

  // ================================================================ 包船甲板（boat_ch2，yacht_deck，640 宽）
  const clueN = () => Object.keys(F().captainClues || {}).length;
  const hasClue = k => !!(F().captainClues || {})[k];
  function memberTalkYacht() {
    T.memberTalk({
      joseph: async S => S.say('joseph', pick('c2joBoat', ['坐船慢是慢了点，可不会连累别的乘客。', '飞机？……我跟飞机八字不合。到新加坡之前，谁也别跟我提飞机。', 'Holly 那边有 SPW 的医生守着。我们只管往前走。'])),
      avdol: async S => S.say('avdol', pick('c2avBoat', ['今天早上抽到的塔罗牌是『月亮』。……月亮代表藏起来的敌人，还有谎言。', '“船上很安全”——这句话，我不太敢说出口。'])),
      kakyoin: async S => S.say('kakyoin', pick('c2kakBoat', ['南海的颜色真好看。……能这样坐船看海，还是第一次。', '法皇的触须能钻进很窄的缝。要查什么地方，可以换我来。'])),
      polnareff: async S => S.say('polnareff', pick('c2polBoat', ['阳光、大海、游艇……就差一位美女了。', '这船上一个女孩子都没有！这趟旅行太残酷了。'])),
      jotaro: async S => S.say('jotaro', pick('c2joTalk', ['……', '……吵死了。'])),
    });
  }
  function memberTalkClues() {
    T.memberTalk({
      joseph: async S => S.say('joseph', pick('c2joClue', ['那个船长是 SPW 审核过的……应该没问题吧？', '安妮那孩子，跟 Holly 小时候一样倔。'])),
      avdol: async S => S.say('avdol', pick('c2avClue', ['『月亮』……谎言。我总觉得说的就是这艘船。', '船长身上的气息很乱，像是在拼命压着什么。'])),
      kakyoin: async S => S.say('kakyoin', pick('c2kakClue', ['那个舱盖，船长一直不让人碰。……让法皇看看？', '承太郎从刚才起就一直盯着船长。'])),
      polnareff: async S => S.say('polnareff', pick('c2polClue', ['那小丫头居然叫我色狼……我只是看了一眼而已！', '船长那张脸，越看越像坏人。……我说真的。'])),
      jotaro: async S => S.say('jotaro', pick('c2joClue2', ['……那个船长，在说谎。', '……'])),
    });
  }
  // 甲板上的烟头：船长掐灭的（anneJoins 里他点了一根），显示读 flags（道具对象进图会被复制，不能靠改它的字段）
  function cigProp() {
    const [x, y] = Y('cigarette');
    return { type: 'custom', id: 'cigarette', x, y, depth: y - 4, draw(g, sx, sy) {
      if (!F().cigDropped) return;
      const pm = G.D && G.D.props && G.D.props.cigarette, im = pm && G.image ? G.image(pm.image) : null;
      if (im && G.ready && G.ready(im)) { const w = pm.size ? pm.size[0] : im.width, h = pm.size ? pm.size[1] : im.height; g.drawImage(im, 0, 0, w, h, sx - (w >> 1), sy - h, w, h); return; }
      g.fillStyle = '#f4efe6'; g.fillRect(sx - 3, sy - 2, 4, 2); g.fillStyle = '#6a5a50'; g.fillRect(sx + 1, sy - 2, 2, 2);
    } };
  }
  function setupYacht() {
    const st = G.STAGES.boat_ch2;
    st.props = [cigProp()];
    st.triggers = [];
    const [cx, cy] = Y('captain'), [rx, ry] = Y('rods'), [hx, hy] = Y('hatch'), [dx, dy] = Y('cabin_door');
    st.npcs = [
      T.npc('fake_tennille', 'captain', cx, cy, { facing: -1, label: '船长', name: '坦尼尔船长', talk: captainTalk, cond: () => !F().captainCaught,
        // 他看得见替身：亮替身时眼睛跟着转了一下（只有承太郎当队长时说破）
        onStand: async (S, a, p) => { S.emote(a, '！', .6); await sayCap(S, '……今天的海风真大啊。'); if (p && p.cid === 'jotaro') await S.say('jotaro', '（……他的眼睛，跟着白金之星转了一下。）'); } }),
      T.npc('npc_sailor', 'sailor_a', rx + 26, ry + 6, { facing: -1, label: '船员', name: '船员', talk: async S => saySailor(S, 'sailor_a', pick('c2sa', F().anneJoined
        ? ['那个小丫头运气真好，鲨鱼都给你们打跑了。', '钓竿还在，鱼一条没上。今天的海……怪安静的。']
        : ['这片海鲨鱼多，掉下去可就上不来了。', '钓了一上午，一条都没上钩。今天的海……怪安静的。'])) }),
      T.npc('npc_sailor', 'sailor_b', dx + 22, dy + 6, { facing: 1, label: '船员', name: '船员', talk: async S => saySailor(S, 'sailor_b', pick('c2sb', F().anneJoined
        ? ['原来啃面包的不是老鼠，是那个丫头。……咬我那一口真疼。', '船长一大早就在甲板上转来转去，像在等什么。']
        : ['厨房的面包少了一个，边上一圈小小的牙印。', '有老鼠？船上的老鼠可没这么挑食。'])) }),
      T.npc('npc_sailor', 'sailor_c', hx + 36, hy + 6, { facing: -1, label: '船员', name: '船员', talk: async S => saySailor(S, 'sailor_c', pick('c2sc',
        ['船长不让碰那个舱盖，说下面是机器零件。', '船长昨晚半夜一个人在甲板上抽烟……他不是说自己从来不抽烟吗？'])) }),
    ];
    const say = (S, p, text) => S.say(p.cid, text);
    st.hotspots = [
      hot('lifeboat', Y('lifeboat')[0], Y('lifeboat')[1], '救生艇', ['life', 'detail'],
        async (S, h, p) => {
          if (F().anneFound) { await say(S, p, '救生艇。帆布掀开了，里面空了。'); return; }
          const n = T.count('c2tarpUse');
          if (n === 1) await say(S, p, '救生艇。帆布绑得很随便……下面鼓鼓的。');
          else if (n === 2) await say(S, p, T.by(p, { avdol: '……帆布好像动了一下。用火焰探一探（U）？', jotaro: '……帆布在动。看仔细点（U）。',
            _: '……帆布好像动了一下。（阿布德尔的火焰、承太郎的眼睛看得出来：Q 换队长，U 替身调查）' }));
          else { await say(S, p, '……不管了，掀开看看！'); F().anneFound = true; }
        },
        async (S, h, p) => {
          if (F().anneFound) { await say(S, p, '帆布下面已经没人了。'); return; }
          await say(S, p, T.by(p, { avdol: '帆布下面……有一个很小的生命，在发抖。', jotaro: '……帆布在动。下面有人。', _: '帆布下面有人。' }));
          F().anneFound = true;
        }, { ly: 108 }),
      hot('rods', rx, ry, '钓竿', ['cut'],
        async (S, h, p) => sayBy(S, p, { polnareff: '钓鱼？交给我！……（一拉）什么都没有。', joseph: '年轻的时候，我在纽约的码头钓过一条这么大的——……好吧，这么大。', _: '钓竿。线一下子绷紧，又松开了。' }),
        async (S, h, p) => S.say(p.cid, '……鱼线被我切断了。Pardon。'), { ly: 118 }),
      hot('radio', Y('radio')[0], Y('radio')[1], '无线电', [],
        async (S, h, p) => sayBy(S, p, { joseph: '这里是乔瑟夫·乔斯达，SPW 听到请回答——……全是杂音。', kakyoin: '频道被拧到了一个奇怪的频率上。……谁动过？', _: '无线电。全是杂音。' }), null, { ly: 108 }),
      hot('cabin_door', dx, dy, '船舱', [],
        async (S, h, p) => S.say(p.cid, F().anneJoined ? '船舱。安妮的湿衣服晾在门口。' : '船舱。堆着罐头、淡水和救生衣。'), null, { ly: 110 }),
      hot('hatch', hx, hy, '舱盖', ['peek', 'reach'],
        async (S, h, p) => {
          if (hasClue('hatch')) { await say(S, p, '舱盖下面……滴答，滴答。'); return; }
          if (!F().anneJoined) { await say(S, p, '舱盖锁着。船员说下面是机器零件。'); return; }
          await say(S, p, T.by(p, { kakyoin: '锁死了。……不过触须能从缝里钻进去（U）。', _: '舱盖锁死了。……下面好像有滴答声？（花京院的触须能从缝里钻进去：Q 换队长，U 替身调查）' }));
        },
        async (S, h, p) => {
          J.unique('captainClues', 'hatch');
          await lines(S, [['kakyoin', '舱底堆着几个箱子……有一个绑着电线，在滴答响。'], ['kakyoin', '……是计时器。']]);
          if (clueN() >= 2) S.hint('线索够了。去找船长对质。', 6);
        }, { ly: 140 }),
      hot('cigarette', Y('cigarette')[0], Y('cigarette')[1], '烟头', ['detail', 'grab'],
        async (S, h, p) => {
          if (hasClue('cigarette')) { await say(S, p, '刚掐灭的烟头。滤嘴上有很深的牙印。'); return; }
          await say(S, p, T.by(p, { jotaro: '……烟头。看仔细点（U）。', _: '一截刚掐灭的烟头。……船长不是说甲板上禁止吸烟吗？' }));
          if (p.cid !== 'jotaro') { J.unique('captainClues', 'cigarette'); if (clueN() >= 2) S.hint('线索够了。去找船长对质。', 6); }
        },
        async (S, h, p) => {
          J.unique('captainClues', 'cigarette');
          await lines(S, [['jotaro', '滤嘴上有很深的牙印。……抽这根烟的人，紧张得要命。'], ['jotaro', '刚才站在这里的，只有船长。']]);
          if (clueN() >= 2) S.hint('线索够了。去找船长对质。', 6);
        }, { cond: () => !!F().cigDropped, ly: 150 }),
      hot('bow', Y('bow')[0], Y('bow')[1], '船头', [],
        async (S, h, p) => sayBy(S, p, { polnareff: '船头！张开双臂……这种事一个人做好寂寞。', avdol: '风很大。……风里有一股不像海的味道。', _: '风很大。远处有一群海鸥。' }), null, { ly: 120 }),
    ];
    st.onLook = async (S, p) => sayBy(S, p, {
      avdol: F().anneFound ? '船上的生命……和名单上的人数对上了。' : '这艘船上的生命……比名单上多一个。',
      jotaro: '……', joseph: '这里没有相机可以砸。……船长的相机？算了。', kakyoin: '触须能伸到舱盖下面去。', polnareff: 'Voilà～',
    });
  }

  Object.assign(P, {
    G, T, J, F, crew, lines, linesTop, hot, sayBy, pick, follow, snd, ape, seaAmbient, gullsOn,
    creaksOn, calmStands, place, bgA, Y, Fr, Sf, sayCap, sayAnne, saySailor, anneAt, anneFollow,
    swimmer, LIFEBOAT_SEATS, RUSTY_SEATS, seat, addLive, dropLive, bulkheads, clueN, hasClue,
    memberTalkYacht, memberTalkClues, setupYacht,
  });
})();
