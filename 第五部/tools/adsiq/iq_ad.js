// 按原生返回码转接；普通浏览器即使加载 JSSDK 也没有原生播放能力。
(function () {
  'use strict';
  if (window.IqRewardAd) return;
  let pending = false;
  function host() {
    for (const get of [() => window, () => window.top]) {
      try {
        const w = get(), handlers = w.webkit && w.webkit.messageHandlers;
        if (w.iqiyi && typeof w.iqiyi.nativeCallback === 'function' &&
            (w.__$$$_qy_native_bridge_ || handlers && handlers.__$$$_qy_native_bridge_)) return w;
      } catch (e) { /* 跨域父窗口不能作为可用桥 */ }
    }
    return null;
  }
  function isAdSupport(type, cb) {
    const start = Date.now();
    (function poll() {
      if (host()) return cb({code: 0, data: Number(type) === 1 ? 1 : 0});
      if (window.iqiyi || Date.now() - start >= 2500) return cb({code: 0, data: 0});
      setTimeout(poll, 100);
    })();
  }
  function showAd(type, cb) {
    const fail = message => ({code: -1, data: {status: -1}, message});
    if (pending) return cb(fail('busy'));
    const w = host();
    if (Number(type) !== 1 || !w) return cb(fail('unsupported'));
    pending = true;
    let answered = false, timer;
    function settle(value) {
      // 重复、迟到的原生回调不能清除下一次播放的 busy 状态。
      if (answered) return;
      answered = true; clearTimeout(timer); pending = false; cb(value);
    }
    timer = setTimeout(() => settle(fail('timeout')), 130000);
    try {
      const id = w.iqiyi.nativeCallback('Ad', 'showRewardAdByH5Game', {}, data => {
        const code = data && data.code;
        if (Number(code) === 1001) settle({code: 0, data: {status: 4}});
        else if (Number(code) === 1002) settle({code: 0, data: {status: 1}});
        else settle(fail(String(code)));
      });
      if (id === null) settle(fail('exception'));
    } catch (e) { settle(fail('exception')); }
  }
  window.IqRewardAd = {isAdSupport, showAd};
})();
