// trial.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).trial || (window.JOJO_PARTS.trial = { links: [] });
  const {
    G, T, KEY, nameOf, mmss, snd, readSave,
  } = P;

  Object.assign(T, {

    // 每帧：倒下判定 + 白金之星·世界的倒数与“本轮停了几次”。
    tick(c, dt) {
      const run = this.run;
      if (!run) return;
      if (this.active && G.ui) this._ensureHud();
      const tm = G.time;
      const isStop = !!(tm && tm.active && tm.by && tm.by.cid === 'jotaro');
      if (isStop && !P.stopSeen) { P.stopSeen = true; run.sptw++; }
      else if (!isStop) P.stopSeen = false;
      // 换队长后下一关的 lead 跟着走；队里已经没有当前队长时，用活着的第一人。
      const p = G.world && G.world.player;
      if (p && run.alive.indexOf(p.cid) >= 0) run.lead = p.cid;
      if (!this.CFG.PERMADEATH) return;
      for (const cid of run.alive.slice()) {
        const a = G.party && G.party.get ? G.party.get(cid) : null;
        if (a && !a._trialDown && a.hp <= 0) {
          if (this._fall(c, a)) return;
        }
      }
      this._tickFalling(dt);
    },

    reset() {
      this.active = false;
      this.run = null;
      this.stamp = null;
      P.curDef = null; P.curN = 0;
      P.falling = [];
      P.stopSeen = false;
      P.flawlessStage = -1; P.flawlessAdded = false; P.stageDirty = false;
      this._dropHud();
    },

    // 1.5 s 的 Boss 名牌：不按键、不阻塞输入之外的东西；开场锁 .5 s 确认键，免得上一关的连打吃进来。
    async banner(def, n) {
      const M = this.stages.length || 1;
      if (G.input && G.input.lockOk) G.input.lockOk(.5);
      await this._overlay(1.5, (g, t) => {
        const F16 = G.f16, F12 = G.f12;
        if (!F16) return;
        const a = Math.min(1, t / .15);
        g.save();
        g.globalAlpha = a;
        const x0 = 120, y0 = 18, x1 = 520, y1 = 86;
        G.ui.box(g, x0, y0, x1, y1, { fill: 'rgba(18,14,34,0.9)', border: '#ffd040' });
        F12 && F12.draw(g, '第 ' + n + ' 关 / ' + M, 320, y0 + 8, '#ffe9a8', { align: 'center', outline: '#140c18' });
        F16.draw(g, def.title, 320, y0 + 28, '#fff', { align: 'center', outline: '#140c18' });
        F12 && F12.draw(g, def.sub || '', 320, y0 + 54, '#96dcff', { align: 'center', outline: '#140c18' });
        g.restore();
      });
    },

    // ---------------------------------------------------------------- 内部：关卡包装 / 倒下 / 休息 / 结算
    _wrap(run, def, n) {
      return spec => {
        spec = spec || {};
        run.lead = T._liveLead(G.S, run);
        const scale = T.stageScale(n) * (def.tune == null ? 1 : def.tune);
        return Object.assign({}, spec, {
          lead: run.lead,
          swap: run.alive.length > 1, singleActive: true, trial: true,
          allies: [],
          // 剧情版靠脚本收尾的战斗写了 finish: 'none'（Boss 打到 1 点血就不再倒，后面由剧情接管）。试炼没有那段剧情、靠把血打光结算，
          //   'none' 会让 combat.ko 把 Boss 永远按在 1 点血：第 1、2 关打不死，整个试炼过不了第一关。其他收尾样式（ko / draw / shatter）照原样带进来。
          bench: 'hide', vs: null, finish: spec.finish && spec.finish !== 'none' ? spec.finish : 'ko', playerMinHp: 0, losable: true,
          dmgScale: (spec.dmgScale == null ? 1 : spec.dmgScale) * scale,
          tick(c, dt) {
            T.tick(c, dt);
            if (run.alive.length && typeof spec.tick === 'function') spec.tick(c, dt);
          },
        });
      };
    },
    _liveLead(S, run) {
      const p = S.player;
      if (p && run.alive.indexOf(p.cid) >= 0) return p.cid;
      return run.alive[0] || null;
    },
    // 倒下便退出本轮，换上下一位存活队员；全队倒下时保留最后一位的失败画面。
    _fall(c, a) {
      const run = this.run;
      if (!run) return false;
      const cid = a.cid, at = run.alive.indexOf(cid);
      if (at < 0) return false;
      a._trialDown = true;
      const wasLead = !!(G.world && G.world.player === a);
      run.alive.splice(at, 1);
      run.downs++;
      G.party.remove(cid, { drop: true, stay: true });
      c.swap = run.alive.length > 1;
      if (wasLead && run.alive.length) {
        run.lead = c.player.cid;
        a.stand?.hide();
        a.remove = true;
      } else if (wasLead) {
        a.state = 'down'; a.hold = true; a.iframe = 999;
        a.play('down');
        P.falling.push({ a, t: 0 });
      }
      G.ui.hint(nameOf(cid) + '　倒下了。', 2);
      if (G.ach && G.ach.emit) G.ach.emit('trial_down', { cid, n: run.stage });
      if (run.alive.length) return false;
      c.fail('全队倒下了。');
      return true;
    },
    _tickFalling(dt) {
      for (let i = P.falling.length - 1; i >= 0; i--) {
        const f = P.falling[i];
        f.t += dt;
        if (f.t >= .5 && !f.hid) { f.hid = true; if (f.a.stand && f.a.stand.hide) f.a.stand.hide(); }
        if (f.t >= .5) f.a.alpha = Math.max(0, 1 - (f.t - .5) / .6);
        if (f.t >= 1.1) { f.a.alpha = 0; f.a.remove = true; P.falling.splice(i, 1); }
      }
    },
    _flushFalling() { P.falling.forEach(f => { f.a.alpha = 0; f.a.remove = true; }); P.falling = []; },

    _lastRank(id) {
      if (!this.run) return null;
      const r = this.run.ranks.find(x => x.id === id);
      return r ? { rank: r.rank, score: r.score, time: r.time, hurt: r.hurt, parry: 0, graze: 0, rushHits: 0, special: 0 } : null;
    },

    async _rest(S, def, n, rec) {
      const run = this.run;
      const cum = Math.max(0, Math.round(G.clk.ui - run.t0));
      await this._overlay(1.5, g => {
        const F16 = G.f16, F12 = G.f12;
        if (!F16) return;
        G.ui.box(g, 140, 110, 500, 230, { fill: 'rgba(18,14,34,0.9)', border: '#ffd040' });
        F16.draw(g, '第 ' + n + ' 关　通过！', 320, 124, '#ffe9a8', { align: 'center', outline: '#140c18' });
        if (rec) {
          g.save(); g.translate(196, 178); g.scale(2.4, 2.4);
          F16.draw(g, rec.rank, 0, 0, rec.rank === 'S' ? '#ffe040' : '#fff', { align: 'center', outline: '#140c18' });
          g.restore();
          F12 && F12.draw(g, '评价 ' + rec.rank, 236, 162, '#fff4d6', { outline: '#140c18' });
          F12 && F12.draw(g, '用时 ' + mmss(rec.time), 236, 180, '#ffe3a0', { outline: '#140c18' });
        } else if (F12) F12.draw(g, '评价 —', 236, 162, '#fff4d6', { outline: '#140c18' });
        F12 && F12.draw(g, '本轮 ' + mmss(cum), 488, 208, '#96dcff', { align: 'right', outline: '#140c18' });
      });
      // 回血 / 回能量：只对还活着的人；倒下的已经摘出 alive，不会回来。
      let any = false;
      for (const cid of run.alive) {
        const a = G.party.get(cid);
        if (!a) continue;
        a.hp = a.maxHp; a.energy = 0; a.state = 'idle'; a.atk = null; a.hold = false;
        if (a.play) a.play(a.idleAnim || 'idle');
        any = true;
      }
      if (any) {
        snd('sparkle', { vol: .7 });
        for (let k = 0; k < 4; k++) {
          for (const cid of run.alive) {
            const a = G.party.get(cid);
            if (a && S && S.fx) S.fx('glint', { x: a.x + (k % 2 ? 7 : -7), y: a.y - 24 - k * 3, size: 5 });
          }
          await G.wait(.2, 'ui');
        }
      } else await G.wait(.8, 'ui');
      await G.fade(1, .25);
      await G.wait(.25, 'ui');
    },

    async _fail(def, n) {
      const run = this.run;
      run.time = Math.max(0, Math.round(G.clk.ui - run.t0));
      // 先不记失败：玩家可能看广告复活，复活的这一轮不应该在存档里多一次 fails。
      this.active = false;
      if (G.world) { G.world.combat = false; G.world.free = false; }
      // fight.js 的 failed() 在试炼里直接返回 false，慢动作 / 褐色滤镜 / 失败音效由这里补上。
      if (G.slowAll) G.slowAll(.3, .5);
      await G.wait(.5, 'ui');
      const p = G.world && G.world.player;
      if (p) {
        p.state = 'down'; p.hold = true; p.iframe = 999;
        if (p.play) p.play('down');
        if (p.stand && p.stand.hide) p.stand.hide();
      }
      if (G.post && G.post.filter) G.post.filter('sepia', 1, { dur: .6 });
      if (G.audio && G.audio.cue) G.audio.cue('game_over_jingle');
      // 广告可用性只决定菜单长什么样；supported 自己保证不抛，这里再兜一层，异常按不可用处理。
      let adOK = false, revived = false, choice = 2;
      try {
        await G.ui.notice({ title: '试炼失败', minT: 1.2,
          text: '止步　第 ' + n + ' 关　' + def.title + '\n用时 ' + mmss(run.time) + '　　倒下 ' + run.downs + ' 人' });
        if (G.ads) {
          try { adOK = typeof G.ads.supported === 'function' && !!(await G.ads.supported()); }
          catch (e) { adOK = false; }
        }
        if (adOK) {
          // 复活放在第二项，但光标仍从「重新开始」开始；玩家连按确认键时不会直接看广告。
          for (;;) {
            choice = await G.ui.openMenu(null, ['重新开始', '看广告·全员复活', '重新编队', '回到标题'], { idx: 0, escIndex: 2 });
            if (choice !== 1) break;
            let res = null;
            try { res = await G.ads.watch('trial_revive'); }   // 广告最长可能 120 s，按约定不自己加超时
            catch (e) { res = { success: false, technical: true, reason: 'exception' }; }
            if (res && res.success) { revived = true; break; }
            // 播放失败或未看完均保留本轮结算菜单，完整播放才复活。
            await G.ui.notice({ text: '本次广告未完成，队伍未复活。' });
          }
        } else {
          choice = await G.ui.openMenu(null, ['重新开始', '重新编队', '回到标题'], { idx: 0, escIndex: 1 });
        }
      } finally {
        if (G.post && G.post.filter) G.post.filter('sepia', null);
        this._flushFalling();
      }
      if (revived) return 'revive';
      // 只有玩家最终放弃这一轮才落失败档 / 发 trial_over；复活分支在上面已经返回。
      P.save.fails = (P.save.fails || 0) + 1;
      persist();
      if (G.ach && G.ach.emit) G.ach.emit('trial_over', { n, id: def.id, downs: run.downs });
      if (adOK) return choice === 0 ? 'restart' : choice === 2 ? 'squad' : 'title';
      return choice === 0 ? 'restart' : choice === 1 ? 'squad' : 'title';
    },

    async _clear(def) {
      const run = this.run;
      run.time = Math.max(0, Math.round(G.clk.ui - run.t0));
      const prevBest = P.save.best.time || 0;
      const newBest = !prevBest || run.time < prevBest;
      P.save.clears = (P.save.clears || 0) + 1;
      P.save.best.stage = Math.max(P.save.best.stage || 0, this.stages.length);
      if (newBest) { P.save.best.time = run.time; P.save.best.squad = run.squad.slice(); }
      persist();
      if (G.ach && G.ach.emit) {
        G.ach.emit('trial_clear', { time: run.time, downs: run.downs, squad: run.squad.slice(),
          ranks: run.ranks.slice(), flawless: run.flawless, sptw: run.sptw, revives: run.revives || 0 });
      }
      this.active = false;
      const count = { S: 0, A: 0, B: 0, C: 0 };
      run.ranks.forEach(r => { if (r && count[r.rank] != null) count[r.rank]++; });
      const lines = ['用时 ' + mmss(run.time) + '　　倒下 ' + run.downs + ' 人',
        '各关评价：S×' + count.S + '　A×' + count.A + '　B×' + count.B + '　C×' + count.C,
        '编队：' + run.squad.map(nameOf).join(' · ')];
      if (newBest) lines.push('（新纪录！）');
      if (G.fadeA) G.fadeA = 0;       // 黑场由下面这层自己画，别让上一关的淡出把它一起盖住
      const ui = G.ui, prev = ui.insertUI || null;
      const obj = { draw(g) {
        g.fillStyle = '#05040a'; g.fillRect(0, 0, 640, 360);
        const F16 = G.f16;
        if (!F16) return;
        g.save(); g.translate(320, 62); g.scale(3, 3);
        F16.draw(g, '试炼通关', 0, 0, '#ffe040', { align: 'center', outline: '#3a1400' });
        g.restore();
        if (G.f12) G.f12.draw(g, '星尘试炼', 320, 24, '#96dcff', { align: 'center', outline: '#140c18' });
      } };
      ui.insertUI = obj;
      try { await G.ui.notice({ title: '星尘试炼　通关！', text: lines.join('\n') }); }
      finally { if (ui.insertUI === obj) ui.insertUI = prev; }
      return 'cleared';
    },

    // 时停倒数要叠在关卡自己的插入画面之上，但 common.js 用 `ui.insertUI === mine` 来收画面，
    // 所以不能换掉那个对象：在它的 draw 末尾追加，身份仍然相等，关卡自己收得掉。
    _ensureHud() {
      const ui = G.ui;
      if (!ui) return;
      const cur = ui.insertUI;
      if (P.hudTarget) {
        if (cur === P.hudTarget && P.hudTarget.draw === P.hudPatched) return;
        if (P.hudTarget.draw === P.hudPatched) P.hudTarget.draw = P.hudOrig;
        P.hudTarget = null; P.hudOrig = null; P.hudPatched = null;
      }
      if (P.hudObj) {
        if (cur === P.hudObj) return;
        if (ui.insertUI === P.hudObj) ui.insertUI = null;
        P.hudObj = null;
      }
      if (cur && typeof cur.draw === 'function') {
        P.hudTarget = cur; P.hudOrig = cur.draw;
        P.hudPatched = function (g, t) { P.hudOrig.call(this, g, t); T._drawStopHud(g); };
        cur.draw = P.hudPatched;
      } else {
        P.hudObj = { draw(g) { T._drawStopHud(g); } };
        ui.insertUI = P.hudObj;
      }
    },
    _dropHud() {
      if (P.hudTarget) {
        if (P.hudTarget.draw === P.hudPatched) P.hudTarget.draw = P.hudOrig;
        if (G.ui && G.ui.insertUI === P.hudTarget) G.ui.insertUI = null;
        P.hudTarget = null; P.hudOrig = null; P.hudPatched = null;
      }
      if (P.hudObj) {
        if (G.ui && G.ui.insertUI === P.hudObj) G.ui.insertUI = null;
        P.hudObj = null;
      }
    },
    _clearStamp() {
      this.stamp = null;
      if (G.EXTRA && G.EXTRA.clearStamp) G.EXTRA.clearStamp();
    },
    _drawStopHud(g) {
      const tm = G.time;
      if (!tm || !tm.active || !tm.by || tm.by.cid !== 'jotaro') return;
      if (tm.phase !== 'stopped') return;     // burst 阶段 t 会重置，画出来会从 1.6 跳回 2.0
      const rem = Math.max(0, ((tm.o && tm.o.dur) || 2) - (tm.t || 0));
      const col = rem <= .5 ? '#ff5a4a' : '#c8e4ff';
      const text = '白金之星·世界 ' + rem.toFixed(1) + ' s';
      const F12 = G.f12;
      const w = (F12 ? F12.width(text) : 190) + 16;
      const x = Math.round(320 - w / 2), y = 52;
      G.ui.box(g, x, y, x + w, y + 20, { fill: 'rgba(10,14,34,0.85)', border: col });
      if (F12) F12.draw(g, text, 320, y + 4, col, { align: 'center', outline: '#0a0610' });
    },
    async _overlay(dur, draw) {
      const ui = G.ui, prev = ui.insertUI || null;
      const obj = { draw };
      ui.insertUI = obj;
      try { await G.wait(dur, 'ui'); }
      finally { if (ui.insertUI === obj) ui.insertUI = prev; }
    },
  });

  const persist = () => { G.store.set(KEY, P.save); T.save = P.save; };

  // 实施文档 §五把共用的白金之星·世界挂在 G.TRIAL.SPTW 上；加载顺序上 G.SPTW 由别的文件先提供。
  if (G.SPTW) T.SPTW = G.SPTW;

  // 白金之星·世界可能在 special 的 cine 期间开始，那一帧 tick 还不会跑；在外面包一层记数，
  // 免得“本轮停下 30 次”漏算。不改 timestop.js；离开试炼后 T.active 为假，不影响剧情。
  (function hookStop() {
    const tm = G.time;
    if (!tm || typeof tm.stop !== 'function' || tm._trialStopHook) return;
    const orig = tm.stop;
    tm.stop = function (by, o) {
      const t = G.TRIAL;
      const r = orig.apply(this, arguments);
      if (t && t.active && t.run && by && by.cid === 'jotaro') {
        t.run.sptw++; P.stopSeen = true;
        if (G.ui) t._ensureHud();      // 时停从 cine 里开始时 tick 还没跑，这一帧就要有倒数
      }
      return r;
    };
    tm._trialStopHook = true;
  })();

  // 存档被容器回读 / 清除后重新读；T.save 始终指向最新的那份，外部读存档不会拿到旧对象。
  G.store.onLoad(() => { P.save = readSave(); T.save = P.save; });

  Object.assign(P, {
    persist,
  });
  for (const link of P.links) link();
})();
