// 副效果只读取当前判定体。与原引擎共用世界像素层，先画底片、后画接触片，不跨到 HUD。
(function () {
  'use strict';
  const G = window.G, bind = window.SideFxBind;
  const part = Number(document.documentElement.dataset.part);
  const art = part === 5 ? window.JOJO_FX_F24 : window.JOJO_FX_A;
  if (!bind || !art?.parts || !art.image || !G?.px || !G.D?.img) return;
  const imageKey = 'episode-fx/' + art.format;
  G.D.img[imageKey] = art.image;
  G.image(imageKey);
  const marks = new WeakMap(), roots = new WeakMap();
  const xy = (x, y) => ({ x, y });
  const unit = t => Math.min(1, Math.max(0, t));
  const mix = (a, b, k) => a + (b - a) * k;
  const turn = Math.PI * 2;

  // 原回调先于 guard 返回，且新旧判定体不共享命中。不得从共享 hitSet 猜是哪段命中。
  function contact(h, victim, result) {
    const mark = bind.contact(part, G.world, h, victim, result);
    if (!mark) return;
    // 失重内圈可能同一帧击中队友、却被玩家挡下，两处反馈都要保留。
    if (!marks.has(h)) marks.set(h, []);
    const list = marks.get(h);
    if (victim === G.world.player) list.unshift(mark);
    else list.push(mark);
  }
  function release(h) {
    const z = bind.sample(part, G.world, h);
    if (z?.local) roots.set(h, bind.release(z.local));
  }

  // 镜面先横擦再纵裂。两块矩形只由各自的进度驱动，尚未生效的纵段不显示裂纹。
  function mirror({ z, hot, p, tile, mark, hit, guard }) {
    const { center: c, left, right, top, bottom } = z;
    if (z.segment === 'across') {
      const edge = mix(left.x, right.x, hot ? 1 : p);
      for (let x = left.x; x < edge; x += 16)
        tile('wipe', xy(x, c.y), false, hot ? 1 - p : .8, Math.ceil(edge - x));
      tile('corner', xy(left.x, top.y));
      tile('corner', xy(right.x, top.y), true);
      for (let i = 0; i < 7; i++) {
        const x = mix(left.x + 6, right.x - 6, i / 6);
        if (x > edge && !hot) break;
        const a = hot ? p + (i % 3) * .05 : (edge - x) / (2 * z.rx);
        const key = hot ? (a < .28 ? 'foil' : a < .5 ? 'rim' : 'matte') : (a < .12 ? 'foil' : 'rim');
        tile(key, xy(x, c.y + (i % 2 ? 1 : -1) * (hot ? p * 5 : 1)), !!(i % 2));
      }
    } else {
      if (hot) {
        const stop = mix(top.y, bottom.y, unit(p * 2.6));
        for (let y = top.y, i = 0; y < stop; y += 16, i++)
          tile('split', xy(c.x, y), !!(i % 2), 1, null, Math.ceil(stop - y));
      }
      for (let i = -1; i <= 1; i++)
        tile(hot && p > .5 ? 'matte' : hot ? 'foil' : 'rim',
          xy(c.x + i * (hot ? 2 + p * 6 : 0), c.y + i * (hot ? 14 : 21 - 8 * p)), i < 0);
    }
    if (hit || guard) tile(hit ? 'flash' : 'rim', xy(mark.point.x + (guard ? 5 * p : 0), mark.point.y - 5));
  }

  // 只取每束自己的外沿；墙角两段可重合，不能按世界 x 排序。
  function braid({ z, p, hot, tile, hit, guard, mark }) {
    const { center: c, left, right, segment, local } = z;
    const middle = segment === 'middle';
    const amount = hot ? (mark ? 1 : 1 - p * .9) : .12 + .88 * p;
    if (local && segment === 'left') tile('wisp', local, local.flip);
    const sides = middle ? [1, -1] : [segment === 'left' ? 1 : -1];
    for (const d of sides) {
      const x0 = d > 0 ? left.x : right.x, len = (middle ? z.rx : 2 * z.rx) * amount;
      const flip = d < 0;
      for (const lane of [-1, 0, 1]) {
        const y = c.y + lane * z.ry * .58;
        for (let i = 0; i < len; i += 12) {
          const sway = hit ? 0 : Math.sin(turn * (.75 * p + i / 72) + lane) * (hot ? 1 : 1.5);
          tile(hit ? 'taut' : 'plait', xy(x0 + d * i, y + sway), flip, 1, Math.ceil(len - i));
        }
        if (hot && !mark) tile('curl', xy(x0 + d * Math.max(0, len - 13), y), flip);
      }
    }
    if (middle && hot && !guard && (hit || p < .35)) tile('knot', c);
    if (guard) tile('loop', xy(mark.point.x, mark.point.y - 5), segment === 'right');
  }

  // 影缝揭开，刃根在下沿、刃尖朝上。纵段与横缝可以同时存在，各自收口。
  function seam({ z, p, hot, tile, hit, guard, mark }) {
    const { center: c, left, right, bottom } = z;
    if (z.segment === 'across') {
      const open = hot ? 1 - p : p;
      for (let x = left.x; x < right.x; x += 12) {
        const length = Math.ceil(right.x - x);
        tile('seam', xy(x, c.y + 2), false, 1, length);
        if (x < left.x + open * 2 * z.rx) tile('lip', xy(x, c.y + 1 - 2 * open), false, 1, length);
        else if (hot && length > 8) tile('tear', xy(x, c.y - 1), false, 1 - p * .65, length);
      }
    } else {
      const lift = hot ? 1 - unit((p - .35) / .65) : Math.pow(p, 2) * .77;
      const height = Math.round(2 * z.ry * lift);
      const rod = Math.max(0, height - 21);
      for (let i = 0; i < rod; i += 8)
        tile('stem', xy(c.x, bottom.y - Math.min(i, Math.max(0, rod - 8))));
      if (height) tile('blade', xy(c.x, bottom.y - height + 21), false, 1, null, height);
      tile('socket', bottom);
      if (hot && p > .7) tile('tear', xy(c.x - 7, bottom.y));
    }
    if (hit || guard) for (const d of [-1, 1])
      tile(guard ? 'turn' : 'chip', xy(mark.point.x + d * (4 + p * 7), mark.point.y - 4 - 6 * p), d < 0);
  }

  // 内圈沿腕缘直接释放，外圈只认第二个世界中心。方向从释放快照读取，不随转身跳变。
  function bolts({ z, p, hot, tile, origin, contacts }) {
    const c = z.center, inner = z.segment === 'inner';
    const n = inner ? 3 : 6, handed = origin?.flip ? -1 : 1;
    if (origin && inner && !hot && p < .42) {
      const t = p / .42;
      tile('stud', xy(mix(origin.x, c.x, t), mix(origin.y, c.y, t) - 7 * Math.sin(t * Math.PI)), origin.flip);
    }
    for (let i = 0; i < n; i++) {
      const r = hot ? 1 - .25 * p : .24 + .76 * p;
      const angle = turn * i / n + handed * (hot ? 1 : p) * .85;
      const x = c.x + Math.cos(angle) * (z.rx - 5) * r;
      const floor = c.y + Math.sin(angle) * (z.ry - 3) * r;
      const y = floor - (hot ? 1 - p * p : p) * (inner ? 9 : 13);
      const axis = xy(x, y);
      const rim = (Math.floor(p * 5) + i) % 2;
      tile(rim ? 'thin' : 'washer', xy(x, floor), false, .75);
      tile('stud', axis, handed < 0);
      tile(hot && p > .4 ? 'head' : rim ? 'side' : 'nut', xy(x, y - 4 - (hot ? 0 : 5 * p)));
      if (!hot) tile('dust', xy(x + 4, y - 2 - i % 4));
    }
    for (const mark of contacts)
      tile(mark.kind === 'hit' ? 'head' : 'thin', xy(mark.point.x, mark.point.y - 6));
  }

  const painters = { F01: mirror, F13: braid, F24: seam, F34: bolts };
  function draw(P, h, cx, cy) {
    const z = bind.sample(part, G.world, h);
    if (!z || !painters[z.id]) return false;
    const src = G.pix(imageKey);
    if (!src || src.w !== art.size[0] || src.h !== art.size[1]) return false;
    const hot = z.phase === 'active', contacts = (hot && marks.get(h)) || [], mark = contacts[0], p = z.p;
    const alpha = hot ? 1 - unit((p - .72) / .28) * .8 : .72 + p * .28;
    const layers = [[], []];
    let valid = true;
    function tile(name, at, flip = false, opacity = 1, maxW = null, maxH = null) {
      const v = bind.piece(z, art, z.id + '_' + name, cx, cy, { at, flip, mark });
      if (!v) { valid = false; return; }
      const w = Math.min(v.w, maxW ?? v.w), height = Math.min(v.h, maxH ?? v.h);
      if (w <= 0 || height <= 0) return;
      // 左向的截断发生在左端。px.blit 翻转时内部还要减一次宽度，使用原图块的右开端点。
      layers[v.layer === 'back' ? 0 : 1].push([v.sx,v.sy,w,height,v.x + (flip ? v.w : 0),v.y,
        { flip, opacity: alpha * opacity }]);
    }
    painters[z.id]({ z, p, hot, tile, mark, contacts, hit: mark?.kind === 'hit', guard: mark?.kind === 'guard', origin: roots.get(h) });
    if (!valid || !(layers[0].length + layers[1].length)) return false;
    for (const layer of layers) for (const args of layer) G.px.blit(P, src, ...args);
    return true;
  }
  G.sideFx = { release, contact, draw };
})();
