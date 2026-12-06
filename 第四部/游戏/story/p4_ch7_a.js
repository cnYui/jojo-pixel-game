// 第7章　商店街 / 灰姑娘与枯萎穿心攻击（开发脚本 第四部/docs/第7章_开发脚本.md；地图后缀 _ch7）。整章流程：
//   节拍 1 篇章卡 → 日历地图（两枚图钉 + 1999年7月）→ 2 灰姑娘美容院（由花子换脸）→ 3 约会自由走动（康一记下“她的脸”四条线索）
//   → 4 口红、拥抱、三十分钟到了 → 5 戴口罩的由花子、美容院 → 6 六张脸解谜（康一押上自己的眼睛）
//   → 7 几天后，裁缝店的纽扣和登记簿 → 白光 → 8 枯萎穿心攻击 → 第 11 战段 A → 10 承太郎倒下、回音 ACT3 → 段 B
//   → 12 本体被拖出小巷、「我拒绝」→ 段 C → 14 他看得见替身、黑屏 → 15 修复光自由走动（追到美容院门口断掉）
//   → 16 吉良视角（辻彩之死只在旁白里）→ 17 走出美容院的上班族、第二天、To Be Continued
//   克制：由花子“脸变丑”只给背影和口罩；爆炸只给白光和焦黑；吉良切手只给黑屏 + 闷响；修复光只画一道金线；辻彩之死只有旁白；
//   川尻浩作本人只给剪影。第 11 战三段在 story/p4_ch7_fights.js（G.P4CH7）。
// p4_ch7.js 按顺序拆成 3 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch7 || (window.JOJO_PARTS.p4_ch7 = { links: [] });

  const G = window.G, { base, walls } = G.p4Stage;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const R = () => G.P4CH7;
  const F = () => G.flags;
  const now = () => (G.clk ? G.clk.world : 0);
  const NAME_TOP = 100;
  // 别章画的人（由花子 / 亿泰 / 吉良 / 杀手皇后）：正式图合进来以前用 ph7_* 占位，R().cid 自动挑
  const cid = (c) => (R() ? R().cid(c) : c);
  const YK = () => cid('yukako');

  Object.assign(G.NAMES, {
    aya: '辻彩', cinderella: '灰姑娘', echoes3: '回音 ACT3', sha: '枯萎穿心攻击', kawajiri: '穿西装的男人', tailor: '裁缝店老板',
    ph7_yukako: '由花子', ph7_okuyasu: '亿泰', ph7_kira: '吉良', ph7_killerqueen: '杀手皇后',
  });
  if (!G.NAMES.yukako) G.NAMES.yukako = '由花子';
  if (!G.NAMES.okuyasu) G.NAMES.okuyasu = '亿泰';
  if (!G.NAMES.kira) G.NAMES.kira = '吉良';

  // ================================================================ 地图（docs/第7章_背景.md）
  const ST = G.STAGES;
  ST.map_ch7 = base('map_ch7', 'morioh_map', 320, { yMin: 160, yMax: 170, music: null, obstacles: [] });
  ST.salon_ch7 = base('salon_ch7', 'cinderella_salon', 480, { obstacles: walls(12, 468, 480), state: { night: 0 } });
  ST.date_ch7 = base('date_ch7', 'morioh_grand_hotel', 480, { state: { pm: 0 } });
  ST.tailor_ch7 = base('tailor_ch7', 'tailor_shop', 480, { music: 'tension', obstacles: walls(12, 440, 480), state: { after: 0 } });
  ST.street_ch7 = base('street_ch7', 'morioh_avenue', 960, { music: 'tension', state: { after: 0, closed: 0, pm: 0 } });
  const clearStage = (id) => Object.assign(ST[id], { npcs: [], hotspots: [], triggers: [] });
  const anc = (bg, k, d) => { const b = G.D && G.D.bg && G.D.bg[bg]; return (b && b.anchors && b.anchors[k]) || d; };

  // 日历地图：两枚新图钉（杜王町地图上本来没有这两处的锚点，开章时补上），红章换成「1999年7月」
  P4().CAL.ch7 = { pins: [{ at: 'ch7_salon', label: '灰姑娘美容院' }, { at: 'ch7_tailor', label: '裁缝店' }], stamp: 'stamp_199907' };

  const pool = (c) => G.party._actor(c);
  function place(S, c, x, y, facing, o = {}) {
    const a = pool(c), W = G.world;
    Object.assign(a, { x, y, z: 0, facing: facing || 1, follow: null, hold: false, script: null, state: 'idle', remove: false, rot: 0, alpha: 1, tint: null });
    a.visible = o.visible !== false;
    if (W.player !== a) a.team = 'npc';
    a.play(a.idleAnim || 'idle');
    W.stage.add(a);
    return a;
  }
  const focus = (o) => { G.world.focus = o; };
  const snapTo = (o) => { G.world.focus = o; G.world.snapCamera(); };
  // 倒在地上：有 down 动作就用，没有就整个人横过来（康一、由花子占位都没画 down）
  function lieDown(S, a) {
    if (!a) return;
    if (a.atlas && a.atlas.has && a.atlas.has('down')) { S.pose(a, 'down'); return; }
    S.pose(a, 'hurt');
    a.rot = -Math.PI / 2;
  }
  function getUp(S, a) { if (!a) return; a.rot = 0; S.unpose(a); }

  // ================================================================ 节拍 1 篇章卡 → 日历地图
  async function beatCalendar(S) {
    S.player.visible = false;
    await S.setStage('map_ch7', { x: 160, y: 165, music: null });
    const mapA = G.D.bg.morioh_map.anchors, ui = G.D.ui.map || {};
    mapA.ch7_salon = mapA.ch7_salon || [214, 86];
    mapA.ch7_tailor = mapA.ch7_tailor || [188, 100];
    const old = ui.stamp;
    if (ui.stamp_199907) ui.stamp = ui.stamp_199907;
    // 叠加层每帧都读 ui.map.stamp：关掉日历以后再换回序章的红章
    let cal = null;
    try {
      cal = await P4().calendar(S, 'ch7', { hold: 1.8 });
      S.mark('ch7_calendar');
      await S.fadeOut(0.45);
    } finally { if (cal) cal.close(); ui.stamp = old; }
  }

  // ================================================================ 节拍 2 灰姑娘美容院：由花子换脸
  async function beatSalon(S) {
    const door = anc('cinderella_salon', 'door', [31, 148]), chair = anc('cinderella_salon', 'chair1', [176, 148]);
    await S.setStage('salon_ch7', { x: 60, y: 160, music: 'daily', fade: false });
    S.player.visible = false;
    const yk = S.spawn(YK(), door[0], door[1] + 10, { id: 'yukako', facing: 1, name: '山岸由花子' });
    const aya = S.spawn('aya', 120, 150, { id: 'aya', facing: -1 });
    snapTo({ x: 160 });
    await S.fadeIn(0.6);
    S.location('salon', { y: NAME_TOP });
    S.sfx('ding', 0.6);
    await S.walk(yk, 76, 158, { speed: 34 });
    S.mark('ch7_salon');
    await S.narrate('康一君说过，他喜欢的是“真正的我”。……可真正的我，到底是什么样子？', { pos: 'top' });
    S.face(aya, yk);
    await S.say('aya', '欢迎光临。你是来找“恋爱运”的吧？', { expr: 'smile' });
    S.nameCard('aya', { y: NAME_TOP });
    await S.say(YK(), '你、你怎么知道……', { expr: 'shock', actor: yk });
    await S.say('aya', '人的脸决定了别人怎么看你。眉毛、眼角、嘴角，差一毫米，运气就完全不一样。');
    await S.say('aya', '先试三十分钟吧。请坐，闭上眼睛。');
    await S.walk(yk, chair[0], chair[1] + 6, { speed: 40 });
    S.face(yk, -1);
    await S.walk(aya, chair[0] - 26, chair[1] + 6, { speed: 40 });
    S.face(aya, 1);
    // 灰姑娘从辻彩身后浮出来：指尖一挑，五官像贴纸一样揭下、换上（只给光，不画脸的变化）
    const cin = S.spawn('cinderella', aya.x - 4, aya.y - 1, { id: 'cinderella', facing: 1, alpha: 0, shadow: false });
    cin.z = 10;
    S.sfx('stand_summon_hiero', 0.6);
    await S.animate(0.5, (k) => { cin.alpha = 0.85 * k; cin.x = aya.x - 4 + 14 * k; });
    S.standCard('cinderella', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(0.9);
    for (let i = 0; i < 3; i++) {
      S.sfx('sparkle', 0.6);
      S.fx('sparkles', { x: yk.x, y: yk.y - 30, n: 6 }, { life: 0.5 });
      await S.wait(0.35);
    }
    S.flash(0.2, 0.6, '#ffe0f0');
    S.mark('ch7_makeover');
    await S.animate(0.4, (k) => { cin.alpha = 0.85 * (1 - k); });
    cin.remove = true;
    await S.say('aya', '好了，请看镜子。……三十分钟以内，你的魅力谁也挡不住。', { expr: 'smile' });
    S.face(yk, 1);
    await S.say(YK(), '这、这是我……？', { expr: 'smile', actor: yk });
    await S.fadeOut(0.5);
  }

  // ================================================================ 节拍 3 约会自由走动：康一记下“她的脸”
  //   四条线索的顺序 = 解谜里对照的顺序；FACES[n] = 第 n 号脸每条对得上（1）还是对不上（0）（docs/第7章_背景.md 的六张脸表）
  const CLUES = ['齐刘海，两边长发垂下', '眉毛细长，尾巴上挑', '眼角上挑', '不笑时嘴角是平的'];
  const FACES = { 1: [0, 0, 0, 0], 2: [0, 0, 0, 0], 3: [0, 0, 0, 0], 4: [1, 1, 1, 1], 5: [0, 0, 1, 0], 6: [0, 1, 0, 1] };
  const RIGHT = 4;
  P.mem = null;
  const gotN = () => (P.mem ? P.mem.got.filter(Boolean).length : 0);
  function tick(g, x, y, ok) {
    if (ok) { g.fillStyle = '#2a8a3a'; for (let k = 0; k < 4; k++) g.fillRect(x + 1 + k, y + 4 + k, 2, 2); for (let k = 0; k < 6; k++) g.fillRect(x + 4 + k, y + 6 - k, 2, 2); }
    else { g.fillStyle = '#c03030'; for (let k = 0; k < 8; k++) { g.fillRect(x + 1 + k, y + 1 + k, 2, 2); g.fillRect(x + 8 - k, y + 1 + k, 2, 2); } }
  }
  // 画面右上「康一的记忆」：照序章超市清单的样子；face = 解谜时正在看的那张脸（每条打勾 / 打叉）
  function memoBox(g, face) {
    const x0 = 438, y0 = face ? 110 : 10, x1 = 630, rows = CLUES.length;
    const y1 = y0 + 28 + rows * 18;
    G.ui.box(g, x0, y0, x1, y1, { fill: 'rgba(250,244,226,0.95)' });
    P4().text(g, face ? face + ' 号 vs 康一的记忆' : '康一的记忆：她的脸', x0 + 10, y0 + 7, '#5a3a20', 12, 'left', null);
    CLUES.forEach((s, i) => {
      const y = y0 + 26 + i * 18, got = P.mem && P.mem.got[i];
      g.fillStyle = '#5a3a20'; g.fillRect(x0 + 10, y + 1, 12, 12);
      g.fillStyle = '#faf4e2'; g.fillRect(x0 + 11, y + 2, 10, 10);
      if (face && got) tick(g, x0 + 11, y + 2, FACES[face][i] === 1);
      else if (!face && got) tick(g, x0 + 11, y + 2, true);
      P4().text(g, got ? s : '？？？', x0 + 28, y, got ? '#3a2a1a' : '#9a8a70', 12, 'left', null);
    });
  }
  function memoOpen() {
    P.mem = { got: [false, false, false, false] };
    P.mem.h = P4().overlay((g) => {
      const W = G.world;
      if (!W || W.insert || (G.S && G.S.cardOn) || P.mem.hide) return;
      if (G.ui.dlg && G.ui.dlg.y0 < 100) return;
      memoBox(g, null);
    });
  }
  async function gotClue(S, i, line) {
    if (!P.mem || P.mem.got[i]) return;
    P.mem.got[i] = true;
    F()['ch7c' + i] = true;
    S.sfx('pop', 0.7); S.sfx('sparkle', 0.4);
    await S.say('koichi', line);
    S.hint('记下了：' + CLUES[i] + '（' + gotN() + ' / 4）', 3);
    if (gotN() === 4) S.mark('ch7_clues');
  }
  async function talkYukako(S, me) {
    if (!P.mem.got[0]) {
      await T().say(S, me, '……别一直盯着我看嘛。', { expr: 'smile' });
      await gotClue(S, 0, '（刘海剪得整整齐齐，两边的长发一直垂到腰。）');
      return;
    }
    if (gotN() >= 3 && !P.mem.got[3]) {
      await T().say(S, me, '我只是……不习惯被人这么夸。');
      await gotClue(S, 3, '（她不笑的时候，嘴抿成一条直线。）');
      return;
    }
    await T().say(S, me, F().ch7c3 ? '康一君，今天谢谢你陪我。' : '那边的露天座，要不要坐一下？', { expr: 'smile' });
  }
  function setupDate() {
    const t1 = anc('morioh_grand_hotel', 'table1', [344, 150]), t2 = anc('morioh_grand_hotel', 'table2', [398, 150]);
    const door = anc('morioh_grand_hotel', 'hotel_door', [151, 146]), sign = anc('morioh_grand_hotel', 'sign', [461, 82]);
    Object.assign(ST.date_ch7, {
      npcs: [
        T().npc(YK(), 'yukako', 300, 156, { facing: -1, label: '由花子', talk: talkYukako }),
        T().npc('clerk', 'doorman', door[0] + 18, 152, { facing: 1, label: '门童', name: '门童',
          talk: async (S, me) => { await T().say(S, me, '杜王大酒店，欢迎光临。……那位白衣服的先生，今天出门了。'); } }),
      ],
      hotspots: [
        { id: 'table1', x: t1[0], y: 152, r: 14, ry: 10, label: '露天座', use: async (S) => {
          if (P.mem.got[1]) { await S.say(null, '空着的露天座。'); return; }
          await S.say(null, '两个人坐下。由花子低着头搅咖啡。');
          await gotClue(S, 1, '（她的眉毛又细又长，尾巴往上挑。）');
        } },
        { id: 'table2', x: t2[0], y: 152, r: 14, ry: 10, label: '露天座', use: async (S) => {
          if (P.mem.got[2]) { await S.say(null, '桌上还留着两个咖啡杯。'); return; }
          await S.say(YK(), '……你在看什么？', { name: '由花子', expr: 'rage' });
          await gotClue(S, 2, '（就算现在变温柔了，眼角还是往上吊着，有点凶。）');
        } },
        { id: 'menu', x: sign[0], y: 152, r: 12, label: '菜单板', use: async (S) => {
          await S.say(null, '今日推荐：草莓芭菲。');
          await S.say('koichi', '（一份要一千二……）', { expr: 'shock' });
        } },
      ],
      triggers: [],
    });
  }
  async function dateIn(S) {
    const p = S.player;
    setupDate();
    await S.setStage('date_ch7', { x: 120, y: 160, facing: 1, music: 'daily', fade: false });
    S.state('pm', 0);
    p.visible = true;
    await S.fadeIn(0.5);
    S.location('ch7_cafe', { y: NAME_TOP });
    await S.narrate('那天下午，我在酒店门口碰见了山岸同学。……她好像哪里不一样了。', { pos: 'top' });
    const yk = S.actor('yukako');
    await S.walk(yk, 170, 156, { speed: 44 });
    S.face(yk, -1);
    S.mark('ch7_date');
    await S.say(YK(), '康一君……之前的事，对不起。我们能重新开始吗？', { expr: 'smile', actor: yk });
    await S.say('koichi', '诶？啊，好、好的……（怎么回事，心跳得好快）', { expr: 'shock' });
    await S.walk(yk, 300, 156, { speed: 44 });
    S.face(yk, -1);
    memoOpen();
    S.hint('陪由花子走走：和她说话、去露天座坐坐（E）。记住她的脸', 7);
  }

  // ================================================================ 节拍 4 口红、拥抱、三十分钟到了
  async function beatLipstick(S) {
    const p = S.player, yk = S.actor('yukako');
    if (P.mem) P.mem.hide = true;
    S.hint(null);
    if (yk) { S.face(p, yk); await S.walk(p, yk.x - 20, yk.y, { speed: 40 }); S.face(p, 1); S.face(yk, -1); }
    S.sfx('heartbeat', 0.6);
    await S.say('koichi', '对、对不起，我肚子突然……！', { expr: 'shock' });
    S.walk(p, -30, 160, { speed: 110 }).catch(G.cancelIgnore);
    await S.say(YK(), '康一君？！……不好，三十分钟快到了！', { expr: 'shock', actor: yk });
    await S.fadeOut(0.4);
    // 转场：美容院
    await S.setStage('salon_ch7', { x: 60, y: 160, music: 'tension', fade: false });
    p.visible = false;
    const lp = anc('cinderella_salon', 'lipstick', [293, 102]);
    const aya = S.spawn('aya', lp[0] - 10, 152, { id: 'aya', facing: -1 });
    const y2 = S.spawn(YK(), lp[0] - 50, 156, { id: 'yukako', facing: 1 });
    snapTo({ x: lp[0] - 30 });
    await S.fadeIn(0.4);
    await S.say('aya', '想要更久？那就全身都换。不过有一个条件。');
    S.face(aya, y2);
    const lip = T().prop(S, 'lipstick', aya.x - 8, aya.y + 1, { id: 'lip', z: 18 });
    await S.say('aya', '这支口红，从现在开始，每三十分钟涂一次。一次都不能忘。');
    await T().closeup4(S, { heads: [{ cid: 'aya', expr: 'smile' }], dur: 0.7, bg: 'radial', sfx: 'glint', impact: false });
    S.mark('ch7_lipstick');
    await S.say(YK(), '……我答应。', { actor: y2 });
    if (lip) lip.remove = true;
    await S.fadeOut(0.5);
    aya.remove = true; y2.remove = true;
    // 转场回咖啡馆，傍晚：康一把她落下的包还给她，两人抱在一起，头顶一颗爱心
    clearStage('date_ch7');
    await S.setStage('date_ch7', { x: 260, y: 160, facing: 1, music: 'daily', fade: false });
    S.state('pm', 1);
    const yk3 = S.spawn(YK(), 330, 158, { id: 'yukako', facing: -1 });
    Object.assign(p, { x: 200, y: 158, facing: 1, visible: true });
    snapTo({ x: 290 });
    await S.fadeIn(0.5);
    await S.walk(p, 300, 158, { speed: 60, anim: 'run' });
    await S.say('koichi', '山岸同学！你的包落在露天座上了！');
    await S.say(YK(), '康一君……', { expr: 'smile', actor: yk3 });
    await S.walk(yk3, 314, 158, { speed: 30 });
    S.sfx('heartbeat', 0.6);
    const heart = T().prop(S, 'heart', 307, 158, { id: 'heart', z: 56 });
    S.animate(1.4, (k) => { if (heart) heart.z = 56 + 10 * k; }).catch(G.cancelIgnore);
    S.mark('ch7_hug');
    await S.animate(1.4, (k) => S.filter('tint', 0.7 * k, { color: '#ffffff' }));
    await S.narrate('……三十分钟，到了。', { pos: 'top' });
    S.sfx('blip', 0.8);
    S.sfxText('嘀', yk3, { dur: 0.8 });
    await S.wait(0.6);
    S.filter('tint', null);
    if (heart) heart.remove = true;
    await S.fadeOut(0.6);
    yk3.remove = true;
    if (P.mem) P.mem.hide = true;
  }

  // ================================================================ 节拍 5 戴口罩的她 → 美容院
  async function beatMasked(S) {
    const p = S.player;
    await S.setStage('street_ch7', { x: 600, y: 160, facing: 1, music: 'tension', fade: false });
    S.state('pm', 0);
    p.visible = true;
    // 戴帽子和口罩的女生：只给背影（整个人压暗一点，头像不给脸）
    const yk = S.spawn(YK(), 700, 152, { id: 'yk_mask', facing: 1, name: '戴口罩的女生' });
    yk.tint = { color: '#20203a', k: 0.45 };
    snapTo({ x: 650 });
    await S.fadeIn(0.5);
    await S.narrate('那以后，山岸同学好几天没来学校。', { pos: 'top' });
    await S.walk(p, 660, 158, { speed: 50 });
    S.face(p, 1);
    await S.say('koichi', '……山岸同学？');
    S.mark('ch7_masked');
    await S.say(YK(), '……认错人了。', { name: '戴口罩的女生', portrait: false });
    S.walk(yk, 940, 148, { speed: 96, anim: 'run' }).then(() => { yk.remove = true; }, G.cancelIgnore);
    await S.wait(0.6);
    await S.say('koichi', '帽檐下面那绺长黑发……绝对是她！', { expr: 'shock' });
    await S.walk(p, 900, 150, { speed: 90, anim: 'run' });
    await S.fadeOut(0.4);
    // 美容院里：由花子背对着、捂着脸
    await S.setStage('salon_ch7', { x: 60, y: 160, facing: 1, music: 'tension', fade: false });
    const aya = S.spawn('aya', 300, 152, { id: 'aya', facing: -1 });
    const y2 = S.spawn(YK(), 250, 156, { id: 'yukako', facing: 1 });
    y2.tint = { color: '#20203a', k: 0.45 };
    snapTo({ x: 220 });
    await S.fadeIn(0.4);
    await S.say(YK(), '把我的脸还给我！你说过只要涂口红——', { expr: 'shock', actor: y2, portrait: false, name: '由花子' });
    await S.say('aya', '可你没涂。命运被改过一次，就会一直往坏的那边滑下去。');
    await S.say('aya', '你原来的脸……已经不在你身上了。');
    await S.walk(p, 210, 158, { speed: 70 });
    S.face(p, 1);
    await S.say('koichi', '请等一下！她是山岸由花子，不管脸变成什么样，我都认得出来！', { expr: 'rage' });
    S.face(aya, p);
    await S.say('aya', '……那就让你来选。', { expr: 'smile' });
  }

  // ================================================================ 节拍 6 六张脸解谜
  const FACE_DESC = {
    1: '（1 号：斜刘海，眉毛弯弯的，眼角往下垂，嘴角带笑。）',
    2: '（2 号：卷卷的刘海，粗粗的平眉，圆眼睛，大嘴巴。）',
    3: '（3 号：中分，八字眉，眼角和嘴角都往下耷拉。）',
    4: '（4 号：齐刘海，两边长发垂下。细眉上挑，眼角上挑，嘴抿成一条线。）',
    5: '（5 号：中分，淡淡的细眉，眼角上挑，嘴角带笑。）',
    6: '（6 号：碎短刘海，细眉上挑，圆眼睛，嘴角是平的。）',
  };
  const MISS = ['……你再看一眼她的刘海。', '……眉毛呢？', '……眼角呢？你记得她瞪人的样子吗？', '……她不笑的时候，嘴是什么样子？'];
  P.puzzle = null;
  async function lookFace(S, n) {
    P.puzzle.seen[n] = true;
    P.puzzle.last = n;
    S.hint(null);
    S.sfx('card_flip', 0.6);
    // 大特写：左边放大 4 倍的脸，右边「康一的记忆」逐条对照
    const h = T().show(S, { bg: '#2a0c1c', vignette: 0.5, parts: [{ kind: 'sprite', cid: 'prop:face_big', frame: n - 1, x: 96, y: 148, scale: 1 }] });
    const ov = P4().overlay(() => {}, { z: 3 });
    ov.fn = (g) => memoBox(g, n);
    if (!P.puzzle.markedLook) { P.puzzle.markedLook = true; S.mark('ch7_faces'); }
    try {
      await S.say('koichi', FACE_DESC[n]);
    } finally { ov.close(); h.close(); }
  }
  async function chooseFace(S) {
    if (!Object.keys(P.puzzle.seen).length) { await S.say('aya', '先好好看看那几张脸吧。慢慢看，不着急。', { expr: 'smile' }); return; }
    const opts = ['1 号', '2 号', '3 号', '4 号', '5 号', '6 号', '再看看'];
    const i = await S.choice(opts, '她原来的脸是——', { idx: Math.max(0, (P.puzzle.last || 1) - 1) });
    if (i == null || i >= 6) return;
    const n = i + 1;
    S.mark('ch7_choose');
    if (n !== RIGHT) {
      P.puzzle.wrong++;
      const bad = FACES[n].findIndex((v, k) => !v && P.mem && P.mem.got[k]);
      const k = bad >= 0 ? bad : FACES[n].findIndex((v) => !v);
      await S.say('aya', '确定？' + MISS[k < 0 ? 0 : k]);
      if (P.puzzle.wrong >= 2) { P.puzzle.last = RIGHT; S.hint('辻彩的视线停在第 4 张脸上', 4); }
      return;
    }
    P.puzzle.done = true;
  }
  function setupSalonPuzzle() {
    const hs = [];
    for (let n = 1; n <= 6; n++) {
      const fx = anc('cinderella_salon', 'face' + n, [320 + n * 23, 70]);
      hs.push({ id: 'face' + n, x: fx[0], y: 146, r: 10, ry: 5, label: n + ' 号脸', use: (S) => lookFace(S, n) });
    }
    // 地图已经换好了：调查点直接挂在当前的 Stage 上（和序章 setupRoadFree 一样）
    G.world.stage.hotspots.push(...hs);
  }
  async function puzzleIn(S) {
    const p = S.player, aya = S.actor('aya'), y2 = S.actor('yukako');
    S.sfx('door', 0.5);
    await S.say('aya', '她原来的脸就在这六张里面。选对了，我还给她；选错了，她这辈子就是那张脸。');
    await S.say(YK(), '我、我选不出来……康一君，你帮我选。你选哪张，我都认。', { expr: 'shock', actor: y2, portrait: false, name: '由花子' });
    // 换成解谜用的地图件：辻彩站到工作台边上（和她说话 = 选）
    if (aya) aya.remove = true;
    if (y2) { y2.x = 200; y2.y = 162; S.face(y2, 1); }
    setupSalonPuzzle();
    const a2 = S.spawn('aya', 300, 160, { id: 'aya', facing: 1, label: '辻彩：就是这张', name: '辻彩' });
    a2.talk = (S2) => chooseFace(S2);
    P.puzzle = { seen: {}, last: 0, wrong: 0, done: false };
    if (P.mem) P.mem.hide = false;
    S.face(p, 1);
    S.hint('走到每张脸下面按 E 看清楚，再去跟辻彩说“就是这张”', 8);
  }
  async function faceBack(S) {
    const p = S.player, aya = S.actor('aya'), y2 = S.actor('yukako');
    if (P.mem) { P.mem.h.close(); P.mem = null; }
    S.hint(null);
    T().memberTalk({});
    await S.say('koichi', '是 4 号。……要是我选错了，就把我的眼睛拿走吧。', { expr: 'rage' });
    await S.say(YK(), '康一君！', { expr: 'shock', actor: y2, portrait: false, name: '由花子' });
    if (aya) S.face(aya, p);
    await S.say('aya', '……肯为她押上自己眼睛的人，我还是第一次见。', { expr: 'smile' });
    const cin = S.spawn('cinderella', aya.x + 10, aya.y - 1, { id: 'cinderella', facing: -1, alpha: 0, shadow: false });
    cin.z = 10;
    await S.animate(0.4, (k) => { cin.alpha = 0.85 * k; });
    const f4 = anc('cinderella_salon', 'face4', [412, 70]);
    const lt = T().prop(S, 'gold_trail', f4[0], 150, { id: 'facefly', z: 80 });
    if (lt) await S.arc(lt, y2.x, y2.y + 0.5, 30, 0.7, { z1: 36 });
    if (lt) lt.remove = true;
    S.flash(0.3, 0.8, '#fff4c0');
    S.sfx('sparkle', 1);
    P4().fixGlow(S, y2.x, y2.y - 20, { n: 7 });
    y2.tint = null;
    S.mark('ch7_face_back');
    await S.wait(0.5);
    S.face(y2, p);
    await S.say(YK(), '康一君……！', { expr: 'smile', actor: y2 });
    await S.say('aya', '恋爱不是靠脸的运气撑着的。我要看的，是你们肯不肯为对方豁出去。');
    await S.say('aya', '……这次的魔法，免费。', { expr: 'smile' });
    await S.animate(0.4, (k) => { cin.alpha = 0.85 * (1 - k); });
    cin.remove = true;
    await S.fadeOut(0.6);
    clearStage('salon_ch7');
  }

  Object.assign(P, {
    G, T, P4, R, F, now, NAME_TOP, cid, clearStage, anc, focus, snapTo, lieDown, getUp, beatCalendar,
    beatSalon, RIGHT, gotN, dateIn, beatLipstick, beatMasked, puzzleIn, faceBack,
  });
})();
