// 合并补跑结果时保留原始记录，只比较现有测试的退出状态和超时状态。
'use strict';
const assert = require('node:assert/strict');
const C = require('./common.cjs');
const [baselineDir, ...afterDirs] = process.argv.slice(2);
assert(baselineDir && afterDirs.length, '用法：node compare-existing.cjs 基线目录 改动后目录 [补跑目录]');
const read = folder => JSON.parse(C.fs.readFileSync(C.path.join(folder, 'report.json')));
const before = read(baselineDir), after = new Map(afterDirs.flatMap(folder => read(folder).checks).map(row => [row.name, row]));
const comparisons = before.checks.map(row => {
  const current = after.get(row.name);
  assert(current, '缺少改动后结果：' + row.name);
  assert.equal(current.code, row.code, row.name + ' 退出码发生变化');
  assert.equal(current.timedOut, row.timedOut, row.name + ' 超时状态发生变化');
  return { name: row.name, baselineCode: row.code, afterCode: current.code, equal: true };
});
console.log(JSON.stringify({ ok: true, comparisons }, null, 2));
