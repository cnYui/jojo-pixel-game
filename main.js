// 启动、标题、章节、设置与存档集中在入口，章节只负责自己的剧情与玩法。
'use strict';
(async function () {
  const G = window.G;
  const names = [
    ['prologue', '序章　东京', '替身之名'], ['ch1', '第1章　香港', '灰塔与银色战车'],
    ['ch2', '第2章　南海', '南海漂流'], ['ch3', '第3章　新加坡', '新加坡的恶意'],
    ['ch4', '第4章　印度', '两只右手的男人'], ['ch5', '第5章　巴基斯坦', '公路、浓雾与卡拉奇'],
    ['ch6', '第6章　阿拉伯', '沙漠的太阳与梦'], ['ch7', '第7章　红海', '许愿与大嘴'],
    ['ch8', '第8章　埃及沙漠', '九荣神：沙与预言'], ['ch9', '第9章　尼罗河', '刀、磁铁与影子'],
    ['ch10', '第10章　开罗', '赌局与看门鸟'], ['ch11', '第11章　DIO的馆', '日落之前'],
    ['final', '终章　DIO的世界', '直到黎明'],
  ];
  G.CHAPTERS = names.map(([key, title, sub], i) => ({ key, title, sub, run: G.STORY[key] || null,
    music: ['daily', 'travel', 'battle', 'tension', 'sad', 'ominous', 'boss', 'ending', 'victory'], next: i + 1 }));
  // 体验版：发布包的 index.html 在 main.js 前写 window.JOJO_DEMO = { last: 1 }（tools\dev\make_demo.py）；开发时网址加 ?demo=1 也能看。
  //   只开放到第 last 章（0 = 序章），打完那一章出「体验版到此结束」；标题曲换成原工程的 title（STAND PROUD 是商业歌曲，不随发布包分发）
  const DEMO = window.XHS_VARIANT === 'full' ? null : window.JOJO_DEMO || (/[?&]demo=1(&|$)/.test(location.search) ? { last: 1 } : null);
  const LAST = DEMO ? G.clamp(DEMO.last | 0, 0, names.length - 1) : names.length - 1;
  G.DEMO = DEMO ? { last: LAST } : null;
  G.curChapter = null;
  // 设置及附属状态先由 core 恢复，再读取进度与成就。
  if (window.XHSStore && window.XHSStore.ready && typeof window.XHSStore.ready.then === 'function') await G.store.hydrate();
  // 存档（键 progress）。版本号仍是 v:1，只加了可选字段：旧版本读到新存档照样认得（多出来的字段它忽略），回退到旧包也不会丢「继续」。
  //   max = 玩到的最远一章；last = 最近开始的一章；clear = 打穿终章；
  //   done = 打完过的章序号；play = 累计游玩秒数（只算世界在走的时候，暂停不算）；at = 最后一次写档的时间（ms）。
  //   旧存档没有 done / play / at：读出来补空，不去猜哪些章打完过（选章直接跳进去也会抬高 max）。
  const blankProgress = () => ({ v: 1, max: 0, last: 0, clear: false, done: [], play: 0, at: 0 });
  function readProgress() {
    const s = G.store.get('progress', null);
    if (!s || typeof s !== 'object' || s.v !== 1 || !Number.isInteger(s.max) || s.max < 0 || s.max >= names.length) return blankProgress();
    const p = blankProgress();
    p.max = s.max; p.last = Number.isInteger(s.last) ? G.clamp(s.last, 0, 12) : 0; p.clear = !!s.clear;
    if (Array.isArray(s.done)) s.done.forEach(i => { if (Number.isInteger(i) && i >= 0 && i < names.length && p.done.indexOf(i) < 0) p.done.push(i); });
    p.done.sort((a, b) => a - b);
    p.play = +s.play > 0 ? +s.play : 0; p.at = +s.at > 0 ? +s.at : 0;
    return p;
  }
  let progress = readProgress(), playDirty = 0;
  // play 在内存里是小数秒，写档时取整；每 60 秒游玩顺手写一次，防止手机直接杀进程（pagehide 不一定触发）丢掉一大段时长
  // achievements.js 自己的存档是懒合并写的，切后台 / 关页面时顺手让它落盘（没有 G.ach 时什么也不做）
  const persist = () => { progress.at = Date.now(); playDirty = 0; G.store.set('progress', Object.assign({}, progress, { play: Math.round(progress.play) }));
    if (G.ach && G.ach.emit) G.ach.emit('play', { sec: progress.play }); if (G.ach && G.ach.flush) G.ach.flush(); };
  G.progress = {
    get max() { return Math.min(progress.max, LAST); }, get clear() { return progress.clear; },
    reach(i) { progress.max = Math.max(progress.max, G.clamp(i, 0, 12)); persist(); },
    start(i) { progress.last = i; this.reach(i); },
    finish() { progress.clear = true; persist(); },
    // 打完第 i 章：记下通关、把“继续”推到下一章（终章 = 通关）
    complete(i) {
      if (progress.done.indexOf(i) < 0) { progress.done.push(i); progress.done.sort((a, b) => a - b); }
      if (i === 12) this.finish(); else this.reach(i + 1);
      if (G.ach && G.ach.emit) G.ach.emit('chapter_done', { idx: i, key: names[i][0] });
    },
    isDone(i) { return progress.done.indexOf(i) >= 0; },
    tick(dt) { progress.play += dt; playDirty += dt; if (playDirty >= 60) persist(); },
    // 切后台 / 关页面：只有这一段真玩过（playDirty > 0）才补写，光开着标题页不会刷新“上次存档”的时间，也不会凭空造出一份存档
    flush() { if (playDirty > 0) persist(); G.store.flush(); },
    info() {
      const done = progress.done.filter(i => i <= LAST);
      return { max: Math.min(progress.max, LAST), last: Math.min(progress.last, LAST), clear: progress.clear, done, total: LAST + 1,
        play: Math.round(progress.play), at: progress.at };
    },
    // 清除存档：进度、收藏（战斗评价、纪念品）和成就 / 试炼纪录；设置和操作提示保留
    erase() { G.store.remove('progress'); G.store.remove('extras'); G.store.remove('ach'); G.store.remove('trial'); G.store.reload(); },
  };
  G.store.onLoad(() => { progress = readProgress(); });
  addEventListener('pagehide', () => G.progress.flush());
  document.addEventListener('visibilitychange', () => { if (document.hidden) G.progress.flush(); });
  let menuTask = 0, transitioning = false;
  const text = (g, s, x, y, col = '#fff4d6', size = 16, align = 'left') => G['f' + size].draw(g, s, x, y, col, { align, outline: '#130b20' });
  async function controls() {
    await G.ui.notice({ title: '操作说明', text: '方向键 / WASD 移动；Q 换队长。\n自由：E 调查，U 替身调查，J 亮替身。\n战斗：J 三连与连打；K 闪避；L 格挡，\n看准命中前按 L 弹反；I 技能；U 必杀。\nEnter / 空格 / 点击确认；Esc 暂停。' });
  }
  async function settings() {
    let idx = 0;
    for (;;) {
      const s = G.settings, opts = ['操作说明', '减少闪烁：' + (s.reduceFlash ? '开' : '关'), '喊声：' + (s.grunts ? '开' : '关'),
        '连打改成按住 J：' + (s.mashHold ? '开' : '关'), '音乐音量：' + Math.round(s.musicVol * 100) + '%', '音效音量：' + Math.round(s.sfxVol * 100) + '%'];
      const touchIdx = (G.touch && G.touch.on) ? opts.length : -1;
      if (touchIdx >= 0) opts.push('按键大小：' + Math.round(s.touchSize * 100) + '%');
      opts.push('返回');
      const change = (i, dir) => {
        if (i === 0) return false;    // 操作说明是提示框，不进左右调节
        if (i < 4) { const k = ['reduceFlash', 'grunts', 'mashHold'][i - 1]; s[k] = !s[k]; }
        else if (i < 6) { const k = i === 4 ? 'musicVol' : 'sfxVol'; s[k] = G.clamp(Math.round((s[k] + dir * .1) * 10) / 10, 0, 1); }
        else if (i === touchIdx) s.touchSize = G.clamp(Math.round((s.touchSize + dir * .1) * 10) / 10, .7, 1.5);
        else return false;
        s.save(); return true;
      };
      idx = await G.ui.openMenu('设置', opts, { idx, escIndex: opts.length - 1, note: '左右调节，确认切换', onKey(i, dir, m) {
        if (!change(i, dir)) return false;
        if (i === 4 || i === 5) m.options[i] = (i === 4 ? '音乐音量：' : '音效音量：') + Math.round(s[i === 4 ? 'musicVol' : 'sfxVol'] * 100) + '%';
        else if (i < 4) m.options[i] = ['减少闪烁：', '喊声：', '连打改成按住 J：'][i - 1] + (s[['reduceFlash', 'grunts', 'mashHold'][i - 1]] ? '开' : '关');
        else m.options[i] = '按键大小：' + Math.round(s.touchSize * 100) + '%';
        return true;
      } });
      if (idx === opts.length - 1) break;
      if (idx === 0) { await controls(); continue; }    // 「操作说明」并进设置，标题菜单才少一项、不盖住 logo
      change(idx, 1);
    }
  }
  // ---------------------------------------------------------------- 存档界面
  const mark = i => (G.progress.isDone(i) ? '　★' : '');    // 选章菜单里打完过的章后面标 ★
  const fmtPlay = s => { const m = Math.floor(s / 60); return m < 1 ? '不到1分钟' : m < 60 ? m + '分钟' : Math.floor(m / 60) + '小时' + (m % 60) + '分'; };
  const fmtAt = ms => { if (!ms) return '还没有'; const d = new Date(ms), p = n => (n < 10 ? '0' : '') + n; return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  // 战斗评价 / 纪念品的数量：只数当前包开放的章（体验版只到第 LAST 章）
  function extrasCount() {
    const E = G.EXTRA;
    if (!E) return { fights: 0, souv: 0, souvTotal: 0 };
    const st = E.state(), open = d => { const ci = G.CHAPTERS.findIndex(c => c.key === d.chapter); return ci >= 0 && ci <= LAST; };
    return { fights: Object.keys(st.ranks).length, souv: E.SOUVENIRS.filter(d => open(d) && E.has(d.id)).length, souvTotal: E.SOUVENIRS.filter(open).length };
  }
  // 标题菜单「成就 x / X」上的两个数；成就模块没来就显示 0 / 0
  const achGot = () => { const a = G.ach && G.ach.summary ? G.ach.summary() : null; return a ? a.got : 0; };
  const achTotal = () => { const a = G.ach && G.ach.summary ? G.ach.summary() : null; return a ? a.total : 0; };
  const hasSave = () => { const P = G.progress.info(); return P.max > 0 || P.at > 0 || P.done.length > 0 || extrasCount().fights + extrasCount().souv > 0; };
  function saveRows() {
    const P = G.progress.info(), X = extrasCount(), S = G.store.status(), where = [];
    // 只显示当前使用的存储通道，避免取消双写后仍让玩家误以为保留了两份。
    if (S.hasXhs && S.xhs !== false) where.push('小红书小工具存储');
    if (!S.hasXhs && S.local !== false) where.push('本机浏览器');
    const rows = ['最远：' + G.CHAPTERS[P.max].title, '通关：' + P.done.length + ' / ' + P.total + ' 章' + (P.clear ? '　★全部通关' : ''),
      '游玩：' + fmtPlay(P.play), '存档：' + fmtAt(P.at)];
    if (X.fights || X.souvTotal) rows.push('战斗评价 ' + X.fights + ' 场　纪念品 ' + X.souv + ' / ' + X.souvTotal);
    if (G.ach && G.ach.summary) {
      const a = G.ach.summary();
      rows.push('成就：' + a.got + ' / ' + a.total + '　成就点 ' + a.pts);
    }
    rows.push(where.length ? '存放：' + where.join(' + ') : '存放：失败！关掉后这次的进度不会留下');
    if (where.length) rows.push('清理应用数据或卸载后，存档会丢失');
    return rows;
  }
  // 清除只在标题里给（游戏中途清掉当前这章的进度没有意义）；默认选“取消”，Esc 也是取消
  async function saveMenu() {
    let idx = 0;
    for (;;) {
      idx = await G.ui.openMenu('存档', ['查看存档', '清除存档', '返回'], { idx, escIndex: 2, note: '每章开头和结尾自动保存，不用手动存' });
      if (idx === 2) return;
      if (idx === 0) { await G.ui.notice({ title: '存档', text: saveRows().join('\n') }); continue; }
      const j = await G.ui.openMenu('清除存档？', ['取消', '清除进度、收藏和成就'], { idx: 0, escIndex: 0, note: '设置会保留，清除后无法恢复' });
      if (j !== 1) continue;
      G.progress.erase();
      await G.ui.notice({ title: '存档', text: '存档已清除。' });
      return;
    }
  }
  async function chapterMenu() {
    if (DEMO) {   // 体验版：只列开放的几章，一页
      const cs = G.CHAPTERS.slice(0, LAST + 1), opts = cs.map((c, i) => c.title + mark(i)), back = opts.length; opts.push('返回');
      for (;;) {
        const i = await G.ui.openMenu('选择章节', opts, { escIndex: back, note: '体验版只开放到' + cs[LAST].title.split('　')[0] });
        if (i === back) return null;
        if (cs[i].run) return i;
      }
    }
    let page = 0;
    for (;;) {
      const start = page * 5, cs = G.CHAPTERS.slice(start, start + 5);
      const opts = cs.map((c, k) => c.title + (c.run ? '' : '（制作中）') + mark(start + k));
      const prev = opts.length; opts.push('上一页'); const next = opts.length; opts.push('下一页'); const back = opts.length; opts.push('返回');
      const i = await G.ui.openMenu('选择章节　' + (page + 1) + ' / 3', opts, { escIndex: back });
      if (i === back) return null;
      if (i === prev) { page = (page + 2) % 3; continue; }
      if (i === next) { page = (page + 1) % 3; continue; }
      if (!cs[i].run) { await G.ui.notice({ title: cs[i].title, text: '这一章还在制作中。' }); continue; }
      return start + i;
    }
  }
  async function titleMenu(token, route) {
    if (route === 'chapters') { const idx = await chapterMenu(); if (idx != null) { await G.playFrom(idx); return; } }
    if (route === 'challenge' && G.EXTRA) { const def = await G.EXTRA.challengeMenu(); if (def) { await G.playChallenge(def); return; } }
    // 试炼失败后选「重新编队」回来：直接摊开编队页（流程同标题菜单里的「星尘试炼」）
    if (route === 'trial' && G.TRIAL) {
      if (G.TRIAL.unlocked()) { const sq = await G.TRIAL.menu(); if (sq) { await G.playTrial(sq); return; } }
      else await G.ui.notice({ title: '星尘试炼', text: '打穿终章以后开放。' });
    }
    while (token === menuTask && G.scene === titleScene) {
      const opts = [], actions = [];
      const add = (s, f) => { opts.push(s); actions.push(f); };
      // 继续 = 玩到的最远一章；最远那章已经打完（体验版打完最后一章、或打穿终章）就改叫“重温”，免得以为后面还有
      if (G.progress.max > 0) { const m = G.progress.max; add((G.progress.isDone(m) ? '重温：' : '继续：') + G.CHAPTERS[m].title, () => G.playFrom(m)); }
      add('从序章开始', () => G.playFrom(0)); add('选择章节', async () => { const idx = await chapterMenu(); if (idx != null) await G.playFrom(idx); });
      add('训练场', () => G.openPractice());
      // 2026-10-18 玩法加量（story\extras.js）：打赢过替身战才出现「挑战」，有纪念品登记了才出现「收藏」
      if (G.EXTRA && G.EXTRA.challengesOpen().length) add('挑战', async () => { const def = await G.EXTRA.challengeMenu(); if (def) await G.playChallenge(def); });
      // 星尘试炼（story\trial.js）：体验版 Boss 不全，整项不显示；没打穿终章也显示，点开给一句提示让人知道有这回事
      if (G.TRIAL && !DEMO) add('星尘试炼', async () => {
        if (!G.TRIAL.unlocked()) { await G.ui.notice({ title: '星尘试炼', text: '打穿终章以后开放。' }); return; }
        const sq = await G.TRIAL.menu(); if (sq) await G.playTrial(sq);
      });
      if (G.EXTRA && G.EXTRA.SOUVENIRS.length) add('收藏', () => G.EXTRA.collectionMenu());
      if (G.ach && G.ach.openPage) add('成就　' + achGot() + ' / ' + achTotal(), () => G.ach.openPage());
      if (hasSave()) add('存档', saveMenu);
      add('设置', settings);    // 「操作说明」并进设置第一项，标题菜单才放得下
      const i = await G.ui.openMenu('', opts, { horizontal: true, hit: titleMenuHit });
      if (token !== menuTask) return;
      await actions[i]();
    }
  }
  function titleMenuLayout(m) {
    const labels = m.options.map(s => s.replace(/^(继续|重温)：.*$/, '$1').replace(/^成就　(\d+) \/ (\d+)$/, '成就 $1/$2'));
    // 全解锁时优先收窄间距，字宽仍超出才使用现有小字库，保留菜单全名及徽记空间。
    let size = 16, widths = labels.map(s => G.f16.width(s));
    if (widths.reduce((a, b) => a + b, 0) + 12 * (labels.length - 1) > 600) {
      size = 12; widths = labels.map(s => G.f12.width(s));
    }
    const sum = widths.reduce((a, b) => a + b, 0);
    const gap = G.clamp(Math.floor((600 - sum) / Math.max(1, labels.length - 1)), 12, 26);
    let x = 320 - (sum + gap * (labels.length - 1)) / 2;
    return widths.map((w, i) => { const item = { x: Math.round(x), w, label: labels[i], size }; x += w + gap; return item; });
  }
  function titleMenuHit(t, m) {
    if (t.y < 315 || t.y >= 339) return -1;
    const items = titleMenuLayout(m);
    // 用相邻项的中线分割触区，缩小间距后也不会让同一点命中两个选项。
    return items.findIndex(({ x, w }, i) => t.x >= (i ? (items[i - 1].x + items[i - 1].w + x) / 2 : x - 17) &&
      t.x < (i + 1 < items.length ? (x + w + items[i + 1].x) / 2 : x + w + 9));
  }
  function titleImage(g, name, x, y, scale = 1, alpha = 1, centered = false) {
    // 整数倍保留原图笔画粗细，描边避免亮背景吞掉浅色标题，无需暗底衬。
    const im = G.image('ui/title_a/' + name);
    if (!G.ready(im)) return false;
    g.save(); g.imageSmoothingEnabled = false; g.globalAlpha *= alpha;
    g.drawImage(im, Math.round(x - (centered ? im.width * scale / 2 : 0)), Math.round(y), im.width * scale, im.height * scale);
    g.restore(); return true;
  }
  const titleBayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const titlePalette = ['080a1e', '0e1230', '161c46', '20285e', '2c3878', '3e4c96'].map(hex => {
    const n = parseInt(hex, 16); return (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >>> 16) >>> 0;
  });
  let titleRays;
  function drawTitleRays(g, t) {
    if (!titleRays) {
      const c = G.mkCanvas(320, 180, true), pixels = c.g.createImageData(320, 180), n = 320 * 180;
      titleRays = { c, pixels, colors: new Uint32Array(pixels.data.buffer), angle: new Float32Array(n), lit: new Uint32Array(n), dim: new Uint32Array(n), step: -1, env: false };
      // 距离、光晕和抖动不随时间变：每个像素亮、暗两种颜色先算好，之后只判断落在哪条光带上。
      const shade = v => titlePalette[Math.max(0, Math.min(5, Math.floor(v)))];
      for (let y = 0; y < 180; y++) for (let x = 0; x < 320; x++) {
        const r = Math.hypot(x - 160, y - 70), i = y * 320 + x;
        const base = .9 + y / 180 * .9 + 2.4 * Math.exp(-r / 38) + titleBayer[(y & 3) * 4 + (x & 3)] / 16 - .5;
        // 加偶数 1000 让取整的参数恒为正，奇偶性不变
        titleRays.angle[i] = Math.atan2(y - 70, x - 160) / (Math.PI / 10) + 1000;
        titleRays.lit[i] = shade(base + 1.6 * Math.max(0, 1 - r / 210));
        titleRays.dim[i] = shade(base);
      }
    }
    const b = titleRays;
    // 光带转得慢，每秒重画 10 次就够；其余帧直接贴缓存（含半透明远景），低端机才跟得上。
    const step = Math.floor(t * 10), env = G.ready(G.image('ui/title_a/env'));
    if (step !== b.step || env !== b.env) {
      b.step = step; b.env = env;
      const off = step / 10 * .12 / (Math.PI / 10), { angle, lit, dim, colors } = b;
      for (let i = 0; i < colors.length; i++) colors[i] = ((angle[i] + off) | 0) & 1 ? dim[i] : lit[i];
      b.c.g.putImageData(b.pixels, 0, 0);
      titleImage(b.c.g, 'env', 0, 0, 1, .45);
    }
    g.drawImage(b.c, 0, 0);
  }
  function drawTitleMenu(g, m) {
    const items = titleMenuLayout(m);
    g.fillStyle = '#06081a'; g.fillRect(0, 312, 640, 30);
    g.fillStyle = '#c88a2a'; g.fillRect(0, 312, 640, 2); g.fillRect(0, 340, 640, 2);
    g.fillStyle = '#3a2a10'; g.fillRect(0, 314, 640, 1); g.fillRect(0, 339, 640, 1);
    if (/^(继续|重温)：/.test(m.options[m.idx])) text(g, m.options[m.idx], 320, 296, '#b8c4f0', 12, 'center');
    items.forEach(({ x, w }, i) => {
      const on = i === m.idx;
      if (on) {
        titleImage(g, 'emblem', x - 16, 320);
        g.fillStyle = '#f2c94c'; g.fillRect(x, 335, w, 2);
      }
      text(g, items[i].label, x, 318, on ? '#ffe070' : '#b8c4f0', items[i].size);
    });
  }
  let titleGlow;
  const titleScene = {
    name: 'title', frozen: false,
    update(dt) { G.ui.update(dt); },
    drawWorld(g) {
      const t = G.clk.ui;
      drawTitleRays(g, t);
      for (let i = 0; i < 46; i++) {
        const x = (i * 53 + Math.floor(Math.sin(i * 7.3 + t) * 3)) % 320;
        const y = 180 - ((t * (8 + i % 5 * 3) + i * 37) % 190);
        g.fillStyle = i % 3 ? '#f2c94c' : '#fff6d0'; g.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
      // 对齐第四部标题的脚底线与人物高度；本体每半秒切换一次站立姿势。
      // 旧图基准高 35；本体接口按每秒 3 帧取姿势，换算离散时刻才能保持同步。
      const frame = Math.floor(t * 2) % 2;
      // 替身是静态悬浮的待机姿态（idle 首帧，不出拳），只做 1 像素上下浮动，周期约 2 秒。
      // 标题与战斗共用用户选定的成人设计，首帧由 tools/art/build_title_starplat.py 从新图集裁出。
      const sp = G.image('ui/title_a/starplat_idle');
      if (G.ready(sp)) {
        const bob = Math.round(Math.sin(t * Math.PI)), aura = .3 + .15 * Math.sin(t * 4);
        const dx = 134 - Math.round(sp.width / 2), dy = 148 + bob - sp.height;
        // 光晕：同一帧的蓝色剪影向四周错开 1 像素（缓存在 titleGlow 里），和其他替身的光晕观感一致。
        if (!titleGlow) {
          titleGlow = G.mkCanvas(sp.width, sp.height, true);
          titleGlow.g.drawImage(sp, 0, 0);
          titleGlow.g.globalCompositeOperation = 'source-in';
          titleGlow.g.fillStyle = '#8ab0ff'; titleGlow.g.fillRect(0, 0, sp.width, sp.height);
        }
        g.save(); g.globalAlpha = aura;
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(titleGlow, dx + ox, dy + oy);
        g.restore();
        g.drawImage(sp, dx, dy);
      }
      G.drawRemasteredBody(g, 'jotaro', G.atlas('jotaro'), 'pose', 170, 155, { scale: 64 / 35, bodyTime: frame / 3 });
    },
    drawUI(g) {
      const t = G.clk.ui;
      for (const [x, y, k] of [[70, 150, 0], [96, 196, 1], [60, 236, 2], [548, 150, 1], [574, 196, 2], [540, 236, 0]]) {
        titleImage(g, 'go', x, y + Math.round(Math.sin(t * 3 + k) * 3), 1, .55 + .45 * Math.abs(Math.sin(t * 2 + k)));
      }
      if (['logo_sub', 'logo_main', 'logo_en'].every(name => G.ready(G.image('ui/title_a/' + name)))) {
        titleImage(g, 'logo_sub', 320, 14, 1, 1, true);
        titleImage(g, 'logo_main', 320, 40, 1, 1, true);
        const half = G.image('ui/title_a/logo_main').width / 2;
        titleImage(g, 'emblem', 320 - half - 34 - 22, 52, 3);
        titleImage(g, 'emblem', 320 + half + 34 - 22, 52, 3);
        titleImage(g, 'logo_en', 320, 114, 1, 1, true);
      } else text(g, 'JoJo的奇妙冒险　星尘斗士', 320, 55, '#ffe070', 16, 'center');
      if (DEMO) text(g, '体验版', 320, 134, '#b8c4f0', 12, 'center');
      if (G.ui.menu && G.ui.menu.horizontal) drawTitleMenu(g, G.ui.menu);
      G.f12.draw(g, '同人游戏，免费体验。角色版权归原作者。', 320, 345, '#7a86b8', { align: 'center' });
      if (progress.clear) text(g, '★', 610, 14, '#ffe040');
      G.ui.draw(g);
    },
    drawTop(g) { G.ui.drawTop(g); },
  };
  const gameScene = {
    name: 'world', frozen: false,
    update(dt, advancing, wdt) {
      G.ui.update(dt);
      G.combatStatus?.advance(advancing ? wdt : 0, dt * 1000);
      if (G.input.hit('pause') && !G.ui.menu && !G.ui.qte) { G.input.consume('pause'); pause().catch(showError); }
      if (advancing) {
        if (!G.PRACTICE.active) G.progress.tick(dt);
        G.world.update(wdt);
        G.combatStatus?.sync();
      }
    },
    drawWorld: g => G.world.draw(g),
    drawUI(g) { const fight = G.world.fight; if (fight?.spec.practice) { G.PRACTICE.hud(g, fight); G.hud.drawStatus(g); } else G.ui.draw(g); },
    drawTop: g => G.ui.drawTop(g),
    hasPixel: () => G.world.hasPixel(), drawPixel: (P, layer) => G.world.drawPixel(P, layer),
    hasOver: () => G.world.hasOver(), drawOver: g => G.world.drawOver(g),
  };
  async function pause() {
    if (G.PRACTICE.active) { await G.openPractice(G.PRACTICE.active); return; }
    gameScene.frozen = true;
    for (;;) {
      const trial = !!(G.TRIAL && G.TRIAL.active);
      // 试炼没有存档点，手滑点了就等于本轮作废：先确认一次（默认「取消」）
      const i = await G.ui.openMenu('暂停', ['继续', '操作说明', '设置', trial ? '放弃试炼（本轮作废）' : '返回标题'], { escIndex: 0 });
      if (i === 0) break;
      if (i === 1) await controls();
      if (i === 2) await settings();
      if (i === 3) {
        if (trial) {
          const j = await G.ui.openMenu('放弃试炼？', ['取消', '放弃'], { idx: 0, escIndex: 0, note: '本轮作废，要从第 1 关重新开始' });
          if (j !== 1) continue;
        }
        await G.goTitle(); break;
      }
    }
    gameScene.frozen = false;
  }
  function reset() {
    G.PRACTICE.active = null;
    G.cancelRun(); G.S.busy = false; G.S.cardOn = false; G.S.ambient(null); G.audio.stopLoops(.1); G.S._filters.clear(); G.ui.reset(); G.party.reset(); G.post.clear(); G.fx.clear();
    if (G.time && G.time.clear) G.time.clear();
    G.world.insert = null; G.world.cine = null; G.world.stage = null; G.world.player = null; G.world.fight = null;
    G.world.combat = false; G.world.free = false; G.world.ticks = []; G.world.anims = []; G.world.shots = []; G.world.hazards = [];
    G.world.focus = null; G.world.slow = 1; G.lateGame = null; G.midGame = null;
    G.world.zoom = null; G.cam.zoom = null; G.cam.x = 0; G.cam.y = 0; G.cam.shakeDur = 0;
    G.slowAllK = 1; G.slowAllT = 0; G.hitStopAll_t = 0; G.fadeA = 0; G.flags = {}; G.input.clear();
    if (G.EXTRA) { G.EXTRA.clearStamp(); G.EXTRA.mode = null; }
    if (G.TRIAL && G.TRIAL.reset) G.TRIAL.reset();    // 回标题 / 换场景时把试炼的 active 和本轮记录清掉
    gameScene.frozen = false;
  }
  G.openPractice = async key => {
    menuTask++; reset(); G.curChapter = null; G.PRACTICE.select(key);
  };
  G.startPractice = async key => {
    menuTask++; reset(); G.curChapter = null; G.setScene(gameScene);
    try { await G.PRACTICE.play(key); } catch (e) { showError(e); }
  };
  G.goTitle = async route => {
    reset(); G.curChapter = null; G.setScene(titleScene);
    // 公开包没有用户标题曲，沿用仓库内的芯片音乐；若包内登记了 title_song（含小红书试玩版/233/爱奇艺），统一优先播放。
    G.audio.music(G.D.audio.music.title_song ? 'title_song' : 'title', { fade: 1.5 });
    const token = ++menuTask; titleMenu(token, route).catch(showError);
  };
  G.playFrom = async idx => {
    const c = G.CHAPTERS[idx];
    if (transitioning || !c || !c.run || idx > LAST) return;
    transitioning = true; menuTask++; reset(); G.curChapter = idx; G.progress.start(idx);
    G.setScene(gameScene); G.fadeA = 1;
    const id = G.runId;
    try {
      G.audio.stopMusic(.8); await G.res.loadPack('bg_common'); await G.res.loadPack('bg_' + c.key);
      G.audio.releaseExcept(c.music); G.audio.prefetch(c.music.slice(0, 2)); transitioning = false;
      await c.run(G.S);
      // 一部分终章只有尾声，补齐章末定格。已有箭头的章节不重播。
      if (id === G.runId && G.uifx.endingRun !== id) {
        G.fadeA = 0;
        await G.S.tbc();
      }
      if (id !== G.runId) return;
      G.progress.complete(idx);
      G.ui.hints = []; G.post.clear(); G.cam.zoom = null; G.world.zoom = null;
      if (DEMO && idx >= LAST) {
        const span = LAST === 0 ? '序章' : LAST === 1 ? '序章 + 第1章' : '序章到' + c.title.split('　')[0];
        G.fadeA = 0;   // 黑幕画在 UI 层上面，会把提示框整个盖住

        await G.ui.notice({ title: '体验版到此结束', text: '感谢游玩！\n体验版（' + span + '）到这里就结束了。\n后面的旅程还在制作中，敬请期待。' });
        await G.goTitle(); return;
      }
      const next = G.CHAPTERS[idx + 1];
      const i = await G.ui.openMenu(c.title + '　完', [next && next.run ? '继续下一章' : '返回标题', '选择章节'], { escIndex: 0 });
      if (i === 1) await G.goTitle('chapters');
      else if (next && next.run) await G.playFrom(idx + 1); else await G.goTitle();
    } catch (e) { if (id === G.runId) showError(e); } finally { transitioning = false; }
  };
  // 挑战：单独打一场替身战（入口是各章登记的 def.run，和 G.DEV 同一份战斗配置）；打完给结算，不推进章节进度。
  //   战斗里选「回到标题」时 S.fight 自己回标题并抛 RunCancelled，这里只要不把它当错误显示。
  G.playChallenge = async def => {
    const idx = G.CHAPTERS.findIndex(c => c.key === def.chapter), c = G.CHAPTERS[idx];
    if (transitioning || !c) return;
    for (;;) {
      transitioning = true; menuTask++; reset(); G.curChapter = idx;
      G.EXTRA.mode = { def, result: null };
      G.setScene(gameScene); G.fadeA = 1;
      const id = G.runId;
      try {
        G.audio.stopMusic(.8); await G.res.loadPack('bg_common'); await G.res.loadPack('bg_' + c.key);
        G.audio.releaseExcept(c.music); transitioning = false;
        await def.run(G.S);
        if (id !== G.runId) return;
        G.ui.hints = []; G.post.clear(); G.cam.zoom = null; G.world.zoom = null; G.fadeA = 0;
        const pick = await G.EXTRA.challengeResult(def);
        if (pick === 0) continue;
        await G.goTitle(pick === 1 ? 'challenge' : undefined); return;
      } catch (e) { if (id === G.runId) showError(e); return; } finally { transitioning = false; }
    }
  };
  // 星尘试炼：照 playChallenge 的写法；一轮里的各关由 trial.js 自己换场景、开打、结算。
  //   这里每轮先 reset 一次，再按 trial.js 的返回值决定重来（重新开始用同一套编队）、重新编队还是回标题；不推进章节进度。
  G.playTrial = async squad => {
    if (transitioning || !squad) return;
    for (;;) {
      transitioning = true; menuTask++; reset(); G.curChapter = null;
      G.setScene(gameScene); G.fadeA = 1;
      const id = G.runId;
      try {
        G.audio.stopMusic(.8); await G.res.loadPack('bg_common'); transitioning = false;
        G.TRIAL.begin(squad);
        const r = await G.TRIAL.play(G.S);
        if (id !== G.runId) return;
        if (r === 'restart') continue;
        if (r === 'squad') { await G.goTitle('trial'); return; }
        await G.goTitle(); return;    // 'cleared' / 'title'
      } catch (e) { if (id === G.runId) showError(e); return; } finally { transitioning = false; }
    }
  };
  function showError(e) {
    if (G.cancelled(e)) return;
    console.error(e); G.dbg.ev('startup_error', { msg: String(e.message || e) });
    const el = document.getElementById('loading') || document.getElementById('rot').appendChild(document.createElement('div'));
    el.id = 'loading'; el.textContent = '运行遇到错误：' + String(e.message || e) + '\n请查看浏览器控制台。';
  }
  // 跟随实际战斗的胜败结果反馈；取消或换章不能发出迟到的结算触感。
  const fight = G.S.fight;
  if (typeof fight === 'function' && window.XHSHaptic && typeof window.XHSHaptic.fire === 'function') G.S.fight = async function () {
    const run = G.runId, pending = fight.apply(this, arguments), context = G.world.fight;
    const finish = () => {
      if (window.XHSHaptic && typeof window.XHSHaptic.fire === 'function') {
        try { window.XHSHaptic.fire('finish'); } catch (e) { /* 平台反馈不影响结算 */ }
      }
    };
    if (context && typeof context.fail === 'function') {
      const fail = context.fail;
      context.fail = function () {
        if (run === G.runId && G.world.fight === context) finish();
        return fail.apply(this, arguments);
      };
    }
    const result = await pending;
    if (run === G.runId && context && (!G.world.fight || G.world.fight === context) && result && result.result === 'win') finish();
    return result;
  };
  async function boot() {
    const el = document.getElementById('loading');
    if (!G.D) { el.textContent = '缺少 data/data_meta.js：先运行 tools\\build_assets.py'; return; }
    const mobile = window.MobileAssets;
    if (mobile) {
      await mobile.prepareTitle(G);
    } else {
      await G.res.preloadPack('core', (n, total) => { el.textContent = '载入角色与字库：' + n + ' / ' + total; });
      await G.preloadStandRemaster?.();
      // 训练与恢复存档可能在第一句对白前显示队伍，先读入同一套正脸。
      await Promise.allSettled(Object.keys(G.D.heroes || {}).map(cid => G.loadQPortrait(cid)));
    }
    G.initFonts(); G.audio.init();
    if (!mobile) await G.audio.loadSfx();
    G.start(); await G.goTitle(); el.remove(); G.booted = true;
    if (mobile) {
      mobile.warmOpening(G);
      mobile.warmSounds(G).catch(error => G.dbg.ev('sfx_load_fail', { msg: String(error) }));
    }
  }
  boot().catch(showError);
})().catch(e => {
  console.error(e);
  const el = document.getElementById('loading');
  if (el) el.textContent = '存档恢复失败：' + String(e.message || e);
});
