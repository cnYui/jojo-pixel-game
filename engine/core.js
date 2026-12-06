// core.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_core || (window.JOJO_PARTS.engine_core = { links: [] });
  const {
    G, settle,
  } = P;

  function checkWaiters() {
    if (!P.waiters.length) return;
    const list = P.waiters;
    P.waiters = [];
    for (const w of list) {
      let ok;
      try { ok = w.fn(); } catch (e) { report('until', e); ok = true; }
      if (ok) w.res(); else P.waiters.push(w);
    }
  }

  // ================================================================ 画面效果（§4.1.4）
  G.fadeA = 0;
  G.flashA = 0;
  G.flashColor = '#fff';
  G.hitStopAll_t = 0;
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
  G.hitStopAll = (sec) => { G.hitStopAll_t = Math.max(G.hitStopAll_t, Math.min(sec, 0.5)); };
  G.slowAll = (k, sec) => {
    G.slowAllK = Math.min(G.slowAllK, k);
    G.slowAllT = Math.max(G.slowAllT, sec);
  };
  function tickFx(dt) {
    if (P.fadeTw) {
      P.fadeTw.t += dt;
      G.fadeA = G.lerp(P.fadeTw.from, P.fadeTw.to, Math.min(1, P.fadeTw.t / P.fadeTw.dur));
      if (P.fadeTw.t >= P.fadeTw.dur - 1e-9) { const f = P.fadeTw; P.fadeTw = null; G.fadeA = f.to; f.res(); }
    }
    if (P.flashTw) {
      P.flashTw.t += dt;
      G.flashA = P.flashTw.peak * Math.max(0, 1 - P.flashTw.t / P.flashTw.dur);
      if (P.flashTw.t >= P.flashTw.dur) { P.flashTw = null; G.flashA = 0; }
    }
    const c = G.cam;
    if (c.shakeT < c.shakeDur) c.shakeT += dt;
    if (c.bumpT < c.bumpDur) c.bumpT += dt;
  }

  // ================================================================ 画布（§2.4）
  G.mkCanvas = (w, h, read = false) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = read ? c.getContext('2d', { willReadFrequently: true }) : c.getContext('2d');
    g.imageSmoothingEnabled = false;
    c.g = g;
    return c;
  };
  G.wv = G.mkCanvas(G.W, G.H, true);         // 世界层（要读像素）
  G.wg = G.wv.g;
  G.uv = G.mkCanvas(G.UW, G.UH);             // UI 层（透明底，不读像素）
  G.ug = G.uv.g;
  G.screen = document.getElementById('screen');
  if (!G.screen) {
    G.screen = document.createElement('canvas');
    G.screen.id = 'screen';
    (document.body || document.documentElement).appendChild(G.screen);
  }
  G.sctx = G.screen.getContext('2d');
  // force-landscape-v1：只根据视口尺寸决定显示和输入坐标，不依赖设备方向。
  G.landscapeVersion = "force-landscape-v1";
  G.touchDev = true;
  G.canRot = true;
  G.rot = false;
  G.fw = innerWidth; G.fh = innerHeight;
  G.vw = innerWidth; G.vh = innerHeight;
  G.layoutFrame = function() {
    const fw = innerWidth, fh = innerHeight;
    G.fw = fw; G.fh = fh;
    G.rot = !!document.getElementById("rot") && fh > fw;
    G.vw = G.rot ? fh : fw; G.vh = G.rot ? fw : fh;
    const box = document.getElementById("rot");
    document.body.classList.toggle("rot", G.rot);
    document.body.classList.toggle("game-compact", G.vh <= 400);
    document.body.style.setProperty("--game-vw", G.vw / 100 + "px");
    document.body.style.setProperty("--game-vh", G.vh / 100 + "px");
    if (!box) return;
    box.style.width = G.vw + "px"; box.style.height = G.vh + "px";
    box.style.transformOrigin = "0 0";
    box.style.transform = G.rot ? "translateX(" + fw + "px) rotate(90deg)" : "translate(0px, 0px)";
  };
  G.pt = (x, y) => G.rot ? { x: y, y: G.fw - x } : { x: x, y: y };
  // 页面禁止原生平移，因此游戏自有弹层使用虚拟纵轴滚动；平台 SDK 层不在此容器里。
  (function() {
    const box = document.getElementById("rot");
    let drag = null;
    if (!box) return;
    box.addEventListener("touchstart", function(e) {
      drag = null;
      if (e.touches.length !== 1) return;
      let node = e.target;
      while (node && node !== box) {
        if (node.nodeType === 1 && /auto|scroll/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) {
          drag = { node: node, y: G.pt(e.touches[0].clientX, e.touches[0].clientY).y, top: node.scrollTop };
          break;
        }
        node = node.parentNode;
      }
    }, true);
    box.addEventListener("touchmove", function(e) {
      if (!drag || e.touches.length !== 1) return;
      drag.node.scrollTop = drag.top + drag.y - G.pt(e.touches[0].clientX, e.touches[0].clientY).y;
      if (e.cancelable) e.preventDefault();
    }, { capture: true, passive: false });
    ["touchend", "touchcancel"].forEach(function(name) { box.addEventListener(name, function() { drag = null; }, true); });
  })();
  G.rect = element => {
    const r = element.getBoundingClientRect();
    const left = G.rot ? r.top : r.left, top = G.rot ? G.fw - r.right : r.top;
    const width = G.rot ? r.height : r.width, height = G.rot ? r.width : r.height;
    return { left, top, width, height, right: left + width, bottom: top + height };
  };
  G.scale = 2;
  G.resize = function () {
    G.layoutFrame();
    const fit = Math.min(G.vw / G.UW, G.vh / G.UH);
    G.scale = fit * 2;
    if (G.screen.width !== G.UW) G.screen.width = G.UW;
    if (G.screen.height !== G.UH) G.screen.height = G.UH;
    G.screen.style.width = G.UW * fit + 'px';
    G.screen.style.height = G.UH * fit + 'px';
    G.sctx.imageSmoothingEnabled = false;
  };
  addEventListener('resize', G.resize);
  if (window.visualViewport) visualViewport.addEventListener('resize', G.resize);
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(n => document.addEventListener(n, G.resize));
  G.resize();
  // 显示与点击都转换到同一个横向坐标系，避免竖屏旋转后菜单和摇杆错位。
  G.toUI = e => {
    const r = G.rect(G.screen), p = G.pt(e.clientX, e.clientY);
    return { x: (p.x-r.left)*G.UW/r.width, y: (p.y-r.top)*G.UH/r.height };
  };
  G.toCanvas = e => { const p=G.toUI(e); return {x:p.x/2,y:p.y/2}; };

  // ================================================================ 镜头（§2.6）
  G.cam = {
    x: 0, y: 0, zoom: null,
    shakeAmp: 0, shakeDur: 0, shakeT: 0, shakeDir: 'both', shakeDecay: true,
    bumpK: 0, bumpT: 0, bumpDur: 0,
    shakeNow() {                            // 当前震屏幅度（线性衰减；decay false 时恒定）
      if (this.shakeT >= this.shakeDur || this.shakeAmp <= 0) return 0;
      return this.shakeDecay ? this.shakeAmp * (1 - this.shakeT / this.shakeDur) : this.shakeAmp;
    },
    bumpNow() { return this.bumpT < this.bumpDur ? this.bumpK * (1 - this.bumpT / this.bumpDur) : 0; },
    bump(k = 0.08, dur = 0.12) {
      if (k >= this.bumpNow()) { this.bumpK = k; this.bumpT = 0; this.bumpDur = Math.max(1 / 60, dur); }
    },
    // 世界画布上要显示的框 {x, y, w, h}（含推镜头与震屏；照原片 s10 camera()）
    box() {
      // 插入画面（特写 / 切入）按整张 320×180 构图：不吃剧情推镜（2026-10-09 序章小指特写被推镜 1.25 放大、切掉半个人）；震屏 / 冲击照旧
      const z = G.world && G.world.insert ? null : this.zoom;
      let k = (z ? z.k : 1) * (1 + this.bumpNow());
      const amp = this.shakeNow();
      if (amp > 0) {
        const m = Math.ceil(amp) + 1, kk = 1 + (2 * m + 2) / 180;   // 抖的时候自动微推，免得露黑边
        if (k < kk) k = kk;
      }
      const w = G.W / k, h = G.H / k;
      let cx = z ? z.x - this.x : G.W / 2, cy = z ? z.y - this.y : G.H / 2;
      if (amp > 0) {
        const f = Math.floor(G.clk.ui * 30);
        cx += Math.round((G.hash01(f, 7, 1) * 2 - 1) * amp);
        if (this.shakeDir !== 'x') cy += Math.round((G.hash01(f, 7, 2) * 2 - 1) * amp) * 0.6;
      }
      cx = w >= G.W ? G.W / 2 : G.clamp(cx, w / 2, G.W - w / 2);
      cy = h >= G.H ? G.H / 2 : G.clamp(cy, h / 2, G.H - h / 2);
      return { x: cx - w / 2, y: cy - h / 2, w, h };
    },
    w2s(wx, wy, wz = 0) { return { x: wx - this.x, y: wy - wz - this.y }; },
    s2u(sx, sy) {
      const b = this.box();
      return { x: ((sx - b.x) * G.W / b.w) * 2, y: ((sy - b.y) * G.H / b.h) * 2 };
    },
    w2u(wx, wy, wz = 0) { return this.s2u(wx - this.x, wy - wz - this.y); },
  };

  // ================================================================ 主循环（§2.3）
  const STEP = 1 / 60;
  let acc = 0, last = 0, running = false;
  const reported = new Set();
  // 主循环里的异常：记进 G.dbg，同一条只往外抛一次（浏览器照常报 Uncaught，自动测试收得到），循环本身不停（银魂坑 A4）
  function report(where, e) {
    const msg = String((e && e.message) || e);
    G.dbg.ev('loop_error', { where, msg });
    const key = where + '|' + msg;
    if (reported.has(key)) return;
    reported.add(key);
    setTimeout(() => { throw e; });
  }
  const flowScale = () => (G.time && typeof G.time.flowScale === 'function' ? G.time.flowScale() : 1);
  function step(dt) {
    G.clk.ui += dt;
    const I = G.input;
    if (I) I.beginStep();                  // 两步之间收到的 DOM 事件落到 hits / 缓冲（时间戳 = 当时的 clk.world）
    try {
      if (G.audio) G.audio.update(dt);
      const sc = G.scene;
      const worldAdv = G.hitStopAll_t <= 0 && !(sc && sc.frozen);
      if (G.hitStopAll_t > 0) { G.hitStopAll_t -= dt; if (G.hitStopAll_t < 1e-9) G.hitStopAll_t = 0; }
      if (G.slowAllT > 0) { G.slowAllT -= dt; if (G.slowAllT <= 1e-9) { G.slowAllT = 0; G.slowAllK = 1; } }   // 慢放时长按 ui 时钟
      const wdt = dt * G.slowAllK;
      if (sc && sc.update) sc.update(dt, worldAdv, wdt);
      if (worldAdv) {
        G.clk.world += wdt;
        G.clk.flow += wdt * flowScale();
        settle('world');
      }
      settle('ui');
      tickFx(dt);
      checkWaiters();
    } finally {
      if (I) I.endStep();                  // 清本步的 hits / tap；缓冲里的按键保留，所以顿帧不吞键
    }
  }
  function safeStep(dt) { try { step(dt); } catch (e) { report('step', e); } }

  function resetCtx(g) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.imageSmoothingEnabled = false;
  }
  function pixelPass(sc, wg, over) {
    const px = G.px, fx = G.fx, post = G.post;
    const P = px.begin(wg);
    try {
      if (!over) {
        if (sc && sc.drawPixel) sc.drawPixel(P, 'mid');
        if (fx && fx.drawPixel) fx.drawPixel(P, 'mid');
        if (post && post.apply) post.apply(P, 'mid');
        if (sc && sc.hasOver && sc.hasOver()) return;
      }
      if (fx && fx.drawPixel) fx.drawPixel(P, 'over');
      if (post && post.apply) post.apply(P, 'final');      // 冲击帧永远最后
    } finally {
      px.end();
    }
  }
  function render() {
    const sc = G.scene, wg = G.wg, ug = G.ug, fx = G.fx, post = G.post;
    // ① 世界层·画布绘制
    resetCtx(wg);
    wg.fillStyle = '#000';
    wg.fillRect(0, 0, G.W, G.H);
    if (sc && sc.drawWorld) { sc.drawWorld(wg); resetCtx(wg); }
    // ② 世界层·像素后期
    const need = !!G.px && ((fx && fx.hasPixel && (fx.hasPixel('mid') || fx.hasPixel('over'))) ||
      (post && post.active && post.active()) || (sc && sc.hasPixel && sc.hasPixel()));
    if (need) pixelPass(sc, wg, false);
    // ③ 时停中能动的人
    if (sc && sc.hasOver && sc.hasOver()) {
      if (sc.drawOver) { sc.drawOver(wg); resetCtx(wg); }
      if (G.px) pixelPass(sc, wg, true);
    }
    // ④ 世界层平滑闪色（只罩世界层，UI 不闪）
    if (G.flashA > 0) {
      wg.globalAlpha = Math.min(1, G.flashA);
      wg.fillStyle = G.flashColor;
      wg.fillRect(0, 0, G.W, G.H);
      wg.globalAlpha = 1;
    }
    // ⑤ UI 层
    resetCtx(ug);
    ug.clearRect(0, 0, G.UW, G.UH);
    if (sc && sc.drawUI) { sc.drawUI(ug); resetCtx(ug); }
    if (G.fadeA > 0) {
      ug.globalAlpha = Math.min(1, G.fadeA);
      ug.fillStyle = '#000';
      ug.fillRect(0, 0, G.UW, G.UH);
      ug.globalAlpha = 1;
    }
    if (sc && sc.drawTop) { sc.drawTop(ug); resetCtx(ug); }
    // ⑥ 合成到屏幕
    const s = G.sctx, SW = G.screen.width, SH = G.screen.height;
    resetCtx(s);
    s.fillStyle = '#000';
    s.fillRect(0, 0, SW, SH);
    if (sc && sc.drawScreen) { sc.drawScreen(s, SW, SH); resetCtx(s); }
    else {
      const b = G.cam.box();
      s.drawImage(G.wv, b.x, b.y, b.w, b.h, 0, 0, SW, SH);
    }
    s.drawImage(G.uv, 0, 0, G.UW, G.UH, 0, 0, SW, SH);
  }
  function safeRender() {
    try { render(); } catch (e) {
      if (G.px && G.px.cur) { try { G.px.end(); } catch (e2) { /* 会话已经坏了 */ } }
      report('render', e);
    }
  }
  G.render = safeRender;

  // 帧率统计：每秒一次（avg = 帧数 / 秒，min = 1 / 最长帧间隔）
  let fpsN = 0, fpsT = 0, fpsMax = 0;
  function fpsSample(dt) {
    if (!(dt > 0)) return;
    fpsN++;
    fpsT += dt;
    if (dt > fpsMax) fpsMax = dt;
    if (fpsT >= 1) {
      G.dbg.fps = { avg: Math.round((fpsN / fpsT) * 10) / 10, min: Math.round((1 / fpsMax) * 10) / 10 };
      fpsN = 0; fpsT = 0; fpsMax = 0;
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);          // 先排下一帧：本帧出错循环也不停
    const raw = (now - last) / 1000;
    last = now;
    const dt = Math.min(0.1, Math.max(0, raw));
    fpsSample(raw > 0 && raw < 1 ? raw : 0);
    if (G.suspended || G.dbg.hold) { acc = 0; safeRender(); return; }   // 手机竖着拿时停住（touch.js 设）
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 6) { safeStep(STEP); acc -= STEP; n++; }
    if (n === 6) acc = 0;                  // 防螺旋
    safeRender();
  }
  G.start = () => {
    if (running) return;
    running = true;
    requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });
  };

  Object.assign(P, {
    safeStep, safeRender,
  });
  for (const link of P.links) link();
})();
