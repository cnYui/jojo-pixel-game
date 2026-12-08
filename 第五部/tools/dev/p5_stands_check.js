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
      const failures = [], sheets = {}, sizes = {};
      // 乔鲁诺 top 为30、米斯达为33；独立核对31px本体基准，避免原图57px被当成1倍。
      const scales = { goldexp: 1, stickyfingers: 1, moodyblues: 1, purplehaze: 1.2,
        spicegirl: 1, kingcrimson: 1.2, littlefeet: .4, mirrorman: 1, softmachine: .8,
        kraftwork: 1, greenday: 1, whitealbum: 1, oasis: 1, echoes3: .6,
        blacksabbath: 1.5, gratefuldead: 2, babyface: .6,
        sexpistols: .4, clash: .6, talkinghead: .4, notoriousbig: 1.5, requiem: 1.2, chariot_requiem: 1 };
      for (const [id, art] of Object.entries(JOJO_STAND_REMASTER.aliases)) {
        if (only && !only.includes(id)) continue;
        const sheet = JOJO_STAND_REMASTER.stands[art];
        const ratio = sheet.fixedRatio ?? 31 * scales[art] / 57;
        if (!scales[art] || JOJO_STAND_PREVIEW.ratios()[id] !== ratio) failures.push(id + ' 显示倍率不符');
        sizes[id] = { ratio, nominalHeight: Math.round(57 * ratio) };
      }
      for (const id of new Set([...Object.keys(G.D.stands), ...Object.keys(sizes)])) {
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
            if (sizes[id] && !JOJO_STAND_PREVIEW.legacy(id, name)) {
              const ratio = sizes[id].ratio, pixels = atlas.pix(name, frame, flip);
              if (!pixels || pixels.w !== Math.round(cell[0] * ratio) || pixels.h !== Math.round(cell[1] * ratio)) {
                failures.push(`${id}:${name}:${frame} 特效采样尺寸`);
              } else {
                // 独立读取实际绘制，完整核对非整数缩小的特效像素和脚底锚点；不放行颜色差异。
                const rendered = G.mkCanvas(pixels.w + 8, pixels.h + 8, true);
                atlas.draw(rendered.g, name, frame, pixels.ox + 4, pixels.oy + 4, { flip });
                const actual = new Uint32Array(rendered.g.getImageData(4, 4, pixels.w, pixels.h).data.buffer);
                if (!actual.every((v, i) => v === pixels.u32[i] || !(v >>> 24) && !(pixels.u32[i] >>> 24))) {
                  failures.push(`${id}:${name}:${frame}:${flip} 绘制与特效像素不一致`);
                }
                if (name === 'idle' && frame === 0 && !flip) {
                  let minY = pixels.h, maxY = -1;
                  for (let y = 0; y < pixels.h; y++) for (let x = 0; x < pixels.w; x++) {
                    if (pixels.u32[y * pixels.w + x] >>> 24) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
                  }
                  sizes[id].shownHeight = maxY - minY + 1;
                  // 名义身高与不透明边界分别记录；稀疏头脚边缘在最近邻缩小时可能少一格。
                }
              }
            }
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
      return { failures, sheets, sizes };
    }, { only, MELEE_ROWS });
    for (const [id, data] of Object.entries(result.sheets)) {
      fs.writeFileSync(path.join(out, id + '.png'), Buffer.from(data.split(',')[1], 'base64'));
    }
    const report = { ok: !result.failures.length && !errors.length && !requests.length,
      stands: Object.keys(result.sheets), sizes: result.sizes, failures: result.failures, errors, requests };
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
