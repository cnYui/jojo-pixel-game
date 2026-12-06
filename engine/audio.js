// audio.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_audio || (window.JOJO_PARTS.engine_audio = { links: [] });
  const {
    G, UI_SFX, VOICE, TS_EXEMPT, JA, sfxMeta, musicMeta, bufs, live, loops, tracks, loading, streams,
    fading, b64ToU8, decode, makeOffline, loopPts, buildGroups, resolve, panOf, chain, now,
    ensureCtx, syncVolumes, onRunning, releaseTrack, loadTrack, fadeOutCurrent, startBuf, streamFor,
    playStream,
  } = P;

  // ---------------------------------------------------------------- 对外接口
  const A = (G.audio = {
    ctx: null, master: null, musicOut: null, musicLP: null, duckGain: null, tsGain: null, sfxOut: null,
    unlocked: false, wantGesture: false, inited: false, sfxReady: false,
    name: null,           // 当前音乐名
    rate: 1,              // 音乐目标速度（危机变奏 1.06）
    tsOn: false, tsMusic: 'tape',

    // 建总线。用户还没有过手势时先只建解码用的 OfflineAudioContext（免得 Chrome 报“AudioContext was not allowed to start”），
    // 真的 AudioContext 在第一次手势（unlock）时建
    init() {
      if (this.inited) return;
      this.inited = true;
      const ua = navigator.userActivation;
      if (ua && ua.hasBeenActive) ensureCtx();
      if (!P.dctx) P.dctx = makeOffline();
      buildGroups();
      document.addEventListener('visibilitychange', () => {
        if (!A.ctx) return;
        if (document.hidden) {
          try { A.ctx.suspend(); } catch (e) { /* 无 */ }
          if (P.cur && P.cur.kind === 'stream' && !P.cur.st.el.paused) { P.cur.st.el.pause(); P.cur.heldByHide = true; }
        } else if (A.unlocked) {
          try { A.ctx.resume(); } catch (e) { /* 无 */ }
          if (P.cur && P.cur.heldByHide) { P.cur.heldByHide = false; const p = P.cur.st.el.play(); if (p && p.catch) p.catch(() => {}); }
        }
      });
    },
    // 第一次用户手势：建 / 恢复 AudioContext；成功后补放 pendingMusic（流式的在手势里同步 play）
    unlock() {
      if (!this.inited) this.init();
      const ctx = ensureCtx();
      if (!ctx) return;
      if (P.pending && P.pending.stream && P.pending.token === P.token && streams[P.pending.name]) {
        const p = P.pending;
        P.pending = null;
        playStream(streams[p.name], p.name, p.o);
      }
      if (ctx.state === 'running') onRunning();
      else {
        let r;
        try { r = ctx.resume(); } catch (e) { r = null; }
        if (r && r.then) r.then(onRunning, () => {});
      }
    },
    // 解码全部音效（base64 → ArrayBuffer → decodeAudioData），解码完删掉 base64
    loadSfx(onProgress) {
      if (!this.inited) this.init();
      const src = JA().sfx;
      const names = Object.keys(src);
      const total = names.length;
      let done = 0;
      if (!P.dctx || !total) { this.sfxReady = true; if (onProgress) onProgress(total, total); return Promise.resolve(); }
      return Promise.all(names.map((n) => {
        let u8;
        try { u8 = b64ToU8(src[n]); } catch (e) { u8 = null; }
        delete src[n];
        const p = u8 ? decode(u8.buffer).then((b) => { bufs[n] = b; }, () => { G.dbg.ev('sfx_decode_fail', { name: n }); }) : Promise.resolve();
        return p.then(() => { done++; if (onProgress) onProgress(done, total); });
      })).then(() => { A.sfxReady = true; });
    },
    has(name) { return !!resolve(name); },

    // 音乐：同名正在放就不重开；没解码就加载 + 解码；整段循环；上一首淡出
    music(name, o = {}) {
      const fade = o.fade == null ? 0.8 : o.fade, vol = o.vol == null ? 1 : o.vol, from = o.from || 0;
      if (!name) { this.stopMusic(fade); return Promise.resolve(); }
      if (this.name === name && (P.cur || P.pending || loading[name])) {
        if (P.cur && A.ctx && Math.abs(P.cur.vol - vol) > 1e-3) {
          P.cur.vol = vol;
          const gp = P.cur.g.gain, n0 = now();
          gp.cancelScheduledValues(n0);
          gp.setValueAtTime(gp.value, n0);
          gp.linearRampToValueAtTime(vol, n0 + Math.max(0.05, fade));
        }
        return Promise.resolve();
      }
      const m = musicMeta(name);
      if (!m) { G.dbg.ev('music_missing', { name }); return Promise.resolve(); }
      fadeOutCurrent(fade);
      this.name = name;
      P.pending = null;
      const tk = ++P.token;
      const oo = { fade, vol, from };
      if (m.stream) {
        return streamFor(name).then((st) => {
          if (tk !== P.token) return;
          if (!A.ctx || !A.unlocked) { P.pending = { name, o: oo, token: tk, stream: true }; return; }
          playStream(st, name, oo);
        }, (e) => { G.dbg.ev('music_fail', { name, msg: String(e && e.message) }); });
      }
      return loadTrack(name).then((buf) => {
        if (tk !== P.token) return;
        if (!A.ctx || !A.unlocked) { P.pending = { name, o: oo, token: tk, stream: false }; return; }
        startBuf(name, buf, oo);
      }, (e) => { G.dbg.ev('music_fail', { name, msg: String(e && e.message) }); });
    },
    stopMusic(fade = 0.8) {
      P.token++;
      P.pending = null;
      fadeOutCurrent(fade);
      this.name = null;
    },
    // 预加载 + 解码（不播）；流式的不预取
    prefetch(names) {
      const list = (Array.isArray(names) ? names : [names]).filter((n) => { const m = musicMeta(n); return m && !m.stream; });
      return Promise.all(list.map((n) => loadTrack(n).catch(() => { G.dbg.ev('music_fail', { name: n }); }))).then(() => undefined);
    },
    // 释放 keep 以外、不在播放也不在淡出中的配乐；正在淡出的那首在淡出结束时释放
    releaseExcept(keep) {
      const k = new Set(Array.isArray(keep) ? keep : keep ? [keep] : []);
      for (const n of Object.keys(tracks)) {
        if (k.has(n) || (P.cur && P.cur.name === n)) continue;
        let f = null;
        for (const t of fading) if (t.name === n) f = t;
        if (f) { f.releaseOnEnd = true; continue; }
        releaseTrack(n);
      }
    },
    // 调试 / 自测：解码结果（配乐或音效）、当前音轨
    info(name) {
      const t = tracks[name], b = t ? t.buf : bufs[name];
      if (!b) return null;
      const m = t ? musicMeta(name) : sfxMeta(name), lp = loopPts(b, m);
      return { length: b.length, sampleRate: b.sampleRate, channels: b.numberOfChannels, duration: b.duration,
        loopStart: lp.s, loopEnd: lp.e, samples: m ? m.samples : null };
    },
    current() { return P.cur ? { name: P.cur.name, kind: P.cur.kind, vol: P.cur.vol } : null; },
    loopPoints: loopPts,     // (AudioBuffer, 元数据) → { s, e } 秒

    mem() {
      let bytes = 0;
      const names = [];
      for (const n of Object.keys(tracks)) {
        const b = tracks[n].buf;
        bytes += b.length * b.numberOfChannels * 4;
        names.push(n);
      }
      return { pcmMB: Math.round((bytes / 1e6) * 10) / 10, tracks: names };
    },

    // 音效：o = { vol, rate, pan, x（世界 x，自动声像）, at（延迟秒）, seed, force（喊声关着也播，试听用） }；兼容写法 sfx(name, vol, rate)
    sfx(name, o, rate) {
      if (typeof o === 'number') o = { vol: o, rate: rate == null ? 1 : rate };
      o = o || {};
      const real = resolve(name, o.seed);
      if (!real) { G.dbg.missingSfx.add(String(name)); return null; }
      if (VOICE.test(real) && !G.settings.grunts && !o.force) return null;
      const buf = bufs[real], ctx = A.ctx;
      if (!buf || !ctx) return null;
      const ui = UI_SFX.test(real);
      let r = o.rate == null ? 1 : +o.rate, v = o.vol == null ? 1 : +o.vol;
      if (A.tsOn && !ui && !TS_EXEMPT.test(real)) { r *= 0.9; v *= 0.708; }
      if (!ui) {
        const list = live[real] || (live[real] = []);
        while (list.length >= 4) list.shift().stop();           // 同名最多 4 个，掐最老的
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = r;
      const nodes = chain(src, v, panOf(o), A.sfxOut);
      const t0 = ctx.currentTime + Math.max(0, +o.at || 0);
      const h = {
        name: real, rate: r, src, ended: false,
        stop(fade = 0) {
          if (h.ended) return;
          h.ended = true;
          drop(h);
          try {
            if (fade > 0) {
              const n0 = now(), gp = nodes.g.gain;
              gp.cancelScheduledValues(n0);
              gp.setValueAtTime(gp.value, n0);
              gp.linearRampToValueAtTime(0, n0 + fade);
              src.stop(Math.max(t0, n0 + fade));
            } else src.stop();
          } catch (e) { /* 已停 */ }
        },
        setVol(x) { nodes.g.gain.setTargetAtTime(x, now(), 0.02); },
        setRate(x) { h.rate = x; src.playbackRate.setTargetAtTime(x, now(), 0.02); },
      };
      src.onended = () => {
        h.ended = true;
        drop(h);
        try { nodes.g.disconnect(); if (nodes.p) nodes.p.disconnect(); } catch (e) { /* 已断开 */ }
      };
      if (!ui) live[real].push(h);
      src.start(t0);
      return h;
    },
    // 循环音效：返回 { stop(fade = 0.1), setVol(v), setRate(r) }；o = { vol, rate, pan, x, fade（淡入秒）, seed }
    loop(name, o = {}) {
      const real = resolve(name, o.seed);
      const dummy = { name: real || name, dummy: true, stop() {}, setVol() {}, setRate() {} };
      if (!real) { G.dbg.missingSfx.add(String(name)); return dummy; }
      const buf = bufs[real], ctx = A.ctx;
      if (!buf || !ctx) return dummy;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const lp = loopPts(buf, sfxMeta(real));
      src.loopStart = lp.s;
      src.loopEnd = lp.e;
      src.playbackRate.value = o.rate == null ? 1 : +o.rate;
      const vol = o.vol == null ? 1 : +o.vol, n0 = ctx.currentTime;
      const nodes = chain(src, o.fade > 0 ? 0 : vol, panOf(o), A.sfxOut);
      if (o.fade > 0) { nodes.g.gain.setValueAtTime(0, n0); nodes.g.gain.linearRampToValueAtTime(vol, n0 + o.fade); }
      src.start(n0, lp.s);
      let stopped = false;
      src.onended = () => { try { nodes.g.disconnect(); if (nodes.p) nodes.p.disconnect(); } catch (e) { /* 已断开 */ } };
      const h = {
        name: real,
        get playing() { return !stopped; },
        stop(fade = 0.1) {
          if (stopped) return;
          stopped = true;
          loops.delete(h);
          const t = now(), gp = nodes.g.gain;
          try {
            gp.cancelScheduledValues(t);
            gp.setValueAtTime(gp.value, t);
            gp.linearRampToValueAtTime(0, t + Math.max(0.005, fade));
            src.stop(t + Math.max(0.005, fade) + 0.02);
          } catch (e) { /* 已停 */ }
        },
        setVol(v, ramp = 0.05) { if (!stopped) nodes.g.gain.setTargetAtTime(v, now(), Math.max(0.001, ramp / 3)); },
        setRate(r) { if (!stopped) src.playbackRate.setTargetAtTime(r, now(), 0.02); },
      };
      loops.add(h);
      return h;
    },
    // 兜底：换章 / 回标题时停掉所有循环音。world 的环境声也是 loop()，stop 对已停的句柄是空操作，不冲突。
    stopLoops(fade = 0.1) { for (const h of Array.from(loops)) h.stop(fade); loops.clear(); },
    loopCount() { return loops.size; },      // 测试用：断言“没有孤儿循环音”
    // 立刻播，返回“击打点在多少秒后”（hit / rate）：剧情 await G.wait(h.hitIn, 'ui') 让画面落在锣声上
    cue(name, o = {}) {
      const h = this.sfx(name, o);
      const real = (h && h.name) || resolve(name, o.seed) || name;
      const m = sfxMeta(real);
      let r = h ? h.rate : o.rate == null ? 1 : +o.rate;
      if (!h && A.tsOn && !UI_SFX.test(real) && !TS_EXEMPT.test(real)) r *= 0.9;
      return { hitIn: m && m.hit ? m.hit / (r || 1) : 0, handle: h };
    },
    // 压低音乐 dur 秒（ui 时钟）后自动回来；duck(false) 立刻回来；dur 可以是 Infinity（暂停菜单）
    duck(k = 0.35, dur = 0.3) {
      if (k === false) { P.duckK = 1; P.duckT = 0; if (A.ctx) A.duckGain.gain.setTargetAtTime(1, now(), 0.06); return; }
      if (!(P.duckT > 0) || k < P.duckK) P.duckK = k;
      P.duckT = Math.max(P.duckT, dur);
      if (A.ctx) A.duckGain.gain.setTargetAtTime(P.duckK, now(), 0.015);
    },
    // 时停（报告 07 §5.3）：开 = 磁带拖停 + timestop_hum；之后所有音效 rate ×0.9、−3 dB。o.music：'tape'（默认）| 'duck' | 'none'
    timeStop(on, o = {}) {
      const ctx = A.ctx;
      if (on) {
        if (A.tsOn) return;
        A.tsOn = true;
        A.tsMusic = o.music || 'tape';
        if (ctx) {
          const t = ctx.currentTime;
          if (A.tsMusic === 'tape') {
            if (P.cur && P.cur.kind === 'buf') P.cur.src.playbackRate.setTargetAtTime(0.05, t, 0.25);
            A.musicLP.frequency.cancelScheduledValues(t);
            A.musicLP.frequency.setTargetAtTime(300, t, 0.3);
            A.tsGain.gain.cancelScheduledValues(t);
            A.tsGain.gain.setTargetAtTime(0, t + 0.6, 0.2);
          } else if (A.tsMusic === 'duck') {
            A.tsGain.gain.setTargetAtTime(0.3, t, 0.1);
            A.musicLP.frequency.setTargetAtTime(800, t, 0.15);
          }
        }
        if (P.hum) P.hum.stop(0.05);
        P.hum = this.loop('timestop_hum', { vol: o.humVol == null ? 1.6 : o.humVol, fade: 0.5 });
      } else {
        if (!A.tsOn) return;
        A.tsOn = false;
        if (P.hum) { P.hum.stop(0.1); P.hum = null; }
        if (ctx) {
          const t = ctx.currentTime;
          if (P.cur && P.cur.kind === 'buf') {
            const pr = P.cur.src.playbackRate;
            pr.cancelScheduledValues(t);
            pr.setValueAtTime(A.tsMusic === 'tape' ? 0.3 : pr.value, t);
            pr.linearRampToValueAtTime(A.rate, t + 0.4);
          }
          A.musicLP.frequency.cancelScheduledValues(t);
          A.musicLP.frequency.setTargetAtTime(P.lpTarget, t, 0.1);
          A.tsGain.gain.cancelScheduledValues(t);
          A.tsGain.gain.setTargetAtTime(1, t, 0.1);
        }
      }
    },
    // 音乐变速（危机变奏 1.06）
    setRate(r = 1, dur = 0.3) {
      A.rate = r;
      if (!P.cur || !A.ctx || A.tsOn) return;
      if (P.cur.kind === 'buf') {
        const pr = P.cur.src.playbackRate, t = now();
        pr.cancelScheduledValues(t);
        pr.setValueAtTime(pr.value, t);
        pr.linearRampToValueAtTime(r, t + Math.max(0.01, dur));
      } else { try { P.cur.st.el.playbackRate = r; } catch (e) { /* 不支持 */ } }
    },
    // 音乐低通（暂停菜单 800）；lowpass(null) 复原
    lowpass(hz, dur = 0.3) {
      P.lpTarget = hz ? G.clamp(+hz, 40, 20000) : 20000;
      if (!A.ctx || A.tsOn) return;
      const f = A.musicLP.frequency, t = now();
      f.cancelScheduledValues(t);
      f.setValueAtTime(Math.max(40, f.value), t);
      f.exponentialRampToValueAtTime(P.lpTarget, t + Math.max(0.01, dur));
    },
    // 低血（规划 §3.7 第 12 条）：heartbeat_loop + 音乐 1.06
    lowHp(on) {
      if (on) {
        if (P.heart && P.heart.playing) return;
        P.heart = this.loop('heartbeat_loop', { vol: 0.6, fade: 0.2 });
        this.setRate(1.06, 0.4);
      } else {
        if (P.heart) { P.heart.stop(0.3); P.heart = null; }
        this.setRate(1, 0.4);
      }
    },
    // 当前音乐播放位置换算成拍 / 小节（浮点数；卡点用 Math.floor）
    beat() {
      if (!P.cur) return { name: this.name, t: 0, beat: 0, bar: 0 };
      const m = P.cur.meta || {};
      const t = P.cur.kind === 'stream' ? P.cur.st.el.currentTime || 0 : P.cur.pos;
      return { name: P.cur.name, t, beat: m.beatSec ? t / m.beatSec : 0, bar: m.barSec ? t / m.barSec : 0 };
    },
    // 打字音 blip 的 rate = blipHz / 660
    voice(c) {
      let hz = typeof c === 'number' ? c : null;
      if (hz == null) {
        const D = G.D || {};
        const h = (D.heroes && D.heroes[c]) || (D.speakers && D.speakers[c]);
        hz = (h && h.blipHz) || 600;
      }
      return hz / 660;
    },
    // 每步调用：音量设置、压低计时（ui 时钟）、流式淡出结束、播放位置
    update(dt) {
      if (!A.ctx) return;
      syncVolumes(false);
      if (P.duckT > 0 && P.duckT !== Infinity) {
        P.duckT -= dt;
        if (P.duckT <= 0) { P.duckT = 0; P.duckK = 1; A.duckGain.gain.setTargetAtTime(1, now(), 0.06); }
      }
      const t = A.ctx.currentTime;
      for (const f of fading) {
        if (f.kind === 'stream' && t >= f.fadeEnd) {
          fading.delete(f);
          try { f.st.el.pause(); f.st.g.disconnect(); } catch (e) { /* 已断开 */ }
        }
      }
      if (P.cur && P.cur.kind === 'buf') {
        const len = P.cur.lp.e - P.cur.lp.s;
        P.cur.pos += (t - P.cur.lastCtx) * P.cur.src.playbackRate.value;
        P.cur.lastCtx = t;
        if (len > 0 && P.cur.pos >= len) P.cur.pos = G.mod(P.cur.pos, len);
      }
    },
  });
  function drop(h) {
    const list = live[h.name];
    if (!list) return;
    const i = list.indexOf(h);
    if (i >= 0) list.splice(i, 1);
  }

  Object.assign(P, {
    A,
  });
  for (const link of P.links) link();
})();
