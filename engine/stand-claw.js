// 漂浮非人形替身用自身原帧挠爪；判定接回 combat.hit，避免另造格挡和无敌规则。
(() => {
  'use strict';
  const G = window.G, C = G.combat, f = n => n / 60;
  const ids = new Set('horus lovers towergray highpriestess justice'.split(' '));
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const sound = name => G.audio?.sfx(name);
  const emit = (type, data) => { G.dbg?.ev(type, data); G.world.fight?.emit(type, data); };
  const colour = id => G.D.stands[id]?.aura || '#c080ff';
  const baseRow = id => {
    const rows = G.D.chars[id]?.animations || {};
    return ['attack', 'bite', 'needle', 'swing', 'cast', 'idle'].find(row => rows[row]) || 'idle';
  };

  // 每段至少相隔10帧：保留受击后10帧无敌，不靠清除无敌来凑三次伤害。
  function schedule(move) {
    const start = move.active[0], last = move.dur - f(2);
    const gap = Math.max(f(10), Math.min(f(11), Math.floor((last - start) * 30 + 1e-6) / 60));
    return [0, 1, 2].map(i => [start + gap * i, Math.min(move.dur, start + gap * i + f(2))]);
  }
  function move(original, id) {
    if (!ids.has(id)) throw new Error(id);
    const n = Math.floor(original.dmg / 4);
    const windows = schedule(original);
    // 原俯冲走到路径末端就收招；保留这个提前结束规则，避免把3秒安全上限变成AI罚站。
    const end = original.diveAlongPath ? Math.min(original.dur, windows[2][1] + f(6)) : original.dur;
    return { ...original, claw: { id, row: baseRow(id), damage: [n, n, original.dmg - n * 2], windows, end },
      // 原 body 行留给预警；实际攻击由 Actor 绘制入口使用原替身帧变换。
      onStart(a, c) {
        original.onStart?.(a, c);
        const m = a.atk, st = G.world.stage, d = m.dash;
        let path = m.diveAlongPath ? a._telePath : d?.line && a._telePath;
        if (!path && d) path = [[a.x, a.y], [a.x + a.facing * d.dist, a.y]];
        if (d && path) {
          const [lo, hi] = st.bounds();
          path = path.map(([x, y]) => [clamp(x, lo, hi), clamp(y, st.yMin, st.yMax)]);
        }
        a._claw = { move: m, run: G.runId, fight: G.world.fight, path, index: -1, hit: new Set(),
          swept: [], moved: false, contacts: new Map() };
        // AI已把预警计入atkT；在同一时刻开放第一窗，避免短招白白少掉一帧。
        tick(a, 0);
      } };
  }
  function valid(a) {
    const q = a._claw;
    return q && q.move === a.atk && q.run === G.runId && q.fight === G.world.fight && !a.dead && !a.remove;
  }
  function point(path, u) {
    // 与原 dash 的多点贝塞尔路径一致，俯冲不擅自夹进地面边界。
    let p = path.map(v => v.slice());
    while (p.length > 1) p = p.slice(1).map((v, i) => [mix(p[i][0], v[0], u), mix(p[i][1], v[1], u)]);
    return p[0];
  }
  function near(t, p, q, width) {
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const u = clamp(((t.x - p[0]) * dx + (t.y - p[1]) * dy) / (dx * dx + dy * dy || 1));
    return Math.hypot(t.x - p[0] - dx * u, (t.y - p[1] - dy * u) * 1.5) <= width + (t.bodyW || 6);
  }
  function pathTick(a, q) {
    if (!q.path || q.moved || a.atkT < q.move.active[0]) return;
    q.moved = true;
    // 短招仅剩22帧，须在第一爪先突进到接触点，才容得下原无敌帧间隔。
    // 扫描原路径和原宽度，不把冲刺改成圆形近战，也不扩大AI触发范围。
    let prev = q.path[0], stop = null;
    for (let i = 1; i <= 64; i++) {
      const end = point(q.path, i / 64);
      q.swept.push([prev, end]); a.x = end[0]; a.y = end[1];
      if (!stop && targets(a, q).length) stop = end;
      prev = end;
    }
    // 人停在首个接触处出爪；后两爪仍只认原路径，轻推/格挡推开也须重新检查。
    const end = stop || prev; a.x = end[0]; a.y = end[1];
  }
  function targets(a, q) {
    if (!q.path) return C.hitCheck(a, q.move);
    const w = G.world, width = q.move.dash?.w || 8;
    return w.stage.actors.filter(t => t !== a && !t.dead && !t.remove && !t.untargetable && t.visible !== false && t.hp > 0 &&
      (a.team === 'enemy' ? t === w.player || t.team === 'ally' || t.vip : t.team === 'enemy' || t.team === 'object') &&
      q.swept.some(([p, end]) => near(t, p, end, width)));
  }
  function tick(a, dt) {
    if (!valid(a)) {
      // 战斗已换代的旧动作不能继续命中或在下一场重锁角色。
      if (a._claw?.move === a.atk) { a.atk = null; a.state = 'idle'; }
      return true;
    }
    const q = a._claw, m = q.move, prev = a.atkT;
    a.atkT += dt;
    pathTick(a, q);
    const wi = m.claw.windows.findIndex(([lo, hi]) => a.atkT + 1e-8 >= lo && a.atkT <= hi + 1e-8);
    if (wi >= 0) {
      if (q.index !== wi) {
        q.index = wi; q.hit.clear(); sound('whoosh');
        emit('clawSwing', { who: a, id: m.claw.id, hand: wi === 1 ? 'left' : 'right', index: wi + 1, time: a.atkT });
        if (wi === 2) G.shake(2.5, f(8));
      }
      for (const t of targets(a, q)) {
        if (q.hit.has(t.uid)) continue;
        const strike = { ...m, dmg: m.claw.damage[wi], push: wi === 2 ? Math.max(8, m.push || 0) : Math.min(2, m.push || 0),
          sfxHit: 'slash', accent: colour(m.claw.id), stopAll: wi === 2 ? f(2) : 0, clawIndex: wi + 1 };
        const r = C.hit(a, t, strike, { first: prev <= m.claw.windows[wi][0] + 1e-8, src: m });
        // 浮点计时可能剩下不足一帧的无敌；窗内继续等，不清除无敌也不多算命中。
        if (!r.invuln && !r.evade) q.hit.add(t.uid);
        if (r.dmg) {
          q.contacts.set(wi, { x: t.x, y: C.midY(t) });
          m.onHit?.(a, t, G.world.fight, r);
        }
        // 弹反回调可能同步取消原招式，后面的对象与阶段必须立即停下。
        if (a.atk !== m) break;
      }
    }
    if (a.atk === m && a.atkT >= m.claw.end - 1e-8) {
      m.onEnd?.(a, G.world.fight);
      a.atk = null; a.tele = null; a.state = 'idle'; a.stateT = 0;
      a.play(a.idleAnim || 'idle'); a.stand?.idle(); a.ghostOn = false;
    }
    return true;
  }

  function pose(index, u) {
    const side = index === 1 ? -1 : 1, amp = index === 2 ? 1.5 : 1;
    let lean, stretch, dx, dy;
    if (u < .3) {
      const p = u / .3;
      lean = -side * 14 * p; stretch = 1 - .09 * p; dx = -5 * p; dy = -2 * p;
    } else if (u < .62) {
      const p = (u - .3) / .32, e = 1 - Math.pow(1 - p, 3);
      lean = side * mix(-14, 26, e); stretch = mix(.91, 1.12, e);
      dx = mix(-5, 10, e) + (index === 2 ? 5 * e : 0); dy = mix(-2, 3, e);
    } else {
      const p = (u - .62) / .38;
      lean = side * 26 * (1 - p); stretch = mix(1.12, 1, p); dx = (index === 2 ? 15 : 10) * (1 - p); dy = 3 * (1 - p);
    }
    return { rot: lean * amp, scale: stretch, dx: dx * amp, dy: dy * amp };
  }
  const poses = { claw_1: u => pose(0, u), claw_2: u => pose(1, u), claw_3: u => pose(2, u) };
  const drawCache = G.mkCanvas(G.W, G.H, true);
  const stretchCache = new WeakMap();
  function stretch(src, u) {
    // variant只提供等比缩放；临时最近邻重采样增加横向出爪拉伸，不回写原帧。
    const kx = Math.round((u < .3 ? 1 - .12 * u / .3 : u < .62 ? 1.18 : mix(1.18, 1, (u - .62) / .38)) * 16) / 16;
    const ky = Math.round((2 - kx) * 16) / 16, key = kx + '/' + ky;
    let cache = stretchCache.get(src);
    if (!cache) { cache = new Map(); stretchCache.set(src, cache); }
    if (cache.has(key)) return cache.get(key);
    const w = Math.max(1, Math.round(src.w * kx)), h = Math.max(1, Math.round(src.h * ky));
    const p = { u32: new Uint32Array(w * h), w, h, ox: src.ox * w / src.w, oy: src.oy * h / src.h };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      p.u32[y * w + x] = src.u32[Math.min(src.h - 1, Math.floor(y * src.h / h)) * src.w + Math.min(src.w - 1, Math.floor(x * src.w / w))];
    }
    cache.set(key, p);
    return p;
  }
  function marks(P, id, x, y, dir, index, u, scale) {
    if (u < .3 || u > .98) return;
    const px = G.px, col = colour(id), dark = G.mixHex(col, '#171021', .72);
    const bright = G.mixHex(col, '#ffffff', .42), inner = G.mixHex(col, '#ffffff', .8);
    const grow = clamp((u - .3) / .25), fade = clamp((1 - u) / .32), amp = (index === 2 ? 1.5 : 1) * scale;
    // 每条弯曲爪痕逐点收尖：深描边、光环外亮层、内亮层和严格1px白芯分开画。
    for (let layer = 0; layer < 4; layer++) for (let claw = -1; claw <= 1; claw++) {
      const count = Math.floor(32 * grow), side = index === 1 ? -1 : 1;
      for (let j = 0; j < count; j++) {
        const t = j / 31, bend = Math.sin(t * Math.PI) * 7;
        const xx = x + dir * ((side * (15 - 30 * t) + bend) * amp + claw * 5 * scale);
        const yy = y + (-20 + 40 * t) * amp + claw * 3 * scale;
        const radius = layer === 3 ? 0 : Math.max(0, Math.round((3 - layer) * Math.sin(Math.PI * t) * amp));
        px.box(P, Math.round(xx) - radius, Math.round(yy) - radius, Math.round(xx) + radius, Math.round(yy) + radius,
          [dark, bright, inner, '#ffffff'][layer], fade * (layer === 0 ? .9 : 1));
      }
    }
    if (index === 2) {
      const t = clamp((u - .4) / .6), r = (5 + 24 * t) * scale;
      px.ring(P, x, y, r, 2, col, (1 - t) * .8);
      px.ring(P, x, y, r - 3 * scale, 1, inner, (1 - t) * .8);
      for (let i = 0; i < 8; i++) {
        const angle = Math.PI * i / 4, r2 = r + 6 * scale * (1 - t);
        px.line(P, x + Math.cos(angle) * r, y + Math.sin(angle) * r,
          x + Math.cos(angle) * r2, y + Math.sin(angle) * r2, '#ffffff', 1 - t);
      }
    }
  }
  function draw(g, id, index, u, x, y, options = {}) {
    if (!ids.has(id)) return false;
    const at = G.atlas(id), row = options.row || baseRow(id), frame = at.frameAt(row, u * .45);
    const original = at.pix(row, frame, false);
    if (!original) return false;
    const pixels = stretch(original, u);
    const dir = options.flip ? -1 : 1, scale = options.scale || 1, p = pose(index, clamp(u)), px = G.px;
    // 独立像素缓冲不触碰图集；锚点默认脚底，中心悬浮角色由调用方提供中心锚点。
    drawCache.g.clearRect(0, 0, drawCache.width, drawCache.height);
    const P = px.begin(drawCache.g);
    try {
      const ay = options.center ? pixels.h / 2 : pixels.oy;
      const variant = extra => px.variant(pixels, 0, 0, pixels.w, pixels.h, { ax: pixels.ox, ay, flip: dir < 0,
        scale: Math.round(scale * p.scale * 32) / 32, rotDeg: p.rot * dir, ...extra });
      const dx = x + p.dx * dir * scale, dy = y + p.dy * scale;
      if (u >= .3 && u < .8) {
        const shadow = variant({ sil: colour(id) });
        for (let i = 3; i >= 1; i--) px.stamp(P, shadow, dx - dir * i * 4 * scale, dy - i * 2 * scale, .15 + (3 - i) * .1, options.alpha ?? 1);
      }
      px.stamp(P, variant({ outline: G.mixHex(colour(id), '#ffffff', .5) }), dx, dy, 1, options.alpha ?? 1);
      const mark = options.contact;
      marks(P, id, mark?.x ?? dx + dir * 16 * scale, mark?.y ?? dy - (options.center ? 0 : pixels.h * .4 * scale), dir, index, u, scale);
    } finally { px.end(); }
    g.drawImage(drawCache, 0, 0);
    return true;
  }
  function phase(m, t) {
    const windows = m.claw.windows;
    const gap = windows[1][0] - windows[0][0];
    let i = 0;
    for (let j = 1; j < 3; j++) if (t >= windows[j][0] - gap * .4) i = j;
    const hit = windows[i][0], begin = hit - gap * .4;
    const end = i < 2 ? windows[i + 1][0] - gap * .4 : m.claw.end;
    const strikeEnd = Math.min(hit + f(1), end);
    const u = t <= hit ? .3 * clamp((t - begin) / (hit - begin)) : t <= strikeEnd ?
      .3 + .32 * (t - hit) / (strikeEnd - hit) : .62 + .38 * clamp((t - strikeEnd) / (end - strikeEnd));
    return { index: i, u };
  }
  const actorDraw = G.Actor.prototype.draw;
  G.Actor.prototype.draw = function (g, cx, cy, options = {}) {
    const warning = this.tele && G.MOVES[this.tele.move], asc = G.actorScale ? G.actorScale(this) : this.scale;
    if (warning?.claw && this.visible && this.alpha > 0) {
      const id = warning.claw.id, u = .3 * clamp(this.tele.t / this.tele.dur);
      if (draw(g, id, 0, u, this.x - cx, this.y - this.z - cy + this._pivotDy(),
        { flip: this.facing < 0, scale: asc, alpha: this.alpha, row: warning.claw.row, center: this.pivotMode === 'center' })) return;
    }
    if (valid(this) && this.visible && this.alpha > 0) {
      const m = this.atk, ph = phase(m, this.atkT), hit = this._claw.contacts.get(ph.index);
      const contact = hit && { x: hit.x - cx, y: hit.y - cy };
      if (draw(g, m.claw.id, ph.index, ph.u, this.x - cx, this.y - this.z - cy + this._pivotDy(),
        { flip: this.facing < 0, scale: asc, alpha: this.alpha, row: m.claw.row, center: this.pivotMode === 'center', contact })) return;
    }
    return actorDraw.call(this, g, cx, cy, options);
  };

  // 连按J只影响原QTE进度与胜负，爪击只替换荷鲁斯那一侧的演出，不附加伤害。
  let clash = null;
  const oldClash = G.LATE.clash, sprite = G.TPL.sprite;
  G.LATE.clash = async function (S, o = {}) {
    if (!ids.has(o.b)) return oldClash.call(this, S, o);
    const token = { id: o.b, t: G.clk.ui, run: G.runId }; clash = token;
    try { return await oldClash.call(this, S, o); } finally { if (clash === token) clash = null; }
  };
  G.TPL.sprite = function (g, id, logical, frame, x, y, options = {}) {
    if (clash?.id === id && clash.run === G.runId) {
      const t = (G.clk.ui - clash.t) % 1.5;
      if (draw(g, id, Math.floor(t / .5), (t % .5) / .5, x, y, options)) return;
    }
    return sprite.call(this, g, id, logical, frame, x, y, options);
  };
  G.standClaw = { move, tick, draw, poses, phase, baseRow };
  // 只登记这七个既有接触招式；远程、环境机关和其他替身不经此工厂。
  for (const [id, m] of Object.entries(G.MOVES)) {
    if (typeof m.claw === 'string' && ids.has(m.claw)) G.MOVES[id] = move(m, m.claw);
  }
})();
