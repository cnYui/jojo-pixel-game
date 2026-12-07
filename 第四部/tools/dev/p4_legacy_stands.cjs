// 保护未交接的旧资源；仅允许明确清单中的替身及头像换图，其余仍逐像素核对。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { serve } = require('./serve');
const root = path.resolve(__dirname, '../../..');
const acceptedDir = path.join(root, '第四部/assets/accepted_p4');
const acceptedFronts = new Set(JSON.parse(fs.readFileSync(path.join(acceptedDir, 'manifest.json'), 'utf8')).items
  .filter(item => item.scope !== 'side').map(item => item.id));
const hasTheHand = acceptedFronts.has('thehand');
function acceptedHeads(id, expected) {
  const file = path.join(acceptedDir, id, 'heads-meta.fragment.json');
  if (fs.existsSync(file)) Object.assign(expected, JSON.parse(fs.readFileSync(file, 'utf8')));
  return expected;
}
const out = path.resolve(process.argv[2] || path.join(__dirname, '_out/legacy-stands/visual'));
const report = { checks: [], pixels: [], training: [], errors: [] };
fs.mkdirSync(out, { recursive: true });
const history = (ref, file) => execFileSync('git', ['show', `${ref}:${file}`], { cwd: root, maxBuffer: 64 * 1024 * 1024 }).toString();
function load(sources) {
  const window = {};
  for (const source of sources) vm.runInNewContext(source, { window });
  return window;
}
function check(name, fn) { fn(); report.checks.push(name); console.log('通过', name); }

