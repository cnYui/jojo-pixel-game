// 第 1 战 灰塔：敌人配置和 AI；招式数值在 src/data/moves/tower-gray.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const M = G.MOVES;
  const K = G.KITS;

  function towerFlit(e, dt, ctx, m) {
    m.flitT = (m.flitT || 0) - dt;
    const p = G.world.player;
    const st = G.world.stage;
    if (m.flitT <= 0 || !m.goal) {
      m.flitT = f(30);
      const cx = p ? p.x : e.x;
      const ar = ctx ? ctx.spec.arena : [st.x0, st.x1];
      m.goal = [G.clamp(cx + G.rand(-80, 80), ar[0] + 8, ar[1] - 8), G.rand(st.yMin + 1, st.yMax - 1)];
    }
    const dx = m.goal[0] - e.x, dy = m.goal[1] - e.y, d = Math.hypot(dx, dy);
    if (d > 1) {
      const sp = Math.min(e.speed, d * 6) * dt;
      e.x += (dx / d) * sp; e.y = G.clamp(e.y + (dy / d) * sp * 0.6, st.yMin, st.yMax);
      e.facing = dx > 0 ? 1 : -1;
    }
  }
  K.e_towergray_a = {
    hp: 300, speed: 240, moves: ['TG_NEEDLE'], koStyle: 'none', bodyW: 3, fly: { z: 24, bob: 6 }, pivot: 'center', idle: 'idle',
    evadeWord: '它躲开了！',
    dmgMul: () => 0,
    onHitBy(e) { return 'evade'; },
    brain(e, dt, ctx) {
      const m = e.mem, p = G.world.player;
      if (!p) return true;
      const th = G.AI.threat(e, p);
      if (th >= 0 && th <= f(6) && (m.blinkCd || 0) <= 0) {   // 判定碰到它之前 6f：瞬移 12 px +「它躲开了！」
        const dir = Math.random() < 0.5 ? -1 : 1;
        G.AI.blink(e, e.x + dir * 12 + (p.facing * 10), e.y + G.rand(-4, 4), { word: e.evadeWord });
        m.blinkCd = f(8);
        return true;
      }
      m.blinkCd = (m.blinkCd || 0) - dt;
      if (e.state !== 'idle' && e.state !== 'walk') return false;
      towerFlit(e, dt, ctx, m);
      if (e.cool <= 0 && G.combat.tokens() < 2) {
        const id = G.AI.pickMove(e, ctx);
        if (id) { G.AI.tele(e, id); e.cool = G.rand(0.8, 1.4); }
      }
      return true;
    },
  };
  // 段 B 的规则（真人试玩后定的数值，规划 §5.2.2 的意思不变）：
  //   · 平时在过道上空高飞（z 24），触须网藏在座椅下面够不着它；只有扑向乘客（红线预警 → 俯冲）和刺花京院时飞低，才会撞进网里
  //   · 缠住 2 s（规划 45f 太短，真人看到“缠住了！”再出手已经挣脱）：掉到过道地面挣扎，这时攻击全部命中；
  //     每缠住一次给花京院 +20 能量，攒满后趁缠住放绿宝石水花（原著：触须网里的近距离水花）
  //   · 挣脱后 1 s 内不再被网缠住
  K.e_towergray = {
    hp: 300, poiseMax: 0, speed: 240, moves: ['TG_NEEDLE_B'], koStyle: 'none', bodyW: 3, fly: { z: 24, bob: 6 }, pivot: 'center',
    idle: 'idle', evadeWord: '它躲开了！',
    rootTime: f(120), rootBonus: 20,
    // 没被缠住时所有攻击都躲开；「它躲开了！」0.8 s 最多冒一次（一把宝石 3 颗，每颗都冒字会叠成一团看不清）
    onHitBy(e, att, move, info) {
      if (e.rootT > 0) return null;
      const now = G.clk.world, show = now - (e.mem.evadeShown == null ? -9 : e.mem.evadeShown) > 0.8;
      if (show) e.mem.evadeShown = now;
      e.evadeWord = show ? '它躲开了！' : null;
      return 'evade';
    },
    targetPick(e, ctx) {
      const vs = G.world.allies().filter((a) => a.vip && a.state !== 'down');
      return vs.length ? vs : null;
    },
    brain(e, dt, ctx) {
      const m = e.mem, K0 = K.e_towergray;
      const W = G.world, p = W.player;
      if (!m.buzz && G.audio.loop) { m.buzz = G.audio.loop('insect_buzz_loop', { vol: 0.35 }); }
      // 刚被缠住：缠住 2 s、掉到过道地面（x, 160）挣扎；挣脱后 60f 内网不再缠
      if (e.rootT > 0) {
        if (!m.rooted) {
          m.rooted = true; e.rootT = Math.max(e.rootT, K0.rootTime); e.rootImmuneT = e.rootT + f(60);
          e.atk = null; e.tele = null; m.dash = null; e.ghostOn = false;
          e.state = 'x_tangled'; e.stateT = 0; m.flyZ = 24;
          if (e.fly) e.fly = Object.assign({}, e.fly, { z: 0, bob: 0 });
          e.y = G.clamp(160, W.stage.yMin, W.stage.yMax);
          e.frozen = 0;
          if (m.buzz) m.buzz.setRate(0.8);
          if (p) G.combat.gainEnergy(p, K0.rootBonus, 'net');
          // 缠绕的丝线由剧情在地图像素层画（ch01 drawNets）；拟声字用现成的法皇绿「ギュルッ」
          G.uifx.sfx('ギュルッ', e, { jitter: 1.5 });
          G.audio.sfx('hiero_tentacle', { vol: 0.8 });
          m.catches = (m.catches || 0) + 1;
          if (ctx) ctx.emit('netCatch', { e, n: m.catches });
        }
        e.x += Math.floor(e.stateT * 10) % 2 ? 1 : -1;   // 每 6f 抖 1 px
        return true;
      }
      if (m.rooted) {
        m.rooted = false; e.frozen = null; e.state = 'idle'; e.play(e.idleAnim || 'idle');
        if (m.buzz) m.buzz.setRate(1.0);
      }
      // 平时高飞：网够不着（rootImmuneT 每帧续一点；预警和俯冲时 brain 不在这条路上，免疫两帧内自然消掉）
      const flying = e.state === 'idle' || e.state === 'walk' || (e.state === 'hurt' && m.stunnedFly);
      if (flying) {
        e.rootImmuneT = Math.max(e.rootImmuneT || 0, f(3));
        if (e.fly && e.fly.z !== 24) e.fly = Object.assign({}, e.fly, { z: 24, bob: 6 });
      }
      if (e.state === 'hurt' && m.stunnedFly) { if (e.stunT <= 0) { m.stunnedFly = false; e.state = 'idle'; } return true; }
      if (e.state !== 'idle' && e.state !== 'walk') return false;
      towerFlit(e, dt, ctx, m);
      m.diveT = (m.diveT == null ? (ctx && ctx.data.firstDiveAt != null ? ctx.data.firstDiveAt : 2.5) : m.diveT) - dt;
      const tokens = G.combat.tokens();
      if (m.diveT <= 0 && tokens < 2) {
        const vs = W.allies().filter((a) => a.vip && a.state !== 'down');
        if (vs.length) {
          let tg, id = 'TG_DIVE';
          if (!m.firstDone) {   // 开场第一次：红线固定穿过过道 x 220–300（挑离 260 最近的乘客，从过道前侧飞过去）
            m.firstDone = true; id = 'TG_DIVE_FIRST';
            tg = vs.reduce((b, v) => (Math.abs(v.x - 260) < Math.abs(b.x - 260) ? v : b));
            e.x = G.clamp(tg.x + 70, W.stage.x0 + 10, W.stage.x1 - 10); e.y = W.stage.yMax - 1;
          } else {
            // 之后扑离它最近的三个乘客之一：红线总在花京院附近，走得过去
            const near = vs.slice().sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x)).slice(0, 3);
            tg = G.pick(near);
          }
          const yh = tg.y, x1 = tg.x;
          const cx = (e.x + x1) / 2 + G.rand(-20, 20), cy = Math.max(e.y, W.stage.yMax) + 6;
          m.divePath = [[e.x, e.y], [cx, cy], [x1, yh]];
          m.diveTarget = tg;
          G.AI.tele(e, id, { target: tg });
          if (e.fly) e.fly = Object.assign({}, e.fly, { z: 10, bob: 2 });   // 飞低：撞得进网
          if (m.buzz) { m.buzz.setRate(1.0); m.rateUp = 0; }
          m.diveT = f(270);
          return true;
        }
      }
      // 针：只刺 48 px 内的花京院
      if (p && e.cool <= 0 && tokens < 2 && !(e.moveCd.TG_NEEDLE_B > 0) && M.TG_NEEDLE_B.cond(e)) {
        G.AI.tele(e, 'TG_NEEDLE_B', { target: p });
        if (e.fly) e.fly = Object.assign({}, e.fly, { z: 14, bob: 2 });
        e.cool = G.rand(0.8, 1.4);
      }
      return true;
    },
    onWarnTick(e, u) { if (e.mem.buzz && e.tele && /^TG_DIVE/.test(e.tele.move)) e.mem.buzz.setRate(1.0 + 0.5 * u); },
  };
})();
