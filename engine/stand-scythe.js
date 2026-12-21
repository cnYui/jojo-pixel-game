// 死神13的折叠镰刀只接管显示；节拍、危险区、伤害与身体图集仍由原战斗负责。
(() => {
  'use strict';
  const G = window.G, px = G.px;
  const states = new WeakMap(), rods = new Map(), layers = new Map();
  const clamp = v => Math.max(0, Math.min(1, v));
  const frames = (e, t) => Math.max(0, Math.floor((e.ownT - t) * 60 + 1e-6));
  const C = { ink: '#151323', steel: '#35384d', purple: '#655075', edge: '#d8d5fa',
    wood: '#704632', grain: '#ad7950', metal: '#9a91b5', white: '#ffffff' };

  function state(e) {
    let s = states.get(e);
    // 重试会复用角色，必须同时绑定运行编号、战斗对象和新 mem，避免旧收势污染下一场。
    if (!s || s.run !== G.runId || s.fight !== G.world.fight || s.mem !== e.mem) {
      s?.off?.();
      s = { run: G.runId, fight: G.world.fight, mem: e.mem, phase: 'folded', step: 0,
        at: e.ownT, beat: 0, hazard: null, recovered: false };
      states.set(e, s);
      const c = s.fight;
      if (c?.on) {
        s.off = c.on('hit', hit => {
          // 只在这道横扫真正打中时顿两帧；格挡、弹反、闪避和空挥不增加顿帧。
          if (G.world.fight === c && hit.att === e && states.get(e) === s &&
              hit.move.fxActive === 'scythe_sweep' && hit.dmg > 0 && !hit.guard) G.hitStopAll(2 / 60);
        });
      }
    }
    return s;
  }
  function beat(e, n) {
    const s = state(e);
    if (s.beat === n) return;
    s.beat = n; s.step = Math.min(3, Math.max(0, n - 1)); s.at = e.ownT;
    s.phase = ['folded', 'extend', 'unfold', 'lock'][s.step];
  }
  function sweep(e, h) {
    const s = state(e);
    s.phase = 'swing'; s.at = e.ownT; s.step = 3; s.beat = 0; s.hazard = h; s.recovered = false;
    G.shake(2, 4 / 60, { dir: 'x' });
  }
  function pose(e) {
    const s = state(e), age = frames(e, s.at);
    let phase = s.phase, f = age;
    if (phase === 'swing' && age >= 10) { phase = age < 30 ? 'recover' : 'folded'; f = age - 10; }
    let length = 18, fold = 0, angle = -25;
    if (phase === 'extend') length += 12 * Math.min(3, Math.floor(f / 7) + 1);
    if (['unfold', 'lock', 'swing', 'recover'].includes(phase)) length = 54;
    if (phase === 'unfold') fold = -90 * clamp(f / 18);
    if (phase === 'lock' || phase === 'swing') fold = -90;
    if (phase !== 'folded') angle = -15;
    if (phase === 'swing') angle = -55 + 185 * clamp(f / 5);
    if (phase === 'recover') {
      // 先抬回柄端，再反向折刃，最后逐节缩柄；恢复过程不会重放攻击判定。
      angle = 130 + (-25 - 130) * clamp(f / 7);
      fold = -90 * (1 - clamp((f - 5) / 8));
      length = 54 - 12 * Math.min(3, Math.max(0, Math.floor((f - 13) / 2) + 1));
    }
    return { phase, frame: f, age, step: s.step, length, fold, angle,
      dx: phase === 'swing' && f === 0 ? 3 * e.facing : 0,
      dy: phase === 'lock' && f < 3 ? -2 : 0, hazard: s.hazard };
  }

  // 刀刃先用整数多边形逐层刻出，再交给现有 variant 做最近邻旋转；不使用 Canvas 抗锯齿路径。
  const blade = px.buffer(22, 38);
  px.poly(blade, [[3,3],[8,1],[14,4],[18,10],[19,20],[16,28],[9,36],[12,25],[12,16],[9,10],[3,8]], C.ink);
  px.poly(blade, [[4,4],[8,3],[13,5],[16,11],[17,20],[15,27],[11,32],[14,24],[14,15],[10,8],[4,7]], C.steel);
  px.poly(blade, [[7,4],[12,6],[15,12],[16,21],[14,26],[14,16],[10,9],[5,7]], C.purple);
  px.lines(blade, [[8,3],[13,5],[17,11],[18,20],[15,28],[10,34]], C.edge);
  px.line(blade, 7, 5, 11, 7, C.metal);
  px.box(blade, 2, 2, 5, 7, C.ink); px.line(blade, 3, 3, 3, 6, C.metal);

  function rod(length) {
    if (rods.has(length)) return rods.get(length);
    const p = px.buffer(9, 70), top = 60 - length;
    px.box(p, 2, top, 6, 61, C.ink); px.box(p, 3, top + 1, 5, 60, C.wood);
    px.line(p, 3, top + 2, 3, 59, C.grain);
    for (let y = 60 - 18; y >= top; y -= 12) {
      px.box(p, 2, y, 6, y + 2, C.ink); px.line(p, 3, y, 5, y, C.metal);
      px.line(p, 3, y + 1, 5, y + 1, C.purple);
    }
    px.box(p, 2, 59, 6, 62, C.ink); px.line(p, 3, 60, 5, 60, C.metal);
    rods.set(length, p); return p;
  }
  function turn(x, y, degrees) {
    const a = degrees * Math.PI / 180;
    return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  }
  function stampBlade(P, x, y, p, alpha = 1, extra = 0, white = false) {
    const v = px.variant(blade, 0, 0, blade.w, blade.h,
      { ax: 3, ay: 4, rotDeg: p.angle + p.fold + extra, sil: white ? C.white : null });
    px.stamp(P, v, x, y, alpha);
  }
  function weapon(P, e, p, front, x, y) {
    // 局部缓冲先画左右一致的像素，再整体镜像，刀柄接缝、关节和残影因此一起翻转。
    const glint = p.phase === 'folded' && Math.floor(e.ownT * 60 + 1e-6) % 12 === 0;
    const blur = p.phase === 'unfold' && p.frame === 1, lock = p.phase === 'lock' && p.frame === 0;
    const key = `${front}/${p.phase}/${p.length}/${p.fold}/${p.angle}/${glint}/${blur}/${lock}`;
    let buf = layers.get(key);
    const hx = 80, hy = 108;
    if (!buf) {
    buf = px.buffer(160, 160);
    const tip = turn(0, 9 - p.length, p.angle), tx = hx + tip[0], ty = hy + tip[1];
    if (!front) {
      const r = rod(p.length), v = px.variant(r, 0, 0, r.w, r.h, { ax: 4, ay: 51, rotDeg: p.angle });
      px.stamp(buf, v, hx, hy);
    }
    if (front === (p.phase !== 'folded')) {
      // 展刃开始的下一帧仅保留一张前帧残影，避免把机械铰链画成一直发光的扇子。
      if (blur) stampBlade(buf, tx, ty, p, .4, 5);
      stampBlade(buf, tx, ty, p);
      if (lock) {
        const rim = px.variant(blade, 0, 0, blade.w, blade.h,
          { ax: 3, ay: 4, rotDeg: p.angle + p.fold, outline: C.white, sil: C.white });
        px.stamp(buf, rim, tx, ty); stampBlade(buf, tx, ty, p);
        for (const [dx, dy] of [[-6,0],[6,0],[0,-6],[0,6]]) px.line(buf, tx + dx * .6, ty + dy * .6, tx + dx, ty + dy, C.white);
      }
      if (glint) {
        const glint = turn(14, 17, p.angle); px.plot(buf, tx + glint[0], ty + glint[1], C.white);
      }
    }
    // 同一机械姿态复用像素层，避免每个渲染帧生成新 variant 缓存和大块数组。
    if (layers.size >= 96) layers.delete(layers.keys().next().value);
    layers.set(key, buf);
    }
    const scale = G.actorScale ? G.actorScale(e) : e.scale, mirrored = px.variant(buf, 0, 0, buf.w, buf.h,
      { ax: hx, ay: hy, flip: e.facing < 0, scale });
    px.stamp(P, mirrored, x - 10 * scale * e.facing, y - 27 * scale, oAlpha(e));
  }
  const oAlpha = e => e.alpha == null ? 1 : e.alpha;
  function crescent(P, h, age, cx, cy) {
    if (age >= 10 || age < 0) return;
    const mid = (h.x0 + h.x1) / 2 - cx, y = (h.y0 + h.y1) / 2 - cy, rx = (h.x1 - h.x0) / 2;
    // 两端贴住危险区横线，弧高限制在危险区的 ±9px 内，不能把命中提示画到飘浮身体上。
    for (let tail = 4; tail >= 0; tail--) {
      const at = age - tail;
      if (at < 0 || at > 5) continue;
      const a = (1 - tail / 5) * (1 - Math.max(0, age - 5) / 5), ry = 8 - at * .8;
      for (let i = 0; i < 48; i++) {
        const t = Math.PI * i / 48, t2 = Math.PI * (i + 1) / 48;
        const x0 = mid - Math.cos(t) * rx, x1 = mid - Math.cos(t2) * rx;
        const y0 = y - Math.sin(t) * ry + tail, y1 = y - Math.sin(t2) * ry + tail;
        px.line(P, x0, y0, x1, y1, '#49226e', a, 5);
        px.line(P, x0, y0, x1, y1, '#c5a2fa', a, 3);
        px.line(P, x0, y0, x1, y1, C.white, a);
      }
    }
  }
  function session(g, draw) {
    const own = !px.cur, P = px.cur || px.begin(g);
    try { draw(P); } finally { if (own) px.end(); }
  }
  const draw = G.Actor.prototype.draw, frameIndex = G.Actor.prototype.frameIndex;
  const bodyLayer = G.mkCanvas(320, 240, true), eraseLayer = G.mkCanvas(320, 240, true), masks = new Map();
  function drawBody(e, g, x, y, options) {
    const at = e.atlasFor(e.anim), f = e.frameIndex(), meta = G.D.chars.death13;
    const pixels = at.pix(e.anim, f, false);
    if (!pixels) return;
    const ratio = window.JOJO_STAND_PREVIEW?.ratios().death13 || 1;
    const key = `${at.key}/${e.anim}/${f}/${ratio}`;
    let mask = masks.get(key);
    if (!mask) {
      mask = px.buffer(pixels.w, pixels.h);
      const angled = ['float', 'swing'].includes(e.anim);
      for (let yy = 0; yy < pixels.h; yy++) for (let xx = 0; xx < pixels.w; xx++) {
        const sx = (xx - pixels.ox) / ratio + meta.pivot[0], sy = (yy - pixels.oy) / ratio + meta.pivot[1];
        // 原画自带长柄折刃；仅遮去手外侧的旧武器，保留抬手区域和所有身体像素。
        const hand = sx < (angled ? 100 : 99) && sy >= (angled ? 57 : 61) && sy <= (angled ? 64 : 67);
        if (sx >= 93 && !hand && pixels.u32[yy * pixels.w + xx] >>> 24) mask.u32[yy * pixels.w + xx] = 0xffffffff;
      }
      masks.set(key, mask);
    }
    const bg = bodyLayer.g, mg = eraseLayer.g;
    bg.clearRect(0, 0, 320, 240); mg.clearRect(0, 0, 320, 240);
    // 在透明临时层调用原身体绘制，原帧、受伤闪色和描边继续生效，不能擦到已经画好的背景。
    draw.call(e, bg, e.x - 160, e.y - e.z + e._pivotDy() - 160, { ...options, ghosts: false });
    session(mg, P => px.stamp(P, px.variant(mask, 0, 0, mask.w, mask.h,
      { ax: pixels.ox, ay: pixels.oy, flip: e.facing < 0, scale: G.actorScale ? G.actorScale(e) : e.scale, rotDeg: e.rot * 180 / Math.PI }), 160, 160));
    bg.globalCompositeOperation = 'destination-out'; bg.drawImage(eraseLayer, 0, 0); bg.globalCompositeOperation = 'source-over';
    g.drawImage(bodyLayer, Math.round(x) - 160, Math.round(y) - 160);
  }
  G.Actor.prototype.frameIndex = function () {
    const f = frameIndex.call(this);
    if (this.cid !== 'death13') return f;
    const p = pose(this);
    return p.phase === 'lock' && p.frame < 3 ? (f + p.frame % 2) % this.atlasFor(this.anim).frames(this.anim, this.skin) : f;
  };
  G.Actor.prototype.draw = function (g, cx, cy, options = {}) {
    if (this.cid !== 'death13' || !this.visible || this.alpha <= 0 || this.dead || this.remove) return draw.call(this, g, cx, cy, options);
    const p = pose(this), x = this.x - cx + p.dx, y = this.y - this.z - cy + this._pivotDy() + p.dy;
    session(g, P => weapon(P, this, p, false, x, y));
    // 只偏移绘制相机，身体前倾和上扬不写回 x/y/z，避免改变任何判定和 AI 距离。
    drawBody(this, g, x, y, options);
    session(g, P => weapon(P, this, p, true, x, y));
  };
  const updateEnemy = G.combat.updateEnemy, hazard = G.combat.hazard;
  G.combat.updateEnemy = function (e, dt) {
    if (e.cid !== 'death13') return updateEnemy(e, dt);
    const n = e.mem.n || 0, s = state(e), result = updateEnemy(e, dt);
    // 梦二的章节 brain 覆盖保留原有五拍放水逻辑；只观察节拍，不替换它的控制流程。
    if ((e.mem.n || 0) > n) beat(e, e.mem.n);
    if (s.phase === 'swing' && frames(e, s.at) >= 30 && !s.recovered) {
      s.recovered = true;
      if (e.anim === 'swing') e.play('float');
    }
    return result;
  };
  G.combat.hazard = function (options) {
    const h = hazard(options);
    if (h.owner?.cid === 'death13' && h.fxActive === 'scythe_sweep') sweep(h.owner, h);
    return h;
  };
  // 特效仍由原 hazard 激活；保留它的参数和签名，只换像素图案，尾光额外延续四帧。
  const oldSweep = G.FX.scythe_sweep, drawPixel = G.world.drawPixel;
  G.FX.scythe_sweep = function (P, x, y, t, t0, kw = {}) {
    if (kw.hz?.owner?.cid === 'death13') return;
    return oldSweep(P, x, y, t, t0, kw);
  };
  G.world.drawPixel = function (P, layer) {
    drawPixel.call(this, P, layer);
    if (layer !== 'mid' || this.insert) return;
    for (const e of this.stage?.actors || []) {
      if (e.cid !== 'death13' || e.dead || e.remove || !e.visible) continue;
      const s = state(e), p = pose(e);
      if (s.phase === 'swing' && s.hazard?.phase !== 'warn') crescent(P, s.hazard, p.age, G.cam.x || 0, G.cam.y || 0);
    }
  };
  G.scythe = { beat, inspect: e => ({ ...pose(e), hazard: undefined }) };
})();
