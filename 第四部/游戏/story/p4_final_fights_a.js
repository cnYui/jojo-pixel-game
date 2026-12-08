// 终章　杜王町 / 钻石是不会碎的：第 19 战「杀手皇后 + 猫草」五段（开发脚本 第四部/docs/终章_开发脚本.md §3）。
//   段 A 雨中的街口、段 B 空房子、段 C 碎片与电话、段 D 近身战用 S.fight（各是重来点）；段 E 救护车旁是目标段，用 QTE 写在剧情里（p4_final.js）。
//   吉良的 kit（e_fin_kira）、亿泰的 kit（fin_okuyasu）、空气弹、触爆、泡泡护盾都在这里；剧情节拍在 story/p4_final.js（G.P4FIN 共用）。
//   人物：正式版（kira、okuyasu……）进了 G.D.chars 就用正式版，没有就用终章的暂代版 fin_*（R.cast）。
// p4_final_fights.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_final_fights || (window.JOJO_PARTS.p4_final_fights = { links: [] });

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const f = (n) => n / 60;
  const M = G.MOVES, K = G.KITS;
  const R = (G.P4FIN = G.P4FIN || {});

  // ================================================================ 取人：正式版优先
  const CAST = {
    kira: ['kira', 'fin_kira'], kq: ['killerqueen', 'fin_kq'], okuyasu: ['okuyasu', 'fin_okuyasu'], thehand: ['thehand', 'fin_thehand'],
    hayato: ['hayato', 'fin_hayato'], echoes3: ['echoes3', 'fin_echoes3'], rohan: ['rohan', 'fin_rohan'], reimi: ['reimi', 'fin_reimi'],
    arnold: ['arnold', 'fin_arnold'], keicho: ['keicho', 'fin_keicho'], shinobu: ['shinobu', 'fin_shinobu'], joseph: ['joseph4', 'fin_joseph'],
  };
  R.cast = (k) => {
    const cs = CAST[k] || [k], ch = (G.D && G.D.chars) || {};
    return cs.find((c) => ch[c]) || cs[cs.length - 1];
  };
  // 名牌 / 替身卡：正式版那一章画了就用它的，没有就用终章画的
  R.card = (kind, k) => {
    const ui = (G.D && G.D.ui && G.D.ui[kind]) || {}, cs = CAST[k] || [k];
    return cs.find((c) => ui[c]) || cs[cs.length - 1];
  };

  // 战斗里插一段演出（照序章 p4_pro_fights.js 的 cine）
  async function cine(ctx, fn) {
    const W = G.world, run = G.runId;
    if (W.fight !== ctx) return;
    const old = W.cine;
    W.cine = { by: 'p4-fight' };
    try { await fn(); } catch (e) { if (!G.cancelled(e)) console.error(e); } finally { if (run === G.runId && W.fight === ctx) W.cine = old || null; }
  }
  R.cine = cine;
  const player = () => G.world.player;
  const clk = () => (G.clk ? G.clk : { ui: 0, world: 0 });
  // J 打出去的这一招正在判定中（一招只算一次：a !== mem）
  const swingNow = (p, slots) => {
    const a = p && p.atk;
    if (!a || a.slot === 'enemy' || (slots && slots.indexOf(a.slot) < 0)) return null;
    return p.atkT >= a.active[0] && p.atkT <= a.active[1] + f(2) ? a : null;
  };
  R.swingNow = swingNow;
  // 按 I（照序章修墙的写法：看 lastPress 有没有变）
  function techniquePress(d, p) {
    const lp = G.input.lastPress('technique');
    if (lp === d.lastTechnique) return false;
    d.lastTechnique = lp;
    return !!p;
  }
  // E：自由按的确认键（战斗里 E 只做剧情里的事）
  function eHit() { if (G.input.hit('ok')) { G.input.consume('ok'); return true; } return false; }

  // ================================================================ 亿泰 · 轰炸空间（终章暂代 kit：数值照仗助，伤害略高、走速慢一点）
  R.okuyasuKit = () => K.fin_okuyasu;

  // ================================================================ 吉良吉影 · 杀手皇后（敌方）

  // ================================================================ 画在 UI 层的东西（世界坐标 → UI 坐标）
  const w2u = (x, y, z) => (G.cam && G.cam.w2u ? G.cam.w2u(x, y, z || 0) : { x: x * 2, y: y * 2 });
  function ring(g, cx, cy, r, col, alpha, dots) {
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = col;
    const n = dots || Math.max(10, Math.round(r * 1.6));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.fillRect(Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r * 0.9) - 1, 2, 2);
    }
    g.restore();
  }

  // ================================================================ 触爆：地上一圈粉光，2 s 后炸（段 A）
  function bombs(S, ctx, owner) {
    const d = ctx.data, list = (d.bombs = []);
    d.addBomb = (x, y) => {
      // 炸弹不是 kit.special；在生成时显示名称，保留原有引爆时间。
      G.jpFx.showSkill({title:'p4_killerqueen'}, owner);
      const st = G.world.stage;
      list.push({ x: G.clamp(x, st.x0 + 10, st.x1 - 10), y, t: 0, dead: false });
      S.sfx('glint', 0.6);
      if (!d.bombTold) { d.bombTold = true; S.hint('杀手皇后碰过的地方亮了粉光：2 秒后会炸，离远点！', 5); }
    };
    const h = P4().overlay((g) => {
      if (G.world.fight !== ctx) return;
      for (const b of list) {
        if (b.dead) continue;
        const u = w2u(b.x, b.y), k = b.t / 2;
        ring(g, u.x, u.y, 18 + 6 * Math.sin(b.t * 14), '#ff70c0', 0.5 + 0.5 * k, 24);
        ring(g, u.x, u.y, 80 * (1 - k) + 8, '#ffb0d8', 0.35, 30);
      }
    });
    const tick = (dt) => {
      for (const b of list) {
        if (b.dead) continue;
        b.t += dt;
        if (b.t < 2) continue;
        b.dead = true;
        S.sfx('explosion', 0.9); S.shake(3, 0.3);
        S.fx('explosion', { x: b.x, y: b.y - 8, size: 1.1 }, { life: 0.6 });
        const p = player();
        if (p && Math.hypot(p.x - b.x, (p.y - b.y) * 2) <= 40) G.combat.hit(owner && !owner.remove ? owner : null, p, { slot: 'enemy', dmg: 18, push: 26, guard: 'normal', sfxHit: 'thud', fxHit: 'heavy' });
      }
      d.bombs = list.filter((b) => !b.dead);
      list.length = 0; list.push(...d.bombs);
      d.bombs = list;
    };
    return { h, tick, list };
  }

  // ================================================================ 空气弹（猫草的泡泡，被杀手皇后变成炸弹）
  //   style：'rain' 雨里只看得到一圈绕开的雨线；'ash' 平时看不见，撒了烟灰的 4 s 里显形；'sun' 雨停以后看得见反光
  function bubbles(S, ctx, o) {
    const d = ctx.data, list = [];
    const man = { list, style: o.style, revealUntil: -1, parried: 0, blown: 0, owner: o.owner || null };
    man.spawn = (x, y, z) => {
      G.jpFx.showSkill({title:'p4_killerqueen'}, man.owner);
      const b = { x, y, z: z == null ? 18 : z, t: 0, dead: false, trail: [], speed: o.speed || 32, homing: o.homing || 0, vx: 0, vy: 0 };
      list.push(b);
      return b;
    };
    man.visible = () => man.style === 'sun' || clk().world < man.revealUntil;
    man.pop = (b, how) => {
      if (b.dead) return;
      b.dead = true;
      if (how === 'cut') {
        S.sfx('void_eat', 0.8);
        S.fx('glint', { x: b.x, y: b.y - b.z, size: 10 }, { life: 0.3 });
        S.sfxText('削！', { wx: b.x, wy: b.y, wz: b.z + 6 }, { dur: 0.6 });
        return;
      }
      man.blown++;
      S.sfx('explosion', 0.8); S.shake(2.5, 0.25);
      S.flash(0.12, 0.5, '#ffffff');
      S.fx('explosion', { x: b.x, y: b.y - b.z, size: 0.9 }, { life: 0.5 });
    };
    man.h = P4().overlay((g, t) => {
      if (G.world.fight !== ctx) return;
      const vis = man.visible();
      for (const b of list) {
        if (b.dead) continue;
        const u = w2u(b.x, b.y, b.z), r = 13;
        if (vis) {
          g.save();
          g.globalAlpha = man.style === 'ash' ? 0.75 : 0.55;
          g.fillStyle = man.style === 'ash' ? '#8a8490' : '#bfe8ff';
          ring(g, u.x, u.y, r, man.style === 'ash' ? '#5a5460' : '#e8f8ff', 0.9, 26);
          g.fillStyle = '#ffffff';
          g.fillRect(Math.round(u.x - 5), Math.round(u.y - 7), 3, 2);
          g.restore();
        } else if (man.style === 'rain') {
          // 雨滴在泡泡表面绕开：只有一圈淡淡的水线
          ring(g, u.x, u.y, r + Math.sin(t * 9 + b.t) * 1.2, '#a8c8e8', 0.42, 14);
        }
        if (man.style === 'ash' && vis) for (const q of b.trail) { const v = w2u(q[0], q[1], q[2]); g.fillStyle = '#6a6470'; g.fillRect(Math.round(v.x), Math.round(v.y), 2, 2); }
      }
    }, { z: 1 });
    man.tick = (dt) => {
      const p = player();
      for (const b of list) {
        if (b.dead || !p) continue;
        b.t += dt;
        const tx = p.x, ty = p.y, tz = 16;
        const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, dd = Math.hypot(dx, dy * 1.4, dz) || 1;
        if (b.homing) {
          // 会拐弯地追：速度方向慢慢转向仗助
          const want = Math.atan2(dy, dx), cur = b.vx || b.vy ? Math.atan2(b.vy, b.vx) : want;
          let da = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
          da = G.clamp(da, -b.homing * dt, b.homing * dt);
          b.vx = Math.cos(cur + da) * b.speed; b.vy = Math.sin(cur + da) * b.speed * 0.6;
          b.x += b.vx * dt; b.y += b.vy * dt; b.z += G.clamp(dz, -20 * dt, 20 * dt);
        } else {
          b.x += (dx / dd) * b.speed * dt; b.y += (dy / dd) * b.speed * dt * 0.6; b.z += (dz / dd) * b.speed * dt;
        }
        if (man.style === 'ash' && man.visible() && (b.trail.length === 0 || b.t - (b.lastTrail || 0) > 0.12)) { b.lastTrail = b.t; b.trail.push([b.x, b.y, b.z]); if (b.trail.length > 24) b.trail.shift(); }
        // 被 J 打中：仗助打中会炸（离得近会挨一点），亿泰的削能直接削掉
        const sw = swingNow(p);
        if (sw && sw !== b.swung) {
          const fx = (b.x - p.x) * p.facing;
          if (fx >= 2 && fx <= 46 && Math.abs(b.y - p.y) <= 12) {
            b.swung = sw;
            if (p.kit === K.fin_okuyasu || p.cid === R.cast('okuyasu')) { man.pop(b, 'cut'); if (o.onCut) o.onCut(b); continue; }
            man.pop(b, 'boom');
            if (fx < 30) G.combat.hit(null, p, { slot: 'enemy', dmg: 10, push: 18, guard: 'normal', sfxHit: 'thud', fxHit: 'light' });
            if (o.onPop) o.onPop(b);
            continue;
          }
        }
        // 碰到人：炸。按着 L 是普通格挡（伤害照引擎的格挡倍率），碰到前一瞬间按 L 是精准格挡（弹开，不扣血）
        if (Math.abs(b.x - p.x) <= 9 && Math.abs(b.y - p.y) <= 8 && Math.abs(b.z - 16) <= 14) {
          const rr = G.combat.hit(null, p, { slot: 'enemy', dmg: o.dmg || 25, push: 24, guard: 'normal', sfxHit: 'thud', fxHit: 'heavy' });
          if (rr && (rr.invuln || rr.evade)) continue;
          man.pop(b, 'boom');
          if (rr && rr.parry) man.parried++;
          if (o.onTouch) o.onTouch(b, rr || {});
        }
      }
      for (let i = list.length - 1; i >= 0; i--) if (list[i].dead) list.splice(i, 1);
    };
    man.close = () => { man.h.close(); list.length = 0; };
    return man;
  }
  R.bubbles = bubbles;

  // =====================================================================================================================
  // 段 A 雨中的街口（b19_kq_a）：仗助 + 亿泰 AI。猫草出场后撑 40 s
  // =====================================================================================================================
  P.segH = [];
  const closeSeg = () => { for (const h of P.segH) { try { h.close(); } catch (e) { /* 已关 */ } } P.segH = []; };
  function aSetup(S, ctx, kira) {
    closeSeg();
    const d = ctx.data;
    d.bm = bombs(S, ctx, kira);
    P.segH.push(d.bm.h);
    d.pullT = 0; d.cat = false; d.catEnd = null; d.done = false;
    const oku = S.actor(R.cast('okuyasu'));
    if (oku) { oku.kit = K.fin_okuyasu; oku.dmgOut = 0.8; oku.energy = 0; }
    kira.minHp = 1;
    // 猫草已经出过场：重来时直接从猫草那段开始（前面 300 血不用再打一遍）
    if (R.catSeen) { kira.hp = 1200; return; }
    S.hint('J 三连 / 连打，K 闪避，L 格挡。亿泰会把吉良拽到你面前！', 6);
  }
  async function catPhase(S, ctx, kira) {
    const d = ctx.data;
    d.cat = true;
    kira.atk = null; kira.tele = null; kira.state = 'idle'; kira.play('idle');
    const again = !!R.catSeen;
    if (!again) await S.say(R.cast('kira'), '……是时候请你出场了，猫草。', { expr: 'normal' });
    const cat = T().prop(S, 'fin_straycat', kira.x + kira.facing * 10, kira.y + 1, { id: 'straycat_a', frame: 1, z: 22 });
    S.sfx('pop', 0.7);
    if (!again) S.standCard(R.card('standcards', 'fin_straycat'), { y: 100 });
    await S.wait(again ? 0.2 : 0.6);
    if (cat) {
      await S.animate(0.35, (k) => { cat.scale = 1 - 0.6 * k; cat.alpha = 1 - k; cat.z = 22 + 6 * k; });
      cat.remove = true;
    }
    if (!again) await S.say(R.cast('kira'), '空气做成的炸弹。在雨里，你看得见吗？', { expr: 'smile' });
    S.mark('b19a_cat');
    R.catSeen = true;
    d.bub = bubbles(S, ctx, { style: 'rain', speed: 28, dmg: 18 });
    P.segH.push(d.bub);
    d.bubT = 1.5;
    d.catEnd = ctx.t + 40;
    G.hud.timer = { label: '撑住：', until: d.catEnd, t: ctx.t, left: 40 };
    kira.minHp = 1000;
    d.kiraGap = 2.6;
    S.hint('雨滴在半空绕开了……那一圈里有看不见的泡泡！别碰到它', 7);
  }
  function aTick(S, ctx, dt) {
    const d = ctx.data, p = player(), kira = S.actor('kira'), oku = S.actor(R.cast('okuyasu'));
    if (!p || !kira) return;
    d.bm.tick(dt);
    // 亿泰（AI）每 9 s 拉近一次：吉良被拽到仗助面前
    d.pullT += dt;
    if (oku && !oku.remove && d.pullT >= 9 && Math.abs(kira.x - oku.x) < 160 && !kira.atk && !kira.tele) {
      d.pullT = 0;
      S.standAct(oku, 'punch', { dx: 18, z: 4, dur: 0.5 });
      S.sfx('void_eat', 0.8);
      S.emote(oku, '过来！', 0.9, '#bfd8ff');
      const st = G.world.stage;
      kira.x = G.clamp(p.x + p.facing * 22, st.x0 + 10, st.x1 - 10); kira.y = p.y; kira.stunT = 0.5; kira.state = 'hurt'; kira.play('hurt');
      S.fx('glint', { x: kira.x, y: kira.y - 20, size: 10 }, { life: 0.3 });
      if (!d.pullTold) { d.pullTold = true; S.hint('亿泰把吉良拽过来了！J 连段！', 4); }
    }
    if (!d.cat && kira.hp <= 1200) { cine(ctx, () => catPhase(S, ctx, kira)); return; }
    if (d.cat) {
      d.bub.tick(dt);
      d.bubT -= dt;
      if (d.bubT <= 0 && d.bub.list.length < 2) {
        d.bubT = 3.5;
        d.bub.spawn(kira.x + kira.facing * 16, kira.y, 22);
        S.sfx('bubbles', 0.35);
      }
      if (G.hud.timer) G.hud.timer.until = d.catEnd;
      if (ctx.t >= d.catEnd) d.done = true;
    }
  }
  R.fightA = async function (S, kira) {
    S.hint(null);
    const oku = R.cast('okuyasu');
    const res = await S.fight({
      id: 'b19_kq_a', arena: [20, 620], lead: 'josuke', swap: false, lockMsg: '仗助迎上去！亿泰在旁边帮手', allies: [oku],
      music: 'battle', after: null, dmgScale: 1.2, losable: true, energy: { start: 0 }, steps: null,
      waves: [[{ kit: 'e_fin_kira', actor: 'kira', cid: kira.cid, id: 'kira', name: '吉良吉影', x: kira.x, y: kira.y, boss: true, hp: 1500, minHp: 1 }]],
      testHint: (ctx) => { const k = G.S.actor('kira'), d = ctx.data; return { kiraHp: k ? k.hp : null, cat: !!d.cat, left: d.catEnd ? Math.round(d.catEnd - ctx.t) : null, bubbles: d.bub ? d.bub.list.length : 0 }; },
      onWave: async (S2, wi, spawned, attempt, ctx) => { aSetup(S2, ctx, spawned[0]); },
      tick: (c, dt) => aTick(S, c, dt),
      endWhen: (c) => !!c.data.done,
    });
    closeSeg();
    R.kiraHp = Math.max(1000, (S.actor('kira') || {}).hp || 1000);
    return res;
  };

  // =====================================================================================================================
  // 段 B 空房子（b19_kq_b）：一颗看不见的空气弹从窗口钻进来追仗助；E 撒烟灰显形；挡过 3 颗
  // =====================================================================================================================
  const EH = { arena: [12, 468], fire: 103, win: [271, 150], vase: 339, phone: 420 };
  function bSetup(S, ctx) {
    closeSeg();
    const d = ctx.data;
    d.ash = 3; d.ashRegen = 0; d.blocked = 0; d.lastAtkPress = G.input.lastPress('attack');
    S.state('ash', 0);
    d.bub = bubbles(S, ctx, {
      style: 'ash', speed: 40, homing: 1.6, dmg: 25,
      onTouch: (b, rr) => {
        if (rr.parry || rr.guard) {
          d.blocked++;
          ctx.step(Math.min(3, d.blocked));
          S.sfx('ding', 0.6);
          S.hint(rr.parry ? '精准格挡！泡泡被弹开了（' + d.blocked + ' / 3）' : '挡住了！（' + d.blocked + ' / 3）', 3);
        }
      },
      onPop: () => {},
    });
    P.segH.push(d.bub);
    d.nextT = 2.5;
    S.hint('E：在壁炉前撒烟灰，看清泡泡。泡泡贴上来时按住 L 挡住（一瞬间按 L 更好）', 8);
  }

  Object.assign(P, {
    G, T, P4, f, K, R, cine, player, clk, swingNow, techniquePress, eHit, w2u, ring, bubbles,
    closeSeg, EH, bSetup,
  });
})();
