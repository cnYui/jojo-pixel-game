// p4_final_fights.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_final_fights || (window.JOJO_PARTS.p4_final_fights = { links: [] });
  const {
    G, T, P4, f, K, R, cine, player, clk, swingNow, techniquePress, eHit, w2u, ring, bubbles,
    closeSeg, EH, bSetup,
  } = P;

  function bTick(S, ctx, dt) {
    const d = ctx.data, p = player();
    if (!p) return;
    d.bub.tick(dt);
    if (!d.bub.list.length) {
      d.nextT -= dt;
      if (d.nextT <= 0 && d.blocked < 3) {
        d.nextT = 2.2;
        d.bub.spawn(EH.win[0], EH.win[1], 46);
        S.sfx('glass_break', 0.25);
        S.sfxText('……', { wx: EH.win[0], wy: EH.win[1], wz: 60 }, { dur: 0.6 });
      }
    }
    // 壁炉前按 E 撒烟灰
    const near = Math.abs(p.x - EH.fire) <= 26 && Math.abs(p.y - 150) <= 12;
    if (near && !d.fireHint) { d.fireHint = true; S.hint(d.ash > 0 ? '壁炉里有烟灰：按 E 撒出去' : '烟灰撒光了……等一会儿会再落下来一些', 3); }
    if (!near) d.fireHint = false;
    if (near && eHit()) {
      if (d.ash > 0) {
        d.ash--;
        S.state('ash', 3 - d.ash);
        d.bub.revealUntil = clk().world + 4;
        S.sfx('sand', 0.7);
        S.fx('smoke', { x: EH.fire, y: 128, n: 14, rise: 40, life: 1.2, spread: 60, colour: '#8a8490' }, { life: 1.6 });
        S.mark('b19b_ash');
        S.hint('看见了！泡泡沾上了灰（4 秒）', 3);
      } else S.emote(p, '没灰了……', 1);
    }
    if (d.ash < 3) { d.ashRegen += dt; if (d.ashRegen >= 10) { d.ashRegen = 0; d.ash++; S.state('ash', 3 - d.ash); } }
  }
  R.fightB = async function (S) {
    S.hint(null);
    const res = await S.fight({
      id: 'b19_kq_b', arena: EH.arena, lead: 'josuke', swap: false, lockMsg: '只有仗助能挡', music: 'battle', after: null,
      dmgScale: 1.2, losable: true, energy: { start: 0 }, steps: { n: 3, label: '挡下空气弹' }, waves: [],
      kitOverride: { josuke: { parryWin: f(12) } },
      testHint: (ctx) => { const d = ctx.data, b = d.bub && d.bub.list[0], p = player(); return { blocked: d.blocked, ash: d.ash, dist: b && p ? Math.round(Math.hypot(b.x - p.x, b.y - p.y)) : null }; },
      onWave: async () => {},
      onRetry: async (S2, attempt, ctx) => { void ctx; },
      tick: (c, dt) => { if (!c.data.bub) bSetup(S, c); bTick(S, c, dt); },
      endWhen: (c) => (c.data.blocked || 0) >= 3,
    });
    closeSeg();
    S.state('ash', 3);
    S.mark('b19b_done');
    return res;
  };

  // =====================================================================================================================
  // 段 C 碎片与电话（b19_kq_c）：步骤式，没有失败
  // =====================================================================================================================
  async function cThrow(S, ctx) {
    const p = player(), d = ctx.data;
    S.face(p, -1);
    const sh = T().prop(S, 'fin_shard', p.x, p.y, { id: 'shard', frame: 0, z: 16 });
    S.sfx('whoosh', 0.8);
    await S.say('josuke', '……从窗外看着我们是吧。接着！', { expr: 'rage' });
    if (sh) await S.arc(sh, 236, 148, 60, 0.4, { z1: 70, spin: 8 });
    S.state('glass', 1);
    S.sfx('glass_break', 0.9);
    S.sfx('punch_heavy', 0.7);
    S.sfxText('啪！', { wx: 236, wy: 150, wz: 76 }, { dur: 0.8 });
    if (sh) sh.remove = true;
    await S.say(R.cast('kira'), '（窗外）……扔一片玻璃？无聊。', { expr: 'smile' });
    d.st = 2;
    d.lastTechnique = G.input.lastPress('technique');
    S.hint('那片玻璃上沾着你的血。按 I：把碎片修回来！', 8);
  }
  async function cFix(S, ctx) {
    const p = player(), d = ctx.data;
    S.standAct(p, 'reach', { dx: 18, z: 6, dur: 0.8 });
    P4().fixGlow(S, 236, 70, { n: 9 });
    S.sfx('sparkle', 0.9);
    await S.wait(0.4);
    S.sfx('whoosh', 0.8);
    S.sfxText('嗖——', { wx: 250, wy: 150, wz: 70 }, { dur: 0.7 });
    await S.wait(0.35);
    S.sfx('punch_heavy', 0.9); S.shake(3, 0.3);
    S.fx('sparkles', { x: 240, y: 64, n: 10, radius: 14, colour: '#ffb0d8', period: 0.5, size: 3 }, { life: 0.9 });
    R.kiraHp = Math.max(1, (R.kiraHp || 1000) - 150);
    S.mark('b19c_shard_hit');
    await S.say(R.cast('kira'), '（窗外）——！？从、从背后……', { expr: 'shock' });
    await S.say('josuke', '修好的东西会回到原来的地方。……比如，我的血。', { expr: 'normal' });
    ctx.step(1);
    d.st = 3;
    S.hint('对早人按 E', 6);
  }
  async function cLighter(S, ctx) {
    const p = player(), d = ctx.data, hy = S.actor(R.cast('hayato'));
    const hc = R.cast('hayato');
    if (hy) S.face(p, hy);
    await S.say('josuke', '早人，你身上带着打火机吧？借我用一下。');
    await S.say(hc, '……诶？这、这个是……', { expr: 'shock' });
    const lt = hy ? T().prop(S, 'fin_lighter', hy.x + 6, hy.y + 1, { id: 'lighter', frame: 1, z: 18 }) : null;
    S.sfx('lighter', 0.9);
    await S.wait(0.4);
    S.mark('b19c_lighter');
    if (hy) S.fx('smoke', { x: hy.x, y: hy.y - 8, n: 8, rise: 26, life: 1.0, colour: '#9a949c' }, { life: 1.4 });
    await S.say('josuke', '对不住，烧一下你的外套。……里面藏着什么东西。');
    if (lt) lt.remove = true;
    const ph = hy ? T().prop(S, 'fin_photo', hy.x, hy.y + 1, { id: 'photo', frame: 1, z: 20 }) : null;
    S.sfx('whoosh', 0.7);
    await S.say('yoshihiro', '吉影！吉影！他们在——', { name: '照片里的老人' });
    if (ph) await S.arc(ph, EH.phone - 4, 150, 30, 0.8, { z1: 44 });
    await S.say(hc, '是那个照片里的人……他一直藏在我衣服里？', { expr: 'shock' });
    ctx.step(2);
    d.st = 4; d.ringT = 0; d.rings = 0; d.lastAtkPress = G.input.lastPress('attack');
    S.state('ring', 1);
    S.mark('b19c_phone');
  }
  async function cPhone(S, ctx) {
    const d = ctx.data, p = player();
    S.state('ring', 0);
    S.sfx('pop', 0.8);
    await S.walk(p, EH.phone - 14, 150, { speed: 90 });
    S.face(p, 1);
    const i = await S.choice(['他在二楼窗边', '……'], '对着话筒说什么？');
    if (i === 0) await S.say('josuke', '（压着嗓子）爸爸……他在二楼窗边。');
    else { await S.say('josuke', '……你打错了。'); await S.say('yoshihiro', '吉影！他就在电话旁边！', { name: '照片里的老人' }); }
    await S.say('yoshihiro', '……好、好的，吉影，就在——', { name: '照片里的老人' });
    S.sfx('glass_break', 0.6);
    await S.wait(0.4);
    const ph = S.actor('photo');
    S.flash(0.25, 0.9, '#ffffff');
    S.sfx('explosion', 1); S.shake(4, 0.4);
    S.fx('explosion', { x: EH.phone, y: 110, size: 1.0 }, { life: 0.6 });
    if (ph) ph.remove = true;
    S.mark('b19c_photo_boom');
    await S.say(R.cast('kira'), '（窗外）……老爸？！', { expr: 'shock' });
    S.sfx('whoosh', 0.8);
    S.fx('sparkles', { x: 240, y: 64, n: 10, radius: 14, colour: '#ffb0d8', period: 0.5, size: 3 }, { life: 0.9 });
    S.sfx('punch_heavy', 0.9); S.shake(3, 0.3);
    R.kiraHp = Math.max(1, (R.kiraHp || 1000) - 150);
    await S.say('josuke', '第二片。……你的空气弹，炸到自己人了。', { expr: 'rage' });
    ctx.step(3);
    d.done = true;
  }
  function cTick(S, ctx, dt) {
    const d = ctx.data, p = player();
    if (!p || d.busy) return;
    const run = (fn) => { d.busy = true; cine(ctx, async () => { await fn(S, ctx); d.busy = false; }); };
    if (d.st === 0) {
      if (Math.abs(p.x - EH.vase) <= 46 && !d.vaseHint) { d.vaseHint = true; S.hint('J3（第三下）打碎花瓶', 4); }
      const sw = swingNow(p, ['J3', 'fin']);
      if (sw && Math.abs(p.x - EH.vase) <= 34 && Math.abs(p.y - 150) <= 12) {
        d.st = 1;
        S.state('vase', 1);
        S.sfx('glass_break', 1); S.shake(2, 0.2);
        S.fx('burst', { x: EH.vase, y: 136, n: 12, speed: 34, colours: ['#e8f4ff', '#a8d8f0'], gravity: 140, life: 0.7 });
        S.mark('b19c_vase');
        S.hint('E：捡一片碎玻璃', 5);
      }
    } else if (d.st === 1) {
      if (Math.abs(p.x - EH.vase) <= 30 && eHit()) run(cThrow);
    } else if (d.st === 2) {
      if (techniquePress(d, p)) run(cFix);
    } else if (d.st === 3) {
      const hy = S.actor(R.cast('hayato'));
      if (hy && Math.abs(p.x - hy.x) <= 30 && Math.abs(p.y - hy.y) <= 14 && eHit()) run(cLighter);
    } else if (d.st === 4) {
      d.ringT += dt;
      if (Math.floor(d.ringT * 3) !== Math.floor((d.ringT - dt) * 3)) S.sfx('blip', 0.5);
      if (!d.ringHint) { d.ringHint = true; S.hint('电话响了！3 秒内按 J 抢话筒！', 3); }
      if (G.input.lastPress('attack') !== d.lastAtkPress) { d.lastAtkPress = G.input.lastPress('attack'); run(cPhone); return; }
      if (d.ringT > 3) {
        d.rings++; d.ringT = 0; d.ringHint = false;
        S.hint('没抢到……照片在喊！电话又响了，按 J！', 3);
      }
    }
  }
  R.fightC = async function (S) {
    S.hint(null);
    const res = await S.fight({
      id: 'b19_kq_c', arena: EH.arena, lead: 'josuke', swap: false, lockMsg: '只有仗助能动', music: 'battle', after: null,
      dmgScale: 1.2, losable: false, energy: { start: 0 }, steps: { n: 3, label: '碎片 · 打火机 · 电话' }, waves: [],
      testHint: (ctx) => ({ st: ctx.data.st, kiraHp: R.kiraHp }),
      onWave: async () => {},
      tick: (c, dt) => { if (c.data.st == null) { c.data.st = 0; S.hint('J3（第三下）打碎花瓶', 6); } cTick(S, c, dt); },
      endWhen: (c) => !!c.data.done,
    });
    S.state('ring', 0);
    return res;
  };

  // =====================================================================================================================
  // 段 D 近身战（b19_kq_d）：吉良 1800，猫草的泡泡护盾；亿泰中途归来，能 Q 换他削空气弹、把猫草拉开
  // =====================================================================================================================
  const SHIELD_ON = (d) => !(d.shieldOff > 0) && !(d.shieldBreak > 0);
  function dSetup(S, ctx, kira) {
    closeSeg();
    const d = ctx.data;
    d.shieldOff = 0; d.shieldBreak = 0; d.bubT = 2; d.pullCd = 0; d.lastTechnique = G.input.lastPress('technique');
    d.back = !!R.okuBack;
    kira.minHp = 1;
    // 重来时亿泰已经回来了：他不在开战时的队伍快照里，引擎不会替他复位，这里自己来
    if (d.back) {
      const oku = G.party._actor(R.cast('okuyasu')), p = player(), st = G.world.stage;
      oku.kit = K.fin_okuyasu;
      if (G.party.members.indexOf(oku) < 0) G.party.add(R.cast('okuyasu'));
      if (G.world.player !== oku) {
        Object.assign(oku, { team: 'ally', visible: true, remove: false, dead: false, hp: oku.maxHp, state: 'idle', follow: null, hold: false });
        oku.x = G.clamp(p.x - 26, st.x0 + 10, st.x1 - 10); oku.y = p.y;
        if (G.combat.resetActor) { G.combat.resetActor(oku); oku.team = 'ally'; }
      }
      S.leadable(R.cast('okuyasu'), true);
    }
    // 护盾在：J1、J2、连打只有 0.15；猫草被拉开 / 护盾打破的空档里吉良露出破绽，挨打 ×1.6（1800 血实测太长，见开发脚本 §3 段 D）
    kira.dmgMul = (t, att, m) => (SHIELD_ON(d) ? (['J3', 'fin', 'special', 'shot'].indexOf(m.slot) < 0 ? 0.15 : 1) : 1.6);
    d.bub = bubbles(S, ctx, { style: 'sun', speed: 30, dmg: 20 });
    P.segH.push(d.bub);
    // 泡泡护盾：吉良身边一圈淡蓝光圈；护盾掉了的倒计时
    P.segH.push(P4().overlay((g, t) => {
      if (G.world.fight !== ctx) return;
      const k = S.actor('kira');
      if (!k || k.remove) return;
      const u = w2u(k.x, k.y, 18);
      if (SHIELD_ON(d)) ring(g, u.x, u.y, 30 + Math.sin(t * 4) * 1.5, '#bfe8ff', 0.6, 36);
      if (d.shieldOff > 0) P4().text(g, '泡泡护盾消失：' + Math.ceil(d.shieldOff) + ' 秒', 320, 70, '#bfe8ff', 12, 'center');
    }));
    ctx.on('hit', (e) => {
      if (e.t !== S.actor('kira')) return;
      if (SHIELD_ON(d)) {
        if (['J3', 'fin', 'special'].indexOf(e.slot) >= 0) { d.shieldBreak = 4; S.sfx('pop', 0.9); S.sfxText('啪！', e.t, { dur: 0.6 }); S.hint('护盾破了！4 秒内快打！', 3); }
        else if (G.clk.world - (d.slideT || -9) > 1.2) { d.slideT = G.clk.world; S.sfxText('滑开了……', e.t, { dur: 0.6 }); if (!d.slideTold) { d.slideTold = true; S.hint('拳头在泡泡上滑开了：J3（第三下）才打得破', 5); } }
      }
    });
    S.hint('猫草的泡泡护着他：J3 打破护盾再打！', 6);
  }
  async function okuyasuBack(S, ctx, b) {
    const d = ctx.data, p = player(), oc = R.cast('okuyasu');
    d.back = true; R.okuBack = true;
    G.hitStopAll(0.5);
    S.sfx('freeze', 0.6);
    await S.wait(0.5, 'ui');
    S.sfx('void_eat', 1);
    d.bub.pop(b, 'cut');
    S.fx('glint', { x: p.x + p.facing * 12, y: p.y - 24, size: 14 }, { life: 0.4 });
    const oku = G.party._actor(oc);
    oku.kit = K.fin_okuyasu;
    const st = G.world.stage;
    await G.party.add(oc, { x: G.clamp(p.x - p.facing * 26, st.x0 + 10, st.x1 - 10), y: p.y });
    oku.visible = true; oku.team = 'ally'; oku.facing = p.facing; oku.hp = oku.maxHp; oku.dead = false; oku.state = 'idle'; oku.play('idle');
    S.mark('b19d_okuyasu_back');
    await S.say(oc, '……我回来了。', { expr: 'normal' });
    await S.say('josuke', '亿泰！？你……', { expr: 'shock' });
    S.hint(null);
    await R.dream(S);
    await S.say('josuke', '亿泰！你醒了！', { expr: 'smile' });
    await S.say(oc, '睡得真香。……那家伙就是吉良吉影？', { expr: 'rage' });
    S.nameCard(R.card('namecards', 'okuyasu'), { y: 100 });
    S.standCard(R.card('standcards', 'fin_thehand'), { y: 100 });
    S.leadable(oc, true);
    G.party.locked = false;
    S.hint('按 Q 换成亿泰：他的削能削掉空气弹；按 I 把猫草从杀手皇后身边拉开', 8);
  }
  async function pullCat(S, ctx) {
    const d = ctx.data, p = player(), kira = S.actor('kira');
    S.standAct(p, 'punch', { dx: 22, z: 4, dur: 0.6 });
    S.sfx('void_eat', 1);
    S.fx('glint', { x: kira.x, y: kira.y - 26, size: 12 }, { life: 0.4 });
    const cat = T().prop(S, 'fin_straycat', kira.x, kira.y + 1, { id: 'straycat_d', frame: 0, z: 26 });
    if (cat) { await S.arc(cat, p.x + p.facing * 18, p.y, 20, 0.4, { z1: 0 }); }
    S.mark('b19d_pull');
    d.shieldOff = 15;
    await S.say(R.cast('okuyasu'), '这盆草，我削过来了！', { expr: 'rage' });
    await S.say(R.cast('kira'), '……猫草！', { expr: 'shock' });
    if (cat) { await S.wait(0.4); cat.remove = true; }
    S.hint('护盾没了 15 秒！上！', 4);
  }
  function dTick(S, ctx, dt) {
    const d = ctx.data, p = player(), kira = S.actor('kira');
    if (!p || !kira) return;
    d.bub.tick(dt);
    d.shieldOff = Math.max(0, d.shieldOff - dt);
    d.shieldBreak = Math.max(0, d.shieldBreak - dt);
    d.pullCd = Math.max(0, d.pullCd - dt);
    d.bubT -= dt;
    if (d.bubT <= 0 && d.bub.list.length < 2) { d.bubT = 4; d.bub.spawn(kira.x + kira.facing * 16, kira.y, 22); S.sfx('bubbles', 0.35); }
    // 第一颗空气弹贴到仗助面前：亿泰归来
    if (!d.back && !d.busy) {
      for (const b of d.bub.list) {
        if (!b.dead && Math.abs(b.x - p.x) <= 26 && Math.abs(b.y - p.y) <= 10) { d.busy = true; cine(ctx, async () => { await okuyasuBack(S, ctx, b); d.busy = false; }); return; }
      }
    }
    // 亿泰：按 I，把猫草拉开
    const isOku = p.cid === R.cast('okuyasu');
    if (techniquePress(d, p) && isOku && !d.busy) {
      if (d.pullCd > 0) S.emote(p, '再等等……', 0.8);
      else if (Math.abs(kira.x - p.x) <= 140 && Math.abs(kira.y - p.y) <= 20) { d.pullCd = 6; d.busy = true; cine(ctx, async () => { await pullCat(S, ctx); d.busy = false; }); }
      else S.emote(p, '太远了！', 0.8);
    }
    if (kira.hp <= 1) d.done = true;
  }
  R.fightD = async function (S, kira) {
    S.hint(null);
    const res = await S.fight({
      id: 'b19_kq_d', arena: [20, 940], lead: 'josuke', swap: true, lockMsg: '亿泰还没醒', music: 'battle', after: null,
      dmgScale: 1.3, losable: true, energy: { start: 40 },
      allies: [R.cast('okuyasu')],
      waves: [[{ kit: 'e_fin_kira', actor: 'kira', cid: kira.cid, id: 'kira', name: '吉良吉影', x: kira.x, y: kira.y, boss: true, hp: 1800, minHp: 1 }]],
      testHint: (ctx) => { const k = G.S.actor('kira'), d = ctx.data; return { kiraHp: k ? k.hp : null, back: !!d.back, shield: SHIELD_ON(d), off: Math.round(d.shieldOff || 0), lead: player() && player().cid }; },
      onWave: async (S2, wi, spawned, attempt, ctx) => { dSetup(S2, ctx, spawned[0]); },
      tick: (c, dt) => dTick(S, c, dt),
      endWhen: (c) => !!c.data.done,
    });
    closeSeg();
    const k = S.actor('kira');
    if (k) k.dmgMul = null;
    return res;
  };
  R.closeSeg = closeSeg;
})();
