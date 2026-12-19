// 第 2 战 银色战车：敌人配置和 AI；招式数值在 src/data/moves/silver-chariot.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  // 架剑（规划 §5.2.3）只在他站着（idle / walk）时算数：出招预警、出招、收招、受击、破绽、卡住石像时一律不架。
  //   旧写法只看 mem.stance：受击 / 预警时 brain 不跑，标志一直留着——地火刚烧中他、他正后拉蓄势时，紧跟的拳头照样被弹开、
  //   火照样被劈开，真人觉得判定不讲理；而且挨打一结束马上又举剑，J3 火球、连打总被劈开，追击打不出来
  const STANCE_OUTLINE = '#c8d8ff';
  const CHARIOT_OPEN_T = 0.7;   // 挨打（或被弹反硬直结束）以后多久不举剑：追击的空档
  const stanceUp = (e) => !(e.rootT > 0) && !!(e.mem.stance && (e.state === 'idle' || e.state === 'walk'));
  // 正面的火被劈开：剑光 + 「被劈开了！」（0.4 s 最多冒一次，连打每 6f 一击不会叠成一团）
  function chariotCutFx(e, x, y) {
    const now = G.clk.world;
    if (now - (e.mem.cutT == null ? -9 : e.mem.cutT) <= 0.4) return;
    e.mem.cutT = now;
    G.combat.fxAt('slash_arc', { x: x == null ? e.x + e.facing * 14 : x, y: y == null ? e.y - 28 : y, size: 15, flip: Math.random() < 0.5 }, e, 0.15);
    G.uifx.sfx('被劈开了！', e, { jitter: 1.5 });
    G.audio.sfx('slash', { vol: 0.6 });
  }
  K.e_polnareff = {
    hp: 900, poiseMax: 70, speed: 70, standId: 'chariot', idle: 'fight', moves: ['SC_TRIPLE', 'SC_LUNGE', 'SC_SLASH', 'SC_WAVE'],
    koStyle: 'none',
    onShotNear(e, s, ctx) {
      if (!stanceUp(e) || s.fromGround || !s.cuttable) return;
      if ((s.x - e.x) * e.facing < 0) return;   // 不是正面来的
      if (G.AI.cut(e, s)) e.mem.cuts = (e.mem.cuts || 0) + 1;   // 剧情据此提示一次“火被劈开了”
    },
    onHitBy(e, att, move, info) {
      if (!att || !move) return null;
      if (e.rootT > 0) { e.mem.stance = false; return null; }
      const front = (att.x - e.x) * e.facing >= 0;
      const fire = move.cuttable && !move.fromGround;
      // 剑之结界（阶段 4）：左右来的安卡都被劈开（规划“4 个安卡全被切开”），只有地底下来的火切不到
      if ((e.phaseI || 0) >= 3 && fire && info && info.shot) {
        chariotCutFx(e, info.shot.x, info.shot.y - (info.shot.z || 0));
        info.shot.dead = true;
        return 'evade';
      }
      if (stanceUp(e) && front) {
        // 架剑中正面的拳头（J1 / J2）100% 弹开；连打火焰 / 终结爆炎 100% 劈开（规划：架剑期间正面的火 100% 切开）
        if (info && (info.slot === 'J1' || info.slot === 'J2')) { e.mem.parries = (e.mem.parries || 0) + 1; return 'parry'; }
        if (fire) { e.mem.cuts = (e.mem.cuts || 0) + 1; chariotCutFx(e); return 'evade'; }
      }
      // 真的挨打了：之后 0.7 s 不举剑。重击（击退 ≥ 24 / 浮空）会把他打倒：倒地 24f + 30f 期间有无敌，从爬起来再算 0.7 s，
      //   不然 J3 火球把他打倒、连打火焰穿过倒地的他，他一爬起来就举剑，后面的连打全被劈开
      e.mem.openAt = G.clk.world + ((move.push || 0) >= 24 || move.launch ? f(24 + 30) : 0);
      return null;
    },
    // 出招预警的第一帧：放下架剑（描边、举剑、剑尖闪光撤掉），替身后拉蓄势 + 剑尖一闪（规划“剑尖 glint”；原来 glintTip 没人读）
    onWarnTick(e) {
      const m = e.mem;
      if (!e.tele || m.teleSeen === e.tele) return;
      m.teleSeen = e.tele; m.stance = false; m.stanceT = 0;
      if (e.outline === STANCE_OUTLINE) e.outline = null;
      if (e.stand) { e.stand.act('punch', { dx: 4, seq: [[0, 99]], hold: true }); m.pulledBack = true; }
      const sx = e.stand ? e.stand.x : e.x, sz = (e.z || 0) + (e.stand ? e.stand.z : 0);
      G.combat.fxAt('glint', { x: sx + e.facing * 22, y: e.y - sz - 34, size: 10, dur: 0.3 }, e, 0.3);
    },
    brain(e, dt, ctx) { return chariotBrain(e, dt, ctx); },
  };
  function chariotBrain(e, dt, ctx) {
    const m = e.mem, W = G.world, p = W.player;
    if (!p) return true;
    const ph = e.phaseI || 0, ck = (G.D && G.D.ck) || 1;   // 0 = 阶段 1；1 = 阶段 2（石像）；2 = 阶段 3（脱甲）；3 = 阶段 4（剑之结界后）
    // 阶段切换时一次性的变化（台词 / 过场在剧情 phases[].run）
    if (m.ph !== ph) {
      const prev = m.ph == null ? 0 : m.ph;
      m.ph = ph;
      if (ph >= 2 && prev < 2) {   // 脱甲：stand.skin 'bare'、速度 ×1.8、前摇 −2f、2 个残影
        if (!m.baseSpeed) m.baseSpeed = e.speed;
        e.speed = m.baseSpeed * 1.8;
        e.skin = null;
        if (e.stand) e.stand.skin = 'bare';
        m.startupMinus = f(2);
        G.audio.sfx('armor_off');
        G.combat.fxAt('burst', { x: e.x, y: e.y - 30, n: 18, speed: 110, life: 0.7, colours: ['#c8d8ff', '#ffffff', '#8890b0'], gravity: 180 }, e);
        if (G.D.props && G.D.props.chariot_armor) {
          for (let i = 0; i < 4; i++) G.combat.fxAt('burst', { x: e.x + e.facing * 6, y: e.y - 34, n: 2, speed: 120, life: 0.8, colours: ['#d8e0ff'], gravity: 300, angle: 90 + (i - 1.5) * 30, spread: 20 }, e);
        }
        m.clones = G.AI.clones(e, 2, { dmgMul: 0.5, word: '残像！' });
        // 残像被打：「残像！」0.6 s 冒一次，不再同时冒默认的「它躲开了！」（地火站在残像身上时每帧都判一次，字会叠成一团）
        m.clones.forEach((c, i) => {
          c.evadeWord = null;
          c.onHitBy = (t) => { const now = G.clk.world; if (now - (t.mem.wordAt == null ? -9 : t.mem.wordAt) > 0.6) { t.mem.wordAt = now; G.uifx.sfx('残像！', t); } return 'evade'; };
          c.brain = chariotClone(e, i);
          c.idleAnim = e.idleAnim; c.alpha = 0.7;
          // 残像的替身也是脱了甲的样子（原来新建的替身没有 skin，三个人里只有真身是细长的银色骨架）
          if (c.stand) { c.stand.skin = 'bare'; c.stand.alpha = 0.6; c.stand.summon({ sfx: false }); }
        });
      }
      if (ph >= 3 && prev < 3) {   // 剑之结界：站到中央不动、给阿布德尔能量 +50；之后一直架剑
        (m.clones || []).forEach((c) => { c.remove = true; });
        m.clones = null;
        const ar = ctx ? ctx.spec.arena : [16, 304];
        m.center = (ar[0] + ar[1]) / 2;
        if (!m.barrierGiven) { m.barrierGiven = true; G.combat.gainEnergy(p, 50, 'barrier'); }
        // 剑之结界起给 Boss 保底 1 点血（剧情靠阿布德尔的 U 收尾）；星尘试炼没有这段收尾、靠把血打光结算，
        //   保底会让第 2 关的波鲁纳雷夫永远卡在 1 点血打不死（story/ch01.js 的 chariotSpec 已在试炼里把 minHp 设成 0）
        if (!(G.TRIAL && G.TRIAL.active)) e.minHp = Math.max(e.minHp || 0, 1);
        G.combat.fxAt('slash_arc', { x: e.x, y: e.y - 28, size: 22 }, e, 0.3);
      }
    }
    // 刺进石像：卡住 = 破绽 1.2 s（规划“卡住 60f、受伤 ×1.5、韧性清零”）。用 combat 的 broken 状态：
    //   原来的 x_stuck 一挨打就切成普通受击，第一拳之后卡住就结束了；broken 期间挨打不打断、伤害按 breakMul 算
    if (e.state === 'x_stuck') {
      m.stance = false; m.wasAtk = false; m.statueStuck = (m.statueStuck || 0) + 1;
      e.atk = null; e.tele = null; e.poise = 0; e.breakT = 1.2; m.breakMul = 1.5;
      e.state = 'broken'; e.stateT = 0; e.play('hurt');
      if (e.outline === STANCE_OUTLINE) e.outline = null;
      if (e.stand && e.stand.mode !== 'hidden') e.stand.act('hurt', { dx: -6, hold: true });
      m.openAt = G.clk.world + 1.2;   // 卡住结束后照样再空 0.7 s
      G.uifx.sfx('破绽！', e, { jitter: 2 });
      G.combat.fxAt('sparkles', { x: e.x, y: e.y - 48, n: 4, radius: 8, colour: '#ffd83c', period: 0.5 }, e, 1.2);
      return true;
    }
    const busy = e.state !== 'idle' && e.state !== 'walk';
    const now = G.clk.world, open = now - (m.openAt == null ? -99 : m.openAt) < CHARIOT_OPEN_T;
    const stanceDur = ph >= 3 ? 99 : ph >= 2 ? 1.3 : 1.0;
    // 架剑的节奏：出招 → 收招 → 举剑（阶段 1 1.0 s / 阶段 3 1.3 s / 阶段 4 一直举）→ 举完才出下一招。
    //   挨打 / 被弹反后先空 0.7 s（追击的空档），再举剑。brain 在预警、受击时不跑，所以“出过招”记在 attack 状态里
    if (busy) { m.stance = false; if (e.state === 'attack') m.wasAtk = true; }
    else {
      if (m.wasAtk) { m.wasAtk = false; m.stanceT = stanceDur; e.cool = Math.max(e.cool, Math.min(stanceDur, 1.6) + G.rand(0.15, 0.4)); }
      if (open) { m.stance = false; m.reraise = true; }
      else {
        if (m.reraise) { m.reraise = false; m.stanceT = stanceDur; e.cool = Math.max(e.cool, Math.min(stanceDur, 1.6) * 0.8 + G.rand(0.1, 0.3)); }
        if (ph >= 3) m.stanceT = 99;
        m.stanceT = (m.stanceT || 0) - dt;
        m.stance = m.stanceT > 0;
      }
    }
    if (m.stance) {
      if (e.stand) { if (e.stand.pose !== 'block' || e.stand.mode !== 'act') e.stand.act('block', { dx: 12, hold: true }); }
      m.pulledBack = false;
      e.outline = STANCE_OUTLINE;
      m.glintT = (m.glintT || 0) - dt;
      if (m.glintT <= 0) {   // 剑尖每 0.25 s 一闪：举剑帧的剑尖在替身 x + 朝向 12、离地 54 px
        m.glintT = 0.25;
        const sx = e.stand ? e.stand.x : e.x, sz = (e.z || 0) + (e.stand ? e.stand.z : 0);
        G.combat.fxAt('glint', { x: sx + e.facing * 12, y: e.y - sz - 54, size: 5, dur: 0.2 }, e, 0.22);
      }
    } else {
      if (e.outline === STANCE_OUTLINE) e.outline = null;
      if (!busy && e.stand && e.stand.mode === 'act' && (e.stand.pose === 'block' || e.stand.pose === 'hurt' || m.pulledBack)) { e.stand.idle(); m.pulledBack = false; }
    }
    if (busy) return false;
    const dx = p.x - e.x, adx = Math.abs(dx);
    e.facing = dx > 0 ? 1 : -1;
    // 阶段 2：石像诱饵（阿布德尔站在石像左侧 20 px 内、石像挡在两人中间）→ SC_LUNGE 先刺石像
    if (ph === 1 && !m.statueUsed) {
      const stt = statueOf(ctx);
      if (stt && p.x <= stt.x && p.x >= stt.x - 20 && e.x > stt.x) {
        // 突进刺只冲 96 px：离石像太远时先走近（原来在远处出招，冲不到石像，诱饵白站）
        if (e.x - stt.x > 90) { G.combat.walkTo(e, stt.x + 72, p.y, dt, e.speed); return true; }
        if (!open && e.cool <= 0 && G.combat.tokens() < 2) {
          m.statueLunge = stt;
          G.AI.tele(e, 'SC_LUNGE');
          e.cool = G.rand(0.6, 1.0);
          return true;
        }
      }
    }
    if (ph >= 3) {   // 阶段 4：站在场地中央举剑不动；64 px 内三连刺，否则站定 2.5 s 一次突进刺（冲出去以后走回中央）
      const home = m.center == null || Math.abs(e.x - m.center) <= 2;
      if (!home) G.combat.walkTo(e, m.center, e.y, dt, e.speed);
      else { e.play(e.idleAnim); m.lungeT = (m.lungeT == null ? 1.2 : m.lungeT) - dt; }
      if (!open && G.combat.tokens() < 2) {
        if (adx <= 64 * ck && Math.abs(p.y - e.y) < 12 && (e.moveCd.SC_TRIPLE || 0) <= 0) { G.AI.tele(e, 'SC_TRIPLE'); e.moveCd.SC_TRIPLE = f(50); }
        else if (home && m.lungeT <= 0) { m.lungeT = 2.5; G.AI.tele(e, 'SC_LUNGE'); }
      }
      return true;
    }
    // 平时：不架剑时保持 40–110 px；架剑时站定（举剑不走动，地火打得中）
    if (!m.stance) {
      const keep = adx > 110 ? 1 : adx < 36 * ck ? -1 : 0;
      const gx = e.x + keep * Math.sign(dx || 1) * 20, gy = p.y;
      if (keep !== 0 || Math.abs(gy - e.y) > 3) G.combat.walkTo(e, gx, gy, dt, e.speed);
      else e.play(e.idleAnim);
    } else e.play(e.idleAnim);
    if (!open && e.cool <= 0 && G.combat.tokens() < 2) {
      const id = G.AI.pickMove(e, ctx);
      // 出招间隔：真人试玩时 0.6–1.1 s 太密（刚格挡完下一招已经来了，地火都来不及放），阶段 1–2 放宽到 0.8–1.3 s，脱甲后 0.5–0.9 s
      //   （收招后还会被“举剑时长”顶到更晚，见上）
      if (id) { G.AI.tele(e, id); e.cool = ph >= 2 ? G.rand(0.5, 0.9) : G.rand(0.8, 1.3); }
      // 近战缩小而突进范围不缩时会出现空档；继续走到缩小后的近战距离，避免对静止玩家挥空。
      else if (!m.stance && adx > 50 * ck && adx < 64) G.combat.walkTo(e, p.x - Math.sign(dx || 1) * 44 * ck, p.y, dt, e.speed);
    }
    return true;
  }
  // 残像（阶段 3）：跟在真身左右 24 px、纵深错开 6 px（看着像一个人分成三个），一直面朝玩家；
  //   真身没在出招、离玩家够近时才偶尔出招（冷却 1.6–2.4 s）。原来残像走默认 AI，三个人轮流贴脸出招，被逼进角落就是一套连死
  function chariotClone(real, i) {
    return (c, dt, ctx) => {
      if (!dt) return true;
      const p = G.world.player, st = G.world.stage;
      if (!p || !st || real.remove || real.dead) return true;
      if (c.state !== 'idle' && c.state !== 'walk') return true;
      const side = i ? 1 : -1;
      const gx = G.clamp(real.x + side * 24, st.x0 + 4, st.x1 - 4), gy = G.clamp(real.y + side * 6, st.yMin, st.yMax);
      if (Math.hypot(gx - c.x, gy - c.y) > 3) G.combat.walkTo(c, gx, gy, dt, Math.max(c.speed, real.speed) * 1.1);
      else c.play(c.idleAnim || 'idle');
      c.facing = p.x > c.x ? 1 : -1;
      if (c.cool <= 0 && !real.tele && !real.atk && G.combat.tokens() < 2 && Math.abs(p.y - c.y) < 10) {
        const id = G.AI.pickMove(c, ctx);
        if (id) { G.AI.tele(c, id); c.cool = G.rand(1.6, 2.4); }
      }
      return true;
    };
  }
  // 石像的位置：剧情在 ctx.data.statue = { x, y, actor?, onBreak? } 里给；没给就找地图上 id 为 mr_statue 的角色 / 道具
  function statueOf(ctx) {
    if (ctx && ctx.data && ctx.data.statue) return ctx.data.statue;
    const st = G.world.stage;
    if (!st) return null;
    const a = st.find && st.find('mr_statue');
    if (a) return { x: a.x, y: a.y, actor: a };
    const pr = (st.props || []).find((q) => q && (q.id === 'mr_statue' || q.sprite === 'mr_statue'));
    return pr ? { x: pr.x, y: pr.y, prop: pr } : null;
  }
  K.e_polnareff.statueOf = statueOf;
  K.e_polnareff.stanceUp = stanceUp;          // 剧情的架剑光弧、testHint 用（和斩火 / 弹剑同一个判断）
  K.e_polnareff.openT = CHARIOT_OPEN_T;
})();
