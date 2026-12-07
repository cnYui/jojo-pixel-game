// ch09.js 按顺序拆成 4 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).ch09 || (window.JOJO_PARTS.ch09 = { links: [] });
  const {
    G, M, T, W, J, px, F, STORY, lines, snd, calmStands, assistScale, failLine, LT, RP, LH, footY,
    pixelOnce, place, kidSafeSpeed, luxorPrune,
  } = P;

  // ================================================================ 9-13 / 9-14 插座与巴斯特女神（b19_bast，街道 → 铁路）
  async function socketScare(S) {
    calmStands();
    const sock = LT('socket_stand');
    luxorPrune(S, { hotspots: ['c9_socket'] });
    const jo = place(S, 'joseph', sock[0] - 10, footY('luxor_ch9', sock[1]), 1);
    place(S, 'avdol', sock[0] + 44, footY('luxor_ch9', sock[1] + 2), 1);
    // 卖插座的女人（用地图上的 NPC，进战斗时她就是 Boss）
    const mariah = S.actor('c9_mariah');
    if (mariah) { mariah.talk = null; mariah.standReact = false; mariah.facing = -1; }
    // 乔瑟夫插上剃须刀
    snd('zap', 'sparkle', { vol: .7 }); S.flash(.2, .8, '#ffffff'); S.shake(2, .25);
    if (jo) { S.pose(jo, 'shock', { freeze: 0 }); }
    await S.wait(.5);
    await S.say('joseph', '哇啊——！……这、这是什么插座？！', jo ? { actor: jo } : {});
    if (jo) S.unpose(jo);
    // 路边一只罐头“嗖”地飞过来粘在乔瑟夫身上
    snd('magnet_clack', 'metal_drop', { vol: .6 });
    if (jo) { const can = T.prop(S, 'metal_junk', jo.x + 40, jo.y - 20, { id: 'c9_can', z: 14, frame: 0 }); if (can) S.arc(can, jo.x + 2, jo.y - 14, 10, .3).catch(G.cancelIgnore); }
    await S.say('mariah', '碰过它的人，都会变成磁铁哦。……慢慢地，变成一块大磁铁。', mariah ? { actor: mariah } : {});
    S.nameCard('mariah');
    await S.title('god_bast');
    snd('magnet_clack', 'metal_drop', { vol: .5 });
    await S.say('avdol', '乔斯达先生！……我刚才扶了你一下——');
    await S.say('joseph', '承太郎、波鲁纳雷夫，你们先去车站！这个女人，我们来对付！');
    // 承太郎、波鲁纳雷夫、伊奇往右走出画面（分头：队伍只剩乔瑟夫、阿布德尔）
    //   波鲁纳雷夫的图集没有 run（只有 walk），照抄 run 会一路滑过去
    for (const cid of ['jotaro', 'polnareff', 'iggy']) {
      const a = S.actor(cid);
      if (!a) continue;
      a.follow = null;
      S.walk(a, a.x + 220, a.y, { speed: 150, anim: cid === 'polnareff' ? 'walk' : 'run' }).catch(G.cancelIgnore);
    }
    await S.say('jotaro', '……别输。');
    await S.wait(.6);
    for (const cid of ['jotaro', 'polnareff', 'iggy']) { const a = S.actor(cid); if (a) a.visible = false; }
    S.party(['joseph', 'avdol'], { leader: 'joseph' });
    S.mark('b19_bast');
  }
  async function fightBast(S, o = STORY) {
    const sock = LT('socket_stand'), mx = LT('mariah'), pf = RP('platform'), tk = RP('tracks'), railBand = RP('rail_band');
    // 合击需要两个人同时在场，试炼沿用磁化和列车，但以打光血条获胜。
    const both = !o.trial;
    // 合击沿用招式的命中窗口。未满足条件时提示站位。
    const clapSkill = { name: '合击', run(S2, a, c2) {
      const e = c2 && c2.boss;
      if (!e) return;
      if (c2.data && c2.data.clap) { c2.data.clapDone = true; F().ch9Clap = true; G.combat.startMove(a, 'JA_MAGNET_CLAP'); }
      else { S2.word('嘻嘻～', e); S2.hint('先打到半血，再分站她左右，按 I 合击。', 4); }
    } };
    const spec = {
      id: 'b19_bast', lead: 'joseph', swap: true, allies: ['avdol'], bench: 'hide',
      vs: 'bast', music: 'battle_egypt', par: 120, dmgScale: .6, losable: true, playerMinHp: 0,
      arena: [0, G.STAGES.luxor_ch9.x1], coverage: false,
      kitOverride: both ? Object.fromEntries(['joseph', 'avdol'].map(cid => [cid, { technique: clapSkill }])) : {},
      // 老板是地图上的那个 NPC（actor 复用同一个对象，重试时身份不变）
      waves: [[{ actor: 'c9_mariah', cid: 'mariah', boss: true, hp: 1300, minHp: both ? 650 : 0, poiseMax: 60, x: mx[0], y: footY('luxor_ch9', mx[1]), brain: mariahBrain }]],
      tick(c, dt) { bastTick(S, c, dt, railBand, o, both); },
      after: async (s, es, a, c) => { if (!o.trial) await squeeze(s, es[0], c); },
      testHint: c => {
        const d = c.data || {};
        return { phase: d.phase, magnets: Object.assign({}, d.magnets), stuck: !!d.stuck,
          train: Math.max(0, Math.round((d.trainAt || 0) - c.t)), clap: !!d.clap,
          mariahX: c.boss ? Math.round(c.boss.x) : 0, mariahHp: c.boss ? c.boss.hp : 0 };
      },
      onRetry: async (s, attempt, c) => {
        // 重试从街道段开始（磁化 0、废铁清空、玛丽亚回 @mariah）
        c.spec.arena = [0, G.STAGES.luxor_ch9.x1];
        S.state('rumble', 0);
        await s.setStage('luxor_ch9', { x: sock[0] - 40, y: footY('luxor_ch9', 162), fade: false, music: null });
      },
    };
    await M.objectFight(S, o.wrap(spec), c => {
      // 每次尝试（含重试）都从这里开始
      const p = c.player, mate = both ? G.party.get(p.cid === 'joseph' ? 'avdol' : 'joseph') : null;
      Object.assign(c.data, {
        phase: 'street', magnets: { joseph: 0, avdol: 0 }, stuck: false, clap: false, clapDone: false, dragged: false,
        trainAt: 0, trainWarnUntil: 0, trainHitAt: 0, trainOn: false, trainProp: null, dirAt: 0, dirUntil: 0, dirSide: 1,
        socketAt: c.t + 3, socketShot: null, junkAt: c.t + .8, speeds: { joseph: p.speed, avdol: mate ? mate.speed : 60 },
      });
      if (o.trial) {
        c.data.magnets = Object.fromEntries(G.party.members.map(a => [a.cid, 0]));
        c.data.speeds = Object.fromEntries(G.party.members.map(a => [a.cid, a.speed]));
      }
      assistScale(c);
      failLine(c, '……全身都是罐头……动不了了……');
      S.state('rumble', 0);
      p.x = sock[0] - 20; p.y = footY('luxor_ch9', 162); p.facing = 1;
      if (mate) { mate.x = sock[0] + 130; mate.y = footY('luxor_ch9', 164); mate.facing = -1; mate.hold = false; }
      pixelOnce('c9_bast', P => drawBast(P, c, railBand));
      S.insertUI(null);
      M.ui(S, g => bastHUD(g, c));
      S.hint(o.trial ? '避开插座和飞来的废铁。' : '废铁会被吸过来：别让两个人贴在一起。', 6);
    });
    for (const a of G.party.members) { a.hold = false; a.script = null; a.speed = kidSafeSpeed(a); }
  }
  // 玛丽亚：不主动进攻，被追近就跑开；跑到场地边上就“跑出画面再回来”（换到玩家另一侧）
  //   跑开的速度要比玩家慢一点（0.8×）：她 62，乔瑟夫 64 —— 原来写 1.5× 谁都追不上，
  //   血打不到 50%，合击窗口永远不开，这一战就卡死。
  function mariahBrain(e, dt, c) {
    if (!dt) return true;
    const p = c.player, arena = c.spec.arena;
    e.facing = p.x > e.x ? 1 : -1;
    const dx = p.x - e.x;
    if (!e.atk && !e.tele) {
      if (Math.abs(dx) < 70) {
        const back = e.x - Math.sign(dx) * 60;
        if (back < arena[0] + 12 || back > arena[1] - 12) {
          G.combat.fxAt('dust', { x: e.x, y: e.y, n: 8 }, e, .4);
          e.x = G.clamp(p.x + (p.x > (arena[0] + arena[1]) / 2 ? -1 : 1) * 150, arena[0] + 14, arena[1] - 14);
          G.combat.fxAt('dust', { x: e.x, y: e.y, n: 8 }, e, .4);
        } else G.combat.walkTo(e, back, e.y, dt, e.speed * .8);
        return true;
      }
      if (e.cool <= 0 && Math.abs(dx) < 54 && Math.abs(p.y - e.y) < 14) { G.AI.tele(e, 'MARIAH_KICK'); e.cool = 1.6; return true; }
    }
    G.AI.approach(e, p, 96, dt);
    return true;
  }
  function drawBast(P, c, railBand) {
    const d = c.data, e = c.boss, cx = G.cam.x || 0, cy = G.cam.y || 0;
    // 火车预警：铁轨带闪红（rumble 一个 key 开铁轨震动 + 信号机红灯，闪红由剧情画）
    if (d.trainWarnUntil > c.t) {
      const y0 = railBand[1] - cy, y1 = railBand[3] - cy;
      if (Math.floor(c.t * 12) % 2) { px.rect(P, 0, y0, 320, 1, '#ff4438', .8); px.rect(P, 0, y1 - 1, 320, 1, '#ff4438', .8); }
    }
    if (e && !e.remove) {
      const x = Math.round(e.x - cx), y = Math.round(e.y - cy);
      px.ellipse(P, x - 8, y - 2, x + 8, y + 2, '#2a1c14', null, 1, .35);
    }
  }
  function bastHUD(g, c) {
    const d = c.data, p = c.player;
    if (!d.magnets) return;    // 重试的第一帧 c.data 刚被清空，UI 还在旧闭包上画一帧
    const trial = c.spec.trial;
    const mate = trial ? null : G.party.get(p.cid === 'joseph' ? 'avdol' : 'joseph');
    const rows = trial ? ['磁化　' + Math.floor(d.magnets[p.cid] || 0) + '%'] :
      ['磁化　乔瑟夫 ' + Math.floor(d.magnets.joseph) + '%　阿布德尔 ' + Math.floor(d.magnets.avdol) + '%',
      d.clap ? '现在！按 I，两人把她夹住！' : '打到半血后两人分站她左右，按 I 合击'];
    if (d.phase === 'rail') rows.push('火车来时离开铁轨（Q 换人）');
    M.hud(g, rows, 44);
    // 方向提示：屏幕边缘的箭头（3 s）
    if (d.dirUntil > c.t) {
      const right = d.dirSide > 0, y = 150, x = right ? 618 : 22;
      g.fillStyle = Math.floor(c.t * 8) % 2 ? '#ffd83c' : '#ffffff';
      g.beginPath();
      if (right) { g.moveTo(x + 14, y); g.lineTo(x, y - 10); g.lineTo(x, y + 10); }
      else { g.moveTo(x - 14, y); g.lineTo(x, y - 10); g.lineTo(x, y + 10); }
      g.closePath(); g.fill();
      if (G.f12 && mate) G.f12.draw(g, mate.cid === 'avdol' ? '阿布德尔' : '乔瑟夫', x, y - 24, '#ffe9a8', { align: 'center', outline: '#1a1020' });
    }
  }
  async function bastTick(S, c, dt, railBand, o = STORY, both = true) {
    const d = c.data, p = c.player, e = c.boss;
    if (!e || e.remove) return;
    const other = p.cid === 'joseph' ? 'avdol' : 'joseph';
    const mate = both ? G.party.get(other) : null;
    // ---- 磁化槽：60 s 从 0 涨到 100（放水 90 s）
    const rate = 100 / (c.assist ? 90 : 60);
    const magnetized = both ? ['joseph', 'avdol'] : [p.cid];
    for (const cid of magnetized) d.magnets[cid] = Math.min(100, d.magnets[cid] + dt * rate);
    // ---- 两人相吸：距离 < 40 就黏在一起（速度 ×0.7，互相往中间拉）
    d.stuck = !!(mate && Math.abs(p.x - mate.x) < 40);
    p.speed = d.speeds[both ? 'joseph' : p.cid] * (d.stuck ? .7 : 1);
    if (mate) {
      mate.speed = d.speeds.avdol * (d.stuck ? .7 : 1);
      if (d.stuck) {
        const pull = (40 - Math.abs(p.x - mate.x)) * dt * 2.4;
        W.move(p, Math.sign(mate.x - p.x) * pull, 0);
        W.move(mate, Math.sign(p.x - mate.x) * pull, 0);
      }
    }
    // ---- 废铁：每 0.8 s 每人身边飞来一件（速度 = 磁化 × 1.2 px/s，伤 3–6）
    if (c.t >= d.junkAt) {
      d.junkAt = c.t + .8;
      for (const a of [p, mate]) {
        if (!a) continue;
        const mag = d.magnets[a.cid] || 0;
        if (mag < 8) continue;
        const side = Math.sin(c.t * 2.3 + (a.cid === 'joseph' ? 0 : 2)) > 0 ? 1 : -1;
        c.shoot(e, { kind: 'img', image: { cid: 'prop:metal_junk', logical: 'idle' }, x: a.x + side * 95, y: a.y,
          vx: -side * mag * 1.2, vy: 0, dmg: 3 + Math.floor(mag / 34), slot: 'enemy', life: 3.2, guard: 'normal',
          hitR: [6, 8, 20], z: 14 });
      }
    }
    // ---- 扔插座：每 3 s，黄色警示线 0.5 s，然后插座沿直线飞 180 px/s，碰到磁化 +15
    if (d.phase === 'street' && c.t >= d.socketAt) {
      d.socketAt = c.t + 3;
      const sign = p.x < e.x ? -1 : 1;
      S.fx('warn_line', { pts: [[e.x, p.y], [e.x + sign * 190, p.y]], dur: .5, colour: '#ffd45a' });
      snd('metal_scrape', null, { vol: .4 });
      d.socketShot = { at: c.t + .5, sign, y: p.y };
    }
    if (d.socketShot && c.t >= d.socketShot.at) {
      const q = d.socketShot; d.socketShot = null;
      c.shoot(e, { kind: 'img', image: { cid: 'prop:socket', logical: 'idle' }, x: e.x, y: q.y, vx: q.sign * 180, vy: 0,
        dmg: 0, slot: 'enemy', life: 4, guard: 'none', hitR: [6, 8, 18], z: 12,
        onHit(shot, t2) { if (d.magnets[t2.cid] != null) { d.magnets[t2.cid] = Math.min(100, d.magnets[t2.cid] + 15); snd('magnet_clack', 'metal_drop', { vol: .5 }); } } });
    }
    // ---- 第一段 → 第二段：磁化到 50% 或开战 30 s（过场，不出战斗）
    if (d.phase === 'street' && !d.dragged && (magnetized.some(cid => d.magnets[cid] >= 50) || c.t >= 30)) {
      d.dragged = true;
      M.task(c, async () => {
        // 被吸着往后滑：两人 0.8 s 往左滑 60 px。
        //   ⚠ 这里不能用 S.animate：world.update 用 filter 收 ticks，战斗 tick 里新压进去的 tick
        //   会被这一轮的 filter 丢掉（动画永远等不到第一帧）。改成按世界时钟分段等，每段自己插值。
        const x0 = p.x, m0 = mate ? mate.x : 0, N = 12;
        for (let i = 1; i <= N; i++) {
          await S.wait(.8 / N);
          if (!J.valid(c)) return;
          const k = i / N;
          p.x = G.lerp(x0, x0 - 60, k);
          if (mate) mate.x = G.lerp(m0, m0 - 60, k);
        }
        if (!o.trial) {
          await S.say('joseph', '撤退！逃跑是乔斯达家的传统战术！……可是脚不听使唤啊！', { pos: 'bottom' });
          await S.say('avdol', '乔斯达先生，是磁力！我们被吸向铁轨了！', { pos: 'bottom' });
        }
        if (!J.valid(c)) return;
        // 换图（照第5章恋人战 streetTask 的 J.transfer）：HP、磁化、玛丽亚 HP 都不重置
        c.spec.arena = [0, 640];
        await J.transfer(c, 'rail_ch9', pfX(), tkX());
        if (!J.valid(c)) return;
        // 像素层挂在“当前这张图的 props”上：换图以后旧那层留在 luxor_ch9，新图上得再挂一次
        //   （铁轨带闪红 / 玛丽亚脚下那块影子，铁路段还要用）
        pixelOnce('c9_bast', P => drawBast(P, c, RP('rail_band')));
        p.x = pfX(); p.y = footY('rail_ch9', 154); p.facing = 1;
        if (mate) { mate.x = pfX() + 120; mate.y = footY('rail_ch9', 154); mate.facing = -1; }
        if (c.boss) { c.boss.x = tkX(); c.boss.y = footY('rail_ch9', 164); c.boss.remove = false; }
        d.phase = 'rail';
        d.trainAt = c.t + (c.assist ? 20 : 15);
        S.hint('火车来时离开铁轨（Q 换人）。', 6);
      });
    }
    // ---- 方向提示：没在操作的那个人每 20 s 喊一次（3 s + 屏幕边缘箭头）
    if (!d.cine && c.t >= d.dirAt) {
      d.dirAt = c.t + 20;
      const isRight = e.x > p.x;
      d.dirSide = isRight ? 1 : -1;
      d.dirUntil = c.t + 3;
      if (both) S.bark(mate ? mate.cid : other, isRight ? '她在右边！→' : '← 她在左边！', { dur: 3 });
    }
    // ---- 合击：玛丽亚 HP ≤ 50%、两人分站她左右、距离 ≤ 120、她在中线 ±14
    //   这里更新近身夹击窗口，技能键由战斗输入层处理。
    const half = e.hp <= e.maxHp * .5 + .5;
    if (both) {
      // 玛丽亚为躲玩家会瞬移到玩家另一侧，同伴（引擎的 updateAlly）只从自己那一侧靠近 ——
      //   两人一旦被躲成同侧，合击就再也合不上。照引擎自己的 G.AI.blink 给同伴也来一次瞬移
      //   （残影靠 dust，引擎的 blink 也是这么做的），每 2 s 最多一次。
      if (half && mate && !d.cine && (p.x - e.x) * (mate.x - e.x) > 0 && c.t >= (d.flipAt || 0)) {
        d.flipAt = c.t + 2;
        const side = Math.sign(p.x - e.x) || 1;
        const want = G.clamp(e.x - side * 46, arenaX0(c) + 12, arenaX1(c) - 12);
        G.combat.fxAt('dust', { x: mate.x, y: mate.y, n: 6 }, mate, .25);
        mate.x = want; mate.y = e.y;
        G.combat.fxAt('dust', { x: mate.x, y: mate.y, n: 6 }, mate, .25);
      }
      d.clap = !!(half && mate && (p.x - e.x) * (mate.x - e.x) < 0 && Math.abs(p.x - mate.x) <= 120 && Math.abs((p.x + mate.x) / 2 - e.x) <= 14);
      // 她一直在跑、同伴也在跟：条件真正同时成立往往只有几帧，玩家（和自动测试的下一帧轮询）来不及按。
      //   夹击条件成立即留 2.5 秒的出招窗口。
      if (d.clap) d.clapUntil = c.t + 2.5;
      d.clap = d.clap || c.t < (d.clapUntil || 0);
      if (d.clap && !d.prompt) { d.prompt = true; S.hint('现在！按 I 合击！', 4); }
      if (!d.clap) d.prompt = false;
      // 合击真的按出来了才记旗标（JA_MAGNET_CLAP.onStart 自己 c.end()，这里只读招式 id）
      if (p.atk && p.atkId === 'JA_MAGNET_CLAP' && !d.clapDone) { d.clapDone = true; F().ch9Clap = true; }
    }
    // ---- 第二段：火车（每 15 s，放水 20 s；预警 1.5 s → 0.45 s 冲过，伤 40，不能挡）
    if (d.phase === 'rail') {
      if (c.t >= d.trainAt && !d.trainOn) {
        d.trainOn = true;
        d.trainWarnUntil = c.t + 1.5;
        d.trainHitAt = c.t + 1.5;
        snd('train_horn', null, { vol: .8 });
        S.shake(1, 1.5);
        S.state('rumble', 1);
      }
      if (d.trainOn && d.trainHitAt && c.t >= d.trainHitAt) {
        d.trainHitAt = 0;
        // 车从右往左冲过 0.45 s：铁轨带上碰到就是伤 40，不能挡
        const tr = c.spawn({ cid: 'prop:train', x: 720, y: footY('rail_ch9', 172), team: 'object', untargetable: true });
        d.trainProp = tr; d.trainPassAt = c.t;
        // 放水可叠加：手工减免统一走 G.combat.assistK，第 1 档与原系数一致
        // 放水时这类剧情危险区没有 owner，引擎的放水倍率不会作用，所以这里手工乘
        c.hazard({ shape: 'rect', x0: arenaX0(c), x1: arenaX1(c), y0: railBand[1], y1: railBand[3], warn: 0, dur: .45, dmg: Math.round(40 * G.combat.assistK(c, .6)), once: true, guard: 'none' });
      }
      // 火车冲过（tick 里不能压 S.animate 的新 tick，自己按 c.t 插值）
      if (d.trainProp && d.trainPassAt) {
        const u = Math.min(1, (c.t - d.trainPassAt) / .45);
        if (!d.trainProp.remove) d.trainProp.x = G.lerp(720, -90, u);
        if (u >= 1) { d.trainProp.remove = true; d.trainProp = null; d.trainPassAt = 0; }
      }
      if (d.trainOn && d.trainWarnUntil && c.t >= d.trainWarnUntil + .5) {
        d.trainWarnUntil = 0;
        d.trainOn = false;
        d.trainAt = c.t + (c.assist ? 20 : 15);
        S.state('rumble', 0);
        if (d.trainProp) { d.trainProp.remove = true; d.trainProp = null; }
      }
    }
  }
  const pfX = () => RP('platform')[0], tkX = () => RP('tracks')[0];
  const arenaX0 = c => c.spec.arena[0], arenaX1 = c => c.spec.arena[1];
  // 9-15 夹扁：两人身上的废铁同时脱离，从两边飞向中间（metal_junk ×8）→ 玛丽亚 hurt → down → saiki
  async function squeeze(S, mariah, c) {
    calmStands();
    const e = mariah || (c && c.boss) || S.actor('c9_mariah');
    // 铁路段的像素层（铁轨闪红 / 影子）留在 rail_ch9 的 props 上，战斗结束就收掉，别让它跟着下一张图
    const railStage = G.STAGES.rail_ch9;
    if (railStage) railStage.props = (railStage.props || []).filter(q => q.id !== 'c9_bast');
    // 她被夹扁以后不再站在街上：从地图定义里摘掉（后面 9-16 还要回 luxor_ch9，不摘会再长出来）
    luxorPrune(S, { npcs: ['c9_mariah'] });
    const p = S.player;
    const mid = e ? e.x : p.x + 60;
    // 8 个废铁从两边飞向中间
    for (let i = 0; i < 8; i++) {
      const fromLeft = i % 2 === 0;
      const junk = T.prop(S, 'metal_junk', mid + (fromLeft ? -90 : 90), (e ? e.y : p.y) - 10 - (i % 3) * 4, { id: 'c9_junk' + i, z: 12, frame: i % 4 });
      if (junk) S.arc(junk, mid + (fromLeft ? 2 : -2), (e ? e.y : p.y) - 12, 10, .35).catch(G.cancelIgnore);
      if (i % 3 === 2) snd('magnet_clack', 'metal_drop', { vol: .55 });
    }
    await S.wait(.5);
    snd('magnet_clack', 'metal_drop', { vol: .6 });
    if (e) {
      S.pose(e, 'hurt');
      S.fx('burst', { x: e.x, y: e.y - 22, n: 18, colours: ['#d8d0b8', '#8c8478'] });
      S.shake(3, .3);
      await S.wait(.25);
      S.pose(e, 'down');
    }
    await S.title('saiki');
    await S.say('mariah', '怎么可能……把我的磁力反过来……', e ? { actor: e } : {});
    for (const a of G.world.stage.actors) if (a.cid === 'prop:metal_junk' && String(a.id).indexOf('c9_junk') === 0) a.remove = true;
    if (e) e.remove = true;
    await lines(S, [['joseph', '……两个大男人把一位女士夹在中间……这一幕，可千万不能让荷莉看见。'],
      ['avdol', '……乔斯达先生，请先把你身上的罐头拿下来。'],
      ['joseph', '脚终于听使唤了！']]);
  }

  // ================================================================ 9-16 影子（同一时间）
  async function shadowScare(S) {
    calmStands();
    // 分头：卢克索组只剩承太郎、波鲁纳雷夫、伊奇
    S.party(['jotaro', 'polnareff', 'iggy'], { leader: 'jotaro' });
    for (const a of G.party.members) { a.visible = true; a.alpha = 1; a.scale = 1; a.hold = false; a.speed = kidSafeSpeed(a); }
    const washer = LT('washer'), door = LT('house_door');
    await S.setStage('luxor_ch9', { x: washer[0] - 160, y: footY('luxor_ch9', 164), music: 'tension' });
    // 承太郎 @washer−80、波鲁纳雷夫 −50（走在前面）、伊奇 −100
    const y = footY('luxor_ch9', washer[1]);
    for (const [cid, dx, dy] of [['jotaro', -80, 0], ['polnareff', -50, 0], ['iggy', -100, 3]]) place(S, cid, washer[0] + dx, y + dy, 1);
    // 擦窗工人在 @washer，背对着阳光（光从右边来，影子往左拉得很长）
    const al = S.actor('c9_washer');
    if (al) { al.x = washer[0]; al.y = y; al.facing = 1; al.talk = null; al.standReact = false; al.visible = true; }
    const sh = pixelOnce('c9_longshadow', P => {
      const x = Math.round(washer[0] - (G.cam.x || 0)), yy = Math.round(y - (G.cam.y || 0));
      if (!G.drawSethShadow?.(P, x, yy, -1, G.clk.ui, 'idle')) px.poly(P, [[x - 6, yy], [x + 6, yy], [x - 90, yy + 3], [x - 84, yy - 2]], '#16101e', .5);
    });
    S.camera(washer[0] - 80);
    await S.say(null, '同一时间——');
    await S.say('polnareff', '乔斯达先生他们不会有事吧……喂，大叔，让一让！');
    S.camera(null);
    // 一脚踩进影子里：倒卷 + 画面横向抖 + 去色
    snd('rewind', 'time_resume', { vol: .7 });
    S.filter('gray', .7, { dur: .3 });
    S.shake(3, .3);
    await S.wait(.35);
    // 波鲁纳雷夫变成小孩
    const po = S.actor('polnareff');
    const px0 = po ? po.x : washer[0] - 50;
    if (po) { po.visible = false; po.follow = null; }
    const kid = S.spawn('polnareff_kid', px0, y + 2, { id: 'c9_kid_intro', team: 'npc', name: '波鲁纳雷夫' });
    kid.facing = 1; kid.standReact = false; kid.talk = null;
    S.pose(kid, 'shock', { freeze: 0 });
    await S.wait(.2);
    await S.say('polnareff_kid', '……咦？我的声音怎么……？！', { name: '波鲁纳雷夫', actor: kid });
    S.unpose(kid);
    if (al) { al.facing = -1; al.speed = 30; }
    await S.say('alessi', '了、了不起哟……小孩子，最可爱了。', { name: '擦窗工人', actor: al });
    if (al) al.facing = 1;
    S.nameCard('alessi');
    await S.title('god_seth');
    await S.say('polnareff_kid', '哇啊啊啊！', { name: '波鲁纳雷夫', actor: kid });
    S.filter(null);
    // 往右跑进民宅的门，跑到门口渐隐
    if (sh) { sh.hidden = true; W.stage.props = W.stage.props.filter(q => q !== sh); }
    S.walk(kid, door[0], footY('luxor_ch9', door[1]), { speed: 120, anim: 'run' }).catch(G.cancelIgnore);
    await S.animate(.75, k => { kid.alpha = 1 - Math.max(0, (k - .7) / .3); });
    kid.remove = true;
    // 承太郎追上去的时候也踩进了影子
    await S.say('jotaro', '波鲁纳雷夫！');
    snd('rewind', 'time_resume', { vol: .7 }); S.shake(3, .3); S.filter('gray', .7, { dur: .3 });
    await S.wait(.4);
    S.filter(null);
    const jt = S.actor('jotaro');
    if (jt) { jt.visible = false; jt.follow = null; }
    if (al) al.remove = true;
    S.mark('b20a_seth');
  }
  // 藏身点（框 = 家具的框，画砍痕 / 帽子尖用）
  //   顺序照第9章自动测试的 HIDE_ORDER（wardrobe / aquarium / bed / curtain / crate / cupboard）：
  //   testHint.search 是这里的下标，测试器按 HIDE_ORDER[search] 走到“阿莱西正在搜的那一处”，顺序不一致就站错地方。
  function hides() {
    return [
      { key: 'wardrobe', name: '衣柜', x: LH('hide_wardrobe')[0] },
      { key: 'aquarium', name: '鱼缸', x: LH('hide_aquarium')[0] },
      { key: 'bed', name: '床底', x: LH('hide_bed')[0] },
      { key: 'curtain', name: '窗帘', x: LH('hide_curtain')[0] },
      { key: 'crate', name: '木箱', x: LH('hide_crate')[0] },
      { key: 'cupboard', name: '橱柜', x: LH('hide_cupboard')[0] },
    ];
  }

  Object.assign(P, {
    socketScare, fightBast, shadowScare, hides,
  });
})();
