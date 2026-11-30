// 隔离原生时钟，覆盖重复回调、超时、取消及正式包没有 mock 发奖入口。
'use strict';
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
function fixture(bridge = true) {
  let seq = 0; const timers = new Map(), calls = [];
  const window = {G: {}, location: {search: '?debug=1&adMock=ok'}}; window.top = window;
  window.iqiyi = {nativeCallback(...args) { calls.push(args); return 1; }};
  if (bridge) window.__$$$_qy_native_bridge_ = {};
  const context = vm.createContext({window, setTimeout(fn, ms) {timers.set(++seq, {fn, ms}); return seq;}, clearTimeout(id) {timers.delete(id);}, Date});
  for (const name of ['iq_ad.js', 'ads.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, name), 'utf8'), context);
  return {ads: window.G.ads, sdk: window.IqRewardAd, calls, timers,
    reply(code, index = calls.length - 1) {calls[index][3]({code});},
    timeout(ms) {for (const [id, t] of Array.from(timers)) if (t.ms === ms) {timers.delete(id); t.fn();}}};
}
(async () => {
  for (const [code, success, technical] of [[1001,true,false],[1002,false,false],[1003,false,true],['exception',false,true]]) {
    const f = fixture(); assert(await f.ads.supported());
    const p = f.ads.watch('revive'); f.reply(code); f.reply(1001);
    const r = await p; assert.equal(r.success,success); assert.equal(r.technical,technical); assert(!f.ads.busy);
    assert.deepEqual(f.calls[0].slice(0,2), ['Ad','showRewardAdByH5Game']);
  }
  let f = fixture(false); assert.equal(await f.ads.supported(),false); assert((await f.ads.watch()).technical);
  f = fixture(); let p = f.ads.watch(); let r = await f.ads.watch(); assert.equal(r.reason,'busy'); assert(!r.technical);
  f.ads.cancel(); r = await p; assert.equal(r.reason,'cancelled'); assert(!r.technical); f.reply(1001);
  f = fixture(); p = f.ads.watch('revive',{timeoutMs:25}); f.timeout(25); r = await p; assert.equal(r.reason,'timeout'); assert(r.technical);
  // 老请求再次回调不能解锁正在播放的新请求。
  f = fixture(); p = f.ads.watch(); f.reply(1001); await p;
  p = f.ads.watch(); f.reply(1001,0); assert(f.ads.busy);
  r = await new Promise(resolve => f.sdk.showAd(1,resolve)); assert.equal(r.message,'busy'); f.reply(1002); assert(!(await p).success);
  // 转接封装出现过程态时继续等待，关闭后迟到的成功和错误码包裹的成功都不能发奖。
  f = fixture(); let callback; f.sdk.showAd = (type, cb) => {callback=cb;};
  p = f.ads.watch(); callback({code:0,data:{status:0}});callback({code:0,data:{status:3}});assert(f.ads.busy);
  callback({code:0,data:{status:1}});callback({code:0,data:{status:4}});assert(!(await p).success);
  p = f.ads.watch();callback({code:-1,data:{status:4}});assert(!(await p).success);
  assert.equal(f.ads.setMock,undefined);
  console.log('PASS 广告返回码、一次结算、busy、取消、超时与无 mock 入口');
})().catch(e => {console.error(e);process.exitCode=1;});
