// 契约校验保持纯函数，旧表缺少的新字段留到以后再补，避免用猜测补齐数值。
'use strict';
// 检查结果只供控制台和测试读取，字库里没有的字采用转义，避免为重构重做图片。
(function (root) {
  const required = {
    hero: ['name', 'role', 'partyOrder', 'standId', 'portraitFront', 'spriteSet', 'stats', 'moveIds'],
    enemy: ['name', 'role', 'standId', 'portraitFront', 'spriteSet', 'stats', 'moveIds', 'aiProfile'],
    stand: ['name', 'ownerIds'], kit: ['legacy'],
    move: ['slot', 'kind', 'windupMs', 'activeMs', 'recoveryMs', 'range', 'damage', 'energy'],
    stage: ['chapterId', 'background', 'worldBounds', 'walkRange', 'props', 'npcs', 'hotspots', 'triggers'],
    chapter: ['title', 'lead', 'partyIds', 'stageIds', 'encounterIds', 'story'],
    story: ['run'], asset: ['kind', 'path', 'source', 'license', 'reuseScope'],
    hud: ['canvasSize', 'portraitAnchor', 'portraitView', 'portraitSize', 'bars', 'labels', 'font', 'colors', 'layerOrder', 'animationMs'],
    fx: ['rendererId', 'durationMs', 'layer', 'anchor', 'palette', 'textLocale'],
    background: ['legacy'], episode: ['legacy'], renderer: ['draw'],
    release: ['platform', 'entry', 'orientation', 'assetManifest', 'exclude', 'byteLimit', 'buildCommand', 'qaCommand', 'revision'],
  };
  const own = (o, key) => Object.prototype.hasOwnProperty.call(o, key);
  const isObject = o => !!o && typeof o === 'object' && !Array.isArray(o);
  function fields(type, record) {
    const errors = [], fail = (field, message) => errors.push({ code: 'field', type, id: record?.id, field, message });
    if (!own(required, type)) { fail('type', '未知实体\u7c7b型'); return errors; }
    if (!isObject(record)) { fail('record', '记录必须为对象'); return errors; }
    if (typeof record.id !== 'string' || !record.id.trim()) fail('id', '缺少 ID');
    const legacy = isObject(record.legacy);
    if (legacy && (typeof record.legacy.table !== 'string' || typeof record.legacy.key !== 'string' || !own(record.legacy, 'value'))) fail('legacy', '\u517c容记录必须保留来\u6e90表、原键与完整原值');
    if (!legacy && typeof record.id === 'string' && !/^[a-z][a-z0-9_]*$/.test(record.id) && type !== 'asset') fail('id', '新实体 ID 应用小写 snake_case');
    if (!legacy) for (const key of required[type]) if (!own(record, key)) fail(key, '缺少必需字段');
    if (type === 'asset' && !own(record, 'path')) fail('path', '缺少\u7d20材路径');
    for (const [key, value] of Object.entries(record)) {
      if (/Ms$/.test(key) && (!Number.isFinite(value) || value < 0)) fail(key, '时间必须为\u975e负毫秒');
      if (/Ids$/.test(key) && (!Array.isArray(value) || value.some(v => typeof v !== 'string' || !v))) fail(key, '引用必须为 ID 数组');
    }
    for (const key of ['name', 'title', 'slot', 'kind', 'aiProfile', 'path', 'source', 'license', 'rendererId', 'layer']) {
      if (own(record, key) && (typeof record[key] !== 'string' || !record[key].trim())) fail(key, '字段必须为\u975e空字符串');
    }
    for (const key of ['damage', 'energy', 'partyOrder', 'byteLimit']) if (own(record, key) && (!Number.isFinite(record[key]) || record[key] < 0)) fail(key, '数值必须\u975e负');
    if (own(record, 'stats')) {
      if (!isObject(record.stats)) fail('stats', 'stats 必须为对象');
      else for (const key of ['hp', 'speed']) {
        const value = record.stats[key];
        if ((!legacy || own(record.stats, key)) && (!Number.isFinite(value) || value < 0 || (key === 'hp' && value === 0))) fail('stats.' + key, '生命值必须大于零，速度必须\u975e负');
      }
    }
    for (const key of ['range', 'worldBounds', 'walkRange']) if (own(record, key)) {
      const value = record[key];
      if (!Array.isArray(value) || value.length !== 2 || value.some(n => !Number.isFinite(n)) || value[0] > value[1]) fail(key, '区间必须为两个递\u589e数值');
    }
    for (const key of ['canvasSize', 'portraitSize']) if (own(record, key)) {
      if (!Array.isArray(record[key]) || record[key].length !== 2 || record[key].some(n => !Number.isFinite(n) || n <= 0)) fail(key, '尺\u5bf8必须为两个正数');
    }
    for (const key of ['run', 'draw']) if (own(record, key) && typeof record[key] !== 'function') fail(key, '必须为\u51fd数');
    if (type === 'hero' && record.role !== undefined && record.role !== 'hero') fail('role', '主角角色必须为 hero');
    if (type === 'enemy' && record.role !== undefined && !['enemy', 'boss'].includes(record.role)) fail('role', '敌方角色必须为 enemy 或 boss');
    if (type === 'move' && !legacy && !record.ownerId && !record.aiProfile) fail('ownerId', '招式需要 ownerId 或 aiProfile');
    if (type === 'asset' && record.reuseScope !== undefined && !['shared', 'part_only'].includes(record.reuseScope)) fail('reuseScope', '\u7d20材复用范围无效');
    if (type === 'asset' && typeof record.path === 'string' && (/^(?:[a-z]+:|\/|\\)/i.test(record.path) || record.path.split(/[\\/]/).includes('..'))) fail('path', '\u7d20材必须使用包内相对路径');
    if (type === 'hud' && record.portraitView !== 'front') fail('portraitView', 'HUD 必须使用正面头像');
    if (type === 'release' && record.orientation !== 'landscape') fail('orientation', '发布必须横屏');
    return errors;
  }
  function references(type, record) {
    const refs = [], add = (field, types, id) => { if (id != null && id !== '') refs.push({ field, types, id }); };
    const one = (field, types) => add(field, types, record[field]);
    const many = (field, types) => { if (Array.isArray(record[field])) record[field].forEach(id => add(field, types, id)); };
    if (['hero', 'enemy', 'kit'].includes(type)) {
      one('standId', ['stand']); many('moveIds', ['move']);
      if (type !== 'kit') { one('portraitFront', ['asset']); one('spriteSet', ['asset']); }
    }
    if (type === 'stand') { many('ownerIds', ['hero', 'enemy', 'kit']); one('oldSprite', ['asset']); one('summonSfx', ['asset']); }
    if (type === 'move') { one('ownerId', ['hero', 'enemy', 'kit']); one('sfxId', ['asset']); many('fxIds', ['fx']); }
    if (type === 'stage') { one('chapterId', ['chapter']); one('background', record.legacy ? ['background'] : ['asset']); }
    if (type === 'chapter') {
      one('lead', ['hero', 'kit']); many('partyIds', ['hero', 'kit']); many('stageIds', ['stage']);
      many('encounterIds', ['enemy']); one('story', ['story']);
    }
    if (type === 'fx') one('rendererId', ['renderer']);
    return refs;
  }
  function validate(registry, options = {}) {
    const errors = registry.issues();
    for (const type of registry.types()) for (const record of registry.list(type)) {
      errors.push(...fields(type, record));
      for (const ref of references(type, record)) {
        if (!ref.types.some(t => registry.get(t, ref.id))) errors.push({ code: 'reference', type, id: record.id,
          field: ref.field, target: ref.id, message: '缺少引用目标：' + ref.types.join('/') });
      }
      if (type === 'asset' && typeof record.path === 'string' && options.assetExists && !options.assetExists(record.path)) {
        errors.push({ code: 'asset_path', type, id: record.id, field: 'path', target: record.path, message: '缺少\u7d20材路径' });
      }
    }
    return errors;
  }
  root.JoJoContracts = Object.freeze({ fields, references, validate });
  if (typeof module !== 'undefined' && module.exports) module.exports = root.JoJoContracts;
})(typeof globalThis !== 'undefined' ? globalThis : this);
