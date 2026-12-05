// 从整线通关后的同一浏览器进入额外模式，不写入解锁、战斗结果或成绩。
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { P5Bot } = require('./p5_bot');

module.exports = async ({ page, read, report, out }) => {
  const url = new URL(page.url()); url.search = '?touch=1';
  await page.goto(url.href);
  await page.waitForFunction(() => G.booted && G.ui.menu?.t > .2);
  await page.evaluate(() => {
    // 与正篇一样只推进时钟；每帧让出任务队列，等资源和剧情回调自然结算。
    G.dbg.hold = true; window.__p5marks = [];
    const channel = new MessageChannel();
    window.__p5step = async frames => {
      for (let step = 0; step < frames; step++) {
        G.dbg.tick(1, 1/60, false);
        await new Promise(resolve => { channel.port1.onmessage = resolve; channel.port2.postMessage(0); });
      }
      G.touch.refresh(); G.render();
    };
  });
  const bot = new P5Bot(page, { trial: true });
  const wait = async (predicate, arg, label, frames = 720) => {
    for (let i = 0; i < frames; i += 12) {
      if (await page.evaluate(predicate, arg)) return;
      await bot.step(12);
    }
    assert.fail(label);
  };
  const choose = async label => {
    await wait(label => G.ui.menu?.t > .2 && G.ui.menu.options.includes(label), label, '菜单中没有 ' + label);
    let menu = await page.evaluate(read);
    while (menu.menuItems[menu.menuIdx] !== label) {
      await bot.choose(menu, label); menu = await page.evaluate(read);
    }
    await bot.tap('Enter');
  };
  const touchUI = async (x, y) => {
    const point = await page.evaluate(({ x, y }) => {
      const rect = G.screen.getBoundingClientRect();
      return [rect.left + x * rect.width / 640, rect.top + y * rect.height / 360];
    }, { x, y });
    await page.touchscreen.tap(...point); await bot.step(4);
  };
  const touch = async selector => {
    const button = page.locator(selector);
    assert(await button.evaluate(el => !el.classList.contains('tc-off')), selector + ' 未显示');
    // 满能量按钮持续缩放；取当前中心发真实触摸，不等待 CSS 动画停止。
    const rect = await button.boundingBox();
    assert(rect && rect.width > 0 && rect.height > 0, selector + ' 没有可触摸区域');
    await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2); await bot.step(4);
  };
  report.practice = [];
  assert(await page.evaluate(() => G.P5.arrowFound() && G.progress.clear), '整线通关后应解锁两种模式');
  const roster = await page.evaluate(() => Object.keys(G.P5.roster));
  await choose('训练场');
  for (const [i, id] of roster.entries()) {
    await wait(() => G.scene?.name === 'practice-select', null, '未进入训练选人');
    await touchUI(80 + (i % 4) * 153, 98 + Math.floor(i / 4) * 122);
    await wait(id => G.world.combat && G.world.fight?.spec.practice === id && !!G.world.fight.boss, id, '未开始训练：' + id);
    await bot.step(132);
    await touch('.tc-i');
    await wait(id => G.world.fight?.data.tech?.label === G.P5.roster[id][2], id, '触屏 I 未出招：' + id, 60);
    await bot.step(42);
    await touch('.tc-u');
    await wait(id => G.world.fight?.data.last === G.P5.roster[id][3] && !G.world.cine, id, '触屏 U 未完成：' + id);
    if (id === 'requiem') await page.screenshot({ path: path.join(out, 'training_requiem.png') });
    await bot.tap('t');
    await wait(() => G.world.fight?.data.moving, null, '训练靶反击未启动：' + id);
    await bot.tap('r');
    await wait(id => G.world.combat && G.world.fight?.spec.practice === id && G.world.fight.data.moving === false && G.world.fight.data.hits === 0,
      id, '训练复位未恢复：' + id);
    await bot.tap('q');
    report.practice.push(id);
    console.log('训练场通过：' + id);
  }
  await bot.tap('Escape');
  await choose('黄金试炼');
  await wait(() => !!G.ui.noticeBox, null, '首次进入未显示试炼规则');
  // 规则弹窗至少显示 0.6 秒；过早确认会被界面有意忽略。
  await wait(() => G.ui.noticeBox?.t >= .6, null, '试炼规则尚未接受确认');
  await bot.tap('Enter'); await choose('开始试炼');
  await wait(() => document.body.classList.contains('p5-selection'), null, '试炼未进入编队');
  await touchUI(548, 98); // 米斯达在第四格，点角色卡中心以验证触屏编队和换人。
  await touchUI(530, 316);
  await wait(() => G.world.combat && G.P5.trial.run?.stage === 1 && !!G.world.fight?.boss, null, '试炼未进入首关');
  report.trial = { squad: await page.evaluate(() => G.P5.trial.run.alive.slice()), stages: [] };
  assert.deepEqual(report.trial.squad, ['giorno', 'bucciarati', 'mista']);
  await touch('#tc-swap');
  await wait(() => G.world.player?.cid === 'bucciarati', null, '试炼触屏换人未生效', 60);
  // 战斗换人有一秒冷却；按键必须等真实冷却结束，不能把被忽略的连按误报为失败。
  for (const id of ['mista', 'giorno']) {
    await wait(() => G.party.cool <= 0 && !G.world.cine, null, '试炼换人冷却未结束');
    await bot.tap('q');
    await wait(id => G.world.player?.cid === id, id, '试炼未换到：' + id, 60);
  }
  await page.screenshot({ path: path.join(out, 'trial_first_stage.png') });
  bot.campaignRetry = true;
  let won = false;
  const deadline = Date.now() + 480000;
  while (Date.now() < deadline) {
    const state = await page.evaluate(read);
    const stage = await page.evaluate(() => G.P5.trial.run?.stage);
    if (stage && !report.trial.stages.includes(stage)) {
      report.trial.stages.push(stage); console.log('黄金试炼第 ' + stage + ' 关');
    }
    if (state.notice?.startsWith('黄金试炼　完成')) won = true;
    if (won && state.scene === 'title') break;
    assert(!state.menuItems?.includes('重新开始'), '黄金试炼战败：第 ' + stage + ' 关');
    assert.deepEqual(state.errors, []);
    await bot.act(state); await bot.step(8);
  }
  await bot.keys();
  report.trial.stats = await page.evaluate(() => G.store.get('p5-trial', null));
  assert(won && report.trial.stats.clears === 1, '试炼没有完成并结算');
  assert.equal(report.trial.stats.farthest, report.trial.stages.length);
  await wait(() => G.scene?.name === 'title' && G.world.fight === null && G.P5.trial.run === null, null, '试炼结束未回标题');
  assert.deepEqual(await page.evaluate(() => G.store.get('p5-progress', null)), report.save.p5, '额外模式不应修改剧情进度');
};
