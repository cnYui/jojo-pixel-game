// 第6章　幽灵小路 / 丰收与纽扣：探索、小游戏和战斗（G.P4CH6）。剧情节拍在 story/p4_ch6.js；规矩见 第四部/docs/分章开发约定.md
//   exAlley      探索「不能回头」（露伴 ⇄ 康一，自由走动：转身 = 被影子手拖回去）
//   coins        小游戏「捡硬币」mg_coins（俯视 3×3 街区，派 5 队丰收）
//   harvestWall  第 9 战段 1 b09a_wall（外墙四层：抛上去、拉上来）
//   harvestRoof  第 9 战段 2 b09b_roof（水管：断一段修一段 → 醉酒 → 道歉 → 削 → 撕）
//   killerQueen  第 10 战 b10_kq（重清爬回学校，目标段不会输）+ b10c_button（最后一只丰收带着纽扣跑）
//   clueCard     线索小卡（第 12 节拍：纽扣）
//   克制：硬币炸弹只有白光；重清只给白光、剪影和一只只消失的丰收。
// p4_ch6_fights.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch6_fights || (window.JOJO_PARTS.p4_ch6_fights = { links: [] });

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const f = (n) => n / 60;
  const K = G.KITS;
  const R = (G.P4CH6 = {});
  const F = () => G.flags;
  const W = () => G.world;
  const player = () => G.world.player;
  const clk = () => (G.clk ? G.clk : { ui: 0, world: 0 });
  const text = (g, s, x, y, col, size, align, outline) => P4().text(g, s, x, y, col, size, align, outline);
  const OKU = () => (G.P4CH6CID ? G.P4CH6CID.OKU() : 'okuyasu');
  const ROHAN = 'rohan';

  // 在战斗里插一段演出（同序章 p4_pro_fights.js 的 cine）
  async function cine(ctx, fn) {
    const w = G.world, run = G.runId;
    if (w.fight !== ctx) return;
    const old = w.cine;
    w.cine = { by: 'p4-fight' };
    try { await fn(); } catch (e) { if (!G.cancelled(e)) console.error(e); } finally { if (run === G.runId && w.fight === ctx) w.cine = old || null; }
  }
  const members = () => (G.party && G.party.members) || [];
  const partnerOf = (p) => members().find((a) => a !== p && a.visible !== false) || null;
  // 这一帧拳头在不在判定里（普通三连、连打都算）
  const swinging = (p) => !!p && (!!p.rush || p.state === 'rush' || (!!p.atk && p.atkT >= p.atk.active[0] && p.atkT <= p.atk.active[1] + f(2)));
  const u = (x, y, z) => (G.cam && G.cam.w2u ? G.cam.w2u(x, y, z || 0) : { x: x * 2, y: (y - (z || 0)) * 2 });

  // =====================================================================================================================
  // 探索「不能回头」（ex_alley）：从铃美身边（330）走到出口（600）。按 ← 转身 = 回头：影子手把人拖回 330，暗度退一档
  // =====================================================================================================================
  const AX = { start: 330, exit: 600 };
  const TEMPT = [
    { x: 380, sfx: 'footstep1', who: '背后的声音', line: '「露伴老师——！等等我！」……是康一的声音。' },
    { x: 430, sfx: 'coin', who: null, line: '背后“叮”的一声，像是硬币掉在了地上。……是自己的钱包吗？' },
    { x: 480, sfx: 'drip', who: '背后的声音', line: '「康一君……好疼……救救我……」有个女孩子在哭。' },
    { x: 530, sfx: 'dog_bark', who: null, line: '背后，阿诺德一声接一声地叫。叫得很急。' },
    { x: 570, sfx: 'card_flip', who: '背后的声音', line: '「露伴，你的原稿掉了。」……是自己的声音。' },
  ];
  R.exAlley = async function (S) {
    const w = W(), d = { tempt: 0, dark: 0, idle: 0, lastX: 0, busy: false, done: false, lastFacing: 1, lastCid: null, drags: 0 };
    const p0 = S.player;
    Object.assign(p0, { x: AX.start, y: 154, facing: 1 });
    for (const m of members()) if (m !== p0) Object.assign(m, { x: AX.start - 22, y: 162, facing: 1 });
    S.state('dark', 0); S.state('hands', 0);
    S.mark('ex_alley_start');
    F().ch6ExOn = true;
    S.hint('往右走到出口（→）。千万别回头：别按 ←', 7);
    const other = (p) => (p.cid === ROHAN ? 'koichi' : ROHAN);
    async function dragBack(S2) {
      const p = S2.player;
      d.drags++;
      S2.state('hands', 1);
      S2.sfx('heartbeat', 0.8); S2.sfx('whoosh', 0.7);
      S2.shake(2, 0.5);
      S2.sfxText('！', p, { dur: 0.6 });
      p.play('hurt');
      const x0 = p.x, ms = members().filter((m) => m !== p).map((m) => [m, m.x]);
      await S2.animate(0.9, (k) => {
        p.x = G.lerp(x0, AX.start, k * k);
        for (const [m, mx] of ms) m.x = G.lerp(mx, AX.start - 22, k * k);
      });
      p.play('idle'); p.facing = 1;
      d.dark = Math.max(0, d.dark - 0.25);
      S2.state('dark', d.dark);
      await S2.wait(0.3);
      S2.state('hands', 0);
      if (!F().ch6Dragged) {
        F().ch6Dragged = true;
        S2.mark('ch6_dragged');
        await S2.say(other(p), other(p) === 'koichi' ? '露伴老师！刚才……有好多只手！' : '……康一君，看来那姑娘没骗人。', { expr: 'shock' });
        S2.hint('一回头就会被拖回去。忍住，一直往右走', 5);
      }
      d.lastFacing = 1;
    }
    async function tempt(S2, q) {
      const p = S2.player;
      S2.sfx(q.sfx, 0.7);
      d.dark = Math.min(1, d.dark + 0.2);
      S2.state('dark', d.dark);
      const pt = partnerOf(p);
      if (pt) S2.emote(pt, '别回头！', 1.4);
      await S2.say(null, q.line, q.who ? { name: q.who } : {});
      if (q.x === 570) await S2.say(ROHAN === p.cid ? ROHAN : 'koichi', ROHAN === p.cid ? '……我的原稿从来不会掉。' : '露、露伴老师的声音？……不对，老师在我旁边。', { expr: 'rage' });
    }
    T().tick((dt) => {
      if (d.done) return true;
      const p = S.player;
      if (!p || !w.free || S.busy || d.busy) { if (p) { d.lastFacing = p.facing; d.lastCid = p.cid; } return false; }
      if (p.cid !== d.lastCid) { d.lastCid = p.cid; d.lastFacing = p.facing; }
      if (p.x >= AX.exit) { d.done = true; return true; }
      const run = (fn) => { d.busy = true; S.run(fn).then(() => { d.busy = false; }, (e) => { d.busy = false; G.cancelIgnore(e); }); };
      // 回头：这一帧刚从朝右转成朝左
      if (p.facing === -1 && d.lastFacing === 1 && p.x > AX.start + 4) { d.lastFacing = -1; run(dragBack); return false; }
      d.lastFacing = p.facing;
      if (d.tempt < TEMPT.length && p.x >= TEMPT[d.tempt].x) { const q = TEMPT[d.tempt++]; run((S2) => tempt(S2, q)); return false; }
      // 原地站 8 s：背后再喊一次（不加暗）
      if (Math.abs(p.x - d.lastX) < 0.5) d.idle += dt; else d.idle = 0;
      d.lastX = p.x;
      if (d.idle > 8) {
        d.idle = 0;
        run(async (S2) => { S2.sfx('heartbeat', 0.5); await S2.say(null, '「……回头看看嘛。就一眼。」', { name: '背后的声音' }); });
      }
      return false;
    });
    await S.run(async () => {});
    await S.until(() => d.done && !S.busy && !d.busy);
    if (!F().ch6Dragged) { F().ch6Dragged = true; S.mark('ch6_dragged'); }
    F().ch6AlleyOut = true;
    S.hint(null);
    S.mark('ch6_alley_out');
    await S.run(async () => {}, { keepLocked: true });
  };

  // =====================================================================================================================
  // 小游戏「捡硬币」（mg_coins）：方向键选街区，J 派一队丰收（5 队），一队来回 4–6 s。90 s 捡 10000 日元（放水：75 s 里 7000）
  // =====================================================================================================================
  //   底数：商店街、车站前、便利店多；住宅区、公园、银行中等；派出所 / 河边 / 工地底数高但 40% 回不来（12 s 后才补位）
  const BASE = [450, 650, 380, 600, 900, 820, 1000, 560, 420];
  const LOST = ['被巡警追了！', '被狗追了！', '掉进下水道口了！'];
  function blocksMeta() {
    const m = (G.D && G.D.bg && G.D.bg.morioh_blocks) || {};
    const an = m.anchors || {};
    let bl = m.blocks || (m.meta && m.meta.blocks) || null;
    if (!bl) {
      const names = ['住宅区', '商店街', '公园', '车站前', '派出所', '河边', '工地', '便利店', '银行'];
      const cs = [[61, 51], [160, 51], [259, 51], [61, 105], [160, 105], [259, 105], [61, 154], [160, 154], [259, 154]];
      bl = cs.map((c, i) => [c[0] - 46, c[1] - 24, c[0] + 46, c[1] + 24, names[i], i === 4 || i === 5 || i === 6]);
    }
    return bl.map((b, i) => {
      const c = an['b' + i] || [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
      return { i, x0: b[0], y0: b[1], x1: b[2], y1: b[3], name: b[4], danger: !!b[5], cx: c[0], cy: c[1], base: BASE[i], visits: 0 };
    });
  }
  const HOME = [160, 178];
  function coinsInit(S, c) {
    const d = c.data;
    d.init = true;
    d.limit = c.assist ? 75 : 90; d.need = c.assist ? 7000 : 10000;
    d.blocks = blocksMeta();
    d.cur = 1; d.money = 0; d.found = false; d.forceLot = false;
    const safe = [0, 1, 2, 3, 7, 8];
    d.lot = safe[Math.floor(Math.random() * safe.length)];
    d.squads = [0, 1, 2, 3, 4].map((i) => ({ i, st: 'home', t: 0, dur: 0, b: null, lose: false }));
    d.pops = [];
    const p = player();
    p.hold = true; p.visible = false;
    G.hud.on = false;
    if (d.h) d.h.close();
    d.h = P4().overlay((g, t) => coinsDraw(g, t, c), { z: 2 });
    S.hint('方向键选街区，按 J 派一队丰收去捡。红框的街区底数高，可是容易回不来', 8);
  }
  function squadPos(q) {
    if (q.st !== 'out') return null;
    const b = q.b, k = q.t / q.dur, s = k < 0.5 ? k * 2 : (1 - k) * 2;
    return [G.lerp(HOME[0], b.cx, s), G.lerp(HOME[1], b.cy, s)];
  }
  function coinsTick(S, c, dt) {
    const d = c.data, I = G.input;
    if (!d.init) coinsInit(S, c);
    const p = player();
    p.hold = true;
    if (c.t >= d.limit) { c.fail('时间到了……只捡到 ¥' + d.money + '。'); return; }
    // 选街区
    const col = d.cur % 3, row = Math.floor(d.cur / 3);
    if (I.hit('left') && col > 0) { d.cur--; S.sfx('blip', 0.4); }
    if (I.hit('right') && col < 2) { d.cur++; S.sfx('blip', 0.4); }
    if (I.hit('up') && row > 0) { d.cur -= 3; S.sfx('blip', 0.4); }
    if (I.hit('down') && row < 2) { d.cur += 3; S.sfx('blip', 0.4); }
    if (I.hit('attack')) {
      I.consume('attack');
      const q = d.squads.find((s) => s.st === 'home');
      if (q) {
        const b = d.blocks[d.cur];
        Object.assign(q, { st: 'out', b, t: 0, dur: 4 + Math.random() * 2, lose: b.danger && Math.random() < 0.4 });
        S.sfx('doll_scurry', 0.5);
      } else S.sfx('guard', 0.3);
    }
    for (const q of d.squads) {
      if (q.st === 'lost') { q.t += dt; if (q.t >= 12) { q.st = 'home'; S.sfx('pop', 0.4); } continue; }
      if (q.st !== 'out') continue;
      q.t += dt;
      const b = q.b;
      if (q.lose && q.t >= q.dur * 0.5) {
        q.st = 'lost'; q.t = 0;
        d.pops.push({ x: b.cx, y: b.cy, s: LOST[[4, 5, 6].indexOf(b.i)] || '回不来了！', col: '#ff8a8a', t0: clk().ui });
        S.sfx('sting_comedy', 0.4);
        continue;
      }
      if (q.t >= q.dur) {
        q.st = 'home';
        const gain = Math.max(10, Math.round(b.base * Math.pow(0.8, b.visits) / 10) * 10);
        b.visits++;
        d.money += gain;
        d.pops.push({ x: HOME[0], y: HOME[1] - 18, s: '+¥' + gain, col: '#ffe070', t0: clk().ui });
        S.sfx('coin', 0.5);
        if (!d.found && (b.i === d.lot || d.forceLot)) {
          d.found = true;
          d.pops.push({ x: HOME[0], y: HOME[1] - 34, s: '……还有一张彩票？', col: '#ffffff', t0: clk().ui });
          S.sfx('ding', 0.6);
        }
      }
    }
    if (d.money >= d.need && !d.found) d.forceLot = true;
  }
  function coinsDraw(g, t, c) {
    const w = W(), d = c.data;
    if (w.fight !== c || !d.blocks) return;
    const blink = Math.floor(clk().ui * 4) % 2 === 0;
    for (const b of d.blocks) {
      const a = u(b.x0, b.y0), z = u(b.x1, b.y1);
      const sel = b.i === d.cur;
      g.save();
      if (sel) {
        g.strokeStyle = blink ? '#fff4a0' : '#ffd83c'; g.lineWidth = 4;
        g.strokeRect(Math.round(a.x) + 2, Math.round(a.y) + 2, Math.round(z.x - a.x) - 4, Math.round(z.y - a.y) - 4);
      }
      const est = Math.max(10, Math.round(b.base * Math.pow(0.8, b.visits) / 10) * 10);
      text(g, '约 ¥' + est, Math.round((a.x + z.x) / 2), Math.round(z.y) - 22, b.danger ? '#ffb0b0' : '#fff4d6', 12, 'center', '#1a1008');
      g.restore();
    }
    // 在外面的队：一串小黄点
    for (const q of d.squads) {
      const pp = squadPos(q);
      if (!pp) continue;
      const s = u(pp[0], pp[1]);
      g.fillStyle = '#2a1e06';
      for (let k = 0; k < 4; k++) g.fillRect(Math.round(s.x) - 7 + k * 4, Math.round(s.y) - 3 + (k % 2) * 3, 5, 5);
      g.fillStyle = '#ffd83c';
      for (let k = 0; k < 4; k++) g.fillRect(Math.round(s.x) - 6 + k * 4, Math.round(s.y) - 2 + (k % 2) * 3, 3, 3);
    }
    // 右上角：时间、金额、彩票、待命
    const left = Math.max(0, Math.ceil(d.limit - c.t));
    g.fillStyle = 'rgba(16,10,4,0.72)'; g.fillRect(452, 8, 180, 76);
    text(g, '剩余 ' + left + ' 秒', 620, 14, left <= 10 ? '#ff8a8a' : '#ffffff', 12, 'right', '#000000');
    text(g, '¥' + d.money + ' / ' + d.need, 620, 32, d.money >= d.need ? '#a0ff9a' : '#ffe070', 16, 'right', '#000000');
    const home = d.squads.filter((q) => q.st === 'home').length;
    text(g, '待命 ' + home + ' / 5 队', 620, 54, '#fff4d6', 12, 'right', '#000000');
    text(g, d.found ? '彩票 ✓' : '彩票 ？', 466, 54, d.found ? '#ffffff' : '#a89a80', 12, 'left', '#000000');
    // 浮字
    d.pops = d.pops.filter((q) => clk().ui - q.t0 < 1.4);
    for (const q of d.pops) {
      const k = (clk().ui - q.t0) / 1.4, s = u(q.x, q.y);
      g.save(); g.globalAlpha = 1 - k;
      text(g, q.s, Math.round(s.x), Math.round(s.y - 20 - k * 24), q.col, 16, 'center', '#000000');
      g.restore();
    }
    text(g, '方向键 选街区　J 派丰收', 320, 334, '#fff4d6', 12, 'center', '#000000');
  }
  R.coins = async function (S) {
    S.party(['josuke', OKU()], { leader: 'josuke' });
    await S.setStage('town_ch6', { x: 160, y: 165, music: 'daily', fade: false });
    for (const m of members()) m.visible = false;
    await S.fadeIn(0.5);
    S.mark('mg_coins_start');
    await S.say('josuke', '重清，丰收能分成几队吧？我们看地图出主意，你来派。', { expr: 'smile' });
    await S.say('shigechi', '五队！一队一百只！');
    await S.say(OKU(), '派出所、河边、工地那几块听说有巡警、有狗、有下水道口。小心点。');
    let hc = null;
    await S.fight({
      id: 'mg_coins', arena: [0, 320], lead: 'josuke', swap: false, music: 'battle', after: null, playerMinHp: 1, losable: false,
      bench: { mode: 'hide' }, energy: { start: 0 }, coverage: false,
      testHint: (ctx) => ({ money: ctx.data.money || 0, need: ctx.data.need, found: !!ctx.data.found, cur: ctx.data.cur, lot: ctx.data.lot }),
      tick: (c, dt) => { coinsTick(S, c, dt); hc = c.data.h; },
      endWhen: (c) => !!c.data.init && c.data.money >= c.data.need && c.data.found,
      onRetry: async () => { if (hc) hc.close(); },
    });
    if (hc) hc.close();
    S.hint(null);
    await S.say('shigechi', '一万多日元！……还有这个，一张彩票。', { expr: 'smile' });
    await S.say('josuke', '彩票？兑奖的号码，晚报上就有。', { expr: 'smile' });
    await S.fadeOut(0.5);
    for (const m of members()) m.visible = true;
  };

  // =====================================================================================================================
  // 丰收（两段共用）：一小群一小群扑过来叮人，每只 1 血，挥拳就散，叮一下 2 伤
  // =====================================================================================================================
  const ZL = [0, 38, 76, 116];
  function setLvl(a, L) { a.lvl = L; a.fly = { z: ZL[L], bob: 0 }; a.z = ZL[L]; a.shadow = L === 0; }
  function clearLvl(a) { a.lvl = null; a.fly = null; a.z = 0; a.shadow = true; }
  function bugSpawn(S, d, x, L, dir) {
    d.bugN = (d.bugN || 0) + 1;
    const a = S.spawn('harvest', x, 150, { id: 'hb' + d.bugN, facing: dir, shadow: false });
    a.hold = true;
    setLvl(a, L);
    a.shadow = false;
    a.play('walk');
    const b = { a, L, cd: 0.6, sp: 22 + Math.random() * 10 };
    d.bugs.push(b);
    return b;
  }
  function bugsTick(S, c, dt, o) {
    const d = c.data, p = player();
    d.bugs = d.bugs.filter((b) => !b.a.remove);
    d.bugT = (d.bugT || 0) + dt;
    const pl = p.lvl || 0;
    if (d.bugT >= (o.every || 2.2) && d.bugs.length < (o.max || 6) && (!o.can || o.can(p))) {
      d.bugT = 0;
      const side = Math.random() < 0.5 ? -1 : 1, n = Math.random() < 0.5 ? 2 : 1;
      for (let k = 0; k < n && d.bugs.length < (o.max || 6); k++) {
        const x = side < 0 ? o.x0 + 4 + k * 8 : o.x1 - 4 - k * 8;
        bugSpawn(S, d, x, pl, -side);
      }
      S.sfx('doll_scurry', 0.35);
    }
    const hit = swinging(p);
    for (const b of d.bugs) {
      const a = b.a;
      b.cd = Math.max(0, b.cd - dt);
      if (b.L !== pl) { a.x += a.facing * b.sp * 0.5 * dt; if (a.x < o.x0 || a.x > o.x1) a.facing = -a.facing; continue; }
      const dx = p.x - a.x;
      a.facing = dx > 0 ? 1 : -1;
      // 挥拳就散
      const fx = (a.x - p.x) * p.facing;
      if (hit && fx >= -6 && fx <= 40) {
        a.remove = true;
        S.fx('burst', { x: a.x, y: a.y - 8 - ZL[b.L], n: 5, speed: 26, colours: ['#ffd83c', '#6c4aa0'], gravity: 80, life: 0.4 });
        S.sfx('pop', 0.4);
        d.kills = (d.kills || 0) + 1;
        continue;
      }
      if (Math.abs(dx) > 9) a.x += Math.sign(dx) * b.sp * dt;
      else if (b.cd <= 0 && p.state !== 'hurt' && p.iframe <= 0) {
        b.cd = 1.1;
        G.combat.hit(null, p, { slot: 'enemy', dmg: 2, push: 6, guard: 'normal', sfxHit: 'punch', fxHit: 'light' });
        S.sfxText('叮', p, { dur: 0.4 });
        a.x -= Math.sign(dx) * 10;
      }
    }
  }
  function bugsClear(d) { for (const b of d.bugs || []) b.a.remove = true; d.bugs = []; }

  // =====================================================================================================================
  // 第 9 战段 1 外墙（b09a_wall）：四层。同一层 28 px 内按 J 把队友抛上一层；队长在上层、队友在正下面一层，按 I 拉上来
  // =====================================================================================================================
  const WL = { arena: [16, 292], josuke: 120, oku: 152, sg: 250 };
  function wallInit(S, c) {
    const d = c.data;
    d.init = true; d.bugs = []; d.bugT = 0;
    for (const a of W().stage.actors) if (a.id && /^hb\d/.test(a.id)) a.remove = true;
    const jo = members().find((a) => a.cid === 'josuke'), ok = members().find((a) => a.cid === OKU());
    if (jo) { jo.x = WL.josuke; jo.y = 150; jo.facing = 1; setLvl(jo, 0); }
    if (ok) { ok.x = WL.oku; ok.y = 150; ok.facing = -1; setLvl(ok, 0); ok.visible = true; }
    const sg = S.actor('shigechi_wall');
    if (sg) { sg.x = WL.sg; setLvl(sg, 3); sg.facing = -1; }
    d.lastJ = G.input.lastPress('attack');
    S.hint('靠近亿泰按 J：把他抛上一层。抛上去以后 Q 换成上面的人', 8);
  }
  async function lift(S, c, who, from, to, how) {
    const z0 = ZL[from], z1 = ZL[to];
    S.sfx('whoosh', 0.8);
    who.play('hurt');
    await S.animate(0.45, (k) => { who.fly.z = Math.round(z0 + (z1 - z0) * k + Math.sin(k * Math.PI) * (how === 'throw' ? 18 : 6)); });
    setLvl(who, to);
    who.play('idle');
    S.sfx('thud', 0.5);
    S.shake(1, 0.15);
  }
  function wallTick(S, c, dt) {
    const d = c.data, p = player();
    if (!d.init) wallInit(S, c);
    if (p.lvl == null) setLvl(p, 0);
    const pt = partnerOf(p);
    if (pt && pt.lvl == null) setLvl(pt, 0);
    bugsTick(S, c, dt, { x0: WL.arena[0], x1: WL.arena[1], every: 2.4, max: 6 });
    const lp = G.input.lastPress('attack');
    const pressed = lp !== d.lastJ;
    d.lastJ = lp;
    if (!pt) return;
    const dx = Math.abs(pt.x - p.x);
    if (G.input.hit('technique') && pt.lvl === p.lvl - 1 && dx <= 28) {
      cine(c, async () => {
        S.emote(p, '抓紧！', 0.9);
        await lift(S, c, pt, pt.lvl, p.lvl, 'pull');
        if (!d.pullTold) { d.pullTold = true; S.hint('拉上来了。再把对方往上抛', 5); }
      });
      return;
    }
    if (pressed && pt.lvl === p.lvl && pt.lvl < 3 && dx <= 28) {
      cine(c, async () => {
        S.emote(p, '上去！', 0.9);
        p.atk = null; p.state = 'idle'; p.play('idle');
        await lift(S, c, pt, pt.lvl, pt.lvl + 1, 'throw');
        S.hint('Q 换成上面的人；站到下面那人头顶，按 I 拉他上来', 6);
      });
    }
  }
  R.harvestWall = async function (S) {
    S.party(['josuke', OKU()], { leader: 'josuke' });
    await S.setStage('wall_ch6', { x: WL.josuke, y: 150, facing: 1, music: 'battle', fade: false });
    const sg = S.spawn('shigechi', WL.sg, 150, { id: 'shigechi_wall', facing: -1, name: '重清', shadow: false });
    sg.hold = true;
    setLvl(sg, 3); sg.shadow = false;
    const jo = S.player, ok = S.actor(OKU());
    if (ok) Object.assign(ok, { x: WL.oku, y: 150, facing: -1, follow: null });
    await S.fadeIn(0.4);
    S.mark('b09a_start');
    await S.say('shigechi', '嘿嘿！丰收能把我扛上楼顶，你们上得来吗？', { actor: sg, expr: 'smile' });
    await S.say(OKU(), '仗助，把我扔上去！我够得着二楼的檐！', { expr: 'rage' });
    await S.fight({
      id: 'b09a_wall', arena: WL.arena, lead: 'josuke', swap: true, allies: [OKU()], music: 'battle', after: null, dmgScale: 1, energy: { start: 0 },
      steps: { n: 1, label: '两个人都爬上楼顶' },
      testHint: (ctx) => ({ lv: members().map((a) => a.cid + ':' + a.lvl).join(','), bugs: (ctx.data.bugs || []).length, kills: ctx.data.kills || 0 }),
      tick: (c, dt) => wallTick(S, c, dt),
      endWhen: (c) => !!c.data.init && members().every((a) => a.lvl === 3),
      onRetry: async (S2, at, c) => { bugsClear(c.data); },
    });
    for (const a of W().stage.actors) if (a.id && /^hb\d/.test(a.id)) a.remove = true;
    await S.say('shigechi', '真、真上来了？！……可汇票在我这儿！', { actor: sg, expr: 'shock' });
    S.walk(sg, 340, 150, { speed: 70 }).catch(G.cancelIgnore);
    await S.say('josuke', '别跑！', { expr: 'rage' });
    await S.fadeOut(0.4);
    for (const m of members()) clearLvl(m);
    sg.remove = true;
  };

  // =====================================================================================================================
  // 第 9 战段 2 楼顶（b09b_roof）：两栋楼之间只剩水管（446–536，人锁在 y 148），前面一段断了就修（仗助按 I）
  // =====================================================================================================================
  const RF = { arena: [330, 632], pipe: [446, 536], pipeY: 148, segs: [[454, 472], [472, 490], [490, 508], [508, 526]], goal: 586, sg: [600, 150] };
  function roofInit(S, c) {
    const d = c.data;
    d.init = true; d.bugs = []; d.bugT = 0; d.cut = [false, false, false, false]; d.fixed = [false, false, false, false];
    for (let i = 1; i <= 4; i++) S.state('brk' + i, 0);
    for (const a of W().stage.actors) if (a.id && /^hb\d/.test(a.id)) a.remove = true;
    const jo = members().find((a) => a.cid === 'josuke'), ok = members().find((a) => a.cid === OKU());
    if (jo) Object.assign(jo, { x: 350, y: 156, facing: 1 });
    if (ok) Object.assign(ok, { x: 372, y: 164, facing: 1, visible: true });
    d.lastJ = G.input.lastPress('attack');
    S.hint('走水管过去（→）。断了的那段：仗助按 I 修好', 7);
  }

  Object.assign(P, {
    G, T, P4, R, F, W, player, clk, text, OKU, cine, partnerOf, u, bugsTick, bugsClear, RF, roofInit,
  });
})();
