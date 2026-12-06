// 星尘试炼：子菜单 / 编队 / 逐关流程 / 永久倒下 / 休息与结算。
//   这一层只负责“试炼自己的规则和界面”，每一关的布景与战斗配置由各章登记的 G.TRIAL_SRC[id] 提供，
//   流程只按 story/trial_stages.js 的关卡表去取，不复制任何一章的战斗数值。
// trial.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).trial || (window.JOJO_PARTS.trial = { links: [] });
  // 后面几份里的名字，最后一份装完时接上。
  let persist;
  P.links.push(() => ({
    persist,
  } = P));

  const G = window.G;
  const T = G.TRIAL = G.TRIAL || {};
  const KEY = 'trial';
  const RANKS = ['C', 'B', 'A', 'S'];

  // 角色按选中顺序编队，第一位首发。
  const ROSTER = [
    { cid: 'jotaro', name: '承太郎', stand: '白金之星·世界' },
    { cid: 'polnareff', name: '波鲁纳雷夫', stand: '银色战车' },
    { cid: 'joseph', name: '乔瑟夫', stand: '隐者之紫' },
    { cid: 'kakyoin', name: '花京院', stand: '绿色法皇' },
    { cid: 'avdol', name: '阿布德尔', stand: '红色魔术师' },
    { cid: 'iggy', name: '伊奇', stand: '愚者' },
  ];
  const rosterOf = cid => ROSTER.find(r => r.cid === cid) || { cid, name: cid, stand: '' };
  const nameOf = cid => (G.NAMES && G.NAMES[cid]) || (G.D && G.D.heroes && G.D.heroes[cid] && G.D.heroes[cid].short) || rosterOf(cid).name || cid;
  const mmss = t => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const snd = (name, o) => { if (G.audio && G.audio.sfx) G.audio.sfx(name, o); };
  const rankVal = r => Math.max(0, RANKS.indexOf(r));

  // 存档（键 trial）：读的时候逐字段校验，旧包 / 手改坏的字段只丢那一项，不整个存档作废。
  const blankSave = () => ({ v: 1, runs: 0, fails: 0, clears: 0,
    best: { stage: 0, time: 0, squad: [] }, ranks: {} });
  function readSave() {
    const s = G.store.get(KEY, null), b = blankSave();
    if (!s || typeof s !== 'object' || s.v !== 1) return b;
    const num = (v, d) => (Number.isFinite(v) && v >= 0 ? Math.round(v) : d);
    b.runs = num(s.runs, 0); b.fails = num(s.fails, 0); b.clears = num(s.clears, 0);
    if (s.best && typeof s.best === 'object') {
      b.best.stage = num(s.best.stage, 0);
      b.best.time = num(s.best.time, 0);
      if (Array.isArray(s.best.squad)) b.best.squad = s.best.squad.filter(x => typeof x === 'string').slice(0, 3);
    }
    if (s.ranks && typeof s.ranks === 'object') {
      for (const id in s.ranks) {
        const r = s.ranks[id];
        if (r && typeof r === 'object' && RANKS.indexOf(r.rank) >= 0) b.ranks[id] = { rank: r.rank, score: num(r.score, 0), time: num(r.time, 0) };
      }
    }
    return b;
  }
  P.save = readSave();

  let rulesSeen = false;          // 本次打开页面后只在第一次进「星尘试炼」时弹规则卡
  P.curDef = null;    // 当前这一关（onWon 里把真实战斗 id 映射回关卡 id）
  P.curN = 0;
  P.falling = [];               // 正在播“倒下 0.5 s → 淡出 0.6 s”的我方，tick 每帧推进
  P.hudObj = null;              // 没有别的插入画面时，时停倒数自己占一层
  P.hudTarget = null;   // 有别的插入画面时，在它的 draw 末尾追加，保住 === 身份
  P.hudOrig = null;
  P.hudPatched = null;
  P.flawlessStage = -1;
  P.flawlessAdded = false;
  P.stageDirty = false;
  P.stopSeen = false;           // 一次时停只累加一次 run.sptw

  // 评价比较：先等级、再分数、最后用时；存档和本轮都按同一口径保留最好的一次。
  function better(a, b) {
    if (!b) return true;
    const d = rankVal(a.rank) - rankVal(b.rank);
    if (d) return d > 0;
    if ((a.score || 0) !== (b.score || 0)) return (a.score || 0) > (b.score || 0);
    return (a.time || 0) < (b.time || 0);
  }

  Object.assign(T, {
    active: false,
    CFG: { PERMADEATH: true, SQUAD_MAX: 3, SCALE_PER_STAGE: 0.02, SCALE_MAX: 1.6, CHECKPOINT: 0, FAST: 2700, FAST2: 1800 },
    stages: T.stages || [],
    run: null,
    save: P.save,
    stamp: null,

    unlocked() { return !!(G.progress && G.progress.clear) && !G.DEMO; },

    // 每关敌人伤害系数：原战斗的 dmgScale × 1 + 0.02×(N−1) × tune，封顶 SCALE_MAX。
    stageScale(n) {
      const c = this.CFG;
      return Math.min(c.SCALE_MAX, 1 + c.SCALE_PER_STAGE * ((n || 1) - 1));
    },

    // ================================================================ 标题子菜单
    async menu() {
      if (!this.unlocked()) { await G.ui.notice({ title: '星尘试炼', text: '打穿终章以后开放。' }); return null; }
      if (!rulesSeen) { rulesSeen = true; await this.rules(); }
      for (;;) {
        const i = await G.ui.openMenu('星尘试炼', ['开始试炼', '规则', '最高纪录', '返回'], { escIndex: 3,
          note: '固定关卡顺序　·　倒下的伙伴不会回来' });
        if (i === 3) return null;
        if (i === 1) { await this.rules(); continue; }
        if (i === 2) { await this.record(); continue; }
        const squad = await this.squadPage();
        if (squad) return squad;      // 取消编队 = 回子菜单，不直接退回标题
      }
    },
    async rules() {
      const pages = [
        'SPW 财团收录了五十天旅途里的每一场战斗。这里，旅途里的强敌会一个接一个重现。',
        '每一关打赢，活着的伙伴恢复全部体力。倒下的伙伴不会回来。',
        '任意选 1-3 人，同时只上场一人。按 Q 或触屏换人，候补保留体力和能量。全队倒下才结束。',
      ];
      for (let i = 0; i < pages.length; i++) await G.ui.notice({ title: '星尘试炼　规则 ' + (i + 1) + ' / ' + pages.length, text: pages[i] });
    },
    async record() {
      const s = this.save || P.save;
      const far = Math.min(s.best.stage || 0, this.stages.length);
      const rows = [far > 0 ? '最远　第 ' + far + ' 关　' + this.stages[far - 1].title.replace(/^VS /, '') : '最远　—',
        '通关　' + (s.clears || 0) + ' 次',
        s.best.time > 0 ? '最快　' + mmss(s.best.time) + '（队伍：' + (s.best.squad || []).map(nameOf).join(' · ') + '）' : '最快　—'];
      if (G.ach && G.ach.list) {
        const list = G.ach.list('trial') || [];
        if (list.length) rows.push('试炼成就　' + list.filter(d => G.ach.has && G.ach.has(d.id)).length + ' / ' + list.length);
      }
      await G.ui.notice({ title: '星尘试炼　最高纪录', text: rows.join('\n') });
    },

    // ================================================================ 编队小页
    // 用独立 scene 而不是 openMenu：要画 6 张卡、支持勾选和触屏点选；返回前把标题场景还原，
    // 标题菜单协程还在 await 这一页，不能让它以为已经离开标题。
    squadPage() {
      return new Promise(resolve => {
        const prevScene = G.scene;
        const sel = new Set(['jotaro', 'polnareff']);
        const total = ROSTER.length;
        let idx = 0, lastCol = 0, done = false;

        const finish = val => {
          if (done) return;
          done = true;
          // 取消键自己吃掉，别让刚还原的标题菜单又收到同一次 Esc / 返回。
          if (G.input) { G.input.consume('attack'); G.input.consumeOk(); G.input.consume('pause'); G.input.consume('back'); G.input.lockOk(.25); }
          G.setScene(prevScene);
          resolve(val);
        };
        const toggle = i => {
          const cid = ROSTER[i].cid;
          if (sel.delete(cid)) { snd('menu_cancel', { vol: .5 }); return; }
          if (sel.size >= T.CFG.SQUAD_MAX) { G.ui.hint('最多选三人。', 1.5); snd('menu_cancel', { vol: .5 }); return; }
          sel.add(cid); snd('menu_confirm', { vol: .5 });
        };
        const begin = () => {
          if (sel.size) finish([...sel]);
          else G.ui.hint('请至少选择一名角色。', 1.5);
        };
        const move = dir => {
          if (dir === 'left' || dir === 'right') {
            if (idx >= total) return;
            const row = Math.floor(idx / 3), col = idx % 3;
            idx = row * 3 + (col + (dir === 'left' ? 2 : 1)) % 3;
            lastCol = idx % 3;
          } else if (dir === 'up') {
            if (idx >= total) idx = 3 + lastCol;
            else if (idx >= 3) idx -= 3;
            if (idx < total) lastCol = idx % 3;
          } else {
            if (idx < 3) idx += 3;
            else if (idx < total) idx = total;
            if (idx < total) lastCol = idx % 3;
          }
          snd('menu_move', { vol: .5 });
        };
        const startRect = () => ({ x: 240, y: 292, w: 160, h: 28 });
        const cardRect = i => ({ x: 14 + (i % 3) * 204, y: 58 + Math.floor(i / 3) * 116, w: 194, h: 106 });

        const scene = {
          name: 'title',        // 触屏沿用标题菜单那一套（tap / 暂停键 = 返回）
          mode: 'squad',
          frozen: false,
          update(dt) {
            G.ui.update(dt);
            const I = G.input;
            if (!I) return;
            if (I.hit('pause') || I.hit('back')) { finish(null); return; }
            if (I.tap) {
              const t = I.tap;
              for (let i = 0; i < total; i++) {
                const r = cardRect(i);
                if (t.x >= r.x && t.x <= r.x + r.w && t.y >= r.y && t.y <= r.y + r.h) { idx = i; lastCol = i % 3; toggle(i); return; }
              }
              const b = startRect();
              if (t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h) { idx = total; begin(); }
              return;
            }
            if (I.hit('left')) move('left');
            else if (I.hit('right')) move('right');
            else if (I.hit('up')) move('up');
            else if (I.hit('down')) move('down');
            if (I.hit('attack') || (I.hit('ok') && !I.okLocked())) {
              I.consume('attack'); I.consumeOk();
              if (idx >= total) begin(); else toggle(idx);
            }
          },
          drawWorld(g) { g.fillStyle = '#08060f'; g.fillRect(0, 0, 320, 180); },
          drawUI(g) {
            const F16 = G.f16, F12 = G.f12;
            g.fillStyle = '#08060f'; g.fillRect(0, 0, 640, 360);
            g.fillStyle = 'rgba(90,70,160,0.07)';
            for (let x = -160; x < 720; x += 48) g.fillRect(x, 0, 10, 360);
            if (!F16) return;
            F16.draw(g, '星尘试炼　编队', 320, 8, '#ffe9a8', { align: 'center', outline: '#140c18' });
            if (F12) F12.draw(g, '已选 ' + sel.size + ' / 3 人　·　按选中顺序上场', 320, 30, '#cfc8dc', { align: 'center', outline: '#140c18' });

            ROSTER.forEach((r, i) => {
              const R = cardRect(i), order = [...sel].indexOf(r.cid), on = order >= 0, cur = idx === i;
              // 卡片底：选中偏暖色，和未选中的冷色一眼分开
              g.fillStyle = on ? 'rgba(48,36,22,0.95)' : 'rgba(18,14,34,0.92)';
              g.fillRect(R.x, R.y, R.w, R.h);
              const frame = (x, y, w, h, col) => {
                g.fillStyle = col;
                g.fillRect(x, y, w, 2); g.fillRect(x, y + h - 2, w, 2);
                g.fillRect(x, y, 2, h); g.fillRect(x + w - 2, y, 2, h);
              };
              frame(R.x, R.y, R.w, R.h, on ? '#ffd040' : '#4a4060');
              if (cur) frame(R.x - 3, R.y - 3, R.w + 6, R.h + 6, '#ffffff');
              if (G.atlas) {
                const A = G.atlas(r.cid);
                if (A && A.draw) A.draw(g, 'idle', 0, R.x + 52, R.y + R.h - 10, { scale: .85 });
              }
              F16.draw(g, r.name, R.x + 96, R.y + 18, on ? '#fff4d6' : '#bdb6c8', { outline: '#140c18' });
              if (F12) F12.draw(g, r.stand, R.x + 96, R.y + 44, on ? '#ffd9a0' : '#8f89a4', { outline: '#140c18' });
              if (F12) F12.draw(g, order === 0 ? '首发' : on ? '候补 ' + order : '待选', R.x + 96, R.y + 72,
                order === 0 ? '#ffe040' : on ? '#9fffb0' : '#77708c', { outline: '#140c18' });
            });

            const b = startRect(), curB = idx >= total;
            g.fillStyle = curB ? 'rgba(60,44,18,0.96)' : 'rgba(18,14,34,0.92)';
            g.fillRect(b.x, b.y, b.w, b.h);
            G.ui.box(g, b.x, b.y, b.x + b.w, b.y + b.h, { fill: curB ? 'rgba(60,44,18,0.96)' : 'rgba(18,14,34,0.92)', border: curB ? '#ffffff' : '#ffd040' });
            F16.draw(g, '开始', b.x + b.w / 2, b.y + 5, curB ? '#fff' : '#ffe9a8', { align: 'center', outline: '#140c18' });
            if (F12) F12.draw(g, '←→↑↓ 选择　J / Enter 勾选　Esc 返回　·　触屏点卡片 / 开始', 320, 332, '#8f89a4', { align: 'center', outline: '#140c18' });
            G.ui.draw(g);
          },
          drawTop(g) { G.ui.drawTop(g); },
        };
        if (G.input) G.input.lockOk(.2);
        G.setScene(scene);
      });
    },

    // ================================================================ 一轮
    begin(squad) {
      const clean = [...new Set(squad)].filter(cid => ROSTER.some(r => r.cid === cid)).slice(0, this.CFG.SQUAD_MAX);
      if (!clean.length) throw new Error('试炼编队至少需要一人');
      this.run = { squad: clean.slice(), alive: clean.slice(), lead: clean[0], stage: 0, stages: 0, t0: G.clk.ui,
        downs: 0, flawless: 0, sptw: 0, ranks: [], time: 0 };
      this.active = true;
      this.stamp = null;
      P.curDef = null; P.curN = 0; P.stopSeen = false; P.falling = [];
      this._dropHud();
      P.save.runs = (P.save.runs || 0) + 1;
      persist();
      if (G.SPTW) this.SPTW = G.SPTW;   // 实施文档 §五 的 G.TRIAL.SPTW 别名，最终关等共用一处
      // 只建一次：承太郎的 kit 副本把 U 换成白金之星·世界；退出试炼后 party.reset 会清空 pool，剧情仍用原 kit。
      if (G.KITS && G.KITS.jotaro && G.SPTW && G.SPTW.kitSpecial && !G.KITS.jotaro_sptw) {
        G.KITS.jotaro_sptw = Object.assign({}, G.KITS.jotaro, { special: G.SPTW.kitSpecial });
      }
      if (G.ach && G.ach.emit) G.ach.emit('trial_start', { squad: clean.slice() });
      return this.run;
    },

    async play(S) {
      const run = this.run;
      if (!run) throw new Error('星尘试炼还没有开始');
      if (!this.stages.length) throw new Error('星尘试炼没有关卡');
      this.active = true;
      const M = this.stages.length;

      for (let i = 0; i < M; i++) {
        const n = i + 1, def = this.stages[i];
        const src = G.TRIAL_SRC && G.TRIAL_SRC[def.id];
        if (!src) throw new Error('星尘试炼缺少战斗配置：' + def.id);
        P.curDef = def; P.curN = n;
        run.stage = n; run.stages = n;
        P.flawlessStage = n; P.flawlessAdded = false; P.stageDirty = false;
        P.stopSeen = false;
        if ((P.save.best.stage || 0) < n) { P.save.best.stage = n; persist(); }

        // 每关重置：试炼不继承上一关的剧情 flag / 机关状态；背景包按关卡表的 pack 补载。
        G.flags = {};
        G.midGame = null; G.lateGame = null;
        if (G.world) G.world.free = false;      // 名牌 / 休息期间不接受自由走动，流程全自动
        await G.res.loadPack('bg_common');
        if (G.MID && G.MID.ensureBg && src.pack) await G.MID.ensureBg(src.pack);
        // 休息的黑场会一直盖到下一关：先淡回来，名牌才看得见（不 await，和名牌一起出现）。
        if (G.fadeA > 0 && G.fade && G.cancelIgnore) G.fade(0, .25).catch(G.cancelIgnore);
        await this.banner(def, n);

        const lead = run.alive.includes(run.lead) ? run.lead : run.alive[0];
        if (!lead) throw new Error('星尘试炼的队伍已经空了');
        run.lead = lead;
        S.party(run.alive, { leader: lead });
        for (const cid of run.alive) {     // 重开一轮时复用的 Actor 不能带着上一轮的倒下标记 / 隐身 / 停步
          const a = G.party.get(cid);
          if (a) {
            delete a._trialDown;
            a.alpha = 1; a.remove = false; a.dead = false; a.hp = a.maxHp;
            a.state = 'idle'; a.hold = false; a.atk = null; a.iframe = 0;
            if (a.play) a.play(a.idleAnim || 'idle');
          }
        }
        const jot = G.party.get('jotaro');
        if (jot && G.KITS) jot.kit = (!def.noStop && G.KITS.jotaro_sptw) || G.KITS.jotaro;

        const wrap = this._wrap(run, def, n);
        let failed = false;
        try {
          if (typeof src.run === 'function') await src.run(S, { trial: true, wrap });
          else {
            if (typeof src.setup === 'function') await src.setup(S, { trial: true });
            const spec = typeof src.spec === 'function' ? await src.spec({ trial: true }) : {};
            await S.fight(wrap(spec));
          }
        } catch (e) {
          if (e && e.name === 'TrialFailed') failed = true;
          else throw e;
        }
        run.lead = this._liveLead(S, run);
        this._dropHud();
        if (failed) {
          const r = await this._fail(def, n);     // 倒下的人先留在画面上，失败演出播完再清
          if (r !== 'revive') return r;
          // 复活：整队（含已永久倒下的队友）回到名单，仍从这一关重打；倒下数是真实记录，不能洗白。
          run.alive = run.squad.slice();
          run.lead = run.squad[0];
          run.revives = (run.revives || 0) + 1;
          this.active = true;                     // fight.js 的 failed() 会看它，下一场仍按试炼失败处理
          this._flushFalling();                   // 先收掉淡出标记，下面的每关重置才能把队友重新显示出来
          if (G.ach && G.ach.emit) G.ach.emit('trial_revive', { n, squad: run.squad.slice(), revives: run.revives });
          i--;                                    // 回退一格让 for 的 i++ 回到同一关，关卡号 / 评价等每关状态照常重新初始化
          continue;
        }
        this._flushFalling();

        const rec = this._lastRank(def.id);
        if (G.ach && G.ach.emit) {
          G.ach.emit('trial_stage', { n: run.stage, id: def.id, rank: rec ? rec.rank : null, hurt: rec ? rec.hurt : 0,
            alive: run.alive.length, squad: run.squad.slice(), stages: run.stages, flawless: run.flawless,
            sptw: run.sptw, ranks: run.ranks.slice() });
        }
        if (n === M) {
          await G.wait(.8, 'ui');
          this._clearStamp();
          return this._clear(def);
        }
        await G.wait(.8, 'ui');     // 先让右侧评价牌亮 0.8 s，再进休息
        this._clearStamp();
        await this._rest(S, def, n, rec);
      }
      return 'cleared';
    },

    // S.fight 的胜利回调：只写试炼自己的存档 / 本轮统计，不碰 G.EXTRA 的 won / ranks。
    onWon(c, attempt) {
      const def = P.curDef || this.stages.find(d => d.id === c.id) || null;
      const n = P.curN || (def ? this.stages.indexOf(def) + 1 : 0);
      const par = (def && def.par) || (c.spec && c.spec.par) || 90;
      let rec = null;
      if (c.stats && G.EXTRA && G.EXTRA.grade) {
        rec = G.EXTRA.grade(c.stats, Object.assign({}, c.spec || {}, { par }), c.t, false);
        rec.attempts = (attempt || 0) + 1;
      }
      const id = def ? def.id : c.id;
      if (rec) {
        const entry = { id, n, rank: rec.rank, score: rec.score, time: Math.round(rec.time), hurt: rec.hurt };
        if (this.run) {
          const at = this.run.ranks.findIndex(r => r.id === id);
          if (at < 0) this.run.ranks.push(entry);
          else if (better(rec, this.run.ranks[at])) this.run.ranks[at] = entry;
        }
        const bestSave = better(rec, P.save.ranks[id]);
        if (bestSave) {
          P.save.ranks[id] = { rank: rec.rank, score: rec.score, time: Math.round(rec.time) };
        }
        rec.best = bestSave;      // G.EXTRA.drawUI 的“新纪录！”小字
        persist();
        // 一轮里“无伤”按关算：最终关有三段，任一段挨打就不算这一关无伤；
        // 前一段已经记过无伤、后一段挨打时要把这一关的计数退回来。
        if (P.flawlessStage !== n) { P.flawlessStage = n; P.flawlessAdded = false; P.stageDirty = false; }
        if (rec.hurt > 0 && !P.stageDirty) {
          P.stageDirty = true;
          if (P.flawlessAdded) { P.flawlessAdded = false; if (this.run) this.run.flawless = Math.max(0, this.run.flawless - 1); }
        }
        if (!P.stageDirty && !P.flawlessAdded) { P.flawlessAdded = true; if (this.run) this.run.flawless++; }
        this.stamp = { rec, t0: G.clk.ui, dur: 4 };
        // 评价牌挂在 G.EXTRA 的右上角小牌上（G.ui.draw 只调 E.drawUI）：试炼不另造一套画法。
        if (G.EXTRA) G.EXTRA.stamp = this.stamp;
        snd(rec.rank === 'S' || rec.rank === 'A' ? 'ding' : 'pop', { vol: .6 });
      }
      if (!c.autowin && G.ach && G.ach.emit && this.run) {
        const p = c.player || {};
        G.ach.emit('fight_won', {
          id: c.id, chapter: def ? def.chapter : '', mode: 'trial',
          rank: rec ? rec.rank : null, score: rec ? rec.score : 0, time: rec ? rec.time : c.t,
          hurt: rec ? rec.hurt : 0, hpLeft: p.maxHp ? Math.max(0, Math.min(1, (p.hp || 0) / p.maxHp)) : 0,
          parry: rec ? rec.parry : 0, graze: rec ? rec.graze : 0, rushHits: rec ? rec.rushHits : 0,
          special: rec ? rec.special : 0, attempts: rec ? rec.attempts : 1, assist: false, losable: true,
          lead: p.cid || this.run.lead, trial: true,
        });
      }
      return rec;
    },
  });

  Object.assign(P, {
    G, T, KEY, nameOf, mmss, snd, readSave,
  });
})();
