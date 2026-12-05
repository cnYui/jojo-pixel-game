// 用游戏自己的画布与 Atlas 贴进真实场景，逐帧对照老图、新图和左右朝向。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('./serve');

const output = path.resolve(process.argv[2] || path.join(__dirname, '_out/action-art'));
fs.mkdirSync(output, { recursive: true });

async function review() {
  const { srv, url } = await serve();
  let browser;
  try {
    browser = await chromium.launch();
    const baseline = await browser.newPage();
    const page = await browser.newPage({ viewport: { width: 1040, height: 720 } });
    const errors = [];
    for (const tab of [baseline, page]) tab.on('pageerror', error => errors.push(error.message));
    // 旧页面只跳过新图脚本，仍用同一构建的战斗元数据，便于比较而不是替代原版通关回归。
    await baseline.route('**/body-action-remaster.js', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
    await Promise.all([baseline.goto(url), page.goto(url)]);
    await Promise.all([baseline, page].map(tab => tab.waitForFunction(() => window.G?.booted)));
    await page.screenshot({ path: path.join(output, 'title.png') });
    const contract = tab => tab.evaluate(() => Object.fromEntries(Object.entries(G.D.chars).map(([id, meta]) => {
      const atlas = G.atlas(id);
      return [id, { top: atlas.topPx(), animations: meta.animations, cell: meta.cell, pivot: meta.pivot, bodyW: meta.bodyW, amap: meta.amap }];
    })));
    assert.deepEqual(await contract(page), await contract(baseline), '换图不能改角色判定尺寸、动画行号或时序');
    const ids = await page.evaluate(() => Object.keys(window.JOJO_P4_ACTION_ART));
    assert.ok(ids.length);
    const results = [];
    for (const id of ids) {
      const backdrop = ['starplat', 'jotaro4'].includes(id) ? 'budou_gate' : 'morning_corner';
      const legacy = await drawSheet(baseline, id, backdrop, false);
      const current = await drawSheet(page, id, backdrop, true);
      assert.equal(current.count, legacy.count);
      const images = await page.evaluate(async ({ oldImage, newImage }) => {
        const sources = await Promise.all([oldImage, newImage].map(async src => {
          const image = new Image(); image.src = src; await image.decode(); return image;
        }));
        const canvas = G.mkCanvas(sources[0].width + sources[1].width, sources[0].height);
        canvas.g.drawImage(sources[0], 0, 0);
        canvas.g.drawImage(sources[1], sources[0].width, 0);
        return canvas.toDataURL();
      }, { oldImage: legacy.image, newImage: current.image });
      fs.writeFileSync(path.join(output, `${id}-frames.png`), Buffer.from(images.split(',')[1], 'base64'));
      const titleAndPortraits = await page.evaluate(id => {
        const asset = window.JOJO_P4_ACTION_ART[id];
        const spec = window.JOJO_P4_ACTION_ART[asset.source] || asset;
        const all = Object.keys(spec.heads || {}).map(name => G.head(id, name));
        const closeup = G.remasteredPortrait(id, 'closeup');
        const vs = G.remasteredPortrait(id, 'vs');
        const cutin = G.remasteredPortrait(id, 'cutin');
        const calls = window.JOJO_BODY_PREVIEW.calls();
        return { portraits: [all.flatMap(head => head || []).length, closeup?.w, vs?.w, cutin?.w],
          replaced: Object.keys(calls).filter(key => key.startsWith(id + ':art:')).length };
      }, id);
      assert.equal(titleAndPortraits.replaced, current.actions);
      results.push({ id, ...titleAndPortraits, frames: current.count });
    }
    const training = [];
    for (const [actor, steps] of [['jotaro4', ['ArrowDown']], ['okuyasu', ['ArrowRight']], ['koichi', ['ArrowRight', 'ArrowRight']]]) {
      if (!ids.includes(actor)) continue;
      await page.goto(url);
      await page.waitForFunction(() => window.G?.booted);
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => G.ui.menu.idx === 1);
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => G.ui.menu.options[G.ui.menu.idx] === '训练场');
      await page.waitForFunction(() => !G.input.okLocked());
      await page.keyboard.press('Enter', { delay: 35 });
      await page.waitForFunction(() => document.body.classList.contains('p4-mode-select'));
      for (const key of steps) await page.keyboard.press(key, { delay: 35 });
      await page.keyboard.press('Enter', { delay: 35 });
      await page.waitForFunction(id => G.world.fight?.id === 'p4_training' && G.world.player?.cid === id, actor);
      await page.keyboard.press('KeyJ');
      await page.waitForFunction(() => G.world.fight.data.hits > 0);
      await page.screenshot({ path: path.join(output, `training-${actor}.png`) });
      await page.keyboard.press('KeyU');
      await page.waitForFunction(id => G.uifx.cut?.cid === id && G.uifx.cut.t > .22, actor);
      assert.equal(await page.evaluate(() => G.uifx.cut.hd?.remastered), true);
      await page.screenshot({ path: path.join(output, `training-${actor}-cutin.png`) });
      await page.waitForFunction(() => !G.uifx.cut && G.world.combat);
      training.push(await page.evaluate(() => ({ id: G.world.fight.id, leader: G.world.player.cid,
        hits: G.world.fight.data.hits, stage: G.world.stage.id, combat: G.world.combat })));
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({ results, training, errors }, null, 2));
    console.log(JSON.stringify({ results, training, errors }));
  } finally {
    await browser?.close();
    srv.close();
  }
}

function drawSheet(tab, id, backdrop, isNew) {
  return tab.evaluate(async ({ id, backdrop, isNew }) => {
    await G.res.loadBg(backdrop);
    const background = G.mkCanvas(320, 180);
    new G.Background(G.D.bg[backdrop]).draw(background.g, 0, 0, { t: 0, actors: [], props: [] });
    const atlas = G.atlas(id);
    const entries = Object.entries(atlas.anims);
    const maxFrames = Math.max(...entries.map(([, row]) => row.frames));
    const cellW = 240, cellH = 103;
    const out = G.mkCanvas(104 + cellW * maxFrames, cellH * entries.length + 22);
    const ctx = out.g;
    ctx.fillStyle = '#171522'; ctx.fillRect(0, 0, out.width, out.height);
    ctx.fillStyle = '#fff'; ctx.font = '12px monospace'; ctx.fillText(`${id} / ${isNew ? 'new' : 'old'} / ${backdrop} / R-L`, 8, 15);
    const tile = G.mkCanvas(120, 48);
    const worldY = G.D.bg[backdrop].ground;
    let count = 0;
    entries.forEach(([name, row], index) => {
      const y = 22 + index * cellH;
      ctx.fillText(`${String(row.row).padStart(2, '0')} ${name}`, 7, y + 35);
      for (let frame = 0; frame < row.frames; frame++) {
        const x = 104 + frame * cellW;
        tile.g.drawImage(background, 94, worldY - 42, 120, 48, 0, 0, 120, 48);
        tile.g.fillStyle = '#e7c087'; tile.g.fillRect(0, 42, 120, 1);
        // 同一脚点分别画左右；保持原实机 1×，放大只用于查看像素边缘。
        atlas.draw(tile.g, name, frame, 25, 42, { scale: 1 });
        atlas.draw(tile.g, name, frame, 95, 42, { scale: 1, flip: true });
        ctx.drawImage(tile, x, y, cellW, 96);
        ctx.fillText(String(frame), x + 4, y + 92);
        count++;
      }
    });
    return { count, actions: entries.length, image: out.toDataURL() };
  }, { id, backdrop, isNew });
}

review().catch(error => { console.error(error); process.exitCode = 1; });
