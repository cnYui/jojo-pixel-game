/* 平台调用集中判版本与确认结果；失败只保留内存，不能降级覆盖未知存档。 */
(function (w) {
  'use strict';
  if (w.XHSPlatform) return;
  var cfg = w.__XHS_ABIL || {}, own = Object.prototype.hasOwnProperty;
  var prefix = cfg.prefix || (cfg.keyRe && cfg.keyRe.slice(1)) || 'jojo-';
  var bundleKey = cfg.bundleKey || prefix + 'storage-v1';
  var metaKeys = ['__xhs_ab_base', '__xhs_ab_hash', '__xhs_cloud_journal'];
  var limits = {
    setStorage: 9460, getStorage: 9460, getStorageInfo: 9460, removeStorage: 9460,
    interactionOpenApi: 9490, vibrateShort: 9500, vibrateLong: 9500,
    addCloudStorage: 9510, updateCloudStorage: 9510, queryCloudStorage: 9510, removeCloudStorage: 9510,
    submitScore: 9510, getRankList: 9510, getMyRank: 9510, share: 9530,
    rewardAuthor: 9533, setCloseRetentionEnabled: 9533, setKeepScreenOn: 9550
  };
  function mini() { return w.xhs && w.xhs.miniTool; }
  function versionFrom(options) {
    var value = options && options.miniToolEnv && options.miniToolEnv.buildVersion;
    if (typeof value !== 'number' && typeof value !== 'string') return 0;
    if (!/^[1-9]\d{6,}$/.test(String(value)) || !Number.isSafeInteger(Number(value))) return 0;
    return Math.floor(Number(value) / 1000);
  }
  var client = versionFrom(w.xhs && w.xhs.launchOptions);
  function bounded(fn) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { reject(Object.assign(new Error('平台调用超时，结果未确认'), { timedOut: true })); }, 5000);
      try {
        Promise.resolve(fn()).then(function (result) { clearTimeout(timer); resolve(result); },
          function (error) { clearTimeout(timer); reject(error); });
      } catch (error) { clearTimeout(timer); reject(error); }
    });
  }
  var versionReady = Promise.resolve().then(function () {
    var m = mini();
    if (client || !m || typeof m.getLaunchOptions !== 'function') return;
    return bounded(function () { return m.getLaunchOptions(); }).then(function (options) {
      client = versionFrom(options);
    }, function () {});
  });
  function atLeast(n) { return client > 0 && client >= n; }
  function available(method) {
    var m = mini();
    return !!(client && atLeast(limits[method] || 1) && m && typeof m[method] === 'function');
  }
  function invoke(method, options) {
    if (!available(method)) return Promise.reject(new Error('当前客户端不支持 ' + method));
    return bounded(function () { return mini()[method](options); }).then(function (result) {
      if (!result || result.errMsg !== method + ':ok') {
        throw result || new Error(method + ' 未确认成功');
      }
      return result;
    });
  }
  function quiet(method, options) {
    if (!available(method)) return Promise.resolve(false);
    return invoke(method, options).then(function () { return true; }, function () { return false; });
  }
  var lastNotice = '';
  function notice(message) {
    if (typeof cfg.onNotice === 'function') { try { cfg.onNotice(message); } catch (ignore) {} }
    if (lastNotice === message) return;
    lastNotice = message;
    var d = w.document;
    if (!d || !d.createElement) return;
    function show() {
      if (!d.body) return;
      var el = d.createElement('div');
      el.setAttribute('role', 'status'); el.textContent = message;
      el.style.cssText = 'position:fixed;z-index:2147483640;top:8px;left:10%;right:10%;padding:8px;background:#221a2a;color:#fff;text-align:center;pointer-events:none';
      d.body.appendChild(el);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 6000);
    }
    if (d.body) show(); else d.addEventListener('DOMContentLoaded', show);
  }

  var memory = Object.create(null), listeners = [], initialized = false, writable = false;
  var mode = 'pending', readState = 'loading', writeState = 'idle', revision = 0, durableRevision = 0;
  var writes = Promise.resolve(true), legacy = null, rawData = null;
  function accepted(key) { return key.indexOf(prefix) === 0 || metaKeys.indexOf(key) >= 0; }
  function validValue(key, value) {
    return typeof cfg.validateValue !== 'function' || cfg.validateValue(key, value);
  }
  function copy(items) {
    var output = Object.create(null);
    Object.keys(items).forEach(function (key) { output[key] = items[key]; });
    return output;
  }
  function validateItems(items) {
    if (!items || typeof items !== 'object' || Array.isArray(items)) throw new Error('存档结构损坏');
    var output = Object.create(null);
    Object.keys(items).forEach(function (key) {
      if (!accepted(key) || typeof items[key] !== 'string') throw new Error('存档字段损坏');
      if (!validValue(key, items[key])) throw new Error('存档内容损坏');
      output[key] = items[key];
    });
    return output;
  }
  function decode(data, oldBundle) {
    if (data === '' || data === null) return null;
    if (typeof data !== 'string') throw new Error('存档返回格式不正确');
    var parsed = JSON.parse(data);
    if (!parsed || parsed.v !== 1) throw new Error('存档版本不正确');
    if (!oldBundle) return validateItems(parsed.items);
    if (!parsed.keys || typeof parsed.keys !== 'object' || Array.isArray(parsed.keys)) throw new Error('旧存档结构损坏');
    var output = Object.create(null);
    Object.keys(parsed.keys).forEach(function (key) {
      output[key.indexOf(prefix) === 0 ? key : prefix + key] = parsed.keys[key];
    });
    return validateItems(output);
  }
  function encode(items) { return JSON.stringify({ v: 1, migrated: true, items: items }); }
  function failRead(state) {
    readState = state; writable = false;
    notice(state === 'corrupt' ? '原存档数据损坏，已保留原数据，本次进度暂存于内存。' :
      '暂时无法读取原存档，已停止覆盖，本次进度暂存于内存。');
  }
  function assertReady() { if (!initialized) throw new Error('请先等待 XHSStore.ready 再读写存档'); }
  function legacyCopy() {
    var output = Object.create(null), data = w.localStorage;
    if (!data) return output;
    for (var i = 0; i < data.length; i++) {
      var key = data.key(i);
      if (key && accepted(key)) {
        var value = data.getItem(key);
        if (typeof value === 'string') output[key] = value;
      }
    }
    return validateItems(output);
  }
  async function prepareStore() {
    await versionReady;
    // 按本次授权，无 miniTool 的预览与明确旧版本可兼容；已有桥但版本未知时只留内存。
    if (!mini() || (client > 0 && client < 9460)) {
      mode = 'legacy';
      try { legacy = w.localStorage; memory = legacyCopy(); writable = !!legacy; readState = Object.keys(memory).length ? 'loaded' : 'empty'; }
      catch (error) { failRead('read-error'); }
      return;
    }
    mode = 'container';
    if (!available('getStorage') || !available('setStorage')) { failRead('unavailable'); return; }
    var result;
    try {
      // 支付返回时桥接可能还没恢复。只重读，不在结果未知时写默认进度。
      try { result = await invoke('getStorage', { key: bundleKey }); }
      catch (first) {
        if (w.XHS_VARIANT !== 'full' || (first && (first.errCode || first.timedOut))) throw first;
        result = await invoke('getStorage', { key: bundleKey });
      }
    }
    catch (error) { failRead('read-error'); return; }
    var loaded;
    rawData = result.data;
    try { loaded = decode(result.data, false); }
    catch (error) { failRead('corrupt'); return; }
    if (loaded !== null) { memory = loaded; readState = 'loaded'; writable = true; return; }
    // 先查旧容器整包，成功且确实无缓存之后才能读取历史浏览器数据。
    var oldKeys = cfg.legacyBundleKeys || [];
    for (var i = 0; i < oldKeys.length; i++) {
      try { result = await invoke('getStorage', { key: oldKeys[i] }); }
      catch (error) { failRead('read-error'); return; }
      try { loaded = decode(result.data, true); }
      catch (error) { rawData = result.data; failRead('corrupt'); return; }
      if (loaded !== null) break;
    }
    // 完整版从首版起就用独立容器存档。首次进入时不能依赖 WebView 开放浏览器存储。
    if (loaded === null && w.XHS_VARIANT === 'full') {
      memory = Object.create(null); readState = 'empty'; writable = true;
      return;
    }
    if (loaded === null) {
      try { loaded = legacyCopy(); }
      catch (error) { failRead(error instanceof SyntaxError ? 'corrupt' : 'read-error'); return; }
    }
    memory = loaded; readState = Object.keys(memory).length ? 'loaded' : 'empty';
    try {
      await invoke('setStorage', { key: bundleKey, data: encode(memory) });
      var verified = decode((await invoke('getStorage', { key: bundleKey })).data, false);
      if (!verified || JSON.stringify(verified) !== JSON.stringify(memory)) throw new Error('迁移读回不一致');
      writable = true; writeState = 'saved';
    } catch (error) {
      writable = false; writeState = 'failed';
      notice('存档迁移尚未确认，原数据已保留，本次进度暂存于内存。');
    }
  }
  function publish(key) {
    listeners.slice().forEach(function (fn) { try { fn(key); } catch (ignore) {} });
  }
  function persist() {
    var snapshot = copy(memory), current = revision;
    if (!writable) {
      writeState = 'blocked'; notice('存档尚未保存，已保留当前进度，请稍后重试。');
      return Promise.resolve(false);
    }
    writeState = 'pending';
    writes = writes.then(async function () {
      try {
        if (mode === 'legacy') {
          var oldKeys = [];
          for (var i = 0; i < legacy.length; i++) { var key = legacy.key(i); if (key && accepted(key)) oldKeys.push(key); }
          oldKeys.forEach(function (key) { if (!own.call(snapshot, key)) legacy.removeItem(key); });
          Object.keys(snapshot).forEach(function (key) { legacy.setItem(key, snapshot[key]); });
        } else await invoke('setStorage', { key: bundleKey, data: encode(snapshot) });
        durableRevision = current; writeState = current === revision ? 'saved' : 'pending';
        return true;
      } catch (error) {
        writeState = 'failed'; notice('存档写入未获确认，当前进度仍保留在内存中。'); return false;
      }
    });
    return writes;
  }
  var store = {
    getItem: function (key) { assertReady(); key = String(key); return own.call(memory, key) ? memory[key] : null; },
    setItem: function (key, value) {
      assertReady(); key = String(key); if (!accepted(key)) throw new Error('存档键不属于当前游戏');
      value = String(value); if (!validValue(key, value)) throw new Error('存档内容损坏，未覆盖原数据');
      memory[key] = value; revision++; var result = persist(); publish(key); return result;
    },
    removeItem: function (key) {
      assertReady(); key = String(key); if (!accepted(key)) throw new Error('存档键不属于当前游戏');
      delete memory[key]; revision++; var result = persist(); publish(key); return result;
    },
    keys: function () { assertReady(); return Object.keys(memory); },
    key: function (index) { return store.keys()[index] || null; },
    watch: function (fn) {
      listeners.push(fn); return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
    },
    flush: async function () {
      // 等待期间若又有结算写入，必须等到最新一笔返回才报告已保存。
      var batch;
      do { batch = writes; await batch; } while (batch !== writes);
      return writable && durableRevision === revision && writeState !== 'failed';
    },
    retry: function () { assertReady(); return persist(); },
    replace: function (items) {
      assertReady(); var next = validateItems(items);
      memory = next; revision++; var result = persist(); publish(null); return result;
    },
    status: function () {
      return { mode: mode, read: readState, write: writeState, writable: writable, persisted: writable && durableRevision === revision && writeState !== 'failed', rawData: rawData };
    }
  };
  Object.defineProperty(store, 'length', { get: function () { return store.keys().length; } });
  store.ready = prepareStore().catch(function () { failRead('read-error'); }).then(function () { initialized = true; return store.status(); });
  w.XHSStore = w.__XHS_SAVE = store;

  var hapticMap = { tap: 'light', light: 'light', hit: 'medium', hurt: 'heavy', parry: 'heavy', ultimate: 'heavy', finish: 'long' };
  var hapticGap = { tap: 60, light: 60, hit: 60, hurt: 120, parry: 100, ultimate: 250, finish: 500 };
  var lastHaptic = Object.create(null), hapticTimes = [];
  w.XHSHaptic = { fire: function (kind) {
    if (!own.call(hapticMap, kind)) return false;
    var method = kind === 'finish' ? 'vibrateLong' : 'vibrateShort', now = Date.now();
    if (!available(method) || (own.call(lastHaptic, kind) && now - lastHaptic[kind] < hapticGap[kind])) return false;
    hapticTimes = hapticTimes.filter(function (time) { return now - time < 1000; });
    if (hapticTimes.length >= 12) return false;
    lastHaptic[kind] = now; hapticTimes.push(now);
    quiet(method, kind === 'finish' ? undefined : { type: hapticMap[kind] });
    return true;
  } };

  var autoPrompted = false, rewardBusy = false, lastReward = -Infinity;
  var rewardMark = '\n__jojo_xhs_reward_' + (cfg.id || prefix) + '__=1';
  var reward = {
    available: function () { return w.XHS_REWARD !== false && available('rewardAuthor'); },
    open: function () {
      if (!reward.available() || rewardBusy || Date.now() - lastReward < 800) return Promise.resolve(false);
      rewardBusy = true; lastReward = Date.now();
      // 只返回面板接口是否完成；没有支付结果，更不能修改任何玩法数据。
      return quiet('rewardAuthor').then(function (opened) { rewardBusy = false; return opened; });
    },
    autoPromptOnce: function () {
      if (!reward.available() || autoPrompted) return Promise.resolve(false);
      autoPrompted = true;
      try {
        // window.name 随当前容器刷新保留，避免云档恢复刷新后二次自动弹出；不碰浏览器 Storage。
        if (String(w.name || '').indexOf(rewardMark) >= 0) return Promise.resolve(false);
        w.name = String(w.name || '') + rewardMark;
      } catch (ignore) {}
      return reward.open();
    },
    enableRetention: function () {
      return reward.available() ? quiet('setCloseRetentionEnabled', { enabled: true }) : Promise.resolve(false);
    }
  };
  function createGameStore() {
    var hooks = [];
    function reload() { hooks.slice().forEach(function (fn) { try { fn(); } catch (ignore) {} }); }
    var bridge = {
      get: function (key, fallback) {
        var raw = store.getItem(prefix + key);
        if (raw === null) return fallback;
        try { return JSON.parse(raw); } catch (error) { return fallback; }
      },
      set: function (key, value) {
        var raw;
        try { raw = JSON.stringify(value); } catch (error) { return Promise.resolve(false); }
        return typeof raw === 'string' ? store.setItem(prefix + key, raw) : Promise.resolve(false);
      },
      remove: function (key) { return store.removeItem(prefix + key); },
      hydrate: function () { return store.ready; }, flush: store.flush, reload: reload,
      onLoad: function (fn) { hooks.push(fn); },
      status: function () {
        var status = store.status();
        return Object.assign({}, status, { local: mode === 'legacy' ? status.persisted : null,
          xhs: mode === 'container' ? status.persisted : null, hasXhs: available('getStorage') });
      }
    };
    store.watch(function (key) { if (key === null) reload(); });
    return bridge;
  }
  w.XHSPlatform = {
    ready: versionReady, getBuildVersion: function () { return client; }, atLeast: atLeast,
    available: available, call: invoke, notice: notice, config: cfg, store: store, reward: reward,
    createGameStore: createGameStore,
    enableRetention: reward.enableRetention,
    keepScreenOn: function (on) { return typeof on === 'boolean' ? quiet('setKeepScreenOn', { keepScreenOn: on }) : Promise.resolve(false); },
    share: function (options) { return invoke('share', options); },
    comment: function (options) { return invoke('interactionOpenApi', options); },
    postNote: function (options) { return invoke('postNote', options); }
  };
})(window);
