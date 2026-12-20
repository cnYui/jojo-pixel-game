// 第四部入口：启动、标题、章节、设置与存档。章节脚本只管自己的剧情（story/p4_*.js）。
//   骨架照第三部 main.js；不同的地方：章节表换成第四部；存档键单独用 p4-progress（两部放在同一个网站上时不串档）；
//   标题曲：仓库里只有自己写的芯片音乐 title（商业歌曲不随包分发）；本地用 --include-user-audio 构建、放了用户指定的歌时
//   改放 title_song（第四部/tools/p4_title_song.py）。暂停菜单多一页「发型记录」。
'use strict';
(async function () {
  const G = window.G;
  const names = [
    ['prologue', '序章　杜王町', '仗助登场'], ['ch1', '第1章　虹村家', '弓与箭'],
    ['ch2', '第2章　葡萄丘高中', '锁与表面'], ['ch3', '第3章　海边别墅', '由花子与意大利菜'],
    ['ch4', '第4章　杜王港', '辣妹与透明宝宝'], ['ch5', '第5章　露伴宅', '漫画家与猎鼠'],
    ['ch6', '第6章　幽灵小路', '丰收与纽扣'], ['ch7', '第7章　商店街', '灰姑娘与枯萎穿心攻击'],
    ['ch8', '第8章　吉良家旧宅', '原子心之父'], ['ch9', '第9章　国道隧道', '宇宙人、公路之星与猫草'],
    ['ch10', '第10章　送电铁塔', '铁塔与谜'], ['ch11', '第11章　川尻家', '败者食尘'],
    ['final', '终章　杜王町', '钻石是不会碎的'],
  ];
  const LAST = names.length - 1;
  G.CHAPTERS = names.map(([key, title, sub], i) => ({ key, title, sub, run: G.STORY[key] || null,
    music: ['daily', 'tension', 'battle', 'sad', 'victory'], next: i + 1 }));
  G.DEMO = null;
  G.curChapter = null;
  // 设置及附属状态先由 core 恢复，再读取进度与成就。
  if (window.XHSStore && window.XHSStore.ready && typeof window.XHSStore.ready.then === 'function') await G.store.hydrate();
  const KEY = 'p4-progress';
  const saved = G.store.get(KEY, null);
  const valid = saved && saved.v === 1 && Number.isInteger(saved.max) && saved.max >= 0 && saved.max <= LAST;
  // 旧版只用最远章续玩，last 可能仍是刚完成的章；迁移时保留旧入口，之后单独保存续玩点。
  const resume = valid ? (Number.isInteger(saved.resume) ? G.clamp(saved.resume, 0, saved.max) : saved.max || null) : null;
  const progress = { v: 1, max: valid ? saved.max : 0, last: valid && Number.isInteger(saved.last) ? G.clamp(saved.last, 0, LAST) : 0,
    clear: valid && !!saved.clear, resume };
  G.progress = {
    // 只把“能玩的章节”算进继续：第1章还没做时，打完序章也不该出现一个点了没反应的「继续」
    get max() { let m = Math.min(progress.max, LAST); while (m > 0 && !G.CHAPTERS[m].run) m--; return m; },
    get resume() { return progress.resume != null && G.CHAPTERS[progress.resume].run ? progress.resume : progress.resume == null ? null : this.max; },
    get clear() { return progress.clear; },
    reach(i) { progress.max = Math.max(progress.max, G.clamp(i, 0, LAST)); G.store.set(KEY, progress); },
    start(i) { progress.last = i; progress.resume = i; this.reach(i); },
    complete(i) { progress.resume = i; this.reach(i); },
    finish() { progress.clear = true; G.store.set(KEY, progress); },
  };
  G.p4Ach.init(G.CHAPTERS, progress.clear);
  let menuTask = 0, transitioning = false;
  const text = (g, s, x, y, col = '#fff4d6', size = 16, align = 'left') => G['f' + size].draw(g, s, x, y, col, { align, outline: '#130b20' });
  async function controls() {
    await G.ui.notice({ title: '操作说明', text: '方向键 / WASD 移动；Q 换队长。\n自由：E 调查、说话；U 疯狂钻石修复（对着坏掉的东西）。\n战斗：J 三连与连打；K 闪避；L 格挡。\n看准命中前按 L 弹反；I 技能；能量满了按 U 必杀。\nEnter / 空格 / 点击确认；Esc 暂停。' });
  }
  async function hairBook() {
    await G.ui.notice({ title: '东方仗助 发型记录', text: G.P4.hair.pageText() });
  }
  async function settings() {
    let idx = 0;
    for (;;) {
      const s = G.settings, opts = ['减少闪烁：' + (s.reduceFlash ? '开' : '关'), '喊声：' + (s.grunts ? '开' : '关'),
        '连打改成按住 J：' + (s.mashHold ? '开' : '关'), '音乐音量：' + Math.round(s.musicVol * 100) + '%', '音效音量：' + Math.round(s.sfxVol * 100) + '%'];
      if (G.touch && G.touch.on) opts.push('按键大小：' + Math.round(s.touchSize * 100) + '%');
      opts.push('返回');
      const change = (i, dir) => {
        if (i < 3) { const k = ['reduceFlash', 'grunts', 'mashHold'][i]; s[k] = !s[k]; }
        else if (i < 5) { const k = i === 3 ? 'musicVol' : 'sfxVol'; s[k] = G.clamp(Math.round((s[k] + dir * .1) * 10) / 10, 0, 1); }
        else if (i === 5 && opts.length === 7) s.touchSize = G.clamp(Math.round((s.touchSize + dir * .1) * 10) / 10, .7, 1.5);
        else return false;
        s.save(); return true;
      };
      idx = await G.ui.openMenu('设置', opts, { idx, escIndex: opts.length - 1, note: '左右调节，确认切换', onKey(i, dir, m) {
        if (!change(i, dir)) return false;
        if (i === 3 || i === 4) m.options[i] = (i === 3 ? '音乐音量：' : '音效音量：') + Math.round(s[i === 3 ? 'musicVol' : 'sfxVol'] * 100) + '%';
        else if (i < 3) m.options[i] = ['减少闪烁：', '喊声：', '连打改成按住 J：'][i] + (s[['reduceFlash', 'grunts', 'mashHold'][i]] ? '开' : '关');
        else m.options[i] = '按键大小：' + Math.round(s.touchSize * 100) + '%';
        return true;
      } });
      if (idx === opts.length - 1) break;
      change(idx, 1);
    }
  }
  async function chapterMenu() {
    let page = 0;
    const pages = Math.ceil(G.CHAPTERS.length / 5);
    for (;;) {
      const start = page * 5, cs = G.CHAPTERS.slice(start, start + 5);
      const opts = cs.map(c => c.title + (c.run ? '' : '（制作中）'));
      const prev = opts.length; opts.push('上一页'); const next = opts.length; opts.push('下一页'); const back = opts.length; opts.push('返回');
      const i = await G.ui.openMenu('选择章节　' + (page + 1) + ' / ' + pages, opts, { escIndex: back });
      if (i === back) return null;
      if (i === prev) { page = (page + pages - 1) % pages; continue; }
      if (i === next) { page = (page + 1) % pages; continue; }
      if (!cs[i].run) { await G.ui.notice({ title: cs[i].title, text: '这一章还在制作中。' }); continue; }
      return start + i;
    }
  }
  async function titleMenu(token, route) {
    if (route === 'chapters') { const idx = await chapterMenu(); if (idx != null) { await G.playFrom(idx); return; } }
    if (route === 'trial' && G.P4.modes.unlocked()) {
      const squad = await G.P4.modes.select(true);
      if (squad) { await G.playTrial(squad); return; }
    }
    while (token === menuTask && G.scene === titleScene) {
      const opts = [], actions = [];
      const add = (s, f) => { opts.push(s); actions.push(f); };
      if (G.progress.resume != null) add('继续', () => G.playFrom(G.progress.resume));
      add('从序章开始', () => G.playFrom(0)); add('选择章节', async () => { const idx = await chapterMenu(); if (idx != null) await G.playFrom(idx); });
      add('训练场', () => G.openPractice());
      add('钻石试炼', async () => { const squad = await G.P4.modes.menu(); if (squad) await G.playTrial(squad); });
      add('操作说明', controls); add('发型记录', hairBook); add('设置', settings);
      add(G.p4Ach.label(), () => G.p4Ach.openPage());
      const i = await G.ui.openMenu('', opts, { horizontal: true, hit: titleMenuHit });
      if (token !== menuTask) return;
      await actions[i]();
    }
  }
  // 绘制和触控共用文字宽度，避免有继续存档时菜单增项导致点击错位。
  function titleMenuLabel(option) {
    return String(option).replace(/^(继续游戏|继续|重温)[：:（(].*$/, '$1').replace(/^(成就)\s*(\d+)\s*\/\s*(\d+)$/, '$1 $2/$3');
  }
  function titleMenuLayout(m) {
    const labels = m.options.map(titleMenuLabel), widths = labels.map(s => G.f16.width(s));
    const total = widths.reduce((a, b) => a + b, 0);
    const gap = Math.max(12, Math.min(26, Math.floor((600 - total) / Math.max(1, widths.length - 1))));
    let x = 320 - (total + gap * (widths.length - 1)) / 2;
    return widths.map((w, i) => { const item = { x, w, label: labels[i], gap }; x += w + gap; return item; });
  }
  function titleMenuHit(t, m) {
    if (t.y < 315 || t.y >= 339) return -1;
    // 命中范围按相邻间距平分，菜单收窄后不会点中前一项。
    return titleMenuLayout(m).findIndex(({ x, w, gap }) => t.x >= x - gap / 2 && t.x < x + w + gap / 2);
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
  const titlePurple = ['180a1c', '24102a', '32163a', '44204c', '5a2a62', '783a7a'].map(hex => {
    const n = parseInt(hex, 16); return (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >>> 16) >>> 0;
  });
  let titleRays;
  function drawTitleRays(g, t) {
    if (!titleRays) {
      const c = G.mkCanvas(320, 180, true), pixels = c.g.createImageData(320, 180), n = 320 * 180;
      titleRays = { c, pixels, colors: new Uint32Array(pixels.data.buffer), angle: new Float32Array(n), lit: new Uint32Array(n), dim: new Uint32Array(n), step: -1, env: false };
      // 距离、光晕和抖动不随时间变：每个像素亮、暗两种颜色先算好，之后只判断落在哪条光带上。
      const shade = v => titlePurple[Math.max(0, Math.min(5, Math.floor(v)))];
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
    g.fillStyle = '#12061a'; g.fillRect(0, 312, 640, 30);
    g.fillStyle = '#c8327e'; g.fillRect(0, 312, 640, 2); g.fillRect(0, 340, 640, 2);
    g.fillStyle = '#4a1030'; g.fillRect(0, 314, 640, 1); g.fillRect(0, 339, 640, 1);
    items.forEach(({ x, w, label }, i) => {
      const on = i === m.idx;
      if (on) {
        titleImage(g, 'emblem', x - 16, 321);
        g.fillStyle = '#ff8ac8'; g.fillRect(x, 335, w, 2);
      }
      text(g, label, x, 318, on ? '#ffd0ea' : '#d8b8e8');
    });
    if (items[m.idx] && items[m.idx].label !== String(m.options[m.idx]) && !String(m.options[m.idx]).startsWith('成就')) {
      text(g, String(m.options[m.idx]), 320, 295, '#ffd0ea', 12, 'center');
    }
  }
  const titleScene = {
    name: 'title', frozen: false,
    update(dt) { G.ui.update(dt); },
    drawWorld(g) {
      const t = G.clk.ui;
      drawTitleRays(g, t);
      for (let i = 0; i < 46; i++) {
        const x = (i * 53 + Math.floor(Math.sin(i * 7.3 + t) * 3)) % 320;
        const y = 180 - ((t * (8 + i % 5 * 3) + i * 37) % 190);
        g.fillStyle = i % 3 ? '#ff8ac8' : '#fff0f8'; g.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
      const frame = Math.floor(t * 2) % 2;
      // 替身是静态悬浮的待机姿态（idle 首帧），只做 1 像素上下浮动。
      G.atlas('crazyd').draw(g, 'idle', 0, 140, 146 + Math.round(Math.sin(t * Math.PI)), { scale: 2, aura: { color: '#ff9ad0', t, alpha: .45 } });
      G.atlas('josuke').draw(g, 'pose', frame, 170, 155, { scale: 2 });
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
        titleImage(g, 'emblem', 320 - half - 34 - 22, 56, 3);
        titleImage(g, 'emblem', 320 + half + 34 - 22, 56, 3);
        titleImage(g, 'logo_en', 320, 114, 1, 1, true);
      } else text(g, 'JoJo的奇妙冒险　不灭钻石', 320, 55, '#ffd0ea', 16, 'center');
      if (G.ui.menu && G.ui.menu.horizontal) drawTitleMenu(g, G.ui.menu);
      G.f12.draw(g, '同人游戏，免费体验。角色版权归原作者。', 320, 345, '#9a7aa8', { align: 'center' });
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
      if (advancing) { G.world.update(wdt); G.combatStatus?.sync(); }
    },
    drawWorld: g => G.world.draw(g), drawUI: g => G.ui.draw(g), drawTop: g => G.ui.drawTop(g),
    hasPixel: () => G.world.hasPixel(), drawPixel: (P, layer) => G.world.drawPixel(P, layer),
    hasOver: () => G.world.hasOver(), drawOver: g => G.world.drawOver(g),
  };
  async function pause() {
    if (G.P4.modes.practice) { await G.openPractice(G.P4.modes.practice); return; }
    // 暂停后世界不再更新，连打停在半空、拳声循环却照响（暂停菜单里一直是连打声）：先把主控的连打收掉
    if (G.world.player && G.combat && G.combat.stopRush) G.combat.stopRush(G.world.player);
    gameScene.frozen = true;
    for (;;) {
      const trial = !!G.P4.modes.run;
      const i = await G.ui.openMenu('暂停', ['继续', '发型记录', '操作说明', '设置', G.p4Ach.label(),
        trial ? '放弃试炼（本轮作废）' : '返回标题'], { escIndex: 0 });
      if (i === 0) break;
      if (i === 1) await hairBook();
      if (i === 2) await controls();
      if (i === 3) await settings();
      if (i === 4) await G.p4Ach.openPage();
      if (i === 5) {
        if (trial && await G.ui.openMenu('放弃试炼？', ['取消', '放弃'], { escIndex: 0 }) !== 1) continue;
        await G.goTitle(); break;
      }
    }
    gameScene.frozen = false;
  }
  function reset() {
    G.P4.modes.practice = null; G.P4.modes.run = null;
    // 回标题 / 换章会把整个世界丢掉：谁身上还挂着连打，拳声循环的句柄跟着丢，就在标题画面里一直响。先记下场景，世界清空后再收
    const oldStage = G.world.stage;
    G.cancelRun(); G.S.busy = false; G.S.cardOn = false; G.S.ambient(null); G.S._filters.clear(); G.ui.reset(); G.party.reset(); G.post.clear(); G.fx.clear();
    if (G.time && G.time.clear) G.time.clear();
    if (G.P4 && G.P4.clearOverlays) G.P4.clearOverlays();
    G.world.insert = null; G.world.cine = null; G.world.stage = null; G.world.player = null; G.world.fight = null;
    G.world.combat = false; G.world.free = false; G.world.ticks = []; G.world.anims = []; G.world.shots = []; G.world.hazards = [];
    G.world.focus = null; G.world.slow = 1; G.lateGame = null; G.midGame = null;
    G.world.zoom = null; G.cam.zoom = null; G.cam.x = 0; G.cam.y = 0; G.cam.shakeDur = 0;
    G.slowAllK = 1; G.slowAllT = 0; G.hitStopAll_t = 0; G.fadeA = 0; G.flags = {}; G.input.clear();
    // 战斗已经清空（W.fight = null），收连打时发的 rushEnd 不会再进到剧情的监听里
    if (oldStage && G.combat && G.combat.stopRush) for (const a of oldStage.actors) G.combat.stopRush(a);
    gameScene.frozen = false;
  }
  G.goTitle = async route => {
    reset(); G.curChapter = null; G.setScene(titleScene);
    G.audio.music(G.D.audio.music.title_song ? 'title_song' : 'title', { fade: 1.5 });
    const token = ++menuTask; titleMenu(token, route).catch(showError);
  };
  G.openPractice = async key => {
    menuTask++; reset(); G.curChapter = null;
    const cid = await G.P4.modes.select(false, key);
    if (cid) await G.startPractice(cid);
    else await G.goTitle();
  };
  G.startPractice = async cid => {
    menuTask++; reset(); G.curChapter = null; G.setScene(gameScene);
    const id = G.runId;
    try { await G.P4.modes.playPractice(G.S, cid); } catch (e) { if (id === G.runId) showError(e); }
  };
  G.playTrial = async squad => {
    if (transitioning || !G.P4.modes.unlocked()) return;
    for (;;) {
      transitioning = true; menuTask++; reset(); G.curChapter = null; G.setScene(gameScene);
      const id = G.runId;
      try {
        const result = await G.P4.modes.play(G.S, squad);
        if (id !== G.runId) return;
        if (result === 'restart') continue;
        await G.goTitle(result === 'squad' ? 'trial' : undefined); return;
      } catch (e) { if (id === G.runId) showError(e); return; }
      finally { transitioning = false; }
    }
  };
  G.playFrom = async idx => {
    const c = G.CHAPTERS[idx];
    if (transitioning || !c || !c.run) return;
    transitioning = true; menuTask++; reset(); G.curChapter = idx; G.progress.start(idx);
    G.setScene(gameScene); G.fadeA = 1;
    const id = G.runId;
    try {
      G.audio.stopMusic(.8);
      G.audio.releaseExcept(c.music); G.audio.prefetch(c.music.slice(0, 2)); transitioning = false;
      await c.run(G.S);
      // 一部分终章只有尾声，补齐章末定格。已有箭头的章节不重播。
      if (id === G.runId && G.uifx.endingRun !== id) {
        G.fadeA = 0;
        await G.S.tbc();
      }
      if (id !== G.runId) return;
      if (idx === LAST) G.progress.finish(); else G.progress.complete(idx + 1);
      G.p4Ach.chapterDone(c.key);
      G.ui.hints = []; G.post.clear(); G.cam.zoom = null; G.world.zoom = null;
      const next = G.CHAPTERS[idx + 1];
      if (next && !next.run) {
        G.fadeA = 0;   // 黑幕画在 UI 层上面，会把提示框整个盖住
        await G.ui.notice({ title: c.title + '　完', text: '感谢游玩！\n' + next.title + '「' + next.sub + '」还在制作中，敬请期待。' });
      }
      const hasNext = !!next?.run;
      const options = hasNext ? ['继续下一章', '选择章节', '返回标题'] : ['返回标题', '选择章节'];
      const i = await G.ui.openMenu(c.title + '　完', options, { escIndex: options.indexOf('返回标题') });
      if (i === 1) await G.goTitle('chapters');
      else if (i === 0 && hasNext) await G.playFrom(idx + 1); else await G.goTitle();
    } catch (e) { if (id === G.runId) showError(e); } finally { transitioning = false; }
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
    if (!G.D) { el.textContent = '缺少 data/data_meta.js：先运行 python3 第四部/tools/build_p4.py'; return; }
    const mobile = window.MobileAssets;
    if (mobile) {
      await mobile.prepareTitle(G);
    } else {
      await G.res.preloadPack('core', (n, total) => { el.textContent = '载入角色与字库：' + n + ' / ' + total; });
      // 启动画面也会用动作重绘，先解码避免开场闪过旧版。
      await G.preloadBodyActionArt?.();
      await G.preloadStandRemaster?.();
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
