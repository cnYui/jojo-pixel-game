// p4_ch2_fights.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch2_fights || (window.JOJO_PARTS.p4_ch2_fights = { links: [] });
  const {
    G, T, P4, f, R, DMG, player, clamp, cine, HM, sfReady, SA, drawA,
  } = P;

  function stickPen(S, jo, pen) {
    T().tick(() => {
      if (!pen || pen.remove || !jo || jo.remove) return true;
      if (pen.mem.free) return false;
      pen.x = jo.x + jo.facing * 7; pen.y = jo.y + 0.5; pen.z = 21; pen.facing = -jo.facing;
      return false;
    });
  }
  function endControl(S, c) {
    const d = c.data, jo = S.actor('josuke'), sf = S.actor('surface');
    if (!d.ctrl) return;
    d.ctrl = null; d.gaze = 0; d.gazeCd = 2.2;
    if (jo) { jo.hold = false; jo.state = 'idle'; jo.play('idle'); }
    if (sf) { sf.mem.ctrl = false; sf.state = 'idle'; sf.play('idle'); }
  }
  function startControl(S, c, sf, jo) {
    const d = c.data, ko = S.actor('koichi');
    d.ctrl = { t: 0, dir: ko ? (Math.sign(ko.x - jo.x) || -1) : -1, punched: false };
    d.ctrlN = (d.ctrlN || 0) + 1;
    G.combat.stopRush(jo);
    jo.atk = null; jo.state = 'idle'; jo.hold = true;
    sf.atk = null; sf.tele = null; sf.mem.ctrl = true; sf.mem.counter = 0;
    S.sfx('sting_shock', 0.6);
    S.emote(sf, '照我的样子动吧～', 1.2);
    if (!d.ctrlTold) { d.ctrlTold = true; S.hint('被表面盯住、操纵了！背对它，或者上下换一行，视线就会断', 6); }
  }
  function controlTick(S, c, dt) {
    const d = c.data, q = d.ctrl;
    if (!q) return;
    const jo = S.actor('josuke'), sf = S.actor('surface'), ko = S.actor('koichi');
    if (!jo || !sf) { endControl(S, c); return; }
    q.t += dt;
    if (q.t < 1.3) {
      // 表面怎么走，仗助就怎么走：一起朝倒在地上的康一走过去
      G.world.move(jo, q.dir * 34 * dt, 0); jo.facing = q.dir; jo.play('walk');
      G.world.move(sf, q.dir * 34 * dt, 0); sf.facing = q.dir; sf.play('walk');
    } else if (!q.punched) {
      q.punched = true;
      sf.play('point'); jo.play('point');
      S.standAct(jo, 'punch', { dx: 20, z: 4, dur: 0.45 });
      if (ko && Math.abs(ko.x - jo.x) <= 42 && Math.abs(ko.y - jo.y) <= 14 && ko.hp > 0) {
        ko.hp = Math.max(0, ko.hp - 10); ko.flash = 1;
        d.koHits = (d.koHits || 0) + 1;
        S.sfx('punch', 0.8); S.sfxText('咚', ko, { dur: 0.6 });
      } else S.sfx('whoosh', 0.6);
    } else if (q.t >= 2.0) endControl(S, c);
  }
  function gazeTick(S, c, dt) {
    const d = c.data, jo = player(), sf = S.actor('surface');
    if (!sf || !jo || jo.cid !== 'josuke' || d.penMode || d.ctrl) return;
    d.gazeCd = Math.max(0, (d.gazeCd || 0) - dt);
    const sees = sf.facing === (Math.sign(jo.x - sf.x) || 1) && jo.facing === (Math.sign(sf.x - jo.x) || 1) && Math.abs(jo.y - sf.y) <= 8;
    if (sees && sfReady(sf) && d.gazeCd <= 0) d.gaze = Math.min(1, (d.gaze || 0) + dt * (c.assist ? 0.7 : 1));
    else d.gaze = Math.max(0, (d.gaze || 0) - dt * 1.5);
    if (d.gaze >= 1) startControl(S, c, sf, jo);
  }
  // 过半（HP ≤ 50%）：仗助被操纵着一肘打倒康一 → 背过身偷偷治好他 → 表面抛来一支笔，仗助握着笔对准自己的眼睛 → 换成康一
  async function penScene(S, sf, c) {
    const d = c.data, jo = S.actor('josuke'), ko = S.actor('koichi');
    R.hpA = Math.max(1, Math.round(sf.hp));
    d.penMode = true; d.untouchable = true; d.gaze = 0;
    endControl(S, c);
    S.hint(null);
    G.combat.stopRush(jo);
    jo.atk = null; jo.state = 'idle'; jo.hold = true; jo.play('idle');
    if (jo.stand) jo.stand.recall({ instant: true });
    sf.atk = null; sf.tele = null; sf.mem.hold = true; sf.state = 'idle'; sf.play('idle');
    await S.say('hazamada', '……玩够了。表面，让他去收拾那个小不点。', { expr: 'smile' });
    // 表面往康一那边走，仗助照着走过去
    S.walk(sf, clamp(ko.x + 96, SA.arena[0] + 12, SA.arena[1] - 12), sf.y, { speed: 56 }).catch(G.cancelIgnore);
    await S.walk(jo, ko.x + 24, ko.y - 3, { speed: 56 });
    jo.hold = true; S.face(jo, -1); S.face(sf, -1);
    sf.play('point'); jo.play('point');
    S.sfx('punch', 0.8); S.shake(2, 0.2);
    ko.flash = 1; S.sfxText('咚', ko, { dur: 0.6 });
    await S.wait(0.5);
    await S.say('hazamada', '哈哈！对朋友下手的感觉怎么样？', { expr: 'smile' });
    // 背对着表面和间田，偷偷用疯狂钻石治好康一
    await S.summon(jo, { dur: 0.1, rise: 4 });
    S.standAct(jo, 'reach', { dx: 14, z: 2, dur: 0.7 });
    P4().fixGlow(S, ko.x, ko.y - 6, { n: 5, vol: 0.4 });
    await S.wait(0.6);
    S.recall(jo);
    await S.say('koichi', '（小声）……我没事。', { expr: 'normal' });
    // 表面抛来一支笔：表面举起手，仗助也举起手
    S.face(sf, jo); S.face(jo, sf);
    const pen = T().prop(S, 'pen', sf.x, sf.y + 0.5, { id: 'ch2_pen', z: 20 });
    if (pen) {
      pen.mem.free = true;
      S.sfx('whoosh', 0.6);
      await S.arc(pen, jo.x + jo.facing * 7, jo.y + 0.5, 18, 0.45, { z1: 21, spin: 6 });
      pen.rot = 0; pen.mem.free = false;
      T().setFrame(pen, 0);
      stickPen(S, jo, pen);
    }
    sf.play('point'); jo.play('point');
    await S.say('surface', '这支笔……就戳进你自己的眼睛里吧～', { expr: 'smile' });
    S.sfx('heartbeat', 0.8);
    await S.say('josuke', '（手……停不下来……！）', { expr: 'shock' });
    // 换成康一
    S.unpose(ko);
    ko.untargetable = true;
    G.party.setLeader('koichi', { force: true });
    jo.team = 'npc'; jo.hold = true; jo.state = 'idle'; jo.play('point');
    S.face(ko, jo);
    await S.say('koichi', '（仗助君……！回音，拜托了！）', { expr: 'rage' });
    S.hint('J：给笔贴字！对准仗助手里的笔', 6);
    d.penT = 0; d.penTries = 1; d.ring = false;
  }
  // 康一的拟声字飞到笔那里（±9 px）→ 黑屏、「噗嗤」、仗助的惨叫 → 画面亮起来：笔停在眼前一寸，笔上贴着「噗嗤」两个字
  async function penHit(S, c) {
    const d = c.data, jo = S.actor('josuke'), pen = S.actor('ch2_pen');
    S.hint(null);
    await S.fadeOut(0.12);
    S.sfx('stab', 0.9);
    await S.narrate('噗嗤——', { onBlack: true, auto: 0.6 });
    S.sfx('grunt_jotaro', 0.9);
    await S.narrate('仗助：「呜啊啊啊——！」', { onBlack: true, auto: 0.7 });
    await S.wait(0.3);
    if (jo) { jo.play('shock'); }
    await S.fadeIn(0.3);
    if (pen) S.sfxText('噗嗤', { wx: pen.x, wy: pen.y, wz: pen.z + 2 }, { dur: 3.0 });
    S.sfx('sting_comedy', 0.6);
    S.mark('b04a_pen');
    await S.narrate('是回音的声音。他什么都没刺中。', { pos: 'top' });
    await S.say('hazamada', '刺、刺进去了！哈哈哈哈！', { expr: 'smile' });
    d.penDone = true;
  }
  function penTick(S, c, dt) {
    const d = c.data;
    if (!d.penMode || d.penHit || d.penDone) return;
    const pen = S.actor('ch2_pen');
    if (!pen) return;
    for (const s of G.world.shots) {
      if (s.dead || !s.owner || s.owner.cid !== 'koichi') continue;
      if (Math.abs(s.x - pen.x) <= 9 && Math.abs(s.y - pen.y) <= 10) { s.dead = true; d.penHit = true; cine(c, () => penHit(S, c)); return; }
    }
    d.penT += dt;
    if (d.penT >= 5) {
      // 5 s 没打中：再给一次（不会输），第二次起笔上出红圈
      d.penT = 0; d.penTries++; d.ring = true;
      S.sfx('heartbeat', 0.6);
      S.hint('笔还在往眼睛靠近……对准红圈里的笔按 J！', 5);
    }
  }
  function setupA(S, c) {
    const d = c.data, jo = player(), ko = S.actor('koichi'), sf = S.actor('surface');
    Object.assign(d, { gaze: 0, gazeCd: 1.5, ctrl: null, koHits: 0, evades: 0, untouchable: false, penMode: false, penHit: false, penDone: false, ring: false });
    const pen = S.actor('ch2_pen');
    if (pen) pen.remove = true;
    if (ko) { ko.untargetable = true; S.pose(ko, 'down'); ko.x = SA.ko[0]; ko.y = SA.ko[1]; ko.facing = 1; }
    if (jo) { jo.x = SA.jo[0]; jo.y = SA.jo[1]; jo.facing = 1; }
    if (sf) { sf.atlas = G.atlas('surface'); sf.facing = -1; Object.assign(sf.mem, { gap: 1.2, open: 0, ctrl: false, hold: false, counter: 0, lastAtk: null }); }
    c.on('evade', (ev) => {
      if (!sf || ev.who !== sf || d.untouchable) return;
      d.evades++;
      if (d.evades === 3 && !d.evadeTold) { d.evadeTold = true; S.hint('正面的拳全被它躲开了：等它出完一套招、露出破绽（愣住）再打，或者绕到侧面、背后！', 7); }
    });
    S.hint('表面面对你时会躲开正面的拳，视线条满了还会操纵你：上下换一行断开视线，等它出完招露出破绽再打！', 8);
  }
  function tickA(S, c, dt) {
    const d = c.data;
    if (d.penMode) { penTick(S, c, dt); return; }
    controlTick(S, c, dt);
    gazeTick(S, c, dt);
  }
  R.fightSurfaceA = async function (S) {
    S.hint(null);
    if (P.ovA) P.ovA.close();
    P.ovA = P4().overlay(drawA, { z: 2 });
    let res;
    try {
      res = await S.fight({
        id: 'b04a_surface', arena: SA.arena, lead: 'josuke', swap: false, lockMsg: '康一倒在地上……这一段只能由仗助应战',
        music: 'battle', after: null, dmgScale: DMG, energy: { start: 0 }, vip: 'koichi', vipHp: 90,
        waves: [[{ kit: 'e_surface', actor: 'surface', cid: 'surface', id: 'surface', name: '表面', x: SA.sf[0], y: SA.sf[1], boss: true, hp: 600, minHp: 240,
          phases: [{ at: 0.5, run: (S2, e, c) => penScene(S2, e, c) }] }]],
        testHint: (c) => {
          const sf = G.S.actor('surface'), ko = G.S.actor('koichi'), d = c.data;
          return { sfHp: sf ? Math.round(sf.hp) : null, koHp: ko ? ko.hp : null, gaze: Math.round((d.gaze || 0) * 100) / 100, ctrlN: d.ctrlN || 0,
            koHits: d.koHits || 0, evades: d.evades || 0, penMode: !!d.penMode, penTries: d.penTries || 0, penDone: !!d.penDone };
        },
        onWave: async (S2, wi, spawned, attempt, c) => { setupA(S2, c); },
        tick: (c, dt) => tickA(S, c, dt),
        endWhen: (c) => !!c.data.penDone,
      });
    } finally { if (P.ovA) { P.ovA.close(); P.ovA = null; } }
    const ko = S.actor('koichi');
    if (ko) { ko.vip = false; ko.untargetable = false; }
    S.hint(null);
    return res;
  };

  // ------------------------------------------------------------------------------------------------ 段 B：商店街（老酒铺门口）
  const SB = { arena: [240, 640], crates: [364, 150], sf: [470, 156] };
  function clearB(S) {
    for (const a of G.world.stage.actors) if (a.id && (a.id.indexOf('ch2_shard_') === 0 || a.id === 'ch2_bottle')) a.remove = true;
  }
  // J3 打碎啤酒箱：碎玻璃飞向表面，它伸手全接住
  async function shardsFly(S, c) {
    const d = c.data, jo = S.actor('josuke'), sf = S.actor('surface');
    S.hint(null);
    S.sfx('glass_break', 0.9); S.sfx('crash', 0.6); S.shake(2, 0.25);
    S.fx('burst', { x: SB.crates[0], y: 136, n: 14, speed: 40, colours: ['#d8f0e8', '#8ac8a0', '#f4f8f0'], gravity: 140, life: 0.8 });
    sf.atk = null; sf.tele = null; sf.state = 'idle'; sf.mem.hold = true;
    S.face(sf, -1);
    const hx = () => sf.x + sf.facing * 6;
    const shards = [];
    for (let i = 0; i < 5; i++) {
      const sh = T().prop(S, 'glass_shard', SB.crates[0] + (i - 2) * 3, SB.crates[1] + 0.5, { id: 'ch2_shard_' + i, frame: i % 2, z: 12 + i * 2 });
      if (sh) shards.push(sh);
    }
    S.sfx('whoosh', 0.7);
    await Promise.all(shards.map((sh, i) => S.arc(sh, hx() + (i - 2) * 2, sf.y + 0.5, 10 + i * 3, 0.32 + i * 0.05, { z1: 15 + (i % 3) * 2 })));
    sf.play('point');
    S.sfx('clang', 0.4, 1.6);
    // 碎玻璃跟着表面的手走
    shards.forEach((sh, i) => {
      T().setFrame(sh, i % 2);
      T().tick(() => {
        if (sh.remove || sf.remove || sh.mem.free) return true;
        sh.x = sf.x + sf.facing * 6 + (i - 2) * 2; sh.y = sf.y + 0.5; sh.z = (sf.z || 0) + 15 + (i % 3) * 2;
        return false;
      });
    });
    await S.say('surface', '想用碎玻璃扎我？太慢了，Great～', { expr: 'smile' });
    await S.say('josuke', '……全接住了啊。那正好。', { expr: 'smile' });
    d.shards = true;
    sf.mem.hold = false;
    S.hint('按 I：修复！', 10);
  }
  // 按 I：碎片在表面手里拼回酒瓶，把木头右手夹断
  async function trapHand(S, c) {
    const d = c.data, jo = S.actor('josuke'), sf = S.actor('surface');
    S.hint(null);
    sf.atk = null; sf.tele = null; sf.state = 'idle'; sf.mem.hold = true; sf.play('point');
    S.face(jo, sf);
    await S.summon(jo, { dur: 0.1, rise: 4 });
    S.standAct(jo, 'reach', { dx: 18, z: 4, dur: 0.8 });
    S.sfx('sparkle', 0.9);
    const hx = sf.x + sf.facing * 7, hy = sf.y + 0.5;
    const shards = [0, 1, 2, 3, 4].map((i) => S.actor('ch2_shard_' + i)).filter(Boolean);
    shards.forEach((sh) => { sh.mem.free = true; });
    await Promise.all(shards.map((sh) => { const x0 = sh.x, z0 = sh.z; return S.animate(0.3, (k) => { sh.x = G.lerp(x0, hx, k); sh.z = G.lerp(z0, 16, k); }); }));
    shards.forEach((sh) => { sh.remove = true; });
    P4().fixGlow(S, hx, hy - 18, { n: 8, r: 10 });
    const bottle = T().prop(S, 'bottle', hx, hy, { id: 'ch2_bottle', z: 12 });
    S.sfx('glass_break', 0.5, 1.4); S.sfx('axe_chop', 0.9);
    S.fx('burst', { x: hx, y: sf.y - 16, n: 10, speed: 34, colours: ['#c89a5a', '#8a5a2a', '#e8c890'], gravity: 160, life: 0.7 });
    sf.atlas = G.atlas('surface_cut'); sf.play('hurt'); sf.flash = 1;
    sf.hp = Math.max(1, sf.hp - 40);
    sf.dmgOut = 0.6; sf.speed = 48;
    S.shake(3, 0.3);
    S.sfxText('咔！', sf, { dur: 0.8 });
    if (bottle) await S.arc(bottle, hx + sf.facing * 12, hy + 4, 8, 0.4, { z1: 0, spin: 3 });
    S.recall(jo);
    S.mark('b04b_bottle');
    await S.say('surface', '我、我的手……！', { expr: 'shock' });
    await S.say('josuke', '本来就是块木头吧。修好的酒瓶，可不会把它还给你。', { expr: 'smile' });
    d.untouchable = false; d.noDodge = true; d.cut = true;
    sf.mem.hold = false; sf.mem.open = 0; sf.state = 'idle'; sf.play('idle');
    S.hint('表面没了右手，躲不开了：打它！（Q 换康一也行）', 5);
  }
  // HP ≤ 25%：间田喊「走了！」，带着表面往道口那边跑
  async function fleeScene(S, sf, c) {
    const d = c.data, hz = S.actor('hazamada');
    S.hint(null);
    sf.mem.hold = true; sf.atk = null; sf.tele = null; sf.state = 'idle';
    await S.say('hazamada', '走了！表面！', { expr: 'shock' });
    if (hz) S.walk(hz, 1010, 152, { speed: 110, anim: 'run' }).then(() => { hz.visible = false; }, G.cancelIgnore);
    S.face(sf, 1);
    await S.walk(sf, Math.min(sf.x + 150, 1000), 156, { speed: 110, anim: 'run' });
    sf.visible = false;
    d.fled = true;
  }
  function setupB(S, c) {
    const d = c.data, sf = S.actor('surface');
    Object.assign(d, { untouchable: true, shards: false, trap: false, noDodge: false, cut: false, fled: false, brkAtk: null });
    clearB(S);
    if (sf) {
      sf.atlas = G.atlas('surface'); sf.dmgOut = 1; sf.speed = 60; sf.visible = true;
      sf.hp = clamp(R.hpA || 300, 160, sf.maxHp);
      sf.facing = -1;
      Object.assign(sf.mem, { gap: 1.0, open: 0, ctrl: false, hold: false, counter: 0, lastAtk: null });
    }
    d.lastAtk = G.input.lastPress('technique');
    S.hint('表面躲得太快，现在一下都打不中。用 J3 打碎老酒铺门口的啤酒箱！', 8);
  }
  function tickB(S, c, dt) {
    const d = c.data, p = player();
    if (!p) return;
    if (!d.shards) {
      const a = p.atk, slot = a && a.slot;
      if (p.cid === 'josuke' && a && (slot === 'J3' || slot === 'fin') && a !== d.brkAtk && p.atkT >= a.active[0] && p.atkT <= a.active[1] + f(2)) {
        d.brkAtk = a;
        const dx = (SB.crates[0] - p.x) * p.facing;
        if (dx >= -6 && dx <= 48 && Math.abs(p.y - SB.crates[1]) <= 12) { cine(c, () => shardsFly(S, c)); return; }
      }
      if (!d.crateTold && c.t > 25) { d.crateTold = true; S.hint('仗助走到啤酒箱（老酒铺门口）旁边，面朝它打出 J3（J 连按三下）', 7); }
      d.lastAtk = G.input.lastPress('technique');
      return;
    }
    if (!d.trap) {
      const lp = G.input.lastPress('technique');
      if (lp !== d.lastAtk) {
        d.lastAtk = lp;
        if (p.cid === 'josuke') { d.trap = true; cine(c, () => trapHand(S, c)); return; }
      }
      if (p.cid !== 'josuke' && !d.swapTold) { d.swapTold = true; S.hint('修复要仗助来：按 Q 换回仗助', 4); }
    }
  }
  R.fightSurfaceB = async function (S) {
    S.hint(null);
    const res = await S.fight({
      id: 'b04b_surface', arena: SB.arena, lead: 'josuke', swap: true, allies: ['koichi'],
      music: 'battle', after: null, dmgScale: DMG, energy: { start: 0 },
      waves: [[{ kit: 'e_surface', actor: 'surface', cid: 'surface', id: 'surface', name: '表面', x: SB.sf[0], y: SB.sf[1], boss: true, hp: 600, minHp: 120,
        phases: [{ at: 0.25, run: (S2, e, c) => fleeScene(S2, e, c) }] }]],
      testHint: (c) => {
        const sf = G.S.actor('surface'), d = c.data;
        return { sfHp: sf ? Math.round(sf.hp) : null, shards: !!d.shards, trap: !!d.trap, cut: !!d.cut, fled: !!d.fled, lead: player() ? player().cid : null };
      },
      onRetry: async (S2) => { clearB(S2); },
      onWave: async (S2, wi, spawned, attempt, c) => { setupB(S2, c); },
      tick: (c, dt) => tickB(S, c, dt),
      endWhen: (c) => !!c.data.fled,
    });
    clearB(S);
    S.hint(null);
    return res;
  };

  // ------------------------------------------------------------------------------------------------ 段 C：抗拒（目标段，不会输）
  //   被隔着橱窗操纵的仗助一步步走向承太郎背后：每秒往前 8 px；连按 J 往回推（每下 1.6 px，一秒最多算 7 下，照第三部）。
  //   撑满 dur 秒（飙车族冲进来）或者走到 endX（承太郎按住手腕）就结束。机器人读 R.resist
  R.resist = null;
  R.resistRun = async function (S, o = {}) {
    const jo = S.actor('josuke'), I = G.input, run = G.runId;
    const st = { t: 0, x0: jo.x, dur: o.dur || 6, endX: o.endX || jo.x + 44, speed: o.speed || 8, push: 1.6, presses: [], open: true, n: 0 };
    R.resist = st;
    const lines = (o.lines || []).slice();
    const h = P4().overlay((g) => {
      if (!st.open) return;
      const k = clamp((jo.x - st.x0) / Math.max(1, st.endX - st.x0), 0, 1);
      const x0 = 160, w = 320, y = 62;          // 画面上方：人都站在下面那条可走带上，放下面会把仗助整个盖住
      G.ui.box(g, x0 - 10, y - 26, x0 + w + 10, y + 16);
      P4().text(g, '抗拒', x0, y - 20, '#ffe9a8', 12, 'left');
      P4().text(g, '连按 J！别让手靠近承太郎！', x0 + w, y - 20, '#fff4d6', 12, 'right');
      g.fillStyle = '#0c0a14'; g.fillRect(x0 - 1, y - 1, w + 2, 8);
      g.fillStyle = '#2a2030'; g.fillRect(x0, y, w, 6);
      g.fillStyle = k > 0.66 ? '#e83040' : '#ffd34a'; g.fillRect(x0, y, Math.round(w * k), 6);
      G.ui.keyCap(g, x0 + w + 16, y - 10, 'J', Math.floor(G.clk.ui * 8) % 2 === 0, 18);
    }, { z: 3 });
    let last = G.clk.world;
    try {
      await G.until(() => {
        if (run !== G.runId) return true;
        const t = G.clk.world, dt = Math.max(0, Math.min(0.05, t - last));
        last = t;
        st.t += dt;
        st.presses = st.presses.filter((q) => t - q < 1);
        let back = 0;
        if (I.hit('attack') && st.presses.length < 7) { st.presses.push(t); st.n++; back = st.push; }
        jo.x = Math.max(st.x0 - 12, jo.x + st.speed * dt - back);
        jo.facing = 1;
        jo.play(back ? 'guard' : 'walk');
        while (lines.length && st.t >= lines[0].at) { const l = lines.shift(); if (l.run) l.run(); }
        return st.t >= st.dur || jo.x >= st.endX;
      });
    } finally { st.open = false; h.close(); R.resist = null; }
    jo.play('idle');
    return { held: jo.x < st.endX, x: jo.x, presses: st.n };
  };

  // 本章 src/data/ 里的招式、角色和敌人要用的机关和常量。
  R.shared = { HM, clamp, sfReady };
})();
