// 每波一个状态实例，旧机制只读最终数值。时钟、技能和显示分别有唯一入口。
(function (G, core, view) {
  'use strict';
  if (!G || !core) return;
  const part = Number(document.documentElement.dataset.part);
  if (![3, 4, 5, 6].includes(part)) return;
  const sheet = view?.loadSheet();
  const side = a => ['player','ally','enemy'].includes(a?.team);
  const actor = a => side(a) && !a.dead && !a.remove && a.hp > 0 && !a.breakable && !a._cloneOf && !a.isStand;
  const crew = () => G.world.stage?.actors || [];
  const active = (c, api) => !!api && !!c && G.world.fight === c && c.status === api;
  const floorOf = (c, a) => Math.max(a.minHp || 0, a === G.world.player ? c.spec.playerMinHp || 0 : 0);
  const buffs = new WeakMap();
  function native(c, a) {
    const k = a.mem || {}, data = c.data || {}, enemy = a.team === 'enemy', own = a === G.world.player;
    const v = { stun: a.stunT > 0, atk_up: a.nextMulT > 0 ? a.nextMul : 0 };
    if (a.breakT > 0 && a.poiseMax > 0) v.def_down = k.breakMul || G.combat.CFG?.poise?.breakMul || 1.25;
    if (part === 3) {
      if (!enemy && a.cid === 'polnareff' && k.chariotBare) {
        if (a.dmgOut > .9) v.atk_up = Math.max(v.atk_up || 0, a.dmgOut / .9);
        if (a.speed > 58) v.speed_up = a.speed / 58;
        if (a.dmgIn > .65) v.def_down = a.dmgIn / .65;
      }
      if (own && data.barnacles != null && a.speed < data.baseSpeed) v.slow = a.speed / data.baseSpeed;
      if (!enemy && data.stuck && data.speeds && a.speed > 0 && ['avdol','joseph'].includes(a.cid)) v.slow = .7;
      if (own && data.kneel > 0 && a.dmgIn === 1.5) v.def_down = 1.5;
      const entry = buffs.get(a);
      if (enemy && entry && entry.status === c.status && a.speed > entry.base) v.speed_up = a.speed / entry.base;
    } else if (part === 4) {
      if (!enemy && a.cid === 'josuke' && a.armor && a.noGuard && a.dmgOut === 1.5) v.atk_up = Math.max(v.atk_up || 0, 1.5);
      if (k.hdMulUntil > G.clk.world) v.def_down = 1.5;
      if (own && data.slowUntil && a.speed === 33) v.slow = .5;
      if (own && data.locks > 0 && a.speed > 0 && a.cid === 'koichi') v.slow = 1 - .15 * data.locks;
      if (c.id === 'b19_kq_d' && a === c.boss && (data.shieldBreak > 0 || data.shieldOff > 0)) v.def_down = 1.6;
    } else if (part === 5) {
      if (own && data.age >= 100 && a.speed === data.baseSpeed * .5) v.slow = .5;
      if (own && data.shrink < 1 && a.speed === data.baseSpeed * data.shrink) v.slow = data.shrink;
      if (enemy && a === c.boss) {
        if (data.visionUntil > c.t && a.speed === 18) v.slow = 18 / 48;
        if (a.cid === 'ghiaccio' && data.ventUntil > c.t) v.def_down = 1.5;
        if (['secco','risotto'].includes(a.cid) && data.exposedUntil > c.t) v.def_down = 1.8;
      }
    } else {
      if (enemy && k.windSlowUntil > c.t && k.baseSpeed > 0 && a.speed === k.baseSpeed * .36) v.slow = .36;
      if (data.diver?.active && data.diver.owner === a && a.speed === k.baseSpeed * 1.32) v.speed_up = 1.32;
    }
    return v;
  }
  function end(c) {
    c.status?.end();
    c.status = null;
  }
  // 只给本次 L 窗口内的真实弹反授予一次反击。常驻攻防由角色持有，不借用精准闪避的旧计时器。
  function withCounter(base, live) {
    let holds = new WeakMap(), windows = new WeakMap();
    const pending = a => live(a) && holds.get(a);
    function arm(a) {
      if (a !== G.world.player || !live(a) || !G.world.combat ||
          windows.get(a) !== a.parryUntil || !Number.isFinite(a.parryUntil)) return;
      const prev = pending(a);
      holds.set(a, { left:3, age:prev ? prev.age : 0 });
    }
    function canSpend(a,t,m,o,guarded) {
      return !!pending(a) && a === G.world.player && live(t) && t.team === 'enemy' &&
        m.dmg > 0 && !guarded && !m.reflected && !o.shot?.reflected &&
        !m.dot && !m.periodic && !o.hazard && !m.standFx && !t.untargetable &&
        t.hp > (t.minHp || 0);
    }
    function snapshot(a) {
      const s = base.snapshot(a), hold = pending(a);
      if (!hold) return s;
      // 新弹反和旧卸甲同图不同寿命。合屏去重，消费后退回旧提示的原年龄。
      const icon = Object.freeze({id:'atk_up',ageMs:hold.age});
      return Object.freeze({...s, icons:Object.freeze([icon,...s.icons.filter(x => x.id !== 'atk_up')])});
    }
    function step(a,opt) {
      const hold = pending(a);
      if (hold && !opt.paused) {
        hold.age += opt.displayMs || 0;
        if (!opt.locked && !opt.stopped) hold.left -= opt.dt || 0;
        if (hold.left <= 1e-9) holds.delete(a);
      }
      base.step(a,opt);
    }
    return Object.freeze({...base, step, snapshot, arm, canSpend, pending:a=>!!pending(a),
      pressed(a) { if (live(a)) windows.set(a,a.parryUntil); },
      spend(a) { holds.delete(a); },
      clear(a) { holds.delete(a); windows.delete(a); base.clear(a); },
      end() { holds = new WeakMap(); windows = new WeakMap(); base.end(); }
    });
  }
  function begin(c) {
    end(c);
    const run = G.runId;
    const live = a => run === G.runId && active(c, api) && actor(a) && crew().includes(a);
    const api = withCounter(core.create({
      eligible: live,
      immune: (a, id) => id === 'freeze' && (a.boss || a.immuneControl || a.freezeImmune),
      allowDot: a => live(a) && !a.untargetable && a.hp > floorOf(c, a) && a.dmgMul !== 0 && !a.dotImmune,
      onDot({ target, owner, damage }) {
        // 已扣除护盾。不能再走 hit，否则普通受击、连击、回能及中毒都会重复触发。
        if (!live(target)) return;
        target.hp = Math.max(floorOf(c, target), target.hp - damage);
        if (target.hp <= 0) G.combat.ko(target, owner);
      }
    }), live);
    c.status = api;
  }
  function advance(dt, displayMs) {
    const w = G.world, c = w.fight, api = c?.status;
    if (!api || !w.combat || G.scene?.frozen || G.ui?.menu) return;
    const locked = !!w.cine || !!G.ui?.blocking?.();
    for (const a of crew()) {
      if (!active(c, api)) break;
      if (!actor(a)) { api.clear(a); continue; }
      const stopped = a.stopT > 0 || G.time?.isFrozen?.(a) || c.data.tech?.trance?.e === a;
      api.step(a,{ dt, displayMs, locked, stopped });
    }
  }
  function sync() {
    const c = G.world.fight;
    if (!c?.status || !G.world.combat) return;
    for (const a of crew()) if (actor(a)) c.status.sync(a, native(c, a));
  }
  function speed(a) {
    const c = G.world.fight;
    if (!c?.status || !actor(a)) return 1;
    // 本帧原有束缚可能刚解，不能用上帧快照再冻结一帧。
    c.status.sync(a, native(c, a));
    return c.status.speed(a);
  }
  function frozen(a) {
    const api = G.world.fight?.status;
    return part === 5 && api && !api.control(a).act && api.snapshot(a).icons.some(x => x.id === 'freeze');
  }
  // 凭证只在实际扣能时创建，同场执行恢复才可使用；不看目标数和回血差值。
  function ticket(c, a, paid) {
    if (part !== 4 || !active(c, c?.status) || !['yuya','yuya_tmp'].includes(a?.cid) || paid !== 100) return;
    return { status: c.status, caster: a, fight: c };
  }
  function healed(key, a) {
    if (key && key.caster === a && active(key.fight, key.status)) {
      key.status.apply(a, 'shield', { event:'self', success:true, paid:true, cast:key });
    }
  }
  function poison(c, q, a, strike) {
    if (part !== 5 || q.follow || q.caster?.cid !== 'fugo' || !active(c, q.status)) return;
    if (a.untargetable || a.dotImmune || a.hp <= floorOf(c,a) || G.time?.isFrozen?.(a)) return;
    const hit = q.status.firstHit(a, q, () => {
      const before = q.status.snapshot(a).shieldHp;
      const result = strike();
      // hit 返回的是过盾后的数值。纯破盾也只算一次，不能每帧重新试击。
      if (result?.dmg === 0 && before > 0) {
        const spent = before - q.status.snapshot(a).shieldHp;
        if (spent > 0) return {...result, dmg:spent};
      }
      return result;
    });
    if (!hit || !active(c, q.status)) return;
    q.status.apply(a, 'poison', { owner:q.caster, hit, period:.4, damage:4, seconds:2.4 });
  }
  function icicle(a, shot, move) {
    const c = G.world.fight;
    if (part !== 5 || !c?.status || a.cid !== 'ghiaccio' || a.team !== 'enemy' ||
        a.atkId !== 'P5_B_ghiaccio_I' || move !== a.atk) return;
    shot.frostCast = { c, owner:a, status:c.status, used:false };
  }
  function freeze(a, t, shot, before, blocked) {
    const key = shot.frostCast;
    if (part !== 5 || !key || key.used || blocked || shot.reflected || key.owner !== a || !active(key.c, key.status) ||
        t !== G.world.player || t.hp <= 0 || !(before > t.hp) || a.team !== 'enemy') return;
    key.used = key.status.apply(t, 'freeze', {owner:a, hit:{t, dmg:before-t.hp}});
  }
  function shield(g,a,x,y,w,h) {
    const c = G.world.fight;
    if (!view || !c?.status) return;
    const s = c.status.snapshot(a);
    if (s.shieldHp > 0) view.drawShield(g, s, {x,y,w,h});
  }
  function icons(g, point) {
    const w = G.world, c = w.fight;
    if (!c?.status || !w.combat || !view || !sheet || w.insert || w.cine && w.cine.by !== 'special-run') return;
    const avoid = [{x:0,y:0,w:320,h:c.spec.practice ? 42 : 29},{x:0,y:153,w:320,h:27}];
    const list = [];
    for (const a of crew()) {
      if (!actor(a) || a.visible === false || a.alpha === 0) continue;
      const hp = point(a), x = hp.x/2, y = hp.y/2;
      if (!(x >= 0 && x <= 320 && y >= 0 && y <= 180)) continue;
      if (a.team === 'enemy' && a !== c.boss) avoid.push({x:x-9,y:y-6,w:18,h:4});
      if (a.emote?.text || a.breakT > 0 || a.stunT > 0) avoid.push({x:x-21,y:y-25,w:42,h:20});
      avoid.push({x:x-8,y,w:16,h:26});
      const snapshot = c.status.snapshot(a);
      if (snapshot.icons.length) list.push({x,y,snapshot});
    }
    for (const {x,y,snapshot} of list) {
      const plan = view.drawIcons(g, snapshot, {x,y,unit:2,avoid}, sheet);
      if (plan) avoid.push(plan.box);
    }
  }
  G.combatStatus = {begin, end, advance, sync, ticket, healed, poison, icicle, freeze, frozen, speed, shield, icons,
    speedBase(c,a,base) { if (part === 3) buffs.set(a, {status:c.status,base}); }};
})(window.G, globalThis.JojoStatusCore, globalThis.StatusView);
