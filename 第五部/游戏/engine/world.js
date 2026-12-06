// world.js 按顺序拆成 3 份，这是第 3 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_world || (window.JOJO_PARTS.engine_world = { links: [] });
  const {
    G, clamp, ev, now, T, frozenOf, overOn, sBusy, run, FROZEN_OUTLINE, GHOST_LIFE, shadowCanvas,
    drawProp, ghostLast, burnFx, reactT, items, W,
  } = P;

  Object.assign(W, {
    _ghost(a) {
      if (a.ghostOn) {
        const last = ghostLast.get(a);
        if (last == null || a.ownT - last >= 1 / 30 || a.ownT < last) {
          ghostLast.set(a, a.ownT);
          a.ghosts.push({ x: a.x, y: a.y, z: a.z, anim: a.anim, frame: a.frameIndex(), facing: a.facing, skin: a.skin, scale: a.scale, t: a.ownT });
          if (a.ghosts.length > 4) a.ghosts.shift();
        }
      }
      if (a.ghosts.length) {
        while (a.ghosts.length && a.ownT - a.ghosts[0].t >= GHOST_LIFE) a.ghosts.shift();
      }
    },
    // 燃烧：按 world 时钟每 tick 秒掉一次（combat 有 burnTick 就交给它），身上挂一个 fire 实例
    _burn(a) {
      const b = a.burn, t = now();
      let inst = burnFx.get(a);
      if (b) {
        if (t >= (b.until == null ? Infinity : b.until)) a.burn = null;
        else {
          const tick = b.tick || 0.5;
          if (b._next == null) b._next = t + tick;
          if (t >= b._next) {
            b._next += tick;
            const dmg = Math.max(1, Math.round((b.dps || 4) * tick));
            if (G.combat && G.combat.burnTick) G.combat.burnTick(a, dmg);
            else if (!a.dead) {
              a.hp = Math.max(a.minHp || 0, a.hp - dmg);
              a.flash = Math.max(a.flash, 0.5);
              if (a.hp <= 0 && G.combat && G.combat.ko) G.combat.ko(a, null);
            }
          }
          if (!inst && G.fx && G.fx.spawn) {
            inst = G.fx.spawn('fire', { x: a.x, y: a.y, w: 8, h: 10 }, { follow: a, dy: -Math.round(a.topPx() * a.scale * 0.35), tag: 'burn' });
            if (inst) burnFx.set(a, inst);
          }
        }
      }
      if (!a.burn && inst) { if (G.fx && G.fx.kill) G.fx.kill(inst); burnFx.delete(a); }
    },

    // ---------------- 互动
    findNear() {
      const p = this.player, st = this.stage;
      if (!p || !st) return null;
      let best = null, bd = 1e9;
      for (const a of st.actors) {
        if (a === p || !a.talk || a.remove || !a.visible || a.team === 'enemy') continue;
        const dx = Math.abs(a.x - p.x), dy = Math.abs(a.y - p.y);
        if (dx < 26 && dy < a.talkRy && dx + dy * 1.5 < bd) {
          bd = dx + dy * 1.5;
          best = { actor: a, label: a.label || a.name, x: a.x, top: a.headY() };
        }
      }
      for (const h of st.hotspots) {
        if (!h.use || h.hidden || (h.cond && !h.cond())) continue;
        const dx = Math.abs(h.x - p.x), dy = Math.abs(h.y - p.y);
        if (dx < (h.r || 18) && dy < (h.ry || 22) && dx + dy * 1.5 < bd) {
          bd = dx + dy * 1.5;
          best = { hot: h, label: h.label, x: h.lx == null ? h.x : h.lx, top: h.ly == null ? h.y - 40 : h.ly };
        }
      }
      return best;
    },
    // 替身调查的目标：队长周围（半径 h.r × 1.6）最近的、tags 和 G.LOOK[队长].tags 有交集、cond 成立的调查点
    findLook() {
      const p = this.player, st = this.stage;
      if (!p || !st) return null;
      const L = G.LOOK && G.LOOK[p.cid];
      const tags = (L && L.tags) || [];
      if (!tags.length) return null;
      let best = null, bd = 1e9;
      for (const h of st.hotspots) {
        if (!h.tags || !h.tags.length || h.hidden || (h.cond && !h.cond())) continue;
        if (!h.tags.some((tg) => tags.indexOf(tg) >= 0)) continue;
        const dx = Math.abs(h.x - p.x), dy = Math.abs(h.y - p.y);
        if (dx <= (h.r || 18) * 1.6 && dy <= (h.ry || 22) * 1.6 && dx + dy * 1.5 < bd) { bd = dx + dy * 1.5; best = h; }
      }
      return best;
    },
    // 队长自由走动时亮替身：搭话范围 ×1.5 内最近的 NPC 反应（onStand → G.LOOK.onStandDefault；同一个 NPC 10 s 内只一次）
    standReact(leader) {
      const st = this.stage;
      leader = leader || this.player;
      if (!st || !leader || !this.free || this.combat || sBusy()) return false;
      const t = now();
      let best = null, bd = 1e9;
      for (const a of st.actors) {
        if (a === leader || a.team !== 'npc' || a.remove || !a.visible || a.standReact === false) continue;
        if (G.party && G.party.members.indexOf(a) >= 0) continue;
        const dx = Math.abs(a.x - leader.x), dy = Math.abs(a.y - leader.y);
        if (dx >= 26 * 1.5 || dy >= a.talkRy * 1.5) continue;
        const last = reactT.get(a);
        if (last != null && t - last < 10) continue;
        if (!a.onStand && !(G.LOOK && G.LOOK.onStandDefault)) continue;
        if (dx + dy * 1.5 < bd) { bd = dx + dy * 1.5; best = a; }
      }
      // 调查点也可以写 onStand（J 亮替身 = “恶灵”伸手去碰它）：范围同 U 调查（半径 ×1.6），比最近的 NPC 更近就选它
      let bh = null, bhd = 1e9;
      for (const h of st.hotspots) {
        if (!h.onStand || h.hidden || (h.cond && !h.cond())) continue;
        const dx = Math.abs(h.x - leader.x), dy = Math.abs(h.y - leader.y);
        if (dx > (h.r || 18) * 1.6 || dy > (h.ry || 22) * 1.6) continue;
        const last = reactT.get(h);
        if (last != null && t - last < 2) continue;
        if (dx + dy * 1.5 < bhd) { bhd = dx + dy * 1.5; bh = h; }
      }
      if (bh && (!best || bhd < bd)) {
        reactT.set(bh, t);
        ev('stand_react', { id: bh.id });
        run((S) => bh.onStand(S, bh, leader));
        return true;
      }
      if (!best) return false;
      reactT.set(best, t);
      const a = best;
      ev('stand_react', { id: a.id });
      if (a.onStand) run((S) => a.onStand(S, a, leader));
      else run((S) => G.LOOK.onStandDefault(S, a, leader));
      return true;
    },

    // ---------------- 镜头（§2.6）
    snapCamera() { this.updateCamera(1, true); },
    updateCamera(dt, snap) {
      const st = this.stage;
      if (!st) return;
      const w = G.W || 320, p = this.player;
      let lo = st.lock ? st.lock.x0 : st.x0;
      let hi = Math.max(lo, (st.lock ? st.lock.x1 : st.x1) - w);
      let target, rate = 6;
      if (st.camTarget != null) target = st.camTarget;
      else if (this.focus) target = this.focus.x - w / 2;
      else if (this.combat && p) {
        rate = 4;
        let e = null, bd = 1e9;
        for (const a of this.enemies()) {
          if (a.untargetable || !a.visible) continue;
          const d = Math.abs(a.x - p.x) + Math.abs(a.y - p.y);
          if (d < bd) { bd = d; e = a; }
        }
        target = e ? (p.x + e.x) / 2 - w / 2 : p.x - w / 2;
        target = clamp(target, p.x - 0.8 * w, p.x - 0.2 * w);   // 操作角色留在屏幕中间 60% 以内
        const ar = this.fight && this.fight.spec && this.fight.spec.arena;
        if (ar) {
          // 场地比一屏窄：镜头对准场地中心，只按地图本来的范围夹取（战斗把 st.x0 改成了 ar[0]，按它夹取镜头会被推到 ar[0]：
          //   单屏地图的背景不动、人物却整体左移 ar[0] 像素——序1 牢房里承太郎跑进墙里、阿布德尔像站在牢里）
          if (ar[1] - ar[0] <= w) {
            const c = (ar[0] + ar[1]) / 2 - w / 2, m0 = st.lock ? st.lock.x0 : st.mapX0 != null ? st.mapX0 : lo;
            const m1 = st.lock ? st.lock.x1 : st.mapX1 != null ? st.mapX1 : lo + w;
            lo = hi = clamp(c, m0, Math.max(m0, m1 - w));
          }
          else { lo = Math.max(lo, ar[0]); hi = Math.max(lo, Math.min(hi, ar[1] - w)); }
        }
      } else if (p) target = p.x - w / 2 + (p.facing || 1) * 12;
      else target = st.camX;
      target = clamp(target, lo, hi);
      st.camX = snap ? target : st.camX + (target - st.camX) * Math.min(1, dt * rate);
      // W6 招牌大招：预警开始推到 1.3（0.2 s），到这一招收招完再 0.2 s 拉回
      let want = null;
      if (this.combat) {
        for (const e of this.enemies()) {
          const tier = (e.tele && e.tele.tier) || (e.atk && e.atk.warn && e.atk.warn.tier);
          if (tier === 'W6') { want = e; break; }
        }
      }
      const az = this._az || (this._az = { k: 1, x: 160, y: 90 });
      if (want) { az.x = want.x; az.y = want.y - want.z - want.topPx() * want.scale * 0.6; }
      const kt = want ? 1.3 : 1, step = (snap ? 1 : dt) * 1.5;
      az.k += clamp(kt - az.k, -step, step);
      if (G.cam) {
        G.cam.x = Math.round(st.camX);
        G.cam.y = Math.round(st.camY || 0);
        G.cam.zoom = this.zoom ? this.zoom : az.k > 1.001 ? { k: az.k, x: az.x, y: az.y } : null;
      }
    },

    // ---------------- 画（canvas pass，§2.5 ①）
    _collect(g, camX, camY, filter, over) {
      const st = this.stage;
      items.length = 0;
      let n = 0;
      const push = (y, k, o) => { items.push({ y, k, o, n: n++ }); };
      if (!over) for (const p of st.props) if (!p.hidden && p.type !== 'pixel' && !(p.cond && !p.cond())) push(p.depth == null ? p.y : p.depth, 0, p);
      // 地图写了 fgDepth：前景（拘留所铁栏）按这条脚底线参与纵深排序，线后面（牢里）的人被挡、线前面（走廊）的人画在上面
      if (!over && st.def.fgDepth != null && st.bg.fg.length) push(st.def.fgDepth, 5, null);
      for (const a of st.actors) {
        if (a.remove || !a.visible) continue;
        if (!filter(a)) continue;
        push(a.y, 1, a);
        if (a.stand && a.stand.visible) push(a.y + a.stand.depth, 2, a.stand);
        if (a.ghosts.length) push(a.y - 0.1, 3, a);
      }
      if (!over) for (const s of this.shots) if (s && (s.kind === 'img' || (s.image && s.kind !== 'px'))) push((s.y || 0) + 0.5, 4, s);
      items.sort((a, b) => a.y - b.y || a.n - b.n);
      const tm = T();
      const stopped = !!(tm && tm.active && tm.phase === 'stopped');
      for (const it of items) {
        if (it.k === 1) {
          const a = it.o;
          a.draw(g, camX, camY, { ghosts: false, outline: stopped && frozenOf(a) ? FROZEN_OUTLINE : null });
        } else if (it.k === 2) it.o.draw(g, camX, camY, stopped && frozenOf(it.o.owner) ? { outline: FROZEN_OUTLINE } : undefined);
        else if (it.k === 3) it.o.drawGhosts(g, camX, camY);
        else if (it.k === 4) { if (G.combat && G.combat.drawShot) G.combat.drawShot(g, it.o, camX, camY); }
        else if (it.k === 5) st.bg.drawFg(g, camX, st.t, st);
        else drawProp(g, it.o, camX, camY, this.stage.t);
      }
      items.length = 0;
    },
    draw(g) {
      const ins = this.insert;
      if (ins) {
        const t = (G.clk ? G.clk[ins.clock || 'ui'] : 0) - (ins.t0 || 0);
        if (ins.draw) ins.draw(g, t);
        return;
      }
      const st = this.stage;
      if (!st) return;
      const camX = G.cam ? G.cam.x | 0 : Math.round(st.camX), camY = G.cam ? G.cam.y | 0 : 0, t = st.t;
      st.bg.draw(g, camX, t, st);
      // 机关贴合背景绘制，避免镜面和地面光斑盖住人物。
      if (st.p5Backdrop) st.p5Backdrop(g, camX, camY, t);
      if (this.fight) G.P5?.drawSkillGround?.(g,this.fight,camX,camY);
      const imm = overOn() ? G.time.immune : null;
      // 影子
      const op = g.globalCompositeOperation;
      g.globalCompositeOperation = 'multiply';
      for (const a of st.actors) {
        if (a.remove || !a.visible || !a.shadow || a.rot || a.alpha <= 0.3 || a.z >= 40) continue;
        if (imm && imm.has(a)) continue;
        const c = shadowCanvas(a.shadowW);
        g.drawImage(c, Math.round(a.x - camX - c.width / 2), Math.round(a.y - camY - c.height / 2));
      }
      g.globalCompositeOperation = op;
      // 纵深排序：道具 / 角色 / 替身 / 残影 / 贴图飞行道具
      const f = imm ? (a) => !imm.has(a) : () => true;
      this._collect(g, camX, camY, f, false);
      if (st.def.fgDepth == null) st.bg.drawFg(g, camX, t, st);
      if(this.fight) G.P5?.drawSkills?.(g,this.fight,camX,camY);
    },
    hasPixel() { return !!(this.stage || this.insert); },
    drawPixel(P, layer) {
      const ins = this.insert;
      if (ins) {
        if (ins.drawPixel) ins.drawPixel(P, layer, (G.clk ? G.clk[ins.clock || 'ui'] : 0) - (ins.t0 || 0));
        return;
      }
      const st = this.stage;
      if (!st) return;
      if (layer === 'mid') {
        const camX = G.cam ? G.cam.x | 0 : 0, camY = G.cam ? G.cam.y | 0 : 0;
        for (const p of st.props) if (p.type === 'pixel' && !p.hidden && p.draw) p.draw(P, Math.round(p.x - camX), Math.round(p.y - camY), st.t);
        for (const a of st.actors) if (a.stand && !a.remove && a.visible && a.stand.drawPixel) a.stand.drawPixel(P, camX, camY);
      }
      if (G.combat && G.combat.drawPixel) G.combat.drawPixel(P, layer);
    },
    hasOver() { return overOn(); },
    // 时停中能动的人 + 他们的替身（全彩，画在已经变色的世界上面）
    drawOver(g) {
      const st = this.stage;
      if (!st || this.insert || !overOn()) return;
      const imm = G.time.immune;
      const camX = G.cam ? G.cam.x | 0 : 0, camY = G.cam ? G.cam.y | 0 : 0;
      this._collect(g, camX, camY, (a) => imm.has(a), true);
    },
  });
})();
