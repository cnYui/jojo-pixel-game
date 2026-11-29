// 标题 A 的真实键盘、触屏与启动资源验收，截图固定为 1280×720 便于对照设计。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { ROOT, serve } = require('./serve');
const out = path.resolve(process.argv[2] || '第四部/tools/_playtest/title-a/title');
const ready = page => page.waitForFunction(() => window.G && G.booted && G.ui.menu && G.ui.menu.horizontal && G.ui.menu.t > .15);
const checks = [], errors = [];
const names = ['logo_main', 'logo_sub', 'logo_en', 'go', 'emblem', 'env'];
async function key(page, code, idx) {
  await page.keyboard.press(code);
  await page.waitForFunction(i => G.ui.menu && G.ui.menu.idx === i, idx);
}
async function point(page, label) {
  return page.evaluate(label => {
    const m = G.ui.menu, i = m.options.findIndex(s => s.includes(label));
    const xs = Array.from({ length: 640 }, (_, x) => x).filter(x => m.hit({ x, y: 327 }, m) === i);
    if (!xs.length) throw Error('菜单项没有命中区域：' + label);
    const r = G.screen.getBoundingClientRect();
    return { i, x: r.left + xs[Math.floor(xs.length / 2)] * r.width / 640, y: r.top + 327 * r.height / 360 };
  }, label);
}
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const { srv, url } = await serve(), browser = await chromium.launch();
  const observe = page => {
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  };
  try {
    // 与原 PNG 比较字节，既检查预载包归属，也防止构建遗漏或改写素材。
    const vm = require('node:vm'), sandbox = { window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/data_meta.js'), 'utf8'), sandbox);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/img_core.js'), 'utf8'), sandbox);
    for (const name of names) {
      const k = 'ui/title_a/' + name, d = sandbox.window.GAME_DATA;
      assert(d.packKeys.core.includes(k), k);
      assert.deepEqual(Buffer.from(d.img[k].split(',')[1], 'base64'), fs.readFileSync(path.resolve(ROOT, '../assets/ui/title_a', name + '.png')));
    }
    checks.push('六张原始 PNG 字节一致并归属启动 core 包');
    const pc = await browser.newPage({ viewport: { width: 1280, height: 720 } }); observe(pc);
    await pc.goto(url); await ready(pc);
    assert.equal(await pc.evaluate(() => G.ui.menu.horizontal), true);
    assert.deepEqual(await pc.evaluate(() => G.ui.menu.options.slice(0, 5)), ['从序章开始', '选择章节', '操作说明', '发型记录', '设置']);
    await pc.screenshot({ path: path.join(out, 'title-default.png') });
    await key(pc, 'ArrowRight', 1);
    await pc.screenshot({ path: path.join(out, 'title-right.png') });
    await key(pc, 'ArrowLeft', 0); await key(pc, 'ArrowUp', 5); await key(pc, 'ArrowDown', 0);
    checks.push('左右和上下切换、首尾循环、默认及右键截图');
    await pc.keyboard.press('Enter');
    await pc.waitForFunction(() => G.scene.name === 'world' && G.curChapter === 0);
    checks.push('Enter 从默认选项进入序章');
    await pc.evaluate(() => G.goTitle('chapters'));
    await pc.waitForFunction(() => G.ui.menu && /^选择章节/.test(G.ui.menu.title) && G.ui.menu.t > .15);
    assert.equal(await pc.evaluate(() => !!G.ui.menu.horizontal), false);
    await pc.keyboard.press('Escape'); await ready(pc);
    checks.push('章节直达入口及取消返回保留竖排');
    for (const [label, expected] of [['发型记录', '东方仗助 发型记录'], ['操作说明', '操作说明'], ['设置', '设置'], ['成就', '成就']]) {
      const target = await point(pc, label);
      for (let n = 0; n < target.i; n++) await key(pc, 'ArrowRight', n + 1);
      await pc.waitForFunction(i => G.ui.menu && G.ui.menu.idx === i, target.i);
      await pc.keyboard.press('Enter');
      await pc.waitForFunction(s => G.ui.noticeBox ? G.ui.noticeBox.title === s : G.ui.menu && G.ui.menu.title && G.ui.menu.title.startsWith(s), expected);
      if (label === '设置') {
        const before = await pc.evaluate(() => G.settings.reduceFlash);
        await pc.waitForTimeout(150); await pc.keyboard.press('ArrowRight');
        await pc.waitForFunction(v => G.settings.reduceFlash !== v, before);
        assert.equal(await pc.evaluate(() => G.ui.menu.idx), 0);
      }
      await pc.evaluate(() => G.goTitle()); await ready(pc);
    }
    checks.push('发型、说明、设置、成就入口及设置左右调节不变');
    // 使用七项存档菜单检查间距与命中；通关星标由实际绘制调用确认。
    await pc.evaluate(() => { G.store.set('p4-progress', { v: 1, max: 1, last: 1, clear: true }); });
    await pc.reload(); await ready(pc);
    assert.equal(await pc.evaluate(() => G.ui.menu.options[0]), '继续');
    assert.equal(await pc.evaluate(() => G.ui.menu.options.length), 7);
    const coverage = await pc.evaluate(() => {
      const m = G.ui.menu, runs = m.options.map((_, i) => Array.from({ length: 640 }, (_, x) => x).filter(x => m.hit({ x, y: 327 }, m) === i));
      let star = false; const draw = G.f16.draw;
      G.f16.draw = function (g, s) { if (s === '★') star = true; return draw.apply(this, arguments); };
      try { G.scene.drawUI(G.mkCanvas(640, 360).g); } finally { G.f16.draw = draw; }
      return { runs, star };
    });
    assert(coverage.star); assert(coverage.runs.every(xs => xs.length > 0));
    assert(coverage.runs[0][0] >= 4 && coverage.runs[6].at(-1) <= 635);
    await pc.keyboard.press('Enter');
    await pc.waitForFunction(() => G.scene.name === 'world' && G.curChapter === 1);
    checks.push('七项继续菜单命中范围、通关星标、继续进入第1章');
    await pc.evaluate(() => G.goTitle()); await ready(pc);
    const fallback = await pc.evaluate(() => {
      const image = G.image, draw = G.f16.draw; let text = false;
      G.image = k => k.startsWith('ui/title_a/') ? null : image(k);
      G.f16.draw = function (g, s) { if (s === 'JoJo的奇妙冒险　不灭钻石') text = true; return draw.apply(this, arguments); };
      try { G.scene.drawWorld(G.mkCanvas(320, 180).g); G.scene.drawUI(G.mkCanvas(640, 360).g); }
      finally { G.image = image; G.f16.draw = draw; }
      return text;
    });
    assert(fallback); checks.push('标题图片尚未就绪时安全退回文字标题');
    const poses = await pc.evaluate(() => {
      return ['crazyd', 'josuke'].map(cid => {
        const atlas = G.atlas(cid), attempt = atlas._try, cache = atlas._res;
        // 只在测试中模拟 pose 缺失，确认标题仍走引擎现有的 idle 回退。
        atlas._try = function (name) { return name === 'pose' ? null : attempt.apply(this, arguments); };
        atlas._res = new Map();
        try {
          G.scene.drawWorld(G.mkCanvas(320, 180).g);
          return [cid, atlas.resolve('pose').name];
        } finally { atlas._try = attempt; atlas._res = cache; }
      });
    });
    assert.deepEqual(poses, [['crazyd', 'idle'], ['josuke', 'idle']]);
    checks.push('两名角色 pose 缺失时绘制安全退回 idle');
    const phone = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true, isMobile: true }); observe(phone);
    await phone.goto(url + '?touch=1'); await ready(phone);
    const p = await point(phone, '选择章节');
    await phone.touchscreen.tap(p.x, p.y);
    await phone.waitForFunction(i => G.ui.menu && G.ui.menu.horizontal && G.ui.menu.idx === i, p.i);
    await phone.waitForTimeout(150);
    assert.equal(await phone.evaluate(() => G.scene.name), 'title');
    await phone.touchscreen.tap(640, 300); await phone.waitForTimeout(100);
    assert.equal(await phone.evaluate(() => G.ui.menu.idx), p.i);
    await phone.touchscreen.tap(p.x, p.y);
    await phone.waitForFunction(() => G.ui.menu && /^选择章节/.test(G.ui.menu.title));
    checks.push('真实触屏先选中再确认、点空白保留当前菜单');
    // 长继续文案只在选中时显示；不改原 options，入口仍使用原索引。
    await pc.evaluate(() => G.goTitle()); await ready(pc);
    const detail = await pc.evaluate(() => {
      G.ui.menu.options[0] = '继续：第1章　虹村家';
      const seen = [], draw16 = G.f16.draw, draw12 = G.f12.draw;
      G.f16.draw = function (g, s) { seen.push([16, s]); return draw16.apply(this, arguments); };
      G.f12.draw = function (g, s) { seen.push([12, s]); return draw12.apply(this, arguments); };
      try { G.scene.drawUI(G.mkCanvas(640, 360).g); } finally { G.f16.draw = draw16; G.f12.draw = draw12; }
      return seen;
    });
    assert(detail.some(([n, s]) => n === 16 && s === '继续'));
    assert(detail.some(([n, s]) => n === 12 && s === '继续：第1章　虹村家'));
    checks.push('继续长文案缩写与完整说明');
    const file = await browser.newPage(); observe(file);
    await file.goto(pathToFileURL(path.join(ROOT, 'index.html')).href); await ready(file);
    assert.deepEqual(await file.evaluate(ns => ns.filter(n => !G.ready(G.image('ui/title_a/' + n))), names), []);
    checks.push('file:// 离线入口六张标题图均已预载');
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ ok: true, checks, errors }, null, 2));
    console.log('通过', checks.length, '组标题验收；控制台错误 0');
  } finally { await browser.close(); srv.close(); }
})().catch(e => { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ ok: false, checks, errors, failure: String(e.stack) }, null, 2)); console.error(e); process.exitCode = 1; });
