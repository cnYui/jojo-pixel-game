// 一场战斗一个实例；不读取全局时钟，不写角色属性，也不安装战斗或绘制入口。
(function (root) {
  'use strict';

  const ids = Object.freeze(['atk_up', 'speed_up', 'shield', 'slow', 'def_down',
    'poison', 'freeze', 'stun', 'root', 'burn']);
  const defaults = {
    atk_up:   { seconds: 3, factor: 1.2 },
    speed_up: { seconds: 3, factor: 1.25 },
    shield:   { seconds: 5 },
    slow:     { seconds: 2, factor: .70 },
    def_down: { seconds: 2.5, factor: 1.25 },
    poison:   { seconds: 4, period: 1 },
    freeze:   { seconds: .8 },
    stun:     { seconds: .5 },
    burn:     { seconds: 1.5, period: .5 }
  };
  const dots = ['poison', 'burn'];
  const finite = Number.isFinite;
  const eps = 1e-9;
  const freeze = Object.freeze;
  const empty = freeze([]);
  const live = a => a && typeof a === 'object' && finite(a.hp) && a.hp > 0 &&
    !a.dead && !a.remove && !a.breakable && !a._cloneOf && !a.isStand && a.team !== 'object';
  const validFactor = (id, n) => finite(n) && (id === 'slow' ? n > 0 && n < 1 : n > 1);
  const stronger = (id, a, b) => id === 'slow' ? a < b : a > b;

  function create({ onDot, onInterrupt, immune, eligible, allowDot } = {}) {
    let states = new WeakMap(), closed = false;
    const valid = a => !closed && live(a) && (!eligible || eligible(a));
    const read = a => valid(a) ? states.get(a) : undefined;
    function ensure(a) {
      let s = states.get(a);
      if (!s) {
        s = { t: 0, display: 0, slots: new Map(), spent: new Set(), hits: new WeakSet(), cooldown: 0, running: false };
        states.set(a, s);
      }
      return s;
    }
    function open(s, id) {
      let slot = s.slots.get(id);
      if (!slot) {
        slot = { born: s.display, legacy: 0, sources: new Map(), next: Infinity };
        s.slots.set(id, slot);
      }
      return slot;
    }
    // 数值只取最强，弱来源仍各自计时；同强度按最早仍在的来源归属。
    function best(slot, id) {
      let winner;
      for (const e of slot.sources.values()) {
        if (!winner || stronger(id, e.value, winner.value)) winner = e;
      }
      return winner;
    }
    function trim(s, id, slot) {
      if (!slot.sources.size && !slot.legacy) s.slots.delete(id);
    }
    function expire(s, time, inclusive) {
      s.t = time;
      for (const [id, slot] of s.slots) {
        for (const [key, e] of slot.sources) {
          if (inclusive ? e.end <= time + eps : e.end < time - eps) slot.sources.delete(key);
        }
        trim(s, id, slot);
      }
    }

    // 每次传入完整的旧机制快照。倍率是已作用于原属性的那一项，而非角色面板总值。
    // 旧束缚由引擎处理追击与免疫；旧燃烧一旦接管，销毁本库的同类跳伤，绝不续播。
    function sync(a, native = {}) {
      if (!valid(a)) return;
      let s = states.get(a);
      for (const id of ids) {
        if (id === 'shield') continue;
        let n = native[id];
        if (id === 'root') n = a.rootT > 0;
        if (id === 'burn') n = !!a.burn;
        if (defaults[id]?.factor) n = validFactor(id, n) ? n : 0;
        else n = n === true ? 1 : 0;
        if (!n && !s?.slots.get(id)?.legacy) continue;
        if (!s) s = ensure(a);
        const slot = open(s, id);
        slot.legacy = n;
        if (n && dots.includes(id)) {
          slot.sources.clear();
          slot.next = Infinity;
        }
        trim(s, id, slot);
      }
    }

    function accepted(o) {
      if (o.immune || o.blocked) return false;
      if (o.hit != null) {
        const h = o.hit;
        return finite(h.dmg) && h.dmg > 0 && !h.guard && !h.parry && !h.invuln &&
          !h.evade && !h.queued && !h.immune && !h.miss && !h.blocked;
      }
      return o.success === true && (o.event === 'self' || o.event === 'proc');
    }
    // 同一片区域的有效首击按实体去重，不拿坐标、角色编号或下一次跳伤代替区域对象。
    function firstHit(a, area, strike) {
      if (!valid(a) || !area || typeof area !== 'object' || typeof strike !== 'function') return null;
      const s = ensure(a);
      if (s.hits.has(area)) return null;
      s.hits.add(area);
      const hit = strike();
      if (!accepted({ hit }) || (hit.t && hit.t !== a)) {
        s.hits.delete(area);
        return null;
      }
      return read(a) === s ? hit : null;
    }
    function apply(a, id, o = {}) {
      // 必须由命中结果或已成功的状态事件调用；不从按键、受击动画或名称推断。
      if (!valid(a) || !ids.includes(id) || id === 'root' || !accepted(o) || immune?.(a, id, o)) return false;
      if (o.hit?.t && o.hit.t !== a) return false;
      const spec = defaults[id], seconds = o.seconds ?? spec.seconds;
      if (!finite(seconds) || seconds <= eps) return false;
      let value = 1, period;
      if (spec.factor) {
        value = o.factor ?? spec.factor;
        if (!validFactor(id, value)) return false;
      }
      if (spec.period) {
        if (!o.owner || typeof onDot !== 'function' || (id === 'burn' && a.burn) ||
            states.get(a)?.slots.get(id)?.legacy) return false;
        value = o.damage ?? 2;
        period = o.period ?? spec.period;
        if (!Number.isSafeInteger(value) || value < 1 || !finite(period) || period < .001 ||
            period > seconds + eps) return false;
      }
      if (id === 'stun' && typeof onInterrupt !== 'function') return false;
      const s = ensure(a);
      if (id === 'shield') {
        // 施放凭证整场去重；即使盾在同一招内被打碎或驱散，也不能再用剩余段补满。
        const cd = o.cooldown ?? 0;
        if (o.cast == null || s.spent.has(o.cast) || !finite(cd) || cd < 0 ||
            (o.paid !== true && cd <= 0) || !finite(a.maxHp)) return false;
        value = Math.floor(a.maxHp / 5);
        if (value < 1) return false;
        s.spent.add(o.cast);
        if (s.t + eps < s.cooldown || s.slots.has(id)) return false;
        s.cooldown = s.t + cd;
      }
      const slot = open(s, id);
      const first = !slot.sources.size && !slot.legacy;
      const key = o.source ?? o.owner ?? id;
      const prior = slot.sources.get(key);
      const end = Math.max(s.t + seconds, prior?.end ?? 0);
      slot.sources.set(key, { end, value, owner: o.owner, period });
      if (first && period) slot.next = s.t + period;
      if (first && id === 'stun') onInterrupt(a, o.owner);
      return true;
    }
    function remove(a, id, source) {
      const s = read(a), slot = s?.slots.get(id);
      if (!slot) return;
      if (source === undefined) slot.sources.clear();
      else slot.sources.delete(source);
      trim(s, id, slot);
    }

    function control(a) {
      const slots = read(a)?.slots;
      const hard = !!(slots?.has('freeze') || slots?.has('stun'));
      return { move: !hard && !slots?.has('root'), act: !hard };
    }
    function factor(s, id) {
      const slot = s?.slots.get(id);
      if (!slot) return 1;
      const old = slot.legacy || 1, next = best(slot, id)?.value ?? 1;
      return stronger(id, next, old) ? next / old : 1;
    }
    // 返回原公式的补差系数；原有脚本限速仍由调用方最后执行，不能写回基础属性。
    function speed(a) {
      if (!control(a).move) return 0;
      const s = read(a);
      const extra = factor(s, 'speed_up') * factor(s, 'slow');
      if (extra === 1) return 1;
      const old = (s.slots.get('speed_up')?.legacy || 1) * (s.slots.get('slow')?.legacy || 1);
      if (old < .35 || old > 1.5) return 1;
      return Math.min(1.5, Math.max(.35, old * extra)) / old;
    }
    const direct = (attacker, target) => factor(read(attacker), 'atk_up') * factor(read(target), 'def_down');
    // 只接受已取整的可吸收净伤；剧情强制扣血、计时、强制失败均绕过。
    function absorb(a, amount, kind) {
      if ((kind !== 'direct' && kind !== 'dot') || !Number.isSafeInteger(amount) || amount <= 0) return amount;
      const s = read(a), shield = s?.slots.get('shield');
      if (!shield) return amount;
      const pool = best(shield, 'shield');
      const blocked = Math.min(amount, pool.value);
      pool.value -= blocked;
      if (!pool.value) s.slots.delete('shield');
      return amount - blocked;
    }

    function step(a, { dt = 0, displayMs = 0, paused, locked, stopped } = {}) {
      const s = read(a);
      if (!s || paused || s.running) return;
      if (finite(displayMs) && displayMs > 0) s.display += displayMs;
      if (locked || stopped || !finite(dt) || dt <= 0) return;
      const end = s.t + dt;
      s.running = true;
      try {
        // 低帧按事件先后补跳；同刻先结算毒、火再到期，避免整帧共用一份盾或归属。
        while (true) {
          let time = Infinity;
          for (const id of dots) time = Math.min(time, s.slots.get(id)?.next ?? Infinity);
          if (time > end + eps) break;
          expire(s, time, false);
          for (const id of dots) {
            const slot = s.slots.get(id);
            if (!slot || slot.next > time + eps) continue;
            const tick = best(slot, id);
            slot.next += tick.period;
            // 结算时才进入的剧情免伤也必须在扣盾前判断；被免掉的节拍不在恢复时补扣。
            if (allowDot && !allowDot(a, id, tick.owner)) continue;
            const damage = absorb(a, tick.value, 'dot');
            if (damage) onDot({ target: a, owner: tick.owner, id, damage });
            // 归属回调可能直接触发击败、换波或结束本场，不再处理旧实例。
            if (read(a) !== s) {
              if (states.get(a) === s) states.delete(a);
              return;
            }
          }
          expire(s, time, true);
        }
        expire(s, end, true);
      } finally {
        s.running = false;
      }
    }

    function snapshot(a) {
      const s = read(a), icons = [];
      let shieldHp = 0;
      if (s) for (const id of ids) {
        const slot = s.slots.get(id);
        if (!slot) continue;
        icons.push(freeze({ id, ageMs: s.display - slot.born }));
        if (id === 'shield') shieldHp = best(slot, id).value;
      }
      return freeze({ icons: icons.length ? freeze(icons) : empty, shieldHp, maxHp: finite(a?.maxHp) ? a.maxHp : 0 });
    }
    function clear(a) { states.delete(a); }
    function end() { closed = true; states = new WeakMap(); }
    return freeze({ sync, firstHit, apply, remove, control, speed, direct, absorb, step, snapshot, clear, end });
  }

  const api = freeze({ ids, create });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.JojoStatusCore = api;
})(globalThis);
