// 注册表只持有冻结副本，防止兼容接入改变旧引擎正在修改的对象。
'use strict';
(function (root) {
  const version = '1.0.0-legacy';
  function copy(value, seen = new Map()) {
    if (!value || typeof value !== 'object') return value;
    if (seen.has(value)) return seen.get(value);
    const target = Array.isArray(value) ? [] : {};
    seen.set(value, target);
    for (const key of Object.keys(value)) Object.defineProperty(target, key, {
      value: copy(value[key], seen), enumerable: true, writable: true, configurable: true,
    });
    return Object.freeze(target);
  }
  function createRegistry({ strict = false } = {}) {
    const tables = new Map(), issues = [];
    function reject(issue) {
      issues.push(issue);
      if (strict) throw new Error(issue.message + '：' + issue.type + '/' + issue.id);
      return null;
    }
    const api = {
      version,
      register(type, record) {
        if (typeof type !== 'string' || !record || typeof record.id !== 'string' || !record.id.trim()) return reject({ code: 'field', type, id: record?.id, message: '缺少\u7c7b型或 ID' });
        const table = tables.get(type) || new Map();
        if (table.has(record.id)) return reject({ code: 'duplicate', type, id: record.id, message: '重复 ID' });
        tables.set(type, table);
        const frozen = copy(record);
        table.set(record.id, frozen); return frozen;
      },
      get(type, id) { return tables.get(type)?.get(id); },
      list(type) { return Array.from(tables.get(type)?.values() || []); },
      types() { return Array.from(tables.keys()).sort(); },
      issues() { return issues.slice(); },
      validate(options) {
        return root.JoJoContracts ? root.JoJoContracts.validate(api, options) :
          [...issues, { code: 'validator', message: '字段校验器未加载' }];
      },
      assertValid(options) {
        const errors = api.validate(options);
        if (errors.length) throw new Error('注\u518c契约失败：' + JSON.stringify(errors));
        return true;
      },
    };
    return Object.freeze(api);
  }
  const JoJo = root.JoJo = root.JoJo || {};
  JoJo.data = createRegistry();
  JoJo.assets = Object.freeze({ register: record => JoJo.data.register('asset', record) });
  JoJo.story = Object.freeze({ register: record => JoJo.data.register('story', record) });
  JoJo.ui = Object.freeze({ registerHud: record => JoJo.data.register('hud', record) });
  JoJo.vfx = Object.freeze({ register: record => JoJo.data.register('fx', record),
    registerRenderer: record => JoJo.data.register('renderer', record) });
  JoJo.createRegistry = createRegistry;
  if (typeof module !== 'undefined' && module.exports) module.exports = { createRegistry, version };
  else if (root.console) root.console.info('[JoJo.registry] ' + version);
})(typeof globalThis !== 'undefined' ? globalThis : this);
