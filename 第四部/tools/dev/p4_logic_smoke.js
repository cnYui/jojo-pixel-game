// 从标题用真实键盘和触屏验证续玩及训练；存档只能来自实际路线，不直接改队伍、血量或剧情标记。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const argv = process.argv.slice(2);
const opt = (key, fallback) => argv.includes(key) ? argv[argv.indexOf(key) + 1] : fallback;
const url = opt('--url')?.replace(/\/?$/, '/');
const storage = opt('--storage');
const out = path.resolve(opt('--out', '第四部/tools/dev/_out/logic/modes'));
const report = { checks: [], training: [], errors: [] };
fs.mkdirSync(out, { recursive: true });
function check(name, detail) { report.checks.push({ name, detail }); console.log('通过', name); }
async function setup(page) {
  page.on('pageerror', e => report.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.G?.booted && G.ui.menu);
  await page.keyboard.press('Shift');
  await page.evaluate(() => { G.dbg.hold = true; });
}
async function tick(page, frames = 12) {
  await page.evaluate(async n => {
    const ch = new MessageChannel();
    for (let i = 0; i < n; i++) {
      G.dbg.tick(1);
      await new Promise(resolve => { ch.port1.onmessage = resolve; ch.port2.postMessage(0); });
    }
    ch.port1.close(); ch.port2.close();
  }, frames);
}
async function until(page, predicate, arg, frames = 1800) {
  for (let i = 0; i < frames; i += 12) {
    if (await page.evaluate(predicate, arg)) return;
    await tick(page);
  }
  throw new Error('等待超时：' + predicate + '\n' + JSON.stringify(await page.evaluate(() => G.dbg.snapshot())));
}
async function key(page, value, frames = 12) { await page.keyboard.press(value); await tick(page, frames); }
async function choose(page, label) {
  await until(page, () => G.ui.menu?.t > .2);
  const menu = await page.evaluate(() => ({ options: G.ui.menu.options, idx: G.ui.menu.idx, horizontal: G.ui.menu.horizontal }));
  const index = menu.options.findIndex(text => text === label || text.startsWith(label));
  assert(index >= 0, '缺少菜单项：' + label);
  for (let i = menu.idx; i !== index; i += i < index ? 1 : -1) {
    await key(page, menu.horizontal ? (i < index ? 'ArrowRight' : 'ArrowLeft') : (i < index ? 'ArrowDown' : 'ArrowUp'));
  }
  await key(page, 'Enter');
}
async function titleFromWorld(page) {
  await key(page, 'Escape');
  await until(page, () => G.ui.menu?.title === '暂停');
  await choose(page, '返回标题');
  await until(page, () => G.scene.name === 'title' && G.ui.menu?.horizontal);
}
async function resetTraining(page, cid) {
  await key(page, 'r');
  await until(page, cid => G.world.fight?.spec.practice === cid && !G.world.cine && !G.S.busy, cid);
  await tick(page, 30);
}
const state = page => page.evaluate(() => {
  const c = G.world.fight, p = G.world.player, b = c.boss;
  return { cid: p.cid, hp: p.hp, maxHp: p.maxHp, energy: p.energy, hits: c.data.hits || 0,
    boss: b.hp, gap: Math.abs(b.x - p.x), moving: !!c.data.moving, cine: !!G.world.cine,
    allyHp: c.allies().find(a => a !== p)?.hp, state: p.state, special: p.kit.special?.name,
    skill: p.kit.technique?.name, traps: c.data.traps?.length || 0, frozen: !!G.time?.isFrozen(b) };
});
async function touchPoint(page, x, y) {
  const point = await page.evaluate(({ x, y }) => {
    const rect = G.screen.getBoundingClientRect();
    return { x: rect.left + x * rect.width / 640, y: rect.top + y * rect.height / 360 };
  }, { x, y });
  await page.touchscreen.tap(point.x, point.y); await tick(page, 18);
}
(async () => {
  assert(url && storage, '请提供实际通关路线生成的 --storage，以及该存档同源的 --url');
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: storage });
    const page = await context.newPage(); await setup(page);
    assert(await page.evaluate(() => G.progress.clear), '存档未通关');
    await choose(page, '继续');
    await until(page, () => G.curChapter === 12 && G.scene.name === 'world');
    await titleFromWorld(page);
    await choose(page, '选择章节'); await choose(page, '序章');
    await until(page, () => G.curChapter === 0 && G.scene.name === 'world');
    await page.reload(); await page.waitForFunction(() => G.ui.menu);
    await page.evaluate(() => { G.dbg.hold = true; });
    assert.deepEqual(await page.evaluate(() => [G.progress.max, G.progress.resume]), [12, 0]);
    await choose(page, '继续');
    await until(page, () => G.curChapter === 0 && G.scene.name === 'world');
    check('重玩序章后刷新，继续回到序章，最远章节仍是终章');
    await titleFromWorld(page);
    const roster = ['josuke', 'okuyasu', 'koichi', 'rohan', 'jotaro4', 'joseph_old', 'yuya', 'mikitaka'];
    for (const [index, cid] of roster.entries()) {
      await choose(page, '训练场');
      await until(page, () => document.body.classList.contains('p4-mode-select'));
      for (let i = 0; i < index; i++) await key(page, 'ArrowRight');
      await key(page, 'Enter');
      await until(page, cid => G.world.fight?.spec.practice === cid && !G.world.cine && !G.S.busy, cid);
      await tick(page, 30);
      const before = await state(page);
      if (cid === 'mikitaka') {
        // 未起隆沿用较短的轻戳射程，需要先靠近固定靶。
        await page.keyboard.down('ArrowRight'); await tick(page, 10); await page.keyboard.up('ArrowRight'); await tick(page, 2);
      }
      for (let i = 0; i < 3; i++) await key(page, 'j', 12);
      await tick(page, 45);
      const combo = await state(page);
      assert(combo.hits > 0, cid + ' 普攻没有命中');
      await resetTraining(page, cid);
      let skill;
      if (before.skill) {
        if (cid === 'okuyasu') {
          await page.keyboard.down('ArrowLeft'); await tick(page, 35); await page.keyboard.up('ArrowLeft');
          // 方向移动读取按住状态，按下和抬起必须跨过逻辑帧才能转身。
          await page.keyboard.down('ArrowRight'); await tick(page, 2); await page.keyboard.up('ArrowRight'); await tick(page, 2);
        }
        const initial = await state(page);
        await key(page, 'i', 45); skill = { before: initial, after: await state(page) };
        if (cid === 'josuke') assert(skill.after.allyHp > initial.allyHp, '修复没有治疗伙伴');
        if (cid === 'okuyasu') assert(skill.after.gap < initial.gap - 15, '拉近没有减少距离');
      }
      await resetTraining(page, cid);
      await key(page, 'u', 3);
      const during = await state(page);
      assert(during.cine || during.state === 'special', cid + ' 必杀未启动');
      await until(page, () => !G.world.cine && G.world.player.state !== 'special');
      const after = await state(page);
      assert.equal(after.hp, after.maxHp, cid + ' 训练角色初始满血');
      await key(page, 't'); assert((await state(page)).moving, 'T 未切换对练');
      await resetTraining(page, cid); assert(!(await state(page)).moving, 'R 未复位训练');
      await page.screenshot({ path: path.join(out, cid + '.png') });
      report.training.push({ cid, combo, skill, during, after });
      check(cid + ' 训练普攻、技能、必杀、对练和复位');
      // 训练的 Q 打开选人；Esc 取消后回标题，再检查下一位。
      await key(page, 'q'); await until(page, () => document.body.classList.contains('p4-mode-select'));
      await key(page, 'Escape'); await until(page, () => G.ui.menu?.horizontal);
    }
    for (const act of [1, 2, 3]) {
      await choose(page, '训练场'); await until(page, () => document.body.classList.contains('p4-mode-select'));
      await key(page, 'ArrowRight'); await key(page, 'ArrowRight');
      for (let i = 0; i < act; i++) await key(page, 'i');
      await key(page, 'Enter');
      await until(page, () => G.world.fight?.spec.practice === 'koichi' && !G.S.busy);
      assert.equal(await page.evaluate(() => G.P4.modes.practiceAct), act);
      if ((await state(page)).special) {
        await key(page, 'u', 3); assert((await state(page)).cine, '康一 ACT' + act + ' 必杀未启动');
        await until(page, () => !G.world.cine && G.world.player.state !== 'special');
      }
      // ACT2 只有剧情烧断发丝的 U；训练沿用 J 尾击和 I 贴字，不虚构常驻必杀。
      if (act === 2) { await key(page, 'i'); assert((await state(page)).traps > 0, 'ACT2 未放置贴字'); }
      await key(page, 'q'); await until(page, () => document.body.classList.contains('p4-mode-select'));
      await key(page, 'Escape'); await until(page, () => G.ui.menu?.horizontal);
      check('康一 ACT' + act + ' 选择与现有技能');
    }
    const phone = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true, isMobile: true });
    await setup(phone);
    const target = await phone.evaluate(() => {
      const m = G.ui.menu, index = m.options.indexOf('训练场');
      const xs = Array.from({ length: 640 }, (_, x) => x).filter(x => m.hit({ x, y: 327 }, m) === index);
      return xs[Math.floor(xs.length / 2)];
    });
    await tick(phone, 20); await touchPoint(phone, target, 327);
    await until(phone, () => document.body.classList.contains('p4-mode-select'));
    await touchPoint(phone, 80, 100);
    await until(phone, () => G.world.fight?.spec.practice === 'josuke' && !G.S.busy);
    const button = async selector => {
      // 能量满时按钮持续呼吸缩放，取实际中心触摸，避免自动化一直等待动画静止。
      const box = await phone.locator(selector).boundingBox();
      assert(box, '触屏按钮不可见：' + selector);
      await phone.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await tick(phone, 18);
    };
    await button('.tc-j'); await tick(phone, 25); assert((await state(phone)).hits > 0);
    const allyHp = (await state(phone)).allyHp;
    await button('.tc-i'); await tick(phone, 35); assert((await state(phone)).allyHp > allyHp);
    await button('.tc-u'); assert((await state(phone)).cine);
    await until(phone, () => !G.world.cine && G.world.player.state !== 'special');
    await touchPoint(phone, 390, 20); assert((await state(phone)).moving);
    await touchPoint(phone, 480, 20);
    await until(phone, () => G.world.fight?.spec.practice === 'josuke' && !G.S.busy);
    assert(!(await state(phone)).moving);
    await tick(phone, 600);
    await phone.screenshot({ path: path.join(out, 'touch-training.png') });
    check('模拟触屏从标题选人、普攻、修复、必杀、对练及复位');
    report.skins = await page.evaluate(() => {
      // 独立绘制夹具验证取帧和残影，不向剧情世界加入角色，也不替换图集像素。
      const rows = [], calls = [], g = G.mkCanvas(320, 180).g;
      const blit = G.Atlas.prototype._blitSheet, dither = G.Atlas.prototype._ditherCanvas;
      G.Atlas.prototype._blitSheet = function (...args) { calls.push({ atlas: this.id, row: args[2], kind: 'body' }); return blit.apply(this, args); };
      G.Atlas.prototype._ditherCanvas = function (...args) { calls.push({ atlas: this.id, row: args[0], kind: 'ghost' }); return dither.apply(this, args); };
      try {
        for (const skin of ['grey', 'white']) for (const action of ['idle', 'walk', 'run', 'guard', 'dodge', 'pose', 'talk', 'hurt', 'down']) {
          const actor = new G.Actor('yukako', 160, 160, { skin }); actor.play(action);
          const pose = actor.atlas.resolve(action, skin), start = calls.length;
          actor.ghosts.push({ x: 155, y: 160, z: 0, anim: action, frame: 0, facing: -1, skin, scale: actor.scale, t: actor.ownT });
          actor.draw(g, 0, 0);
          rows.push({ skin, action, resolved: pose.name, row: pose.a.row, calls: calls.slice(start) });
        }
      } finally { G.Atlas.prototype._blitSheet = blit; G.Atlas.prototype._ditherCanvas = dither; }
      return rows;
    });
    for (const row of report.skins) {
      assert(row.resolved.startsWith(row.skin + '_'), row.action + ' 丢失变装');
      assert(row.calls.some(call => call.kind === 'ghost'), row.action + ' 未验证残影');
      assert(row.calls.every(call => call.atlas === 'body-action/yukako' && call.row === row.row), row.action + ' 未使用同源 Q 版变装');
    }
    check('由花子灰发、白发的九种动作与残影均保留变装');
    report.hairPortraits = await page.evaluate(() => {
      const rows = {};
      for (const emotion of ['normal', 'wnormal', 'wshock']) {
        const image = G.head('yukako', emotion)[0];
        const canvas = G.mkCanvas(32, 32);
        canvas.g.drawImage(image, 0, 0);
        const pixels = canvas.g.getImageData(0, 0, 32, 32).data;
        let white = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] && pixels[i] > 180 && pixels[i + 1] > 180 && pixels[i + 2] > 180) white++;
        }
        rows[emotion] = white;
      }
      return rows;
    });
    assert(report.hairPortraits.wnormal > report.hairPortraits.normal + 20, '白发对白头像仍是黑发');
    assert(report.hairPortraits.wshock > report.hairPortraits.normal + 20, '白发吃惊头像仍是黑发');
    check('由花子白发对白和吃惊头像使用同源白发配色');
    assert.deepEqual(report.errors, []);
    report.ok = true;
  } finally { await browser.close(); }
})().catch(e => { report.ok = false; report.failure = String(e.stack); console.error(e); process.exitCode = 1; })
  .finally(() => fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2)));
