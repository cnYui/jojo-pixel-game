// 切入尚未结束时结束战斗、换战斗或换章节，验证旧演出不会重新锁住世界。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const code = fs.readFileSync(path.resolve(__dirname, '../../../engine/shared/combat.js'), 'utf8');

async function test(mode, finishCutin) {
  let complete, called = 0;
  const waits = [];
  const fight = { spec: {}, emit() {} };
  const G = { runId: 7, KITS: {}, world: { fight, cine: null },
    uifx: { cutin: () => new Promise(resolve => { complete = resolve; }) },
    until: predicate => new Promise(resolve => waits.push({ predicate, resolve })),
    clk: { world: 0 }, cancelled: () => false };
  vm.runInNewContext(code, { window: { G }, console });
  const player = { cid: 'josuke', energy: 100, kit: { special: { run: async () => { called++; } } }, play() {} };
  const task = G.combat.special(player);
  assert.equal(G.world.cine.by, player);
  if (mode === '结束') G.world.fight = null;
  if (mode === '换战斗') G.world.fight = { spec: {}, emit() {} };
  if (mode === '换章节') G.runId++;
  const lock = { by: '后续剧情' };
  G.world.cine = lock;
  if (finishCutin) complete();
  else for (const w of waits) if (w.predicate()) w.resolve();
  const result = await Promise.race([task, new Promise((_, reject) => setTimeout(() => reject(Error('取消超时')), 100))]);
  assert.equal(result, false, mode);
  assert.equal(called, 0, mode);
  assert.equal(G.world.cine, lock, mode);
  complete();
  await Promise.resolve(); await Promise.resolve();
  assert.equal(G.world.cine, lock, mode + '：迟到切入不得覆盖后续锁');
}
(async () => {
  for (const mode of ['结束', '换战斗', '换章节']) for (const finish of [true, false]) await test(mode, finish);
  console.log('第四部大招切入取消 6/6 通过');
})().catch(error => { console.error(error); process.exitCode = 1; });
