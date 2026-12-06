// 第11章　川尻家 / 败者食尘（开发脚本 第四部/docs/第11章_开发脚本.md；地图后缀 _ch11）。整章流程：
//   节拍 1 篇章卡 → 日历地图 → 2 插曲「我的爸爸不是爸爸」（早人潜行录证据，b11_spy）→ 吉良视角：天花板角落的红灯
//   → 3 露伴宅：照片、乙雅三、Cheap Trick 爬上露伴的背 → 第 17 战段 A 十字路口（b17a_street）→ 4 幽灵小路、铃美 → 段 B（b17b_alley）
//   → 5 铃美认出背影：两张川尻浩作的照片 → 6 那天夜里：吉良、箭、败者食尘
//   → 第 18 战：循环 1 露伴被炸 → 循环 2 躲开露伴（b18_avoid）、命运 → 循环 3 告诉他们 → 最后一次：偷猫草（b18_cat）、空气弹、拖时间到 8:13
//   → 11 仗助、亿泰听见吉良的名字，败者食尘被收回 → To Be Continued。
//   克制（第三部 D10 + 设计文档 4.6）：乙雅三死只给剪影倒下和滚走的图纸筒；被炸的人只是一片白光，然后时钟倒转；早人想寻死只用旁白；箭射中是一道闪光。
//   人物 cid 用 C11.cid(…)：别章正式图合进来以前用本章的 ph11_* 占位（story/p4_ch11_fights.js）。玩法在 p4_ch11_fights.js。
// p4_ch11.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch11 || (window.JOJO_PARTS.p4_ch11 = { links: [] });

  const G = window.G;
  const { base, walls } = G.p4Stage;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const C = () => G.C11;
  const F = () => G.flags;
  const clk = () => (G.clk ? G.clk.ui : 0);
  const NAME_TOP = 100;
  const UW = 640, UH = 360;
  const cid = (k) => C().cid(k);

  Object.assign(G.NAMES, {
    kinoto: '乙雅三', cheaptrick: 'Cheap Trick', ph11_hayato: '早人', ph11_kosaku: '爸爸', ph11_shinobu: '妈妈', ph11_rohan: '露伴',
    ph11_okuyasu: '亿泰', ph11_reimi: '铃美', ph11_killerq: '杀手皇后',
  });

  // ================================================================ 地图
  const ST = G.STAGES;
  ST.map_ch11 = base('map_ch11', 'morioh_map', 320, { yMin: 160, yMax: 170, music: null, obstacles: [] });
  ST.kawajiri_ch11 = base('kawajiri_ch11', 'kawajiri_house', 640, { music: 'tension', obstacles: walls(10, 630, 640) });
  ST.rohanhouse_ch11 = base('rohanhouse_ch11', 'rohan_house', 480, { music: 'daily' });
  ST.street_ch11 = base('street_ch11', 'street_crossing', 960, { music: 'battle' });
  ST.alley_ch11 = base('alley_ch11', 'ghost_alley', 640, { music: 'tension' });
  ST.corner_ch11 = base('corner_ch11', 'morning_corner', 640, { music: 'tension' });

  const focus = (o) => { G.world.focus = o; };
  const snapTo = (o) => { G.world.focus = o; G.world.snapCamera(); };
  const npc = (S, k, id, x, y, f) => C().spawnNpc(S, k.indexOf('_') > 0 || G.D.chars[k] ? k : cid(k), id, x, y, f);
  const setState = (S, o) => { const st = G.world.stage; st.state = Object.assign({}, o); };

  // ================================================================ 吉良视角（冷色罩 + 暗角）
  function kiraView(S, on) {
    if (on) { S.filter('tint', 0.28, { color: '#142a5a' }); S.filter('vignette', 0.6, { colour: '#000000', inner: 0.45 }); }
    else { S.filter('tint', null); S.filter('vignette', null); }
  }
  // 白光：被炸的人整个变白、发亮，然后消失（不画别的）
  async function whiteOut(S, a, o = {}) {
    if (!a) return;
    S.sfx('void_eat', 0.6); S.sfx('zoom', 0.5);
    a.tint = { color: '#ffffff', k: 1 };
    S.fx('glint', { x: a.x, y: a.y - 18, size: 14 }, { life: 0.5 });
    S.flash(0.35, o.peak || 0.85, '#ffffff');
    await S.animate(0.5, (k) => { a.alpha = 1 - k; });
    a.visible = false; a.tint = null; a.alpha = 1;
  }
  // 时钟倒转：白屏 → 大钟的指针倒着转回 7:00
  async function rewind(S, n) {
    S.hint(null);
    S.sfx('timestop', 0.6);
    const h = P4().overlay((g, t) => {
      const a = Math.min(1, t / 0.4);
      g.save();
      g.globalAlpha = a; g.fillStyle = '#ffffff'; g.fillRect(0, 0, UW, UH);
      if (t > 0.5) {
        const u = Math.min(1, (t - 0.5) / 1.8), cx = UW / 2, cy = UH / 2 - 10, r = 62;
        g.globalAlpha = Math.min(1, (t - 0.5) * 3);
        g.fillStyle = '#2a1a2a'; g.beginPath(); g.arc(cx, cy, r + 6, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f4efe2'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#2a1a2a';
        for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; g.fillRect(Math.round(cx + Math.sin(an) * (r - 8)) - 2, Math.round(cy - Math.cos(an) * (r - 8)) - 2, 4, 4); }
        // 分针从 8:30 倒转 18 圈回到 12 点，时针跟着倒回 7
        const mins = 510 - (510 - 420) * (1 - Math.pow(1 - u, 2));
        const am = (mins % 60) / 60 * Math.PI * 2, ah = ((mins / 60) % 12) / 12 * Math.PI * 2;
        const hand = (ang, len, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(ang) * len, cy - Math.cos(ang) * len); g.stroke(); };
        hand(ah, r * 0.5, 5, '#2a1a2a'); hand(am, r * 0.82, 3, '#2a1a2a');
        g.fillStyle = '#c02a2a'; g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fill();
        const hh = Math.floor(mins / 60), mm = Math.floor(mins % 60);
        P4().text(g, hh + ':' + String(mm).padStart(2, '0'), cx, cy + r + 18, '#2a1a2a', 16, 'center', '#ffffff');
      }
      g.restore();
    }, { z: 6 });
    for (let i = 0; i < 6; i++) G.defer(0.6 + i * 0.3, () => S.sfx('clock_tick', 0.7), 'ui');
    await S.wait(2.6, 'ui');
    S.mark('b18_rewind' + n);
    await S.fadeOut(0.3);
    h.close();
  }
  // 代替 VS 卡：一只停在 8:30 的钟（设计文档 4.1）
  async function stoppedClock(S) {
    const h = P4().overlay((g, t) => {
      const cx = UW / 2, cy = UH / 2, r = 70;
      g.save();
      g.globalAlpha = Math.min(1, t / 0.3);
      g.fillStyle = '#0a0408'; g.fillRect(0, 0, UW, UH);
      g.fillStyle = '#5e1a22'; g.beginPath(); g.arc(cx, cy, r + 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#efe6d6'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#1a0a10'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(8.5 / 12 * Math.PI * 2) * r * 0.5, cy - Math.cos(8.5 / 12 * Math.PI * 2) * r * 0.5); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + r * 0.82); g.stroke();
      P4().text(g, '8:30', cx, cy + r + 22, '#f0c0c0', 16, 'center');
      P4().text(g, '第 18 战　败者食尘', cx, 40, '#ffe0e8', 16, 'center');
      g.restore();
    }, { z: 6 });
    S.sfx('clock_tick', 0.9);
    G.defer(1.0, () => S.sfx('clock_tick', 0.9), 'ui');
    await S.wait(2.2, 'ui');
    h.close();
  }
  // 早人记住的事（第 18 战，画面右上；循环之间不清空）
  P.memo = [];
  P.memoH = null;
  function memoBoard() {
    if (P.memoH) P.memoH.close();
    P.memoH = P4().overlay((g) => {
      const W = G.world;
      if (!P.memo.length || !W || W.insert || (G.S && G.S.cardOn)) return;
      if (G.ui.dlg && G.ui.dlg.y0 < 100) return;
      const x0 = 418, y0 = 104, x1 = 632, y1 = y0 + 24 + P.memo.length * 16;
      G.ui.box(g, x0, y0, x1, y1, { fill: 'rgba(250,244,226,0.9)' });
      P4().text(g, '早人记住的事', x0 + 8, y0 + 6, '#5a3a20', 12, 'left', null);
      P.memo.forEach((s, i) => P4().text(g, '・' + s, x0 + 8, y0 + 22 + i * 16, '#3a2a1a', 12, 'left', null));
    }, { z: 1 });
  }
  function remember(S, s) {
    if (P.memo.indexOf(s) >= 0) return;
    P.memo.push(s);
    S.sfx('camera_shutter', 0.6);
  }
  // 照片特写（photo11 的第 n 帧放大到画面中间）
  async function showPhotos(S, frames, hold = 2) {
    const h = P4().overlay((g, t) => {
      g.save();
      g.globalAlpha = Math.min(1, t / 0.2) * 0.6; g.fillStyle = '#000'; g.fillRect(0, 0, UW, UH);
      g.globalAlpha = Math.min(1, t / 0.2);
      frames.forEach((f, i) => G.ui.sheet(g, 'prop:photo11', f, UW / 2 + (i - (frames.length - 1) / 2) * 110, UH / 2 + 10, 2.4));
      g.restore();
    }, { z: 4 });
    S.sfx('card_flip', 0.7);
    await S.wait(hold, 'ui');
    h.close();
  }
  // Cheap Trick 贴在某人背上（换图 / 删掉就停）
  function stickBack(S, ct, a) {
    T().tick(() => {
      if (!ct || ct.remove || !a || a.remove || ct.mem.free) return true;
      ct.x = a.x - (a.facing || 1) * 7; ct.y = a.y + 0.6; ct.z = 12; ct.facing = -(a.facing || 1);
      return false;
    });
  }

  // ================================================================ 节拍 1 篇章卡 → 日历地图
  async function beatCalendar(S) {
    S.player.visible = false;
    await S.setStage('map_ch11', { x: 160, y: 165, music: null });
    const an = G.D.bg.morioh_map.anchors;
    Object.assign(an, { c11_kawajiri: an.c11_kawajiri || [140, 100], c11_rohan: an.c11_rohan || [226, 92], c11_alley: an.c11_alley || [186, 80] });
    P4().CAL.ch11 = { pins: [{ at: 'c11_kawajiri', label: '川尻家' }, { at: 'c11_rohan', label: '露伴宅' }, { at: 'c11_alley', label: '幽灵小路' }], stamp: 'stamp_ch11' };
    // 红章换成「1999年7月」（P4.calendar 读 ui.map.stamp：借用一下再还回去）
    const m = G.D.ui.map, old = m.stamp;
    if (m.stamp_ch11) m.stamp = m.stamp_ch11;
    try {
      const cal = await P4().calendar(S, 'ch11', { hold: 1.8 });
      S.mark('ch11_calendar');
      await S.fadeOut(0.45);
      if (cal) cal.close();
    } finally { m.stamp = old; }
    S.player.visible = true;
  }

  // ================================================================ 节拍 2 插曲：我的爸爸不是爸爸
  async function beatSpyIntro(S) {
    const p = S.player;
    await S.setStage('kawajiri_ch11', { x: 596, y: 160, facing: -1, music: 'tension', fade: false });
    setState(S, { night: 1, cam: 1 });
    snapTo(p);
    await S.fadeIn(0.6);
    S.location('kawajiri', { y: NAME_TOP });
    await S.narrate('我叫川尻早人，小学五年级。我家住在杜王町。', { pos: 'top' });
    await S.narrate('爸爸从某一天起，变成了另一个人。……妈妈说他变温柔了。我不这么觉得。', { pos: 'top' });
    S.nameCard(cid('hayato'), { y: NAME_TOP });
    S.mark('ch11_hayato');
    await S.narrate('我在客厅的天花板角落装了摄像机。今晚，我要亲手拍到证据。', { pos: 'top' });
    focus(null);
  }
  async function beatSpyAfter(S) {
    const p = S.player, ko = S.actor('c11_kosaku'), sh = S.actor('c11_shinobu');
    S.hint(null);
    await S.walk(p, 556, 158, { speed: 50 });
    S.face(p, 1);
    S.sfx('door', 0.5);
    await S.narrate('指甲、签名、照片。……那个人不是爸爸。', { pos: 'top' });
    await S.fadeOut(0.4);
    // 吉良视角：客厅中间，抬头看天花板角落
    if (sh) sh.remove = true;
    p.visible = false;
    const k = ko || npc(S, 'kosaku', 'c11_kosaku', 330, 152, 1);
    Object.assign(k, { x: 330, y: 152, facing: 1, visible: true });
    k.play('idle');
    snapTo({ x: 330 });
    kiraView(S, true);
    S.music('tension', 0.5);
    await S.fadeIn(0.5);
    await S.wait(0.8);
    S.sfx('blip', 0.5);
    await S.zoom(2, 362, 40, 0.5);
    await S.wait(1.0);
    await S.zoom(1, null, null, 0.3);
    S.mark('ch11_kira_cam');
    await S.say(cid('kosaku'), '……原来如此。这个家里，还有一只眼睛。', { actor: k, expr: 'smile', name: '吉良' });
    await S.fadeOut(0.6);
    kiraView(S, false);
    k.remove = true;
    p.visible = true;
  }

  // ================================================================ 节拍 3 露伴宅：照片、乙雅三、Cheap Trick
  async function beatRohanHouse(S) {
    const ro = cid('rohan');
    S.party([ro, 'koichi'], { leader: ro });
    S.leadable('koichi', false, { msg: '康一：「露伴老师背上的东西……我替不了他。」' });
    await S.setStage('rohanhouse_ch11', { x: 190, y: 158, facing: 1, music: 'daily', fade: false });
    const p = S.player, ko = S.actor('koichi');
    if (ko) { ko.follow = null; Object.assign(ko, { x: 236, y: 162, facing: -1 }); }
    snapTo({ x: 220 });
    await S.fadeIn(0.5);
    S.location('rohanhouse', { y: NAME_TOP });
    await S.say('koichi', '露伴老师，你这几天一直在镇上拍照？');
    await S.say(ro, '换了一张脸的杀人魔，总得有个新身份。我在拍每一个从那家裁缝店附近走过的人。');
    await S.say(ro, '……这张有点意思。角落里有个小孩，举着摄像机在拍他爸爸。', { expr: 'smile' });
    await showPhotos(S, [2], 2.2);
    S.mark('ch11_rohan_photo');
    // 乙雅三夹着图纸筒走来，背一直靠着门柱
    const kn = npc(S, 'kinoto', 'c11_kinoto', 500, 156, -1);
    const roll = T().prop(S, 'roll11', kn.x - 6, kn.y + 0.5, { id: 'c11_roll', z: 14 });
    T().tick(() => { if (!roll || roll.remove || roll.mem.free || kn.remove) return true; roll.x = kn.x - 6 * kn.facing; roll.y = kn.y + 0.5; return false; });
    await S.walk(kn, 300, 150, { speed: 40 });
    S.face(p, kn); if (ko) S.face(ko, kn);
    await S.say('kinoto', '岸边先生，修房子的图纸带来了。', { actor: kn });
    S.nameCard('kinoto', { y: NAME_TOP });
    S.mark('ch11_kinoto');
    await S.say(ro, '上次烧坏的地方，这周能修完吗？');
    await S.say('kinoto', '能、能修完。……就是请别站到我后面去。', { actor: kn, expr: 'shock' });
    await S.say('koichi', '乙先生，你衣服后面好像沾了什么——');
    await S.say('kinoto', '别看！别看我的背！', { actor: kn, expr: 'rage' });
    await S.say(ro, '不让人看的东西……我就越想看。', { expr: 'smile' });
    await S.walk(p, 324, 152, { speed: 60 });
    S.face(p, -1);
    S.music(null);
    S.stopMusic(0.4);
    await S.say('kinoto', '……谢谢你。终于有人看了。', { actor: kn });
    // 剪影慢慢倒下，图纸筒滚到露伴脚边（不画过程）
    kn.tint = { color: '#06040c', k: 1 }; kn.shadow = false;
    const ct = S.spawn('cheaptrick', kn.x + 6, kn.y + 0.5, { id: 'c11_ct', facing: 1 });
    ct.z = 12;
    S.sfx('heartbeat', 0.5);
    await S.animate(0.8, (k) => { kn.rot = -(Math.PI / 2) * k * k; });
    S.sfx('thud', 0.5);
    roll.mem.free = true;
    S.arc(roll, p.x - 6, p.y + 2, 6, 0.5, { spin: 6 }).catch(G.cancelIgnore);
    await S.wait(0.8);
    // 小东西从剪影背上爬到露伴背上
    await S.arc(ct, p.x - 7, p.y + 0.6, 18, 0.45, { z1: 12 });
    stickBack(S, ct, p);
    S.mark('ch11_ct_jump');
    S.sfx('sting_shock', 0.7);
    S.music('tension', 0.4);
    await S.say('cheaptrick', '嘿嘿，新家。岸边露伴老师，以后请多关照～', { actor: ct });
    S.standCard('cheaptrick', { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(1.2);
    await S.say('cheaptrick', '只要有人看到你的背，我就换个主人。你嘛……就跟他一样。', { actor: ct });
    await S.say(ro, '……这家伙从背上甩不掉。', { expr: 'rage' });
    await S.say('koichi', '露伴老师！', { expr: 'shock' });
    await S.animate(0.5, (k) => { kn.alpha = 1 - k; });
    kn.remove = true; roll.remove = true;
    S.music('battle', 0.3);
    await S.vs({ key: 'cheaptrick', hero: ro, enemy: { cid: 'kinoto', anim: 'idle' } });
    G.uifx.vsTag('cheaptrick');
  }
  async function streetIn(S) {
    await S.setStage('street_ch11', { x: 30, y: 144, facing: 1, music: 'battle' });
    const p = S.player, ko = S.actor('koichi');
    if (ko) { ko.follow = null; Object.assign(ko, { x: 10, y: 158, facing: 1, visible: true }); }
    const ct = S.spawn('cheaptrick', p.x, p.y, { id: 'c11_ct', facing: -1 });
    stickBack(S, ct, p);
  }

  // ================================================================ 节拍 4 幽灵小路、铃美
  async function beatAlleyIn(S) {
    const ro = cid('rohan');
    await S.setStage('alley_ch11', { x: 40, y: 156, facing: 1, music: 'tension' });
    setState(S, { dark: 0, hands: 0 });
    const p = S.player, ko = S.actor('koichi');
    if (ko) { ko.follow = null; Object.assign(ko, { x: 16, y: 166, facing: 1, visible: true }); }
    const ct = S.spawn('cheaptrick', p.x, p.y, { id: 'c11_ct', facing: -1 });
    stickBack(S, ct, p);
    S.location('alley11', { y: NAME_TOP });
    await S.say(ro, '街上到处都是眼睛。……康一君，这条小路。');
    await S.say('koichi', '幽灵小路？在这里绝对不能回头——', { expr: 'shock' });
    await S.say(ro, '我知道。所以才要来。');
    const re = npc(S, 'reimi', 'c11_reimi', 300, 152, -1);
    re.alpha = 0;
    await S.animate(0.6, (k) => { re.alpha = 0.85 * k; });
    await S.say(cid('reimi'), '又是你们。……背上那个东西，我看得见。', { actor: re });
    S.nameCard(cid('reimi'), { y: NAME_TOP });
    S.mark('ch11_reimi');
    await S.say(cid('reimi'), '这条路的规矩你们记得吧？走到出口之前，谁回头，谁就会被拖走。', { actor: re });
    await S.say('cheaptrick', '哈？想骗我回头？我可是贴在你背上，脸一直朝着后面哦～', { actor: ct });
    // 康一留在巷口，铃美退到出口那边
    if (ko) { ko.visible = false; }
    S.walk(re, 600, 150, { speed: 90 }).catch(G.cancelIgnore);
    await S.wait(0.4);
  }
  // 段 B 的收尾：按 U → 露伴一句话 → Cheap Trick 回头 → 手的影子把它拖走
  C().onAlleyU = async (S, c) => {
    const ro = cid('rohan'), p = S.player, ct = S.actor('c11_ct');
    S.hint(null);
    await S.say(ro, '喂，Cheap Trick。……后面有人在看你的背哦。');
    if (ct) { ct.play('look'); S.sfx('sting_shock', 0.8); }
    await S.say('cheaptrick', '诶？谁？哪里——', { actor: ct });
    S.state('hands', 1);
    S.sfx('wind', 0.8); S.shake(2, 0.6);
    if (ct) {
      ct.mem.free = true;
      S.mark('b17b_hands');
      await S.say('cheaptrick', '不——要——！放开我——！', { actor: ct });
      await S.animate(1.0, (k) => { ct.x = G.lerp(p.x - 7, p.x - 260, k * k); ct.z = 12 * (1 - k); ct.alpha = 1 - k * 0.8; });
      ct.remove = true;
    }
    S.state('hands', 0);
    S.state('dark', 0);
    c.data.won = true;
  };

  Object.assign(P, {
    G, T, P4, C, F, NAME_TOP, cid, focus, snapTo, npc, setState, kiraView, whiteOut, rewind,
    stoppedClock, memoBoard, remember, showPhotos, beatCalendar, beatSpyIntro, beatSpyAfter,
    beatRohanHouse, streetIn, beatAlleyIn,
  });
})();
