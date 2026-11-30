// 广告等待与战斗共同取消，只有完整观看的终态可以发奖。
'use strict';
(function () {
  const G = window.G, cancellations = new Set();
  let playing = false;
  const result = (success, reason) => ({success, reason,
    technical: ['unsupported', 'failed', 'exception', 'timeout'].includes(reason)});
  function supported() {
    return new Promise(resolve => {
      let done = false, timer;
      const finish = value => {
        if (done) return;
        done = true; clearTimeout(timer); cancellations.delete(cancel); resolve(value);
      };
      const cancel = () => finish(false);
      cancellations.add(cancel);
      timer = setTimeout(() => finish(false), 3000);
      try {
        if (!window.IqRewardAd) return finish(false);
        window.IqRewardAd.isAdSupport(1, r => finish(Number(r.code) === 0 && Number(r.data) === 1));
      } catch (e) { finish(false); }
    });
  }
  function watch(scene, options = {}) {
    if (playing) return Promise.resolve(result(false, 'busy'));
    playing = true;
    return new Promise(resolve => {
      let done = false, timer;
      const finish = (success, reason) => {
        if (done) return;
        done = true; clearTimeout(timer); cancellations.delete(cancel); playing = false;
        resolve(Object.assign(result(success, reason), {scene}));
      };
      const cancel = () => finish(false, 'cancelled');
      cancellations.add(cancel);
      timer = setTimeout(() => finish(false, 'timeout'), options.timeoutMs > 0 ? options.timeoutMs : 120000);
      try {
        if (!window.IqRewardAd) return finish(false, 'unsupported');
        window.IqRewardAd.showAd(1, r => {
          if (done) return;
          if (r.message === 'busy') return finish(false, 'busy');
          if (Number(r.code) !== 0) return finish(false, 'failed');
          const status = Number(r.data && r.data.status);
          if (status === 4) finish(true, 'rewarded');
          else if (status === 1 || status === 2) finish(false, 'closed');
          else if (status === -1) finish(false, 'failed');
        });
      } catch (e) { finish(false, 'exception'); }
    });
  }
  // 正式包不提供 mock 开关，调试参数也不能兑换奖励。
  G.ads = {supported, watch, cancel() { for (const cancel of Array.from(cancellations)) cancel(); },
    get busy() { return playing; }};
})();
