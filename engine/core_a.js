// 底座：G 命名空间、常量、工具（源码 engine/core.py 移植）、三个时钟、主循环、场景、等待、黑幕 / 闪色 / 震屏 / 顿帧 / 慢放、两层画布与合成、镜头与坐标换算、设置与存储、G.dbg 基础（技术约定 §2、§4.1）
// core.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_core || (window.JOJO_PARTS.engine_core = { links: [] });
  // 后面几份里的名字，最后一份装完时接上。
  let safeStep, safeRender;
  P.links.push(() => ({
    safeStep, safeRender,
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
  // 读写都走内存镜像 mem（同步，调用方不用改）。写入时立刻落 localStorage，再异步落小红书小工具容器自带的 Storage
  // （window.xhs.miniTool.setStorage，客户端 9.46+）：容器里的 localStorage 不保证留得住，两边都写，启动时以“最后写入时间”新的那份为准。
  // 容器的 Storage 只有异步接口，所以启动时回读一次（hydrate），限时——接口卡住不能把游戏拦在载入界面；
  // 用能力检测（有没有 setStorage / getStorage），不按 UA / 机型分支。任何一边写失败都不抛错，状态给存档界面看（status）。
  const PFX = 'jojo-', STAMP_KEY = 'jojo-save-t', XHS_KEY = 'jojo-save', FLUSH_MS = 400, HYDRATE_MS = 1500, XHS_CALL_MS = 5000;
  const mem = {};                       // 键（不带前缀）→ JSON 字符串
  let stamp = 0;                        // 最后一次写入的时间（ms）；本机和容器各存一份，比大小决定谁覆盖谁
  const loadHooks = [];
  const st = { local: null, xhs: null };    // true = 最近一次写成功，false = 失败，null = 还没试过 / 没有这条通道
  const xhsApi = () => {
    const m = window.xhs && window.xhs.miniTool;
    return m && typeof m.setStorage === 'function' && typeof m.getStorage === 'function' ? m : null;
  };
  // 容器接口可能同步抛错、返回 undefined、或者永远不返回：都当成“这次失败”，不能卡住后面的写入
  const callXhs = (fn, ms) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    try { Promise.resolve(fn()).then(r => { clearTimeout(timer); resolve(r); }, e => { clearTimeout(timer); reject(e); }); }
    catch (e) { clearTimeout(timer); reject(e); }
  });
  (function loadLocal() {
    try {
      localStorage.setItem(PFX + 'probe', '1'); localStorage.removeItem(PFX + 'probe');   // 隐私模式的 Safari 读得出、写不进：先探一下
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf(PFX) === 0 && k !== STAMP_KEY && k !== XHS_KEY) mem[k.slice(PFX.length)] = localStorage.getItem(k);
      }
      stamp = +localStorage.getItem(STAMP_KEY) || 0;
      st.local = true;
    } catch (e) { st.local = false; }
  })();
  const writeLocal = (key, json) => {
    try {
      if (json == null) localStorage.removeItem(PFX + key); else localStorage.setItem(PFX + key, json);
      localStorage.setItem(STAMP_KEY, String(stamp));
      st.local = true;
    } catch (e) { st.local = false; }    // 隐私模式 / 存满了：内存里的这次有效
  };
  let flushTimer = 0, flushing = false, flushAgain = false, dirty = false;
  function flush() {
    if (flushTimer) { clearTimeout(flushTimer); flushTimer = 0; }
    const api = xhsApi();
    if (!api || !dirty) return;
    if (flushing) { flushAgain = true; return; }
    flushing = true; dirty = false;
    callXhs(() => api.setStorage({ key: XHS_KEY, data: JSON.stringify({ v: 1, t: stamp, keys: mem }) }), XHS_CALL_MS)
      .then(() => { st.xhs = true; }, () => { st.xhs = false; dirty = true; })    // 失败的留着：下一次写入或切后台时再试
      .then(() => { flushing = false; if (flushAgain) { flushAgain = false; schedule(); } });
  }
  function schedule() {
    if (!xhsApi()) return;
    dirty = true;
    if (!flushTimer) flushTimer = setTimeout(flush, FLUSH_MS);
  }
  const notify = () => loadHooks.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  let hydrating = null;
  function hydrate() {
    const api = xhsApi();
    if (!api) return Promise.resolve();
    return callXhs(() => api.getStorage({ key: XHS_KEY }), HYDRATE_MS).then(r => r, () => null).then(r => {
      if (r) st.xhs = true;      // 能读回来就说明这条通道是通的（没写过时 data 是 null，也算）
      let o = null;
      try { o = r && r.data ? JSON.parse(r.data) : null; } catch (e) { o = null; }
      const ok = o && o.v === 1 && o.keys && typeof o.keys === 'object' && +o.t > 0;
      if (ok && +o.t > stamp) {
        // 容器里的更新（或者本机浏览器存储被清空了）：以容器为准，整份换过来再回写本机
        const old = Object.keys(mem);
        old.forEach(k => { delete mem[k]; });
        stamp = +o.t;
        Object.keys(o.keys).forEach(k => { if (typeof o.keys[k] === 'string') mem[k] = o.keys[k]; });
        Object.keys(mem).forEach(k => writeLocal(k, mem[k]));
        old.forEach(k => { if (mem[k] == null) writeLocal(k, null); });    // 容器那份里没有的键（清除存档删掉的）本机也要删
        notify();
        if (G.dbg && G.dbg.ev) G.dbg.ev('store_hydrate', { from: 'xhs', keys: Object.keys(mem).length });
      } else if (Object.keys(mem).length && (!ok || +o.t < stamp)) schedule();   // 本机的更新、或容器里还没有：补写过去
    });
  }
  G.store = {
    get(key, def) {
      try { return mem[key] == null ? def : JSON.parse(mem[key]); } catch (e) { return def; }
    },
    set(key, val) {
      let json;
      try { json = JSON.stringify(val); } catch (e) { return; }
      if (json === undefined) return;
      mem[key] = json; stamp = Date.now();
      writeLocal(key, json); schedule();
    },
    remove(key) {
      if (mem[key] == null) return;
      delete mem[key]; stamp = Date.now();
      writeLocal(key, null); schedule();
    },
    // 启动时调一次（可重复调，只回读一次）：返回的 Promise 最多等 HYDRATE_MS，超时 / 失败都照常 resolve，游戏不会被它拦住
    hydrate() {
      if (!hydrating) hydrating = hydrate().then(() => {}, () => {});
      return hydrating;
    },
    flush,                                                // 切后台 / 关页面前立刻写，不等 400 ms 的合并
    onLoad(fn) { loadHooks.push(fn); },                   // 存档被换掉（容器回读、清除存档）后各模块重新读
    reload: notify,
    // 存放状态，给存档界面看：local / xhs = 最近一次写成功 / 失败 / 没试过（null）；hasXhs = 有没有容器存储接口
    status() { return { local: st.local, xhs: st.xhs, hasXhs: !!xhsApi(), stamp }; },
  };
  const SET_DEF = { reduceFlash: false, musicVol: 0.8, sfxVol: 0.9, grunts: false, mashHold: false, touchSize: 1 };
  G.settings = Object.assign({}, SET_DEF);
  function loadSettings() {
    const s = G.store.get('settings', null);
    if (!s || typeof s !== 'object') return;
    for (const k in SET_DEF) if (typeof s[k] === typeof SET_DEF[k]) G.settings[k] = s[k];
  }
  loadSettings();
  G.store.onLoad(loadSettings);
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
      // 成就（engine/achievements.js）只在这里借道这几种已有事件；判空 + 吞掉异常，成就出问题不能把游戏一起带走
      if (G.ach && G.ach.dbgHook) { try { G.ach.dbgHook(type, e); } catch (err) { /* 忽略：成就记不上不挡玩法 */ } }
    },
    resetCounts() { this.counts = {}; },
    animFallbacks: new Set(), missingImg: new Set(), missingSfx: new Set(), missingGlyph: new Set(), missingHead: new Set(),
    fps: { avg: 60, min: 60 },
    autotest: /[?&]autotest=1/.test(location.search),
    hold: false,                       // 测试用：true 时主循环只画不走，由 tick() 手动推进
    tick(n = 1, dt = 1 / 60) {         // 测试用：同步推进 n 个逻辑步，再画一帧
      for (let i = 0; i < n; i++) safeStep(dt);
      safeRender();
    },
  };

  // ================================================================ 时钟、等待、场景（§2.3、§4.1.2–4.1.3）
  G.clk = { ui: 0, world: 0, flow: 0 };
  const waits = { ui: [], world: [] };
  P.waiters = [];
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
    waits.ui = []; waits.world = []; P.waiters = [];
    P.fadeTw = null; P.flashTw = null; G.flashA = 0;
  };
  G.wait = (sec, clock = 'world') => G.runPromise((res) => {
    const c = clock === 'ui' ? 'ui' : 'world';
    waits[c].push({ at: G.clk[c] + (sec > 0 ? sec : 0), res });
  });
  G.until = (fn) => G.runPromise((res) => { P.waiters.push({ fn, res }); });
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

  Object.assign(P, {
    G, settle,
  });
})();
