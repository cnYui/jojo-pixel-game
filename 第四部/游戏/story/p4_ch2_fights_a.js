// 第2章　葡萄丘高中 / 锁与表面：第 3 战「锁」（b03_thelock）和它的收尾、第 4 战「表面」段 A（b04a_surface）/ 段 B（b04b_surface）、
//   段 C 的「抗拒」小游戏。剧情节拍在 story/p4_ch2.js；数值和流程照 第四部/docs/第2章_开发脚本.md §3。
//   玉美、表面的招和 brain 只有这一章用，就写在这里（分章开发约定：各章不改 engine/p4_moves.js 里别人的东西）。
//   克制：玉美自伤嫁祸只给剪影 + 旁白；仗助“拿笔刺自己”只给黑屏 + 声音，马上交代那是回音贴的假声音；表面的手是木头。
//   战斗里要“停下来演一下”的地方（内疚的话、跑去开门、碎玻璃、酒瓶）用 cine() 自己暂停战斗：spec.events 每次尝试只触发一次，不够用。
// p4_ch2_fights.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch2_fights || (window.JOJO_PARTS.p4_ch2_fights = { links: [] });

  const G = window.G;
  const T = () => G.TPL;
  const P4 = () => G.P4;
  const f = (n) => n / 60;
  const M = G.MOVES, K = G.KITS;
  const R = (G.P4CH2 = {});
  const DMG = 0.9;                       // 开发脚本 §0：这一章敌人伤害 ×0.9
  const player = () => G.world.player;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // 在战斗里插一段演出：和 fight.js 的 paused() 一样把 W.cine 占住（玩家、敌人、战斗 tick 都停），演完还回去
  async function cine(ctx, fn) {
    const W = G.world, run = G.runId;
    if (W.fight !== ctx) return;
    const old = W.cine;
    W.cine = { by: 'p4-ch2' };
    try { await fn(); } catch (e) { if (!G.cancelled(e)) console.error(e); } finally { if (run === G.runId && W.fight === ctx) W.cine = old || null; }
  }
  R.cine = cine;

  // =====================================================================================================================
  // 锁（小林玉美的替身）：挂在人胸口的道具。lock_s / lock_m / lock_l 三档；帧 0 挂着，1–2 咔嚓扣上，3–6 碎掉。
  //   一个人身上只挂一把：锁变多就换大一档（越大越沉，坠得越低）
  // =====================================================================================================================
  const LOCK_KEYS = ['lock_s', 'lock_m', 'lock_l'];
  const LOCK_Z = { lock_s: 7, lock_m: 5, lock_l: 3 };
  const locks = new Map();               // 人 → 锁道具
  function hangLock(S, a, key, o = {}) {
    if (!a) return null;
    const old = locks.get(a);
    if (old) old.remove = true;
    const z0 = (LOCK_Z[key] || 6) + (o.dz || 0);
    const lk = T().prop(S, key, a.x, a.y + 0.5, { id: 'lock_' + (a.id || a.cid) + '_' + T().count('lock'), frame: 1, z: z0 });
    if (!lk) return null;
    locks.set(a, lk);
    if (o.sound !== false) {
      S.sfx('magnet_clack', 0.9); S.sfx('clang', 0.35, 1.3);
      S.sfxText('咔嚓', { wx: a.x, wy: a.y, wz: z0 + 26 }, { dur: 0.6 });
    }
    G.defer(f(5), () => { if (!lk.remove) T().setFrame(lk, 2); });
    G.defer(f(10), () => { if (!lk.remove) T().setFrame(lk, 0); });
    T().tick(() => {
      if (lk.remove || locks.get(a) !== lk) return true;
      if (a.remove) { lk.remove = true; return true; }
      lk.x = a.x + (o.dx || 0) * (a.facing || 1); lk.y = a.y + 0.5; lk.z = (a.z || 0) + z0; lk.visible = a.visible !== false;
      return false;
    });
    return lk;
  }
  async function breakLock(S, a) {
    const lk = locks.get(a);
    if (!lk) return;
    locks.delete(a);
    for (let i = 3; i <= 6; i++) { if (lk.remove) break; T().setFrame(lk, i); await S.wait(0.07); }
    lk.remove = true;
  }
  function dropLock(a) { const lk = locks.get(a); if (lk) lk.remove = true; locks.delete(a); }
  R.hangLock = hangLock;
  R.breakLock = breakLock;
  R.dropLock = dropLock;
  R.dropLocks = () => { for (const lk of locks.values()) lk.remove = true; locks.clear(); };

  // =====================================================================================================================
  // 第 3 战 锁（b03_thelock）：康一第一次能操作，不能换人。客厅（home_ch2，可走 x 52–312），不打本人：拟声字把玉美“吵”到崩溃
  // =====================================================================================================================
  const HM = { arena: [44, 320], doorX: 60, mid: 200, tam: [236, 158], ko: [124, 160] };
  const KO_SPEED = 68;
  // 内疚的话：玉美说一句，康一两个回答（认错的那句挂锁）。8 组，一次尝试里不重复
  const GUILT = [
    { q: '你妈妈辛辛苦苦把你养大，你就这么报答她？', admit: '……是我对不起妈妈', deny: '我没有骗过妈妈！' },
    { q: '捡了别人的钱包还嘴硬，你良心不会痛吗？', admit: '……也许是我不对', deny: '钱包本来就是我的！' },
    { q: '你把你姐姐也推出门了吧？她现在一定在外面哭。', admit: '……都是我害的', deny: '是你把她们扯进来的！' },
    { q: '压死小猫的人，晚上睡得着吗？', admit: '……我睡不着', deny: '那只是个布偶！' },
    { q: '你这种人，长大了也只会给家里丢脸。', admit: '……也许吧', deny: '我才不会！' },
    { q: '现在跪下来道歉，我还能原谅你哦～', admit: '……对不起', deny: '该道歉的是你！' },
    { q: '邻居们要是知道广濑家的儿子是小偷……', admit: '……别说出去', deny: '我不是小偷！' },
    { q: '你妈妈刚才哭了吧？是谁害的？', admit: '……是我', deny: '是你！' },
  ];
  const TAUNT = ['吵死了！', '别、别喊了！', '耳朵要聋了！', '呜哇——！'];
  const LOCK_HINT = ['胸口挂上了一把锁：走得慢了。挂满三把就会被压垮', '第二把锁……再挂一把就撑不住了！'];

  // 内疚的回答：两个框左右随机，限时 2.5 s（放水 3.5 s）；← / → 或者点画面左右半边。机器人读 R.pick.good
  R.pick = null;
  function drawArrow(g, x, y, dir, col) {
    for (const [c, d] of [['#0c0a14', 1], [col, 0]]) {
      g.fillStyle = c;
      for (let r = 0; r < 7; r++) g.fillRect(Math.round(x + dir * (r - 3)) - d, Math.round(y - (6 - r)) - d, 1 + 2 * d, (6 - r) * 2 + 1 + 2 * d);
    }
  }
  function drawPick(g, st) {
    const t = G.clk.ui - st.t0, left = st.pick >= 0 ? 0 : Math.max(0, 1 - t / st.dur);
    P4().text(g, '康一要怎么回答？', 320, 132, '#ffe9a8', 16, 'center');
    for (let i = 0; i < 2; i++) {
      const kind = st.sides[i], x0 = i === 0 ? 56 : 334, x1 = x0 + 250, y0 = 156, y1 = 202;
      const on = st.pick === i, dim = st.pick >= 0 && !on;
      G.ui.box(g, x0, y0, x1, y1, { fill: on ? 'rgba(70,46,10,0.95)' : dim ? 'rgba(16,14,40,0.55)' : 'rgba(16,14,40,0.92)', border: on ? '#ffd34a' : '#fff' });
      drawArrow(g, x0 + 18, (y0 + y1) / 2, i === 0 ? -1 : 1, on ? '#ffd34a' : '#e8e0f0');
      P4().text(g, '「' + st.set[kind] + '」', x0 + 34, y0 + 15, dim ? '#8a84a0' : '#fff4d6', 16, 'left');
    }
    const bw = 528, bx = 56, by = 212;
    g.fillStyle = '#0c0a14'; g.fillRect(bx - 1, by - 1, bw + 2, 6);
    g.fillStyle = left < 0.35 ? '#e83040' : '#ffd34a'; g.fillRect(bx, by, Math.round(bw * left), 4);
  }
  async function guiltPick(S, c, set) {
    const I = G.input, run = G.runId;
    const sides = Math.random() < 0.5 ? ['admit', 'deny'] : ['deny', 'admit'];
    const st = { sides, set, t0: G.clk.ui, dur: c.assist ? 3.5 : 2.5, pick: -1, pickT: 0 };
    R.pick = { open: true, good: sides[0] === 'deny' ? 'left' : 'right' };
    I.consume('left'); I.consume('right');
    const h = P4().overlay((g) => drawPick(g, st), { z: 4 });
    S.sfx('heartbeat', 0.5);
    try {
      await G.until(() => {
        if (run !== G.runId || G.world.fight !== c) return true;
        if (st.pick < 0) {
          let k = -1;
          if (I.hit('left')) k = 0;
          else if (I.hit('right')) k = 1;
          else if (I.tap && I.tap.y > 120 && I.tap.y < 260) k = I.tap.x < 320 ? 0 : 1;
          if (k >= 0) { st.pick = k; st.pickT = G.clk.ui; S.sfx('menu_confirm', 0.6); }
        }
        return st.pick >= 0 ? G.clk.ui - st.pickT >= 0.35 : G.clk.ui - st.t0 >= st.dur;
      });
    } finally { h.close(); R.pick = null; }
    return st.pick < 0 ? 'timeout' : sides[st.pick];
  }
  function nextGuilt(d) {
    if (!d.order || d.gi >= d.order.length) {
      d.order = GUILT.map((_, i) => i);
      for (let i = d.order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d.order[i], d.order[j]] = [d.order[j], d.order[i]]; }
      d.gi = 0;
    }
    return GUILT[d.order[d.gi++]];
  }
  async function addLock(S, c) {
    const d = c.data, p = player();
    d.locks = (d.locks || 0) + 1;
    if (G.hud.steps) G.hud.steps.done = d.locks;
    hangLock(S, p, LOCK_KEYS[Math.min(2, d.locks - 1)]);
    p.speed = KO_SPEED * (1 - 0.15 * d.locks);
    S.shake(2, 0.2);
    S.pose(p, 'bow');
    await S.wait(0.5);
    S.unpose(p);
    if (d.locks >= 3) { S.sfx('heartbeat', 0.9); await S.wait(0.3); c.fail('康一被罪恶感压垮了……'); return; }
    S.hint(LOCK_HINT[d.locks - 1], 4);
  }
  async function guiltScene(S, c, e) {
    const d = c.data, p = player();
    const set = nextGuilt(d);
    S.face(e, p);
    e.play('wave');
    await S.say('tamami', set.q, { expr: 'smile' });
    const r = await guiltPick(S, c, set);
    d.picks = (d.picks || 0) + 1;
    if (r === 'deny') {
      d.denies = (d.denies || 0) + 1;
      await S.say('koichi', set.deny, { expr: 'rage' });
      S.emote(e, '啧……', 0.8);
    } else {
      await S.say('koichi', r === 'admit' ? set.admit : '……', { expr: 'shock' });
      await addLock(S, c);
    }
    if (!e.remove) e.play('idle');
  }
  // 玉美碰到门口：门开了，门外的妈妈哭了 → 康一挂一把锁；回音一句「啪！」把他弹回客厅中间，门关上
  async function doorScene(S, c, e) {
    const d = c.data, p = player();
    d.doors = (d.doors || 0) + 1;
    e.mem.run = false; e.mem.hold = true;
    S.state('door', 1);
    S.sfx('door', 0.8); S.sfx('creak', 0.5);
    S.face(e, -1);
    e.play('wave');
    await S.say('tamami', '伯母——！您儿子偷了人家五十万日元哦～', { expr: 'smile' });
    S.sfxText('呜呜……', { wx: 22, wy: 140, wz: 24 }, { dur: 1.4 });
    await S.narrate('门外传来妈妈的哭声。', { pos: 'top' });
    await addLock(S, c);
    if ((d.locks || 0) >= 3) return;
    S.face(p, e);
    S.standAct(p, 'shoot', { dx: 14, z: 12, dur: 0.5 });
    S.sfx('whoosh', 0.6, 1.4); S.sfx('punch', 0.7);
    S.sfxText('啪！', e, { dur: 0.7 });
    await S.arc(e, HM.mid, clamp(p.y, 150, 168), 12, 0.45, { anim: 'hurt' });
    S.state('door', 0); S.sfx('door', 0.6);
    e.mem.hold = false; e.mem.wp = null; e.mem.pause = 0.6; e.state = 'idle'; e.play('idle');
  }
  function tamamiHit(S, c, ev) {
    const d = c.data, e = S.actor('tamami'), p = player();
    if (!e || !p || ev.t !== e) return;
    const m = e.mem;
    // 捂着耳朵的时候听不太见：贴中只 +1，也不会再延长捂耳朵（光连按 J 压不垮他，要等他松手、绕到背后）
    const covered = m.ears > 0;
    let add;
    if (ev.slot === 'special') add = 12;
    else {
      // 背对康一、贴得很近：直接贴在耳边
      const ear = !covered && Math.sign(p.x - e.x) !== (e.facing || 1) && Math.abs(p.x - e.x) <= 16;
      const img = ev.move && ev.move.image;
      add = covered ? 1 : ear ? 10 : img && img === d.lastImg ? 2 : 4;
      d.lastImg = img;
      if (ear) { d.ears = (d.ears || 0) + 1; S.sfxText('！？', e, { dur: 0.6 }); }
      if (covered) {
        d.muffled = (d.muffled || 0) + 1;
        if (d.muffled === 4 && !d.muffleTold) { d.muffleTold = true; S.hint('玉美捂着耳朵的时候听不见：等他把手放下再贴', 5); }
      }
    }
    if (c.gauge) c.gauge.add(add);
    d.hits = (d.hits || 0) + 1;
    if (!covered || ev.slot === 'special') m.ears = 0.8;
    m.wp = null; m.pause = 0;
    G.world.move(e, (Math.sign(e.x - p.x) || 1) * 10, 0);       // 拟声字的击退：跑门的时候能把他拦住
    if (m.run) {
      d.runHits = (d.runHits || 0) + 1;
      if (d.runHits >= 3) { m.run = false; d.runHits = 0; d.blocked = (d.blocked || 0) + 1; S.emote(e, '呜……吵死了！', 1.0); }
    } else if (c.t - (d.tauntT == null ? -9 : d.tauntT) > 1.4) { d.tauntT = c.t; S.emote(e, TAUNT[(d.hits || 0) % TAUNT.length], 0.8); }
  }
  function tamamiSetup(S, c) {
    const d = c.data, p = player(), e = S.actor('tamami');
    dropLock(p);
    d.locks = 0; d.doorT = 0; d.guiltT = 0; d.runHits = 0;
    if (p) { p.speed = KO_SPEED; p.facing = 1; }
    S.state('door', 0);
    if (e) { Object.assign(e.mem, { wp: null, pause: 0.8, run: false, ears: 0, hold: false, wave: false }); e.facing = -1; e.play('idle'); }
    c.on('hit', (ev) => tamamiHit(S, c, ev));
    S.hint('J：回音贴字　K：闪避　L：格挡　把玉美吵到崩溃！绕到他背后贴最有效', 7);
  }
  function tamamiTick(S, c, dt) {
    const d = c.data, e = S.actor('tamami'), p = player();
    if (!e || !p) return;
    if (G.hud.steps && G.hud.steps.done !== (d.locks || 0)) G.hud.steps.done = d.locks || 0;
    if (d.doorReached) { d.doorReached = false; cine(c, () => doorScene(S, c, e)); return; }
    const run = !!e.mem.run;
    if (!run) {
      d.doorT += dt;
      const every = (c.gauge && c.gauge.value >= 50 ? 6 : 10) + (c.assist ? 3 : 0);
      if (d.doorT >= every && !(e.mem.ears > 0)) {
        d.doorT = 0; d.runHits = 0; d.runs = (d.runs || 0) + 1;
        e.mem.run = true; e.mem.wp = null; e.mem.pause = 0;
        S.emote(e, '伯母！你儿子他——', 1.6);
        if (!d.runTold) { d.runTold = true; S.hint('玉美要去门口找妈妈！贴字把他拦住（打中 3 下）', 4); }
      }
      d.guiltT += dt;
      if (d.guiltT >= (c.assist ? 12 : 8)) { d.guiltT = 0; cine(c, () => guiltScene(S, c, e)); return; }
    }
    if (!d.stuckTold && c.t > 60 && c.gauge && c.gauge.value < 20) {
      d.stuckTold = true;
      cine(c, async () => {
        await S.say('koichi', '（……他最怕的是吵。绕到他背后贴！）', { expr: 'normal' });
        S.hint('玉美背过身的时候，贴到他背后按 J：一下顶好几下', 6);
      });
    }
  }
  R.fightTamami = async function (S) {
    S.hint(null);
    const res = await S.fight({
      id: 'b03_thelock', arena: HM.arena, lead: 'koichi', swap: false, lockMsg: '这一战只能由康一应战',
      music: 'battle', after: null, dmgScale: DMG, playerMinHp: 1, losable: false, energy: { start: 0 },
      gauge: { max: 100, value: 0, label: '压力', color: '#9aa8ff' },
      steps: { n: 3, label: '锁（挂满三把就被压垮）' },
      waves: [[{ kit: 'e_tamami', actor: 'tamami', cid: 'tamami', id: 'tamami', name: '小林玉美', x: HM.tam[0], y: HM.tam[1], boss: true, hp: 999, minHp: 1 }]],
      testHint: (c) => ({ pressure: c.gauge ? Math.round(c.gauge.value) : 0, locks: c.data.locks || 0, hits: c.data.hits || 0, ears: c.data.ears || 0,
        runs: c.data.runs || 0, doors: c.data.doors || 0, blocked: c.data.blocked || 0, picks: c.data.picks || 0, denies: c.data.denies || 0,
        muffled: c.data.muffled || 0 }),
      onWave: async (S2, wi, spawned, attempt, c) => { tamamiSetup(S2, c); },
      tick: (c, dt) => tamamiTick(S, c, dt),
      endWhen: (c) => !!c.gauge && c.gauge.value >= 100,
    });
    S.hint(null);
    return res;
  };

  // 第 3 战收尾：画面暗下来，只剩玉美背过身的剪影（旁白交代，不出现过程）→ 妈妈和姐姐推门冲进来，妈妈的锁变得很大
  //   → 「U！」→ 金色圆圈，回音飞到妈妈耳边贴一句「相信我！」→ 三把锁一起碎掉
  R.tamamiFinale = async function (S) {
    const p = S.actor('koichi'), e = S.actor('tamami');
    S.hint(null);
    if (e) {
      e.team = 'npc'; e.brain = null; e.kit = G.KITS.tamami || null; e.moves = []; e.armor = false; e.dmgMul = null;
      e.atk = null; e.tele = null; e.state = 'idle'; e.mem.run = false; e.mem.hold = true; e.play('idle');
    }
    if (!locks.get(p)) hangLock(S, p, 'lock_s', { sound: false });       // 一把都没挂就赢了：收尾要三把锁一起碎，先给康一补上一把
    await S.say('tamami', '……好、好啊。这么吵，那我也不客气了。', { expr: 'rage' });
    S.walk(e, 270, 150, { speed: 50 }).catch(G.cancelIgnore);
    await S.wait(0.6);
    // 暗下来：玉美背过身，只剩剪影
    S.filter('tint', 0.6, { color: '#120a22' });
    S.sfx('heartbeat', 0.8);
    await S.until(() => !e.script);
    S.face(e, 1);
    e.tint = { color: '#04020a', k: 1 };
    S.mark('b03_silhouette');
    await S.narrate('他背过身去。……他想弄伤自己，让我妈以为是我干的。', { pos: 'top' });
    // 妈妈和姐姐推门冲进来
    S.state('door', 1); S.sfx('door', 0.9);
    const mom = S.spawn('hirose_mom', 30, 152, { id: 'hirose_mom', facing: 1 });
    const aya = S.spawn('ayana', 22, 162, { id: 'ayana', facing: 1 });
    hangLock(S, mom, 'lock_m', { sound: false, dz: 2 });
    hangLock(S, aya, 'lock_m', { sound: false });
    S.walk(aya, 72, 164, { speed: 70 }).catch(G.cancelIgnore);
    await S.walk(mom, 92, 154, { speed: 70 });
    S.filter('tint', null);
    await S.say('hirose_mom', '康一！你在对客人做什么？！', { expr: 'shock' });
    S.sfx('heartbeat', 0.9);
    hangLock(S, mom, 'lock_l', { dz: 2 });
    S.shake(2, 0.3);
    await S.say('koichi', '（妈妈的锁……变得这么大……！）', { expr: 'shock' });
    // U：金色圆圈，回音飞到妈妈耳边
    S.hint('按 U！', 4);
    for (let tries = 0; ; tries++) {
      const r = await S.press({ key: 'special', window: 3, at: 1.2, label: 'U！' });
      if (r !== 'miss' || tries >= 3) break;
      await S.say('koichi', '（……要让妈妈听见我的声音！）', { expr: 'rage' });
    }
    S.hint(null);
    S.face(p, mom);
    await S.summon(p, { dur: 0.14, rise: 6 });
    S.standAct(p, 'shoot', { dx: 14, z: 12, dur: 0.9 });
    S.sfx('super_start', 0.7);
    S.fx('shockwave', { x: p.x, y: p.y - 16, r_max: 120, dur: 0.6, colour: '#ffd84a' });
    S.flash(0.2, 0.5, '#ffe9a8');
    await S.wait(0.4);
    S.sfx('sparkle', 0.9);
    S.sfxText('相信我！', mom, { dur: 2.4 });
    await S.wait(0.5);
    S.mark('b03_trust');
    await S.say('hirose_mom', '……康一的声音……在耳朵里……', { expr: 'normal' });
    await S.say('hirose_mom', '……是啊。我的儿子，才不会做那种事。', { expr: 'smile' });
    S.sfx('glass_break', 0.8, 1.3); S.sfx('clang', 0.6);
    await Promise.all([breakLock(S, p), breakLock(S, mom), breakLock(S, aya)]);
    S.flash(0.15, 0.4);
    S.recall(p);
    if (e) e.tint = null;
    await S.wait(0.3);
  };

  // =====================================================================================================================
  // 第 4 战 表面（b04_surface）：段 A 学校走廊（仗助一个人）→ 段 B 商店街（仗助 ⇄ 康一）→ 段 C 抗拒（剧情里）。三段各是重来点
  // =====================================================================================================================

  // 表面“准备好了”：没在出招、没在挨打、没在出完招的破绽里 → 正面的拳会被它侧身躲开，视线条会涨
  const sfReady = (e) => !!e && e.state === 'idle' && !e.atk && !e.tele && !(e.mem.open > 0) && !e.mem.ctrl && !e.mem.hold && !(e.stunT > 0);

  // ------------------------------------------------------------------------------------------------ 段 A：学校走廊
  const SA = { arena: [64, 470], ko: [112, 162], jo: [300, 158], sf: [384, 158] };
  P.ovA = null;
  // 叠加层：表面头上的视线条、康一头上的血条、笔的红圈
  function drawA(g) {
    const c = G.world.fight;
    if (!c || c.id !== 'b04a_surface' || !G.cam || !G.cam.w2u) return;
    const d = c.data, S = G.S, sf = S.actor('surface'), ko = S.actor('koichi');
    if (sf && !d.penMode && ((d.gaze || 0) > 0.01 || d.ctrl)) {
      const u = G.cam.w2u(sf.x, sf.headY() - 8, 0), x = Math.round(u.x - 16), y = Math.round(u.y - 6);
      g.fillStyle = '#0c0a14'; g.fillRect(x - 1, y - 1, 34, 6);
      g.fillStyle = '#3a1020'; g.fillRect(x, y, 32, 4);
      g.fillStyle = d.ctrl ? (Math.floor(G.clk.ui * 8) % 2 ? '#ff5050' : '#ffd34a') : '#e83040';
      g.fillRect(x, y, Math.round(32 * (d.ctrl ? 1 : d.gaze || 0)), 4);
      P4().text(g, d.ctrl ? '操纵中' : '视线', x + 16, y - 15, '#ffd0d0', 12, 'center');
    }
    if (ko && !d.penMode && ko.vip) {
      const u = G.cam.w2u(ko.x, ko.y - 22, 0), x = Math.round(u.x - 14), y = Math.round(u.y - 4);
      const k = clamp(ko.hp / 90, 0, 1);
      g.fillStyle = '#0c0a14'; g.fillRect(x - 1, y - 1, 30, 5);
      g.fillStyle = '#1a3020'; g.fillRect(x, y, 28, 3);
      g.fillStyle = k < 0.35 ? '#e83040' : '#7ce07c'; g.fillRect(x, y, Math.round(28 * k), 3);
      P4().text(g, '康一', x + 14, y - 14, '#d0ffd0', 12, 'center');
    }
    const pen = S.actor('ch2_pen');
    if (pen && d.penMode && d.ring && !d.penHit) {
      const u = G.cam.w2u(pen.x, pen.y - pen.z - 1, 0), r = 9 + Math.round(Math.abs(Math.sin(G.clk.ui * 6)) * 3);
      g.fillStyle = '#ff3040';
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        g.fillRect(Math.round(u.x + Math.cos(a) * r) - 1, Math.round(u.y + Math.sin(a) * r) - 1, 2, 2);
      }
    }
  }

  Object.assign(P, {
    G, T, P4, f, R, DMG, player, clamp, cine, HM, sfReady, SA, drawA,
  });
})();
