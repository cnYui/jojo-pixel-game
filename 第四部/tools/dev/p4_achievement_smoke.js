// 从游戏入口检查旧存档识别、成就分页、键盘与触屏返回。使用独立浏览器上下文。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { ROOT, serve } = require('./serve');

const out = path.resolve(process.argv[2] || 'tools/_playtest/p4-achievement-smoke');
const ready = page => page.waitForFunction(() => window.G && G.booted && G.ui.menu && G.ui.menu.t > .15);

async function seen(page, expected) {
  await page.waitForFunction(s => G.ui.menu && G.ui.menu.title === s && G.ui.menu.t > .15, expected);
}

async function tap(page, label) {
  const point = await page.evaluate(s => {
    const m = G.ui.menu, row = m.options.findIndex(option => option.includes(s));
    if (row < 0) throw new Error('找不到菜单项目：' + s);
    const area = G.screen.getBoundingClientRect();
    if (m.horizontal) {
      const xs = Array.from({ length: 640 }, (_, x) => x).filter(x => m.hit({ x, y: 327 }, m) === row);
      return [area.left + xs[Math.floor(xs.length / 2)] * area.width / G.UW,
        area.top + 327 * area.height / G.UH, m.idx !== row];
    }
    const position = G.ui.menuLayout(m);
    return [area.left + (position.x + position.w / 2) * area.width / G.UW,
      area.top + (position.oy + row * 26 + 7) * area.height / G.UH];
  }, label);
  await page.touchscreen.tap(point[0], point[1]);
  // 标题横排先选中再确认，成就页等竖排仍然只点一次。
  if (point[2]) { await page.waitForTimeout(100); await page.touchscreen.tap(point[0], point[1]); }
}

async function seed(context, entries) {
  await context.addInitScript(values => {
    if (sessionStorage.getItem('p4-achievement-smoke-seeded')) return;
    for (const [key, value] of Object.entries(values)) localStorage.setItem('jojo-' + key, JSON.stringify(value));
    sessionStorage.setItem('p4-achievement-smoke-seeded', 'true');
  }, entries);
}

async function check(page, ids, label) {
  const state = await page.evaluate(() => ({
    ids: (G.store.get('p4-ach', null) || {}).unlocked || [],
    label: G.ui.menu.options.find(option => option.startsWith('成就')),
    p3: G.store.get('ach', null),
  }));
  assert.deepEqual(state.ids.slice().sort(), ids.slice().sort());
  assert.equal(state.label, label);
  return state.p3;
}

(async () => {
  const { srv, url } = await serve();
  const browser = await chromium.launch();
  const errors = [];
  const observe = page => {
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  };
  fs.mkdirSync(out, { recursive: true });
  try {
    const oldP3 = { v: 1, got: { ch_final: 10 } };
    const oldProgress = { v: 1, max: 12, last: 12, clear: false };
    const keyboard = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await seed(keyboard, { 'p4-progress': oldProgress, ach: oldP3, 'p4-hair': [1, 2], 'p4-ach': { v: 1, unlocked: [false, 'unknown'] } });
    const pc = await keyboard.newPage();
    observe(pc);
    await pc.goto(url);
    await ready(pc);
    assert.deepEqual(await check(pc, [false, 'unknown'], '成就　0 / 27'), oldP3);
    assert.deepEqual(await pc.evaluate(() => G.store.get('p4-progress', null)), oldProgress);
    await pc.keyboard.press('ArrowUp');
    await pc.keyboard.press('Enter');
    await seen(pc, '成就　0 / 27');
    await pc.screenshot({ path: path.join(out, '01-keyboard-categories.png') });
    await pc.keyboard.press('Enter');
    await seen(pc, '剧情　0 / 13');
    await pc.keyboard.press('Enter');
    await seen(pc, '仗助登场');
    assert.deepEqual(await pc.evaluate(() => G.ui.menu.body), ['未解锁', '完成序章「杜王町」的剧情。']);
    await pc.screenshot({ path: path.join(out, '02-keyboard-detail.png') });
    for (const pageName of ['剧情　0 / 13', '成就　0 / 27', null]) {
      await pc.keyboard.press('Escape');
      await seen(pc, pageName);
    }
    await pc.keyboard.press('ArrowDown');
    await pc.keyboard.press('Enter');
    await pc.waitForFunction(() => G.scene.name === 'world' && G.world.stage && !G.uifx.chapter);
    await pc.keyboard.press('Escape');
    await seen(pc, '暂停');
    await pc.keyboard.press('ArrowUp');
    await pc.waitForFunction(() => G.ui.menu && G.ui.menu.idx === G.ui.menu.options.length - 1);
    await pc.keyboard.press('ArrowUp');
    await pc.keyboard.press('Enter');
    await seen(pc, '成就　0 / 27');
    await pc.keyboard.press('Escape');
    await seen(pc, '暂停');
    await pc.keyboard.press('Escape');
    await pc.waitForFunction(() => G.scene.name === 'world' && !G.ui.menu && !G.scene.frozen);
    await keyboard.close();

    const mobile = await browser.newContext({ viewport: { width: 960, height: 540 }, isMobile: true, hasTouch: true });
    await seed(mobile, { 'p4-progress': { ...oldProgress, clear: true }, 'p4-hair': [1, 2, 3] });
    const phone = await mobile.newPage();
    observe(phone);
    await phone.goto(url + '?touch=1');
    await ready(phone);
    await check(phone, ['chapter_final', 'hair'], '成就　2 / 27');
    await tap(phone, '成就');
    await seen(phone, '成就　2 / 27');
    await tap(phone, '剧情');
    await seen(phone, '剧情　1 / 13');
    await tap(phone, '上一页');
    await phone.waitForFunction(() => G.ui.menu && G.ui.menu.note === '第 4 / 4 页' && G.ui.menu.t > .15);
    await tap(phone, '钻石是不会碎的');
    await seen(phone, '钻石是不会碎的');
    assert.equal(await phone.evaluate(() => G.ui.menu.body[0]), '已解锁');
    await phone.screenshot({ path: path.join(out, '03-touch-detail.png') });
    for (const pageName of ['剧情　1 / 13', '成就　2 / 27', null]) {
      await tap(phone, '返回');
      await seen(phone, pageName);
    }
    await phone.reload();
    await ready(phone);
    await check(phone, ['chapter_final', 'hair'], '成就　2 / 27');
    await mobile.close();

    const offline = await browser.newPage();
    observe(offline);
    await offline.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
    await ready(offline);
    await check(offline, [], '成就　0 / 27');
    assert.deepEqual(errors, []);
    console.log('通过 旧档、跨部隔离、键盘、模拟触屏、分页、刷新和本地文件入口');
  } finally {
    await browser.close();
    srv.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
