// 第4章　印度 / 两只右手的男人（规划 §6.3；原著 140–149 话，第 9–11 天）
//   2026-10-11 按序章 / 第1章体验版、第2、3章重做版的精度重做（用户：“接着做第四章”）：剧情、自由走动、过场全部重写，
//   两场战斗的机关沿用原来的（倒吊人的倒影 + 硬币光路、女帝的柏油桶 + 念写；招式在 engine\moves_ch02_05.js），补演出和手感。
//
//   流程：世界地图 → 加尔各答街（到站：一群小孩围住乔瑟夫、圣牛舔了波鲁纳雷夫；自由走动，楼顶有个戴牛仔帽的人影）→ 巷口：荷尔·荷斯
//   → 波鲁纳雷夫冲进雨里的后巷，阿布德尔追进去——镜子里的倒吊人、荷尔·荷斯的枪（剪影，阿布德尔倒下）→ 花京院：一起去
//   → 第 7 战 皇帝 & 倒吊人（后巷：倒影 + 硬币光路 → 加尔各答街：J·凯尔躲在路人身后）→「为了雪莉」，雨停 → 荷尔·荷斯拿奈娜挡剑逃走，
//   奈娜抓着乔瑟夫的手臂哭（一滴血）→ 街角：“阿布德尔不会希望我们停下来”→ 地图：贝拿勒斯（第 10 天）→ 乔瑟夫手臂上长出女帝
//   → 贝拿勒斯老城（只有乔瑟夫：水果摊、报纸、警察、神庙）→ 女帝喊“杀人犯”、警察吹哨追 → 河坛：第 8 战 女帝 → 奈娜的剪影 → 会合 → TBC
//
//   台词都是新写的（规划 §1.4 第 1 条：不冒充原句）；分镜原句只有荷尔·荷斯那句「比起当老大，我更适合当老二」（s09）。
//   克制处理（规划 §6.3）：阿布德尔中枪用剪影 + 枪声 + 留白，不画伤口；J·凯尔倒下以后只看到帽子落地；奈娜的真面目只用剪影；
//   警察是普通人，乔瑟夫只推开不打伤。阿布德尔是假死：乔瑟夫偷偷看了一眼怀表（伏笔）。
//   背景：tools\bg_new\calcutta_street.py / india_alley.py / varanasi_street.py / ganges_ghat.py（2026-10-11 重画），
//   坐标都从背景导出的 anchors 取（bgA），背景挪了位置剧情跟着走。
//   注意：进图时 Stage 会把定义里的 props / hotspots 各复制一份，进图以后再改 G.STAGES 的定义不影响现场——地图的定义都在 setStage 之前写好。
// ch04.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch04 || (window.JOJO_PARTS.ch04 = { links: [] });

  const G = window.G, J = G.J25, T = G.TPL, F = () => G.flags;
  const crew = ['jotaro', 'joseph', 'avdol', 'kakyoin', 'polnareff'];
  const lines = async (S, rows) => { for (const [who, text, expr] of rows) await S.say(who, text, expr ? { expr } : {}); };
  const hot = (id, x, y, label, tags, use, look, o = {}) => Object.assign({ id, x, y, label, tags, r: 22, ry: 120, use, look }, o);
  const sayBy = (S, p, map) => S.say(p.cid, T.by(p, map));
  const pick = (key, arr) => arr[(T.count(key) - 1) % arr.length];
  const follow = () => { if (G.party && G.party.rebuildFollow) G.party.rebuildFollow(); };
  // 第4章专用音效（tools\game_sfx.py 2026-10-11 新合成）：还没进数据包时用现成的顶上（直接播不存在的名字会记 missingSfx）
  const hasSnd = n => !!(G.audio && G.audio.has && G.audio.has(n));
  const snd = (name, alt, o = {}, ao = o) => { if (hasSnd(name)) G.audio.sfx(name, o); else if (alt) G.audio.sfx(alt, ao); };
  const amb = (S, name, alt, vol) => { if (hasSnd(name)) S.ambient(name, vol); else if (alt) S.ambient(alt, vol * .6); };
  const calmStands = () => { for (const a of (G.party && G.party.members) || []) if (a.stand && a.stand.visible && a.stand.mode !== 'recall') a.stand.recall({ sfx: false }); };
  const place = (S, cid, x, y, facing = 1) => { const a = S.actor(cid); if (a) { a.visible = true; a.follow = null; a.x = x; a.y = y; a.facing = facing; a.alpha = 1; S.unpose(a); } return a; };
  // 图集里有没有这个动作（先看 G.D.chars：直接 G.atlas 不存在的角色会记 missingImg）
  const hasChar = cid => !!(G.D && G.D.chars && G.D.chars[cid]);
  const hasAnim = (cid, name) => { if (!hasChar(cid)) return false; const A = G.atlas && G.atlas(cid); return !!(A && !A.missing && A._try && A._try(name)); };
  const hasProp = id => !!(G.D && G.D.props && G.D.props[id]);
  // 背景有没有某个 key 的图层（新背景画了碎玻璃 pick，旧背景没有就由剧情自己画裂纹）
  const bgHas = (bg, key) => { const b = G.D && G.D.bg && G.D.bg[bg]; return !!(b && (b.layers || []).concat(b.fg || []).some(l => l && l.key === key)); };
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
  const CAd = { arrive: [70, 164], spice: [250, 160], spice_vendor: [270, 154], chai: [370, 160], cow: [500, 166], taxi: [640, 152], rickshaw: [760, 152],
    shrine: [900, 150], roof: [1010, 46], alley_mouth: [1210, 152] };
  const ALd = { mirror_box: [28, 46, 68, 110], window_box: [208, 64, 288, 114], puddles: [[92, 172], [173, 172], [276, 172]], mirror: [48, 160], window: [248, 160],
    mirror_frame: [23, 42, 73, 114], window_frame: [204, 61, 292, 118], puddle_r: [[15, 3], [16, 3], [15, 3]],
    eye_a: [120, 163], eye_b: [211, 163], entrance: [300, 160] };
  const VSd = { arrive: [40, 164], fruit: [90, 152], police: [170, 164], newspaper: [285, 152], sweets: [400, 152], temple: [495, 150], ghat_stairs: [600, 152] };
  const GHd = { arrive: [60, 160], shrine: [169, 134], barrels: [[100, 166], [325, 166], [555, 166]] };
  const CA = k => bgA('calcutta_street', k, CAd[k]);
  const AL = k => bgA('india_alley', k, ALd[k]);
  const VS = k => bgA('varanasi_street', k, VSd[k]);
  const GH = k => bgA('ganges_ghat', k, GHd[k]);

  // ---------------------------------------------------------------- 说话的人
  const sayHH = (S, text, o = {}) => S.say('holhorse', text, Object.assign({ name: '荷尔·荷斯', actor: S.actor('holhorse_cut') }, o));
  const sayEmp = (S, text, o = {}) => { snd('empress_voice', null, { vol: .7, rate: .9 + Math.random() * .2 }); return S.say('empress', text, Object.assign({ name: '女帝' }, o)); };
  const sayNena = (S, text, o = {}) => S.say('nena', text, Object.assign({ name: '奈娜', actor: S.actor('nena_cut') }, o));

  // ---------------------------------------------------------------- 安妮（跟队 NPC，不能当队长；第2、3章同一套）
  function anneFollow(S) {
    if (!F().anneJoined || F().anneLeft) return null;
    let a = S.actor('anne');
    if (!a) a = S.spawn('anne', S.player.x - 34, S.player.y, { id: 'anne', team: 'npc', label: '安妮', name: '安妮' });
    a.visible = true; a.alpha = 1; S.unpose(a);
    S.follow(a, S.player); a.followSlot = 6; a.leadable = false;
    a.talk = async (S2) => {
      const L = S2.player && S2.player.cid;
      const t = F().c4AvdolDown
        ? pick('c4anSad', ['……那个算命的叔叔，真的不会回来了吗？', '我不哭。……你们也别哭。'])
        : L === 'jotaro' ? pick('c4anJo', ['好多人……别把我弄丢了。', '你都不觉得热吗？'])
          : L === 'polnareff' ? pick('c4anPol', ['牛舔你的时候，你叫得比我还大声。', '你一直在看那条巷子。……你在找谁？'])
            : L === 'joseph' ? pick('c4anJos', ['老爷爷，钱别再随便给了。', '到了印度，你说要送我上飞机的。'])
              : L === 'avdol' ? pick('c4anAv', ['你说这里像开罗？开罗也这么挤吗？', '算命的，你今天的脸色不太好。'])
                : pick('c4anKak', ['那边有卖芒果的！……樱桃就别想了。', '你说话还是那么客气。']);
      await S2.say('anne', t, { name: '安妮', actor: a });
    };
    return a;
  }

  // ================================================================ 第 7 战：皇帝 & 倒吊人（后巷 → 加尔各答街）
  //   星尘试炼只取段 2（J·凯尔 600，加尔各答街 [400,720]）：hangedSpec 的 o.trial 分支会把倒吊人段整个略掉
  //   机关沿用：倒吊人只在照得到波鲁纳雷夫的倒影里（镜子、橱窗、3 个水洼、两个路人的眼睛）；打碎镜窗、踢沙让路人闭眼、
  //   花京院每 12 s 弹一枚硬币——别的倒影都照不到人时它只能跳进硬币，光路上按 J 刺中它，三次后段 2：J·凯尔躲在路人身后。
  //   荷尔·荷斯（打不死）：开枪前 0.6 s 红色弯曲虚线，子弹照这条线拐弯飞；补：开枪时他在画面边上露个头（皇帝），跳弹音。
  //   2026-10-11 补：雨（背景 key rain）、镜子 / 橱窗碎了切背景 pick、倒吊人换倒影时一声 mirror_flash、打完雨停一道光。
  // 水洼照得到人的范围是水洼周围的一圈椭圆（rx × ry，和画出来的水洼大小对得上）；其余倒影只看横向。
  //   原来水洼也只比横向 ±20 px，不看 y：水洼画在最下面 y 172，站在 y 150 离它 20 多 px 也照得到，玩家只能猜
  const canReflect = (r, c) => !r.dead && (!r.expires || r.expires > c.t) && !(r.closedUntil > c.t)
    && (r.kind === 'puddle' ? Math.abs(r.x - c.player.x) < r.rx && Math.abs(r.y - c.player.y) < r.ry : Math.abs(r.x - c.player.x) < r.reach);
  const bez = (pts, u) => { const v = 1 - u; return [v * v * pts[0][0] + 2 * v * u * pts[1][0] + u * u * pts[2][0], v * v * pts[0][1] + 2 * v * u * pts[1][1] + u * u * pts[2][1]]; };
  // 倒吊人的画面：反光扫过还在的玻璃、碎掉的玻璃（背景没有碎玻璃 pick 时自己画裂纹）、藏身的那面里看得见它举刀；硬币、光路、荷尔·荷斯的红色弯曲虚线（W4 36f）
  function drawHanged(P, d, c) {
    const px = G.px, cx = G.cam.x || 0, t = c.t;
    if (d.phase) { if (d.blindUntil > t) { const x = c.player.x - cx; for (const r of [[0, 0, 320, 95], [0, 95, Math.max(0, x - 48), 85], [x + 48, 95, 320, 85]]) px.rect(P, ...r, '#050310', .9); } return; }
    for (const r of d.reflections) {
      const b = r.box; if (!b) continue;
      const x0 = b[0] - cx, y0 = b[1], x1 = b[2] - cx, y1 = b[3], w = x1 - x0, h = y1 - y0;
      if (r.dead) {
        if (d.bgGlass) continue;
        const ix = x0 + w * .45, iy = y0 + h * .42, len = Math.max(w, h) * .5;
        for (let k = 0; k < 9; k++) { const a = k * .7 + .3; px.line(P, ix, iy, ix + Math.cos(a) * len, iy + Math.sin(a) * len, '#1c2230', .95); }
        continue;
      }
      // 挨过一下的玻璃先裂开：让人看得出“打中了、再来一下就碎”（HP 20，J 一下 10）
      if (r.obj && r.obj.hp < (r.obj.maxHp || 20)) {
        const ix = x0 + w * .5, iy = y0 + h * .5, len = Math.max(w, h) * .32;
        for (let q = 0; q < 6; q++) { const a = q * 1.05 + .4; px.line(P, ix, iy, ix + Math.cos(a) * len, iy + Math.sin(a) * len, '#f4fbff', .9); }
      }
      const k = ((t * .7 + (r.kind === 'window' ? .8 : 0)) % 1.6) / 1.6;
      if (k < 1) { const sx = x0 + (w - h * .35) * k; px.line(P, sx, y1 - 2, sx + h * .35, y0 + 2, '#e8fbff', .55); px.line(P, sx + 3, y1 - 2, sx + 3 + h * .35, y0 + 2, '#ffffff', .3); }
      if (r === d.source) { px.rect(P, x0 + 1, y0 + 1, w - 2, h - 2, '#401018', .25); px.blitFrame(P, 'hangedman', d.knifeWarn > t ? 'attack' : 'idle', 0, Math.round((x0 + x1) / 2), y1 - 4, { alpha: .85 }); }
    }
    // 水洼：画出照得到人的那一圈（站进圈里才会被照，从上面绕过去 / 走远一点都是安全的），照到人的那一圈变红；
    //   人脚下再加一圈红环，不用去看被提示框压住的水洼也知道“水洼看到我了”
    for (const r of d.reflections) if (r.kind === 'puddle') {
      const x = r.x - cx, on = canReflect(r, c);
      px.ring(P, x, r.y, r.rx, 1, r === d.source ? '#ff5a4a' : on ? '#ffb0a0' : '#88bcda', on ? .95 : .4, r.ry / r.rx);
      px.ellipse(P, x - 12, r.y - 2, x + 12, r.y + 2, r === d.source ? '#ff8a80' : '#88bcda', null, 1, .65);
      if (on) px.ring(P, c.player.x - cx, c.player.y + 1, 9, 1, '#ff6a5a', .85, .3);
    }
    if (d.coinUntil > t) { const x = d.coinX - cx, yy = Math.round(58 + Math.abs(Math.sin((t - d.coinAt) * 6)) * 8); px.ellipse(P, x - 3, yy - 4, x + 3, yy + 4, '#ffe273'); px.plot(P, x - 1, yy - 2, '#ffffff'); }
    if (d.lightUntil > t) px.ring(P, d.coinX - cx, 64, 6 + Math.round(Math.sin(t * 30) * 2), 1, '#fff6c0');
    if (d.gun) { const pts = d.gun.curve, a = Math.floor(t * 16) % 2 ? .9 : .55; let last = bez(pts, 0); for (let i = 1; i <= 20; i++) { const nx = bez(pts, i / 20); if (i % 2) px.line(P, last[0] - cx, last[1] - 22, nx[0] - cx, nx[1] - 22, '#ff3040', a); last = nx; } }
  }
  const rehide = c => { const al = c.spec.allies || []; for (const a of G.party.members) if (a !== c.player && !al.includes(a.cid)) { a.visible = false; if (a.stand) a.stand.hide(); } };
  // 开枪时荷尔·荷斯在画面边上露个头（皇帝），开完枪缩回去
  function hhPeek(c, x, on) {
    let a = G.S.actor('hh_peek');
    if (!a && on) { a = G.S.spawn('holhorse', x, 158, { id: 'hh_peek', team: 'npc', name: '荷尔·荷斯' }); a.standReact = false; a.talk = null; }
    if (!a) return;
    a.visible = !!on; a.x = x; a.facing = x > c.player.x ? -1 : 1;
    if (on) G.S.pose(a, hasAnim('holhorse', 'shoot') ? 'shoot' : 'idle');
  }
  // J·凯尔身前的两个路人（挡刀）和“绕到另一边再打”的提示：剧情第 2 波和星尘试炼共用
  function guardJgeil(c, e) {
    c.data.civilians = [G.S.spawn('npc_townsfolk', 548, 164, { id: 'jgeil_civilian0', team: 'npc' }), G.S.spawn('npc_villager_f', 655, 164, { id: 'jgeil_civilian1', team: 'npc' })];
    e.onHitBy = (target, att) => { const n = c.data.civilians.find(a => Math.abs(a.x - target.x) <= 18 && att && (a.x - att.x) * (target.x - a.x) >= 0); if (!n) return null; att.stunT = .5; G.uifx.sfx('住手！他是无辜的！', att); return 'evade'; };
    G.defer(2.7, () => { if (J.valid(c)) G.ui.hint('J·凯尔躲在路人身后：绕到另一边再打！', 6); }, 'world');
  }
  // J·凯尔登场（第 2 波）：切到加尔各答街、把两个路人放在他前面挡刀。
  //   o.trial：星尘试炼里只打这一段，所以不切图（试炼自己把地图和血条都准备好了），也没有过场音效
  async function exposeJgeil(c, o) {
    const trial = !!(o && o.trial);
    if (c.data.phase || c.data.shifting) return;
    c.data.phase = 1;
    const ghost = c.boss; ghost.remove = true;
    G.world.shots = []; G.world.hazards = []; c.data.gun = null; hhPeek(c, 0, false);
    for (const a of c.data.reflectActors || []) a.remove = true;
    c.spec.arena = [400, 720];
    if (!trial) {
      if (G.STAGES.calcutta_ch4) G.STAGES.calcutta_ch4.state.rain = 1;
      snd('mirror_flash', 'glint', { vol: .8 });
      await J.transfer(c, 'calcutta_ch4', 460, 600);
      if (!J.valid(c)) return;
    }
    G.world.stage.state.rain = 1;
    rehide(c);
    const e = c.spawn({ actor: 'jgeil', kit: 'e_jgeil', boss: true, hp: 600, poiseMax: 40, x: 635, y: 163 });
    guardJgeil(c, e);
    // 名牌（左下）先放完再给提示：提示框在底部，同时出会压住名牌的副标题
    if (!trial) G.S.nameCard('jgeil');
  }
  // o.trial：星尘试炼只取第 2 波（倒吊人的解谜段不进试炼）——waves 只留 J·凯尔 600，
  //   onWave 按“他已经被逼现身”的状态补齐倒吊人段里会设好的 c.data.phase / civilians，其余靠 exposeJgeil 自己建
  function hangedSpec(o) {
    const trial = !!(o && o.trial);
    if (trial) {
      return {
        id: 'b07_hangedman', arena: [400, 720], music: 'battle', bench: 'hide',
        // 倒吊人段整个略掉：J·凯尔直接是这一战的 Boss（原来是倒吊人被逼现身后 c.spawn 出来的）
        waves: [[{ actor: 'jgeil', kit: 'e_jgeil', boss: true, hp: 600, poiseMax: 40, x: 635, y: 163 }]],
        onWave: async (S, i, es, a, c) => {
          Object.assign(c.data, { phase: 1, reflectActors: [], reflections: [], civilians: [], stabs: 0, gun: null });
          G.world.stage.state.rain = 1;
          guardJgeil(c, es[0]);
        },
        testHint: c => ({ phase: c.data.phase, civilians: (c.data.civilians || []).length }),
      };
    }
    return J.base('b07_hangedman', 'polnareff', [24, 296], {
      vs: 'emperor_hangedman', music: 'battle', allies: ['kakyoin'], bench: 'hide', gauge: { label: '光路截击', max: 3, value: 0 },
      kitOverride: { polnareff: { technique: { name: '踢沙', move: 'PO_SAND_KICK' } } },
      waves: [[{ actor: 'hangedman', kit: { hp: 3, speed: 0, moves: [], brain: () => true, dmgMul: () => 0 }, boss: true, hp: 3, untargetable: true, x: 48, y: 160, alpha: 0 }]],
      onWave: async (S, i, es, a, c) => {
        if (G.world.stage.id !== 'alley_ch4') { c.spec.arena = [24, 296]; await J.transfer(c, 'alley_ch4', 150, 48); rehide(c); }
        // 重试：上一次的镜窗可破坏物、路人眼睛、荷尔·荷斯的头是 S.spawn 生成的（不归战斗管），不清掉会一层层叠起来
        for (const o of G.world.stage.actors) if (o.id && /^(reflection_|eye_|jgeil_civilian|hh_peek)/.test(o.id)) o.remove = true;
        const st = G.world.stage; st.state.rain = 1; st.state.mirror = 0; st.state.window = 0; st.state.sunbeam = 0;
        amb(S, 'rain_loop', 'wind_loop', .35);
        const d = c.data;
        Object.assign(d, { phase: 0, reflectActors: [], reflections: [], stabs: 0, nextKnife: 2, nextGun: 2.5, nextCoin: 12, lightUntil: 0, coinUntil: 0, coinAt: 0, coinCheck: 0,
          blindUntil: 0, gun: null, knifeWarn: 0, lastSource: null, bgGlass: bgHas('india_alley', 'mirror') });
        const kak = S.actor('kakyoin');
        if (kak) { kak.minHp = 1; kak.hp = kak.maxHp = 100; kak.brain = () => true; kak.moves = []; kak.team = 'npc'; S.follow(kak, c.player); kak.visible = true; }
        for (const kind of ['mirror', 'window']) {
          const box = AL(kind + '_box'), x = AL(kind)[0], fr = AL(kind + '_frame');
          const r = { kind, x, y: box[3], box, reach: 95, dead: false };
          d.reflections.push(r);
          const o = S.spawn('prop:mirror_shard', x, 162, { id: 'reflection_' + kind, team: 'object', hp: 20, alpha: 0, shadow: false });
          Object.defineProperty(r, 'obj', { value: o, enumerable: false });   // testHint 把 reflections 原样交给快照，Actor 带循环引用，不能出现在可枚举字段里
          // wall：判定 = 整块玻璃的横向范围（combat.hitCheck），不再是地面上 x 一个点 + 上下 ±6 px（站偏了怎么挥都落空）
          o.breakable = { wall: [fr[0], fr[2]],
            onHit: () => {
              // 打中玻璃要有反馈：闪光落在玻璃上（命中火花只落在脚边的看不见的判定点上），裂纹由 drawHanged 画
              snd('mirror_flash', 'glint', { vol: .5, rate: 1.4 });
              G.combat.fxAt('glint', { x: (fr[0] + fr[2]) / 2, y: (fr[1] + fr[3]) / 2, size: 10 }, G.world.player, .25);
            },
            onBreak: () => {
              r.dead = true; G.world.stage.state[kind] = 1; S.sfx('glass_break'); snd('mirror_flash', null, { vol: .6, rate: .8 });
              for (let k = 0; k < 3; k++) d.reflections.push({ kind: 'shard', x: x + (k - 1) * 12, y: 165, reach: 18, expires: c.t + 3 });
            } };
          d.reflectActors.push(o);
        }
        // 水洼半径取背景导出的 puddle_r（画出来的大小）再放宽几 px，高度 ±10：站在水洼上方（y 比水洼小 10 px 以上）就照不到
        for (const [i, [x, y]] of AL('puddles').entries()) { const pr = AL('puddle_r')[i] || [15, 3]; d.reflections.push({ kind: 'puddle', x, y, rx: pr[0] + 6, ry: 10 }); }
        for (const [i, k] of ['eye_a', 'eye_b'].entries()) {
          const [x, y] = AL(k);
          d.reflections.push({ kind: 'eye', x, y: y - 18, reach: 70, closedUntil: 0 });
          const n = S.spawn(i ? 'npc_villager_f' : 'npc_townsfolk', x, y, { id: 'eye_' + i, team: 'npc' }); n.standReact = false; n.talk = null;
          d.reflectActors.push(n);
        }
        d.draw = (P, ctx) => drawHanged(P, d, ctx);
        // 提示框压在画面最下面，正好盖住水洼（y 172）和人的脚，所以从 12 s 缩到 7 s，并且保持一行
        S.hint(a > 0 ? '碎镜窗、I 踢沙、避开水洼；光路出现按 J。'
          : '倒吊人藏在倒影里！连按 J 碎镜窗、I 踢沙、避开水洼，等光路按 J。', 7);
      },
      tick(c, dt) {
        const d = c.data, p = c.player;
        if (d.phase) {
          if (c.boss && Math.floor(c.t) % 7 < 2) { const n = d.civilians && d.civilians[Math.floor(c.t / 7) % 2]; if (n && c.boss.state === 'idle') G.combat.walkTo(c.boss, n.x + (p.x < n.x ? 14 : -14), n.y, dt, 100); }
          return;
        }
        // 镜窗判定点被推走会离开原位（命中时 shove 对所有目标都生效），每帧拉回
        for (const r of d.reflections) if (r.obj && !r.obj.dead) r.obj.x = r.x;
        const rs = d.reflections.filter(r => canReflect(r, c));
        d.source = rs.length ? rs[Math.floor(c.t / 3) % rs.length] : null;
        if (d.source && d.source !== d.lastSource) snd('mirror_flash', null, { vol: .45 });
        if (d.source) { d.lastSource = d.source; d.lastSourceX = d.source.x; }
        if (c.t >= d.nextKnife) {
          d.nextKnife = c.t + 2.6;
          if (d.source) { const r = d.source; c.boss.x = r.x; d.knifeWarn = c.t + .5; G.audio.sfx('slash'); c.hazard({ owner: c.boss, shape: 'rect', x0: p.x - 14, x1: p.x + 14, y0: p.y - 8, y1: p.y + 8, warn: .5, dur: J.f(4), tier: 'W1', dmg: 14, guardSourceX: r.x, guardFromOwner: true, consume: true }); }
        }
        // 荷尔·荷斯：先亮 0.6 s 红色弯曲虚线（规划 W4 36f），子弹照这条线飞；走出线外、面朝枪口按住 L，或精准弹反（キィン！）
        if (c.t >= d.nextGun && !d.gun) {
          d.nextGun = c.t + 2.5;
          const x = p.x < 160 ? 306 : 14, y = 164;
          d.gun = { x, y, at: c.t + J.f(36), curve: [[x, y], [160, 115], [p.x, p.y]] };
          hhPeek(c, x, true);
          G.combat.fxAt('glint', { x, y: y - 22, size: 8 }, c.boss, .6); G.audio.sfx('glint', { vol: .6 });
        }
        if (d.gun && c.t >= d.gun.at) {
          const g = d.gun; d.gun = null;
          G.audio.sfx('gunshot', { vol: .7 }); snd('ricochet', null, { vol: .55 });
          c.shoot(c.boss, { kind: 'bullet', dmg: 12, curve: g.curve, curveDur: .45, life: 1, reflect: true, guardSourceX: g.x }, { x: g.x, y: g.y, z: 22 });
          G.defer(.5, () => { if (J.valid(c) && !c.data.gun) hhPeek(c, g.x, false); }, 'world');
        }
        // 硬币：弹起后在半空停 40f；0.4 s 后（硬币到顶）没有别的倒影照到人，倒吊人只能跳进硬币——光路亮 30f，这期间按 J
        if (c.t >= d.nextCoin) { d.nextCoin = c.t + 12; d.coinX = p.x; d.coinAt = c.t; d.coinUntil = c.t + J.f(40); d.coinCheck = c.t + .4; G.audio.sfx('coin'); G.ui.hint('花京院弹起了硬币——别让别的倒影照到你！', 2.5); }
        if (d.coinCheck && c.t >= d.coinCheck) {
          d.coinCheck = 0;
          if (!rs.length) { d.lightFrom = d.lastSourceX || 48; d.lightUntil = c.t + J.f(30); d.interceptUntil = c.t + J.f(30); G.audio.sfx('glint'); snd('mirror_flash', null, { vol: .8, rate: 1.2 }); G.ui.hint('光路出现！现在按 J！', 1.5); }
          else G.ui.hint('还有倒影照到你！打碎镜窗、扬沙，走离水洼。');
        }
        if (d.interceptUntil > c.t && G.input.hit('attack') && Math.abs(p.x - d.coinX) <= 48) {
          d.interceptUntil = 0; d.lightUntil = 0; d.stabs++; c.gauge.value = d.stabs; G.input.consume('attack');
          G.combat.fxAt('shatter', { src: 'prop:mirror_shard', logical: 'idle', x: d.coinX, y: 78, pieces: 44, dur: .9 }, p, .9); G.audio.sfx('slash'); G.shake(3, .25);
          if (d.stabs >= 3) exposeJgeil(c, o).catch(G.cancelIgnore);
        }
      },
      after: async (S, es, a, c) => {
        for (const n of [...(c.data.reflectActors || []), ...(c.data.civilians || [])]) n.remove = true;
        hhPeek(c, 0, false);
        c.data.jgeilX = es[0] ? es[0].x : 640;
      },
      testHint: c => ({ phase: c.data.phase, stabs: c.data.stabs, coinIn: c.data.nextCoin - c.t, intercept: c.data.interceptUntil > c.t,
        activeReflections: (c.data.reflections || []).filter(r => canReflect(r, c)).map(r => ({ kind: r.kind, x: r.x })), reflections: c.data.reflections }),
    });
  }
  const HANGED = () => hangedSpec({ trial: false });
  // 工厂化时漏了旧的直调入口：剧情（后巷伏击之后）和 G.DEV.ch4Hanged 仍按 G.BOSS25.hanged() 取配置，缺了它第 4 章在倒吊人战前就抛 TypeError 走不通。
  G.BOSS25.hanged = HANGED;

  // ================================================================ 第 8 战：女帝（河坛）
  //   机关沿用：女帝长在乔瑟夫左臂上（成长 0→3 级，吃到东西 +0.3）、J 伤害 ×0.7、每 6 s 抢一次操作（左右颠倒 1 s）、两个警察追来缠人
  //   （J 只推开不伤人）；成长到 1 级后 U 念写 → 3 s 指向柏油桶；走到柏油桶按 E，手臂按进去 → 连打波纹 → 胜。
  //   2026-10-11 补：3 级的帧（l3）、印度警察的皮肤、木桶 / 柏油桶分开画（念写指到时柏油桶冒出黑亮的柏油）、警哨、女帝的声音、河坛环境音。
  const barrelProp = tar => (hasProp('tar_drum') ? 'tar_drum' : 'tar_barrel');
  // 贴在乔瑟夫前臂上的女帝：l0–l2 原大、l3 ×0.8，横向偏移按级 7 / 8 / 10 / 12（美术代理的对照图 tools\art\_preview\ch4_女帝缩放对照.png；
  //   原来的 .34 + 级 × .06 让 l0 / l1 只剩 2–5 px，根本看不见）
  const EMP_SCALE = [1, 1, 1, .8], EMP_DX = [7, 8, 10, 12];
  G.BOSS25.empress = () => J.base('b08_empress', 'joseph', [20, 620], {
    vs: 'empress', music: 'battle', bench: 'hide', gauge: { label: '女帝成长', max: 3, value: 0 },
    waves: [[{ actor: 'empress', kit: 'e_empress', boss: true, hp: 600, minHp: 1, x: 150, y: 160 }]],
    kitOverride: { joseph: { special: J.special(0, '念写：U → 柏油方向', c => c.data.growth >= 1, async (S, p, c, C) => {
      c.data.radarUntil = c.t + 3; C.fx('vines', { x0: p.x, y0: p.y - 15, x1: p.x + 32, y1: p.y - 40, t1: .5 }, { life: 1.2 }); S.sfx('camera_shutter'); await C.wait(.35);
    }, 8) } },
    onWave: async (S, i, es, a, c) => {
      const d = c.data;
      for (const o of G.world.stage.actors) if (o.id && /^(tar_barrel_|empress_police_)/.test(o.id)) o.remove = true;
      Object.assign(d, { growth: F().empressFruit ? .3 : 0, reverseAt: 6, radarUntil: 0, tarIndex: 1, barrels: [], police: [], policeAt: 5, whistled: false, baseOut: c.player.dmgOut || 1 });
      c.player.dmgOut = d.baseOut * .7;
      const id = barrelProp();
      // 三只桶：背景导出的第一只（x 100）正好在左边角楼脚下、和角楼抢，挪到台阶前的 x 180（画背景的代理建议）
      const BAR = GH('barrels').map(([x, y], k) => [k === 0 && x < 150 ? 180 : x, y]);
      for (const [i2, [x, y]] of BAR.entries()) { const b = S.spawn('prop:' + id, x, y, { id: 'tar_barrel_' + i2, team: 'npc', shadow: false }); b.frozen = 0; b.standReact = false; d.barrels.push(b); }
      const india = hasAnim('npc_police', 'india_idle');
      for (const [i2, x] of [50, 600].entries()) { const n = S.spawn('npc_police', x, 164, { id: 'empress_police_' + i2, team: 'npc' }); if (india) n.skin = 'india'; n.standReact = false; n.talk = null; d.police.push(n); }
      // 女帝长在乔瑟夫的手臂上：Boss 本体只留判定和血条（透明），画面上是贴在前臂的小头，张嘴时换 bite 帧
      es[0].alpha = 0; es[0].shadow = false;
      const maxLv = hasAnim('empress', 'l3_idle') ? 3 : 2;
      d.draw = (P, ctx) => {
        const px = G.px, p = ctx.player, b = ctx.boss, level = Math.min(maxLv, Math.floor(d.growth)), f = p.facing || 1, bite = !!(b && (b.tele || b.atk));
        px.blitFrame(P, 'empress', 'l' + level + (bite ? '_bite' : '_idle'), 0, Math.round(p.x - (G.cam.x || 0) - f * EMP_DX[level]), Math.round(p.y - (p.z || 0) - 14), { scale: EMP_SCALE[level], flip: f < 0 });
        if (d.radarUntil > ctx.t) { const x = d.barrels[d.tarIndex].x - (G.cam.x || 0); px.ring(P, x, 155, 16, 1, '#ffd84a'); }
      };
      S.hint(a > 0 ? '一级后按 U 念写，找到柏油桶按 E。' : '女帝打不得！一级后按 U 念写找柏油桶，走过去按 E。', 10);
    },
    events: [{ when: t => t >= 4, run: async S => {
      await lines(S, [['joseph', '你下一句要说的是——“杀人犯！”']]);
      await sayEmp(S, '杀人犯！……咦？');
      S.sfx('sting_shock');
    } }],
    tick(c, dt) {
      const d = c.data, p = c.player, b = c.boss;
      d.growth = Math.min(3, d.growth + dt / 20); c.gauge.value = d.growth;
      b.idleAnim = 'l' + Math.min(hasAnim('empress', 'l3_idle') ? 3 : 2, Math.floor(d.growth)) + '_idle'; b.x = p.x - 8; b.y = p.y; b.z = 20;
      // 念写指到的那只桶冒出柏油（tar_drum 第 1 帧）；其他时候三只一样
      d.barrels.forEach((a, i) => { a.frozen = (i === d.tarIndex && d.radarUntil > c.t) ? 1 : 0; });
      if (c.t >= d.reverseAt) { d.reverseAt = c.t + 6; p.controlReverseUntil = G.clk.world + 1; G.ui.hint('手臂在乱抓！左右颠倒一秒。'); snd('empress_voice', null, { vol: .5, rate: .9 + Math.random() * .2 }); }
      for (const n of d.police) {
        G.combat.walkTo(n, p.x + (n.x < p.x ? -18 : 18), p.y, dt, 38);
        if (n.anim === 'walk' && hasAnim('npc_police', 'india_run')) G.S.pose(n, 'run');
        if (!d.whistled && c.t >= 4.5) { d.whistled = true; snd('police_whistle', 'sting_shock', { vol: .7 }); }
        if (Math.abs(n.x - p.x) < 22 && c.t >= d.policeAt) { p.rootT = .5; d.policeAt = c.t + 3; G.audio.sfx('sting_shock'); }
        if (G.input.hit('attack') && Math.abs(n.x - p.x) < 55) { n.x += Math.sign(n.x - p.x || 1) * 35; G.uifx.sfx('退开！', p); }
      }
      if (G.input.okHit() && !d.qteBusy) {
        const near = d.barrels.findIndex(a => Math.abs(a.x - p.x) < 26);
        if (near < 0) return;
        G.input.consumeOk();
        if (near !== d.tarIndex) { G.ui.hint('这桶不是柏油。用 U 念写找方向。'); return; }
        J.qte(c, async () => {
          G.audio.sfx('drain'); snd('slime', null, { vol: .6, rate: .7 });
          await sayEmp(G.S, '动不了……这是什么！');
          const ok = await G.S.clash({ label: '隐者之紫！波纹——！（连按 J）', time: 4 });
          if (!J.valid(c)) return;
          if (ok) { G.S.fx('vines', { x0: p.x - 28, y0: p.y, x1: p.x + 20, y1: p.y - 25, t1: .6 }, { life: 1.4 }); G.audio.sfx('hamon'); c.end(); }
          else { d.growth = Math.min(3, d.growth + 1); d.tarIndex = (d.tarIndex + 1) % 3; G.ui.hint('女帝挣脱了！柏油桶换了位置。'); }
        }).catch(G.cancelIgnore);
      }
    },
    after: async (S, es, a, c) => { for (const n of [...c.data.barrels, ...c.data.police]) n.remove = true; },
    testHint: c => ({ growth: c.data.growth, tarIndex: c.data.tarIndex, barrels: c.data.barrels.map(a => a.x), radar: c.data.radarUntil > c.t, reversed: c.player.controlReverseUntil > G.clk.world }),
  });

  // ================================================================ 加尔各答街（calcutta_ch4，calcutta_street，1280 宽）
  function memberTalkCalcutta() {
    T.memberTalk({
      joseph: async S => S.say('joseph', pick('c4joA', ['加尔各答……人口一千万。这里的人比香港还多。', '钱包要贴身放。刚才那群小孩，差点把我的表也摸走了。', '再往西走，就是贝拿勒斯。'])),
      avdol: async S => S.say('avdol', pick('c4avA', ['印度就是这样——第一次来的人，不是爱上她，就是受不了她。', '今天早上的牌是『塔』。……突如其来的灾难。', '这里的气味，让我想起开罗。'])),
      kakyoin: async S => S.say('kakyoin', pick('c4kakA', ['芒果、香料、牛……感官全都被占满了。', '波鲁纳雷夫从下火车起，就一直在看人的手。'])),
      polnareff: async S => S.say('polnareff', pick('c4polA', ['那只牛舔了我一脸……我的发型！', '两只右手的男人……他就在这座城市的某个地方。我感觉得到。'])),
      jotaro: async S => S.say('jotaro', pick('c4joA', ['……吵。', '……'])),
    });
  }
  // 楼顶的牛仔帽人影：背景 pick roof_hh（走到 x 680 以后才出现）
  function setupCalcutta() {
    const st = G.STAGES.calcutta_ch4;
    st.props = []; st.triggers = [];
    st.state = Object.assign({}, st.state, { rain: 0, roof_hh: 0, sunbeam: 0 });
    const [sx, sy] = CA('spice_vendor'), [cx, cy] = CA('chai'), [kx, ky] = CA('cow'), [rx, ry] = CA('rickshaw');
    const cow = hasChar('npc_cow');
    st.npcs = [
      T.npc('npc_merchant', 'spice_vendor', sx, sy, { facing: -1, label: '香料小贩', name: '香料小贩', talk: async S => {
        await S.say('npc_merchant', pick('c4spice', ['姜黄、孜然、小豆蔻！闻一闻，不要钱！', '外国人？要不要咖喱粉？带回家就能做。']), { name: '香料小贩', actor: S.actor('spice_vendor') });
        if (S.player.cid === 'avdol') await S.say('avdol', '……这里的气味，让我想起开罗。');
      } }),
      T.npc('npc_townsfolk', 'chai_seller', cx + 10, cy - 6, { facing: -1, label: '茶摊', name: '茶摊老板', talk: async S => {
        await S.say('npc_townsfolk', pick('c4chai', ['Chai！热的奶茶！一杯很便宜！', '天要下雨了。……雨季还没过完呢。']), { name: '茶摊老板', actor: S.actor('chai_seller') });
        if (S.player.cid === 'joseph') await S.say('joseph', '这么热的天喝热奶茶……印度人真是了不起。');
      } }),
      T.npc(cow ? 'npc_cow' : 'npc_townsfolk', 'holy_cow', kx, ky, { facing: -1, label: '圣牛', name: '圣牛', talk: async (S) => {
        const me = S.actor('holy_cow'), p = S.player;
        if (p.cid === 'polnareff' || T.count('c4cow') === 1) {
          snd('cow_moo', null, { vol: .6 });
          if (me && hasAnim('npc_cow', 'lick')) S.pose(me, 'lick');
          snd('lick', null, { vol: .8 }); S.shake(1, .15);
          await S.say(p.cid === 'polnareff' ? 'polnareff' : p.cid, p.cid === 'polnareff' ? '牛舔了我一脸……Mon dieu！我的发型！' : T.by(p, { jotaro: '……', joseph: '它舔我！……这是表示欢迎吗？', avdol: '圣牛。在印度，谁也不会赶它走。', _: '牛舔了一下。' }));
          if (me) S.unpose(me);
          return;
        }
        snd('cow_moo', null, { vol: .5 });
        await sayBy(S, p, { kakyoin: '它在嚼一张纸箱。……真自在。', avdol: '圣牛。在印度，谁也不会赶它走。', _: '牛慢吞吞地嚼着什么。' });
      } }),
      T.npc('npc_townsfolk', 'rickshaw_puller', rx + 14, ry + 4, { facing: -1, label: '人力车夫', name: '人力车夫', talk: async S => {
        await S.say('npc_townsfolk', pick('c4rick', ['先生，坐车吗？去哪儿都行！', '下雨天我跑得最快，别的车都堵着呢。']), { name: '人力车夫', actor: S.actor('rickshaw_puller') });
      } }),
    ];
    st.hotspots = [
      hot('spice', CA('spice')[0], CA('spice')[1], '香料摊', [],
        async (S, h, p) => sayBy(S, p, { avdol: '这里的气味，让我想起开罗。', polnareff: '阿嚏！……这什么粉，辣死了！', kakyoin: '红的、黄的、绿的……像一盒颜料。', _: '一袋袋彩色的香料粉。' }), null, { ly: 100 }),
      hot('taxi', CA('taxi')[0], CA('taxi')[1], '黄色出租车', [],
        async (S, h, p) => sayBy(S, p, { joseph: '印度的车都这么开吗？……喇叭比刹车用得还多。', jotaro: '……', _: '一辆圆头的黄色出租车，喇叭响个不停。' }), null, { ly: 100 }),
      hot('shrine', CA('shrine')[0], CA('shrine')[1], '路边的神龛', [],
        async (S, h, p) => sayBy(S, p, { avdol: '……愿这段路平安。', polnareff: '神啊，让我先找到那个家伙。', _: '路边的小神龛，供着花环和油灯。' }), null, { ly: 100 }),
      // 楼顶：承太郎 U（细节）看得见那个人影；人影出现前查看只是普通的楼顶
      hot('roof', CA('roof')[0], 152, '楼顶', ['detail'],
        async (S, h, p) => S.say(p.cid, F().c4Roof ? '……那边楼顶上，有个戴牛仔帽的家伙。' : '旧楼的屋顶上晾满了衣服。'),
        async (S, h, p) => {
          if (!F().c4Roof) { await S.say('jotaro', '……没什么。'); return; }
          await S.say('jotaro', '那边楼顶上，有个戴牛仔帽的家伙在看我们。');
          await S.say('polnareff', '牛仔帽？……在哪？'); S.state('roof_hh', 0); await S.say('jotaro', '……不见了。');
        }, { r: 40 }),
      hot('alley_mouth', CA('alley_mouth')[0], CA('alley_mouth')[1], '巷口', [],
        async () => { F().ch4Alley = true; }, null, { ly: 96 }),
    ];
  }

  Object.assign(P, {
    G, J, T, F, crew, lines, hot, follow, snd, amb, calmStands, place, hasAnim, drawProp, CA, AL, VS,
    GH, sayHH, sayEmp, sayNena, anneFollow, hangedSpec, HANGED, EMP_SCALE, EMP_DX,
    memberTalkCalcutta, setupCalcutta,
  });
})();
