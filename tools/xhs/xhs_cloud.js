/* 云端写入先记操作日志，UNKNOWN 只能查询；旧版 n/c/t/d 分片继续可恢复。 */
(function (w) {
  'use strict';
  var api = w.XHSPlatform, store = w.XHSStore;
  if (!api || api.cloud) return;
  var cfg = api.config, journalKey = '__xhs_cloud_journal', journal = [], journalLoaded = false;
  var cloudDenied = false, rankDenied = false, mutationQueue = Promise.resolve();
  function stable(value) {
    if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
    if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(function (key) {
      return JSON.stringify(key) + ':' + stable(value[key]);
    }).join(',') + '}';
    return JSON.stringify(value);
  }
  async function call(method, params) {
    if (rankDenied && ['submitScore', 'getRankList', 'getMyRank'].indexOf(method) >= 0) throw new Error('排行榜未授权');
    try { return await api.call(method, params); }
    catch (error) {
      if (error && error.errCode === 1006) cloudDenied = true;
      if (error && error.errCode === 1005) rankDenied = true;
      throw error;
    }
  }
  function cloudAvailable() {
    return !cloudDenied && ['addCloudStorage', 'updateCloudStorage', 'queryCloudStorage', 'removeCloudStorage'].every(api.available);
  }
  async function queryAll(options) {
    if (cloudDenied) throw new Error('云存档未授权');
    options = Object.assign({}, options || {});
    var output = [], seen = Object.create(null), cursor = options.cursor;
    while (true) {
      var params = Object.assign({}, options);
      if (cursor) params.cursor = cursor; else delete params.cursor;
      var page = await call('queryCloudStorage', params);
      if (!Array.isArray(page.items)) throw new Error('云查询未返回有效数据');
      output = output.concat(page.items);
      if (options.ids || !page.nextCursor) return output;
      cursor = page.nextCursor;
      if (typeof cursor !== 'string' || seen[cursor]) throw new Error('云查询游标异常');
      seen[cursor] = true;
    }
  }
  async function loadJournal() {
    await store.ready;
    if (journalLoaded) return;
    var raw = store.getItem(journalKey);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.some(function (op) {
        return !op || ['addCloudStorage', 'updateCloudStorage', 'removeCloudStorage'].indexOf(op.method) < 0 ||
          !op.params || !Array.isArray(op.data);
      })) throw new Error('云操作日志损坏，已停止写入');
      journal = parsed;
      journal.forEach(function (op) { op.signature = stable({ method: op.method, params: op.params }); });
    }
    journalLoaded = true;
  }
  async function saveJournal() {
    var serialized = JSON.stringify(journal.map(function (op) { return { method: op.method, params: op.params, data: op.data }; }));
    if (!await store.setItem(journalKey, serialized) || !await store.flush()) {
      throw new Error('云操作日志尚未持久化，已停止发送');
    }
  }
  function summary(op) {
    var unknown = op.data.some(function (item) { return item.status === 'UNKNOWN'; });
    var failed = op.data.some(function (item) { return item.status === 'FAILED'; });
    return { status: unknown ? 'UNKNOWN' : failed ? 'FAILED' : 'SUCCESS', data: op.data.map(function (item) { return Object.assign({}, item); }) };
  }
  async function reconcile(op) {
    var pending = op.data.filter(function (item) { return item.status === 'UNKNOWN'; });
    if (!pending.length) return summary(op);
    try {
      var options = { collection: op.params.collection };
      if (op.method !== 'addCloudStorage') options.ids = pending.map(function (item) { return item.id; });
      var rows = await queryAll(options);
      op.data.forEach(function (result, index) {
        if (result.status !== 'UNKNOWN') return;
        if (op.method === 'removeCloudStorage') {
          if (!rows.some(function (row) { return row.id === result.id; })) result.status = 'SUCCESS';
        } else {
          var expected = op.params.items[index].content;
          var matches = rows.filter(function (row) {
            return typeof row.id === 'string' && row.id && (op.method === 'addCloudStorage' || row.id === result.id) && stable(row.content) === stable(expected);
          });
          // 未查到不等于失败，后端可能尚未可见，保留 UNKNOWN 且禁止重发。
          if (matches.length === 1) { result.id = matches[0].id; result.status = 'SUCCESS'; }
        }
      });
      await saveJournal();
    } catch (error) {
      if (cloudDenied) throw error;
    }
    return summary(op);
  }
  function mutate(method, params) {
    var run = mutationQueue.then(async function () {
      if (!cloudAvailable()) throw new Error('云存档暂不可用');
      await loadJournal();
      // 参数先序列化成独立快照，调用者后续改对象不会改变待确认内容。
      params = JSON.parse(JSON.stringify(params));
      var signature = stable({ method: method, params: params });
      var previous = journal.filter(function (op) { return op.signature === signature; })[0];
      if (previous && summary(previous).status !== 'FAILED') return reconcile(previous);
      // 同分类有未知结果时也不允许换一个时间戳重发同一份存档。
      var unresolved = journal.filter(function (op) {
        return op.params.collection === params.collection && op.data.some(function (item) { return item.status === 'UNKNOWN'; });
      });
      for (var j = 0; j < unresolved.length; j++) {
        if ((await reconcile(unresolved[j])).status === 'UNKNOWN') return summary(unresolved[j]);
      }
      var inputs = method === 'removeCloudStorage' ? params.ids : params.items;
      if (!params.collection || !Array.isArray(inputs) || !inputs.length) throw new Error('云存档参数为空');
      if (method !== 'addCloudStorage') {
        var ids = method === 'removeCloudStorage' ? inputs : inputs.map(function (item) { return item.id; });
        if (ids.some(function (id, i) { return typeof id !== 'string' || !id || ids.indexOf(id) !== i; })) throw new Error('云存档 id 不合法或重复');
      }
      if (method !== 'removeCloudStorage' && inputs.some(function (item) {
        return !item || !item.content || typeof item.content !== 'object' || Array.isArray(item.content);
      })) throw new Error('云存档 content 必须为对象');
      var op = previous || { signature: signature, method: method, params: params, data: inputs.map(function (item) {
        return { id: method === 'removeCloudStorage' ? item : item.id || '', status: 'UNKNOWN' };
      }) };
      var active = [], before = op.data.map(function (item) { return Object.assign({}, item); });
      op.data.forEach(function (item, index) {
        // 再次显式调用时只重放已确认失败项，成功项与未知项都不能重复发送。
        if (!previous || item.status === 'FAILED') { active.push(index); item.status = 'UNKNOWN'; }
      });
      var request = Object.assign({}, params);
      request[method === 'removeCloudStorage' ? 'ids' : 'items'] = active.map(function (index) { return inputs[index]; });
      // 在请求之前落日志，刷新、超时或进程中断后也只会查询，不能重复新增。
      if (!previous) journal.push(op);
      try { await saveJournal(); }
      catch (error) { if (previous) op.data = before; else journal.pop(); throw error; }
      try {
        var response = await call(method, request), data = response.data;
        active.forEach(function (index, responseIndex) {
          var result = op.data[index], item = Array.isArray(data) && data[responseIndex];
          if (!item || ['SUCCESS', 'FAILED', 'UNKNOWN'].indexOf(item.status) < 0) return;
          if (method !== 'addCloudStorage' && item.id && item.id !== result.id) return;
          if (typeof item.id === 'string' && item.id) result.id = item.id;
          result.status = item.status === 'SUCCESS' && method === 'addCloudStorage' && !result.id ? 'UNKNOWN' : item.status;
        });
      } catch (error) {
        // 2004、桥接超时或无结果均不证明失败，保留 UNKNOWN；明确拒绝才可判失败。
        if (error && [1001, 10001, 1002, 1003, 10003, 1006, 2001, 2005, 2008, 2009].indexOf(error.errCode) >= 0) {
          active.forEach(function (index) { op.data[index].status = 'FAILED'; });
        }
        if (cloudDenied) { await saveJournal(); throw error; }
      }
      await saveJournal();
      var result = await reconcile(op);
      if (result.status !== 'UNKNOWN') {
        // 只压缩已经确认的旧日志，未知操作永远保留；近期确认结果用于请求去重。
        var confirmed = journal.filter(function (item) { return !item.data.some(function (entry) { return entry.status === 'UNKNOWN'; }); });
        if (confirmed.length > 2 || JSON.stringify(confirmed).length > 150000) {
          var keep = confirmed.slice(-2);
          while (keep.length > 1 && JSON.stringify(keep).length > 150000) keep.shift();
          journal = journal.filter(function (item) { return keep.indexOf(item) >= 0 || item.data.some(function (entry) { return entry.status === 'UNKNOWN'; }); });
          await saveJournal();
        }
      }
      return result;
    });
    mutationQueue = run.catch(function () {});
    return run;
  }
  api.cloud = {
    available: cloudAvailable, queryAll: queryAll,
    add: function (params) { return mutate('addCloudStorage', params); },
    update: function (params) { return mutate('updateCloudStorage', params); },
    remove: function (params) { return mutate('removeCloudStorage', params); }
  };
  api.ranking = {
    available: function () { return !rankDenied && ['submitScore', 'getRankList', 'getMyRank'].every(api.available); },
    submit: function (score, board) { return call('submitScore', { score: score, board: board || 1 }); },
    list: function (period, board) { return call('getRankList', { period: period || 'all', board: board || 1 }); },
    mine: function (period, board) { return call('getMyRank', { period: period || 'all', board: board || 1 }); }
  };

  var include = new RegExp(cfg.keyRe || '^jojo-'), exclude = new RegExp(cfg.ignoreRe || '^$');
  var state = { on: false, dead: false, ready: false, busy: false, dirty: false, ids: [], t: 0, info: '' };
  var timer = null, restoring = false, startPromise = null, generation = 0, conflictBlocked = false;
  function relevant(key) { return include.test(key) && !exclude.test(key); }
  function collect() {
    var data = Object.create(null);
    store.keys().sort().filter(relevant).forEach(function (key) { data[key] = store.getItem(key); });
    return data;
  }
  function fingerprint(data) {
    var text = Object.keys(data).sort().map(function (key) { return key + '=' + data[key]; }).join('\n');
    var hash = 5381;
    for (var i = 0; i < text.length; i++) hash = (hash << 5) + hash + text.charCodeAt(i) | 0;
    return String(hash);
  }
  function bytes(text) { return unescape(encodeURIComponent(text)).length; }
  function split(data, stamp) {
    var chunks = [], chunk = Object.create(null);
    Object.keys(data).forEach(function (key) {
      var next = Object.assign({}, chunk); next[key] = data[key];
      if (bytes(JSON.stringify({ n: 0, c: 999, t: stamp, d: next })) > 50000) {
        if (!Object.keys(chunk).length) throw new Error('单项存档过大，云端备份未发送');
        chunks.push(chunk); chunk = Object.create(null); chunk[key] = data[key];
        if (bytes(JSON.stringify(chunk)) > 49000) throw new Error('单项存档过大，云端备份未发送');
      } else chunk = next;
    });
    chunks.push(chunk);
    return chunks.map(function (part, i) { return { n: i, c: chunks.length, t: stamp, d: part }; });
  }
  async function latest() {
    var rows = await queryAll({ collection: 'save', limit: 20 });
    rows = rows.filter(function (row) {
      var c = row.content;
      return c && Number.isInteger(c.n) && Number.isInteger(c.c) && c.c > 0 && c.n >= 0 && c.n < c.c && Number.isSafeInteger(c.t) && c.t > 0 &&
        c.d && typeof c.d === 'object' && !Array.isArray(c.d) && Object.keys(c.d).every(function (key) { return relevant(key) && typeof c.d[key] === 'string'; });
    });
    if (!rows.length) return null;
    var stamp = Math.max.apply(null, rows.map(function (row) { return row.content.t; }));
    var newest = rows.filter(function (row) { return row.content.t === stamp; }).sort(function (a, b) { return a.content.n - b.content.n; });
    var count = newest[0].content.c, data = Object.create(null), seen = Object.create(null);
    var complete = newest.length === count;
    newest.forEach(function (row) {
      if (row.content.c !== count || seen[row.content.n]) complete = false;
      seen[row.content.n] = true;
      Object.keys(row.content.d).forEach(function (key) { if (Object.prototype.hasOwnProperty.call(data, key)) complete = false; data[key] = row.content.d[key]; });
    });
    return { t: stamp, complete: complete, d: data, ids: newest.map(function (row) { return row.id; }), allIds: rows.map(function (row) { return row.id; }) };
  }
  async function restore(snapshot) {
    await store.ready;
    if (!snapshot || !snapshot.complete || !store.status().writable) return false;
    var merged = Object.create(null);
    // 保留云日志和非云业务项，一次替换整包，全部持久化确认后才刷新。
    store.keys().filter(function (key) { return !relevant(key); }).forEach(function (key) { merged[key] = store.getItem(key); });
    Object.keys(snapshot.d).forEach(function (key) {
      if (!relevant(key) || typeof snapshot.d[key] !== 'string') throw new Error('云档字段损坏');
      JSON.parse(snapshot.d[key]); merged[key] = snapshot.d[key];
    });
    merged.__xhs_ab_base = String(snapshot.t); merged.__xhs_ab_hash = fingerprint(snapshot.d);
    restoring = true;
    try {
      if (!await store.replace(merged) || !await store.flush()) { api.notice('云档尚未保存到本机，已保留当前页面。'); return false; }
      if (typeof cfg.afterRestore === 'function') { await cfg.afterRestore(store); if (!await store.flush()) return false; }
      if (w.location && typeof w.location.reload === 'function') w.location.reload();
      return true;
    } finally { restoring = false; }
  }
  async function push() {
    if (!state.ready) {
      if (!await start() || !state.ready || conflictBlocked) return false;
      if (!state.dirty) return true;
    }
    if (state.busy || !state.ready || conflictBlocked || !cloudAvailable() || !store.status().writable) return false;
    state.busy = true; state.dirty = false;
    var current = generation;
    try {
      // 每次先重新查询 ids；上次 UNKNOWN 经对账后不会被当成新档再新增。
      await loadJournal();
      for (var p = 0; p < journal.length; p++) {
        if (journal[p].data.some(function (item) { return item.status === 'UNKNOWN'; }) && (await reconcile(journal[p])).status === 'UNKNOWN') {
          state.info = '云存档结果待确认'; state.dirty = true; return false;
        }
      }
      var previous = await latest(), data = collect(), stamp = Math.max(Date.now(), previous ? previous.t + 1 : 1);
      var content = split(data, stamp), oldIds = previous ? previous.ids : [], ids = [];
      for (var i = 0; i < content.length; i++) {
        var params = { collection: 'save', items: [{ content: content[i] }] };
        if (oldIds[i]) params.items[0].id = oldIds[i];
        var result = await (oldIds[i] ? api.cloud.update(params) : api.cloud.add(params));
        if (result.status !== 'SUCCESS') { state.info = result.status === 'UNKNOWN' ? '云存档结果待确认' : '云存档同步失败'; state.dirty = true; return false; }
        ids.push(result.data[0].id);
      }
      var stale = previous ? previous.allIds.filter(function (id) { return ids.indexOf(id) < 0; }) : [];
      stale = stale.filter(function (id, index) { return stale.indexOf(id) === index; });
      if (stale.length && (await api.cloud.remove({ collection: 'save', ids: stale })).status !== 'SUCCESS') {
        state.info = '旧云档清理尚未确认'; state.dirty = true; return false;
      }
      state.ids = ids; state.t = stamp;
      if (generation === current) {
        if (!await store.setItem('__xhs_ab_base', String(stamp)) || !await store.setItem('__xhs_ab_hash', fingerprint(data)) || !await store.flush()) {
          state.info = '云档已写入，本机同步标记尚未保存'; state.dirty = true; return false;
        }
      }
      state.info = '云存档已同步'; return true;
    } catch (error) {
      state.dead = cloudDenied; state.info = cloudDenied ? '云存档未开通' : '云存档同步失败，原数据已保留'; state.dirty = true; return false;
    } finally { state.busy = false; if (generation !== current && !state.dead) schedule(); }
  }
  function schedule() {
    if (restoring) return;
    state.dirty = true;
    if (!state.ready || state.dead || timer) return;
    timer = setTimeout(function () { timer = null; if (state.dirty) push(); }, 25000);
  }
  async function start() {
    if (startPromise) return startPromise;
    startPromise = (async function () {
      await store.ready; await api.ready;
      if (!cloudAvailable() || !store.status().writable) return false;
      state.on = true;
      try {
        var snapshot = await latest(); state.ready = true;
        if (!snapshot) return Object.keys(collect()).length ? push() : true;
        state.ids = snapshot.ids; state.t = snapshot.t;
        if (!snapshot.complete) { conflictBlocked = true; state.info = '云档不完整，已保留双方数据'; return false; }
        var data = collect(), base = Number(store.getItem('__xhs_ab_base')) || 0;
        var unchanged = fingerprint(data) === store.getItem('__xhs_ab_hash');
        if (!Object.keys(data).length || (base && snapshot.t !== base && unchanged)) return restore(snapshot);
        if (snapshot.t === base) { if (!unchanged) schedule(); return true; }
        // 发生冲突交给 UI 选择，不能自动拿本机旧数据覆盖新云档。
        conflictBlocked = true; state.conflict = snapshot; state.info = '发现不同的云端存档'; return true;
      } catch (error) {
        startPromise = null; state.dead = cloudDenied;
        state.info = cloudDenied ? '云存档未开通' : '云存档读取失败，原数据已保留'; return false;
      }
    })();
    return startPromise;
  }
  store.watch(function (key) {
    if (!restoring && (key === null || relevant(String(key)))) { generation++; schedule(); }
  });
  api.cloudSave = {
    start: start, collect: collect, latest: latest, push: push, restore: restore,
    keepLocal: function () { conflictBlocked = false; state.conflict = null; return push(); },
    state: function () { return Object.assign({}, state, { ids: state.ids.slice() }); }
  };
  w.__XHS_ABIL_API = api.cloudSave;
  if (w.addEventListener) w.addEventListener('pagehide', function () { if (state.dirty && state.ready) push(); });
})(window);
