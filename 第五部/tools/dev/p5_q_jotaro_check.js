// 从正式入口按真实键盘走到承太郎电话对白，再在机场检查新版的两个朝向与动作。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
process.env.NODE_PATH ||= 'D:/CodeWorkSpace/honglou-juan2/node_modules';
require('node:module').Module._initPaths();
const { chromium } = require('playwright');
const output = path.resolve(__dirname, '../../docs/ai/context/20261205-人物Q版核验');

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const server = spawn(process.env.PYTHON || 'python', [path.join(__dirname, 'p5_serve.py'), '--port', '0'], {
    windowsHide: true, env: { ...process.env, PYTHONUTF8: '1' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const url = await new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => reject(new Error('本地服务器启动超时')), 15000);
    server.once('error', reject);
    server.stdout.on('data', bytes => {
      buffer += bytes;
      if (buffer.includes('\n')) { clearTimeout(timer); resolve(JSON.parse(buffer.split('\n')[0]).url); }
    });
  });
  let browser;
  const report = { errors: [] };
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', error => report.errors.push(String(error)));
    await page.goto(url);
    await page.waitForFunction(() => G.booted && G.ui.menu?.t > .4);
    await page.keyboard.press('Enter', { delay: 70 });
    for (let n = 0; n < 140; n++) {
      if (await page.evaluate(() => G.ui.dlg?.who === 'jotaro4')) break;
      if (await page.evaluate(() => !!(G.ui.dlg || G.ui.narr))) await page.keyboard.press('Enter', { delay: 80 });
      await page.waitForTimeout(100);
    }
    await page.waitForFunction(() => G.ui.dlg?.who === 'jotaro4');
    await page.waitForTimeout(1400);
    report.dialogue = await page.evaluate(() => ({ who: G.ui.dlg.who, size: [G.ui.dlg.head.w, G.ui.dlg.head.h] }));
    assert.deepEqual(report.dialogue.size, [34, 34]);
    await page.screenshot({ path: path.join(output, '游戏内_电话对白.png') });
    for (let n = 0; n < 120; n++) {
      if (await page.evaluate(() => G.world.free && G.world.stage?.id === 'airin_pro')) break;
      if (await page.evaluate(() => !!(G.ui.dlg || G.ui.narr))) await page.keyboard.press('Enter', { delay: 80 });
      await page.waitForTimeout(100);
    }
    await page.waitForFunction(() => G.world.free && G.world.stage?.id === 'airin_pro');
    // 这张是正式机场场景的美术检查摆位，电话截图则来自未改动的序章流程。
    report.actor = await page.evaluate(async () => {
      for (const [x, facing, anim] of [[130, 1, 'idle'], [190, -1, 'idle'], [250, 1, 'point']]) {
        const actor = G.S.spawn('jotaro4', x, 162, { id: 'q-review-' + x, facing, anim });
        actor.anim = anim; actor.hold = true; actor.animT = 0; actor.frozen = anim === 'point' ? 1 : 0;
      }
      await G.p5Portraits.load('jotaro4', 'vs');
      await G.p5Portraits.load('jotaro4', 'ultimate');
      return { cell: G.D.chars.jotaro4.cell, pivot: G.D.chars.jotaro4.pivot, top: G.D.chars.jotaro4.top,
        ready: JOJO_BODY_PREVIEW.ready('jotaro4') };
    });
    assert.deepEqual(report.actor.cell, [80, 64]);
    assert.deepEqual(report.actor.pivot, [38, 59]);
    assert(report.actor.ready);
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(output, '游戏内_双朝向与指向动作.png') });
    report.calls = await page.evaluate(() => JOJO_BODY_PREVIEW.calls());
    assert(report.calls['jotaro4:idle']?.flip);
    assert.equal(report.calls['jotaro4:point']?.frame, 1);
    assert.deepEqual(report.errors, []);
    report.ok = true;
    console.log('PASS：正式电话对白头像、80×64 本体、双朝向与指向动作游戏内截图，控制台无异常。');
  } finally {
    fs.writeFileSync(path.join(output, '游戏内检查.json'), JSON.stringify(report, null, 2));
    if (browser) await browser.close();
    server.kill();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
