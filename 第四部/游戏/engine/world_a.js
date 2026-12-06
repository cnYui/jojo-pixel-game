// 世界（包 4）：Actor、Stage、G.world（更新顺序、镜头、互动 / 触发 / 替身调查入口、影子、纵深排序绘制、残影、插入画面、时停 over pass）
// world.js 按顺序拆成 3 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_world || (window.JOJO_PARTS.engine_world = { links: [] });

  const G = window.G;
  G.STAGES = {};

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const dbgSet = (name, v) => { const d = G.dbg; if (d && d[name] && d[name].add) d[name].add(v); };
  const ev = (type, data) => { if (G.dbg && G.dbg.ev) G.dbg.ev(type, data); };
  const now = () => (G.clk ? G.clk.world : 0);
  const T = () => G.time || null;
  const frozenOf = (a) => { const t = T(); return !!(t && t.isFrozen && t.isFrozen(a)); };
  const overOn = () => { const t = T(); return !!(t && t.overActive && t.overActive()); };
  const sBusy = () => !!(G.S && G.S.busy);
  const uiBlocking = () => !!(G.ui && G.ui.blocking && G.ui.blocking());
  const run = (fn) => { if (G.S && G.S.run) G.S.run(fn).catch(G.cancelIgnore); };
  const FROZEN_OUTLINE = '#f0e8c0';
  const GHOST_LIFE = 0.25;

  let uidN = 0;

  // ------------------------------------------------------------------ 角色
  class Actor {
    constructor(cid, x = 0, y = 0, o = {}) {
      const D = G.D || {};
      const isProp = typeof cid === 'string' && (cid.indexOf('scene:') === 0 || cid.indexOf('prop:') === 0);
      const m = isProp ? null : (D.chars || {})[cid];
      const kit = o.kit && typeof o.kit === 'object' ? o.kit : G.KITS ? G.KITS[o.kit || cid] || null : null;
      const option = (key, fallback) => o[key] !== undefined ? o[key] : kit && kit[key] !== undefined ? kit[key] : fallback;
      // 身份
      this.uid = ++uidN;
      this.cid = cid;
      this.id = o.id || cid;
      this.atlas = G.atlas(cid);
      this.name = o.name || (m && m.name) || (D.heroes && D.heroes[cid] && D.heroes[cid].cn) || cid;
      // alt = 候选图集 cid（数组；写成单个字符串也认——以前字符串会在这里抛错，剧情 S.run 卡死）
      this.alt = [].concat(o.alt || []).filter((id) => typeof id === 'string' && D.chars && D.chars[id]).map((id) => G.atlas(id));
      this.team = o.team || 'npc';
      this.kit = kit;
      this.boss = !!o.boss;
      this.vip = !!o.vip;
      this.mem = {};
      // 位置
      this.x = x; this.y = y; this.z = o.z || 0;
      this.vx = 0; this.vy = 0; this.vz = 0;
      this.facing = o.facing || 1;
      this.scale = o.scale || 1;
      this.bodyW = o.bodyW || (m && m.bodyW) || 6;
      this.top = o.top || (m && m.top) || null;
      this.pivotMode = o.pivot === 'center' || o.pivotMode === 'center' ? 'center' : 'foot';
      this.fly = option('fly', null);
      this.laneOff = (G.rand ? G.rand(-5, 5) : 0);
      // 动画
      this.idleAnim = option('idleAnim', option('idle', o.anim || 'idle'));
      this.anim = this.idleAnim;
      this.animT = G.rand ? G.rand(0, 2) : 0;
      this.animSpeed = 1;
      this.frozen = null;
      this.skin = o.skin || null;
      this.hold = false;
      this.script = null;
      this.rot = 0;
      this.alpha = o.alpha == null ? 1 : o.alpha;
      this.visible = o.visible !== false;
      this.shadow = o.shadow == null ? !(typeof cid === 'string' && cid.indexOf('prop:') === 0) : !!o.shadow;
      this.shadowW = o.shadowW || 14 * this.scale;
      this.flash = 0;
      this.tint = o.tint || null;
      this.outline = null;
      this.auraFlame = null;
      this.ghostOn = false;
      this.ghosts = [];
      this.ghostColor = null;
      this.ownT = 0;
      // 互动
      this.talk = o.talk || null;
      this.label = o.label || null;
      this.talkRy = o.talkRy || 22;
      this.noTurn = !!o.noTurn;
      this.emote = null;
      this.onStand = o.onStand || null;
      this.standReact = o.standReact !== false;
      // 数值
      this.maxHp = this.hp = o.hp || (kit && kit.hp) || 100;
      this.energy = 0;
      this.energyMax = 100;
      this.minHp = o.minHp || 0;
      this.dmgMul = option('dmgMul', null);
      this.dmgIn = 1;
      this.dmgOut = o.dmgOut || 1;
      this.invuln = 0;
      this.iframe = 0;
      this.stopT = 0;
      this._hitUi = -1;                // 最近一次被打中（会进受击状态的那种）的界面时钟（combat.hit 记；全局顿帧里据此做 ±1 px 抖动）
      this._flashFx = null;            // 重击白闪（combat.hit 记；draw 里按界面时钟算 alpha，见 flashNow）
      this._squash = null;             // 重击后头 2 帧的倾斜 / 压扁（combat.hit 记；见 squashNow）
      this.slowK = 1;
      this.armor = option('armor', false);
      this.poise = 0;
      this.poiseMax = o.poiseMax || (kit && kit.poiseMax) || 0;
      this.breakT = 0;
      this.poiseIdleT = 0;
      this.chainT = 0;
      this.chainGapT = 0;
      this.untargetable = !!o.untargetable;
      this.hidden = false;
      // 控制效果
      this.rootT = 0;
      this.stunT = 0;
      this.burn = null;
      this.rootImmuneT = 0;
      this.rootBy = null;
      // 状态
      this.state = 'idle';
      this.stateT = 0;
      this.atk = null;
      this.atkT = 0;
      this.combo = -1;
      this.rush = null;
      this.rushCdT = 0;
      this.dodgeCd = 0;
      this.dodgeT0 = -Infinity;
      this.grazed = false;
      this.guardT = 0;
      this.guardRelT = 0;
      this.parryUntil = -Infinity;
      this.parryLockUntil = -Infinity;
      this.lastGuardPressT = -Infinity;
      this.firstParryDone = false;
      this.nextMul = 1;
      this.nextMulT = 0;
      this.hurtEnergyT = 0;
      this.tsGuard = false;
      this.cool = G.rand ? G.rand(0.6, 1.4) : 1;
      this.focus = null;
      this.focusT = 0;
      this.tele = null;
      this.downT = 0;
      this.dead = false;
      this.remove = false;
      this.koStyle = option('koStyle', o.boss ? 'ko' : 'fly');
      // 替身
      this.stand = null;
      this.standId = null;
      this.standPos = option('standPos', null);
      // 队伍
      this.follow = null;
      this.followSlot = 0;
      this.leadable = true;
      this.look = null;
      // AI
      this.moves = o.moves || (kit && kit.moves) || [];
      this.moveCd = {};
      this.pattern = o.pattern || (kit && kit.pattern) || null;
      this.patternI = 0;
      this.brain = o.brain || (kit && kit.brain) || null;
      this.range = o.range || 25;
      this.ranged = o.ranged || 0;
      this.noCharge = !!o.noCharge;
      this.speed = o.speed || (kit && kit.speed) || 72;
      this.phases = o.phases || null;
      this.phaseI = 0;
      this.onKo = o.onKo || null;
      this.koTo = o.koTo || null;
      this.koImpact = !!o.koImpact;
      this.targetPick = option('targetPick', null);
      this.onHitBy = option('onHitBy', null);
      this.onShotNear = option('onShotNear', null);
      this.evadeWord = o.evadeWord || '它躲开了！';
      this.breakable = o.breakable || null;
      // 替身：o.stand > kit.standId > heroes[cid].stand
      const sid = o.stand !== undefined ? o.stand : (kit && kit.standId) || (D.heroes && D.heroes[cid] && D.heroes[cid].stand) || null;
      if (sid) this.setStand(sid);
    }
    play(name, o = {}) {
      if (this.anim !== name || o.restart) { this.anim = name; this.animT = 0; this.frozen = null; }
      this.animSpeed = o.speed || 1;
    }
    // 附加图集（原片场景里的特殊动作）：本体没有、附加图集有（不经通用回退）的动作到那里找
    atlasFor(name) {
      if (this.alt.length) for (const at of this.alt) if (at.has(name, this.skin)) return at;
      return this.atlas;
    }
    frameIndex() {
      const at = this.atlasFor(this.anim);
      if (this.frozen != null) return Math.max(0, Math.min(at.frames(this.anim, this.skin) - 1, this.frozen | 0));
      if (this.atk?.bodySeq && this.anim === this.atk.body) {
        const frame = this.atk.bodySeq.find(([, until]) => this.atkT < until);
        return frame ? frame[0] : 0;
      }
      if (this.tele && G.MOVES[this.tele.move]?.bodySeq) return 0;
      return at.frameAt(this.anim, this.animT, this.animSpeed, this.skin);
    }
    animDone() { return this.atlasFor(this.anim).done(this.anim, this.animT, this.animSpeed, this.skin); }
    topPx() { return this.top != null ? this.top : this.atlas.topPx(); }
    headY() { return this.y - this.z - this.topPx() * this.scale; }
    side() { return this.team === 'player' || this.team === 'ally' ? 'good' : this.team; }
    ghostCol() {
      if (this.ghostColor) return this.ghostColor;
      if (this.stand) return this.stand.color;
      const S = (G.D && G.D.stands) || {};
      const h = G.D && G.D.heroes && G.D.heroes[this.cid];
      return (h && S[h.stand] && S[h.stand].aura) || '#ffffff';
    }
    _pivotDy() { return this.pivotMode === 'center' ? -(this.atlas.ch - this.atlas.py) * this.scale : 0; }
    // 残影（旧 → 新）：tint {ghostColor, 0.45} + dither 0.2 → 0.55，每个 0.25 s 淡掉
    drawGhosts(g, camX, camY) {
      const gs = this.ghosts, n = gs.length;
      if (!n || !this.visible) return;
      const col = this.ghostCol(), dy = this._pivotDy();
      for (let i = 0; i < n; i++) {
        const gh = gs[i], age = this.ownT - gh.t;
        if (age >= GHOST_LIFE || age < 0) continue;
        const base = n > 1 ? 0.2 + (0.55 - 0.2) * (i / (n - 1)) : 0.55;
        const dth = base * (1 - age / GHOST_LIFE);
        if (dth <= 0.03) continue;
        this.atlasFor(gh.anim).draw(g, gh.anim, gh.frame, gh.x - camX, gh.y - gh.z - camY + dy, {
          flip: gh.facing < 0, scale: gh.scale, skin: gh.skin, tint: { color: col, k: 0.45 }, dither: dth,
        });
      }
    }
    draw(g, camX, camY, o = {}) {
      if (!this.visible || this.alpha <= 0) return;
      if (o.ghosts !== false) this.drawGhosts(g, camX, camY);
      const wt = now();
      let sx = this.x - camX;
      const sy = this.y - this.z - camY + this._pivotDy();
      let alpha = this.alpha;
      if (this.invuln > 0 && (this.team === 'player' || this.team === 'ally') && Math.floor(wt * 20) % 2 === 0) alpha *= 0.45;
      if (this.iframe > 0 && this.state === 'dodge' && Math.floor(wt * 30) % 2 === 1) alpha *= 0.6;
      // 受击抖动 ±1 px：局部顿帧（stopT，轻击 J1 / J2）按世界时钟；全局顿帧里被打中的人（重击）世界时钟停了，
      //   相位改按界面时钟走（以前重击用全局顿帧，目标站着不抖）
      const gst = G.hitStopAll_t > 0 && Math.abs(this._hitUi - G.hitStopAll_ui) <= 0.1;      // 这一下全局顿帧开始前后 6 帧内被打中的人（必杀的顿帧是打完几下以后才调的）
      if ((this.stopT > 0 && this.state === 'hurt') || (gst && (this.state === 'hurt' || this.state === 'launched'))) sx += Math.floor((gst ? G.clk.ui : wt) * 30) % 2 ? 1 : -1;
      const at = this.atlasFor(this.anim), fr = this.frameIndex(), flip = this.facing < 0;
      if (this.auraFlame && G.fx && G.fx.auraFlame) {
        const r = G.fx.auraFlame(this.cid, this.anim, fr, flip, this.scale, this.ownT, this.auraFlame);
        if (r && r.canvas) g.drawImage(r.canvas, Math.round(sx) - r.ox, Math.round(sy) - r.oy);
      }
      const dopt = {
        flip, scale: this.scale, rot: this.rot, alpha, flash: this.flashNow(), tint: this.tint,
        outline: o.outline || this.outline, skin: this.skin, sil: o.sil, backlit: o.backlit, rim: o.rim, dither: o.dither,
      };
      const sq = this.squashNow();
      if (sq && !this.rot && !at.missing && at.ready() && !at.resolve(this.anim, this.skin).rot) squashDraw(g, at, this.anim, fr, sx, sy, dopt, sq);
      else at.draw(g, this.anim, fr, sx, sy, dopt);
    }
    // 受击白闪的 alpha：轻击是随世界时间衰减的 this.flash；重击（combat.hit 记的 _flashFx）按界面时钟：
    //   满亮 hold 帧再线性衰减 decay 帧（界面时钟不被全局顿帧冻住，闪白正好落在顿帧的冻结画面里）；两者取大
    flashNow() {
      const fx = this._flashFx;
      if (!fx) return this.flash;
      const n = Math.round((G.clk.ui - fx.t0) * 60), hold = Math.round(fx.hold * 60), dec = Math.max(1, Math.round(fx.decay * 60));
      const a = n < 0 ? 0 : n < hold ? fx.peak : fx.peak * (1 - (n - hold + 1) / (dec + 1));
      if (a <= 0) { this._flashFx = null; return this.flash; }
      return Math.max(this.flash, a);
    }
    // 重击后头几帧的倾斜 / 压扁参数；过了就清掉（只改画面，判定盒和坐标都不动）
    squashNow() {
      const s = this._squash;
      if (!s) return null;
      const c = (G.combat && G.combat.CFG && G.combat.CFG.squash) || { frames: 2, lean: 2, drop: 8 };
      const n = Math.round((G.clk.ui - s.t0) * 60);
      if (n < 0 || n >= c.frames) { this._squash = null; return null; }
      return { dir: s.dir, lean: c.lean, drop: c.drop };
    }
    setStand(standId) {
      const sd = standId && G.D && G.D.stands ? G.D.stands[standId] : null;
      if (this.stand && this.stand.dispose) this.stand.dispose();
      this.stand = null;
      this.standId = standId || null;
      if (!standId || (sd && sd.kind === 'object') || !G.Stand) return null;
      this.stand = new G.Stand(this, standId);
      return this.stand;
    }
  }
  G.Actor = Actor;

  // ------------------------------------------------------------------ 地图
  class Stage {
    constructor(def) {
      this.def = def;
      this.id = def.id;
      const spec = def.bg && G.D && G.D.bg ? G.D.bg[def.bg] : null;
      if (def.bg && !spec) dbgSet('missingImg', 'bg/' + def.bg);
      this.bgSpec = spec || null;
      this.bg = new G.Background(spec || { layers: [] });
      const walk = spec && spec.walk;
      this.x0 = def.x0 == null ? 0 : def.x0;
      this.x1 = def.x1 == null ? (spec && spec.w) || G.W : def.x1;
      this.mapX0 = this.x0; this.mapX1 = this.x1;     // 地图本来的左右范围（战斗会把 x0 / x1 临时改成场地，镜头夹取要用这个）
      this.yMin = def.yMin == null ? (walk ? walk[0] : 150) : def.yMin;
      this.yMax = def.yMax == null ? (walk ? walk[1] : 176) : def.yMax;
      this.ground = def.ground == null ? (spec && spec.ground) || this.yMin : def.ground;
      this.actors = [];
      this.props = (def.props || []).filter((p) => p.type !== 'breakable').map((p) => Object.assign({}, p));
      this.hotspots = (def.hotspots || []).map((h) => Object.assign({}, h));
      this.triggers = (def.triggers || []).map((t) => Object.assign({ fired: false }, t));
      this.obstacles = (def.obstacles || []).map((ob) => Object.assign({}, ob));
      this.camX = def.camX || 0;
      this.camY = 0;
      this.camTarget = null;
      this.lock = null;
      this.t = 0;
      this.state = Object.assign({}, def.state || {});
      this.anchors = Object.assign({}, spec && spec.anchors, def.anchors);
      this.onLook = def.onLook || null;
    }
    add(a) { if (this.actors.indexOf(a) < 0) this.actors.push(a); a.remove = false; return a; }
    find(id) { return this.actors.find((a) => a.id === id && !a.remove); }
    bounds() { return this.lock ? [this.lock.x0 + 10, this.lock.x1 - 10] : [this.x0 + 8, this.x1 - 8]; }
  }
  G.Stage = Stage;

  // ------------------------------------------------------------------ 受击压扁（整数像素，只改画面）
  //   先把人画到小画布，再按行拷回屏幕：脚底以上每 drop 行抽掉 1 行（压矮约 1/drop），第 h 行再按高度比例横移 lean × h / 全高 个整数像素
  //   （头往被打的方向倾）。没有非整数缩放、没有旋转，行与行之间还是整像素格子
  let sqCv = null;
  function squashDraw(g, at, anim, fr, sx, sy, o, sq) {
    const sc = o.scale || 1, pad = 12;
    const hx = Math.ceil(Math.max(at.px, at.cw - at.px) * sc) + pad, up = Math.ceil(at.py * sc) + pad, dn = Math.ceil((at.ch - at.py) * sc) + pad;
    const W = hx * 2, H = up + dn;
    if (!sqCv || sqCv.width < W || sqCv.height < H) sqCv = G.mkCanvas(Math.max(W, sqCv ? sqCv.width : 0), Math.max(H, sqCv ? sqCv.height : 0), true);
    const tg = sqCv.g;
    tg.setTransform(1, 0, 0, 1, 0, 0);
    tg.globalAlpha = 1;
    tg.globalCompositeOperation = 'source-over';
    tg.imageSmoothingEnabled = false;
    tg.clearRect(0, 0, sqCv.width, sqCv.height);
    at.draw(tg, anim, fr, hx, up, o);
    const X = Math.round(sx) - hx, Y = Math.round(sy), top = Math.max(8, Math.round(at.topPx() * sc));
    for (let y = 0; y < H; y++) {
      const h = up - y;                                   // 脚底线以上第几行（≥ 1 在脚上）
      let dy = Y + (y - up), shear = 0;
      if (h >= 1) {
        if (h % sq.drop === 0) continue;                  // 抽掉的行
        const hd = h - Math.floor(h / sq.drop);           // 抽行以后离脚底的高度
        dy = Y - hd;
        shear = Math.round(sq.dir * sq.lean * Math.min(1, hd / top));
      }
      g.drawImage(sqCv, 0, y, W, 1, X + shear, dy, W, 1);
    }
  }

  // ------------------------------------------------------------------ 影子（fx.shadow：两级椭圆，乘法变暗；小画布预先做好，multiply 画上去）
  const shadowCache = new Map();
  function shadowCanvas(w) {
    w = Math.max(2, Math.round(w));
    let c = shadowCache.get(w);
    if (c) return c;
    const h = Math.max(2, Math.round(w * 0.28));
    c = G.mkCanvas(w, h, true);
    const g = c.g || c.getContext('2d');
    const id = g.createImageData(w, h), u = new Uint32Array(id.data.buffer);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ex = (x + 0.5 - w / 2) / (w / 2), ey = (y + 0.5 - h / 2) / (h / 2), d = ex * ex + ey * ey;
      const v = d <= 0.45 ? 166 : d <= 1 ? 206 : -1;
      if (v >= 0) u[y * w + x] = (0xff000000 | (v << 16) | (v << 8) | v) >>> 0;
    }
    g.putImageData(id, 0, 0);
    shadowCache.set(w, c);
    return c;
  }

  // ------------------------------------------------------------------ 道具（地图 props）
  function drawProp(g, p, camX, camY, t) {
    const x = Math.round(p.x - camX), y = Math.round(p.y - camY);
    switch (p.type) {
      case 'image': {
        const im = G.image(p.image);
        if (!im || !G.ready(im)) break;
        if (p.screen) g.drawImage(im, p.sx || 0, p.sy || 0);
        else g.drawImage(im, x - (p.ax || 0), Math.round(y - (p.z || 0)) - (p.ay || 0));
        break;
      }
      case 'sprite': {
        const A = G.propAtlas(p.sprite || p.id);
        const f = p.frame != null ? p.frame : A.frameAt('idle', t * (p.speed || 1));
        A.draw(g, 'idle', f, x, y - (p.z || 0), { flip: !!p.flip, scale: p.scale || 1, alpha: p.alpha, rot: p.rot || 0 });
        break;
      }
      case 'rects':
        for (const [dx, dy, w, h, c] of p.rects || []) { g.fillStyle = c; g.fillRect(x + dx, Math.round(y - (p.z || 0)) + dy, w, h); }
        break;
      case 'custom': if (p.draw) p.draw(g, x, y, t); break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ 世界
  const ghostLast = new WeakMap();   // 残影：上一次快照的 ownT
  const burnFx = new WeakMap();      // 着火：挂在人身上的 fire 实例
  const reactT = new WeakMap();      // NPC 的亮替身反应：上一次的 world 时刻
  const items = [];

  Object.assign(P, {
    G, clamp, ev, now, T, frozenOf, overOn, sBusy, uiBlocking, run, FROZEN_OUTLINE, GHOST_LIFE,
    Actor, Stage, shadowCanvas, drawProp, ghostLast, burnFx, reactT, items,
  });
})();
