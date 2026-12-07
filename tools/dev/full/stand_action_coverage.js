// 从展开后的招式与原动作合同取样，避免只核对新图集已有行而漏掉调用方。
({sources, part}) => {
  const spec = JOJO_STAND_REMASTER, records = new Map(), unresolved = [], bodyPoses = [];
  const base = window.__standActionBase, aliases = spec.aliases;
  const runtime = id => aliases[id] ? id : Object.keys(aliases).find(k => aliases[k] === id);
  const ids = [...new Set([...Object.keys(spec.stands), ...Object.keys(aliases)])];
  function add(id, action, source, options = null) {
    if (!runtime(id) || typeof action !== 'string' || !action || /^\d+$/.test(action)) return;
    const key = id + '/' + action + '/' + (options?.legacyStand || '');
    if (!records.has(key)) records.set(key, {id, runtime: runtime(id), action, sources: [], options});
    records.get(key).sources.push(source);
  }
  const heroes = G.D.heroes || {}, kits = G.KITS || {}, moves = G.MOVES || {};
  const standOf = cid => kits[cid]?.standId || heroes[cid]?.stand;
  // 这些替身没有相应静止或受击行；仅允许逐项列出的替代，攻击误落 idle 仍失败。
  const idleAllowed = part === 3 ? {
    hiero: ['pose'], chariot: ['pose'], magred: ['pose'],
    osiris: ['walk', 'talk', 'block', 'pose'], atum: ['talk'], cream: ['pose'],
    hangedman: ['talk'], judgement: ['talk'], lovers: ['talk'], fool: ['block', 'pose'],
    horus: ['walk', 'talk', 'fly', 'block', 'pose', 'cmd'], highpriestess: ['talk', 'walk', 'hurt'],
    empress: ['walk', 'talk'],
  } : part === 4 ? {
    cinderella: ['talk'], rhcp: ['block', 'guard', 'talk', 'win'], aqua: ['guard', 'talk', 'walk'],
    surface: ['talk'], harvest: ['guard', 'talk'], cheaptrick: ['dodge', 'guard', 'run', 'walk'],
    pearljam: ['block', 'cast', 'cmd', 'hurt', 'pose', 'punch', 'reach', 'talk', 'walk'],
    straycat: ['dodge', 'guard', 'run', 'talk', 'walk'], badcompany: ['guard', 'pose', 'talk'],
    echoes1: ['run', 'talk', 'walk'], echoes2: ['dodge', 'talk', 'walk'],
  } : Object.fromEntries([
    ...['goldexp', 'stickyfingers', 'moodyblues', 'purplehaze', 'spicegirl', 'kingcrimson',
      'littlefeet', 'mirrorman', 'softmachine', 'kraftwork', 'greenday', 'blacksabbath',
      'gratefuldead', 'requiem'].map(id => [id, ['run', 'talk', 'walk']]),
    ...['babyface', 'sexpistols', 'clash', 'talkinghead'].map(id =>
      [id, ['dodge', 'down', 'fly', 'getup', 'run', 'shock', 'talk', 'walk']]),
  ]);
  const text = sources.map(s => s.text).join('\n');
  for (const id of ids) {
    const rid = runtime(id), old = base[rid] || {}, art = aliases[rid];
    if (!rid || !G.D.chars[rid] || !spec.stands[art]) {
      unresolved.push({id, reason: '接管编号未登记到真实图集'});
      continue;
    }
    add(id, 'idle', 'Stand.summon / Actor 初始动作');
    // 原动作与旧映射构成保守上界；全局源码出现的旧名也必须继续可用。
    for (const action of new Set([...Object.keys(old.animations || {}), ...Object.keys(old.amap || {}), ...Object.keys(old.aliases || {})])) {
      if (text.includes("'" + action + "'") || text.includes('"' + action + '"')) add(id, action, '原动作合同');
    }
    for (const prefix of spec.stands[art].preserveLegacyPrefixes || []) {
      for (const name of Object.keys(old.animations || {})) if (name.startsWith(prefix)) add(id, name, '保留原图集前缀');
    }
  }
  function strings(value, visit, path = '') {
    if (typeof value === 'string') visit(value, path);
    else if (typeof value === 'function') visit(value.toString(), path);
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) strings(v, visit, path + '.' + k);
  }
  function calls(id, source, label, body) {
    const patterns = [/(?:\.stand\??\.(?:act)|\bC\.stand)\(\s*(['"])([\w]+)\1/g];
    if (body) patterns.push(/\.play\(\s*(['"])([\w]+)\1/g);
    for (const pattern of patterns) for (const m of source.matchAll(pattern)) add(id, m[2], label);
  }
  for (const [cid, kit] of Object.entries(kits)) {
    const sid = standOf(cid), body = runtime(cid) && !sid;
    const id = body ? cid : sid;
    if (!runtime(id)) continue;
    for (const group of ['guard', 'rush', 'explore']) {
      if (kit[group]?.pose) add(id, kit[group].pose, cid + '.' + group + '.pose');
    }
    // combat.special 把 special.pose 传给本体 play；独立记录，不能误判为替身动作。
    if (kit.special?.pose) bodyPoses.push({cid, action: kit.special.pose, reason: 'combat.special -> body.play'});
    if (sid && kit.guard) add(id, kit.guard.pose || 'block', cid + '.guard');
    if (sid && kit.rush) add(id, kit.rush.pose || 'rush', cid + '.rush');
    strings(kit, (value, path) => {
      if (moves[value]) {
        const m = moves[value];
        if (body && m.body) add(id, m.body, cid + ':' + value + '.body');
        if (sid && m.stand) add(id, m.stand, cid + ':' + value + '.stand', m);
        if (sid && m.standPre?.pose) add(id, m.standPre.pose, cid + ':' + value + '.standPre');
      }
      calls(id, value, cid + path, body);
    });
  }
  // 源码显式指定角色的剧情调用；变参入口另由原合同和展开后的 kit 覆盖。
  for (const source of sources) {
    const owners = new Map(), actorIds = new Set();
    const remember = (variable, cid) => {
      if (!owners.has(variable)) owners.set(variable, new Set());
      owners.get(variable).add(cid); actorIds.add(cid);
    };
    for (const m of source.text.matchAll(/(\w+)\s*=\s*(?:[\w.]+\.(?:spawn|actor)|new G\.Actor)\(\s*['"]([\w]+)['"]/g)) remember(m[1], m[2]);
    for (const m of source.text.matchAll(/(\w+)\s*=\s*[\w.]+\.spawn\(\s*\{\s*cid:\s*['"]([\w]+)['"]/g)) remember(m[1], m[2]);
    for (const m of source.text.matchAll(/(?:actor|cid):\s*['"]([\w]+)['"]/g)) actorIds.add(m[1]);
    for (const m of source.text.matchAll(/(?:actor|cid):\s*['"]([\w]+)['"][^\n{}]*?kit:\s*['"]([\w]+)['"]/g)) {
      if (!runtime(m[1]) || !kits[m[2]]) continue;
      strings(kits[m[2]], (value, path) => {
        if (moves[value]?.body) add(m[1], moves[value].body, source.path + ':' + value + '.body');
        calls(m[1], value, source.path + ':' + m[2] + path, true);
      });
    }
    for (const m of source.text.matchAll(/\.standAct\(\s*['"]([\w]+)['"]\s*,\s*['"]([\w]+)['"]/g)) {
      add(standOf(m[1]) || m[1], m[2], source.path);
    }
    for (const m of source.text.matchAll(/\.standAct\(\s*(\w+)\s*,\s*['"]([\w]+)['"]/g)) {
      for (const cid of owners.get(m[1]) || []) add(standOf(cid), m[2], source.path);
    }
    for (const m of source.text.matchAll(/(\w+)\.play\(\s*['"]([\w]+)['"]/g)) {
      const cids = owners.get(m[1]) || (m[1] === 'e' ? actorIds : []);
      for (const cid of cids) add(cid, m[2], source.path);
    }
    for (const m of source.text.matchAll(/\.(?:pose|act)\(\s*(?:['"]([\w]+)['"]|(\w+))\s*,\s*['"]([\w]+)['"]/g)) {
      for (const cid of m[1] ? [m[1]] : owners.get(m[2]) || []) add(cid, m[3], source.path);
    }
    for (const m of source.text.matchAll(/\.blitFrame\(\s*\w+\s*,\s*['"]([\w]+)['"]\s*,\s*([^,\n]+)/g)) {
      const literals = [...m[2].matchAll(/['"]([\w]+)['"]/g)].map(a => a[1]);
      if (m[2].includes('+') && literals.length > 1) {
        // 女帝的 l + level + _bite/_idle 按旧等级行展开，不能把字符串片段当成动作。
        for (const name of Object.keys(base[runtime(m[1])]?.animations || {})) {
          if (name.startsWith(literals[0]) && literals.slice(1).some(s => name.endsWith(s))) add(m[1], name, source.path);
        }
      } else for (const name of literals) add(m[1], name, source.path);
    }
    for (const m of source.text.matchAll(/G\.atlas\(['"]([\w]+)['"]\)\.(?:draw|pix|resolve|frameAt)\([^\n]*?['"]([\w]+)['"]/g)) add(m[1], m[2], source.path);
  }
  const results = [];
  for (const record of records.values()) {
    const {runtime: id, action, options} = record;
    const oldId = JOJO_STAND_PREVIEW.legacy(id, action);
    let actual = action;
    // 必须经过正式 Stand.act，验证第五部 legacyStand 与帧序列恢复，不能模拟成恒定 punch。
    if (options || action.startsWith('box_')) {
      const owner = {x: 100, y: 150, z: 0, facing: 1, scale: 1};
      const stand = new G.Stand(owner, id);
      stand.mode = 'idle';
      stand.act(action, {...options, seq: options?.standSeq, sfx: false});
      actual = stand._act?.artPose || stand.pose;
      record.sequenceRestored = !action.startsWith('box_') || actual === action ||
        JSON.stringify(stand.seq) === JSON.stringify(options?.legacySeq || null);
    }
    const atlas = G.atlas(oldId || id), r = atlas.resolve(actual);
    const art = aliases[id], image = atlas.img();
    const real = !!atlas.anims[r.name] && Number.isInteger(r.a?.row) && r.a.row >= 0 &&
      r.a.frames > 0 && (r.a.row + 1) * atlas.ch <= image?.naturalHeight && r.a.frames * atlas.cw <= image?.naturalWidth;
    const idleReason = r.name !== 'idle' || actual === 'idle' ? null : idleAllowed[art]?.includes(actual) ?
      (art === 'pearljam' ? '料理群体只有 idle，原攻击与表情均由料理特效表达' :
        ['babyface', 'sexpistols', 'clash', 'talkinghead'].includes(art) ? '小型替身无移动或倒地行，沿用旧静止替代' :
          '该图集缺少此静止或防御姿态，显式保留待机替代') : undefined;
    results.push({...record, actual, resolved: r.name, row: r.a?.row, frames: r.a?.frames,
      fell: r.fell, legacy: oldId, real, art, idleReason,
      idleAllowed: r.name !== 'idle' || actual === 'idle' || !!idleReason});
  }
  return {part, ids, bodyPoses, unresolved, results};
}
