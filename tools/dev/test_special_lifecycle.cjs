// 执行实际战斗引擎，验证切入尚未返回时结束、换战斗及换章均不恢复旧演出锁。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
async function test(file, mode, story) {
  let release, calls = 0;
  const cutin = new Promise(resolve => { release = resolve; });
  const until = [];
  const special = { need: 100, run: async () => { calls++; } };
  const actor = { cid: 'test', energy: 100, kit: { special }, hp: 100 };
  const fight = { spec: { kitOverride: story ? { test: { special: { ...special, need: 0 } } } : {} } };
  const G = { runId: 1, world: { fight, cine: null }, KITS: {},
    uifx: { cutin: () => cutin }, until: condition => new Promise(resolve => until.push({ condition, resolve })) };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window: { G } }, { filename: file });
  const pending = G.combat.special(actor);
  assert.equal(actor.state, 'special');
  const nextLock = { by: 'next-scene' };
  if (mode === 'end') G.world.fight = null;
  if (mode === 'replace') G.world.fight = { spec: {} };
  if (mode === 'chapter') G.runId++;
  if (mode !== 'complete') G.world.cine = nextLock;
  for (const wait of until) if (wait.condition()) wait.resolve();
  release();
  const result = await pending;
  assert.equal(result, mode === 'complete');
  assert.equal(calls, mode === 'complete' ? 1 : 0);
  assert.equal(G.world.cine, mode === 'complete' ? null : nextLock);
}
(async () => {
  for (const relative of ['engine/combat.js', '第五部/游戏/engine/combat.js'])
    for (const mode of ['end', 'replace', 'chapter', 'complete'])
      for (const story of [false, true]) await test(path.resolve(__dirname, '../..', relative), mode, story);
  console.log('PASS：三、五部普通及剧情大招的结束战斗、换战斗、换章和正常完成，共16项。');
})().catch(error => { console.error(error); process.exitCode = 1; });
