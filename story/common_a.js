// 跨章节的剧情小工具：替身调查演出 G.LOOK（技术约定 §4.13.1）、特写模板与剧情小零件 G.TPL（规划 §4.3）、
//   旅行地图 S.route 的实现、拔肉芽的画面、NPC / 队员搭话的小帮手。
//   画面零件全部按“有就画、没有就跳过”写：别的包的函数（G.FX.* / G.atlas / G.head …）在画的那一刻才去取。
// common.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).common || (window.JOJO_PARTS.common = { links: [] });

  const G = window.G;
  const fn = (o, k) => !!(o && typeof o[k] === 'function');
  const clk = () => (G.clk ? G.clk : { ui: 0, world: 0, flow: 0 });

  // ================================================================ 底层画法小工具
  // 在画布绘制阶段里临时开一次像素会话（技术约定 §2.5 嵌套规则：软件画的东西要垫在画布元素下面时这么用）
  function px(wg, f) {
    if (!G.px || !fn(G.px, 'begin') || G.px.cur) return;
    const P = G.px.begin(wg);
    try { f(P); } catch (e) { if (G.dbg && G.dbg.ev) G.dbg.ev('tpl_px_error', { msg: String(e && e.message) }); } finally { G.px.end(); }
  }
  const FX = (name) => (G.FX && fn(G.FX, name) ? G.FX[name] : null);
  // 目标指引的像素箭头（UI 层 640×360）：金色、深色描边；(x, y) = 箭头尖
  function arrowDown(g, x, y) {
    for (const [c, d] of [['#1a1020', 1], ['#ffd34a', 0]]) {
      g.fillStyle = c;
      g.fillRect(x - 3 - d, y - 22 - d, 7 + 2 * d, 12 + 2 * d);                                  // 杆
      for (let r = 0; r < 9; r++) g.fillRect(x - (8 - r) - d, y - 10 + r - (r === 0 ? d : 0), (8 - r) * 2 + 1 + 2 * d, 1 + (r === 8 ? d : 0));
    }
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x - 2, y - 21, 2, 10);
  }
  function arrowSide(g, x, y, dir) {
    for (const [c, d] of [['#1a1020', 1], ['#ffd34a', 0]]) {
      g.fillStyle = c;
      const sx = dir > 0 ? x - 22 : x + 10;
      g.fillRect(sx - d, y - 3 - d, 12 + 2 * d, 7 + 2 * d);                                       // 杆
      for (let r = 0; r < 9; r++) {
        const cx = x - dir * (10 - r), half = 8 - r;
        g.fillRect(cx - d, y - half - d, 1 + 2 * d, half * 2 + 1 + 2 * d);
      }
    }
  }
  function headImg(cid, expr, talking, t) {
    if (!fn(G, 'head')) return null;
    const h = G.head(cid, expr || 'normal');
    if (!h || !h.length) return null;
    const f = talking && h[1] ? (Math.floor((t || 0) * 8) % 2) : 0;
    const im = h[f] || h[0];
    return G.ready && !G.ready(im) ? null : im;
  }
  function headSize(cid, expr, im) {
    if (fn(G, 'headSize')) { const s = G.headSize(cid, expr || 'normal'); if (s) return s; }
    return im ? [im.naturalWidth || im.width || 32, im.naturalHeight || im.height || 32] : [32, 32];
  }
  // 画一个精灵：ref = cid / 'scene:xxx' / 'prop:xxx'
  function sprite(wg, ref, anim, frame, x, y, o = {}) {
    if (!fn(G, 'atlas')) return;
    const A = G.atlas(ref);
    if (!A || !fn(A, 'draw')) return;
    const ax = Math.round(x), ay = Math.round(y);
    if (Number.isFinite(o.bodyTime) && G.drawRemasteredBody?.(wg, ref, A, anim || 'idle', ax, ay, o)) return;
    let f = frame;
    if (f == null && fn(A, 'frameAt')) f = A.frameAt(anim || 'idle', o.t || 0);
    A.draw(wg, anim || 'idle', f || 0, ax, ay, o);
  }
  const bgCache = {};
  function bgObj(key) {
    if (bgCache[key] !== undefined) return bgCache[key];
    const spec = G.D && G.D.bg && G.D.bg[key];
    bgCache[key] = spec && G.Background ? new G.Background(spec) : null;
    return bgCache[key];
  }
  // state：背景 pick / tint 图层读的键（和 stage.state 一样），插入画面要换图层时传（第3章缆车外景的 win 碎窗）
  function drawBg(wg, key, t, camX = 0, state = {}) {
    const b = bgObj(key);
    if (!b) return false;
    try { b.draw(wg, camX, t, state); if (fn(b, 'drawFg')) b.drawFg(wg, camX, t, state); } catch (e) { return false; }
    return true;
  }
  // 插入画面的底：'menace' / 'radial' / 'black' / '#rrggbb' / 背景 key（'tatami_top'） / 函数 (P, t)
  function paintBase(wg, t, o) {
    const bg = o.bg || 'menace';
    wg.fillStyle = '#000';
    wg.fillRect(0, 0, 320, 180);
    if (typeof bg === 'string' && bg[0] === '#') { wg.fillStyle = bg; wg.fillRect(0, 0, 320, 180); }
    else if (bg === 'black') { /* 已经是黑的 */ }
    else if (typeof bg === 'string' && bg !== 'menace' && bg !== 'radial') {
      if (!drawBg(wg, bg, t, 0, o.bgState || {})) { wg.fillStyle = '#2a2018'; wg.fillRect(0, 0, 320, 180); }
    }
    px(wg, (P) => {
      if (typeof bg === 'function') bg(P, t);
      else if (bg === 'menace' && FX('menace_bg')) FX('menace_bg')(P, t, { colours: o.colours || ['#402060', '#200830'], speed: o.speed || 1.6 });
      else if (bg === 'radial' && FX('radial_burst_bg')) FX('radial_burst_bg')(P, t, { colours: o.colours || ['#5a2aa0', '#34146a'], n: o.n || 18, spin: o.spin != null ? o.spin : 0.6 });
      if (o.lines && FX('speedlines')) FX('speedlines')(P, t, { style: 'radial', n: 36, inner: o.inner || 60, alpha: 0.45, colour: o.lineColour || '#ffffff' });
      if (o.vignette && FX('vignette')) FX('vignette')(P, o.vignette, { colour: '#000000' });
    });
  }
  function drawPart(wg, p, t) {
    if (p.hidden) return;
    const jx = p.jitter ? Math.round(Math.sin(t * 23 + (p.seed || 0)) * p.jitter) : 0;
    const jy = p.jitter ? Math.round(Math.cos(t * 17 + (p.seed || 0)) * p.jitter) : 0;
    const x = (p.x || 0) + jx, y = (p.y || 0) + jy, sc = p.scale || 1;
    if (p.kind === 'head') {
      const high = p.portrait ? G.qPortrait?.(p.cid, p.portrait) : null;
      const im = G.ready(high) ? high : headImg(p.cid, p.expr, p.talk, t);
      if (!im) return;
      const [w, h] = im === high ? [32 * im.naturalWidth / im.naturalHeight, 32] : headSize(p.cid, p.expr, im);
      const dx = Math.round(x - w * sc / 2), dy = Math.round(y - h * sc / 2);
      wg.save();
      wg.imageSmoothingEnabled = false;
      if (p.alpha != null) wg.globalAlpha = p.alpha;
      if (p.flip) { wg.translate(dx + w * sc, dy); wg.scale(-1, 1); wg.drawImage(im, 0, 0, w * sc, h * sc); }
      else wg.drawImage(im, dx, dy, w * sc, h * sc);
      wg.restore();
    } else if (p.kind === 'image') {
      const im = fn(G, 'image') ? G.image(p.image) : null;
      if (!im || (G.ready && !G.ready(im))) return;
      wg.save(); wg.imageSmoothingEnabled = false;
      if (p.alpha != null) wg.globalAlpha = p.alpha;
      wg.drawImage(im, Math.round(x), Math.round(y), im.width * sc, im.height * sc);
      wg.restore();
    } else {
      sprite(wg, p.cid, p.anim, p.frame, x, y, Object.assign({ scale: sc, flip: !!p.flip, t }, p.o || {},
        p.alpha != null ? { alpha: p.alpha } : {}, p.aura ? { aura: { color: p.aura, alpha: 0.55, grow: p.auraGrow || 2, jitter: true, t } } : {}));
    }
  }

  // ================================================================ 统计（快照的 lookStats 读它）
  const stats = { total: 0, hits: 0, by: {} };
  //   调查点写了 lookOnly: true 的，演出由它自己的 look 来演（比如序-6 的相机：念写过场里自己砸相机），这里跳过
  const mk = (cid, run) => async (S, leader, h) => {
    stats.total++; stats.by[cid] = (stats.by[cid] || 0) + 1; if (h) stats.hits++;
    if (h && h.lookOnly) return;
    await run(S, leader, h);
  };
  // 调查点 / 目标点的世界坐标
  const spot = (h) => (h ? { x: h.lx != null ? h.lx : h.x, y: h.ly != null ? h.ly : h.y } : null);
  // 找乔瑟夫念写要砸的相机 / 电视：h.cameraAt → 地图里最近的 camera / tv 道具 → 身前的地面
  function findCamera(leader, h) {
    if (h && h.cameraAt) return { x: h.cameraAt.x, y: h.cameraAt.y, z: h.cameraAt.z || 0 };
    const st = G.world.stage;
    let best = null, bd = 1e9;
    for (const a of (st && st.actors) || []) {
      if (a.remove || a.visible === false) continue;
      if (a.cid !== 'prop:camera' && a.cid !== 'prop:tv') continue;
      const d = Math.abs(a.x - leader.x) + Math.abs(a.y - leader.y);
      if (d < bd && d < 140) { bd = d; best = { x: a.x, y: a.y, z: a.z || 0, actor: a }; }
    }
    return best || { x: leader.x + leader.facing * 26, y: leader.y, z: 0, ground: true };
  }

  // ================================================================ 替身调查（自由走动按 U；规划 §3.1 表）
  G.LOOK = {
    stats,
    // 星之眼：0.4 s 眼部条带 → 镜头推到调查点 z 2.5 停 1 s
    jotaro: {
      tags: ['detail', 'grab'], cd: 1, miss: '……没什么特别的。',
      run: mk('jotaro', async (S, leader, h) => {
        S.sfx('glint', 0.7);
        await S.eyeStrip('jotaro', { dur: 0.4 });
        if (h) {
          const p = spot(h);
          await S.zoom(2.5, p.x, p.y, 0.22);
          S.fx('glint', { x: p.x, y: p.y, size: 7 }, { tag: 'look' });
          await S.wait(1.0);
          await S.zoom(1, null, null, 0.2);
        }
      }),
    },
    // 念写：藤蔓砸附近的相机 / 电视（没有就砸地面）→ 拍立得飞出 → 照片（对不上时是乔瑟夫自己的大脸）
    joseph: {
      tags: ['nensha'], cd: 2, miss: '……再来一次！',
      run: mk('joseph', async (S, leader, h) => {
        const c = findCamera(leader, h);
        const hx = leader.x + leader.facing * 6, hy = leader.y - 30;
        S.pose(leader, 'point');
        const v = S.fx('vines', { x0: hx, y0: hy, x1: c.x, y1: c.y - (c.z || 0) - 6, t1: 0.25, colour: 'purple', strands: 2, thorns: true }, { life: 0.8 });
        S.sfx('vine', 0.8);
        await S.wait(0.25);
        // crack 默认不会自己消失（由创建者 kill）：给 1.2 s，不然地板 / 墙上会一直留着一道裂纹，直到换图
        S.fx('crack', { x: c.x, y: c.y - (c.z || 0) - 4, size: 14 }, { life: 1.2 });
        S.fx('hit_spark', { x: c.x, y: c.y - (c.z || 0) - 6, size: 10, accent: '#d0a0ff' });
        S.sfx('crash', 0.6); S.sfx('punch', { vol: 0.7, seed: 0 });
        S.shake(2, 0.2);
        await S.wait(0.2);
        S.sfx('camera_shutter');
        S.killFx(v);
        S.unpose(leader);
        const ph = h && h.photo ? h.photo : null;
        if (h) await S.photo(Object.assign({ hold: 1.2 }, ph || {}));
        else {
          const heads = G.D && G.D.chars && G.D.chars.joseph && G.D.chars.joseph.heads;
          const img = heads && (heads.shock || heads.normal) ? (heads.shock || heads.normal)[0] : null;
          await S.photo(img ? { image: img, hold: 1.0 } : { hold: 1.0 });
        }
      }),
    },
    // 生命探测：6 团小火焰绕身一圈后排成指针飞向生命体方向，停 1.2 s（对不上时在原地熄掉）
    avdol: {
      tags: ['life'], cd: 2, miss: '周围没有可疑的生命。',
      run: mk('avdol', async (S, leader, h) => {
        const p = spot(h);
        const kw = { x: leader.x, y: leader.y - 22, n: 6, colour: '#ff7a30', dur: 1.2 };
        if (p) kw.angle = Math.atan2(-((p.y) - (leader.y - 22)), p.x - leader.x) * 180 / Math.PI;
        else kw.fizzle = true;
        S.fx('flame_pointer', kw, { life: 1.4 });
        S.sfx('fire_burst', { vol: 0.35, rate: 1.4 });
        await S.wait(p ? 1.2 : 0.8);
      }),
    },
    // 法皇触须：绿色触须从脚下沿地面伸出，0.3 s 长到 96 px（对不上时缩回）
    kakyoin: {
      tags: ['reach', 'peek'], cd: 1, miss: '这里没有需要伸手的东西。',
      run: mk('kakyoin', async (S, leader, h) => {
        const p = spot(h) || { x: leader.x + leader.facing * 96, y: leader.y };
        const pts = [[leader.x, leader.y - 2], [(leader.x + p.x) / 2, leader.y - 4], [p.x, p.y]];
        const tn = S.fx('tendrils', { pts, colour: '#50e890', grow: 0.3, wiggle: 1.0 }, { tag: 'look' });
        S.sfx('hiero_tentacle', 0.7);
        await S.wait(h ? 1.0 : 0.6);
        S.killFx(tn);
      }),
    },
    // 银色战车·剑：出剑一闪
    polnareff: {
      tags: ['cut'], cd: 1, miss: 'Voilà～',
      run: mk('polnareff', async (S, leader, h) => {
        S.standAct(leader, 'punch', { dx: 16, dur: 0.3 });
        const p = spot(h) || { x: leader.x + leader.facing * 22, y: leader.y };
        S.fx('slash_arc', { x: p.x, y: p.y - 24, size: 15 }, { life: 0.3 });
        S.sfx('slash', { seed: 0, vol: 0.8 });
        await S.wait(0.45);
      }),
    },
    // 嗅探：地上出现一条黄色气味虚线，3 s 渐隐（对不上时打个喷嚏）
    iggy: {
      tags: ['scent', 'hole'], cd: 1, miss: null,
      run: mk('iggy', async (S, leader, h) => {
        const p = spot(h);
        if (p) {
          S.fx('scent_line', { pts: [[leader.x, leader.y], [p.x, p.y]], colour: '#e8c070', dur: 3 }, { life: 3 });
          await S.wait(0.8);
        } else {
          S.emote(leader, '！？', 0.6);
          S.sfx('dog_bark', { vol: 0.4, rate: 1.4 });
          await S.wait(0.5);
        }
      }),
    },
    // 没写 onStand 的普通人看见有人亮替身：看不见替身，只觉得起风了
    async onStandDefault(S, npc, leader) {
      if (npc.cid && String(npc.cid).indexOf('passenger') >= 0) return;   // 坐着的乘客不打扰
      S.emote(npc, '？', 1.2);
      const lines = ['……起风了？', '咦？刚才好像有什么东西……', '……是我眼花了吗。'];
      const k = (G.TPL.count('onStandDefault') - 1) % lines.length;
      await S.say(npc.cid, lines[k], { name: npc.name || S.nameOf(npc.cid), actor: npc });
    },
  };

  // ================================================================ 城市坐标（world_map 的底图像素，照 源码\engine\bg_asia.py 的 map_xy / _CITY_LL）
  const LONK = [[22, 8], [40, 70], [70, 146], [92, 204], [147, 312]];
  function mapXY(lon, lat) {
    let i = 0;
    while (i < LONK.length - 2 && lon > LONK[i + 1][0]) i++;
    const [a, xa] = LONK[i], [b, xb] = LONK[i + 1];
    return [xa + (lon - a) * (xb - xa) / (b - a), 8 + (47 - lat) * (172 - 8) / (47 + 5)];
  }
  const CITY_LL = {
    '东京': [139.7, 35.7], '香港': [114.2, 22.3], '新加坡': [103.8, 1.3], '加尔各答': [88.4, 22.6], '瓦拉纳西': [83.0, 25.3],
    '卡拉奇': [67.0, 24.85], '阿拉伯沙漠': [47.0, 23.0], '红海': [35.9, 25.6], '阿斯旺': [32.95, 23.9], '卢克索': [32.65, 26.3], '开罗': [31.25, 30.05],
  };
  const CITIES = {};
  for (const k in CITY_LL) { const [x, y] = mapXY(CITY_LL[k][0], CITY_LL[k][1]); CITIES[k] = [Math.round(x), Math.round(y)]; }
  const LABEL = { '东京': [0, 4, 'center'], '香港': [3, 1, 'left'], '新加坡': [0, 4, 'center'], '加尔各答': [3, 2, 'left'], '瓦拉纳西': [-2, 3, 'right'],
    '卡拉奇': [-3, 2, 'right'], '阿拉伯沙漠': [0, 4, 'center'], '红海': [3, 0, 'left'], '阿斯旺': [-3, 1, 'right'], '卢克索': [-3, -1, 'right'], '开罗': [2, -2, 'left'] };
  const cityXY = (s) => (Array.isArray(s) ? s : CITIES[s] || [160, 90]);

  // ================================================================ 特写模板与剧情零件
  const counters = {};

  Object.assign(P, {
    G, fn, clk, px, FX, arrowDown, arrowSide, headImg, sprite, drawBg, paintBase, drawPart, CITIES,
    LABEL, counters,
  });
})();
