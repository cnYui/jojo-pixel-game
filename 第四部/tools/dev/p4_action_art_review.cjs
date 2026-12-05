// 用游戏自己的画布与 Atlas 贴进真实场景，逐帧对照老图、新图和左右朝向。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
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
    // 两页共用当前战斗元数据，只对照图像包；整章玩法另走真实键盘回归。
    if (process.env.JOJO_ART_BASELINE) {
      // 从指定本地提交读实际旧包，避免把最初的小人误标成上一版换图。
      for (const file of ['body-action-remaster.js', 'body-remaster.js']) {
        const body = execFileSync('git', ['show', `${process.env.JOJO_ART_BASELINE}:第四部/游戏/data/${file}`],
          { cwd: path.resolve(__dirname, '../../..'), maxBuffer: 20 * 1024 * 1024 }).toString('utf8');
        // 数据包和绘制引擎同名，路径必须限定 data，避免旧页失去绘制适配器。
        await baseline.route(`**/data/${file}`, route => route.fulfill({ contentType: 'text/javascript', body }));
      }
    } else {
      await baseline.route('**/body-action-remaster.js', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
    }
    await Promise.all([baseline.goto(url), page.goto(url)]);
    await Promise.all([baseline, page].map(tab => tab.waitForFunction(() => window.G?.booted)));
    await page.screenshot({ path: path.join(output, 'title.png') });
    const contract = tab => tab.evaluate(() => Object.fromEntries(Object.entries(G.D.chars).map(([id, meta]) => {
      const atlas = G.atlas(id);
      return [id, { top: atlas.topPx(), animations: meta.animations, cell: meta.cell, pivot: meta.pivot, bodyW: meta.bodyW, amap: meta.amap }];
    })));
    assert.deepEqual(await contract(page), await contract(baseline), '换图不能改角色判定尺寸、动画行号或时序');
    const available = await page.evaluate(() => Object.keys(window.JOJO_P4_ACTION_ART));
    const ids = process.argv.length > 3 ? process.argv.slice(3) : available;
    assert.ok(ids.length);
    for (const id of ids) assert.ok(available.includes(id), `未登记的替图：${id}`);
    const results = [];
    for (const id of ids) {
      // 选角色实际出场地，避免深色服饰只在中性底上检查。
      const backdrop = id.includes('rohan') ? 'rohan_studio' : id.includes('keicho') ? 'nijimura_hall'
        : id.includes('kosaku') || id === 'kawajiri' ? 'kawajiri_house'
        : id.includes('kira') ? 'street_crossing' : ['starplat', 'jotaro4'].includes(id) ? 'budou_gate' : 'morning_corner';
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
        const atlas = G.atlas(id);
        const expected = [...new Set(Object.keys(atlas.anims).map(name => atlas.resolve(name).name))]
          .filter(name => spec.poses[name]);
        const replaced = Object.keys(calls).filter(key => key.startsWith(id + ':art:')).map(key => key.split(':').at(-1));
        const expectedRaw = Object.fromEntries(Object.entries(atlas.anims).map(([name, row]) => [name, spec.poses[name]]));
        return { portraits: [all.flatMap(head => head || []).length, closeup?.w, vs?.w, cutin?.w],
          expected, replaced, expectedRaw };
      }, id);
      assert.deepEqual(titleAndPortraits.replaced.sort(), titleAndPortraits.expected.sort(), id);
      assert.equal(Object.values(titleAndPortraits.expectedRaw).filter(Boolean).length + current.legacyActions, current.actions, id);
      results.push({ id, ...titleAndPortraits, frames: current.count });
    }
    const training = [];
    for (const [actor, steps] of [['josuke', []], ['jotaro4', ['ArrowDown']], ['okuyasu', ['ArrowRight']], ['koichi', ['ArrowRight', 'ArrowRight']]]) {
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
      await page.waitForFunction(id => JOJO_BODY_PREVIEW.ready(id) && !G.ui.blocking(), actor);
      const movement = [];
      for (const [key, flip] of [['ArrowLeft', true], ['ArrowRight', false]]) {
        const start = await page.evaluate(() => G.world.player.x);
        await page.keyboard.down(key);
        await page.waitForTimeout(180);
        await page.screenshot({ path: path.join(output, `training-${actor}-walk-${flip ? 'left' : 'right'}.png`) });
        await page.keyboard.up(key);
        const state = await page.evaluate(id => ({ x: G.world.player.x, call: JOJO_BODY_PREVIEW.calls()[id + ':walk'] }), actor);
        assert.ok(Math.abs(state.x - start) > 1);
        assert.equal(state.call.flip, flip);
        movement.push(state);
      }
      await page.keyboard.press('KeyK');
      await page.waitForFunction(id => !!JOJO_BODY_PREVIEW.calls()[id + ':dodge'], actor);
      await page.screenshot({ path: path.join(output, `training-${actor}-dodge.png`) });
      await page.evaluate(() => { window.previousQFight = G.world.fight; });
      await page.keyboard.press('KeyR');
      await page.waitForFunction(() => G.world.fight !== window.previousQFight && !G.ui.blocking());
      await page.keyboard.press('KeyJ');
      await page.waitForFunction(() => G.world.fight.data.hits > 0);
      await page.screenshot({ path: path.join(output, `training-${actor}.png`) });
      await page.keyboard.press('KeyU');
      await page.waitForFunction(id => G.uifx.cut?.cid === id && G.uifx.cut.t > .22, actor);
      assert.equal(await page.evaluate(() => G.uifx.cut.hd?.remastered), true);
      await page.screenshot({ path: path.join(output, `training-${actor}-cutin.png`) });
      await page.waitForFunction(() => !G.uifx.cut && G.world.combat);
      training.push({ ...await page.evaluate(() => ({ id: G.world.fight.id, leader: G.world.player.cid,
        hits: G.world.fight.data.hits, stage: G.world.stage.id, combat: G.world.combat })), movement });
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
    const art = window.JOJO_P4_ACTION_ART?.[id];
    const spec = art?.source ? window.JOJO_P4_ACTION_ART[art.source] : art;
    const raw = new G.Atlas(`art-review/${id}`, { image: spec ? `body-action/${art.source || id}` : atlas.key,
      cell: spec?.cell || [atlas.cw, atlas.ch], pivot: spec?.pivot || [atlas.px, atlas.py], animations: atlas.anims }, 'char');
    const oldRaw = new G.Atlas(`art-review-legacy/${id}`, { image: atlas.key,
      cell: [atlas.cw, atlas.ch], pivot: [atlas.px, atlas.py], animations: atlas.anims }, 'char');
    const oldLogical = new G.Atlas(`art-review-logical/${id}`, atlas.m, 'char');
    await G.res.preloadKeys([raw.key, oldRaw.key]);
    const scale = spec ? atlas.topPx() / spec.heightPx : 1;
    const entries = Object.entries(atlas.anims);
    const maxFrames = Math.max(...entries.map(([, row]) => row.frames));
    const cellW = 240, cellH = 103;
    const out = G.mkCanvas(104 + cellW * maxFrames, cellH * entries.length + 22);
    const ctx = out.g;
    ctx.fillStyle = '#171522'; ctx.fillRect(0, 0, out.width, out.height);
    ctx.fillStyle = '#fff'; ctx.font = '12px monospace'; ctx.fillText(`${id} / ${isNew ? 'new' : 'old'} / ${backdrop} / R-L`, 8, 15);
    const tile = G.mkCanvas(120, 48);
    const worldY = G.D.bg[backdrop].ground;
    let count = 0, legacyActions = 0;
    entries.forEach(([name, row], index) => {
      const hasReplacement = !!spec?.poses[name];
      const display = hasReplacement ? raw : oldRaw;
      const displayScale = hasReplacement ? scale : 1;
      if (!hasReplacement) legacyActions++;
      const y = 22 + index * cellH;
      ctx.fillText(`${String(row.row).padStart(2, '0')} ${name}`, 7, y + 35);
      for (let frame = 0; frame < row.frames; frame++) {
        const x = 104 + frame * cellW;
        tile.g.drawImage(background, 94, worldY - 42, 120, 48, 0, 0, 120, 48);
        tile.g.fillStyle = '#e7c087'; tile.g.fillRect(0, 42, 120, 1);
        // 同一脚点分别画左右；保持原实机 1×，放大只用于查看像素边缘。
        // 画原始声明行，否则如吉良的 punch 会被正常逻辑重定向为 point，漏审真正的出拳帧。
        display.draw(tile.g, name, frame, 25, 42, { scale: displayScale });
        display.draw(tile.g, name, frame, 95, 42, { scale: displayScale, flip: true });
        const visible = G.mkCanvas(240, 160);
        display.draw(visible.g, name, frame, 100, 100, { scale: displayScale });
        if (!visible.g.getImageData(0, 0, visible.width, visible.height).data.some(value => value)) {
          throw new Error(`${id}/${name}/${frame} 的对比帧没有实际人物像素`);
        }
        if (isNew && frame === 0) {
          const probe = G.mkCanvas(80, 64);
          atlas.draw(probe.g, name, frame, 38, 59, { scale: 1 });
        }
        if (isNew && !spec.poses[atlas.resolve(name).name]) {
          // 旧动作必须仍走原图，包括运行时别名、左右镜像和程序绘制的像素特效。
          for (const flip of [false, true]) {
            const original = G.mkCanvas(80, 64), actual = G.mkCanvas(80, 64);
            oldLogical.draw(original.g, name, frame, 38, 59, { flip });
            atlas.draw(actual.g, name, frame, 38, 59, { flip });
            const before = original.g.getImageData(0, 0, 80, 64).data;
            const after = actual.g.getImageData(0, 0, 80, 64).data;
            const beforePix = oldLogical.pix(name, frame, flip);
            const afterPix = atlas.pix(name, frame, flip);
            if (!before.some(Boolean) || !before.every((value, i) => value === after[i])
                || !beforePix?.u32 || !afterPix?.u32 || beforePix.u32.length !== afterPix.u32.length
                || !beforePix.u32.every((value, i) => value === afterPix.u32[i])) {
              throw new Error(`${id}/${name}/${frame}/${flip} 的原图变化`);
            }
          }
        }
        ctx.drawImage(tile, x, y, cellW, 96);
        ctx.fillText(String(frame), x + 4, y + 92);
        count++;
      }
    });
    return { count, actions: entries.length, legacyActions, image: out.toDataURL() };
  }, { id, backdrop, isNew });
}

review().catch(error => { console.error(error); process.exitCode = 1; });
