// 从正式标题进入训练，按真实键盘核对试招、对练、复位和返回选人。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..');
const out = path.join(root, 'tools/_playtest/merge345');
(async () => {
  const browser = await chromium.launch();
  const errors = [], checks = [];
  let page;
  try {
    page = await browser.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
    await page.waitForFunction(() => G.booted && G.ui.menu?.t > .3);
    const menu = await page.evaluate(() => ({idx:G.ui.menu.idx, items:G.ui.menu.options}));
    for (let i = menu.idx; i < menu.items.indexOf('训练场'); i++) await page.keyboard.press('ArrowRight', {delay:150});
    await page.keyboard.press('Enter', {delay:150});
    await page.waitForFunction(() => document.body.classList.contains('practice-selection'));
    await page.keyboard.press('Enter', {delay:150});
    await page.waitForFunction(() => G.world.fight?.spec.practice === 'jotaro' && !G.S.busy && !G.world.cine && G.world.combat && G.world.fight.t > .5);
    checks.push('正式标题与选人进入训练'); console.log(checks.at(-1));
    await page.keyboard.press('j', {delay:150});
    await page.waitForFunction(() => G.world.fight.data.hits > 0);
    checks.push('普攻实际命中'); console.log(checks.at(-1));
    // 等普攻收招后再发 U，避免把输入落在不可取消帧而误报未触发。
    await page.waitForFunction(() => !G.world.player.atk && G.world.player.state === 'idle');
    await page.keyboard.press('u', {delay:150});
    await page.waitForFunction(() => !!G.world.cine || G.world.player.state === 'special');
    await page.waitForFunction(() => !G.world.cine && G.world.player.state !== 'special');
    checks.push('必杀触发与收尾'); console.log(checks.at(-1));
    await page.keyboard.press('t', {delay:150});
    await page.waitForFunction(() => G.world.fight.data.moving);
    checks.push('T 对练'); console.log(checks.at(-1));
    await page.keyboard.press('r', {delay:150});
    await page.waitForFunction(() => G.world.fight?.spec.practice === 'jotaro' && !G.S.busy && !G.world.cine && !G.world.fight.data.moving);
    checks.push('R 复位'); console.log(checks.at(-1));
    await page.keyboard.press('q', {delay:150});
    await page.waitForFunction(() => document.body.classList.contains('practice-selection'));
    checks.push('Q 返回选人'); console.log(checks.at(-1));
    const snapshot = await page.evaluate(() => G.dbg.snapshot());
    assert.deepEqual(snapshot.fallbacks, []);
    assert.deepEqual(errors, []);
    await page.screenshot({path:path.join(out, 'p3-training.png')});
    fs.writeFileSync(path.join(out, 'p3-training.json'), JSON.stringify({ok:true, checks, errors}, null, 2));
  } catch (error) {
    const state = page && await page.evaluate(() => G.dbg.snapshot()).catch(() => null);
    fs.writeFileSync(path.join(out, 'p3-training-failure.json'), JSON.stringify({checks, errors, failure:String(error), state}, null, 2));
    throw error;
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
