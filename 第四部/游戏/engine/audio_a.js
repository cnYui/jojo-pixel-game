// 音频：WebAudio 总线（音乐 / 音效）、音效变体组与并发上限、按需解码 / LRU 释放、标题曲流式（<audio> → WebAudio）、循环音效、时停磁带拖停、压低、同步点（技术约定 §4.4、§3.10，报告 07 §5）
// audio.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_audio || (window.JOJO_PARTS.engine_audio = { links: [] });
  // 后面几份里的名字，最后一份装完时接上。
  let A;
  P.links.push(() => ({
    A,
  } = P));

  const G = window.G;
  const SR = 44100;
  const MAX_TRACKS = 5;                         // 同时解码着的配乐最多 5 首（LRU）
  const UI_SFX = /^(blip|menu_)/;               // UI 音：不限并发、不受时停影响
  const VOICE = /^(grunt_|ora_voice$|muda_voice$|hora_voice$)/;   // 合成人声：设置“喊声”管
  const TS_EXEMPT = /^(timestop|time_resume|clock_tick)/;         // 时停期间照原样播的
  const JA = () => (window.JOJO_AUDIO = window.JOJO_AUDIO || { music: {}, sfx: {} });
  const meta = () => (G.D && G.D.audio) || null;
  const sfxMeta = (n) => { const m = meta(); return m && m.sfx ? m.sfx[n] : null; };
  const musicMeta = (n) => { const m = meta(); return m && m.music ? m.music[n] : null; };

  P.dctx = null;                 // 解码用的上下文（用户手势前是 OfflineAudioContext，之后是真的 AudioContext）
  const bufs = Object.create(null);         // 音效 → AudioBuffer
  const live = Object.create(null);         // 音效 → 正在播的 handle[]（并发上限）
  let groups = null;                        // 变体组：原名 → [名字…]
  const tracks = Object.create(null);       // 配乐 → { buf, used }
  const loading = Object.create(null);      // 配乐 → Promise<AudioBuffer>
  const streams = Object.create(null);      // 流式音乐 → { blob, url, el, node, g }
  const fading = new Set();                 // 正在淡出的音轨
  P.cur = null;                           // 当前音轨 { name, kind: 'buf'|'stream', src|st, g, vol, meta, lp, pos, lastCtx }
  P.pending = null;                       // 还没解锁时要放的音乐 { name, o, token, stream }
  P.token = 0;
  P.duckK = 1, P.duckT = 0, P.hum = null, P.heart = null, P.lpTarget = 20000;
  let volM = -1, volS = -1;
  let clockN = 0;

  // ---------------------------------------------------------------- 小工具
  function b64ToU8(s) {
    const bin = atob(s), n = bin.length, u = new Uint8Array(n);
    for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function decode(ab) {
    return new Promise((res, rej) => {
      if (!P.dctx) { rej(new Error('没有可用的音频上下文')); return; }
      let p;
      try { p = P.dctx.decodeAudioData(ab, res, rej); } catch (e) { rej(e); return; }
      if (p && typeof p.then === 'function') p.then(res, rej);
    });
  }
  function makeOffline() {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) return null;
    try { return new OAC({ numberOfChannels: 2, length: 1, sampleRate: SR }); } catch (e) { /* 老 Safari：位置参数 */ }
    try { return new OAC(2, 1, SR); } catch (e) { return null; }
  }
  // 循环点（§3.10）：解码长度明显多于原样本数 = 浏览器没认 gapless 头，开头有编码延迟 → 跳过它。
  // “明显”= 多出 encDelay 的一半以上：Chromium 实测有几个 mp3 解码出来比原长多 2–9 个样本（尾部补齐没剪干净），那不是编码延迟，不能拿来挪循环起点
  //   前奏（第四部加的）：meta 里 loopStart > 0 时，只循环 loopStart–loopEnd（秒，从音频开头算），第一遍从头放（lp.a），
  //   放完前奏再进循环；标题曲用它：先放前奏，之后整段无缝循环，不会每圈都回到渐入
  function loopPts(buf, m) {
    const samples = m && m.samples;
    if (!samples) return { s: 0, e: buf.duration };
    const k = buf.sampleRate / SR, want = Math.round(samples * k), delay = m.encDelay || 1105;
    const s0 = buf.length - want >= (delay * k) / 2 ? delay / SR : 0;
    const e0 = Math.min(buf.duration, s0 + samples / SR);
    if (m.loopStart > 0 && m.loopEnd > m.loopStart) {
      const e = Math.min(e0, s0 + m.loopEnd);
      if (e > s0 + m.loopStart) return { s: s0 + m.loopStart, e, a: s0 };
    }
    return { s: s0, e: e0 };
  }
  function buildGroups() {
    groups = Object.create(null);
    const sm = meta() && meta().sfx;
    if (!sm) return;
    for (const n of Object.keys(sm)) {
      const g = sm[n].group;
      if (g) (groups[g] || (groups[g] = [])).push(n);
    }
    for (const g in groups) groups[g].sort();
  }
  function has(n) { return !!(sfxMeta(n) || bufs[n]); }
  // 名字 → 实际音效名；变体组：给了 seed 取 name + (seed mod 组大小)，没给就随机挑一个
  function resolve(name, seed) {
    if (has(name)) return name;
    if (!groups) buildGroups();
    const g = groups[name];
    if (!g || !g.length) return null;
    if (seed != null && Number.isFinite(+seed)) return g[G.mod(Math.floor(+seed), g.length)];
    return g[Math.floor(Math.random() * g.length)];
  }
  function panOf(o) {
    if (o.pan != null) return G.clamp(+o.pan || 0, -1, 1);
    if (o.x != null) return G.clamp(((o.x - G.cam.x - G.W / 2) / (G.W / 2)) * 0.6, -0.6, 0.6);
    return 0;
  }
  function chain(src, vol, pan, dest) {
    const ctx = A.ctx;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    let p = null;
    if (pan && typeof ctx.createStereoPanner === 'function') {
      p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      p.connect(dest);
    } else g.connect(dest);
    return { g, p };
  }
  const now = () => (A.ctx ? A.ctx.currentTime : 0);

  // ---------------------------------------------------------------- 上下文与总线
  function ensureCtx() {
    if (A.ctx) return A.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    let ctx = null;
    try { ctx = new AC({ sampleRate: SR }); } catch (e) {
      try { ctx = new AC(); } catch (e2) { return null; }
    }
    A.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 6;
    comp.ratio.value = 8;
    comp.attack.value = 0.003;
    comp.release.value = 0.15;
    comp.connect(ctx.destination);
    A.master = comp;
    A.musicOut = ctx.createGain();
    A.musicOut.connect(comp);
    A.musicLP = ctx.createBiquadFilter();
    A.musicLP.type = 'lowpass';
    A.musicLP.frequency.value = P.lpTarget;
    A.musicLP.Q.value = 0.707;
    A.musicLP.connect(A.musicOut);
    A.tsGain = ctx.createGain();            // 时停用（和 duckGain 串着，互不打架）
    A.tsGain.connect(A.musicLP);
    A.duckGain = ctx.createGain();
    A.duckGain.connect(A.tsGain);
    A.sfxOut = ctx.createGain();
    A.sfxOut.connect(comp);
    volM = volS = -1;
    syncVolumes(true);
    P.dctx = ctx;
    return ctx;
  }
  function syncVolumes(snap) {
    if (!A.ctx) return;
    const S = G.settings, m = 0.62 * G.clamp(+S.musicVol || 0, 0, 1), s = 0.85 * G.clamp(+S.sfxVol || 0, 0, 1);
    if (m !== volM) { volM = m; if (snap) A.musicOut.gain.value = m; else A.musicOut.gain.setTargetAtTime(m, now(), 0.05); }
    if (s !== volS) { volS = s; if (snap) A.sfxOut.gain.value = s; else A.sfxOut.gain.setTargetAtTime(s, now(), 0.05); }
  }
  function onRunning() {
    if (!A.ctx || A.ctx.state !== 'running') return;
    A.unlocked = true;
    if (P.pending && P.pending.token === P.token) {
      const p = P.pending;
      P.pending = null;
      if (p.stream) { if (streams[p.name]) playStream(streams[p.name], p.name, p.o); }
      else if (tracks[p.name]) startBuf(p.name, tracks[p.name].buf, p.o);
      else loadTrack(p.name).then((buf) => { if (p.token === P.token && !P.cur) startBuf(p.name, buf, p.o); }, () => {});
    }
  }

  // ---------------------------------------------------------------- 配乐
  function touchTrack(n) { if (tracks[n]) tracks[n].used = ++clockN; }
  function isBusy(n) {
    if (P.cur && P.cur.name === n) return true;
    for (const t of fading) if (t.name === n) return true;
    return false;
  }
  function releaseTrack(n) { delete tracks[n]; }
  function enforceLRU(keep) {
    for (;;) {
      const names = Object.keys(tracks);
      if (names.length <= MAX_TRACKS) return;
      let victim = null, best = Infinity;
      for (const n of names) {
        if (n === keep || isBusy(n)) continue;
        if (tracks[n].used < best) { best = tracks[n].used; victim = n; }
      }
      if (!victim) return;
      releaseTrack(victim);
    }
  }
  // 配乐 → AudioBuffer：没加载的插 <script>（o.again），解码完立刻删 base64
  function loadTrack(name) {
    if (tracks[name]) { touchTrack(name); return Promise.resolve(tracks[name].buf); }
    if (loading[name]) return loading[name];
    const m = musicMeta(name);
    if (!m) return Promise.reject(new Error('没有这首音乐：' + name));
    const p = (async () => {
      let s = JA().music[name];
      if (!s) { await G.res.loadScript(m.file, { again: true }); s = JA().music[name]; }
      if (!s) throw new Error('音乐数据为空：' + name);
      const u8 = b64ToU8(s);
      delete JA().music[name];
      const buf = await decode(u8.buffer);
      tracks[name] = { buf, used: ++clockN };
      enforceLRU(name);
      return buf;
    })();
    loading[name] = p;
    const done = () => { delete loading[name]; };
    p.then(done, done);
    return p;
  }
  function fadeOutCurrent(fade) {
    const t = P.cur;
    P.cur = null;
    if (!t || !A.ctx) return;
    const ctx = A.ctx, n0 = ctx.currentTime, f = Math.max(0.01, fade);
    const gp = t.g.gain;
    gp.cancelScheduledValues(n0);
    gp.setValueAtTime(gp.value, n0);
    gp.linearRampToValueAtTime(0, n0 + f);
    t.fadeEnd = n0 + f;
    fading.add(t);
    if (t.kind === 'buf') {
      t.src.onended = () => {
        fading.delete(t);
        try { t.g.disconnect(); } catch (e) { /* 已断开 */ }
        if ((t.releaseOnEnd || t.releaseOnEndAlways) && !isBusy(t.name)) releaseTrack(t.name);
      };
      try { t.src.stop(n0 + f + 0.03); } catch (e) { /* 已停 */ }
    }
  }
  function startBuf(name, buf, o) {
    const ctx = A.ctx, n0 = ctx.currentTime;
    const m = musicMeta(name) || {};
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = loopPts(buf, m);
    src.loopStart = lp.s;
    src.loopEnd = lp.e;
    src.playbackRate.value = A.rate;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, n0);
    g.gain.linearRampToValueAtTime(o.vol, n0 + Math.max(0.01, o.fade));
    src.connect(g);
    g.connect(A.duckGain);
    const len = Math.max(0.01, lp.e - lp.s);
    const off = lp.a != null && !o.from ? lp.a : lp.s + G.mod(o.from || 0, len);   // 有前奏就从头放
    src.start(n0, off);
    P.cur = { name, kind: 'buf', src, g, vol: o.vol, meta: m, lp, pos: off - lp.s, lastCtx: n0 };
    touchTrack(name);
  }
  // 流式（标题曲）：base64 → Blob('audio/mpeg') → blob: URL → <audio loop> → createMediaElementSource → duckGain
  function streamFor(name) {
    if (streams[name]) return Promise.resolve(streams[name]);
    const m = musicMeta(name);
    return (async () => {
      let s = JA().music[name];
      if (!s) { await G.res.loadScript(m.file, { again: true }); s = JA().music[name]; }
      if (streams[name]) return streams[name];
      if (!s) throw new Error('音乐数据为空：' + name);
      const blob = new Blob([b64ToU8(s)], { type: 'audio/mpeg' });
      delete JA().music[name];                 // Blob 做好就删 base64；Blob 留着（回标题再用）
      const url = URL.createObjectURL(blob);
      const el = new Audio();
      el.preload = 'auto';
      el.loop = true;
      el.src = url;
      const st = { name, blob, url, el, node: null, g: null, failed: false };
      el.addEventListener('error', () => { if (P.cur && P.cur.st === st) fallbackStream(st, name, P.cur.o || { fade: 0.3, vol: P.cur.vol, from: 0 }); });
      streams[name] = st;
      return st;
    })();
  }
  function playStream(st, name, o) {
    const ctx = A.ctx;
    if (st.failed) { fallbackStream(st, name, o); return; }
    try {
      if (!st.node) {
        st.node = ctx.createMediaElementSource(st.el);
        st.g = ctx.createGain();
        st.node.connect(st.g);
      }
    } catch (e) { fallbackStream(st, name, o); return; }
    for (const f of fading) if (f.st === st) fading.delete(f);      // 淡出还没完又重新放：别让淡出结束时把它暂停掉
    try { st.g.disconnect(); } catch (e) { /* 第一次 */ }
    st.g.connect(A.duckGain);
    const n0 = ctx.currentTime, gp = st.g.gain;
    gp.cancelScheduledValues(n0);
    gp.setValueAtTime(0, n0);
    gp.linearRampToValueAtTime(o.vol, n0 + Math.max(0.01, o.fade));
    try { if (o.from) st.el.currentTime = o.from; else if (st.el.ended) st.el.currentTime = 0; } catch (e) { /* 还没加载 */ }
    try { st.el.playbackRate = A.rate; st.el.preservesPitch = false; } catch (e) { /* 不支持 */ }
    const tk = P.token;
    P.cur = { name, kind: 'stream', st, g: st.g, vol: o.vol, o, meta: musicMeta(name) || {} };
    A.wantGesture = false;
    const p = st.el.play();
    if (p && p.catch) {
      p.catch((e) => {
        if (tk !== P.token || !P.cur || P.cur.st !== st) return;
        if (e && e.name === 'NotAllowedError') {          // 还要一次用户手势：等下一下按键 / 点击
          P.cur = null;
          P.pending = { name, o, token: tk, stream: true };
          A.wantGesture = true;
        } else if (e && e.name !== 'AbortError') fallbackStream(st, name, o);
      });
    }
  }
  // 流式失败（极少数浏览器）才退回解码成 AudioBuffer；淡出结束立刻释放
  function fallbackStream(st, name, o) {
    st.failed = true;
    if (P.cur && P.cur.st === st) P.cur = null;
    try { st.el.pause(); } catch (e) { /* 无 */ }
    const tk = P.token;
    st.blob.arrayBuffer().then((ab) => decode(ab)).then((buf) => {
      if (tk !== P.token || !A.ctx) return;
      tracks[name] = { buf, used: ++clockN };
      startBuf(name, buf, o);
      if (P.cur) P.cur.releaseOnEndAlways = true;
      G.dbg.ev('music_stream_fallback', { name });
    }, () => { G.dbg.ev('music_fail', { name }); });
  }

  Object.assign(P, {
    G, UI_SFX, VOICE, TS_EXEMPT, JA, sfxMeta, musicMeta, bufs, live, tracks, loading, streams,
    fading, b64ToU8, decode, makeOffline, loopPts, buildGroups, resolve, panOf, chain, now,
    ensureCtx, syncVolumes, onRunning, releaseTrack, loadTrack, fadeOutCurrent, startBuf, streamFor,
    playStream,
  });
})();
