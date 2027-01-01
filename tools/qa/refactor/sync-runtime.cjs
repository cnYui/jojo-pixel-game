// 三部及以上共用 engine/shared/ 唯一源（由打包导出器自动映射至包内 engine/）；校验唯一源存在且子目录无残留分叉副本。
'use strict';
const assert = require('node:assert/strict');
const C = require('./common.cjs');
for (const name of [...C.contractFiles, 'vendor/pixelfx-jojo.js']) {
  const shared = C.path.join(C.parts.p3, 'engine/shared', name);
  assert(C.fs.existsSync(shared), '缺少唯一共享源：engine/shared/' + name);
  for (const part of ['p3', 'p4', 'p5']) {
    const dup = C.path.join(C.parts[part], 'engine', name);
    assert(!C.fs.existsSync(dup), '存在残留重复副本：' + dup);
  }
}
console.log('PASS：注册契约与 pixelfx 已收敛为 engine/shared/ 唯一源，无残留重复副本。');
