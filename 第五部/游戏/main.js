// 第五部入口沿用现成引擎；序章和第1章仍可直接试玩，后续按通关记录解锁。
'use strict';
(async function () {
  const G = window.G;
  const episode = window.JOJO_EPISODE;
  const part6 = window.JOJO_PART6 || null;
  if (part6) part6.activate();
  const rawNames = episode ? episode.names : part6 ? part6.names : [
    [
        "prologue",
        "序章　那不勒斯",
        "黄金之风"
    ],
    [
        "ch1",
        "第1章　街头干部",
        "布加拉提登场"
    ],
    [
        "ch2",
        "第2章　监狱面试",
        "黑色安息日"
    ],
    [
        "ch3",
        "第3章　卡普里岛",
        "宝藏"
    ],
    [
        "ch4",
        "第4章　庞贝",
        "镜中人"
    ],
    [
        "ch5",
        "第5章　特快列车",
        "壮烈成仁与沙滩男孩"
    ],
    [
        "ch6",
        "第6章　娃娃脸与白色相簿",
        "公路追击"
    ],
    [
        "ch7",
        "第7章　威尼斯",
        "老板"
    ],
    [
        "ch8",
        "第8章　撒丁岛",
        "过去"
    ],
    [
        "final",
        "终章　罗马",
        "镇魂曲"
    ]
];
  const names = part6 && window.XHS_VARIANT === 'demo' ? rawNames.slice(0, 1) : rawNames;
  const LAST = names.length - 1;
  G.CHAPTERS = names.map(([key, title, sub], i) => ({ key, title, sub, run: G.STORY[key] || null,
    music: ['daily', 'tension', 'battle', 'sad', 'victory'], next: i + 1 }));
  G.DEMO = null;
  G.curChapter = null;
  // 设置及附属状态先由 core 恢复，再读取进度与成就。
  if (window.XHSStore && window.XHSStore.ready && typeof window.XHSStore.ready.then === 'function') await G.store.hydrate();
  const KEY = episode ? 'p' + episode.part + '-progress' : part6 ? 'p6-progress' : 'p5-progress';
  const validSave = s => !!(s && s.v === 1 && Number.isInteger(s.max) && s.max >= 0 && s.max <= LAST);
  let saved = G.store.get(KEY, null);
  // 第一、二、七部独立存档键迁移：保留旧 campaign-progress-v1 不删除，仅在当前独立键为空时迁入合法进度。
  if (episode && !validSave(saved)) {
    const legacyEp = G.store.get('campaign-progress-v1', null);
    if (validSave(legacyEp)) {
      saved = { v: 1, max: legacyEp.max, last: Number.isInteger(legacyEp.last) ? G.clamp(legacyEp.last, 0, LAST) : 0, clear: !!legacyEp.clear };
      G.store.set(KEY, saved);
    }
  }
  // 第六部独立存档键：仅当旧 p5-progress 明确属于第六部（max > 9 或存在 p6-heavy-weather）时才备份并迁移，
  // 绝不改写或删除原 p5-progress，来源不明的旧档保持原样不动。
  if (part6 && !validSave(saved)) {
    const legacy = G.store.get('p5-progress', null);
    const isP6Legacy = validSave(legacy) && (legacy.max > 9 || !!G.store.get('p6-heavy-weather', false));
    if (isP6Legacy) {
      if (!G.store.get('p5-progress-backup-p6', null)) G.store.set('p5-progress-backup-p6', legacy);
      saved = { v: 1, max: legacy.max, last: Number.isInteger(legacy.last) ? G.clamp(legacy.last, 0, LAST) : 0, clear: !!legacy.clear };
      G.store.set(KEY, saved);
    }
  }
  const valid = validSave(saved);
  const progress = valid ? { v: 1, max: saved.max, last: Number.isInteger(saved.last) ? G.clamp(saved.last, 0, LAST) : 0, clear: !!saved.clear } : { v: 1, max: 0, last: 0, clear: false };
  G.ach.init(G.CHAPTERS, valid ? progress : null);
  G.progress = {
    // 只把“能玩的章节”算进继续：第1章还没做时，打完序章也不该出现一个点了没反应的「继续」
    get max() { let m = Math.min(progress.max, LAST); while (m > 0 && !G.CHAPTERS[m].run) m--; return m; },
    get clear() { return progress.clear; },
    reach(i) { progress.max = Math.max(progress.max, G.clamp(i, 0, LAST)); G.store.set(KEY, progress); },
    start(i) { progress.last = i; this.reach(i); },
    finish() { progress.clear = true; G.store.set(KEY, progress); },
  };
  let menuTask = 0, transitioning = false;
  const text = (g, s, x, y, col = '#fff4d6', size = 16, align = 'left') => G['f' + size].draw(g, s, x, y, col, { align, outline: '#130b20' });
  async function controls() {
    const body = episode ? episode.controls : part6
      ? '方向键 / WASD 移动；Q 换队长。\n自由：E 调查、说话。\n战斗：J 三连与连打；K 闪避；L 格挡，\n看准命中前按 L 弹反；I 替身技能，能量满按 U 必杀。\nEnter / 空格 / 点击确认；Esc 暂停。'
      : '方向键 / WASD 移动；Q 换队长。\n自由：E 调查、说话；U 黄金体验赋予生命。\n战斗：J 三连与连打；K 闪避；L 格挡，\n看准命中前按 L 弹反；I 技能，能量满按 U 必杀。\nEnter / 空格 / 点击确认；Esc 暂停。';
    await G.ui.notice({ title: '操作说明', text: body });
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
      const freeMax = episode || part6 ? 0 : 1;
      const allowed = window.XHS_VARIANT === 'full' || window.__ArkSupport || G.dbg.autotest ? LAST : Math.max(freeMax, G.progress.max);
      const disabled = cs.map((c, i) => !c.run || start + i > allowed ? i : -1).filter(i => i >= 0);
      const opts = cs.map((c, i) => c.title + (!c.run ? '（制作中）' : disabled.includes(i) ? '（未解锁）' : ''));
      const prev = opts.length; opts.push('上一页'); const next = opts.length; opts.push('下一页'); const back = opts.length; opts.push('返回');
      const i = await G.ui.openMenu('选择章节　' + (page + 1) + ' / ' + pages, opts, { escIndex: back, disabled });
      if (i === back) return null;
      if (i === prev) { page = (page + pages - 1) % pages; continue; }
      if (i === next) { page = (page + 1) % pages; continue; }
      if (disabled.includes(i) && cs[i].run) continue;
      if (!cs[i].run) { await G.ui.notice({ title: cs[i].title, text: '这一章还在制作中。' }); continue; }
      if (start + i > freeMax && G.arkRequireChapter && !(await G.arkRequireChapter(start + i))) return null;
      G.P5.checkpoint.clear(); return start + i;
    }
  }
  async function titleMenu(token, route) {
    if (route === 'chapters') { const idx = await chapterMenu(); if (idx != null) { await G.playFrom(idx); return; } }
    if (!part6 && route === 'trial' && G.P5.trial?.unlocked?.()) {
      const squad = await G.P5.trial.select();
      if (squad) { await G.playTrial(squad); return; }
    }
    while (token === menuTask && G.scene === titleScene) {
      const opts = [], actions = [];
      const add = (s, f) => { opts.push(s); actions.push(f); };
      const cp = G.P5.checkpoint.read();
      if (cp) add('继续游戏', () => { G.P5.resume = cp; return G.playFrom(Math.max(0, G.CHAPTERS.findIndex(c => c.key === cp.chapter))); });
      else if (G.progress.max > 0) add('继续', () => G.playFrom(G.progress.max));
      add(episode || part6 ? '从第1章开始' : '从序章开始', () => { G.P5.checkpoint.clear(); return G.playFrom(0); });
      add('选择章节', async () => { const idx = await chapterMenu(); if (idx != null) await G.playFrom(idx); });
      add('训练场', () => G.openPractice());
      if (episode?.tour && window.SBRRoad) add('大陆赛季', () => G.playFrom(0, 'continental'));
      if (!part6 && !episode) {
        add('黄金试炼', async () => { const squad = await G.P5.trial.menu(); if (squad) await G.playTrial(squad); });
      }
      add('操作说明', controls); add('设置', settings);
      add('成就 ' + G.ach.count() + ' / ' + G.ach.list().length, () => G.uiAch.open());
      const i = await G.ui.openMenu('', opts, { horizontal: true, hit: titleMenuHit });
      if (token !== menuTask) return;
      await actions[i]();
    }
  }
  // 绘制和触控共用文字宽度，避免有继续存档时菜单增项导致点击错位。
  function titleMenuLayout(m) {
    let size = 16, widths = m.options.map(s => G.f16.width(s));
    if (widths.reduce((sum, width) => sum + width, 0) + 12 * (widths.length - 1) > 600) {
      size = 12; widths = m.options.map(s => G.f12.width(s));
    }
    const sum = widths.reduce((total, width) => total + width, 0);
    const gap = G.clamp(Math.floor((600 - sum) / Math.max(1, widths.length - 1)), 12, 24);
    let x = 320 - (sum + gap * (widths.length - 1)) / 2;
    return widths.map(w => { const item = { x, w, size }; x += w + gap; return item; });
  }
  function titleMenuHit(t, m) {
    if (t.y < 315 || t.y >= 339) return -1;
    const items = titleMenuLayout(m);
    return items.findIndex(({ x, w }, i) => t.x >= (i ? (items[i - 1].x + items[i - 1].w + x) / 2 : x - 17) &&
      t.x < (i + 1 < items.length ? (x + w + items[i + 1].x) / 2 : x + w + 9));
  }
  const titleRoot = episode ? episode.titleRoot : (part6 ? 'ui/title6/' : 'ui/title5/');
  function titleImage(g, name, x, y, scale = 1, alpha = 1, centered = false) {
    // 整数倍保留原图笔画粗细，描边避免亮背景吞掉浅色标题，无需暗底衬。
    const im = G.image(titleRoot + name);
    if (!G.ready(im)) return false;
    g.save(); g.imageSmoothingEnabled = false; g.globalAlpha *= alpha;
    g.drawImage(im, Math.round(x - (centered ? im.width * scale / 2 : 0)), Math.round(y), im.width * scale, im.height * scale);
    g.restore(); return true;
  }
  const titleBayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  // 各部独立调色盘：幻影紫红 / 潮流琥珀 / 黄金暗紫 / 石海青蓝 / 飙马深海青。
  const titleColors = (episode ? episode.titleColors : part6
    ? ['06151d', '09232e', '0d3442', '12495a', '1b6374', '328598']
    : ['140a24', '1c0e32', '261440', '321a52', '432366', '5a2d78']).map(hex => {
    const n = parseInt(hex, 16); return (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >>> 16) >>> 0;
  });
  let titleRays;
  function drawTitleRays(g, t) {
    if (!titleRays) {
      const c = G.mkCanvas(320, 180, true), pixels = c.g.createImageData(320, 180), n = 320 * 180;
      titleRays = { c, pixels, colors: new Uint32Array(pixels.data.buffer), angle: new Float32Array(n), lit: new Uint32Array(n), dim: new Uint32Array(n), step: -1, rome: false };
      // 距离、光晕和抖动不随时间变：每个像素亮、暗两种颜色先算好，之后只判断落在哪条光带上。
      const shade = v => titleColors[Math.max(0, Math.min(5, Math.floor(v)))];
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
    // 光带转得慢，每秒重画 10 次就够；其余帧直接贴缓存（含半透明的罗马远景），低端机才跟得上。
    const step = Math.floor(t * 10);
    const rome = episode ? G.ready(G.image('trial/scene')) : G.ready(G.image(part6 ? 'p6/background/01' : 'ui/title5/rome'));
    if (step !== b.step || rome !== b.rome) {
      b.step = step; b.rome = rome;
      const off = step / 10 * .12 / (Math.PI / 10), { angle, lit, dim, colors } = b;
      for (let i = 0; i < colors.length; i++) colors[i] = ((angle[i] + off) | 0) & 1 ? dim[i] : lit[i];
      b.c.g.putImageData(b.pixels, 0, 0);
      if (episode && rome) {
        episode.drawTitleBackdrop(b.c.g, step, t);
      } else if (part6 && rome) {
        // 标题沿用监狱第一章的分层原画，慢速移镜保留原有标题光带。
        const scene = b.prison ||= new G.Background(G.D.bg.p6_bg_01);
        const camera = 80 + Math.round(68 * Math.sin(step / 94));
        b.c.g.save();
        b.c.g.globalAlpha = .37;
        scene.draw(b.c.g, camera, t);
        scene.drawFg(b.c.g, camera, t);
        b.c.g.restore();
      } else titleImage(b.c.g, part6 ? 'env' : 'rome', 0, 0, 1, .45);
    }
    g.drawImage(b.c, 0, 0);
  }
  function drawTitleMenu(g, m) {
    const items = titleMenuLayout(m);
    const th = episode?.theme;
    g.fillStyle = th ? th.barBg : part6 ? '#06151d' : '#0e0618'; g.fillRect(0, 312, 640, 30);
    g.fillStyle = th ? th.barLine : part6 ? '#48aabd' : '#c88a2a'; g.fillRect(0, 312, 640, 2); g.fillRect(0, 340, 640, 2);
    g.fillStyle = th ? th.barSub : part6 ? '#174452' : '#5a3018'; g.fillRect(0, 314, 640, 1); g.fillRect(0, 339, 640, 1);
    items.forEach(({ x, w, size }, i) => {
      const on = i === m.idx;
      if (on) {
        titleImage(g, episode || part6 ? 'emblem' : 'ladybug', x - 9, 320, 1, 1, true);
        g.fillStyle = th ? th.menuOn : part6 ? '#9be7f5' : '#f2c94c'; g.fillRect(x, 335, w, 2);
      }
      text(g, m.options[i], x, size === 12 ? 320 : 318, on ? (th ? th.menuOn : part6 ? '#d9f5ff' : '#ffe070') : '#cbb8e8', size);
    });
  }
  // 平台后缀按当前部名提取，防止各部继承其他部的提审名称。
  const partTitleName = episode ? episode.title : part6 ? '石之海' : '黄金之风';
  const listed = (new RegExp('^' + partTitleName + '(像素剧场.*)$').exec(document.title) || [])[1] || null;
  const titleAccent = episode ? episode.theme.menuOn : part6 ? '#d9f5ff' : '#ffe070';
  // 缓存 1px 四向金色剪影光晕，避免标题页每帧重算 pixels。
  let goldGlowCache = { img: null, canvas: null };
  function titleGoldGlow(img) {
    if (goldGlowCache.img === img && goldGlowCache.canvas) return goldGlowCache.canvas;
    const c = document.createElement('canvas');
    c.width = img.width + 2;
    c.height = img.height + 2;
    const k = c.getContext('2d');
    k.imageSmoothingEnabled = false;
    k.drawImage(img, 1, 0);
    k.drawImage(img, 1, 2);
    k.drawImage(img, 0, 1);
    k.drawImage(img, 2, 1);
    k.globalCompositeOperation = 'source-in';
    k.fillStyle = '#ffd860';
    k.fillRect(0, 0, c.width, c.height);
    goldGlowCache = { img, canvas: c };
    return c;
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
        g.fillStyle = episode ? (i % 3 ? episode.theme.spark1 : episode.theme.spark2)
          : part6 ? (i % 3 ? '#58b5d7' : '#d9f5ff') : (i % 3 ? '#f2c94c' : '#fff6d0');
        g.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
      const frame = Math.floor(t * 2) % 2;
      const bob = Math.round(Math.sin(t * Math.PI));
      if (episode) {
        episode.drawTitleActors(g, t, frame, bob);
      } else if (part6) {
        const sf = G.image('ui/title6/stone_free_idle');
        if (G.ready(sf)) {
          const k = 1.25, w = Math.round(sf.width * k), h = Math.round(sf.height * k);
          g.drawImage(sf, 144 - Math.round(w / 2), 148 + bob - h, w, h);
        }
        G.atlas('jolyne').draw(g, 'idle', frame, 173, 155, { scale: 2.37 });
      } else {
        const ge = G.image('ui/title5/goldexp_idle');
        if (G.ready(ge)) {
          const dx = 140 - Math.round(ge.width / 2), dy = 148 + bob - ge.height;
          g.save();
          g.globalAlpha = .34 + .16 * Math.sin(t * 2.6);
          g.drawImage(titleGoldGlow(ge), dx - 1, dy - 1);
          g.restore();
          g.drawImage(ge, dx, dy);
        } else {
          G.atlas('goldexp').draw(g, 'idle', 0, 142, 146 + bob, { scale: 2.12, aura: { color: '#ffd860', t, alpha: .45 } });
        }
        G.atlas('giorno').draw(g, 'pose', frame, 173, 155, { scale: 2.16 });
      }
    },
    drawUI(g) {
      const t = G.clk.ui;
      if (episode) episode.ensureTitleGo();
      for (const [x, y, k] of [[70, 150, 0], [96, 196, 1], [60, 236, 2], [548, 150, 1], [574, 196, 2], [540, 236, 0]]) {
        titleImage(g, 'go', x, y + Math.round(Math.sin(t * 3 + k) * 3), 1, .55 + .45 * Math.abs(Math.sin(t * 2 + k)));
      }
      if (['logo_main', 'logo_en'].every(name => G.ready(G.image(titleRoot + name)))) {
        const y = listed ? 10 : 40;
        if (!listed) titleImage(g, 'logo_sub', 320, 14, 1, 1, true);
        titleImage(g, 'logo_main', 320, y, 1, 1, true);
        const half = G.image(titleRoot + 'logo_main').width / 2;
        const emblem = episode || part6 ? 'emblem' : 'ladybug';
        titleImage(g, emblem, 320 - half - 34, y + (episode || part6 ? 16 : 12), 3, 1, true);
        titleImage(g, emblem, 320 + half + 34, y + (episode || part6 ? 16 : 12), 3, 1, true);
        if (listed) {
          const c = G.f16.bake(listed, titleAccent, { outline: '#130b20', shadow: '#130b20' });
          g.drawImage(c, Math.round(320 - c.width), 82, c.width * 2, c.height * 2);
        } else titleImage(g, 'logo_en', 320, 114, 1, 1, true);
      } else text(g, (listed ? '' : 'JoJo的奇妙冒险　') + partTitleName + (listed || ''), 320, 55, titleAccent, 16, 'center');
      if (G.ui.menu && G.ui.menu.horizontal) drawTitleMenu(g, G.ui.menu);
      G.f12.draw(g, '同人游戏，免费体验。角色版权归原作者。', 320, 345, '#8a78a8', { align: 'center' });
      if (progress.clear) text(g, '★', 610, 14, '#ffe040');
      G.ui.draw(g);
      G.uiAch.drawToast(g);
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
    drawWorld: g => G.world.draw(g),
    drawUI(g) { if(G.world.fight?.spec.practice && !G.world.insert){G.uifx.draw(g);G.P5.practiceHUD(g,G.world.fight);G.hud.drawStatus(g);} else {G.ui.draw(g); G.uiAch.drawToast(g);} },
    drawTop: g => G.ui.drawTop(g),
    hasPixel: () => G.world.hasPixel(), drawPixel: (P, layer) => G.world.drawPixel(P, layer),
    hasOver: () => G.world.hasOver(), drawOver: g => G.world.drawOver(g),
  };
  async function pause() {
    if(G.world.fight?.spec.practice){const r=episode?.roster||(part6&&G.P6_ROSTER?G.P6_ROSTER:G.P5.roster);const ks=Object.keys(r).filter(k=>!(part6&&k==='emporio'));await G.openPractice(ks.indexOf(G.world.fight.spec.practice));return;}
    // 暂停后世界不再更新，连打停在半空、拳声循环却照响（暂停菜单里一直是连打声）：先把主控的连打收掉
    if (G.world.player && G.combat && G.combat.stopRush) G.combat.stopRush(G.world.player);
    gameScene.frozen = true;
    for (;;) {
      const trial = !!G.P5.trial?.run;
      const i = await G.ui.openMenu('暂停', ['继续', '操作说明', '设置', trial ? '放弃试炼（本轮作废）' : '返回标题'], { escIndex: 0 });
      if (i === 0) break;
      if (i === 1) await controls();
      if (i === 2) await settings();
      if (i === 3) {
        if (trial && await G.ui.openMenu('放弃试炼？', ['取消', '放弃'], { escIndex: 0 }) !== 1) continue;
        await G.goTitle(); break;
      }
    }
    gameScene.frozen = false;
  }
  function reset() {
    if (G.P5.trial) G.P5.trial.run = null;
    G.P5.finishSkills(G.world.fight);
    // 回标题 / 换章会把整个世界丢掉：谁身上还挂着连打，拳声循环的句柄跟着丢，就在标题画面里一直响。先记下场景，世界清空后再收
    const oldStage = G.world.stage;
    G.cancelRun(); G.S.busy = false; G.S.cardOn = false; G.S.ambient(null); G.S._filters.clear(); G.ui.reset(); G.party.reset(); G.post.clear(); G.fx.clear();
    if (G.time && G.time.clear) G.time.clear();
    if (G.P5 && G.P5.clearOverlays) { G.P5.clearOverlays(); G.P5.gameHint=null; G.P5.exploreHint=null; }
    G.world.insert = null; G.world.cine = null; G.world.stage = null; G.world.player = null; G.world.fight = null;
    G.world.combat = false; G.world.free = false; G.world.ticks = []; G.world.anims = []; G.world.shots = []; G.world.hazards = [];
    G.world.focus = null; G.world.slow = 1; G.lateGame = null; G.midGame = null;
    G.world.zoom = null; G.cam.zoom = null; G.cam.x = 0; G.cam.y = 0; G.cam.shakeDur = 0;
    G.slowAllK = 1; G.slowAllT = 0; G.hitStopAll_t = 0; G.fadeA = 0; G.flags = {}; G.input.clear();
    // 战斗已经清空（W.fight = null），收连打时发的 rushEnd 不会再进到剧情的监听里
    if (oldStage && G.combat && G.combat.stopRush) for (const a of oldStage.actors) G.combat.stopRush(a);
    gameScene.frozen = false;
  }
  G.openPractice = async index => {
    menuTask++; reset(); G.curChapter=null; G.P5.selectPractice(index);
  };
  G.startPractice = async id => {
    const roster = episode?.roster || (part6 && G.P6_ROSTER ? G.P6_ROSTER : G.P5.roster);
    if (!roster[id] || (!episode && !part6 && id==='requiem' && !G.P5.arrowFound())) return;
    menuTask++; reset(); G.curChapter=null; G.setScene(gameScene);
    try { await G.P5.playPractice(id); } catch(e){showError(e);}
  };
  G.goTitle = async route => {
    reset(); G.curChapter = null; G.setScene(titleScene);
    G.audio.music(!episode && G.D.audio.music.title_song ? 'title_song' : 'title', { fade: 1.5 });
    const token = ++menuTask; titleMenu(token, route).catch(showError);
  };
  G.playTrial = async squad => {
    if (transitioning || !G.P5.trial?.unlocked?.()) return;
    for (;;) {
      transitioning = true; menuTask++; reset(); G.curChapter = null; G.setScene(gameScene);
      const id = G.runId;
      try {
        const result = await G.P5.trial.play(G.S, squad);
        if (id !== G.runId) return;
        if (result === 'restart') continue;
        await G.goTitle(result === 'squad' ? 'trial' : undefined);
        return;
      } catch (e) { if (id === G.runId) showError(e); return; }
      finally { transitioning = false; }
    }
  };
  // 一章的地图常借别章的背景（学校走廊、商店街、杜王大酒店……），背景图按章分包，只载 bg_<本章> 会缺图。
  //   按地图 id 的后缀（_pro / _chN / _fin）找出这一章的地图，看它们的背景在哪个包里，一起载入；
  //   剧情里中途换的背景（地图 id 对不上的）在 G.STORY.chN.packs 里补，比如 ['bg_ch2']
  const SUFFIX = { prologue: '_pro', final: '_fin' };
  function chapterPacks(c) {
    const suf = SUFFIX[c.key] || '_' + c.key, want = new Set((c.run && c.run.packs) || []);
    const packs = (G.D && G.D.packs) || {};
    for (const st of Object.values(G.STAGES || {})) {
      if (!st || !st.id || !st.id.endsWith(suf) || typeof st.bg !== 'string') continue;
      for (const [name, p] of Object.entries(packs)) if (p.bg && p.bg.indexOf(st.bg) >= 0) want.add(name);
    }
    want.delete('bg_common'); want.delete('bg_' + c.key);
    return [...want];
  }
  G.playFrom = async (idx,mode) => {
    const c = G.CHAPTERS[idx];
    if (transitioning || !c || !c.run) return;
    transitioning = true; menuTask++; reset(); G.curChapter = idx; G.progress.start(idx);
    G.setScene(gameScene); G.fadeA = 1;
    const id = G.runId;
    try {
      G.audio.stopMusic(.8); if (!part6) { await G.res.loadPack('bg_common'); await G.res.loadPack('bg_' + c.key); }
      for (const p of chapterPacks(c)) await G.res.loadPack(p);
      G.audio.releaseExcept(c.music); G.audio.prefetch(c.music.slice(0, 2)); transitioning = false;
      if(mode==='spar' && episode){await episode.duel(G.S); if(id===G.runId)await G.S.tbc(); if(id===G.runId)await G.goTitle();return;}
      if(mode==='journey' && episode?.tour){await window.SBRRoad.run(G.S,episode.duel,true);return;}
      if(mode==='tour' && episode?.tour){await episode.tour.run(G.S,episode.duel);return;}
      if(mode==='continental' && episode?.tour && window.SBRRoad){await window.SBRRoad.run(G.S,episode.duel);return;}
      await c.run(G.S);
      // 一部分终章只有尾声，补齐章末定格。已有箭头的章节不重播。
      if (id === G.runId && G.uifx.endingRun !== id) {
        G.fadeA = 0;
        await G.S.tbc();
      }
      if (id !== G.runId) return;
      if (part6 && window.XHS_VARIANT === 'demo' && window.__XHS_FIRST_CHAPTER_END && typeof window.__XHS_FIRST_CHAPTER_END.show === 'function') {
        window.__XHS_FIRST_CHAPTER_END.show();
      }
      G.ach.chapterDone(c.key); G.P5.checkpoint.clear();
      if (idx === LAST) G.progress.finish(); else G.progress.reach(idx + 1);
      G.ui.hints = []; G.post.clear(); G.cam.zoom = null; G.world.zoom = null;
      const next = G.CHAPTERS[idx + 1];
      if (next && !next.run) {
        G.fadeA = 0;   // 黑幕画在 UI 层上面，会把提示框整个盖住
        await G.ui.notice({ title: c.title + '　完', text: '感谢游玩！\n' + next.title + '「' + next.sub + '」还在制作中，敬请期待。' });
      }
      const i = await G.ui.openMenu(c.title + '　完', next && next.run ? ['继续下一章', '选择章节', '返回标题'] : ['返回标题', '选择章节'], { escIndex: 0 });
      if (i === 1) await G.goTitle('chapters');
      else if (i === 0 && next && next.run) await G.playFrom(idx + 1); else await G.goTitle();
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
    if (!G.D) { el.textContent = '缺少 data/data_meta.js：先运行 python3 第五部/tools/build_p5.py'; return; }
    const mobile = window.MobileAssets;
    if (mobile) {
      await mobile.prepareTitle(G);
    } else {
      await G.res.preloadPack('core', (n, total) => { el.textContent = '载入角色与字库：' + n + ' / ' + total; });
      await G.preloadStandRemaster?.();
      // 标题、剧情和训练共用同一套帧；先解码避免首帧露出旧画。
      await window.JOJO_BODY_PREVIEW?.preload();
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
