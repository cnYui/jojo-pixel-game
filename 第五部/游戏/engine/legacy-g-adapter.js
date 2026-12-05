// 唯一的 G 边界：读取旧表生成契约副本，不代理、不冻结、不回写运行时表。
'use strict';
(function (root) {
  const own = (o, key) => Object.prototype.hasOwnProperty.call(o, key);
  function importLegacy(G, registry) {
    const errors = [], add = (type, record) => {
      try { registry.register(type, record); }
      catch (error) { errors.push({ code: 'import', type, id: record.id, message: String(error) }); }
    };
    const D = G.D || {}, kits = G.KITS || {};
    const legacy = (table, key, value) => ({ table, key, value });
    function moveIds(kit) {
      const ids = new Set();
      function visit(value) {
        if (!value || typeof value !== 'object') return;
        for (const [key, item] of Object.entries(value)) {
          if (['combo', 'moves', 'move', 'finisher'].includes(key)) {
            for (const id of [].concat(item || [])) if (typeof id === 'string') ids.add(id);
          }
          visit(item);
        }
      }
      visit(kit); return Array.from(ids);
    }
    for (const [id, value] of Object.entries(kits)) {
      const stats = {};
      for (const key of ['hp', 'speed']) if (own(value, key)) stats[key] = value[key];
      add('kit', { id, stats, moveIds: moveIds(value), ...(value.standId ? { standId: value.standId } : {}), legacy: legacy('KITS', id, value) });
    }
    for (const [id, value] of Object.entries(G.MOVES || {})) {
      const record = { id, legacy: legacy('MOVES', id, value) };
      const mapped = { slot: 'slot', reach: 'range', dmg: 'damage', energy: 'energy', word: 'jpText' };
      for (const [from, to] of Object.entries(mapped)) if (own(value, from)) record[to] = value[from];
      // [99,99] 在旧引擎里表示关闭命中窗口，不是九十九秒的前摇。
      if (Array.isArray(value.active) && !(value.melee === false && value.active[0] === 99 && value.active[1] === 99)) {
        record.windupMs = value.active[0] * 1000;
        record.activeMs = (value.active[1] - value.active[0]) * 1000;
        if (own(value, 'dur')) record.recoveryMs = (value.dur - value.active[1]) * 1000;
      }
      if (own(value, 'dur')) record.durationMs = value.dur * 1000;
      add('move', record);
    }
    for (const [id, value] of Object.entries(D.stands || {})) {
      add('stand', { id, ownerIds: Object.keys(kits).filter(k => kits[k].standId === id), legacy: legacy('D.stands', id, value) });
    }
    for (const [id, value] of Object.entries(D.bg || {})) add('background', { id, legacy: legacy('D.bg', id, value) });
    // 现有资源以 JS 分包交付；登记真实包路径，不能虚构发布包中不存在的独立 PNG。
    for (const [id, value] of Object.entries(D.packs || {})) if (value.file) {
      add('asset', { id: 'legacy_pack/' + id, kind: 'script_pack', path: value.file, legacy: legacy('D.packs', id, value) });
    }
    for (const [id, value] of Object.entries(D.audio?.music || {})) if (value.file) {
      add('asset', { id: 'legacy_music/' + id, kind: 'music', path: value.file, legacy: legacy('D.audio.music', id, value) });
    }
    for (const [id, value] of Object.entries(D.video || {})) for (const key of ['src', 'webm']) if (value[key]) {
      add('asset', { id: 'legacy_video/' + id + '/' + key, kind: 'video', path: value[key], legacy: legacy('D.video', id, value) });
    }
    for (const [id, value] of Object.entries(G.STAGES || {})) {
      const record = { id, legacy: legacy('STAGES', id, value) };
      if (own(value, 'bg')) record.background = value.bg;
      if (own(value, 'x0') && own(value, 'x1')) record.worldBounds = [value.x0, value.x1];
      if (own(value, 'yMin') && own(value, 'yMax')) record.walkRange = [value.yMin, value.yMax];
      for (const [from, to] of Object.entries({ camX: 'camera', 'music': 'music', dlgPos: 'dialoguePosition', props: 'props', npcs: 'npcs', hotspots: 'hotspots', triggers: 'triggers' })) {
        if (own(value, from)) record[to] = value[from];
      }
      add('stage', record);
    }
    for (const [id, run] of Object.entries(G.STORY || {})) add('story', { id, run, legacy: legacy('STORY', id, run) });
    for (const value of G.CHAPTERS || []) add('chapter', { id: value.key, title: value.title, story: value.key, legacy: legacy('CHAPTERS', value.key, value) });
    for (const [id, value] of Object.entries(G.P5_EPISODES || {})) add('episode', { id, legacy: legacy('P5_EPISODES', id, value) });
    return Object.freeze({ errors, diagnostics: registry.validate(),
      counts: Object.fromEntries(registry.types().map(type => [type, registry.list(type).length])) });
  }
  function exportLegacy(registry) {
    const result = {};
    for (const [type, table] of Object.entries({ kit: 'KITS', move: 'MOVES', stage: 'STAGES', story: 'STORY', episode: 'P5_EPISODES' })) {
      const entries = registry.list(type).filter(record => record.legacy?.table === table);
      result[table] = table === 'P5_EPISODES' && !entries.length ? undefined :
        Object.fromEntries(entries.map(record => [record.legacy.key, record.legacy.value]));
    }
    result.CHAPTERS = registry.list('chapter').filter(record => record.legacy?.table === 'CHAPTERS').map(record => record.legacy.value);
    return result;
  }
  const api = { importLegacy, exportLegacy };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.JoJo = root.JoJo || {};
    root.JoJo.legacy = api;
    // 检查记录只交给测试读取；记下的错误不能打断现有游戏的启动。
    try { api.result = importLegacy(root.G || {}, root.JoJo.data); }
    catch (error) { api.result = { errors: [{ code: 'import', message: String(error) }] }; }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
