// 运行三部真实触感函数，防止平台反馈与网页振动双发，或能力缺失阻断按键。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
let checks = 0;
for (const root of ['.', '第四部/游戏', '第五部/游戏']) {
  let file = path.resolve(__dirname, '..', root, 'engine/touch.js');
  if (!fs.existsSync(file)) file = path.resolve(__dirname, '../engine/shared/touch.js');
  const source = fs.readFileSync(file, 'utf8');
  const buzz = source.match(/  const buzz = [\s\S]*?\n  };/)[0];
  function tap({ platform, vibrate = true, active = true, haptic = true } = {}) {
    const calls = [], navigator = { userActivation: { hasBeenActive: active } };
    if (vibrate) navigator.vibrate = ms => calls.push(ms);
    const window = {};
    if (platform === 'ok') window.XHSHaptic = { fire: kind => calls.push(kind) };
    if (platform === 'empty') window.XHSHaptic = {};
    if (platform === 'throw') window.XHSHaptic = { fire() { throw new Error('不可用'); } };
    vm.runInNewContext(buzz + '\nbuzz();', { window, navigator, T: { haptic } }, { filename: file });
    return calls;
  }
  for (const [options, expected] of [
    [{ platform: 'ok' }, ['tap']],
    [{ platform: 'ok', vibrate: false, active: false }, ['tap']],
    [{ platform: 'ok', haptic: false }, []],
    [{}, [9]],
    [{ platform: 'empty' }, [9]],
    [{ vibrate: false }, []],
    [{ active: false }, []],
    [{ haptic: false }, []],
    [{ platform: 'throw' }, []],
  ]) { assert.deepEqual(tap(options), expected, root); checks++; }
}
console.log('PASS：三部触感的平台优先、网页降级、禁用与异常隔离，共' + checks + '项。');