(async () => {
  const legacy = load(['data_meta', 'img_core'].map(name => history('b65a264', `第四部/游戏/data/${name}.js`))).GAME_DATA;
  const current = load(['data_meta', 'img_core', 'body-remaster', 'body-action-remaster', 'portrait-remaster']
    .map(name => fs.readFileSync(path.join(root, '第四部/游戏/data', `${name}.js`), 'utf8')));
  const before = load(['data_meta', 'body-action-remaster'].map(name => history('3579abd', `第四部/游戏/data/${name}.js`)));
  const data = current.GAME_DATA;
  const approved = load(['data_meta', 'img_core'].map(name => fs.readFileSync(path.join(root, 'data', `${name}.js`), 'utf8'))).GAME_DATA;
  const stands = Object.keys(data.chars).filter(id => data.chars[id].kind === 'stand' || data.stands[id]);
  check('底层替身图集保持历史旧版，仅按明确交接字段更新头像', () => {
    assert.equal(stands.length, 24);
    for (const id of stands) {
      const expected = { ...legacy.chars[id], name: legacy.chars[id].name.replace('（占位）', '') };
      if (id === 'starplat') {
        // 只迁移图集布局；旧招式 punch2 仍取 punch，头像与 top 保留第四部原值。
        for (const key of ['cell', 'pivot', 'animations']) expected[key] = approved.chars[id][key];
        expected.amap = { ...approved.chars[id].amap, ...expected.amap };
      }
      assert.deepEqual(JSON.parse(JSON.stringify(data.chars[id])), JSON.parse(JSON.stringify(acceptedHeads(id, expected))), id);
      const meta = legacy.chars[id];
      for (const key of [meta.image, ...Object.values(meta.heads || {}).flat()]) {
        assert.equal(data.img[key], id === 'starplat' && key === meta.image ? approved.img[key] : legacy.img[key], key);
      }
    }
  });
  check('人物本体逻辑不变，替身仅允许明确交接的独立头像', () => {
    for (const [id, meta] of Object.entries(data.chars).filter(([id]) => !stands.includes(id))) {
      assert.deepEqual(JSON.parse(JSON.stringify(meta)), JSON.parse(JSON.stringify(acceptedHeads(id, { ...before.GAME_DATA.chars[id], name: before.GAME_DATA.chars[id].name.replace('（占位）', '') }))), id);
    }
    assert(stands.every(id => !current.JOJO_P4_ACTION_ART[id] && !current.JOJO_BODY_REMASTER.actors[id]));
    assert(stands.every(id => !data.packs['portrait_' + id] && !!data.portraitRemaster.actors[id]?.inline === acceptedFronts.has(id)));
  });

  const { srv, url } = await serve();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
  try {
    await page.goto(url);
    await page.waitForFunction(() => G.booted && G.ui.menu?.t > .3);
    report.finalBoxing = await page.evaluate(() => {
      // 终章两套旧图各接刺拳、直拳，保持招式时钟并限制在旧图真实帧数内。
      const rows = [];
      for (const [body, id] of [['kira', 'killerqueen'], ['okuyasu', 'thehand']]) {
        const owner = new G.Actor(body, 100, 140);
        for (const logical of ['box_jab', 'box_cross']) {
          const stand = new G.Stand(owner, id);
          const sequence = [[0, .05], [1, .1], [99, 99]];
          owner.atk = { standSeq: sequence };
          stand.act(logical, { seq: sequence });
          const frames = [];
          for (const time of [.02, .08, .12]) {
            owner.atkT = time;
            stand.poseT = 0;
            frames.push(stand.frame());
          }
          const resolved = stand.atlas.resolve(stand.artPose);
          rows.push({ id, logical, artPose: stand.artPose, frames, last: resolved.a.frames - 1,
            fallback: !!resolved.fell, image: stand.atlas.key });
        }
      }
      return rows;
    });
    check('终章四组旧图拳击适配不回退，按攻击时钟取帧且末帧不越界', () => {
      assert.equal(report.finalBoxing.length, 4);
      for (const row of report.finalBoxing) {
        assert.equal(row.artPose, row.id === 'thehand' && hasTheHand ? row.logical : 'punch');
        assert.equal(row.fallback, false);
        assert.deepEqual(row.frames, [0, 1, row.last]);
        assert.equal(row.image, row.id === 'thehand' && hasTheHand ? 'stand-remaster/thehand' : 'chars/' + row.id);
      }
    });
    await page.screenshot({ path: path.join(out, 'title.png') });
    const approved = ['crazyd', 'cinderella', 'aqua', 'rhcp', 'surface', 'enigma', 'boy2man',
      'harvest', 'cheaptrick', 'pearljam', 'straycat', 'badcompany', 'echoes1', 'echoes2'];
    if (hasTheHand) approved.push('thehand');
    const remaster = await page.evaluate(() => ({ ids: Object.keys(JOJO_STAND_REMASTER.stands), aliases: JOJO_STAND_REMASTER.aliases }));
    // 白名单写死为本次裁定，不能把任意新登记都视作获准接管。
    assert.deepEqual(remaster.ids.sort(), approved.slice().sort());
    const approvedAliases = Object.fromEntries(approved.filter(id => id !== 'badcompany').map(id => [id, id]));
    Object.assign(approvedAliases, { surface_doll: 'surface', surface_cut: 'surface', badco_soldier: 'badcompany' });
    if (hasTheHand) approvedAliases.fin_thehand = 'thehand';
    assert.deepEqual(remaster.aliases, approvedAliases, '仅允许既定运行时编号接管新图');
    const allowed = Object.keys(remaster.aliases);
    report.pixels = await page.evaluate(({ stands, allowed }) => {
      const results = [];
      for (const id of stands) {
        const atlas = G.atlas(id), meta = G.D.chars[id], image = G.image(meta.image);
        let count = 0;
        const remastered = allowed.includes(id);
        if (remastered) {
          if (atlas.key !== 'stand-remaster/' + JOJO_STAND_REMASTER.aliases[id]) throw Error(id + ' 接管入口不符');
        }
        // 新图的逐帧检查由独立渲染合同承担；未接管图集仍保留完整旧像素断言。
        for (const name of remastered ? [] : Object.keys(meta.animations)) {
          const pose = atlas.resolve(name), [cw, ch] = meta.cell, [px, py] = meta.pivot;
          for (let frame = 0; frame < pose.a.frames; frame++) for (const flip of [false, true]) {
            const actual = G.mkCanvas(cw * 3, ch * 3), expected = G.mkCanvas(cw * 3, ch * 3);
            atlas.draw(actual.g, name, frame, cw, ch, { flip });
            expected.g.translate(cw, ch + pose.dy); expected.g.scale(flip !== pose.flip ? -1 : 1, 1);
            if (pose.rot) expected.g.rotate(pose.rot * Math.PI / 180);
            expected.g.drawImage(image, frame * cw, pose.a.row * ch, cw, ch, -px, -py, cw, ch);
            const a = actual.g.getImageData(0, 0, actual.width, actual.height).data;
            const b = expected.g.getImageData(0, 0, expected.width, expected.height).data;
            if (!a.every((v, i) => v === b[i])) throw new Error(`${id}:${name}:${frame}:${flip} 没有使用旧图`);
            const pix = atlas.pix(name, frame, flip);
            if (!pix?.u32.some(value => value >>> 24)) throw new Error(`${id}:${name}:${frame} 空帧`);
            count++;
          }
        }
        const approvedFace = G.D.portraitRemaster.actors[id]?.inline;
        if (!approvedFace && (G.remasteredPortrait(id, 'cutin') || G.loadRemasteredPortrait(id, 'vs'))) throw new Error(id + ' 未批准的新头像');
        results.push({ id, count, remastered });
      }
      return results;
    }, { stands, allowed });
    check('仅白名单替身允许换图，其余动作逐像素匹配旧图，未交接头像仍受保护', () => assert.equal(report.pixels.length, 24));
    // 接触表只使用游戏 Atlas，便于目视检查旧姿势和人物新图同屏时的比例。
    for (const group of [stands.slice(0, 12), stands.slice(12)]) {
      await page.setViewportSize({ width: 1280, height: group.length * 88 });
      await page.evaluate(group => {
        document.getElementById('legacy-review')?.remove();
        const canvas = G.mkCanvas(1280, group.length * 88); canvas.id = 'legacy-review';
        canvas.style.cssText = 'position:absolute;left:0;top:0;z-index:99999';
        const ctx = canvas.g; ctx.fillStyle = '#201d2c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.font = '15px monospace';
        group.forEach((id, row) => {
          ctx.fillStyle = '#fff'; ctx.fillText(id, 8, row * 88 + 22);
          const atlas = G.atlas(id), actions = Object.keys(atlas.anims).filter(name => !name.startsWith('portrait'));
          actions.forEach((name, column) => {
            const x = 170 + column * 82, y = row * 88 + 66;
            ctx.fillText(name, x - 25, y + 18);
            atlas.draw(ctx, name, Math.min(1, atlas.frames(name) - 1), x, y, { scale: 1.6 });
          });
          G.head(id)?.forEach((image, i) => ctx.drawImage(image, 1170 + i * 40, row * 88 + 12, 32, 32));
        });
        document.body.appendChild(canvas);
      }, group);
      await page.locator('#legacy-review').screenshot({ path: path.join(out, `stands-${group[0]}.png`) });
    }
    await page.evaluate(() => document.getElementById('legacy-review').remove());
    await page.setViewportSize({ width: 1280, height: 720 });
    for (const [cid, index] of [['josuke', 0], ['okuyasu', 1], ['koichi', 2], ['rohan', 3], ['jotaro4', 4]]) {
      await page.goto(url); await page.waitForFunction(() => G.booted && G.ui.menu?.t > .3);
      const menu = await page.evaluate(() => ({ idx: G.ui.menu.idx, target: G.ui.menu.options.indexOf('训练场') }));
      for (let next = menu.idx + 1; next <= menu.target; next++) {
        await page.keyboard.press('ArrowRight');
        await page.waitForFunction(index => G.ui.menu.idx === index, next);
      }
      await page.keyboard.press('Enter', { delay: 40 });
      await page.waitForFunction(() => document.body.classList.contains('p4-mode-select'));
      for (let i = 0; i < index; i++) {
        await page.keyboard.press('ArrowRight', { delay: 40 });
        await page.waitForTimeout(80);
      }
      await page.keyboard.press('Enter', { delay: 40 });
      await page.waitForFunction(cid => G.world.fight?.id === 'p4_training' && G.world.player?.cid === cid && !G.world.cine, cid);
      await page.evaluate(() => {
        window.legacyDraws = [];
        const blit = G.Atlas.prototype._blitSheet;
        G.Atlas.prototype._blitSheet = function (...args) {
          legacyDraws.push({ id: this.id, key: this.key, row: args[2] });
          if (legacyDraws.length > 4000) legacyDraws.splice(0, 2000);
          return blit.apply(this, args);
        };
      });
      await page.keyboard.down('j'); await page.waitForFunction(() => G.world.fight.data.hits > 0);
      await page.screenshot({ path: path.join(out, `attack-${cid}.png`) });
      await page.keyboard.up('j');
      await page.waitForFunction(() => ['idle', 'walk'].includes(G.world.player.state) && !G.world.player.atk);
      await page.keyboard.press('u', { delay: 40 });
      await page.waitForFunction(cid => {
        if (G.uifx.cut?.cid !== cid || G.uifx.cut.t <= .45) return false;
        // 截图在并行回归时可能跨过整段切入；只冻结测试时钟，保留真实演出对象供取证。
        G.dbg.hold = true;
        return true;
      }, cid);
      await page.screenshot({ path: path.join(out, `cutin-${cid}.png`) });
      const cut = await page.evaluate(() => ({ stand: G.uifx.cut.A.key, body: G.uifx.cut.hd.remastered, title: G.uifx.cut.title }));
      await page.evaluate(() => { G.dbg.hold = false; });
      assert.equal(cut.body, true, cid + ' 本体新头像');
      const sid = { josuke: 'crazyd', okuyasu: 'thehand', koichi: 'echoes1', rohan: 'heavensdoor', jotaro4: 'starplat' }[cid];
      assert.equal(cut.stand, allowed.includes(sid) ? 'stand-remaster/' + remaster.aliases[sid] : 'chars/' + sid, cid + ' 替身切入入口');
      await page.waitForFunction(() => !G.uifx.cut && !G.world.cine && G.world.combat);
      await page.screenshot({ path: path.join(out, `after-special-${cid}.png`) });
      const result = await page.evaluate(() => ({ cid: G.world.player.cid, hits: G.world.fight.data.hits,
        drawings: [...new Set(legacyDraws.map(item => item.key))], missing: [...G.dbg.missingImg], fallback: [...G.dbg.animFallbacks] }));
      assert(!result.drawings.some(key => stands.some(id => key.startsWith('body-action/' + id) || key.startsWith('body-remaster/' + id))));
      assert(result.drawings.some(key => key.startsWith('body-remaster/' + cid) || key.startsWith('body-action/' + cid)));
      // 没有独立字标的角色使用文字兜底；已有字标必须实际加载。
      const allowedMissing = cut.title && !data.ui.specials[cut.title] ? ['ui/special/' + cut.title] : [];
      assert.deepEqual(result.missing.filter(key => !allowedMissing.includes(key)), [], cid + ' 新增缺图');
      assert.deepEqual(result.fallback, [], cid + ' 动作回退');
      report.training.push({ ...result, cut });
    }
    check('五名角色键盘普攻、大招切入和结束后战斗通过，本体保留新图', () => assert.equal(report.training.length, 5));
    // 模拟缓存中的旧版登记脚本，确认保护发生在消费入口，而非仅靠删除导出项。
    const cached = await browser.newPage();
    await cached.route('**/data/body-action-remaster.js', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: await response.text() + '\nJOJO_P4_ACTION_ART.starplat = JOJO_P4_ACTION_ART.jotaro4;' });
    });
    await cached.goto(url); await cached.waitForFunction(() => G.booted);
    const guarded = await cached.evaluate(async () => {
      const before = G.D.chars.starplat.heads.normal.slice();
      G.D.portraitRemaster.actors.starplat = G.D.portraitRemaster.actors.jotaro4;
      await G.loadRemasteredPortrait('starplat', 'cutin');
      const atlas = G.atlas('starplat'), canvas = G.mkCanvas(100, 100);
      atlas.draw(canvas.g, 'punch', 1, 50, 80);
      return { keys: Object.keys(G.D.img).filter(key => key.startsWith('body-action/starplat')),
        heads: before, after: G.D.chars.starplat.heads.normal,
        portrait: G.remasteredPortrait('starplat', 'cutin'), calls: Object.keys(JOJO_BODY_PREVIEW.calls()).filter(key => key.startsWith('starplat:')) };
    });
    check('缓存重新登记新白金之星时，动作、头像和演出入口仍拒绝新图', () => {
      assert.deepEqual(guarded.keys, []); assert.deepEqual(guarded.calls, []);
      assert.deepEqual(guarded.heads, guarded.after); assert.equal(guarded.portrait, null);
    });
    await cached.close();
    assert.deepEqual(report.errors, []);
  } finally {
    await browser.close(); srv.close();
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
  }
})().catch(error => { console.error(error); report.errors.push(error.stack); fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2)); process.exitCode = 1; });
