// 发布包各自以 engine 为根，因此用第三部唯一源同步副本，并用字节比较阻止分叉。
'use strict';
const assert = require('node:assert/strict');
const C = require('./common.cjs');
for (const name of C.contractFiles) {
  const source = C.fs.readFileSync(C.path.join(C.parts.p3, 'engine', name));
  for (const part of ['p4', 'p5']) {
    const target = C.path.join(C.parts[part], 'engine', name);
    if (process.argv.includes('--write')) C.fs.writeFileSync(target, source);
    assert(source.equals(C.fs.readFileSync(target)), part + '/' + name + ' 与唯一源不一致');
  }
}
console.log('PASS：三部注册契约源码逐字节一致。');
