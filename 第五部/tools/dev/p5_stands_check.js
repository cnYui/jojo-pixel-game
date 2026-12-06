// 替身动画页面检查：用真实游戏页面把每个替身图集的每个动作、每一帧、左右两个朝向都画一遍，
// 查控制台报错、请求失败、空帧，核对自然站立 / 三段普攻 / 连打 / 终结行齐全，并把总览图存到 _out/stands。
// 用法：node 第五部/tools/dev/p5_stands_check.js [--only id,id] [--shots 目录]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
process.env.NODE_PATH = process.env.NODE_PATH || 'D:/CodeWorkSpace/honglou-juan2/node_modules';
require('node:module').Module._initPaths();
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const only = opt('--only') ? opt('--only').split(',') : null;
const out = path.resolve(opt('--shots') || path.join(__dirname, '_out/stands'));
// 近战人形替身必须有的行；机关型替身只要求 idle
const MELEE_ROWS = ['idle', 'box_jab', 'box_cross', 'box_upper', 'box_finish', 'box_rush'];

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const errors = [], requests = [];
  const server = spawn(process.env.PYTHON || 'python', [path.join(__dirname, 'p5_serve.py'), '--port', '0'], {
    env: { ...process.env, PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const url = await new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => reject(new Error('本地服务器启动超时')), 15000);
    server.stdout.on('data', data => {
      buffer += data.toString();
      if (!buffer.includes('\n')) return;
      clearTimeout(timer);
      try { resolve(JSON.parse(buffer.split('\n')[0]).url); } catch (error) { reject(error); }
    });
  });
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', error => errors.push(error.stack || error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('requestfailed', request => requests.push(request.url() + ' ' + request.failure()?.errorText));
    page.on('response', response => { if (response.status() >= 400) requests.push(`${response.status()} ${response.url()}`); });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.G?.booted && G.scene?.name === 'title' && G.ui.menu?.t > .4);
    const result = await page.evaluate(({ only, MELEE_ROWS }) => {
      const failures = [], sheets = {};
      for (const [id, stand] of Object.entries(G.D.stands)) {
        if (only && !only.includes(id)) continue;
        const atlas = G.atlas(id);
        if (!atlas) { failures.push(id + ' 无图集'); continue; }
        const names = Object.keys(atlas.anims);
        const melee = names.includes('box_jab');
        if (melee) for (const row of MELEE_ROWS) if (!names.includes(row)) failures.push(`${id} 缺行 ${row}`);
        const cell = G.D.chars[id].cell, W = cell[0] * 2, H = cell[1] * 2;
        const columns = Math.max(...names.map(n => atlas.anims[n].frames));
        const sheet = G.mkCanvas(W * columns, H * names.length, true);
        names.forEach((name, row) => {
          const info = atlas.anims[name];
          for (let frame = 0; frame < info.frames; frame++) for (const flip of [false, true]) {
            const canvas = G.mkCanvas(W, H, true);
            atlas.draw(canvas.g, name, frame, cell[0] * (flip ? .55 : .45) * 2 / 2 + (flip ? W / 2 - cell[0] / 2 : 0), H - 4, { flip });
            const data = canvas.g.getImageData(0, 0, W, H).data;
            let any = false;
            for (let i = 3; i < data.length; i += 4) if (data[i]) { any = true; break; }
            if (!any) failures.push(`${id}:${name}:${frame}:${flip ? '左' : '右'} 空帧`);
            if (!flip) sheet.g.drawImage(canvas.c || canvas.canvas || canvas, frame * W, row * H);
          }
        });
        // 实际替身对象：召唤后依次做每个近战动作，动作结束要能回到 idle，不报错
        if (melee) {
          const owner = { x: 100, y: 120, z: 0, facing: 1, scale: 1, ownT: 0, slowK: 1, stopT: 0, visible: true, topPx: () => 30, atk: null, atkT: 0 };
          const st = new G.Stand(owner, id, {});
          st.summon({ dur: .05 });
          for (let i = 0; i < 6; i++) st.update(.05);
          for (const pose of ['box_jab', 'box_cross', 'box_upper', 'box_finish', 'box_rush', 'block', 'hurt', 'pose']) {
            st.act(pose, { dur: .3 });
            for (let i = 0; i < 24; i++) { st.update(1 / 60); st.frame(); }
            const g = G.mkCanvas(240, 160, true).g;
            st.draw(g, 0, 0);
          }
        }
        sheets[id] = sheet.c ? sheet.c.toDataURL() : (sheet.canvas || sheet).toDataURL();
      }
      return { failures, sheets };
    }, { only, MELEE_ROWS });
    for (const [id, data] of Object.entries(result.sheets)) {
      fs.writeFileSync(path.join(out, id + '.png'), Buffer.from(data.split(',')[1], 'base64'));
    }
    const report = { ok: !result.failures.length && !errors.length && !requests.length,
      stands: Object.keys(result.sheets), failures: result.failures, errors, requests };
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
    console.log(JSON.stringify(report));
    assert.deepEqual(result.failures, []);
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch(error => { console.error(error); process.exit(1); });
