// 第3章　海边别墅 / 由花子与意大利菜：战斗和小游戏（开发脚本 第四部/docs/第3章_开发脚本.md §3）。剧情节拍在 story/p4_ch3.js。
//   第5战段 1「逃脱」b05_escape（康一 ACT1，计时）、段 2「别墅」b05_lovedeluxe（康一 ACT2 对由花子）、段 3「海岬」b05_cape（选字 + U，不会输）、
//   小游戏「东尼欧的晚餐」mg_tonio（仗助一个人，4 轮，每轮一场）。都是 S.fight：没有敌人的段落 waves 留空、自己的 tick 判定结束，
//   这样玩家的按键（E、J、方向键）在战斗状态下照常进来，机器人（tools/dev/p4_bot_ch3.js）也能照着打。
//   康一 ACT1 的招式组 G.KITS.koichi、亿泰、回音 ACT1 都是第2章的（engine/p4_moves.js、chars_ch2.json）；ACT2 在这里派生 K.koichi_act2。
// p4_ch3_fights.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch3_fights || (window.JOJO_PARTS.p4_ch3_fights = { links: [] });
  // 后面几份里的名字，最后一份装完时接上。
  let drawLD;
  P.links.push(() => ({
    drawLD,
  } = P));

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const f = (n) => n / 60;
  const M = G.MOVES, K = G.KITS;
  const C3 = (G.P4CH3 = { F: {} });
  const W = () => G.world;
  const player = () => G.world.player;
  const S0 = () => G.S;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  C3.OKU = () => 'okuyasu';
  C3.ECH1 = () => 'echoes1';
  // 康一：换上回音（act 1 / 2）。战斗动作用第2章补的康一本体（chars/koichi_ex：cmd、hurt、down、dodge、guard）
  C3.koichiGear = (a, act) => {
    if (!a) return a;
    if (act) {
      const sid = act === 2 ? 'echoes2' : C3.ECH1();
      if (a.standId !== sid || !a.stand) a.setStand(sid);
    }
    return a;
  };

  // 在战斗里插一段演出：把 W.cine 占住（玩家、敌人、战斗 tick 都停），演完还回去（写法同序章 p4_pro_fights.js）
  async function cine(ctx, fn) {
    const Wd = G.world, run = G.runId;
    if (Wd.fight !== ctx) return;
    const old = Wd.cine;
    Wd.cine = { by: 'p4-ch3' };
    try { await fn(); } catch (e) { if (!G.cancelled(e)) console.error(e); } finally { if (run === G.runId && Wd.fight === ctx) Wd.cine = old || null; }
  }
  C3.cine = cine;
  // 战斗专用的叠加层：战斗结束（或换了一场）就自己关
  function fightOverlay(ctx, fn, z) {
    const h = P4().overlay((g, t) => { if (G.world.fight !== ctx) { h.close(); return; } fn(g, t); }, { z: z || 0 });
    return h;
  }
  const w2u = (x, y, z) => (G.cam && G.cam.w2u ? G.cam.w2u(x, y, z || 0) : { x: (x - (G.cam ? G.cam.x : 0)) * 2, y: y * 2 });
  const txt = (g, s, x, y, col, size, align, out) => P4().text(g, s, x, y, col, size || 12, align || 'left', out === undefined ? '#130b20' : out);

  // ================================================================ 康一：段 1 用第2章的 ACT1（J 射拟声字），只给字弹加一个“飞到头冒火星”（好知道打到门口没有）；
  const ACT1 = Object.assign({}, K.koichi, { combo: ['EC3_J1', 'EC3_J2', 'EC3_J3'], special: null });

  // ================================================================ 山岸由花子 · 爱的豪华（敌人）

  // =====================================================================================================================
  // 第5战段 1　逃脱（b05_escape）：60 s（第二次起 / 放水 90 s）里做完三件事：听（U）、拨号（窗边 E）、挡门（鞋柜 + 电椅 E，连按 J 钉住）
  // =====================================================================================================================
  const VL = { door: 57, shoe: 107, chair: 535, window: 607, shoeTo: 78, chairTo: 104, phoneDir: 1 };
  const NUMBER = '3524189';
  const PAD = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['*', '0', '#']];
  const PAD_RATE = { 1: 0.8, 2: 0.86, 3: 0.92, 4: 0.98, 5: 1.04, 6: 1.1, 7: 1.16, 8: 1.22, 9: 1.28, '*': 0.7, 0: 1.34, '#': 0.74 };
  function escProps(S) {
    for (const id of ['vl_shoe', 'vl_chair']) { const a = S.actor(id); if (a) a.remove = true; }
    S.state('shoebox', 0); S.state('chair', 0);
    T().prop(S, 'shoecab', VL.shoe, 139, { id: 'vl_shoe' });
    T().prop(S, 'echair', VL.chair, 141, { id: 'vl_chair' });
  }
  async function listen(S, c) {
    const d = c.data, p = player();
    C3.koichiGear(p, 1);
    await S.summon(p, { dur: 0.12, rise: 3 });
    S.standAct(p, 'cast', { dx: 8, z: 8, dur: 1.2 });
    S.sfx('blip', 0.6);
    d.listenUntil = c.t + 4.5;
    if (!d.listened) {
      d.listened = true;
      S.mark('b05a_listen');
      await S.say('koichi', '……窗外。四十多米外有个公用电话亭！', { expr: 'shock' });
      await S.say('koichi', '回音能把声音送过去……按号码的声音也行！');
      S.hint('窗边（最右边）按 E：让回音学出按键的声音拨号', 6);
    }
    S.recall(p);
  }
  async function pushToDoor(S, c, which) {
    const d = c.data, p = player(), id = which === 'shoe' ? 'vl_shoe' : 'vl_chair', pr = S.actor(id);
    if (!pr) return;
    const to = which === 'shoe' ? VL.shoeTo : VL.chairTo;
    if (!d[which + 'Moved']) {
      d[which + 'Moved'] = true;
      p.facing = to < pr.x ? -1 : 1;
      p.x = pr.x - p.facing * 16; p.y = Math.max(p.y, 150);
      S.pose(p, 'guard');
      S.sfx('metal_scrape', 0.6);
      const x0 = pr.x, px0 = p.x, dur = Math.max(0.6, Math.abs(x0 - to) / 160);
      await S.animate(dur, (k) => { pr.x = G.lerp(x0, to, k); p.x = G.lerp(px0, to - p.facing * 16, k); if (Math.random() < 0.15) S.sfx('footstep0', 0.3); });
      S.unpose(p);
      S.sfx('thud', 0.8); S.shake(2, 0.2);
    }
    const ok = await S.mash({ need: 10, time: 3, label: '连按 J！钉住它！' });
    if (ok) {
      d[which + 'Nailed'] = true;
      S.sfx('crash', 0.6);
      S.fx('sparkles', { x: pr.x, y: pr.y - 16, n: 5, radius: 10, colour: '#d8ffb0', period: 0.4 }, { life: 0.6 });
      S.sfxText('咚咚！', { wx: pr.x, wy: pr.y - 20, wz: 0 }, { dur: 0.8 });
      if (d.shoeNailed && d.chairNailed) {
        S.mark('b05a_barricade');
        await S.say('koichi', '门口堵上了……这下她进不来了吧。');
      } else await S.say('koichi', which === 'shoe' ? '还有书桌那把电椅……也推过去！' : '鞋柜也推过去堵上！');
    } else S.hint('没钉牢：站在它旁边再按 E，连按 J', 5);
  }
  // 拨号盘（窗边 E 打开）：←→↑↓ 选键，J 让回音学出那个音；K / L 收起
  function dialTick(S, c) {
    const d = c.data, dl = d.dial, I = G.input, p = player();
    if (!dl) return;
    p.hold = true;
    if (I.hit('left')) dl.c = (dl.c + 2) % 3;
    if (I.hit('right')) dl.c = (dl.c + 1) % 3;
    if (I.hit('up')) dl.r = (dl.r + 3) % 4;
    if (I.hit('down')) dl.r = (dl.r + 1) % 4;
    if (I.hit('left') || I.hit('right') || I.hit('up') || I.hit('down')) S.sfx('menu_move', 0.4);
    if (I.hit('dodge') || I.hit('guard')) { d.dial = null; p.hold = false; return; }
    if (I.hit('attack')) {
      const key = PAD[dl.r][dl.c];
      S.sfx('blip', 0.7, PAD_RATE[key] || 1);
      dl.flash = { key, t: c.t };
      if (key === NUMBER[dl.typed.length]) {
        dl.typed += key;
        if (dl.typed.length === NUMBER.length) {
          d.dial = null; p.hold = false; d.dialed = true;
          cine(c, async () => {
            S.sfx('ding', 0.6);
            await S.wait(0.4);
            S.sfxText('嘟——', { wx: VL.window - 10, wy: 116, wz: 0 }, { dur: 1.0 });
            await S.wait(0.7);
            await S.say('josuke', '喂？……康一？！你在哪儿？', { name: '电话那头（仗助）' });
            await S.say('koichi', '仗助君！我被关在一栋海边的别墅里……', { expr: 'shock' });
            S.mark('b05a_dial');
          });
        }
      } else { S.sfx('menu_error', 0.6); S.sfxText('滋', p, { dur: 0.5 }); }
    }
  }
  function drawDial(g, c) {
    const dl = c.data.dial;
    if (!dl) return;
    const x0 = 420, y0 = 96, w = 196, h = 200;
    G.ui.box(g, x0, y0, x0 + w, y0 + h, { fill: 'rgba(20,28,16,0.94)' });
    txt(g, '拨号（回音学声音）', x0 + 10, y0 + 8, '#d8ffb0', 12);
    txt(g, '纸条：352 4189', x0 + 10, y0 + 26, '#fff4d6', 12);
    const shown = (dl.typed + '_______').slice(0, 7);
    txt(g, shown.slice(0, 3) + ' ' + shown.slice(3), x0 + w / 2, y0 + 46, '#ffe070', 16, 'center');
    for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) {
      const bx = x0 + 34 + k * 46, by = y0 + 72 + r * 28, sel = r === dl.r && k === dl.c;
      const lit = dl.flash && dl.flash.key === PAD[r][k] && c.t - dl.flash.t < 0.2;
      g.fillStyle = lit ? '#ffe070' : sel ? '#8ab050' : '#3a4a2a'; g.fillRect(bx, by, 38, 22);
      g.fillStyle = sel ? '#ffffff' : '#6a7a5a'; g.fillRect(bx, by, 38, 2);
      txt(g, PAD[r][k], bx + 19, by + 4, lit ? '#2a1a00' : '#ffffff', 12, 'center');
    }
    txt(g, '←→↑↓ 选　J 按　K 收起', x0 + w / 2, y0 + h - 18, '#c8d8b8', 12, 'center');
  }
  function drawListen(g, c) {
    const d = c.data;
    if (!(d.listenUntil > c.t)) return;
    const k = Math.floor(c.t * 6) % 3;
    for (let i = 0; i < 4; i++) {
      const x = 604 - i * 10 - (k === i % 3 ? 2 : 0);
      g.fillStyle = 'rgba(200,255,160,' + (0.8 - i * 0.18) + ')';
      g.fillRect(x, 150 - i * 8, 3, 60 + i * 16);
    }
    txt(g, '电话亭 →', 588, 128, '#d8ffb0', 12, 'right');
    const left = G.hud.timer ? G.hud.timer.left : 60;
    txt(g, left > 30 ? '脚步：还远' : '脚步：越来越近', 320, 300, left > 30 ? '#d8ffb0' : '#ff9a7a', 16, 'center');
  }
  function escSetup(S, c) {
    const d = c.data, p = player();
    d.limit = c.attempt >= 1 || c.assist ? 90 : 60;
    if (G.hud.timer) { G.hud.timer.until = d.limit; G.hud.timer.left = d.limit; }
    escProps(S);
    C3.koichiGear(p, 1);
    Object.assign(p, { x: 548, y: 156, facing: -1 });
    c.on('fizzle', (e) => {
      const s = e.shot;
      if (!s || s.owner !== player()) return;
      if (s.x < VL.door + 50 && !C3.F.hateNote) {
        C3.F.hateNote = true;
        cine(c, async () => {
          S.sfxText('我讨厌你', { wx: VL.door, wy: 112, wz: 0 }, { dur: 3 });
          S.sfx('sting_comedy', 0.7);
          await S.narrate('……她回来看到这个，大概也只会觉得我在害羞。', { pos: 'top' });
        });
      }
    });
    d.ov = fightOverlay(c, (g) => { drawListen(g, c); drawDial(g, c); }, 2);
    S.mark('b05a_start');
    S.hint('E 调查　J 回音射字　U 听声音：三件事都做完再逃！', 7);
  }
  function escTick(S, c, dt) {
    const d = c.data, p = player(), I = G.input;
    if (!p) return;
    if (G.hud.timer && G.hud.timer.until !== d.limit) G.hud.timer.until = d.limit;
    if (c.t >= d.limit) { c.fail('由花子回来了……'); return; }
    if (d.dial) { dialTick(S, c); return; }
    if (I.hit('special')) { cine(c, () => listen(S, c)); return; }
    if (I.hit('ok')) {
      const near = (x, r) => Math.abs(p.x - x) <= (r || 22);
      const shoe = S.actor('vl_shoe'), chair = S.actor('vl_chair');
      if (near(VL.window, 30)) { d.dial = { r: 0, c: 0, typed: d.dialed ? NUMBER : '' }; if (d.dialed) { d.dial = null; S.hint('电话已经打通了', 3); } else S.hint('←→↑↓ 选键，J 按：352 4189', 5); return; }
      if (shoe && near(shoe.x, 24) && !d.shoeNailed) { cine(c, () => pushToDoor(S, c, 'shoe')); return; }
      if (chair && near(chair.x, 24) && !d.chairNailed) { cine(c, () => pushToDoor(S, c, 'chair')); return; }
    }
    if (!d.started) {
      d.started = true;
      cine(c, async () => {
        await S.say('koichi', '（手机没有……门被锁上了。窗户是封死的。）');
        await S.say('koichi', '（她说一会儿就回来。得在那之前想办法！）', { expr: 'shock' });
      });
    }
  }
  C3.escape = async function (S) {
    S.hint(null);
    const kitA1 = Object.assign({}, ACT1);
    return S.fight({
      id: 'b05_escape', arena: [16, 628], lead: 'koichi', swap: false, music: 'tension', after: null, losable: true,
      playerMinHp: 1, energy: { start: 0 }, waves: [], timer: { label: '由花子回来', until: 60 },
      kitOverride: { koichi: kitA1 },
      onRetry: async (S2) => { escSetup(S2, G.world.fight); },
      tick: (c, dt) => { if (!c.data.init) { c.data.init = true; escSetup(S, c); } escTick(S, c, dt); },
      testHint: (c) => ({ listened: !!c.data.listened, dialed: !!c.data.dialed, shoe: !!c.data.shoeNailed, chair: !!c.data.chairNailed, dial: c.data.dial ? c.data.dial.typed : null }),
      endWhen: (c) => !!(c.data.listened && c.data.dialed && c.data.shoeNailed && c.data.chairNailed && !G.world.cine),
    });
  };

  // =====================================================================================================================
  // 第5战段 2　别墅（b05_lovedeluxe）：康一 ACT2 对由花子（900 血，打到 25%）
  // =====================================================================================================================
  const TRAPS = ['轰', '滋', '啪嘤'];
  const TRAP_COL = ['#ff8a4a', '#ffe070', '#ff9ad8'];
  function placeTrap(S, c) {
    const d = c.data, p = player();
    d.traps = d.traps || [];
    const kind = (d.trapN = (d.trapN || 0) + 1) % 3 === 1 ? 0 : d.trapN % 3 === 2 ? 1 : 2;
    if (d.traps.length >= 3) d.traps.shift();
    d.traps.push({ kind, x: p.x, y: p.y, t: c.t });
    S.standAct(p, 'cast', { dx: 6, z: 2, dur: 0.4 });
    S.sfx('pop', 0.7);
    S.sfxText(TRAPS[kind], { wx: p.x, wy: p.y - 4, wz: 0 }, { dur: 0.5 });
    if (!d.trapTold) {
      d.trapTold = true;
      S.hint(c.spec.practice ? '贴好了。用 T 开启对练，把对手引过来踩上去。' :
        '贴好了。把由花子引过来踩上去！（「轰」炸、「滋」烫、「啪嘤」弹开）', 6);
    }
  }
  C3.placePracticeTrap = placeTrap;
  C3.tickPracticeTraps = c => {
    c.data.traps = (c.data.traps || []).filter(tr => c.t - tr.t < 8);
    const target = c.boss;
    if (!target || target.hp <= 0) return;
    const tr = c.data.traps.find(q => Math.abs(q.x - target.x) < 12 && Math.abs(q.y - target.y) < 8);
    if (tr) trapFire(tr, target, false);
  };
  function trapFire(tr, yk, onKoichi) {
    const c = G.world.fight, d = c ? c.data : null, S = S0(), p = player();
    if (!d || !yk) return;
    d.traps = (d.traps || []).filter((q) => q !== tr);
    if (!d.trapHit) { d.trapHit = true; S.mark('b05b_trap'); }
    if (tr.kind === 0) {
      S.fx('explosion', { x: tr.x, y: tr.y - 8, size: 1.1 }, { life: 0.5 });
      S.sfx('explosion', 0.8); S.shake(4, 0.3);
      G.combat.hit(p, yk, { slot: 'shot', dmg: 40, push: 22, guard: 'none', sfxHit: 'punch_heavy', fxHit: 'heavy', word: '轰！', accent: '#ff8a4a' });
    } else if (tr.kind === 1) {
      S.fx('lightning', { x0: yk.x - 8, y0: yk.y - 40, x1: yk.x + 6, y1: yk.y, colour: '#fff4a0' }, { life: 0.4 });
      S.sfx('crossfire', 0.6);
      G.combat.hit(p, yk, { slot: 'shot', dmg: 30, push: 6, guard: 'none', sfxHit: 'fire_burst', fxHit: 'light', word: '滋——', accent: '#ffe070' });
      d.yrelease = 2;
    } else {
      const dir = onKoichi ? (yk.x > p.x ? 1 : -1) : (yk.x >= tr.x ? 1 : -1);
      const st = G.world.stage, tx = clamp(yk.x + dir * 60, st.x0 + 8, st.x1 - 8);
      S.sfx('pop', 1); S.sfx('whoosh', 0.6);
      yk.atk = null; yk.tele = null; yk.state = 'hurt'; yk.stateT = 0; yk._hurtDur = 0.5; yk.play('hurt');
      S.sfxText('啪嘤！', yk, { dur: 0.7 });
      G.combat.tweenTo(yk, tx, yk.y, 0.3);
      if (onKoichi) S.emote(p, '抓空了！', 1, '#d8ffb0');
    }
  }
  async function burnTether(S, p, c) {
    const d = c.data, yk = S.actor('yukako');
    d.uUsed = true;
    S.hint(null);
    S.standAct(p, 'cast', { dx: 6, z: 10, dur: 0.6 });
    S.sfx('crossfire', 0.8);
    if (yk) S.fx('lightning', { x0: p.x, y0: p.y - 24, x1: yk.x, y1: yk.y - 26, colour: '#fff4a0' }, { life: 0.5 });
    S.sfxText('滋——', p, { dur: 0.8 });
    await S.wait(0.5);
    d.tether = false;
    S.mark('b05b_scalp');
    await S.say('koichi', '回音往发丝上贴了「滋」……烧断了！', { expr: 'shock' });
    await S.say('yukako', '……康一君，你真的变了呢。', { expr: 'rage' });
    S.hint('J 尾巴抽打　按 I：在脚下贴字陷阱　K 闪避', 7);
  }
  function seal(S, c, n) {
    const st = G.world.stage, key = ['hair_window', 'hair_stairs', 'hair_door'][n - 1];
    S.state(key, 1);
    S.sfx('slime', 0.8); S.shake(2, 0.3);
    if (n === 1) st.x1 -= 40;
    if (n === 2) st.x0 += 40;
    for (const a of [player(), S.actor('yukako')]) if (a) a.x = clamp(a.x, st.x0 + 6, st.x1 - 6);
    S.hint(['头发把窗户封住了……', '楼梯也被封住了！', '门口全是头发：逃不出去了！'][n - 1], 4);
  }
  function ldSetup(S, c) {
    const d = c.data, p = player(), yk = S.actor('yukako');
    C3.koichiGear(p, 2);
    Object.assign(p, { x: 170, y: 158, facing: -1 });
    if (yk) { Object.assign(yk, { x: 96, y: 156, facing: 1, skin: null }); }
    S.state('hair_window', 0); S.state('hair_stairs', 0); S.state('hair_door', 0); S.state('hair_walls', 1);
    d.tether = true; d.pullT = 0; d.sealT = 0; d.seals = 0; d.traps = []; d.lastAtk = G.input.lastPress('technique');
    d.hpMark = yk ? yk.hp : 900; d.markT = 0; d.kTold = false;
    d.ov = fightOverlay(c, (g) => drawLD(g, c), 0);
    S.mark('b05b_start');
    S.hint('头皮里连着她的头发！趁现在按 U：让回音往发丝上贴「滋」', 7);
  }

  Object.assign(P, {
    G, T, K, C3, player, S0, clamp, cine, fightOverlay, w2u, txt, TRAPS, TRAP_COL, placeTrap,
    trapFire, burnTether, seal, ldSetup,
  });
})();
