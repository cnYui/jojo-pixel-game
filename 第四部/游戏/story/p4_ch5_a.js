// 第5章　露伴宅 / 漫画家与猎鼠（开发脚本 第四部/docs/第5章_开发脚本.md；地图后缀 _ch5）。整章流程：
//   节拍 1 篇章卡 → 日历地图 → 2 间田拉康一拜访露伴（天堂之门、写命令）→ 3 第二天（门外自由走动）→ 4 亿泰翻窗、仗助闭眼
//   → 第 7 战 → 6 发型的来历（雪夜剪影）、工作室自由走动（U 修墙）→ 7 几天后：承太郎、水渠 → 8 水渠自由走动（承太郎 U）
//   → 9 牧场外：打空罐教学、空狗屋 → 第 8 战段 1 → 11 冰箱、承太郎的手套、虫食、两发子弹 → 12 池塘、捕鼠夹、时停 → 段 2 → 13 「……干得好。」
//   克制：被融在一起的老鼠、牧场主人不画（冰箱门一开就黑屏 + 音效）；“溶解”只用颜色和冒烟；承太郎的手只画手套冒烟。
//   两场战斗在 story/p4_ch5_fights.js（G.P4CH5）；露伴当队长时的 U 演出 G.LOOK.rohan 也在这里。
// p4_ch5.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch5 || (window.JOJO_PARTS.p4_ch5 = { links: [] });

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const C5 = () => G.P4CH5;
  const F = () => G.flags;
  const now = () => (G.clk ? G.clk.world : 0);
  const NAME_TOP = 100;
  const { base, walls } = G.p4Stage;
  const ST = G.STAGES;

  // ================================================================ 名字、地图
  const N = G.NAMES;
  const name = (k, v) => { if (!N[k]) N[k] = v; };
  name('rohan', '露伴'); name('heavensdoor', '天堂之门'); name('hazamada', '间田'); name('okuyasu', '亿泰');
  name('mushikui', '虫食'); name('rat_a', '老鼠'); name('spw_phone', 'SPW');

  ST.map_ch5 = base('map_ch5', 'morioh_map', 320, { yMin: 160, yMax: 170, music: null, obstacles: [] });
  ST.rohan_out_ch5 = base('rohan_out_ch5', 'rohan_house', 480, { music: 'daily', state: { window: 0 } });
  ST.rohan_in_ch5 = base('rohan_in_ch5', 'rohan_studio', 480, { music: 'tension', state: { pages: 0, hole: 0 }, obstacles: walls(44, 472, 480) });
  ST.ditch_ch5 = base('ditch_ch5', 'irrigation_ditch', 640, { music: 'tension' });
  ST.farm_out_ch5 = base('farm_out_ch5', 'farm_out', 480, { music: 'tension', state: { cans: 0 } });
  ST.farm_ch5 = base('farm_ch5', 'farmhouse', 480, { music: 'tension', state: { pan: 0 }, obstacles: walls(44, 472, 480) });
  ST.hill_ch5 = base('hill_ch5', 'hillside', 960, { music: 'tension' });

  // 日历地图：两枚图钉（morioh_map 上没有这两个锚点，开章时补上：只在内存里加，不改背景元数据）
  const PIN_XY = { rohan_house: [228, 48], farm: [58, 70] };
  function ensurePins() {
    const bg = G.D && G.D.bg && G.D.bg.morioh_map;
    if (!bg) return;
    bg.anchors = bg.anchors || {};
    for (const k in PIN_XY) if (!bg.anchors[k]) bg.anchors[k] = PIN_XY[k];
  }
  if (G.P4 && G.P4.CAL) G.P4.CAL.ch5 = { pins: [{ at: 'rohan_house', label: '露伴宅' }, { at: 'farm', label: '牧场' }], stamp: 'stamp' };
  // 发型记录第 4 次：露伴（第 3、4 章要加的话从 5 往后排）
  if (G.P4 && G.P4.hair) G.P4.hair.ROWS[4] = { who: '岸边露伴', where: '露伴宅', said: '“过时的发型”（故意的）', result: '被打穿了墙' };

  // 露伴当队长时按 U：天堂之门把对方“翻开成书”读一读（tags 'read'）。读的内容由调查点自己的 look 演
  G.LOOK.rohan = {
    tags: ['read'], cd: 1, miss: '……这个没什么好读的。',
    run: async (S, p, h) => {
      if (h) S.face(p, h.x > p.x ? 1 : h.x < p.x ? -1 : p.facing);
      await S.summon(p, { dur: 0.14, rise: 4 });
      S.standAct(p, 'write', { dx: 16, z: 4, dur: 0.7 });
      S.sfx('card_flip', 0.8);
      if (h) S.fx('glint', { x: h.x, y: h.y - 14, size: 7 }, { life: 0.4 });
      await S.wait(0.5);
    },
  };

  // ================================================================ 小工具
  const pool = (cid) => G.party._actor(cid);
  function place(S, cid, x, y, facing, o = {}) {
    const a = pool(cid), W = G.world;
    Object.assign(a, { x, y, z: 0, facing: facing || 1, follow: null, hold: false, script: null, state: 'idle', remove: false, rot: 0, alpha: 1 });
    a.visible = o.visible !== false;
    if (W.player !== a) a.team = 'npc';
    a.play(a.idleAnim || 'idle');
    W.stage.add(a);
    return a;
  }
  const focus = (o) => { G.world.focus = o; };
  const snapTo = (o) => { G.world.focus = o; G.world.snapCamera(); };
  // 还没画的人（亿泰、间田归第2章画）：先拿现成的人顶上，名字照常
  const FALLBACK = { okuyasu: 'thug_b', hazamada: 'thug_a' };
  function npc(S, cid, x, y, o = {}) {
    const real = S.exists(cid) ? cid : FALLBACK[cid] || cid;
    const a = S.spawn(real, x, y, Object.assign({ id: cid, facing: -1, name: G.NAMES[cid] || cid }, o));
    a.speaker = cid;
    return a;
  }
  // 说话：如果说话的人是顶替的，名字用本名、头像不画
  const say = (S, cid, text, o = {}) => {
    const a = S.actor(cid);
    if (a && a.cid !== cid) return S.say(a.cid, text, Object.assign({ name: G.NAMES[cid] || cid, actor: a, portrait: false }, o));
    return S.say(cid, text, o);
  };
  const book = (a, sec) => { if (a) C5().bookOn(a, sec); };
  const unbook = (a) => { if (a && a.mem) a.mem.bookUntil = 0; };
  async function rohanWrite(S, rh, target) {
    S.face(rh, target);
    rh.play('write');
    await S.summon(rh, { dur: 0.14, rise: 4 });
    S.standAct(rh, 'write', { dx: 14, z: 4, dur: 1.0 });
    for (let i = 0; i < 3; i++) { S.sfx('card_flip', 0.6, 1.2 + i * 0.1); await S.wait(0.22); }
    S.fx('glint', { x: target.x, y: target.y - 26, size: 6 }, { life: 0.4 });
    await S.wait(0.3);
    S.recall(rh);
    rh.play('idle');
  }

  // ================================================================ 节拍 1 篇章卡 → 日历地图
  async function beatCalendar(S) {
    ensurePins();
    S.player.visible = false;
    await S.setStage('map_ch5', { x: 160, y: 165, music: null });
    // 日历地图的红章是读 ui.map.stamp 的：这一章临时换成「1999年6月」那枚，演完换回去
    const mp = (G.D && G.D.ui && G.D.ui.map) || {}, old = mp.stamp;
    if (mp.stamp_ch5) mp.stamp = mp.stamp_ch5;
    let cal = null;
    try {
      cal = await P4().calendar(S, 'ch5', { hold: 1.8 });
      S.mark('ch5_calendar');
      await S.fadeOut(0.45);
    } finally {
      if (cal) cal.close();
      mp.stamp = old;
    }
  }

  // ================================================================ 节拍 2 拜访漫画家
  async function beatVisit(S) {
    const p = S.player;      // 这一段的队长是康一
    await S.setStage('rohan_out_ch5', { x: 40, y: 160, facing: 1, music: 'daily', fade: false });
    p.visible = true;
    const hz = npc(S, 'hazamada', 70, 156, { facing: 1 });
    snapTo({ x: 200 });
    await S.fadeIn(0.6);
    S.location('rohan_house', { y: NAME_TOP });
    S.walk(hz, 214, 152, { speed: 46 }).catch(G.cancelIgnore);
    await S.narrate('1999 年 6 月。出院的间田学长非要拉我来见一位漫画家。', { pos: 'top' });
    await S.walk(p, 186, 158, { speed: 46 });
    await S.until(() => !hz.script);
    S.face(hz, -1);
    S.mark('ch5_visit');
    await say(S, 'hazamada', '岸边露伴老师就住在这儿！《粉红暗黑少年》的作者！', { expr: 'smile' });
    await S.say('koichi', '我只在杂志上翻过几页……这样突然上门，真的好吗？', { expr: 'shock' });
    S.sfx('creak', 0.8);
    await S.wait(0.5);
    const rh = S.spawn('rohan', 240, 130, { id: 'rohan', facing: 1, name: '岸边露伴' });
    rh.mem = rh.mem || {};
    await S.walk(rh, 240, 146, { speed: 36 });
    S.face(hz, rh); S.face(p, rh);
    await S.say('rohan', '两位请进。我刚画完一份原稿，正想找人看看。');
    S.nameCard('rohan', { y: NAME_TOP });
    await S.wait(0.6);
    await S.say('koichi', '（……他好像早就知道我们会来。）');
    // 进工作室
    await S.setStage('rohan_in_ch5', { x: 200, y: 160, facing: 1, music: 'tension' });
    Object.assign(hz, { x: 168, y: 156, facing: 1, remove: false });
    G.world.stage.add(hz);
    Object.assign(rh, { x: 300, y: 152, facing: -1, remove: false });
    G.world.stage.add(rh);
    focus({ x: 250 });
    await say(S, 'hazamada', '这、这是真正的生原稿……！', { expr: 'shock' });
    await S.say('koichi', '画得好细……连汗珠都在动一样。');
    // 读原稿 → 白闪 → 两人脸上翻开书页
    S.sfx('card_flip', 0.9);
    S.flash(0.3, 1, '#fff8e0');
    S.shake(2, 0.2);
    book(p, 30); book(hz, 30);
    p.hold = true; p.play('shock'); hz.play('idle');
    S.mark('ch5_book');
    await S.summon(rh, { dur: 0.16, rise: 6 });
    S.standCard('heavensdoor', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(0.9);
    await S.say('rohan', '天堂之门。看过我原稿的人，会像书一样翻开。');
    await S.walk(rh, p.x + 26, p.y, { speed: 40 });
    S.face(rh, p);
    S.sfx('card_flip', 0.7);
    await S.say('rohan', '“替身：回音”……从蛋里孵出来的？太有意思了。', { expr: 'smile' });
    await rohanWrite(S, rh, p);
    S.mark('ch5_write');
    await S.say('rohan', '写上“不能攻击岸边露伴”。再借几页当素材。');
    S.sfx('card_flip', 1, 0.8);
    S.fx('glint', { x: p.x, y: p.y - 30, size: 8 }, { life: 0.5 });
    await S.walk(rh, hz.x + 24, hz.y, { speed: 40 });
    await S.say('rohan', '你嘛……没什么可读的。“回家，忘了今天”。');
    await rohanWrite(S, rh, hz);
    unbook(hz);
    await S.walk(hz, 20, 156, { speed: 30 });
    hz.remove = true;
    S.recall(rh);
    unbook(p);
    p.hold = false; p.play('idle');
    await S.fadeOut(0.5);
    await S.narrate('……等我回过神，已经站在自己家门口了。', { pos: 'top' });
    await S.narrate('我刚才，是不是睡着了？', { pos: 'top' });
    rh.remove = true;
  }

  // ================================================================ 节拍 3 第二天（门外自由走动）
  async function talkHazamada(S, me) {
    if (F().hz1) { await say(S, 'hazamada', '我是来送慰问信的！……老师就是不开门。'); return; }
    F().hz1 = true;
    await say(S, 'hazamada', '老师今天不见客。我在这儿站了一个钟头了。');
    await S.say('josuke', '……间田，你是不是也被写了什么？', { expr: 'shock' });
    await say(S, 'hazamada', '写？写什么？我只是忠实的读者！');
  }
  async function talkOkuyasu(S) {
    await say(S, 'okuyasu', '康一那家伙，进去的时候跟丢了魂似的。');
    await say(S, 'okuyasu', '……右边那扇窗好像没锁。');
  }
  function setupDoor(S) {
    const st = G.world.stage;
    npc(S, 'hazamada', 200, 152, { facing: 1, label: '间田', talk: talkHazamada });
    npc(S, 'okuyasu', 120, 160, { facing: 1, label: '亿泰', talk: talkOkuyasu });
    st.hotspots.push(
      { id: 'window', x: 317, y: 150, r: 18, ry: 14, label: '一楼的窗', use: async () => { F().window = true; } },
      { id: 'gate', x: 240, y: 150, r: 14, label: '铁门', use: async (S2) => { S2.sfx('creak', 0.5); await S2.say('josuke', '锁上了。……门铃按了也没人应。'); } },
      { id: 'plate', x: 202, y: 150, r: 10, label: '门牌', use: async (S2) => { await S2.say(null, '门牌上写着「岸辺」。'); } },
    );
    T().goal(S, { x: 317, y: 150, label: '窗', delay: 45, every: 15, done: () => !!F().window, text: '右边那扇窗没锁：走过去按 E' });
  }
  async function beatNextDay(S) {
    const p = S.player;
    await S.setStage('rohan_out_ch5', { x: 40, y: 162, facing: 1, music: 'tension', fade: false });
    p.visible = false;
    snapTo({ x: 200 });
    await S.title('next_day', { y: 110 });
    await S.fadeIn(0.5);
    S.mark('ch5_next_day');
    // 康一一个人走过去，比昨天小了一圈
    const ko = place(S, 'koichi', 20, 158, 1);
    ko.scale = 0.94;
    p.x = -20; p.visible = true;
    const ok = npc(S, 'okuyasu', -40, 162, { facing: 1 });
    S.walk(ko, 150, 156, { speed: 30 }).catch(G.cancelIgnore);
    await S.wait(1.2);
    S.walk(ok, 60, 162, { speed: 50 }).catch(G.cancelIgnore);
    await S.walk(p, 90, 160, { speed: 50 });
    await S.say('josuke', '喂，康一！……你是不是瘦了？', { expr: 'shock' });
    S.face(ko, -1);
    await say(S, 'okuyasu', '手上全是墨水啊。你昨天到底干嘛去了？');
    await S.say('koichi', '露伴老师说……今天要画到二十页。我得去帮忙。', { expr: 'smile' });
    S.face(ko, 1);
    await S.walk(ko, 240, 148, { speed: 34 });
    S.sfx('creak', 0.7);
    await S.walk(ko, 240, 132, { speed: 30 });
    ko.visible = false;
    ok.remove = true;
    await S.say('josuke', '……不对劲。那家伙从来不会那样笑。');
  }

  // ================================================================ 节拍 4 翻窗 → 闭眼
  async function beatWindow(S) {
    const p = S.player, ok = S.actor('okuyasu'), hz = S.actor('hazamada');
    S.hint(null);
    if (hz) hz.talk = null;
    if (ok) ok.talk = null;
    S.mark('ch5_window');
    if (ok) {
      await S.walk(ok, 304, 150, { speed: 60 });
      S.face(ok, -1);
    }
    await say(S, 'okuyasu', '我从窗户进去看看。仗助，你守着门口！');
    S.state('window', 1);
    S.sfx('creak', 0.8);
    if (ok) { await S.arc(ok, 318, 140, 18, 0.4); ok.visible = false; }
    await S.wait(0.6);
    for (let i = 0; i < 3; i++) { S.sfx('card_flip', 0.7, 0.9 + i * 0.15); await S.wait(0.25); }
    await S.wait(0.8);
    await S.say('josuke', '……亿泰？喂，亿泰！', { expr: 'shock' });
    await S.walk(p, 240, 148, { speed: 80 });
    S.sfx('creak', 0.9);
    // 工作室：亿泰、康一站着不动，脸上翻开书页
    await S.setStage('rohan_in_ch5', { x: 110, y: 160, facing: 1, music: 'tension' });
    const ok2 = npc(S, 'okuyasu', 70, 150, { facing: 1 });
    const ko = place(S, 'koichi', 62, 168, 1);
    ko.scale = 0.94;
    const rh = S.spawn('rohan', 380, 156, { id: 'rohan', facing: -1, name: '岸边露伴' });
    book(ok2, 999); book(ko, 999);
    focus({ x: 240 });
    await S.say('rohan', '又来一个。你也看看原稿吧，东方仗助。', { expr: 'smile' });
    S.pose(rh, 'pose');
    await S.wait(0.3);
    await S.say('josuke', '……看了就会变成书，对吧。');
    // 闭上眼：画面暗下去
    S.sfx('whoosh', 0.6);
    S.filter('tint', 1, { colour: '#000000' });
    await S.wait(0.4);
    await S.say('josuke', '那我就闭着眼睛打。', { expr: 'rage' });
    S.filter('tint', null);
    S.unpose(rh);
    focus(null);
    S.music('battle', 0.3);
    await S.vs({ key: 'heavensdoor', hero: 'josuke', enemy: { cid: 'rohan', anim: 'pose' } });
    G.uifx.vsTag('heavensdoor');
  }

  // ================================================================ 节拍 6 发型的来历（雪夜剪影）、工作室自由走动
  function snowLayer() {
    const flakes = [];
    for (let i = 0; i < 90; i++) flakes.push({ x: Math.random() * 640, y: Math.random() * 360, v: 20 + Math.random() * 40, r: Math.random() < 0.3 ? 2 : 1 });
    return P4().overlay((g, t) => {
      const a = Math.min(1, t / 0.6);
      g.save();
      g.globalAlpha = a;
      g.fillStyle = '#0c1424'; g.fillRect(0, 0, 640, 360);
      g.fillStyle = '#e8eef8'; g.fillRect(0, 280, 640, 80);                // 积雪的路
      // 车灯（两道光）
      g.fillStyle = 'rgba(255,240,180,0.22)';
      g.beginPath(); g.moveTo(170, 262); g.lineTo(640, 200); g.lineTo(640, 330); g.closePath(); g.fill();
      // 车的剪影（陷在雪里）
      g.fillStyle = '#05070c';
      g.fillRect(70, 236, 110, 34); g.fillRect(92, 214, 64, 24);
      g.fillStyle = '#fff4c0'; g.fillRect(172, 246, 8, 8);
      // 推车的少年：只有背影，飞机头的轮廓
      const sx = 196 + Math.sin(t * 2) * 2;
      g.fillStyle = '#05070c';
      g.fillRect(sx, 226, 16, 40);
      g.fillRect(sx + 2, 210, 13, 16);
      g.fillRect(sx - 6, 204, 20, 7);                                           // 头发往前探出去
      g.fillRect(sx - 8, 236, 10, 5);                                           // 手撑在车上
      g.fillRect(sx + 1, 266, 5, 14); g.fillRect(sx + 10, 266, 5, 14);
      // 雪
      g.fillStyle = '#ffffff';
      for (const f of flakes) { const y = (f.y + t * f.v) % 360; g.fillRect(Math.round((f.x + Math.sin(t + f.y) * 6 + 640) % 640), Math.round(y), f.r, f.r); }
      g.restore();
    }, { z: 3 });
  }
  async function beatAfter(S) {
    const p = S.player, rh = S.actor('rohan'), ok = S.actor('okuyasu'), ko = S.actor('koichi');
    // 打完站回场地里（暴走冲过去时可能出了右墙）
    Object.assign(p, { x: 360, y: 160, z: 0, facing: 1 });
    if (rh) { Object.assign(rh, { x: 430, y: 156, z: 0, atk: null, tele: null }); S.pose(rh, 'down'); }
    focus(null);
    S.music('daily', 0.8);
    await S.wait(0.6);
    unbook(ok); unbook(ko);
    S.sfx('card_flip', 0.7, 0.7);
    await S.wait(0.4);
    await say(S, 'okuyasu', '……呃？我怎么站在这儿？', { expr: 'shock' });
    if (ko) S.face(ko, 1);
    await S.say('koichi', '仗助君……对不起，我好像一直在做梦。');
    await S.say('josuke', '没事了。……那家伙的书页，我替你撕回来了。', { expr: 'smile' });
    await say(S, 'okuyasu', '不过仗助，你一听人说头发就跟换了个人似的。');
    await S.say('koichi', '我听仗助君的妈妈说过……那是有原因的。');
    // 剪影回忆
    S.music('sad', 0.8);
    await S.title('snow_memory', { y: 110 });
    const h = snowLayer();
    S.sfx('wind', 0.5);
    await S.narrate('仗助四岁那年冬天，他发高烧。妈妈开车送他去医院，车却陷在了雪里。', { pos: 'top' });
    await S.narrate('一个留着飞机头的少年，一声不响地帮忙把车推了出来。', { pos: 'top' });
    S.mark('ch5_hair_story');
    await S.narrate('他没留下名字。仗助只记住了那个背影，和那个发型。', { pos: 'top' });
    h.close();
    await S.wait(0.3);
    S.music('daily', 0.6);
    await S.say('josuke', '所以，谁敢说这个发型，我都不会放过他。');
    if (rh) { S.face(rh, p); }
    await S.say('rohan', '……这个素材，我就收下了。', { expr: 'smile' });
    await S.say('josuke', '你还没被打够啊？', { expr: 'rage' });
  }

  Object.assign(P, {
    G, T, P4, C5, F, now, NAME_TOP, ST, snapTo, beatCalendar, beatVisit, setupDoor, beatNextDay,
    beatWindow, beatAfter,
  });
})();
