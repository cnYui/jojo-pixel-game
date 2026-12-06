// world.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_world || (window.JOJO_PARTS.engine_world = { links: [] });
  const {
    G, clamp, ev, T, frozenOf, sBusy, uiBlocking, run, Actor, Stage,
  } = P;

  const W = (G.world = {
    stage: null, player: null, free: false, combat: false, focus: null, near: null, insert: null, cine: null, slow: 1,
    maxTokens: 2, anims: [], ticks: [], shots: [], hazards: [], fightT: 0, fight: null, zoom: null,
    _az: null, _ambient: null,

    // o = { player, x, y, facing, carry: [Actor], music: false, ambient: false }
    setStage(def, o = {}) {
      if (typeof def === 'string') {
        const d = G.STAGES[def];
        if (!d) { ev('stage_missing', { id: def }); def = { id: def, bg: null }; } else def = d;
      }
      const st = new Stage(def);
      this.stage = st;
      this.shots = [];
      this.hazards = [];
      if (G.fx && G.fx.clear) G.fx.clear();
      this.near = null;
      this.focus = null;
      this._az = null;
      const p = o.player || this.player;
      if (p) {
        if (o.x != null) p.x = o.x;
        p.x = clamp(p.x, st.x0 + 8, st.x1 - 8);
        p.y = clamp(o.y != null ? o.y : p.y, st.yMin, st.yMax);
        p.z = 0; p.vx = 0; p.vy = 0; p.vz = 0; p.state = 'idle'; p.follow = null;
        if (o.facing) p.facing = o.facing;
        st.add(p);
        this.player = p;
      }
      for (const n of def.npcs || []) {
        if (n.cond && !n.cond()) continue;
        const a = new Actor(n.cid, n.x, n.y, Object.assign({}, n, { team: n.team || 'npc' }));
        if (n.anim) a.play(n.anim);
        st.add(a);
      }
      for (const b of def.props || []) {
        if (b.type !== 'breakable') continue;
        const a = new Actor('prop:' + (b.sprite || b.id), b.x, b.y, {
          id: b.id, team: 'object', hp: b.hp || 30, shadow: false, breakable: b, z: b.z || 0, noTurn: true,
          standReact: false, bodyW: b.w ? b.w / 2 : 8,
        });
        a.frozen = (b.frames || [0, 1])[0];
        st.add(a);
      }
      const carry = o.carry || (G.party && G.party.carryList ? G.party.carryList() : []);
      carry.forEach((a, i) => {
        if (a === p) return;
        a.script = null; a.state = 'idle'; a.z = 0; a.vx = 0; a.vy = 0; a.remove = false; a.hold = false;
        if (p) {
          a.x = clamp(p.x - (p.facing || 1) * (22 + i * 22), st.x0 + 8, st.x1 - 8);
          a.y = clamp(p.y + [-3, 3, -5, 5, 0][i % 5], st.yMin, st.yMax);
          a.facing = p.facing;
        }
        a.play(a.idleAnim);
        st.add(a);
      });
      for (const a of st.actors) if (a.stand) a.stand.hide();
      if (G.audio) {
        if (o.music !== false && def.music && G.audio.music) G.audio.music(def.music);
        if (o.ambient !== false) {
          if (this._ambient && this._ambient.stop) { this._ambient.stop(0.3); this._ambient = null; }
          if (def.ambient && G.audio.loop) {
            const am = typeof def.ambient === 'string' ? { name: def.ambient } : def.ambient;
            this._ambient = G.audio.loop(am.name, { vol: am.vol == null ? 0.4 : am.vol });
          }
        }
      }
      if (G.party && G.party.rebuildFollow) G.party.rebuildFollow();
      this.snapCamera();
      return st;
    },
    enemies() { return this.stage ? this.stage.actors.filter((a) => a.team === 'enemy' && !a.dead && !a.remove) : []; },
    allies() { return this.stage ? this.stage.actors.filter((a) => a.team === 'ally' && !a.remove) : []; },
    npcs() { return this.stage ? this.stage.actors.filter((a) => a.team === 'npc' && !a.remove) : []; },
    objects() { return this.stage ? this.stage.actors.filter((a) => a.team === 'object' && !a.remove) : []; },
    members() {
      const st = this.stage;
      if (!st || !G.party) return [];
      return G.party.members.filter((m) => !m.remove && st.actors.indexOf(m) >= 0);
    },
    tokens() { return this.enemies().filter((e) => e.state === 'windup' || e.state === 'attack' || e.state === 'charge').length; },

    // 夹纵深带、场地边界、障碍（同银魂 world.js:192-209）；rootT > 0 的人不动
    move(a, dx, dy, free = false) {
      if (a.rootT > 0) return;
      const st = this.stage;
      if (!st) { a.x += dx; a.y += dy; return; }
      let nx = a.x + dx;
      let ny = clamp(a.y + dy, st.yMin, st.yMax);
      // 自由跟随只绕过战斗锁，仍受地图边缘约束。
      if (free) nx = clamp(nx, st.x0 + 8, st.x1 - 8);
      if (!free) {
        const [lo, hi] = st.bounds();
        if (a.x >= lo && a.x <= hi) nx = clamp(nx, lo, hi);
        else if (a.x < lo) nx = Math.max(nx, a.x);
        else nx = Math.min(nx, a.x);
      }
      for (const ob of st.obstacles) {
        if (nx > ob.x0 && nx < ob.x1 && ny > ob.y0 && ny < ob.y1) {
          const wasX = a.x > ob.x0 && a.x < ob.x1, wasY = a.y > ob.y0 && a.y < ob.y1;
          if (!wasX) nx = a.x; else if (!wasY) ny = a.y; else { nx = a.x; ny = a.y; }
        }
      }
      a.x = nx; a.y = ny;
    },

    // ---------------- 每帧（技术约定 §4.11.3 的顺序）
    update(dt) {
      const st = this.stage;
      if (!st) return;
      const tm = T();
      // 1
      st.t += dt * (tm && tm.flowScale ? tm.flowScale() : 1);
      // anims / ticks：回调里新挂上的（比如战斗 tick 里起了一段 S.animate）要留下。
      //   直接 this.ticks = this.ticks.filter(...) 的话，回调里 push 进旧数组的那条会被 filter 的结果覆盖掉，
      //   等它的 await 就永远不回来（第四部序2 钻嘴演出卡死就是这个）。所以先把这一批拿出来跑，跑完再接上新来的
      if (this.anims.length) {
        const cur = this.anims;
        this.anims = [];
        const keep = cur.filter((an) => {
          an.t += dt;
          const k = Math.min(1, an.t / an.dur);
          an.fn(k, dt);
          if (k >= 1) { if (an.res) an.res(); return false; }
          return true;
        });
        this.anims = keep.concat(this.anims);
      }
      if (this.combat && !this.cine) this.fightT += dt;
      if (this.ticks.length) {
        const cur = this.ticks;
        this.ticks = [];
        const keep = cur.filter((fn) => !fn(dt));
        this.ticks = keep.concat(this.ticks);
      }
      // 2
      if (tm && tm.update) tm.update(dt);
      // 3
      if (G.party && G.party.update) G.party.update(dt);
      // 4
      const p = this.player, C = G.combat || {}, paused = new Set();
      for (const a of st.actors) {
        if (a.remove) continue;
        // 时停和局部顿帧暂停个人计时，避免恢复时无敌或控制效果已经耗尽。
        if (frozenOf(a) || this.fight?.data.tech?.trance?.e === a) { paused.add(a); continue; }
        if (a.stopT > 0) { a.stopT = Math.max(0, a.stopT - dt); paused.add(a); continue; }
        if (a.flash > 0) a.flash = Math.max(0, a.flash - dt * 7);
        if (a.invuln > 0) a.invuln = Math.max(0, a.invuln - dt);
        if (a.iframe > 0) a.iframe = Math.max(0, a.iframe - dt);
        if (a.dodgeCd > 0) a.dodgeCd = Math.max(0, a.dodgeCd - dt);
        if (a.emote && typeof a.emote.t === 'number') { a.emote.t -= dt; if (a.emote.t <= 0) a.emote = null; }
        if (a.rootT > 0) { a.rootT = Math.max(0, a.rootT - dt); if (a.rootT <= 0) a.rootBy = null; }
        if (a.stunT > 0) a.stunT = Math.max(0, a.stunT - dt);
        if (a.rootImmuneT > 0) a.rootImmuneT = Math.max(0, a.rootImmuneT - dt);
        if (a.breakT > 0) a.breakT = Math.max(0, a.breakT - dt);
        if (a.nextMulT > 0) { a.nextMulT = Math.max(0, a.nextMulT - dt); if (a.nextMulT <= 0) a.nextMul = 1; }
        this._burn(a);
        const da = dt * a.slowK * (a.team === 'enemy' ? this.slow : 1);
        a.animT += da; a.stateT += da; a.ownT += da;
        if (a.fly && a.state !== 'launched' && a.state !== 'down' && a.state !== 'dead' && !a.script) {
          a.z = a.fly.z + Math.round(Math.sin(a.ownT * 2.4) * (a.fly.bob || 0));
        }
        this._ghost(a);
        if (a.script) a.script(da);
        else if (a === p) { if (C.updatePlayer) C.updatePlayer(a, da); }
        else if (a.team === 'ally') { if (C.updateAlly) C.updateAlly(a, da); }
        else if (a.team === 'enemy') { if (C.updateEnemy) C.updateEnemy(a, da); }
        else if (a.follow) { if (G.party && G.party.updateFollow) G.party.updateFollow(a, da); }
        else if (!a.hold && a.anim !== a.idleAnim && a.animDone()) a.play(a.idleAnim);
      }
      // 5 替身（读本体这一帧的新位置）
      // stopT 归零的这一逻辑步仍被冻结，替身必须与本体同时恢复。
      for (const a of st.actors) if (a.stand && !a.remove && !paused.has(a)) a.stand.update(dt);
      // 6 敌人互相推开
      const es = this.enemies();
      for (let i = 0; i < es.length; i++) {
        for (let j = i + 1; j < es.length; j++) {
          const a = es[i], b = es[j];
          if (Math.abs(a.x - b.x) < 12 && Math.abs(a.y - b.y) < 6) {
            const s = a.x < b.x ? -1 : 1;
            // 冻结者不被碰撞挪动，仍可动的一方独自让开。
            if (!paused.has(a)) this.move(a, s * 20 * dt * (paused.has(b) ? 2 : 1), 0);
            if (!paused.has(b)) this.move(b, -s * 20 * dt * (paused.has(a) ? 2 : 1), 0);
          }
        }
      }
      if (st.actors.some((a) => a.remove)) st.actors = st.actors.filter((a) => !a.remove);
      // 7
      if (C.updateShots) C.updateShots(dt);
      if (C.updateHazards) C.updateHazards(dt);
      // 8 自由走动：触发区 → 互动（E）→ 替身调查（U）
      this.near = null;
      if (p && this.free && !sBusy() && !this.combat && p.state !== 'down' && !uiBlocking()) {
        for (const tr of st.triggers) {
          if (tr.fired) continue;
          if (tr.cond && !tr.cond()) continue;
          const inX = p.x >= tr.x0 && p.x <= tr.x1;
          const inY = tr.y0 == null || (p.y >= tr.y0 && p.y <= tr.y1);
          if (inX && inY) { if (tr.once !== false) tr.fired = true; run(tr.run); break; }
        }
        if (!sBusy()) {
          const I = G.input;
          this.near = this.findNear();
          if (this.near && I && (I.okHit ? I.okHit() : I.hit && I.hit('ok'))) {
            if (I.consumeOk) I.consumeOk();
            const n = this.near;
            if (n.actor) {
              const a = n.actor;
              p.facing = a.x > p.x ? 1 : -1;
              run(async (S) => {
                const old = a.facing;
                if (!a.noTurn) a.facing = p.x > a.x ? 1 : -1;
                S.talker = a;
                try { await a.talk(S, a); } finally { S.talker = null; }
                if (!a.noTurn && !a.remove && !a.follow) a.facing = old;
              });
            } else {
              const h = n.hot;
              run((S) => h.use(S, h, p));
            }
          } else if (I && I.take && I.take('special', 0.15)) {
            if (G.party && G.party.investigate) G.party.investigate();
          }
        }
      }
      // 9
      if (G.fx && G.fx.prune) G.fx.prune();
      this.updateCamera(dt);
    },
  });

  Object.assign(P, {
    W,
  });
})();
