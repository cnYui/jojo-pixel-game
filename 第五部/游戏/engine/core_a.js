// 底座：G 命名空间、常量、工具（源码 engine/core.py 移植）、三个时钟、主循环、场景、等待、黑幕 / 闪色 / 震屏 / 顿帧 / 慢放、两层画布与合成、镜头与坐标换算、设置与存储、G.dbg 基础（技术约定 §2、§4.1）
// core.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_core || (window.JOJO_PARTS.engine_core = { links: [] });
  // 后面几份里的名字，最后一份装完时接上。
  let report, safeStep, safeRender;
  P.links.push(() => ({
    report, safeStep, safeRender,
  } = P));

  const G = (window.G = {});
  G.W = 320;
  G.H = 180;
  G.UW = 640;
  G.UH = 360;
  G.D = window.GAME_DATA;          // data/data_meta.js 没加载时是 undefined（main.js 的 boot 会提示先构建）

  // ================================================================ 工具（core.py 移植，技术约定 §4.1.1）
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.mod = (a, n) => ((a % n) + n) % n;
  G.rand = (a = 0, b = 1) => a + Math.random() * (b - a);
  G.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  G.sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
  // 固定种子的随机数（mulberry32，同银魂 core.js:28-36）
  G.prng = (seed) => {
    let a = (seed * 2654435761) >>> 0 || 1;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  // core.py hash01：FNV 变体。非整数参数先 round(x·997)（JS 分不清 3 和 3.0，只要求自身确定）
  G.hash01 = function () {
    let h = 2166136261;
    for (let i = 0; i < arguments.length; i++) {
      const x = arguments[i];
      const v = Number.isInteger(x) ? x : Math.round(x * 997);
      h = (h ^ (v >>> 0)) >>> 0;
      h = Math.imul(h, 16777619) >>> 0;
      h = (h ^ (h >>> 13)) >>> 0;
      h = Math.imul(h, 0x5bd1e995) >>> 0;
      h = (h ^ (h >>> 15)) >>> 0;
    }
    return h / 4294967296;
  };
  G.hrange = function (a, b) {
    return a + (b - a) * G.hash01.apply(null, Array.prototype.slice.call(arguments, 2));
  };
  G.noise1 = (x, seed = 0) => {
    const i = Math.floor(x), f = x - i;
    const a = G.hash01(i, seed) * 2 - 1, b = G.hash01(i + 1, seed) * 2 - 1;
    const u = f * f * (3 - 2 * f);
    return a + (b - a) * u;
  };
  // core.py ease(u, kind)：linear in out io in3 out3 back bounce elastic step
  G.ease = function (u, kind = 'io') {
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    switch (kind) {
      case 'linear': return u;
      case 'in': return u * u;
      case 'out': return 1 - (1 - u) * (1 - u);
      case 'io': return u * u * (3 - 2 * u);
      case 'in3': return u * u * u;
      case 'out3': return 1 - (1 - u) * (1 - u) * (1 - u);
      case 'back': { const s = 1.70158, v = u - 1; return v * v * ((s + 1) * v + s) + 1; }
      case 'bounce': {
        const n1 = 7.5625, d1 = 2.75;
        if (u < 1 / d1) return n1 * u * u;
        if (u < 2 / d1) { u -= 1.5 / d1; return n1 * u * u + 0.75; }
        if (u < 2.5 / d1) { u -= 2.25 / d1; return n1 * u * u + 0.9375; }
        u -= 2.625 / d1;
        return n1 * u * u + 0.984375;
      }
      case 'elastic':
        if (u === 0 || u === 1) return u;
        return Math.pow(2, -10 * u) * Math.sin(((u * 10 - 0.75) * (2 * Math.PI)) / 3) + 1;
      case 'step': return u >= 1 ? 1 : 0;
      default: return u;
    }
  };
  // 银魂兼容别名（G.ease.out(t) 这种写法）：out = out3、in = in3、inOut = 三次、outBack = back
  const cl01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
  G.ease.out = (t) => { t = cl01(t); return 1 - (1 - t) * (1 - t) * (1 - t); };
  G.ease.in = (t) => { t = cl01(t); return t * t * t; };
  G.ease.inOut = (t) => { t = cl01(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  G.ease.outBack = (t) => G.ease(t, 'back');
  G.prog = (t, t0, t1) => (t1 <= t0 ? (t >= t1 ? 1 : 0) : cl01((t - t0) / (t1 - t0)));
  G.tw = (t, t0, t1, a, b, kind = 'io') => G.lerp(a, b, G.ease(G.prog(t, t0, t1), kind));
  // 关键帧：pts = [[t0, v0], [t1, v1], …]，v 可以是数组
  G.keys = (t, pts, kind = 'io') => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 0; i + 1 < pts.length; i++) {
      const ta = pts[i][0], va = pts[i][1], tb = pts[i + 1][0], vb = pts[i + 1][1];
      if (t <= tb) {
        const u = G.ease(G.prog(t, ta, tb), kind);
        if (Array.isArray(va)) return va.map((x, j) => G.lerp(x, vb[j], u));
        return G.lerp(va, vb, u);
      }
    }
    return pts[pts.length - 1][1];
  };
  G.stepped = (t, fps = 12) => Math.floor(t * fps) / fps;
  G.wobble = (t, amp = 1, freq = 1, phase = 0) => amp * Math.sin(2 * Math.PI * (freq * t + phase));

  // core.py 的颜色表 C
  G.C = {
    black: [0, 0, 0], ink: [26, 16, 32], white: [255, 255, 255], cream: [239, 230, 210],
    night0: [8, 6, 22], night1: [20, 16, 52], night2: [40, 30, 90], night3: [70, 50, 130],
    dusk0: [60, 20, 70], dusk1: [150, 40, 90], dusk2: [240, 110, 80], dusk3: [255, 190, 90],
    sky0: [60, 120, 220], sky1: [110, 170, 240], sky2: [180, 220, 255],
    sea0: [10, 40, 90], sea1: [20, 80, 150], sea2: [60, 140, 200],
    sand0: [180, 110, 50], sand1: [225, 160, 80], sand2: [250, 210, 130],
    grass0: [30, 90, 50], grass1: [60, 150, 70],
    stone0: [60, 55, 70], stone1: [110, 100, 115], stone2: [170, 160, 165],
    red: [224, 48, 60], dred: [144, 24, 40], orange: [245, 144, 42],
    yellow: [255, 216, 60], gold: [200, 154, 32], green: [60, 192, 96],
    dgreen: [30, 122, 60], emerald: [40, 230, 140], cyan: [72, 216, 232],
    blue: [60, 100, 220], navy: [30, 40, 96], purple: [154, 76, 224],
    dpurple: [90, 40, 144], magenta: [240, 88, 180], pink: [255, 150, 200],
    menace: [170, 60, 220],
  };
  const rgbCache = new Map();
  // '#rrggbb' | '#rgb' | [r,g,b(,a)] | C 表里的名字 → [r,g,b]
  G.rgbOf = (c) => {
    if (Array.isArray(c)) return c.length === 3 ? c : [c[0] | 0, c[1] | 0, c[2] | 0];
    if (c == null) return [0, 0, 0];
    let v = rgbCache.get(c);
    if (v) return v;
    if (G.C[c]) v = G.C[c];
    else {
      let s = String(c).replace(/^#/, '');
      if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
      const n = parseInt(s.slice(0, 6), 16);
      v = Number.isNaN(n) ? [0, 0, 0] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    rgbCache.set(c, v);
    return v;
  };
  const hex2 = (n) => (n < 16 ? '0' : '') + n.toString(16);
  G.mixHex = (a, b, k) => {
    const x = G.rgbOf(a), y = G.rgbOf(b), u = cl01(k);
    return '#' + hex2(Math.round(x[0] + (y[0] - x[0]) * u)) + hex2(Math.round(x[1] + (y[1] - x[1]) * u)) + hex2(Math.round(x[2] + (y[2] - x[2]) * u));
  };

  // ================================================================ 存储与设置（§4.1.6）
  G.store = {
    get(key, def) {
      try {
        const v = localStorage.getItem('jojo-' + key);
        return v == null ? def : JSON.parse(v);
      } catch (e) { return def; }
    },
    set(key, val) {
      try { localStorage.setItem('jojo-' + key, JSON.stringify(val)); } catch (e) { /* 隐私模式 / 存满了：这次有效 */ }
    },
  };
  const SET_DEF = { reduceFlash: false, musicVol: 0.8, sfxVol: 0.9, grunts: false, mashHold: false, touchSize: 1 };
  G.settings = Object.assign({}, SET_DEF);
  (function loadSettings() {
    const s = G.store.get('settings', null);
    if (!s || typeof s !== 'object') return;
    for (const k in SET_DEF) if (typeof s[k] === typeof SET_DEF[k]) G.settings[k] = s[k];
  })();
  Object.defineProperty(G.settings, 'save', {
    enumerable: false,
    value() {
      const o = {};
      for (const k in SET_DEF) o[k] = G.settings[k];
      G.store.set('settings', o);
    },
  });

  // ================================================================ 调试基础（§4.1.7）
  G.dbg = {
    shot: null,
    events: [],
    counts: {},
    ev(type, data) {
      const e = Object.assign({ t: G.clk.ui, type }, data);
      this.events.push(e);
      if (this.events.length > 400) this.events.shift();
      this.counts[type] = (this.counts[type] || 0) + 1;
    },
    resetCounts() { this.counts = {}; },
    animFallbacks: new Set(), missingImg: new Set(), missingSfx: new Set(), missingGlyph: new Set(), missingHead: new Set(),
    fps: { avg: 60, min: 60 },
    autotest: /[?&]autotest=1/.test(location.search),
    hold: false,                       // 测试用：true 时主循环只画不走，由 tick() 手动推进
    tick(n = 1, dt = 1 / 60, draw = true) {         // 测试用：同步推进 n 个逻辑步，再画一帧
      for (let i = 0; i < n; i++) safeStep(dt);
      if (draw) safeRender();
    },
  };

  // ================================================================ 时钟、等待、场景（§2.3、§4.1.2–4.1.3）
  G.clk = { ui: 0, world: 0, flow: 0 };
  const waits = { ui: [], world: [] };
  let waiters = [];
  const pending = new Set();
  G.runId = 0;
  G.cancelled = (e) => !!(e && e.name === 'RunCancelled');
  G.cancelIgnore = (e) => { if (!G.cancelled(e)) console.error(e); };
  // 所有剧情等待属于同一轮运行，换章时必须让整条 await 链退出。
  G.runPromise = (executor) => new Promise((resolve, reject) => {
    const entry = { id: G.runId, reject, cleanup: null, settled: false, cleaned: false };
    pending.add(entry);
    const clean = () => {
      if (entry.cleaned || typeof entry.cleanup !== 'function') return;
      entry.cleaned = true;
      entry.cleanup();
    };
    const finish = (fn, value) => {
      if (entry.settled) return;
      entry.settled = true;
      pending.delete(entry);
      try { clean(); } catch (e) { reject(e); return; }
      fn(value);
    };
    entry.cancel = error => finish(reject, error);
    try {
      entry.cleanup = executor(v => finish(resolve, v), e => finish(reject, e));
      // 同步完成的执行器也可能在返回时才交出资源释放函数。
      if (entry.settled) clean();
    }
    catch (e) { finish(reject, e); }
  });
  G.cancelRun = () => {
    G.runId++;
    const error = new Error('这一轮剧情已结束'); error.name = 'RunCancelled';
    for (const entry of Array.from(pending)) {
      if (entry.id === G.runId) continue;
      entry.cancel(error);
    }
    waits.ui = []; waits.world = []; waiters = [];
    P.fadeTw = null; P.flashTw = null; G.flashA = 0;
  };
  G.wait = (sec, clock = 'world') => G.runPromise((res) => {
    const c = clock === 'ui' ? 'ui' : 'world';
    waits[c].push({ at: G.clk[c] + (sec > 0 ? sec : 0), res });
  });
  G.until = (fn) => G.runPromise((res) => { waiters.push({ fn, res }); });
  G.defer = (sec, fn, clock = 'world') => G.wait(sec, clock).then(fn).catch(G.cancelIgnore);
  G.suspended = false;
  G.scene = null;
  G.setScene = (s) => {
    const old = G.scene;
    if (old && old.leave) old.leave();
    G.scene = s;
    if (s && s.enter) s.enter();
  };
  function settle(c) {
    const list = waits[c];
    if (!list.length) return;
    const now = G.clk[c] + 1e-9;
    const keep = [];
    for (const w of list) { if (now >= w.at) w.res(); else keep.push(w); }
    waits[c] = keep;
  }
  function checkWaiters() {
    if (!waiters.length) return;
    const list = waiters;
    waiters = [];
    for (const w of list) {
      let ok;
      try { ok = w.fn(); } catch (e) { report('until', e); ok = true; }
      if (ok) w.res(); else waiters.push(w);
    }
  }

  // ================================================================ 画面效果（§4.1.4）
  G.fadeA = 0;
  G.flashA = 0;
  G.flashColor = '#fff';
  G.hitStopAll_t = 0;
  G.hitStopAll_total = 0;                  // 这一次顿帧的总时长（缓出曲线按它算位置）
  G.hitStopAll_ui = -1;                    // 这一次顿帧开始时的界面时钟
  G.slowAllK = 1;
  G.slowAllT = 0;
  P.fadeTw = null, P.flashTw = null;
  G.fade = (to, dur = 0.5) => G.runPromise((res) => {
    if (P.fadeTw) { const old = P.fadeTw; P.fadeTw = null; old.res(); }      // 被新的黑幕顶掉：旧的照样 resolve，免得剧情卡住
    if (!(dur > 0)) { G.fadeA = to; res(); return; }
    P.fadeTw = { from: G.fadeA, to, t: 0, dur, res };
  });
  G.flash = (dur = 0.25, peak = 1, color = '#fff') => {
    if (G.settings.reduceFlash) peak *= 0.35;
    P.flashTw = { t: 0, dur: Math.max(2 / 60, dur), peak };              // 一帧闪也至少 2/60 s（§0.2 第 6 条）
    G.flashColor = color;
    G.flashA = peak;
  };
  G.shake = (amp = 2, dur = 0.25, o = {}) => {
    const c = G.cam;
    if (amp >= c.shakeNow()) {
      c.shakeAmp = amp;
      c.shakeDur = Math.max(1 / 60, dur);
      c.shakeT = 0;
      c.shakeDir = o.dir === 'x' ? 'x' : 'both';
      c.shakeDecay = o.decay !== false;
    }
  };
  // 全局顿帧 = 冻结 + 缓出（打击感）：总时长不变（仍是 sec，上限 0.5 s），前 freeze（60%）世界时间倍率 0，
  //   后面倍率从 floor（0.15）缓入到 1。倍率乘进 wdt，世界时钟、局部计时、特效（flow 钟）一起变慢；
  //   输入缓冲 / 精准窗口按世界时钟记，宽度不变（技术约定 §4.3.2）。freeze 设成 1 就是旧的二值冻结
  G.HITSTOP = { freeze: 0.6, floor: 0.15 };
  G.hitStopAll = (sec) => {
    const v = Math.min(sec, 0.5);
    if (v > G.hitStopAll_t) { G.hitStopAll_t = v; G.hitStopAll_total = v; G.hitStopAll_ui = G.clk.ui; }     // 比剩下的长才重开曲线（记开始的界面时钟，world.js 判断谁在这一下顿帧里被打中）；不比剩下的长就不动（和以前取 max 一样）
  };
  // 这一步的顿帧时间倍率（没顿帧 = 1）：按“这一步的中点”在整段里的位置取曲线，冻结段 0、缓出段二次缓入
  function hitStopMul(dt) {
    const left = G.hitStopAll_t;
    if (!(left > 0)) return 1;
    const total = Math.max(G.hitStopAll_total || 0, left), H = G.HITSTOP;
    const p = (total - left + dt / 2) / total;
    if (p < H.freeze) return 0;
    const v = Math.min(1, (p - H.freeze) / (1 - H.freeze));
    return H.floor + (1 - H.floor) * v * v;
  }

  Object.assign(P, {
    G, settle, checkWaiters, hitStopMul,
  });
})();
